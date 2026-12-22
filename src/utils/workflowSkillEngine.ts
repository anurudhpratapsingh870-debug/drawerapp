/**
 * Reusable Workflow & Skill Engine
 *
 * Moves beyond static templates into editable, versioned, runnable workflows
 * with inputs, ordered steps, approval checkpoints, validation rules, and
 * execution history persisted cleanly in localStorage.
 */

import type { WorkspaceOperationKind } from './aiProviderLayer';

export interface WorkflowInputField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'file' | 'board';
  placeholder: string;
  required: boolean;
}

export interface WorkflowStepDefinition {
  id: string;
  title: string;
  description: string;
  kind: WorkspaceOperationKind;
  targetStudio?: 'sketch' | 'workshop' | 'architect' | 'frame' | 'flow' | 'atlas' | 'plan' | 'deck' | 'workspace';
  skillId?: string;
  approvalRequired: boolean;
  dependsOn: string[];
}

export interface WorkflowExecutionRecord {
  id: string;
  workflowId: string;
  timestamp: string;
  promptSummary: string;
  providerLabel: string;
  outcome: 'completed' | 'failed';
  artifactsCreated: number;
  artifactsUpdated: number;
  validationSummary: string;
}

export interface ReusableWorkflowSkill {
  id: string;
  name: string;
  purpose: string;
  intent: 'suite-build' | 'doc-import' | 'board-improve' | 'design-flow' | 'workflow-create';
  examplePrompt: string;
  inputs: WorkflowInputField[];
  steps: WorkflowStepDefinition[];
  expectedOutputs: string[];
  validationRules: string[];
  version: number;
  isBuiltIn: boolean;
  updatedAt: string;
  history: WorkflowExecutionRecord[];
}

export const WORKFLOWS_STORAGE_KEY = 'calque_custom_workflows_v1';

