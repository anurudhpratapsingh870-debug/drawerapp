import React from 'react';
import { VelumStudioEmblem } from '../icons/VelumIcons';

interface RouteUnavailableCardProps {
  testId?: string;
  eyebrow: string;
  title: string;
  description: React.ReactNode;
  actionLabel: string;
  onAction?: () => void;
  app?: React.ComponentProps<typeof VelumStudioEmblem>['app'];
}

/**
 * Shared theme-aware 404 / unavailable state across public viewer routes
 * (`/deck-live/:id`, `/room/:id`, `/embed/:id`).
 */
export function RouteUnavailableCard({
  testId,
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
  app = 'deck',
}: RouteUnavailableCardProps) {
  return (
    <main
      data-testid={testId}
      className="min-h-screen w-full bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex items-center justify-center p-6 font-sans"
    >
      <div className="calque-surface-in max-w-md w-full rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-8 text-center space-y-4 shadow-[var(--shadow-l2)]">
        <div className="flex justify-center">
          <VelumStudioEmblem size={30} app={app} />
        </div>
        <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--velum-ink-muted)]">
          {eyebrow}
        </div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--velum-ink)]">
          {title}
        </h1>
        <p className="text-[13px] text-[var(--velum-ink-secondary)] leading-relaxed">
          {description}
        </p>
        {onAction && (
          <div className="pt-2 flex items-center justify-center">
            <button
              type="button"
              onClick={onAction}
              className="calque-btn-primary !h-9 !px-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
            >
              {actionLabel}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
