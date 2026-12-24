import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { IconSun, IconMoon, IconPlus } from '../icons/VelumIcons';
import { playTactileSound, useTactileSound } from '../../utils/tactileSound';
import {
  computeIndicatorMetrics,
  computePointerGlare,
  IndicatorMetrics,
  TactileSoundKind,
} from '../../utils/uiMotionEngine';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger' | 'magenta' | 'inverse';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface VelumButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Enables deep 3D tactile bevel press feel from One & Compass (.oc-btn-push). */
  push?: boolean;
  /** Optional tactile audio cue override; set false to silence. */
  sound?: TactileSoundKind | false;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] border border-transparent t-raise',
  secondary:
    'bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border border-[var(--velum-border)] t-raise',
  magenta:
    'bg-[var(--velum-nib)] hover:opacity-90 text-[var(--velum-on-accent-brand)] border border-transparent t-raise',
  inverse:
    'bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border border-[var(--velum-border)] t-raise',
  subtle:
    'bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border border-[var(--velum-border)] t-raise',
  ghost:
    'bg-transparent hover:bg-[var(--velum-surface-muted)]/80 text-[var(--velum-ink)] border border-transparent',
  danger:
    'bg-[var(--velum-danger-soft)] hover:bg-[color-mix(in_srgb,var(--velum-danger)_16%,transparent)] text-[var(--velum-danger)] border border-[color-mix(in_srgb,var(--velum-danger)_28%,transparent)] t-raise',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 px-3 text-[11.5px] font-medium tracking-[-0.01em] rounded-full gap-1.5',
  sm: 'h-8 px-3.5 text-[12px] font-medium tracking-[-0.01em] rounded-full gap-1.5',
  md: 'h-9 px-4 text-[13px] font-medium tracking-[-0.01em] rounded-full gap-2',
  lg: 'min-h-[42px] px-5 py-2 text-[14px] font-medium tracking-[-0.01em] rounded-full gap-2',
};

