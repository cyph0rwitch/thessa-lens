# Architecture

THESSA Lens is a static React application with a WebMCP tool layer and a shared browser-local investigation model. It has no backend and no connection to a real network. The active dataset is either the built-in synthetic fixture or a validated local JSON import.

## System flow

```mermaid
flowchart LR
  F[Synthetic or imported fixtures] --> T[Pure tool functions]
  T --> W[WebMCP registrations]
  W <--> A[AI agent]
  T --> S[Browser-local investigation state]
  S <--> U[React evidence workspace]
  H[Human reviewer] <--> U
```

The same state is visible through the human interface and the registered tools. A hypothesis recorded by an agent immediately appears in the reasoning ledger; subsequent read calls include it as an inference rather than converting it into an observation.

## Main components

### Active evidence dataset

[`src/data/synthetic.ts`](../src/data/synthetic.ts) defines the dataset types and deterministic synthetic fixture. The active dataset is carried in shared browser state so the same tools and UI can operate on a validated local import without a backend.

### Tool boundary

[`src/webmcp/`](../src/webmcp/) contains one module per tool. Each module keeps three responsibilities close together:

1. JSON Schema input contract;
2. pure validation and result construction; and
3. `document.modelContext.registerTool(...)` integration.

The shared [`disclosure.ts`](../src/webmcp/disclosure.ts) disclosure is placed in every successful response so an agent never has to infer whether the evidence is synthetic or imported local data.

### Investigation state

[`src/state/investigationModel.ts`](../src/state/investigationModel.ts) contains the deterministic reducer. [`src/state/investigation.tsx`](../src/state/investigation.tsx) hydrates and persists the workspace in browser local storage.

Only two tools change this state:

- `record_hypothesis` appends an evidence-linked hypothesis and creates or reuses explicit unknown records.
- `draft_investigation_step` appends a draft for human review.

Neither tool performs an external side effect. Resetting the demo removes imported data and local analysis and returns to the fixed initial snapshot. Imports are validated before replacement and remain in browser local storage.

### Human workspace

[`src/App.tsx`](../src/App.tsx) renders the asset list, sourced observations, reasoning ledger, draft steps, and activity history. It also owns tool registration so all callbacks use the current shared state.

## Tool sequence

| Order | Tool | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `list_network_assets` | Active assets plus reasoning counts | Nothing |
| 2 | `get_asset_evidence` | Evidence and current analysis for one asset | Nothing |
| 3 | `record_hypothesis` | Valid asset evidence and current analysis | Browser-local hypothesis and unknown records |
| 4 | `draft_investigation_step` | Valid asset and current draft list | Browser-local draft step |

The tools use stable IDs (`asset-*`, `ev-*`, `hyp-*`, `un-*`, and `step-*`) so an agent can cite rather than paraphrase records between calls.

## Trust boundaries

### Untrusted text

Evidence, hypotheses, unknowns, and drafted prose are treated as untrusted content. Inputs are restricted by JSON Schema, normalized with Unicode NFKC, length-checked after normalization, and rejected if they violate cross-record or safety invariants.

### Evidence integrity

`get_asset_evidence` fails closed if an asset bundle references evidence or unknown IDs outside that asset. `record_hypothesis` rejects evidence IDs that do not belong to the target asset and keeps supporting observations separate from unanswered questions.

### Non-execution boundary

`draft_investigation_step` accepts only `safety: "read_only"` and rejects text that proposes commands, scans, connections, credential collection, packet capture, remediation, or device changes. Its response always reports:

```json
{
  "execution": {
    "performed": false,
    "state": "not_executed"
  }
}
```

This is a guardrail for the submitted synthetic workspace, not a general-purpose security policy engine.

## Deployment boundary

Vite builds static HTML, CSS, JavaScript, and image assets into `dist/`. The OpenAI Sites Vite plugin keeps the source compatible with ChatGPT Sites, and Cloudflare Pages serves the public submission build. The application requires no environment variables, credentials, database, worker, or server-side function.
