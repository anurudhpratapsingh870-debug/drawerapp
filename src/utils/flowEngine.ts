import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';

export type FlowStudioMode = 'model' | 'lint' | 'simulate' | 'dmn' | 'raci' | 'sop';

export type BpmnNodeType =
  | 'start'
  | 'task'
  | 'user_task'
  | 'service_task'
  | 'business_rule_task'
  | 'xor_gateway'
  | 'and_gateway'
  | 'or_gateway'
  | 'event_gateway'
  | 'timer_event'
  | 'intermediate_message'
  | 'boundary_sla_event'
  | 'call_subprocess'
  | 'end';

export type FlowHeatmapMode = 'off' | 'latency' | 'cost' | 'sla';
export type FlowRiskLevel = 'none' | 'low' | 'medium' | 'high';
export type FlowRegulationTag = 'none' | 'SOX' | 'SOC2' | 'GDPR' | 'HIPAA' | 'ISO9001';
export type RaciRoleCode = 'R' | 'A' | 'C' | 'I' | '';
export type FlowApprovalStage = 'draft' | 'sme-review' | 'compliance-approved' | 'published';

export interface FlowLane {
  id: string;
  name: string;
  role: string;
  color: string;
  staffCount?: number;
  hourlyRate?: number;
}

export interface FlowWebhookContract {
  url: string;
  method: 'POST' | 'PUT' | 'GET';
  retryCount: number;
  payloadSample: string;
}

export interface FlowNode {
  id: string;
  laneId: string;
  type: BpmnNodeType;
  label: string;
  description: string;
  x: number;
  durationMinutes: number;
  minDurationMinutes?: number;
  maxDurationMinutes?: number;
  costAmount: number;
  slaMinutes?: number;
  automated?: boolean;
  itSystem?: string;
  riskLevel?: FlowRiskLevel;
  regulationTag?: FlowRegulationTag;
  controlId?: string;
  auditEvidence?: string;
  stepGuideCaption?: string;
  stepGuideImageUrl?: string;
  runbookUrl?: string;
  subProcessSceneId?: string;
  dmnTableId?: string;
  webhookConfig?: FlowWebhookContract;
}

export interface FlowEdge {
  id: string;
  sourceId: string;
  targetId: string;
  conditionLabel?: string;
  probabilityPct: number;
  isFallback?: boolean;
}

export type DmnHitPolicy = 'FIRST' | 'UNIQUE' | 'COLLECT';

export interface DmnColumnDef {
  id: string;
  name: string;
  type: 'number' | 'string' | 'boolean';
}

export interface DmnRuleRow {
  id: string;
  inputExprs: string[];
  outputValues: string[];
  annotation?: string;
}

export interface FlowDmnTable {
  id: string;
  name: string;
  linkedNodeId?: string;
  hitPolicy: DmnHitPolicy;
  inputs: DmnColumnDef[];
  outputs: { id: string; name: string }[];
  rules: DmnRuleRow[];
}

export interface FlowMonteCarloConfig {
  trials: number;
  arrivalRatePerHour: number;
  slaTargetMinutes: number;
  seed: number;
}

export interface FlowMonteCarloNodeMetric {
  nodeId: string;
  label: string;
  avgLatencyMinutes: number;
  avgQueueWaitMinutes: number;
  costSharePct: number;
  slaBreachPct: number;
  visitFreqPct: number;
  heatLevel: 'nominal' | 'warning' | 'alert';
}

export interface FlowHistogramBucket {
  label: string;
  minMinutes: number;
  maxMinutes: number;
  count: number;
  pct: number;
}

export interface FlowMonteCarloSummary {
  trials: number;
  arrivalRatePerHour: number;
  slaTargetMinutes: number;
  p50Minutes: number;
  p90Minutes: number;
  p99Minutes: number;
  meanMinutes: number;
  activeTouchMinutes: number;
  queueWaitMinutes: number;
  flowEfficiencyPct: number;
  throughputPerHour: number;
  slaPassPct: number;
  avgCost: number;
  nodeMetrics: Record<string, FlowMonteCarloNodeMetric>;
  histogram: FlowHistogramBucket[];
}

export interface FlowMonteCarloBaseline {
  label: string;
  capturedAt: string;
  summary: FlowMonteCarloSummary;
}

export interface FlowSopRunStepLog {
  nodeId: string;
  label: string;
  completed: boolean;
  notes: string;
  actualMinutes: number;
  chosenEdgeId?: string;
  completedAt?: string;
}

export interface FlowSopRun {
  id: string;
  runName: string;
  actor: string;
  startedAt: string;
  completedAt?: string;
  status: 'in-progress' | 'completed';
  currentNodeId: string | null;
  totalActualMinutes: number;
  stepLogs: FlowSopRunStepLog[];
}

export interface FlowApprovalEntry {
  id: string;
  stage: FlowApprovalStage;
  actor: string;
  note: string;
  timestamp: string;
}

export interface FlowAcknowledgmentEntry {
  id: string;
  roleOwner: string;
  versionLabel: string;
  timestamp: string;
}

export interface FlowApprovalState {
  stage: FlowApprovalStage;
  versionLabel: string;
  owner: string;
  updatedAt: string;
  history: FlowApprovalEntry[];
  acknowledgments: FlowAcknowledgmentEntry[];
}

export interface FlowVersionSnapshot {
  id: string;
  versionLabel: string;
  createdAt: string;
  author: string;
  note: string;
  nodes: FlowNode[];
  lanes: FlowLane[];
  edges: FlowEdge[];
}

export interface FlowGlossarySystem {
  id: string;
  name: string;
  category: string;
  ownerLaneId?: string;
}

export interface FlowMiningNodeStats {
  nodeId: string;
  observedCount: number;
  avgObservedMinutes: number;
  deviationCount: number;
}

export interface FlowProcessMiningOverlay {
  fileName: string;
  importedAt: string;
  totalCases: number;
  totalEvents: number;
  conformancePct: number;
  unmatchedActivities: string[];
  deviations: string[];
  nodeStats: Record<string, FlowMiningNodeStats>;
}

export interface FlowState {
  version: 1;
  mode: FlowStudioMode;
  showMetricsOverlay: boolean;
  heatmapMode?: FlowHeatmapMode;
  lanes: FlowLane[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  dmnTables?: FlowDmnTable[];
  raciOverrides?: Record<string, RaciRoleCode>;
  monteCarloConfig?: FlowMonteCarloConfig;
  monteCarloBaseline?: FlowMonteCarloBaseline | null;
  sopRuns?: FlowSopRun[];
  approvalState?: FlowApprovalState;
  snapshots?: FlowVersionSnapshot[];
  systemGlossary?: FlowGlossarySystem[];
  miningOverlay?: FlowProcessMiningOverlay | null;
}

export interface FlowLintIssue {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  nodeId?: string;
  message: string;
  fixHint: string;
}

export interface FlowLintReport {
  issues: FlowLintIssue[];
  errorCount: number;
  warningCount: number;
  healthScore: number;
  issueNodeIds: Set<string>;
}

export interface SimulationStep {
  stepIndex: number;
  nodeId: string;
  nodeType: BpmnNodeType;
  label: string;
  laneName: string;
  durationMinutes: number;
  cumulativeMinutes: number;
  costAmount: number;
  cumulativeCost: number;
  automated: boolean;
  edgeLabel?: string;
}

export interface FlowSimulationResult {
  steps: SimulationStep[];
  totalDurationMinutes: number;
  totalCost: number;
  automationPct: number;
  bottleneckNodeId: string | null;
  bottleneckMinutes: number;
  completed: boolean;
}

export interface FlowOptimizationSuggestion {
  id: string;
  nodeId: string;
  title: string;
  impactLabel: string;
  actionType: 'automate' | 'trim_sla' | 'add_dmn' | 'parallelize';
}

export const BPMN_NODE_PALETTE: {
  type: BpmnNodeType;
  name: string;
  shortLabel: string;
  defaultDuration: number;
  defaultCost: number;
  automated: boolean;
}[] = [
  { type: 'start', name: 'Start Event', shortLabel: 'Start', defaultDuration: 0, defaultCost: 0, automated: true },
  { type: 'user_task', name: 'User Task', shortLabel: 'User', defaultDuration: 20, defaultCost: 18, automated: false },
  { type: 'service_task', name: 'Service Task', shortLabel: 'Service', defaultDuration: 2, defaultCost: 1, automated: true },
  { type: 'business_rule_task', name: 'Rule Task (DMN)', shortLabel: 'DMN', defaultDuration: 1, defaultCost: 0, automated: true },
  { type: 'task', name: 'Manual Task', shortLabel: 'Task', defaultDuration: 15, defaultCost: 12, automated: false },
  { type: 'xor_gateway', name: 'XOR Decision', shortLabel: 'XOR ×', defaultDuration: 1, defaultCost: 0, automated: true },
  { type: 'and_gateway', name: 'AND Parallel', shortLabel: 'AND +', defaultDuration: 1, defaultCost: 0, automated: true },
  { type: 'or_gateway', name: 'OR Inclusive', shortLabel: 'OR ○', defaultDuration: 1, defaultCost: 0, automated: true },
  { type: 'event_gateway', name: 'Event Gateway', shortLabel: 'EVT ◇', defaultDuration: 1, defaultCost: 0, automated: true },
  { type: 'timer_event', name: 'Timer / SLA', shortLabel: 'Timer', defaultDuration: 30, defaultCost: 0, automated: true },
  { type: 'intermediate_message', name: 'Message Event', shortLabel: 'Msg', defaultDuration: 2, defaultCost: 0, automated: true },
  { type: 'boundary_sla_event', name: 'Boundary SLA', shortLabel: 'SLA !', defaultDuration: 15, defaultCost: 0, automated: true },
  { type: 'call_subprocess', name: 'Sub-Process', shortLabel: 'Sub +', defaultDuration: 25, defaultCost: 15, automated: false },
  { type: 'end', name: 'End Event', shortLabel: 'End', defaultDuration: 0, defaultCost: 0, automated: true },
];

export const LANE_COLORS = ['#d8e6f8', '#c8e6cd', '#f4ecd6', '#e4dcf7', '#f3c9b6', '#dceeb1'];

export const DEFAULT_MONTE_CARLO_CONFIG: FlowMonteCarloConfig = {
  trials: 1000,
  arrivalRatePerHour: 10,
  slaTargetMinutes: 120,
  seed: 42,
};

function createDefaultDmnTables(): FlowDmnTable[] {
  return [
    {
      id: 'dmn_kyb_risk',
      name: 'KYB Risk & Escalation Routing',
      linkedNodeId: 'fn_3',
      hitPolicy: 'FIRST',
      inputs: [
        { id: 'in_risk', name: 'riskScore', type: 'number' },
        { id: 'in_tier', name: 'countryTier', type: 'string' },
        { id: 'in_arr', name: 'annualContractUsd', type: 'number' },
      ],
      outputs: [
        { id: 'out_route', name: 'routeDecision' },
        { id: 'out_sla', name: 'slaMinutes' },
      ],
      rules: [
        {
          id: 'r_1',
          inputExprs: ['< 30', '== "Tier1"', '*'],
          outputValues: ['Auto-Approved', '15'],
          annotation: 'Low risk Tier-1 entity bypasses manual compliance.',
        },
        {
          id: 'r_2',
          inputExprs: ['30..70', '*', '>= 50000'],
          outputValues: ['Manual Escalation', '120'],
          annotation: 'Medium risk high-ACV account routed to KYC analyst.',
        },
        {
          id: 'r_3',
          inputExprs: ['> 70', '*', '*'],
          outputValues: ['Manual Escalation', '60'],
          annotation: 'High-risk entity requires immediate senior review.',
        },
        {
          id: 'r_4',
          inputExprs: ['*', '*', '*'],
          outputValues: ['Auto-Approved', '30'],
          annotation: 'Default fallback straight-through route.',
        },
      ],
    },
  ];
}

function createDefaultApprovalState(): FlowApprovalState {
  return {
    stage: 'draft',
    versionLabel: 'v1.0-draft',
    owner: 'Operations Lead',
    updatedAt: 'Today',
    history: [
      {
        id: 'app_init',
        stage: 'draft',
        actor: 'Operations Lead',
        note: 'Initial Enterprise Customer Onboarding BPMN workflow authored.',
        timestamp: 'Today',
      },
    ],
    acknowledgments: [],
  };
}

export function createDefaultFlowState(templateId?: string): FlowState {
  if (templateId === 'flow-incident-response' || templateId === 'incident-response') {
    const lanes: FlowLane[] = [
      { id: 'ln_mon', name: 'Monitoring & Alerts', role: 'SRE Automation', color: '#d8e6f8', staffCount: 4, hourlyRate: 95 },
      { id: 'ln_oncall', name: 'On-Call Engineer', role: 'Incident Commander', color: '#f3c9b6', staffCount: 2, hourlyRate: 120 },
      { id: 'ln_comms', name: 'Customer Comms', role: 'Support Lead', color: '#f4ecd6', staffCount: 2, hourlyRate: 80 },
    ];
    const nodes: FlowNode[] = [
      { id: 'fn_inc_1', laneId: 'ln_mon', type: 'start', label: 'P1 Alert Triggered', description: 'Latency or 5xx error budget burn exceeds threshold.', x: 40, durationMinutes: 1, minDurationMinutes: 1, maxDurationMinutes: 2, costAmount: 0, automated: true, itSystem: 'Datadog' },
      { id: 'fn_inc_2', laneId: 'ln_oncall', type: 'user_task', label: 'Triage & Confirm Scope', description: 'Inspect logs, traces, and affected customer regions.', x: 240, durationMinutes: 12, minDurationMinutes: 6, maxDurationMinutes: 24, costAmount: 18, slaMinutes: 15, automated: false, itSystem: 'PagerDuty', riskLevel: 'high', regulationTag: 'SOC2', controlId: 'INC-01' },
      { id: 'fn_inc_3', laneId: 'ln_oncall', type: 'xor_gateway', label: 'Customer Impact?', description: 'Evaluate whether public status page requires update.', x: 470, durationMinutes: 1, costAmount: 0, automated: false },
      { id: 'fn_inc_4', laneId: 'ln_comms', type: 'user_task', label: 'Publish Status Update', description: 'Post incident notice and ETA to status page.', x: 690, durationMinutes: 10, minDurationMinutes: 5, maxDurationMinutes: 18, costAmount: 14, slaMinutes: 15, automated: false, itSystem: 'Statuspage' },
      { id: 'fn_inc_5', laneId: 'ln_oncall', type: 'service_task', label: 'Rollback Canary Build', description: 'Trigger automated rollback to last healthy release.', x: 920, durationMinutes: 5, minDurationMinutes: 3, maxDurationMinutes: 9, costAmount: 4, automated: true, itSystem: 'GitHub Actions' },
      { id: 'fn_inc_6', laneId: 'ln_mon', type: 'end', label: 'Service Restored', description: 'Verify SLO recovery and open post-mortem doc.', x: 1150, durationMinutes: 2, costAmount: 0, automated: true },
    ];
    const edges: FlowEdge[] = [
      { id: 'fe_i1', sourceId: 'fn_inc_1', targetId: 'fn_inc_2', probabilityPct: 100 },
      { id: 'fe_i2', sourceId: 'fn_inc_2', targetId: 'fn_inc_3', probabilityPct: 100 },
      { id: 'fe_i3', sourceId: 'fn_inc_3', targetId: 'fn_inc_4', conditionLabel: 'High Impact', probabilityPct: 40 },
      { id: 'fe_i4', sourceId: 'fn_inc_3', targetId: 'fn_inc_5', conditionLabel: 'Contained', probabilityPct: 60, isFallback: true },
      { id: 'fe_i5', sourceId: 'fn_inc_4', targetId: 'fn_inc_5', probabilityPct: 100 },
      { id: 'fe_i6', sourceId: 'fn_inc_5', targetId: 'fn_inc_6', probabilityPct: 100 },
    ];
    return {
      version: 1,
      mode: 'model',
      showMetricsOverlay: true,
      heatmapMode: 'off',
      lanes,
      nodes,
      edges,
      dmnTables: [],
      raciOverrides: {},
      monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG, slaTargetMinutes: 45 },
      monteCarloBaseline: null,
      sopRuns: [],
      approvalState: createDefaultApprovalState(),
      snapshots: [],
      systemGlossary: [
        { id: 'sys_dd', name: 'Datadog', category: 'Observability', ownerLaneId: 'ln_mon' },
        { id: 'sys_pd', name: 'PagerDuty', category: 'Alerting', ownerLaneId: 'ln_oncall' },
        { id: 'sys_sp', name: 'Statuspage', category: 'Customer Comms', ownerLaneId: 'ln_comms' },
      ],
      miningOverlay: null,
    };
  }

