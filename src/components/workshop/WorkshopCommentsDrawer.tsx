import React, { useMemo, useState } from 'react';
import { CommentThread, ExcalidrawElement, MentionNotificationItem } from '../../types/excalidraw';
import { COMMENT_REACTION_EMOJIS } from '../../utils/workshopPhase3Engine';
import { IconClose, IconComment, IconSearch, IconTrash } from '../icons/VelumIcons';

interface WorkshopCommentsDrawerProps {
  comments: CommentThread[];
  visibleElements: ExcalidrawElement[];
  currentUserName: string;
  isCommentToolActive: boolean;
  commentsFilter: 'all' | 'open' | 'resolved' | 'inbox';
  onChangeFilter: (filter: 'all' | 'open' | 'resolved' | 'inbox') => void;
  workshopNotifications: { items: MentionNotificationItem[]; unreadCount: number };
  drawerReplyDrafts: Record<string, string>;
  onChangeReplyDraft: (commentId: string, value: string) => void;
  onActivatePinTool: () => void;
  onClose: () => void;
  onMarkNotificationsRead: (ids: string[]) => void;
  onSelectElementAndFocus: (el: ExcalidrawElement) => void;
  onSelectAndFocusComment: (commentId: string) => void;
  onToggleResolveComment: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onToggleCommentReaction: (commentId: string, emoji: string) => void;
  onAddReplyToThread: (commentId: string, text: string) => void;
}

