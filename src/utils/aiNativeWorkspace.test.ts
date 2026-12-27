import test from 'node:test';
import assert from 'node:assert/strict';
import type { SceneDocument } from '../types/excalidraw';
import {
  AI_PROVIDER_REGISTRY,
  FREE_TIER_GEMINI_FALLBACK_CHAIN,
  formatProviderAttribution,
  getGeminiFallbackModels,
  getSafeThinkingLevelForModel,
  orderGeminiModelsForExecution,
  selectOptimalModelForTask,
  validateWorkspaceOperation,
} from './aiProviderLayer';
import {
  addMemoryEntry,
  buildSelectiveWorkspaceDigest,
  deleteMemoryEntry,
  selectRelevantMemory,
  toggleMemoryEntry,
  updateMemoryEntry,
} from './projectMemoryEngine';
import {
  BUILT_IN_WORKFLOWS,
  addWorkflowStep,
  createCustomWorkflow,
  deleteCustomWorkflow,
  duplicateWorkflowAsCustom,
  exportWorkflowToJson,
  importWorkflowFromJson,
  moveWorkflowStep,
  recordWorkflowExecution,
  removeWorkflowStep,
  updateCustomWorkflow,
  updateWorkflowStep,
} from './workflowSkillEngine';
import {
  executeAnthropicCompatibleTask,
  executeOpenAiCompatibleTask,
  executeStructuredAiTask,
  getAiCapabilitiesSummary,
} from '../../server/ai/providerRouter';
import {
  buildCrossStudioBoardLinks,
  buildExecutionPlan,
  classifyUserIntent,
  executeWorkspacePlan,
  executeWorkspacePlanAsync,
  selectBestSkillForScene,
  validateGeneratedScenes,
} from './workspaceOperatorEngine';
import {
  mergeCustomWorkflows,
  mergeMemoryEntries,
  mergeWorkspacePreferences,
  sanitizeMemoryEntryForCloud,
  sanitizeWorkflowForCloud,
} from './workspaceSyncMerge';

function makeScene(overrides: Partial<SceneDocument> = {}): SceneDocument {
  return {
    id: 'scene_ops_1',
    title: 'Checkout Architecture',
    folderId: 'folder_arch',
    tags: ['billing'],
    updatedAt: 'Just now',
    isFavorite: false,
    author: 'Lead',
    collaboratorsCount: 1,
    appType: 'architect',
    architectDslCode: 'api_service [shape: service]\norders_db [shape: db]\napi_service -> orders_db: write',
    elements: [],
    appState: {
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
    },
    comments: [],
    versions: [],
    ...overrides,
  };
}

test('aiProviderLayer routes task complexity and blocks deprecated legacy Gemini models', () => {
  assert.ok(AI_PROVIDER_REGISTRY.gemini.supportsStructuredJson);
  assert.equal(selectOptimalModelForTask('simple', 'gemini'), 'gemini-3.5-flash-lite');
  assert.equal(selectOptimalModelForTask('standard', 'gemini'), 'gemini-3.5-flash-lite');
  assert.equal(selectOptimalModelForTask('complex', 'gemini'), 'gemini-4-hydrogen');
  assert.equal(selectOptimalModelForTask('simple', 'gemini', 'gemini-1.5-flash'), 'gemini-3.5-flash-lite');
  assert.equal(selectOptimalModelForTask('standard', 'gemini', 'gemini-2.0-flash'), 'gemini-3.5-flash-lite');
  assert.equal(selectOptimalModelForTask('simple', 'gemini', 'gemini-4-hydrogen'), 'gemini-3.5-flash-lite');
  assert.deepEqual(
    getGeminiFallbackModels('gemini-2.0-flash'),
    [...FREE_TIER_GEMINI_FALLBACK_CHAIN]
  );

  const liveLabel = formatProviderAttribution({
    mode: 'live-ai',
    provider: 'gemini',
    model: 'gemini-helium',
    providerLabel: 'Gemini (gemini-helium)',
  });
  assert.match(liveLabel, /Live AI/);
  const localLabel = formatProviderAttribution({
    mode: 'local-engine',
    provider: 'local-deterministic',
    model: 'calque-local-v1',
    providerLabel: 'Local Engine',
    fallbackReason: 'Offline fallback',
  });
  assert.match(localLabel, /Local Engine.*Offline fallback/);
});

