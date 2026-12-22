import type { AiSpeedProfile } from './aiProviderLayer';
import { normalizeAiSpeedProfile } from './aiProviderLayer';
import type { MemoryEntryKind, ProjectMemoryEntry } from './projectMemoryEngine';
import type {
  ReusableWorkflowSkill,
  WorkflowExecutionRecord,
  WorkflowStepDefinition,
} from './workflowSkillEngine';

export interface WorkspacePreferencesRecord {
  theme: 'light' | 'dark';
  aiSpeedProfile: AiSpeedProfile;
  updatedAt?: string;
}

const VALID_MEMORY_KINDS = new Set<MemoryEntryKind>([
  'objective',
  'decision',
  'convention',
  'status',
  'preference',
  'artifact',
]);

const VALID_WORKFLOW_INTENTS = new Set<ReusableWorkflowSkill['intent']>([
  'suite-build',
  'doc-import',
  'board-improve',
  'design-flow',
  'workflow-create',
]);

const VALID_STEP_KINDS = new Set<WorkflowStepDefinition['kind']>([
  'compile-linked-suite',
  'parse-source-to-diagram',
  'run-studio-skill',
  'validate-artifacts',
  'synthesize-summary',
  'create-workflow-definition',
]);

const VALID_STUDIOS = new Set<NonNullable<WorkflowStepDefinition['targetStudio']>>([
  'sketch',
  'workshop',
  'architect',
  'frame',
  'flow',
  'atlas',
  'plan',
  'deck',
  'workspace',
]);

function parseIsoMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value.trim() : '';
  return (s || fallback).slice(0, maxLen);
}

