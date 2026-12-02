# Shipped templates use content schema 3.2.0; gen scaffold fails cleanly

## What changed
- `linear-dark` and `swiss-modern` manifests: `contentSchemaVersion` 3.1.0 → 3.2.0 (matches the engine), `templateVersion` 3.4.0 → 3.5.0, `contentHash` recorded (the unbumped-edit baseline).
- No `layoutVariants`/`backgroundVariants` added: neither shipped template's layouts implement a layout or background variant (grep for "variant" in both bundles is empty), so there is nothing to declare.
- `engine/schemas/deck-manifest.schema.json`: `template.origin` (`project` | `shipped`) declared as optional; `aideck new` already writes it.
- `aideck gen scaffold`: reads and parses the outline before creating the deck. A missing file (`Outline file not found`) or a heading-less outline now fails with no partial deck left behind. Usage text names `--outline`.
- New test `engine/cli/tests/gen-scaffold-outline.test.ts` (stub per section, deck.json ↔ content.md in sync, both error paths).
- Docs: template-management and generation PRD criteria ticked; template-management, generation, presentation and distribution-cicd PRDs have no open criteria and are now `shipped` (PRD frontmatter, `docs/modules/README.md`, project-overview module map). Stale 3.1.0/3.4.0 references fixed in `docs/deployment-guide.md` and `docs/codebase-summary.md`. Plan phases 7–8 marked completed.

## Why
Closes the open template-management and generation criteria in the docs-gap-closure plan.

## Follow-ups
- Fresh-machine install check and the 1.6.0 release (last plan phase).
- Design Primitives stays `partial`: `blocks:` rendering on 2.x/3.x decks is out of scope by decision.