export const BUILT_IN_WORKFLOWS: ReusableWorkflowSkill[] = [
  {
    id: 'idea-to-product-plan',
    name: 'Idea to Product Plan',
    purpose: 'Turn a plain-English idea into linked architecture, BPMN process flow, conflict-free roadmap, and executive deck.',
    intent: 'suite-build',
    examplePrompt:
      'Design a multi-tenant SaaS billing and webhook engine with idempotent ledger writes, retry queue, delivery plan, and review deck.',
    inputs: [
      {
        key: 'objective',
        label: 'What are you building?',
        type: 'textarea',
        placeholder: 'Describe the system, users, constraints, and desired outcome...',
        required: true,
      },
      {
        key: 'source',
        label: 'Reference file (optional)',
        type: 'file',
        placeholder: 'Attach SQL, Prisma, Terraform, OpenAPI, or Markdown notes',
        required: false,
      },
    ],
    steps: [
      {
        id: 'step_compile_suite',
        title: 'Synthesize linked workspace suite',
        description: 'Generate editable Schema architecture, BPMN Flow, Plan roadmap, and Deck boards connected by ID.',
        kind: 'compile-linked-suite',
        targetStudio: 'workspace',
        approvalRequired: false,
        dependsOn: [],
      },
      {
        id: 'step_validate_suite',
        title: 'Validate architecture, flow & schedule',
        description: 'Run deterministic checks on DSL nodes, BPMN health score, and roadmap dependency conflicts.',
        kind: 'validate-artifacts',
        targetStudio: 'workspace',
        approvalRequired: false,
        dependsOn: ['step_compile_suite'],
      },
      {
        id: 'step_summarize_suite',
        title: 'Produce completion brief',
        description: 'Summarize generated artifacts, checks passed, and recommended manual refinements.',
        kind: 'synthesize-summary',
        targetStudio: 'workspace',
        approvalRequired: false,
        dependsOn: ['step_validate_suite'],
      },
    ],
    expectedOutputs: ['Schema diagram', 'BPMN Flow (100/100 target)', 'Plan roadmap (0 conflicts target)', 'Live-portal Deck'],
    validationRules: ['DSL compiles cleanly', 'Flow has start/end & 100% branch sum', 'Plan has zero dependency conflicts'],
    version: 1,
    isBuiltIn: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
    history: [],
  },
  {
    id: 'doc-to-visual',
    name: 'Document to Visual Understanding',
    purpose: 'Convert SQL DDL, Prisma schemas, Mermaid, Terraform, OpenAPI, or rough notes into an editable visual diagram.',
    intent: 'doc-import',
    examplePrompt: 'Turn this database schema or architecture spec into a clean, labeled diagram I can edit.',
    inputs: [
      {
        key: 'source',
        label: 'Document or code file',
        type: 'file',
        placeholder: 'Upload .sql, .prisma, .tf, .yaml, .json, .mmd, or .md',
        required: true,
      },
      {
        key: 'objective',
        label: 'Focus or framing note',
        type: 'text',
        placeholder: 'e.g., Highlight data flow and external boundaries',
        required: false,
      },
    ],
    steps: [
      {
        id: 'step_parse_source',
        title: 'Parse source into editable canvas diagram',
        description: 'Detect format automatically and construct native editable shapes, bindings, and labels.',
        kind: 'parse-source-to-diagram',
        targetStudio: 'architect',
        approvalRequired: false,
        dependsOn: [],
      },
      {
        id: 'step_validate_diagram',
        title: 'Check diagram structure & readability',
        description: 'Confirm every generated object is valid, connected, and ready for direct manipulation.',
        kind: 'validate-artifacts',
        targetStudio: 'architect',
        approvalRequired: false,
        dependsOn: ['step_parse_source'],
      },
    ],
    expectedOutputs: ['Editable visual diagram', 'Format & object count report'],
    validationRules: ['At least 1 editable canvas object generated', 'No broken connector bindings'],
    version: 1,
    isBuiltIn: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
    history: [],
  },
  {
    id: 'canvas-to-better-outcome',
    name: 'Existing Canvas to Better Outcome',
    purpose: 'Inspect an existing board, apply studio-specific hardening (tidy, resilience, WCAG, flow heal, or conflict fix), and preserve undo.',
    intent: 'board-improve',
    examplePrompt: 'Audit and improve my selected board so it is cleaner, resilient, and free of conflicts.',
    inputs: [
      {
        key: 'board',
        label: 'Target board',
        type: 'board',
        placeholder: 'Choose an existing board to inspect and refine',
        required: true,
      },
      {
        key: 'objective',
        label: 'What should improve?',
        type: 'textarea',
        placeholder: 'e.g., Add resilience guardrails, resolve schedule conflicts, or fix contrast',
        required: true,
      },
    ],
    steps: [
      {
        id: 'step_improve_board',
        title: 'Apply studio improvement skill',
        description: 'Run the best-fit studio transformation directly against the selected board with an undo snapshot saved.',
        kind: 'run-studio-skill',
        targetStudio: 'workspace',
        approvalRequired: true,
        dependsOn: [],
      },
      {
        id: 'step_validate_improved',
        title: 'Re-validate updated board',
        description: 'Verify structural integrity, contrast/lint/schedule metrics after changes are applied.',
        kind: 'validate-artifacts',
        targetStudio: 'workspace',
        approvalRequired: false,
        dependsOn: ['step_improve_board'],
      },
    ],
    expectedOutputs: ['Updated editable board', 'One-click undo snapshot', 'Validation report'],
    validationRules: ['Original board preserved in undo snapshot', 'Target studio validation executes'],
    version: 1,
    isBuiltIn: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
    history: [],
  },
  {
    id: 'requirement-to-design',
    name: 'Requirement to Design',
    purpose: 'Convert product requirements into a structured flow, responsive wireframe or architecture board, and accessibility/readiness checks.',
    intent: 'design-flow',
    examplePrompt: 'Turn onboarding requirements into an editable user flow, interface blueprint, and delivery milestones.',
    inputs: [
      {
        key: 'objective',
        label: 'Requirements or user story',
        type: 'textarea',
        placeholder: 'Describe user goals, screens, states, and edge cases...',
        required: true,
      },
    ],
    steps: [
      {
        id: 'step_build_design_suite',
        title: 'Generate linked flow, structure & plan',
        description: 'Compile requirements into editable native artifacts across studios.',
        kind: 'compile-linked-suite',
        targetStudio: 'frame',
        approvalRequired: false,
        dependsOn: [],
      },
      {
        id: 'step_check_design',
        title: 'Validate structure & readiness',
        description: 'Check flow completeness, accessibility/contrast defaults, and milestone ordering.',
        kind: 'validate-artifacts',
        targetStudio: 'frame',
        approvalRequired: false,
        dependsOn: ['step_build_design_suite'],
      },
    ],
    expectedOutputs: ['Editable flow & structure boards', 'Delivery milestones', 'Readiness check'],
    validationRules: ['All generated objects editable directly on canvas', 'Zero unresolved conflicts'],
    version: 1,
    isBuiltIn: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
    history: [],
  },
  {
    id: 'process-to-skill',
    name: 'Process to Reusable Workflow',
    purpose: 'Turn a repeatable objective or completed run into an editable, versioned workflow your workspace can rerun anytime.',
    intent: 'workflow-create',
    examplePrompt: 'Save a reusable workflow for weekly architecture reviews with resilience audit and executive summary.',
    inputs: [
      {
        key: 'objective',
        label: 'Process to automate',
        type: 'textarea',
        placeholder: 'Describe the repeatable process, inputs, approvals, and expected outputs...',
        required: true,
      },
    ],
    steps: [
      {
        id: 'step_create_skill',
        title: 'Draft reusable workflow definition',
        description: 'Create a structured, editable, versioned workflow saved in your workspace library.',
        kind: 'create-workflow-definition',
        targetStudio: 'workspace',
        approvalRequired: false,
        dependsOn: [],
      },
    ],
    expectedOutputs: ['Saved custom workflow in Workflows tab'],
    validationRules: ['Has at least 1 named step and valid operation kind'],
    version: 1,
    isBuiltIn: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
    history: [],
  },
];

