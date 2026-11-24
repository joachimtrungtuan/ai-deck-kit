# 2026-11-24 — Phase 05: deck validator gaps on 2.x/3.x

**What changed.** The content validator's 2.x/3.x path now (a) compares each slide's `type` against deck.json per id and rejects mismatches, (b) validates `blocks[]` for block-catalog v1 membership and required fields (fields may sit on the entry or under its `data:` envelope; `blockCatalog` is already a required deck.json field on these schemas, so the v1-style "no blockCatalog" branch is unreachable and was not ported), and (c) checks `layoutVariant`/`backgroundVariant` membership against the deck's template snapshot manifest using the phase-04 shapes — a type with no declared variants accepts absent or `"default"` only. The keyed `backgroundVariants` form survives into the validator as `backgroundVariantsByType` alongside the flat union the frozen v1 rules read.

**Why.** Closes the presentation §7 type-mismatch criterion and both design-primitives §7 data-block/variant-membership criteria. Rendering of `blocks:` on 2.x/3.x stays open as a separate recorded criterion (deliberate out-of-scope per the phase plan).

**Verification.** `npm test` (263 pass — 4 new fixture tests against the shipped showcase deck), `typecheck`, `lint`, `build:check`, `validate` green.

**Decisions made unattended** (review these):
- Type mismatch enforced on the 2.x/3.x path only — the v1 rule block is explicitly frozen and its behavior is not extended.
- The literal value `"default"` is accepted for variants only when the type declares none; a type with declared variants checks membership strictly (v1 parity).
- Required block fields are read from `entry.data` or the entry itself, matching the deck-format-spec examples.

**Commits.** Validator + tests + docs sync.

**Follow-ups.** Rendering `blocks:` on 2.x/3.x is a new open design-primitives criterion.
