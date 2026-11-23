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
    const navRect = nav.getBoundingClientRect();
    // Collapsed sidebar: the nav has no box; keep the first-run flag so the
    // next change after expanding still centers instantly.
    if (navRect.height === 0) return;
    const rowRect = row.getBoundingClientRect();
    const first = isFirst.current;
    isFirst.current = false;
    const fullyVisible = rowRect.top >= navRect.top && rowRect.bottom <= navRect.bottom;
    if (fullyVisible) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    nav.scrollTo({
      top: nav.scrollTop + (rowRect.top - navRect.top) - (navRect.height - rowRect.height) / 2,
      behavior: first || reduce ? "auto" : "smooth",
    });
  }, [activeIndex]);
}