test('validateWorkspaceOperation accepts valid operations and rejects invalid kinds', () => {
  const valid = validateWorkspaceOperation({
    id: 'step_1',
    kind: 'compile-linked-suite',
    title: 'Build suite',
    description: 'Generate linked boards',
    targetStudio: 'workspace',
    enabled: true,
    approvalRequired: false,
    dependsOn: [],
  });
  assert.equal(valid.ok, true);

  const invalid = validateWorkspaceOperation({
    id: 'step_bad',
    kind: 'delete-everything',
    title: 'Unsafe op',
  });
  assert.equal(invalid.ok, false);
});

test('projectMemoryEngine CRUD and budget-aware selective relevance filtering', () => {
  let entries = addMemoryEntry([], {
    scopeKey: 'folder_arch',
    kind: 'convention',
    title: 'Database engine',
    content: 'Use PostgreSQL with idempotent webhook ledger writes.',
    tags: ['postgres', 'billing'],
  });
  entries = addMemoryEntry(entries, {
    scopeKey: 'global',
    kind: 'preference',
    title: 'Theme preference',
    content: 'Prefer neutral slate diagrams with high contrast labels.',
  });
  entries = addMemoryEntry(entries, {
    scopeKey: 'folder_other',
    kind: 'decision',
    title: 'Unrelated folder decision',
    content: 'Marketing site uses editorial serif typography.',
  });

  // Update & toggle
  const targetId = entries[2].id;
  entries = updateMemoryEntry(entries, targetId, { content: 'Use PostgreSQL 16 with idempotent ledger writes.' });
  const prefId = entries.find((e) => e.title === 'Theme preference')!.id;
  entries = toggleMemoryEntry(entries, prefId); // disable preference

  const relevant = selectRelevantMemory(entries, {
    query: 'Design billing webhook ledger schema',
    scopeKey: 'folder_arch',
    maxChars: 300,
    maxEntries: 3,
  });
  assert.equal(relevant.selected.length, 1);
  assert.equal(relevant.selected[0].title, 'Database engine');
  assert.match(relevant.formattedContext, /PostgreSQL 16/);

  entries = deleteMemoryEntry(entries, targetId);
  assert.equal(entries.length, 2);

  const digest = buildSelectiveWorkspaceDigest([makeScene()], {
    targetSceneId: 'scene_ops_1',
    query: 'checkout',
  });
  assert.match(digest, /Checkout Architecture/);
  assert.match(digest, /\(selected\)/);
});

test('workflowSkillEngine handles built-ins, custom CRUD, versioning, history, and JSON round-trip', () => {
  assert.ok(BUILT_IN_WORKFLOWS.length >= 5);
  const dup = duplicateWorkflowAsCustom([], BUILT_IN_WORKFLOWS[0]);
  assert.equal(dup.created.isBuiltIn, false);
  assert.equal(dup.created.version, 1);

  const updated = updateCustomWorkflow(dup.list, dup.created.id, {
    name: 'Weekly Billing Review',
    purpose: 'Audit architecture and verify zero conflicts.',
  });
  assert.equal(updated[0].version, 2);
  assert.equal(updated[0].name, 'Weekly Billing Review');

  const withHistory = recordWorkflowExecution(updated, dup.created.id, {
    promptSummary: 'Run weekly review',
    providerLabel: 'Local Engine',
    outcome: 'completed',
    artifactsCreated: 4,
    artifactsUpdated: 0,
    validationSummary: '4/4 checks passed',
  });
  assert.equal(withHistory[0].history.length, 1);

  const json = exportWorkflowToJson(withHistory[0]);
  const imported = importWorkflowFromJson(json);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    const saved = createCustomWorkflow(withHistory, imported.draft);
    assert.equal(saved.list.length, 2);
    const cleaned = deleteCustomWorkflow(saved.list, dup.created.id);
    assert.equal(cleaned.length, 1);
  }

  const badImport = importWorkflowFromJson('{"name":"Broken","steps":[]}');
  assert.equal(badImport.ok, false);
});

