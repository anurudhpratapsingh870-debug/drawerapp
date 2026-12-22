import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { IconCheck, IconChevronDown } from './icons/VelumIcons';
import { computeFloatingPanelPlacement, FloatingSide } from '../utils/uiMotionEngine';
import { playTactileSound } from '../utils/tactileSound';

export interface VelumSelectOption {
  value: string;
  label: string;
  meta?: string;
  icon?: React.ReactNode;
}

interface VelumSelectProps {
  value: string;
  options: VelumSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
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
  value,
  options,
  onChange,
  ariaLabel,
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
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeOption = options.find((o) => o.value === value) || options[0];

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

  const isDarkTone = tone === 'dark';
  const isInline = variant === 'inline';

  const triggerClasses = isDarkTone
    ? open
      ? 'border-white bg-[#18181b] ring-2 ring-white/20 text-white'
      : 'border-[#2a2a2e] bg-[#141416] hover:border-[#4b4b52] text-[#f5f5f7]'
    : isInline
    ? open
      ? 'border-transparent bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
      : 'border-transparent bg-transparent hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
    : open
    ? 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] ring-2 ring-[var(--velum-accent-ring)] text-[var(--velum-ink)]'
    : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[var(--velum-ink)] t-raise';

  const visibleValueLabel = activeOption?.label || placeholder;
  const triggerAriaLabel = ariaLabel ? `${ariaLabel}: ${visibleValueLabel}` : undefined;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        data-testid={testId}
        aria-label={triggerAriaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          playTactileSound(open ? 'click' : 'pop');
          setOpen((v) => !v);
        }}
        className={`w-full flex items-center justify-between gap-2 rounded-[6px] border transition-colors cursor-pointer text-left active:scale-[0.99] ${
          isInline
            ? 'h-7 px-2 text-[12.5px]'
            : compact
            ? 'h-8 px-2.5 text-[12px]'
            : 'h-9 px-3 text-[13px]'
        } ${triggerClasses}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {activeOption?.icon && (
            <span className={`${isDarkTone ? 'text-white/60' : 'text-[var(--velum-ink-muted)]'} shrink-0`}>
              {activeOption.icon}
            </span>
          )}
          <span className="font-medium truncate">{activeOption?.label || placeholder}</span>
          {activeOption?.meta && (
            <span
              className={`font-mono-tabular text-[11px] shrink-0 ${
                isDarkTone ? 'text-white/60' : 'text-[var(--velum-ink-muted)]'
              }`}
            >
              {activeOption.meta}
            </span>
          )}
        </span>
        <IconChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-150 ${
            open
              ? isDarkTone
                ? 'rotate-180 text-white'
                : 'rotate-180 text-[var(--velum-ink)]'
              : isDarkTone
              ? 'text-white/60'
              : 'text-[var(--velum-ink-muted)]'
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            data-side={coords.side}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              minWidth: `${coords.minWidth}px`,
              maxWidth: `${coords.maxWidth}px`,
            }}
            className={`z-[90] max-h-56 overflow-y-auto velum-thin-scroll rounded-[10px] p-1 oc-popover-panel ${
              isDarkTone
                ? 'bg-[#141417]/95 backdrop-blur-xl border border-white/12 shadow-[var(--shadow-l3)] text-[#f4f4f5]'
                : 'oc-floating-paper text-[var(--velum-ink)]'
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === activeOption?.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    playTactileSound('click');
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-[6px] text-[12px] transition-colors cursor-pointer ${
                    isDarkTone
                      ? isSelected
                        ? 'bg-white/15 text-white font-semibold'
                        : 'text-[#f4f4f5] hover:bg-white/10 font-medium'
                      : isSelected
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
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
                            ? isDarkTone
                              ? 'text-white/75'
                              : 'text-[var(--velum-accent-ink)]/75'
                            : isDarkTone
                            ? 'text-white/55'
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
                          className={
                            isDarkTone
                              ? 'text-white'
                              : 'text-[var(--velum-accent-brand)]'
                          }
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
