---
module: "distribution-cicd"
surface: ["cli"]
status: "partial"
version: "0.2.0"
depends_on: ["core-orchestration"]
---

# Module PRD: Distribution & CI/CD

## 1. Purpose
Installs AI Deck Kit into projects, manages versioning, upgrades engine, and runs CI/CD pipeline (lint, typecheck, validators, smoke tests). Installer is the entry point; CI runs in the engine repo; upgrade is in-place only. The `init` and `upgrade` commands are owned by core-orchestration; this PRD covers how they are distributed and released.

## 2. Responsibilities
- **In scope:** `npx github:joachimtrungtuan/ai-deck-kit init` (install, scaffold workspace, write root pointer), `aideck upgrade [--to <version>]` (update engine only), `aideck reinstall` (delete and reinstall the engine's npm dependencies), `aideck uninstall [--purge] --yes` (remove the engine; `--purge` also deletes decks and templates), GitHub Actions CI (lint/typecheck/validators/smoke export), release process (semver tags, publish), single-package repo layout.
- **Out of scope:** user deck management (owned by presentation module), template authoring (owned by template-management).

## 3. Surfaces
- **CLI:** `aideck upgrade [--to <version>]` (replace `engine/` with the requested version; rewrite `ai-deck-kit.json`, the agent rules block, skill links/hooks and the integrity manifest; leave `decks/` and `templates/` untouched; then run `doctor` and the template compatibility report). Before replacing anything, upgrade refuses an incoming engine that is older than the installed one or cannot read a deck's or project template's content schema or slide-type catalog, and refuses an installed engine with local edits (it prints the recovery steps; there is no override). Without `--to`, upgrade and an unpinned `init` resolve the latest `vX.Y.Z` release tag; when the tags cannot be read they fall back to the default branch with a warning. `AIDECK_GITHUB_REPOSITORY` overrides the configured source and `AIDECK_PACKAGE_SPEC` overrides the whole spec. `aideck reinstall` deletes and reinstalls the engine's npm dependencies. `aideck uninstall --yes` removes the engine, `ai-deck-kit.json` and the `./aideck` launcher, unwires skills, and keeps `decks/` and `templates/`; with `--purge` it deletes them too. Installer via `npx` (entry point, runs once per project).
- **Skill:** —
- **Runtime:** —

## 4. Inputs & Outputs
- **Inputs:** GitHub repo (engine source), `ai-deck-kit.json` (current version), `engine/engine.version.json` and `distribution.json`.
- **Outputs:** installed `ai-deck-kit.json`, `engine/` folder (version-pinned), `engine.version.json` (version record), and a release package produced by the tag workflow.

## 5. Files & Data Touched
- **Reads:** `ai-deck-kit.json`, `engine/engine.version.json`, `distribution.json`, the GitHub repo.
- **Writes:** `ai-deck-kit.json` (root pointer, version), `engine/engine.version.json` (pinned version), `engine/` tree (on upgrade).

## 6. Dependencies
- `core-orchestration` (workspace resolution, version compatibility checks).
- `system-architecture.md` (two-root model § 2, distribution § 9, install/upgrade flow § 3).
- External: Node.js, npm/yarn, GitHub API, GitHub Actions.

## 7. Success Criteria
- [x] `npx github:joachimtrungtuan/ai-deck-kit init` scaffolds the workspace in the `engine/` subfolder by default (`--here` is the explicit form) or a chosen subfolder (`--dir`); it refuses the project root.
- [x] Init writes `ai-deck-kit.json` + `engine.version.json`; the workspace is ready after one command, and an interrupted init resumes when re-run.
- [x] `aideck upgrade` replaces the engine, leaves `decks/` and `templates/` untouched, and runs `doctor` plus the template compatibility report (report only, no blocking).
- [x] A bare `aideck upgrade` and `init` without `#tag` default to the latest release tag. (A default-branch HEAD carrying the same version as the latest tag is treated as that release.)
- [x] `aideck upgrade` refuses an engine or content schema incompatible with the workspace, including downgrades (compatibility gate).
- [x] CI (`engine-ci.yml`, on push to `main` and every PR) runs `npm ci`, installs Chromium and ImageMagick, then lint (`node --check`), typecheck, `build:check`, `validate`, `npm test` and `test:smoke`.
- [x] Pushing a semver tag runs the `Engine Release` workflow, which validates, packs and publishes a GitHub release with the package and `engine.version.json` attached (assets attached for v1.0.1, v1.3.0, v1.4.0 and v1.5.2; the v1.0.2 run failed and that release has no assets; some versions landed on `main` untagged, see the changelog).
- [x] Upgrade is idempotent; multiple runs safe.
- [x] `uninstall` refuses to run without `--yes`, keeps decks and templates unless `--purge` is given, and prints the command to reinstall over existing work.
- [x] Init runs a prerequisite preflight and refuses to write anything when required software (Node ≥ 22.6.0, npm, git) is missing or the OS is not macOS/Linux; soft dependencies warn only; `--skip-checks` bypasses it.
- [x] Init links the engine skills into the project's agent home (`.claude`/`.agents`), prompting when the home is only found further up the tree, and never overwriting a directory it did not create.
- [x] Init offers one-time registration of a workspace-resolving `aideck` launcher; registration is machine-wide but execution stays project-scoped.
- [x] Init and upgrade write the agent-rules block into the project's root governance files, not the kit folder. The root is the nearest ancestor of the workspace that holds `AGENTS.md` or `CLAUDE.md`, else the git root. Paths in the block carry the kit-folder prefix (for example `slides/engine/**`, `slides/decks/`). (A rules file holding nothing but a kit block is treated as a leftover, not as governance — otherwise a stale copy claims the root and blocks the move up.)
- [x] The block uses the marker pair `<!-- BEGIN ai-deck-kit -->` / `<!-- END ai-deck-kit -->` and is byte-identical in every rules file, so governance tools that keep marked regions verbatim (such as the `agent-governance-setup` validator) leave it intact.
- [x] Upgrade finds a block left in a nested kit folder or under the old marker, writes the root copy, then offers to remove the stale one.
- [x] When the project has a `GEMINI.md`, the block is written there too. Gemini CLI reads `GEMINI.md` by default; Codex and OpenCode read `AGENTS.md`.

## 8. Risks & Mitigations
- **Partial install failure:** init is not atomic. Mitigation: it is resumable; re-running init completes the workspace.
- **Upgrade breaks decks:** upgrade never writes `decks/` or `templates/`, and the compatibility gate refuses an engine that cannot read them before the swap; `doctor` plus the template compatibility report flag remaining mismatches after it.

## 9. Open Questions
- None — locked: npx-from-GitHub, single package, no npm registry.
