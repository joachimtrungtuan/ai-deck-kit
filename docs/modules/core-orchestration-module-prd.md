---
module: "core-orchestration"
surface: ["cli", "skill"]
status: "partial"
version: "0.2.0"
depends_on: []
---

# Module PRD: Core Orchestration

## 1. Purpose
Orchestrates the AI Deck Kit workspace by resolving the engine/decks split, managing installation/upgrades, and exposing core CLI commands that all other modules depend on. Entry point for all user interactions.

## 2. Responsibilities
- **In scope:** workspace resolution (walk up to `ai-deck-kit.json`), CLI commands (init, upgrade, doctor, verify, config, list, link/unlink, skills wire/unwire, guidance status/sync, and the deck validator `validate`), deck registry, root pointer management, version pinning, compatibility checks.
- **Out of scope:** content authoring, template design, generation logic (delegated to respective modules).

## 3. Surfaces
- **CLI:** `aideck init [--here|--dir <subfolder>]` (scaffold workspace), `aideck upgrade [--to <version>]` (pull new engine), `aideck doctor` (`verify` plus the software this machine needs), `aideck config` (read/write ai-deck-kit.json), `aideck list` (enumerate decks), `aideck verify` (check the workspace write boundary, templates and deck content), `aideck link`/`unlink` (make `aideck` typeable from any folder), `aideck skills wire`/`unwire` (link engine skills into an agent folder; `--safeguards` installs the Claude write-guard and verify hooks), `aideck guidance status`/`sync` (report and refresh the schema guidance copied into templates and decks).
- **Skill:** workflow routing (which skill/command to invoke for user intent).
- **Runtime:** —

## 4. Inputs & Outputs
- **Inputs:** `ai-deck-kit.json` (root pointer), CWD (for workspace discovery), `.git/` (for repo root detection).
- **Outputs:** `ai-deck-kit.json` (created/updated), `engine.version.json` (pinned version), deck registry in manifest.

## 5. Files & Data Touched
- **Reads:** `.git/`, `ai-deck-kit.json`, `package.json`, engine + deck manifests.
- **Writes:** `ai-deck-kit.json` (root pointer), `engine/engine.version.json` (version pin); never writes to `decks/` on upgrade.

## 6. Dependencies
- `system-architecture.md` (two-root model, workspace resolution, distribution §2–3).
- External: Node.js, npm/yarn.

## 7. Success Criteria
- [x] Walk up from CWD finds `ai-deck-kit.json` at project root.
- [x] Init creates workspace + root pointer; engine/decks paths resolved correctly.
- [x] Upgrade pulls new engine; `decks/` untouched; version pinned in both files.
- [x] Doctor reports schema/catalog/template version mismatches without silent migration.
- [x] List enumerates all decks with slug + status.
- [ ] The engine ships `engine/CONSTITUTION.md`: short numbered articles an agent reads before any AI Deck Kit action. The articles cover CLI-first operations (what goes through `aideck` rather than direct edits), the write boundary, the template escalation ladder (see Template Management), template version bumps, one template per deck, verify before handoff, diagrams through the diagram IR, and keeping project knowledge in project files rather than agent memory.
- [ ] The root governance block is a short pointer of about ten lines that names the constitution and requires reading it before any kit action, instead of restating the rules.
- [ ] Both kit skills open with a step that reads the constitution, and `aideck verify` findings cite the article they enforce.
- [ ] This repository's `CLAUDE.md` and `AGENTS.md` cite the same constitution file.

## 8. Risks & Mitigations
- **Root pointer missing:** doctor detects, suggests re-init. Mitigation: init writes pointer atomically.
- **Version conflict:** engine declares which schema/catalog ranges it supports. Doctor validates before ops. Mitigation: never force-migrate decks.

## 9. Open Questions
- None blocking.
