import { useLayoutEffect, useRef, useState } from "react";

/**
 * Deck title clamped to two lines with a truncation-aware "Show more" /
 * "Show less" toggle. The full label stays in the DOM so screen readers
 * read it all. Expanded state is local — every load starts truncated.
 */
export function SidebarDeckTitle({ label }: { label: string }) {
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const ref = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      // While expanded the box is unclamped, so scrollHeight equals
      // clientHeight; keep the last known truncation state instead.
      if (!expanded) setTruncated(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [label, expanded]);

  return (
    <>
      <h1 className={expanded ? "is-expanded" : ""} ref={ref}>{label}</h1>
      {(truncated || expanded) && (
        <button aria-expanded={expanded} className="preview-title-toggle" onClick={() => setExpanded(!expanded)} type="button">
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}
