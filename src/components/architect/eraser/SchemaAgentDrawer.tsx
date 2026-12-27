import React, { useMemo, useState } from 'react';
import {
  FileText,
  GitBranch,
  History,
  Image as ImageIcon,
  Maximize2,
  Paperclip,
  Plus,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { authorizedFetch } from '../../../services/clientAuth';
import {
  createInitialAiSession,
  type AiMessageRecord,
  type AiSessionRecord,
} from '../../../utils/aiWorkspaceEngine';
import type { SceneDocument } from '../../../types/excalidraw';
import { emitCalqueToast } from '../../ui';

interface SchemaAgentDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenFullPage: () => void;
  sessions: AiSessionRecord[];
  scenes: SceneDocument[];
  activePresetName?: string;
  activeStyleName?: string;
  onUpdateSessions: (next: AiSessionRecord[]) => void;
  onCreateDiagramFromPrompt?: (title: string) => void;
}

export function SchemaAgentDrawer({
  open,
  onClose,
  onOpenFullPage,
  sessions,
  scenes,
  activePresetName,
  activeStyleName,
  onUpdateSessions,
  onCreateDiagramFromPrompt,
}: SchemaAgentDrawerProps) {
  const [activeId, setActiveId] = useState<string>(() => sessions[0]?.id || '');
  const [showHistory, setShowHistory] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [attachedContext, setAttachedContext] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeId) || sessions[0] || null,
    [activeId, sessions]
  );

  if (!open) return null;

  const startNewChat = () => {
    const fresh: AiSessionRecord = {
      ...createInitialAiSession(),
      id: `schema_chat_${Date.now()}`,
      title: 'New Schema Chat',
    };
    onUpdateSessions([fresh, ...sessions]);
    setActiveId(fresh.id);
    setShowHistory(false);
    setAttachedContext([]);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || sending) return;
    setSending(true);

    const sessionId = activeSession?.id || `schema_chat_${Date.now()}`;
    const baseSession: AiSessionRecord = activeSession || {
      ...createInitialAiSession(),
      id: sessionId,
      title: text.slice(0, 42),
    };

    const userMsg: AiMessageRecord = {
      id: `m_${Date.now()}_u`,
      role: 'user',
      content: attachedContext.length ? `[Context: ${attachedContext.join(', ')}]\n${text}` : text,
      createdAt: new Date().toISOString(),
    };

    const updatedWithUser: AiSessionRecord = {
      ...baseSession,
      title: baseSession.messages.length === 0 ? text.slice(0, 44) : baseSession.title,
      messages: [...baseSession.messages, userMsg],
      updatedAt: new Date().toISOString(),
    };

    const listWithUser = [
      updatedWithUser,
      ...sessions.filter((s) => s.id !== sessionId),
    ];
    onUpdateSessions(listWithUser);
    setActiveId(sessionId);
    setPrompt('');

    // Persist user message to SQLite `/api/schema/chats` (non-blocking)
    void authorizedFetch('/api/schema/chats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: sessionId,
        title: updatedWithUser.title,
        role: 'user',
        text: userMsg.content,
      }),
    }).catch(() => {});

    let replyText = '';
    try {
      const res = await authorizedFetch('/api/ai/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${text}${activePresetName ? `\nPreset: ${activePresetName}` : ''}${activeStyleName ? `\nStyle: ${activeStyleName}` : ''}`,
          context: attachedContext,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        replyText =
          typeof json?.reply === 'string' && json.reply.trim()
            ? json.reply
            : typeof json?.message === 'string'
              ? json.message
              : 'Drafted an architecture plan. Open a new Canvas File or jump to the full AI Workspace to apply diagram nodes.';
      } else {
        replyText =
          'Offline / unconfigured AI provider detected. Configure a key in Settings → AI or click "Create Diagram" below to open a starter architecture canvas.';
      }
    } catch {
      replyText =
        'Could not reach the AI endpoint right now. Your prompt was saved locally — click "Create Diagram" below to spin up a canvas from this brief.';
    } finally {
      const assistantMsg: AiMessageRecord = {
        id: `m_${Date.now()}_a`,
        role: 'assistant',
        content: replyText,
        createdAt: new Date().toISOString(),
      };
      const finalSession: AiSessionRecord = {
        ...updatedWithUser,
        messages: [...updatedWithUser.messages, assistantMsg],
        updatedAt: new Date().toISOString(),
      };
      onUpdateSessions([finalSession, ...sessions.filter((s) => s.id !== sessionId)]);
      void authorizedFetch('/api/schema/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: sessionId,
          title: finalSession.title,
          role: 'assistant',
          text: replyText,
        }),
      }).catch(() => {});
      setSending(false);
    }
  };

  return (
    <aside
      data-testid="schema-agent-drawer"
      className="fixed inset-y-0 right-0 sm:static w-full sm:w-[376px] shrink-0 border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col z-40"
    >
      {/* Header matching Eraser Agent (`New chat`, `History`, `Full page`, `Close`) */}
      <div className="h-[52px] px-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13.5px] font-semibold truncate">Schema Agent</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title="New chat (Ctrl+Shift+O)"
            aria-label="New chat"
            onClick={startNewChat}
            className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Chat history"
            aria-label="Toggle chat history"
            onClick={() => setShowHistory((v) => !v)}
            className={`p-1.5 rounded-[6px] cursor-pointer ${
              showHistory ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <History className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Open full page"
            aria-label="Open full page AI workspace"
            onClick={onOpenFullPage}
            className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close Schema Agent"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* History list OR active messages */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-3">
        {showHistory ? (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)] pb-1">
              Recent Chats
            </div>
            {sessions.length === 0 ? (
              <div className="py-8 text-center text-[12.5px] text-[var(--text-muted)]">
                No chat threads yet.
              </div>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveId(s.id);
                    setShowHistory(false);
                  }}
                  className={`w-full px-3 py-2 rounded-[6px] text-left text-[12.5px] truncate cursor-pointer ${
                    activeSession?.id === s.id
                      ? 'bg-[var(--bg-subtle)] font-semibold'
                      : 'hover:bg-[var(--bg-subtle)]/70 text-[var(--text-variant)]'
                  }`}
                >
                  {s.title || 'Untitled Chat'}
                </button>
              ))
            )}
          </div>
        ) : !activeSession || activeSession.messages.length === 0 ? (
          <div className="pt-8 space-y-4">
            <div className="space-y-1.5">
              <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                Ask for a diagram, a doc, or a change
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
                Press <kbd className="px-1 py-0.5 rounded-[3px] border border-[var(--border-default)] font-mono text-[10px]">/</kbd> to attach workspace files, Git repos, images, or specs.
              </p>
            </div>
            <div className="space-y-1.5">
              {[
                'Draw a multi-region AWS VPC with ALB, ECS, and RDS',
                'Create an ERD for a SaaS billing & invoices schema',
                'Map an OAuth2 authorization code sequence diagram',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="w-full p-2.5 rounded-[7px] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/70 text-left text-[12px] text-[var(--text-variant)] cursor-pointer transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          activeSession.messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-3 rounded-[8px] text-[12.5px] leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[var(--accent-blue-soft)] text-[var(--text-primary)] ml-6'
                  : 'bg-[var(--bg-surface-low)] border border-[var(--border-hairline)] text-[var(--text-variant)] mr-4'
              }`}
            >
              {msg.content}
              {msg.role === 'assistant' && (() => {
                const fenceMatch = msg.content.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
                const fencedCode = fenceMatch ? fenceMatch[2].trim() : '';
                return (
                  <div className="pt-2 flex flex-wrap items-center gap-1.5">
                    {onCreateDiagramFromPrompt && (
                      <button
                        type="button"
                        onClick={() => onCreateDiagramFromPrompt(activeSession.title || 'AI Diagram')}
                        className="h-6 px-2.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        Create Canvas File →
                      </button>
                    )}
                    {fencedCode && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(fencedCode);
                          emitCalqueToast({ title: 'Snippet copied from reply', tone: 'success' });
                        }}
                        className="h-6 px-2.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        Copy Code
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          ))
        )}
      </div>

      {/* Add Context Popover (`/` menu matching Eraser!) */}
      <div className="relative p-3 border-t border-[var(--border-hairline)] space-y-2 shrink-0">
        {showContextMenu && (
          <div className="absolute bottom-[calc(100%-6px)] left-3 right-3 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] p-1.5 space-y-1 z-50">
            <div className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Add Context
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachedContext((prev) => [...new Set([...prev, 'Git Repository'])]);
                setShowContextMenu(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 text-[12px] hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
            >
              <GitBranch className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Git Repositories</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAttachedContext((prev) => [...new Set([...prev, 'Image Upload'])]);
                setShowContextMenu(false);
                emitCalqueToast({ title: 'Image context attached', tone: 'info' });
              }}
              className="w-full px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 text-[12px] hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Upload Image (PNG, JPEG, WebP)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAttachedContext((prev) => [...new Set([...prev, 'PDF / Draw.io / Visio'])]);
                setShowContextMenu(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 text-[12px] hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
            >
              <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Upload File (PDF, Word, Draw.io, Visio)</span>
            </button>
            {scenes.slice(0, 3).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setAttachedContext((prev) => [...new Set([...prev, sc.title])]);
                  setShowContextMenu(false);
                }}
                className="w-full px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 text-[12px] hover:bg-[var(--bg-subtle)] cursor-pointer text-left"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span className="truncate">{sc.title}</span>
              </button>
            ))}
          </div>
        )}

        {attachedContext.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {attachedContext.map((ctx) => (
              <span
                key={ctx}
                className="px-2 py-0.5 rounded-[4px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[10.5px] inline-flex items-center gap-1"
              >
                <span className="truncate max-w-[140px]">{ctx}</span>
                <button
                  type="button"
                  onClick={() => setAttachedContext((prev) => prev.filter((x) => x !== ctx))}
                  className="cursor-pointer opacity-70 hover:opacity-100"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-2">
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => {
              const v = e.target.value;
              setPrompt(v);
              if (v === '/') setShowContextMenu(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend(e);
              }
            }}
            placeholder="Ask for a diagram, a document, or press / to add files…"
            className="w-full p-2.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] resize-none focus:outline-none focus:border-[var(--accent-blue)]"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowContextMenu((v) => !v)}
              className="h-7 px-2 rounded-[5px] text-[11.5px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Paperclip className="w-3 h-3" />
              <span>Add context</span>
            </button>
            <button
              type="submit"
              disabled={sending || !prompt.trim()}
              className="h-7 px-3 rounded-[6px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              <span>{sending ? 'Thinking…' : 'Send'}</span>
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
