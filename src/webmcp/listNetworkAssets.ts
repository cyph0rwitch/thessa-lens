import Ajv2020 from 'ajv/dist/2020';
import {
  assets,
  initialHypotheses,
  snapshot,
  unknowns,
  type AnalysisSnapshot,
  type ReviewState,
} from '../data/synthetic';
import { syntheticDataDisclosure } from './disclosure';

type AssetStateFilter = 'all' | ReviewState;

interface ListNetworkAssetsInput {
  state?: AssetStateFilter;
  limit?: number;
}

export const listNetworkAssetsInputSchema = {
  type: 'object',
  properties: {
    state: {
      type: 'string',
      enum: ['all', 'needs_review', 'reviewed'],
      default: 'all',
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 20,
      default: 20,
    },
  },
  additionalProperties: false,
} as const;

const ajv = new Ajv2020({ allErrors: true, useDefaults: true });
const validateInput = ajv.compile(listNetworkAssetsInputSchema);

const initialAnalysis: AnalysisSnapshot = {
  hypotheses: initialHypotheses,
  unknowns,
};

export function listNetworkAssets(
  input: unknown = {},
  analysis: AnalysisSnapshot = initialAnalysis,
) {
  const candidate =
    input && typeof input === 'object' && !Array.isArray(input)
      ? { ...input }
      : input;

  if (!validateInput(candidate)) {
    const detail = ajv.errorsText(validateInput.errors, { separator: '; ' });
    throw new Error(`Invalid list_network_assets input: ${detail}`);
  }

  const { state = 'all', limit = 20 } = candidate as ListNetworkAssetsInput;
  const matching = assets.filter(
    (asset) => state === 'all' || asset.reviewState === state,
  );

  return {
    disclosure: syntheticDataDisclosure,
    snapshotId: snapshot.id,
    snapshotCollectedAt: snapshot.collectedAt,
    filter: state,
    totalMatching: matching.length,
    returned: Math.min(matching.length, limit),
    assets: matching.slice(0, limit).map((asset) => ({
      id: asset.id,
      label: asset.label,
      type: asset.type,
      addresses: [asset.address],
      vendor: asset.vendor,
      reviewState: asset.reviewState,
      counts: {
        observations: asset.evidenceIds.length,
        hypotheses: analysis.hypotheses.filter(
          (item) => item.assetId === asset.id,
        ).length,
        unknowns: analysis.unknowns.filter(
          (item) => item.assetId === asset.id && item.status === 'open',
        ).length,
      },
      discrepancySummary: asset.discrepancy ?? null,
    })),
  };
}

interface ToolRegistrationOptions {
  getAnalysisState?: () => AnalysisSnapshot;
}

export interface WebMcpRegistration {
  ready: Promise<boolean>;
  dispose: () => void;
}

export function registerListNetworkAssetsTool({
  getAnalysisState = () => initialAnalysis,
}: ToolRegistrationOptions): WebMcpRegistration {
  const registrations = new AbortController();

  const ready = (async () => {
    if (!document.modelContext) return false;

    await document.modelContext.registerTool(
      {
        name: 'list_network_assets',
        title: 'List network assets',
        description:
          'List assets in the current synthetic network investigation. Use this first to compare review state, evidence counts, unknowns, and any discrepancy summary before choosing an asset.',
        inputSchema: listNetworkAssetsInputSchema,
        annotations: {
          readOnlyHint: true,
          untrustedContentHint: false,
        },
        execute: async (input, context) => {
          context?.signal?.throwIfAborted();
          return listNetworkAssets(input, getAnalysisState());
        },
      },
      { signal: registrations.signal },
    );

    return true;
  })();

  return {
    ready,
    dispose: () => registrations.abort(),
  };
}
