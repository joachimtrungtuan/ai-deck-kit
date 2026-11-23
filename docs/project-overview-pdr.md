# AI Deck Kit — System PRD

**Status:** Engine 1.5.2 released (2026-11-16). Each pushed `v*` tag publishes through the `Engine Release` GitHub workflow (some versions landed on `main` untagged; see the changelog), and installs use `npx github:joachimtrungtuan/ai-deck-kit init`. A registry-backed clean install is still unverified. Release history: `project-changelog.md`.
**Supersedes:** the enclosed React-only "AI Presentation" workspace model.

This is the system-level requirement record. It states the product intent, the requirements that cut across modules, and the map of modules that own everything else. Each module's own contract and success criteria live in its PRD under `modules/`. Per the docs-first rule in `CLAUDE.md`, a new requirement is recorded in the owning PRD (or here, when it spans modules) before it is planned or coded.

## 1. Vision

**AI Deck Kit** is a portable, agent-native toolkit for building browser presentations. One command installs it into any project on any machine; after that the AI agent (Claude Code, Codex, …) is the runtime. A deterministic CLI (`aideck`) owns all repeatable boilerplate work, and agent skills own the creative content work. Users create and edit decks and templates by prompting the agent or by running the same CLI commands themselves.

**One line:** More control than Gamma, less weight than PowerPoint: decks are portable, git-friendly source that an AI agent authors and a small CLI scaffolds, serves, presents and exports.

## 2. Why (problems with the old model)

- **Enclosed structure:** logic and user content were tangled in one fixed folder tree, so nothing could scale or be reused.
- **Not portable:** the workspace could not be dropped into another project or handed to another user cleanly.
- **No dedicated deck artifact:** content lived as a loose `.slides.md`, with no self-contained, shareable unit.
- **No repeatable scaffolding:** every new deck or template started from scratch via AI, wasting the agent on boilerplate.
- **No update path:** nothing separated the upgradable engine from the user's working files.

## 3. Goals

1. **Install anywhere.** The root package exposes an `npx` installer that sets up the workspace.
2. **Agent-native runtime.** There is no standalone server app; the agent drives the toolkit through skills and the CLI.
3. **Deterministic core.** Repeatable operations (new deck, new template, serve, present, export, package, validate) are CLI commands, callable by the user or the agent.
4. **Portable deck artifact.** The `.deck` folder bundle is self-contained (content, manifest, assets, pinned template snapshot), git-diffable and zippable.
5. **Hard engine/user-data split.** The engine is version-pinned and upgradable without touching user decks or templates.
6. **Control and flexibility.** One custom React preview/export runtime; the template system stays code-owned.
7. **Multi-user, multi-machine.** Other users on other machines get the same experience.

## 4. Non-Goals

- Not a WYSIWYG editor like Google Slides or PowerPoint. The model is: the agent edits source, the browser previews it. The preview's field editor writes structured values back to `content.md`; it is not a canvas editor.
- Not a hosted SaaS, database app, or account system.
- Not a multi-provider LLM abstraction: the host agent *is* the model layer.
- Not a native `.pptx` editor.

## 5. Primary Users & Flows

- **Deck author (via agent):** prompts the agent, which runs `aideck new` (or `aideck gen scaffold` from an approved outline), authors `content.md`, previews and exports.
- **Deck author (via CLI):** `aideck new my-talk --template swiss-modern`, edits content, then `aideck serve` and `aideck export`.
- **Presenter:** `aideck present <deck>` opens a presenter window with notes, timers and pacing; the presenter opens the audience window from it.
- **Template author:** `aideck template new <name>` scaffolds a set in the project's `templates/`; the agent designs it, then `aideck template validate` and `aideck template version --bump <part>`. Templates never move; there is no install step.
- **Deck maintainer:** `aideck deck status` shows decks that trail their template; `aideck deck retemplate` re-syncs one deck at a time.
- **Project owner:** full control over what the kit put in the folder: `remove deck`, `remove template --reassign`, `reinstall`, `uninstall [--purge]`.
- **Sharer/recipient:** receives a `.deck` bundle or zip (`aideck pack` / `unpack`) and previews or exports it without touching engine internals.

## 6. Module Map

The system divides into ten modules. Each owns a distinct set of CLI commands, skill duties or runtime surfaces; the full index and dependency graph are in [`modules/README.md`](modules/README.md).

