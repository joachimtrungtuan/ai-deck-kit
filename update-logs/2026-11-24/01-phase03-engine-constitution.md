# 2026-11-24 — Phase 03: engine constitution

**What changed.** Shipped `engine/CONSTITUTION.md` with eight numbered articles (CLI-first, write boundary, escalation ladder, version bumps, one template per deck, verify before handoff, diagrams through the IR, project knowledge in project files). The root governance block written by `init`/`upgrade` is now a ~10-line pointer at that file instead of restating the rules. Both kit skills open with a step-0 read of the constitution, and `aideck verify` enforcing findings (engine edit, deck-template cross-edit, ahead-of-source snapshot, stray files) end with `(Art. N)`. Root `CLAUDE.md`/`AGENTS.md` cite the file.

**Why.** Closes the four unticked core-orchestration §7 criteria (PRD lines 41–44); module status flipped `partial → shipped` in the PRD frontmatter, `docs/modules/README.md`, and the project-overview module map.

**Verification.** `npm test` (248 pass), `typecheck`, `lint`, `build:check`, `validate` all green. New tests: pointer-block shape (≤14 lines, no restated table), citation suffixes on each enforcing finding, and a pin that all eight articles exist in the shipped file.

**Commits.** adcbdc6 (constitution + pointer), 6b7ce61 (verify citations), 7a4f718 (root docs), plus plan/PRD sync.

**Follow-ups.** None.
