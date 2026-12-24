import * as React from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { cn } from '../../utils/cn';
import { VelumKbd } from './VelumPrimitives';

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  /** Optional row of context/attachment pills rendered above the textarea inside the card. */
  headerSlot?: React.ReactNode;
  /** Quiet controls rendered bottom-left inside the card (e.g. model selector pill). */
  footerLeft?: React.ReactNode;
  /** Optional extra controls rendered right before the Send button. */
  footerRight?: React.ReactNode;
  /** Keyboard shortcut hint rendered as a crisp <kbd> chip beside Send. Defaults to ⌘↵. */
  shortcutHint?: string | null;
  submitLabel?: string;
  submitTestId?: string;
  textareaTestId?: string;
  /** Submit on bare Enter (Shift+Enter for newline) or Cmd/Ctrl+Enter. Defaults to 'mod-enter'. */
  submitMode?: 'enter' | 'mod-enter';
  minRows?: number;
  maxRows?: number;
  className?: string;
}

/**
 * Unified SaaS AI composer card (Linear / Cursor / Claude / ClickUp Brain pattern).
 * Single rounded container housing optional context chips, an auto-growing borderless
 * prompt input, quiet inline footer controls, a real <kbd> shortcut badge, and a solid
 * neutral-to-cobalt send button (never washed out with opacity).
 */
export function Composer({
  value,
  onChange,
  onSubmit,
  onCancel,
  loading = false,
  disabled = false,
  placeholder = 'Describe what to design, patch, or audit…',
  ariaLabel = 'Prompt input',
  headerSlot,
  footerLeft,
  footerRight,
  shortcutHint = '⌘↵',
  submitLabel = 'Send',
  submitTestId,
  textareaTestId,
  submitMode = 'mod-enter',
  minRows = 2,
  maxRows = 8,
  className,
}: ComposerProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const canSend = value.trim().length > 0 && !disabled && !loading;

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const lineHeight = 20;
    const minH = Math.max(44, minRows * lineHeight + 4);
    const maxH = maxRows * lineHeight + 4;
    el.style.height = `${Math.min(maxH, Math.max(minH, el.scrollHeight))}px`;
  }, [value, minRows, maxRows]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (submitMode === 'enter') {
      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
        e.preventDefault();
        if (canSend) onSubmit();
      }
      return;
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  };

  return (
    <div
      className={cn(
        'w-full rounded-[16px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)]',
        'shadow-[0_2px_12px_-2px_rgba(16,24,40,0.06),0_1px_2px_rgba(16,24,40,0.04)]',
        'transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
        'focus-within:border-[var(--velum-accent-brand)] focus-within:ring-2 focus-within:ring-[var(--velum-accent-ring)]',
        className
      )}
    >
      {headerSlot && (
        <div className="px-3 pt-2.5 flex flex-wrap items-center gap-1.5">
          {headerSlot}
        </div>
      )}

      <textarea
        ref={textareaRef}
        rows={minRows}
        value={value}
        disabled={disabled}
        data-testid={textareaTestId}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        className={cn(
          'calque-seamless-input w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14px] leading-5',
          'text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)]',
          'focus:outline-none disabled:cursor-not-allowed disabled:text-[var(--velum-ink-muted)]'
        )}
      />

      <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {footerLeft}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {footerRight}
          {shortcutHint && !loading && (
            <VelumKbd className="hidden sm:inline-flex">{shortcutHint}</VelumKbd>
          )}
          {loading ? (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Stop generation"
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-medium cursor-pointer',
                'border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]',
                'hover:bg-[var(--velum-surface-hover)] transition-colors duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]'
              )}
            >
              <Square className="size-3 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid={submitTestId}
              aria-label={submitLabel}
              disabled={!canSend}
              onClick={() => {
                if (canSend) onSubmit();
              }}
              className={cn(
                'inline-flex size-7 items-center justify-center rounded-full select-none',
                'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] focus-visible:ring-offset-1',
                canSend
                  ? 'bg-[var(--velum-ink)] hover:opacity-90 text-[var(--velum-surface)] cursor-pointer shadow-[var(--velum-shadow-xs)]'
                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] cursor-not-allowed'
              )}
            >
              <ArrowUp className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
