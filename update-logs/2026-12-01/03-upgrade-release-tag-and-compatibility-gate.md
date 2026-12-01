# Upgrade: latest release tag by default, compatibility gate, refuse edited engine

Plan: `plans/261120-1942-docs-gap-closure-governance-constitution-and-preview-sidebar/` (distribution phase). Branch `feat/docs-gap-closure`.

## What changed
- `engine/cli/lib/engine-fetch.ts` (new): source/spec resolution moved out of `upgrade.ts`. Bare fetches resolve git sources to their highest `vX.Y.Z` tag via `git ls-remote`; unreadable tags → default branch with a warning. `AIDECK_GITHUB_REPOSITORY` now overrides the configured source; `AIDECK_PACKAGE_SPEC` still overrides the whole spec.
- `engine/cli/lib/upgrade-compatibility.ts` (new): `upgradeBlockers` — downgrade, unsupported content-schema major, schema newer than incoming, unsupported slide-type catalog, for every deck and project template. `isSupportedSlideTypeCatalog` moved here from `verify.ts`.
- `upgrade`: refuses incompatible engines and edited installed engines (with recovery steps) before `replaceTree`. No override flag.
- `init`: an unpinned `npx github:…` whose bundled engine isn't a tagged release installs the latest tag instead (skipped in a git checkout or with `AIDECK_DISTRIBUTION_ROOT`).
- `uninstall`: reinstall hint uses the recorded distribution source.
- Tests: `cli/tests/upgrade-release-tag-and-compatibility.test.ts` (8). Docs: distribution PRD criteria ticked, architecture doc updated.

## Verification
`npm test` 293 pass; build, build:check, lint, typecheck, validate pass.

## Follow-ups
- A default-branch HEAD with the same version as the latest tag can't be told apart from the release (documented in the PRD).
