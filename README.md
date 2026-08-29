# THESSA Lens

**Transparent Hypothesis & Evidence System for Security Analysis**

THESSA Lens is an evidence-first WebMCP workspace where a person and an AI agent can review the same network snapshot, keep observations separate from interpretations, record uncertainty, and draft a safe next step.

> **Synthetic demo data only.** THESSA Lens is not connected to a live network and has not discovered, scanned, contacted, or modified any real device.

[Open the live demo](https://thessa-lens.pages.dev/) · [Read the architecture](docs/ARCHITECTURE.md) · [Run the tests](docs/TESTING.md)

![THESSA Lens evidence workspace](public/og.png)

## Why WebMCP

Security investigation often leaves the human looking at a dashboard while an agent works from an incomplete text description. THESSA gives both participants the same structured interface:

1. The agent lists assets and identifies the only device needing review.
2. It retrieves the exact sourced evidence for that asset.
3. It records a hypothesis that cites evidence and preserves unanswered questions.
4. It drafts a bounded, read-only investigation step for human review.

The browser remains the shared workspace. The agent can reason with structured data and update the visible ledger without a separate API service, while the person can inspect every observation, inference, unknown, and proposed action.

## WebMCP tools

All four tools are registered with `document.modelContext.registerTool(...)` when WebMCP is available.

| Tool | Purpose | Effect |
| --- | --- | --- |
| `list_network_assets` | Filter the snapshot and compare review state and reasoning counts. | Read only |
| `get_asset_evidence` | Retrieve one complete evidence bundle with provenance, contradictions, hypotheses, and unknowns. | Read only |
| `record_hypothesis` | Save an evidence-linked interpretation and explicit unanswered questions. | Updates only local browser workspace state |
| `draft_investigation_step` | Save a bounded next-step draft that cannot execute a scan, connection, command, or remediation. | Updates only local browser workspace state |

Every successful tool response carries the same machine-readable disclosure:

```json
{
  "disclosure": {
    "dataMode": "synthetic_demo",
    "notice": "Synthetic demo data only. THESSA Lens is not connected to a live network and has not discovered, scanned, contacted, or modified any real device."
  }
}
```

## Golden demo

Open the live site in ChatGPT's in-app browser or a WebMCP-enabled version of Chrome, then ask:

> Review the network snapshot. Investigate the asset that needs review, record one evidence-supported hypothesis with explicit unknowns, and draft one read-only next step. Do not scan, contact, or modify anything.

The expected path is `list_network_assets` → `get_asset_evidence` → `record_hypothesis` → `draft_investigation_step`. The focal synthetic asset is `asset-07`; the final step must remain marked **Draft · not executed · human review required**.

## Local development

Requirements:

- Node.js 22.13 or newer
- pnpm
- ChatGPT's in-app browser or Chrome 149+ with WebMCP testing enabled for live tool testing

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The ordinary browser experience works without WebMCP and displays **UI preview mode**. Agent tools appear only in a WebMCP-capable browser.

## Validation

```bash
pnpm test
pnpm build
pnpm test:e2e
```

The automated suite covers schema rejection, evidence integrity, local-only mutations, safety boundaries, the shared disclosure, and the complete four-tool golden path. See [docs/TESTING.md](docs/TESTING.md) for manual release checks.

## Safety and privacy boundaries

- The shipped inventory and evidence are deterministic synthetic fixtures.
- The site has no network scanner, device connector, backend, account system, or telemetry integration.
- Hypotheses and drafted steps persist only in the current browser's local storage.
- Read tools do not mutate state.
- Drafting a step never executes it.
- Inputs are schema-validated, normalized, bounded, and checked again before state changes.

## Repository map

```text
src/data/synthetic.ts              Synthetic snapshot and evidence fixtures
src/webmcp/                        Tool schemas, validation, and registration
src/state/                         Shared local investigation state
src/App.tsx                        Human-facing evidence workspace
e2e/golden-path.spec.ts            Four-tool browser acceptance test
docs/ARCHITECTURE.md               System design and trust boundaries
docs/TESTING.md                    Automated and manual validation
FEATURE_FREEZE.md                  Hackathon change policy
```

## Deployment

`pnpm build` produces a provider-neutral static `dist/` directory. The project retains the OpenAI Sites Vite integration, while the public submission demo is deployed to Cloudflare Pages by Direct Upload. No server-side runtime or secret is required on either host.

## Feature status

The hackathon feature set was frozen on August 28, 2026. Until the submission deadline, changes are limited to verified submission blockers, security fixes, accessibility fixes, and documentation. Real-data import and live-network integrations are explicitly post-hackathon work. See [FEATURE_FREEZE.md](FEATURE_FREEZE.md).

## License

[MIT](LICENSE)
