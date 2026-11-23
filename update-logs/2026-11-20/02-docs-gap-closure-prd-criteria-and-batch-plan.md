# 02 — Record governance/constitution requirements and plan the docs-gap batch

## What changed
- PRDs gained unchecked criteria (docs-first, user-confirmed):
  - `docs/modules/distribution-cicd-module-prd.md`: agent-rules block in root governance files with kit-prefixed paths; `<!-- BEGIN ai-deck-kit -->` marker; stale nested/old-marker cleanup on upgrade; GEMINI.md when present.
  - `docs/modules/core-orchestration-module-prd.md`: `engine/CONSTITUTION.md`, ~10-line pointer block, skills read it first, verify cites articles, repo CLAUDE/AGENTS cite it.
  - `docs/modules/template-management-module-prd.md`: escalation ladder, manifest rationale, verify warnings (missing rationale, single-use, unbumped edit).
  - `docs/modules/design-primitives-module-prd.md`: verify flags SVG embedded/undeclared fonts.
- New plan `plans/261120-1942-docs-gap-closure-governance-constitution-and-preview-sidebar/` (9 phases) covering every unticked PRD criterion; preview-sidebar plan 261119-0957 folded in as phase 1.

## Why
User asked to batch the new governance/constitution work with the preview scrolling fix and all documented-but-unbuilt gaps.

## Follow-ups
- Done (user-confirmed 2026-11-23): registry clause dropped from the project-overview fresh-machine criterion and status line; plan phase 9 now targets a GitHub install only. No npm publishing for now.
- Done (user-confirmed): core-orchestration and template-management flipped to `partial` in PRD frontmatter, `docs/modules/README.md` and the project-overview module map.
- External: `agent-governance-setup` skill should keep foreign `BEGIN <tool>` regions verbatim.
