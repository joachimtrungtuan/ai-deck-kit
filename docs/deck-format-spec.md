# `.deck` Bundle Format Specification

**Status:** Canonical spec (2026-10-29). `contentSchemaVersion: "3.2.0"` is the
current authoring format for newly created decks. The v3 grammar is identical
to the v2 grammar; the major bump marks the aggregate breaking changes of the
motion/catalog/diagram work (see §10 Content Schema History).
Companion specs: `system-architecture.md`, `project-overview-pdr.md`.

This document defines the v2/v3 content schema (they share one grammar). Decks
stamped with `contentSchemaVersion: 1.x` (or with the field absent) remain on
the supported, frozen v1 schema and keep their legacy parser and validator
behavior unchanged. Decks stamped `2.x` keep loading unchanged — the engine
supports majors 1, 2, and 3. V1 is not extended or automatically migrated;
this document deliberately does not redefine it.

An absent `contentSchemaVersion` reads as `1.0.0` everywhere the toolkit
inspects it — the CLI, the verifier, the preview runtime, and the content
validator. The field predates the v2 grammar, so a manifest without it can only
have come from the v1 era. Any operation that rewrites `deck.json` stamps the
resolved version back into it, so a deck stops being ambiguous the first time it
is touched. When the assumption is wrong for a bundle that arrived from outside
the toolkit, the mismatch surfaces as a refusal — a content-schema major
conflict on re-sync, or a validator error — never as a silent re-render. Judging
what such a bundle actually is, and what to do about it, is the migration
skill's job, not the CLI's.

## 1. What a `.deck` is

A `.deck` is a **folder bundle** — the portable, self-contained unit of one presentation. It is git-diffable, zippable for sharing, and readable/editable by both the agent and the CLI. It contains authored content, a structured manifest, and local assets. Generated artifacts (React source, exports) are regenerable and kept out of the canonical bundle.

## 2. Layout

```text
my-talk.deck/
├── deck.json         ← manifest (structured, machine-owned)
├── content.md        ← authored content + annotations (human/agent-owned)
├── schema-guidance.md ← thin local schema/template editing guardrails
├── assets/           ← images, icons overrides, fonts, generated graphics
├── template/         ← embedded snapshot of the used .template (pinned; portability)
└── .build/           ← OPTIONAL, generated, git-ignored (export/; source/ is legacy)
```

- **Canonical (commit + share):** `deck.json`, `content.md`, `assets/`, and the
  pinned `template/` snapshot when present.
- `schema-guidance.md` is scaffolded for new decks. Legacy bundles that predate
  it remain valid, but `aideck doctor` reports the missing/stale local file and
  `aideck guidance sync` deterministically backfills it from `deck.json`.
  Retemplating refreshes it after the template binding changes.
- **Generated (disposable):** `.build/`. Only `aideck export` writes here (`.build/export/`); `aideck serve` writes nothing to the bundle. A `.build/source/` folder in older bundles is legacy and optional.

### Diagram IR (`assets/diagrams/`)

Slide diagrams are authored as a typed JSON intermediate representation
(diagram IR v1: `engine/primitives/diagrams/diagram-ir-v1.md` + schema) at
`{slug}.deck/assets/diagrams/<name>.json`. The skill's `render-diagram.mjs`
turns one IR file into that slide's `override.css` + `override.html` — the
rendered output lives inside the slide's own `override:` block, scoped so it
cannot affect sibling slides. The IR is source and travels with the `.deck`
folder and with `aideck pack`; the HTML export carries only the rendered
override, not the IR (exports ship only the image assets slides reference).
Re-render from the deck bundle, not from an export. Diagram overrides
carry a generator marker the deck validator uses to check the IR still exists,
still validates, and still matches the rendered content hash.

## 3. `deck.json` manifest

Promotes the current `.slides.md` frontmatter to a structured, validated file. The CLI owns it; the agent may read it but edits content in `content.md`.

