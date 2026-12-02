# Upgrade/init review fixes

## What changed
- `aideck upgrade`: the compatibility check and the edited-engine refusal now run before legacy templates are moved out of the engine, so a refused upgrade leaves the workspace untouched.
- Edited-engine recovery text passes `--dir <folder>` to `init` when the engine is not in `engine/`.
- A bare upgrade whose latest release is not newer than the installed engine fetches nothing (it used to download an older release only to refuse it).
- Compatibility gate: a deck whose `deck.json` is missing or unreadable is reported as a blocker instead of crashing the upgrade.
- `init`: if fetching the latest release fails, the bundled engine is installed with a warning.
- `releaseTags`: `--` before the remote; a dash-prefixed remote is rejected.
- Tests: refused upgrade keeps legacy templates in place; unreadable deck.json is a blocker; test env also clears `AIDECK_PACKAGE_SPEC`.

## Why
Code review of the release-tag upgrade and content-schema 3.2.0 changes.

## Follow-ups
- Not fixed (low): ssh BatchMode for ls-remote, unguarded distribution.json parse, partial deck on gen-scaffold I/O failure, Windows spawn (pre-existing).
