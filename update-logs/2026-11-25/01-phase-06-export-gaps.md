# Phase 6 — Export gaps

## What changed

Implemented phase 6 of the docs-gap-closure batch (plan `261120-1942`), ticking the last four open criteria in `docs/modules/export-package-module-prd.md` §7:

1. **Validator auto-run** — `export-standalone-html.mjs` now runs `validate-slide-content.mjs` before rendering; errors abort the export, warnings print. A `--skip-validate` flag exists only for test fixtures with intentionally incomplete decks.
2. **Unreferenced-asset warning** — export warns about declared `assets:` entries no slide renders. New `declaredAssetKeys` + `unreferencedDeclaredAssets` in `engine/preview-app/deck-asset-table.ts`, emitted from `vite-deck-plugin.ts` when `stripNotes` is on (export only; dev preview stays quiet).
3. **Size report** — export always prints total output size; a non-blocking warning above 25 MB lists the five largest files. Helper: `engine/skills/presentation-crafting/scripts/export-html-size-report.mjs`.
4. **Strip list extended** — `stripSpeakerNotes` → `stripPresenterSections` (`engine/preview-app/strip-presenter-sections.ts`); export now strips `### Speaker Notes`, `### Design Notes` and `### Review Questions`. Presenter mode unaffected.

## Why

These were the unticked PRD criteria recorded for export; phase 6 of the batch plan. With all of §7 ticked, the export-package PRD flipped to `status: shipped` (frontmatter, `docs/modules/README.md`, project-overview module map).

## Validation

`npm test` (277 pass), `npm run typecheck`, `npm run lint`, `npm run build:check`, `npm run validate` — all green.

## Follow-ups

- Phase 7 (release-tag default + upgrade gate) is next in the batch plan; it depends on phase 2, already complete.
- Browser check for export phases per validation gate: covered by the headless CSP check inside the export plus the new export integration tests running real builds.
- Docs drift fixed alongside the rename: `docs/codebase-summary.md` and `docs/modules/presenter-module-prd.md` now point at `strip-presenter-sections.ts`.