```json
{
  "schema": "ai-deck-kit/deck@1.0.0",
  "title": "Presentation title",
  "slug": "my-talk",
  "audience": "Who this is for",
  "goal": "What the presentation should achieve",
  "template": { "set": "swiss-modern", "version": "2.0.0", "origin": "project" },
  "slideTypeCatalog": "v2",
  "blockCatalog": "v1",
  "contentSchemaVersion": "3.2.0",
  "outputMode": "react-and-static-html",
  "status": "draft",
  "defaults": { "animation": "gentle-rise", "transition": "none" },
  "slides": [
    { "id": "slide-01", "type": "title", "file": "content.md#slide-01",
      "animation": "gentle-rise", "transition": "none" }
  ],
  "generation": { "source": "prompt", "params": {} }
}
```

- `slides[]` is the ordered slide registry (source of truth for order + type). Reordering = reorder this array (via `aideck slide move`).
- Slide ids following the numeric convention (`slide-01`, `slide-02`, …) are position-derived: `aideck slide add|move|remove` renames them to match their new 1-based position, and re-syncs `slides[].file`, the section YAML `id`, and the `## Slide NN (slide-NN)` heading label to match. A slide's numeric id is therefore an address, not a durable handle — it can name a different slide after any reorder. Custom, non-numeric ids (`slide-summary`) are never renamed; use one when a slide needs an identity that survives reordering.
- `slides[].animation` / `slides[].transition` are optional per-slide values. The runtime reads the `deck.json` copy; `aideck anim` / `aideck transition` write it and keep the slide's YAML `animation`/`transition` in sync, and the validator checks the YAML `animation`.
- `generation.source` is one of `prompt`, `document`, or `outline`.
- `template.set` + `template.version` bind the deck to exactly one template set. `template.origin` (optional, `project` or `shipped`) records where the set was resolved from; `aideck new` writes it, though the published `deck-manifest.schema.json` does not yet list it (adding it as an optional field is planned).
- Template drift is reported against that binding as `current`, `behind`, `ahead`, `source-switched`, `source-missing`, or `unknown-origin`. `aideck deck retemplate <slug> --to <template>` rebinds a deck to another set.
- The four version axes (`template.version`, `slideTypeCatalog`, `blockCatalog`, `contentSchemaVersion`) mirror the current system.

## 4. `content.md`

`content.md` is Markdown with one YAML metadata fence per slide. The slide
heading is a structural boundary only: it carries no title or other semantic
data. `id`, `type`, and `title` come from the YAML fence, and the section id
must match a `deck.json` `slides[].id`.

````markdown
## Slide 05 (slide-05)

```yaml
id: "slide-05"
type: "content-text"
layoutVariant: "two-column"
status: "draft"
intent: "One-line authoring intent, not shown on slide"
animation: "gentle-rise"
transition: "none"

title: "How the idea plays out in practice"
description: "Optional supporting line."
kicker: "Concept vs. application"
leftTitle: "Concept"
rightTitle: "Application"
items:
  - column: "left"
    title: "Prompt structure"
    description: "..."
    icon: "target"
  - column: "right"
    title: "Campaign brief"
    description: "..."
    icon: "folder-open"

override:
  layout: "none"
  animation: "none"
  css: ""
  html: ""
  reason: ""

assets: []
```

### Speaker Notes
<!-- Header lines are optional: Pacing (FOCUS | BRIEF | SKIM | ON-DEMAND), Target (a duration), Cue. Keep comments on their own lines; an inline comment breaks header parsing. -->
Pacing: FOCUS
Target: 2m30s
Cue: Hand over to pricing.

What the presenter says; not on the slide. Stripped from exports.

### Design Notes
Layout / hierarchy / spacing constraints.

### Review Questions
- Unresolved question for this slide.
````

For v2 decks, `title:` in YAML is the sole title source. There is no fallback to
text after the heading. `description:` is the authoring key for the existing `body`
render prop. List/card data always uses `items[]` entries with this shape:

```yaml
items:
  - title: "Required visible label"
    description: "Optional supporting copy"
    icon: "optional-phosphor-name"
    column: "left" # optional; only "left" or "right"
```