test('workspaceOperatorEngine classifies intents and runs Idea -> Linked Suite with validation', () => {
  const c1 = classifyUserIntent({ prompt: 'Build a multi-region checkout billing platform' });
  assert.equal(c1.intent, 'suite-build');

  const c2 = classifyUserIntent({
    prompt: 'Convert this schema into a diagram',
    attachmentName: 'schema.sql',
    attachmentText: 'CREATE TABLE users (id UUID PRIMARY KEY);',
  });
  assert.equal(c2.intent, 'doc-import');

  const scene = makeScene();
  const c3 = classifyUserIntent({
    prompt: 'Audit and improve resilience on this board',
    targetScene: scene,
  });
  assert.equal(c3.intent, 'board-improve');
  assert.equal(selectBestSkillForScene(scene, 'audit resilience'), 'schema-audit-resilience');

  const c4 = classifyUserIntent({
    prompt: 'Save a reusable workflow for weekly architecture audits',
  });
  assert.equal(c4.intent, 'workflow-create');

  // End-to-end execution: Idea -> 4 linked editable native boards
  const plan = buildExecutionPlan({
    prompt: 'Multi-region SaaS billing and webhook ledger',
    providerOutcome: {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine',
    },
  });
  const result = executeWorkspacePlan(plan, {
    folderId: 'folder_arch',
    author: 'QA',
    allScenes: [scene],
  });
  assert.equal(result.ok, true);
  assert.equal(result.createdScenes.length, 4);
  assert.ok(result.validationIssues.length >= 4);
});

test('workspaceOperatorEngine converts SQL DDL to editable ERD and improves existing board with undo snapshot', () => {
  const sql = `
    CREATE TABLE orgs (id UUID PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE invoices (id UUID PRIMARY KEY, org_id UUID NOT NULL REFERENCES orgs(id));
  `;
  const docPlan = buildExecutionPlan({
    prompt: 'Visualize this SQL schema',
    attachmentName: 'billing.sql',
    attachmentText: sql,
    providerOutcome: {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine',
    },
  });
  const docRes = executeWorkspacePlan(docPlan, {
    folderId: 'folder_arch',
    author: 'QA',
    allScenes: [],
    attachmentName: 'billing.sql',
    attachmentText: sql,
  });
  assert.equal(docRes.ok, true);
  assert.equal(docRes.createdScenes.length, 1);
  assert.ok(docRes.createdScenes[0].elements.length > 0);
  assert.ok(validateGeneratedScenes(docRes.createdScenes).some((v) => v.severity === 'pass'));

  const existing = makeScene();
  const improvePlan = buildExecutionPlan({
    prompt: 'Audit and improve resilience on this board',
    targetScene: existing,
    providerOutcome: {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine',
    },
  });
  const improveRes = executeWorkspacePlan(improvePlan, {
    folderId: 'folder_arch',
    author: 'QA',
    allScenes: [existing],
  });
  assert.equal(improveRes.ok, true);
  assert.equal(improveRes.updatedScenes.length, 1);
  assert.ok(improveRes.undoSnapshots[existing.id]);
  assert.equal(improveRes.undoSnapshots[existing.id].architectDslCode, existing.architectDslCode);
  assert.match(improveRes.updatedScenes[0].architectDslCode || '', /api_gateway/);
});

test('workspaceOperatorEngine drafts reusable workflow from natural language', () => {
  const plan = buildExecutionPlan({
    prompt: 'Save a reusable workflow for weekly architecture reviews',
    providerOutcome: {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine',
    },
  });
  const res = executeWorkspacePlan(plan, {
    folderId: 'folder_arch',
    author: 'QA',
    allScenes: [],
  });
  assert.equal(res.ok, true);
  assert.ok(res.workflowDraft);
  assert.ok(res.workflowDraft.steps.length >= 1);
});

