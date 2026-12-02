# AI Deck Kit — Codebase Summary

## Current Shape

AI Deck Kit is a single-package, agent-native presentation toolkit. The root package exposes the `ai-deck-kit` installer and `aideck` binary. The `engine/` tree contains the deterministic CLI, preview/export runtime, primitives, skills, and shipped templates. User decks and user-authored templates are separate workspace data roots.

The shipped template set comprises `swiss-modern` and `linear-dark`; both declare
the current `slideTypeCatalog: "v2"` and `contentSchemaVersion: "3.2.0"`, at
template version `3.5.0`, matching the engine's content schema; the
showcase fixture is `3.0.0`. The engine
supports content-schema majors 1, 2, and 3: existing v1 decks remain frozen,
while newly created decks inherit the selected template's schema. Project-local templates and existing
decks are not migrated by upgrade.

```text
AI Presentation/
├── package.json                 # root distribution package and binaries
├── bin/                         # installer entrypoint
├── engine/
│   ├── cli/                     # aideck commands, workspace resolution, resolver launcher
│   ├── primitives/              # shared blocks, motion, and tokens
│   ├── preview-app/             # shared React preview/export runtime
│   ├── skills/                  # presentation-crafting, presentation-template-creation, content-schema-migration
│   ├── templates/               # *.template presets and catalog documents
│   └── engine.version.json      # engine compatibility/version record
├── scripts/                     # lint, validation, and CI smoke orchestration
├── .github/workflows/           # CI and tagged release workflow definitions
├── docs/                        # product, architecture, module, and deployment docs
└── plans/                       # implementation plans and reports
```

## Presenter Mode

`engine/preview-app/src/presenter/` holds the presenter and audience windows
(channel, navigation API, notes sanitizer, talk clock, rehearsal log, keyboard
and window-placement logic, export-drift check). `engine/cli/commands/present.ts`
implements `aideck present`. `engine/preview-app/strip-presenter-sections.ts` removes
speaker notes, design notes and review questions from export builds.

## HTML Export

`engine/cli/commands/output.ts` owns the public
`aideck export html <deck-id> [--mode single|web]` surface. The shared
implementation lives in `engine/skills/presentation-crafting/scripts/` and
`engine/preview-app/`: source scanning happens before the Vite build, then Google Fonts imports in
the generated CSS are rewritten to embedded fonts; single mode keeps one self-contained `index.html`, while web
mode emits `index.html` plus only referenced `assets/`. The runtime loader gates
the first four slides, then prioritizes a late jump. CSP metadata, frame refusal,
and the native Chrome headless check are assembled by the export scripts. PDF
continues to consume the generated HTML and flatten it through Chrome and
ImageMagick.

## Runtime Flow

1. The installer checks prerequisites, copies the pinned engine into `engine/` (default) or another subfolder via `--dir` (the project root is refused), writes `ai-deck-kit.json` and the `./aideck` wrapper, links the engine skills into the project's agent home, and offers to register the global launcher.
2. `aideck` walks upward to resolve that pointer and operates on the selected `decks/` root. The registered launcher is `engine/cli/resolver.mjs`, which carries no version of its own and delegates to the resolved workspace's engine.
3. `aideck new` creates a `.deck` bundle from a shipped template and embeds its
   pinned snapshot. Manifest-backed preview resolves that embedded snapshot
   first, then project `templates/<name>.template`, then the shipped `engine/templates/<name>.template` (the project copy wins on a name clash).
4. The shared preview runtime reads the selected bundle's manifest, layout
   index, components, CSS, and deck class generically, then exports standalone
   single/web HTML or raster PDF.
5. `aideck upgrade` replaces the resolved engine tree and refreshes engine dependencies, the root pointer, the rules block, skill links and hooks, and the integrity manifest; it rescues legacy templates and runs `doctor`. `assertUpgradeScope` keeps it out of `decks/` and project `templates/`; user decks are never migrated.

## Verification Snapshot

The progressive export implementation has local evidence for lint, TypeScript
typecheck, template validation, source-fixture smoke coverage, HTML/PDF export,
native Chrome/Safari/Firefox checks, and `npm pack --dry-run`. The repository
also defines GitHub Actions for CI and tagged release packaging. v1.6.0 was
published by the `Engine Release` workflow on 2026-12-02; some versions landed
untagged (see `project-changelog.md`).

A clean GitHub install on a fresh machine was verified at v1.6.0; the kit is
not published to the npm registry.

## Maintenance Notes

- Keep `engine/` behavior and the root installer contract synchronized.
- Treat `ai-deck-kit.json`, `engine.version.json`, deck schema/catalog versions, and template manifests as compatibility boundaries.
- Template icon names resolve against the full Phosphor React namespace; invalid values are rejected by the canonical deck validator with slide/value context, while template-specific icon usage remains owned by each bundle's `icon-policy.md`.
- Update module PRDs when a CLI surface or ownership boundary changes.
- Keep release and clean-install claims tied to observed workflow runs, not workflow definitions alone.
