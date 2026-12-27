import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  Loader2,
  MessageSquare,
  Send,
  XCircle,
} from 'lucide-react';
import type {
  ArchProposalRecord,
  ArchReviewRun,
  ArchThreadRecord,
  ArchTrustSettings,
} from '../../../types/schemaGovernance';
import { evaluateApprovalQuorum } from '../../../utils/schemaGovernanceEngine';

interface SchemaApprovalsViewProps {
  proposals: ArchProposalRecord[];
  activeProposal: ArchProposalRecord | null;
  activeProposalRuns: ArchReviewRun[];
  threads: ArchThreadRecord[];
  trustSettings: ArchTrustSettings;
  actorName: string;
  onSelectProposal: (id: string) => void;
  onRecordDecision: (
    proposalId: string,
    reviewerName: string,
    role: string,
    decision: 'approved' | 'changes_requested',
    note?: string
  ) => Promise<void>;
  onMergeProposal: (proposalId: string) => Promise<void>;
  onCreateThread: (input: {
    proposalId: string | null;
    anchorLabel: string;
    body: string;
  }) => Promise<void>;
  onReplyThread: (threadId: string, body: string) => Promise<void>;
  onToggleResolveThread: (threadId: string) => Promise<void>;
  busyAction: string | null;
}

export const SchemaApprovalsView: React.FC<SchemaApprovalsViewProps> = ({
  proposals,
  activeProposal,
  activeProposalRuns,
  threads,
  trustSettings,
  actorName,
  onSelectProposal,
  onRecordDecision,
  onMergeProposal,
  onCreateThread,
  onReplyThread,
  onToggleResolveThread,
  busyAction,
}) => {
  const [commentText, setCommentText] = useState('');
  const [replyDraftById, setReplyDraftById] = useState<Record<string, string>>({});

  const latestRun = activeProposalRuns[0] || null;
  const quorum = useMemo(
    () =>
      activeProposal
        ? evaluateApprovalQuorum(activeProposal, latestRun, {
            blockOnMustFix: trustSettings.blockMergeOnMustFix,
            requireQuorum: trustSettings.requireQuorumBeforeMerge,
          })
        : null,
    [activeProposal, latestRun, trustSettings]
  );

  const proposalThreads = useMemo(
    () =>
      activeProposal
        ? threads.filter((t) => t.proposalId === activeProposal.id || t.proposalId === null)
        : threads,
    [threads, activeProposal]
  );

  const handlePostThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    await onCreateThread({
      proposalId: activeProposal?.id ?? null,
      anchorLabel: activeProposal ? `on proposal ${activeProposal.title}` : 'on review',
      body: commentText.trim(),
    });
    setCommentText('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      {/* Header matching Schema Dashboard #16 */}
      <div className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            Approvals
          </h1>
          {proposals.length > 0 && (
            <select
              aria-label="Select proposal for approval"
              value={activeProposal?.id || ''}
              onChange={(e) => onSelectProposal(e.target.value)}
              className="h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] max-w-[260px]"
            >
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {activeProposal && quorum && (
          <button
            type="button"
            data-testid="approvals-merge-btn"
            disabled={!quorum.canMerge || busyAction === 'merge-proposal'}
            onClick={() => void onMergeProposal(activeProposal.id)}
            className="h-8 px-3.5 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {busyAction === 'merge-proposal' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <GitMerge className="w-3.5 h-3.5" />
            )}
            Merge to Models
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto p-5">
        {!activeProposal ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <CheckCircle2 className="w-7 h-7 text-[var(--text-subtle)] mb-2" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              No proposals awaiting sign-off
            </h2>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)] max-w-md">
              Create or draft a proposal in the Proposals view. Named reviewer approvals and threaded discussions appear here.
            </p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {/* Decision Summary Card */}
            <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {activeProposal.title}
                    </h2>
                    <span className="px-2 py-0.5 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] text-[10.5px] font-semibold uppercase text-[var(--text-variant)]">
                      {activeProposal.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                    {activeProposal.summary}
                  </p>
                </div>

                {activeProposal.status !== 'merged' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="approvals-approve-btn"
                      onClick={() =>
                        void onRecordDecision(
                          activeProposal.id,
                          actorName,
                          'Architect',
                          'approved'
                        )
                      }
                      className="h-8 px-3 rounded-[var(--radius-md)] border border-[var(--accent-green)]/50 bg-[var(--accent-green-soft)] text-[var(--accent-green)] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onRecordDecision(
                          activeProposal.id,
                          actorName,
                          'Architect',
                          'changes_requested'
                        )
                      }
                      className="h-8 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] text-[var(--text-variant)] hover:text-[var(--accent-red)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Request changes
                    </button>
                  </div>
                )}
              </div>

              {/* Reviewers */}
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-semibold text-[var(--text-variant)]">Reviewers</span>
                  {quorum && (
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {quorum.approvedCount}/{quorum.requiredCount} required approvals
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeProposal.reviewerDecisions.map((r) => (
                    <div
                      key={r.reviewerName}
                      className="px-2.5 py-1 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[12px] inline-flex items-center gap-1.5"
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          r.decision === 'approved'
                            ? 'bg-[var(--accent-green)]'
                            : r.decision === 'changes_requested'
                            ? 'bg-[var(--accent-red)]'
                            : 'bg-[var(--border-strong)]'
                        }`}
                      />
                      <span className="font-medium">{r.reviewerName}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {r.decision.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gate Status */}
              {quorum && !quorum.canMerge && activeProposal.status !== 'merged' && (
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] flex items-start gap-2 text-[12px]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Merge gate blocked</div>
                    <p className="text-[11.5px] opacity-90">{quorum.reasons.join(' ')}</p>
                  </div>
                </div>
              )}
            </section>

            {/* Threaded Discussions */}
            <section className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold">
                  <MessageSquare className="w-4 h-4 text-[var(--text-muted)]" />
                  Discussion ({proposalThreads.length})
                </div>
              </div>

              <div className="divide-y divide-[var(--border-hairline)]">
                {proposalThreads.length === 0 ? (
                  <div className="p-6 text-center text-[12px] text-[var(--text-muted)]">
                    No comments yet. Decisions and discussions stay pinned to the record.
                  </div>
                ) : (
                  proposalThreads.map((t) => (
                    <div key={t.id} className="p-4 space-y-2 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {t.authorName}
                          </span>
                          <span className="text-[11px] text-[var(--text-subtle)] font-mono truncate">
                            {t.anchorLabel}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onToggleResolveThread(t.id)}
                          className="text-[11px] font-medium text-[var(--accent-blue)] hover:underline cursor-pointer shrink-0"
                        >
                          {t.resolved ? 'Reopen' : 'Resolve'}
                        </button>
                      </div>
                      <p
                        className={`leading-relaxed ${
                          t.resolved
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-variant)]'
                        }`}
                      >
                        {t.body}
                      </p>

                      {t.replies.length > 0 && (
                        <div className="pl-4 border-l-2 border-[var(--border-hairline)] space-y-2 pt-1">
                          {t.replies.map((rep) => (
                            <div key={rep.id} className="space-y-0.5">
                              <span className="font-semibold text-[var(--text-primary)]">
                                {rep.authorName}
                              </span>
                              <p className="text-[var(--text-variant)]">{rep.body}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Reply..."
                          value={replyDraftById[t.id] || ''}
                          onChange={(e) =>
                            setReplyDraftById((prev) => ({ ...prev, [t.id]: e.target.value }))
                          }
                          className="flex-1 h-7 px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[11.5px]"
                        />
                        <button
                          type="button"
                          disabled={!replyDraftById[t.id]?.trim()}
                          onClick={async () => {
                            const txt = replyDraftById[t.id] || '';
                            setReplyDraftById((prev) => ({ ...prev, [t.id]: '' }));
                            await onReplyThread(t.id, txt);
                          }}
                          className="h-7 px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[11px] font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handlePostThread}
                className="p-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Leave a comment or approval note..."
                  className="flex-1 h-8 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="h-8 px-3.5 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5" />
                  Post
                </button>
              </form>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
