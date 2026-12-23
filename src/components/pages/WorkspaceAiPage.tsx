import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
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
  AlertTriangle,
  ArrowUpRight,
  Check,
  FileText,
  Folder,
  FolderKanban,
  Layers,
  Palette,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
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
  const [contextPickerOpen, setContextPickerOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (data.aiSessions.length > 0 && sessions.length === 0) {
      setSessions(data.aiSessions);
      setActiveSessionId(data.aiSessions[0].id);
    }
  }, [data.aiSessions, sessions.length]);

  useEffect(() => {
    let active = true;
    authorizedFetch('/api/ai/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (active && res) {
          setCapabilities({
            activePrimary: res.activePrimary || 'local-deterministic',
            providers: Array.isArray(res.providers) ? res.providers : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistSessions = (next: AiSessionRecord[]) => {
    setSessions(next);
    actions.onUpdateAiSessions(next);
    void authorizedFetch('/api/ai/sessions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions: next.slice(0, 40) }),
    }).catch(() => {});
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
  };

  const handleDeleteSession = (id: string) => {
    const filtered = sessions.filter((s) => s.id !== id);
    if (filtered.length === 0) {
      const fresh = createInitialAiSession();
      persistSessions([fresh]);
      setActiveSessionId(fresh.id);
      return;
    }
    persistSessions(filtered);
    if (activeSessionId === id) {
      setActiveSessionId(filtered[0].id);
    }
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
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[{ label: 'Workspace', onClick: () => router.navigate('app-home') }, { label: 'AI Workspace' }]}
      topActions={
        <button
          type="button"
          data-testid="ai-page-new-session-btn"
          onClick={handleNewSession}
          className="h-7.5 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-white dark:bg-[#191b22] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#f4f3ef] dark:hover:bg-[#23262f]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Thread</span>
        </button>
      }
    >
      <div
        data-testid="page-app-ai"
        className="h-[calc(100vh-44px)] flex flex-col lg:flex-row overflow-hidden"
      >
        {/* Session History Sidebar */}
        <aside className="lg:w-[252px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#e7e5df] dark:border-[#22252d] bg-[#f8f7f4]/70 dark:bg-[#131418] flex flex-col max-h-48 lg:max-h-none">
          <div className="px-3 py-2.5 border-b border-[#e7e5df] dark:border-[#22252d] flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7c818c]">
              Sessions ({sessions.length})
            </span>
            <button
              type="button"
              onClick={handleNewSession}
              aria-label="New AI session"
              className="w-6 h-6 rounded-[6px] flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto velum-thin-scroll p-2 space-y-1">
            {sessions.map((sess) => {
              const isSelected = sess.id === activeSession?.id;
              return (
                <div
                  key={sess.id}
                  onClick={() => setActiveSessionId(sess.id)}
                  className={`group px-2.5 py-2 rounded-[8px] flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white'
                      : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-[#525760] dark:text-[#a1a7b3]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium truncate">{sess.title}</div>
                    <div className="text-[10.5px] text-[#7c818c] font-mono-tabular">
                      {sess.messages.length} msgs · {sess.workflow}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete session ${sess.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSession(sess.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-[5px] flex items-center justify-center text-[#7c818c] hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Workspace Thread */}
        <section className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[#fcfbf9] dark:bg-[#0f1013]">
          {/* Workflow & Target Controls */}
          <div className="px-4 py-2.5 border-b border-[#e7e5df] dark:border-[#22252d] bg-white dark:bg-[#15171c] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <select
                data-testid="ai-page-workflow-select"
                value={activeSession?.workflow || 'architect-system'}
                onChange={(e) =>
                  updateActiveSession((s) => ({ ...s, workflow: e.target.value as AiWorkflowId }))
                }
                className="h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[12px] font-medium cursor-pointer"
              >
                {AI_WORKFLOW_DEFINITIONS.map((wf) => (
                  <option key={wf.id} value={wf.id}>
                    {wf.label}
                  </option>
                ))}
              </select>

              <select
                data-testid="ai-page-target-file-select"
                value={activeSession?.linkedFileId || ''}
                onChange={(e) =>
                  updateActiveSession((s) => ({
                    ...s,
                    linkedFileId: e.target.value || undefined,
                  }))
                }
                className="h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[12px] max-w-[220px] truncate cursor-pointer"
              >
                <option value="">No linked file</option>
                {activeFiles.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-testid="ai-page-context-picker-btn"
                onClick={() => setContextPickerOpen((v) => !v)}
                className="h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
              >
                Context ({activeSession?.contextRefs.length || 0})
              </button>
            </div>

            <div className="flex items-center gap-2">
              {linkedFile && (
                <>
                  <button
                    type="button"
                    data-testid="ai-page-offline-audit-btn"
                    onClick={handleRunOfflineAudit}
                    className="h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
                  >
                    Audit Topology
                  </button>
                  <button
                    type="button"
                    onClick={() => actions.onOpenFile(linkedFile.id, 'split')}
                    className="h-8 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium inline-flex items-center gap-1 hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] cursor-pointer"
                  >
                    <span>Open Split</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Expandable Context Reference Picker */}
          {contextPickerOpen && activeSession && (
            <div className="px-4 py-3 border-b border-[#e7e5df] dark:border-[#22252d] bg-[#f8f7f4] dark:bg-[#131418] grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px] shrink-0">
              <div className="space-y-1.5">
                <div className="font-semibold text-[11px] uppercase tracking-[0.05em] text-[#7c818c] inline-flex items-center gap-1">
                  <FileText className="w-3 h-3" /> Files
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {activeFiles.slice(0, 8).map((f) => {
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
                        className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between cursor-pointer ${
                          checked
                            ? 'bg-[#2563eb]/12 text-[#2563eb] dark:text-[#60a5fa] font-medium'
                            : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="truncate">{f.title}</span>
                        {checked && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-[11px] uppercase tracking-[0.05em] text-[#7c818c] inline-flex items-center gap-1">
                  <FolderKanban className="w-3 h-3" /> Projects &amp; Folders
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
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
                        className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between cursor-pointer ${
                          checked
                            ? 'bg-[#2563eb]/12 text-[#2563eb] dark:text-[#60a5fa] font-medium'
                            : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        {checked && <Check className="w-3 h-3 shrink-0" />}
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
                        className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between cursor-pointer ${
                          checked
                            ? 'bg-[#2563eb]/12 text-[#2563eb] dark:text-[#60a5fa] font-medium'
                            : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Folder className="w-3 h-3 opacity-70" />
                          {fl.name}
                        </span>
                        {checked && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-[11px] uppercase tracking-[0.05em] text-[#7c818c] inline-flex items-center gap-1">
                  <Layers className="w-3 h-3" /> Packs &amp; Active Style
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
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
                        className={`w-full text-left px-2 py-1 rounded-[6px] flex items-center justify-between cursor-pointer ${
                          checked
                            ? 'bg-[#2563eb]/12 text-[#2563eb] dark:text-[#60a5fa] font-medium'
                            : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="truncate">{lib.name}</span>
                        {checked && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                  {activeStyle && (
                    <div className="px-2 py-1 rounded-[6px] bg-white dark:bg-[#191b22] border border-[#e7e5df] dark:border-[#22252d] text-[11px] flex items-center gap-1.5">
                      <Palette className="w-3 h-3 opacity-70" />
                      <span className="truncate">Style: {activeStyle.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 py-6">
            <div className="max-w-3xl mx-auto space-y-4">
              {capabilities && configuredProviders.length === 0 && (
                <div
                  data-testid="ai-page-unconfigured-notice"
                  className="p-3.5 rounded-[10px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] text-[12.5px] flex items-start gap-3"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  <div className="space-y-1">
                    <div className="font-semibold">Live AI provider not configured on server</div>
                    <p className="text-[#666b75] dark:text-[#989fa9] leading-relaxed">
                      Add <code className="font-mono">GEMINI_API_KEY</code>,{' '}
                      <code className="font-mono">OPENAI_API_KEY</code>, or{' '}
                      <code className="font-mono">ANTHROPIC_API_KEY</code> in server environment variables to run live synthesis. Deterministic topology auditing stays available right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.navigate('app-settings', { settingsTab: 'ai' })}
                      className="text-[12px] font-medium text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
                    >
                      Open AI Settings →
                    </button>
                  </div>
                </div>
              )}

              {activeSession && activeSession.messages.length === 0 ? (
                <div className="py-6 space-y-5">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#2563eb] dark:text-[#60a5fa]" />
                      Engineering AI Workspace
                    </h2>
                    <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
                      Pick a workflow, attach files or projects as context, and apply validated diagram patches directly onto any canvas.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {AI_WORKFLOW_DEFINITIONS.map((wf) => (
                      <button
                        key={wf.id}
                        type="button"
                        onClick={() => {
                          updateActiveSession((s) => ({ ...s, workflow: wf.id }));
                          setPrompt(wf.defaultPrompt);
                        }}
                        className="p-3.5 rounded-[10px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] hover:border-[#b7b4aa] dark:hover:border-[#3c4250] text-left space-y-1 cursor-pointer transition-colors"
                      >
                        <div className="text-[13px] font-semibold">{wf.label}</div>
                        <div className="text-[12px] text-[#666b75] dark:text-[#989fa9] leading-snug">
                          {wf.shortDesc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeSession?.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-[12px] px-4 py-3 text-[13px] space-y-2 ${
                      msg.role === 'user'
                        ? 'bg-[#eae8e1] dark:bg-[#23262f] text-[#111317] dark:text-white ml-12'
                        : 'bg-white dark:bg-[#15171c] border border-[#e7e5df] dark:border-[#262a33] text-[#1f2328] dark:text-[#e5e9f0]'
                    }`}
                  >
                    <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                    {msg.errorHint && (
                      <div className="text-[11.5px] font-mono text-[#666b75] dark:text-[#989fa9] pt-2 border-t border-[#e7e5df] dark:border-[#262a33]">
                        {msg.errorHint}
                      </div>
                    )}
                    {msg.providerLabel && (
                      <div className="text-[11px] font-mono text-[#7c818c]">
                        {msg.providerLabel}
                        {msg.model ? ` · ${msg.model}` : ''}
                      </div>
                    )}
                    {msg.patch && (
                      <div className="mt-2 p-3 rounded-[9px] border border-[#e7e5df] dark:border-[#2a2e38] bg-[#f8f7f4] dark:bg-[#191b22] space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
                          <span>{msg.patch.summary}</span>
                          <span className="font-mono-tabular text-[11px] text-[#7c818c]">
                            +{msg.patch.nodesToAdd.length} nodes · +{msg.patch.edgesToAdd.length} edges
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={msg.patchApplied}
                            onClick={() => handleApplyPatchToTarget(msg.id, msg.patch!)}
                            className={`h-7 px-3 rounded-[7px] text-[11.5px] font-semibold cursor-pointer ${
                              msg.patchApplied
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-[#2563eb] text-white'
                            }`}
                          >
                            {msg.patchApplied
                              ? 'Applied'
                              : linkedFile
                              ? `Apply to "${linkedFile.title}"`
                              : 'Create Diagram from Patch'}
                          </button>
                          {linkedFile && msg.patchApplied && (
                            <button
                              type="button"
                              onClick={() => actions.onOpenFile(linkedFile.id, 'split')}
                              className="h-7 px-2.5 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[11.5px] font-medium cursor-pointer"
                            >
                              View Canvas
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Composer */}
          <div className="px-4 py-3 border-t border-[#e7e5df] dark:border-[#22252d] bg-white dark:bg-[#15171c] shrink-0">
            <div className="max-w-3xl mx-auto space-y-2">
              <textarea
                data-testid="ai-page-prompt-input"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Describe an architecture to design, code/SQL to extract, or a diagram change to patch... (⌘Enter)"
                className="w-full resize-none rounded-[10px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] px-3 py-2 text-[13px] focus:outline-none focus:border-[#2563eb]"
              />
              <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#7c818c]">
                <div className="flex items-center gap-2 min-w-0">
                  <select
                    value={activeSession?.preferredProvider || 'auto'}
                    onChange={(e) =>
                      updateActiveSession((s) => ({
                        ...s,
                        preferredProvider: e.target.value as AiSessionRecord['preferredProvider'],
                      }))
                    }
                    className="h-7 px-2 rounded-[6px] border border-[#dfddd5] dark:border-[#2a2e38] bg-transparent text-[11px] font-mono cursor-pointer"
                  >
                    <option value="auto">Provider: Auto</option>
                    <option value="gemini">Gemini</option>
                    <option value="openai-compatible">OpenAI-compatible</option>
                    <option value="anthropic-compatible">Anthropic-compatible</option>
                  </select>
                  <span className="truncate font-mono">
                    {configuredProviders.length > 0
                      ? `Live: ${configuredProviders.map((p) => p.label).join(', ')}`
                      : 'Offline topology engine ready'}
                  </span>
                </div>
                {loading ? (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[#1f2328] dark:text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    <span>Cancel</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="ai-page-send-btn"
                    disabled={!prompt.trim()}
                    onClick={() => void handleSend()}
                    className="h-8 px-3.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] disabled:opacity-40 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>Run</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