function cleanDocId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now().toString(36)}`;
}

export function sanitizeMemoryEntryForCloud(
  entry: ProjectMemoryEntry
): Omit<ProjectMemoryEntry, 'tags'> & { tags: string[] } {
  const kind: MemoryEntryKind = VALID_MEMORY_KINDS.has(entry.kind) ? entry.kind : 'decision';
  return {
    id: cleanDocId(entry.id, 'mem'),
    scopeKey: clampStr(entry.scopeKey, 128, 'global'),
    kind,
    title: clampStr(entry.title, 100, 'Project Note'),
    content: clampStr(entry.content, 800, 'Context note'),
    tags: Array.isArray(entry.tags)
      ? entry.tags
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .slice(0, 8)
          .map((t) => t.trim().slice(0, 40))
      : [],
    enabled: Boolean(entry.enabled),
    updatedAt: clampStr(entry.updatedAt, 64, new Date().toISOString()),
  };
}

export function sanitizeWorkflowForCloud(wf: ReusableWorkflowSkill): {
  id: string;
  name: string;
  purpose: string;
  intent: ReusableWorkflowSkill['intent'];
  examplePrompt: string;
  steps: WorkflowStepDefinition[];
  expectedOutputs: string[];
  validationRules: string[];
  version: number;
  history: WorkflowExecutionRecord[];
  clientUpdatedAt: string;
} {
  const intent = VALID_WORKFLOW_INTENTS.has(wf.intent) ? wf.intent : 'suite-build';
  const rawSteps = Array.isArray(wf.steps) && wf.steps.length > 0 ? wf.steps : [];
  const steps: WorkflowStepDefinition[] = rawSteps.slice(0, 16).map((s, idx) => {
    const cleanStep: WorkflowStepDefinition = {
      id: cleanDocId(s?.id || `step_${idx + 1}`, 'step'),
      title: clampStr(s?.title, 120, `Step ${idx + 1}`),
      description: clampStr(s?.description, 300, 'Execute step'),
      kind: VALID_STEP_KINDS.has(s?.kind) ? s.kind : 'compile-linked-suite',
      targetStudio:
        s?.targetStudio && VALID_STUDIOS.has(s.targetStudio) ? s.targetStudio : 'workspace',
      approvalRequired: Boolean(s?.approvalRequired),
      dependsOn: Array.isArray(s?.dependsOn)
        ? s.dependsOn.filter((d): d is string => typeof d === 'string' && d.trim().length > 0).slice(0, 8)
        : [],
    };
    if (typeof s?.skillId === 'string' && s.skillId.trim()) {
      cleanStep.skillId = s.skillId.trim().slice(0, 80);
    }
    return cleanStep;
  });

  if (steps.length === 0) {
    steps.push({
      id: 'step_1',
      title: 'Generate linked artifacts',
      description: 'Execute workflow objective.',
      kind: 'compile-linked-suite',
      targetStudio: 'workspace',
      approvalRequired: false,
      dependsOn: [],
    });
  }

  const history: WorkflowExecutionRecord[] = (Array.isArray(wf.history) ? wf.history : [])
    .slice(0, 20)
    .map((run, idx) => ({
      id: cleanDocId(run?.id || `run_${idx + 1}`, 'run'),
      workflowId: cleanDocId(wf.id, 'wf'),
      timestamp: clampStr(run?.timestamp, 64, new Date().toISOString()),
      promptSummary: clampStr(run?.promptSummary, 160, 'Workflow run'),
      providerLabel: clampStr(run?.providerLabel, 80, 'Local Engine'),
      outcome: run?.outcome === 'failed' ? 'failed' : 'completed',
      artifactsCreated: Number.isFinite(run?.artifactsCreated) ? Math.max(0, Math.round(run.artifactsCreated)) : 0,
      artifactsUpdated: Number.isFinite(run?.artifactsUpdated) ? Math.max(0, Math.round(run.artifactsUpdated)) : 0,
      validationSummary: clampStr(run?.validationSummary, 120, 'Verified'),
    }));

  return {
    id: cleanDocId(wf.id, 'wf'),
    name: clampStr(wf.name, 80, 'Custom Workflow'),
    purpose: clampStr(wf.purpose, 260, ''),
    intent,
    examplePrompt: clampStr(wf.examplePrompt, 600, ''),
    steps,
    expectedOutputs: Array.isArray(wf.expectedOutputs)
      ? wf.expectedOutputs
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 12)
          .map((x) => x.trim().slice(0, 120))
      : ['Editable workspace artifacts'],
    validationRules: Array.isArray(wf.validationRules)
      ? wf.validationRules
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 12)
          .map((x) => x.trim().slice(0, 120))
      : ['All generated artifacts validated'],
    version: Number.isFinite(wf.version) ? Math.max(1, Math.min(1000, Math.round(wf.version))) : 1,
    history,
    clientUpdatedAt: clampStr(wf.updatedAt, 64, new Date().toISOString()),
  };
}

/**
 * Merges local and cloud Project Memory entries by ID using newest `updatedAt`,
 * keeping entries sorted newest-first up to 120 items.
 */
export function mergeMemoryEntries(
  local: ProjectMemoryEntry[],
  cloud: ProjectMemoryEntry[]
): ProjectMemoryEntry[] {
  const byId = new Map<string, ProjectMemoryEntry>();
  for (const item of [...local, ...cloud]) {
    if (!item?.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
      continue;
    }
    if (parseIsoMs(item.updatedAt) >= parseIsoMs(prev.updatedAt)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => parseIsoMs(b.updatedAt) - parseIsoMs(a.updatedAt))
    .slice(0, 120);
}

/**
 * Merges local and cloud custom workflows (ignoring built-ins), keeping highest
 * version or newest `updatedAt` and unioning execution history records by ID.
 */
export function mergeCustomWorkflows(
  local: ReusableWorkflowSkill[],
  cloud: ReusableWorkflowSkill[]
): ReusableWorkflowSkill[] {
  const byId = new Map<string, ReusableWorkflowSkill>();
  for (const wf of [...local, ...cloud]) {
    if (!wf?.id || wf.isBuiltIn) continue;
    const prev = byId.get(wf.id);
    if (!prev) {
      byId.set(wf.id, { ...wf, isBuiltIn: false });
      continue;
    }
    const wfNewer =
      wf.version > prev.version ||
      (wf.version === prev.version && parseIsoMs(wf.updatedAt) >= parseIsoMs(prev.updatedAt));
    const winner = wfNewer ? wf : prev;
    const loser = wfNewer ? prev : wf;

    const historyMap = new Map<string, WorkflowExecutionRecord>();
    for (const run of [...(winner.history || []), ...(loser.history || [])]) {
      if (run?.id && !historyMap.has(run.id)) {
        historyMap.set(run.id, run);
      }
    }
    const mergedHistory = Array.from(historyMap.values())
      .sort((a, b) => parseIsoMs(b.timestamp) - parseIsoMs(a.timestamp))
      .slice(0, 20);

    byId.set(wf.id, {
      ...winner,
      isBuiltIn: false,
      history: mergedHistory,
    });
  }

  return Array.from(byId.values())
    .sort((a, b) => parseIsoMs(b.updatedAt) - parseIsoMs(a.updatedAt))
    .slice(0, 60);
}

export function mergeWorkspacePreferences(
  local: WorkspacePreferencesRecord,
  cloud: WorkspacePreferencesRecord | null
): WorkspacePreferencesRecord {
  if (!cloud) return local;
  const localMs = parseIsoMs(local.updatedAt);
  const cloudMs = parseIsoMs(cloud.updatedAt);
  if (localMs > cloudMs && localMs > 0) {
    return {
      theme: local.theme === 'dark' ? 'dark' : 'light',
      aiSpeedProfile: normalizeAiSpeedProfile(local.aiSpeedProfile),
      updatedAt: local.updatedAt,
    };
  }
  return {
    theme: cloud.theme === 'dark' ? 'dark' : 'light',
    aiSpeedProfile: normalizeAiSpeedProfile(cloud.aiSpeedProfile),
    updatedAt: cloud.updatedAt || new Date().toISOString(),
  };
}
