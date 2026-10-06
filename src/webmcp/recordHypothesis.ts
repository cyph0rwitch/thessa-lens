import Ajv2020 from 'ajv/dist/2020';
import {
  syntheticDataset,
  type InvestigationDataset,
  type AnalysisSnapshot,
  type HypothesisRecord,
  type UnknownRecord,
} from '../data/synthetic';
import type { WebMcpRegistration } from './listNetworkAssets';
import {
  disclosureFor,
  type DataDisclosure,
  type InvestigationDataMode,
} from './disclosure';

interface RecordHypothesisInput {
  assetId: string;
  statement: string;
  evidenceIds: string[];
  confidence: 'low' | 'medium' | 'high';
  unknowns: string[];
}

export const recordHypothesisInputSchema = {
  type: 'object',
  properties: {
    assetId: {
      type: 'string',
      pattern: '^asset-[A-Za-z0-9_-]+$',
      description: 'Stable asset identifier returned by list_network_assets.',
    },
    statement: {
      type: 'string',
      minLength: 1,
      maxLength: 500,
      description: 'An interpretation of the cited observations, not a fact.',
    },
    evidenceIds: {
      type: 'array',
      minItems: 1,
      maxItems: 20,
      uniqueItems: true,
      items: {
        type: 'string',
        pattern: '^ev-[A-Za-z0-9_-]+$',
      },
    },
    confidence: {
      type: 'string',
      enum: ['low', 'medium', 'high'],
    },
    unknowns: {
      type: 'array',
      maxItems: 10,
      uniqueItems: true,
      items: {
        type: 'string',
        minLength: 1,
        maxLength: 240,
      },
      description:
        'Questions the cited evidence does not answer. These remain separate Unknown records.',
    },
  },
  required: ['assetId', 'statement', 'evidenceIds', 'confidence', 'unknowns'],
  additionalProperties: false,
} as const;

const ajv = new Ajv2020({ allErrors: true });
const validateInput = ajv.compile(recordHypothesisInputSchema);

function cleanText(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ');
}

function normalized(value: string) {
  return cleanText(value).toLocaleLowerCase('en-US');
}

