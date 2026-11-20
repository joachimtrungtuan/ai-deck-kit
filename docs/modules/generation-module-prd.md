---
module: "generation"
surface: ["cli", "skill"]
status: "partial"
version: "0.2.0"
depends_on: ["presentation", "template-management"]
---

# Module PRD: Generation

## 1. Purpose
Reduces hallucination in agent-driven deck authoring via outline-first generation: input → approved outline → scaffold deck structure → agent fills blocks. CLI scaffolds structure; skill drives creative content generation.

## 2. Responsibilities
- **In scope:** outline-first workflow (structure first, content second), `aideck gen scaffold` (deck skeleton from template + outline), agent content generation for structured blocks (charts, stats, tables from data), validation of generated content against schema.
- **Out of scope:** outline approval (user/agent decides), prose-only content (delegated to presentation skill).

## 3. Surfaces
- **CLI:** `aideck gen scaffold <deck-slug> --outline <file> [--template <set>]` (create a new deck, then one slide per outline heading; template defaults to `swiss-modern`).
- **Skill:** outline-first: input → structure → fill blocks/prose. Calls CLI for scaffolding, fills content.md with structured data.
- **Runtime:** —

## 4. Inputs & Outputs
- **Inputs:** outline file (Markdown: an optional `#` heading becomes the deck title, each `#`/`##` heading after it becomes a slide), deck slug, template set.
- **Outputs:** deck.json (slides added from outline), content.md (slide stubs titled from the outline). The CLI writes no assets; the skill adds any graphics afterwards.

## 5. Files & Data Touched
- **Reads:** outline input, `deck.json`, template manifest, block catalog schema.
- **Writes:** `decks/{slug}.deck/deck.json` (new slides), `decks/{slug}.deck/content.md` (slide stubs); the skill later fills fields and may add files under `assets/`.

## 6. Dependencies
- `presentation` (slide add, deck.json sync).
- `template-management` (template manifest, slide type availability).
- `design-primitives` (block types, data field schema).
- `deck-format-spec.md` (blocks § 4 with structured data fields).

## 7. Success Criteria
- [ ] `aideck gen scaffold` creates slide stubs for each outline section; syncs deck.json + content.md. (The happy path works when run by hand, but no automated test covers it, and a missing or heading-less outline leaves a partial deck behind because the deck is created before the outline is read.)

## 8. Risks & Mitigations
- **Outline too rigid:** optional fields allow agent creativity within structure. Mitigation: schema defines required vs. optional fields per block type.
- **Generated data inaccurate:** agent reviews outline + scaffold before filling. Mitigation: separate outline approval step.

## 9. Open Questions
- The remaining criteria are qualitative or skill-side; no automated check proves them yet. Decide whether to keep them as criteria or move them to skill guidance.
- The error printed when `gen scaffold` gets no slug omits `--outline`, although the help text and the command require it.