`items[].icon` replaces a flat positional `icons[]` array. Two-column layouts
filter the one canonical array by `column`; the parser does not create
`leftItems` or `rightItems`. Layouts that only need labels/icons may accept an
item description and ignore it; the per-type table below calls out those cases.

Templates may also declare optional presentation fields in the slide metadata:
`layoutVariant`, `backgroundVariant`, `highlightPhrase`, `courseName`,
`lessonName`, and `sectionName`. These remain template-owned and absent-safe.
On `1.x` decks the validator requires `layoutVariant` and `backgroundVariant`,
when present, to exist in the selected template manifest; `2.x`/`3.x` decks do
not check variant membership yet (enforcing it there is planned). The runtime supplies current/total page position.

Structured fields stay explicit rather than being folded into `items[]`:
`images[]`, `stats[]`, `chartData[]`, `regionSeries[]`, `tableColumns`,
`tableRows`, and `tableColumnWidths`. Code slides keep `language` as documentation metadata even though
the current tokenizer does not branch on it. `blocks[]` and `morph` remain the
separate design-primitives mechanism described below.

`tableColumnWidths` is optional and sizes table columns. It holds one entry per
`tableColumns` entry, either all positive numbers read as fractions
(`[2, 1, 1]`) or all percentage strings that sum to 100
(`["50%", "25%", "25%"]`); the validator rejects a count mismatch or a mixed
list. Templates apply it (the shipped sets use a `<colgroup>`); a template that
ignores it keeps automatic widths.

`tocTitle` is optional and navigation-only: a short label for the slide in the
preview sidebar and the exported deck's slide picker, with the slide type as
secondary text. It never reaches the layout, so it never appears on the slide.
Without it the slide list shows the type alone.

### Field reference by slide type

The following table is an example: the field reference for the
`clarity-courseware` project template, which is authored in a consumer project
and does not ship with the engine. The shipped slide-type catalog is
`engine/templates/slide-types-v2.md`; each template's layouts decide which
fields it reads. Every row lists fields beyond the always-present `title`.

| Type | Variants | Fields beyond `title` | Notes |
|---|---|---|---|
| `title` | image-statement | `imageSrc`, `imageAlt`, `courseName`, `lessonName`, `highlightPhrase` | No `description`/`items`. |
| `section-divider` | number-led | `index`, `description` | |
| `content-text` | statement(-orange) | `kicker`, `description`, `source`, `caption` | |
| `content-text` | statement-plain(-orange) | `caption` | `kicker`/`description` are ignored; omit them when authoring. |
| `content-text` | list-vertical, list-horizontal | `kicker`, `description`, `items[]` (title/description/icon) | 3–5 items. |
| `content-text` | two-column | `kicker`, `description`, `leftTitle`, `rightTitle`, `items[]` with `column` | Up to 3 items per side. |
| `content-media` | figure-left/right | `kicker`, `description`, `imageSrc`, `imageAlt` | `description` supports literal `\n`. |
| `content-media` | image-grid-left/right | `kicker`, `description`, `images[]` (src/alt/caption) | 2–5 images. |
| `full-bleed-image` | editorial-overlay(-white), caption-strip(-black) | `kicker`, `description`, `imageSrc`, `imageAlt` | |
| `table` | reference-table | `kicker`, `tableColumns`, `tableRows`, `tableColumnWidths` | Maximum 5×6. |
| `table` | comparison-table | plus `recommendedColumn` (0-indexed) | |
| `code` | explain-and-code | `kicker`, `description`, `code`, `language`, `highlightLines` | `language` is documentation-only today. |
| `code` | focus-lines | `code`, `highlightLines` | No `kicker`/`description`/intro title. |
| `data-visual` | metric-highlight | `kicker`, `metric`, `metricLabel`, `imageSrc`, `items[]` | `metric`/`metricLabel` fall back to `title`/`description` if omitted. |
| `data-visual` | stat-cards(-orange) | `description`, `stats[]` (value/label) | |
| `data-visual` | comparison-chart, pie-chart | `kicker`, `description`, `chartData[]` (label/value) | |
| `data-visual` | region-chart | `description`, `regionSeries[]` (name + data[]) | |
| `data-visual` | concept-diagram | `kicker`, `description`, `items[]` (title, optional icon) | Maximum 4 nodes. `items[].icon` overrides the auto-guess; item `description` is accepted but unused. |
| `quote` | centered-quote(-black) | `attribution` | `title` is the quote text. |
| `quote` | pull-quote(-black) | `attribution`, `kicker`, `description` | `kicker` defaults to “Context”. |
| `closing` | next-steps | `kicker`, `description`, `items[]` (title, optional icon) | Maximum 4. Item `description` is accepted but unused. |
| `closing` | final-statement | `kicker`, `description` | |

