import React, { useState } from 'react';
import { FrameAiPatchResult } from '../../utils/frameEngine';
import { ArrowUp, Loader2 } from 'lucide-react';
import { IconCheck, IconClose, IconSpark } from '../icons/VelumIcons';
import { DockGlyphAiOrb } from '../studio/TactileCanvasDock';

export interface FrameVariantOption {
  name: string;
  rationale?: string;
  nodes: {
    type: string;
    label: string;
    sublabel?: string;
    variant?: 'primary' | 'secondary' | 'surface' | 'pastel';
    height?: number;
    customHtml?: string;
    items?: string[];
  }[];
}

interface FrameAiCommandBarProps {
  selectedArtboardName?: string | null;
  selectedNodeLabel?: string | null;
  loading: boolean;
  error: string | null;
  pendingPatch: FrameAiPatchResult | null;
  pendingVariants?: FrameVariantOption[] | null;
  onSubmitPrompt: (prompt: string) => void;
  onPolishCopy: (mode: 'realistic' | 'stress-de') => void;
  onCreateResponsivePair: () => void;
  onTidyArtboards: () => void;
  onExploreVariants?: () => void;
  onOpenTemplates?: () => void;
  onOpenImportCode?: () => void;
  onTriggerPasteRef?: () => void;
  onKeepVariant?: (variant: FrameVariantOption) => void;
  onKeepAllVariants?: () => void;
  onDiscardVariants?: () => void;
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
  pendingVariants,
  onSubmitPrompt,
  onPolishCopy,
  onCreateResponsivePair,
  onTidyArtboards,
  onExploreVariants,
  onOpenTemplates,
  onOpenImportCode,
  onTriggerPasteRef,
  onKeepVariant,
  onKeepAllVariants,
  onDiscardVariants,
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
    ...(onExploreVariants
      ? [
          {
            id: 'explore-variants',
            label: '3 Variants',
            onClick: onExploreVariants,
          },
        ]
      : []),
    ...(onOpenTemplates
      ? [
          {
            id: 'templates',
            label: 'Templates',
            onClick: onOpenTemplates,
          },
        ]
      : []),
    ...(onOpenImportCode
      ? [
          {
            id: 'import-code',
            label: 'Import code',
            onClick: onOpenImportCode,
          },
        ]
      : []),
    ...(onTriggerPasteRef
      ? [
          {
            id: 'paste-ref',
            label: 'Add reference',
            onClick: onTriggerPasteRef,
          },
        ]
      : []),
    {
      id: 'custom-widget',
      label: '+ Custom widget',
      onClick: () =>
        onSubmitPrompt(
          selectedArtboardName
            ? `Add a bespoke custom_html widget to "${selectedArtboardName}" using var(--frame-*) CSS variables (e.g. a compact KPI sparkline breakdown card with trend badge and progress bar).`
            : 'Add a bespoke custom_html analytics KPI breakdown widget using var(--frame-*) CSS variables.'
        ),
    },
    {
      id: 'polish-copy',
      label: 'Polish copy',
      onClick: () => onPolishCopy('realistic'),
    },
    {
      id: 'stress-de',
      label: 'Stress DE',
      onClick: () => onPolishCopy('stress-de'),
    },
    {
      id: 'responsive-pair',
      label: 'Responsive pair',
      onClick: onCreateResponsivePair,
    },
    {
      id: 'tidy-stage',
      label: 'Tidy stage',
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

      {pendingVariants && pendingVariants.length > 0 && (
        <div
          data-testid="frame-ai-variants-deck"
          className="rounded-[10px] border border-[var(--velum-accent-brand)]/45 bg-[var(--velum-surface)] p-3 shadow-[var(--shadow-l3)] space-y-2.5 velum-animate-in"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold">
              <IconSpark size={13} className="text-[var(--velum-accent-brand)] shrink-0" />
              <span>{pendingVariants.length} design variants ready</span>
            </div>
            <div className="flex items-center gap-1.5">
              {onDiscardVariants && (
                <button
                  type="button"
                  onClick={onDiscardVariants}
                  className="calque-btn-secondary !h-6.5 !px-2 !text-[11px]"
                >
                  Discard
                </button>
              )}
              {onKeepAllVariants && (
                <button
                  type="button"
                  onClick={onKeepAllVariants}
                  className="calque-btn-primary !h-6.5 !px-2.5 !text-[11px]"
                >
                  Keep all
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {pendingVariants.map((variant, idx) => (
              <div
                key={`${variant.name}_${idx}`}
                className="rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="text-[11.5px] font-semibold truncate">{variant.name}</div>
                  {variant.rationale && (
                    <div className="text-[10.5px] text-[var(--velum-ink-muted)] line-clamp-2 leading-snug">
                      {variant.rationale}
                    </div>
                  )}
                  <div className="font-mono text-[10px] text-[var(--velum-ink-muted)]">
                    {variant.nodes.length} layers
                  </div>
                </div>
                {onKeepVariant && (
                  <button
                    type="button"
                    onClick={() => onKeepVariant(variant)}
                    className="calque-btn-secondary w-full !h-6.5 !text-[11px]"
                  >
                    Keep variant
                  </button>
                )}
              </div>
            ))}
          </div>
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
            <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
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

      <div className="calque-ai-rainbow-frame !rounded-[14px]">
        <div className="calque-ai-rainbow-inner !rounded-[12.5px] bg-[var(--velum-surface)]/98 backdrop-blur-md px-2.5 py-1.5">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <DockGlyphAiOrb
            className={`w-5.5 h-5.5 shrink-0 ${loading ? 'animate-pulse' : ''}`}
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
                ? `Redesign "${selectedNodeLabel}" or add UI states…`
                : selectedArtboardName
                ? `Edit "${selectedArtboardName}" or generate variants…`
                : 'Describe any component, widget, or screen state…'
            }
            className="calque-seamless-input flex-1 min-w-0 bg-transparent border-0 text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] py-1 pr-2 disabled:opacity-60"
          />
          <button
            type="button"
            data-testid="frame-ai-chips-toggle"
            onClick={() => setExpanded((v) => !v)}
            className="hidden sm:inline-flex h-7 items-center text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
          >
            {expanded ? 'Hide' : 'Actions'}
          </button>
          <button
            type="submit"
            data-testid="frame-ai-command-submit"
            aria-label={loading ? 'Working' : 'Run AI command'}
            disabled={loading || !prompt.trim()}
            className={`size-7 rounded-full inline-flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer ${
              loading || !prompt.trim()
                ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] cursor-not-allowed'
                : 'bg-[#111827] text-white hover:bg-[#1f2937] dark:bg-[#f4f4f5] dark:text-[#111827] shadow-xs active:scale-[0.95]'
            }`}
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUp className="w-3.5 h-3.5" />}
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
    </div>
  );
}