function nextId(ids: string[], prefix: 'hyp' | 'un') {
  const highest = ids.reduce((current, id) => {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(id);
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);

  return `${prefix}-${String(highest + 1).padStart(2, '0')}`;
}

export interface RecordHypothesisMutation {
  hypothesis: HypothesisRecord;
  nextAnalysis: AnalysisSnapshot;
  result: {
    disclosure: DataDisclosure;
    status: 'recorded';
    assetId: string;
    hypothesis: HypothesisRecord;
    linkedUnknowns: Array<{
      id: string;
      question: string;
      disposition: 'created' | 'reused';
    }>;
    counts: {
      hypothesesForAsset: number;
      openUnknownsForAsset: number;
    };
  };
}

export function recordHypothesis(
  input: unknown,
  current: AnalysisSnapshot,
  createdAt = new Date().toISOString(),
  dataset: InvestigationDataset = syntheticDataset,
  sourceMode: InvestigationDataMode = 'synthetic_demo',
): RecordHypothesisMutation {
  const candidate =
    input && typeof input === 'object' && !Array.isArray(input)
      ? { ...input }
      : input;

  if (!validateInput(candidate)) {
    const detail = ajv.errorsText(validateInput.errors, { separator: '; ' });
    throw new Error(`Invalid record_hypothesis input: ${detail}`);
  }

  const parsed = candidate as RecordHypothesisInput;
  const statement = cleanText(parsed.statement);
  const unknownQuestions = parsed.unknowns.map(cleanText);
  const uniqueUnknownQuestions = new Set(unknownQuestions.map(normalized));

  if (!statement) {
    throw new Error('Invalid record_hypothesis input: statement is blank');
  }

  if (statement.length > 500) {
    throw new Error(
      'Invalid record_hypothesis input: statement exceeds 500 characters after normalization',
    );
  }

  if (
    unknownQuestions.some((question) => !question) ||
    uniqueUnknownQuestions.size !== unknownQuestions.length
  ) {
    throw new Error(
      'Invalid record_hypothesis input: unknowns must be non-blank and unique',
    );
  }

  if (unknownQuestions.some((question) => question.length > 240)) {
    throw new Error(
      'Invalid record_hypothesis input: unknown exceeds 240 characters after normalization',
    );
  }

  const asset = dataset.assets.find((item) => item.id === parsed.assetId);
  if (!asset) {
    throw new Error(`Unknown assetId: ${parsed.assetId}`);
  }

  const assetEvidenceIds = new Set(asset.evidenceIds);
  const invalidEvidenceIds = parsed.evidenceIds.filter(
    (id) => !assetEvidenceIds.has(id),
  );

  if (invalidEvidenceIds.length) {
    throw new Error(
      `Evidence IDs must belong to ${asset.id}: ${invalidEvidenceIds.join(', ')}`,
    );
  }

  const citedEvidence = dataset.evidence.filter((item) =>
    parsed.evidenceIds.includes(item.id),
  );

  if (citedEvidence.length !== parsed.evidenceIds.length) {
    throw new Error(`Missing evidence record for ${asset.id}`);
  }

  const observationText = new Set(
    citedEvidence.map((item) => normalized(item.observation)),
  );
  if (
    unknownQuestions.some((question) => observationText.has(normalized(question)))
  ) {
    throw new Error(
      'Unknowns must remain distinct from supporting observations',
    );
  }

  let nextUnknownId = nextId(
    current.unknowns.map((item) => item.id),
    'un',
  );
  const nextUnknowns = current.unknowns.map((item) => ({
    ...item,
    relatedEvidenceIds: [...item.relatedEvidenceIds],
  }));
  const linkedUnknowns: RecordHypothesisMutation['result']['linkedUnknowns'] =
    [];
  const linkedUnknownIds: string[] = [];

  for (const question of unknownQuestions) {
    const existingIndex = nextUnknowns.findIndex(
      (item) =>
        item.assetId === asset.id &&
        item.status === 'open' &&
        normalized(item.question) === normalized(question),
    );

    if (existingIndex >= 0) {
      const existing = nextUnknowns[existingIndex];
      const relatedEvidenceIds = Array.from(
        new Set([...existing.relatedEvidenceIds, ...parsed.evidenceIds]),
      );
      nextUnknowns[existingIndex] = { ...existing, relatedEvidenceIds };
      linkedUnknownIds.push(existing.id);
      linkedUnknowns.push({
        id: existing.id,
        question: existing.question,
        disposition: 'reused',
      });
      continue;
    }

    const created: UnknownRecord = {
      id: nextUnknownId,
      assetId: asset.id,
      question,
      relatedEvidenceIds: [...parsed.evidenceIds],
      status: 'open',
      createdAt,
    };
    nextUnknowns.push(created);
    linkedUnknownIds.push(created.id);
    linkedUnknowns.push({
      id: created.id,
      question: created.question,
      disposition: 'created',
    });
    nextUnknownId = nextId(
      [...nextUnknowns.map((item) => item.id), nextUnknownId],
      'un',
    );
  }

  const hypothesis: HypothesisRecord = {
    id: nextId(
      current.hypotheses.map((item) => item.id),
      'hyp',
    ),
    assetId: asset.id,
    statement,
    evidenceIds: [...parsed.evidenceIds],
    confidence: parsed.confidence,
    unknownIds: linkedUnknownIds,
    createdBy: 'agent',
    createdAt,
  };
  const nextHypotheses = [...current.hypotheses, hypothesis];

  return {
    hypothesis,
    nextAnalysis: {
      hypotheses: nextHypotheses,
      unknowns: nextUnknowns,
    },
    result: {
      disclosure: disclosureFor(sourceMode),
      status: 'recorded',
      assetId: asset.id,
      hypothesis,
      linkedUnknowns,
      counts: {
        hypothesesForAsset: nextHypotheses.filter(
          (item) => item.assetId === asset.id,
        ).length,
        openUnknownsForAsset: nextUnknowns.filter(
          (item) => item.assetId === asset.id && item.status === 'open',
        ).length,
      },
    },
  };
}

interface ToolRegistrationOptions {
  getAnalysisState: () => AnalysisSnapshot;
  getWorkspaceState?: () => {
    analysis: AnalysisSnapshot;
    dataset: InvestigationDataset;
    sourceMode: InvestigationDataMode;
  };
  onRecorded: (mutation: RecordHypothesisMutation, summary: string) => void;
}

export function registerRecordHypothesisTool({
  getAnalysisState,
  getWorkspaceState,
  onRecorded,
}: ToolRegistrationOptions): WebMcpRegistration {
  const registrations = new AbortController();

  const ready = (async () => {
    if (!document.modelContext) return false;

    await document.modelContext.registerTool(
      {
        name: 'record_hypothesis',
        title: 'Record supported hypothesis',
        description:
          'Record an interpretation for one asset using evidence IDs from get_asset_evidence. The hypothesis stays separate from observations, links explicit unknowns, changes only the local analysis workspace, and performs no network action.',
        inputSchema: recordHypothesisInputSchema,
        annotations: {
          readOnlyHint: false,
          untrustedContentHint: true,
        },
        execute: async (input, context) => {
          context?.signal?.throwIfAborted();
          const workspace = getWorkspaceState?.();
          const mutation = recordHypothesis(
            input,
            workspace?.analysis ?? getAnalysisState(),
            undefined,
            workspace?.dataset ?? syntheticDataset,
            workspace?.sourceMode ?? 'synthetic_demo',
          );
          context?.signal?.throwIfAborted();
          onRecorded(
            mutation,
            `Recorded ${mutation.hypothesis.id} with ${mutation.hypothesis.evidenceIds.length} evidence links and ${mutation.hypothesis.unknownIds.length} explicit unknowns`,
          );
          return mutation.result;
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