test('workflowSkillEngine supports adding, updating, reordering, and removing steps safely', () => {
  const initial = BUILT_IN_WORKFLOWS[0].steps.map((s) => ({ ...s, dependsOn: [...s.dependsOn] }));
  const added = addWorkflowStep(initial, {
    id: 'step_extra',
    title: 'Security review gate',
    targetStudio: 'architect',
    approvalRequired: true,
  });
  assert.equal(added.length, initial.length + 1);
  assert.equal(added[added.length - 1].approvalRequired, true);

  const edited = updateWorkflowStep(added, 'step_extra', {
    title: 'Final Security Gate',
    targetStudio: 'flow',
  });
  assert.equal(edited[edited.length - 1].title, 'Final Security Gate');
  assert.equal(edited[edited.length - 1].targetStudio, 'flow');

  const movedUp = moveWorkflowStep(edited, 'step_extra', 'up');
  assert.equal(movedUp[movedUp.length - 2].id, 'step_extra');

  const removed = removeWorkflowStep(movedUp, 'step_compile_suite');
  assert.equal(removed.length, edited.length - 1);
  assert.ok(removed.every((s) => !s.dependsOn.includes('step_compile_suite')));

  // Minimum 1-step safeguard
  const singleStep = [removed[0]];
  assert.equal(removeWorkflowStep(singleStep, singleStep[0].id).length, 1);
});

test('providerRouter capabilities summary never leaks secrets and adapters fail honestly when unconfigured', async () => {
  const fakeSecret = 'TEST_ONLY_DO_NOT_LEAK_XYZ987';
  const summary = getAiCapabilitiesSummary({
    GEMINI_API_KEY: fakeSecret,
    GITHUB_CLIENT_ID: 'gh_id',
    GITHUB_CLIENT_SECRET: 'gh_secret',
    TURN_URLS: 'turn:example.com',
    TURN_USERNAME: 'u',
    TURN_CREDENTIAL: fakeSecret,
  });
  assert.equal(summary.activePrimary, 'gemini');
  assert.equal(summary.providers.find((p) => p.id === 'gemini')?.configured, true);
  assert.equal(summary.providers.find((p) => p.id === 'openai-compatible')?.configured, false);
  assert.equal(summary.providers.find((p) => p.id === 'local-deterministic')?.configured, true);
  assert.equal(summary.integrations.oauthConfigured.github, true);
  assert.equal(summary.integrations.oauthConfigured.jira, false);
  assert.equal(summary.integrations.turnConfigured, true);
  assert.equal(JSON.stringify(summary).includes(fakeSecret), false);

  const emptySummary = getAiCapabilitiesSummary({});
  assert.equal(emptySummary.activePrimary, 'local-deterministic');

  const oaUnconfigured = await executeOpenAiCompatibleTask(
    { complexity: 'simple', systemInstruction: 'sys', input: 'in', schema: {} },
    {}
  );
  assert.equal(oaUnconfigured.ok, false);
  if (!oaUnconfigured.ok) assert.equal(oaUnconfigured.reason, 'unconfigured');

  const oaSsrf = await executeOpenAiCompatibleTask(
    { complexity: 'simple', systemInstruction: 'sys', input: 'in', schema: {} },
    { OPENAI_API_KEY: 'dummy', OPENAI_BASE_URL: 'https://169.254.169.254/latest' }
  );
  assert.equal(oaSsrf.ok, false);
  if (!oaSsrf.ok) assert.equal(oaSsrf.reason, 'external_blocked');

  const anthUnconfigured = await executeAnthropicCompatibleTask(
    { complexity: 'simple', systemInstruction: 'sys', input: 'in', schema: {} },
    {}
  );
  assert.equal(anthUnconfigured.ok, false);
  if (!anthUnconfigured.ok) assert.equal(anthUnconfigured.reason, 'unconfigured');
});

