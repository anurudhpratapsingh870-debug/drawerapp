import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PillScrollStripProps {
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}

/**
 * Horizontal pill bar with smooth edge fade masks and subtle chevron nudge buttons
 * so pills never clip harshly mid-word (fixes "Ico" / "Co..." truncation).
 */
export function PillScrollStrip({ children, ariaLabel, className = '' }: PillScrollStripProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const sync = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    sync();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sync]);

  const nudge = (dir: -1 | 1) => {
    ref.current?.scrollBy({ left: dir * 130, behavior: 'smooth' });
  };

  return (
    <div className={`relative flex items-center gap-1 min-w-0 ${className}`} aria-label={ariaLabel}>
      {canLeft && (
        <button
          type="button"
          aria-label="Scroll categories left"
          onClick={() => nudge(-1)}
          className="deck-tactile-btn shrink-0 h-5 w-5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xs inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
        >
          <ChevronLeft size={11} />
        </button>
      )}
      <div
        ref={ref}
        onScroll={sync}
        onWheel={(e) => {
          const el = ref.current;
          if (!el || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
          if (el.scrollWidth > el.clientWidth + 2) {
            e.preventDefault();
            el.scrollLeft += e.deltaY;
          }
        }}
        className={`flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 min-w-0 flex-1 snap-x snap-proximity ${canRight ? 'pr-2' : ''} ${canLeft ? 'pl-2' : ''}`}
        style={{
          maskImage:
            canLeft && canRight
              ? 'linear-gradient(to right, transparent, black 10px, black calc(100% - 10px), transparent)'
              : canRight
                ? 'linear-gradient(to right, black calc(100% - 12px), transparent)'
                : canLeft
                  ? 'linear-gradient(to right, transparent, black 12px)'
                  : undefined,
          WebkitMaskImage:
            canLeft && canRight
              ? 'linear-gradient(to right, transparent, black 10px, black calc(100% - 10px), transparent)'
              : canRight
                ? 'linear-gradient(to right, black calc(100% - 12px), transparent)'
                : canLeft
                  ? 'linear-gradient(to right, transparent, black 12px)'
                  : undefined,
        }}
      >
        {children}
      </div>
      {canRight && (
        <button
          type="button"
          aria-label="Scroll categories right"
          onClick={() => nudge(1)}
          className="deck-tactile-btn shrink-0 h-5 w-5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-xs inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
        >
          <ChevronRight size={11} />
        </button>
      )}
    </div>
  );
}
