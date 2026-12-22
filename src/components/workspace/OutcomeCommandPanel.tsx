import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SceneDocument } from '../../types/excalidraw';
import { authorizedFetch } from '../../services/clientAuth';
import {
  type AiExecutionOutcome,
  type AiSpeedProfile,
  type WorkspaceExecutionPlan,
  formatProviderAttribution,
  loadAiSpeedProfile,
  normalizeAiSpeedProfile,
  saveAiSpeedProfile,
} from '../../utils/aiProviderLayer';
import {
  MEMORY_KIND_LABELS,
  type MemoryEntryKind,
  type ProjectMemoryEntry,
  addMemoryEntry,
  buildSelectiveWorkspaceDigest,
  deleteMemoryEntry,
  loadProjectMemory,
  saveProjectMemory,
  selectRelevantMemory,
  toggleMemoryEntry,
  updateMemoryEntry,
} from '../../utils/projectMemoryEngine';
import {
  type ReusableWorkflowSkill,
  type WorkflowStepDefinition,
  addWorkflowStep,
  createCustomWorkflow,
  deleteCustomWorkflow,
  duplicateWorkflowAsCustom,
  exportWorkflowToJson,
  getAllWorkflows,
  importWorkflowFromJson,
  loadCustomWorkflows,
  moveWorkflowStep,
  recordWorkflowExecution,
  removeWorkflowStep,
  saveCustomWorkflows,
  updateCustomWorkflow,
  updateWorkflowStep,
} from '../../utils/workflowSkillEngine';
import {
  type OperatorExecutionResult,
  type OperatorLiveProgress,
  type OperatorServerPlanPayload,
  buildCrossStudioBoardLinks,
  buildExecutionPlan,
  executeWorkspacePlanAsync,
} from '../../utils/workspaceOperatorEngine';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconDownload,
  IconPlus,
  IconTrash,
  IconUndo,
  IconUpload,
} from '../icons/VelumIcons';
import { CalqueAiDots, CalqueAiOrb, CalqueCheckbox, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';

type PanelTab = 'compose' | 'workflows' | 'memory';

export interface OutcomeCommandPanelProps {
  scenes: SceneDocument[];
  folderId: string;
  author: string;
  folderContexts?: Record<string, string>;
  canEditWorkspace?: boolean;
  aiSpeedProfile?: AiSpeedProfile;
  onChangeAiSpeedProfile?: (profile: AiSpeedProfile) => void;
  cloudSyncEnabled?: boolean;
  syncStatusLabel?: string;
  memoryEntries?: ProjectMemoryEntry[];
  onChangeMemoryEntries?: (
    updater: ProjectMemoryEntry[] | ((prev: ProjectMemoryEntry[]) => ProjectMemoryEntry[])
  ) => void;
  customWorkflows?: ReusableWorkflowSkill[];
  onChangeCustomWorkflows?: (
    updater: ReusableWorkflowSkill[] | ((prev: ReusableWorkflowSkill[]) => ReusableWorkflowSkill[])
  ) => void;
  onCommitScenes: (scenes: SceneDocument[], openSceneId: string, openImmediately?: boolean) => void;
  onApplyUpdatedScene: (updated: SceneDocument) => void;
  onOpenScene: (sceneId: string) => void;
}

const STARTER_ACTIONS: Array<{ id: string; label: string; prompt: string; workflowId: string }> = [
  {
    id: 'idea-to-product-plan',
    label: 'Idea to Product Plan',
    workflowId: 'idea-to-product-plan',
    prompt:
      'Design a multi-tenant SaaS billing and webhook engine with idempotent ledger writes, retry queue, delivery roadmap, and executive deck.',
  },
  {
    id: 'doc-to-visual',
    label: 'Doc to Visual',
    workflowId: 'doc-to-visual',
    prompt: 'Convert this SQL schema into an editable ERD diagram showing tables and foreign key links.',
  },
  {
    id: 'canvas-to-better-outcome',
    label: 'Improve a Board',
    workflowId: 'canvas-to-better-outcome',
    prompt: 'Audit and improve the selected board for clarity, resilience, and zero conflicts.',
  },
  {
    id: 'process-to-skill',
    label: 'Save Workflow',
    workflowId: 'process-to-skill',
    prompt: 'Save a reusable workflow for weekly architecture reviews with resilience audit and validation.',
  },
];

const SAMPLE_QUICK_SQL = `CREATE TABLE workspaces (
  id UUID PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  plan_tier VARCHAR(24) NOT NULL
);

CREATE TABLE projects (
  id UUID PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES workspaces(id),
  title VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL
);

CREATE TABLE workflows (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects(id),
  name VARCHAR(120) NOT NULL,
  version INT NOT NULL DEFAULT 1
);`;

export function OutcomeCommandPanel({
  scenes,
  folderId,
  author,
  folderContexts = {},
  canEditWorkspace = true,
  aiSpeedProfile: controlledSpeedProfile,
  onChangeAiSpeedProfile,
  cloudSyncEnabled = false,
  syncStatusLabel,
  memoryEntries: controlledMemoryEntries,
  onChangeMemoryEntries,
  customWorkflows: controlledCustomWorkflows,
  onChangeCustomWorkflows,
  onCommitScenes,
  onApplyUpdatedScene,
  onOpenScene,
}: OutcomeCommandPanelProps) {
  const [activeTab, setActiveTab] = useState<PanelTab>('compose');
  const [prompt, setPrompt] = useState('');
  const [targetSceneId, setTargetSceneId] = useState('');
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentText, setAttachmentText] = useState('');

  const [planning, setPlanning] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [liveProgress, setLiveProgress] = useState<OperatorLiveProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<WorkspaceExecutionPlan | null>(null);
  const [executionResult, setExecutionResult] = useState<OperatorExecutionResult | null>(null);
  const [lastUndoMap, setLastUndoMap] = useState<Record<string, SceneDocument>>({});
  const [usedMemoryEntries, setUsedMemoryEntries] = useState<ProjectMemoryEntry[]>([]);

  const [localSpeedProfile, setLocalSpeedProfile] = useState<AiSpeedProfile>(() => loadAiSpeedProfile());
  const speedProfile = controlledSpeedProfile ?? localSpeedProfile;
  const setSpeedProfile = (next: AiSpeedProfile) => {
    const clean = normalizeAiSpeedProfile(next);
    saveAiSpeedProfile(clean);
    if (onChangeAiSpeedProfile) {
      onChangeAiSpeedProfile(clean);
    } else {
      setLocalSpeedProfile(clean);
    }
  };

  // Save-as-workflow inline state
  const [savingWorkflowOpen, setSavingWorkflowOpen] = useState(false);
  const [newWorkflowName, setNewWorkflowName] = useState('');

  // Project Memory state (cloud synced when signed in, localStorage fallback)
  const [localMemoryEntries, setLocalMemoryEntries] = useState<ProjectMemoryEntry[]>(() => loadProjectMemory());
  const memoryEntries = controlledMemoryEntries ?? localMemoryEntries;
  const setMemoryEntries = (
    updater: ProjectMemoryEntry[] | ((prev: ProjectMemoryEntry[]) => ProjectMemoryEntry[])
  ) => {
    if (onChangeMemoryEntries) {
      onChangeMemoryEntries(updater);
    } else {
      setLocalMemoryEntries(updater);
    }
  };

  const [memKind, setMemKind] = useState<MemoryEntryKind>('decision');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memScope, setMemScope] = useState<'global' | 'folder'>('folder');
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editingMemTitle, setEditingMemTitle] = useState('');
  const [editingMemContent, setEditingMemContent] = useState('');

  // Workflows state (cloud synced when signed in, localStorage fallback)
  const [localCustomWorkflows, setLocalCustomWorkflows] = useState<ReusableWorkflowSkill[]>(() => loadCustomWorkflows());
  const customWorkflows = controlledCustomWorkflows ?? localCustomWorkflows;
  const setCustomWorkflows = (
    updater: ReusableWorkflowSkill[] | ((prev: ReusableWorkflowSkill[]) => ReusableWorkflowSkill[])
  ) => {
    if (onChangeCustomWorkflows) {
      onChangeCustomWorkflows(updater);
    } else {
      setLocalCustomWorkflows(updater);
    }
  };

  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null);
  const [editWfName, setEditWfName] = useState('');
  const [editWfPurpose, setEditWfPurpose] = useState('');
  const [editWfSteps, setEditWfSteps] = useState<WorkflowStepDefinition[]>([]);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [capabilityNote, setCapabilityNote] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importWfRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const resp = await authorizedFetch('/api/ai/capabilities');
        if (!resp.ok || !active) return;
        const data = (await resp.json()) as {
          providers?: Array<{ id: string; label: string; configured: boolean }>;
        };
        if (!active || !Array.isArray(data.providers)) return;
        const ready = data.providers.filter((p) => p.configured).map((p) => p.label);
        if (ready.length > 0) {
          setCapabilityNote(`Ready: ${ready.join(' · ')}`);
        }
      } catch {
        // Silent fallback: keep UI uncluttered offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!onChangeMemoryEntries) {
      saveProjectMemory(memoryEntries);
    }
  }, [memoryEntries, onChangeMemoryEntries]);

  useEffect(() => {
    if (!onChangeCustomWorkflows) {
      saveCustomWorkflows(customWorkflows);
    }
  }, [customWorkflows, onChangeCustomWorkflows]);

  const activeBoards = useMemo(
    () => scenes.filter((s) => !s.isTrashed && !s.isArchived),
    [scenes]
  );

  const allWorkflows = useMemo(
    () => getAllWorkflows(customWorkflows),
    [customWorkflows]
  );

  const targetScene = useMemo(
    () => activeBoards.find((s) => s.id === targetSceneId) || null,
    [activeBoards, targetSceneId]
  );

  const enabledMemoryCount = useMemo(
    () => memoryEntries.filter((m) => m.enabled).length,
    [memoryEntries]
  );

  const handleFileAttach = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentName(file.name);
      setAttachmentText(String(reader.result || '').slice(0, 12000));
      setStatusNote(`Attached ${file.name}.`);
      setErrorMsg(null);
    };
    reader.onerror = () => {
      setErrorMsg('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleBuildPlan = async (override?: {
    prompt?: string;
    workflow?: ReusableWorkflowSkill | null;
    attachmentText?: string;
    attachmentName?: string;
  }) => {
    const rawPrompt = (override?.prompt ?? prompt).trim();
    const rawAttachment = override?.attachmentText ?? attachmentText;
    const rawAttachName = override?.attachmentName ?? attachmentName;

    if (!rawPrompt && !rawAttachment.trim()) {
      setErrorMsg('Describe what you are trying to accomplish or attach a file.');
      return;
    }

    setErrorMsg(null);
    setStatusNote(null);
    setExecutionResult(null);
    setSavingWorkflowOpen(false);
    setPlanning(true);

    const activeWorkflow =
      override?.workflow !== undefined
        ? override.workflow
        : selectedWorkflowId
        ? allWorkflows.find((w) => w.id === selectedWorkflowId) || null
        : null;

    const relevance = selectRelevantMemory(memoryEntries, {
      query: rawPrompt || rawAttachName,
      scopeKey: folderId || 'global',
      maxChars: 1600,
      maxEntries: 6,
    });
    setUsedMemoryEntries(relevance.selected);

    const digest = buildSelectiveWorkspaceDigest(activeBoards, {
      targetSceneId: targetScene?.id,
      query: rawPrompt,
      folderContexts,
    });

    let serverPlan: OperatorServerPlanPayload | null = null;
    let providerOutcome: AiExecutionOutcome = {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine (calque-local-v1)',
    };

    // Call server-side provider-independent operator endpoint for intent & step planning
    if (!activeWorkflow) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await authorizedFetch('/api/ai/operator', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            prompt: rawPrompt,
            speedProfile,
            attachmentName: rawAttachName || undefined,
            attachmentExcerpt: rawAttachment ? rawAttachment.slice(0, 4000) : undefined,
            memoryContext: relevance.formattedContext || undefined,
            workspaceDigest: digest,
            targetSceneTitle: targetScene?.title || undefined,
            targetSceneStudio: targetScene ? resolveSceneSubApp(targetScene) : undefined,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            ok?: boolean;
            aiPowered?: boolean;
            provider?: AiExecutionOutcome['provider'];
            model?: string;
            providerLabel?: string;
            plan?: OperatorServerPlanPayload;
          };
          if (data.ok && data.plan) {
            serverPlan = data.plan;
            providerOutcome = {
              mode: 'live-ai',
              provider: data.provider || 'gemini',
              model: data.model || 'gemini-helium',
              providerLabel: data.providerLabel || 'Gemini',
            };
          }
        } else {
          const errData = (await resp.json().catch(() => ({}))) as { reason?: string; error?: string };
          if (resp.status === 403) {
            setErrorMsg(errData.error || 'Workspace AI policy prevented planning.');
            setPlanning(false);
            return;
          }
          providerOutcome = {
            mode: 'local-engine',
            provider: 'local-deterministic',
            model: 'calque-local-v1',
            providerLabel: 'Local Engine',
            fallbackReason:
              errData.reason === 'unconfigured'
                ? 'Live AI not configured'
                : 'Live AI unavailable, using local planner',
          };
        }
      } catch {
        providerOutcome = {
          mode: 'local-engine',
          provider: 'local-deterministic',
          model: 'calque-local-v1',
          providerLabel: 'Local Engine',
          fallbackReason: 'Offline fallback',
        };
      } finally {
        window.clearTimeout(timer);
      }
    }

    const plan = buildExecutionPlan({
      prompt: rawPrompt || `Visualize ${rawAttachName || 'attached document'}`,
      attachmentName: rawAttachName || undefined,
      attachmentText: rawAttachment || undefined,
      targetScene,
      selectedMemoryIds: relevance.selected.map((m) => m.id),
      workflow: activeWorkflow,
      serverPlan,
      providerOutcome,
    });

    setActivePlan(plan);
    setPlanning(false);
  };

  const handleTogglePlanStep = (stepId: string) => {
    setActivePlan((prev) =>
      prev
        ? {
            ...prev,
            operations: prev.operations.map((op) =>
              op.id === stepId ? { ...op, enabled: !op.enabled } : op
            ),
          }
        : null
    );
  };

  const handleExecutePlan = async () => {
    if (!activePlan || !canEditWorkspace || executing) return;
    setExecuting(true);
    setLiveProgress(null);
    setErrorMsg(null);

    try {
      const result = await executeWorkspacePlanAsync(
        activePlan,
        {
          folderId,
          author,
          allScenes: activeBoards,
          attachmentName: attachmentName || undefined,
          attachmentText: attachmentText || undefined,
        },
        (progress) => {
          setLiveProgress(progress);
          setActivePlan((prev) =>
            prev ? { ...prev, operations: progress.operations } : prev
          );
        },
        { stepDelayMs: 95 }
      );

      if (result.createdScenes.length > 0) {
        // Persist generated boards cleanly without forcing user away from review card
        onCommitScenes(result.createdScenes, result.createdScenes[0].id, false);
      }
      for (const updated of result.updatedScenes) {
        onApplyUpdatedScene(updated);
      }
      if (result.workflowDraft) {
        const saved = createCustomWorkflow(customWorkflows, result.workflowDraft);
        setCustomWorkflows(saved.list);
        setStatusNote(`Saved reusable workflow "${saved.created.name}" to your Workflows tab.`);
      }
      if (selectedWorkflowId && !customWorkflows.every((w) => w.id !== selectedWorkflowId)) {
        const passCount = result.validationIssues.filter((v) => v.severity === 'pass').length;
        setCustomWorkflows((prev) =>
          recordWorkflowExecution(prev, selectedWorkflowId, {
            promptSummary: activePlan.prompt.slice(0, 120),
            providerLabel: result.providerOutcome.providerLabel,
            outcome: result.ok ? 'completed' : 'failed',
            artifactsCreated: result.createdScenes.length,
            artifactsUpdated: result.updatedScenes.length,
            validationSummary: `${passCount}/${result.validationIssues.length} checks passed`,
          })
        );
      }

      setLastUndoMap(result.undoSnapshots);
      setExecutionResult(result);
      setActivePlan(null);
      setLiveProgress(null);
      setNewWorkflowName(
        activePlan.prompt.slice(0, 48).replace(/\s+$/, '') || 'Custom Workflow'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Execution failed unexpectedly.');
    } finally {
      setExecuting(false);
    }
  };

  const handleUndoLastRun = () => {
    const snapshots = Object.values(lastUndoMap);
    if (snapshots.length === 0) return;
    for (const snap of snapshots) {
      onApplyUpdatedScene(snap);
    }
    setLastUndoMap({});
    setStatusNote(`Reverted ${snapshots.length} board${snapshots.length === 1 ? '' : 's'} to before the AI run.`);
  };

  const handleSaveAsWorkflow = () => {
    if (!executionResult) return;
    const name = newWorkflowName.trim() || 'Saved AI Workflow';
    const basePrompt = prompt.trim() || 'Reusable workspace workflow';
    const steps =
      executionResult.updatedScenes.length > 0
        ? [
            {
              id: `step_${Date.now().toString(36)}`,
              title: 'Apply studio improvement',
              description: 'Run targeted improvement pass on selected board with undo snapshot.',
              kind: 'run-studio-skill' as const,
              targetStudio: 'workspace' as const,
              approvalRequired: true,
              dependsOn: [],
            },
            {
              id: `step_${Date.now().toString(36)}_val`,
              title: 'Validate updated board',
              description: 'Verify board structure and quality checks after edits.',
              kind: 'validate-artifacts' as const,
              targetStudio: 'workspace' as const,
              approvalRequired: false,
              dependsOn: [],
            },
          ]
        : [
            {
              id: `step_${Date.now().toString(36)}`,
              title: 'Build linked outcome boards',
              description: `Generate editable boards from: ${basePrompt.slice(0, 120)}`,
              kind: attachmentText ? ('parse-source-to-diagram' as const) : ('compile-linked-suite' as const),
              targetStudio: 'workspace' as const,
              approvalRequired: false,
              dependsOn: [],
            },
            {
              id: `step_${Date.now().toString(36)}_val`,
              title: 'Validate generated artifacts',
              description: 'Check DSL, BPMN health, contrast, or schedule dependencies.',
              kind: 'validate-artifacts' as const,
              targetStudio: 'workspace' as const,
              approvalRequired: false,
              dependsOn: [],
            },
          ];

    const created = createCustomWorkflow(customWorkflows, {
      name,
      purpose: basePrompt.slice(0, 200),
      intent: executionResult.updatedScenes.length > 0 ? 'board-improve' : 'suite-build',
      examplePrompt: basePrompt,
      steps,
    });
    setCustomWorkflows(created.list);
    setSavingWorkflowOpen(false);
    setStatusNote(`Saved "${created.created.name}" to Workflows.`);
  };

  const handleApplyStarter = (starter: (typeof STARTER_ACTIONS)[number]) => {
    setActiveTab('compose');
    setPrompt(starter.prompt);
    setSelectedWorkflowId(starter.workflowId);
    setExecutionResult(null);
    setActivePlan(null);
    setErrorMsg(null);
    if (starter.id === 'doc-to-visual' && !attachmentText) {
      setAttachmentName('sample-workspace.sql');
      setAttachmentText(SAMPLE_QUICK_SQL);
      setStatusNote('Loaded sample SQL schema. Replace with your own file anytime.');
    }
    if (starter.id === 'canvas-to-better-outcome' && !targetSceneId && activeBoards[0]) {
      setTargetSceneId(activeBoards[0].id);
    }
  };

  const handleRunSavedWorkflow = (wf: ReusableWorkflowSkill) => {
    setActiveTab('compose');
    setSelectedWorkflowId(wf.id);
    setPrompt(wf.examplePrompt || wf.purpose);
    if (wf.intent === 'board-improve' && !targetSceneId && activeBoards[0]) {
      setTargetSceneId(activeBoards[0].id);
    }
    void handleBuildPlan({
      prompt: wf.examplePrompt || wf.purpose,
      workflow: wf,
    });
  };

  const handleExportWorkflow = (wf: ReusableWorkflowSkill) => {
    const json = exportWorkflowToJson(wf);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${wf.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.workflow.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportWorkflowFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = importWorkflowFromJson(String(reader.result || ''));
      if (!parsed.ok) {
        setErrorMsg(parsed.error);
        return;
      }
      const created = createCustomWorkflow(customWorkflows, parsed.draft);
      setCustomWorkflows(created.list);
      setErrorMsg(null);
      setStatusNote(`Imported workflow "${created.created.name}".`);
    };
    reader.readAsText(file);
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;
    setMemoryEntries((prev) =>
      addMemoryEntry(prev, {
        scopeKey: memScope === 'folder' ? folderId || 'global' : 'global',
        kind: memKind,
        title: memTitle,
        content: memContent,
      })
    );
    setMemTitle('');
    setMemContent('');
  };

  return (
    <section
      aria-label="AI Workspace Command"
      data-testid="outcome-command-panel"
      className="rounded-[12px] bg-[var(--velum-surface)] border border-[var(--velum-border)] transition-colors"
    >
      {/* Top Bar: Clean Question & Minimal Tab Switcher */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] flex items-center justify-center shrink-0">
            <CalqueAiOrb stirring={planning || executing} size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-[15px] sm:text-[16px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)] leading-snug">
              What are you trying to accomplish?
            </h2>
            <p className="text-[12px] text-[var(--velum-ink-muted)] leading-snug">
              Describe an outcome, attach specs, or improve an existing board — review the plan before anything runs.
            </p>
          </div>
        </div>

        <CalqueGlidingTabs<'compose' | 'workflows' | 'memory'>
          ariaLabel="AI workspace views"
          value={activeTab}
          onChange={setActiveTab}
          className="!p-0.5 !rounded-[8px] shrink-0"
          buttonClassName="px-2.5 h-7 rounded-[6px] text-[12px] tabular-nums"
          items={[
            { id: 'compose', label: 'Create & Run', testId: 'outcome-tab-compose' },
            { id: 'workflows', label: `Workflows (${allWorkflows.length})`, testId: 'outcome-tab-workflows' },
            { id: 'memory', label: `Memory (${enabledMemoryCount})`, testId: 'outcome-tab-memory' },
          ]}
        />
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 space-y-3.5">
        {errorMsg && (
          <div
            role="alert"
            className="px-3 py-2 rounded-[8px] border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-[12.5px] text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="text-red-600 dark:text-red-300 hover:opacity-75 cursor-pointer"
            >
              <IconClose size={13} />
            </button>
          </div>
        )}

        {statusNote && (
          <div className="px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink-secondary)] flex items-center justify-between gap-2">
            <span>{statusNote}</span>
            <button
              type="button"
              onClick={() => setStatusNote(null)}
              aria-label="Dismiss note"
              className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
            >
              <IconClose size={12} />
            </button>
          </div>
        )}

        {/* TAB 1: COMPOSE, PLAN, EXECUTE & REVIEW */}
        {activeTab === 'compose' && (
          <div className="space-y-3">
            <div className="space-y-2">
              <textarea
                aria-label="Describe your goal"
                data-testid="outcome-prompt-input"
                rows={2}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (selectedWorkflowId) setSelectedWorkflowId(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleBuildPlan();
                  }
                }}
                placeholder="Describe your goal — e.g., design a checkout service, process flow, and roadmap..."
                className="w-full px-3.5 py-2.5 text-[13.5px] leading-relaxed rounded-[9px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] resize-y min-h-[76px]"
              />

              {/* Compact Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".sql,.prisma,.tf,.hcl,.yaml,.yml,.json,.mmd,.mermaid,.md,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileAttach(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    data-testid="outcome-attach-btn"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <IconUpload size={13} />
                    <span>{attachmentName ? attachmentName : 'Attach file'}</span>
                  </button>
                  {attachmentName && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttachmentName('');
                        setAttachmentText('');
                      }}
                      aria-label="Remove attached file"
                      className="text-[11.5px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}

                  {activeBoards.length > 0 && (
                    <select
                      aria-label="Target existing board (optional)"
                      data-testid="outcome-target-board"
                      value={targetSceneId}
                      onChange={(e) => setTargetSceneId(e.target.value)}
                      className="h-8 pl-2.5 pr-7 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink-secondary)] focus:outline-none focus:border-[var(--velum-accent-brand)] max-w-[200px]"
                    >
                      <option value="">New linked outcome</option>
                      {activeBoards.slice(0, 30).map((b) => (
                        <option key={b.id} value={b.id}>
                          Board: {b.title}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    aria-label="AI speed profile"
                    data-testid="outcome-speed-select"
                    value={speedProfile}
                    onChange={(e) => setSpeedProfile(normalizeAiSpeedProfile(e.target.value))}
                    className="h-8 pl-2.5 pr-6 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink-secondary)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    title="Choose model routing speed vs reasoning depth (with automatic fallback)"
                  >
                    <option value="auto">AI: Auto</option>
                    <option value="fast">AI: Fast</option>
                    <option value="balanced">AI: Balanced</option>
                  </select>
                </div>

                <button
                  type="button"
                  data-testid="outcome-plan-btn"
                  disabled={planning || executing || !canEditWorkspace}
                  onClick={() => {
                    playTactileSound('pop');
                    void handleBuildPlan();
                  }}
                  className="t-raise oc-btn-push h-8 px-3.5 rounded-[7px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                >
                  {planning ? (
                    <>
                      <CalqueAiDots />
                      <span>Planning</span>
                    </>
                  ) : (
                    <>
                      <span>Plan &amp; Preview</span>
                      <IconArrowRight size={13} />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Quiet Starter Row */}
            {!activePlan && !executionResult && (
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 pt-1 text-[12px]">
                <span className="text-[var(--velum-ink-muted)] font-medium">Start with:</span>
                {STARTER_ACTIONS.map((starter) => (
                  <button
                    key={starter.id}
                    type="button"
                    data-testid={`outcome-starter-${starter.id}`}
                    onClick={() => handleApplyStarter(starter)}
                    className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] font-medium underline-offset-4 hover:underline cursor-pointer transition-colors"
                  >
                    {starter.label}
                  </button>
                ))}
                {capabilityNote && (
                  <span
                    data-testid="outcome-capability-note"
                    className="sm:ml-auto text-[11px] text-[var(--velum-ink-muted)] truncate max-w-full"
                  >
                    {capabilityNote}
                  </span>
                )}
              </div>
            )}

            {/* Editable Step Plan Review & Live Execution Stream */}
            {activePlan && (
              <div
                data-testid="outcome-plan-review"
                className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                        {activePlan.intentLabel}
                      </h3>
                      <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] tabular-nums">
                        {formatProviderAttribution(activePlan.providerOutcome)}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
                      {executing && liveProgress?.activeOperationTitle
                        ? `Running step ${Math.min(liveProgress.completedEnabledSteps + 1, liveProgress.totalEnabledSteps)} of ${liveProgress.totalEnabledSteps}: ${liveProgress.activeOperationTitle}`
                        : activePlan.reasoningSummary}
                    </p>
                  </div>
                  {!executing && (
                    <button
                      type="button"
                      onClick={() => setActivePlan(null)}
                      aria-label="Cancel plan"
                      className="text-[12px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {executing && liveProgress && liveProgress.totalEnabledSteps > 0 && (
                  <div
                    data-testid="outcome-live-progress"
                    className="space-y-1"
                    aria-live="polite"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                      <span>Live multi-step execution</span>
                      <span>
                        {liveProgress.completedEnabledSteps}/{liveProgress.totalEnabledSteps} steps
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--velum-accent-brand)] transition-all duration-200"
                        style={{
                          width: `${Math.max(
                            8,
                            Math.round((liveProgress.completedEnabledSteps / liveProgress.totalEnabledSteps) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <ul className="space-y-1.5" aria-label="Execution steps">
                  {activePlan.operations.map((op, idx) => {
                    const stepStatus = op.status || 'pending';
                    return (
                      <li
                        key={op.id}
                        data-testid={`outcome-step-${op.id}`}
                        data-step-status={stepStatus}
                        className={`flex items-start gap-2.5 px-3 py-2 rounded-[8px] border transition-colors ${
                          stepStatus === 'running'
                            ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-surface)]'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface)]'
                        }`}
                      >
                        {executing ? (
                          <span
                            className="mt-0.5 w-4 h-4 flex items-center justify-center shrink-0"
                            aria-label={`Step status: ${stepStatus}`}
                          >
                            {stepStatus === 'running' ? (
                              <span className="w-2.5 h-2.5 rounded-full border-2 border-[var(--velum-accent-brand)] border-t-transparent animate-spin" />
                            ) : stepStatus === 'completed' ? (
                              <IconCheck size={13} className="text-emerald-600 dark:text-emerald-400" />
                            ) : stepStatus === 'failed' ? (
                              <IconClose size={12} className="text-red-600 dark:text-red-400" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-border-strong)]" />
                            )}
                          </span>
                        ) : (
                          <CalqueCheckbox
                            checked={op.enabled}
                            onChange={() => handleTogglePlanStep(op.id)}
                            ariaLabel={`Toggle step ${idx + 1}: ${op.title}`}
                            className="mt-0.5"
                          />
                        )}
                        <label
                          htmlFor={executing ? undefined : `plan-step-${op.id}`}
                          className={`min-w-0 flex-1 ${executing ? '' : 'cursor-pointer'}`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[12.5px] font-semibold text-[var(--velum-ink)] tabular-nums">
                              {idx + 1}. {op.title}
                            </span>
                            {stepStatus === 'running' && (
                              <span className="text-[11px] font-medium text-[var(--velum-accent-brand)]">
                                Running…
                              </span>
                            )}
                            {op.approvalRequired && stepStatus === 'pending' && (
                              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                Requires review (undo saved)
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[var(--velum-ink-muted)] mt-0.5">
                            {op.outputSummary || op.description}
                          </p>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                {usedMemoryEntries.length > 0 && (
                  <p className="text-[11.5px] text-[var(--velum-ink-muted)] tabular-nums">
                    Using {usedMemoryEntries.length} relevant project memory{' '}
                    {usedMemoryEntries.length === 1 ? 'note' : 'notes'}:{' '}
                    {usedMemoryEntries.map((m) => m.title).join(', ')}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  {!executing && (
                    <button
                      type="button"
                      onClick={() => setActivePlan(null)}
                      className="h-8 px-3 rounded-[7px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="outcome-execute-btn"
                    disabled={executing || activePlan.operations.every((o) => !o.enabled)}
                    onClick={() => void handleExecutePlan()}
                    className="h-8 px-4 rounded-[7px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <IconCheck size={13} />
                    <span>{executing ? 'Running steps…' : 'Run Plan'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Execution Result & Review Card */}
            {executionResult && (
              <div
                data-testid="outcome-result-card"
                className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                        Outcome Ready
                      </h3>
                      <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        {formatProviderAttribution(executionResult.providerOutcome)}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
                      {executionResult.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {Object.keys(lastUndoMap).length > 0 && (
                      <button
                        type="button"
                        data-testid="outcome-undo-btn"
                        onClick={handleUndoLastRun}
                        className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <IconUndo size={12} />
                        Undo Changes
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="outcome-save-workflow-toggle"
                      onClick={() => setSavingWorkflowOpen((v) => !v)}
                      className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-accent-brand)] cursor-pointer"
                    >
                      Save as Workflow
                    </button>
                  </div>
                </div>

                {savingWorkflowOpen && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      aria-label="Workflow name"
                      value={newWorkflowName}
                      onChange={(e) => setNewWorkflowName(e.target.value)}
                      placeholder="Workflow name..."
                      className="flex-1 min-w-[200px] h-8 px-2.5 rounded-[7px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                    <button
                      type="button"
                      data-testid="outcome-confirm-save-workflow"
                      onClick={handleSaveAsWorkflow}
                      className="h-8 px-3 rounded-[7px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[12px] font-medium cursor-pointer"
                    >
                      Save Workflow
                    </button>
                  </div>
                )}

                {/* Created & Updated Boards + Cross-Studio Quick Jump */}
                {(executionResult.createdScenes.length > 0 || executionResult.updatedScenes.length > 0) && (() => {
                  const quickLinks = buildCrossStudioBoardLinks(
                    executionResult.createdScenes,
                    executionResult.updatedScenes
                  );
                  return (
                    <div className="space-y-2">
                      {quickLinks.length > 1 && (
                        <div
                          data-testid="outcome-cross-studio-links"
                          className="flex flex-wrap items-center gap-1.5 text-[11.5px]"
                        >
                          <span className="text-[var(--velum-ink-muted)] font-medium mr-1">
                            Jump to studio:
                          </span>
                          {quickLinks.map((link) => (
                            <button
                              key={`jump_${link.sceneId}`}
                              type="button"
                              data-testid={`outcome-studio-jump-${link.studio}`}
                              onClick={() => onOpenScene(link.sceneId)}
                              className="h-6.5 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)] hover:text-[var(--velum-accent-brand)] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                            >
                              {link.studioLabel}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[...executionResult.createdScenes, ...executionResult.updatedScenes].map((scene) => {
                          const isUpdated = executionResult.updatedScenes.some((u) => u.id === scene.id);
                          return (
                            <div
                              key={scene.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)]"
                            >
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                                  {scene.title}
                                </div>
                                <div className="text-[11px] text-[var(--velum-ink-muted)]">
                                  {isUpdated ? 'Updated' : 'Created'} · {SUB_APP_DEFINITIONS[resolveSceneSubApp(scene)].name}
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`outcome-open-scene-${scene.id}`}
                                onClick={() => onOpenScene(scene.id)}
                                className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer shrink-0"
                              >
                                Open
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Validation Checks */}
                {executionResult.validationIssues.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-[var(--velum-border)]">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Validation Checks
                    </div>
                    <ul className="space-y-1">
                      {executionResult.validationIssues.map((issue) => (
                        <li
                          key={issue.id}
                          className="text-[12px] flex items-center justify-between gap-2 text-[var(--velum-ink-secondary)]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                issue.severity === 'pass'
                                  ? 'bg-emerald-600 dark:bg-emerald-400'
                                  : 'bg-amber-600 dark:bg-amber-400'
                              }`}
                            />
                            <span className="truncate">
                              <strong className="font-medium text-[var(--velum-ink)]">{issue.scope}:</strong>{' '}
                              {issue.message}
                            </span>
                          </div>
                          {issue.severity !== 'pass' && (executionResult.createdScenes[0] || executionResult.updatedScenes[0]) && (
                            <button
                              type="button"
                              onClick={() => {
                                const target = executionResult.createdScenes[0] || executionResult.updatedScenes[0];
                                setTargetSceneId(target.id);
                                const fixPrompt = `Fix validation issue on ${issue.scope}: ${issue.message}`;
                                setPrompt(fixPrompt);
                                void handleBuildPlan({ prompt: fixPrompt });
                              }}
                              className="text-[11px] font-medium text-[var(--velum-accent-brand)] hover:underline shrink-0 cursor-pointer"
                            >
                              Fix with AI
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REUSABLE WORKFLOWS & SKILLS */}
        {activeTab === 'workflows' && (
          <div className="space-y-3" data-testid="outcome-workflows-view">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-[var(--velum-ink-secondary)]">
                Reusable, versioned workflows with ordered steps, approval checkpoints, and run history.
              </p>
              <div className="flex items-center gap-2">
                <input
                  ref={importWfRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportWorkflowFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => importWfRef.current?.click()}
                  className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <IconUpload size={12} />
                  Import JSON
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {allWorkflows.map((wf) => {
                const isEditing = editingWorkflowId === wf.id;
                const showHistory = expandedHistoryId === wf.id;
                return (
                  <div
                    key={wf.id}
                    data-testid={`workflow-card-${wf.id}`}
                    className={`rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-bg)] p-3 flex flex-col justify-between gap-2.5 ${
                      isEditing ? 'md:col-span-2 border-[var(--velum-border-strong)]' : ''
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5" data-testid={`workflow-editor-${wf.id}`}>
                        <input
                          type="text"
                          aria-label="Workflow name"
                          data-testid="workflow-edit-name"
                          value={editWfName}
                          onChange={(e) => setEditWfName(e.target.value)}
                          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12.5px] text-[var(--velum-ink)]"
                        />
                        <textarea
                          rows={2}
                          aria-label="Workflow purpose"
                          value={editWfPurpose}
                          onChange={(e) => setEditWfPurpose(e.target.value)}
                          className="w-full p-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)]"
                        />

                        {/* Inline Step Editor */}
                        <div className="space-y-1.5 pt-1 border-t border-[var(--velum-border)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] tabular-nums">
                              Steps ({editWfSteps.length})
                            </span>
                            <button
                              type="button"
                              data-testid="workflow-add-step-btn"
                              onClick={() => setEditWfSteps((prev) => addWorkflowStep(prev))}
                              className="text-[11px] font-medium text-[var(--velum-accent-brand)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <IconPlus size={11} />
                              Add step
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            {editWfSteps.map((step, sIdx) => (
                              <div
                                key={step.id}
                                data-testid={`workflow-edit-step-${sIdx}`}
                                className="p-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-1.5"
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-mono text-[var(--velum-ink-muted)] tabular-nums shrink-0">
                                    {sIdx + 1}.
                                  </span>
                                  <input
                                    type="text"
                                    aria-label={`Step ${sIdx + 1} title`}
                                    value={step.title}
                                    onChange={(e) =>
                                      setEditWfSteps((prev) =>
                                        updateWorkflowStep(prev, step.id, { title: e.target.value })
                                      )
                                    }
                                    className="flex-1 min-w-0 h-7 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] font-medium text-[var(--velum-ink)]"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Move step ${sIdx + 1} up`}
                                    disabled={sIdx === 0}
                                    onClick={() => setEditWfSteps((prev) => moveWorkflowStep(prev, step.id, 'up'))}
                                    className="w-6 h-6 rounded-[4px] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink-secondary)] disabled:opacity-35 cursor-pointer"
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Move step ${sIdx + 1} down`}
                                    disabled={sIdx === editWfSteps.length - 1}
                                    onClick={() => setEditWfSteps((prev) => moveWorkflowStep(prev, step.id, 'down'))}
                                    className="w-6 h-6 rounded-[4px] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink-secondary)] disabled:opacity-35 cursor-pointer"
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Remove step ${sIdx + 1}`}
                                    disabled={editWfSteps.length <= 1}
                                    onClick={() => setEditWfSteps((prev) => removeWorkflowStep(prev, step.id))}
                                    className="w-6 h-6 rounded-[4px] border border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                                  >
                                    <IconTrash size={11} />
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  aria-label={`Step ${sIdx + 1} description`}
                                  value={step.description}
                                  onChange={(e) =>
                                    setEditWfSteps((prev) =>
                                      updateWorkflowStep(prev, step.id, { description: e.target.value })
                                    )
                                  }
                                  className="w-full h-6.5 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px] text-[var(--velum-ink-secondary)]"
                                />
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                  <select
                                    aria-label={`Step ${sIdx + 1} target studio`}
                                    value={step.targetStudio || 'workspace'}
                                    onChange={(e) =>
                                      setEditWfSteps((prev) =>
                                        updateWorkflowStep(prev, step.id, {
                                          targetStudio: e.target.value as WorkflowStepDefinition['targetStudio'],
                                        })
                                      )
                                    }
                                    className="h-6 px-1.5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px] text-[var(--velum-ink-secondary)]"
                                  >
                                    <option value="workspace">All studios</option>
                                    <option value="sketch">Trace</option>
                                    <option value="workshop">Huddle</option>
                                    <option value="architect">Schema</option>
                                    <option value="frame">Frame</option>
                                    <option value="flow">Flow</option>
                                    <option value="atlas">Atlas</option>
                                    <option value="plan">Plan</option>
                                    <option value="deck">Deck</option>
                                  </select>
                                  <CalqueCheckbox
                                    checked={step.approvalRequired}
                                    onChange={(next) =>
                                      setEditWfSteps((prev) =>
                                        updateWorkflowStep(prev, step.id, { approvalRequired: next })
                                      )
                                    }
                                    label="Approval gate"
                                    className="text-[var(--velum-ink-secondary)]"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingWorkflowId(null)}
                            className="h-7 px-2.5 text-[11.5px] text-[var(--velum-ink-muted)] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            data-testid="workflow-save-btn"
                            onClick={() => {
                              const cleanedSteps = editWfSteps
                                .filter((s) => s.title.trim())
                                .map((s) => ({ ...s, title: s.title.trim(), description: s.description.trim() }));
                              setCustomWorkflows((prev) =>
                                updateCustomWorkflow(prev, wf.id, {
                                  name: editWfName,
                                  purpose: editWfPurpose,
                                  steps: cleanedSteps.length > 0 ? cleanedSteps : wf.steps,
                                })
                              );
                              setEditingWorkflowId(null);
                              setStatusNote(`Saved "${editWfName.trim() || wf.name}" v${wf.version + 1}.`);
                            }}
                            className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[11.5px] font-medium cursor-pointer"
                          >
                            Save v{wf.version + 1}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[13px] font-semibold text-[var(--velum-ink)] leading-snug">
                              {wf.name}
                            </h3>
                            <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums shrink-0">
                              v{wf.version} · {wf.isBuiltIn ? 'Built-in' : 'Custom'}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-1 leading-relaxed">
                            {wf.purpose}
                          </p>
                          <p className="text-[11px] text-[var(--velum-ink-muted)] mt-1.5 tabular-nums">
                            {wf.steps.length} step{wf.steps.length === 1 ? '' : 's'} ·{' '}
                            {wf.history.length} run{wf.history.length === 1 ? '' : 's'}
                          </p>
                        </div>

                        {showHistory && wf.history.length > 0 && (
                          <div className="pt-2 border-t border-[var(--velum-border)] space-y-1">
                            {wf.history.slice(0, 3).map((run) => (
                              <div
                                key={run.id}
                                className="text-[11px] text-[var(--velum-ink-secondary)] flex items-center justify-between gap-2"
                              >
                                <span className="truncate">{run.promptSummary}</span>
                                <span className="text-[var(--velum-ink-muted)] shrink-0 tabular-nums">
                                  {run.validationSummary}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => {
                                const dup = duplicateWorkflowAsCustom(customWorkflows, wf);
                                setCustomWorkflows(dup.list);
                                setStatusNote(`Duplicated as editable custom workflow "${dup.created.name}".`);
                              }}
                              className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                            >
                              Duplicate
                            </button>
                            {!wf.isBuiltIn && (
                              <button
                                type="button"
                                data-testid={`workflow-edit-btn-${wf.id}`}
                                onClick={() => {
                                  setEditingWorkflowId(wf.id);
                                  setEditWfName(wf.name);
                                  setEditWfPurpose(wf.purpose);
                                  setEditWfSteps(wf.steps.map((s) => ({ ...s, dependsOn: [...s.dependsOn] })));
                                }}
                                className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleExportWorkflow(wf)}
                              aria-label={`Export ${wf.name}`}
                              className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <IconDownload size={11} />
                              JSON
                            </button>
                            {wf.history.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedHistoryId(showHistory ? null : wf.id)}
                                className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                              >
                                {showHistory ? 'Hide runs' : 'History'}
                              </button>
                            )}
                            {!wf.isBuiltIn && (
                              <button
                                type="button"
                                onClick={() => setCustomWorkflows((prev) => deleteCustomWorkflow(prev, wf.id))}
                                aria-label={`Delete ${wf.name}`}
                                className="text-red-600 dark:text-red-400 hover:opacity-80 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRunSavedWorkflow(wf)}
                            className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[11.5px] font-medium cursor-pointer"
                          >
                            Run
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: TRANSPARENT PROJECT CONTEXT & MEMORY */}
        {activeTab === 'memory' && (
          <div className="space-y-3" data-testid="outcome-memory-view">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-[var(--velum-ink-secondary)]">
                {cloudSyncEnabled
                  ? 'Synced to your Firestore workspace with local offline fallback. Only the most relevant enabled notes are included in AI context.'
                  : 'Saved locally in your browser. Sign in to sync across devices; only relevant enabled notes are sent with AI requests.'}
              </p>
              {syncStatusLabel && (
                <span
                  data-testid="memory-sync-status"
                  className="text-[11px] font-medium text-[var(--velum-ink-muted)] shrink-0"
                >
                  {syncStatusLabel}
                </span>
              )}
            </div>

            <form
              onSubmit={handleAddMemory}
              className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-bg)] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Memory type"
                  value={memKind}
                  onChange={(e) => setMemKind(e.target.value as MemoryEntryKind)}
                  className="h-8 px-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)]"
                >
                  {(Object.keys(MEMORY_KIND_LABELS) as MemoryEntryKind[]).map((k) => (
                    <option key={k} value={k}>
                      {MEMORY_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Memory scope"
                  value={memScope}
                  onChange={(e) => setMemScope(e.target.value as 'global' | 'folder')}
                  className="h-8 px-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)]"
                >
                  <option value="folder">This workspace folder</option>
                  <option value="global">All workspaces</option>
                </select>
                <input
                  type="text"
                  data-testid="memory-title-input"
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="Short title (e.g., Auth uses JWT + refresh cookies)"
                  className="flex-1 min-w-[200px] h-8 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  data-testid="memory-content-input"
                  value={memContent}
                  onChange={(e) => setMemContent(e.target.value)}
                  placeholder="Details, rationale, or convention the AI should remember..."
                  className="flex-1 min-w-[220px] h-8 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                />
                <button
                  type="submit"
                  data-testid="memory-add-btn"
                  disabled={!memTitle.trim() || !memContent.trim()}
                  className="h-8 px-3 rounded-[6px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <IconPlus size={12} />
                  Add Note
                </button>
              </div>
            </form>

            {memoryEntries.length === 0 ? (
              <p className="text-[12px] text-[var(--velum-ink-muted)] py-2">
                No project memory notes yet. Add an objective, decision, or convention above to stop repeating context.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {memoryEntries.map((entry) => {
                  const isEditing = editingMemId === entry.id;
                  return (
                    <li
                      key={entry.id}
                      className="px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] space-y-1.5"
                    >
                      {isEditing ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={editingMemTitle}
                            onChange={(e) => setEditingMemTitle(e.target.value)}
                            className="w-full h-7 px-2 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)]"
                          />
                          <input
                            type="text"
                            value={editingMemContent}
                            onChange={(e) => setEditingMemContent(e.target.value)}
                            className="w-full h-7 px-2 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMemId(null)}
                              className="text-[11.5px] text-[var(--velum-ink-muted)] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMemoryEntries((prev) =>
                                  updateMemoryEntry(prev, entry.id, {
                                    title: editingMemTitle,
                                    content: editingMemContent,
                                  })
                                );
                                setEditingMemId(null);
                              }}
                              className="text-[11.5px] font-medium text-[var(--velum-accent-brand)] cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <CalqueCheckbox
                              checked={entry.enabled}
                              ariaLabel={`Include ${entry.title} in AI context`}
                              onChange={() => setMemoryEntries((prev) => toggleMemoryEntry(prev, entry.id))}
                              className="mt-0.5"
                            />
                            <div className={`min-w-0 ${entry.enabled ? '' : 'opacity-55'}`}>
                              <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                                {entry.title}{' '}
                                <span className="font-normal text-[11px] text-[var(--velum-ink-muted)]">
                                  · {MEMORY_KIND_LABELS[entry.kind]}
                                </span>
                              </div>
                              <p className="text-[11.5px] text-[var(--velum-ink-secondary)]">
                                {entry.content}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemId(entry.id);
                                setEditingMemTitle(entry.title);
                                setEditingMemContent(entry.content);
                              }}
                              className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${entry.title}`}
                              onClick={() => setMemoryEntries((prev) => deleteMemoryEntry(prev, entry.id))}
                              className="text-[var(--velum-ink-muted)] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <IconTrash size={12} />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
