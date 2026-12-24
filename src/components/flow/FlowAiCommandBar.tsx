import React, { useState } from 'react';
import { FlowAiPatchResult } from '../../utils/flowEngine';
import { ArrowUp, Loader2 } from 'lucide-react';
import { IconCheck, IconClose, IconSpark } from '../icons/VelumIcons';
import { DockGlyphAiOrb } from '../studio/TactileCanvasDock';

interface FlowAiCommandBarProps {
  selectedNodeLabel?: string | null;
  loading: boolean;
  error: string | null;
  pendingPatch: FlowAiPatchResult | null;
  onSubmitPrompt: (prompt: string) => void;
  onRunAutopilotEnrich: () => void;
  onOpenOptimizeRoi: () => void;
  onApplyPendingPatch: () => void;
  onDiscardPendingPatch: () => void;
  onClearError: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function FlowAiCommandBar({
  selectedNodeLabel,
  loading,
  error,
  pendingPatch,
  onSubmitPrompt,
  onRunAutopilotEnrich,
  onOpenOptimizeRoi,
  onApplyPendingPatch,
  onDiscardPendingPatch,
  onClearError,
  inputRef,
}: FlowAiCommandBarProps) {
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
      id: 'agent-triage',
      label: '+ AI Agent Triage',
      onClick: () =>
        onSubmitPrompt(
          'Insert an autonomous AI Triage Agent step near the start (duration 1 min, cost $0.20, aiConfig.mode="autonomous") with a confidence gateway routing low-confidence cases to a Human Gate review step.'
        ),
    },
    {
      id: 'sla-guard',
      label: '+ SLA & Error Guard',
      onClick: () =>
        onSubmitPrompt(
          selectedNodeLabel
            ? `Add a boundary SLA timer and escalation/error fallback path for "${selectedNodeLabel}" with realistic slaMinutes.`
            : 'Add a boundary SLA timer and escalation/error fallback path on the slowest manual review step.'
        ),
    },
    {
      id: 'dmn-rules',
      label: '+ DMN Rules',
      onClick: () =>
        onSubmitPrompt(
          selectedNodeLabel
            ? `Add a conflict-free DMN decision table linked to "${selectedNodeLabel}" covering high/medium/low risk and a "*" catch-all fallback.`
            : 'Add a conflict-free DMN decision table linked to the main decision gateway covering approval thresholds and a "*" fallback.'
        ),
    },
    {
      id: 'autopilot-fill',
      label: 'Auto-Fill SOP & Controls',
      onClick: onRunAutopilotEnrich,
    },
    {
      id: 'optimize-roi',
      label: 'Optimize ROI',
      onClick: onOpenOptimizeRoi,
    },
  ];

  const deltaItems = pendingPatch
    ? [
        pendingPatch.delta.addedLanes > 0 && `+${pendingPatch.delta.addedLanes} lane`,
        pendingPatch.delta.addedNodes > 0 && `+${pendingPatch.delta.addedNodes} step`,
        pendingPatch.delta.updatedNodes > 0 && `~${pendingPatch.delta.updatedNodes} edited`,
        pendingPatch.delta.removedNodes > 0 && `-${pendingPatch.delta.removedNodes} removed`,
        pendingPatch.delta.addedEdges > 0 && `+${pendingPatch.delta.addedEdges} flow`,
        pendingPatch.delta.addedDmnTables > 0 && `+${pendingPatch.delta.addedDmnTables} DMN`,
      ].filter(Boolean)
    : [];

  return (
    <div
      data-testid="flow-ai-command-bar"
      className="absolute bottom-[54px] left-1/2 -translate-x-1/2 z-30 w-[min(680px,calc(100%-24px))] pointer-events-auto flex flex-col gap-2"
    >
      {/* Error Banner */}
      {error && (
        <div
          data-testid="flow-ai-command-error"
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

      {/* Pending Patch Review Banner (Human approves 1-click!) */}
      {pendingPatch && (
        <div
          data-testid="flow-ai-patch-preview"
          className="rounded-[8px] border border-[var(--velum-accent-brand)]/40 bg-[var(--velum-surface)] px-3.5 py-2.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 velum-animate-in"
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
              data-testid="flow-ai-patch-discard"
              onClick={onDiscardPendingPatch}
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Discard
            </button>
            <button
              type="button"
              data-testid="flow-ai-patch-apply"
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
            data-testid="flow-ai-command-input"
            value={prompt}
            onFocus={() => setExpanded(true)}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={loading}
            placeholder={
              selectedNodeLabel
                ? `Edit "${selectedNodeLabel}" or update the whole flow…`
                : 'Build, edit, automate, or add decision rules…'
            }
            className="calque-seamless-input flex-1 min-w-0 bg-transparent border-0 text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] py-1 pr-2 disabled:opacity-60"
          />
          <button
            type="button"
            data-testid="flow-ai-chips-toggle"
            onClick={() => setExpanded((v) => !v)}
            className="hidden sm:inline-flex h-7 items-center text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 whitespace-nowrap transition-colors"
          >
            {expanded ? 'Hide' : 'Actions'}
          </button>
          <button
            type="submit"
            data-testid="flow-ai-command-submit"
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
                data-testid={`flow-ai-chip-${chip.id}`}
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
