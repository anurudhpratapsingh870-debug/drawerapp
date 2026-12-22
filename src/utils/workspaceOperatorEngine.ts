/**
 * AI-Native Workspace Operator Engine
 *
 * Implements the full outcome-first loop over Calque's real data model:
 *   Intent Understanding -> Editable Step Plan -> Validated Execution
 *   -> Deterministic Verification -> Review / Undo -> Save as Reusable Workflow
 */

import type { ExcalidrawAppState, SceneDocument, SubAppId } from '../types/excalidraw';
import type {
  AiExecutionOutcome,
  PlanValidationIssue,
  WorkspaceExecutionPlan,
  WorkspaceToolOperation,
} from './aiProviderLayer';
import {
  type SuitePipelineGeminiSpec,
  compilePromptToLinkedSuite,
} from './aiSuiteCompiler';
import {
  compileArchitectDslToElements,
  parseArchitectDsl,
} from './architectDslEngine';
import { importInfraFileToDsl } from './architectFileImporters';
import {
  type FlowState,
  lintFlowProcess,
} from './flowEngine';
import {
  type FrameState,
  auditArtboardAccessibility,
} from './frameEngine';
import {
  type PlanState,
  analyzePlanDependencies,
} from './planEngine';
import {
  type StudioAiSkillId,
  executeStudioAiSkill,
  getAiSkillsForStudio,
} from './studioAiKernel';
import {
  looksLikePrismaSchema,
  looksLikeSQLDDL,
  parsePrismaSchemaToElements,
  parseSQLDDLToElements,
} from './structuredParsers';
import { parseMermaidToExcalidraw } from './excalidrawEngine';
import { resolveSceneSubApp } from './subAppEngine';
import type { ReusableWorkflowSkill, WorkflowStepDefinition } from './workflowSkillEngine';
import { BUILT_IN_WORKFLOWS } from './workflowSkillEngine';

export type OperatorIntent = WorkspaceExecutionPlan['intent'];

export interface OperatorServerPlanPayload {
  intent?: OperatorIntent;
  intentLabel?: string;
  reasoningSummary?: string;
  suggestedWorkflowName?: string;
  recommendedSkillId?: string;
  operations?: Array<{
    id: string;
    kind: WorkspaceToolOperation['kind'];
    title: string;
    description: string;
    targetStudio?: WorkspaceToolOperation['targetStudio'];
    skillId?: string;
    approvalRequired?: boolean;
    dependsOn?: string[];
  }>;
  suiteSpec?: SuitePipelineGeminiSpec | null;
}

export interface OperatorExecutionResult {
  ok: boolean;
  summary: string;
  createdScenes: SceneDocument[];
  updatedScenes: SceneDocument[];
  undoSnapshots: Record<string, SceneDocument>;
  validationIssues: PlanValidationIssue[];
  stepStatuses: Record<string, { status: WorkspaceToolOperation['status']; outputSummary: string }>;
  providerOutcome: AiExecutionOutcome;
  workflowDraft?: Omit<ReusableWorkflowSkill, 'id' | 'isBuiltIn' | 'updatedAt' | 'history' | 'inputs'>;
}

const INTENT_LABELS: Record<OperatorIntent, string> = {
  'suite-build': 'Idea to Linked Product Suite',
  'doc-import': 'Document / Code to Visual Diagram',
  'board-improve': 'Audit & Improve Existing Board',
  'design-flow': 'Requirements to Flow & Structure',
  'workflow-create': 'Save Reusable Workflow',
};

