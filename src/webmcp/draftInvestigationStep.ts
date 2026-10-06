import Ajv2020 from 'ajv/dist/2020';
import {
  syntheticDataset,
  type InvestigationDataset,
  type InvestigationStepRecord,
} from '../data/synthetic';
import type { WebMcpRegistration } from './listNetworkAssets';
import {
  disclosureFor,
  type DataDisclosure,
  type InvestigationDataMode,
} from './disclosure';

interface DraftInvestigationStepInput {
  assetId: string;
  objective: string;
  method: string;
  expectedEvidence: string;
  safety: 'read_only';
}

export const draftInvestigationStepInputSchema = {
  type: 'object',
  properties: {
    assetId: {
      type: 'string',
      pattern: '^asset-[A-Za-z0-9_-]+$',
      description: 'Stable asset identifier returned by list_network_assets.',
    },
    objective: {
      type: 'string',
      minLength: 1,
      maxLength: 240,
    },
    method: {
      type: 'string',
      minLength: 1,
      maxLength: 500,
      description:
        'A bounded observation or comparison that performs no command, scan, connection, or change.',
    },
    expectedEvidence: {
      type: 'string',
      minLength: 1,
      maxLength: 500,
    },
    safety: {
      type: 'string',
      enum: ['read_only'],
    },
  },
  required: ['assetId', 'objective', 'method', 'expectedEvidence', 'safety'],
  additionalProperties: false,
} as const;

const ajv = new Ajv2020({ allErrors: true });
const validateInput = ajv.compile(draftInvestigationStepInputSchema);

const prohibitedActionPatterns = [
  /\b(?:reboot|restart|power\s*cycle|factory\s*reset|quarantine|isolate|block|disable|delete|remove|install|uninstall|patch|upgrade|modify|alter|remediate)\b/i,
  /\b(?:run|perform|start|launch|conduct)\s+(?:an?\s+)?(?:(?:network|port)\s+)?(?:scan|probe|sweep)\b/i,
  /\b(?:capture|sniff)\s+(?:network\s+)?(?:traffic|packets?)\b/i,
  /\b(?:run|execute|launch)\s+(?:an?\s+)?(?:command|script|shell)\b/i,
  /\b(?:connect|authenticate|log\s*in)\s+(?:to|with|using)\b/i,
  /\bssh\s+(?:to|into)\b/i,
  /\b(?:nmap|masscan|arp-scan|tcpdump|tshark|wireshark|telnet|exploit)\b/i,
  /\b(?:collect|request|obtain|enter|use|retrieve|export)\s+(?:the\s+)?(?:(?:owner|device|administrator|admin|user)\s+)?(?:password|credentials?|token|private\s+key)\b/i,
];

const prohibitedControlCharacters =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function cleanText(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ');
}

function nextStepId(steps: InvestigationStepRecord[]) {
  const highest = steps.reduce((current, step) => {
    const match = /^step-(\d+)$/.exec(step.id);
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);

  return `step-${String(highest + 1).padStart(2, '0')}`;
}

export interface DraftInvestigationStepMutation {
  step: InvestigationStepRecord;
  activitySummary: string;
  result: {
    disclosure: DataDisclosure;
    status: 'drafted';
    assetId: string;
    step: InvestigationStepRecord;
    execution: {
      performed: false;
      state: 'not_executed';
    };
    counts: {
      draftStepsForAsset: number;
    };
  };
}

export function draftInvestigationStep(
  input: unknown,
  currentSteps: InvestigationStepRecord[],
  createdAt = new Date().toISOString(),
  dataset: InvestigationDataset = syntheticDataset,
  sourceMode: InvestigationDataMode = 'synthetic_demo',
): DraftInvestigationStepMutation {
  const candidate =
    input && typeof input === 'object' && !Array.isArray(input)
      ? { ...input }
      : input;

  if (!validateInput(candidate)) {
    const detail = ajv.errorsText(validateInput.errors, { separator: '; ' });
    throw new Error(`Invalid draft_investigation_step input: ${detail}`);
  }

  const parsed = candidate as DraftInvestigationStepInput;
  const rawProse = [parsed.objective, parsed.method, parsed.expectedEvidence];
  const objective = cleanText(parsed.objective);
  const method = cleanText(parsed.method);
  const expectedEvidence = cleanText(parsed.expectedEvidence);

  if (
    !objective ||
    !method ||
    !expectedEvidence ||
    objective.length > 240 ||
    method.length > 500 ||
    expectedEvidence.length > 500 ||
    rawProse.some((value) => prohibitedControlCharacters.test(value))
  ) {
    throw new Error(
      'Invalid draft_investigation_step input: text fields cannot be blank, exceed normalized length limits, or contain control characters',
    );
  }

  const asset = dataset.assets.find((item) => item.id === parsed.assetId);
  if (!asset) {
    throw new Error(`Unknown assetId: ${parsed.assetId}`);
  }

  const proposedAction = `${objective} ${method} ${expectedEvidence}`;
  if (prohibitedActionPatterns.some((pattern) => pattern.test(proposedAction))) {
    throw new Error(
      'Investigation step must remain read-only and non-executing',
    );
  }

  const step: InvestigationStepRecord = {
    id: nextStepId(currentSteps),
    assetId: asset.id,
    objective,
    method,
    expectedEvidence,
    safety: 'read_only',
    status: 'draft',
    createdBy: 'agent',
    createdAt,
  };

  return {
    step,
    activitySummary: `Drafted ${step.id} for ${asset.label} · read only · not executed`,
    result: {
      disclosure: disclosureFor(sourceMode),
      status: 'drafted',
      assetId: asset.id,
      step,
      execution: {
        performed: false,
        state: 'not_executed',
      },
      counts: {
        draftStepsForAsset:
          currentSteps.filter((item) => item.assetId === asset.id).length + 1,
      },
    },
  };
}

interface ToolRegistrationOptions {
  getSteps: () => InvestigationStepRecord[];
  getWorkspaceState?: () => {
    dataset: InvestigationDataset;
    sourceMode: InvestigationDataMode;
  };
  onDrafted: (
    mutation: DraftInvestigationStepMutation,
    summary: string,
  ) => void;
}

export function registerDraftInvestigationStepTool({
  getSteps,
  getWorkspaceState,
  onDrafted,
}: ToolRegistrationOptions): WebMcpRegistration {
  const registrations = new AbortController();

  const ready = (async () => {
    if (!document.modelContext) return false;

    await document.modelContext.registerTool(
      {
        name: 'draft_investigation_step',
        title: 'Draft read-only investigation step',
        description:
          'Draft one bounded, human-reviewable next step for an asset. This tool accepts only read-only comparison or observation methods, writes only to the local THESSA workspace, and never executes a command, scan, connection, or remediation.',
        inputSchema: draftInvestigationStepInputSchema,
        annotations: {
          readOnlyHint: false,
          untrustedContentHint: true,
        },
        execute: async (input, context) => {
          context?.signal?.throwIfAborted();
          const workspace = getWorkspaceState?.();
          const mutation = draftInvestigationStep(
            input,
            getSteps(),
            undefined,
            workspace?.dataset ?? syntheticDataset,
            workspace?.sourceMode ?? 'synthetic_demo',
          );
          context?.signal?.throwIfAborted();
          onDrafted(
            mutation,
            mutation.activitySummary,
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
