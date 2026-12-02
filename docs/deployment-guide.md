# AI Deck Kit — Deployment & Upgrade

End-user installation and daily commands are documented in [../README.md](../README.md). This guide covers the mechanics behind them.

## Install

The GitHub-source installer is implemented and smoke-tested in CI. A clean GitHub install on a fresh machine was verified at v1.6.0; the package is not published to the npm registry.

From a project root:

```sh
npx github:joachimtrungtuan/ai-deck-kit init --here
```

By default, the command creates `engine/`, `decks/`, `templates/`, and the root `ai-deck-kit.json` pointer. `init` refuses to install the engine at the project root itself. To put the engine in a different subfolder while retaining root-level CLI discovery:

```sh
npx github:joachimtrungtuan/ai-deck-kit init --dir tools/ai-deck-kit
```

### Install sequence

1. **Prerequisite preflight.** Hard requirements (macOS or Linux — WSL counts as Linux; Node ≥ 22.6.0, npm, git) abort the install before anything is written; soft ones (`zip`/`unzip`, Chrome, ImageMagick) only warn, naming the feature each unlocks. Set `CHROME_PATH` when Chrome is installed somewhere the check doesn't look. `--skip-checks` downgrades a hard failure to a warning. `aideck doctor` runs the same report against an already-installed workspace, where git is only a warning — it isn't needed until the next `aideck upgrade`.
2. **Engine copy + pointer.** The pinned engine is copied to the chosen root and `ai-deck-kit.json` is written.
3. **Dependency install.** `npm ci --prefix <engineRoot>`, honouring the committed `engine/package-lock.json` so every install resolves the same dependency tree. Set `AIDECK_SKIP_INSTALL` for CLI-only scaffolding without preview/export dependencies.
4. **Version-control boundary.** A `.gitignore` block ignores the resolved engine directory, the `./aideck` wrapper, and `**/.build/`; `decks/` and `ai-deck-kit.json` are deliberately left committable. A missing file is created; an existing one is appended to, and a file already carrying the block is left untouched.
5. **Project wrapper.** `./aideck` is written at the project root, so the toolkit is fully usable with no global registration.
6. **Skill wiring.** See below.
7. **Command registration offer.** Interactive only; see [Command registration](#command-registration).

### Skill wiring

`engine/skills/*` are linked into the agent home (`.claude` or `.agents`) so the agent runtime can load them. Resolution walks up from the project root:

- An agent home **at the project root** is wired without prompting.
- A home found **further up** triggers a three-way prompt: use that folder, type an explicit path, or skip.
- Non-interactive runs (no TTY, or `AIDECK_NON_INTERACTIVE` set) wire only a root-level home and otherwise skip with a pointer to `aideck skills wire`.
- The Claude safeguard hooks need consent, so non-interactive runs skip them unless `--safeguards` is passed to `init` or `skills wire`.

Links are relative symlinks, with a copy fallback where symlinks are unavailable. An existing real directory that the toolkit did not create is never replaced. Re-running is idempotent:

```sh
aideck skills wire [--to <path>] [--safeguards]
aideck skills unwire [--to <path>]
```

`unwire` undoes `wire` for a project: it removes only the symlinks `wireSkills` created (a managed link is identified by where it resolves, not by name, so a user's own real folder of the same name is never touched — this still works after the engine tree is gone, since resolution reads the link's stored target rather than requiring it to exist), the Claude write-guard and verify hooks for `.claude` homes, and the boundary notes it added to `AGENTS.md`/`CLAUDE.md` and `.gitignore`. Without `--to`, it targets every agent home found at the project root — the same set a non-interactive `wire` would use.

### Command registration

```sh
aideck link
aideck unlink
```

`link` writes `engine/cli/resolver.mjs` into npm's global bin directory. The resolver holds no toolkit logic and no version: it walks up from the working directory to the nearest `ai-deck-kit.json` and executes that workspace's `engine/cli/index.mjs`. Consequences:

- One registration serves every workspace on the machine, permanently.
- Each project runs its own pinned engine; upgrading one project cannot affect another.
- Moving or re-installing a project needs no re-registration.

The same resolver backs the package's `aideck` bin entry, so a global install of the package resolves per-workspace rather than pinning the globally installed engine. (The package is not on the npm registry; a global install would come from the GitHub source.)

Registration refuses to overwrite a binary it does not recognise, but does replace an earlier `npm link`-style symlink that pointed straight at one project's engine CLI. `globalBinDir()` prefers an explicit npm prefix env override, falls back to `npm prefix -g` when that path exists — npm masks path segments it mistakes for secrets — and otherwise uses the directory holding the running `node`.

Without registration, invoke the project wrapper or the copied CLI directly:

```sh
./aideck new my-talk --template swiss-modern
node ./engine/cli/index.mjs new my-talk --template swiss-modern
```

Use `./tools/ai-deck-kit/cli/index.mjs` when `--dir tools/ai-deck-kit` was used.

## Preview

The same shared, read-only preview app handles the gallery, decks, and templates:

```sh
aideck serve
aideck serve --deck my-talk
aideck serve --template swiss-modern
```

The browser opens automatically. Add `--no-open` for automation and `--port <port>` to select a port. `--deck` and `--template` are mutually exclusive.

Template selection checks the project's `templates/{name}.template/` first, then the shipped default at `engine/templates/{name}.template/`. If neither resolves, `serve` fails naming both locations — it never substitutes a different template. The CLI validates the selected template's manifest, CSS files, layout index, and declared layout sources before starting Vite, and prints what it resolved (deck path, or template name + origin + version + path) so the target is verifiable from the terminal. Passing a template name where a deck is expected fails with the correct command.

## Upgrade

When the `aideck` binary is installed or linked, run from the project root or any descendant directory:

```sh
aideck upgrade                  # newest engine on main
aideck upgrade --to <version>   # a tagged release, e.g. --to 1.6.0
```

A bare `aideck upgrade` fetches the GitHub source's default branch (`main` HEAD), which can be ahead of the latest tagged release; `--to <version>` fetches tag `v<version>`. An upgrade replaces the resolved `engineRoot` and reinstalls engine dependencies so the preview runtime works immediately. It also rewrites `engineVersion` in `ai-deck-kit.json`, refreshes the managed rules block in `AGENTS.md`/`CLAUDE.md`, re-wires skill links and Claude hooks, writes the engine integrity manifest, and runs `aideck doctor`. `assertUpgradeScope` refuses an engine root that overlaps `decks/` or a workspace path outside the project root; there is no further deck-preservation check at runtime (CI proves it by hashing `decks/` across an upgrade). Before the engine tree is replaced, any non-shipped template bundle left inside `engine/templates/` by the old two-location layout is moved into the project's `templates/`, so an upgrade cannot delete a user's template. The `decks/` and project `templates/` roots are never copied, removed, or migrated. `aideck doctor` reports schema, slide-catalog, template-version, and missing/stale guidance mismatches without silently rewriting a deck. Run `aideck guidance sync` to reconcile only generated template/deck guidance after reviewing that report. Upgrading is a single command — never delete-and-reinstall.

## Removal And Repair

```sh
aideck reinstall                                        # reinstall engine dependencies
aideck remove deck <slug> --yes
aideck remove template <name> --reassign <other> --yes
aideck uninstall --yes                                  # remove engine, pointer, ./aideck; keep user data
aideck uninstall --purge --yes                          # also remove decks/ and templates/
```

Every destructive command prints its full target list before deleting, requires `--yes`, and refuses any path at or outside the project root. `remove template` refuses shipped defaults, and refuses to delete a template decks still use unless `--reassign` is given — in which case affected decks are re-templated first. `uninstall` also runs `skills unwire` for the project root, so it never leaves dangling skill symlinks, stale Claude hooks, or boundary notes behind — with or without `--purge`.

For a local release smoke test, pass an engine directory explicitly:

```sh
aideck upgrade --to <version> --source /path/to/engine
```

`AIDECK_ENGINE_SOURCE` is the environment equivalent of `--source`. Remote upgrades use the `source` in the installed engine's `distribution.json` (`github:joachimtrungtuan/ai-deck-kit`). Because that field is always set, `AIDECK_GITHUB_REPOSITORY` is only read when it is missing, which shipped engines never are. `AIDECK_PACKAGE_SPEC` overrides the full npm spec for CI or a private registry.

## CI/CD

Pull requests and pushes to `main` run:

- `npm ci` for the engine, then Chromium and ImageMagick for export.
- `npm run lint` (JavaScript syntax) and `npm run typecheck`.
- `npm run build:check` — the committed CLI build matches its source.
- `npm run validate` — template manifests plus release-package checks for both shipped `.template` bundles.
- `npm test` — the `node:test` suite.
- `npm run test:smoke` — a clean nested-engine install (`--dir tools/ai-deck-kit`) for both shipped templates, HTML and PDF export (checking Speaker Notes don't leak), and an upgrade hash check proving `decks/` is unchanged.

Tags matching `vMAJOR.MINOR.PATCH` run the configured release workflow. The workflow validates the engine, packs the root `ai-deck-kit` package, and creates the GitHub release with the tarball plus `engine.version.json` attached. A failed run leaves the release without assets (v1.0.2 is the one case). Release notes are edited in afterwards; the full procedure is in `CLAUDE.md` → "Releases". Install from a tagged GitHub source with `npx github:joachimtrungtuan/ai-deck-kit#v<version> init`.

## Versioning

The package, engine, and root pointer use semver. Deck compatibility is checked separately through `contentSchemaVersion`, `slideTypeCatalog`, `blockCatalog`, and template versions. Upgrade never force-migrates user content.

### Content-schema compatibility

The engine supports content-schema majors 1, 2 and 3 (`supportedContentSchemaMajors: [1, 2, 3]` in `engine.version.json`; current `contentSchemaVersion` is `3.2.0`). Existing decks stay untouched: each deck is parsed and validated by the parser for the major it is stamped with, and v1 support is permanent. New decks take the schema version their template manifest declares; the shipped `linear-dark` and `swiss-modern` templates declare `3.2.0`. A project-local template keeps its own declared version, and upgrading the engine migrates neither the template nor its decks.

When a user explicitly requests migration, the installed `content-schema-migration` skill operates on one working copy at a time. It migrates content and a compatible template together, validates and renders the candidate, and requires user approval before canonical replacement. Engine upgrade remains non-migrating.
