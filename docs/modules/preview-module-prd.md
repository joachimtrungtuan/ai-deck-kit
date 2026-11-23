---
module: "preview"
surface: ["cli", "runtime"]
status: "shipped"
version: "0.2.0"
depends_on: ["design-primitives"]
---

# Module PRD: Preview

## 1. Purpose
Serves one shared React preview app for the installed-template gallery, a selected .deck, or a selected template. No per-template or per-deck apps. Review happens in the browser; free-form source edits remain agent-owned. A field editor lets the user change a slide's structured YAML values, which are written back to `content.md`. The preview persists local UI preferences (sidebar and editor collapsed state, panel width, presenter notes zoom and split) in browser `localStorage`, and the last active slide in `sessionStorage`.

## 2. Responsibilities
- **In scope:** `aideck serve`, positional and flag-based deck/template targets, browser auto-open with `--no-open` opt-out, workspace target resolution, template structural validation, live reload, the slide field editor, active-slide restore after reload, a "▶ Present" link into presenter mode, and morph transitions at runtime.
- **Out of scope:** content authoring (delegated to presentation skill), export (owned by export-package).

## 3. Surfaces
- **CLI:** `aideck serve [<deck-slug> | deck <slug> | template <name> | --deck <slug> | --template <name>] [--port <port>] [--no-open]`.
- **Skill:** —
- **Runtime:** React app (Vite dev server), reads deck.json + content.md + template on load, renders slides with morph animation on transitions, and attaches the same keyboard-navigation handler to the outer window and the slide iframe window. Advance keys are Right, Down, PageDown, and Space; reverse keys are Left, Up, and PageUp; Home jumps to the first slide; End jumps to the last slide. INPUT, SELECT, and `[data-agentation-root]` targets keep native behavior. The field editor reads and writes one slide's YAML through the dev server endpoint `/__aideck/slide-yaml` (GET, and POST with a revision check that rejects a write when the file changed underneath).

## 4. Inputs & Outputs
- **Inputs:** ai-deck-kit.json (workspace), `decks/{slug}.deck/deck.json`, `decks/{slug}.deck/content.md`, `templates/{name}.template/` user drafts, installed `engine/templates/{name}.template/`, template snapshots, and assets/.
- **Outputs:** rendered HTML in browser, morph state updates on slide change, and edited slide YAML written to `content.md`.

## 5. Files & Data Touched
- **Reads:** `ai-deck-kit.json`, `decks/{slug}.deck/*`, `templates/{name}.template/*`, `engine/templates/{name}.template/*`, and `engine/primitives/blocks/`.
- **Writes:** the slide YAML block in `decks/{slug}.deck/content.md`, only when the user saves in the field editor; scalar writes keep existing quoting and comments. Browser-local UI preferences go to `localStorage`; the last active slide goes to `sessionStorage`. No other project files are written.

## 6. Dependencies
- `design-primitives` (block types, motion vocabulary, morph anchors).
- `core-orchestration` (workspace resolution).
- `deck-format-spec.md` (manifest § 3, content layout § 4, morph anchors § 4).
- External: Node.js, Vite, React.

## 7. Success Criteria
- [x] Bare `aideck serve` opens a gallery built from every template the project can resolve, with no per-template registration file.
- [x] Bare deck slugs, `deck`/`template` subcommands, and `--deck`/`--template` flags select one read-only preview target.
- [x] Ambiguous targets, conflicting forms, missing values, and unknown arguments fail with a usage error instead of opening the gallery.
- [x] Template preview resolves the project's `templates/` copy over the shipped default, validates its required structure, and errors naming both locations when neither resolves.
- [x] `serve` prints what it resolved (deck path, or template name + origin + version + path) before Vite starts.
- [x] A template name passed as a deck fails with the correct command instead of rendering the wrong target.
- [x] No template is named in runtime source; all template CSS and components arrive through `virtual:aideck-deck`.
- [x] Gallery entries alias components per template, so same-named exports across templates cannot collide; an unresolvable template is omitted rather than fatal.
- [x] Template preview expands every declared layout variant and falls back to one slide per supported type when no variants are declared.
- [x] The browser opens by default; `--no-open` supports automation.
- [x] Bare serve presents a dedicated template-gallery page; selecting a card opens the template viewer.
- [x] Deck and template review share the same fixed-canvas viewer, with a viewport-height stage and independently scrolling slide list.
- [x] Live preview keyboard navigation works from both the shell and the slide iframe, matching export navigation keys while preserving native INPUT, SELECT, and Agentation interactions.
- [x] The slide list keeps the active slide findable. On every active-slide change, including the first render after a reload, an active row that is not fully visible scrolls to the vertical center of the list. The first render jumps instantly, later changes scroll smoothly (instant under `prefers-reduced-motion`), and rows that are already visible stay put. Scrolling the list by hand is never undone until the next slide change.
- [x] Long deck titles never overflow the sidebar. The title clamps to two lines with an ellipsis, and a "Show more" / "Show less" toggle appears only when the title is actually truncated. The header and slide list share one viewport height, so expanding the title shrinks the list instead of scrolling the page. The expanded state is not persisted, so each load starts truncated.
- [x] Preview loads deck.json + content.md + embedded template without external network calls (only same-origin dev-server requests).
- [x] Slides render correctly with blocks, text and images; speaker notes are shown in the presenter view (see presenter PRD).
- [x] Morph transitions (same anchor id on consecutive slides) animate smoothly.
- [x] The field editor writes only the selected slide's YAML in `content.md`, refuses a save when the file changed since it was loaded, and preserves quoting and comments on scalar edits; all other edits happen in source through the agent workflow.
- [x] After a reload the preview reopens on the last active slide (matched by slide id).

## 8. Risks & Mitigations
- **Manifest resolver fails:** preview falls back to workspace default or errors with clear message. Mitigation: doctor pre-validates workspace.
- **Template snapshot missing:** the plugin resolves the source template project-first and errors with the `deck retemplate` command when neither location has it. It never substitutes a different template — a silent fallback is how a deck ends up rendered in the wrong styling. Mitigation: `aideck new` always embeds a snapshot.

## 9. Open Questions
- None blocking.