| Module | Owns | Status | PRD |
|---|---|---|---|
| Core Orchestration | Workspace resolution; `init`, `upgrade`, `doctor`, `verify`, `config`, `list`, `link`/`unlink`, `skills wire`/`unwire`, `guidance status`/`sync` | partial | [core-orchestration](modules/core-orchestration-module-prd.md) |
| Design Primitives | Block, motion and token catalogs; `blocks`, `motion`, `tokens` | partial | [design-primitives](modules/design-primitives-module-prd.md) |
| Presentation | Deck and slide lifecycle; `new`, `slide add/remove/move`, `anim`, `transition`, `validate`, `remove deck`; `presentation-crafting` skill | partial | [presentation](modules/presentation-module-prd.md) |
| Template Management | `.template` bundles; `template new/validate/list/version`, `deck status/retemplate`, `remove template`; `presentation-template-creation` skill | partial | [template-management](modules/template-management-module-prd.md) |
| Generation | Outline-first scaffolding; `gen scaffold` | partial | [generation](modules/generation-module-prd.md) |
| Preview | Shared React preview runtime; `serve` | partial | [preview](modules/preview-module-prd.md) |
| Presenter | Presenter and audience windows; `present` | shipped | [presenter](modules/presenter-module-prd.md) |
| Export & Package | HTML/PDF export and zip sharing; `export`, `pack`, `unpack` | partial | [export-package](modules/export-package-module-prd.md) |
| Annotation | Speaker Notes, Design Notes, Review Questions in `content.md`; validation | shipped | [annotation](modules/annotation-module-prd.md) |
| Distribution & CI/CD | `npx` installer, `reinstall`, `uninstall`, CI and tagged releases | partial | [distribution-cicd](modules/distribution-cicd-module-prd.md) |

"Shipped" means every success criterion in the module PRD is met; "partial" means some are still open. Open criteria are listed unticked in each PRD.

## 7. System Requirements

These hold for every module. A module PRD may refine them but never relax them.

### Functional

1. **One content source per deck.** `decks/{slug}.deck/content.md` is the single source of truth for text, images, icons, speaker notes and review annotations; `deck.json` holds structure and pinned versions.
2. **One template per deck.** Every slide derives from a declared slide type in the active catalog; overrides are explicit and recorded in the content file.
3. **CLI for the deterministic, skills for the creative.** Every boilerplate operation is a CLI command; skills never hand-write what a command produces.
4. **Validate before handoff.** Decks and templates have validators (`aideck validate`, `aideck template validate`). `export` and `present` do not run them automatically, so the agent runs them before handing a deck over.

### Non-functional

1. **Portability.** A `.deck` carries everything it needs to render (content, assets, template snapshot); it previews and exports the same in any workspace.
2. **Write boundary.** In an installed project `engine/**` is read-only and replaced whole on upgrade; user data lives only in `decks/` and `templates/`. See `system-architecture.md` → "Write boundary".
3. **Versioned contracts, no silent migration.** Templates, slide-type catalog, block catalog and content schema each carry a version. The CLI detects drift and refuses incompatible schemas; it never migrates or bumps a version on its own.
4. **Self-contained output.** Exported HTML carries its own bundle and ships with a restrictive Content-Security-Policy. It needs no network unless the deck or template declares external https origins (allow-listed by exact origin in the CSP); Google Fonts are fetched and inlined at export time.
5. **Agent-agnostic.** Claude Code and other agents are first-class runtimes: skills are plain Markdown read from `engine/skills/`, and `CLAUDE.md`/`AGENTS.md` stay in lockstep.
6. **Small, testable code.** Node/TS CLI with `node:test` coverage; CI runs lint, typecheck, tests, validators and a smoke export on every push.

## 8. Success Criteria (cross-module)

- [ ] A fresh machine runs the installer and produces a previewed and exported deck with no manual setup, including from a registry-backed install. (GitHub-source install works; the registry path is unverified.)
- [x] Creating a new deck or template is a single deterministic command, with no AI needed for boilerplate.
- [x] A `.deck` bundle moves between projects through `pack`/`unpack` and still previews and exports.
- [x] An engine upgrade leaves `decks/` and `templates/` untouched (checked by the CI smoke run).
- [x] Current-format decks on the `swiss-modern` and `linear-dark` templates export to HTML and PDF cleanly (checked by the CI smoke run).

## 9. Scope

**Delivered:** two-root workspace, `.deck` and `.template` formats, the `aideck` CLI, primitives layer, outline-first generation, shared preview and presenter runtime, HTML/PDF export with progressive single/web modes, zip sharing, installer and upgrade path, tagged releases.

**Deferred:** PPTX export, a local WYSIWYG editor, audience-interactive on-slide elements, cloud sharing or hosting.

## 10. References

- `system-architecture.md` (boundaries, write boundary, decisions), `deck-format-spec.md` (bundle contracts), `modules/` (module PRDs), `project-changelog.md` (per-release record), `deployment-guide.md`.
- Landscape: Slidev (closest philosophy: Markdown + components, git-friendly, CLI); reveal.js, Marp and Pandoc (export patterns); presentation-ai (outline-first generation); presenton (folder + HTML templates); Gamma (the control gap this kit closes).

## Decisions (locked 2026-07-22)

- CLI binary: `aideck`.
- Distribution: npx-from-GitHub, single package; no npm scope or registry needed.
- CI generates its own deck via `aideck new` for the export smoke test; no user deck lives in the repo.