function makeWorkflowId(prefix = 'wf'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function loadCustomWorkflows(): ReusableWorkflowSkill[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WORKFLOWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ReusableWorkflowSkill =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        Array.isArray(item.steps)
    );
  } catch {
    return [];
  }
}

export function saveCustomWorkflows(workflows: ReusableWorkflowSkill[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WORKFLOWS_STORAGE_KEY, JSON.stringify(workflows.slice(0, 60)));
  } catch {
    // ignore quota errors
  }
}

export function getAllWorkflows(customWorkflows: ReusableWorkflowSkill[]): ReusableWorkflowSkill[] {
  return [...customWorkflows, ...BUILT_IN_WORKFLOWS];
}

export function createCustomWorkflow(
  existing: ReusableWorkflowSkill[],
  input: {
    name: string;
    purpose: string;
    intent: ReusableWorkflowSkill['intent'];
    examplePrompt: string;
    steps: WorkflowStepDefinition[];
    expectedOutputs?: string[];
    validationRules?: string[];
  }
): { list: ReusableWorkflowSkill[]; created: ReusableWorkflowSkill } {
  const cleanName = input.name.trim().slice(0, 80) || 'Custom Workflow';
  const cleanSteps =
    input.steps.length > 0
      ? input.steps
      : BUILT_IN_WORKFLOWS[0].steps.map((s) => ({ ...s }));
  const created: ReusableWorkflowSkill = {
    id: makeWorkflowId('wf'),
    name: cleanName,
    purpose: input.purpose.trim().slice(0, 260) || 'Reusable workspace workflow.',
    intent: input.intent,
    examplePrompt: input.examplePrompt.trim().slice(0, 600),
    inputs: [
      {
        key: 'objective',
        label: 'Objective or prompt',
        type: 'textarea',
        placeholder: 'Describe your specific goal for this run...',
        required: true,
      },
    ],
    steps: cleanSteps,
    expectedOutputs:
      input.expectedOutputs && input.expectedOutputs.length > 0
        ? input.expectedOutputs
        : ['Editable workspace artifacts', 'Validation summary'],
    validationRules:
      input.validationRules && input.validationRules.length > 0
        ? input.validationRules
        : ['All generated artifacts validated'],
    version: 1,
    isBuiltIn: false,
    updatedAt: new Date().toISOString(),
    history: [],
  };
  return { list: [created, ...existing], created };
}

