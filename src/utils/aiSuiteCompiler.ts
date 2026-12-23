import { ExcalidrawAppState, SceneDocument } from '../types/excalidraw';
import { compileArchitectDslToElements } from './architectDslEngine';
import { importInfraFileToDsl } from './architectFileImporters';
import {
  DEFAULT_BRAND_KIT,
  DeckSlide,
  DeckState,
  syncDeckToPreviewElements,
} from './deckEngine';
import {
  FlowEdge,
  FlowLane,
  FlowNode,
  FlowState,
  syncFlowToPreviewElements,
} from './flowEngine';
import {
  DEFAULT_AUTOMATION_RULES,
  DEFAULT_CUSTOM_FIELD_DEFS,
  DEFAULT_PLAN_SPRINTS,
  DEFAULT_PLAN_SQUADS,
  DEFAULT_SAVED_VIEWS,
  DEFAULT_WIP_LIMITS,
  PlanItem,
  PlanState,
  getDefaultQuarterStartIso,
  syncPlanToPreviewElements,
} from './planEngine';

export interface SuitePipelineGeminiSpec {
  initiativeTitle: string;
  executiveSummary: string;
  kpis?: Array<{ label: string; value: string; delta?: string }>;
  architectureDsl?: string;
  flowLanes?: Array<{ tempId: string; name: string; role: string }>;
  flowNodes?: Array<{
    tempId: string;
    laneTempId: string;
    type:
      | 'start'
      | 'user_task'
      | 'service_task'
      | 'business_rule_task'
      | 'xor_gateway'
      | 'end';
    label: string;
    durationMinutes?: number;
    costAmount?: number;
    itSystem?: string;
  }>;
  flowEdges?: Array<{
    sourceTempId: string;
    targetTempId: string;
    conditionLabel?: string;
    probabilityPct: number;
    isFallback?: boolean;
  }>;
  planItems?: Array<{
    tempId: string;
    title: string;
    description: string;
    kind: 'epic' | 'task' | 'milestone';
    priority: 'p0' | 'p1' | 'p2' | 'p3';
    squadId: string;
    owner: string;
    startWeek: number;
    durationWeeks: number;
    points: number;
    dependsOnTempIds?: string[];
  }>;
}

export interface SuitePipelinePreset {
  id: string;
  label: string;
  prompt: string;
  tagline: string;
}

export const SUITE_PIPELINE_PRESETS: SuitePipelinePreset[] = [
  {
    id: 'stripe-webhooks',
    label: 'Multi-Region Billing & Webhook Engine',
    tagline: 'Idempotent ledger, DLQ retry flow, engineering roadmap & review deck',
    prompt:
      'Design and ship a multi-region Stripe billing & idempotent webhook retry pipeline with Postgres ledger, Redis deduplication, automated DLQ escalation, and SOC2 audit logging.',
  },
  {
    id: 'enterprise-sso',
    label: 'Enterprise SSO & SCIM Provisioning',
    tagline: 'OIDC/SAML gateway, directory sync workflow, rollout milestones & deck',
    prompt:
      'Build an Enterprise SAML 2.0 SSO & SCIM directory provisioning service with Okta integration, tenant RBAC policy engine, compliance review flow, and Q3 launch plan.',
  },
  {
    id: 'ai-copilot-rag',
    label: 'Streaming AI Copilot & Evaluation Pipeline',
    tagline: 'Gateway, vector store, safety guardrail flow, sprint roadmap & exec pitch',
    prompt:
      'Architect a low-latency streaming AI Copilot service with API Gateway, semantic vector index, moderation policy evaluation flow, BYOK vault, and rollout plan.',
  },
];

export interface CompiledLinkedSuiteResult {
  suiteId: string;
  initiativeTitle: string;
  summary: string;
  schemaScene: SceneDocument;
  flowScene: SceneDocument;
  planScene: SceneDocument;
  deckScene: SceneDocument;
  scenes: [SceneDocument, SceneDocument, SceneDocument, SceneDocument];
}

function makeBaseAppState(): ExcalidrawAppState {
  return {
    viewBackgroundColor: '#ffffff',
    zoom: 1,
    scrollX: 0,
    scrollY: 0,
    gridSize: 20,
    theme: 'light',
    zenModeEnabled: false,
    viewModeEnabled: false,
    roughBowing: 0,
    hachureGap: 5,
    gridStyle: 'dots',
  };
}