test('executeStructuredAiTask automatically fails over to next free-tier Gemini model on error', async () => {
  const attemptedModels: string[] = [];
  const fakeAi = {
    interactions: {
      create: async (args: { model: string }) => {
        attemptedModels.push(args.model);
        if (args.model === 'gemini-helium') {
          throw new Error('429 rate limited');
        }
        return { output_text: JSON.stringify({ status: 'recovered' }) };
      },
    },
  };
  const result = await executeStructuredAiTask<{ status: string }>(
    {
      complexity: 'simple',
      systemInstruction: 'Return JSON',
      input: 'Check failover',
      schema: { type: 'object' },
      timeoutMs: 6000,
    },
    {
      resolveAuthorizedAiClient: async () => ({
        ok: true,
        ai: fakeAi as never,
        modelName: 'gemini-helium',
        providerLabel: 'Gemini',
        isByok: false,
      }),
      withGeminiRetry: async (fn) => fn(),
      extractCleanErrorMessage: (err, fallback) => (err instanceof Error ? err.message : fallback),
    }
  );
  assert.equal(result.ok, true);
  assert.deepEqual(attemptedModels, ['gemini-helium', 'gemini-3.5-flash-lite']);
  if (result.ok) {
    assert.equal(result.data.status, 'recovered');
    assert.equal(result.model, 'gemini-3.5-flash-lite');
    assert.equal(result.fallbackUsed, true);
    assert.match(result.providerLabel, /Auto-fallback/);
  }
});

test('orderGeminiModelsForExecution respects speed profiles, cooldowns, and safe thinking levels', () => {
  assert.deepEqual(
    orderGeminiModelsForExecution({ complexity: 'complex', speedProfile: 'fast' }),
    ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen']
  );
  assert.deepEqual(
    orderGeminiModelsForExecution({ complexity: 'simple', speedProfile: 'balanced' }),
    ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-helium']
  );
  assert.deepEqual(
    orderGeminiModelsForExecution({
      complexity: 'simple',
      speedProfile: 'fast',
      cooledDownModels: ['gemini-3.5-flash-lite'],
    }),
    ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite']
  );
  assert.equal(getSafeThinkingLevelForModel('gemini-4-hydrogen', 'minimal'), 'low');
  assert.equal(getSafeThinkingLevelForModel('gemini-helium', 'minimal'), 'minimal');
});

test('executeWorkspacePlanAsync emits live step progress and builds cross-studio board links', async () => {
  const plan = buildExecutionPlan({
    prompt: 'Multi-region billing gateway',
    providerOutcome: {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine',
    },
  });
  // Disable final summary step so skipped progress is also exercised
  if (plan.operations.length > 2) {
    plan.operations[plan.operations.length - 1].enabled = false;
  }

  const snapshots: Array<{ activeOperationId: string | null; completed: number; statuses: Array<string | undefined> }> = [];
  const res = await executeWorkspacePlanAsync(
    plan,
    { folderId: 'folder_arch', author: 'QA', allScenes: [] },
    (progress) => {
      snapshots.push({
        activeOperationId: progress.activeOperationId,
        completed: progress.completedEnabledSteps,
        statuses: progress.operations.map((o) => o.status),
      });
    },
    { stepDelayMs: 0 }
  );

  assert.equal(res.ok, true);
  assert.equal(res.createdScenes.length, 4);
  assert.ok(snapshots.some((s) => s.activeOperationId !== null && s.statuses.includes('running')));
  assert.ok(snapshots[snapshots.length - 1].statuses.includes('completed'));
  assert.ok(snapshots[snapshots.length - 1].statuses.includes('skipped'));

  const links = buildCrossStudioBoardLinks(res.createdScenes, res.updatedScenes);
  assert.equal(links.length, 4);
  assert.ok(links.every((l) => l.kind === 'created' && Boolean(l.studioLabel)));
});

