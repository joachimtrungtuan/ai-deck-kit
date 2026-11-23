# Preview sidebar UX spec, docs audit, and 2-phase plan

## What changed

- `docs/modules/preview-module-prd.md` §7: added two unchecked success criteria. One centers the active slide row in the slide list whenever the slide changes. The other clamps long deck titles to two lines with a Show more/Show less toggle. Both were confirmed with the user in an advise session.
- `plans/reports/docs-261119-0957-documentation-status-and-maintenance-audit.md`: a read-only audit of how docs are kept. It found stale status lines in the overview and roadmap, rule files that name docs which don't exist, stale PRD metadata, versions hand-copied into codebase-summary, and no docs validator.
- `plans/261119-0957-preview-sidebar-active-slide-centering-and-title-clamp/`: a plan with two sequential phases. Phase 1 is active-row centering; phase 2 is the title clamp.

## Why

The user asked to record the confirmed sidebar UX spec, get a status report on doc maintenance, and plan the implementation.

## Follow-ups

- Implement with `/ak:cook plans/261119-0957-preview-sidebar-active-slide-centering-and-title-clamp/plan.md`.
- The audit's recommended doc fixes are not applied yet and await the user's decision.
- No product code changed, and nothing is committed.
