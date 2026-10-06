import {
  initialHypotheses,
  snapshot,
  syntheticDataset,
  unknowns as initialUnknowns,
  type InvestigationDataset,
  type HypothesisRecord,
  type InvestigationStepRecord,
  type UnknownRecord,
} from '../data/synthetic';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function evidenceBelongsToAsset(
  values: unknown,
  assetId: string,
  evidenceIds: Set<string>,
  evidenceAssetIds: Map<string, string>,
) {
  return (
    Array.isArray(values) &&
    values.every(
      (value) =>
        typeof value === 'string' &&
        evidenceIds.has(value) &&
        evidenceAssetIds.get(value) === assetId,
    )
  );
}

function cloneDataset(dataset: InvestigationDataset): InvestigationDataset {
  return {
    snapshot: { ...dataset.snapshot },
    assets: dataset.assets.map((asset) => ({
      ...asset,
      evidenceIds: [...asset.evidenceIds],
      unknownIds: [...asset.unknownIds],
    })),
    evidence: dataset.evidence.map((item) => ({ ...item })),
    evidenceConflicts: dataset.evidenceConflicts.map((item) => ({
      ...item,
      evidenceIds: [...item.evidenceIds],
    })),
  };
}

function isValidDataset(value: unknown): value is InvestigationDataset {
  if (!isRecord(value)) return false;
  const metadata = value.snapshot;
  if (
    !isRecord(metadata) ||
    !isNonEmptyString(metadata.id) ||
    !isNonEmptyString(metadata.label) ||
    !isNonEmptyString(metadata.collectedAt) ||
    !Array.isArray(value.assets) ||
    value.assets.length === 0 ||
    !Array.isArray(value.evidence) ||
    !Array.isArray(value.evidenceConflicts)
  ) {
    return false;
  }

  const assetIds = new Set<string>();
  for (const item of value.assets) {
    if (!isRecord(item) || !isNonEmptyString(item.id) || assetIds.has(item.id)) {
      return false;
    }
    if (
      !isNonEmptyString(item.label) ||
      !isNonEmptyString(item.type) ||
      !isNonEmptyString(item.address) ||
      !isNonEmptyString(item.vendor) ||
      !['needs_review', 'reviewed'].includes(String(item.reviewState)) ||
      !Array.isArray(item.evidenceIds) ||
      !Array.isArray(item.unknownIds) ||
      (item.discrepancy !== undefined && !isNonEmptyString(item.discrepancy))
    ) {
      return false;
    }
    assetIds.add(item.id);
  }

  const evidenceIds = new Set<string>();
  const evidenceAssetIds = new Map<string, string>();
  for (const item of value.evidence) {
    if (!isRecord(item) || !isNonEmptyString(item.id) || evidenceIds.has(item.id)) {
      return false;
    }
    if (
      !isNonEmptyString(item.assetId) ||
      !assetIds.has(item.assetId) ||
      !isNonEmptyString(item.sourceType) ||
      !isNonEmptyString(item.observedAt) ||
      !isNonEmptyString(item.observation) ||
      !isNonEmptyString(item.provenance) ||
      !isNonEmptyString(item.collectionMethod)
    ) {
      return false;
    }
    evidenceIds.add(item.id);
    evidenceAssetIds.set(item.id, item.assetId);
  }

  for (const item of value.assets) {
    const assetEvidence = value.evidence.filter(
      (evidenceItem) => evidenceItem.assetId === item.id,
    );
    if (
      new Set(item.evidenceIds).size !== item.evidenceIds.length ||
      item.evidenceIds.length !== assetEvidence.length ||
      !item.evidenceIds.every(
        (id: unknown) =>
          typeof id === 'string' &&
          evidenceIds.has(id) &&
          evidenceAssetIds.get(id) === item.id,
      )
    ) {
      return false;
    }
  }

  return value.evidenceConflicts.every((item) => {
    if (!isRecord(item)) return false;
    return (
      isNonEmptyString(item.id) &&
      assetIds.has(String(item.assetId)) &&
      evidenceBelongsToAsset(
        item.evidenceIds,
        String(item.assetId),
        evidenceIds,
        evidenceAssetIds,
      ) &&
      isNonEmptyString(item.summary)
    );
  });
}

