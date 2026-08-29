import Ajv2020 from 'ajv/dist/2020';
import {
  assets,
  evidence,
  evidenceConflicts,
  initialHypotheses,
  snapshot,
  unknowns,
  type AnalysisSnapshot,
  type HypothesisRecord,
} from '../data/synthetic';
import type { WebMcpRegistration } from './listNetworkAssets';
import { syntheticDataDisclosure } from './disclosure';

interface GetAssetEvidenceInput {
  assetId: string;
}

export const getAssetEvidenceInputSchema = {
  type: 'object',
  properties: {
    assetId: {
      type: 'string',
      pattern: '^asset-[0-9]{2}$',
      description: 'Stable asset identifier returned by list_network_assets.',
    },
  },
  required: ['assetId'],
  additionalProperties: false,
} as const;

const ajv = new Ajv2020({ allErrors: true });
const validateInput = ajv.compile(getAssetEvidenceInputSchema);

const initialAnalysis: AnalysisSnapshot = {
  hypotheses: initialHypotheses,
  unknowns,
};

export function getAssetEvidence(
  input: unknown,
  analysis: AnalysisSnapshot = initialAnalysis,
) {
  const candidate =
    input && typeof input === 'object' && !Array.isArray(input)
      ? { ...input }
      : input;

  if (!validateInput(candidate)) {
    const detail = ajv.errorsText(validateInput.errors, { separator: '; ' });
    throw new Error(`Invalid get_asset_evidence input: ${detail}`);
  }

  const { assetId } = candidate as GetAssetEvidenceInput;
  const asset = assets.find((item) => item.id === assetId);

  if (!asset) {
    throw new Error(`Unknown assetId: ${assetId}`);
  }

  const assetEvidence = evidence
    .filter((item) => item.assetId === assetId)
    .sort(
      (left, right) =>
        left.observedAt.localeCompare(right.observedAt) ||
        left.id.localeCompare(right.id),
    );
  const assetHypotheses = analysis.hypotheses.filter(
    (item) => item.assetId === assetId,
  );
  const assetUnknowns = analysis.unknowns.filter(
    (item) => item.assetId === assetId,
  );
  const contradictions = evidenceConflicts.filter(
    (item) => item.assetId === assetId,
  );
  const evidenceIds = new Set(assetEvidence.map((item) => item.id));
  const unknownIds = new Set(assetUnknowns.map((item) => item.id));
  const referencedEvidenceIds = [
    ...asset.evidenceIds,
    ...contradictions.flatMap((item) => item.evidenceIds),
    ...assetUnknowns.flatMap((item) => item.relatedEvidenceIds),
    ...assetHypotheses.flatMap((item) => item.evidenceIds),
  ];
  const referencedUnknownIds = assetHypotheses.flatMap(
    (item) => item.unknownIds,
  );

  if (
    asset.evidenceIds.length !== assetEvidence.length ||
    referencedEvidenceIds.some((id) => !evidenceIds.has(id)) ||
    referencedUnknownIds.some((id) => !unknownIds.has(id))
  ) {
    throw new Error(`Evidence bundle integrity error for ${assetId}`);
  }

  return {
    disclosure: syntheticDataDisclosure,
    snapshotId: snapshot.id,
    snapshotCollectedAt: snapshot.collectedAt,
    asset: {
      id: asset.id,
      label: asset.label,
      type: asset.type,
      addresses: [asset.address],
      vendor: asset.vendor,
      reviewState: asset.reviewState,
      discrepancySummary: asset.discrepancy ?? null,
    },
    counts: {
      observations: assetEvidence.length,
      hypotheses: assetHypotheses.length,
      contradictions: contradictions.length,
      unknowns: assetUnknowns.length,
    },
    evidence: assetEvidence.map((item) => ({
      id: item.id,
      sourceType: item.sourceType,
      observedAt: item.observedAt,
      observation: item.observation,
      provenance: item.provenance,
      collectionMethod: item.collectionMethod,
    })),
    hypotheses: assetHypotheses.map((item) => ({
      id: item.id,
      statement: item.statement,
      confidence: item.confidence,
      evidenceIds: item.evidenceIds,
      unknownIds: item.unknownIds,
      createdBy: item.createdBy,
      createdAt: item.createdAt,
    })),
    contradictions: contradictions.map((item) => ({
      id: item.id,
      evidenceIds: item.evidenceIds,
      summary: item.summary,
    })),
    unknowns: assetUnknowns.map((item) => ({
      id: item.id,
      question: item.question,
      relatedEvidenceIds: item.relatedEvidenceIds,
      status: item.status,
      createdAt: item.createdAt,
    })),
  };
}

interface ToolRegistrationOptions {
  getAnalysisState?: () => AnalysisSnapshot;
}

export function registerGetAssetEvidenceTool({
  getAnalysisState = () => initialAnalysis,
}: ToolRegistrationOptions): WebMcpRegistration {
  const registrations = new AbortController();

  const ready = (async () => {
    if (!document.modelContext) return false;

    await document.modelContext.registerTool(
      {
        name: 'get_asset_evidence',
        title: 'Get asset evidence',
        description:
          'Retrieve the complete sourced evidence bundle for one asset, including provenance, existing hypotheses, evidence conflicts, and explicit unknowns. Call list_network_assets first to obtain a valid asset ID.',
        inputSchema: getAssetEvidenceInputSchema,
        annotations: {
          readOnlyHint: true,
          untrustedContentHint: true,
        },
        execute: async (input, context) => {
          context?.signal?.throwIfAborted();
          return getAssetEvidence(input, getAnalysisState());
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
