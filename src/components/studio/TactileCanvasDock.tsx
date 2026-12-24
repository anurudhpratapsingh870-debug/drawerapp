import * as React from 'react';
import { cn } from '../../utils/cn';

/**
 * ClickUp Whiteboard 4.0-inspired floating tactile canvas dock.
 * Renders razor-sharp illustrated vector tool glyphs on integer 24×24 grids
 * (`shapeRendering="geometricPrecision"`) with whisper-quiet shortcut micro-keycaps
 * above each button, sitting inside a soft pure-white pillow pill.
 */
export interface TactileDockGlyphProps {
  className?: string;
}

export function DockGlyphSelect({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <path
        d="M6.2 3.8L18.4 10.6C19.1 11 19 12.1 18.2 12.3L13.1 13.7L11.2 18.8C10.9 19.6 9.8 19.5 9.5 18.7L5.3 4.8C5.1 4.1 5.6 3.5 6.2 3.8Z"
        className="fill-[#1F2937] stroke-white dark:fill-[#F8FAFC] dark:stroke-[#18181B]"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M7.6 6.2L15.6 10.9L12.1 11.9L10.7 15.6L7.6 6.2Z"
        className="fill-[#374151] dark:fill-[#CBD5E1]"
        opacity="0.5"
      />
    </svg>
  );
}