  // Default Enterprise Customer Onboarding & KYC Approval Workflow
  // Intentionally includes 1 realistic lint warning (gateway probabilities sum to 90% instead of 100% + missing fallback)
  // so the deterministic Linter & 1-click Auto-Fix shine immediately.
  const lanes: FlowLane[] = [
    { id: 'ln_customer', name: 'Customer', role: 'Account Admin', color: '#d8e6f8', staffCount: 8, hourlyRate: 0 },
    { id: 'ln_ops', name: 'Onboarding Ops', role: 'Solutions Eng', color: '#c8e6cd', staffCount: 3, hourlyRate: 90 },
    { id: 'ln_risk', name: 'Risk & Compliance', role: 'KYC Analyst', color: '#f3c9b6', staffCount: 2, hourlyRate: 110 },
    { id: 'ln_billing', name: 'Platform Billing', role: 'Stripe / ERP', color: '#e4dcf7', staffCount: 4, hourlyRate: 65 },
  ];

  const nodes: FlowNode[] = [
    {
      id: 'fn_1',
      laneId: 'ln_customer',
      type: 'start',
      label: 'Submit Enterprise Order',
      description: 'Customer signs MSA and submits entity details + billing contact.',
      x: 32,
      durationMinutes: 5,
      minDurationMinutes: 3,
      maxDurationMinutes: 9,
      costAmount: 0,
      automated: false,
      itSystem: 'Salesforce',
      riskLevel: 'low',
      regulationTag: 'GDPR',
      controlId: 'ORD-01',
    },
    {
      id: 'fn_2',
      laneId: 'ln_ops',
      type: 'service_task',
      label: 'Automated KYB Check',
      description: 'Verify tax ID, domain ownership, and sanctions lists via API.',
      x: 204,
      durationMinutes: 3,
      minDurationMinutes: 1,
      maxDurationMinutes: 6,
      costAmount: 2,
      slaMinutes: 5,
      automated: true,
      itSystem: 'Persona',
      riskLevel: 'medium',
      regulationTag: 'SOC2',
      controlId: 'KYB-02',
      auditEvidence: 'Sanctions screening JSON receipt archived',
      webhookConfig: {
        url: 'https://api.internal.calque/kyb/verify',
        method: 'POST',
        retryCount: 3,
        payloadSample: '{"entityId":"org_912","taxId":"US-94-281"}',
      },
    },
    {
      id: 'fn_3',
      laneId: 'ln_risk',
      type: 'xor_gateway',
      label: 'Risk Score < 30?',
      description: 'Route low-risk accounts straight to provisioning; escalate manual reviews.',
      x: 432,
      durationMinutes: 1,
      costAmount: 0,
      automated: true,
      dmnTableId: 'dmn_kyb_risk',
    },
    {
      id: 'fn_4',
      laneId: 'ln_risk',
      type: 'user_task',
      label: 'Manual Compliance Review',
      description: 'KYC analyst reviews beneficial ownership and security questionnaire.',
      x: 708,
      durationMinutes: 95,
      minDurationMinutes: 45,
      maxDurationMinutes: 175,
      costAmount: 78,
      slaMinutes: 120,
      automated: false,
      itSystem: 'Vanta / LexisNexis',
      riskLevel: 'high',
      regulationTag: 'SOX',
      controlId: 'KYC-04',
      auditEvidence: 'Signed analyst checklist & UBO registry PDF',
      stepGuideCaption: 'Cross-check UBO ownership >= 25% against OFAC watchlist.',
    },
    {
      id: 'fn_5',
      laneId: 'ln_ops',
      type: 'user_task',
      label: 'Provision SSO & Vault',
      description: 'Configure SAML IdP metadata, custom domain, and workspace quotas.',
      x: 984,
      durationMinutes: 35,
      minDurationMinutes: 20,
      maxDurationMinutes: 65,
      costAmount: 32,
      slaMinutes: 60,
      automated: false,
      itSystem: 'Okta',
      riskLevel: 'medium',
      regulationTag: 'SOC2',
      controlId: 'SSO-05',
      auditEvidence: 'Verified SAML metadata fingerprint',
    },
    {
      id: 'fn_6',
      laneId: 'ln_billing',
      type: 'service_task',
      label: 'Activate Seat Metering',
      description: 'Create Stripe subscription schedule and sync NetSuite invoice ID.',
      x: 1216,
      durationMinutes: 4,
      minDurationMinutes: 2,
      maxDurationMinutes: 8,
      costAmount: 2,
      slaMinutes: 10,
      automated: true,
      itSystem: 'Stripe',
      riskLevel: 'low',
      regulationTag: 'SOX',
      controlId: 'BIL-06',
    },
    {
      id: 'fn_7',
      laneId: 'ln_customer',
      type: 'end',
      label: 'Workspace Live',
      description: 'Send welcome kit, SSO login link, and live onboarding checklist.',
      x: 1448,
      durationMinutes: 2,
      costAmount: 0,
      automated: true,
      itSystem: 'SendGrid',
    },
  ];

  const edges: FlowEdge[] = [
    { id: 'fe_1', sourceId: 'fn_1', targetId: 'fn_2', probabilityPct: 100 },
    { id: 'fe_2', sourceId: 'fn_2', targetId: 'fn_3', probabilityPct: 100 },
    {
      id: 'fe_3',
      sourceId: 'fn_3',
      targetId: 'fn_5',
      conditionLabel: 'Auto-Approved',
      probabilityPct: 65,
    },
    {
      id: 'fe_4',
      sourceId: 'fn_3',
      targetId: 'fn_4',
      conditionLabel: 'Manual Escalation',
      probabilityPct: 25,
    },
    { id: 'fe_5', sourceId: 'fn_4', targetId: 'fn_5', conditionLabel: 'Cleared', probabilityPct: 100 },
    { id: 'fe_6', sourceId: 'fn_5', targetId: 'fn_6', probabilityPct: 100 },
    { id: 'fe_7', sourceId: 'fn_6', targetId: 'fn_7', probabilityPct: 100 },
  ];

  return {
    version: 1,
    mode: 'model',
    showMetricsOverlay: true,
    heatmapMode: 'off',
    lanes,
    nodes,
    edges,
    dmnTables: createDefaultDmnTables(),
    raciOverrides: {
      'fn_4:ln_ops': 'C',
      'fn_5:ln_customer': 'I',
      'fn_6:ln_ops': 'I',
    },
    monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG },
    monteCarloBaseline: null,
    sopRuns: [],
    approvalState: createDefaultApprovalState(),
    snapshots: [],
    systemGlossary: [
      { id: 'sys_sf', name: 'Salesforce', category: 'CRM', ownerLaneId: 'ln_customer' },
      { id: 'sys_persona', name: 'Persona', category: 'KYB / Identity', ownerLaneId: 'ln_ops' },
      { id: 'sys_okta', name: 'Okta', category: 'SSO / IAM', ownerLaneId: 'ln_ops' },
      { id: 'sys_stripe', name: 'Stripe', category: 'Billing', ownerLaneId: 'ln_billing' },
    ],
    miningOverlay: null,
  };
}

