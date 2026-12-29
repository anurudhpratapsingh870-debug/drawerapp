import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CommentThread,
  ExcalidrawElement,
  MentionNotificationItem,
  RemoteCollaborator,
  RoomChatMessage,
} from '../../types/excalidraw';
import { getInitials } from '../../utils/collabIdentity';
import { COMMENT_REACTION_EMOJIS } from '../../utils/workshopPhase3Engine';
import { EmptyState, Input, Tabs, TabsContent, TabsList, TabsTrigger } from '../ui';

export type DiscussSidebarTab = 'comments' | 'chat';

export interface StudioDiscussSidebarProps {
  open: boolean;
  activeTab: DiscussSidebarTab;
  onChangeTab: (tab: DiscussSidebarTab) => void;
  onClose: () => void;
  studioLabel: string;
  topOffsetPx?: number;
  currentUserName: string;
  currentUserColor: string;
  currentClientId?: string;
  currentUniqueId?: string;
  peers: readonly RemoteCollaborator[];
  // Comments (pinned canvas threads)
  comments: CommentThread[];
  visibleElements: ExcalidrawElement[];
  isCommentToolActive: boolean;
  commentsFilter: 'all' | 'open' | 'resolved' | 'inbox';
  onChangeCommentsFilter: (filter: 'all' | 'open' | 'resolved' | 'inbox') => void;
  workshopNotifications?: { items: MentionNotificationItem[]; unreadCount: number };
  onMarkNotificationsRead?: (ids: string[]) => void;
  replyDrafts: Record<string, string>;
  onChangeReplyDraft: (commentId: string, value: string) => void;
  onActivatePinTool: () => void;
  onSelectElementAndFocus?: (el: ExcalidrawElement) => void;
  onSelectAndFocusComment: (commentId: string) => void;
  onToggleResolveComment: (commentId: string) => void;
  onDeleteComment?: (commentId: string) => void;
  onToggleCommentReaction?: (commentId: string, emoji: string) => void;
  onAddReplyToThread: (commentId: string, text: string) => void;
  // Persistent Room Chat
  chatMessages: RoomChatMessage[];
  typingPeers: readonly { clientId: string; name: string }[];
  unreadChatCount: number;
  onSendChatMessage: (text: string, attachment?: RoomChatMessage['attachment']) => void;
  onEditChatMessage: (messageId: string, text: string) => void;
  onDeleteChatMessage: (messageId: string) => void;
  onReactChatMessage: (messageId: string, emoji: string) => void;
  onTypingChange: (typing: boolean) => void;
  onPinChatAsComment: (msg: RoomChatMessage) => void;
}

const QUICK_CHAT_REACTIONS = ['👍', '❤️', '🔥', '💡', '✅'] as const;

