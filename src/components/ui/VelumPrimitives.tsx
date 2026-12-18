import React from 'react';
import { IconSun, IconMoon } from '../icons/VelumIcons';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger' | 'magenta' | 'inverse';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface VelumButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#000000] hover:bg-[#1a1a1a] text-[#ffffff] border border-[#000000] dark:bg-[#ffffff] dark:hover:bg-[#ededed] dark:text-[#000000] dark:border-[#ffffff]',
  secondary:
    'bg-[#ffffff] hover:bg-[#f7f7f5] text-[#000000] border border-[#e6e6e6] dark:bg-[#141416] dark:hover:bg-[#1e1e22] dark:text-[#ffffff] dark:border-[#27272a]',
  magenta:
    'bg-[#ff3d8b] hover:bg-[#e82c78] text-[#ffffff] border border-transparent',
  inverse:
    'bg-[#ffffff] hover:bg-[#f7f7f5] text-[#000000] border border-transparent',
  subtle:
    'bg-[#f7f7f5] hover:bg-[#f1f1f1] text-[#000000] border border-[#e6e6e6] dark:bg-[#1b1b1f] dark:hover:bg-[#252529] dark:text-[#ffffff] dark:border-[#27272a]',
  ghost:
    'bg-transparent hover:bg-[#f7f7f5] text-[#000000] border border-transparent dark:hover:bg-[#1e1e22] dark:text-[#ffffff]',
  danger:
    'bg-[#dc2626]/10 hover:bg-[#dc2626]/16 text-[#dc2626] dark:text-[#f87171] border border-[#dc2626]/30',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11.5px] font-medium tracking-[-0.01em] rounded-[6px] gap-1.5',
  sm: 'h-8 px-3 text-[12px] font-medium tracking-[-0.01em] rounded-[6px] gap-1.5',
  md: 'h-9 px-3.5 text-[13px] font-medium tracking-[-0.01em] rounded-[6px] gap-2',
  lg: 'min-h-[40px] px-4 py-2 text-[14px] font-medium tracking-[-0.01em] rounded-[8px] gap-2',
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
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000000]/25 dark:focus-visible:ring-white/30 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--velum-bg)] disabled:opacity-45 disabled:pointer-events-none cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}

interface VelumIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  inverse?: boolean;
}

export function VelumIconButton({
  active = false,
  size = 'md',
  inverse = false,
  className = '',
  type = 'button',
  ...props
}: VelumIconButtonProps) {
  const dims = size === 'sm' ? 'w-7 h-7 rounded-[6px]' : 'w-8 h-8 rounded-[6px]';
  return (
    <button
      type={type}
      data-active={active ? 'true' : 'false'}
      className={`velum-instrument-btn inline-flex items-center justify-center shrink-0 border border-transparent transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000000]/25 dark:focus-visible:ring-white/30 disabled:opacity-35 disabled:pointer-events-none cursor-pointer ${dims} ${
        inverse
          ? 'bg-white/16 hover:bg-white/24 text-white'
          : active
          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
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
      onClick={onToggle}
      aria-label={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
      title={theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme'}
      className={`inline-flex items-center justify-center w-8 h-8 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000000]/25 dark:focus-visible:ring-white/30 cursor-pointer shrink-0 ${className}`}
    >
      {theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
    </button>
  );
}

export function VelumKbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[20px] h-[18px] px-1.5 text-[10px] font-mono-tabular font-medium rounded-[6px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a] text-[#000000] dark:text-[#ffffff] leading-none">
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
  satin: 'rounded-[12px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] overflow-hidden',
  chamfer: 'rounded-[12px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] overflow-hidden relative',
  layered: 'rounded-[12px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] overflow-hidden',
  asymmetric: 'rounded-[12px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] overflow-hidden',
  obsidian: 'rounded-[12px] bg-[#1f1d3d] text-[#ffffff] border border-white/10 overflow-hidden',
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
 * Editorial Hairline Container System:
 * Clean 24px rounded hairline frames aligned with the Figma monochrome + color-block system.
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
        interactive ? 'transition-[border-color,transform] duration-150 hover:border-[#000000] dark:hover:border-white/50' : ''
      } ${className}`}
      {...rest}
    >
      {hasHeader && (
        <div
          className={
            isObsidian
              ? 'flex items-center justify-between gap-3 px-5 py-3 border-b border-white/12 bg-white/[0.04] font-mono text-[11px] tracking-[0.06em] uppercase text-white/80'
              : 'flex items-center justify-between gap-3 px-5 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px] tracking-[0.06em] uppercase text-[#000000] dark:text-[#ffffff]'
          }
        >
          <div className="flex items-center gap-2 min-w-0">
            {fig && (
              <span className="font-medium shrink-0">
                {fig}
              </span>
            )}
            {fig && title && (
              <span className={isObsidian ? 'text-white/35' : 'text-[#000000]/35 dark:text-white/35'}>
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
              <span className={`hidden sm:inline ${isObsidian ? 'text-white/65' : 'text-[#000000]/65 dark:text-white/65'}`}>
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
