import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DeckApprovalState,
  DeckPinnedComment,
  DeckSlide,
} from '../../utils/deckEngine';
import { Button, EmptyState } from '@/src/components/ui';

export interface DeckCommentsDrawerProps {
  open: boolean;
  onClose: () => void;
  slides: DeckSlide[];
  activeSlideId: string;
  comments: DeckPinnedComment[];
  commentPinMode: boolean;
  activeCommentId: string | null;
  currentUserName: string;
  approval?: DeckApprovalState;
  onTogglePinMode: () => void;
  onSelectComment: (comment: DeckPinnedComment) => void;
  onAddComment: (payload: {
    slideId: string;
    xPct: number;
    yPct: number;
    text: string;
    assignee?: string;
    mentions?: string[];
  }) => void;
  onReplyComment: (commentId: string, text: string) => void;
  onToggleResolve: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onChangeApproval: (status: DeckApprovalState['status'], note?: string) => void;
}

const APPROVAL_META: Record<
  DeckApprovalState['status'],
  { label: string; toneClass: string }
> = {
  draft: {
    label: 'Draft',
    toneClass: 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]',
  },
  in_review: {
    label: 'In review',
    toneClass: 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]',
  },
  approved: {
    label: 'Approved',
    toneClass: 'bg-[var(--velum-success)]/15 text-[var(--velum-success)]',
  },
  needs_changes: {
    label: 'Needs changes',
    toneClass: 'bg-[var(--velum-warning)]/15 text-[var(--velum-warning)]',
  },
};

function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9._-]{2,32})/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1))));
}

