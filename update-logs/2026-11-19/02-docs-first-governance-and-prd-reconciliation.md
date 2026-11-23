# Docs-first governance and PRD reconciliation

## What changed

- `CLAUDE.md` and `AGENTS.md` (kept in lockstep): new "Docs-First Workflow (required)" section. A new or changed requirement is recorded in the owning PRD, after the user confirms, before it is planned or coded. Plans link to the doc section they implement and copy its criteria. A feature is done only when its PRD criterion is ticked and the status is accurate. Docs drift is treated as a bug.
- `docs/project-overview-pdr.md` rewritten as the System PRD: vision, cross-module functional and non-functional requirements, and a module map with a status per module.
- Every module PRD checked against source, tests and update logs. Each edited PRD is at v0.2.0, with plan-phase references removed and §7 as checkboxes.
  - Final status: every module is shipped except two that stay partial. Preview has the two sidebar criteria open. Export & Package has the missing-asset check open.
- False claims fixed:
  - `present` validates the deck. It does not; `--export` only rebuilds a missing or stale export.
  - Export refuses an invalid deck. It does not run validators.
  - Annotation validation reports counts. It reports a flat list.
  - The preview is read-only. It has had a field editor that writes to `content.md`.
  - A stale release-verification note.
- `docs/modules/README.md`: added the Presenter row, a status column and the presenter dependency line.

## Why

The user asked for docs-first governance and for the module docs to match the shipped code.

## Follow-ups

- Open backlog: the preview sidebar plan (`plans/261119-0957-…`) and the export missing-asset check.
- Code drift, reported but not fixed: the `gen` no-slug usage error doesn't mention `--outline`, and the starter template prints a flow-style validator warning.
- No product code changed. Nothing is committed.

## User decisions (recheck)

- Validation stays a manual step: `export` and `present` don't validate first.
- Presenter's manual checks were confirmed in real use, so Presenter is now shipped.
- Typed YAML data-schema validation was dropped as out of scope, so Design Primitives is now shipped.
- The extra annotation checks were dropped: Design Notes and Review Questions rules, grouped counts, and blocking export. Annotation is now shipped.
- `docs/development-roadmap.md` was deleted, along with its references. The open PRD criteria are the backlog, and the changelog holds the history.
- Export & Package: the PDF morph and byte-reproducible pack criteria were dropped. Only the missing-asset pre-check stays open, and running the validator remains manual.
- Generation: all four open criteria were dropped, so Generation is now shipped.
- `docs/journals/` was deleted. The Clarity Courseware journal's decisions and reflection were moved into `update-logs/2026-07-25/02-add-clarity-courseware-template.md` first.
