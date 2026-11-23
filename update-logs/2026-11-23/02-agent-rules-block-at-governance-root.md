# Agent-rules block at the project's governance root

## What changed

Batch plan 261120-1942, phase 2. `engine/cli/lib/project-agent-rules.ts`:

- **Governance root:** new `resolveGovernanceRoot(workspaceRoot)` — walk up from the workspace (itself included) to the first directory holding `AGENTS.md`/`CLAUDE.md`, else the git root. Bounded: never past the git root; no git repo → the workspace itself, so an unrelated parent's rules file cannot claim the rules. A rules file carrying nothing but a kit block does not count as governance (it is the stale copy itself; without this the walk stopped at the workspace and never moved up).
- **Prefixed paths:** `boundaryBlock` now takes the kit directory relative to the governance root and prefixes every path — `slides/engine/**`, `slides/templates/{name}.template/**`, `slides/decks/{slug}.deck/`; description column computed from the longest path instead of hand-padded.
- **Markers renamed** to `<!-- BEGIN ai-deck-kit -->` / `<!-- END ai-deck-kit -->`; `mergeBlock` and `stripBlock` also recognize the old `AI Deck Kit boundary` pair, so a first write migrates an old block in place (user text around it kept).
- **`GEMINI.md`** joins the rules files, but only refreshed when it already exists — the kit never creates it.
- **Stale-copy cleanup:** `findStaleProjectAgentRules` reports kit-folder rules files still holding a block while the governance root is elsewhere; `offerProjectAgentRules` prompts to remove them interactively and only reports without a TTY.
- **`removeProjectAgentRules`** (unwire path) now strips from the governance root too, and stale kit-folder copies, across both marker pairs — it returns workspace-relative paths. Without this, `unwire` would leave the block behind in files it no longer looked at.

Tests: new `engine/cli/tests/project-agent-rules.test.ts` (8 tests) — kit in subfolder, kit at root, no-git bound, old-marker migration, idempotent rerun, GEMINI present/absent, stale detect + non-interactive report + removal, current-marker strip.

## Why

Closes the four unticked agent-rules-block criteria in `distribution-cicd-module-prd.md` §7 (evidence: blocks duplicated at root and inside `slides/`, unprefixed `templates/`/`decks/` paths). Phase 2 of `plans/261120-1942-…/plan.md`; the `agent-governance-setup` validator exempts marked regions, so the renamed markers keep the block verbatim on governance syncs.

## Verification

- `npm test` 243/243; typecheck, lint, validate green; `build:check` requires the rebuilt `dist/` committed alongside (done in the same commit).
- Distribution module stays `partial` — phase-7 criteria (release-tag default, upgrade compatibility gate) are still open.

## Follow-ups

- Phase 3 (engine constitution) builds on `verify.ts`; phases 4/7 share `project-agent-rules`/`init`/`upgrade` files — run in plan order.
- External: `agent-governance-setup` skill must keep foreign `<!-- BEGIN <tool> -->` regions verbatim (out of this repo, already noted in the plan).

## Review fixes

Code review verdict: approve, no critical/high. Fixed:

- Unreadable rules file no longer crashes the governance walk (`holdsUserRules` treats a read error as "not governance").
- Declining the block interactively no longer hides a stale-copy report; the stale flow runs either way.
- A `GEMINI.md` kept inside the kit folder is refreshed (never created) when the governance root is above it — a Gemini-only user keeps their block.
- Stale-removal confirmation now says "in the kit folder"; three extra tests: intermediate ancestor beats git root (and paths stay governance-relative), `.git`-as-file (worktree) bounds the walk, stale detection/removal covers `GEMINI.md`.

Not fixed (with reason): first-occurrence marker matching can hit user text that quotes the markers verbatim — pre-existing with the old markers and requires adversarial quoting to trigger; multi-kit monorepo unwire strips a shared governance-root block even if a sibling kit is live — the block is byte-identical shared text, so removal is semantically "unmanage this file", noted for a future need.
