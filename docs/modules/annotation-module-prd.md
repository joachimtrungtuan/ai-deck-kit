---
module: "annotation"
surface: ["cli", "runtime"]
status: "shipped"
version: "0.2.0"
depends_on: ["presentation", "preview"]
---

# Module PRD: Annotation

## 1. Purpose
Reuses existing in-content annotation approach (Speaker Notes, Design Notes, Review Questions in content.md). No new mechanism; module validates & surfaces annotations, referenced by presentation-crafting skill.

## 2. Responsibilities
- **In scope:** `aideck validate` surfaces annotations and requires speaker notes on every slide, validation against `annotation-policy.md`; a preview-time feedback toolbar (`agentation`, injected into the slide iframe by `engine/preview-app/src/fixed-slide-canvas.tsx`) for click-to-annotate review of individual elements on the rendered slide.
- **Out of scope:** annotation storage (lived in content.md sections); blocking export or present on annotation findings (validation is run by hand before handoff).

## 3. Surfaces
- **CLI:** `aideck validate [<deck-slug>]` reports structural issues as a list of errors and warnings, each prefixed with its slide label; warnings and errors go to stderr, and any error exits with status 1. A slide without a `### Speaker Notes` section is an error; malformed `Pacing:`/`Target:` header lines in the notes are warnings. Design Notes and Review Questions are not checked, and there is no per-type summary or count.
- **Skill:** —
- **Runtime:** `aideck serve --deck <id>` and `aideck serve --template <name>` render slide
  content inside a fixed 1600×900 `<iframe>` (`FixedSlideCanvas`, so `vw`/`vh` CSS resolves
  against a pinned canvas instead of the real window — see `system-architecture.md`). Agentation
  cannot see across that iframe boundary (same-origin isolation; vendor-confirmed, no
  iframe-targeting API), so mounting it in the parent document — the old approach — made the
  entire slide canvas one opaque, unselectable element. Instead, `FixedSlideCanvas` (when given
  `mountAgentation`) injects a dedicated module script
  (`engine/preview-app/src/iframe-agentation-entry.tsx`) directly into the slide iframe's own
  document, so Agentation's click-picker runs in that document's realm and can select individual
  slide elements. `PreviewApp` in `main.tsx` is the only caller that sets `mountAgentation`; the
  export pipeline's `ScreenDeck` (`deck-export.tsx`) reuses the same `FixedSlideCanvas` without it,
  so exported output never gets the toolbar. The template gallery route (`TemplateGallery`) never
  renders slide content — its cards are static index/label tiles — so it has no toolbar and needs
  none. A reviewer clicks an element on the rendered slide, writes a note, and copies the notes as
  structured output to paste into an AI agent. This is dev-preview-only: the export entry point
  (`export-main.tsx` → `DeckExport`) is a separate Vite build that never imports `main.tsx` or
  `iframe-agentation-entry.tsx`, so `aideck export html/pdf` output never contains the toolbar.
- **Slide addressing:** Agentation's annotation schema has no field for slide identity, but its
  forensic output prints the element's full DOM path from `<body>`, ancestor ids included. So when
  `mountAgentation` is set, `FixedSlideCanvas` names the slide wrapper — `id` mirroring the sidebar
  label (`slide-03-muc-tieu-kinh-doanh`), plus `data-slide-index`, `data-slide-type`,
  `data-layout-variant`, `data-template` — and a pasted annotation names the slide it came from.
  **This requires the toolbar's Forensic output mode**; Standard and Detailed print a short element
  path that never reaches an ancestor id. The attributes are gated on `mountAgentation`, so export
  markup is unchanged. Nothing here touches the `.deck`/`.template` format: the wrapper is
  engine-created from manifest fields that already exist, so installed projects gain it on upgrade.
- **Annotation storage:** the slide iframe has no `src`, so Agentation slugs every deck's
  `localStorage` bucket to the same `feedback-annotations-blank` key and decks previewed on one
  origin would share notes. `iframe-agentation-entry.tsx` patches `Storage.prototype` inside the
  frame's realm to suffix `feedback-annotations*` keys with the deck slug. Toolbar preference keys
  stay unscoped so a chosen output mode survives switching decks.

## 4. Inputs & Outputs
- **Inputs:** `content.md` (annotation sections: Speaker Notes, Design Notes, Review Questions).
- **Outputs:** validation report (errors and warnings on stderr, each prefixed with its slide label; exit 1 on errors). Export strips `### Speaker Notes` only; Design Notes and Review Questions ship in exported output.

## 5. Files & Data Touched
- **Reads:** `decks/{slug}.deck/content.md`, annotation policy rules.
- **Writes:** validation report (stdout/log; not persisted to deck). The feedback toolbar's own
  notes are held in-browser by `agentation` and copied out manually — nothing is written back to
  `content.md` or the deck bundle by this module.

## 6. Dependencies
- `presentation` (content.md sections, field ownership).
- `presentation-crafting/references/annotation-policy.md` (section names, required/optional rules).
- `deck-format-spec.md` (content.md structure § 4).
- `agentation` (npm, runtime dependency of `engine/`) — third-party feedback toolbar; see
  `THIRD_PARTY_NOTICES.md`.

## 7. Success Criteria
- [x] Validation reports a slide with no speaker notes as an error.
- [x] No new data format needed; reuses existing content.md sections.
- [x] Feedback toolbar present by default in `aideck serve --deck`/`--template`, absent from
      `aideck export html/pdf` output.

## 8. Risks & Mitigations
- **Annotation loss on sync:** presentations module preserves annotation sections. Mitigation: careful sync logic in presentation module.
- **Annotations shared across slides of one deck:** Agentation mounts once per deck and only the
  portal children swap on slide navigation, so one deck's notes render on every slide of it and
  markers sit at raw `x`/`y` over the wrong layout. Not mitigated; per-slide scoping would require
  remounting Agentation on each slide change. The slide address in the copied output distinguishes
  the notes in the meantime.

## 9. Open Questions
- None blocking.
