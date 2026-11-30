# Review loop over implemented phases of docs-gap-closure plan

Plan: `plans/261120-1942-docs-gap-closure-governance-constitution-and-preview-sidebar/` (phases 1–6 implemented; 7–9 pending, out of scope). Branch `feat/docs-gap-closure`.

## What changed

Review → fix loop, repeated until a pass surfaced no major issues. Fixes (one commit each, each with a regression test):

- `bb23c8e` — agent-rules: the kit-folder GEMINI.md block was dropped and its constitution path resolved against the wrong root. Now kept, and the path is resolved locally (`engine/cli/lib/project-agent-rules.ts`).
- `cf07fbb` — slide types recorded as `{ name, rationale }` broke `slide add`, `deck retemplate` and the preview's template loading, which all expected plain strings. They now read names via `slideTypeNames` / `variantName` (`commands/presentation.ts`, `lib/deck-template-sync.ts`, `preview-app/template-definition-loading.ts`).
- `04bca40` — `aideck guidance sync` rewrites `schema-guidance.md` (and may write `.backup` files), which made the next `verify` falsely report an unbumped template edit. The generated guidance files are now left out of `templateContentHash`. Guidance derives from the manifest, which is already hashed (`lib/templates.ts`).
- `da0b52d` — a declared asset written as `./assets/x.png` was normalized to `assets/./assets/x.png`, which produced a false "unreferenced asset" export warning. The leading `./` is now stripped (`preview-app/deck-asset-table.ts`).

Reviewed with no change needed: verify article citations, refusal to rehash or bump shipped templates, slide-header matching in template hygiene, and the variant flattening in the validators.

## Verification

`npm test` (282 pass), `build:check`, `lint`, `typecheck`, `validate` all pass.

## Follow-ups

None from the review. Phases 7–9 remain pending per plan.
