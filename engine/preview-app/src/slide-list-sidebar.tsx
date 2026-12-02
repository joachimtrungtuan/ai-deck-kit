import { useRef } from "react";

import type { PreviewSource } from "./preview-types";
import { SidebarDeckTitle } from "./sidebar-deck-title";
import { useCenterActiveSlideInList } from "./use-center-active-slide-in-list";

export function SlideListSidebar({ activeIndex, collapsed, galleryHref, onSelect, presentHref, source }: {
  activeIndex: number;
  collapsed: boolean;
  galleryHref?: string;
  onSelect: (index: number) => void;
  presentHref?: string;
  source: PreviewSource;
}) {
  const navRef = useRef<HTMLElement>(null);
  useCenterActiveSlideInList(navRef, activeIndex);
  return (
    <aside className={`preview-sidebar${collapsed ? " is-collapsed" : ""}`}>
      <header className="preview-sidebar-header">
        <div className="preview-slide-header">
          {galleryHref && <a className="preview-back-link" href={galleryHref}>← All templates</a>}
          <p className="preview-label">Slides</p>
          <SidebarDeckTitle label={source.label} />
          {presentHref && <a className="preview-back-link" href={presentHref}>▶ Present</a>}
        </div>
      </header>
      <nav aria-label="Slides" ref={navRef}>
        {source.slides.map((slide, index) => (
          <button className={index === activeIndex ? "is-active" : ""} key={slide.id ?? slide.type} onClick={() => onSelect(index)} type="button">
            <span className="preview-slide-index">{String(index + 1).padStart(2, "0")}</span>
            <span className="preview-slide-type">
              {slide.tocTitle ? <><span className="preview-slide-toc-title">{slide.tocTitle}</span><small className="preview-slide-type-secondary">{slide.type}</small></> : slide.type}
            </span>
          </button>
        ))}
      </nav>
    </aside>
  );
}