export function VelumButton({
  variant = 'primary',
  size = 'md',
  push = false,
  sound = 'click',
  className = '',
  type = 'button',
  onClick,
  ...props
}: VelumButtonProps) {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (sound !== false) {
      playTactileSound(sound);
    }
    onClick?.(e);
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--velum-bg)] disabled:opacity-45 disabled:pointer-events-none cursor-pointer ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${push ? 'oc-btn-push' : ''} ${className}`}
      {...props}
    />
  );
}

interface VelumIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  inverse?: boolean;
  sound?: TactileSoundKind | false;
}

export function VelumIconButton({
  active = false,
  size = 'md',
  inverse = false,
  sound = 'click',
  className = '',
  type = 'button',
  onClick,
  ...props
}: VelumIconButtonProps) {
  const dims = size === 'sm' ? 'w-7 h-7 rounded-[10px]' : 'w-8 h-8 rounded-[11px]';
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (sound !== false) {
      playTactileSound(sound);
    }
    onClick?.(e);
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      data-active={active ? 'true' : 'false'}
      className={`velum-instrument-btn inline-flex items-center justify-center shrink-0 border border-transparent transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer ${dims} ${
        inverse
          ? 'bg-white/16 hover:bg-white/24 text-white'
          : active
          ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] t-raise'
          : 'bg-transparent text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] border-[var(--velum-border)]/60'
      } ${className}`}
      {...props}
    />
  );
}

export function VelumThemeToggle({
  theme,
  onToggle,
  className = '',
}: {
  theme: 'light' | 'dark';
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        playTactileSound('toggle');
        onToggle();
      }}
      aria-label={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
      title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
      className={`t-raise inline-flex items-center justify-center w-8 h-8 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] transition-[background-color,color,transform] duration-150 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] cursor-pointer shrink-0 ${className}`}
    >
      {theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
    </button>
  );
}

/**
 * Tactile Acoustic Feedback Toggle using One & Compass animated sound-wave SVG morph.
 */
export function CalqueSoundToggle({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { muted, toggleMuted } = useTactileSound();
  return (
    <button
      type="button"
      data-testid="calque-sound-toggle"
      data-muted={muted ? 'true' : 'false'}
      aria-pressed={!muted}
      aria-label={muted ? 'Unmute interface sounds' : 'Mute interface sounds'}
      title={muted ? 'UI sounds muted — click to enable' : 'UI sounds enabled — click to mute'}
      onClick={toggleMuted}
      className={`t-raise inline-flex items-center justify-center ${
        compact ? 'w-7 h-7' : 'w-8 h-8'
      } rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${className}`}
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 4.2L4.6 7H2.5v4h2.1L8 13.8V4.2z" />
        <path className="oc-sound-wave" d="M11.2 6.6a3.4 3.4 0 0 1 0 4.8" />
        <path className="oc-sound-wave" d="M13.5 4.6a6.4 6.4 0 0 1 0 8.8" />
        <path className="oc-sound-slash" d="M11.5 6.8l4 4.4M15.5 6.8l-4 4.4" />
      </svg>
    </button>
  );
}

/**
 * Tactile stretching pill toggle switch (.oc-toggle + .oc-toggle-thumb).
 */
export function CalqueSwitch({
  checked,
  onChange,
  ariaLabel,
  size = 'md',
  disabled = false,
  className = '',
  testId,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  testId?: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-checked={checked ? 'true' : 'false'}
      data-size={size}
      data-testid={testId}
      disabled={disabled}
      onClick={() => {
        playTactileSound(checked ? 'toggleOff' : 'toggle');
        onChange(!checked);
      }}
      className={`oc-toggle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${className}`}
    >
      <span className="oc-toggle-thumb" aria-hidden="true" />
    </button>
  );
}

/**
 * Animated SVG path-draw checkbox primitive (.oc-check-box + .oc-check-path).
 */
export function CalqueCheckbox({
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
  className = '',
  testId,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: React.ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-checked={checked ? 'true' : 'false'}
      data-testid={testId}
      disabled={disabled}
      onClick={() => {
        playTactileSound('click');
        onChange(!checked);
      }}
      className={`inline-flex items-center gap-2 text-left cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded-full ${className}`}
    >
      <span className="oc-check-box shrink-0" data-checked={checked ? 'true' : 'false'} aria-hidden="true">
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
          <path
            d="M2.2 6.3L4.8 8.9L9.8 3.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="oc-check-path"
          />
        </svg>
      </span>
      {label !== undefined && <span>{label}</span>}
    </button>
  );
}

/**
 * Smooth grid-row accordion item (.oc-accordion-body + .oc-accordion-inner).
 */
export function CalqueAccordionItem({
  open,
  onToggle,
  title,
  children,
  className = '',
  buttonClassName = '',
  contentClassName = '',
  testId,
}: {
  open: boolean;
  onToggle: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  contentClassName?: string;
  testId?: string;
}) {
  return (
    <div data-testid={testId} className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          playTactileSound('nav');
          onToggle();
        }}
        className={`w-full text-left flex items-center justify-between gap-4 cursor-pointer ${buttonClassName}`}
      >
        <span className="min-w-0 flex-1">{title}</span>
        <span
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            open ? 'rotate-45 text-[var(--velum-accent-brand)]' : 'rotate-0 opacity-65'
          }`}
        >
          <IconPlus size={15} />
        </span>
      </button>
      <div className="oc-accordion-body" data-open={open ? 'true' : 'false'}>
        <div className="oc-accordion-inner">
          <div className={contentClassName}>{children}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive pointer-glare card surface (.oc-card-glare).
 */
