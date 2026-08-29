# Testing and release verification

The THESSA release checks validate pure tool behavior, TypeScript contracts, the production bundle, and the complete browser workflow.

## Prerequisites

- Node.js 22.13 or newer
- pnpm
- Playwright's Chromium browser installed for the end-to-end check

Install the locked dependencies:

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

## Automated checks

Run the unit suite:

```bash
pnpm test
```

Run the TypeScript check and production build:

```bash
pnpm build
```

Run the golden-path browser test:

```bash
pnpm test:e2e
```

The E2E test installs a controlled `document.modelContext`, captures all registrations, and calls the tools in the expected sequence. It asserts:

- exactly four tools register;
- read-only and untrusted-content annotations are correct;
- the same synthetic-data disclosure appears in all four results;
- the focal asset and evidence bundle remain deterministic;
- the recorded hypothesis becomes visible in the UI;
- the drafted step reports that it was not executed; and
- **Reset demo** restores the initial state.

## Manual WebMCP acceptance test

1. Open [https://thessa-lens.pages.dev/](https://thessa-lens.pages.dev/) in ChatGPT's in-app browser or Chrome 149+ with `chrome://flags/#enable-webmcp-testing` enabled.
2. Confirm the page visibly says **Synthetic data only** and **4 tools ready**.
3. Ask the agent to list assets with `state: "needs_review"`.
4. Confirm it returns only `asset-07` and includes `disclosure.dataMode: "synthetic_demo"`.
5. Retrieve evidence for `asset-07`; confirm records `ev-17`, `ev-18`, and `ev-19` remain observations and the authorization question remains unknown.
6. Record one hypothesis citing those three evidence IDs and at least one explicit unknown.
7. Confirm the hypothesis appears under **Inferred**, not **Observed**.
8. Draft a read-only comparison step.
9. Confirm the response says `performed: false` and the UI says **Draft · not executed · human review required**.
10. Click **Reset demo** and confirm the local hypothesis and step disappear.

Do not enter credentials, private network details, or personal data during this test. The submitted build has no import feature and needs no test account.

## Release checklist

- [ ] `pnpm test` passes.
- [ ] `pnpm build` passes.
- [ ] `pnpm test:e2e` passes.
- [ ] `git diff --check` reports no whitespace errors.
- [ ] The deployment is tied to the intended Git commit.
- [ ] The public URL returns HTTP 200 while signed out.
- [ ] The public bundle contains the disclosure and four tool registrations.
- [ ] No local configuration, credentials, real network evidence, or generated test artifacts are tracked.
