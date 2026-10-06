import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  investigationReducer,
  isValidInvestigationState,
} from './investigationModel';

describe('investigationReducer', () => {
  it('rejects malformed persisted records and cross-record references', () => {
    const initial = createInitialState();

    expect(isValidInvestigationState(initial)).toBe(true);
    expect(
      isValidInvestigationState({
        ...initial,
        unknowns: [{ ...initial.unknowns[0], assetId: 'asset-01' }],
      }),
    ).toBe(false);
    expect(
      isValidInvestigationState({
        ...initial,
        activity: [{ ...initial.activity[0], summary: 42 }],
      }),
    ).toBe(false);
    expect(
      isValidInvestigationState({
        ...initial,
        steps: [{
          id: 'step-01',
          assetId: 'asset-07',
          objective: 'Review',
          method: 'Compare',
          expectedEvidence: 'Match',
          safety: 'active',
          status: 'draft',
          createdBy: 'agent',
          createdAt: '2026-08-28T14:32:00Z',
        }],
      }),
    ).toBe(false);
  });

  it('resets to the deterministic focal asset', () => {
    const changed = investigationReducer(createInitialState(), {
      type: 'select_asset',
      assetId: 'asset-03',
    });
    const reset = investigationReducer(changed, { type: 'reset' });

    expect(reset).toEqual(createInitialState());
    expect(reset.selectedAssetId).toBe('asset-07');
    expect(reset.hypotheses).toEqual([]);
    expect(reset.unknowns.map((item) => item.id)).toEqual(['un-20']);
    expect(reset.steps).toEqual([]);
  });

  it('applies a recorded hypothesis, unknown state, selection, and activity atomically', () => {
    const initial = createInitialState();
    const hypothesis = {
      id: 'hyp-01',
      assetId: 'asset-07',
      statement: 'The inventory label may be stale.',
      evidenceIds: ['ev-17'],
      confidence: 'medium' as const,
      unknownIds: ['un-20'],
      createdBy: 'agent' as const,
      createdAt: '2026-08-28T14:30:00Z',
    };
    const next = investigationReducer(initial, {
      type: 'record_hypothesis',
      hypothesis,
      unknowns: initial.unknowns,
      summary: 'Recorded hyp-01',
      occurredAt: hypothesis.createdAt,
    });

    expect(next.hypotheses).toEqual([hypothesis]);
    expect(next.selectedAssetId).toBe('asset-07');
    expect(next.activity[0]).toMatchObject({
      toolName: 'record_hypothesis',
      summary: 'Recorded hyp-01',
    });
  });

  it('applies a drafted step and activity without changing analysis records', () => {
    const initial = createInitialState();
    const step = {
      id: 'step-01',
      assetId: 'asset-07',
      objective: 'Verify the device identity without changing it.',
      method: 'Compare the router inventory and physical device label.',
      expectedEvidence: 'A matching MAC address and confirmed identity.',
      safety: 'read_only' as const,
      status: 'draft' as const,
      createdBy: 'agent' as const,
      createdAt: '2026-08-28T14:32:00Z',
    };
    const next = investigationReducer(initial, {
      type: 'draft_investigation_step',
      step,
      summary: 'Drafted step-01',
      occurredAt: step.createdAt,
    });

    expect(next.steps).toEqual([step]);
    expect(next.hypotheses).toEqual(initial.hypotheses);
    expect(next.unknowns).toEqual(initial.unknowns);
    expect(next.activity[0]).toMatchObject({
      toolName: 'draft_investigation_step',
      summary: 'Drafted step-01',
    });
  });
});
