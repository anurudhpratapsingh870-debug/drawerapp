import React, { useEffect, useMemo, useState } from 'react';
import {
  ArchitectureReviewState,
  ExcalidrawElement,
} from '../../types/excalidraw';
import {
  ArchitectureRuleCheck,
  evaluateArchitectureRules,
} from '../../utils/architectGovernanceEngine';
import {
  IconCheck,
  IconCheckCircle,
  IconDownload,
  IconFlowGraph,
  IconShield,
} from '../icons/VelumIcons';
import { EmptyState } from '../ui/EmptyState';

interface ArchitectReviewsViewProps {
  elements: ExcalidrawElement[];
  reviewState?: ArchitectureReviewState;
  reviewerDefaultName: string;
  onUpdateReviewState: (next: ArchitectureReviewState) => void;
  onJumpToMap: (elementId: string) => void;
  onAutoInsertLegend: () => void;
}

const REVIEW_STATUS_META: Record<
  ArchitectureReviewState['status'],
  { label: string; toneClass: string }
> = {
  draft: { label: 'Draft RFC', toneClass: 'text-[var(--velum-ink-secondary)]' },
  in_review: { label: 'In Review', toneClass: 'text-amber-600 dark:text-amber-400' },
  approved: { label: 'Approved', toneClass: 'text-emerald-600 dark:text-emerald-400' },
  changes_requested: { label: 'Changes Requested', toneClass: 'text-rose-600 dark:text-rose-400' },
};

function ruleStatusLabel(status: ArchitectureRuleCheck['status']): {
  label: string;
  className: string;
} {
  if (status === 'pass') {
    return {
      label: 'PASS',
      className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    };
  }
  if (status === 'fail') {
    return {
      label: 'FAIL',
      className: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
    };
  }
  return {
    label: 'WARN',
    className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
  };
}