export function updateCustomWorkflow(
  existing: ReusableWorkflowSkill[],
  id: string,
  patch: Partial<Pick<ReusableWorkflowSkill, 'name' | 'purpose' | 'examplePrompt' | 'steps' | 'expectedOutputs' | 'validationRules'>>
): ReusableWorkflowSkill[] {
  return existing.map((wf) => {
    if (wf.id !== id || wf.isBuiltIn) return wf;
    return {
      ...wf,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim().slice(0, 80) || wf.name : wf.name,
      purpose: patch.purpose !== undefined ? patch.purpose.trim().slice(0, 260) || wf.purpose : wf.purpose,
      version: wf.version + 1,
      updatedAt: new Date().toISOString(),
    };
  });
}

export function duplicateWorkflowAsCustom(
  existing: ReusableWorkflowSkill[],
  source: ReusableWorkflowSkill
): { list: ReusableWorkflowSkill[]; created: ReusableWorkflowSkill } {
  return createCustomWorkflow(existing, {
    name: `${source.name} (Copy)`,
    purpose: source.purpose,
    intent: source.intent,
    examplePrompt: source.examplePrompt,
    steps: source.steps.map((s) => ({ ...s, id: `${s.id}_${Math.random().toString(36).slice(2, 5)}` })),
    expectedOutputs: [...source.expectedOutputs],
    validationRules: [...source.validationRules],
  });
}

export function deleteCustomWorkflow(
  existing: ReusableWorkflowSkill[],
  id: string
): ReusableWorkflowSkill[] {
  return existing.filter((wf) => wf.id !== id);
}

export function addWorkflowStep(
  steps: WorkflowStepDefinition[],
  draft?: Partial<WorkflowStepDefinition>
): WorkflowStepDefinition[] {
  const newStep: WorkflowStepDefinition = {
    id: draft?.id || makeWorkflowId('step'),
    title: (draft?.title || 'New workflow step').trim().slice(0, 120),
    description: (draft?.description || 'Describe what this step should produce or verify.').trim().slice(0, 300),
    kind: draft?.kind || 'run-studio-skill',
    targetStudio: draft?.targetStudio || 'workspace',
    skillId: draft?.skillId,
    approvalRequired: Boolean(draft?.approvalRequired),
    dependsOn: draft?.dependsOn ? [...draft.dependsOn] : [],
  };
  return [...steps, newStep];
}

export function updateWorkflowStep(
  steps: WorkflowStepDefinition[],
  stepId: string,
  patch: Partial<Pick<WorkflowStepDefinition, 'title' | 'description' | 'kind' | 'targetStudio' | 'approvalRequired'>>
): WorkflowStepDefinition[] {
  return steps.map((step) =>
    step.id === stepId
      ? {
          ...step,
          ...patch,
          title: patch.title !== undefined ? patch.title.slice(0, 120) : step.title,
          description: patch.description !== undefined ? patch.description.slice(0, 300) : step.description,
        }
      : step
  );
}

export function moveWorkflowStep(
  steps: WorkflowStepDefinition[],
  stepId: string,
  direction: 'up' | 'down'
): WorkflowStepDefinition[] {
  const idx = steps.findIndex((s) => s.id === stepId);
  if (idx === -1) return steps;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= steps.length) return steps;
  const next = [...steps];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function removeWorkflowStep(
  steps: WorkflowStepDefinition[],
  stepId: string
): WorkflowStepDefinition[] {
  if (steps.length <= 1) return steps;
  return steps
    .filter((s) => s.id !== stepId)
    .map((s) => ({
      ...s,
      dependsOn: s.dependsOn.filter((dep) => dep !== stepId),
    }));
}

