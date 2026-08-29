import { describe, expect, it } from 'vitest';
import { draftInvestigationStep } from './draftInvestigationStep';
import { syntheticDataDisclosure } from './disclosure';

const createdAt = '2026-08-28T14:32:00Z';

const validInput = {
  assetId: 'asset-07',
  objective: 'Verify the device identity without changing it.',
  method: 'Compare the router inventory and physical device label.',
  expectedEvidence: 'A matching MAC address and owner-confirmed device identity.',
  safety: 'read_only',
};

describe('draftInvestigationStep', () => {
  it('creates a human-reviewable draft and explicitly reports no execution', () => {
    const mutation = draftInvestigationStep(validInput, [], createdAt);

    expect(mutation.result.disclosure).toEqual(syntheticDataDisclosure);
    expect(mutation.step).toEqual({
      id: 'step-01',
      assetId: 'asset-07',
      objective: validInput.objective,
      method: validInput.method,
      expectedEvidence: validInput.expectedEvidence,
      safety: 'read_only',
      status: 'draft',
      createdBy: 'agent',
      createdAt,
    });
    expect(mutation.result).toMatchObject({
      status: 'drafted',
      assetId: 'asset-07',
      execution: {
        performed: false,
        state: 'not_executed',
      },
      counts: {
        draftStepsForAsset: 1,
      },
    });
    expect(mutation.activitySummary).toBe(
      'Drafted step-01 for office-printer · read only · not executed',
    );
  });

  it('rejects any safety classification other than read_only', () => {
    expect(() =>
      draftInvestigationStep(
        { ...validInput, safety: 'active' },
        [],
        createdAt,
      ),
    ).toThrow('Invalid draft_investigation_step input');
  });

  it.each([
    'Run a network scan against the device.',
    'Capture network packets for five minutes.',
    'Review the device with tcpdump.',
    'Reboot the device and observe whether it returns.',
    'SSH to the device to inspect its configuration.',
    'Block the device at the gateway.',
    'Request the owner password for access.',
  ])('rejects an executing, active, or mutating method: %s', (method) => {
    const currentSteps: never[] = [];

    expect(() =>
      draftInvestigationStep(
        { ...validInput, method },
        currentSteps,
        createdAt,
      ),
    ).toThrow('Investigation step must remain read-only and non-executing');
    expect(currentSteps).toEqual([]);
  });

  it('rejects blank fields, unknown assets, and additional properties', () => {
    expect(() =>
      draftInvestigationStep(
        { ...validInput, method: '   ' },
        [],
        createdAt,
      ),
    ).toThrow('text fields cannot be blank');
    expect(() =>
      draftInvestigationStep(
        { ...validInput, assetId: 'asset-99' },
        [],
        createdAt,
      ),
    ).toThrow('Unknown assetId: asset-99');
    expect(() =>
      draftInvestigationStep(
        { ...validInput, executeNow: true },
        [],
        createdAt,
      ),
    ).toThrow('Invalid draft_investigation_step input');
  });

  it('allocates stable monotonic step IDs without mutating prior records', () => {
    const first = draftInvestigationStep(validInput, [], createdAt).step;
    const existing = [first];
    const second = draftInvestigationStep(
      validInput,
      existing,
      '2026-08-28T14:33:00Z',
    ).step;

    expect(second.id).toBe('step-02');
    expect(existing).toEqual([first]);
  });

  it('allows review of an already imported report without performing a new scan', () => {
    const mutation = draftInvestigationStep(
      {
        ...validInput,
        method: 'Review the already imported scan report and inventory record.',
      },
      [],
      createdAt,
    );

    expect(mutation.step.id).toBe('step-01');
    expect(mutation.result.execution.state).toBe('not_executed');
  });

  it('enforces text limits again after Unicode normalization', () => {
    expect(() =>
      draftInvestigationStep(
        { ...validInput, method: '\uFDFA'.repeat(500) },
        [],
        createdAt,
      ),
    ).toThrow('exceed normalized length limits');
  });
});
