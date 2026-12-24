import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { IconCheck, IconChevronDown } from './icons/VelumIcons';
import { computeFloatingPanelPlacement, FloatingSide } from '../utils/uiMotionEngine';
import { playTactileSound } from '../utils/tactileSound';

export interface VelumSelectOption {
  value: string;
  label: string;
  meta?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface VelumSelectProps {
  id?: string;
  value: string;
  options: VelumSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  align?: 'left' | 'right';
  tone?: 'auto' | 'dark';
  preferUp?: boolean;
  variant?: 'boxed' | 'inline';
  testId?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  side: FloatingSide;
  minWidth: number;
  maxWidth: number;
}

export function VelumSelect({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  ariaDescribedBy,
  ariaInvalid,
  disabled = false,
  placeholder = 'Select option',
  className = '',
  compact = false,
  align = 'left',
  tone = 'auto',
  preferUp = false,
  variant = 'boxed',
  testId,
}: VelumSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const activeOption = options.find((o) => o.value === value) || options[0];

  const findNextEnabledIndex = useCallback(
    (start: number, delta: 1 | -1) => {
      if (options.length === 0) return -1;
      let idx = start;
      for (let step = 0; step < options.length; step++) {
        idx = (idx + delta + options.length) % options.length;
        if (!options[idx]?.disabled) return idx;
      }
      return -1;
    },
    [options]
  );

  const findEdgeEnabledIndex = useCallback(
    (fromEnd: boolean) => {
      if (options.length === 0) return -1;
      const indices = fromEnd
        ? [...options.keys()].reverse()
        : [...options.keys()];
      for (const i of indices) {
        if (!options[i]?.disabled) return i;
      }
      return -1;
    },
    [options]
  );

  const computeCoords = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gutter = 8;
    const estMenuHeight = menuRef.current?.offsetHeight || Math.min(236, options.length * 36 + 14);
    const availWidth = vw - gutter * 2;
    const minWidth = Math.min(Math.max(rect.width, 160), availWidth);
    const maxWidth = Math.min(Math.max(rect.width, 320), availWidth);

    const placement = computeFloatingPanelPlacement(
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      { width: minWidth, height: estMenuHeight },
      { width: vw, height: vh },
      {
        preferredSide: preferUp ? 'top' : 'bottom',
        align: align === 'right' ? 'end' : 'start',
        offsetPx: 6,
        marginPx: gutter,
      }
    );

    setCoords({
      top: placement.top,
      left: placement.left,
      side: placement.side,
      minWidth,
      maxWidth,
    });
  }, [options.length, preferUp, align]);

  useLayoutEffect(() => {
    if (!open) return;
    computeCoords();
    const raf = window.requestAnimationFrame(computeCoords);
    return () => window.cancelAnimationFrame(raf);
  }, [open, computeCoords]);

  useEffect(() => {
    if (!open) return;
    const selectedIdx = options.findIndex((o) => o.value === value && !o.disabled);
    const initialIdx = selectedIdx >= 0 ? selectedIdx : findEdgeEnabledIndex(false);
    setActiveIndex(initialIdx);
    const raf = window.requestAnimationFrame(() => {
      if (initialIdx >= 0) {
        optionRefs.current[initialIdx]?.focus();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, value, options, findEdgeEnabledIndex]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onViewportChange = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      computeCoords();
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, computeCoords]);

  const selectOptionAt = useCallback(
    (idx: number) => {
      const opt = options[idx];
      if (!opt || opt.disabled) return;
      playTactileSound('click');
      onChange(opt.value);
      setOpen(false);
      triggerRef.current?.focus();
    },
    [options, onChange]
  );

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      playTactileSound('pop');
      setOpen(true);
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      const first = findEdgeEnabledIndex(false);
      if (first >= 0) {
        setActiveIndex(first);
        optionRefs.current[first]?.focus();
      }
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      const last = findEdgeEnabledIndex(true);
      if (last >= 0) {
        setActiveIndex(last);
        optionRefs.current[last]?.focus();
      }
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = findNextEnabledIndex(activeIndex, 1);
      if (next >= 0) {
        setActiveIndex(next);
        optionRefs.current[next]?.focus();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = findNextEnabledIndex(activeIndex, -1);
      if (prev >= 0) {
        setActiveIndex(prev);
        optionRefs.current[prev]?.focus();
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = findEdgeEnabledIndex(false);
      if (first >= 0) {
        setActiveIndex(first);
        optionRefs.current[first]?.focus();
      }
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = findEdgeEnabledIndex(true);
      if (last >= 0) {
        setActiveIndex(last);
        optionRefs.current[last]?.focus();
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectOptionAt(activeIndex);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const isDarkTone = tone === 'dark';
  const isInline = variant === 'inline';

  const triggerClasses = isInline
    ? open
      ? 'border-transparent bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
      : 'border-transparent bg-transparent hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
    : ariaInvalid
    ? 'border-[var(--velum-danger)] bg-[var(--velum-surface)] ring-2 ring-[var(--velum-danger-soft)] text-[var(--velum-ink)]'
    : open
    ? 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] ring-2 ring-[var(--velum-accent-ring)] text-[var(--velum-ink)]'
    : 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-ink-muted)] text-[var(--velum-ink)] t-raise';

  const visibleValueLabel = activeOption?.label || placeholder;
  const triggerAriaLabel = ariaLabel ? `${ariaLabel}: ${visibleValueLabel}` : undefined;

  return (
    <div className={`relative ${isDarkTone ? 'dark' : ''} ${className}`}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        data-testid={testId}
        aria-label={triggerAriaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid ? 'true' : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onKeyDown={handleTriggerKeyDown}
        onClick={() => {
          if (disabled) return;
          playTactileSound(open ? 'click' : 'pop');
          setOpen((v) => !v);
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-[8px] border transition-colors cursor-pointer text-left active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] disabled:opacity-45 disabled:pointer-events-none ${
          isInline
            ? 'h-7 px-2 text-[12.5px]'
            : compact
            ? 'h-8 px-2.5 text-[12px]'
            : 'h-9 min-h-[44px] sm:min-h-[36px] px-3 text-[13px]'
        } ${triggerClasses}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {activeOption?.icon && (
            <span className="text-[var(--velum-ink-muted)] shrink-0">
              {activeOption.icon}
            </span>
          )}
          <span className="font-medium truncate">{visibleValueLabel}</span>
          {activeOption?.meta && (
            <span className="font-mono-tabular text-[11px] shrink-0 text-[var(--velum-ink-muted)]">
              {activeOption.meta}
            </span>
          )}
        </span>
        <IconChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            open
              ? 'rotate-180 text-[var(--velum-ink)]'
              : 'text-[var(--velum-ink-muted)]'
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={listboxId}
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            data-side={coords.side}
            onKeyDown={handleMenuKeyDown}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              minWidth: `${coords.minWidth}px`,
              maxWidth: `${coords.maxWidth}px`,
            }}
            className={`z-[90] max-h-56 overflow-y-auto velum-thin-scroll rounded-[12px] p-1 oc-popover-panel oc-floating-paper text-[var(--velum-ink)] ${
              isDarkTone ? 'dark shadow-[var(--shadow-l3)]' : 'shadow-[var(--shadow-l2)]'
            }`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === activeOption?.value;
              const isFocused = idx === activeIndex;
              return (
                <button
                  key={opt.value}
                  ref={(node) => {
                    optionRefs.current[idx] = node;
                  }}
                  type="button"
                  role="option"
                  disabled={opt.disabled}
                  tabIndex={isFocused ? 0 : -1}
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectOptionAt(idx)}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-[8px] text-[12px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] disabled:opacity-45 disabled:pointer-events-none ${
                    isSelected
                      ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                      : isFocused
                      ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium'
                      : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.icon && <span className="shrink-0 opacity-85">{opt.icon}</span>}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {opt.meta && (
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          isSelected
                            ? 'text-[var(--velum-accent-brand)]/80'
                            : 'text-[var(--velum-ink-muted)]'
                        }`}
                      >
                        {opt.meta}
                      </span>
                    )}
                    <span className="w-3.5 h-3.5 flex items-center justify-center">
                      {isSelected && (
                        <IconCheck
                          size={14}
                          className="text-[var(--velum-accent-brand)]"
                        />
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
