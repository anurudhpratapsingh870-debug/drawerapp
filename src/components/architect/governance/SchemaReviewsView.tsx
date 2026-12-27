import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type {
  ArchProposalRecord,
  ArchReviewCategorySummary,
  ArchReviewFinding,
  ArchReviewRun,
} from '../../../types/schemaGovernance';
import { computeRunToRunDiff } from '../../../utils/schemaGovernanceEngine';

interface SchemaReviewsViewProps {
  activeProposal: ArchProposalRecord | null;
  runs: ArchReviewRun[];
  liveFindings: ArchReviewFinding[];
  liveCategorySummary: ArchReviewCategorySummary[];
  onRunReview: (proposalId?: string, includeAi?: boolean) => Promise<void>;
  onInspectModel: (key: string) => void;
  busyAction: string | null;
}

export const SchemaReviewsView: React.FC<SchemaReviewsViewProps> = ({
  activeProposal,
  runs,
  liveFindings,
  liveCategorySummary,
  onRunReview,
  onInspectModel,
  busyAction,
}) => {
  const latestRun = runs[0] || null;
  const previousRun = runs[1] || null;
  const activeSummary = latestRun ? latestRun.categorySummary : liveCategorySummary;
  const activeFindings = latestRun ? latestRun.findings : liveFindings;

  const runDiff = useMemo(
    () => (latestRun ? computeRunToRunDiff(previousRun, latestRun) : null),
    [previousRun, latestRun]
  );

  const mustFixCount = activeFindings.filter((f) => f.severity === 'must_fix' && !f.resolved).length;
  const optionalCount = activeFindings.filter((f) => f.severity === 'optional' && !f.resolved).length;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      {/* Header matching Schema Dashboard #16 */}
      <div className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            Design Review
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)] tabular-nums">
            {latestRun
              ? `${latestRun.versionLabel} · ${latestRun.commitRef} · ${mustFixCount} must fix · ${optionalCount} optional`
              : `Live baseline check · ${mustFixCount} must fix · ${optionalCount} optional`}
            {activeProposal ? ` · on "${activeProposal.title}"` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onRunReview(activeProposal?.id, false)}
            disabled={busyAction === 'run-review'}
            className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            Programmatic only
          </button>
          <button
            type="button"
            data-testid="reviews-rerun-btn"
            onClick={() => void onRunReview(activeProposal?.id, true)}
            disabled={busyAction === 'run-review'}
            className="h-8 px-3.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {busyAction === 'run-review' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Re-run review
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6 bg-[var(--bg-surface)]">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* 8-Category Eraser Matrix Card */}
          <section className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold">
                <ShieldAlert className="w-4 h-4 text-[var(--accent-blue)]" />
                8-Category Review Matrix
              </div>
              <div className="flex items-center gap-4 text-[12px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-green)]" />
                  Programmatic check
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-blue)]" />
                  AI check
                </span>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {activeSummary.map((row) => {
                const rowFindings = activeFindings.filter((f) => f.category === row.category && !f.resolved);
                const topFinding = rowFindings[0];
                return (
                  <div
                    key={row.category}
                    className="px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-[12.5px]"
                  >
                    <div className="min-w-[180px] font-medium text-[var(--text-primary)]">
                      {row.label}
                    </div>

                    <div className="flex-1 min-w-0 flex items-center gap-2 text-[12px]">
                      {rowFindings.length === 0 ? (
                        <span className="text-[var(--text-subtle)]">No findings</span>
                      ) : (
                        <>
                          <span
                            className={`px-1.5 py-0.5 rounded-[var(--radius-xs)] text-[10px] font-semibold uppercase shrink-0 ${
                              topFinding.severity === 'must_fix'
                                ? 'bg-[var(--accent-red)]/12 text-[var(--accent-red)]'
                                : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                            }`}
                          >
                            {topFinding.severity === 'must_fix' ? 'Must fix' : 'Optional'}
                          </span>
                          <span className="truncate text-[var(--text-variant)]">
                            {topFinding.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] font-mono text-[10.5px] font-semibold text-[var(--text-primary)] shrink-0">
                            {topFinding.ruleCode}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        title="Programmatic rule check executed"
                        className={`w-2 h-2 rounded-full ${
                          row.programmaticRan ? 'bg-[var(--accent-green)]' : 'bg-[var(--border-default)]'
                        }`}
                      />
                      <span
                        title={row.aiRan ? 'AI review check executed' : 'AI review not yet run'}
                        className={`w-2 h-2 rounded-full ${
                          row.aiRan ? 'bg-[var(--accent-blue)]' : 'bg-[var(--border-default)]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Run-to-run diff */}
          {runDiff && previousRun && (
            <div className="px-4 py-3 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex flex-wrap items-center gap-4 text-[12px] tabular-nums">
              <span className="font-semibold text-[var(--text-primary)]">
                Diff {previousRun.versionLabel} → {latestRun?.versionLabel}
              </span>
              <span className="text-[var(--accent-green)] font-medium">
                {runDiff.resolved.length} resolved
              </span>
              <span className="text-[var(--accent-red)] font-medium">
                {runDiff.added.length} new
              </span>
              <span className="text-[var(--text-muted)]">
                {runDiff.persisting.length} persisting
              </span>
            </div>
          )}

          {/* Detailed Findings List */}
          <section className="space-y-2.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              Detailed findings ({activeFindings.length})
            </h2>
            {activeFindings.length === 0 ? (
              <div className="p-8 rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center">
                <CheckCircle2 className="w-6 h-6 text-[var(--accent-green)] mx-auto mb-2" />
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  All checks are clean
                </div>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                  Run the AI Review Agent to perform deeper contextual review across all 8 categories.
                </p>
              </div>
            ) : (
              activeFindings.map((f) => (
                <article
                  key={f.id}
                  className="p-4 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] font-mono text-[11px] font-semibold">
                        {f.ruleCode}
                      </span>
                      <span
                        className={`text-[10.5px] font-semibold uppercase ${
                          f.severity === 'must_fix'
                            ? 'text-[var(--accent-red)]'
                            : 'text-[var(--accent-amber)]'
                        }`}
                      >
                        {f.severity === 'must_fix' ? 'Must fix' : 'Optional'}
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {f.title}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          f.checkMode === 'ai' ? 'bg-[var(--accent-blue)]' : 'bg-[var(--accent-green)]'
                        }`}
                      />
                      {f.checkMode === 'ai' ? 'AI' : 'Programmatic'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--text-variant)] leading-relaxed">{f.detail}</p>
                  <p className="text-[11.5px] text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">Suggested fix:</span>{' '}
                    {f.suggestedFix}
                  </p>
                  {f.affectedModelKeys.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {f.affectedModelKeys.map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onInspectModel(key)}
                          className="px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-page)] hover:border-[var(--accent-blue)] font-mono text-[11px] cursor-pointer"
                        >
                          {key}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