function makeId(prefix = 'op'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function makeDefaultAppState(): ExcalidrawAppState {
  return {
    viewBackgroundColor: '#ffffff',
    zoom: 1,
    scrollX: 0,
    scrollY: 0,
    gridSize: 20,
    theme: 'light',
    zenModeEnabled: false,
    viewModeEnabled: false,
    roughBowing: 1,
    hachureGap: 4,
  };
}

function looksLikeMermaid(text: string): boolean {
  return /^\s*(graph|flowchart|sequenceDiagram|erDiagram|classDiagram|stateDiagram)/im.test(text);
}

function looksLikeInfraCode(text: string): boolean {
  return (
    looksLikeSQLDDL(text) ||
    looksLikePrismaSchema(text) ||
    looksLikeMermaid(text) ||
    /resource\s+"[^"]+"\s+"[^"]+"|openapi:\s*['"]?3\.|services:\s*\n|apiVersion:\s*|kind:\s*(Deployment|Service|Ingress)/i.test(
      text
    )
  );
}

/**
 * Classifies what the user is trying to accomplish from natural language,
 * optional attached file/code, and an optional selected existing board.
 */
export function classifyUserIntent(input: {
  prompt: string;
  attachmentText?: string;
  attachmentName?: string;
  targetScene?: SceneDocument | null;
  preferredWorkflowId?: string;
}): { intent: OperatorIntent; intentLabel: string; reasoningSummary: string } {
  const promptLower = input.prompt.toLowerCase();
  const hasAttachment = Boolean(input.attachmentText?.trim());
  const hasTarget = Boolean(input.targetScene);

  if (input.preferredWorkflowId) {
    const matched = BUILT_IN_WORKFLOWS.find((w) => w.id === input.preferredWorkflowId);
    if (matched) {
      return {
        intent: matched.intent,
        intentLabel: INTENT_LABELS[matched.intent],
        reasoningSummary: `Selected "${matched.name}" workflow based on your choice.`,
      };
    }
  }

  if (hasAttachment && (looksLikeInfraCode(input.attachmentText || '') || /diagram|visual|map|parse|convert|import/i.test(promptLower))) {
    return {
      intent: 'doc-import',
      intentLabel: INTENT_LABELS['doc-import'],
      reasoningSummary: `Detected structured source content${input.attachmentName ? ` (${input.attachmentName})` : ''} and will convert it directly into an editable visual diagram.`,
    };
  }

  if (/\b(save|create|build|turn into)\b.*\b(workflow|skill|automation|playbook|repeatable)\b/i.test(promptLower)) {
    return {
      intent: 'workflow-create',
      intentLabel: INTENT_LABELS['workflow-create'],
      reasoningSummary: 'Detected intent to save a repeatable, editable workflow in your workspace library.',
    };
  }

  if (
    hasTarget &&
    /\b(audit|improve|fix|tidy|clean|resilien|wcag|contrast|conflict|bottleneck|heal|simplify|polish|tighten|reorganize|review|optimize)\b/i.test(
      promptLower
    )
  ) {
    const studio = resolveSceneSubApp(input.targetScene!);
    return {
      intent: 'board-improve',
      intentLabel: INTENT_LABELS['board-improve'],
      reasoningSummary: `Will operate directly on "${input.targetScene!.title}" (${studio}) with an undo snapshot saved before changes apply.`,
    };
  }

  if (/\b(wireframe|ui|screen|artboard|onboarding|ux|user flow|prototype|requirement|user story|wcag)\b/i.test(promptLower)) {
    return {
      intent: 'design-flow',
      intentLabel: INTENT_LABELS['design-flow'],
      reasoningSummary: 'Detected product/UX requirements and will assemble editable flow, structure, and delivery artifacts.',
    };
  }

  if (hasTarget && !/\b(new|create|build|design|launch|from scratch)\b/i.test(promptLower)) {
    return {
      intent: 'board-improve',
      intentLabel: INTENT_LABELS['board-improve'],
      reasoningSummary: `Applying a targeted improvement pass to "${input.targetScene!.title}" while keeping an undo snapshot.`,
    };
  }

  if (!hasAttachment && looksLikeInfraCode(input.prompt)) {
    return {
      intent: 'doc-import',
      intentLabel: INTENT_LABELS['doc-import'],
      reasoningSummary: 'Detected schema/diagram syntax right in your prompt and will parse it into editable canvas objects.',
    };
  }

  return {
    intent: 'suite-build',
    intentLabel: INTENT_LABELS['suite-build'],
    reasoningSummary: 'Will synthesize linked, editable boards across Schema, Flow, Plan, and Deck so you start from a complete outcome.',
  };
}

/**
 * Chooses the best native Studio AI skill for improving an existing board.
 */
export function selectBestSkillForScene(
  scene: SceneDocument,
  prompt: string
): StudioAiSkillId {
  const studio: SubAppId = resolveSceneSubApp(scene);
  const p = prompt.toLowerCase();
  const available = getAiSkillsForStudio(studio);

  if (studio === 'architect') {
    if (/atlas|mind|map|knowledge/.test(p)) return 'schema-derive-atlas';
    if (/plan|roadmap|task|ticket/.test(p)) return 'schema-promote-plan';
    return 'schema-audit-resilience';
  }
  if (studio === 'flow') {
    if (/bottleneck|sla|fast|cut|speed|optimi/.test(p)) return 'flow-cut-bottleneck';
    if (/schema|arch|dsl|service/.test(p)) return 'flow-derive-schema';
    return 'flow-auto-heal-100';
  }
  if (studio === 'plan') {
    if (/rice|priorit|rank|score/.test(p)) return 'plan-rice-reprioritize';
    if (/deck|slide|exec|present/.test(p)) return 'plan-present-deck';
    return 'plan-resolve-schedule';
  }
  if (studio === 'frame') {
    if (/mobile|responsive|reflow|phone/.test(p)) return 'frame-responsive-mobile';
    if (/plan|task|ticket/.test(p)) return 'frame-promote-plan';
    return 'frame-wcag-autofix';
  }
  if (studio === 'atlas') {
    if (/expand|pillar|branch|sub/.test(p)) return 'atlas-expand-pillars';
    if (/plan|task|roadmap/.test(p)) return 'atlas-promote-plan';
    return 'atlas-sre-audit';
  }
  if (studio === 'deck') {
    if (/portal|embed|live/.test(p)) return 'deck-attach-portals';
    return 'deck-tighten-slides';
  }
  if (studio === 'workshop') {
    if (/plan|task|action|roadmap/.test(p)) return 'huddle-extract-plan';
    return 'huddle-cluster-stickies';
  }
  // sketch / trace
  if (/frame|wireframe|promote/.test(p)) return 'trace-promote-frame';
  return available[0]?.id || 'trace-tidy-diagram';
}

/**
 * Constructs an editable step plan before modifying any workspace state.
 */
export function buildExecutionPlan(input: {
  prompt: string;
  attachmentName?: string;
  attachmentText?: string;
  targetScene?: SceneDocument | null;
  selectedMemoryIds?: string[];
  workflow?: ReusableWorkflowSkill | null;
  serverPlan?: OperatorServerPlanPayload | null;
  providerOutcome: AiExecutionOutcome;
}): WorkspaceExecutionPlan {
  const classified = input.workflow
    ? {
        intent: input.workflow.intent,
        intentLabel: INTENT_LABELS[input.workflow.intent],
        reasoningSummary: `Prepared from "${input.workflow.name}" (v${input.workflow.version}). Review or toggle steps before running.`,
      }
    : input.serverPlan?.intent && INTENT_LABELS[input.serverPlan.intent]
    ? {
        intent: input.serverPlan.intent,
        intentLabel: input.serverPlan.intentLabel || INTENT_LABELS[input.serverPlan.intent],
        reasoningSummary: input.serverPlan.reasoningSummary || 'Structured plan synthesized from your objective.',
      }
    : classifyUserIntent({
        prompt: input.prompt,
        attachmentText: input.attachmentText,
        attachmentName: input.attachmentName,
        targetScene: input.targetScene,
      });

  let operations: WorkspaceToolOperation[] = [];

  if (input.workflow && input.workflow.steps.length > 0) {
    operations = input.workflow.steps.map((step) => ({
      id: step.id,
      kind: step.kind,
      title: step.title,
      description: step.description,
      targetStudio: step.targetStudio,
      skillId:
        step.kind === 'run-studio-skill' && !step.skillId && input.targetScene
          ? selectBestSkillForScene(input.targetScene, input.prompt)
          : step.skillId,
      enabled: true,
      approvalRequired: step.approvalRequired,
      dependsOn: [...step.dependsOn],
      status: 'pending',
    }));
  } else if (input.serverPlan?.operations && input.serverPlan.operations.length > 0) {
    const allowedKinds = new Set<WorkspaceToolOperation['kind']>([
      'compile-linked-suite',
      'parse-source-to-diagram',
      'run-studio-skill',
      'validate-artifacts',
      'synthesize-summary',
      'create-workflow-definition',
    ]);
    operations = input.serverPlan.operations
      .filter((o) => o && typeof o.title === 'string' && allowedKinds.has(o.kind))
      .slice(0, 6)
      .map((o, idx) => ({
        id: o.id || `step_${idx + 1}`,
        kind: o.kind,
        title: o.title.slice(0, 120),
        description: (o.description || '').slice(0, 300),
        targetStudio: o.targetStudio || 'workspace',
        skillId:
          o.kind === 'run-studio-skill' && input.targetScene
            ? o.skillId || selectBestSkillForScene(input.targetScene, input.prompt)
            : o.skillId,
        enabled: true,
        approvalRequired: Boolean(o.approvalRequired ?? o.kind === 'run-studio-skill'),
        dependsOn: Array.isArray(o.dependsOn) ? o.dependsOn : [],
        status: 'pending',
      }));
  }

  if (operations.length === 0) {
    if (classified.intent === 'doc-import') {
      operations = [
        {
          id: 'step_parse_source',
          kind: 'parse-source-to-diagram',
          title: 'Parse document into editable visual diagram',
          description: `Auto-detect format${input.attachmentName ? ` (${input.attachmentName})` : ''} and generate native editable nodes and bindings.`,
          targetStudio: 'architect',
          enabled: true,
          approvalRequired: false,
          dependsOn: [],
          status: 'pending',
        },
        {
          id: 'step_validate_source',
          kind: 'validate-artifacts',
          title: 'Verify diagram structure & bindings',
          description: 'Confirm objects, connections, and DSL syntax are clean and editable.',
          targetStudio: 'architect',
          enabled: true,
          approvalRequired: false,
          dependsOn: ['step_parse_source'],
          status: 'pending',
        },
      ];
    } else if (classified.intent === 'board-improve' && input.targetScene) {
      const chosenSkillId = selectBestSkillForScene(input.targetScene, input.prompt);
      const studio = resolveSceneSubApp(input.targetScene);
      const skillDef = getAiSkillsForStudio(studio).find((s) => s.id === chosenSkillId);
      operations = [
        {
          id: 'step_run_skill',
          kind: 'run-studio-skill',
          title: skillDef ? `Run "${skillDef.title}" on ${input.targetScene.title}` : `Improve ${input.targetScene.title}`,
          description: skillDef?.description || 'Applies a real studio transformation with a saved undo snapshot.',
          targetStudio: studio,
          skillId: chosenSkillId,
          enabled: true,
          approvalRequired: true,
          dependsOn: [],
          status: 'pending',
        },
        {
          id: 'step_validate_board',
          kind: 'validate-artifacts',
          title: 'Re-validate updated board',
          description: 'Verify structure, lint health, contrast, or schedule dependencies after editing.',
          targetStudio: studio,
          enabled: true,
          approvalRequired: false,
          dependsOn: ['step_run_skill'],
          status: 'pending',
        },
      ];
    } else if (classified.intent === 'workflow-create') {
      operations = [
        {
          id: 'step_create_wf',
          kind: 'create-workflow-definition',
          title: 'Draft reusable workflow definition',
          description: 'Save an editable, versioned workflow with inputs, steps, and checks to your library.',
          targetStudio: 'workspace',
          enabled: true,
          approvalRequired: false,
          dependsOn: [],
          status: 'pending',
        },
      ];
    } else {
      operations = [
        {
          id: 'step_compile_suite',
          kind: 'compile-linked-suite',
          title: 'Build linked Schema, Flow, Plan & Deck suite',
          description: 'Create 4 editable, cross-linked native boards grounded in your objective and project context.',
          targetStudio: 'workspace',
          enabled: true,
          approvalRequired: false,
          dependsOn: [],
          status: 'pending',
        },
        {
          id: 'step_validate_suite',
          kind: 'validate-artifacts',
          title: 'Validate DSL, BPMN health & schedule dependencies',
          description: 'Run deterministic checks across generated architecture, process flow, and roadmap.',
          targetStudio: 'workspace',
          enabled: true,
          approvalRequired: false,
          dependsOn: ['step_compile_suite'],
          status: 'pending',
        },
        {
          id: 'step_summary',
          kind: 'synthesize-summary',
          title: 'Summarize deliverable & next edits',
          description: 'Highlight created artifacts, checks passed, and suggested follow-ups.',
          targetStudio: 'workspace',
          enabled: true,
          approvalRequired: false,
          dependsOn: ['step_validate_suite'],
          status: 'pending',
        },
      ];
    }
  }

  return {
    id: makeId('plan'),
    intent: classified.intent,
    intentLabel: classified.intentLabel,
    prompt: input.prompt.trim(),
    reasoningSummary: classified.reasoningSummary,
    targetSceneId: input.targetScene?.id,
    attachmentName: input.attachmentName,
    selectedMemoryIds: input.selectedMemoryIds || [],
    estimatedComplexity:
      classified.intent === 'suite-build' || classified.intent === 'design-flow'
        ? 'complex'
        : classified.intent === 'doc-import'
        ? 'standard'
        : 'simple',
    operations,
    providerOutcome: input.providerOutcome,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Runs real deterministic validation across created/updated SceneDocuments.
 */
export function validateGeneratedScenes(scenes: SceneDocument[]): PlanValidationIssue[] {
  const issues: PlanValidationIssue[] = [];
  for (const scene of scenes) {
    const app = resolveSceneSubApp(scene);
    const activeElements = scene.elements.filter((e) => !e.isDeleted);

    if (app === 'architect' && scene.architectDslCode) {
      const parsed = parseArchitectDsl(scene.architectDslCode);
      issues.push({
        id: `val_arch_${scene.id}`,
        severity: parsed.nodes.length > 0 ? 'pass' : 'warning',
        scope: scene.title,
        message:
          parsed.nodes.length > 0
            ? `Architecture DSL parsed ${parsed.nodes.length} nodes and ${parsed.connections.length} connections cleanly.`
            : 'No DSL nodes detected yet; open in Schema to refine.',
      });
    } else if (app === 'flow' && scene.studioData?.flow) {
      const lint = lintFlowProcess(scene.studioData.flow as FlowState);
      issues.push({
        id: `val_flow_${scene.id}`,
        severity: lint.healthScore >= 90 ? 'pass' : 'warning',
        scope: scene.title,
        message: `BPMN process health ${lint.healthScore}/100 (${lint.issues.length} lint issue${lint.issues.length === 1 ? '' : 's'}).`,
      });
    } else if (app === 'plan' && scene.studioData?.plan) {
      const planData = scene.studioData.plan as PlanState;
      const deps = analyzePlanDependencies(planData.items);
      issues.push({
        id: `val_plan_${scene.id}`,
        severity: deps.conflictEdges.length === 0 ? 'pass' : 'warning',
        scope: scene.title,
        message:
          deps.conflictEdges.length === 0
            ? `${planData.items.length} roadmap items with 0 dependency conflicts.`
            : `${deps.conflictEdges.length} dependency schedule conflict(s) need attention.`,
      });
    } else if (app === 'frame' && scene.studioData?.frame) {
      const frame = scene.studioData.frame as FrameState;
      const ab = frame.artboards[0];
      if (ab) {
        const audit = auditArtboardAccessibility(ab, frame.tokens);
        issues.push({
          id: `val_frame_${scene.id}`,
          severity: audit.failCount === 0 ? 'pass' : 'warning',
          scope: scene.title,
          message:
            audit.failCount === 0
              ? `Accessibility contrast check passed on "${ab.name}".`
              : `${audit.failCount} WCAG contrast issue(s) flagged on "${ab.name}".`,
        });
      }
    } else {
      issues.push({
        id: `val_gen_${scene.id}`,
        severity: activeElements.length > 0 ? 'pass' : 'warning',
        scope: scene.title,
        message: `${activeElements.length} editable canvas object${activeElements.length === 1 ? '' : 's'} ready.`,
      });
    }
  }
  return issues;
}

export interface OperatorExecutionContext {
  folderId: string;
  author: string;
  allScenes: SceneDocument[];
  attachmentName?: string;
  attachmentText?: string;
  suiteSpec?: SuitePipelineGeminiSpec | null;
}

export interface OperatorLiveProgress {
  stepIndex: number;
  totalEnabledSteps: number;
  completedEnabledSteps: number;
  activeOperationId: string | null;
  activeOperationTitle: string | null;
  operations: WorkspaceToolOperation[];
}

export interface CrossStudioBoardLink {
  sceneId: string;
  title: string;
  studio: SubAppId;
  studioLabel: string;
  kind: 'created' | 'updated';
}

const STUDIO_SHORT_LABELS: Record<SubAppId, string> = {
  sketch: 'Trace',
  workshop: 'Huddle',
  architect: 'Schema',
  frame: 'Frame',
  flow: 'Flow',
  atlas: 'Atlas',
  plan: 'Plan',
  deck: 'Deck',
};

export function buildCrossStudioBoardLinks(
  createdScenes: SceneDocument[],
  updatedScenes: SceneDocument[]
): CrossStudioBoardLink[] {
  const seen = new Set<string>();
  const links: CrossStudioBoardLink[] = [];
  const pushScene = (scene: SceneDocument, kind: 'created' | 'updated') => {
    if (seen.has(scene.id)) return;
    seen.add(scene.id);
    const studio = resolveSceneSubApp(scene);
    links.push({
      sceneId: scene.id,
      title: scene.title,
      studio,
      studioLabel: STUDIO_SHORT_LABELS[studio] || studio,
      kind,
    });
  };
  for (const s of createdScenes) pushScene(s, 'created');
  for (const s of updatedScenes) pushScene(s, 'updated');
  return links;
}

interface ExecutionMutableState {
  createdScenes: SceneDocument[];
  updatedScenes: SceneDocument[];
  undoSnapshots: Record<string, SceneDocument>;
  stepStatuses: OperatorExecutionResult['stepStatuses'];
  validationIssues: PlanValidationIssue[];
  workflowDraft?: OperatorExecutionResult['workflowDraft'];
  summaryParts: string[];
}

function executeSingleOperation(
  op: WorkspaceToolOperation,
  plan: WorkspaceExecutionPlan,
  ctx: OperatorExecutionContext,
  state: ExecutionMutableState
): { status: WorkspaceToolOperation['status']; outputSummary: string } {
  if (!op.enabled) {
    return { status: 'skipped', outputSummary: 'Skipped by user.' };
  }

  if (op.kind === 'compile-linked-suite') {
    const suite = compilePromptToLinkedSuite({
      prompt: plan.prompt || 'Product Architecture & Delivery Suite',
      folderId: ctx.folderId,
      author: ctx.author,
      infraFilename: ctx.attachmentText ? ctx.attachmentName : undefined,
      infraCode: ctx.attachmentText || undefined,
      geminiSpec: ctx.suiteSpec || null,
    });
    state.createdScenes.push(...suite.scenes);
    state.summaryParts.push(`Created ${suite.scenes.length} linked editable boards (${suite.initiativeTitle}).`);
    return {
      status: 'completed',
      outputSummary: `Created ${suite.scenes.length} linked boards: ${suite.scenes.map((s) => s.title).join(', ')}.`,
    };
  }

  if (op.kind === 'parse-source-to-diagram') {
    const rawContent = (ctx.attachmentText || plan.prompt || '').trim();
    const filename = ctx.attachmentName || 'attached-spec.txt';
    const nowLabel = 'Just now';

    if (looksLikeMermaid(rawContent)) {
      const elements = parseMermaidToExcalidraw(rawContent, { colorScheme: 'pastel' });
      const scene: SceneDocument = {
        id: makeId('scene_doc'),
        title: `Diagram · ${filename.replace(/\.[^.]+$/, '')}`,
        folderId: ctx.folderId,
        appType: 'sketch',
        tags: ['imported', 'mermaid'],
        updatedAt: nowLabel,
        isFavorite: false,
        author: ctx.author,
        collaboratorsCount: 1,
        elements,
        appState: makeDefaultAppState(),
        comments: [],
        versions: [],
      };
      state.createdScenes.push(scene);
      state.summaryParts.push(`Converted Mermaid into ${elements.length} editable objects.`);
      return {
        status: 'completed',
        outputSummary: `Parsed Mermaid into ${elements.length} editable canvas objects.`,
      };
    }

    if (looksLikeSQLDDL(rawContent)) {
      const elements = parseSQLDDLToElements(rawContent, { x: 100, y: 100 }, 'light');
      const infra = importInfraFileToDsl(filename.endsWith('.sql') ? filename : 'schema.sql', rawContent);
      const scene: SceneDocument = {
        id: makeId('scene_erd'),
        title: `ERD · ${filename.replace(/\.[^.]+$/, '')}`,
        folderId: ctx.folderId,
        appType: 'architect',
        tags: ['imported', 'sql-ddl'],
        updatedAt: nowLabel,
        isFavorite: false,
        author: ctx.author,
        collaboratorsCount: 1,
        elements: elements.length > 0 ? elements : compileArchitectDslToElements(infra.dslCode).elements,
        architectDslCode: infra.dslCode,
        appState: makeDefaultAppState(),
        comments: [],
        versions: [],
      };
      state.createdScenes.push(scene);
      state.summaryParts.push(`Converted SQL DDL into ${scene.elements.length} editable ERD objects.`);
      return {
        status: 'completed',
        outputSummary: `Parsed SQL DDL into ${scene.elements.length} editable ERD objects.`,
      };
    }

    if (looksLikePrismaSchema(rawContent)) {
      const elements = parsePrismaSchemaToElements(rawContent, { x: 100, y: 100 }, 'light');
      const infra = importInfraFileToDsl(filename.endsWith('.prisma') ? filename : 'schema.prisma', rawContent);
      const scene: SceneDocument = {
        id: makeId('scene_prisma'),
        title: `Schema · ${filename.replace(/\.[^.]+$/, '')}`,
        folderId: ctx.folderId,
        appType: 'architect',
        tags: ['imported', 'prisma'],
        updatedAt: nowLabel,
        isFavorite: false,
        author: ctx.author,
        collaboratorsCount: 1,
        elements: elements.length > 0 ? elements : compileArchitectDslToElements(infra.dslCode).elements,
        architectDslCode: infra.dslCode,
        appState: makeDefaultAppState(),
        comments: [],
        versions: [],
      };
      state.createdScenes.push(scene);
      state.summaryParts.push(`Converted Prisma schema into ${scene.elements.length} editable objects.`);
      return {
        status: 'completed',
        outputSummary: `Parsed Prisma schema into ${scene.elements.length} editable objects.`,
      };
    }

    const infra = importInfraFileToDsl(filename, rawContent);
    if (infra.dslCode && infra.nodeCount > 0) {
      const compiled = compileArchitectDslToElements(infra.dslCode);
      const scene: SceneDocument = {
        id: makeId('scene_arch'),
        title: `Architecture · ${filename.replace(/\.[^.]+$/, '')}`,
        folderId: ctx.folderId,
        appType: 'architect',
        tags: ['imported', infra.format],
        updatedAt: nowLabel,
        isFavorite: false,
        author: ctx.author,
        collaboratorsCount: 1,
        elements: compiled.elements,
        architectDslCode: infra.dslCode,
        appState: makeDefaultAppState(),
        comments: [],
        versions: [],
      };
      state.createdScenes.push(scene);
      state.summaryParts.push(infra.summary);
      return {
        status: 'completed',
        outputSummary: infra.summary,
      };
    }

    const suite = compilePromptToLinkedSuite({
      prompt: plan.prompt || rawContent.slice(0, 500) || 'Document Visual Synthesis',
      folderId: ctx.folderId,
      author: ctx.author,
      infraFilename: filename,
      infraCode: rawContent,
    });
    state.createdScenes.push(suite.schemaScene);
    state.summaryParts.push(`Created editable architecture board from ${filename}.`);
    return {
      status: 'completed',
      outputSummary: `Synthesized editable architecture board "${suite.schemaScene.title}" from document.`,
    };
  }

  if (op.kind === 'run-studio-skill') {
    const target = ctx.allScenes.find((s) => s.id === plan.targetSceneId);
    if (!target) {
      return {
        status: 'failed',
        outputSummary: 'No target board selected to improve.',
      };
    }
    const chosenSkillId =
      (op.skillId as StudioAiSkillId | undefined) || selectBestSkillForScene(target, plan.prompt);
    const res = executeStudioAiSkill({
      scene: target,
      allScenes: ctx.allScenes,
      skillId: chosenSkillId,
      prompt: plan.prompt,
      aiPowered: plan.providerOutcome.mode === 'live-ai',
      providerLabel: plan.providerOutcome.providerLabel,
    });
    if (res.changedCurrentScene) {
      state.undoSnapshots[target.id] = target;
      state.updatedScenes.push(res.nextScene);
      state.summaryParts.push(res.summary);
      return { status: 'completed', outputSummary: res.summary };
    }
    if (res.spawnedScene) {
      state.createdScenes.push(res.spawnedScene);
      state.summaryParts.push(res.summary);
      return { status: 'completed', outputSummary: res.summary };
    }
    state.summaryParts.push(res.summary);
    return { status: 'completed', outputSummary: res.summary };
  }

  if (op.kind === 'validate-artifacts') {
    const targets = [...state.createdScenes, ...state.updatedScenes];
    state.validationIssues = validateGeneratedScenes(targets);
    const passCount = state.validationIssues.filter((i) => i.severity === 'pass').length;
    const warnCount = state.validationIssues.filter((i) => i.severity !== 'pass').length;
    return {
      status: 'completed',
      outputSummary: `${passCount} check(s) passed${warnCount > 0 ? `, ${warnCount} warning(s)` : ''}.`,
    };
  }

  if (op.kind === 'synthesize-summary') {
    return {
      status: 'completed',
      outputSummary:
        state.summaryParts.join(' ') ||
        `Completed ${state.createdScenes.length} created and ${state.updatedScenes.length} updated boards.`,
    };
  }

  if (op.kind === 'create-workflow-definition') {
    const cleanTitle = plan.prompt
      .replace(/^(save|create|build|turn into)\s+(a\s+)?(reusable\s+)?(workflow|skill)\s+(for|to)?\s*/i, '')
      .trim();
    const title = (cleanTitle || 'Custom Workspace Workflow').slice(0, 56);
    const steps: WorkflowStepDefinition[] = [
      {
        id: makeId('step'),
        title: 'Generate linked artifacts',
        description: `Execute workflow objective: ${plan.prompt.slice(0, 140)}`,
        kind: plan.targetSceneId ? 'run-studio-skill' : 'compile-linked-suite',
        targetStudio: 'workspace',
        approvalRequired: Boolean(plan.targetSceneId),
        dependsOn: [],
      },
      {
        id: makeId('step'),
        title: 'Validate resulting boards',
        description: 'Run deterministic checks on architecture, flow, contrast, or schedule.',
        kind: 'validate-artifacts',
        targetStudio: 'workspace',
        approvalRequired: false,
        dependsOn: [],
      },
    ];
    state.workflowDraft = {
      name: title.charAt(0).toUpperCase() + title.slice(1),
      purpose: plan.prompt.slice(0, 220),
      intent: plan.targetSceneId ? 'board-improve' : 'suite-build',
      examplePrompt: plan.prompt,
      steps,
      expectedOutputs: ['Editable workspace boards', 'Validation report'],
      validationRules: ['All generated artifacts verified'],
      version: 1,
    };
    state.summaryParts.push(`Created reusable workflow "${state.workflowDraft.name}".`);
    return {
      status: 'completed',
      outputSummary: `Prepared reusable workflow "${state.workflowDraft.name}".`,
    };
  }

  return { status: 'completed', outputSummary: 'Step completed.' };
}

/**
 * Executes an approved workspace plan synchronously (deterministic tests & batch use).
 */
export function executeWorkspacePlan(
  plan: WorkspaceExecutionPlan,
  ctx: OperatorExecutionContext
): OperatorExecutionResult {
  const state: ExecutionMutableState = {
    createdScenes: [],
    updatedScenes: [],
    undoSnapshots: {},
    stepStatuses: {},
    validationIssues: [],
    summaryParts: [],
  };

  for (const op of plan.operations) {
    state.stepStatuses[op.id] = executeSingleOperation(op, plan, ctx, state);
  }

  return {
    ok: state.createdScenes.length > 0 || state.updatedScenes.length > 0 || Boolean(state.workflowDraft),
    summary: state.summaryParts.join(' ') || 'Plan completed. No changes were needed.',
    createdScenes: state.createdScenes,
    updatedScenes: state.updatedScenes,
    undoSnapshots: state.undoSnapshots,
    validationIssues: state.validationIssues,
    stepStatuses: state.stepStatuses,
    providerOutcome: plan.providerOutcome,
    workflowDraft: state.workflowDraft,
  };
}

/**
 * Executes an approved workspace plan step-by-step asynchronously, emitting
 * real live progress events (`running` -> `completed` / `failed` / `skipped`)
 * so the UI streams authentic step updates while boards are built and verified.
 */
export async function executeWorkspacePlanAsync(
  plan: WorkspaceExecutionPlan,
  ctx: OperatorExecutionContext,
  onProgress?: (progress: OperatorLiveProgress) => void,
  options: { stepDelayMs?: number } = {}
): Promise<OperatorExecutionResult> {
  const delayMs = Math.max(0, options.stepDelayMs ?? 90);
  const state: ExecutionMutableState = {
    createdScenes: [],
    updatedScenes: [],
    undoSnapshots: {},
    stepStatuses: {},
    validationIssues: [],
    summaryParts: [],
  };

  const liveOps: WorkspaceToolOperation[] = plan.operations.map((op) => ({
    ...op,
    status: op.enabled ? 'pending' : 'skipped',
    outputSummary: op.enabled ? undefined : 'Skipped by user.',
  }));
  const totalEnabledSteps = liveOps.filter((op) => op.enabled).length;
  let completedEnabledSteps = 0;

  for (let idx = 0; idx < liveOps.length; idx++) {
    const op = liveOps[idx];
    if (!op.enabled) {
      op.status = 'skipped';
      op.outputSummary = 'Skipped by user.';
      state.stepStatuses[op.id] = { status: 'skipped', outputSummary: 'Skipped by user.' };
      onProgress?.({
        stepIndex: idx,
        totalEnabledSteps,
        completedEnabledSteps,
        activeOperationId: null,
        activeOperationTitle: null,
        operations: liveOps.map((item) => ({ ...item })),
      });
      continue;
    }

    op.status = 'running';
    onProgress?.({
      stepIndex: idx,
      totalEnabledSteps,
      completedEnabledSteps,
      activeOperationId: op.id,
      activeOperationTitle: op.title,
      operations: liveOps.map((item) => ({ ...item })),
    });

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    try {
      const stepOutcome = executeSingleOperation(op, plan, ctx, state);
      op.status = stepOutcome.status;
      op.outputSummary = stepOutcome.outputSummary;
      state.stepStatuses[op.id] = stepOutcome;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Step execution failed.';
      op.status = 'failed';
      op.outputSummary = errMsg;
      state.stepStatuses[op.id] = { status: 'failed', outputSummary: errMsg };
    }

    completedEnabledSteps += 1;
    onProgress?.({
      stepIndex: idx,
      totalEnabledSteps,
      completedEnabledSteps,
      activeOperationId: null,
      activeOperationTitle: null,
      operations: liveOps.map((item) => ({ ...item })),
    });
  }

  return {
    ok: state.createdScenes.length > 0 || state.updatedScenes.length > 0 || Boolean(state.workflowDraft),
    summary: state.summaryParts.join(' ') || 'Plan completed. No changes were needed.',
    createdScenes: state.createdScenes,
    updatedScenes: state.updatedScenes,
    undoSnapshots: state.undoSnapshots,
    validationIssues: state.validationIssues,
    stepStatuses: state.stepStatuses,
    providerOutcome: plan.providerOutcome,
    workflowDraft: state.workflowDraft,
  };
}

