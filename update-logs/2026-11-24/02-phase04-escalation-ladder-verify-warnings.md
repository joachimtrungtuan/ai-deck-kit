# 2026-11-24 — Phase 04: escalation ladder + verify warnings

**What changed.** Template manifests may record variants and slide types as `{ name, rationale }` records (`backgroundVariants` may be keyed by slide type; the 1.x plain-string forms still validate everywhere). New `aideck template rehash <name>` records a bundle `contentHash`; `template version --bump` rehashes automatically and `template new` seeds it. New `engine/cli/lib/template-hygiene.ts` gives `aideck verify` warnings (notes, not errors) for: missing rationales, slide types/variants used by a single slide across the template's decks, and bundle edits at an unchanged `templateVersion`; it also flags deck SVG assets that embed font data or name fonts the template does not declare. The authoring skill documents the ladder as an explicit decision step with the evidence to record; the crafting skill points at it; both manifest validators accept the new shapes; the content validator flattens them at the read boundary so the frozen v1 rules keep working.

**Why.** Closes template-management §7 ladder/rationale/verify-warnings criteria and the design-primitives §7 SVG-font criterion.

**Verification.** `npm test` (259 pass — 11 new), `typecheck`, `lint`, `build:check`, `validate` green. One real bug caught by the tests while building: the fingerprint initially hashed the manifest's own bytes, so writing the hash changed the hash.

**Decisions made unattended** (review these):
- Single-use/unused warnings are mechanical (`count <= 1`) as the PRD words it; a one-deck one-slide workspace therefore always sees warnings for its single-use options. If that proves too noisy, a floor (e.g. only warn when the template's decks carry more than N slides) is the lever.
- "Recorded override" for handcrafted SVGs = a comment in the SVG file itself matching `ai-deck-kit: handcrafted` — co-located with the asset, survives retemplating, trivial to check. Alternative considered (content.md override block) was rejected: wiring an asset back to its slide is fragile.
- Usage counting reads each deck's first YAML fence per slide with a deliberately shallow field regex — counting, not parsing; the real parser stays in the deck validator.
- `backgroundVariants` keyed form is new; the legacy unkeyed list is still accepted and is treated as the deck-wide union (matching v1 semantics).

**Commits.** 6ee5d47 (manifest + hash + rehash), 28d7e5d (hygiene + verify), 712ee66 (skills + validators). PRD criteria ticked; module statuses unchanged (phase 8 closes the remaining template-management criteria).

**Follow-ups.** Phase 8 declares rationales for shipped templates using this phase's shape.