export function ArchitectReviewsView({
  elements,
  reviewState,
  reviewerDefaultName,
  onUpdateReviewState,
  onJumpToMap,
  onAutoInsertLegend,
}: ArchitectReviewsViewProps) {
  const rules = useMemo(() => evaluateArchitectureRules(elements), [elements]);

  const currentReview: ArchitectureReviewState = reviewState ?? {
    status: 'draft',
    reviewers: [],
    notes: '',
  };

  const [reviewerName, setReviewerName] = useState(reviewerDefaultName || 'Principal Architect');
  const [notesDraft, setNotesDraft] = useState(currentReview.notes || '');
  const [ruleFilter, setRuleFilter] = useState<'all' | 'open' | 'pass'>('all');

  useEffect(() => {
    setNotesDraft(reviewState?.notes || '');
  }, [reviewState?.notes]);

  const filteredRules = useMemo(() => {
    if (ruleFilter === 'open') return rules.filter((r) => r.status !== 'pass');
    if (ruleFilter === 'pass') return rules.filter((r) => r.status === 'pass');
    return rules;
  }, [rules, ruleFilter]);

  const handleExportReport = () => {
    const lines = [
      '# Architecture Design Review Report',
      `_Status: ${REVIEW_STATUS_META[currentReview.status].label} · Readiness: ${readinessPct}%_`,
      '',
      '## Automated Governance Rules',
      ...rules.map((r) => `- **[${r.status.toUpperCase()}]** (${r.category}) ${r.title}: ${r.detail}`),
      '',
      '## Review Notes',
      notesDraft.trim() || '_No review notes recorded._',
      '',
      ...(currentReview.reviewers.length > 0
        ? [
            '## Sign-Off History',
            ...currentReview.reviewers.map(
              (rev) => `- **${rev.name}**: ${rev.decision} (${rev.updatedAt})`
            ),
          ]
        : []),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'architecture-review-report.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const passCount = rules.filter((r) => r.status === 'pass').length;
  const warnCount = rules.filter((r) => r.status === 'warn').length;
  const failCount = rules.filter((r) => r.status === 'fail').length;
  const readinessPct = Math.round((passCount / Math.max(1, rules.length)) * 100);

  const elementNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const el of elements) {
      map.set(
        el.id,
        (el.text || el.name || el.shapeVariant || el.type).split('\n')[0].trim().slice(0, 26)
      );
    }
    return map;
  }, [elements]);

  const commitReviewDecision = (
    status: ArchitectureReviewState['status'],
    decision?: 'pending' | 'approved' | 'changes_requested'
  ) => {
    const cleanReviewer = reviewerName.trim() || 'Principal Architect';
    const nextReviewers = decision
      ? [
          {
            name: cleanReviewer,
            decision,
            updatedAt: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
          ...currentReview.reviewers.filter((r) => r.name !== cleanReviewer),
        ]
      : currentReview.reviewers;

    onUpdateReviewState({
      status,
      reviewers: nextReviewers,
      notes: notesDraft.trim() || undefined,
    });
  };

  const statusMeta = REVIEW_STATUS_META[currentReview.status];

  return (
    <div
      data-testid="architect-reviews-view"
      className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas)] text-[var(--velum-ink)]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN (8 cols): Automated Governance Rules */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--velum-border)] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                <IconShield className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
                <span>Automated Governance &amp; Readiness</span>
              </div>
              <h2 className="text-[20px] font-bold tracking-[-0.02em]">
                Architecture Rules &amp; Design Review
              </h2>
            </div>

            <div className="flex items-center gap-4 font-mono-tabular text-[12px] shrink-0">
              <span>
                <strong className="text-[16px] text-[var(--velum-ink)]">{readinessPct}%</strong>{' '}
                <span className="text-[var(--velum-ink-muted)]">Readiness</span>
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {passCount} Pass
              </span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                {warnCount} Warn
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                {failCount} Fail
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-[7px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              {(
                [
                  { id: 'all', label: `All (${rules.length})` },
                  { id: 'open', label: `Needs Attention (${warnCount + failCount})` },
                  { id: 'pass', label: `Passing (${passCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`review-rule-filter-${tab.id}`}
                  onClick={() => setRuleFilter(tab.id)}
                  className={`h-6.5 px-2.5 rounded-[5px] text-[11px] font-semibold cursor-pointer transition-colors ${
                    ruleFilter === tab.id
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="review-export-report-btn"
              onClick={handleExportReport}
              className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export Report</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {filteredRules.length === 0 ? (
              <EmptyState
                compact
                title={ruleFilter === 'open' ? 'All governance checks passing' : 'No rules in this view'}
                description={
                  ruleFilter === 'open'
                    ? 'Every automated architecture check passed with zero open warnings or failures.'
                    : 'Switch back to All rules to inspect the complete governance checklist.'
                }
                actionLabel="Show All Rules"
                onAction={() => setRuleFilter('all')}
              />
            ) : filteredRules.map((rule) => {
              const badge = ruleStatusLabel(rule.status);
              return (
                <div
                  key={rule.id}
                  data-testid={`architect-rule-${rule.id}`}
                  className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-mono uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                          {rule.category}
                        </span>
                      </div>
                      <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)] pt-0.5">
                        {rule.title}
                      </h3>
                    </div>

                    {rule.id === 'rule_legend' && rule.status !== 'pass' && (
                      <button
                        type="button"
                        data-testid="architect-add-legend-fix-btn"
                        onClick={onAutoInsertLegend}
                        className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
                      >
                        Add Diagram Legend
                      </button>
                    )}
                  </div>

                  <p className="text-[12px] text-[var(--velum-ink-secondary)]">
                    {rule.detail}
                  </p>

                  {rule.affectedElementIds.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1.5 pt-1">
                      <span className="text-[11px] text-[var(--velum-ink-muted)]">
                        Components:
                      </span>
                      {rule.affectedElementIds.slice(0, 6).map((elId) => (
                        <button
                          key={elId}
                          type="button"
                          onClick={() => onJumpToMap(elId)}
                          className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]/50 text-[11px] font-medium text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <IconFlowGraph className="w-3 h-3 text-[var(--velum-accent)]" />
                          <span>{elementNameById.get(elId) || elId}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Formal Design Review Sign-Off */}
        <aside
          data-testid="architect-review-signoff"
          className="lg:col-span-4 space-y-4"
        >
          <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-3">
              <div className="flex items-center gap-2 text-[12px] font-semibold">
                <IconCheckCircle className="w-4 h-4 text-[var(--velum-accent)]" />
                <span>Design Review Sign-Off</span>
              </div>
              <span
                data-testid="architect-review-status-label"
                className={`font-mono text-[11px] font-bold ${statusMeta.toneClass}`}
              >
                {statusMeta.label}
              </span>
            </div>

            <label htmlFor="architect-reviewer-name" className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                Reviewer
              </span>
              <input
                id="architect-reviewer-name"
                type="text"
                aria-label="Reviewer name"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
              />
            </label>

            <label htmlFor="architect-review-notes" className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                Review Notes &amp; Conditions
              </span>
              <textarea
                id="architect-review-notes"
                rows={4}
                aria-label="Review notes and conditions"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Document threat-model notes, capacity targets, or required changes..."
                className="w-full p-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] resize-none focus:outline-none focus:border-[var(--velum-accent)]"
              />
            </label>

            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                data-testid="architect-review-approve-btn"
                onClick={() => commitReviewDecision('approved', 'approved')}
                className="w-full h-8 rounded-[8px] bg-[var(--bg-inverse)] hover:opacity-90 text-[var(--text-on-inverse)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <IconCheck className="w-3.5 h-3.5" />
                <span>Approve Architecture</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="architect-review-inreview-btn"
                  onClick={() => commitReviewDecision('in_review', 'pending')}
                  className="h-8 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium cursor-pointer"
                >
                  Mark In Review
                </button>
                <button
                  type="button"
                  data-testid="architect-review-changes-btn"
                  onClick={() =>
                    commitReviewDecision('changes_requested', 'changes_requested')
                  }
                  className="h-8 rounded-[8px] border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11.5px] font-medium cursor-pointer"
                >
                  Request Changes
                </button>
              </div>
            </div>

            {currentReview.reviewers.length > 0 && (
              <div className="pt-3 border-t border-[var(--velum-border)] space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Sign-Off History
                </div>
                <div className="space-y-1.5">
                  {currentReview.reviewers.map((rev) => (
                    <div
                      key={rev.name}
                      className="flex items-center justify-between text-[11.5px] py-1 border-b border-[var(--velum-border)]/60 last:border-b-0"
                    >
                      <span className="font-medium text-[var(--velum-ink)] truncate">
                        {rev.name}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--velum-ink-secondary)] shrink-0">
                        {rev.decision} · {rev.updatedAt}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
