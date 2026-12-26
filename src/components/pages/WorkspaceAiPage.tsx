import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { HdNavBadge, HdWorkflowIcon } from '../icons/HdUiIcons';
import {
  AI_WORKFLOW_DEFINITIONS,
  type AiContextRef,
  type AiMessageRecord,
  type AiSessionRecord,
  type AiWorkflowId,
  type DiagramPatchPayload,
  analyzeDiagramTopology,
  applyDiagramPatchToElements,
  buildWorkspaceAiContextPrompt,
  createInitialAiSession,
  validateDiagramPatch,
} from '../../utils/aiWorkspaceEngine';
import { authorizedFetch } from '../../services/clientAuth';
import {
  Badge,
  Button,
  Composer,
  EmptyState,
  ErrorState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  Skeleton,
  emitCalqueToast,
} from '../ui';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronDown,
  FileText,
  Folder,
  FolderKanban,
  Layers,
  Palette,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface WorkspaceAiPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

interface AiCapabilitiesPayload {
  activePrimary: string;
  providers: Array<{ id: string; label: string; configured: boolean; model?: string }>;
}

export function WorkspaceAiPage({ router, data, actions }: WorkspaceAiPageProps) {
  const [sessions, setSessions] = useState<AiSessionRecord[]>(() =>
    data.aiSessions.length > 0 ? data.aiSessions : [createInitialAiSession()]
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(() =>
    data.aiSessions[0]?.id || sessions[0]?.id || ''
  );
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [capabilities, setCapabilities] = useState<AiCapabilitiesPayload | null>(null);
  const [loadingCapabilities, setLoadingCapabilities] = useState(true);
  const [capabilitiesError, setCapabilitiesError] = useState<string | null>(null);
  const [contextPickerOpen, setContextPickerOpen] = useState(false);
  const [threadsOpen, setThreadsOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (data.aiSessions.length > 0 && sessions.length === 0) {
      setSessions(data.aiSessions);
      setActiveSessionId(data.aiSessions[0].id);
    }
  }, [data.aiSessions, sessions.length]);

  const loadCapabilities = useCallback(async () => {
    setLoadingCapabilities(true);
    setCapabilitiesError(null);
    try {
      const r = await authorizedFetch('/api/ai/capabilities');
      if (!r.ok) {
        throw new Error(`Provider capabilities check failed (HTTP ${r.status}).`);
      }
      const res = (await r.json()) as {
        activePrimary?: string;
        providers?: AiCapabilitiesPayload['providers'];
      };
      setCapabilities({
        activePrimary: res.activePrimary || 'local-deterministic',
        providers: Array.isArray(res.providers) ? res.providers : [],
      });
    } catch (err) {
      setCapabilitiesError(
        err instanceof Error ? err.message : 'Unable to reach AI capabilities endpoint.'
      );
    } finally {
      setLoadingCapabilities(false);
    }
  }, []);

  useEffect(() => {
    void loadCapabilities();
  }, [loadCapabilities]);

  const persistSessions = (next: AiSessionRecord[]) => {
    setSessions(next);
    actions.onUpdateAiSessions(next);
    void authorizedFetch('/api/ai/sessions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions: next.slice(0, 40) }),
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      })
      .catch(() => {
        emitCalqueToast({
          title: 'Saved AI thread locally',
          description: 'Cloud session sync is currently unreachable.',
          tone: 'warning',
        });
      });
  };

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  const activeFiles = useMemo(
    () => data.scenes.filter((s) => !s.isTrashed && !s.isArchived),
    [data.scenes]
  );

  const linkedFile = useMemo(
    () => activeFiles.find((f) => f.id === activeSession?.linkedFileId) || null,
    [activeFiles, activeSession?.linkedFileId]
  );

  const linkedTopology = useMemo(
    () => (linkedFile ? analyzeDiagramTopology(linkedFile.elements || []) : null),
    [linkedFile]
  );

  const configuredProviders = useMemo(
    () => (capabilities?.providers || []).filter((p) => p.configured),
    [capabilities]
  );

  const activeStyle = useMemo(
    () => data.styles.find((s) => s.id === data.activeStyleId) || data.styles[0] || null,
    [data.styles, data.activeStyleId]
  );

  const updateActiveSession = (updater: (s: AiSessionRecord) => AiSessionRecord) => {
    if (!activeSession) return;
    const next = sessions.map((s) =>
      s.id === activeSession.id ? { ...updater(s), updatedAt: new Date().toISOString() } : s
    );
    persistSessions(next);
  };

  const handleNewSession = () => {
    const created = createInitialAiSession({
      title: `Session ${sessions.length + 1}`,
      linkedFileId: activeFiles[0]?.id,
    });
    const next = [created, ...sessions];
    persistSessions(next);
    setActiveSessionId(created.id);
    emitCalqueToast({ title: 'Started new AI thread', tone: 'info' });
  };

  const handleDeleteSession = (id: string) => {
    const filtered = sessions.filter((s) => s.id !== id);
    if (filtered.length === 0) {
      const fresh = createInitialAiSession();
      persistSessions([fresh]);
      setActiveSessionId(fresh.id);
      emitCalqueToast({ title: 'Cleared AI thread history', tone: 'info' });
      return;
    }
    persistSessions(filtered);
    if (activeSessionId === id) {
      setActiveSessionId(filtered[0].id);
    }
    emitCalqueToast({ title: 'Deleted AI thread', tone: 'info' });
  };

  const handleToggleContextRef = (ref: AiContextRef) => {
    updateActiveSession((s) => {
      const exists = s.contextRefs.some((r) => r.kind === ref.kind && r.id === ref.id);
      return {
        ...s,
        contextRefs: exists
          ? s.contextRefs.filter((r) => !(r.kind === ref.kind && r.id === ref.id))
          : [...s.contextRefs, ref],
      };
    });
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    emitCalqueToast({ title: 'AI generation cancelled', tone: 'info' });
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? prompt).trim();
    if (!text || !activeSession || loading) return;

    const userMsg: AiMessageRecord = {
      id: `m_u_${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      workflow: activeSession.workflow,
    };

    const nextTitle =
      activeSession.messages.length === 0
        ? text.slice(0, 48) + (text.length > 48 ? '…' : '')
        : activeSession.title;

    const updatedWithUser: AiSessionRecord = {
      ...activeSession,
      title: nextTitle,
      messages: [...activeSession.messages, userMsg],
      updatedAt: new Date().toISOString(),
    };
    const nextSessions = sessions.map((s) => (s.id === activeSession.id ? updatedWithUser : s));
    persistSessions(nextSessions);
    if (!customText) setPrompt('');
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const contextText = [
        linkedTopology
          ? `Topology Summary: ${linkedTopology.nodeCount} nodes, ${linkedTopology.edgeCount} edges, ${linkedTopology.cycles.length} cycles, ${linkedTopology.orphanIds.length} orphans.`
          : '',
        buildWorkspaceAiContextPrompt({
          scene: linkedFile,
          projectSpaces: data.projectSpaces,
          folders: data.folders,
          libraries: data.libraries,
          activeStyle,
          contextRefs: activeSession.contextRefs,
          allScenes: activeFiles,
        }),
      ]
        .filter(Boolean)
        .join('\n\n');

      const res = await authorizedFetch('/api/ai/workspace-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          workflow: activeSession.workflow,
          prompt: text,
          contextText,
          preferredProvider: activeSession.preferredProvider,
          speedProfile: data.aiSpeedProfile,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        providerLabel?: string;
        model?: string;
        result?: {
          answer?: string;
          summary?: string;
          patchMode?: 'merge' | 'replace';
          nodesToAdd?: DiagramPatchPayload['nodesToAdd'];
          edgesToAdd?: DiagramPatchPayload['edgesToAdd'];
          nodeIdsToRemove?: DiagramPatchPayload['nodeIdsToRemove'];
          renameUpdates?: DiagramPatchPayload['renameUpdates'];
          markdownAppend?: string;
          dslSnippet?: string;
        };
        error?: string;
        setupHint?: string;
      };

      let assistantMsg: AiMessageRecord;
      if (!res.ok || !payload.ok) {
        assistantMsg = {
          id: `m_a_${Date.now()}`,
          role: 'assistant',
          content: payload.error || 'The AI provider could not complete this request.',
          createdAt: new Date().toISOString(),
          status: 'error',
          errorHint:
            payload.setupHint ||
            'Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY on the server to enable live AI generation.',
        };
      } else {
        const result = payload.result || {};
        const rawPatch: Partial<DiagramPatchPayload> | null =
          result.nodesToAdd?.length ||
          result.edgesToAdd?.length ||
          result.nodeIdsToRemove?.length ||
          result.renameUpdates?.length ||
          result.markdownAppend ||
          result.dslSnippet
            ? {
                summary: result.summary || 'AI Diagram Update',
                mode: result.patchMode === 'replace' ? 'replace' : 'merge',
                nodesToAdd: result.nodesToAdd || [],
                edgesToAdd: result.edgesToAdd || [],
                nodeIdsToRemove: result.nodeIdsToRemove || [],
                renameUpdates: result.renameUpdates || [],
                markdownAppend: result.markdownAppend,
                dslSnippet: result.dslSnippet,
              }
            : null;

        let validatedPatch: DiagramPatchPayload | undefined;
        if (rawPatch) {
          const check = validateDiagramPatch(rawPatch, linkedFile?.elements || []);
          if (check.ok) validatedPatch = check.normalized;
        }

        assistantMsg = {
          id: `m_a_${Date.now()}`,
          role: 'assistant',
          content: result.answer || validatedPatch?.summary || 'Response complete.',
          createdAt: new Date().toISOString(),
          workflow: activeSession.workflow,
          providerLabel: payload.providerLabel,
          model: payload.model,
          status: 'done',
          patch: validatedPatch,
          targetFileId: linkedFile?.id,
        };
      }

      const finalSessions = nextSessions.map((s) =>
        s.id === activeSession.id
          ? { ...s, messages: [...s.messages, assistantMsg], updatedAt: new Date().toISOString() }
          : s
      );
      persistSessions(finalSessions);
    } catch (err) {
      const aborted = (err as Error)?.name === 'AbortError';
      const fallbackMsg: AiMessageRecord = {
        id: `m_a_${Date.now()}`,
        role: 'assistant',
        content: aborted ? 'Generation cancelled.' : 'Unable to reach /api/ai/workspace-assistant.',
        createdAt: new Date().toISOString(),
        status: aborted ? 'aborted' : 'error',
      };
      persistSessions(
        nextSessions.map((s) =>
          s.id === activeSession.id
            ? { ...s, messages: [...s.messages, fallbackMsg], updatedAt: new Date().toISOString() }
            : s
        )
      );
      if (!aborted) {
        emitCalqueToast({
          title: 'AI request failed',
          description: 'Unable to reach /api/ai/workspace-assistant.',
          tone: 'danger',
        });
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const handleApplyPatchToTarget = (messageId: string, patch: DiagramPatchPayload) => {
    if (!linkedFile) {
      actions.onCreateDiagramFile({
        title: patch.summary || 'AI Architecture Diagram',
        appType: 'architect',
      });
      emitCalqueToast({ title: 'Created new diagram from AI patch', tone: 'success' });
      return;
    }
    const nextElements = applyDiagramPatchToElements(linkedFile.elements || [], patch, data.theme);
    const nextMarkdown = patch.markdownAppend
      ? `${linkedFile.proposalMarkdown || ''}\n\n${patch.markdownAppend}`.trim()
      : linkedFile.proposalMarkdown;
    actions.onUpdateScene({
      ...linkedFile,
      elements: nextElements,
      proposalMarkdown: nextMarkdown,
      updatedAt: new Date().toISOString(),
    });
    updateActiveSession((s) => ({
      ...s,
      messages: s.messages.map((m) => (m.id === messageId ? { ...m, patchApplied: true } : m)),
    }));
    emitCalqueToast({
      title: `Applied patch to "${linkedFile.title}"`,
      tone: 'success',
    });
  };

  const handleRunOfflineAudit = () => {
    if (!linkedFile || !linkedTopology || !activeSession) return;
    const summaryLines = [
      `Offline Topology Audit for "${linkedFile.title}"`,
      `• Nodes: ${linkedTopology.nodeCount} · Edges: ${linkedTopology.edgeCount}`,
      `• Dependency cycles: ${linkedTopology.cycles.length}`,
      `• Orphan nodes: ${linkedTopology.orphanIds.length}`,
      `• High fan-in hubs: ${linkedTopology.highFanInIds.length}`,
      linkedTopology.findings.length > 0
        ? '\nFindings:\n' + linkedTopology.findings.map((f) => `- [${f.severity.toUpperCase()}] ${f.message}`).join('\n')
        : '\nNo cycles, orphan nodes, or hub bottlenecks detected.',
    ].join('\n');

    updateActiveSession((s) => ({
      ...s,
      messages: [
        ...s.messages,
        {
          id: `m_audit_${Date.now()}`,
          role: 'assistant',
          content: summaryLines,
          createdAt: new Date().toISOString(),
          workflow: 'audit-failures',
          providerLabel: 'Offline Topology Engine',
          status: 'done',
          topologySummary: linkedTopology,
        },
      ],
    }));
    emitCalqueToast({ title: 'Completed offline topology audit', tone: 'success' });
  };

  const workflowOptions = useMemo(
    () => AI_WORKFLOW_DEFINITIONS.map((wf) => ({ value: wf.id, label: wf.label })),
    []
  );

  const targetFileOptions = useMemo(
    () => [
      { value: '', label: 'No linked file' },
      ...activeFiles.map((f) => ({ value: f.id, label: f.title })),
    ],
    [activeFiles]
  );

  const providerOptions = useMemo(
    () => [
      { value: 'auto', label: 'Provider: Auto' },
      { value: 'gemini', label: 'Gemini' },
      { value: 'openai-compatible', label: 'OpenAI-compatible' },
      { value: 'anthropic-compatible', label: 'Anthropic-compatible' },
    ],
    []
  );

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[{ label: 'Workspace', onClick: () => router.navigate('app-home') }, { label: 'AI Workspace' }]}
    >
      {data.workspaceLoadError ? (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
          <ErrorState
            title="Unable to load AI Workspace"
            message={data.workspaceLoadError}
            onRetry={actions.onRetryWorkspaceLoad}
          />
        </div>
      ) : data.isWorkspaceHydrating ? (
        <div
          data-testid="page-app-ai"
          aria-busy="true"
          aria-label="Loading AI workspace"
          className="h-full flex flex-col lg:flex-row overflow-hidden"
        >
          <aside className="lg:w-[260px] shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] p-3 space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </aside>
          <div className="flex-1 p-6 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-28 w-3/4" />
            <Skeleton className="h-28 w-2/3" />
          </div>
        </div>
      ) : (
        <div
          data-testid="page-app-ai"
          className="h-full flex flex-col lg:flex-row overflow-hidden"
        >
          {/* Collapsible Session History Sidebar (collapsed by default for Claude/Cursor calm) */}
          {threadsOpen && (
          <aside className="lg:w-[240px] shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-col max-h-48 lg:max-h-none">
            <div className="px-3.5 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] tabular-nums">
                Threads ({sessions.length})
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleNewSession}
                aria-label="New AI session"
                className="!h-7 !w-7 !min-h-[28px] !min-w-[28px]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto velum-thin-scroll p-2 space-y-0.5">
              {sessions.map((sess) => {
                const isSelected = sess.id === activeSession?.id;
                return (
                  <div
                    key={sess.id}
                    className={`group px-2.5 py-2 rounded-[7px] flex items-start justify-between gap-2 transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                      isSelected
                        ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                        : 'hover:bg-[var(--velum-surface-subtle)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSessionId(sess.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded-[6px]"
                    >
                      <div className="text-[12.5px] font-medium truncate text-[var(--velum-ink)]">
                        {sess.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--velum-ink-muted)] tabular-nums truncate">
                        {sess.messages.length} msgs · {sess.workflow}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete session ${sess.title}`}
                      onClick={() => handleDeleteSession(sess.id)}
                      className="lg:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-danger-soft)] cursor-pointer shrink-0 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
          )}

          {/* Main Workspace Thread */}
          <section className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[var(--velum-bg)]">
            {/* Calm Top Controls */}
            <div className="px-4 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <Button
                  variant={threadsOpen ? 'subtle' : 'ghost'}
                  size="sm"
                  onClick={() => setThreadsOpen((v) => !v)}
                  className="tabular-nums text-[12.5px]"
                >
                  <span>Threads ({sessions.length})</span>
                </Button>
                <span className="h-4 w-px bg-[var(--velum-border)] hidden sm:inline-block" aria-hidden="true" />
                <Select
                  testId="ai-page-workflow-select"
                  ariaLabel="AI workflow"
                  compact
                  className="w-48 max-w-full"
                  value={activeSession?.workflow || 'architect-system'}
                  onChange={(val) =>
                    updateActiveSession((s) => ({ ...s, workflow: val as AiWorkflowId }))
                  }
                  options={workflowOptions}
                />

                <Select
                  testId="ai-page-target-file-select"
                  ariaLabel="Linked target file"
                  compact
                  className="w-52 max-w-full"
                  value={activeSession?.linkedFileId || ''}
                  onChange={(val) =>
                    updateActiveSession((s) => ({
                      ...s,
                      linkedFileId: val || undefined,
                    }))
                  }
                  options={targetFileOptions}
                />

                <Button
                  variant={contextPickerOpen ? 'subtle' : 'secondary'}
                  size="sm"
                  data-testid="ai-page-context-picker-btn"
                  onClick={() => setContextPickerOpen((v) => !v)}
                  className="tabular-nums"
                >
                  Context ({activeSession?.contextRefs.length || 0})
                </Button>
              </div>

              <div className="flex items-center gap-2">
                {linkedFile && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      data-testid="ai-page-offline-audit-btn"
                      onClick={handleRunOfflineAudit}
                    >
                      Audit Topology
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => actions.onOpenFile(linkedFile.id, 'split')}
                    >
                      <span>Open Split</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Expandable Context Reference Picker */}
            {contextPickerOpen && activeSession && (
              <div className="px-4 py-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px] shrink-0">
                <div className="space-y-1.5 min-w-0">
                  <div className="font-semibold text-[12px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] inline-flex items-center gap-1">
                    <FileText className="w-3 h-3" aria-hidden="true" /> Files
                  </div>
                  <div className="max-h-28 overflow-y-auto velum-thin-scroll space-y-1">
                    {activeFiles.length === 0 ? (
                      <div className="text-[12px] text-[var(--velum-ink-muted)] py-1">
                        No active files yet.
                      </div>
                    ) : (
                      activeFiles.slice(0, 8).map((f) => {
                        const checked = activeSession.contextRefs.some(
                          (r) => r.kind === 'file' && r.id === f.id
                        );
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              handleToggleContextRef({ kind: 'file', id: f.id, label: f.title })
                            }
                            className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                                : 'hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            <span className="truncate min-w-0">{f.title}</span>
                            {checked && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="font-semibold text-[12px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] inline-flex items-center gap-1">
                    <FolderKanban className="w-3 h-3" aria-hidden="true" /> Projects &amp; Folders
                  </div>
                  <div className="max-h-28 overflow-y-auto velum-thin-scroll space-y-1">
                    {data.projectSpaces.map((p) => {
                      const checked = activeSession.contextRefs.some(
                        (r) => r.kind === 'project' && r.id === p.id
                      );
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            handleToggleContextRef({ kind: 'project', id: p.id, label: p.name })
                          }
                          className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                              : 'hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          <span className="truncate min-w-0">{p.name}</span>
                          {checked && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                    {data.folders.slice(0, 6).map((fl) => {
                      const checked = activeSession.contextRefs.some(
                        (r) => r.kind === 'folder' && r.id === fl.id
                      );
                      return (
                        <button
                          key={fl.id}
                          type="button"
                          onClick={() =>
                            handleToggleContextRef({ kind: 'folder', id: fl.id, label: fl.name })
                          }
                          className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                              : 'hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate min-w-0">
                            <Folder className="w-3 h-3 text-[var(--velum-ink-muted)] shrink-0" aria-hidden="true" />
                            <span className="truncate">{fl.name}</span>
                          </span>
                          {checked && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="font-semibold text-[12px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] inline-flex items-center gap-1">
                    <Layers className="w-3 h-3" aria-hidden="true" /> Packs &amp; Active Style
                  </div>
                  <div className="max-h-28 overflow-y-auto velum-thin-scroll space-y-1">
                    {data.libraries.slice(0, 6).map((lib) => {
                      const checked = activeSession.contextRefs.some(
                        (r) => r.kind === 'library' && r.id === lib.id
                      );
                      return (
                        <button
                          key={lib.id}
                          type="button"
                          onClick={() =>
                            handleToggleContextRef({ kind: 'library', id: lib.id, label: lib.name })
                          }
                          className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                              : 'hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          <span className="truncate min-w-0">{lib.name}</span>
                          {checked && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                    {activeStyle && (
                      <div className="px-2 py-1 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] flex items-center gap-1.5 text-[var(--velum-ink-secondary)]">
                        <Palette className="w-3 h-3 text-[var(--velum-ink-muted)] shrink-0" aria-hidden="true" />
                        <span className="truncate min-w-0">Style: {activeStyle.name}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Messages / Centered Empty State (Claude / Cursor pattern) */}
            <div
              className={
                activeSession && activeSession.messages.length === 0
                  ? 'flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-6 flex flex-col items-center justify-center py-8'
                  : 'flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-6 py-6'
              }
            >
              <div className={activeSession && activeSession.messages.length === 0 ? 'w-full max-w-2xl space-y-6' : 'max-w-3xl mx-auto space-y-4'}>
                {loadingCapabilities ? (
                  <div className="p-3.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-80 max-w-full" />
                  </div>
                ) : capabilitiesError ? (
                  <ErrorState
                    compact
                    title="Unable to verify AI providers"
                    message={capabilitiesError}
                    onRetry={() => void loadCapabilities()}
                  />
                ) : capabilities && configuredProviders.length === 0 ? (
                  <div
                    data-testid="ai-page-unconfigured-notice"
                    className="p-4 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12.5px] flex items-start gap-3"
                  >
                    <AlertTriangle
                      className="w-4 h-4 text-[var(--velum-warning)] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5 min-w-0">
                      <div className="font-semibold text-[var(--velum-ink)]">
                        Live AI provider not configured on server
                      </div>
                      <p className="text-[var(--velum-ink-secondary)] leading-relaxed">
                        Add <code className="font-mono">GEMINI_API_KEY</code>,{' '}
                        <code className="font-mono">OPENAI_API_KEY</code>, or{' '}
                        <code className="font-mono">ANTHROPIC_API_KEY</code> in server environment
                        variables to run live synthesis. Deterministic topology auditing stays
                        available right now.
                      </p>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => router.navigate('app-settings', { settingsTab: 'ai' })}
                        className="!px-0 text-[var(--velum-accent-brand)]"
                      >
                        Open AI Settings →
                      </Button>
                    </div>
                  </div>
                ) : null}

                {!activeSession ? (
                  <EmptyState
                    icon={<HdNavBadge id="ai" size={22} />}
                    title="No AI thread selected"
                    description="Create a thread to design architectures, extract SQL/Prisma schemas, or run deterministic topology audits."
                    actionLabel="Start AI Thread"
                    onAction={handleNewSession}
                  />
                ) : activeSession.messages.length === 0 ? (
                  <div className="space-y-6">
                    <div className="text-center space-y-2">
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              configuredProviders.length > 0
                                ? 'var(--studio-plan)'
                                : 'var(--studio-schema)',
                          }}
                          aria-hidden="true"
                        />
                        <span>
                          {configuredProviders.length > 0
                            ? `${configuredProviders[0].label} Connected`
                            : 'Offline Topology & RFC Engine Active'}
                        </span>
                      </div>
                      <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[var(--velum-ink)]">
                        What would you like to design?
                      </h1>
                    </div>
                    <div className="calque-ai-rainbow-frame">
                      <div className="calque-ai-rainbow-inner">
                        <Composer
                          className="!border-0 !shadow-none !rounded-[14.5px]"
                          value={prompt}
                      onChange={setPrompt}
                      onSubmit={() => void handleSend()}
                      onCancel={handleCancel}
                      loading={loading}
                      textareaTestId="ai-page-prompt-input"
                      submitTestId="ai-page-send-btn"
                      submitLabel="Run"
                      placeholder="Describe an architecture, paste SQL/Prisma, or ask for an audit…"
                      headerSlot={
                        activeSession.contextRefs.length > 0 ? (
                          <>
                            {activeSession.contextRefs.map((ref) => (
                              <span
                                key={`${ref.kind}:${ref.id}`}
                                className="inline-flex items-center gap-1.5 h-6 pl-2 pr-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] max-w-[200px]"
                              >
                                <span className="truncate">{ref.label}</span>
                                <button
                                  type="button"
                                  aria-label={`Remove context ${ref.label}`}
                                  onClick={() => handleToggleContextRef(ref)}
                                  className="inline-flex size-4 items-center justify-center rounded-[4px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                                >
                                  <X className="size-3" aria-hidden="true" />
                                </button>
                              </span>
                            ))}
                          </>
                        ) : undefined
                      }
                      footerLeft={
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              aria-label="Select AI provider"
                              className="inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                            >
                              <span
                                aria-hidden="true"
                                className="size-1.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    configuredProviders.length > 0
                                      ? 'var(--velum-success)'
                                      : 'var(--velum-ink-muted)',
                                }}
                              />
                              <span className="truncate max-w-[160px]">
                                {activeSession.preferredProvider === 'gemini'
                                  ? 'Gemini'
                                  : activeSession.preferredProvider === 'openai-compatible'
                                    ? 'OpenAI-compatible'
                                    : activeSession.preferredProvider === 'anthropic-compatible'
                                      ? 'Anthropic-compatible'
                                      : configuredProviders.length > 0
                                        ? `Auto · ${configuredProviders[0].label}`
                                        : 'Auto · Local'}
                              </span>
                              <ChevronDown className="size-3.5 text-[var(--velum-ink-muted)] shrink-0" aria-hidden="true" />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent align="start" side="bottom" sideOffset={6} className="w-60 p-1.5">
                            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                              Model Provider
                            </div>
                            {providerOptions.map((opt) => {
                              const selected = (activeSession.preferredProvider || 'auto') === opt.value;
                              const matchedCap =
                                opt.value === 'auto'
                                  ? null
                                  : capabilities?.providers.find((p) => p.id === opt.value);
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    updateActiveSession((s) => ({
                                      ...s,
                                      preferredProvider: opt.value as AiSessionRecord['preferredProvider'],
                                    }))
                                  }
                                  className="w-full rounded-[7px] px-2 py-1.5 text-left text-[12.5px] flex items-center justify-between gap-2 hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                                >
                                  <span className="inline-flex items-center gap-2 min-w-0">
                                    <span
                                      aria-hidden="true"
                                      className="size-1.5 rounded-full shrink-0"
                                      style={{
                                        backgroundColor:
                                          opt.value === 'auto'
                                            ? configuredProviders.length > 0
                                              ? 'var(--velum-success)'
                                              : 'var(--velum-ink-muted)'
                                            : matchedCap?.configured
                                              ? 'var(--velum-success)'
                                              : 'var(--velum-border-strong)',
                                      }}
                                    />
                                    <span className="truncate font-medium text-[var(--velum-ink)]">
                                      {opt.value === 'auto' ? 'Auto (recommended)' : opt.label}
                                    </span>
                                  </span>
                                  {selected && <Check className="size-3.5 text-[var(--velum-accent-brand)] shrink-0" aria-hidden="true" />}
                                </button>
                              );
                            })}
                            <div className="mt-1 pt-1.5 border-t border-[var(--velum-border)] px-2 pb-1 text-[11px] text-[var(--velum-ink-muted)] truncate">
                              {configuredProviders.length > 0
                                ? `Live: ${configuredProviders.map((p) => p.label).join(', ')}`
                                : 'Offline topology engine active'}
                            </div>
                          </PopoverContent>
                        </Popover>
                      }
                    />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {AI_WORKFLOW_DEFINITIONS.map((wf) => (
                        <button
                          key={wf.id}
                          type="button"
                          onClick={() => {
                            updateActiveSession((s) => ({ ...s, workflow: wf.id }));
                            setPrompt(wf.defaultPrompt);
                          }}
                          className="p-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-subtle)] text-left cursor-pointer transition-colors duration-150 flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] min-w-0"
                        >
                          <HdWorkflowIcon workflowId={wf.id} size={22} className="mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                              {wf.label}
                            </div>
                            <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-snug line-clamp-2 mt-0.5">
                              {wf.shortDesc}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  activeSession.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-[12px] px-4 py-3 text-[13px] space-y-2 ${
                        msg.role === 'user'
                          ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] ml-6 sm:ml-12'
                          : 'bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <div className="whitespace-pre-wrap leading-relaxed break-words">
                        {msg.content}
                      </div>
                      {msg.errorHint && (
                        <div className="text-[12px] font-mono text-[var(--velum-ink-secondary)] pt-2 border-t border-[var(--velum-border)]">
                          {msg.errorHint}
                        </div>
                      )}
                      {msg.providerLabel && (
                        <div className="text-[12px] font-mono text-[var(--velum-ink-muted)]">
                          {msg.providerLabel}
                          {msg.model ? ` · ${msg.model}` : ''}
                        </div>
                      )}
                      {msg.patch && (
                        <div className="mt-2 pt-3 border-t border-[var(--velum-border)] space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-semibold text-[var(--velum-ink)]">
                            <span className="min-w-0 truncate">{msg.patch.summary}</span>
                            <Badge variant="mono">
                              +{msg.patch.nodesToAdd.length} nodes · +{msg.patch.edgesToAdd.length} edges
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant={msg.patchApplied ? 'subtle' : 'secondary'}
                              size="xs"
                              disabled={msg.patchApplied}
                              onClick={() => handleApplyPatchToTarget(msg.id, msg.patch!)}
                            >
                              {msg.patchApplied
                                ? 'Applied'
                                : linkedFile
                                ? `Apply to "${linkedFile.title}"`
                                : 'Create Diagram from Patch'}
                            </Button>
                            {linkedFile && msg.patchApplied && (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => actions.onOpenFile(linkedFile.id, 'split')}
                              >
                                View Canvas
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Docked Bottom Composer (only once conversation begins) */}
            {activeSession && activeSession.messages.length > 0 && (
            <div className="px-4 py-3 border-t border-[var(--velum-border)] bg-[var(--velum-bg)] shrink-0">
              <div className="max-w-3xl mx-auto">
                <Composer
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={() => void handleSend()}
                  onCancel={handleCancel}
                  loading={loading}
                  textareaTestId="ai-page-prompt-input"
                  submitTestId="ai-page-send-btn"
                  submitLabel="Run"
                  placeholder="Describe an architecture to design, code/SQL to extract, or a diagram change to patch…"
                  headerSlot={
                    activeSession && activeSession.contextRefs.length > 0 ? (
                      <>
                        {activeSession.contextRefs.map((ref) => (
                          <span
                            key={`${ref.kind}:${ref.id}`}
                            className="inline-flex items-center gap-1.5 h-6 pl-2 pr-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] max-w-[200px]"
                          >
                            <span className="truncate">{ref.label}</span>
                            <button
                              type="button"
                              aria-label={`Remove context ${ref.label}`}
                              onClick={() => handleToggleContextRef(ref)}
                              className="inline-flex size-4 items-center justify-center rounded-[4px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                            >
                              <X className="size-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </>
                    ) : undefined
                  }
                  footerLeft={
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label="Select AI provider"
                          className="inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                        >
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                configuredProviders.length > 0
                                  ? 'var(--velum-success)'
                                  : 'var(--velum-ink-muted)',
                            }}
                          />
                          <span className="truncate max-w-[160px]">
                            {activeSession?.preferredProvider === 'gemini'
                              ? 'Gemini'
                              : activeSession?.preferredProvider === 'openai-compatible'
                                ? 'OpenAI-compatible'
                                : activeSession?.preferredProvider === 'anthropic-compatible'
                                  ? 'Anthropic-compatible'
                                  : configuredProviders.length > 0
                                    ? `Auto · ${configuredProviders[0].label}`
                                    : 'Auto · Local'}
                          </span>
                          <ChevronDown className="size-3.5 text-[var(--velum-ink-muted)] shrink-0" aria-hidden="true" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="start" side="top" className="w-60 p-1.5">
                        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Model Provider
                        </div>
                        {providerOptions.map((opt) => {
                          const selected = (activeSession?.preferredProvider || 'auto') === opt.value;
                          const matchedCap =
                            opt.value === 'auto'
                              ? null
                              : capabilities?.providers.find((p) => p.id === opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                updateActiveSession((s) => ({
                                  ...s,
                                  preferredProvider: opt.value as AiSessionRecord['preferredProvider'],
                                }))
                              }
                              className="w-full rounded-[7px] px-2 py-1.5 text-left text-[12.5px] flex items-center justify-between gap-2 hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className="size-1.5 rounded-full shrink-0"
                                  style={{
                                    backgroundColor:
                                      opt.value === 'auto'
                                        ? configuredProviders.length > 0
                                          ? 'var(--velum-success)'
                                          : 'var(--velum-ink-muted)'
                                        : matchedCap?.configured
                                          ? 'var(--velum-success)'
                                          : 'var(--velum-border-strong)',
                                  }}
                                />
                                <span className="truncate font-medium text-[var(--velum-ink)]">
                                  {opt.value === 'auto' ? 'Auto (recommended)' : opt.label}
                                </span>
                              </span>
                              {selected && <Check className="size-3.5 text-[var(--velum-accent-brand)] shrink-0" aria-hidden="true" />}
                            </button>
                          );
                        })}
                        <div className="mt-1 pt-1.5 border-t border-[var(--velum-border)] px-2 pb-1 text-[11px] text-[var(--velum-ink-muted)] truncate">
                          {configuredProviders.length > 0
                            ? `Live: ${configuredProviders.map((p) => p.label).join(', ')}`
                            : 'Offline topology engine active'}
                        </div>
                      </PopoverContent>
                    </Popover>
                  }
                />
              </div>
            </div>
            )}
          </section>
        </div>
      )}
    </AppWorkspaceShell>
  );
}
