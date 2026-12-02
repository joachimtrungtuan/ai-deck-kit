import { useLayoutEffect, useRef } from "react";

/**
 * Keeps the active row of a scrollable list vertically centered whenever
 * `activeIndex` changes. Scrolls only the `nav` element itself — never
 * `scrollIntoView`, which would also scroll `overflow:hidden` ancestors
 * such as `.preview-shell`.
 */
export function useCenterActiveSlideInList(navRef: { current: HTMLElement | null }, activeIndex: number) {
  const isFirst = useRef(true);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const row = nav?.querySelector<HTMLElement>(".is-active");
    if (!nav || !row) return;
    // Collapsed sidebar: the nav has no box; keep the first-run flag so the
    // next change after expanding still centers instantly.
    if (nav.getBoundingClientRect().height === 0) return;
    const first = isFirst.current;
    isFirst.current = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = first || reduce ? "auto" : "smooth";

    const navRect = nav.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const appliedTop = applyCentering(nav, navRect, rowRect, behavior);

    if (!first || appliedTop === null) return;
    // Web fonts load after the first paint and shift row metrics, so the
    // opening scroll can land slightly off center. Re-check once when fonts
    // settle and finish the centering we started — instant, and only while
    // the scroll position is still the one we applied (any user scroll or
    // later animation cancels it).
    const baseTop = appliedTop;
    document.fonts.ready.then(() => {
      // The mismatch check also skips after a later smooth scroll that the
      // browser clamped (baseTop is the pre-clamp target there) — fine, the
      // re-check is only armed on the first run, which always scrolls
      // instantly, so baseTop is the real clamped position.
      if (navRef.current !== nav || Math.abs(nav.scrollTop - baseTop) > 1) return;
      const currentRow = nav.querySelector<HTMLElement>(".is-active");
      if (!currentRow) return;
      const currentNavRect = nav.getBoundingClientRect();
      if (currentNavRect.height === 0) return;
      const currentRowRect = currentRow.getBoundingClientRect();
      const top = nav.scrollTop + (currentRowRect.top - currentNavRect.top) - (currentNavRect.height - currentRowRect.height) / 2;
      nav.scrollTo({ top, behavior: "auto" });
    });
  }, [activeIndex]);
}

/** Scrolls the nav so the row is vertically centered; returns the applied scrollTop, or null when no scroll was needed. */
function applyCentering(nav: HTMLElement, navRect: DOMRect, rowRect: DOMRect, behavior: ScrollBehavior): number | null {
  if (rowRect.top >= navRect.top && rowRect.bottom <= navRect.bottom) return null;
  const top = nav.scrollTop + (rowRect.top - navRect.top) - (navRect.height - rowRect.height) / 2;
  nav.scrollTo({ top, behavior });
  return behavior === "auto" ? nav.scrollTop : top;
}
