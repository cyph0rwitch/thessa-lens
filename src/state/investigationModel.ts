import {
  assets,
  initialHypotheses,
  snapshot,
  unknowns as initialUnknowns,
  type HypothesisRecord,
  type InvestigationStepRecord,
  type UnknownRecord,
} from '../data/synthetic';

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
