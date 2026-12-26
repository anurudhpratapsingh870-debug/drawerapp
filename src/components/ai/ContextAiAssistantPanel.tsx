import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExcalidrawElement, SceneDocument, WorkspaceFolder } from '../../types/excalidraw';
import type { CustomStyleRecord } from '../../utils/eraserAiPlatformEngine';
import type { ProjectSpace } from '../../utils/projectSpacesEngine';
import {
  AI_WORKFLOW_DEFINITIONS,
  type AiContextRef,
  type AiMessageRecord,
  type AiSessionRecord,
  type AiWorkflowId,
  type DiagramPatchPayload,
  type TopologyAnalysisResult,
  analyzeDiagramTopology,
  applyDiagramPatchToElements,
  buildWorkspaceAiContextPrompt,
  createInitialAiSession,
  validateDiagramPatch,
} from '../../utils/aiWorkspaceEngine';
import { authorizedFetch } from '../../services/clientAuth';
import { analyzeDiagramTopologyAsync } from '../../utils/topologyWorkerClient';
import { AlertTriangle, CornerDownLeft, GitBranch, ListChecks, FileText } from 'lucide-react';
import { IconCheck, IconTrash, IconUndo } from '../icons/VelumIcons';
import { Alert, AlertDescription, AlertTitle, Composer, Select } from '../ui';
import { DockGlyphAiOrb } from '../studio/TactileCanvasDock';

export interface AiCapabilitiesSnapshot {
  activePrimary: string;
  providers: Array<{ id: string; label: string; configured: boolean; model?: string }>;
}

export interface ContextAiAssistantPanelProps {
  scene: SceneDocument;
  allElements: ExcalidrawElement[];
  selectedElements: ExcalidrawElement[];
  theme: 'light' | 'dark';
  dslCode?: string;
  onUpdateDslCode?: (nextCode: string) => void;
  folderContext?: string;
  folderName?: string;
  projectSpaces?: ProjectSpace[];
  folders?: WorkspaceFolder[];
  activeStyle?: CustomStyleRecord | null;
  contextRefs?: AiContextRef[];
  onApplyElements: (nextElements: ExcalidrawElement[], summary: string) => void;
  onAppendMarkdown?: (markdownChunk: string) => void;
  onFocusElements?: (elementIds: string[]) => void;
  onOpenAiSettings?: () => void;
  onClose?: () => void;
}

interface AssistantTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  workflow?: AiWorkflowId;
  providerLabel?: string;
  model?: string;
  patch?: DiagramPatchPayload;
  patchPreview?: { addNodes: number; addEdges: number; removeNodes: number; renameNodes: number };
  applied?: boolean;
  errorHint?: string;
}

const STARTER_PROMPTS: Array<{
  workflow: AiWorkflowId;
  label: string;
  prompt: string;
  icon: 'summary' | 'tasks' | 'blockers';
}> = [
  {
    workflow: 'doc-from-diagram',
    label: 'Summarize this board',
    prompt: 'Summarize this architecture into crisp RFC sections with risks and owners',
    icon: 'summary',
  },
  {
    workflow: 'edit-diagram',
    label: 'Add cache & DLQ',
    prompt: 'Add a Redis read-through cache and Dead Letter Queue to this architecture',
    icon: 'tasks',
  },
  {
    workflow: 'audit-failures',
    label: 'Find blockers in this flow',
    prompt: 'Audit dependencies for cycles, missing auth guards, and single points of failure',
    icon: 'blockers',
  },
];

