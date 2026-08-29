import { describe, expect, it } from 'vitest';
import { unknowns } from '../data/synthetic';
import { getAssetEvidence } from './getAssetEvidence';
import { syntheticDataDisclosure } from './disclosure';

describe('getAssetEvidence', () => {
  it('returns the complete focal evidence bundle without converting unknowns into facts', () => {
    const result = getAssetEvidence({ assetId: 'asset-07' });

    expect(result.disclosure).toEqual(syntheticDataDisclosure);
    expect(result.asset).toMatchObject({
      id: 'asset-07',
      label: 'office-printer',
      reviewState: 'needs_review',
    });
    expect(result.evidence.map((item) => item.id)).toEqual([
      'ev-17',
      'ev-18',
      'ev-19',
    ]);
    expect(result.hypotheses).toEqual([]);
    expect(result.contradictions[0]).toMatchObject({
      evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
    });
    expect(result.unknowns).toEqual([
      {
        id: 'un-20',
        question: 'Whether this device is authorized or recognized by its owner.',
        relatedEvidenceIds: ['ev-17', 'ev-18', 'ev-19'],
        status: 'open',
        createdAt: '2026-08-28T14:22:00Z',
      },
    ]);
  });

  it('returns explicit empty analysis collections for an aligned asset', () => {
    const result = getAssetEvidence({ assetId: 'asset-04' });

    expect(result.counts).toEqual({
      observations: 2,
      hypotheses: 0,
      contradictions: 0,
      unknowns: 0,
    });
    expect(result.contradictions).toEqual([]);
    expect(result.unknowns).toEqual([]);
  });

  it('distinguishes an unknown asset from malformed input', () => {
    expect(() => getAssetEvidence({ assetId: 'asset-99' })).toThrow(
      'Unknown assetId: asset-99',
    );
    expect(() => getAssetEvidence({})).toThrow(
      'Invalid get_asset_evidence input',
    );
    expect(() =>
      getAssetEvidence({ assetId: 'asset-07', includeSecrets: true }),
    ).toThrow('Invalid get_asset_evidence input');
  });

  it('includes a supplied shared-state hypothesis with exact evidence links', () => {
    const result = getAssetEvidence(
      { assetId: 'asset-07' },
      {
        hypotheses: [{
          id: 'hyp-01',
          assetId: 'asset-07',
          statement: 'The inventory label may be stale or incorrect.',
          evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
          confidence: 'medium',
          unknownIds: ['un-20'],
          createdBy: 'agent',
          createdAt: '2026-08-28T14:30:00Z',
        }],
        unknowns,
      },
    );

    expect(result.hypotheses).toEqual([
      {
        id: 'hyp-01',
        statement: 'The inventory label may be stale or incorrect.',
        confidence: 'medium',
        evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
        unknownIds: ['un-20'],
        createdBy: 'agent',
        createdAt: '2026-08-28T14:30:00Z',
      },
    ]);
  });

  it('fails closed when a hypothesis cites evidence from another asset', () => {
    expect(() =>
      getAssetEvidence(
        { assetId: 'asset-07' },
        {
          hypotheses: [{
            id: 'hyp-invalid',
            assetId: 'asset-07',
            statement: 'This reference should be rejected.',
            evidenceIds: ['ev-01'],
            confidence: 'low',
            unknownIds: ['un-20'],
            createdBy: 'agent',
            createdAt: '2026-08-28T14:31:00Z',
          }],
          unknowns,
        },
      ),
    ).toThrow('Evidence bundle integrity error for asset-07');
  });
});
