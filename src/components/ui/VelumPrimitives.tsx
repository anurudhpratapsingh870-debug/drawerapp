import React from 'react';
import { IconSun, IconMoon } from '../icons/VelumIcons';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface VelumButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white border border-[var(--velum-accent-hover)] shadow-[0_2px_8px_rgba(27,67,198,0.22)]',
  secondary:
    'bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border border-[var(--velum-border-strong)] shadow-[var(--velum-shadow-xs)]',
  subtle:
    'bg-[var(--velum-accent-soft)] hover:bg-[var(--velum-accent)]/18 text-[var(--velum-accent)] border border-[var(--velum-accent)]/25',
  ghost:
    'bg-transparent hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] border border-transparent',
  danger:
    'bg-[var(--velum-danger)]/10 hover:bg-[var(--velum-danger)]/18 text-[var(--velum-danger)] border border-[var(--velum-danger)]/28',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] rounded-[7px] gap-1.5',
  sm: 'h-8 px-3 text-xs rounded-[8px] gap-1.5',
  md: 'h-9 px-4 text-[12.5px] font-semibold rounded-[9px] gap-2',
  lg: 'h-11 px-5 text-[13.5px] font-semibold rounded-[10px] gap-2',
};

export function VelumButton({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: VelumButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:translate-y-[1px] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--velum-bg)] disabled:opacity-45 disabled:pointer-events-none cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}

interface VelumIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
}

export function VelumIconButton({
  active = false,
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: VelumIconButtonProps) {
  const dims = size === 'sm' ? 'w-7 h-7 rounded-[7px]' : 'w-8 h-8 rounded-[8px]';
  return (
    <button
      type={type}
      data-active={active ? 'true' : 'false'}
      className={`velum-instrument-btn inline-flex items-center justify-center shrink-0 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer ${dims} ${
        active
          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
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
      onClick={onToggle}
      aria-label={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
      title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-[9px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] cursor-pointer shrink-0 ${className}`}
    >
      {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
    </button>
  );
}

export function VelumKbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 text-[10px] font-mono-tabular font-medium rounded-[5px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] leading-none shadow-[var(--velum-shadow-xs)]">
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
  satin: 'velum-drafting-plate',
  chamfer: 'velum-folio-chamfer',
  layered: 'velum-sheet-stack',
  asymmetric: 'velum-gallery-frame',
  obsidian: 'velum-obsidian-stage',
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

/**
 * Signature Architectural Container System:
 * Five sculpted surface geometries (satin, chamfer bevel, layered sheet stack,
 * asymmetric sweep frame, and obsidian console) without harsh outer corner brackets.
 */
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
        interactive ? 'velum-drafting-plate-interactive' : ''
      } ${className}`}
      {...rest}
    >
      {variant === 'chamfer' && (
        <svg
          aria-hidden="true"
          width="26"
          height="26"
          viewBox="0 0 26 26"
          fill="none"
          className="pointer-events-none absolute top-0 right-0 z-20"
        >
          <path
            d="M0 0L26 26H0V0Z"
            fill="var(--velum-surface-muted)"
            fillOpacity="0.68"
          />
          <path
            d="M0 0.5L25.5 26"
            stroke="var(--velum-border-strong)"
            strokeWidth="1"
          />
          <path
            d="M0.5 0V25.5H26"
            stroke="var(--velum-border)"
            strokeWidth="1"
          />
        </svg>
      )}

      {hasHeader && (
        <div
          className={
            isObsidian
              ? 'flex items-center justify-between gap-3 px-4 py-2.5 border-b border-white/10 bg-white/[0.03] font-mono-tabular text-[10.5px] tracking-[0.09em] uppercase text-white/65'
              : 'velum-drafting-header'
          }
        >
          <div className="flex items-center gap-2 min-w-0">
            {fig && (
              <span
                className={`font-semibold shrink-0 ${
                  isObsidian ? 'text-[#84a6ff]' : 'text-[var(--velum-accent)]'
                }`}
              >
                {fig}
              </span>
            )}
            {fig && title && (
              <span className={isObsidian ? 'text-white/25' : 'text-[var(--velum-border-strong)]'}>
                ·
              </span>
            )}
            {title && (
              <span
                className={`truncate font-medium ${
                  isObsidian ? 'text-white/85' : 'text-[var(--velum-ink-secondary)]'
                }`}
              >
                {title}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {meta && (
              <span className={`hidden sm:inline ${isObsidian ? 'text-white/50' : 'text-[var(--velum-ink-muted)]'}`}>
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

/**
 * Architectural Circular Pigment Well Swatch:
 * Jewel-like recessed circular pigment vessel with hairline bezel and specular sheen,
 * replacing harsh triangle nib silhouettes across Hero, Inspector, and QuickBar.
 */
export function VelumNibSwatch({
  color,
  label,
  active = false,
  size = 'md',
  onClick,
  transparent = false,
  testId,
}: {
  color: string;
  label: string;
  active?: boolean;
  size?: 'sm' | 'md';
  onClick: () => void;
  transparent?: boolean;
  testId?: string;
}) {
  const outerCls = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const wellCls = size === 'sm' ? 'w-[18px] h-[18px]' : 'w-[22px] h-[22px]';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      data-testid={testId}
      data-active={active ? 'true' : 'false'}
      className={`relative inline-flex items-center justify-center ${outerCls} rounded-full transition-all duration-150 cursor-pointer shrink-0 ${
        active
          ? 'ring-2 ring-[var(--velum-accent)] ring-offset-2 ring-offset-[var(--velum-surface)] scale-[1.06]'
          : 'ring-1 ring-[var(--velum-border-strong)]/80 hover:ring-[var(--velum-ink-muted)] hover:scale-[1.05]'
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
              className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.45)]"
            />
          )}
        </span>
      )}
    </button>
  );
}

/**
 * Tactile 4-Paper Surface Switcher for Overview Specimen Stage & Studio Canvas Chrome
 */
export function VelumPaperSwitcher({
  value,
  onChange,
  compact = false,
}: {
  value: VelumPaperSurface;
  onChange: (paper: VelumPaperSurface) => void;
  compact?: boolean;
}) {
  return (
    <div
      className="velum-instrument-rail inline-flex items-center p-0.5 gap-0.5 shrink-0"
      role="group"
      aria-label="Drafting paper surface"
    >
      {VELUM_PAPER_OPTIONS.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            data-active={isActive ? 'true' : 'false'}
            onClick={() => onChange(opt.id)}
            title={opt.label}
            aria-label={`Paper surface: ${opt.label}`}
            className={`velum-instrument-btn inline-flex items-center gap-1.5 rounded-[4px] font-mono-tabular uppercase tracking-wider cursor-pointer whitespace-nowrap ${
              compact ? 'h-7 px-2 text-[10px]' : 'h-7 px-2.5 text-[10px]'
            } ${
              isActive
                ? 'font-semibold text-[var(--velum-accent)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-3 h-3 rounded-[2px] border border-[var(--velum-ink-frame)]/50 shrink-0 ${getVelumPaperClass(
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
