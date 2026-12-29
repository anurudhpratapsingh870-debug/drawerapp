import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { computeIndicatorMetrics, IndicatorMetrics } from '../../utils/uiMotionEngine';
import { playTactileSound } from '../../utils/tactileSound';

export interface StudioSegmentOption<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  shortcut?: string;
  badge?: string | number;
  badgeTone?: 'neutral' | 'warning' | 'danger';
  testId?: string;
}

export interface StudioSegmentedControlProps<T extends string = string> {
  options: StudioSegmentOption<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function StudioSegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: StudioSegmentedControlProps<T>) {
  const trackRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<IndicatorMetrics>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measureIndicator = useCallback(() => {
    const track = trackRef.current;
    const activeBtn = tabRefs.current[value];
    if (!track || !activeBtn) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    if (activeBtn.offsetParent === track) {
      setIndicator({
        left: activeBtn.offsetLeft,
        top: activeBtn.offsetTop,
        width: activeBtn.offsetWidth,
        height: activeBtn.offsetHeight,
        visible: activeBtn.offsetWidth > 0 && activeBtn.offsetHeight > 0,
      });
      return;
    }
    const next = computeIndicatorMetrics(
      track.getBoundingClientRect(),
      activeBtn.getBoundingClientRect(),
      { left: track.scrollLeft, top: track.scrollTop }
    );
    setIndicator(next);
  }, [value]);

  useLayoutEffect(() => {
    measureIndicator();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureIndicator());
    observer.observe(track);
    Object.values(tabRefs.current).forEach((btn) => {
      if (btn) observer.observe(btn);
    });
    return () => observer.disconnect();
  }, [measureIndicator, options.length]);

  return (
    <nav
      ref={trackRef}
      aria-label={ariaLabel}
      role="tablist"
      className={`oc-sliding-tabs inline-flex items-center gap-0.5 p-1 rounded-full bg-[var(--velum-segment-track)] border border-[var(--velum-border)] shrink-0 ${
        size === 'sm' ? 'h-[30px]' : 'h-[32px]'
      } ${className}`}
    >
      {indicator.visible && (
        <span
          aria-hidden="true"
          data-slot="tabs-indicator"
          className="!rounded-full"
          style={{
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          }}
        />
      )}
      {options.map((opt) => {
        const active = opt.id === value;
        const badgeColor =
          opt.badgeTone === 'danger'
            ? 'text-[var(--velum-danger)]'
            : opt.badgeTone === 'warning'
            ? 'text-[var(--velum-brass)]'
            : 'text-[var(--velum-ink-muted)]';

        return (
          <button
            key={opt.id}
            ref={(el) => {
              tabRefs.current[opt.id] = el;
            }}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            onKeyDown={(event) => {
              const index = options.indexOf(opt);
              const next = {
                ArrowRight: (index + 1) % options.length,
                ArrowLeft: (index + options.length - 1) % options.length,
                Home: 0,
                End: options.length - 1,
              }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              event.stopPropagation();
              const id = options[next].id;
              tabRefs.current[id]?.focus();
              if (value !== id) onChange(id);
            }}
            aria-selected={active}
            data-active={active ? 'true' : 'false'}
            data-testid={opt.testId}
            title={opt.shortcut ? `${opt.label} (${opt.shortcut})` : opt.label}
            onClick={() => {
              if (!active) playTactileSound('nav');
              onChange(opt.id);
            }}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 rounded-full font-medium tracking-[-0.01em] whitespace-nowrap cursor-pointer select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
              size === 'sm' ? 'h-[22px] px-2.5 text-[11.5px]' : 'h-[24px] px-3 text-[12px]'
            } ${
              active
                ? `${
                    indicator.visible
                      ? 'bg-transparent'
                      : 'bg-[var(--velum-segment-active)] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_1px_var(--velum-border)]'
                  } text-[var(--velum-segment-active-ink)] font-semibold`
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <span>{opt.label}</span>
            {opt.badge !== undefined && opt.badge !== 0 && opt.badge !== '' && (
              <span className={`text-[11px] font-semibold tabular-nums ${badgeColor}`}>
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