export function hydrateFlowState(scene: Pick<SceneDocument, 'studioData'>): FlowState {
  const raw = scene.studioData?.flow as Partial<FlowState> | undefined;
  if (!raw || !Array.isArray(raw.lanes) || raw.lanes.length === 0 || !Array.isArray(raw.nodes)) {
    return createDefaultFlowState();
  }
  const validModes: FlowStudioMode[] = ['model', 'lint', 'simulate', 'dmn', 'raci', 'sop'];
  const hydratedNodes = raw.nodes;
  const hydratedLanes = raw.lanes.map((l) => ({
    ...l,
    staffCount: typeof l.staffCount === 'number' && l.staffCount > 0 ? l.staffCount : 2,
    hourlyRate: typeof l.hourlyRate === 'number' && l.hourlyRate >= 0 ? l.hourlyRate : 85,
  }));

  // Legacy boards created before DMN support have raw.dmnTables === undefined: seed default DMN table linked to first gateway/rule step
  let resolvedDmnTables: FlowDmnTable[];
  if (Array.isArray(raw.dmnTables)) {
    resolvedDmnTables = raw.dmnTables;
  } else {
    const gatewayOrRule = hydratedNodes.find(
      (n) => n.type === 'business_rule_task' || n.type === 'xor_gateway' || n.type === 'or_gateway'
    );
    resolvedDmnTables = gatewayOrRule
      ? createDefaultDmnTables().map((t) => ({ ...t, linkedNodeId: gatewayOrRule.id }))
      : [];
  }

  // Legacy boards without systemGlossary derive unique IT systems from node metadata
  let resolvedGlossary: FlowGlossarySystem[];
  if (Array.isArray(raw.systemGlossary)) {
    resolvedGlossary = raw.systemGlossary;
  } else {
    const seenSystems = new Set<string>();
    resolvedGlossary = [];
    for (const node of hydratedNodes) {
      const sys = node.itSystem?.trim();
      if (sys && !seenSystems.has(sys.toLowerCase())) {
        seenSystems.add(sys.toLowerCase());
        resolvedGlossary.push({
          id: `sys_${resolvedGlossary.length + 1}`,
          name: sys,
          category: node.automated ? 'Automated Service' : 'Enterprise App',
          ownerLaneId: node.laneId,
        });
      }
    }
  }

  return {
    version: 1,
    mode: raw.mode && validModes.includes(raw.mode) ? raw.mode : 'model',
    showMetricsOverlay: typeof raw.showMetricsOverlay === 'boolean' ? raw.showMetricsOverlay : true,
    heatmapMode:
      raw.heatmapMode === 'latency' || raw.heatmapMode === 'cost' || raw.heatmapMode === 'sla'
        ? raw.heatmapMode
        : 'off',
    lanes: hydratedLanes,
    nodes: hydratedNodes,
    edges: Array.isArray(raw.edges) ? raw.edges : [],
    dmnTables: resolvedDmnTables,
    raciOverrides:
      raw.raciOverrides && typeof raw.raciOverrides === 'object' ? raw.raciOverrides : {},
    monteCarloConfig: raw.monteCarloConfig
      ? {
          trials: Math.max(100, Math.min(3000, Number(raw.monteCarloConfig.trials) || 1000)),
          arrivalRatePerHour: Math.max(1, Number(raw.monteCarloConfig.arrivalRatePerHour) || 10),
          slaTargetMinutes: Math.max(5, Number(raw.monteCarloConfig.slaTargetMinutes) || 120),
          seed: Number(raw.monteCarloConfig.seed) || 42,
        }
      : { ...DEFAULT_MONTE_CARLO_CONFIG },
    monteCarloBaseline: raw.monteCarloBaseline || null,
    sopRuns: Array.isArray(raw.sopRuns) ? raw.sopRuns : [],
    approvalState: raw.approvalState || createDefaultApprovalState(),
    snapshots: Array.isArray(raw.snapshots) ? raw.snapshots : [],
    systemGlossary: resolvedGlossary,
    miningOverlay: raw.miningOverlay || null,
  };
}

export function isGatewayType(type: BpmnNodeType): boolean {
  return (
    type === 'xor_gateway' ||
    type === 'and_gateway' ||
    type === 'or_gateway' ||
    type === 'event_gateway'
  );
}

export function isEventType(type: BpmnNodeType): boolean {
  return (
    type === 'start' ||
    type === 'end' ||
    type === 'timer_event' ||
    type === 'intermediate_message' ||
    type === 'boundary_sla_event'
  );
}

export function lintFlowProcess(state: FlowState): FlowLintReport {
  const issues: FlowLintIssue[] = [];
  const laneIds = new Set(state.lanes.map((l) => l.id));
  const outgoing = new Map<string, FlowEdge[]>();
  const incoming = new Map<string, FlowEdge[]>();

  for (const n of state.nodes) {
    outgoing.set(n.id, []);
    incoming.set(n.id, []);
  }
  for (const e of state.edges) {
    if (outgoing.has(e.sourceId) && incoming.has(e.targetId)) {
      outgoing.get(e.sourceId)!.push(e);
      incoming.get(e.targetId)!.push(e);
    }
  }

  const startNodes = state.nodes.filter((n) => n.type === 'start');
  const endNodes = state.nodes.filter((n) => n.type === 'end');

  if (startNodes.length === 0) {
    issues.push({
      id: 'lint_no_start',
      severity: 'error',
      code: 'MISSING_START',
      message: 'Process has no Start Event.',
      fixHint: 'Add a Start Event to define the entry trigger.',
    });
  }
  if (endNodes.length === 0) {
    issues.push({
      id: 'lint_no_end',
      severity: 'error',
      code: 'MISSING_END',
      message: 'Process has no End Event.',
      fixHint: 'Add at least one End Event so tokens can terminate cleanly.',
    });
  }

  const reachable = new Set<string>();
  const queue = startNodes.map((n) => n.id);
  for (const id of queue) reachable.add(id);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const edge of outgoing.get(cur) || []) {
      if (!reachable.has(edge.targetId)) {
        reachable.add(edge.targetId);
        queue.push(edge.targetId);
      }
    }
  }

  for (const node of state.nodes) {
    const outs = outgoing.get(node.id) || [];

    if (!laneIds.has(node.laneId)) {
      issues.push({
        id: `lint_lane_${node.id}`,
        severity: 'warning',
        code: 'UNOWNED_NODE',
        nodeId: node.id,
        message: `"${node.label}" is not assigned to a valid actor swimlane.`,
        fixHint: 'Assign this node to an active role swimlane.',
      });
    }

    if (startNodes.length > 0 && !reachable.has(node.id)) {
      issues.push({
        id: `lint_orphan_${node.id}`,
        severity: 'error',
        code: 'ORPHAN_NODE',
        nodeId: node.id,
        message: `"${node.label}" is unreachable from any Start Event.`,
        fixHint: 'Connect an upstream sequence flow into this step.',
      });
    }

    if (node.type !== 'end' && outs.length === 0) {
      issues.push({
        id: `lint_deadend_${node.id}`,
        severity: 'error',
        code: 'DEAD_END',
        nodeId: node.id,
        message: `"${node.label}" has no outgoing path to an End Event.`,
        fixHint: 'Wire this step to the next task or an End Event.',
      });
    }

    if (
      node.type === 'xor_gateway' ||
      node.type === 'or_gateway' ||
      node.type === 'event_gateway'
    ) {
      if (outs.length < 2) {
        issues.push({
          id: `lint_gw_branches_${node.id}`,
          severity: 'warning',
          code: 'GATEWAY_SINGLE_BRANCH',
          nodeId: node.id,
          message: `Gateway "${node.label}" has fewer than 2 outgoing branches.`,
          fixHint: 'Add an alternate decision path or replace with a standard task.',
        });
      } else if (node.type === 'xor_gateway' || node.type === 'event_gateway') {
        const sumPct = outs.reduce(
          (s, e) => s + (Number.isFinite(e.probabilityPct) ? e.probabilityPct : 0),
          0
        );
        if (Math.abs(sumPct - 100) > 0.5) {
          issues.push({
            id: `lint_gw_prob_${node.id}`,
            severity: 'warning',
            code: 'GATEWAY_PROBABILITY_SUM',
            nodeId: node.id,
            message: `Gateway "${node.label}" branch probabilities sum to ${sumPct}% (expected 100%).`,
            fixHint: 'Normalize branch weights so routing totals 100%.',
          });
        }
        if (node.type === 'xor_gateway' && !outs.some((e) => e.isFallback)) {
          issues.push({
            id: `lint_gw_fallback_${node.id}`,
            severity: 'warning',
            code: 'GATEWAY_NO_FALLBACK',
            nodeId: node.id,
            message: `Gateway "${node.label}" has no default/fallback branch designated.`,
            fixHint: 'Mark one outgoing branch as the default fallback path.',
          });
        }
      }
    }

    if (node.type === 'business_rule_task' && !node.dmnTableId) {
      issues.push({
        id: `lint_dmn_${node.id}`,
        severity: 'warning',
        code: 'MISSING_DMN_TABLE',
        nodeId: node.id,
        message: `Business Rule Task "${node.label}" has no linked DMN decision table.`,
        fixHint: 'Link a DMN table in the step inspector or DMN tab.',
      });
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const healthScore = Math.max(0, 100 - errorCount * 22 - warningCount * 8);
  const issueNodeIds = new Set(issues.map((i) => i.nodeId).filter((id): id is string => Boolean(id)));

  return {
    issues,
    errorCount,
    warningCount,
    healthScore,
    issueNodeIds,
  };
}

export function autoFixFlowLintIssues(state: FlowState): { state: FlowState; fixedCount: number } {
  let fixedCount = 0;
  const nextEdges = state.edges.map((e) => ({ ...e }));
  const nextNodes = state.nodes.map((n) => ({ ...n }));
  const firstLaneId = state.lanes[0]?.id || 'ln_default';

  const laneSet = new Set(state.lanes.map((l) => l.id));
  for (const node of nextNodes) {
    if (!laneSet.has(node.laneId)) {
      node.laneId = firstLaneId;
      fixedCount++;
    }
  }

  for (const node of nextNodes) {
    if (node.type !== 'xor_gateway' && node.type !== 'event_gateway') continue;
    const outs = nextEdges.filter((e) => e.sourceId === node.id);
    if (outs.length >= 2) {
      const sum = outs.reduce((s, e) => s + e.probabilityPct, 0);
      if (Math.abs(sum - 100) > 0.5) {
        const diff = 100 - sum;
        outs[0].probabilityPct = Math.max(1, outs[0].probabilityPct + diff);
        fixedCount++;
      }
      if (node.type === 'xor_gateway' && !outs.some((e) => e.isFallback)) {
        outs[outs.length - 1].isFallback = true;
        fixedCount++;
      }
    }
  }

  const endNode = nextNodes.find((n) => n.type === 'end');
  if (endNode) {
    for (const node of nextNodes) {
      if (node.type === 'end') continue;
      const hasOut = nextEdges.some((e) => e.sourceId === node.id);
      if (!hasOut) {
        nextEdges.push({
          id: `fe_fix_${Date.now().toString(36)}_${node.id}`,
          sourceId: node.id,
          targetId: endNode.id,
          conditionLabel: 'Auto-wired',
          probabilityPct: 100,
        });
        fixedCount++;
      }
    }
  }

  return {
    state: {
      ...state,
      nodes: nextNodes,
      edges: nextEdges,
    },
    fixedCount,
  };
}

export function simulateFlowRun(
  state: FlowState,
  gatewayBranchChoices: Record<string, string> = {}
): FlowSimulationResult {
  const startNode = state.nodes.find((n) => n.type === 'start') || state.nodes[0];
  if (!startNode) {
    return {
      steps: [],
      totalDurationMinutes: 0,
      totalCost: 0,
      automationPct: 0,
      bottleneckNodeId: null,
      bottleneckMinutes: 0,
      completed: false,
    };
  }

  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const laneMap = new Map(state.lanes.map((l) => [l.id, l]));
  const steps: SimulationStep[] = [];
  const visited = new Set<string>();

  let current: FlowNode | undefined = startNode;
  let incomingEdgeLabel: string | undefined = undefined;
  let cumulativeMinutes = 0;
  let cumulativeCost = 0;
  let completed = false;

  while (current && !visited.has(current.id) && steps.length < 40) {
    visited.add(current.id);
    cumulativeMinutes += current.durationMinutes;
    cumulativeCost += current.costAmount;

    steps.push({
      stepIndex: steps.length + 1,
      nodeId: current.id,
      nodeType: current.type,
      label: current.label,
      laneName: laneMap.get(current.laneId)?.name || 'Unassigned',
      durationMinutes: current.durationMinutes,
      cumulativeMinutes,
      costAmount: current.costAmount,
      cumulativeCost,
      automated: Boolean(
        current.automated ||
          current.type === 'service_task' ||
          current.type === 'business_rule_task'
      ),
      edgeLabel: incomingEdgeLabel,
    });

    if (current.type === 'end') {
      completed = true;
      break;
    }

    const outs = state.edges.filter((e) => e.sourceId === current!.id);
    if (outs.length === 0) break;

    let chosenEdge: FlowEdge = outs[0];
    const overrideEdgeId = gatewayBranchChoices[current.id];
    if (overrideEdgeId) {
      const match = outs.find((e) => e.id === overrideEdgeId);
      if (match) chosenEdge = match;
    } else if (outs.length > 1) {
      chosenEdge = [...outs].sort((a, b) => b.probabilityPct - a.probabilityPct)[0];
    }

    incomingEdgeLabel = chosenEdge.conditionLabel;
    current = nodeMap.get(chosenEdge.targetId);
  }

  const actionableSteps = steps.filter((s) => s.nodeType !== 'start' && s.nodeType !== 'end');
  const automatedCount = actionableSteps.filter((s) => s.automated).length;
  const automationPct =
    actionableSteps.length > 0 ? Math.round((automatedCount / actionableSteps.length) * 100) : 0;

  let bottleneckNodeId: string | null = null;
  let bottleneckMinutes = 0;
  for (const s of steps) {
    if (s.durationMinutes > bottleneckMinutes) {
      bottleneckMinutes = s.durationMinutes;
      bottleneckNodeId = s.nodeId;
    }
  }

  return {
    steps,
    totalDurationMinutes: cumulativeMinutes,
    totalCost: cumulativeCost,
    automationPct,
    bottleneckNodeId,
    bottleneckMinutes,
    completed,
  };
}

// ============================================================================
// MONTE CARLO STOCHASTIC WHAT-IF SIMULATOR (1,000 SEEDED TRIALS)
// ============================================================================

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleTriangular(minVal: number, modeVal: number, maxVal: number, u: number): number {
  const a = Math.max(0, minVal);
  const b = Math.max(a, maxVal);
  const c = Math.max(a, Math.min(b, modeVal));
  if (b - a < 0.001) return c;
  const fc = (c - a) / (b - a);
  if (u < fc) {
    return a + Math.sqrt(u * (b - a) * (c - a));
  }
  return b - Math.sqrt((1 - u) * (b - a) * (b - c));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * (sorted.length - 1))));
  return Math.round(sorted[idx]);
}