export function DockGlyphHand({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <path
        d="M9 11.5V6.2C9 5.5 9.6 5 10.3 5C11 5 11.5 5.5 11.5 6.2V10.5M11.5 10.5V4.8C11.5 4.1 12.1 3.6 12.8 3.6C13.5 3.6 14 4.1 14 4.8V10.5M14 10.5V5.7C14 5 14.6 4.5 15.3 4.5C16 4.5 16.5 5 16.5 5.7V11.2M16.5 11.2V8.2C16.5 7.5 17 7 17.7 7C18.4 7 19 7.5 19 8.2V13.8C19 17.6 16.2 20.5 12.4 20.5C9.4 20.5 7.4 18.8 6.1 16.1L4.6 13C4.3 12.3 4.6 11.4 5.4 11.2C6.1 11 6.9 11.3 7.3 12L9 14.5V11.5Z"
        className="fill-white stroke-[#475569] dark:fill-[#27272A] dark:stroke-[#E2E8F0]"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DockGlyphCard({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect
        x="3"
        y="4.5"
        width="18"
        height="15"
        rx="3"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.2"
      />
      <circle cx="7" cy="9" r="2" fill="#3B82F6" />
      <path d="M6.2 9L6.8 9.6L7.9 8.4" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10.5" y="8" width="7.5" height="2" rx="1" fill="#334155" />
      <rect x="5.5" y="13" width="13" height="2" rx="1" fill="#94A3B8" opacity="0.6" />
      <rect x="5.5" y="16" width="8.5" height="1.6" rx="0.8" fill="#38BDF8" />
    </svg>
  );
}

export function DockGlyphArrow({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <path
        d="M5 18.5C8.5 18.5 8.5 11.5 12 11.5C15 11.5 15 6.8 18.5 6.8"
        className="stroke-[#475569] dark:stroke-[#CBD5E1]"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M15.6 4.2L19.1 6.8L15.6 9.4"
        className="stroke-[#475569] dark:stroke-[#CBD5E1]"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5" cy="18.5" r="2" fill="#6366F1" />
    </svg>
  );
}

export function DockGlyphShape({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4.5"
        width="16"
        height="15"
        rx="3.5"
        fill="#818CF8"
      />
      <rect
        x="4.5"
        y="5"
        width="15"
        height="14"
        rx="3"
        stroke="#4F46E5"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      <rect
        x="6.5"
        y="6.8"
        width="11"
        height="2.2"
        rx="1.1"
        fill="#FFFFFF"
        opacity="0.28"
      />
    </svg>
  );
}

export function DockGlyphSticky({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <path
        d="M4.5 5C4.5 4.2 5.2 3.5 6 3.5H18C18.8 3.5 19.5 4.2 19.5 5V15L14 20.5H6C5.2 20.5 4.5 19.8 4.5 19V5Z"
        fill="#FACC15"
      />
      <path
        d="M14 20.5V16.2C14 15.5 14.5 15 15.2 15H19.5L14 20.5Z"
        fill="#EAB308"
      />
      <rect x="7.2" y="7.8" width="9.2" height="1.5" rx="0.75" fill="#92400E" opacity="0.28" />
      <rect x="7.2" y="11" width="6.5" height="1.5" rx="0.75" fill="#92400E" opacity="0.22" />
    </svg>
  );
}

export function DockGlyphZone({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="4.5"
        width="17"
        height="15"
        rx="2.8"
        className="fill-[#EEF2FF] stroke-[#4F46E5] dark:fill-[#1E1B4B]/70 dark:stroke-[#818CF8]"
        strokeWidth="1.5"
        strokeDasharray="3 2"
      />
      <rect x="6" y="7" width="6.5" height="2.6" rx="1.2" className="fill-[#4F46E5] dark:fill-[#818CF8]" />
    </svg>
  );
}

export function DockGlyphDatabase({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="16" height="16" rx="2.8" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="1.4" />
      <path d="M4 8.5H20V6.8C20 5.25 18.75 4 17.2 4H6.8C5.25 4 4 5.25 4 6.8V8.5Z" fill="#0EA5E9" />
      <line x1="4" y1="12.5" x2="20" y2="12.5" stroke="#BAE6FD" strokeWidth="1" />
      <line x1="4" y1="16.2" x2="20" y2="16.2" stroke="#BAE6FD" strokeWidth="1" />
      <line x1="10.5" y1="8.5" x2="10.5" y2="20" stroke="#BAE6FD" strokeWidth="1" />
    </svg>
  );
}

export function DockGlyphText({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <path
        d="M6.2 7.5V5.5H17.8V7.5M12 5.5V18.5M9.5 18.5H14.5"
        className="stroke-[#1E293B] dark:stroke-[#F8FAFC]"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DockGlyphLayout({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect x="3.5" y="4.5" width="7" height="5.5" rx="1.6" fill="#10B981" />
      <rect x="13.5" y="4.5" width="7" height="5.5" rx="1.6" fill="#6366F1" />
      <rect x="8.5" y="14" width="7" height="5.5" rx="1.6" fill="#0EA5E9" />
      <path d="M7 10V12H17V10M12 12V14" className="stroke-[#64748B] dark:stroke-[#94A3B8]" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function DockGlyphInsert({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4"
        width="16"
        height="16"
        rx="4"
        className="fill-[#F1F5F9] stroke-[#CBD5E1] dark:fill-[#27272A] dark:stroke-[#3F3F46]"
        strokeWidth="1.2"
      />
      <path d="M12 8.2V15.8M8.2 12H15.8" className="stroke-[#0F172A] dark:stroke-[#F8FAFC]" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function DockGlyphAiOrb({ className }: TactileDockGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('w-6 h-6', className)}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="calque-ai-dock-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="48%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="8.5" fill="url(#calque-ai-dock-grad)" opacity="0.16" />
      <circle cx="12" cy="6.8" r="2.2" fill="#6366F1" />
      <circle cx="7.4" cy="14.8" r="2.2" fill="#A855F7" />
      <circle cx="16.6" cy="14.8" r="2.2" fill="#EC4899" />
      <circle cx="12" cy="12" r="1.8" fill="url(#calque-ai-dock-grad)" />
    </svg>
  );
}

export interface TactileDockButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shortcut?: string;
  label: string;
  active?: boolean;
  icon: React.ReactNode;
  testId?: string;
  compactLabel?: boolean;
}

export function TactileDockButton({
  shortcut,
  label,
  active,
  icon,
  testId,
  className,
  ...props
}: TactileDockButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={cn(
        'group relative flex flex-col items-center justify-end min-w-[40px] h-[46px] px-1.5 pt-1 pb-1.5 rounded-[10px] select-none whitespace-nowrap shrink-0 cursor-pointer',
        'transition-[background-color,transform,box-shadow] duration-150 ease-out active:scale-[0.95]',
        active
          ? 'bg-[var(--velum-accent-soft)] ring-1 ring-[color-mix(in_srgb,var(--velum-accent-brand)_28%,transparent)] shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
          : 'hover:bg-[var(--velum-surface-muted)]/90',
        className
      )}
      {...props}
    >
      {shortcut && (
        <span
          className={cn(
            'text-[9.5px] leading-none font-semibold tracking-[0.02em] mb-0.5 tabular-nums transition-colors',
            active
              ? 'text-[var(--velum-accent-ink)]'
              : 'text-[var(--velum-ink-muted)] group-hover:text-[var(--velum-ink-secondary)]'
          )}
        >
          {shortcut}
        </span>
      )}
      <span className="flex items-center justify-center transition-transform duration-150 ease-out group-hover:-translate-y-[1px]">
        {icon}
      </span>
    </button>
  );
}

export interface TactileCanvasDockProps extends React.HTMLAttributes<HTMLDivElement> {
  testId?: string;
  ariaLabel?: string;
}

export function TactileCanvasDock({
  testId,
  ariaLabel = 'Canvas Tools',
  className,
  children,
  ...props
}: TactileCanvasDockProps) {
  return (
    <div
      role="toolbar"
      aria-label={ariaLabel}
      data-testid={testId}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'calque-canvas-dock pointer-events-auto flex items-center gap-0.5 px-1.5 py-1 select-none min-w-0 max-w-full overflow-x-auto no-scrollbar',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function TactileDockDivider() {
  return <div className="w-px h-7 bg-[var(--velum-border)] mx-1 shrink-0" aria-hidden="true" />;
}

export function DockGlyphPencil({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path d="M5.2 19.6L6.6 14.3L16.3 4.6C17.1 3.8 18.4 3.8 19.2 4.6L19.9 5.3C20.7 6.1 20.7 7.4 19.9 8.2L10.2 17.9L5.2 19.6Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="1" strokeLinejoin="round" />
      <path d="M15.1 5.8L18.7 9.4" stroke="#EAB308" strokeWidth="1.2" />
      <path d="M16.9 4C17.5 3.4 18.5 3.4 19.1 4L20.5 5.4C21.1 6 21.1 7 20.5 7.6L18.9 9.2L15.3 5.6L16.9 4Z" fill="#FB7185" />
      <path d="M14.1 6.8L17.7 10.4L16.4 11.7L12.8 8.1L14.1 6.8Z" fill="#CBD5E1" />
      <path d="M6.6 14.3L10.2 17.9L5.2 19.6L6.6 14.3Z" fill="#FEF3C7" />
      <path d="M5.7 17.4L7.1 18.8L5.2 19.6L5.7 17.4Z" className="fill-[#1E293B] dark:fill-[#0F172A]" />
    </svg>
  );
}

export function DockGlyphHighlighter({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect x="4" y="16.5" width="16" height="3.2" rx="1.6" fill="#BEF264" opacity="0.7" />
      <path d="M8.5 14.5L15.8 5.2C16.4 4.5 17.5 4.4 18.2 5L19.6 6.2C20.3 6.8 20.4 7.8 19.8 8.5L12.5 17.8L8.5 14.5Z" fill="#84CC16" />
      <path d="M8.5 14.5L12.5 17.8L9.6 19.2L6.6 18.4L8.5 14.5Z" fill="#FEF08A" stroke="#65A30D" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M11 11.4L15 14.7" stroke="#ECFCCB" strokeWidth="1.2" opacity="0.75" />
    </svg>
  );
}

export function DockGlyphEraser({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path d="M5 14.8L12.4 7.4C13.3 6.5 14.8 6.5 15.7 7.4L18.8 10.5C19.7 11.4 19.7 12.9 18.8 13.8L13.1 19.5H7.9L5 16.6C4.2 15.8 4.2 15.5 5 14.8Z" fill="#FDA4AF" stroke="#E11D48" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M8.4 11.4L14.8 17.8L13.1 19.5H7.9L5 16.6C4.2 15.8 4.2 15.5 5 14.8L8.4 11.4Z" className="fill-white dark:fill-[#F1F5F9]" />
      <path d="M12.5 19.5H19.5" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function DockGlyphDiamond({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path d="M12 3.5L20.5 12L12 20.5L3.5 12L12 3.5Z" fill="#34D399" stroke="#059669" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M12 5.7L18.2 12L12 8.2L5.8 12L12 5.7Z" fill="#FFFFFF" opacity="0.28" />
    </svg>
  );
}

export function DockGlyphEllipse({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="#38BDF8" stroke="#0284C7" strokeWidth="1.1" />
      <path d="M7.5 9.2C8.7 7.1 10.6 6 12.6 6" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function DockGlyphLine({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <line x1="5.5" y1="18.5" x2="18.5" y2="5.5" className="stroke-[#475569] dark:stroke-[#CBD5E1]" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="5.5" cy="18.5" r="2.2" fill="#6366F1" />
      <circle cx="18.5" cy="5.5" r="2.2" fill="#38BDF8" />
    </svg>
  );
}

export function DockGlyphImage({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="#E0F2FE" stroke="#0EA5E9" strokeWidth="1.2" />
      <circle cx="8.5" cy="9.2" r="1.9" fill="#F59E0B" />
      <path d="M4.2 17L9.4 11.8L13.1 15.5L16.1 12.5L19.8 16.2V17.4C19.8 18.2 19.2 18.8 18.4 18.8H5.6C4.8 18.8 4.2 18.2 4.2 17.4V17Z" fill="#0284C7" />
    </svg>
  );
}

export function DockGlyphComment({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path d="M4 6.5C4 5.1 5.1 4 6.5 4H17.5C18.9 4 20 5.1 20 6.5V14.5C20 15.9 18.9 17 17.5 17H9.8L5.4 20.4C4.8 20.8 4 20.4 4 19.6V6.5Z" fill="#3B82F6" />
      <rect x="7.5" y="8" width="9" height="1.7" rx="0.85" fill="#FFFFFF" />
      <rect x="7.5" y="11.5" width="6" height="1.7" rx="0.85" fill="#DBEAFE" />
    </svg>
  );
}

export function DockGlyphStamp({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" fill="#FEF08A" stroke="#EAB308" strokeWidth="1.2" />
      <circle cx="9.2" cy="10.4" r="1.2" fill="#854D0E" />
      <circle cx="14.8" cy="10.4" r="1.2" fill="#854D0E" />
      <path d="M8.6 13.8C9.4 15.4 10.6 16.1 12 16.1C13.4 16.1 14.6 15.4 15.4 13.8" stroke="#854D0E" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function DockGlyphMindmap({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path d="M8 12H11.5M11.5 12C13 12 13 7 15.5 7M11.5 12C13 12 13 17 15.5 17" className="stroke-[#64748B] dark:stroke-[#94A3B8]" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="3" y="9.5" width="5.5" height="5" rx="1.6" fill="#6366F1" />
      <rect x="15.5" y="4.5" width="5.5" height="4.8" rx="1.5" fill="#10B981" />
      <rect x="15.5" y="14.7" width="5.5" height="4.8" rx="1.5" fill="#F59E0B" />
    </svg>
  );
}

export function DockGlyphTable({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="#FFFFFF" stroke="#8B5CF6" strokeWidth="1.3" />
      <path d="M3.5 9H20.5V7C20.5 5.6 19.4 4.5 18 4.5H6C4.6 4.5 3.5 5.6 3.5 7V9Z" fill="#8B5CF6" />
      <line x1="9.5" y1="9" x2="9.5" y2="19.5" stroke="#DDD6FE" strokeWidth="1" />
      <line x1="3.5" y1="14.2" x2="20.5" y2="14.2" stroke="#DDD6FE" strokeWidth="1" />
    </svg>
  );
}

export function DockGlyphTimer({ className }: TactileDockGlyphProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <circle cx="12" cy="13" r="7.2" fill="#FFF7ED" stroke="#F97316" strokeWidth="1.5" />
      <path d="M9.5 3.8H14.5" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 13V9.5M12 13L14.5 14.5" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
