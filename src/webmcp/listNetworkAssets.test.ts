import { describe, expect, it } from 'vitest';
import { unknowns } from '../data/synthetic';
import { listNetworkAssets } from './listNetworkAssets';
import { syntheticDataDisclosure } from './disclosure';

describe('listNetworkAssets', () => {
  it('returns the focal discrepancy when filtering for assets that need review', () => {
    const result = listNetworkAssets({ state: 'needs_review', limit: 20 });

    expect(result.disclosure).toEqual(syntheticDataDisclosure);
    expect(result.totalMatching).toBe(1);
    expect(result.assets[0]).toMatchObject({
      id: 'asset-07',
      reviewState: 'needs_review',
      counts: { observations: 3, hypotheses: 0, unknowns: 1 },
    });
    expect(result.assets[0].discrepancySummary).toContain('casting service');
  });

  it('rejects unsupported filters at the tool boundary', () => {
    expect(() => listNetworkAssets({ state: 'compromised' })).toThrow(
      'Invalid list_network_assets input',
    );
  });

  it('reports analysis counts from the shared state', () => {
    const result = listNetworkAssets(
      { state: 'needs_review' },
      {
        hypotheses: [
          {
            id: 'hyp-01',
            assetId: 'asset-07',
            statement: 'The inventory label may be stale.',
            evidenceIds: ['ev-17'],
            confidence: 'medium',
            unknownIds: ['un-20'],
            createdBy: 'agent',
            createdAt: '2026-08-28T14:30:00Z',
          },
        ],
        unknowns,
      },
    );

    expect(result.assets[0].counts).toEqual({
      observations: 3,
      hypotheses: 1,
      unknowns: 1,
    });
  });
});
