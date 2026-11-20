# AI Deck Kit Modules

Each module owns a distinct surface (CLI, skill, runtime) and coordinates via dependency graph. Every module has a PRD (Product Requirements Document) following the shared template in `module-prd-template.md`.

## Module Index

| Module | Surface | Purpose | Status | PRD |
|--------|---------|---------|--------|-----|
| **Core Orchestration** | CLI, Skill | Workspace resolution, init/upgrade/doctor/config/list. Entry point for all operations. | shipped | [core-orchestration-module-prd.md](./core-orchestration-module-prd.md) |
| **Design Primitives** | CLI, Skill, Runtime | Shared blocks (text, chart, table, etc.), motion vocabulary, base token contract. Foundation for all templates. | partial | [design-primitives-module-prd.md](./design-primitives-module-prd.md) |
| **Presentation** | CLI, Skill | Deck/slide lifecycle: new, add/remove/move slides, animations, sync deck.json ↔ content.md. | partial | [presentation-module-prd.md](./presentation-module-prd.md) |
| **Template Management** | CLI, Skill | Author/register template sets. Compose primitives, define slide-type layouts, manage versions. | shipped | [template-management-module-prd.md](./template-management-module-prd.md) |
| **Generation** | CLI, Skill | Outline-first deck creation: scaffold structure, agent fills content. Reduces hallucination. | partial | [generation-module-prd.md](./generation-module-prd.md) |
| **Export & Package** | CLI, Runtime | Export to HTML (self-contained), PDF, or zip archive. Uses existing React/export runtime. | partial | [export-package-module-prd.md](./export-package-module-prd.md) |
| **Preview** | CLI, Runtime | Shared React preview app. Serves any .deck via manifest resolver. Field editor writes slide values back to content.md; morph transitions at runtime. | partial | [preview-module-prd.md](./preview-module-prd.md) |
| **Presenter** | CLI, Runtime | Presenter and audience windows: `aideck present`, speaker notes, timers, pacing, rehearsal log. | shipped | [presenter-module-prd.md](./presenter-module-prd.md) |
| **Annotation** | CLI, Runtime | Reuse existing in-content annotations (Speaker Notes, Design Notes, Review Questions): validation, plus the preview feedback toolbar (`agentation`). | shipped | [annotation-module-prd.md](./annotation-module-prd.md) |
| **Distribution & CI/CD** | CLI | Install via `npx`, `reinstall`, `uninstall`, run CI pipeline (lint/typecheck/smoke tests), publish releases. | partial | [distribution-cicd-module-prd.md](./distribution-cicd-module-prd.md) |

"Shipped" means every success criterion in the PRD is met; "partial" means some are still open.

## Adding a New Module

To add a future module:

1. Copy `module-prd-template.md` to a new file (kebab-case name).
2. Fill in all 9 sections: Purpose, Responsibilities, Surfaces, Inputs & Outputs, Files & Data Touched, Dependencies, Success Criteria, Risks & Mitigations, Open Questions.
3. Set `depends_on: [...]` in frontmatter to declare dependencies on other modules.
4. Add row to this index table.
5. Ensure CLI ↔ skill contract is clear (CLI for deterministic; skill for creative).

## Dependency Graph

Modules depend on (→ means "depends on"):

```
generation         → presentation, template-management
export-package     → presentation, preview
annotation         → presentation, preview
presentation       → core-orchestration, design-primitives
template-management → design-primitives
preview            → design-primitives
presenter          → preview, presentation, annotation, export-package
core-orchestration (no deps, root)
design-primitives  (no deps, foundation)
distribution-cicd  (no deps, installer)
```

## References

- `module-prd-template.md` — template structure (frontmatter + 9 sections).
- `system-architecture.md` — two-root model, module surfaces, versioning.
- `deck-format-spec.md` — .deck bundle, .template bundles, field ownership.
- `project-overview-pdr.md` — vision, scope, non-goals.
- `export-progressive-html-functional-requirements.md` — functional requirements for the progressive, de-duplicated, CSP-hardened HTML export (sub-spec of Export & Package).
