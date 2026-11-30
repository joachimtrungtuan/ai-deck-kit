---
module: "export-package"
surface: ["cli", "runtime"]
status: "shipped"
version: "0.2.0"
depends_on: ["presentation", "preview"]
---

# Module PRD: Export & Package

> Functional requirements for progressive, de-duplicated, CSP-hardened HTML export (`--mode single|web`): [export-progressive-html-functional-requirements.md](./export-progressive-html-functional-requirements.md).

## 1. Purpose
Exports .deck to shareable formats (standalone HTML, PDF) and packages .deck as portable zip archive. Uses existing export runtime (React → HTML, Chrome rasterization → PDF).

## 2. Responsibilities
- **In scope:** `aideck export html` (self-contained HTML), `aideck export pdf` (flattened raster), `aideck pack` (zip .deck), `aideck unpack` (restore .deck from zip), asset collection.
- **Out of scope:** preview rendering (owned by preview), content authoring (owned by presentation).

## 3. Surfaces
- **CLI:** `aideck export html <deck-slug> [--mode single|web]` (export HTML to the deck's `.build/export/`; `single` is the default self-contained file), `aideck export pdf <deck-slug>` (export to `.build/export/{slug}.pdf`), `aideck pack <deck-slug> [--out <path>]` (create zip; default `decks/{slug}.deck.zip` beside the bundle), `aideck unpack <zip-path> [--out|--to <dir>] [--force]`. The PDF step finds Chrome through `CHROME_PATH`; the underlying script's `--chrome` flag cannot be passed through `aideck export`.
- **Skill:** —
- **Runtime:** existing preview-app serves as rendering engine; Chrome + ImageMagick for PDF rasterization.

## 4. Inputs & Outputs
- **Inputs:** `{slug}.deck/` folder (deck.json, content.md, assets/, template/), template manifest.
- **Outputs:** `index.html` (single mode), `index.html` plus referenced `assets/` (web mode), `{slug}.pdf` (flattened raster), `{slug}.deck.zip` (portable archive). Export ships only image assets that rendered slides reference; unreferenced `assets/` files are left out. Export strips `### Speaker Notes` only; Design Notes and Review Questions ship in the exported content today (stripping them too is planned). The Content-Security-Policy meta tag is injected after the Vite build (`export-html-csp-meta.mjs`).

## 5. Files & Data Touched
- **Reads:** `decks/{slug}.deck/*`, resolved template bundle (`templates/{template-set}.template/` first, then `engine/templates/{template-set}.template/`), `engine/primitives/`.
- **Writes:** export directory (HTML, PDF, zip); `.build/` if using .deck/.build/, or user-specified output path.

## 6. Dependencies
- `preview` (React app rendering engine).
- `presentation` (deck.json, content.md structure).
- External: Chrome/Chromium (PDF), ImageMagick (rasterization), zip utilities.
- `deck-format-spec.md` (bundle portability § 8).

## 7. Success Criteria
- [x] HTML export has no external runtime dependency, and makes no external network request unless the deck or template declares external https origins (allow-listed by exact origin in the CSP). `--mode single` is one self-contained file; `--mode web` is a folder containing `index.html` and only rendered-slide assets. Web mode may load those adjacent same-origin assets; that local delivery request is not an external network dependency. Fonts may be fetched once at export time and embedded.
- [x] PDF export is a flattened raster, one page per slide.
- [x] Pack zips the bundle without `.build/` or `.DS_Store`; unpack restores `.deck/`, rejects absolute paths, `..` segments and symlinks, and refuses to overwrite an existing deck without `--force`.
- [x] Exported pages work offline when the deck declares no external origins. Single mode opens directly; web mode works from a static host or a local folder, subject to the browser's same-origin/file URL rules.
- [x] Export fails when an asset referenced by a slide is missing, escapes the bundle, or has an unsupported type (`collectDeckAssetTable` in `engine/preview-app/deck-asset-table.ts`).
- [x] Export runs the deck validator automatically before rendering. (Validate runs at the start of `export-standalone-html.mjs`; errors abort, warnings print. Test fixtures with intentionally incomplete decks pass `--skip-validate`.)
- [x] Export flags `assets:` entries that no slide references. (Export build warns, via `unreferencedDeclaredAssets` in `deck-asset-table.ts`.)
- [x] Export reports output size and warns on large exports. (Total size is always printed; a non-blocking warning above **25 MB** lists the largest files.)
- [x] Export also strips `### Design Notes` and `### Review Questions`, not only `### Speaker Notes`. (Presenter mode is unaffected: it renders unstripped content on the dev server.)

## 8. Risks & Mitigations
- **Large exports:** assets may bloat HTML. Mitigation: web mode keeps assets as separate files and both modes de-duplicate; size reporting is an open criterion.
- **PDF rendering differences:** browser CSS → PDF can shift layouts. Mitigation: existing export contract handles this; smoke test on CI.

## 9. Open Questions
- None blocking.
