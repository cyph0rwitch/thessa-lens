import { describe, expect, it } from 'vitest';
import { syntheticDataset } from '../data/synthetic';
import { createInitialState } from './investigationModel';
import {
  investigationImportFormat,
  investigationImportVersion,
  parseInvestigationImport,
} from './importInvestigation';

function validDocument() {
  const initial = createInitialState();
  return JSON.stringify({
    format: investigationImportFormat,
    version: investigationImportVersion,
    state: {
      ...initial,
      dataset: {
        ...syntheticDataset,
        snapshot: {
          id: 'snapshot-imported-01',
          label: 'Imported test network',
          collectedAt: '2026-10-05T12:00:00Z',
        },
        assets: [
          {
            id: 'asset-custom',
            label: 'lab-sensor',
            type: 'Sensor',
            address: '10.0.0.10',
            vendor: 'Example Vendor',
            reviewState: 'reviewed',
            evidenceIds: ['ev-custom'],
            unknownIds: [],
          },
        ],
        evidence: [
          {
            id: 'ev-custom',
            assetId: 'asset-custom',
            sourceType: 'Inventory record',
            observedAt: '2026-10-05T12:00:01Z',
            observation: 'The sensor is listed in the imported inventory.',
            provenance: 'User-provided test fixture',
            collectionMethod: 'Imported JSON',
          },
        ],
        evidenceConflicts: [],
      },
      sourceMode: 'synthetic_demo',
      selectedAssetId: 'asset-custom',
      unknowns: [],
      hypotheses: [],
      steps: [],
      activity: [],
    },
  });
}

describe('parseInvestigationImport', () => {
  it('accepts a valid full-state JSON document as imported local state', () => {
    const state = parseInvestigationImport(validDocument());

    expect(state.sourceMode).toBe('imported_local');
    expect(state.dataset.snapshot.label).toBe('Imported test network');
    expect(state.selectedAssetId).toBe('asset-custom');
    expect(state.dataset.evidence[0].id).toBe('ev-custom');
  });

  it.each([
    ['not json', 'Import file is not valid JSON.'],
    [JSON.stringify({ format: investigationImportFormat, version: 99 }), 'Unsupported THESSA import'],
  ])('rejects malformed input', (text, message) => {
    expect(() => parseInvestigationImport(text)).toThrow(message);
  });

  it('rejects cross-asset evidence references without changing any state', () => {
    const parsed = JSON.parse(validDocument()) as {
      state: { dataset: { assets: Array<{ evidenceIds: string[] }> } };
    };
    parsed.state.dataset.assets[0].evidenceIds = ['ev-17'];

    expect(() => parseInvestigationImport(JSON.stringify(parsed))).toThrow(
      'Import file failed validation',
    );
  });
});
