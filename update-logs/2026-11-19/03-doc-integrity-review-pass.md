# Doc integrity review pass

## What changed

- Ran 19 independent single-doc reviews (Sonnet, one at a time, read-only). Reports: `plans/reports/doc-review-261119-1218-*.md`; triage + resolutions in `doc-review-261119-1218-consolidated-triage.md`.
- Applied triage section A (doc follows code) across: system PRD, modules README, CLAUDE/AGENTS status lines, Design Primitives / Presentation / Generation / Distribution / Export / Annotation / Preview / Template-management PRDs, system-architecture, codebase-summary, README, deployment-guide, deck-format-spec, export progressive-HTML FR doc, presentation-crafting `diagram-authoring.md` + `folder-structure.md`.
- Key corrections: `.build/` is export-only; diagram IR travels with `.deck`/`pack`, not HTML export; deck.json example + §6 validation rules match the validator; FR owners point to current files (asset table, CSP injection, Chrome lookup); FR-5 size reporting marked not implemented.
- Applied user decisions: unticked false criteria (5 PRDs now partial); exports documented as stripping Speaker Notes only; upgrade documented as main HEAD by default with latest-tag default as unticked criteria; no retroactive tags.
- Changelog: 1.5.2 dated 2026-11-16; untagged notes on 1.0.0, 1.4.1, 1.5.0, 1.5.1; new 1.0.1 and 1.0.2 entries (1.0.2 release has no assets); dropped "publishing approval-pending"; ENOTFOUND note marked historical.

## Why

User asked for an unbiased integrity pass before finalizing the docs reorganization.

## Follow-ups

- Open questions listed in the triage's "Unresolved questions".
- Lower-severity findings (FR doc status/version, M1–M5, L1–L11) not applied.
- "atomically" risk-mitigation lines in core-orchestration and presentation PRDs not verified against code.
- Nothing committed.
