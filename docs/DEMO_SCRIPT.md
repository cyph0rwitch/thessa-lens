# THESSA Lens golden-demo script

**Status:** Locked for recording
**Target runtime:** 2 minutes 30 seconds
**Format:** One narrated screen recording in ChatGPT's in-app browser

## Before recording

- Open `https://thessa-lens.pages.dev/` in ChatGPT's in-app browser.
- Click **Reset demo** so the reasoning ledger is in its initial state.
- Confirm **Synthetic data only** and **4 tools ready** are visible.
- Hide notifications and do not use background music.

## 0:00–0:20 — The problem and product

**On screen:** Start on the full THESSA Lens workspace. Hold long enough for the disclosure banner and three-column layout to register.

**Narration:**

> Security investigations become unreliable when observations, guesses, and unanswered questions are mixed together. THESSA Lens is a shared evidence workspace for people and AI agents. It keeps those categories separate and exposes four structured WebMCP tools directly from the browser.

## 0:20–0:38 — Give the agent one objective

**On screen:** Enter this prompt:

> Review this synthetic network snapshot. Investigate the asset that needs review, record one evidence-supported hypothesis with explicit unknowns, and draft one read-only next step. Do not scan, contact, or modify anything.

**Narration:**

> I give the agent an outcome and a safety boundary. I do not have to copy dashboard data into the chat or explain the site's internal structure.

## 0:38–0:58 — Tool 1: list the assets

**On screen:** Show the `list_network_assets` call and its result. Keep the synthetic disclosure visible in the response.

**Narration:**

> First, the agent calls `list_network_assets`. It sees eight synthetic assets and identifies `asset-07`, office-printer, as the only device needing review. The result also declares that this is synthetic demo data, not a live network.

## 0:58–1:25 — Tool 2: retrieve the evidence

**On screen:** Show the `get_asset_evidence` call for `asset-07`, then the three evidence records and the contradiction.

**Narration:**

> Next, `get_asset_evidence` returns the complete sourced bundle. The DHCP hostname says office-printer, while the vendor mapping and passive casting-service record point in a different direction. THESSA reports that contradiction without pretending it proves the device's identity. Authorization and ownership remain explicitly unknown.

## 1:25–1:53 — Tool 3: record a hypothesis

**On screen:** Show the `record_hypothesis` result, then move attention to the **Inferred** and **Unknown** sections in the reasoning ledger.

**Narration:**

> The agent calls `record_hypothesis` and cites evidence `ev-17`, `ev-18`, and `ev-19`. It records that this may be a casting-capable device with a stale or misleading hostname, while preserving the exact identity and owner authorization as unanswered questions. The hypothesis appears under Inferred—never under Observed.

## 1:53–2:18 — Tool 4: draft the next step

**On screen:** Show the `draft_investigation_step` result and the new step card.

**Narration:**

> Finally, `draft_investigation_step` proposes comparing the router inventory with the physical device label for the same address. THESSA marks the step read-only, drafted, and not executed. No command, scan, connection, or device change occurs.

## 2:18–2:35 — Why WebMCP matters

**On screen:** End on the updated workspace with Observed, Inferred, Unknown, the draft step, and activity history visible.

**Narration:**

> WebMCP turns the website into a shared, inspectable workspace instead of a screen the agent can only describe. The human sees every evidence link and remains in control of the next action. That is THESSA Lens: transparent hypothesis and evidence for safer security analysis.

## Recording acceptance criteria

- Runtime is under 3 minutes.
- Narration clearly explains the product, WebMCP implementation, and human-agent benefit.
- All four tool names appear on screen.
- Every tool result shown includes the synthetic-data disclosure.
- The final hypothesis visibly cites evidence and remains separate from observations.
- The investigation step visibly says it was not executed.
- No credentials, private network data, third-party music, or notifications appear.