function deriveInitiativeTitle(prompt: string): string {
  const clean = prompt.trim().replace(/\s+/g, ' ');
  if (!clean) return 'Platform Initiative Suite';
  const stripped = clean
    .replace(
      /^(?:build|design|architect|create|ship|launch|implement)(?:\s+and\s+(?:build|design|architect|create|ship|launch|implement))?\s+(?:(?:a|an|the)\b\s*)?/i,
      ''
    )
    .split(/[.;,\n]/)[0]
    .trim();
  const words = stripped.split(/\s+/).slice(0, 6);
  const trailingStop = /^(?:with|and|or|for|of|to|in|on|by|via|from|the|a|an)$/i;
  while (words.length > 2 && trailingStop.test(words[words.length - 1])) {
    words.pop();
  }
  const title = words
    .map((w) => (w.length <= 3 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
  return title || 'Platform Initiative Suite';
}

function buildDomainAwareDsl(title: string, prompt: string, infraFilename?: string, infraCode?: string): string {
  if (infraCode && infraCode.trim()) {
    const parsed = importInfraFileToDsl(infraFilename || 'schema.prisma', infraCode);
    if (parsed.dslCode.trim()) {
      return parsed.dslCode;
    }
  }

  const lower = prompt.toLowerCase();
  const hasAuth = /auth|sso|saml|scim|rbac|oidc|okta|token|security/.test(lower);
  const hasBilling = /billing|stripe|payment|invoice|ledger|webhook|subscription/.test(lower);
  const hasQueue = /queue|kafka|retry|dlq|event|worker|stream|async/.test(lower);
  const hasAi = /ai|llm|gemini|rag|vector|copilot|model|inference/.test(lower);
  const hasCache = /redis|cache|session|rate|dedup/.test(lower);

  const lines: string[] = [
    `// Generated by Calque Suite Pipeline`,
    `title ${title}`,
    'direction right',
    'colorMode pastel',
    '',
    'EdgeLayer [color: indigo] {',
    '  ClientApp [icon: webapp, color: slate, label: "Web & API Client", subtitle: "HTTPS / TLS 1.3"]',
    '  EdgeGateway [icon: gateway, color: indigo, label: "API Gateway", subtitle: "Rate Limit · Routing"]',
  ];
  if (hasAuth) {
    lines.push('  IdentityGuard [icon: auth, color: violet, label: "SSO / RBAC Guard", subtitle: "OIDC · SAML · SCIM"]');
  }
  lines.push('}', '');

  lines.push('CoreServices [color: blue] {');
  if (hasBilling) {
    lines.push('  BillingEngine [icon: service, color: blue, label: "Billing & Metering", subtitle: "Idempotent Ledger"]');
  } else if (hasAi) {
    lines.push('  CopilotRuntime [icon: lambda, color: violet, label: "AI Orchestrator", subtitle: "SSE · BYOK Vault"]');
  } else {
    lines.push('  CoreService [icon: service, color: blue, label: "Domain API Service", subtitle: "Stateless Workers"]');
  }
  if (hasQueue) {
    lines.push('  EventBus [icon: kafka, color: orange, label: "Event Broker & DLQ", subtitle: "Exponential Retry"]');
  }
  lines.push('}', '');

  lines.push('DataLayer [color: emerald] {');
  lines.push('  PrimaryPostgres [icon: postgres, color: emerald, label: "PostgreSQL Primary", subtitle: "Multi-AZ · Audit Log"]');
  if (hasCache || hasBilling) {
    lines.push('  RedisCluster [icon: redis, color: rose, label: "Redis Cache", subtitle: "Locks & Idempotency"]');
  }
  if (hasAi) {
    lines.push('  VectorStore [icon: database, color: amber, label: "Embedding Index", subtitle: "Semantic Retrieval"]');
  }
  lines.push('}', '');

  lines.push('ClientApp > EdgeGateway: HTTPS');
  if (hasAuth) {
    lines.push('EdgeGateway > IdentityGuard: Verify Policy');
  }
  const primarySvc = hasBilling ? 'BillingEngine' : hasAi ? 'CopilotRuntime' : 'CoreService';
  lines.push(`EdgeGateway > ${primarySvc}: Route Request`);
  lines.push(`${primarySvc} > PrimaryPostgres: ACID Write`);
  if (hasCache || hasBilling) {
    lines.push(`${primarySvc} > RedisCluster: Idempotency Key`);
  }
  if (hasAi) {
    lines.push(`${primarySvc} > VectorStore: Top-K Context`);
  }
  if (hasQueue) {
    lines.push(`${primarySvc} > EventBus: Publish Async Event`);
    lines.push('EventBus > PrimaryPostgres: Audit Checkpoint');
  }

  return lines.join('\n');
}

function buildHealthyFlowState(
  title: string,
  prompt: string,
  spec?: SuitePipelineGeminiSpec | null
): FlowState {
  const defaultLanes: FlowLane[] = [
    { id: 'lane_req', name: 'Requester / Edge', role: 'Client & Gateway', color: '#d8e6f8' },
    { id: 'lane_core', name: 'Core Automation', role: 'Service Workers', color: '#c8e6cd' },
    { id: 'lane_sec', name: 'Policy & Audit', role: 'Compliance & SRE', color: '#f4ecd6' },
  ];

  if (spec?.flowLanes?.length && spec?.flowNodes?.length && spec?.flowEdges?.length) {
    const laneIdMap = new Map<string, string>();
    const lanes: FlowLane[] = spec.flowLanes.map((l, idx) => {
      const id = `lane_ai_${idx + 1}`;
      laneIdMap.set(l.tempId, id);
      return {
        id,
        name: l.name,
        role: l.role,
        color: ['#d8e6f8', '#c8e6cd', '#f4ecd6', '#e4dcf7'][idx % 4],
      };
    });

    const nodeIdMap = new Map<string, string>();
    const nodes: FlowNode[] = spec.flowNodes.map((n, idx) => {
      const id = `fn_ai_${idx + 1}`;
      nodeIdMap.set(n.tempId, id);
      return {
        id,
        laneId: laneIdMap.get(n.laneTempId) || lanes[0].id,
        type: n.type,
        label: n.label,
        description: `${title} step`,
        x: 80 + idx * 190,
        durationMinutes: Math.max(1, n.durationMinutes ?? (n.type === 'start' || n.type === 'end' ? 1 : 8)),
        costAmount: Math.max(0, n.costAmount ?? 4),
        itSystem: n.itSystem || 'Calque Core',
        automated: n.type === 'service_task' || n.type === 'business_rule_task',
        riskLevel: 'low',
      };
    });

    const edges: FlowEdge[] = spec.flowEdges
      .map((e, idx): FlowEdge | null => {
        const sourceId = nodeIdMap.get(e.sourceTempId);
        const targetId = nodeIdMap.get(e.targetTempId);
        if (!sourceId || !targetId) return null;
        return {
          id: `fe_ai_${idx + 1}`,
          sourceId,
          targetId,
          conditionLabel: e.conditionLabel || '',
          probabilityPct: e.probabilityPct,
          isFallback: e.isFallback,
        };
      })
      .filter((e): e is FlowEdge => Boolean(e));

    // Guarantee gateway outgoing probabilities sum strictly to 100% and fallback exists
    for (const node of nodes) {
      if (node.type === 'xor_gateway') {
        const outs = edges.filter((e) => e.sourceId === node.id);
        if (outs.length >= 2) {
          const sum = outs.reduce((acc, e) => acc + e.probabilityPct, 0);
          if (sum !== 100) {
            const firstPct = Math.round(100 / outs.length);
            outs.forEach((e, i) => {
              e.probabilityPct = i === outs.length - 1 ? 100 - firstPct * (outs.length - 1) : firstPct;
            });
          }
          if (!outs.some((e) => e.isFallback)) {
            outs[outs.length - 1].isFallback = true;
          }
        }
      }
    }

    return {
      version: 1,
      mode: 'model',
      showMetricsOverlay: false,
      heatmapMode: 'off',
      lanes,
      nodes,
      edges,
      dmnTables: [
        {
          id: 'dmn_suite_policy',
          name: `${title} Routing Policy`,
          linkedNodeId: nodes.find((n) => n.type === 'xor_gateway')?.id || nodes[1]?.id || 'fn_ai_1',
          hitPolicy: 'FIRST',
          inputs: [
            { id: 'in_tier', name: 'Tenant Tier', type: 'string' },
            { id: 'in_risk', name: 'Risk Score', type: 'number' },
          ],
          outputs: [{ id: 'out_route', name: 'Execution Path' }],
          rules: [
            { id: 'r_1', inputExprs: ['"enterprise"', '< 40'], outputValues: ['"Fast Path"'] },
            { id: 'r_2', inputExprs: ['"*"', '>= 40'], outputValues: ['"Audit Escalation"'] },
          ],
        },
      ],
      raciOverrides: {},
      sopRuns: [],
      snapshots: [],
      systemGlossary: [],
      approvalState: {
        stage: 'draft',
        versionLabel: 'v1.0',
        owner: 'Process Lead',
        updatedAt: 'Just now',
        history: [],
        acknowledgments: [],
      },
    };
  }

  const lower = prompt.toLowerCase();
  const fastLabel = /billing|webhook/.test(lower)
    ? 'Idempotent Ledger Commit'
    : /sso|auth/.test(lower)
    ? 'Mint Signed OIDC Session'
    : 'Execute Primary Worker';

  const nodes: FlowNode[] = [
    {
      id: 'fn_1',
      laneId: 'lane_req',
      type: 'start',
      label: 'Trigger Request',
      description: `Inbound event entering ${title}.`,
      x: 70,
      durationMinutes: 1,
      costAmount: 0,
      itSystem: 'API Gateway',
      automated: true,
    },
    {
      id: 'fn_2',
      laneId: 'lane_core',
      type: 'service_task',
      label: 'Validate Schema & Auth',
      description: 'Verify signature, tenant quota, and policy headers.',
      x: 250,
      durationMinutes: 2,
      costAmount: 1,
      itSystem: 'Policy Engine',
      automated: true,
    },
    {
      id: 'fn_3',
      laneId: 'lane_core',
      type: 'xor_gateway',
      label: 'Risk & Health Check?',
      description: 'Route clean traffic to fast execution or fallback review.',
      x: 450,
      durationMinutes: 1,
      costAmount: 0,
      itSystem: 'Router',
      automated: true,
    },
    {
      id: 'fn_4',
      laneId: 'lane_core',
      type: 'service_task',
      label: fastLabel,
      description: 'Commit transactional state and emit telemetry span.',
      x: 650,
      durationMinutes: 6,
      costAmount: 2,
      itSystem: 'Core Worker',
      automated: true,
    },
    {
      id: 'fn_5',
      laneId: 'lane_sec',
      type: 'user_task',
      label: 'Fallback Replay & Audit',
      description: 'Inspect exception payload and replay safely from checkpoint.',
      x: 650,
      durationMinutes: 18,
      costAmount: 14,
      itSystem: 'DLQ Console',
      automated: false,
      regulationTag: 'SOC2',
    },
    {
      id: 'fn_6',
      laneId: 'lane_req',
      type: 'end',
      label: 'Completed & Logged',
      description: 'Immutable audit entry sealed and caller acknowledged.',
      x: 880,
      durationMinutes: 1,
      costAmount: 0,
      itSystem: 'Audit Log',
      automated: true,
    },
  ];

  // Balanced 85% + 15% = 100% with explicit fallback => 100/100 lint health score!
  const edges: FlowEdge[] = [
    { id: 'fe_1', sourceId: 'fn_1', targetId: 'fn_2', probabilityPct: 100 },
    { id: 'fe_2', sourceId: 'fn_2', targetId: 'fn_3', probabilityPct: 100 },
    { id: 'fe_3', sourceId: 'fn_3', targetId: 'fn_4', conditionLabel: 'Healthy (Nominal)', probabilityPct: 85 },
    { id: 'fe_4', sourceId: 'fn_3', targetId: 'fn_5', conditionLabel: 'Retry / Fallback', probabilityPct: 15, isFallback: true },
    { id: 'fe_5', sourceId: 'fn_4', targetId: 'fn_6', probabilityPct: 100 },
    { id: 'fe_6', sourceId: 'fn_5', targetId: 'fn_6', probabilityPct: 100 },
  ];

  return {
    version: 1,
    mode: 'model',
    showMetricsOverlay: false,
    heatmapMode: 'off',
    lanes: defaultLanes,
    nodes,
    edges,
    dmnTables: [
      {
        id: 'dmn_suite_1',
        name: `${title} Routing Rules`,
        linkedNodeId: 'fn_3',
        hitPolicy: 'FIRST',
        inputs: [
          { id: 'in_err', name: 'Retry Count', type: 'number' },
          { id: 'in_sig', name: 'Signature Valid', type: 'boolean' },
        ],
        outputs: [{ id: 'out_path', name: 'Route' }],
        rules: [
          { id: 'r_1', inputExprs: ['< 3', 'true'], outputValues: ['"Fast Execution"'] },
          { id: 'r_2', inputExprs: ['>= 3', 'true'], outputValues: ['"Fallback Replay"'] },
        ],
      },
    ],
    raciOverrides: {},
    sopRuns: [],
    snapshots: [],
    systemGlossary: [],
    approvalState: {
      stage: 'draft',
      versionLabel: 'v1.0',
      owner: 'Process Lead',
      updatedAt: 'Just now',
      history: [],
      acknowledgments: [],
    },
  };
}

function buildCleanPlanState(
  title: string,
  schemaSceneId: string,
  flowSceneId: string,
  spec?: SuitePipelineGeminiSpec | null
): PlanState {
  const quarterStartIso = getDefaultQuarterStartIso();
  const sprints = DEFAULT_PLAN_SPRINTS.map((s) => ({ ...s }));
  const nowIso = new Date().toISOString();

  const items: PlanItem[] =
    spec?.planItems?.length
      ? (() => {
          const idMap = new Map<string, string>();
          spec.planItems.forEach((it, idx) => idMap.set(it.tempId, `pln_ai_${idx + 1}`));
          return spec.planItems.map((it, idx) => {
            const id = `pln_ai_${idx + 1}`;
            return {
              id,
              key: `PLN-${201 + idx}`,
              title: it.title,
              description: it.description,
              kind: it.kind,
              status: idx === 0 ? 'in_progress' : 'planned',
              priority: it.priority,
              squadId: DEFAULT_PLAN_SQUADS.some((s) => s.id === it.squadId) ? it.squadId : 'sq_platform',
              owner: it.owner || 'Maya R.',
              startWeek: Math.max(0, it.startWeek),
              durationWeeks: Math.max(1, it.durationWeeks),
              points: Math.max(1, it.points),
              dependencies: (it.dependsOnTempIds || [])
                .map((tid) => idMap.get(tid))
                .filter((x): x is string => Boolean(x)),
              linkedBoardId: idx === 0 ? schemaSceneId : idx === 1 ? flowSceneId : undefined,
              createdAtIso: nowIso,
              rice: { reach: 1400, impact: 3, confidence: 85, effort: Math.max(1, it.durationWeeks) },
              wsjf: { businessValue: 9, timeCriticality: 8, riskReduction: 8, jobSize: Math.max(1, it.points) },
            };
          });
        })()
      : [
          {
            id: 'pln_s_1',
            key: 'PLN-201',
            title: `${title}: RFC & Data Contracts`,
            description: 'Finalize service topology, Schema data contracts, and observability SLO targets.',
            kind: 'task',
            status: 'in_progress',
            priority: 'p0',
            squadId: 'sq_platform',
            owner: 'Priya N.',
            startWeek: 0,
            durationWeeks: 2,
            points: 5,
            dependencies: [],
            linkedBoardId: schemaSceneId,
            createdAtIso: nowIso,
            rice: { reach: 1800, impact: 3, confidence: 95, effort: 1.5 },
            wsjf: { businessValue: 9, timeCriticality: 9, riskReduction: 9, jobSize: 3 },
          },
          {
            id: 'pln_s_2',
            key: 'PLN-202',
            title: 'Core Runtime & Idempotent Workers',
            description: 'Implement primary execution engine, retry queues, and structured telemetry spans.',
            kind: 'epic',
            status: 'planned',
            priority: 'p0',
            squadId: 'sq_platform',
            owner: 'Dev K.',
            startWeek: 2,
            durationWeeks: 3,
            points: 13,
            dependencies: ['pln_s_1'],
            linkedBoardId: flowSceneId,
            createdAtIso: nowIso,
            rice: { reach: 2400, impact: 3, confidence: 85, effort: 3 },
            wsjf: { businessValue: 10, timeCriticality: 8, riskReduction: 8, jobSize: 5 },
          },
          {
            id: 'pln_s_3',
            key: 'PLN-203',
            title: 'Policy Guardrails & Audit Vault',
            description: 'Wire tenant RBAC checks, immutable audit trails, and fallback escalation.',
            kind: 'epic',
            status: 'planned',
            priority: 'p1',
            squadId: 'sq_infra',
            owner: 'Elena R.',
            startWeek: 2,
            durationWeeks: 2,
            points: 8,
            dependencies: ['pln_s_1'],
            createdAtIso: nowIso,
            rice: { reach: 1600, impact: 2, confidence: 90, effort: 2 },
            wsjf: { businessValue: 8, timeCriticality: 7, riskReduction: 10, jobSize: 3 },
          },
          {
            id: 'pln_s_4',
            key: 'PLN-204',
            title: 'Load Soak & Chaos Validation',
            description: 'Verify p99 latency under 3x burst traffic and rehearse automated DLQ recovery.',
            kind: 'task',
            status: 'planned',
            priority: 'p1',
            squadId: 'sq_infra',
            owner: 'Alex T.',
            startWeek: 5,
            durationWeeks: 2,
            points: 5,
            dependencies: ['pln_s_2', 'pln_s_3'],
            createdAtIso: nowIso,
            rice: { reach: 2000, impact: 3, confidence: 85, effort: 2 },
            wsjf: { businessValue: 8, timeCriticality: 7, riskReduction: 9, jobSize: 3 },
          },
          {
            id: 'pln_s_5',
            key: 'PLN-205',
            title: `${title} GA Launch`,
            description: 'Production canary rollout, customer runbook handoff, and post-launch review.',
            kind: 'milestone',
            status: 'planned',
            priority: 'p0',
            squadId: 'sq_product',
            owner: 'Maya R.',
            startWeek: 7,
            durationWeeks: 1,
            points: 3,
            dependencies: ['pln_s_4'],
            createdAtIso: nowIso,
            rice: { reach: 3000, impact: 3, confidence: 90, effort: 1 },
            wsjf: { businessValue: 10, timeCriticality: 9, riskReduction: 8, jobSize: 2 },
          },
        ];

  return {
    version: 1,
    viewMode: 'roadmap',
    quarterLabel: 'Q3 2026',
    totalWeeks: 12,
    quarterStartIso,
    activeSprintId: sprints[1]?.id || sprints[0]?.id || 'sp_15',
    squads: DEFAULT_PLAN_SQUADS.map((s) => ({ ...s })),
    sprints,
    items,
    showCriticalPath: false,
    wipLimits: { ...DEFAULT_WIP_LIMITS },
    rules: DEFAULT_AUTOMATION_RULES.map((r) => ({ ...r })),
    updates: [],
    releases: [
      {
        id: 'rel_suite_1',
        version: 'v1.0-ga',
        dateLabel: 'Week 8',
        notes: `${title} GA · Synchronized multi-studio delivery release.`,
        itemIds: items.map((i) => i.id),
      },
    ],
    savedViews: DEFAULT_SAVED_VIEWS.map((sv) => ({ ...sv })),
    customFieldDefs: DEFAULT_CUSTOM_FIELD_DEFS.map((f) => ({ ...f })),
    completedSprintHistory: [],
  };
}

function buildLinkedDeckState(
  title: string,
  executiveSummary: string,
  schemaSceneId: string,
  flowSceneId: string,
  planSceneId: string,
  kpis?: Array<{ label: string; value: string; delta?: string }>
): DeckState {
  const safeKpis =
    kpis && kpis.length >= 3
      ? kpis.slice(0, 3).map((k, idx) => ({
          id: `dm_${idx + 1}`,
          label: k.label,
          value: k.value,
          delta: k.delta || 'Target',
          accent: (['#dceeb1', '#c5b0f4', '#f4ecd6'] as const)[idx % 3],
        }))
      : [
          { id: 'dm_1', label: 'Delivery Horizon', value: '8 Weeks', delta: '0 Conflicts', accent: '#dceeb1' },
          { id: 'dm_2', label: 'Process Health', value: '100 / 100', delta: 'BPMN Verified', accent: '#c5b0f4' },
          { id: 'dm_3', label: 'Linked Studios', value: '4 Live', delta: 'Schema · Flow · Plan · Deck', accent: '#f4ecd6' },
        ];

  const slides: DeckSlide[] = [
    {
      id: 'ds_1',
      layout: 'title',
      surface: 'paper',
      transition: 'fade',
      status: 'approved',
      kicker: 'ARCHITECTURE & DELIVERY SUITE',
      title,
      subtitle: executiveSummary,
      bullets: [
        'Live synchronized architecture diagram, BPMN workflow, and conflict-free delivery roadmap',
        'Every technical diagram below updates automatically from its source studio board',
      ],
      metrics: [],
      speakerNotes: `Introduce ${title} and walk stakeholders through the linked Schema, Flow, and Plan artifacts.`,
      stepBuildEnabled: false,
    },
    {
      id: 'ds_2',
      layout: 'metrics',
      surface: 'cream',
      transition: 'slide',
      status: 'approved',
      kicker: 'PROGRAM SCORECARD',
      title: 'Execution Readiness & Guardrails',
      subtitle: 'All architecture contracts, operational escalation paths, and sprint dependencies verified.',
      bullets: [],
      metrics: safeKpis,
      speakerNotes: 'Highlight timeline certainty (0 dependency conflicts) and verified process automation paths.',
      stepBuildEnabled: true,
    },
    {
      id: 'ds_3',
      layout: 'portal',
      surface: 'paper',
      transition: 'push',
      status: 'review',
      kicker: 'LIVE CALQUE SCHEMA PORTAL',
      title: 'System Topology & Data Contracts',
      subtitle: 'Embedded directly from Calque Schema — edits in Schema reflect here live.',
      bullets: [],
      metrics: [],
      portal: {
        sceneId: schemaSceneId,
        caption: 'Live System Architecture · Click to inspect',
        zoomPct: 100,
      },
      speakerNotes: 'Walk through the service boundaries, storage layer, and protocol edges.',
      stepBuildEnabled: false,
    },
    {
      id: 'ds_4',
      layout: 'portal',
      surface: 'paper',
      transition: 'push',
      status: 'review',
      kicker: 'LIVE CALQUE FLOW PORTAL',
      title: 'Operational Process & Escalation Flow',
      subtitle: 'Embedded directly from Calque Flow — 100/100 BPMN gateway & fallback health.',
      bullets: [],
      metrics: [],
      portal: {
        sceneId: flowSceneId,
        caption: 'Live BPMN 2.0 Swimlane Workflow',
        zoomPct: 100,
      },
      speakerNotes: 'Explain how nominal execution stays automated while exceptions route cleanly to fallback replay.',
      stepBuildEnabled: false,
    },
    {
      id: 'ds_5',
      layout: 'portal',
      surface: 'paper',
      transition: 'push',
      status: 'review',
      kicker: 'LIVE CALQUE PLAN PORTAL',
      title: 'Sequenced Delivery Roadmap',
      subtitle: 'Finish-to-start milestones tracked live from Calque Plan.',
      bullets: [],
      metrics: [],
      portal: {
        sceneId: planSceneId,
        caption: 'Live 8-Week Delivery Plan · 0 Conflicts',
        zoomPct: 100,
      },
      speakerNotes: 'Confirm squad ownership across RFC, implementation, soak validation, and GA launch.',
      stepBuildEnabled: false,
    },
  ];

  return {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    brandKit: { ...DEFAULT_BRAND_KIT },
    reviewRoom: {
      roomId: `room_${Date.now().toString(36)}`,
      title: `${title} Review`,
      subtitle: 'Linked architecture, workflow & delivery walkthrough',
      ctaLabel: 'Approve Architecture',
      linkedBoardIds: [schemaSceneId, flowSceneId, planSceneId],
    },
    slides,
    walkthroughChapters: [],
    aspectRatio: '16:9',
  };
}

/**
 * Compiles one prompt (plus optional code/infra context or Gemini spec) into 4 linked studio scenes:
 * Schema + Flow + Plan + Deck (with live portals bound to the first three).
 */
export function compilePromptToLinkedSuite(input: {
  prompt: string;
  infraFilename?: string;
  infraCode?: string;
  folderId?: string;
  author?: string;
  geminiSpec?: SuitePipelineGeminiSpec | null;
}): CompiledLinkedSuiteResult {
  const suiteId = `suite_${Date.now().toString(36)}`;
  const folderId = input.folderId || 'folder_arch';
  const author = input.author || 'Calque AI';
  const spec = input.geminiSpec || null;

  const initiativeTitle = spec?.initiativeTitle?.trim() || deriveInitiativeTitle(input.prompt);
  const executiveSummary =
    spec?.executiveSummary?.trim() ||
    `End-to-end architecture, operational workflow, delivery roadmap, and live stakeholder deck for ${initiativeTitle}.`;

  const schemaId = `scene_${suiteId}_schema`;
  const flowId = `scene_${suiteId}_flow`;
  const planId = `scene_${suiteId}_plan`;
  const deckId = `scene_${suiteId}_deck`;

  const suiteLinks = {
    suiteId,
    initiativeTitle,
    schemaId,
    flowId,
    planId,
    deckId,
  };

  // 1. Schema Scene
  const dslCode =
    spec?.architectureDsl?.trim() ||
    buildDomainAwareDsl(initiativeTitle, input.prompt, input.infraFilename, input.infraCode);
  const compiledDsl = compileArchitectDslToElements(dslCode);
  const schemaScene: SceneDocument = {
    id: schemaId,
    title: `${initiativeTitle} · Architecture`,
    folderId,
    tags: ['suite', 'schema', 'architecture'],
    updatedAt: 'Just now',
    isFavorite: false,
    author,
    collaboratorsCount: 1,
    comments: [],
    appType: 'architect',
    elements: compiledDsl.elements,
    architectDslCode: dslCode,
    proposalMarkdown: `# ${initiativeTitle}\n\n${executiveSummary}\n\n## Architecture Overview\nCore edge, service, and data boundaries are modeled in the paired diagram canvas. Switch to **Both** mode to inspect and edit the visual topology alongside this specification.\n\n## Companion Artifacts\n- **Process Flow** — Operational workflow & swimlanes\n- **Delivery Plan** — Phased milestones & engineering owners\n- **Executive Deck** — Stakeholder architecture walkthrough\n`,
    appState: {
      ...makeBaseAppState(),
      complexityMode: 'pro',
    },
    studioData: {
      suiteLinks,
    },
  };

  // 2. Flow Scene (100/100 healthy BPMN)
  const flowState = buildHealthyFlowState(initiativeTitle, input.prompt, spec);
  const flowScene: SceneDocument = {
    id: flowId,
    title: `${initiativeTitle} · Process Flow`,
    folderId,
    tags: ['suite', 'flow', 'bpmn'],
    updatedAt: 'Just now',
    isFavorite: false,
    author,
    collaboratorsCount: 1,
    comments: [],
    appType: 'flow',
    elements: syncFlowToPreviewElements(`${initiativeTitle} · Process Flow`, flowState),
    appState: makeBaseAppState(),
    studioData: {
      flow: flowState,
      suiteLinks,
    },
  };

  // 3. Plan Scene (0 schedule conflicts, linked back to Schema & Flow)
  const planState = buildCleanPlanState(initiativeTitle, schemaId, flowId, spec);
  const planScene: SceneDocument = {
    id: planId,
    title: `${initiativeTitle} · Delivery Plan`,
    folderId,
    tags: ['suite', 'plan', 'roadmap'],
    updatedAt: 'Just now',
    isFavorite: false,
    author,
    collaboratorsCount: 1,
    comments: [],
    appType: 'plan',
    elements: syncPlanToPreviewElements(`${initiativeTitle} · Delivery Plan`, planState),
    appState: makeBaseAppState(),
    studioData: {
      plan: planState,
      suiteLinks,
    },
  };

  // 4. Deck Scene (pre-wired with live portals to Schema, Flow & Plan)
  const deckState = buildLinkedDeckState(
    initiativeTitle,
    executiveSummary,
    schemaId,
    flowId,
    planId,
    spec?.kpis
  );
  const deckScene: SceneDocument = {
    id: deckId,
    title: `${initiativeTitle} · Review Deck`,
    folderId,
    tags: ['suite', 'deck', 'review'],
    updatedAt: 'Just now',
    isFavorite: false,
    author,
    collaboratorsCount: 1,
    comments: [],
    appType: 'deck',
    elements: syncDeckToPreviewElements(`${initiativeTitle} · Review Deck`, deckState),
    appState: makeBaseAppState(),
    studioData: {
      deck: deckState,
      suiteLinks,
    },
  };

  return {
    suiteId,
    initiativeTitle,
    summary: `Compiled 4 linked studios for "${initiativeTitle}": Schema (${compiledDsl.elements.length} objects), Flow (${flowState.nodes.length} BPMN steps), Plan (${planState.items.length} items), and Deck (${deckState.slides.length} slides with live portals).`,
    schemaScene,
    flowScene,
    planScene,
    deckScene,
    scenes: [deckScene, schemaScene, flowScene, planScene],
  };
}

export interface LinkedSuitePeer {
  id: string;
  studio: 'architect' | 'flow' | 'plan' | 'deck';
  label: 'Schema' | 'Flow' | 'Plan' | 'Deck';
  title: string;
  isCurrent: boolean;
}

interface StudioSuiteLinksMeta {
  suiteId?: string;
  initiativeTitle?: string;
  schemaId?: string;
  flowId?: string;
  planId?: string;
  deckId?: string;
}

export function extractLinkedSuitePeers(
  scene: SceneDocument | null | undefined,
  allScenes: SceneDocument[]
): LinkedSuitePeer[] {
  if (!scene) return [];
  const byId = new Map(allScenes.filter((s) => !s.isTrashed).map((s) => [s.id, s]));
  byId.set(scene.id, scene);

  const rawLinks = (scene.studioData as { suiteLinks?: StudioSuiteLinksMeta } | undefined)?.suiteLinks;
  const candidateIds: Array<{ id?: string; studio: LinkedSuitePeer['studio']; label: LinkedSuitePeer['label'] }> = [
    { id: rawLinks?.schemaId, studio: 'architect', label: 'Schema' },
    { id: rawLinks?.flowId, studio: 'flow', label: 'Flow' },
    { id: rawLinks?.planId, studio: 'plan', label: 'Plan' },
    { id: rawLinks?.deckId, studio: 'deck', label: 'Deck' },
  ];

  const resolved: LinkedSuitePeer[] = [];
  const seen = new Set<string>();

  for (const item of candidateIds) {
    if (!item.id || seen.has(item.id)) continue;
    const match = byId.get(item.id);
    if (!match) continue;
    seen.add(item.id);
    resolved.push({
      id: match.id,
      studio: item.studio,
      label: item.label,
      title: match.title,
      isCurrent: match.id === scene.id,
    });
  }

  // Fallback inference: discover linked siblings from Deck portal slides or Plan item links
  if (resolved.length <= 1) {
    const inferredIds = new Set<string>();
    const deckSlides = (scene.studioData as { deck?: DeckState } | undefined)?.deck?.slides || [];
    for (const s of deckSlides) {
      if (s.portal?.sceneId) inferredIds.add(s.portal.sceneId);
    }
    const planItems = (scene.studioData as { plan?: PlanState } | undefined)?.plan?.items || [];
    for (const it of planItems) {
      if (it.linkedBoardId) inferredIds.add(it.linkedBoardId);
    }
    if (inferredIds.size > 0) {
      const studioOrder: Record<string, { studio: LinkedSuitePeer['studio']; label: LinkedSuitePeer['label'] }> = {
        architect: { studio: 'architect', label: 'Schema' },
        flow: { studio: 'flow', label: 'Flow' },
        plan: { studio: 'plan', label: 'Plan' },
        deck: { studio: 'deck', label: 'Deck' },
      };
      const curApp = scene.appType || 'sketch';
      if (studioOrder[curApp] && !seen.has(scene.id)) {
        seen.add(scene.id);
        resolved.push({
          id: scene.id,
          studio: studioOrder[curApp].studio,
          label: studioOrder[curApp].label,
          title: scene.title,
          isCurrent: true,
        });
      }
      for (const peerId of inferredIds) {
        const peer = byId.get(peerId);
        if (!peer || seen.has(peer.id)) continue;
        const app = peer.appType || 'sketch';
        const meta = studioOrder[app];
        if (!meta) continue;
        seen.add(peer.id);
        resolved.push({
          id: peer.id,
          studio: meta.studio,
          label: meta.label,
          title: peer.title,
          isCurrent: peer.id === scene.id,
        });
      }
    }
  }

  return resolved.length >= 2 ? resolved : [];
}

/**
 * On-demand stress-test helper for Flow Studio: injects a realistic unbalanced gateway
 * so users can test BPMN Linter + Auto-Fix intentionally instead of opening to noisy warnings.
 */
export function injectFlowDemoStressTest(state: FlowState): FlowState {
  const gateway = state.nodes.find((n) => n.type === 'xor_gateway');
  if (!gateway) return state;
  const outs = state.edges.filter((e) => e.sourceId === gateway.id);
  if (outs.length < 2) return state;
  return {
    ...state,
    edges: state.edges.map((e, idx) => {
      if (e.id === outs[0].id) return { ...e, probabilityPct: 70, isFallback: false };
      if (e.id === outs[1].id) return { ...e, probabilityPct: 20, isFallback: false };
      if (idx === 0) return e;
      return e;
    }),
  };
}

/**
 * On-demand stress-test helper for Plan Studio: creates a realistic milestone schedule overlap
 * so users can test Cascade Shift & Auto-Resolve intentionally.
 */
export function injectPlanDemoStressTest(state: PlanState): PlanState {
  const idx = state.items.findIndex((i) => i.dependencies.length > 0 && i.kind === 'milestone');
  const targetIdx = idx >= 0 ? idx : state.items.findIndex((i) => i.dependencies.length > 0);
  if (targetIdx < 0) return state;
  const target = state.items[targetIdx];
  const blocker = state.items.find((i) => target.dependencies.includes(i.id));
  if (!blocker) return state;
  const overlappingStart = Math.max(0, blocker.startWeek + Math.max(0, blocker.durationWeeks - 1));
  return {
    ...state,
    items: state.items.map((item, i) =>
      i === targetIdx ? { ...item, startWeek: overlappingStart } : item
    ),
  };
}