export function runMonteCarloSimulation(
  state: FlowState,
  overrideConfig?: Partial<FlowMonteCarloConfig>
): FlowMonteCarloSummary {
  const cfg: FlowMonteCarloConfig = {
    ...(state.monteCarloConfig || DEFAULT_MONTE_CARLO_CONFIG),
    ...(overrideConfig || {}),
  };
  const trials = Math.max(50, Math.min(3000, Math.round(cfg.trials || 1000)));
  const startNode = state.nodes.find((n) => n.type === 'start') || state.nodes[0];

  if (!startNode || state.nodes.length === 0) {
    return {
      trials,
      arrivalRatePerHour: cfg.arrivalRatePerHour,
      slaTargetMinutes: cfg.slaTargetMinutes,
      p50Minutes: 0,
      p90Minutes: 0,
      p99Minutes: 0,
      meanMinutes: 0,
      activeTouchMinutes: 0,
      queueWaitMinutes: 0,
      flowEfficiencyPct: 0,
      throughputPerHour: 0,
      slaPassPct: 100,
      avgCost: 0,
      nodeMetrics: {},
      histogram: [],
    };
  }

  const rng = mulberry32(cfg.seed || 42);
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const laneMap = new Map(state.lanes.map((l) => [l.id, l]));
  const outgoingMap = new Map<string, FlowEdge[]>();
  for (const n of state.nodes) outgoingMap.set(n.id, []);
  for (const e of state.edges) {
    if (outgoingMap.has(e.sourceId)) outgoingMap.get(e.sourceId)!.push(e);
  }

  // Approximate queueing wait factor per lane from utilization rho = lambda * E[S] / (c * 60)
  const laneTotalMins = new Map<string, number>();
  for (const node of state.nodes) {
    if (node.automated || node.type === 'service_task' || node.type === 'business_rule_task') continue;
    laneTotalMins.set(node.laneId, (laneTotalMins.get(node.laneId) || 0) + node.durationMinutes);
  }

  const leadTotals: number[] = [];
  const touchTotals: number[] = [];
  const waitTotals: number[] = [];
  const costTotals: number[] = [];
  let slaPassCount = 0;

  const nodeAccum = new Map<
    string,
    { visits: number; latencySum: number; waitSum: number; slaBreaches: number; costSum: number }
  >();
  for (const n of state.nodes) {
    nodeAccum.set(n.id, { visits: 0, latencySum: 0, waitSum: 0, slaBreaches: 0, costSum: 0 });
  }

  for (let t = 0; t < trials; t++) {
    let cur: FlowNode | undefined = startNode;
    const visited = new Set<string>();
    let trialTouch = 0;
    let trialWait = 0;
    let trialCost = 0;
    let hops = 0;

    while (cur && !visited.has(cur.id) && hops < 35) {
      visited.add(cur.id);
      hops++;

      const base = Math.max(0, cur.durationMinutes);
      const minD =
        typeof cur.minDurationMinutes === 'number'
          ? cur.minDurationMinutes
          : Math.max(0, base * 0.65);
      const maxD =
        typeof cur.maxDurationMinutes === 'number'
          ? cur.maxDurationMinutes
          : Math.max(base, base * 1.65);

      const sampledTouch = sampleTriangular(minD, base, maxD, rng());
      const lane = laneMap.get(cur.laneId);
      const staff = Math.max(1, lane?.staffCount || 2);
      const isAuto = Boolean(
        cur.automated || cur.type === 'service_task' || cur.type === 'business_rule_task'
      );

      // M/M/c style queue delay for manual/human steps
      let sampledWait = 0;
      if (!isAuto && sampledTouch > 0) {
        const rho = Math.min(0.92, (cfg.arrivalRatePerHour * sampledTouch) / (staff * 60));
        const waitBase = rho > 0.12 ? sampledTouch * (rho / (1 - rho)) * 0.45 : 0;
        sampledWait = waitBase * (0.5 + rng());
      }

      const stepTotal = sampledTouch + sampledWait;
      trialTouch += sampledTouch;
      trialWait += sampledWait;
      trialCost += cur.costAmount;

      const acc = nodeAccum.get(cur.id);
      if (acc) {
        acc.visits++;
        acc.latencySum += stepTotal;
        acc.waitSum += sampledWait;
        acc.costSum += cur.costAmount;
        if (cur.slaMinutes && stepTotal > cur.slaMinutes) {
          acc.slaBreaches++;
        }
      }

      if (cur.type === 'end') break;
      const outs = outgoingMap.get(cur.id) || [];
      if (outs.length === 0) break;

      let chosen = outs[0];
      if (outs.length > 1) {
        const totalW = outs.reduce((s, e) => s + Math.max(1, e.probabilityPct), 0);
        let pick = rng() * totalW;
        for (const edge of outs) {
          pick -= Math.max(1, edge.probabilityPct);
          if (pick <= 0) {
            chosen = edge;
            break;
          }
        }
      }
      cur = nodeMap.get(chosen.targetId);
    }

    const totalLead = trialTouch + trialWait;
    leadTotals.push(totalLead);
    touchTotals.push(trialTouch);
    waitTotals.push(trialWait);
    costTotals.push(trialCost);
    if (totalLead <= cfg.slaTargetMinutes) slaPassCount++;
  }

  const sortedLead = [...leadTotals].sort((a, b) => a - b);
  const meanLead = Math.round(leadTotals.reduce((s, v) => s + v, 0) / trials);
  const meanTouch = Math.round(touchTotals.reduce((s, v) => s + v, 0) / trials);
  const meanWait = Math.round(waitTotals.reduce((s, v) => s + v, 0) / trials);
  const avgCost = Math.round(costTotals.reduce((s, v) => s + v, 0) / trials);
  const flowEfficiencyPct =
    meanLead > 0 ? Math.min(100, Math.round((meanTouch / meanLead) * 100)) : 100;
  const slaPassPct = Math.round((slaPassCount / trials) * 100);

  // Bottleneck capacity throughput/hr constrained by busiest human lane
  let maxLaneDemandRatio = 0.05;
  for (const lane of state.lanes) {
    const demandMins = laneTotalMins.get(lane.id) || 0;
    const capMinsPerHr = Math.max(1, lane.staffCount || 2) * 60;
    const ratio = demandMins / capMinsPerHr;
    if (ratio > maxLaneDemandRatio) maxLaneDemandRatio = ratio;
  }
  const throughputPerHour = Math.max(
    1,
    Math.min(cfg.arrivalRatePerHour, Math.round((1 / maxLaneDemandRatio) * 10) / 10)
  );

  // Per-node heat metrics
  const nodeMetrics: Record<string, FlowMonteCarloNodeMetric> = {};
  let maxAvgLat = 1;
  for (const n of state.nodes) {
    const acc = nodeAccum.get(n.id)!;
    const avgLat = acc.visits > 0 ? acc.latencySum / acc.visits : n.durationMinutes;
    if (avgLat > maxAvgLat) maxAvgLat = avgLat;
  }

  for (const n of state.nodes) {
    const acc = nodeAccum.get(n.id)!;
    const avgLat = acc.visits > 0 ? Math.round(acc.latencySum / acc.visits) : n.durationMinutes;
    const avgW = acc.visits > 0 ? Math.round(acc.waitSum / acc.visits) : 0;
    const avgNodeCost = acc.visits > 0 ? acc.costSum / acc.visits : n.costAmount;
    const costSharePct = avgCost > 0 ? Math.min(100, Math.round((avgNodeCost / avgCost) * 100)) : 0;
    const slaBreachPct = acc.visits > 0 ? Math.round((acc.slaBreaches / acc.visits) * 100) : 0;
    const visitFreqPct = Math.round((acc.visits / trials) * 100);

    const latRatio = avgLat / maxAvgLat;
    const heatLevel: 'nominal' | 'warning' | 'alert' =
      slaBreachPct >= 25 || latRatio >= 0.7
        ? 'alert'
        : slaBreachPct >= 8 || latRatio >= 0.35
        ? 'warning'
        : 'nominal';

    nodeMetrics[n.id] = {
      nodeId: n.id,
      label: n.label,
      avgLatencyMinutes: avgLat,
      avgQueueWaitMinutes: avgW,
      costSharePct,
      slaBreachPct,
      visitFreqPct,
      heatLevel,
    };
  }

  // 8-bucket histogram
  const minH = Math.floor(sortedLead[0] || 0);
  const maxH = Math.max(minH + 8, Math.ceil(sortedLead[sortedLead.length - 1] || 10));
  const stepH = Math.max(1, Math.ceil((maxH - minH) / 8));
  const histogram: FlowHistogramBucket[] = [];
  for (let b = 0; b < 8; b++) {
    const lo = minH + b * stepH;
    const hi = lo + stepH;
    const count = leadTotals.filter((v) => (b === 7 ? v >= lo : v >= lo && v < hi)).length;
    histogram.push({
      label: `${lo}-${hi}m`,
      minMinutes: lo,
      maxMinutes: hi,
      count,
      pct: Math.round((count / trials) * 100),
    });
  }

  return {
    trials,
    arrivalRatePerHour: cfg.arrivalRatePerHour,
    slaTargetMinutes: cfg.slaTargetMinutes,
    p50Minutes: percentile(sortedLead, 50),
    p90Minutes: percentile(sortedLead, 90),
    p99Minutes: percentile(sortedLead, 99),
    meanMinutes: meanLead,
    activeTouchMinutes: meanTouch,
    queueWaitMinutes: meanWait,
    flowEfficiencyPct,
    throughputPerHour,
    slaPassPct,
    avgCost,
    nodeMetrics,
    histogram,
  };
}

