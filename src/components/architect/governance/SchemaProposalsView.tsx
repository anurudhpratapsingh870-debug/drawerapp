import React, { useMemo, useState } from 'react';
import {
  FileDiff,
  Loader2,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ArchModelRecord,
  ArchProposalRecord,
  ArchReviewFinding,
} from '../../../types/schemaGovernance';

interface SchemaProposalsViewProps {
  proposals: ArchProposalRecord[];
  activeProposal: ArchProposalRecord | null;
  findings: ArchReviewFinding[];
  onSelectProposal: (id: string) => void;
  onCreateProposal: () => Promise<ArchProposalRecord>;
  onUpdateProposal: (id: string, patch: Partial<ArchProposalRecord>) => Promise<void>;
  onDraftWithAi: (prompt: string) => Promise<ArchProposalRecord>;
  onInspectModel: (key: string) => void;
  onRunReview: (proposalId: string) => Promise<void>;
  busyAction: string | null;
}

const CHANGE_BADGE: Record<'added' | 'modified' | 'removed', string> = {
  added: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  modified: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
  removed: 'bg-[var(--accent-red)]/12 text-[var(--accent-red)]',
};

export const SchemaProposalsView: React.FC<SchemaProposalsViewProps> = ({
  proposals,
  activeProposal,
  findings,
  onSelectProposal,
  onCreateProposal,
  onUpdateProposal,
  onDraftWithAi,
  onInspectModel,
  onRunReview,
  busyAction,
}) => {
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  const bomByKey = useMemo(() => {
    const map = new Map<string, 'added' | 'modified' | 'removed'>();
    if (!activeProposal) return map;
    for (const item of activeProposal.bomDelta) {
      map.set(item.modelKey, item.change);
    }
    return map;
  }, [activeProposal]);

  const findingByKey = useMemo(() => {
    const map = new Map<string, ArchReviewFinding>();
    for (const f of findings) {
      for (const k of f.affectedModelKeys) {
        if (!map.has(k) || f.severity === 'must_fix') map.set(k, f);
      }
    }
    return map;
  }, [findings]);

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    try {
      await onDraftWithAi(aiPrompt.trim());
      setAiPrompt('');
      setShowAiModal(false);
    } catch {
      // Surfaced via parent error banner
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      {/* Header matching Schema Dashboard #16 */}
      <div className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-center gap-3">
          <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            Proposals
          </h1>
          {proposals.length > 0 && (
            <select
              aria-label="Select active proposal"
              value={activeProposal?.id || ''}
              onChange={(e) => onSelectProposal(e.target.value)}
              className="h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] max-w-[260px]"
            >
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.status.replace(/_/g, ' ')})
                </option>
              ))}
            </select>
          )}
          {activeProposal && (
            <span className="px-2 py-0.5 rounded-[6px] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-variant)]">
              {activeProposal.status.replace(/_/g, ' ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeProposal && (
            <button
              type="button"
              onClick={() => void onRunReview(activeProposal.id)}
              disabled={busyAction === 'run-review'}
              className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'run-review' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Send to review
            </button>
          )}
          <button
            type="button"
            data-testid="proposals-draft-ai-btn"
            onClick={() => setShowAiModal(true)}
            className="h-8 px-3 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Draft with AI
          </button>
          <button
            type="button"
            title="New blank proposal"
            onClick={() => void onCreateProposal()}
            aria-label="Create blank proposal"
            className="h-8 w-8 shrink-0 rounded-[var(--radius-md)] calque-btn-secondary inline-flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* Empty State */}
      {!activeProposal ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <FileDiff className="w-7 h-7 text-[var(--accent-blue)] mb-3" />
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Design target-state proposals
          </h2>
          <p className="mt-1 text-[12.5px] text-[var(--text-muted)] max-w-md">
            Draft an architecture plan, target map, and diff-aware bill of materials together — derived from your current Models and active Rules.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowAiModal(true)}
              className="h-9 px-4 rounded-[var(--radius-md)] calque-btn-primary text-[12.5px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Draft proposal with AI
            </button>
            <button
              type="button"
              onClick={() => void onCreateProposal()}
              className="h-9 px-3.5 rounded-[var(--radius-md)] calque-btn-secondary text-[12.5px] font-medium cursor-pointer"
            >
              New blank draft
            </button>
          </div>
        </div>
      ) : (
        /* Iconic 3-Pane Eraser Proposal Workspace */
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)] overflow-auto lg:overflow-hidden">
          {/* Pane 1: Architecture Plan Document */}
          <section className="lg:col-span-4 flex flex-col min-h-[280px] lg:min-h-0 bg-[var(--bg-surface)]">
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-[var(--text-primary)]">Architecture plan</span>
              <span className="text-[var(--text-subtle)]">Document</span>
            </div>
            <div className="p-4 flex-1 flex flex-col gap-3 overflow-y-auto">
              <input
                type="text"
                aria-label="Proposal title"
                value={activeProposal.title}
                onChange={(e) =>
                  void onUpdateProposal(activeProposal.id, { title: e.target.value })
                }
                className="w-full text-[15px] font-semibold tracking-tight bg-transparent text-[var(--text-primary)] border-b border-transparent focus:border-[var(--border-default)] pb-1 focus:outline-none"
              />

              {activeProposal.appliedRuleCodes.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                    Rules applied
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeProposal.appliedRuleCodes.map((code) => (
                      <span
                        key={code}
                        className="px-1.5 py-0.5 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] font-mono text-[10.5px] font-medium text-[var(--text-variant)]"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <textarea
                aria-label="Proposal Markdown plan"
                value={activeProposal.planMarkdown}
                onChange={(e) =>
                  void onUpdateProposal(activeProposal.id, { planMarkdown: e.target.value })
                }
                className="flex-1 min-h-[220px] w-full p-2.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[12px] font-mono leading-relaxed text-[var(--text-variant)] focus:outline-none focus:border-[var(--accent-blue)] resize-none"
              />
            </div>
          </section>

          {/* Pane 2: Target Architecture Map */}
          <section className="lg:col-span-5 flex flex-col min-h-[280px] lg:min-h-0 bg-[var(--bg-page)]">
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-[var(--text-primary)]">Target architecture map</span>
              <span className="text-[var(--text-subtle)] tabular-nums">
                {activeProposal.targetModels.length} node{activeProposal.targetModels.length === 1 ? '' : 's'}
              </span>
            </div>
            <div
              className="flex-1 overflow-auto p-4"
              style={{
                backgroundImage: 'radial-gradient(var(--bg-canvas-dot) 0.9px, transparent 0.9px)',
                backgroundSize: '18px 18px',
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeProposal.targetModels.map((m: ArchModelRecord) => {
                  const delta = bomByKey.get(m.key);
                  const finding = findingByKey.get(m.key);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => onInspectModel(m.key)}
                      className={`p-3 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] text-left transition-all cursor-pointer ${
                        delta === 'added'
                          ? 'border-[var(--accent-blue)] ring-1 ring-[var(--accent-blue-soft)]'
                          : delta === 'modified'
                          ? 'border-[var(--accent-amber)]/70'
                          : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                          {m.name}
                        </span>
                        {delta && (
                          <span
                            className={`px-1.5 py-0.5 rounded-[var(--radius-xs)] text-[9.5px] font-semibold uppercase shrink-0 ${CHANGE_BADGE[delta]}`}
                          >
                            {delta === 'added' ? 'New' : delta === 'modified' ? 'Changed' : 'Removed'}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-mono">
                        <span className="truncate">{m.database || m.runtime || m.kind}</span>
                        <span className="shrink-0 capitalize">{m.subnetTier}</span>
                      </div>
                      {finding && (
                        <div
                          className={`mt-1.5 inline-flex items-center gap-1 text-[10px] font-mono font-semibold ${
                            finding.severity === 'must_fix'
                              ? 'text-[var(--accent-red)]'
                              : 'text-[var(--accent-amber)]'
                          }`}
                        >
                          <ShieldAlert className="w-3 h-3" />
                          {finding.ruleCode}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Pane 3: Diff-Aware Bill of Materials */}
          <section className="lg:col-span-3 flex flex-col min-h-[240px] lg:min-h-0 bg-[var(--bg-surface)]">
            <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-[var(--text-primary)]">Bill of materials</span>
              <span className="text-[var(--text-subtle)] tabular-nums">
                {activeProposal.bomDelta.length} change{activeProposal.bomDelta.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
              {activeProposal.bomDelta.length === 0 ? (
                <div className="p-6 text-center text-[12px] text-[var(--text-muted)]">
                  No delta against baseline Models yet. Use &ldquo;Draft with AI&rdquo; or edit target records.
                </div>
              ) : (
                activeProposal.bomDelta.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onInspectModel(item.modelKey)}
                    className="w-full px-4 py-2.5 flex items-start justify-between gap-2 text-left hover:bg-[var(--bg-subtle)]/60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                        {item.name}
                      </div>
                      <div className="text-[10.5px] font-mono text-[var(--text-muted)] truncate">
                        {item.resourceType}
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-[var(--text-subtle)] line-clamp-1">
                        {item.detail}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded-[var(--radius-xs)] text-[10px] font-semibold uppercase shrink-0 ${
                        CHANGE_BADGE[item.change]
                      }`}
                    >
                      {item.change === 'added' ? 'New' : item.change === 'modified' ? 'Changed' : 'Removed'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* AI Proposal Drafter Modal */}
      {showAiModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Draft proposal with AI"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
        >
          <div className="er-pop-in w-full max-w-lg rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)]">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent-blue)]" />
                <h2 className="text-[14px] font-semibold">Draft Proposal with AI</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                aria-label="Close dialog"
                className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAiSubmit} className="p-5 space-y-3 text-[12px]">
              <p className="text-[var(--text-muted)] leading-relaxed">
                Describe the target-state change. The agent grounds the plan, target map, and BOM delta in your live Models and active Rules.
              </p>
              <textarea
                rows={4}
                required
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Add instant payouts with a payouts-api service, async payouts-queue with DLQ, worker pool, isolated PostgreSQL ledger replica, and Key Vault."
                className="w-full p-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] resize-y focus:outline-none focus:border-[var(--accent-blue)]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  className="h-8 px-3 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!aiPrompt.trim() || busyAction === 'ai-proposal'}
                  className="h-8 px-4 rounded-[var(--radius-md)] calque-btn-primary font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'ai-proposal' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Generate 3-pane draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