export interface ActivityEntry {
  id: string;
  occurredAt: string;
  actor: 'system' | 'agent';
  toolName?: string;
  summary: string;
}

export interface InvestigationState {
  version: 4;
  sourceMode: 'synthetic_demo' | 'imported_local';
  dataset: InvestigationDataset;
  selectedAssetId: string;
  hypotheses: HypothesisRecord[];
  unknowns: UnknownRecord[];
  steps: InvestigationStepRecord[];
  activity: ActivityEntry[];
}

/** Reject untrusted browser-persisted state before it reaches the reducer or tools. */
export function isValidInvestigationState(
  value: unknown,
): value is InvestigationState {
  if (!isRecord(value)) return false;
  if (
    value.version !== 4 ||
    !['synthetic_demo', 'imported_local'].includes(String(value.sourceMode)) ||
    !isValidDataset(value.dataset) ||
    typeof value.selectedAssetId !== 'string'
  ) {
    return false;
  }
  const assetIds = new Set(value.dataset.assets.map((asset) => asset.id));
  const evidenceIds = new Set(value.dataset.evidence.map((item) => item.id));
  const evidenceAssetIds = new Map(
    value.dataset.evidence.map((item) => [item.id, item.assetId]),
  );
  if (!assetIds.has(value.selectedAssetId)) return false;
  if (!Array.isArray(value.hypotheses) || !Array.isArray(value.unknowns)) {
    return false;
  }
  if (!Array.isArray(value.steps) || !Array.isArray(value.activity)) {
    return false;
  }

  const unknownIds = new Set<string>();
  const unknownAssetIds = new Map<string, string>();
  for (const item of value.unknowns) {
    if (!isRecord(item)) return false;
    if (
      !isNonEmptyString(item.id) ||
      unknownIds.has(item.id) ||
      !assetIds.has(String(item.assetId)) ||
      !isNonEmptyString(item.question) ||
      !evidenceBelongsToAsset(
        item.relatedEvidenceIds,
        String(item.assetId),
        evidenceIds,
        evidenceAssetIds,
      ) ||
      !['open', 'resolved'].includes(String(item.status)) ||
      !isNonEmptyString(item.createdAt)
    ) {
      return false;
    }
    unknownIds.add(item.id);
    unknownAssetIds.set(item.id, String(item.assetId));
  }

  for (const item of value.dataset.assets) {
    if (
      !item.unknownIds.every(
        (id) =>
          typeof id === 'string' && unknownIds.has(id) && unknownAssetIds.get(id) === item.id,
      )
    ) {
      return false;
    }
  }

  for (const item of value.hypotheses) {
    if (!isRecord(item)) return false;
    if (
      !isNonEmptyString(item.id) ||
      !assetIds.has(String(item.assetId)) ||
      !isNonEmptyString(item.statement) ||
      !evidenceBelongsToAsset(
        item.evidenceIds,
        String(item.assetId),
        evidenceIds,
        evidenceAssetIds,
      ) ||
      !['low', 'medium', 'high'].includes(String(item.confidence)) ||
      !Array.isArray(item.unknownIds) ||
      !item.unknownIds.every(
        (id) =>
          typeof id === 'string' &&
          unknownIds.has(id) &&
          unknownAssetIds.get(id) === String(item.assetId),
      ) ||
      !['agent', 'human'].includes(String(item.createdBy)) ||
      !isNonEmptyString(item.createdAt)
    ) {
      return false;
    }
  }

  for (const item of value.steps) {
    if (!isRecord(item)) return false;
    if (
      !isNonEmptyString(item.id) ||
      !assetIds.has(String(item.assetId)) ||
      !isNonEmptyString(item.objective) ||
      !isNonEmptyString(item.method) ||
      !isNonEmptyString(item.expectedEvidence) ||
      item.safety !== 'read_only' ||
      item.status !== 'draft' ||
      item.createdBy !== 'agent' ||
      !isNonEmptyString(item.createdAt)
    ) {
      return false;
    }
  }

  return value.activity.every((item) => {
    if (!isRecord(item)) return false;
    return (
      isNonEmptyString(item.id) &&
      isNonEmptyString(item.occurredAt) &&
      ['system', 'agent'].includes(String(item.actor)) &&
      isNonEmptyString(item.summary) &&
      (item.toolName === undefined || isNonEmptyString(item.toolName))
    );
  });
}