export function suggestFlowOptimizations(state: FlowState): FlowOptimizationSuggestion[] {
  const suggestions: FlowOptimizationSuggestion[] = [];
  for (const node of state.nodes) {
    if ((node.type === 'user_task' || node.type === 'task') && node.durationMinutes >= 30) {
      const savedMins = Math.round(node.durationMinutes * 0.65);
      const savedCost = Math.round(node.costAmount * 0.7);
      suggestions.push({
        id: `opt_auto_${node.id}`,
        nodeId: node.id,
        title: `Automate "${node.label}" with Service Worker`,
        impactLabel: `Saves ~${savedMins}m & $${savedCost}/run`,
        actionType: 'automate',
      });
    } else if (node.slaMinutes && node.durationMinutes > node.slaMinutes * 0.75) {
      suggestions.push({
        id: `opt_sla_${node.id}`,
        nodeId: node.id,
        title: `Streamline SLA handoff on "${node.label}"`,
        impactLabel: `Cuts wait time by 25%`,
        actionType: 'trim_sla',
      });
    }
  }
  return suggestions;
}

export function applyFlowOptimization(
  state: FlowState,
  suggestion: FlowOptimizationSuggestion
): FlowState {
  return {
    ...state,
    nodes: state.nodes.map((n) => {
      if (n.id !== suggestion.nodeId) return n;
      if (suggestion.actionType === 'automate') {
        return {
          ...n,
          type: 'service_task',
          automated: true,
          durationMinutes: Math.max(3, Math.round(n.durationMinutes * 0.35)),
          minDurationMinutes: Math.max(2, Math.round((n.minDurationMinutes ?? n.durationMinutes) * 0.35)),
          maxDurationMinutes: Math.max(4, Math.round((n.maxDurationMinutes ?? n.durationMinutes) * 0.35)),
          costAmount: Math.max(1, Math.round(n.costAmount * 0.3)),
        };
      }
      if (suggestion.actionType === 'add_dmn') {
        return {
          ...n,
          type: 'business_rule_task',
          automated: true,
          durationMinutes: Math.max(1, Math.round(n.durationMinutes * 0.2)),
        };
      }
      return {
        ...n,
        durationMinutes: Math.max(2, Math.round(n.durationMinutes * 0.75)),
      };
    }),
  };
}

// ============================================================================
// DMN 1.3 DECISION TABLES ENGINE & XML EXPORTER
// ============================================================================

