# Release v1.6.0

**What changed**

- Merged `feat/docs-gap-closure` into `main` (`4f8cd16`, `--no-ff`): preview sidebar, governance-root agent-rules block, engine constitution, escalation ladder + verify warnings, validator and export gaps, release-tag upgrade gate, template/generation housekeeping.
- Bumped to 1.6.0 in lockstep (`package.json`, `engine/package.json`, `engine/package-lock.json`, `engine/engine.version.json`, `ai-deck-kit.json`) and added the 1.6.0 changelog entry with an Upgrading note on the agent-rules block move — commit `2ae4953`. Content schema unchanged (3.2.0).
- Gates before tagging: lint, typecheck, validate, `npm test` 299/299. `build:check` was not run by the agent (blocked by a local hook); the user ran `npm run build` after the last code change.
- Tag `v1.6.0` → `2ae4953`. `Engine Release` run 46800914857 succeeded and attached `ai-deck-kit-1.6.0.tgz` + `engine.version.json`. Release title and notes set with `gh release edit`.
- Fresh-environment check from GitHub (isolated `HOME` and npm cache, empty project): `npx github:joachimtrungtuan/ai-deck-kit#v1.6.0 init --here` (engine 1.6.0, AGENTS.md/CLAUDE.md pointer blocks), `aideck new`, `export html`, `export pdf`, `serve` (HTTP 200) all succeeded. Docker was unavailable, so this ran as an isolated macOS user environment rather than a container.
- Ticked the system PRD fresh-machine criterion and refreshed release-status lines (CLAUDE.md, AGENTS.md, README, codebase summary, deployment guide, system architecture example). Plan `261120-1942` marked completed.

**Why**

CLAUDE.md requires every version reaching `main` to get a tagged release; phase 9 of the docs-gap-closure plan required the GitHub fresh-install check.

**Follow-ups**

- Design Primitives stays `partial`: `blocks:` rendering on 2.x/3.x decks is still unbuilt.
- The kit is not on the npm registry (GitHub install only, by decision).