export function DeckCommentsDrawer({
  open,
  onClose,
  slides,
  activeSlideId,
  comments,
  commentPinMode,
  activeCommentId,
  currentUserName,
  approval,
  onTogglePinMode,
  onSelectComment,
  onAddComment,
  onReplyComment,
  onToggleResolve,
  onDeleteComment,
  onChangeApproval,
}: DeckCommentsDrawerProps) {
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [scope, setScope] = useState<'slide' | 'deck'>('deck');
  const [draftText, setDraftText] = useState('');
  const [draftAssignee, setDraftAssignee] = useState('');
  const [replyDraftById, setReplyDraftById] = useState<Record<string, string>>({});
  const [approvalOpen, setApprovalOpen] = useState(false);

  const slideIndexById = useMemo(
    () => new Map(slides.map((s, idx) => [s.id, idx + 1])),
    [slides]
  );

  const filtered = useMemo(() => {
    return comments.filter((c) => {
      if (scope === 'slide' && c.slideId !== activeSlideId) return false;
      if (filter === 'open' && c.resolved) return false;
      if (filter === 'resolved' && !c.resolved) return false;
      return true;
    });
  }, [comments, scope, activeSlideId, filter]);

  const openCount = useMemo(() => comments.filter((c) => !c.resolved).length, [comments]);
  const approvalState: DeckApprovalState = approval || { status: 'draft', log: [] };
  const approvalMeta = APPROVAL_META[approvalState.status] || APPROVAL_META.draft;

  if (!open) return null;

  return (
    <aside
      data-testid="deck-comments-drawer"
      aria-label="Comments and approvals"
      className="fixed inset-y-12 right-0 z-[70] w-full max-w-[340px] flex flex-col bg-[var(--velum-surface)] text-[var(--velum-ink)] border-l border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)]"
    >
      {/* Solid header */}
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--velum-surface)]">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-[var(--velum-accent-brand)] shrink-0" />
          <h2 className="text-[13.5px] font-semibold truncate">Comments</h2>
          <span className="px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]">
            {openCount}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant={commentPinMode ? 'primary' : 'secondary'}
            size="xs"
            data-testid="deck-comment-pin-toggle"
            onClick={onTogglePinMode}
            title="Click anywhere on slide to pin a comment"
          >
            <MapPin className="w-3 h-3" />
            <span>{commentPinMode ? 'Click slide…' : 'Pin'}</span>
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments sidebar"
            className="calque-icon-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Approval workflow bar */}
      <div className="px-4 py-2.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="deck-approval-toggle"
            onClick={() => setApprovalOpen((v) => !v)}
            className="flex items-center gap-2 text-[12px] font-medium cursor-pointer min-w-0"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)] shrink-0" />
            <span className="truncate">Review status</span>
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${approvalMeta.toneClass}`}>
              {approvalMeta.label}
            </span>
          </button>
          <select
            aria-label="Approval status"
            data-testid="deck-approval-select"
            value={approvalState.status}
            onChange={(e) => onChangeApproval(e.target.value as DeckApprovalState['status'])}
            className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] cursor-pointer"
          >
            <option value="draft">Draft</option>
            <option value="in_review">In review</option>
            <option value="approved">Approved</option>
            <option value="needs_changes">Needs changes</option>
          </select>
        </div>
        {approvalOpen && (approvalState.log?.length || 0) > 0 && (
          <div className="mt-2 pt-2 border-t border-[var(--velum-border)] space-y-1 max-h-28 overflow-y-auto velum-thin-scroll">
            {(approvalState.log || []).slice(-5).reverse().map((entry, idx) => (
              <div key={`${entry.ts}-${idx}`} className="text-[11px] text-[var(--velum-ink-muted)] flex justify-between gap-2">
                <span className="truncate">
                  <strong className="text-[var(--velum-ink-secondary)]">{entry.actor}</strong> → {entry.status.replace('_', ' ')}
                </span>
                <span className="shrink-0 tabular-nums">
                  {new Date(entry.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="px-4 py-2 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0 text-[11.5px]">
        <div className="inline-flex rounded-[7px] bg-[var(--velum-surface-muted)] p-0.5">
          {(['open', 'resolved', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-2 py-1 rounded-[5px] capitalize font-medium cursor-pointer transition-colors ${
                filter === tab
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-[7px] bg-[var(--velum-surface-muted)] p-0.5">
          {(['deck', 'slide'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScope(sc)}
              className={`px-2 py-1 rounded-[5px] font-medium cursor-pointer transition-colors ${
                scope === sc
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {sc === 'deck' ? 'All pages' : 'Page'}
            </button>
          ))}
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-2.5 bg-[var(--velum-surface)]">
        {filtered.length === 0 ? (
          <EmptyState
            compact
            icon={<MessageSquare className="w-5 h-5" />}
            title={filter === 'resolved' ? 'No resolved comments' : 'No open comments'}
            description="Pin feedback directly on a slide or add a thread below with @mentions."
          />
        ) : (
          filtered.map((comment) => {
            const pageNum = slideIndexById.get(comment.slideId);
            const active = comment.id === activeCommentId;
            const replyDraft = replyDraftById[comment.id] || '';
            return (
              <div
                key={comment.id}
                data-testid={`deck-comment-card-${comment.id}`}
                onClick={() => onSelectComment(comment)}
                className={`rounded-[10px] border p-3 space-y-2 cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]/35'
                    : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[12px] font-semibold text-[var(--velum-ink)] truncate">
                        {comment.author}
                      </span>
                      {pageNum && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] text-[10px] font-medium tabular-nums text-[var(--velum-ink-secondary)]">
                          Page {pageNum}
                        </span>
                      )}
                      {comment.assignee && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--velum-accent-brand-soft)] text-[10px] font-medium text-[var(--velum-accent-brand)]">
                          @{comment.assignee}
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[var(--velum-ink)] leading-snug mt-1 whitespace-pre-wrap break-words">
                      {comment.text}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      title={comment.resolved ? 'Reopen thread' : 'Resolve thread'}
                      aria-label={comment.resolved ? 'Reopen comment' : 'Resolve comment'}
                      onClick={() => onToggleResolve(comment.id)}
                      className={`h-6 w-6 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                        comment.resolved
                          ? 'text-[var(--velum-success)] hover:bg-[var(--velum-surface-muted)]'
                          : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-success)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {comment.resolved ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Delete comment"
                      aria-label="Delete comment"
                      onClick={() => onDeleteComment(comment.id)}
                      className="h-6 w-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {(comment.replies?.length || 0) > 0 && (
                  <div className="pl-2.5 border-l-2 border-[var(--velum-border)] space-y-1.5 pt-1">
                    {(comment.replies || []).map((reply) => (
                      <div key={reply.id} className="text-[11.5px]">
                        <span className="font-semibold text-[var(--velum-ink)]">{reply.author}: </span>
                        <span className="text-[var(--velum-ink-secondary)]">{reply.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = replyDraft.trim();
                    if (!trimmed) return;
                    onReplyComment(comment.id, trimmed);
                    setReplyDraftById((prev) => ({ ...prev, [comment.id]: '' }));
                  }}
                  className="flex items-center gap-1.5 pt-1"
                >
                  <input
                    type="text"
                    value={replyDraft}
                    onChange={(e) =>
                      setReplyDraftById((prev) => ({ ...prev, [comment.id]: e.target.value }))
                    }
                    placeholder="Reply…"
                    className="flex-1 min-w-0 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)]"
                  />
                  <button
                    type="submit"
                    aria-label="Send reply"
                    disabled={!replyDraft.trim()}
                    className="h-7 w-7 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </form>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = draftText.trim();
          if (!trimmed) return;
          onAddComment({
            slideId: activeSlideId,
            xPct: 50,
            yPct: 45,
            text: trimmed,
            assignee: draftAssignee.trim().replace(/^@/, '') || undefined,
            mentions: extractMentions(trimmed),
          });
          setDraftText('');
          setDraftAssignee('');
        }}
        className="p-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-2 shrink-0"
      >
        <textarea
          rows={2}
          data-testid="deck-comment-input"
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          placeholder={`Comment as ${currentUserName}… use @name to mention`}
          className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] resize-none"
        />
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draftAssignee}
            onChange={(e) => setDraftAssignee(e.target.value)}
            placeholder="Assign to (@optional)"
            aria-label="Assign comment to"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)]"
          />
          <Button type="submit" variant="primary" size="sm" disabled={!draftText.trim()}>
            Post
          </Button>
        </div>
      </form>
    </aside>
  );
}