function matchDmnExpression(exprRaw: string, actualRaw: string | number | boolean): boolean {
  const expr = exprRaw.trim();
  if (!expr || expr === '*' || expr === '-' || expr.toLowerCase() === 'any') return true;

  // Range expression: e.g. 30..70
  const rangeMatch = expr.match(/^(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const num = Number(actualRaw);
    if (!Number.isFinite(num)) return false;
    return num >= Number(rangeMatch[1]) && num <= Number(rangeMatch[2]);
  }

  // Numeric comparator: <=, >=, <, >, ==, !=
  const cmpMatch = expr.match(/^(<=|>=|!=|==|<|>)\s*(.+)$/);
  if (cmpMatch) {
    const op = cmpMatch[1];
    const rhsRaw = cmpMatch[2].trim().replace(/^["']|["']$/g, '');
    const lhsNum = Number(actualRaw);
    const rhsNum = Number(rhsRaw);
    const bothNums =
      String(actualRaw).trim() !== '' && Number.isFinite(lhsNum) && Number.isFinite(rhsNum);

    if (bothNums) {
      if (op === '<') return lhsNum < rhsNum;
      if (op === '<=') return lhsNum <= rhsNum;
      if (op === '>') return lhsNum > rhsNum;
      if (op === '>=') return lhsNum >= rhsNum;
      if (op === '==') return lhsNum === rhsNum;
      if (op === '!=') return lhsNum !== rhsNum;
    } else {
      const lhsStr = String(actualRaw).trim().toLowerCase();
      const rhsStr = rhsRaw.toLowerCase();
      if (op === '==') return lhsStr === rhsStr;
      if (op === '!=') return lhsStr !== rhsStr;
    }
    return false;
  }

  // Direct equality match (with or without quotes)
  const cleanExpr = expr.replace(/^["']|["']$/g, '').toLowerCase();
  return String(actualRaw).trim().toLowerCase() === cleanExpr;
}

export interface DmnEvaluationResult {
  matchedRuleIds: string[];
  outputs: Record<string, string>[];
  conflictWarning?: string;
}

export function evaluateDmnTable(
  table: FlowDmnTable,
  inputValues: Record<string, string | number | boolean>
): DmnEvaluationResult {
  const matched: DmnRuleRow[] = [];
  for (const rule of table.rules) {
    const ok = table.inputs.every((col, idx) => {
      const expr = rule.inputExprs[idx] ?? '*';
      const val = inputValues[col.id] ?? inputValues[col.name] ?? '';
      return matchDmnExpression(expr, val);
    });
    if (ok) matched.push(rule);
  }

  if (table.hitPolicy === 'FIRST') {
    const first = matched[0];
    if (!first) return { matchedRuleIds: [], outputs: [] };
    const outObj: Record<string, string> = {};
    table.outputs.forEach((col, i) => {
      outObj[col.name] = first.outputValues[i] ?? '';
    });
    return { matchedRuleIds: [first.id], outputs: [outObj] };
  }

  if (table.hitPolicy === 'UNIQUE') {
    const conflictWarning =
      matched.length > 1
        ? `UNIQUE hit policy violated: ${matched.length} rules matched simultaneously.`
        : undefined;
    const first = matched[0];
    if (!first) return { matchedRuleIds: [], outputs: [] };
    const outObj: Record<string, string> = {};
    table.outputs.forEach((col, i) => {
      outObj[col.name] = first.outputValues[i] ?? '';
    });
    return {
      matchedRuleIds: matched.map((r) => r.id),
      outputs: [outObj],
      conflictWarning,
    };
  }

  // COLLECT
  return {
    matchedRuleIds: matched.map((r) => r.id),
    outputs: matched.map((r) => {
      const outObj: Record<string, string> = {};
      table.outputs.forEach((col, i) => {
        outObj[col.name] = r.outputValues[i] ?? '';
      });
      return outObj;
    }),
  };
}

export function exportDmnTablesToXml(title: string, tables: FlowDmnTable[]): string {
  const decisionsXml = tables
    .map((tbl) => {
      const inputsXml = tbl.inputs
        .map(
          (inp) => `      <input id="${escapeXml(inp.id)}" label="${escapeXml(inp.name)}">
        <inputExpression typeRef="${escapeXml(inp.type)}"><text>${escapeXml(inp.name)}</text></inputExpression>
      </input>`
        )
        .join('\n');
      const outputsXml = tbl.outputs
        .map((out) => `      <output id="${escapeXml(out.id)}" label="${escapeXml(out.name)}" typeRef="string" />`)
        .join('\n');
      const rulesXml = tbl.rules
        .map((rule) => {
          const iEntries = tbl.inputs
            .map((_, idx) => `        <inputEntry><text>${escapeXml(rule.inputExprs[idx] || '*')}</text></inputEntry>`)
            .join('\n');
          const oEntries = tbl.outputs
            .map((_, idx) => `        <outputEntry><text>${escapeXml(rule.outputValues[idx] || '')}</text></outputEntry>`)
            .join('\n');
          return `      <rule id="${escapeXml(rule.id)}">\n${iEntries}\n${oEntries}\n      </rule>`;
        })
        .join('\n');

      return `  <decision id="${escapeXml(tbl.id)}" name="${escapeXml(tbl.name)}">
    <decisionTable id="dt_${escapeXml(tbl.id)}" hitPolicy="${tbl.hitPolicy}">
${inputsXml}
${outputsXml}
${rulesXml}
    </decisionTable>
  </decision>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="https://www.omg.org/spec/DMN/20191111/MODEL/" id="DmnDefs_Calque" name="${escapeXml(title)}" namespace="https://calque.design/dmn">
${decisionsXml}
</definitions>
`;
}

// ============================================================================
// RACI MATRIX + COMPLIANCE AUDIT + CSV EXPORTERS
// ============================================================================

export interface RaciMatrixRow {
  nodeId: string;
  stepLabel: string;
  nodeType: BpmnNodeType;
  ownerLaneId: string;
  cells: Record<string, RaciRoleCode>;
  accountableCount: number;
  responsibleCount: number;
  validationIssue: string | null;
}

export function buildRaciMatrix(state: FlowState): RaciMatrixRow[] {
  const overrides = state.raciOverrides || {};
  const orderedNodes = [...state.nodes].sort((a, b) => a.x - b.x);
  return orderedNodes.map((node) => {
    const cells: Record<string, RaciRoleCode> = {};
    for (const lane of state.lanes) {
      const key = `${node.id}:${lane.id}`;
      if (key in overrides) {
        cells[lane.id] = overrides[key];
      } else if (lane.id === node.laneId) {
        cells[lane.id] = 'R';
      } else {
        cells[lane.id] = '';
      }
    }
    const vals = Object.values(cells);
    const accountableCount = vals.filter((v) => v === 'A').length;
    const responsibleCount = vals.filter((v) => v === 'R').length;
    let validationIssue: string | null = null;
    if (node.type !== 'start' && node.type !== 'end') {
      if (accountableCount === 0) validationIssue = 'Missing Accountable (A)';
      else if (accountableCount > 1) validationIssue = 'Multiple Accountable (A)';
      else if (responsibleCount === 0) validationIssue = 'Missing Responsible (R)';
    }
    return {
      nodeId: node.id,
      stepLabel: node.label,
      nodeType: node.type,
      ownerLaneId: node.laneId,
      cells,
      accountableCount,
      responsibleCount,
      validationIssue,
    };
  });
}

function csvCell(v: string | number | undefined): string {
  const s = String(v ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function exportRaciCsv(state: FlowState): string {
  const rows = buildRaciMatrix(state);
  const header = ['Step', 'BPMN Type', ...state.lanes.map((l) => `${l.name} (${l.role})`), 'Governance Check'];
  const lines = [header.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.stepLabel,
        r.nodeType,
        ...state.lanes.map((l) => r.cells[l.id] || '-'),
        r.validationIssue || 'OK',
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function exportComplianceAuditCsv(state: FlowState): string {
  const laneMap = new Map(state.lanes.map((l) => [l.id, l.name]));
  const header = ['Step', 'Owner Lane', 'IT System', 'Risk Level', 'Regulation', 'Control ID', 'Audit Evidence', 'SLA (min)'];
  const lines = [header.map(csvCell).join(',')];
  for (const node of [...state.nodes].sort((a, b) => a.x - b.x)) {
    lines.push(
      [
        node.label,
        laneMap.get(node.laneId) || '',
        node.itSystem || '',
        node.riskLevel || 'none',
        node.regulationTag || 'none',
        node.controlId || '',
        node.auditEvidence || '',
        node.slaMinutes ?? '',
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

// ============================================================================
// SOP CHECKLIST RUNNER & VERSION DIFF
// ============================================================================

export function createSopRunInstance(state: FlowState, runName: string, actor: string): FlowSopRun {
  const startNode = state.nodes.find((n) => n.type === 'start') || state.nodes[0];
  const ordered = [...state.nodes].sort((a, b) => a.x - b.x);
  return {
    id: `soprun_${Date.now().toString(36)}`,
    runName: runName.trim() || `Run #${(state.sopRuns?.length || 0) + 1}`,
    actor: actor.trim() || 'Operator',
    startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    status: 'in-progress',
    currentNodeId: startNode?.id || null,
    totalActualMinutes: 0,
    stepLogs: ordered.map((n) => ({
      nodeId: n.id,
      label: n.label,
      completed: false,
      notes: '',
      actualMinutes: n.durationMinutes,
    })),
  };
}

export interface FlowVersionDiffItem {
  nodeId: string;
  label: string;
  change: 'added' | 'removed' | 'modified' | 'unchanged';
  detail: string;
}

export function computeFlowVersionDiff(
  baseline: FlowVersionSnapshot,
  current: FlowState
): FlowVersionDiffItem[] {
  const baseMap = new Map(baseline.nodes.map((n) => [n.id, n]));
  const curMap = new Map(current.nodes.map((n) => [n.id, n]));
  const items: FlowVersionDiffItem[] = [];

  for (const node of current.nodes) {
    const prev = baseMap.get(node.id);
    if (!prev) {
      items.push({
        nodeId: node.id,
        label: node.label,
        change: 'added',
        detail: `Added (${node.type.replace('_', ' ')}, ${node.durationMinutes}m)`,
      });
    } else {
      const diffs: string[] = [];
      if (prev.label !== node.label) diffs.push(`Renamed "${prev.label}" → "${node.label}"`);
      if (prev.durationMinutes !== node.durationMinutes)
        diffs.push(`Duration ${prev.durationMinutes}m → ${node.durationMinutes}m`);
      if (prev.laneId !== node.laneId) diffs.push('Lane ownership changed');
      if (prev.type !== node.type) diffs.push(`Type ${prev.type} → ${node.type}`);
      items.push({
        nodeId: node.id,
        label: node.label,
        change: diffs.length > 0 ? 'modified' : 'unchanged',
        detail: diffs.join(' · ') || 'No changes',
      });
    }
  }

  for (const prev of baseline.nodes) {
    if (!curMap.has(prev.id)) {
      items.push({
        nodeId: prev.id,
        label: prev.label,
        change: 'removed',
        detail: `Removed from ${baseline.versionLabel}`,
      });
    }
  }

  return items;
}

// ============================================================================
// STANDARDS BPMN 2.0 XML PARSER, DRAW.IO IMPORTER & EVENT-LOG PROCESS MINER
// ============================================================================

function parseXmlAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z0-9_:-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = m[2]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }
  return attrs;
}

function mapBpmnTagToNodeType(tagLocal: string): BpmnNodeType | null {
  const t = tagLocal.toLowerCase();
  if (t === 'startevent') return 'start';
  if (t === 'endevent') return 'end';
  if (t === 'usertask') return 'user_task';
  if (t === 'servicetask') return 'service_task';
  if (t === 'businessruletask') return 'business_rule_task';
  if (t === 'callactivity' || t === 'subprocess') return 'call_subprocess';
  if (t === 'exclusivegateway') return 'xor_gateway';
  if (t === 'parallelgateway') return 'and_gateway';
  if (t === 'inclusivegateway') return 'or_gateway';
  if (t === 'eventbasedgateway') return 'event_gateway';
  if (t === 'boundaryevent') return 'boundary_sla_event';
  if (t === 'intermediatecatchevent' || t === 'intermediatethrowevent') return 'intermediate_message';
  if (t === 'task' || t === 'manualtask' || t === 'scripttask') return 'task';
  return null;
}

export function importBpmnXmlToFlowState(xmlString: string): {
  title: string;
  state: FlowState;
} {
  const processMatch = xmlString.match(/<(?:[a-zA-Z0-9_-]+:)?process\b([^>]*)>/i);
  const processAttrs = processMatch ? parseXmlAttributes(processMatch[1]) : {};
  const title = processAttrs.name || 'Imported BPMN Process';

  const lanes: FlowLane[] = [];
  const nodeLaneMap = new Map<string, string>();
  const laneRegex = /<(?:[a-zA-Z0-9_-]+:)?lane\b([^>]*)>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?lane>/gi;
  let lm: RegExpExecArray | null;
  while ((lm = laneRegex.exec(xmlString)) !== null) {
    const attrs = parseXmlAttributes(lm[1]);
    const laneId = attrs.id || `ln_${lanes.length + 1}`;
    const staffRaw = Number(attrs['calque:staffCount']);
    const rateRaw = Number(attrs['calque:hourlyRate']);
    lanes.push({
      id: laneId,
      name: attrs.name || `Lane ${lanes.length + 1}`,
      role: attrs['calque:role'] || attrs.name || 'Process Owner',
      color: LANE_COLORS[lanes.length % LANE_COLORS.length],
      staffCount: Number.isFinite(staffRaw) && staffRaw > 0 ? staffRaw : 2,
      hourlyRate: Number.isFinite(rateRaw) && rateRaw >= 0 ? rateRaw : 85,
    });
    const refRegex = /<(?:[a-zA-Z0-9_-]+:)?flowNodeRef\b[^>]*>([^<]+)<\/(?:[a-zA-Z0-9_-]+:)?flowNodeRef>/gi;
    let rm: RegExpExecArray | null;
    while ((rm = refRegex.exec(lm[2])) !== null) {
      nodeLaneMap.set(rm[1].trim(), laneId);
    }
  }

  if (lanes.length === 0) {
    lanes.push({
      id: 'ln_default',
      name: 'Primary Process Lane',
      role: 'Process Owner',
      color: LANE_COLORS[0],
      staffCount: 2,
      hourlyRate: 85,
    });
  }

  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  let hasExplicitProbabilities = false;
  const tagRegex =
    /<(?:[a-zA-Z0-9_-]+:)?(startEvent|endEvent|userTask|serviceTask|businessRuleTask|callActivity|subProcess|exclusiveGateway|parallelGateway|inclusiveGateway|eventBasedGateway|boundaryEvent|intermediateCatchEvent|intermediateThrowEvent|task|manualTask|scriptTask|sequenceFlow)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?\1>)/gi;

  let m: RegExpExecArray | null;
  const laneCounts = new Map<string, number>();
  while ((m = tagRegex.exec(xmlString)) !== null) {
    const localTag = m[1];
    const attrs = parseXmlAttributes(m[2]);
    const innerXml = m[3] || '';

    if (localTag.toLowerCase() === 'sequenceflow') {
      if (attrs.sourceRef && attrs.targetRef) {
        const probRaw = Number(attrs['calque:probability']);
        if (Number.isFinite(probRaw)) hasExplicitProbabilities = true;
        edges.push({
          id: attrs.id || `fe_imp_${edges.length + 1}`,
          sourceId: attrs.sourceRef,
          targetId: attrs.targetRef,
          conditionLabel: attrs.name || undefined,
          probabilityPct: Number.isFinite(probRaw) ? probRaw : 100,
          isFallback: attrs['calque:fallback'] === 'true' ? true : undefined,
        });
      }
      continue;
    }

    const mappedType = mapBpmnTagToNodeType(localTag);
    if (!mappedType) continue;
    const nodeId = attrs.id || `fn_imp_${nodes.length + 1}`;
    const laneId = nodeLaneMap.get(nodeId) || lanes[0].id;
    const palette = BPMN_NODE_PALETTE.find((p) => p.type === mappedType);
    const colIdx = laneCounts.get(laneId) || 0;
    laneCounts.set(laneId, colIdx + 1);

    const metaMatch = innerXml.match(/<calque:meta\b([^>]*?)\/?\s*>/i);
    const meta = metaMatch ? parseXmlAttributes(metaMatch[1]) : {};

    const durRaw = Number(meta.duration);
    const minDurRaw = Number(meta.minDuration);
    const maxDurRaw = Number(meta.maxDuration);
    const costRaw = Number(meta.cost);
    const slaRaw = Number(meta.sla);
    const xRaw = Number(meta.x);

    nodes.push({
      id: nodeId,
      laneId,
      type: mappedType,
      label: attrs.name || palette?.name || mappedType,
      description: meta.description || '',
      x: Number.isFinite(xRaw) && xRaw > 0 ? xRaw : 40 + nodes.length * 190,
      durationMinutes: Number.isFinite(durRaw) ? durRaw : palette?.defaultDuration ?? 10,
      minDurationMinutes: Number.isFinite(minDurRaw) ? minDurRaw : undefined,
      maxDurationMinutes: Number.isFinite(maxDurRaw) ? maxDurRaw : undefined,
      costAmount: Number.isFinite(costRaw) ? costRaw : palette?.defaultCost ?? 5,
      slaMinutes: Number.isFinite(slaRaw) && slaRaw > 0 ? slaRaw : undefined,
      automated:
        meta.automated === 'true'
          ? true
          : meta.automated === 'false'
          ? false
          : palette?.automated ?? false,
      itSystem: meta.system || undefined,
      riskLevel: (meta.risk as FlowRiskLevel) || undefined,
      regulationTag: (meta.regulation as FlowRegulationTag) || undefined,
      controlId: meta.controlId || undefined,
      dmnTableId: meta.dmnTableId || undefined,
      stepGuideCaption: meta.stepGuideCaption || undefined,
      webhookConfig: meta.webhookUrl
        ? {
            url: meta.webhookUrl,
            method: (meta.method as 'POST' | 'PUT' | 'GET') || 'POST',
            retryCount: 3,
            payloadSample: '{}',
          }
        : undefined,
    });
  }

  // Topological X spacing if explicit coordinates weren't preserved
  const hasExplicitCoords = nodes.some((n, idx) => n.x !== 40 + idx * 190);
  if (!hasExplicitCoords && nodes.length > 0 && edges.length > 0) {
    const depth = new Map<string, number>();
    const startIds = nodes.filter((n) => n.type === 'start').map((n) => n.id);
    const q = [...(startIds.length > 0 ? startIds : [nodes[0].id])];
    q.forEach((id) => depth.set(id, 0));
    while (q.length > 0) {
      const cur = q.shift()!;
      const d = depth.get(cur) || 0;
      for (const e of edges) {
        if (e.sourceId === cur && (!depth.has(e.targetId) || (depth.get(e.targetId) || 0) < d + 1)) {
          if (d + 1 <= nodes.length) {
            depth.set(e.targetId, d + 1);
            q.push(e.targetId);
          }
        }
      }
    }
    nodes.forEach((n, idx) => {
      const d = depth.get(n.id);
      if (typeof d === 'number') {
        n.x = 36 + d * 224;
      } else {
        n.x = 36 + idx * 200;
      }
    });
  }

  // Normalize outgoing edge probabilities per gateway only when importing external BPMN without explicit calque probabilities
  if (!hasExplicitProbabilities) {
    const outBySrc = new Map<string, FlowEdge[]>();
    edges.forEach((e) => {
      const list = outBySrc.get(e.sourceId) || [];
      list.push(e);
      outBySrc.set(e.sourceId, list);
    });
    for (const outs of outBySrc.values()) {
      if (outs.length > 1) {
        const each = Math.floor(100 / outs.length);
        outs.forEach((e, idx) => {
          e.probabilityPct = idx === outs.length - 1 ? 100 - each * (outs.length - 1) : each;
          if (idx === outs.length - 1) e.isFallback = true;
        });
      }
    }
  }

  const gatewayNode = nodes.find(
    (n) => n.type === 'business_rule_task' || n.type === 'xor_gateway' || n.type === 'or_gateway'
  );

  return {
    title,
    state: {
      version: 1,
      mode: 'model',
      showMetricsOverlay: true,
      heatmapMode: 'off',
      lanes,
      nodes,
      edges,
      dmnTables: gatewayNode
        ? createDefaultDmnTables().map((t) => ({ ...t, linkedNodeId: gatewayNode.id }))
        : [],
      raciOverrides: {},
      monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG },
      monteCarloBaseline: null,
      sopRuns: [],
      approvalState: createDefaultApprovalState(),
      snapshots: [],
      systemGlossary: [],
      miningOverlay: null,
    },
  };
}

export function importDrawioXmlToFlowState(xmlString: string): {
  title: string;
  state: FlowState;
} {
  const cellRegex = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/gi;
  const lanes: FlowLane[] = [];
  const rawNodes: { id: string; parent: string; value: string; style: string; x: number }[] = [];
  const edges: FlowEdge[] = [];

  let m: RegExpExecArray | null;
  while ((m = cellRegex.exec(xmlString)) !== null) {
    const attrs = parseXmlAttributes(m[1]);
    const inner = m[2] || '';
    const geoMatch = inner.match(/<mxGeometry\b([^>]*)/i);
    const geoAttrs = geoMatch ? parseXmlAttributes(geoMatch[1]) : {};
    const style = attrs.style || '';
    const cleanVal = (attrs.value || '').replace(/<[^>]+>/g, ' ').trim();

    if (attrs.edge === '1' && attrs.source && attrs.target) {
      edges.push({
        id: attrs.id || `fe_d_${edges.length + 1}`,
        sourceId: attrs.source,
        targetId: attrs.target,
        conditionLabel: cleanVal || undefined,
        probabilityPct: 100,
      });
    } else if (style.includes('swimlane') && attrs.id) {
      lanes.push({
        id: attrs.id,
        name: cleanVal || `Lane ${lanes.length + 1}`,
        role: 'Actor',
        color: LANE_COLORS[lanes.length % LANE_COLORS.length],
        staffCount: 2,
        hourlyRate: 85,
      });
    } else if (attrs.vertex === '1' && attrs.id && cleanVal) {
      rawNodes.push({
        id: attrs.id,
        parent: attrs.parent || '',
        value: cleanVal,
        style,
        x: Number(geoAttrs.x) || rawNodes.length * 200,
      });
    }
  }

  if (lanes.length === 0) {
    lanes.push({
      id: 'ln_drawio',
      name: 'Imported Draw.io Lane',
      role: 'Process Owner',
      color: LANE_COLORS[0],
      staffCount: 2,
      hourlyRate: 85,
    });
  }
  const laneIds = new Set(lanes.map((l) => l.id));
  const nodes: FlowNode[] = rawNodes.map((rn, idx) => {
    const type: BpmnNodeType = rn.style.includes('rhombus')
      ? 'xor_gateway'
      : rn.style.includes('ellipse')
      ? idx === 0
        ? 'start'
        : 'end'
      : 'user_task';
    return {
      id: rn.id,
      laneId: laneIds.has(rn.parent) ? rn.parent : lanes[0].id,
      type,
      label: rn.value,
      description: '',
      x: Math.max(32, Math.round(rn.x)),
      durationMinutes: type === 'start' || type === 'end' ? 0 : 15,
      costAmount: type === 'user_task' ? 12 : 0,
      automated: type !== 'user_task',
    };
  });

  return {
    title: 'Imported Draw.io Workflow',
    state: {
      version: 1,
      mode: 'model',
      showMetricsOverlay: true,
      heatmapMode: 'off',
      lanes,
      nodes,
      edges,
      dmnTables: [],
      raciOverrides: {},
      monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG },
      monteCarloBaseline: null,
      sopRuns: [],
      approvalState: createDefaultApprovalState(),
      snapshots: [],
      systemGlossary: [],
      miningOverlay: null,
    },
  };
}

export function analyzeProcessEventLogCsv(
  csvText: string,
  state: FlowState,
  fileName = 'event-log.csv'
): FlowProcessMiningOverlay {
  const rows = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rows.length < 2) {
    return {
      fileName,
      importedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      totalCases: 0,
      totalEvents: 0,
      conformancePct: 100,
      unmatchedActivities: [],
      deviations: [],
      nodeStats: {},
    };
  }

  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = parseCsvLine(rows[0]).map((h) => h.toLowerCase());
  const caseIdx = Math.max(0, headers.findIndex((h) => h.includes('case')));
  const actIdx = Math.max(1, headers.findIndex((h) => h.includes('act') || h.includes('step')));
  const tsIdx = headers.findIndex((h) => h.includes('time') || h.includes('date') || h.includes('start'));
  const durIdx = headers.findIndex((h) => h.includes('dur') || h.includes('min'));

  const byCase = new Map<string, { activity: string; tsMs: number; durMins?: number }[]>();
  let totalEvents = 0;

  for (let r = 1; r < rows.length; r++) {
    const cols = parseCsvLine(rows[r]);
    const caseId = cols[caseIdx] || `case_${r}`;
    const activity = cols[actIdx] || '';
    if (!activity) continue;
    totalEvents++;
    const parsedTime = tsIdx >= 0 && cols[tsIdx] ? Date.parse(cols[tsIdx]) : NaN;
    const durMins = durIdx >= 0 && cols[durIdx] ? Number(cols[durIdx]) : undefined;
    const list = byCase.get(caseId) || [];
    list.push({
      activity,
      tsMs: Number.isFinite(parsedTime) ? parsedTime : r * 60_000,
      durMins: Number.isFinite(durMins) ? durMins : undefined,
    });
    byCase.set(caseId, list);
  }

  const findNodeForActivity = (act: string): FlowNode | undefined => {
    const low = act.toLowerCase().trim();
    return (
      state.nodes.find((n) => n.label.toLowerCase() === low) ||
      state.nodes.find((n) => n.label.toLowerCase().includes(low) || low.includes(n.label.toLowerCase()))
    );
  };

  const edgeSet = new Set(state.edges.map((e) => `${e.sourceId}->${e.targetId}`));
  const nodeAccum = new Map<string, { count: number; totalMins: number; deviations: number }>();
  const unmatchedSet = new Set<string>();
  const deviationSet = new Set<string>();
  let conformantCases = 0;

  for (const [caseId, events] of byCase.entries()) {
    const sorted = [...events].sort((a, b) => a.tsMs - b.tsMs);
    let prevNodeId: string | null = null;
    let caseConformant = true;

    sorted.forEach((ev, idx) => {
      const node = findNodeForActivity(ev.activity);
      if (!node) {
        unmatchedSet.add(ev.activity);
        caseConformant = false;
        deviationSet.add(`Unmodeled activity "${ev.activity}" in ${caseId}`);
        return;
      }
      const nextTs = sorted[idx + 1]?.tsMs;
      const inferredMins =
        typeof ev.durMins === 'number'
          ? ev.durMins
          : nextTs && nextTs >= ev.tsMs
          ? Math.max(1, Math.round((nextTs - ev.tsMs) / 60_000))
          : node.durationMinutes;

      const cur = nodeAccum.get(node.id) || { count: 0, totalMins: 0, deviations: 0 };
      cur.count++;
      cur.totalMins += inferredMins;

      if (prevNodeId && prevNodeId !== node.id && !edgeSet.has(`${prevNodeId}->${node.id}`)) {
        cur.deviations++;
        caseConformant = false;
        const prevLabel = state.nodes.find((n) => n.id === prevNodeId)?.label || prevNodeId;
        deviationSet.add(`Off-model jump: "${prevLabel}" → "${node.label}"`);
      }

      nodeAccum.set(node.id, cur);
      prevNodeId = node.id;
    });

    if (caseConformant) conformantCases++;
  }

  const nodeStats: Record<string, FlowMiningNodeStats> = {};
  for (const [nodeId, acc] of nodeAccum.entries()) {
    nodeStats[nodeId] = {
      nodeId,
      observedCount: acc.count,
      avgObservedMinutes: acc.count > 0 ? Math.round(acc.totalMins / acc.count) : 0,
      deviationCount: acc.deviations,
    };
  }

  return {
    fileName,
    importedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    totalCases: byCase.size,
    totalEvents,
    conformancePct: byCase.size > 0 ? Math.round((conformantCases / byCase.size) * 100) : 100,
    unmatchedActivities: Array.from(unmatchedSet),
    deviations: Array.from(deviationSet).slice(0, 8),
    nodeStats,
  };
}

// ============================================================================
// COMPILERS: SOP MARKDOWN, PRINT HTML, BPMN 2.0 XML & AI BUILDER
// ============================================================================

export function compileSopMarkdown(title: string, state: FlowState): string {
  const sim = simulateFlowRun(state);
  const lint = lintFlowProcess(state);
  const mc = runMonteCarloSimulation(state);
  const laneMap = new Map(state.lanes.map((l) => [l.id, l]));
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));

  const lines: string[] = [
    `# Standard Operating Procedure: ${title}`,
    '',
    `- **Governance Status:** ${state.approvalState?.stage || 'draft'} (${state.approvalState?.versionLabel || 'v1.0'})`,
    `- **Process Health Score:** ${lint.healthScore}/100 (${lint.errorCount} errors, ${lint.warningCount} warnings)`,
    `- **Happy-Path Cycle Time:** ${sim.totalDurationMinutes} min · **Estimated Cost:** $${sim.totalCost}/run · **Automation:** ${sim.automationPct}%`,
    `- **Monte Carlo (${mc.trials} trials):** P50 ${mc.p50Minutes}m · P90 ${mc.p90Minutes}m · SLA Pass ${mc.slaPassPct}% · Flow Efficiency ${mc.flowEfficiencyPct}%`,
    '',
    '## 1. Role Responsibility Matrix (Swimlanes)',
    '',
    '| Actor Swimlane | Owner Role | Staff | Owned Steps | Total Step Time |',
    '|---|---|---|---|---|',
  ];

  for (const lane of state.lanes) {
    const owned = state.nodes.filter((n) => n.laneId === lane.id);
    const mins = owned.reduce((s, n) => s + n.durationMinutes, 0);
    lines.push(`| ${lane.name} | ${lane.role} | ${lane.staffCount ?? 2} | ${owned.length} | ${mins} min |`);
  }

  lines.push('', '## 2. Step-by-Step Operating Runbook', '');

  const orderedNodes = [...state.nodes].sort((a, b) => a.x - b.x);
  orderedNodes.forEach((node, idx) => {
    const lane = laneMap.get(node.laneId);
    const outs = state.edges.filter((e) => e.sourceId === node.id);
    lines.push(
      `### Step ${idx + 1}. ${node.label} (${lane?.name || 'Unassigned'} · ${node.durationMinutes}m · $${node.costAmount})`
    );
    lines.push(node.description || 'Execute step according to team playbook.');
    if (node.itSystem || (node.regulationTag && node.regulationTag !== 'none')) {
      lines.push(
        `- **Controls & Systems:** ${node.itSystem || 'Manual'} · Risk: ${node.riskLevel || 'none'} · Regulation: ${node.regulationTag || 'none'}${node.controlId ? ` (${node.controlId})` : ''}`
      );
    }
    if (node.stepGuideCaption) {
      lines.push(`- **Visual Callout:** ${node.stepGuideCaption}`);
    }
    if (outs.length > 0) {
      lines.push(
        outs
          .map((e) => {
            const target = nodeMap.get(e.targetId);
            const cond = e.conditionLabel ? ` [${e.conditionLabel} · ${e.probabilityPct}%]` : '';
            return `- Next${cond}: **${target?.label || e.targetId}**${e.isFallback ? ' *(Default Fallback)*' : ''}`;
          })
          .join('\n')
      );
    }
    lines.push('');
  });

  if (state.dmnTables && state.dmnTables.length > 0) {
    lines.push('## 3. Linked DMN Decision Tables', '');
    for (const tbl of state.dmnTables) {
      lines.push(`### ${tbl.name} (Hit Policy: ${tbl.hitPolicy})`);
      lines.push(
        `| ${tbl.inputs.map((i) => i.name).join(' | ')} | ${tbl.outputs.map((o) => o.name).join(' | ')} |`
      );
      lines.push(`| ${[...tbl.inputs, ...tbl.outputs].map(() => '---').join(' | ')} |`);
      for (const r of tbl.rules) {
        lines.push(`| ${r.inputExprs.join(' | ')} | ${r.outputValues.join(' | ')} |`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function exportSopToPrintHtml(title: string, state: FlowState): string {
  const md = compileSopMarkdown(title, state);
  const sim = simulateFlowRun(state);
  const mc = runMonteCarloSimulation(state);
  const ordered = [...state.nodes].sort((a, b) => a.x - b.x);
  const laneMap = new Map(state.lanes.map((l) => [l.id, l]));

  const rowsHtml = ordered
    .map((n, i) => {
      const lane = laneMap.get(n.laneId);
      return `<article class="step">
        <div class="step-head"><strong>${String(i + 1).padStart(2, '0')}. ${escapeXml(n.label)}</strong><span>${escapeXml(lane?.name || 'Unassigned')} · ${n.durationMinutes}m · $${n.costAmount}</span></div>
        <p>${escapeXml(n.description || 'Execute step according to team standard policy.')}</p>
        ${n.stepGuideCaption ? `<p class="callout">Note: ${escapeXml(n.stepGuideCaption)}</p>` : ''}
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)} — SOP Runbook</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111; max-width: 820px; margin: 40px auto; padding: 0 24px; line-height: 1.55; }
    h1 { font-size: 26px; margin-bottom: 6px; }
    .meta { font-family: ui-monospace, monospace; font-size: 12px; color: #555; border-bottom: 1px solid #e6e6e6; padding-bottom: 16px; margin-bottom: 24px; }
    .step { border: 1px solid #e6e6e6; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
    .step-head { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
    .step-head span { font-family: ui-monospace, monospace; font-size: 12px; color: #555; }
    .callout { font-size: 12.5px; background: #f7f7f5; padding: 8px 10px; border-radius: 6px; }
    pre { display: none; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>${escapeXml(title)}</h1>
  <div class="meta">Cycle Time ${sim.totalDurationMinutes}m · P90 ${mc.p90Minutes}m · Cost $${sim.totalCost}/run · SLA Pass ${mc.slaPassPct}%</div>
  ${rowsHtml}
  <pre>${escapeXml(md)}</pre>
</body>
</html>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportFlowToBpmnXml(title: string, state: FlowState): string {
  const tagForType = (type: BpmnNodeType) => {
    if (type === 'start') return 'bpmn:startEvent';
    if (type === 'end') return 'bpmn:endEvent';
    if (type === 'user_task') return 'bpmn:userTask';
    if (type === 'service_task') return 'bpmn:serviceTask';
    if (type === 'business_rule_task') return 'bpmn:businessRuleTask';
    if (type === 'call_subprocess') return 'bpmn:callActivity';
    if (type === 'xor_gateway') return 'bpmn:exclusiveGateway';
    if (type === 'and_gateway') return 'bpmn:parallelGateway';
    if (type === 'or_gateway') return 'bpmn:inclusiveGateway';
    if (type === 'event_gateway') return 'bpmn:eventBasedGateway';
    if (type === 'timer_event') return 'bpmn:intermediateCatchEvent';
    if (type === 'intermediate_message') return 'bpmn:intermediateThrowEvent';
    if (type === 'boundary_sla_event') return 'bpmn:boundaryEvent';
    return 'bpmn:task';
  };

  const lanesXml = state.lanes
    .map((lane) => {
      const refs = state.nodes
        .filter((n) => n.laneId === lane.id)
        .map((n) => `        <bpmn:flowNodeRef>${escapeXml(n.id)}</bpmn:flowNodeRef>`)
        .join('\n');
      return `      <bpmn:lane id="${escapeXml(lane.id)}" name="${escapeXml(lane.name)}" calque:role="${escapeXml(lane.role)}" calque:staffCount="${lane.staffCount ?? 2}" calque:hourlyRate="${lane.hourlyRate ?? 85}">\n${refs}\n      </bpmn:lane>`;
    })
    .join('\n');

  const nodesXml = state.nodes
    .map((n) => {
      const tag = tagForType(n.type);
      const attrs = [
        `x="${Math.round(n.x)}"`,
        `duration="${n.durationMinutes}"`,
        n.minDurationMinutes !== undefined ? `minDuration="${n.minDurationMinutes}"` : '',
        n.maxDurationMinutes !== undefined ? `maxDuration="${n.maxDurationMinutes}"` : '',
        `cost="${n.costAmount}"`,
        n.slaMinutes !== undefined ? `sla="${n.slaMinutes}"` : '',
        `automated="${Boolean(n.automated)}"`,
        n.itSystem ? `system="${escapeXml(n.itSystem)}"` : '',
        n.riskLevel ? `risk="${escapeXml(n.riskLevel)}"` : '',
        n.regulationTag ? `regulation="${escapeXml(n.regulationTag)}"` : '',
        n.controlId ? `controlId="${escapeXml(n.controlId)}"` : '',
        n.dmnTableId ? `dmnTableId="${escapeXml(n.dmnTableId)}"` : '',
        n.description ? `description="${escapeXml(n.description)}"` : '',
        n.stepGuideCaption ? `stepGuideCaption="${escapeXml(n.stepGuideCaption)}"` : '',
        n.webhookConfig?.url ? `webhookUrl="${escapeXml(n.webhookConfig.url)}"` : '',
        n.webhookConfig?.method ? `method="${escapeXml(n.webhookConfig.method)}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `    <${tag} id="${escapeXml(n.id)}" name="${escapeXml(n.label)}">
      <bpmn:extensionElements>
        <calque:meta ${attrs} />
      </bpmn:extensionElements>
    </${tag}>`;
    })
    .join('\n');

  const edgesXml = state.edges
    .map(
      (e) =>
        `    <bpmn:sequenceFlow id="${escapeXml(e.id)}" sourceRef="${escapeXml(e.sourceId)}" targetRef="${escapeXml(e.targetId)}"${
          e.conditionLabel ? ` name="${escapeXml(e.conditionLabel)}"` : ''
        } calque:probability="${e.probabilityPct}"${e.isFallback ? ' calque:fallback="true"' : ''} />`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:calque="https://calque.design/schema/1.0" id="Defs_CalqueFlow" targetNamespace="https://calque.design/bpmn">
  <bpmn:process id="Process_Main" name="${escapeXml(title)}" isExecutable="false">
    <bpmn:laneSet id="LaneSet_1">
${lanesXml}
    </bpmn:laneSet>
${nodesXml}
${edgesXml}
  </bpmn:process>
</bpmn:definitions>
`;
}

export interface GeminiBpmnPayload {
  title?: string;
  lanes: { tempId: string; name: string; role: string }[];
  nodes: {
    tempId: string;
    laneTempId: string;
    type: BpmnNodeType;
    label: string;
    description: string;
    durationMinutes: number;
    costAmount: number;
    itSystem?: string;
    riskLevel?: FlowRiskLevel;
  }[];
  edges: {
    sourceTempId: string;
    targetTempId: string;
    conditionLabel?: string;
    probabilityPct: number;
    isFallback?: boolean;
  }[];
}

export function buildFlowStateFromGeminiPayload(payload: GeminiBpmnPayload): {
  title: string;
  state: FlowState;
} {
  const lanes: FlowLane[] = (payload.lanes || []).slice(0, 8).map((l, idx) => ({
    id: `ln_ai_${idx + 1}`,
    name: l.name || `Actor ${idx + 1}`,
    role: l.role || 'Owner',
    color: LANE_COLORS[idx % LANE_COLORS.length],
    staffCount: 2,
    hourlyRate: 90,
  }));
  if (lanes.length === 0) {
    lanes.push({
      id: 'ln_ai_1',
      name: 'Operations',
      role: 'Owner',
      color: LANE_COLORS[0],
      staffCount: 2,
      hourlyRate: 90,
    });
  }
  const laneTempMap = new Map<string, string>();
  (payload.lanes || []).forEach((l, idx) => {
    if (lanes[idx]) laneTempMap.set(l.tempId, lanes[idx].id);
  });

  const nodeTempMap = new Map<string, string>();
  const rawNodes = (payload.nodes || []).slice(0, 20);
  rawNodes.forEach((n, idx) => {
    nodeTempMap.set(n.tempId, `fn_ai_${idx + 1}`);
  });

  const nodes: FlowNode[] = rawNodes.map((n, idx) => {
    const id = nodeTempMap.get(n.tempId)!;
    const isAuto =
      n.type === 'service_task' ||
      n.type === 'business_rule_task' ||
      n.type === 'start' ||
      n.type === 'end' ||
      isGatewayType(n.type);
    const dur = Math.max(0, Number(n.durationMinutes) || 0);
    return {
      id,
      laneId: laneTempMap.get(n.laneTempId) || lanes[0].id,
      type: n.type || 'user_task',
      label: n.label || `Step ${idx + 1}`,
      description: n.description || '',
      x: 36 + idx * 210,
      durationMinutes: dur,
      minDurationMinutes: Math.max(0, Math.round(dur * 0.65)),
      maxDurationMinutes: Math.max(dur, Math.round(dur * 1.6)),
      costAmount: Math.max(0, Number(n.costAmount) || 0),
      automated: isAuto,
      itSystem: n.itSystem || undefined,
      riskLevel: n.riskLevel || 'none',
    };
  });

  const edges: FlowEdge[] = (payload.edges || [])
    .map((e, idx) => {
      const sourceId = nodeTempMap.get(e.sourceTempId);
      const targetId = nodeTempMap.get(e.targetTempId);
      if (!sourceId || !targetId) return null;
      return {
        id: `fe_ai_${idx + 1}`,
        sourceId,
        targetId,
        conditionLabel: e.conditionLabel || undefined,
        probabilityPct: Math.min(100, Math.max(1, Number(e.probabilityPct) || 100)),
        isFallback: Boolean(e.isFallback),
      } as FlowEdge;
    })
    .filter((e): e is FlowEdge => Boolean(e));

  return {
    title: payload.title || 'AI Synthesized Process',
    state: {
      version: 1,
      mode: 'model',
      showMetricsOverlay: true,
      heatmapMode: 'off',
      lanes,
      nodes,
      edges,
      dmnTables: [],
      raciOverrides: {},
      monteCarloConfig: { ...DEFAULT_MONTE_CARLO_CONFIG },
      monteCarloBaseline: null,
      sopRuns: [],
      approvalState: createDefaultApprovalState(),
      snapshots: [],
      systemGlossary: [],
      miningOverlay: null,
    },
  };
}

export function syncFlowToPreviewElements(title: string, state: FlowState): ExcalidrawElement[] {
  const els: ExcalidrawElement[] = [
    createExcalidrawElement({
      id: 'flow_preview_title',
      type: 'text',
      x: 40,
      y: 20,
      width: 620,
      height: 36,
      text: `${title} · ${state.lanes.length} Lanes · ${state.nodes.length} BPMN Steps`,
      fontSize: 20,
      fontFamily: 2,
      fontWeight: 'bold',
      textAlign: 'left',
      strokeColor: '#000000',
      backgroundColor: 'transparent',
      roughness: 0,
    }),
  ];

  const laneIdxMap = new Map(state.lanes.map((l, idx) => [l.id, idx]));
  state.lanes.forEach((lane, idx) => {
    els.push(
      createExcalidrawElement({
        id: `flow_lane_${lane.id}`,
        type: 'frame',
        x: 40,
        y: 72 + idx * 104,
        width: 960,
        height: 92,
        text: lane.name,
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      })
    );
  });

  state.nodes.slice(0, 16).forEach((node) => {
    const laneIdx = laneIdxMap.get(node.laneId) ?? 0;
    const lane = state.lanes[laneIdx];
    const shapeType = isEventType(node.type)
      ? 'ellipse'
      : isGatewayType(node.type)
      ? 'diamond'
      : 'rectangle';

    els.push(
      createExcalidrawElement({
        id: `flow_node_${node.id}`,
        type: shapeType,
        x: Math.min(860, 120 + Math.round(node.x * 0.72)),
        y: 92 + laneIdx * 104,
        width: shapeType === 'rectangle' ? 132 : 64,
        height: 52,
        strokeColor: '#000000',
        backgroundColor: lane?.color || '#d8e6f8',
        fillStyle: 'solid',
        roughness: 0,
        text: node.label,
        fontSize: 11,
      })
    );
  });

  return els;
}
