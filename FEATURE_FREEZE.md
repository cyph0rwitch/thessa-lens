# Hackathon feature freeze (historical)

THESSA Lens entered feature freeze on **August 28, 2026**. The freeze ended after the September 2026 submission; this document records the historical submission boundary.

## Frozen scope

The submission release contains:

- one synthetic network snapshot with eight assets;
- an evidence-first human workspace;
- four WebMCP tools;
- explicit Observed, Inferred, and Unknown states;
- evidence-linked local hypotheses;
- read-only, non-executing investigation-step drafts;
- an identical synthetic-data disclosure in the interface and every tool response;
- automated unit and golden-path browser tests; and
- a public static deployment.

## Allowed before submission

Only these changes may enter the submission branch:

- a reproduced release or judging blocker;
- a security, privacy, accessibility, or data-integrity fix;
- documentation, submission copy, screenshots, or demo-video support; or
- dependency metadata required to keep the frozen build reproducible.

Every code change must pass the full release checks in [docs/TESTING.md](docs/TESTING.md) before deployment.

## Deferred until after the hackathon

- importing user-provided reports;
- connectors to routers, inventory systems, or security products;
- live network discovery or scanning;
- authentication and multi-user collaboration;
- cloud persistence;
- automated execution of investigation steps; and
- additional WebMCP tools.

These items are roadmap ideas, not capabilities of the submitted product.