export function ContextAiAssistantPanel({
  scene,
  allElements,
  selectedElements,
  theme,
  dslCode,
  onUpdateDslCode,
  folderContext,
  folderName,
  projectSpaces,
  folders,
  activeStyle,
  contextRefs = [],
  onApplyElements,
  onAppendMarkdown,
  onFocusElements,
  onOpenAiSettings,
}: ContextAiAssistantPanelProps) {
  const [workflow, setWorkflow] = useState<AiWorkflowId>('edit-diagram');
  const [preferredProvider, setPreferredProvider] = useState<
    'auto' | 'gemini' | 'openai-compatible' | 'anthropic-compatible'
  >('auto');
  const [prompt, setPrompt] = useState('');
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [capabilities, setCapabilities] = useState<AiCapabilitiesSnapshot | null>(null);
  const [showTopology, setShowTopology] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<ExcalidrawElement[] | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const allSessionsRef = useRef<AiSessionRecord[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const loadedSceneIdRef = useRef<string | null>(null);

  const topology: TopologyAnalysisResult = useMemo(
    () => analyzeDiagramTopology(allElements),
    [allElements]
  );

  // Load AI capabilities once
  useEffect(() => {
    let active = true;
    authorizedFetch('/api/ai/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setCapabilities({
            activePrimary: data.activePrimary || 'none',
            providers: Array.isArray(data.providers) ? data.providers : [],
          });
        }
      })
      .catch((err) => {
        if (active) {
          console.warn('[ContextAiAssistantPanel] Failed to fetch AI capabilities:', err);
          setCapabilities({ activePrimary: 'none', providers: [] });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Load persisted AI session turns for the active scene
  useEffect(() => {
    if (loadedSceneIdRef.current === scene.id) return;
    loadedSceneIdRef.current = scene.id;
    let active = true;
    authorizedFetch('/api/ai/sessions')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.ok || !Array.isArray(data.sessions)) return;
        allSessionsRef.current = data.sessions as AiSessionRecord[];
        const matching = allSessionsRef.current.find((s) => s.linkedFileId === scene.id);
        if (matching && Array.isArray(matching.messages) && matching.messages.length > 0) {
          setWorkflow(matching.workflow || 'edit-diagram');
          setTurns(
            matching.messages
              .filter((m) => m.role === 'user' || m.role === 'assistant')
              .map((m) => ({
                id: m.id,
                role: m.role as 'user' | 'assistant',
                text: m.content,
                workflow: m.workflow,
                providerLabel: m.providerLabel,
                model: m.model,
                patch: m.patch,
                patchPreview: m.patch
                  ? {
                      addNodes: m.patch.nodesToAdd?.length || 0,
                      addEdges: m.patch.edgesToAdd?.length || 0,
                      removeNodes: m.patch.nodeIdsToRemove?.length || 0,
                      renameNodes: m.patch.renameUpdates?.length || 0,
                    }
                  : undefined,
                applied: m.patchApplied,
                errorHint: m.errorHint,
              }))
          );
        } else {
          setTurns([]);
        }
      })
      .catch((err) => {
        if (active) {
          console.warn('[ContextAiAssistantPanel] Failed to load AI session:', err);
        }
      });
    return () => {
      active = false;
    };
  }, [scene.id]);

  const persistTurns = useCallback(
    (nextTurns: AssistantTurn[], activeWf: AiWorkflowId) => {
      const now = new Date().toISOString();
      const messages: AiMessageRecord[] = nextTurns.slice(-30).map((t) => ({
        id: t.id,
        role: t.role,
        content: t.text,
        createdAt: now,
        workflow: t.workflow,
        providerLabel: t.providerLabel,
        model: t.model,
        status: t.errorHint ? 'error' : 'done',
        errorHint: t.errorHint,
        patch: t.patch,
        patchApplied: t.applied,
      }));
      const others = allSessionsRef.current.filter((s) => s.linkedFileId !== scene.id);
      const updatedSession =
        nextTurns.length > 0
          ? {
              ...createInitialAiSession({
                title: scene.title || 'Architecture Session',
                workflow: activeWf,
                linkedFileId: scene.id,
                messages,
              }),
              id:
                allSessionsRef.current.find((s) => s.linkedFileId === scene.id)?.id ||
                `ai_sess_${scene.id}`,
              updatedAt: now,
            }
          : null;
      const merged = updatedSession ? [updatedSession, ...others].slice(0, 40) : others;
      allSessionsRef.current = merged;
      void authorizedFetch('/api/ai/sessions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessions: merged }),
      })
        .then((r) => {
          if (r.ok && updatedSession) {
            setSavedNotice('Saved');
            window.setTimeout(() => setSavedNotice(null), 1600);
          }
        })
        .catch((err) => {
          console.warn('[ContextAiAssistantPanel] Failed to persist AI session:', err);
          setSavedNotice('Save failed');
        });
    },
    [scene.id, scene.title]
  );

  const configuredLiveProviders = useMemo(
    () =>
      (capabilities?.providers || []).filter(
        (p) => p.configured && p.id !== 'local-deterministic'
      ),
    [capabilities]
  );

  const activeWorkflowMeta = useMemo(
    () => AI_WORKFLOW_DEFINITIONS.find((w) => w.id === workflow) || AI_WORKFLOW_DEFINITIONS[0],
    [workflow]
  );

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const handleClearThread = () => {
    setTurns([]);
    setUndoSnapshot(null);
    persistTurns([], workflow);
  };

  const handleSubmit = async (customPrompt?: string, overrideWorkflow?: AiWorkflowId) => {
    const activeWf = overrideWorkflow ?? workflow;
    const trimmed = (customPrompt ?? prompt).trim();
    if (!trimmed || loading) return;

    if (overrideWorkflow) setWorkflow(overrideWorkflow);

    const userTurn: AssistantTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      workflow: activeWf,
    };
    const nextWithUser = [...turns, userTurn];
    setTurns(nextWithUser);
    if (!customPrompt) setPrompt('');
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const contextText = [
        folderName ? `Folder "${folderName}": ${folderContext || ''}` : '',
        `Topology Summary: ${topology.nodeCount} nodes, ${topology.edgeCount} edges, ${topology.cycles.length} cycles, ${topology.orphanIds.length} orphans.`,
        buildWorkspaceAiContextPrompt({
          scene,
          elementsOverride: allElements,
          dslCode,
          selectedElements,
          projectSpaces,
          folders,
          activeStyle,
          contextRefs,
        }),
      ]
        .filter(Boolean)
        .join('\n\n');

      const res = await authorizedFetch('/api/ai/workspace-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          workflow: activeWf,
          prompt: trimmed,
          contextText,
          preferredProvider,
          speedProfile: 'auto',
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

      if (!res.ok || !payload.ok) {
        const failedTurn: AssistantTurn = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: payload.error || 'AI provider could not complete this request.',
          errorHint:
            payload.setupHint ||
            'Configure GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in server environment variables.',
        };
        const updated = [...nextWithUser, failedTurn];
        setTurns(updated);
        persistTurns(updated, activeWf);
        return;
      }

      const result = payload.result || {};
      const candidatePatch: Partial<DiagramPatchPayload> | null =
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
      let patchPreview: AssistantTurn['patchPreview'];
      if (candidatePatch) {
        const checked = validateDiagramPatch(candidatePatch, allElements);
        if (checked.ok) {
          validatedPatch = checked.normalized;
          patchPreview = checked.preview;
        }
      }

      const assistantTurn: AssistantTurn = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: result.answer || validatedPatch?.summary || 'Response ready.',
        providerLabel: payload.providerLabel,
        model: payload.model,
        patch: validatedPatch,
        patchPreview,
      };
      const updated = [...nextWithUser, assistantTurn];
      setTurns(updated);
      persistTurns(updated, activeWf);
    } catch (err) {
      const errTurn: AssistantTurn = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text:
          (err as Error)?.name === 'AbortError'
            ? 'Generation cancelled.'
            : 'Unable to reach /api/ai/workspace-assistant.',
      };
      const updated = [...nextWithUser, errTurn];
      setTurns(updated);
      persistTurns(updated, activeWf);
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const handleApplyPatch = (turnId: string, patch: DiagramPatchPayload) => {
    setUndoSnapshot(allElements.map((el) => ({ ...el })));
    const nextElements = applyDiagramPatchToElements(allElements, patch, theme);
    onApplyElements(nextElements, patch.summary || 'Apply AI Diagram Patch');
    if (patch.dslSnippet && onUpdateDslCode) {
      const trimmedSnippet = patch.dslSnippet.trim();
      if (patch.mode === 'replace') {
        onUpdateDslCode(trimmedSnippet);
      } else if (dslCode) {
        onUpdateDslCode(`${dslCode.trimEnd()}\n\n// AI patch: ${patch.summary}\n${trimmedSnippet}`);
      } else {
        onUpdateDslCode(trimmedSnippet);
      }
    }
    if (patch.markdownAppend && onAppendMarkdown) {
      onAppendMarkdown(patch.markdownAppend);
    }
    const updated = turns.map((t) => (t.id === turnId ? { ...t, applied: true } : t));
    setTurns(updated);
    persistTurns(updated, workflow);
  };

  const handleRunOfflineAudit = async () => {
    setShowTopology(true);
    const liveTopology = await analyzeDiagramTopologyAsync(allElements);
    const summaryLines =
      liveTopology.findings.length === 0
        ? [
            `Offline audit for "${scene.title}": ${liveTopology.nodeCount} nodes and ${liveTopology.edgeCount} edges scanned.`,
            'No dependency cycles, disconnected nodes, or high fan-in hubs detected.',
          ]
        : [
            `Offline audit found ${liveTopology.findings.length} item${liveTopology.findings.length === 1 ? '' : 's'} across ${liveTopology.nodeCount} nodes and ${liveTopology.edgeCount} edges:`,
            ...liveTopology.findings.map((f) => `- ${f.message}`),
          ];
    const nextTurns: AssistantTurn[] = [
      ...turns,
      {
        id: `a_audit_${Date.now()}`,
        role: 'assistant',
        text: summaryLines.join('\n'),
        providerLabel: 'Local Topology Engine',
      },
    ];
    setTurns(nextTurns);
    persistTurns(nextTurns, workflow);
  };

  return (
    <section
      data-testid="context-ai-assistant-panel"
      className="h-full flex flex-col bg-[var(--velum-surface)] text-[var(--velum-ink)] select-text"
    >
      {/* Compact Context & Actions Bar (no duplicate title/close header) */}
      <div className="px-3 py-2 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          data-testid="ai-copilot-topology-toggle"
          onClick={() => setShowTopology((v) => !v)}
          className={`text-[11.5px] font-medium font-mono-tabular whitespace-nowrap truncate cursor-pointer transition-colors ${
            topology.findings.length > 0
              ? 'text-amber-700 dark:text-amber-300 hover:underline'
              : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
          }`}
        >
          {topology.nodeCount} nodes · {topology.edgeCount} edges
          {selectedElements.length > 0 ? ` · ${selectedElements.length} sel` : ''}
          {topology.findings.length > 0 ? ` · ${topology.findings.length} issues` : ''}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {savedNotice && (
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium px-1">
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            data-testid="ai-copilot-offline-audit-btn"
            onClick={() => void handleRunOfflineAudit()}
            title="Run instant local topology audit"
            className="h-6.5 px-2 rounded-[6px] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] whitespace-nowrap cursor-pointer transition-colors"
          >
            Audit
          </button>
          {undoSnapshot && (
            <button
              type="button"
              data-testid="ai-copilot-undo-btn"
              onClick={() => {
                onApplyElements(undoSnapshot, 'Revert AI Patch');
                setUndoSnapshot(null);
              }}
              className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <IconUndo className="w-3 h-3" />
              <span>Undo</span>
            </button>
          )}
          {turns.length > 0 && (
            <button
              type="button"
              data-testid="ai-copilot-clear-btn"
              aria-label="Clear conversation"
              title="Clear thread"
              onClick={handleClearThread}
              className="w-6.5 h-6.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <IconTrash className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Topology Findings */}
      {showTopology && (
        <div
          data-testid="ai-copilot-topology-findings"
          className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-1 max-h-36 overflow-y-auto velum-thin-scroll shrink-0"
        >
          {topology.findings.length === 0 ? (
            <div className="text-[11.5px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <IconCheck className="w-3.5 h-3.5 shrink-0" />
              <span>No dependency cycles, orphan nodes, or hub bottlenecks detected.</span>
            </div>
          ) : (
            topology.findings.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onFocusElements?.(f.elementIds)}
                className="w-full text-left px-2 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-start gap-1.5 cursor-pointer transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-500 shrink-0" />
                <span>{f.message}</span>
              </button>
            ))
          )}
        </div>
      )}

      {/* Honest Provider Notice when unconfigured (ReUI Alert) */}
      {capabilities && configuredLiveProviders.length === 0 && (
        <div data-testid="ai-copilot-unconfigured-notice" className="px-3 pt-2.5 shrink-0">
          <Alert variant="warning" className="py-2 px-2.5">
            <AlertTriangle className="size-3.5" />
            <AlertTitle className="text-[11.5px]">Live AI key not configured</AlertTitle>
            <AlertDescription className="text-[11px] gap-1">
              <span>
                Set <code className="font-mono">GEMINI_API_KEY</code>,{' '}
                <code className="font-mono">OPENAI_API_KEY</code>, or{' '}
                <code className="font-mono">ANTHROPIC_API_KEY</code> on the server. Local audits run offline.
              </span>
              {onOpenAiSettings && (
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  className="text-[11px] font-semibold text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                >
                  Open AI Settings →
                </button>
              )}
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Clean Unclipped Workflow Selector */}
      <div className="px-3 py-2 border-b border-[var(--velum-border)] flex items-center gap-2 shrink-0">
        <span className="text-[11.5px] text-[var(--velum-ink-muted)] shrink-0">
          Mode
        </span>
        <Select
          id="ai-copilot-workflow-select"
          testId="ai-copilot-workflow-select"
          ariaLabel="AI copilot workflow mode"
          compact
          className="flex-1 min-w-0"
          value={workflow}
          onChange={(val) => setWorkflow(val as AiWorkflowId)}
          options={AI_WORKFLOW_DEFINITIONS.map((wf) => ({
            value: wf.id,
            label: wf.label,
          }))}
        />
      </div>

      {/* Conversation & ClickUp Brain-Style Gradient Prompt Card */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-2.5 velum-thin-scroll">
        {turns.length === 0 ? (
          <div className="calque-ai-rainbow-frame">
            <div className="calque-ai-rainbow-inner p-3.5 space-y-3">
              <div className="space-y-1">
                <DockGlyphAiOrb className="w-7 h-7 -ml-0.5" />
                <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)]">
                  How can I help you today?
                </h3>
                <p className="text-[11.5px] leading-snug text-[var(--velum-ink-muted)]">
                  {activeWorkflowMeta.shortDesc}
                </p>
              </div>

              <div className="space-y-1 pt-1 border-t border-[var(--velum-border)]">
                {STARTER_PROMPTS.map((item, idx) => {
                  const IconComp =
                    item.icon === 'summary'
                      ? FileText
                      : item.icon === 'tasks'
                      ? ListChecks
                      : GitBranch;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setWorkflow(item.workflow);
                        setPrompt(item.prompt);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-[8px] flex items-center justify-between gap-2 text-[12px] font-medium cursor-pointer transition-colors group ${
                        idx === 0
                          ? 'bg-[var(--velum-surface-muted)]/85 text-[var(--velum-ink)]'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/70 hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <IconComp className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] group-hover:text-[var(--velum-accent-brand)] shrink-0 transition-colors" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {idx === 0 && (
                        <CornerDownLeft className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          turns.map((turn) => (
            <div
              key={turn.id}
              className={`rounded-[8px] px-3 py-2 text-[12px] space-y-1.5 ${
                turn.role === 'user'
                  ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] ml-5'
                  : 'border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              <div className="whitespace-pre-wrap leading-relaxed">{turn.text}</div>
              {turn.errorHint && (
                <div className="text-[11px] font-mono text-[var(--velum-ink-muted)] pt-1.5 border-t border-[var(--velum-border)]">
                  {turn.errorHint}
                </div>
              )}
              {turn.providerLabel && (
                <div className="text-[11px] text-[var(--velum-ink-muted)]">
                  {turn.providerLabel}
                  {turn.model ? ` · ${turn.model}` : ''}
                </div>
              )}
              {turn.patch && turn.patchPreview && (
                <div
                  data-testid="ai-copilot-patch-card"
                  className="mt-1.5 pt-2 border-t border-[var(--velum-border)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[var(--velum-ink)]">
                    <span className="truncate">{turn.patch.summary}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      +{turn.patchPreview.addNodes}n · +{turn.patchPreview.addEdges}e
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="ai-copilot-apply-patch-btn"
                      disabled={turn.applied}
                      onClick={() => handleApplyPatch(turn.id, turn.patch!)}
                      className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        turn.applied
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--velum-accent-brand)] hover:opacity-90 text-[var(--velum-on-accent-brand)]'
                      }`}
                    >
                      {turn.applied ? 'Applied to canvas' : 'Apply patch'}
                    </button>
                    {turn.patch.markdownAppend && onAppendMarkdown && (
                      <button
                        type="button"
                        onClick={() => onAppendMarkdown(turn.patch!.markdownAppend!)}
                        className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] text-[11.5px] font-medium hover:bg-[var(--velum-surface-muted)] whitespace-nowrap cursor-pointer"
                      >
                        Append to doc
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Unified Prompt Composer */}
      <div className="p-3 border-t border-[var(--velum-border)] bg-[var(--velum-bg)] shrink-0">
        <Composer
          value={prompt}
          onChange={setPrompt}
          onSubmit={() => void handleSubmit()}
          onCancel={handleCancel}
          loading={loading}
          textareaTestId="ai-copilot-prompt-input"
          submitTestId="ai-copilot-send-btn"
          submitLabel="Run"
          placeholder="Describe a change, audit, or RFC update…"
          footerLeft={
            <Select
              ariaLabel="AI Provider"
              testId="ai-copilot-provider-select"
              compact
              preferUp
              className="w-[184px]"
              value={preferredProvider}
              onChange={(val) =>
                setPreferredProvider(
                  val as 'auto' | 'gemini' | 'openai-compatible' | 'anthropic-compatible'
                )
              }
              options={[
                {
                  value: 'auto',
                  label: `Auto${configuredLiveProviders[0] ? ` · ${configuredLiveProviders[0].label}` : ''}`,
                },
                ...configuredLiveProviders.map((p) => ({
                  value: p.id,
                  label: p.label,
                })),
              ]}
            />
          }
        />
      </div>
    </section>
  );
}
