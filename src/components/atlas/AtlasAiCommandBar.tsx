import React, { useState } from 'react';
import { AtlasAiPatchResult, AtlasQaResponse } from '../../utils/atlasEngine';
import { ArrowUp, Loader2 } from 'lucide-react';
import { IconCheck, IconClose, IconSpark } from '../icons/VelumIcons';
import { DockGlyphAiOrb } from '../studio/TactileCanvasDock';

interface AtlasAiCommandBarProps {
  selectedNodeTitle?: string | null;
  viewMode: string;
  loading: boolean;
  error: string | null;
  pendingPatch: AtlasAiPatchResult | null;
  qaResult: AtlasQaResponse | null;
  onSubmitPrompt: (prompt: string, mode: 'edit' | 'qa') => void;
  onQuickExpand: () => void;
  onOpenBrief: () => void;
  onApplyPendingPatch: () => void;
  onDiscardPendingPatch: () => void;
  onDismissQa: () => void;
  onSelectCitation: (nodeId: string) => void;
  onClearError: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function AtlasAiCommandBar({
  selectedNodeTitle,
  viewMode,
  loading,
  error,
  pendingPatch,
  qaResult,
  onSubmitPrompt,
  onQuickExpand,
  onOpenBrief,
  onApplyPendingPatch,
  onDiscardPendingPatch,
  onDismissQa,
  onSelectCitation,
  onClearError,
  inputRef,
}: AtlasAiCommandBarProps) {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<'edit' | 'qa'>('edit');
  const [expanded, setExpanded] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || loading) return;
    onSubmitPrompt(text, mode);
    setPrompt('');
  };

  const quickChips: { id: string; label: string; onClick: () => void }[] = [
    {
      id: 'expand-branch',
      label: 'Expand Branch',
      onClick: onQuickExpand,
    },
    {
      id: 'red-team',
      label: 'Red-Team Risks',
      onClick: () => {
        setMode('edit');
        onSubmitPrompt(
          selectedNodeTitle
            ? `Red-team "${selectedNodeTitle}": add 3 sharp failure modes or hidden assumptions as child nodes and 2 concise cons on the parent.`
            : 'Red-team the key top-level branches and add sharp risk child nodes with owners and P1/P2 priorities.',
          'edit'
        );
      },
    },
    {
      id: 'break-cycles',
      label: 'Break Cycles',
      onClick: () => {
        setMode('edit');
        onSubmitPrompt(
          'Detect any circular or tightly coupled dependencies in this map/topology and propose an Async Event Bus or facade node with clean relation arcs.',
          'edit'
        );
      },
    },
    {
      id: 'fill-sre',
      label: 'Fill SRE Specs',
      onClick: () => {
        setMode('edit');
        onSubmitPrompt(
          'Enrich services/nodes missing SRE metadata with realistic serviceTier, cloudProvider, onCall handle, monthlyCostUsd estimate, and concise slaMetric.',
          'edit'
        );
      },
    },
    {
      id: 'ask-risks',
      label: 'Ask: Top Risks?',
      onClick: () => {
        setMode('qa');
        onSubmitPrompt(
          'What are the biggest open risks, SLA breaches, or undecided high-priority branches in this Atlas? Cite exact node IDs.',
          'qa'
        );
      },
    },
    {
      id: 'brief',
      label: 'Executive Brief',
      onClick: onOpenBrief,
    },
  ];

  const deltaItems = pendingPatch
    ? [
        pendingPatch.delta.addedNodes > 0 && `+${pendingPatch.delta.addedNodes} node`,
        pendingPatch.delta.updatedNodes > 0 && `~${pendingPatch.delta.updatedNodes} edited`,
        pendingPatch.delta.removedNodes > 0 && `-${pendingPatch.delta.removedNodes} promoted/removed`,
        pendingPatch.delta.addedRelations > 0 && `+${pendingPatch.delta.addedRelations} arc`,
      ].filter(Boolean)
    : [];

  return (
    <div
      data-testid="atlas-ai-command-bar"
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(700px,calc(100%-24px))] pointer-events-auto flex flex-col gap-2"
    >
      {error && (
        <div
          data-testid="atlas-ai-command-error"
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

      {qaResult && (
        <div
          data-testid="atlas-ai-qa-card"
          className="rounded-[10px] border border-[var(--velum-accent-brand)]/40 bg-[var(--velum-surface)]/98 backdrop-blur-md px-3.5 py-3 shadow-[var(--shadow-l3)] space-y-2 velum-animate-in max-h-56 overflow-y-auto velum-thin-scroll"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--velum-accent-ink)]">
              <IconSpark size={12} />
              <span>Cited knowledge answer</span>
            </div>
            <button
              type="button"
              data-testid="atlas-ai-qa-dismiss"
              onClick={onDismissQa}
              aria-label="Close Q&A answer"
              className="opacity-65 hover:opacity-100 cursor-pointer"
            >
              <IconClose size={13} />
            </button>
          </div>
          <p className="text-[12px] leading-relaxed text-[var(--velum-ink)] whitespace-pre-wrap">
            {qaResult.answer}
          </p>
          {qaResult.citations && qaResult.citations.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--velum-border)]">
              <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] mr-1">
                Sources:
              </span>
              {qaResult.citations.map((c, idx) => (
                <button
                  key={`${c.nodeId}-${idx}`}
                  type="button"
                  title={c.snippet}
                  onClick={() => onSelectCitation(c.nodeId)}
                  className="h-5 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:border-[var(--velum-accent-brand)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer truncate max-w-[180px]"
                >
                  {c.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {pendingPatch && (
        <div
          data-testid="atlas-ai-patch-preview"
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
              data-testid="atlas-ai-patch-discard"
              onClick={onDiscardPendingPatch}
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Discard
            </button>
            <button
              type="button"
              data-testid="atlas-ai-patch-apply"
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
          <div className="hidden sm:inline-flex items-center rounded-[7px] bg-[var(--velum-surface-muted)] p-0.5 shrink-0">
            <button
              type="button"
              data-testid="atlas-ai-mode-edit"
              onClick={() => setMode('edit')}
              className={`h-6 px-2 rounded-[5px] text-[11.5px] cursor-pointer transition-colors ${
                mode === 'edit'
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              data-testid="atlas-ai-mode-qa"
              onClick={() => setMode('qa')}
              className={`h-6 px-2 rounded-[5px] text-[11.5px] cursor-pointer transition-colors ${
                mode === 'qa'
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
              }`}
            >
              Ask KB
            </button>
          </div>
          <input
            ref={inputRef}
            type="text"
            data-testid="atlas-ai-command-input"
            value={prompt}
            onFocus={() => setExpanded(true)}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={loading}
            placeholder={
              mode === 'qa'
                ? 'Ask a question grounded in this Atlas knowledge base…'
                : selectedNodeTitle
                ? `Edit "${selectedNodeTitle}" or map ${viewMode} changes…`
                : 'Add branches, red-team ideas, break cycles, or SRE specs…'
            }
            className="calque-seamless-input flex-1 min-w-0 bg-transparent border-0 text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] py-1 pr-2 disabled:opacity-60"
          />
          <button
            type="button"
            data-testid="atlas-ai-chips-toggle"
            onClick={() => setExpanded((v) => !v)}
            className="hidden sm:inline-flex h-7 items-center text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
          >
            {expanded ? 'Hide' : 'Actions'}
          </button>
          <button
            type="submit"
            data-testid="atlas-ai-command-submit"
            aria-label={loading ? 'Working' : mode === 'qa' ? 'Ask' : 'Run AI command'}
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
                data-testid={`atlas-ai-chip-${chip.id}`}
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
