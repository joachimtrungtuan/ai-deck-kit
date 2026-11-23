# Preview sidebar: active-slide centering + title clamp

## What changed

Batch plan 261120-1942, phase 1 (folded from plan 261119-0957). Both sidebar fixes in `engine/preview-app`:

- **Centering:** new `use-center-active-slide-in-list.ts` hook. On every `activeIndex` change (including the first render after reload) a not-fully-visible row scrolls to the vertical center of the list — instant on first render and under reduced motion, smooth otherwise. Scrolls only the nav (`nav.scrollTo`, never `scrollIntoView`); zero-height guard keeps the first-run flag when the sidebar is collapsed.
- **Font-swap correction:** web fonts load after the first paint and shift row metrics (~33–56px drift measured with an instrumented `scrollTo`). After the first-run scroll, the hook re-checks once on `document.fonts.ready` and finishes the centering — only while the scroll position is still the one it applied, so user scrolling or a later animation cancels it.
- **`overflow-anchor: none` on the nav:** the browser's scroll anchoring was nudging scrollTop after our applied scroll, which both drifted the position and defeated the guard above.
- **Title clamp:** new `sidebar-deck-title.tsx` (`SidebarDeckTitle`). Two-line `-webkit-line-clamp` with ellipsis, `overflow-wrap: anywhere`; "Show more"/"Show less" toggle (real button, `aria-expanded`) rendered only when truncated or expanded; `ResizeObserver` re-checks truncation on width/label change; expanded state is local. CSS: `.preview-slide-header` gets `flex: 1; min-width: 0`.

## Why

The two unticked preview PRD §7 criteria (active row findable after reload; long titles overflowing) — closes both. With this, every preview §7 criterion is ticked, so the preview module flips to `shipped` (PRD frontmatter, `docs/modules/README.md`, `docs/project-overview-pdr.md` module map).

## Verification

- Gates: `npm test` (235 pass), typecheck, lint, build:check, validate — all green.
- Browser matrix on a 29-slide scratch deck via `aideck serve` (deleted after): reload on slide 18 centers exactly (off 0 after font settle); end-clamped rows (slide 25/29) clamp at max scroll and stay fully visible; fully-visible rows (slide 12) never scroll; arrowing through visible rows doesn't move the list; past-edge changes center smoothly (instant under reduced motion); manual scroll positions persist; page scroll stays 0; first/last slides clean; zero console errors.
- Title: long title clamps to 2 lines + ellipsis with toggle; short title has no toggle; expand/collapse swaps label and `aria-expanded`; sidebar width change re-checks truncation; reload starts truncated; collapsed sidebar hides the header and toggle.

## Follow-ups

- Batch phases 2–9 remain pending in `plans/261120-1942-docs-gap-closure-governance-constitution-and-preview-sidebar/`.
- Changelog entry deferred to the next release (per plan).
