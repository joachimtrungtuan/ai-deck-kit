# Record open doc-review decisions

**What changed:** user answered every open question from the 2026-11-19 doc integrity review; decisions recorded in docs (no code changes).
- Export: planned stripping of Design Notes + Review Questions (unticked criterion in export PRD; notes in deck-format-spec, progressive-HTML FR). Speaker-notes stripping kept — presenter mode renders unstripped content on the dev server; only `vite.export.config.ts` strips.
- Template-mgmt PRD: unticked criteria for shipped manifests → `contentSchemaVersion` 3.2.0 and `template.origin` as optional deck-manifest schema field.
- Ownership: core-orchestration owns `init`/`upgrade`/`validate`; distribution, template-mgmt, presentation PRDs reference it.
- Design Primitives: unticked criterion for 2.x/3.x variant membership checks (`blocks[]` criterion already unticked).
- Annotation: `depends_on` + module map include preview; `agentation` corrected to runtime dependency.
- codebase-summary: Repomix "Generated" header removed (hand-maintained).
- Triage report B2/B5 marked resolved.

**Why:** close the review's open questions; docs-first record before any implementation.

**Follow-ups:** implement the new unticked criteria (export stripping, manifest bump, schema field, v2/v3 variant checks). Nothing committed.
