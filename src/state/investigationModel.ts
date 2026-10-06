import {
  assets,
  evidence,
  initialHypotheses,
  snapshot,
  unknowns as initialUnknowns,
  type HypothesisRecord,
  type InvestigationStepRecord,
  type UnknownRecord,
} from '../data/synthetic';

const assetIds = new Set(assets.map((asset) => asset.id));
const evidenceIds = new Set(evidence.map((item) => item.id));
const evidenceAssetIds = new Map(
  evidence.map((item) => [item.id, item.assetId]),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function evidenceBelongsToAsset(values: unknown, assetId: string) {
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

export interface ActivityEntry {
  id: string;
  occurredAt: string;
  actor: 'system' | 'agent';
  toolName?: string;
  summary: string;
}

export interface InvestigationState {
  version: 3;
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
  if (value.version !== 3 || typeof value.selectedAssetId !== 'string') {
    return false;
  }
  if (!assetIds.has(value.selectedAssetId)) return false;
  if (!Array.isArray(value.hypotheses) || !Array.isArray(value.unknowns)) {
    return false;
  }
  if (!Array.isArray(value.steps) || !Array.isArray(value.activity)) {
    return false;
  }

  const unknownIds = new Set<string>();
  for (const item of value.unknowns) {
    if (!isRecord(item)) return false;
    if (
      !isNonEmptyString(item.id) ||
      unknownIds.has(item.id) ||
      !assetIds.has(String(item.assetId)) ||
      !isNonEmptyString(item.question) ||
      !evidenceBelongsToAsset(item.relatedEvidenceIds, String(item.assetId)) ||
      !['open', 'resolved'].includes(String(item.status)) ||
      !isNonEmptyString(item.createdAt)
    ) {
      return false;
    }
    unknownIds.add(item.id);
  }

  for (const item of value.hypotheses) {
    if (!isRecord(item)) return false;
    if (
      !isNonEmptyString(item.id) ||
      !assetIds.has(String(item.assetId)) ||
      !isNonEmptyString(item.statement) ||
      !evidenceBelongsToAsset(item.evidenceIds, String(item.assetId)) ||
      !['low', 'medium', 'high'].includes(String(item.confidence)) ||
      !Array.isArray(item.unknownIds) ||
      !item.unknownIds.every(
        (id) => typeof id === 'string' && unknownIds.has(id),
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
    version: 3,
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

export function investigationReducer(
  state: InvestigationState,
  action: InvestigationAction,
): InvestigationState {
  switch (action.type) {
    case 'select_asset':
      return assets.some((asset) => asset.id === action.assetId)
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