export function WorkshopCommentsDrawer({
  comments,
  visibleElements,
  currentUserName,
  isCommentToolActive,
  commentsFilter,
  onChangeFilter,
  workshopNotifications,
  drawerReplyDrafts,
  onChangeReplyDraft,
  onActivatePinTool,
  onClose,
  onMarkNotificationsRead,
  onSelectElementAndFocus,
  onSelectAndFocusComment,
  onToggleResolveComment,
  onDeleteComment,
  onToggleCommentReaction,
  onAddReplyToThread,
}: WorkshopCommentsDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const normalizedMe = (currentUserName || '').trim().toLowerCase();

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      const statusOk =
        commentsFilter === 'open'
          ? !c.resolved
          : commentsFilter === 'resolved'
          ? c.resolved
          : true;
      if (!statusOk) return false;
      if (onlyMine && normalizedMe) {
        const isMine =
          c.messages.some(
            (m) =>
              m.author.toLowerCase().includes(normalizedMe) ||
              m.text.toLowerCase().includes(`@${normalizedMe}`)
          );
        if (!isMine) return false;
      }
      if (normalizedQuery) {
        const hay = [
          c.anchoredLabel || '',
          ...c.messages.map((m) => `${m.author} ${m.text}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [comments, commentsFilter, onlyMine, normalizedMe, normalizedQuery]);

  const filteredNotifications = useMemo(() => {
    if (!normalizedQuery) return workshopNotifications.items;
    return workshopNotifications.items.filter((n) =>
      `${n.title} ${n.author} ${n.preview}`.toLowerCase().includes(normalizedQuery)
    );
  }, [workshopNotifications.items, normalizedQuery]);

  return (
    <aside
      data-testid="canvas-comments-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed top-[46px] right-0 bottom-0 z-40 w-[min(22rem,calc(100vw-1rem))] bg-[var(--velum-surface)] border-l border-[var(--velum-border)] shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex flex-col"
    >
      <div className="h-11 px-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold">
          <IconComment className="w-4 h-4 text-[var(--velum-accent)]" />
          <span>Comments &amp; Inbox</span>
          <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]">
            {comments.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onActivatePinTool}
            className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium cursor-pointer ${
              isCommentToolActive
                ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            + Pin
          </button>
          <button
            type="button"
            data-testid="close-comments-drawer-btn"
            aria-label="Close Comments Drawer"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-[var(--velum-border)] space-y-2 bg-[var(--velum-surface-muted)]/35 shrink-0">
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-[6px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'open', label: 'Open' },
              { id: 'resolved', label: 'Done' },
              {
                id: 'inbox',
                label:
                  workshopNotifications.unreadCount > 0
                    ? `Inbox (${workshopNotifications.unreadCount})`
                    : 'Inbox',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`comments-tab-${tab.id}`}
              onClick={() => onChangeFilter(tab.id)}
              className={`h-7 rounded-[6px] text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                commentsFilter === tab.id
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-accent)] shadow-xs'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="comments-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search threads or @author..."
              className="w-full h-7 pl-8 pr-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
            />
          </div>
          {commentsFilter !== 'inbox' && (
            <button
              type="button"
              data-testid="comments-mine-toggle"
              onClick={() => setOnlyMine((v) => !v)}
              className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                onlyMine
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Mine
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-2.5">
        {commentsFilter === 'inbox' ? (
          <div data-testid="comments-notification-inbox" className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] pb-1">
              <span>{workshopNotifications.items.length} @mentions &amp; replies</span>
              {workshopNotifications.unreadCount > 0 && (
                <button
                  type="button"
                  data-testid="inbox-mark-all-read-btn"
                  onClick={() =>
                    onMarkNotificationsRead(workshopNotifications.items.map((i) => i.id))
                  }
                  className="font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>
            {filteredNotifications.length === 0 ? (
              <div className="text-center py-8 px-3 text-[12px] text-[var(--velum-ink-muted)]">
                {normalizedQuery
                  ? 'No inbox notifications match your search.'
                  : <>No @mentions or replies yet. Mention a teammate like <code className="font-mono">@Maya</code> in a comment or sticky note.</>}
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  data-testid={`inbox-item-${notif.id}`}
                  onClick={() => {
                    onMarkNotificationsRead([notif.id]);
                    if (notif.kind === 'board-mention') {
                      const targetEl = visibleElements.find((el) => el.id === notif.targetId);
                      if (targetEl) {
                        onSelectElementAndFocus(targetEl);
                      }
                    } else {
                      onSelectAndFocusComment(notif.targetId);
                    }
                  }}
                  className={`w-full text-left p-2.5 rounded-[12px] border transition-colors cursor-pointer space-y-1 ${
                    notif.read
                      ? 'border-[var(--velum-border)] bg-[var(--velum-surface)] opacity-75'
                      : 'border-[var(--velum-accent)]/50 bg-[var(--velum-accent-soft)]/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--velum-ink)] truncate">
                      {notif.title}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      {notif.timestamp}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--velum-ink-secondary)] line-clamp-2">
                    <span className="font-medium text-[var(--velum-ink)]">{notif.author}: </span>
                    {notif.preview}
                  </div>
                </button>
              ))
            )}
          </div>
        ) : filteredComments.length === 0 ? (
          <div className="text-center py-8 px-3 space-y-2">
            <p className="text-[12px] text-[var(--velum-ink-muted)]">
              {comments.length === 0
                ? 'No review comments yet. Click + Pin or press C then click on the canvas.'
                : `No ${commentsFilter} threads in this view.`}
            </p>
          </div>
        ) : (
          filteredComments.map((cmt, idx) => (
            <div
              key={cmt.id}
              data-testid={`drawer-comment-card-${cmt.id}`}
              className={`p-3 rounded-[12px] border text-[12px] space-y-2 ${
                cmt.resolved
                  ? 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 opacity-80'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectAndFocusComment(cmt.id)}
                  className="font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent)] truncate text-left cursor-pointer"
                >
                  {cmt.anchoredLabel || `Thread #${idx + 1}`}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleResolveComment(cmt.id)}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] text-[var(--velum-ink-secondary)] cursor-pointer shrink-0"
                >
                  {cmt.resolved ? 'Reopen' : 'Resolve'}
                </button>
                <button
                  type="button"
                  aria-label="Delete comment thread"
                  title="Delete comment thread"
                  onClick={() => onDeleteComment(cmt.id)}
                  className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-rose-500/10 text-[var(--velum-ink-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                >
                  <IconTrash className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-1">
                {cmt.messages.slice(-3).map((m) => (
                  <div key={m.id} className="text-[12px] text-[var(--velum-ink-secondary)]">
                    <span className="font-medium text-[var(--velum-ink)]">{m.author}: </span>
                    {m.text}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {COMMENT_REACTION_EMOJIS.map((emoji) => {
                  const users = cmt.reactions?.[emoji] || [];
                  const reacted = users.includes(currentUserName);
                  return (
                    <button
                      key={emoji}
                      type="button"
                      data-testid={`drawer-comment-react-${cmt.id}-${emoji}`}
                      onClick={() => onToggleCommentReaction(cmt.id, emoji)}
                      className={`h-6 px-2 rounded-[6px] text-[11px] inline-flex items-center gap-1 border cursor-pointer ${
                        reacted
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      <span>{emoji}</span>
                      {users.length > 0 && (
                        <span className="font-mono-tabular text-[11px]">{users.length}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const draft = drawerReplyDrafts[cmt.id] || '';
                  if (!draft.trim()) return;
                  onAddReplyToThread(cmt.id, draft);
                  onChangeReplyDraft(cmt.id, '');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  data-testid={`drawer-reply-input-${cmt.id}`}
                  value={drawerReplyDrafts[cmt.id] || ''}
                  onChange={(e) => onChangeReplyDraft(cmt.id, e.target.value)}
                  placeholder="Reply or @mention..."
                  className="flex-1 h-7 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
                />
                <button
                  type="submit"
                  data-testid={`drawer-reply-submit-${cmt.id}`}
                  className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer"
                >
                  Reply
                </button>
              </form>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