export function recordWorkflowExecution(
  existing: ReusableWorkflowSkill[],
  workflowId: string,
  record: Omit<WorkflowExecutionRecord, 'id' | 'workflowId' | 'timestamp'>
): ReusableWorkflowSkill[] {
  const fullRecord: WorkflowExecutionRecord = {
    id: makeWorkflowId('run'),
    workflowId,
    timestamp: new Date().toISOString(),
    ...record,
  };
  return existing.map((wf) =>
    wf.id === workflowId
      ? { ...wf, history: [fullRecord, ...(wf.history || [])].slice(0, 20) }
      : wf
  );
}

export function exportWorkflowToJson(workflow: ReusableWorkflowSkill): string {
  return JSON.stringify(
    {
      schema: 'calque-workflow-v1',
      name: workflow.name,
      purpose: workflow.purpose,
      intent: workflow.intent,
      examplePrompt: workflow.examplePrompt,
      steps: workflow.steps,
      expectedOutputs: workflow.expectedOutputs,
      validationRules: workflow.validationRules,
      version: workflow.version,
    },
    null,
    2
  );
}

export function importWorkflowFromJson(
  rawJson: string
): { ok: true; draft: Omit<ReusableWorkflowSkill, 'id' | 'isBuiltIn' | 'updatedAt' | 'history' | 'inputs'> } | { ok: false; error: string } {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    return { ok: false, error: 'Invalid JSON workflow file.' };
  }
  if (!parsed || typeof parsed.name !== 'string' || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
    return { ok: false, error: 'Workflow JSON must include a name and at least one step.' };
  }
  const allowedIntents = new Set<ReusableWorkflowSkill['intent']>([
    'suite-build',
    'doc-import',
    'board-improve',
    'design-flow',
    'workflow-create',
  ]);
  const intent = allowedIntents.has(parsed.intent as ReusableWorkflowSkill['intent'])
    ? (parsed.intent as ReusableWorkflowSkill['intent'])
    : 'suite-build';

  const steps: WorkflowStepDefinition[] = [];
  for (const rawStep of parsed.steps.slice(0, 12)) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const s = rawStep as Record<string, unknown>;
    if (typeof s.title !== 'string' || !s.title.trim()) continue;
    steps.push({
      id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 60) : makeWorkflowId('step'),
      title: s.title.trim().slice(0, 120),
      description: typeof s.description === 'string' ? s.description.trim().slice(0, 300) : '',
      kind: (typeof s.kind === 'string' ? s.kind : 'compile-linked-suite') as WorkflowStepDefinition['kind'],
      targetStudio: (typeof s.targetStudio === 'string' ? s.targetStudio : 'workspace') as WorkflowStepDefinition['targetStudio'],
      skillId: typeof s.skillId === 'string' ? s.skillId : undefined,
      approvalRequired: Boolean(s.approvalRequired),
      dependsOn: Array.isArray(s.dependsOn) ? s.dependsOn.filter((d): d is string => typeof d === 'string') : [],
    });
  }
  if (steps.length === 0) {
    return { ok: false, error: 'Workflow JSON contained no valid steps.' };
  }

  return {
    ok: true,
    draft: {
      name: parsed.name.trim().slice(0, 80),
      purpose: typeof parsed.purpose === 'string' ? parsed.purpose.trim().slice(0, 260) : '',
      intent,
      examplePrompt: typeof parsed.examplePrompt === 'string' ? parsed.examplePrompt.trim().slice(0, 600) : '',
      steps,
      expectedOutputs: Array.isArray(parsed.expectedOutputs)
        ? parsed.expectedOutputs.filter((x): x is string => typeof x === 'string')
        : ['Editable workspace artifacts'],
      validationRules: Array.isArray(parsed.validationRules)
        ? parsed.validationRules.filter((x): x is string => typeof x === 'string')
        : ['All generated artifacts validated'],
      version: typeof parsed.version === 'number' && parsed.version >= 1 ? Math.floor(parsed.version) : 1,
    },
  };
}
