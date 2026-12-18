import React, { useState } from 'react';
import { FrameAiPatchResult } from '../../utils/frameEngine';
import { IconCheck, IconClose, IconSpark } from '../icons/VelumIcons';

interface FrameAiCommandBarProps {
  selectedArtboardName?: string | null;
  selectedNodeLabel?: string | null;
  loading: boolean;
  error: string | null;
  pendingPatch: FrameAiPatchResult | null;
  onSubmitPrompt: (prompt: string) => void;
  onPolishCopy: (mode: 'realistic' | 'stress-de') => void;
  onCreateResponsivePair: () => void;
  onTidyArtboards: () => void;
  onApplyPendingPatch: () => void;
  onDiscardPendingPatch: () => void;
  onClearError: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function FrameAiCommandBar({
  selectedArtboardName,
  selectedNodeLabel,
  loading,
  error,
  pendingPatch,
  onSubmitPrompt,
  onPolishCopy,
  onCreateResponsivePair,
  onTidyArtboards,
  onApplyPendingPatch,
  onDiscardPendingPatch,
  onClearError,
  inputRef,
}: FrameAiCommandBarProps) {
  const [prompt, setPrompt] = useState('');
  const [expanded, setExpanded] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || loading) return;
    onSubmitPrompt(text);
    setPrompt('');
  };

  const quickChips: { id: string; label: string; onClick: () => void }[] = [
    {
      id: 'custom-widget',
      label: '+ Custom AI Widget',
      onClick: () =>
        onSubmitPrompt(
          selectedArtboardName
            ? `Add a bespoke custom_html widget to "${selectedArtboardName}" using var(--frame-*) CSS variables (e.g. a compact KPI sparkline breakdown card with trend badge and progress bar).`
            : 'Add a bespoke custom_html analytics KPI breakdown widget using var(--frame-*) CSS variables.'
        ),
    },
    {
      id: 'state-matrix',
      label: '+ State Matrix',
      onClick: () =>
        onSubmitPrompt(
          selectedArtboardName
            ? `Create 2 synchronized sibling artboards for "${selectedArtboardName}": a Loading Skeleton state and an Empty / Error Recovery state matching its layout and brand copy.`
            : 'Create Loading Skeleton and Empty/Error Recovery state artboards matching the current flow.'
        ),
    },
    {
      id: 'polish-copy',
      label: 'Polish Copy',
      onClick: () => onPolishCopy('realistic'),
    },
    {
      id: 'stress-de',
      label: 'Stress DE',
      onClick: () => onPolishCopy('stress-de'),
    },
    {
      id: 'responsive-pair',
      label: 'Responsive Pair',
      onClick: onCreateResponsivePair,
    },
    {
      id: 'tidy-stage',
      label: 'Tidy Artboards',
      onClick: onTidyArtboards,
    },
  ];

  const deltaItems = pendingPatch
    ? [
        pendingPatch.delta.addedArtboards > 0 && `+${pendingPatch.delta.addedArtboards} screen`,
        pendingPatch.delta.addedNodes > 0 && `+${pendingPatch.delta.addedNodes} component`,
        pendingPatch.delta.updatedNodes > 0 && `~${pendingPatch.delta.updatedNodes} edited`,
        pendingPatch.delta.removedNodes > 0 && `-${pendingPatch.delta.removedNodes} removed`,
        pendingPatch.delta.updatedTokens && 'tokens updated',
      ].filter(Boolean)
    : [];

  return (
    <div
      data-testid="frame-ai-command-bar"
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(680px,calc(100%-24px))] pointer-events-auto flex flex-col gap-2"
    >
      {error && (
        <div
          data-testid="frame-ai-command-error"
          className="rounded-[8px] border border-[var(--velum-danger)]/40 bg-[var(--velum-surface)] px-3 py-2 text-[11.5px] text-[var(--velum-danger)] shadow-[var(--shadow-l2)] flex items-center justify-between gap-2"
        >
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss AI error"
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <IconClose size={13} />
          </button>
        </div>
      )}

      {pendingPatch && (
        <div
          data-testid="frame-ai-patch-preview"
          className="rounded-[10px] border border-[var(--velum-accent-brand)]/45 bg-[var(--velum-surface)] px-3.5 py-2.5 shadow-[var(--shadow-l3)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 velum-animate-in"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--velum-ink)]">
              <IconSpark size={13} className="text-[var(--velum-accent-brand)] shrink-0" />
              <span className="truncate">{pendingPatch.summary}</span>
            </div>
            <div className="font-mono text-[10.5px] text-[var(--velum-ink-muted)] tabular-nums">
              {deltaItems.length > 0 ? deltaItems.join(' · ') : 'No structural changes'}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="frame-ai-patch-discard"
              onClick={onDiscardPendingPatch}
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Discard
            </button>
            <button
              type="button"
              data-testid="frame-ai-patch-apply"
              onClick={onApplyPendingPatch}
              className="calque-btn-primary !h-7 !text-[11px]"
            >
              <IconCheck size={12} />
              <span>Apply Changes</span>
            </button>
          </div>
        </div>
      )}

      <div className="rounded-[10px] border border-[var(--velum-border-strong)] focus-within:border-[var(--velum-accent-brand)]/60 focus-within:ring-2 focus-within:ring-[var(--velum-accent-brand)]/15 bg-[var(--velum-surface)]/95 backdrop-blur-md shadow-[var(--shadow-l3)] px-2.5 py-1.5 transition-shadow">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <IconSpark
            size={14}
            className={`shrink-0 text-[var(--velum-accent-brand)] ${loading ? 'animate-pulse' : ''}`}
          />
          <input
            ref={inputRef}
            type="text"
            data-testid="frame-ai-command-input"
            value={prompt}
            onFocus={() => setExpanded(true)}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={loading}
            placeholder={
              selectedNodeLabel
                ? `Ask AI to redesign "${selectedNodeLabel}" or add widgets… (⌘I)`
                : selectedArtboardName
                ? `Ask AI to edit "${selectedArtboardName}" or generate states… (⌘I)`
                : 'Describe any component, custom widget, or screen state… (⌘I)'
            }
            className="flex-1 min-w-0 bg-transparent border-0 !outline-none focus:!outline-none focus-visible:!outline-none focus:!ring-0 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] py-1 disabled:opacity-60"
          />
          <button
            type="button"
            data-testid="frame-ai-chips-toggle"
            onClick={() => setExpanded((v) => !v)}
            className="hidden sm:inline-flex text-[10.5px] font-mono text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] px-1.5 py-0.5 rounded-[5px] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
          >
            {expanded ? 'Hide' : 'Autopilot'}
          </button>
          <button
            type="submit"
            data-testid="frame-ai-command-submit"
            disabled={loading || !prompt.trim()}
            className="calque-btn-primary !h-6.5 !px-2.5 !text-[11px] disabled:opacity-40 shrink-0"
          >
            {loading ? 'Working…' : 'Run'}
          </button>
        </form>

        {expanded && (
          <div className="mt-1.5 pt-1.5 border-t border-[var(--velum-border)] flex flex-wrap items-center gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                data-testid={`frame-ai-chip-${chip.id}`}
                disabled={loading}
                onClick={chip.onClick}
                className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-muted)] hover:border-[var(--velum-accent-brand)]/40 text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer disabled:opacity-40"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
