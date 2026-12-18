import React, { useEffect, useState } from 'react';
import { IconClose, IconMoreHorizontal } from '../icons/VelumIcons';
import { StudioPopover } from './StudioPopover';

export interface StudioInspectorAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'danger';
  testId?: string;
  onClick: () => void;
}

export interface StudioInspectorDrawerProps {
  open: boolean;
  onClose: () => void;
  breadcrumb?: React.ReactNode;
  headerExtra?: React.ReactNode;
  actions?: StudioInspectorAction[];
  widthClass?: string;
  className?: string;
  testId?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

export function StudioInspectorDrawer({
  open,
  onClose,
  breadcrumb,
  headerExtra,
  actions = [],
  widthClass = 'w-full sm:w-[356px]',
  className = '',
  testId,
  ariaLabel = 'Inspector',
  children,
}: StudioInspectorDrawerProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setMenuOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !menuOpen) {
        const target = e.target as HTMLElement | null;
        if (
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.tagName === 'SELECT'
        ) {
          target.blur();
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, menuOpen, onClose]);

  if (!open) return null;

  return (
    <aside
      role="complementary"
      aria-label={ariaLabel}
      data-testid={testId}
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed right-0 top-[44px] bottom-0 z-40 ${widthClass} bg-[var(--velum-surface)] border-l border-[var(--velum-border)] shadow-[var(--shadow-l3)] flex flex-col overflow-hidden velum-animate-in ${className}`}
    >
      {/* Compact Header: Breadcrumb + Extra + Overflow Menu + Close */}
      <div className="h-[40px] shrink-0 px-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 font-mono text-[11px] text-[var(--velum-ink-muted)] truncate">
          {breadcrumb}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {headerExtra}
          {actions.length > 0 && (
            <StudioPopover
              open={menuOpen}
              onOpenChange={setMenuOpen}
              align="right"
              widthClass="w-48"
              ariaLabel="Inspector actions"
              trigger={
                <button
                  type="button"
                  aria-label="More actions"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  <IconMoreHorizontal size={15} />
                </button>
              }
            >
              <div className="space-y-0.5 text-[12px]">
                {actions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={act.testId}
                    onClick={() => {
                      setMenuOpen(false);
                      act.onClick();
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 cursor-pointer transition-colors ${
                      act.tone === 'danger'
                        ? 'text-[var(--velum-danger)] hover:bg-[var(--velum-danger-soft)] font-medium'
                        : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    {act.icon && <span className="shrink-0 opacity-80">{act.icon}</span>}
                    <span className="truncate">{act.label}</span>
                  </button>
                ))}
              </div>
            </StudioPopover>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
          >
            <IconClose size={14} />
          </button>
        </div>
      </div>

      {/* Scrollable Body (auto-saves immediately, no Done footer) */}
      <div className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll">{children}</div>
    </aside>
  );
}