export function CalqueGlareCard({
  children,
  className = '',
  style,
  onPointerMove,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const { gx, gy } = computePointerGlare(e.clientX, e.clientY, rect);
    e.currentTarget.style.setProperty('--oc-gx', gx);
    e.currentTarget.style.setProperty('--oc-gy', gy);
    onPointerMove?.(e);
  };

  return (
    <div
      onPointerMove={handleMove}
      style={style}
      className={`oc-card-glare ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * AI typing/thinking 3-dot bounce indicator (.oc-msg-dots).
 */
export function CalqueAiDots({ className = '' }: { className?: string }) {
  return (
    <span className={`oc-msg-dots ${className}`} aria-hidden="true">
      <span className="oc-msg-dot" />
      <span className="oc-msg-dot" />
      <span className="oc-msg-dot" />
    </span>
  );
}

/**
 * Living OKLCH AI gradient orb (.oc-editor-orb) that stirs when generating.
 */
export function CalqueAiOrb({
  stirring = false,
  size = 16,
  className = '',
}: {
  stirring?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-stirring={stirring ? 'true' : 'false'}
      style={{ width: size, height: size }}
      className={`oc-editor-orb shrink-0 ${className}`}
    />
  );
}

/**
 * Shimmer skeleton placeholder (.oc-skel-bar).
 */
export function CalqueSkeleton({ className = 'h-4 w-28 rounded-[6px]' }: { className?: string }) {
  return <div aria-hidden="true" className={`oc-skel-bar ${className}`} />;
}

/**
 * Reusable gliding pill tab bar backed by computeIndicatorMetrics + ResizeObserver.
 */
export function CalqueGlidingTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  className = '',
  indicatorClassName = '',
  buttonClassName = '',
}: {
  items: Array<{
    id: T;
    label: React.ReactNode;
    testId?: string;
    title?: string;
    ariaLabel?: string;
  }>;
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  indicatorClassName?: string;
  buttonClassName?: string;
}) {
  const navRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<IndicatorMetrics>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measure = useCallback(() => {
    const container = navRef.current;
    const activeBtn = itemRefs.current[value];
    if (!container || !activeBtn) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const next = computeIndicatorMetrics(
      container.getBoundingClientRect(),
      activeBtn.getBoundingClientRect(),
      { left: container.scrollLeft, top: container.scrollTop }
    );
    setIndicator(next);
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const el = navRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, items.length]);

  const defaultButtonSizeClass =
    size === 'xs'
      ? 'h-6.5 px-2.5 text-[11.5px] rounded-full gap-1'
      : size === 'md'
      ? 'h-8 px-3.5 text-[13px] rounded-full gap-1.5'
      : 'h-7 px-3 text-[12px] rounded-full gap-1.5';

  return (
    <div
      ref={navRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`oc-sliding-tabs inline-flex items-center gap-0.5 p-1 rounded-full bg-[var(--velum-segment-track)] border border-[var(--velum-border)] ${className}`}
    >
      {indicator.visible && (
        <span
          aria-hidden="true"
          data-slot="tabs-indicator"
          className={`!rounded-full ${indicatorClassName}`}
          style={{
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          }}
        />
      )}
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(node) => {
              itemRefs.current[item.id] = node;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={item.ariaLabel}
            data-active={active ? 'true' : 'false'}
            data-testid={item.testId}
            title={item.title || item.ariaLabel}
            onClick={() => {
              if (!active) playTactileSound('nav');
              onChange(item.id);
            }}
            className={`relative z-[1] inline-flex items-center justify-center shrink-0 whitespace-nowrap cursor-pointer transition-colors duration-150 ${defaultButtonSizeClass} ${
              active
                ? 'text-[var(--velum-segment-active-ink)] font-semibold'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
            } ${!indicator.visible && active ? 'bg-[var(--velum-segment-active)] rounded-full' : ''} ${buttonClassName}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function VelumKbd({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={`inline-flex items-center justify-center min-w-[20px] h-[19px] px-1.5 text-[11px] font-medium tabular-nums rounded-[5px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] leading-none ${className}`}
    >
      {children}
    </kbd>
  );
}

export type VelumPaperSurface = 'vellum' | 'blueprint' | 'isometric' | 'dots';

export const VELUM_PAPER_OPTIONS: Array<{
  id: VelumPaperSurface;
  label: string;
  shortLabel: string;
}> = [
  { id: 'vellum', label: 'Cotton Vellum', shortLabel: 'Vellum' },
  { id: 'blueprint', label: 'Blueprint Grid', shortLabel: 'Blueprint' },
  { id: 'isometric', label: 'Isometric Axis', shortLabel: 'Iso' },
  { id: 'dots', label: 'Drafting Dots', shortLabel: 'Dots' },
];

export function getVelumPaperClass(surface: VelumPaperSurface): string {
  switch (surface) {
    case 'blueprint':
      return 'velum-paper-blueprint';
    case 'isometric':
      return 'velum-paper-isometric';
    case 'dots':
      return 'velum-paper-dots';
    case 'vellum':
    default:
      return 'velum-paper-vellum';
  }
}

export type VelumPlateVariant = 'satin' | 'chamfer' | 'layered' | 'asymmetric' | 'obsidian';

const PLATE_VARIANT_CLASSES: Record<VelumPlateVariant, string> = {
  satin: 'rounded-[18px] bg-[var(--velum-surface)] border border-[var(--velum-border)] overflow-hidden',
  chamfer: 'rounded-[18px] bg-[var(--velum-surface)] border border-[var(--velum-border)] overflow-hidden relative',
  layered: 'rounded-[18px] bg-[var(--velum-surface)] border border-[var(--velum-border)] overflow-hidden',
  asymmetric: 'rounded-[18px] bg-[var(--velum-surface)] border border-[var(--velum-border)] overflow-hidden',
  obsidian: 'rounded-[18px] bg-[var(--block-navy)] text-[var(--on-accent-brand)] border border-white/10 overflow-hidden',
};

interface VelumDraftingPlateProps extends React.HTMLAttributes<HTMLDivElement> {
  fig?: string;
  title?: string;
  meta?: string;
  rightSlot?: React.ReactNode;
  interactive?: boolean;
  variant?: VelumPlateVariant;
  children: React.ReactNode;
}

export function VelumDraftingPlate({
  fig,
  title,
  meta,
  rightSlot,
  interactive = false,
  variant = 'satin',
  className = '',
  children,
  ...rest
}: VelumDraftingPlateProps) {
  const hasHeader = Boolean(fig || title || meta || rightSlot);
  const baseClass = PLATE_VARIANT_CLASSES[variant];
  const isObsidian = variant === 'obsidian';

  return (
    <div
      className={`${baseClass} ${
        interactive ? 'transition-[border-color,box-shadow,transform] duration-150 hover:border-[var(--velum-border-strong)] hover:shadow-[var(--velum-shadow-md)]' : ''
      } ${className}`}
      {...rest}
    >
      {hasHeader && (
        <div
          className={
            isObsidian
              ? 'flex items-center justify-between gap-3 px-5 py-3 border-b border-white/12 bg-white/[0.04] font-mono text-[11px] tracking-[0.06em] uppercase text-white/80'
              : 'flex items-center justify-between gap-3 px-5 py-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 font-mono text-[11px] tracking-[0.06em] uppercase text-[var(--velum-ink)]'
          }
        >
          <div className="flex items-center gap-2 min-w-0">
            {fig && (
              <span className="font-medium shrink-0">
                {fig}
              </span>
            )}
            {fig && title && (
              <span className={isObsidian ? 'text-white/35' : 'text-[var(--velum-ink-muted)]/50'}>
                ·
              </span>
            )}
            {title && (
              <span className="truncate font-medium opacity-80">
                {title}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {meta && (
              <span className={`hidden sm:inline ${isObsidian ? 'text-white/65' : 'text-[var(--velum-ink-muted)]'}`}>
                {meta}
              </span>
            )}
            {rightSlot}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

export function VelumNibSwatch({
  color,
  label,
  active = false,
  size = 'md',
  touchSize = 'default',
  onClick,
  transparent = false,
  testId,
}: {
  color: string;
  label: string;
  active?: boolean;
  size?: 'sm' | 'md';
  touchSize?: 'default' | 'comfortable';
  onClick: () => void;
  transparent?: boolean;
  testId?: string;
}) {
  const outerCls =
    touchSize === 'comfortable'
      ? 'w-11 h-11'
      : size === 'sm'
      ? 'w-6 h-6'
      : 'w-7 h-7';
  const ringCls = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const wellCls = size === 'sm' ? 'w-[18px] h-[18px]' : 'w-[22px] h-[22px]';

  return (
    <button
      type="button"
      onClick={() => {
        playTactileSound('click');
        onClick();
      }}
      aria-label={label}
      title={label}
      data-testid={testId}
      data-active={active ? 'true' : 'false'}
      className={`relative inline-flex items-center justify-center ${outerCls} rounded-full transition-all duration-150 cursor-pointer shrink-0 group active:scale-[0.94]`}
    >
      <span
        className={`relative inline-flex items-center justify-center ${ringCls} rounded-full transition-all duration-150 ${
          active
            ? 'ring-2 ring-[var(--velum-accent)] ring-offset-2 ring-offset-[var(--velum-surface)] scale-[1.06]'
            : 'ring-1 ring-[var(--velum-border-strong)]/80 group-hover:ring-[var(--velum-ink-muted)] group-hover:scale-[1.05]'
        }`}
      >
      {transparent ? (
        <span
          className={`relative inline-flex items-center justify-center ${wellCls} rounded-full border border-[var(--velum-border-strong)] overflow-hidden bg-[var(--velum-surface)]`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="4" height="4" fill="var(--velum-border)" fillOpacity="0.65" />
            <rect x="10" y="2" width="4" height="4" fill="var(--velum-border)" fillOpacity="0.65" />
            <rect x="6" y="6" width="4" height="4" fill="var(--velum-border)" fillOpacity="0.65" />
            <rect x="2" y="10" width="4" height="4" fill="var(--velum-border)" fillOpacity="0.65" />
            <rect x="10" y="10" width="4" height="4" fill="var(--velum-border)" fillOpacity="0.65" />
            <path d="M2.5 13.5L13.5 2.5" stroke="var(--velum-nib)" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
      ) : (
        <span
          className={`relative inline-flex items-center justify-center ${wellCls} rounded-full shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.38),inset_0_-1.5px_2.5px_rgba(0,0,0,0.22)] border border-black/15 dark:border-white/15`}
          style={{ backgroundColor: color }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[2px] left-[3px] w-[42%] h-[28%] rounded-full bg-white/35 blur-[0.4px] -rotate-12"
          />
          {active && (
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-white ring-1 ring-black/25"
            />
          )}
        </span>
      )}
      </span>
    </button>
  );
}

export function VelumPaperSwitcher({
  value,
  onChange,
  compact = false,
}: {
  value: VelumPaperSurface;
  onChange: (paper: VelumPaperSurface) => void;
  compact?: boolean;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<IndicatorMetrics>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measure = useCallback(() => {
    const rail = railRef.current;
    const activeBtn = btnRefs.current[value];
    if (!rail || !activeBtn) return;
    setIndicator(
      computeIndicatorMetrics(rail.getBoundingClientRect(), activeBtn.getBoundingClientRect(), {
        left: rail.scrollLeft,
        top: rail.scrollTop,
      })
    );
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const el = railRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div
      ref={railRef}
      className="velum-instrument-rail oc-sliding-tabs inline-flex items-center p-1 gap-0.5 rounded-full shrink-0"
      role="group"
      aria-label="Drafting paper surface"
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
      {VELUM_PAPER_OPTIONS.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            ref={(node) => {
              btnRefs.current[opt.id] = node;
            }}
            type="button"
            data-active={isActive ? 'true' : 'false'}
            onClick={() => {
              if (!isActive) playTactileSound('nav');
              onChange(opt.id);
            }}
            title={opt.label}
            aria-label={`Paper surface: ${opt.label}`}
            className={`velum-instrument-btn relative z-[1] inline-flex items-center gap-1.5 rounded-full font-mono-tabular uppercase tracking-wider cursor-pointer whitespace-nowrap transition-colors duration-150 ${
              compact ? 'h-7 px-2.5 text-[11px]' : 'h-7 px-3 text-[11px]'
            } ${
              isActive
                ? 'font-semibold text-[var(--velum-accent)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-3 h-3 rounded-full border border-[var(--velum-border-strong)] shrink-0 ${getVelumPaperClass(
                opt.id
              )}`}
            />
            <span>{opt.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
