import { describe, expect, it } from 'vitest';
import { unknowns } from '../data/synthetic';
import { getAssetEvidence } from './getAssetEvidence';
import { listNetworkAssets } from './listNetworkAssets';
import { recordHypothesis } from './recordHypothesis';
import { syntheticDataDisclosure } from './disclosure';

const createdAt = '2026-08-28T14:30:00Z';

function initialAnalysis() {
  return {
    hypotheses: [],
    unknowns: unknowns.map((item) => ({
      ...item,
      relatedEvidenceIds: [...item.relatedEvidenceIds],
    })),
  };
}

const validInput = {
  assetId: 'asset-07',
  statement: 'The inventory label may be stale or incorrect.',
  evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
  confidence: 'medium',
  unknowns: [
    'Whether this device is authorized or recognized by its owner.',
    'Whether the inventory label was intentionally assigned.',
  ],
};

describe('recordHypothesis', () => {
  it('reuses an exact open unknown, creates a novel one, and links both once', () => {
    const mutation = recordHypothesis(validInput, initialAnalysis(), createdAt);

    expect(mutation.result.disclosure).toEqual(syntheticDataDisclosure);
    expect(mutation.hypothesis).toMatchObject({
      id: 'hyp-01',
      assetId: 'asset-07',
      evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
      unknownIds: ['un-20', 'un-21'],
      createdBy: 'agent',
      createdAt,
    });
    expect(mutation.result.linkedUnknowns).toEqual([
      {
        id: 'un-20',
        question: 'Whether this device is authorized or recognized by its owner.',
        disposition: 'reused',
      },
      {
        id: 'un-21',
        question: 'Whether the inventory label was intentionally assigned.',
        disposition: 'created',
      },
    ]);
    expect(mutation.nextAnalysis.unknowns).toHaveLength(2);
  });

  it('rejects a mixed evidence set atomically', () => {
    const current = initialAnalysis();

    expect(() =>
      recordHypothesis(
        { ...validInput, evidenceIds: ['ev-17', 'ev-01'] },
        current,
        createdAt,
      ),
    ).toThrow('Evidence IDs must belong to asset-07: ev-01');
    expect(current.hypotheses).toEqual([]);
    expect(current.unknowns).toHaveLength(1);
  });

  it('rejects blank analysis text, normalized duplicate unknowns, and observations posed as unknowns', () => {
    expect(() =>
      recordHypothesis(
        { ...validInput, statement: '   ' },
        initialAnalysis(),
        createdAt,
      ),
    ).toThrow('statement is blank');

    expect(() =>
      recordHypothesis(
        {
          ...validInput,
          unknowns: ['Whether authorized?', '  WHETHER   AUTHORIZED?  '],
        },
        initialAnalysis(),
        createdAt,
      ),
    ).toThrow('unknowns must be non-blank and unique');

    expect(() =>
      recordHypothesis(
        {
          ...validInput,
          unknowns: ['The DHCP hostname is “office-printer”.'],
        },
        initialAnalysis(),
        createdAt,
      ),
    ).toThrow('Unknowns must remain distinct from supporting observations');
  });

  it('allows an explicit empty unknown list', () => {
    const mutation = recordHypothesis(
      { ...validInput, unknowns: [] },
      initialAnalysis(),
      createdAt,
    );

    expect(mutation.hypothesis.unknownIds).toEqual([]);
  });

  it('enforces text limits again after Unicode normalization', () => {
    expect(() =>
      recordHypothesis(
        { ...validInput, statement: '\uFDFA'.repeat(500) },
        initialAnalysis(),
        createdAt,
      ),
    ).toThrow('statement exceeds 500 characters after normalization');

    expect(() =>
      recordHypothesis(
        { ...validInput, unknowns: ['\uFDFA'.repeat(240)] },
        initialAnalysis(),
        createdAt,
      ),
    ).toThrow('unknown exceeds 240 characters after normalization');
  });

  it('makes the new analysis immediately visible to both read tools', () => {
    const first = recordHypothesis(validInput, initialAnalysis(), createdAt);
    const evidenceResult = getAssetEvidence(
      { assetId: 'asset-07' },
      first.nextAnalysis,
    );
    const listResult = listNetworkAssets(
      { state: 'needs_review' },
      first.nextAnalysis,
    );

    expect(evidenceResult.hypotheses[0].id).toBe('hyp-01');
    expect(evidenceResult.counts).toMatchObject({
      hypotheses: 1,
      unknowns: 2,
    });
    expect(listResult.assets[0].counts).toMatchObject({
      hypotheses: 1,
      unknowns: 2,
    });

    const second = recordHypothesis(
      validInput,
      first.nextAnalysis,
      '2026-08-28T14:31:00Z',
    );
    expect(second.hypothesis.id).toBe('hyp-02');
    expect(second.nextAnalysis.unknowns).toHaveLength(2);
    expect(second.result.linkedUnknowns.every(
      (item) => item.disposition === 'reused',
    )).toBe(true);
  });
});