function formatShortTime(ts: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * XSS-safe inline markdown renderer for Room Chat messages.
 * Supports **bold**, *italic*, `code`, [label](https://...), and @mentions.
 */
function renderRichChatText(text: string): React.ReactNode[] {
  const tokenRe =
    /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|@[a-zA-Z0-9_.-]{2,32})/g;
  const parts = text.split(tokenRe);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--velum-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-[4px] bg-[var(--velum-surface-muted)] px-1 py-0.5 font-mono text-[11.5px] text-[var(--velum-ink)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--velum-accent-brand)] underline underline-offset-2 hover:opacity-85"
        >
          {linkMatch[1]}
        </a>
      );
    }
    if (part.startsWith('@') && part.length > 2) {
      return (
        <span
          key={idx}
          className="rounded-[4px] bg-[var(--velum-accent-brand-soft)] px-1 py-0.5 text-[12px] font-medium text-[var(--velum-accent-brand)]"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SvgClose({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

function SvgPin({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M9.5 2.5l4 4-1.8.8-2.5 2.5.3 2.5L7.8 10.6 4 14.4l-1.4-1.4 3.8-3.8L4.7 7.5l2.5.3 2.5-2.5.8-1.8Z" />
    </svg>
  );
}

function SvgSend({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M13.5 2.5L7 9M13.5 2.5L9.5 13.5 7 9 2.5 6.5 13.5 2.5Z" />
    </svg>
  );
}

function SvgPaperclip({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M13.2 7.4l-5.3 5.3a3.2 3.2 0 1 1-4.5-4.5l5.8-5.8a2.1 2.1 0 0 1 3 3l-5.8 5.8a1 1 0 1 1-1.5-1.5l5.3-5.3" />
    </svg>
  );
}

/**
 * Unified Solid Right-Docked Discuss Sidebar (`340px`) shared across
 * Trace, Huddle, and Schema.
 * Separates persistent pinned `Comments` from persistent `Room Chat` while
 * keeping `/` ephemeral Cursor Chat cleanly explained in the footer.
 */
export function StudioDiscussSidebar({
  open,
  activeTab,
  onChangeTab,
  onClose,
  studioLabel,
  topOffsetPx = 56,
  currentUserName,
  currentUserColor,
  currentClientId,
  currentUniqueId,
  peers,
  comments,
  visibleElements,
  isCommentToolActive,
  commentsFilter,
  onChangeCommentsFilter,
  workshopNotifications,
  onMarkNotificationsRead,
  replyDrafts,
  onChangeReplyDraft,
  onActivatePinTool,
  onSelectElementAndFocus,
  onSelectAndFocusComment,
  onToggleResolveComment,
  onDeleteComment,
  onToggleCommentReaction,
  onAddReplyToThread,
  chatMessages,
  typingPeers,
  unreadChatCount,
  onSendChatMessage,
  onEditChatMessage,
  onDeleteChatMessage,
  onReactChatMessage,
  onTypingChange,
  onPinChatAsComment,
}: StudioDiscussSidebarProps) {
  const [commentsSearch, setCommentsSearch] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [attachmentDraft, setAttachmentDraft] = useState<RoomChatMessage['attachment'] | undefined>();
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && activeTab === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [open, activeTab, chatMessages.length]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      onTypingChange(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredComments = useMemo(() => {
    const q = commentsSearch.trim().toLowerCase();
    return comments.filter((c) => {
      if (commentsFilter === 'open' && c.resolved) return false;
      if (commentsFilter === 'resolved' && !c.resolved) return false;
      if (!q) return true;
      const hay = [c.anchoredLabel || '', ...c.messages.map((m) => `${m.author} ${m.text}`)]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [comments, commentsFilter, commentsSearch]);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const seen = new Set<string>();
    const list: Array<{ name: string; color: string }> = [];
    for (const p of peers) {
      if (!p.name || seen.has(p.name)) continue;
      seen.add(p.name);
      list.push({ name: p.name, color: p.color });
    }
    if (currentUserName && !seen.has(currentUserName)) {
      list.push({ name: currentUserName, color: currentUserColor });
    }
    const q = mentionQuery.toLowerCase();
    return list.filter((item) => item.name.toLowerCase().includes(q)).slice(0, 5);
  }, [mentionQuery, peers, currentUserName, currentUserColor]);

  if (!open) return null;

  const openCommentCount = comments.filter((c) => !c.resolved).length;

  const handleChatDraftChange = (val: string) => {
    setChatDraft(val);
    const m = val.match(/@([a-zA-Z0-9_.-]*)$/);
    setMentionQuery(m ? m[1] : null);
    onTypingChange(val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => onTypingChange(false), 2500);
  };

  const insertMention = (name: string) => {
    const handle = name.trim().replace(/\s+/g, '');
    setChatDraft((prev) => prev.replace(/@([a-zA-Z0-9_.-]*)$/, `@${handle} `));
    setMentionQuery(null);
  };

  const submitChat = () => {
    const clean = chatDraft.trim();
    if (!clean && !attachmentDraft) return;
    onSendChatMessage(clean, attachmentDraft);
    setChatDraft('');
    setAttachmentDraft(undefined);
    setAttachmentError(null);
    setMentionQuery(null);
    onTypingChange(false);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
  };

  const handlePickAttachment = (file: File | null) => {
    if (!file) return;
    setAttachmentError(null);
    if (!file.type.startsWith('image/')) {
      setAttachmentError('Attach PNG, JPG, WebP, or GIF images, or paste any https:// link in chat.');
      return;
    }
    if (file.size > 180 * 1024) {
      setAttachmentError('Image must be 180 KB or smaller for instant live WebSocket sync.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachmentDraft({ name: file.name, url: reader.result, kind: 'image' });
      }
    };
    reader.onerror = () => setAttachmentError('Could not read selected image file.');
    reader.readAsDataURL(file);
  };

  return (
    <aside
      data-testid="studio-discuss-sidebar"
      aria-label={`${studioLabel} Comments and Room Chat`}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        top: `${topOffsetPx}px`,
        backgroundColor: 'var(--velum-surface)',
        color: 'var(--velum-ink)',
      }}
      className="fixed right-0 bottom-0 z-40 w-[min(21.25rem,calc(100vw-0.5rem))] flex flex-col border-l border-[var(--velum-border-strong)] shadow-[var(--shadow-l2)] select-none"
    >
      {/* Solid Sidebar Header */}
      <div className="h-11 px-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)] truncate">
          Discuss · {studioLabel}
        </span>
        <div className="flex items-center gap-1">
          {activeTab === 'comments' && (
            <button
              type="button"
              data-testid="sketch-pin-comment-btn"
              onClick={onActivatePinTool}
              className={`h-7 px-2.5 rounded-[6px] inline-flex items-center gap-1 text-[12px] font-medium cursor-pointer transition-colors ${
                isCommentToolActive
                  ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-hover)]'
              }`}
            >
              <SvgPin className="w-3 h-3" />
              <span>Pin</span>
            </button>
          )}
          <button
            type="button"
            data-testid="close-comments-drawer-btn"
            aria-label="Close Discuss sidebar"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
          >
            <SvgClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Clear 2-Tab Switcher: Pinned Comments vs Persistent Room Chat */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => onChangeTab(v as DiscussSidebarTab)}
        className="flex-1 min-h-0 flex flex-col"
      >
        <TabsList
          variant="underline"
          className="w-full justify-start gap-5 border-b border-[var(--velum-border)] px-3.5 shrink-0"
        >
          <TabsTrigger value="comments" data-testid="discuss-tab-comments" className="py-2 text-[12.5px] gap-1.5">
            <span>Comments</span>
            <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
              {openCommentCount}
            </span>
          </TabsTrigger>
          <TabsTrigger value="chat" data-testid="discuss-tab-chat" className="py-2 text-[12.5px] gap-1.5">
            <span>Room Chat</span>
            {unreadChatCount > 0 ? (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-[var(--velum-accent-brand)] text-white text-[10px] font-semibold tabular-nums inline-flex items-center justify-center">
                {unreadChatCount}
              </span>
            ) : (
              <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                {chatMessages.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ---------------- TAB 1: PINNED CANVAS COMMENTS ---------------- */}
        <TabsContent
          value="comments"
          data-testid="sketch-comments-drawer"
          className="mt-0 flex-1 min-h-0 flex flex-col"
        >
          <div className="p-2.5 border-b border-[var(--velum-border)] space-y-2 shrink-0">
            <Input
              aria-label="Search comments"
              data-testid="sketch-comments-search"
              value={commentsSearch}
              onChange={(e) => setCommentsSearch(e.target.value)}
              placeholder="Search pinned threads..."
              className="h-8 text-[12px] rounded-[6px]"
            />
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-[6px] bg-[var(--velum-surface-muted)]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'open', label: 'Open' },
                  { id: 'resolved', label: 'Done' },
                  {
                    id: 'inbox',
                    label:
                      workshopNotifications && workshopNotifications.unreadCount > 0
                        ? `Inbox ${workshopNotifications.unreadCount}`
                        : 'Inbox',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeCommentsFilter(item.id)}
                  className={`h-6.5 rounded-[5px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                    commentsFilter === item.id
                      ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)]">
            {commentsFilter === 'inbox' ? (
              !workshopNotifications || workshopNotifications.items.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    compact
                    title="Inbox is clear"
                    description="Replies and @mentions from pinned comments appear here."
                  />
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {onMarkNotificationsRead && workshopNotifications.unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onMarkNotificationsRead(workshopNotifications.items.map((n) => n.id))
                      }
                      className="w-full text-right px-2 py-1 text-[11.5px] font-medium text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                  {workshopNotifications.items.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onSelectAndFocusComment(n.targetId)}
                      className="w-full text-left px-2.5 py-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <div className="text-[12px] font-semibold text-[var(--velum-ink)]">{n.author}</div>
                      <div className="text-[12px] text-[var(--velum-ink-secondary)] line-clamp-2">{n.preview}</div>
                    </button>
                  ))}
                </div>
              )
            ) : filteredComments.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  compact
                  title={comments.length === 0 ? 'No pinned comments' : 'No matches'}
                  description={
                    comments.length === 0
                      ? 'Pin feedback directly on a shape, sticky, or card to track resolution.'
                      : 'Try clearing the search or switching filters.'
                  }
                  actionSlot={
                    comments.length === 0 ? (
                      <button
                        type="button"
                        onClick={onActivatePinTool}
                        className="h-8 px-3 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[12px] font-medium cursor-pointer"
                      >
                        Pin a comment
                      </button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              filteredComments.map((cmt, idx) => {
                const draft = replyDrafts[cmt.id] || '';
                const anchoredEl = cmt.anchoredElementId
                  ? visibleElements.find((e) => e.id === cmt.anchoredElementId)
                  : undefined;
                return (
                  <div
                    key={cmt.id}
                    data-testid={`sketch-comment-thread-${cmt.id}`}
                    className={`p-3 space-y-2 ${cmt.resolved ? 'opacity-70' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (anchoredEl && onSelectElementAndFocus) {
                            onSelectElementAndFocus(anchoredEl);
                          } else {
                            onSelectAndFocusComment(cmt.id);
                          }
                        }}
                        className="min-w-0 truncate text-left text-[12px] font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent-brand)] cursor-pointer"
                      >
                        {cmt.anchoredLabel || `Pin #${idx + 1}`}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleResolveComment(cmt.id)}
                          className="h-6 px-2 rounded-[5px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
                        >
                          {cmt.resolved ? 'Reopen' : 'Resolve'}
                        </button>
                        {onDeleteComment && (
                          <button
                            type="button"
                            aria-label="Delete comment thread"
                            onClick={() => onDeleteComment(cmt.id)}
                            className="w-6 h-6 rounded-[5px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-danger)] flex items-center justify-center cursor-pointer"
                          >
                            <SvgClose className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {cmt.messages.map((m) => (
                        <div key={m.id} className="text-[12.5px] leading-snug text-[var(--velum-ink-secondary)]">
                          <span className="font-semibold text-[var(--velum-ink)]">{m.author}</span>{' '}
                          <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                            · {m.timestamp}
                          </span>
                          <div className="mt-0.5 break-words">{renderRichChatText(m.text)}</div>
                        </div>
                      ))}
                    </div>

                    {onToggleCommentReaction && (
                      <div className="flex flex-wrap gap-1">
                        {COMMENT_REACTION_EMOJIS.slice(0, 4).map((emoji) => {
                          const users = cmt.reactions?.[emoji] || [];
                          const active = users.includes(currentUserName);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => onToggleCommentReaction(cmt.id, emoji)}
                              className={`h-5.5 px-1.5 rounded-[5px] text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)]'
                              }`}
                            >
                              <span>{emoji}</span>
                              {users.length > 0 && <span className="tabular-nums">{users.length}</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draft.trim()) return;
                        onAddReplyToThread(cmt.id, draft.trim());
                        onChangeReplyDraft(cmt.id, '');
                      }}
                      className="flex items-center gap-1.5 pt-0.5"
                    >
                      <Input
                        aria-label="Reply to thread"
                        value={draft}
                        onChange={(e) => onChangeReplyDraft(cmt.id, e.target.value)}
                        placeholder="Reply..."
                        className="h-7.5 min-w-0 flex-1 text-[12px] rounded-[6px]"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        className="h-7.5 px-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] disabled:opacity-40 text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* ---------------- TAB 2: PERSISTENT LIVE ROOM CHAT ---------------- */}
        <TabsContent value="chat" className="mt-0 flex-1 min-h-0 flex flex-col">
          <div
            ref={chatScrollRef}
            data-testid="room-chat-feed"
            className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-3"
          >
            {chatMessages.length === 0 ? (
              <div className="py-8 px-2">
                <EmptyState
                  compact
                  title="Start the room chat"
                  description="Messages here stay saved for this room and sync live with teammates. Use **bold**, `code`, or @name."
                />
              </div>
            ) : (
              chatMessages.map((msg) => {
                const isOwn =
                  (currentClientId && msg.clientId === currentClientId) ||
                  (currentUniqueId && msg.uniqueId === currentUniqueId) ||
                  msg.author === currentUserName;
                const isEditing = editingMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    data-testid={`room-chat-msg-${msg.id}`}
                    className="group flex items-start gap-2.5"
                  >
                    <span
                      style={{ backgroundColor: msg.authorColor || 'var(--velum-accent-brand)' }}
                      className="w-6.5 h-6.5 rounded-full shrink-0 mt-0.5 flex items-center justify-center text-[10px] font-semibold text-white"
                    >
                      {getInitials(msg.author)}
                    </span>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0 truncate text-[12px]">
                          <span className="font-semibold text-[var(--velum-ink)]">{msg.author}</span>{' '}
                          <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                            {formatShortTime(msg.createdAt)}
                            {msg.editedAt ? ' · edited' : ''}
                          </span>
                        </div>

                        <div className="hidden group-hover:inline-flex group-focus-within:inline-flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            title="Pin as canvas comment"
                            aria-label="Pin message as canvas comment"
                            onClick={() => onPinChatAsComment(msg)}
                            className="w-6 h-6 rounded-[5px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-accent-brand)] flex items-center justify-center cursor-pointer"
                          >
                            <SvgPin className="w-3 h-3" />
                          </button>
                          {isOwn && !isEditing && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgId(msg.id);
                                  setEditingDraft(msg.text);
                                }}
                                className="h-6 px-1.5 rounded-[5px] text-[10.5px] font-medium text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteChatMessage(msg.id)}
                                className="h-6 px-1.5 rounded-[5px] text-[10.5px] font-medium text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                              >
                                Del
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!editingDraft.trim()) return;
                            onEditChatMessage(msg.id, editingDraft.trim());
                            setEditingMsgId(null);
                            setEditingDraft('');
                          }}
                          className="space-y-1.5"
                        >
                          <Input
                            autoFocus
                            value={editingDraft}
                            onChange={(e) => setEditingDraft(e.target.value)}
                            className="h-7.5 text-[12px] rounded-[6px]"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="submit"
                              className="h-6 px-2.5 rounded-[5px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11px] font-medium cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="h-6 px-2 rounded-[5px] text-[11px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          {msg.text && (
                            <p className="text-[12.5px] leading-[1.45] text-[var(--velum-ink-secondary)] whitespace-pre-wrap break-words">
                              {renderRichChatText(msg.text)}
                            </p>
                          )}
                          {msg.attachment?.kind === 'image' && (
                            <img
                              src={msg.attachment.url}
                              alt={msg.attachment.name}
                              className="mt-1 max-h-36 rounded-[8px] border border-[var(--velum-border)] object-cover"
                            />
                          )}
                        </>
                      )}

                      {/* Quick reaction row */}
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        {Object.entries(msg.reactions || {}).map(([emoji, users]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onReactChatMessage(msg.id, emoji)}
                            className={`h-5 px-1.5 rounded-[5px] text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              users.includes(currentUserName)
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span className="tabular-nums">{users.length}</span>
                          </button>
                        ))}
                        <div className="hidden group-hover:inline-flex group-focus-within:inline-flex items-center gap-0.5">
                          {QUICK_CHAT_REACTIONS.map((emoji) => (
                            <button
                              key={`q-${emoji}`}
                              type="button"
                              aria-label={`React with ${emoji}`}
                              onClick={() => onReactChatMessage(msg.id, emoji)}
                              className="w-5 h-5 rounded-[4px] hover:bg-[var(--velum-surface-muted)] text-[11px] flex items-center justify-center cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Live Typing Indicator */}
          {typingPeers.length > 0 && (
            <div
              data-testid="room-chat-typing"
              className="px-3.5 py-1 text-[11.5px] text-[var(--velum-ink-muted)] italic border-t border-[var(--velum-border)] shrink-0"
            >
              {typingPeers.map((p) => p.name).join(', ')}{' '}
              {typingPeers.length === 1 ? 'is' : 'are'} typing…
            </div>
          )}

          {/* Composer + @mention autocomplete + lightweight image attach */}
          <div className="relative p-2.5 border-t border-[var(--velum-border)] space-y-1.5 shrink-0">
            {mentionCandidates.length > 0 && (
              <div
                style={{ backgroundColor: 'var(--velum-surface)' }}
                className="absolute left-2.5 right-2.5 bottom-full mb-1.5 rounded-[8px] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l2)] p-1 space-y-0.5 z-10"
              >
                {mentionCandidates.map((cand) => (
                  <button
                    key={cand.name}
                    type="button"
                    onClick={() => insertMention(cand.name)}
                    className="w-full px-2 py-1.5 rounded-[5px] flex items-center gap-2 text-left text-[12px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    <span
                      style={{ backgroundColor: cand.color }}
                      className="w-5 h-5 rounded-full text-[9px] font-semibold text-white flex items-center justify-center shrink-0"
                    >
                      {getInitials(cand.name)}
                    </span>
                    <span className="truncate font-medium text-[var(--velum-ink)]">{cand.name}</span>
                  </button>
                ))}
              </div>
            )}

            {attachmentDraft && (
              <div className="flex items-center justify-between gap-2 rounded-[6px] bg-[var(--velum-surface-muted)] px-2 py-1 text-[11.5px]">
                <span className="truncate text-[var(--velum-ink-secondary)]">
                  Image: {attachmentDraft.name}
                </span>
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => setAttachmentDraft(undefined)}
                  className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                >
                  <SvgClose className="w-3 h-3" />
                </button>
              </div>
            )}

            {attachmentError && (
              <p role="alert" className="text-[11px] font-medium text-[var(--velum-danger)]">
                {attachmentError}
              </p>
            )}

            <div className="flex items-end gap-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] p-1.5 focus-within:ring-2 focus-within:ring-[var(--velum-accent-brand)]">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => {
                  handlePickAttachment(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                title="Attach image (<= 180 KB)"
                aria-label="Attach image"
                onClick={() => fileInputRef.current?.click()}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-hover)] hover:text-[var(--velum-ink)] shrink-0 cursor-pointer"
              >
                <SvgPaperclip className="w-3.5 h-3.5" />
              </button>
              <textarea
                rows={1}
                data-testid="room-chat-input"
                aria-label="Write a message to room chat"
                value={chatDraft}
                onChange={(e) => handleChatDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    submitChat();
                  }
                }}
                placeholder="Message room… (@name, **bold**)"
                className="min-w-0 flex-1 max-h-24 resize-none bg-transparent text-[12.5px] leading-[1.4] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none py-1"
              />
              <button
                type="button"
                data-testid="room-chat-send-btn"
                disabled={!chatDraft.trim() && !attachmentDraft}
                aria-label="Send message"
                onClick={submitChat}
                className="w-7 h-7 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] disabled:opacity-35 flex items-center justify-center shrink-0 cursor-pointer transition-opacity"
              >
                <SvgSend className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-0.5 text-[11px] text-[var(--velum-ink-muted)]">
              Enter to send · Press <kbd className="font-mono font-semibold px-1 rounded-[3px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]">/</kbd> on canvas for cursor chat
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </aside>
  );
}
