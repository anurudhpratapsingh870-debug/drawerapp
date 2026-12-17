import React from 'react';
import {
  WorkshopAiAssistAction,
  WorkshopAiPreviewProposal,
  WorkshopAiTargetLang,
} from '../../utils/workshopProEngine';
import { IconClose } from '../icons/VelumIcons';

interface WorkshopAiAssistModalProps {
  action: WorkshopAiAssistAction;
  prompt: string;
  targetLang: WorkshopAiTargetLang;
  busy: boolean;
  warning: string | null;
  proposal: WorkshopAiPreviewProposal | null;
  providerLabel: string;
  onChangePrompt: (val: string) => void;
  onRequestPreview: (action?: WorkshopAiAssistAction, lang?: WorkshopAiTargetLang) => void;
  onApply: () => void;
  onClose: () => void;
}

const AI_ACTIONS: Array<{ id: WorkshopAiAssistAction; label: string }> = [
  { id: 'generate-stickies', label: 'Generate Stickies' },
  { id: 'extract-actions', label: 'Action Items' },
  { id: 'expand-mindmap', label: 'Expand Mind Map' },
  { id: 'generate-table', label: 'Build Table' },
  { id: 'generate-timeline', label: 'Timeline' },
  { id: 'shorten-text', label: 'Shorten' },
  { id: 'executive-tone', label: 'Exec Tone' },
  { id: 'translate-text', label: 'Translate' },
  { id: 'explain-selection', label: 'Explain' },
];

export function WorkshopAiAssistModal({
  action,
  prompt,
  targetLang,
  busy,
  warning,
  proposal,
  providerLabel,
  onChangePrompt,
  onRequestPreview,
  onApply,
  onClose,
}: WorkshopAiAssistModalProps) {
  return (
    <div
      data-testid="workshop-ai-assist-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto velum-thin-scroll rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] text-[#000000] dark:text-[#ffffff] p-6 space-y-4 velum-animate-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em]">
              Workshop AI Assist (Preview Before Apply)
            </h2>
            <p className="text-xs text-[#000000]/65 dark:text-white/65 mt-0.5">
              Review proposed board additions or text edits before mutating your canvas.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close AI Assist Modal"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] cursor-pointer shrink-0"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {AI_ACTIONS.map((act) => (
            <button
              key={act.id}
              type="button"
              data-testid={`workshop-ai-action-${act.id}`}
              onClick={() => onRequestPreview(act.id)}
              className={`h-8 px-2 rounded-[8px] text-[11.5px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                action === act.id
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                  : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              {act.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            data-testid="workshop-ai-prompt-input"
            value={prompt}
            onChange={(e) => onChangePrompt(e.target.value)}
            placeholder="Optional topic or context (e.g. Q3 Billing Launch)..."
            className="flex-1 h-9 px-3 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/75 text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
          />
          {action === 'translate-text' && (
            <select
              data-testid="workshop-ai-lang-select"
              value={targetLang}
              onChange={(e) => {
                const nextLang = e.target.value as WorkshopAiTargetLang;
                onRequestPreview('translate-text', nextLang);
              }}
              className="h-9 px-2 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)]"
            >
              <option value="ES">Spanish (ES)</option>
              <option value="FR">French (FR)</option>
              <option value="DE">German (DE)</option>
              <option value="JA">Japanese (JA)</option>
              <option value="HI">Hindi (HI)</option>
              <option value="PT">Portuguese (PT)</option>
            </select>
          )}
          <button
            type="button"
            data-testid="workshop-ai-preview-btn"
            onClick={() => onRequestPreview()}
            disabled={busy}
            className="h-9 px-3 rounded-[9px] border border-[var(--velum-border-strong)] text-xs font-semibold hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
          >
            {busy ? 'Generating…' : 'Preview'}
          </button>
        </div>

        {warning && (
          <div
            data-testid="workshop-ai-warning"
            className="px-3 py-2 rounded-[9px] border border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-300"
          >
            {warning}
          </div>
        )}

        {proposal && (
          <div
            data-testid="workshop-ai-proposal-preview"
            className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--velum-ink)]">
                {proposal.title}
              </span>
              <span
                data-testid="workshop-ai-provider-label"
                className="text-[10.5px] font-mono text-[var(--velum-accent)]"
              >
                {providerLabel}
              </span>
            </div>
            <p className="text-xs text-[var(--velum-ink-secondary)]">{proposal.summary}</p>
            {proposal.proposedElements && proposal.proposedElements.length > 0 && (
              <div className="space-y-1 max-h-36 overflow-y-auto velum-thin-scroll">
                {proposal.proposedElements.map((el) => (
                  <div
                    key={el.id}
                    className="px-2.5 py-1.5 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink)]"
                  >
                    <span className="font-semibold uppercase text-[10px] text-[var(--velum-ink-muted)] mr-1.5">
                      {el.shapeVariant || el.type}
                    </span>
                    {(el.text || el.frameName || 'Canvas item').split('\n')[0]}
                  </div>
                ))}
              </div>
            )}
            {proposal.patchedTexts && proposal.patchedTexts.length > 0 && (
              <div className="space-y-1 max-h-36 overflow-y-auto velum-thin-scroll">
                {proposal.patchedTexts.map((p) => (
                  <div
                    key={p.id}
                    className="px-2.5 py-1.5 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11.5px]"
                  >
                    <div className="line-through text-[var(--velum-ink-muted)]">{p.before}</div>
                    <div className="font-medium text-[var(--velum-ink)]">{p.after}</div>
                  </div>
                ))}
              </div>
            )}
            {proposal.insightText && (
              <pre className="whitespace-pre-wrap text-[11.5px] font-sans text-[var(--velum-ink)] bg-[var(--velum-surface)] p-2.5 rounded-[8px] border border-[var(--velum-border)]">
                {proposal.insightText}
              </pre>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            data-testid="workshop-ai-discard-btn"
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)] text-xs font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
          >
            Discard
          </button>
          {proposal && proposal.mode !== 'read-only-insight' && (
            <button
              type="button"
              data-testid="workshop-ai-apply-btn"
              onClick={onApply}
              className="px-4 py-2 rounded-[10px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-xs font-semibold cursor-pointer"
            >
              Apply to Board
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
