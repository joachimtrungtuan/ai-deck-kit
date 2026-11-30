# Medium and minor fixes from the re-review of docs-gap-closure phases 1–6

Follows `01-review-loop-implemented-phases.md`. Same plan and branch (`feat/docs-gap-closure`).

## What changed

One commit per fix, each with a regression test that fails without the fix:

- `df9700a` — validator: under the keyed `backgroundVariants` form, a slide type with no entry fell back to the union of every type's variants, so one type's variants leaked to another. Keyed manifests now use only that type's list; the 1.x array form still applies deck-wide (`validate-slide-content.mjs`). A plan-phase reference was also removed from a nearby comment.
- `91b0116` — templates: `collectBundleHashes` skipped dotfiles but still hashed dot-directories (`.git`, `.cache`). They are now skipped too (`lib/templates.ts`).
- `e762b58` — verify: the SVG font check stripped whole `<style>` blocks, so a CSS rule like `text { font-family: X }` was never checked. Now only `@font-face { … }` rules are stripped (`lib/template-hygiene.ts`). A plan-phase reference was also removed from a comment.

## Verification

`npm test` (285 pass), `build:check`, `lint`, `typecheck`, `validate` all pass.

## Follow-ups / unresolved

- `usageWarnings` warns on any slide type used by zero or one slide across all decks. A workspace with one deck therefore gets a warning for `title`. This matches the PRD's single-use rule, but it may be noisy. Changing it is a spec decision for the user.
- Older plan-phase references from a previous plan remain in `validate-slide-content.mjs` (header and the v1 compatibility block). They are outside this review's scope.
