---
module: "design-primitives"
surface: ["cli", "skill", "runtime", "component-catalog"]
status: "partial"
version: "0.2.0"
depends_on: []
---

# Module PRD: Design Primitives

## 1. Purpose
Defines the shared building-block vocabulary (blocks, motion, tokens) that all templates and decks compose. Sits beneath template sets so every template reuses the same primitives instead of inventing them.

## 2. Responsibilities
- **In scope:** canonical block types (text, title+description, image, chart, table, icon-text card, quote, stat/KPI, list, code), motion vocabulary (gentle-rise, fade, none, morph), base token contract (color, type, spacing, radii, stroke, shadow).
- **Out of scope:** template-specific token values, layout implementation (owned by template-management).

## 3. Surfaces
- **CLI:** `aideck blocks list` (enumerate block types + schema), `aideck motion list` (list approved animations), `aideck tokens print` (display base token contract).
- **Skill:** choose/compose blocks for slides, tune motion per block/slide.
- **Runtime:** render blocks deterministically (data blocks carry structured fields; prose blocks stay free-form). Morph transitions run in the deck navigator: matching anchors on adjacent slides are paired and tweened with the browser View Transitions API.
- **Component catalog:** Storybook provides isolated, token-skinned stories for every catalog block and a morph-pair demo. It is development/review tooling, not the deck preview/export runtime.

## 4. Inputs & Outputs
- **Inputs:** `content.md` (block type references), `deck.json` (block catalog version).
- **Outputs:** rendered blocks in preview/export, morph anchor mappings.

## 5. Files & Data Touched
- **Reads:** `engine/primitives/blocks/`, `engine/primitives/motion/`, `engine/primitives/tokens/`, `engine/.storybook/`, `deck.json` (blockCatalog version).
- **Writes:** block/motion validation results (logged, not persisted to deck). Validation checks catalog membership and required fields; typed YAML data-schema validation (types and shapes) is out of scope.

## 6. Dependencies
- `deck-format-spec.md` (blocks § 4, morph anchors § 4, data fields validation § 6).
- `system-architecture.md` (primitives layer § 4.1–4.2, versioning § 6).

## 7. Success Criteria
- [x] Block catalog v1 defines all canonical block types with required fields.
- [x] Motion vocabulary is available for declaration: per-slide `animation` accepts none, fade, gentle-rise, soft-scale, masked-reveal, staggered-list, image-drift, line-draw, spotlight and morph; per-block motion uses gentle-rise, fade, none and morph.
- [x] Data blocks (chart, table, stat) carry structured fields; the validator checks catalog membership and required fields. (Block checks exist only in the v1 content rules; `blocks:` on schema 2.x/3.x decks is neither validated nor rendered.)
  - Validation landed 2026-11-24 (validator checks membership + required fields on 2.x/3.x). Rendering remains open, split out below.
- [ ] Rendering of `blocks:` on schema 2.x/3.x decks: no runtime reads `blocks[]` on these schemas — validation exists, the renderer does not (deliberately out of scope for the validator work; see plans/261120-1942 phase 05).
  - Validation landed 2026-11-24 (validator checks membership + required fields on 2.x/3.x). Rendering remains open, split out below.
- [ ] Rendering of `blocks:` on schema 2.x/3.x decks: no runtime reads `blocks[]` on these schemas — validation exists, the renderer does not (deliberately out of scope for the validator work; see plans/261120-1942 phase 05).
- [x] Matching morph anchors carry a shared view-transition name between adjacent slides in the deck navigator. (Only the first slide-level anchor is named; the browser plays its default cross-fade, not a custom tween.)
- [x] On schema 2.x/3.x decks the validator checks `layoutVariant`/`backgroundVariant` membership against the template manifest, as it does on 1.x.
- [x] `aideck verify` flags SVG assets that embed font data or depend on fonts the template does not declare. Diagrams go through the diagram IR; a handcrafted SVG is a recorded override.
- [x] Token contract is exposed for template customization (no template-specific values baked in).
- [x] Storybook builds and presents a default story for each v1 block plus the morph-pair demo.

## 8. Risks & Mitigations
- **Block type changes break decks:** versioned catalog (block-catalog v1, v2…). Old decks pin v1. Mitigation: never remove types from old catalogs.
- **Morph anchor mismatch:** validation catches unpaired/non-adjacent anchors. Mitigation: doctor reports unresolved morphs.

## 9. Open Questions
- None blocking.