The shipped `swiss-modern` and `linear-dark` templates implement the v2
catalog with their own variants and structured fields. Those fields remain
template-owned; they follow the same rule of one YAML source field per rendered
value and are not encoded as heading prose.

### Annotation policy (reused)

Speaker Notes / Design Notes / Review Questions carry forward the existing in-content annotation approach (`engine/skills/presentation-crafting/references/annotation-policy.md`). This is the "annotation" module — no new mechanism invented.

Exports strip only `### Speaker Notes`. `### Design Notes` and `### Review Questions` ship inside the export bundle's deck content today; stripping them too is planned.

### Blocks & morph (design-primitives layer)

Slides compose shared **block types** from the primitives layer. Prose blocks stay free-form in the sections above; **structured/data blocks** (chart, table, stat) and **morph anchors** are declared explicitly so they render deterministically and can animate across slides.

```yaml
# inside a slide's yaml block
blocks:
  - type: "chart"          # from block-catalog v1
    id: "revenue-chart"
    morph: "revenue"       # shared anchor: morphs to the block with morph:"revenue" on another slide
    data:
      kind: "bar"
      series: [ { label: "Q1", value: 10 }, { label: "Q2", value: 18 } ]
  - type: "stat"
    id: "arr"
    data: { value: "$1.2M", label: "ARR" }
```

- On `1.x` decks the validator requires `blocks[].type` to exist in the declared `blockCatalog`. On `2.x`/`3.x` decks `blocks[]` is validated for catalog membership and required fields (2026-11-24), but no runtime reads it yet — rendering of `blocks:` on these schemas is a separate open criterion; `morph` anchors work.
- `morph` anchors with the same name on consecutive slides tween between states in the runtime.
- Prose-only slides need no `blocks:` list; the template renders the section prose via default blocks.

## 5. Field ownership

| Field / area | Owner | Edited via |
|---|---|---|
| `deck.json` structure, slide order/type | CLI | `aideck new`, `slide add/remove/move`, `anim/transition` |
| `title`, `description`, `items`, table/image/chart fields, notes, and annotations | Agent/human | `content.md` |
| `assets/` | Agent/human/CLI | file ops / generators |
| `.build/` | CLI | `export` |

Invariant: order + type live in `deck.json`; prose + intent live in `content.md`. Keep them in sync — CLI slide ops update both.

## 6. Validation

The following is the validation contract for this schema. The
canonical `validate-slide-content.mjs` implementation (and `aideck validate`,
which wraps it) now dispatches on the major of the deck's
`contentSchemaVersion`: a `1.x` deck is judged by its frozen legacy rule set
and must pass exactly as it always has; a `2.x` or `3.x` deck is judged by the
rules below (they share one grammar). No deck migration exists or is planned —
existing v1 decks stay on v1 indefinitely.

`aideck validate <deck>` (wrapping the canonical
`validate-slide-content.mjs` logic) enforces:

- every `deck.json` slide has a matching `content.md` section and vice-versa;
- every `type` exists in the template manifest's `supportedSlideTypes`;
- required per-slide fields present (`id`, `type`, `title`, `status`, `intent`, `animation`);
- every `items[]` entry has a non-empty `title`;
- every `items[].column`, when present, is `left` or `right`;
- `override.reason` is non-empty when `override.css` or `override.html` is non-empty (on `1.x` decks, when `override.layout` or `override.animation` is not `"none"`);
- `override.css` must not contain `</style>` and `override.html` must not contain `<script`;
- `override.css` must not reference Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`): the HTML export cannot load remote fonts from an override, so declare the font in template CSS or manifest `fonts`;
- a diagram override (CSS carrying the `render-diagram.mjs` generator marker) must reference an existing `assets/diagrams/*.json` whose content hash still matches the rendered output, must pass diagram IR v1 validation, must keep its unique scope class on the html root, and must set `override.layout`/`override.animation` to `"none"`;
- `chartData[]` entries are objects with a non-empty string `label` (unique across the series — bars are keyed by it) and a finite numeric `value`; a quoted number fails;
- `images[].src` and `imageSrc` resolve to a file that exists inside the bundle; absolute paths and paths escaping the bundle fail; a missing `alt`/`imageAlt` warns;
- every `items[].icon` value resolves to a real export from `@phosphor-icons/react` (kebab-case or PascalCase); unknown values fail validation with the slide and value named;
- an embedded template snapshot, when present, has the same name, version, and
  slide-type catalog as `deck.json`; otherwise `template.set`/`version` resolves
  to `templates/<name>.template` first, then the installed
  `engine/templates/<name>.template` default.

V1-to-v2 conversion is not part of `aideck upgrade`. It is an explicit,
user-requested, agent-operated workflow owned by the engine's
`content-schema-migration` skill. The agent works on a copy, migrates a
compatible template and content together, validates and visually compares both
versions, and waits for approval before replacing canonical files.

## 7. Migration from current layout

The historical `working-files/{slug}/` layout maps to `decks/{slug}.deck/` as
follows. This describes the bundle layout; it is not an automatic v1 content
migration:

- `content/{slug}.slides.md` → `content.md`; frontmatter → `deck.json`.
- `assets/` → `assets/`.
- `source/`, `export/` → `.build/` (regenerable; not canonical).

## 8. Portability & sharing

- Move/copy the `.deck` folder between projects/users — its embedded template
  snapshot is the first preview source; an installed matching set is the
  fallback when no snapshot is present.
- `aideck pack <deck>` writes `decks/{slug}.deck.zip` by default, excluding `.build/` and `.DS_Store`. `aideck unpack` restores it and refuses to overwrite an existing deck unless `--force` is given, which merges into it.
- If the recipient lacks the template set and the deck has no embedded snapshot, `aideck verify`/`doctor` report a `source-missing` error with an `aideck deck retemplate <slug> --to <template>` hint.

## 9. Templates as `.template` bundles (separate artifact)

Template sets are their own folder-bundle artifact — **`*.template`** — kept
separate from decks so the two evolve/upgrade independently. Project-authored
templates live in `{root}/templates/*.template/` by convention; that location
is not configurable. Shipped defaults live in `engine/templates/*.template/`
and are replaced wholesale on engine upgrade.

- **Embed-when-used:** when a deck uses a template, a resolved copy is **embedded into the `.deck`** (e.g. `my-talk.deck/template/`) so the deck stays portable and renders even if the recipient lacks that template installed. `deck.json.template` records `set` + `version`; validation requires the embedded manifest's name and version to match that pinned identity.
- `aideck template ...` commands manage `.template` bundles; `aideck new` embeds the chosen template into the new deck.
- `.template` bundle = `template-manifest.json` (manifest: tokens ref, slide-type→layout map, block/motion catalogs, versions) + `design-system.css` + `layouts/` + `icon-policy.md`. Element animation is engine-owned and tuned through design-system motion tokens.

## 10. Content Schema History

### `3.2.0` (2026-10-29) — current

Additive minor bump; every 3.1.0 deck stays valid unchanged.

- `### Speaker Notes` may open with optional header lines `Pacing:` (`FOCUS`,
  `BRIEF`, `SKIM`, `ON-DEMAND`), `Target:` (a duration such as `90s`, `2m30s`)
  and `Cue:`, in any order, before the Markdown body. Unknown values are
  validator warnings. Presenter mode (`aideck present`) reads them; exports
  never carry speaker notes.

### `3.1.0` (2026-10-09)

Additive minor bump; every 3.0.0 deck stays valid unchanged.

- `tableColumnWidths` (optional): per-column widths for table slides, as
  fractions or percentages. Validated against `tableColumns`; applied by
  `swiss-modern` and `linear-dark` from template version `3.4.0`.
- `tocTitle` (optional): navigation-only slide-list label.

### `3.0.0` (2026-09-04)

One declared value across the engine, both shipped templates, and the showcase
deck. **Major bump, deliberate:** the v3 grammar is identical to the v2 grammar
(same parser, same validator rule set); the major marks the aggregate breaking
changes that landed with the motion unification:

- The element `animation` field now resolves against the **merged, engine-owned
  element-animation catalog** (10 names: `none`, `fade`, `gentle-rise`,
  `soft-scale`, `masked-reveal`, `staggered-list`, `image-drift`, `line-draw`,
  `spotlight`, `morph`). The old template-local animation vocabularies
  (`swiss-anim-*`, `ld-anim-*`) are gone; templates tune motion through
  `--deck-motion-*` tokens instead.
- Slide-level `animation` is now **validated** (against the same catalog) where
  it previously was not — content accepted by a v2-era validator can now fail.
- New templates must declare a **`supportedAnimations`** manifest field listing
  which of the 10 engine animations they cover; legacy templates without it
  are treated as supporting all of them.
- The default **slide-type catalog moves to `v2`** (30 types).
- **`assets/diagrams/`** becomes a recognised bundle location: diagrams authored
  from a typed IR render into deck-local slide overrides.

**What a consumer must do to upgrade a v2 deck:**

1. Replace template-local `animation` values (`swiss-anim-*` / `ld-anim-*`)
   with the engine catalog names above — or remove the field to inherit the
   slide's default.
2. If you authored a template that shipped its own animation CSS, delete it;
   the engine implements every element animation as `primitive-anim-*` CSS.
   Declare coverage in the template manifest's `supportedAnimations` array and
   tune motion via the `--deck-motion-base` / `--deck-motion-ease` tokens.
3. If your template predates `slideTypeCatalog: "v2"`, add/align it.
4. Bump your deck's `contentSchemaVersion` to `3.0.0` only after steps 1–3;
   until then a `2.x` stamp keeps loading correctly.

Decks on `1.x` (or fieldless) are unaffected: the frozen v1 parser and
validator rules are retained, and `supportedContentSchemaMajors: [1, 2, 3]`
keeps them loading.

## Decisions (locked)



- Slide headings are structural only; YAML `title:` is the sole title source, including quote text.
- Card/list data uses one object-array `items[]` shape with optional `description`, `icon`, and `column`.
- `description` maps to the existing `body` render prop; no `body` authoring key is read.
- `css` and `html` extend the existing `override:` object beside `layout`, `animation`, and `reason`.
- `### On-Slide Text` and `### Visual Direction` are removed; explicit fields are the source of visible data and design intent.
- `stats[]`, `images[]`, `chartData[]`, `regionSeries[]`, `tableColumns`, and `tableRows` retain distinct shapes.
- `data-visual` concept diagrams accept `items[].icon` before their semantic-icon guess.
- `language` remains documentation-only metadata for code slides.
- `.build/` lives inside the bundle, git-ignored.
- **Remote (`http(s)`) image srcs warn; they do not fail validation.** A remote asset contradicts the
  self-contained bundle principle above and will not render offline or in an export, so the author is
  told — but decks that deliberately point at a hosted image stay valid. Revisit only if remote assets
  start causing real breakage in shared decks; do not silently promote this to an error.
- **Shape validation covers the props the shipped templates read as data:** `chartData[]`, `images[]`,
  `imageSrc`/`imageAlt`. The remaining array props (`flowSteps`, `commands`, `consequences`,
  `highlightLines`) are Array-checked only by the runtime; their failure mode is empty or garbled text
  rather than a broken render, so they are a known, accepted gap. No remaining open questions.