test('workspaceSyncMerge cleanly merges memory, custom workflows, preferences, and sanitizes cloud payloads', () => {
  const mergedMem = mergeMemoryEntries(
    [
      {
        id: 'mem_1',
        scopeKey: 'global',
        kind: 'convention',
        title: 'Local old',
        content: 'Old local content',
        tags: ['a'],
        enabled: true,
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
      {
        id: 'mem_2',
        scopeKey: 'folder_1',
        kind: 'decision',
        title: 'Local only',
        content: 'Local only decision',
        tags: [],
        enabled: false,
        updatedAt: '2026-01-02T10:00:00.000Z',
      },
    ],
    [
      {
        id: 'mem_1',
        scopeKey: 'global',
        kind: 'convention',
        title: 'Cloud newer',
        content: 'Newer cloud content',
        tags: ['a', 'b'],
        enabled: true,
        updatedAt: '2026-01-03T10:00:00.000Z',
      },
    ]
  );
  assert.equal(mergedMem.length, 2);
  assert.equal(mergedMem[0].id, 'mem_1');
  assert.equal(mergedMem[0].title, 'Cloud newer');

  const mergedWf = mergeCustomWorkflows(
    [
      {
        id: 'builtin_skip',
        name: 'BuiltIn',
        purpose: 'Should exclude',
        intent: 'suite-build',
        examplePrompt: 'Prompt',
        inputs: [],
        steps: [],
        expectedOutputs: [],
        validationRules: [],
        isBuiltIn: true,
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        history: [],
      },
      {
        id: 'wf_custom_1',
        name: 'Local v1',
        purpose: 'Old version',
        intent: 'suite-build',
        examplePrompt: 'Build billing',
        inputs: [],
        steps: [
          {
            id: 's1',
            title: 'Compile',
            description: 'Build',
            kind: 'compile-linked-suite',
            targetStudio: 'workspace',
            approvalRequired: false,
            dependsOn: [],
          },
        ],
        expectedOutputs: ['Boards'],
        validationRules: ['Valid'],
        isBuiltIn: false,
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        history: [
          {
            id: 'run_local',
            workflowId: 'wf_custom_1',
            timestamp: '2026-01-01T01:00:00.000Z',
            promptSummary: 'Run 1',
            providerLabel: 'Local Engine',
            outcome: 'completed',
            artifactsCreated: 4,
            artifactsUpdated: 0,
            validationSummary: 'OK',
          },
        ],
      },
    ],
    [
      {
        id: 'wf_custom_1',
        name: 'Cloud v2',
        purpose: 'Updated version',
        intent: 'suite-build',
        examplePrompt: 'Build billing v2',
        inputs: [],
        steps: [
          {
            id: 's1',
            title: 'Compile',
            description: 'Build',
            kind: 'compile-linked-suite',
            targetStudio: 'workspace',
            approvalRequired: false,
            dependsOn: [],
          },
        ],
        expectedOutputs: ['Boards'],
        validationRules: ['Valid'],
        isBuiltIn: false,
        version: 2,
        updatedAt: '2026-01-02T00:00:00.000Z',
        history: [
          {
            id: 'run_cloud',
            workflowId: 'wf_custom_1',
            timestamp: '2026-01-02T01:00:00.000Z',
            promptSummary: 'Run 2',
            providerLabel: 'Gemini',
            outcome: 'completed',
            artifactsCreated: 4,
            artifactsUpdated: 0,
            validationSummary: 'OK',
          },
        ],
      },
    ]
  );
  assert.equal(mergedWf.length, 1);
  assert.equal(mergedWf[0].name, 'Cloud v2');
  assert.equal(mergedWf[0].history.length, 2);

  const mergedPrefs = mergeWorkspacePreferences(
    { theme: 'light', aiSpeedProfile: 'fast', updatedAt: '2026-01-01T00:00:00.000Z' },
    { theme: 'dark', aiSpeedProfile: 'balanced', updatedAt: '2026-01-02T00:00:00.000Z' }
  );
  assert.equal(mergedPrefs.theme, 'dark');
  assert.equal(mergedPrefs.aiSpeedProfile, 'balanced');

  const safeMem = sanitizeMemoryEntryForCloud({
    id: 'bad/id with spaces',
    scopeKey: 'global',
    kind: 'decision',
    title: '  Decision title  ',
    content: 'Use Postgres',
    tags: ['pg', ''],
    enabled: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  assert.equal(safeMem.id, 'bad_id_with_spaces');
  assert.deepEqual(safeMem.tags, ['pg']);

  const safeWf = sanitizeWorkflowForCloud(mergedWf[0]);
  assert.equal(safeWf.steps.length, 1);
  assert.equal(safeWf.version, 2);
});


test('orderGeminiModelsForExecution respects speed profiles, cooldowns, and safe thinking levels', () => {
  assert.deepEqual(
    orderGeminiModelsForExecution({ complexity: 'complex', speedProfile: 'fast' }),
    ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen']
  );
  assert.deepEqual(
    orderGeminiModelsForExecution({ complexity: 'simple', speedProfile: 'balanced' }),
    ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-helium']
  );
  assert.deepEqual(
    orderGeminiModelsForExecution({
      complexity: 'simple',
      speedProfile: 'fast',
      cooledDownModels: ['gemini-3.5-flash-lite'],
    }),
    ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite']
  );
  assert.equal(getSafeThinkingLevelForModel('gemini-4-hydrogen', 'minimal'), 'low');
  assert.equal(getSafeThinkingLevelForModel('gemini-helium', 'minimal'), 'minimal');
});

test('executeWorkspacePlanAsync emits live step progress and builds cross-studio board links', async () => {
  const plan = buildExecutionPlan({
    prompt: 'Multi-region billing gateway',
    providerOutcome: {
      mode: 'local-engine',
      provider: 'local-deterministic',
      model: 'calque-local-v1',
      providerLabel: 'Local Engine',
    },
  });
  // Disable final summary step so skipped progress is also exercised
  if (plan.operations.length > 2) {
    plan.operations[plan.operations.length - 1].enabled = false;
  }

  const snapshots: Array<{ activeOperationId: string | null; completed: number; statuses: Array<string | undefined> }> = [];
  const res = await executeWorkspacePlanAsync(
    plan,
    { folderId: 'folder_arch', author: 'QA', allScenes: [] },
    (progress) => {
      snapshots.push({
        activeOperationId: progress.activeOperationId,
        completed: progress.completedEnabledSteps,
        statuses: progress.operations.map((o) => o.status),
      });
    },
    { stepDelayMs: 0 }
  );

  assert.equal(res.ok, true);
  assert.equal(res.createdScenes.length, 4);
  assert.ok(snapshots.some((s) => s.activeOperationId !== null && s.statuses.includes('running')));
  assert.ok(snapshots[snapshots.length - 1].statuses.includes('completed'));
  assert.ok(snapshots[snapshots.length - 1].statuses.includes('skipped'));

  const links = buildCrossStudioBoardLinks(res.createdScenes, res.updatedScenes);
  assert.equal(links.length, 4);
  assert.ok(links.every((l) => l.kind === 'created' && Boolean(l.studioLabel)));
});

test('workspaceSyncMerge cleanly merges memory, custom workflows, preferences, and sanitizes cloud payloads', () => {
  const mergedMem = mergeMemoryEntries(
    [
      {
        id: 'mem_1',
        scopeKey: 'global',
        kind: 'convention',
        title: 'Local old',
        content: 'Old local content',
        tags: ['a'],
        enabled: true,
        updatedAt: '2026-01-01T10:00:00.000Z',
      },
      {
        id: 'mem_2',
        scopeKey: 'folder_1',
        kind: 'decision',
        title: 'Local only',
        content: 'Local only decision',
        tags: [],
        enabled: false,
        updatedAt: '2026-01-02T10:00:00.000Z',
      },
    ],
    [
      {
        id: 'mem_1',
        scopeKey: 'global',
        kind: 'convention',
        title: 'Cloud newer',
        content: 'Newer cloud content',
        tags: ['a', 'b'],
        enabled: true,
        updatedAt: '2026-01-03T10:00:00.000Z',
      },
    ]
  );
  assert.equal(mergedMem.length, 2);
  assert.equal(mergedMem[0].id, 'mem_1');
  assert.equal(mergedMem[0].title, 'Cloud newer');

  const mergedWf = mergeCustomWorkflows(
    [
      {
        id: 'builtin_skip',
        name: 'BuiltIn',
        purpose: 'Should exclude',
        intent: 'suite-build',
        examplePrompt: 'Prompt',
        inputs: [],
        steps: [],
        expectedOutputs: [],
        validationRules: [],
        isBuiltIn: true,
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        history: [],
      },
      {
        id: 'wf_custom_1',
        name: 'Local v1',
        purpose: 'Old version',
        intent: 'suite-build',
        examplePrompt: 'Build billing',
        inputs: [],
        steps: [
          {
            id: 's1',
            title: 'Compile',
            description: 'Build',
            kind: 'compile-linked-suite',
            targetStudio: 'workspace',
            approvalRequired: false,
            dependsOn: [],
          },
        ],
        expectedOutputs: ['Boards'],
        validationRules: ['Valid'],
        isBuiltIn: false,
        version: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        history: [
          {
            id: 'run_local',
            workflowId: 'wf_custom_1',
            timestamp: '2026-01-01T01:00:00.000Z',
            promptSummary: 'Run 1',
            providerLabel: 'Local Engine',
            outcome: 'completed',
            artifactsCreated: 4,
            artifactsUpdated: 0,
            validationSummary: 'OK',
          },
        ],
      },
    ],
    [
      {
        id: 'wf_custom_1',
        name: 'Cloud v2',
        purpose: 'Updated version',
        intent: 'suite-build',
        examplePrompt: 'Build billing v2',
        inputs: [],
        steps: [
          {
            id: 's1',
            title: 'Compile',
            description: 'Build',
            kind: 'compile-linked-suite',
            targetStudio: 'workspace',
            approvalRequired: false,
            dependsOn: [],
          },
        ],
        expectedOutputs: ['Boards'],
        validationRules: ['Valid'],
        isBuiltIn: false,
        version: 2,
        updatedAt: '2026-01-02T00:00:00.000Z',
        history: [
          {
            id: 'run_cloud',
            workflowId: 'wf_custom_1',
            timestamp: '2026-01-02T01:00:00.000Z',
            promptSummary: 'Run 2',
            providerLabel: 'Gemini',
            outcome: 'completed',
            artifactsCreated: 4,
            artifactsUpdated: 0,
            validationSummary: 'OK',
          },
        ],
      },
    ]
  );
  assert.equal(mergedWf.length, 1);
  assert.equal(mergedWf[0].name, 'Cloud v2');
  assert.equal(mergedWf[0].history.length, 2);

  const mergedPrefs = mergeWorkspacePreferences(
    { theme: 'light', aiSpeedProfile: 'fast', updatedAt: '2026-01-01T00:00:00.000Z' },
    { theme: 'dark', aiSpeedProfile: 'balanced', updatedAt: '2026-01-02T00:00:00.000Z' }
  );
  assert.equal(mergedPrefs.theme, 'dark');
  assert.equal(mergedPrefs.aiSpeedProfile, 'balanced');

  const safeMem = sanitizeMemoryEntryForCloud({
    id: 'bad/id with spaces',
    scopeKey: 'global',
    kind: 'decision',
    title: '  Decision title  ',
    content: 'Use Postgres',
    tags: ['pg', ''],
    enabled: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  assert.equal(safeMem.id, 'bad_id_with_spaces');
  assert.deepEqual(safeMem.tags, ['pg']);

  const safeWf = sanitizeWorkflowForCloud(mergedWf[0]);
  assert.equal(safeWf.steps.length, 1);
  assert.equal(safeWf.version, 2);
});


