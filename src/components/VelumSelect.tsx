import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { IconCheck, IconChevronDown } from './icons/VelumIcons';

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
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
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
}: VelumSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeOption = options.find((o) => o.value === value) || options[0];

  const computeCoords = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gutter = 8;
    const estMenuHeight = Math.min(236, options.length * 36 + 14);
    const spaceBelow = vh - rect.bottom - gutter;
    const spaceAbove = rect.top - gutter;
    const openUp = preferUp
      ? spaceAbove >= Math.min(140, estMenuHeight) || spaceAbove > spaceBelow
      : spaceBelow < estMenuHeight && spaceAbove > spaceBelow;

    const availWidth = vw - gutter * 2;
    const minWidth = Math.min(Math.max(rect.width, 160), availWidth);
    const maxWidth = Math.min(Math.max(rect.width, 320), availWidth);

    let left = align === 'right' ? rect.right - minWidth : rect.left;
    left = Math.max(gutter, Math.min(vw - minWidth - gutter, left));

    if (openUp) {
      setCoords({
        bottom: vh - rect.top + 6,
        left,
        minWidth,
        maxWidth,
      });
    } else {
      setCoords({
        top: rect.bottom + 6,
        left,
        minWidth,
        maxWidth,
      });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    computeCoords();
  }, [open, options.length, align, preferUp]);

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
  }, [open]);

  const isDarkTone = tone === 'dark';

  const triggerClasses = isDarkTone
    ? open
      ? 'border-[#4d82ff] bg-[#1c212c] ring-2 ring-[#4d82ff]/25 text-white'
      : 'border-[#282e3b] bg-[#181c24] hover:border-[#3c4559] text-[#e1e5ec]'
    : open
    ? 'border-[var(--velum-accent)] bg-[var(--velum-surface)] ring-2 ring-[var(--velum-accent-soft)] text-[var(--velum-ink)]'
    : 'border-[var(--velum-border)] bg-[var(--velum-surface)]/90 hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface)] text-[var(--velum-ink)]';

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-[10px] border transition-colors cursor-pointer text-left ${
          compact ? 'h-8 px-2.5 text-[11.5px]' : 'h-9 px-3 text-[12.5px]'
        } ${triggerClasses}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {activeOption?.icon && (
            <span className={`${isDarkTone ? 'text-[#8d96a6]' : 'text-[var(--velum-ink-muted)]'} shrink-0`}>
              {activeOption.icon}
            </span>
          )}
          <span className="font-medium truncate">{activeOption?.label || placeholder}</span>
          {activeOption?.meta && (
            <span
              className={`font-mono-tabular text-[11px] shrink-0 ${
                isDarkTone ? 'text-[#8d96a6]' : 'text-[var(--velum-ink-muted)]'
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
                ? 'rotate-180 text-[#5882ff]'
                : 'rotate-180 text-[var(--velum-accent)]'
              : isDarkTone
              ? 'text-[#8d96a6]'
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
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords.left}px`,
              minWidth: `${coords.minWidth}px`,
              maxWidth: `${coords.maxWidth}px`,
            }}
            className={`z-[90] max-h-56 overflow-y-auto velum-thin-scroll rounded-[12px] p-1.5 ${
              isDarkTone
                ? 'bg-[#151923]/95 backdrop-blur-xl border border-[#2c3445] shadow-[0_18px_42px_-12px_rgba(0,0,0,0.75)] text-[#eef1f6] velum-animate-in'
                : 'velum-menu-surface text-[var(--velum-ink)]'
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
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[8px] text-[12px] transition-colors cursor-pointer ${
                    isDarkTone
                      ? isSelected
                        ? 'bg-[#4d82ff]/20 text-[#7aa2ff] font-semibold'
                        : 'text-[#e1e5ec] hover:bg-white/8 font-medium'
                      : isSelected
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                      : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.icon && <span className="shrink-0 opacity-80">{opt.icon}</span>}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {opt.meta && (
                      <span
                        className={`font-mono-tabular text-[10.5px] ${
                          isDarkTone ? 'text-[#8d96a6]' : 'text-[var(--velum-ink-muted)]'
                        }`}
                      >
                        {opt.meta}
                      </span>
                    )}
                    <span className="w-3.5 h-3.5 flex items-center justify-center">
                      {isSelected && (
                        <IconCheck
                          size={14}
                          className={isDarkTone ? 'text-[#7aa2ff]' : 'text-[var(--velum-accent)]'}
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