export type InvestigationAction =
  | { type: 'select_asset'; assetId: string }
  | { type: 'import_state'; state: InvestigationState }
  | {
      type: 'log_tool_call';
      toolName: string;
      summary: string;
      occurredAt?: string;
    }
  | {
      type: 'record_hypothesis';
      hypothesis: HypothesisRecord;
      unknowns: UnknownRecord[];
      summary: string;
      occurredAt?: string;
    }
  | {
      type: 'draft_investigation_step';
      step: InvestigationStepRecord;
      summary: string;
      occurredAt?: string;
    }
  | { type: 'reset' };

export function createInitialState(): InvestigationState {
  return {
    version: 4,
    sourceMode: 'synthetic_demo',
    dataset: cloneDataset(syntheticDataset),
    selectedAssetId: 'asset-07',
    hypotheses: [...initialHypotheses],
    unknowns: initialUnknowns.map((item) => ({
      ...item,
      relatedEvidenceIds: [...item.relatedEvidenceIds],
    })),
    steps: [],
    activity: [
      {
        id: 'activity-01',
        occurredAt: snapshot.collectedAt,
        actor: 'system',
        summary: 'Synthetic snapshot loaded · 8 assets · 1 requires review',
      },
    ],
  };
}

export function hydrateInvestigationState(value: unknown): InvestigationState {
  if (isValidInvestigationState(value)) return value;
  if (!isRecord(value) || value.version !== 3) return createInitialState();

  const migrated = {
    ...createInitialState(),
    selectedAssetId: value.selectedAssetId,
    hypotheses: value.hypotheses,
    unknowns: value.unknowns,
    steps: value.steps,
    activity: value.activity,
  };

  return isValidInvestigationState(migrated)
    ? migrated
    : createInitialState();
}

export function investigationReducer(
  state: InvestigationState,
  action: InvestigationAction,
): InvestigationState {
  switch (action.type) {
    case 'import_state':
      return action.state;
    case 'select_asset':
      return state.dataset.assets.some((asset) => asset.id === action.assetId)
        ? { ...state, selectedAssetId: action.assetId }
        : state;
    case 'log_tool_call': {
      const occurredAt = action.occurredAt ?? new Date().toISOString();
      const entry: ActivityEntry = {
        id: `activity-${occurredAt}-${action.toolName}`,
        occurredAt,
        actor: 'agent',
        toolName: action.toolName,
        summary: action.summary,
      };

      return {
        ...state,
        activity: [entry, ...state.activity].slice(0, 12),
      };
    }
    case 'record_hypothesis': {
      const occurredAt = action.occurredAt ?? action.hypothesis.createdAt;
      const activityEntry: ActivityEntry = {
        id: `activity-${occurredAt}-record_hypothesis`,
        occurredAt,
        actor: 'agent',
        toolName: 'record_hypothesis',
        summary: action.summary,
      };

      return {
        ...state,
        selectedAssetId: action.hypothesis.assetId,
        hypotheses: [...state.hypotheses, action.hypothesis],
        unknowns: action.unknowns,
        activity: [activityEntry, ...state.activity].slice(0, 12),
      };
    }
    case 'draft_investigation_step': {
      const occurredAt = action.occurredAt ?? action.step.createdAt;
      const activityEntry: ActivityEntry = {
        id: `activity-${occurredAt}-draft_investigation_step`,
        occurredAt,
        actor: 'agent',
        toolName: 'draft_investigation_step',
        summary: action.summary,
      };

      return {
        ...state,
        selectedAssetId: action.step.assetId,
        steps: [...state.steps, action.step],
        activity: [activityEntry, ...state.activity].slice(0, 12),
      };
    }
    case 'reset':
      return createInitialState();
    default:
      return state;
  }
}
