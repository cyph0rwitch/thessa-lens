import { expect, test } from '@playwright/test';

const syntheticDisclosure = {
  dataMode: 'synthetic_demo',
  notice:
    'Synthetic demo data only. THESSA Lens is not connected to a live network and has not discovered, scanned, contacted, or modified any real device.',
};

interface CapturedTool {
  name: string;
  annotations?: {
    readOnlyHint?: boolean;
    untrustedContentHint?: boolean;
  };
  execute: (
    input: unknown,
    context?: { signal?: AbortSignal },
  ) => Promise<unknown>;
}

test('completes the four-tool evidence-first golden path', async ({ page }) => {
  await page.addInitScript(() => {
    const tools = new Map<string, CapturedTool>();
    const modelContext = {
      registerTool: async (
        tool: CapturedTool,
        options?: { signal?: AbortSignal },
      ) => {
        tools.set(tool.name, tool);
        options?.signal?.addEventListener(
          'abort',
          () => tools.delete(tool.name),
          { once: true },
        );
      },
    };

    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: modelContext,
    });
    Object.defineProperty(window, '__thessaWebMcpTools', {
      configurable: true,
      value: tools,
    });
    window.localStorage.clear();
  });

  await page.goto('/');

  await expect(page.getByText('4 tools ready', { exact: true })).toBeVisible();
  await expect(page.getByText('Synthetic data only.', { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __thessaWebMcpTools: Map<string, CapturedTool>;
            }
          ).__thessaWebMcpTools.size,
      ),
    )
    .toBe(4);

  const annotations = await page.evaluate(() => {
    const tools = (
      window as unknown as {
        __thessaWebMcpTools: Map<string, CapturedTool>;
      }
    ).__thessaWebMcpTools;

    return Object.fromEntries(
      [...tools].map(([name, tool]) => [name, tool.annotations]),
    );
  });

  expect(annotations).toEqual({
    list_network_assets: {
      readOnlyHint: true,
      untrustedContentHint: false,
    },
    get_asset_evidence: {
      readOnlyHint: true,
      untrustedContentHint: true,
    },
    record_hypothesis: {
      readOnlyHint: false,
      untrustedContentHint: true,
    },
    draft_investigation_step: {
      readOnlyHint: false,
      untrustedContentHint: true,
    },
  });

  const run = await page.evaluate(async () => {
    const tools = (
      window as unknown as {
        __thessaWebMcpTools: Map<string, CapturedTool>;
      }
    ).__thessaWebMcpTools;
    const call = async (name: string, input: unknown) => {
      const tool = tools.get(name);
      if (!tool) throw new Error(`Missing WebMCP tool: ${name}`);
      return tool.execute(input);
    };
    const startedAt = performance.now();

    const listed = await call('list_network_assets', {
      state: 'needs_review',
      limit: 20,
    });
    const evidence = await call('get_asset_evidence', {
      assetId: 'asset-07',
    });
    const hypothesis = await call('record_hypothesis', {
      assetId: 'asset-07',
      statement: 'The inventory label may be stale or incorrect.',
      evidenceIds: ['ev-17', 'ev-18', 'ev-19'],
      confidence: 'medium',
      unknowns: [
        'Whether this device is authorized or recognized by its owner.',
        'Whether the inventory label was intentionally assigned.',
      ],
    });
    const step = await call('draft_investigation_step', {
      assetId: 'asset-07',
      objective: 'Verify the device identity without changing it.',
      method: 'Compare the router inventory and physical device label.',
      expectedEvidence:
        'A matching MAC address and owner-confirmed device identity.',
      safety: 'read_only',
    });

    return {
      durationMs: performance.now() - startedAt,
      listed,
      evidence,
      hypothesis,
      step,
    };
  });

  expect(run.durationMs).toBeLessThan(90_000);
  expect(run.listed).toMatchObject({
    disclosure: syntheticDisclosure,
    totalMatching: 1,
    assets: [{ id: 'asset-07', reviewState: 'needs_review' }],
  });
  expect(run.evidence).toMatchObject({
    disclosure: syntheticDisclosure,
    asset: { id: 'asset-07' },
    counts: { observations: 3, hypotheses: 0, unknowns: 1 },
  });
  expect(run.hypothesis).toMatchObject({
    disclosure: syntheticDisclosure,
    status: 'recorded',
    hypothesis: { id: 'hyp-01', evidenceIds: ['ev-17', 'ev-18', 'ev-19'] },
  });
  expect(run.step).toMatchObject({
    disclosure: syntheticDisclosure,
    status: 'drafted',
    step: { id: 'step-01', safety: 'read_only', status: 'draft' },
    execution: { performed: false, state: 'not_executed' },
  });

  await expect(page.getByText('hyp-01', { exact: true })).toBeVisible();
  await expect(
    page.getByText('The inventory label may be stale or incorrect.'),
  ).toBeVisible();
  await expect(page.getByText('step-01', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Draft · not executed · human review required'),
  ).toBeVisible();
  await expect(
    page.getByText('draft_investigation_step', { exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(
    page.getByText('No hypothesis has been recorded.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('No investigation step has been drafted.', { exact: true }),
  ).toBeVisible();

  test.info().annotations.push({
    type: 'golden-path-duration',
    description: `${run.durationMs.toFixed(1)} ms`,
  });
});

test('imports a validated full investigation snapshot locally', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
  });

  await page.goto('/');
  await page.getByLabel('Import JSON snapshot').setInputFiles({
    name: 'imported-test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'thessa-investigation',
        version: 1,
        state: {
          selectedAssetId: 'asset-custom',
          dataset: {
            snapshot: {
              id: 'snapshot-imported-test',
              label: 'Imported test network',
              collectedAt: '2026-10-05T12:00:00Z',
            },
            assets: [{
              id: 'asset-custom',
              label: 'lab-sensor',
              type: 'Sensor',
              address: '10.0.0.10',
              vendor: 'Example Vendor',
              reviewState: 'reviewed',
              evidenceIds: ['ev-custom'],
              unknownIds: [],
            }],
            evidence: [{
              id: 'ev-custom',
              assetId: 'asset-custom',
              sourceType: 'Inventory record',
              observedAt: '2026-10-05T12:00:01Z',
              observation: 'The sensor is listed in the imported inventory.',
              provenance: 'User-provided test fixture',
              collectionMethod: 'Imported JSON',
            }],
            evidenceConflicts: [],
          },
          hypotheses: [],
          unknowns: [],
          steps: [],
          activity: [],
        },
      }),
    ),
  });

  await expect(page.getByText('Imported test network', { exact: true })).toBeVisible();
  await expect(page.getByText('Imported local data.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'lab-sensor', exact: true })).toBeVisible();
  await expect(page.getByText('Local only', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(page.getByText('Synthetic data only.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'office-printer', exact: true })).toBeVisible();
});
