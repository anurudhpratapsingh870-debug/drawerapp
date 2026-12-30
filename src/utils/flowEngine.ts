import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { computeFlowEdgeRoute, computeSugiyamaAutoArrange, type FlowNodeRect } from './flowRouting';
export {
  computeFlowEdgeRoute,
  computeSugiyamaAutoArrange,
  type ComputedFlowEdgeRoute,
  type FlowNodeRect,
} from './flowRouting';

export type FlowStudioMode = 'model' | 'lint' | 'simulate' | 'dmn' | 'raci' | 'sop';

export type BpmnNodeType =
  | 'start'
  | 'task'
  | 'user_task'
  | 'service_task'
  | 'script_task'
  | 'business_rule_task'
  | 'xor_gateway'
  | 'and_gateway'
  | 'or_gateway'
  | 'event_gateway'
  | 'timer_event'
  | 'intermediate_message'
  | 'boundary_sla_event'
  | 'call_subprocess'
  | 'end'
  | 'end_error';

export type FlowHeatmapMode = 'off' | 'latency' | 'cost' | 'sla';
export type FlowRiskLevel = 'none' | 'low' | 'medium' | 'high';
export type FlowRegulationTag = 'none' | 'SOX' | 'SOC2' | 'GDPR' | 'HIPAA' | 'ISO9001';
export type RaciRoleCode = 'R' | 'A' | 'C' | 'I' | '';
export type FlowApprovalStage = 'draft' | 'sme-review' | 'compliance-approved' | 'published';

export interface FlowPool {
  id: string;
  name: string;
}

export interface FlowLane {
  id: string;
  poolId?: string;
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

export type FlowAiExecutionMode = 'autonomous' | 'copilot' | 'human_gate';

export interface FlowAiNodeConfig {
  mode: FlowAiExecutionMode;
  model?: string;
  prompt?: string;
  tools?: string[];
  confidenceThresholdPct?: number;
  fallbackLabel?: string;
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
  aiConfig?: FlowAiNodeConfig;
  attachedToNodeId?: string;
  attachedOffsetPct?: number;
  nonInterrupting?: boolean;
  expanded?: boolean;
  childNodeIds?: string[];
}

export interface FlowEdge {
  id: string;
  sourceId: string;
  targetId: string;
  conditionLabel?: string;
  probabilityPct: number;
  isFallback?: boolean;
  edgeKind?: 'sequence' | 'message';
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
  pools?: FlowPool[];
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
  incomingEdgePair?: string;
  parallelBranch?: boolean;
}

export interface FlowSimulationResult {
  steps: SimulationStep[];
  totalDurationMinutes: number;
  totalCost: number;
  automationPct: number;
  bottleneckNodeId: string | null;
  bottleneckMinutes: number;
  completed: boolean;
  visitedEdgePairs?: string[];
}

export interface FlowComplexityMetrics {
  cyclomaticComplexity: number;
  handoffCount: number;
  stepCount: number;
  edgeCount: number;
  laneCount: number;
  poolCount: number;
  automatedCount: number;
  automatedPct: number;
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
  { type: 'script_task', name: 'Script Task', shortLabel: 'Script', defaultDuration: 2, defaultCost: 1, automated: true },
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
  { type: 'end_error', name: 'End Error', shortLabel: 'Err End', defaultDuration: 0, defaultCost: 0, automated: true },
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
    const pools: FlowPool[] = [{ id: 'pool_inc', name: 'Incident Response Operations Pool' }];
    const lanes: FlowLane[] = [
      { id: 'ln_mon', poolId: 'pool_inc', name: 'Monitoring & Alerts', role: 'SRE Automation', color: '#d8e6f8', staffCount: 4, hourlyRate: 95 },
      { id: 'ln_oncall', poolId: 'pool_inc', name: 'On-Call Engineer', role: 'Incident Commander', color: '#f3c9b6', staffCount: 2, hourlyRate: 120 },
      { id: 'ln_comms', poolId: 'pool_inc', name: 'Customer Comms', role: 'Support Lead', color: '#f4ecd6', staffCount: 2, hourlyRate: 80 },
    ];
    const nodes: FlowNode[] = [
      { id: 'fn_inc_1', laneId: 'ln_mon', type: 'start', label: 'P1 Alert Triggered', description: 'Latency or 5xx error budget burn exceeds threshold.', x: 48, durationMinutes: 1, minDurationMinutes: 1, maxDurationMinutes: 2, costAmount: 0, automated: true, itSystem: 'Datadog' },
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
      pools,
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
  const pools: FlowPool[] = [{ id: 'pool_main', name: 'Order-to-Cash Enterprise Pool' }];
  const lanes: FlowLane[] = [
    { id: 'ln_customer', poolId: 'pool_main', name: 'Customer', role: 'Account Admin', color: '#d8e6f8', staffCount: 8, hourlyRate: 0 },
    { id: 'ln_ops', poolId: 'pool_main', name: 'Onboarding Ops', role: 'Solutions Eng', color: '#c8e6cd', staffCount: 3, hourlyRate: 90 },
    { id: 'ln_risk', poolId: 'pool_main', name: 'Risk & Compliance', role: 'KYC Analyst', color: '#f3c9b6', staffCount: 2, hourlyRate: 110 },
    { id: 'ln_billing', poolId: 'pool_main', name: 'Platform Billing', role: 'Stripe / ERP', color: '#e4dcf7', staffCount: 4, hourlyRate: 65 },
  ];

  const nodes: FlowNode[] = [
    {
      id: 'fn_1',
      laneId: 'ln_customer',
      type: 'start',
      label: 'Submit Enterprise Order',
      description: 'Customer signs MSA and submits entity details + billing contact.',
      x: 36,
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
      x: 168,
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
      x: 388,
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
      x: 592,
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
      x: 824,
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
      x: 1036,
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
      x: 1244,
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
    pools,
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
  const hydratedPools: FlowPool[] =
    Array.isArray(raw.pools) && raw.pools.length > 0
      ? raw.pools
      : [{ id: 'pool_main', name: 'Enterprise Process Pool' }];
  const defaultPoolId = hydratedPools[0].id;
  const poolIdSet = new Set(hydratedPools.map((p) => p.id));
  const hydratedNodes = raw.nodes;
  const hydratedLanes = raw.lanes.map((l) => ({
    ...l,
    poolId: l.poolId && poolIdSet.has(l.poolId) ? l.poolId : defaultPoolId,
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
    pools: hydratedPools,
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

export function isTerminalEventType(type: BpmnNodeType): boolean {
  return type === 'end' || type === 'end_error';
}

export function isEventType(type: BpmnNodeType): boolean {
  return (
    type === 'start' ||
    type === 'end' ||
    type === 'end_error' ||
    type === 'timer_event' ||
    type === 'intermediate_message' ||
    type === 'boundary_sla_event'
  );
}

export function isCrossPoolEdge(
  state: Pick<FlowState, 'lanes' | 'nodes' | 'pools'>,
  edge: Pick<FlowEdge, 'sourceId' | 'targetId' | 'edgeKind'>
): boolean {
  if (edge.edgeKind === 'message') return true;
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const laneMap = new Map(state.lanes.map((l) => [l.id, l]));
  const src = nodeMap.get(edge.sourceId);
  const dst = nodeMap.get(edge.targetId);
  if (!src || !dst) return false;
  const srcPool = laneMap.get(src.laneId)?.poolId;
  const dstPool = laneMap.get(dst.laneId)?.poolId;
  return Boolean(srcPool && dstPool && srcPool !== dstPool);
}

export function moveFlowLane(state: FlowState, laneId: string, direction: -1 | 1): FlowState {
  const idx = state.lanes.findIndex((l) => l.id === laneId);
  const nextIdx = idx + direction;
  if (idx === -1 || nextIdx < 0 || nextIdx >= state.lanes.length) return state;
  const nextLanes = [...state.lanes];
  const [moved] = nextLanes.splice(idx, 1);
  nextLanes.splice(nextIdx, 0, moved);
  return { ...state, lanes: nextLanes };
}

export function deleteFlowLane(state: FlowState, laneId: string): FlowState {
  if (state.lanes.length <= 1) return state;
  const nextLanes = state.lanes.filter((l) => l.id !== laneId);
  const fallbackLaneId = nextLanes[0].id;
  return {
    ...state,
    lanes: nextLanes,
    nodes: state.nodes.map((n) => (n.laneId === laneId ? { ...n, laneId: fallbackLaneId } : n)),
  };
}

export function computeFlowComplexityMetrics(state: FlowState): FlowComplexityMetrics {
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const outCounts = new Map<string, number>();
  for (const n of state.nodes) outCounts.set(n.id, 0);

  let handoffCount = 0;
  for (const e of state.edges) {
    outCounts.set(e.sourceId, (outCounts.get(e.sourceId) || 0) + 1);
    const src = nodeMap.get(e.sourceId);
    const dst = nodeMap.get(e.targetId);
    if (src && dst && src.laneId !== dst.laneId) {
      handoffCount++;
    }
  }

  // McCabe workflow cyclomatic complexity: 1 + sum of extra outgoing decision/fork branches
  let branchSplits = 0;
  for (const count of outCounts.values()) {
    if (count > 1) branchSplits += count - 1;
  }
  const cyclomaticComplexity = state.nodes.length === 0 ? 0 : 1 + branchSplits;

  const actionable = state.nodes.filter((n) => !isEventType(n.type) && !isGatewayType(n.type));
  const automatedCount = actionable.filter(
    (n) => n.automated || n.type === 'service_task' || n.type === 'script_task' || n.type === 'business_rule_task'
  ).length;
  const automatedPct =
    actionable.length > 0 ? Math.round((automatedCount / actionable.length) * 100) : 0;

  return {
    cyclomaticComplexity,
    handoffCount,
    stepCount: state.nodes.length,
    edgeCount: state.edges.length,
    laneCount: state.lanes.length,
    poolCount: state.pools?.length || 1,
    automatedCount,
    automatedPct,
  };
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
  const endNodes = state.nodes.filter((n) => isTerminalEventType(n.type));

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

  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const boundaryChildren = new Map<string, string[]>();
  for (const n of state.nodes) {
    if (n.attachedToNodeId && nodeMap.has(n.attachedToNodeId)) {
      const list = boundaryChildren.get(n.attachedToNodeId) || [];
      list.push(n.id);
      boundaryChildren.set(n.attachedToNodeId, list);
    }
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
    for (const childId of boundaryChildren.get(cur) || []) {
      if (!reachable.has(childId)) {
        reachable.add(childId);
        queue.push(childId);
      }
    }
  }

  // Reverse BFS from all End Events to catch isolated rework cycles & dead-end subgraphs
  const canReachEnd = new Set<string>();
  const revQueue = endNodes.map((n) => n.id);
  for (const id of revQueue) canReachEnd.add(id);
  while (revQueue.length > 0) {
    const cur = revQueue.shift()!;
    for (const edge of incoming.get(cur) || []) {
      if (!canReachEnd.has(edge.sourceId)) {
        canReachEnd.add(edge.sourceId);
        revQueue.push(edge.sourceId);
      }
    }
  }

  // Detect directed cycle membership & whether a trapped cycle involves parallel/inclusive gateways
  const inCycle = new Set<string>();
  const cycleInvolvesParallel = new Set<string>();
  for (const startNode of state.nodes) {
    const visited = new Set<string>();
    const bfs: string[] = (outgoing.get(startNode.id) || []).map((e) => e.targetId);
    let touchesSelf = false;
    while (bfs.length > 0) {
      const cur = bfs.shift()!;
      if (cur === startNode.id) {
        touchesSelf = true;
      }
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const e of outgoing.get(cur) || []) {
        bfs.push(e.targetId);
      }
    }
    if (touchesSelf) {
      inCycle.add(startNode.id);
      if (
        Array.from(visited).some((id) => {
          const t = nodeMap.get(id)?.type;
          return t === 'and_gateway' || t === 'or_gateway';
        })
      ) {
        cycleInvolvesParallel.add(startNode.id);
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

    const isDockedBoundaryMarker = Boolean(
      node.type === 'boundary_sla_event' &&
        node.attachedToNodeId &&
        nodeMap.has(node.attachedToNodeId) &&
        outs.length === 0
    );

    if (!isTerminalEventType(node.type) && !isDockedBoundaryMarker && outs.length === 0) {
      issues.push({
        id: `lint_deadend_${node.id}`,
        severity: 'error',
        code: 'DEAD_END',
        nodeId: node.id,
        message: `"${node.label}" has no outgoing path to an End Event.`,
        fixHint: 'Wire this step to the next task or an End Event.',
      });
    } else if (
      !isTerminalEventType(node.type) &&
      outs.length > 0 &&
      !canReachEnd.has(node.id) &&
      (endNodes.length > 0 || inCycle.has(node.id))
    ) {
      const isInfinite = endNodes.length === 0 || cycleInvolvesParallel.has(node.id);
      issues.push({
        id: `lint_cycle_${node.id}`,
        severity: 'error',
        code: isInfinite ? 'INFINITE_CYCLE_NO_END' : 'ISOLATED_CYCLE',
        nodeId: node.id,
        message: isInfinite
          ? `"${node.label}" is caught in an infinite/deadlock cycle with no reachable End Event.`
          : `"${node.label}" is trapped in a cycle or branch with no path to an End Event.`,
        fixHint: 'Add an exit sequence flow leading toward an End Event.',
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

function normalizeGatewayBranchWeights(outs: FlowEdge[]): void {
  if (outs.length === 0) return;
  if (outs.length === 1) {
    outs[0].probabilityPct = 100;
    return;
  }
  const raw = outs.map((e) => (Number.isFinite(e.probabilityPct) && e.probabilityPct > 0 ? e.probabilityPct : 0));
  const rawSum = raw.reduce((s, v) => s + v, 0);
  if (rawSum <= 0) {
    const base = Math.floor(100 / outs.length);
    outs.forEach((e, idx) => {
      e.probabilityPct = idx === outs.length - 1 ? 100 - base * (outs.length - 1) : base;
    });
    return;
  }

  const scaled = raw.map((v) => Math.max(1, Math.round((v / rawSum) * 100)));
  let diff = 100 - scaled.reduce((s, v) => s + v, 0);
  if (diff !== 0) {
    // Adjust the largest branch (or first eligible branch) so integer sum equals 100 strictly
    let bestIdx = 0;
    for (let i = 1; i < scaled.length; i++) {
      if (scaled[i] > scaled[bestIdx]) bestIdx = i;
    }
    scaled[bestIdx] = Math.max(1, scaled[bestIdx] + diff);
    // Final safety pass in case clamping left a delta
    diff = 100 - scaled.reduce((s, v) => s + v, 0);
    if (diff !== 0) {
      for (let i = 0; i < scaled.length && diff !== 0; i++) {
        const nextVal = scaled[i] + diff;
        if (nextVal >= 1) {
          scaled[i] = nextVal;
          diff = 0;
        }
      }
    }
  }
  outs.forEach((e, idx) => {
    e.probabilityPct = scaled[idx];
  });
}

export function autoFixFlowLintIssues(state: FlowState): { state: FlowState; fixedCount: number } {
  const beforeLint = lintFlowProcess(state);
  let mutations = 0;
  let nextEdges = state.edges.map((e) => ({ ...e }));
  const nextNodes = state.nodes.map((n) => ({ ...n }));
  let nextDmnTables = (state.dmnTables || []).map((t) => ({ ...t }));
  const firstLaneId = state.lanes[0]?.id || 'ln_default';
  const uidBase = Date.now().toString(36);
  let seq = 0;
  const nextEdgeId = (prefix: string) => `${prefix}_${uidBase}_${++seq}`;

  // 0. Repair unowned nodes
  const laneSet = new Set(state.lanes.map((l) => l.id));
  for (const node of nextNodes) {
    if (!laneSet.has(node.laneId)) {
      node.laneId = firstLaneId;
      mutations++;
    }
  }

  // 1. Ensure a Start Event exists (MISSING_START)
  if (!nextNodes.some((n) => n.type === 'start')) {
    const minX = nextNodes.reduce((m, n) => Math.min(m, n.x), 180);
    const startId = `fn_fix_start_${uidBase}`;
    const inDeg = new Map<string, number>();
    nextNodes.forEach((n) => inDeg.set(n.id, 0));
    nextEdges.forEach((e) => inDeg.set(e.targetId, (inDeg.get(e.targetId) || 0) + 1));
    const entryCandidate =
      [...nextNodes]
        .filter((n) => !isTerminalEventType(n.type))
        .sort((a, b) => (inDeg.get(a.id) || 0) - (inDeg.get(b.id) || 0) || a.x - b.x)[0] ||
      nextNodes[0];
    nextNodes.unshift({
      id: startId,
      laneId: entryCandidate?.laneId || firstLaneId,
      type: 'start',
      label: 'Process Start',
      description: 'Auto-created BPMN Start Event.',
      x: Math.max(36, minX - 180),
      durationMinutes: 0,
      costAmount: 0,
      automated: true,
    });
    if (entryCandidate) {
      nextEdges.push({
        id: nextEdgeId('fe_fix_start'),
        sourceId: startId,
        targetId: entryCandidate.id,
        probabilityPct: 100,
      });
    }
    mutations++;
  }

  // 2. Ensure an End Event exists (MISSING_END)
  let endNode =
    nextNodes.find((n) => n.type === 'end') ||
    nextNodes.find((n) => isTerminalEventType(n.type));
  if (!endNode) {
    const maxX = nextNodes.reduce((m, n) => Math.max(m, n.x), 300);
    const endId = `fn_fix_end_${uidBase}`;
    endNode = {
      id: endId,
      laneId: firstLaneId,
      type: 'end',
      label: 'Process Complete',
      description: 'Auto-created BPMN End Event.',
      x: maxX + 210,
      durationMinutes: 0,
      costAmount: 0,
      automated: true,
    };
    nextNodes.push(endNode);
    mutations++;
  }

  // 3. Connect all ORPHAN_NODE components from reachable upstream nodes
  const computeReachableSet = () => {
    const starts = nextNodes.filter((n) => n.type === 'start');
    const r = new Set<string>(starts.map((n) => n.id));
    const q = [...r];
    const nodeIds = new Set(nextNodes.map((n) => n.id));
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const e of nextEdges) {
        if (e.sourceId === cur && !r.has(e.targetId) && nodeIds.has(e.targetId)) {
          r.add(e.targetId);
          q.push(e.targetId);
        }
      }
      for (const n of nextNodes) {
        if (n.attachedToNodeId === cur && !r.has(n.id)) {
          r.add(n.id);
          q.push(n.id);
        }
      }
    }
    return r;
  };

  for (let pass = 0; pass < nextNodes.length + 2; pass++) {
    const reachable = computeReachableSet();
    const orphans = nextNodes.filter((n) => !reachable.has(n.id));
    if (orphans.length === 0) break;

    const inDegOrphan = new Map<string, number>();
    orphans.forEach((n) => inDegOrphan.set(n.id, 0));
    for (const e of nextEdges) {
      if (inDegOrphan.has(e.targetId)) {
        inDegOrphan.set(e.targetId, (inDegOrphan.get(e.targetId) || 0) + 1);
      }
    }
    const targetOrphan = [...orphans].sort(
      (a, b) => (inDegOrphan.get(a.id) || 0) - (inDegOrphan.get(b.id) || 0) || a.x - b.x
    )[0];

    const reachableNonTerminal = nextNodes.filter(
      (n) => reachable.has(n.id) && !isTerminalEventType(n.type)
    );
    const upstreamCandidates = reachableNonTerminal.sort((a, b) => {
      const aBefore = a.x <= targetOrphan.x ? 0 : 1;
      const bBefore = b.x <= targetOrphan.x ? 0 : 1;
      if (aBefore !== bBefore) return aBefore - bBefore;
      return Math.abs(targetOrphan.x - a.x) - Math.abs(targetOrphan.x - b.x);
    });
    const upstream = upstreamCandidates[0] || nextNodes.find((n) => n.type === 'start');
    if (!upstream) break;

    // If upstream is a non-gateway whose sole outgoing edge goes straight to End, splice orphan inline
    const upstreamOuts = nextEdges.filter((e) => e.sourceId === upstream.id);
    if (
      !isGatewayType(upstream.type) &&
      upstreamOuts.length === 1 &&
      upstreamOuts[0].targetId === endNode.id &&
      !isTerminalEventType(targetOrphan.type)
    ) {
      upstreamOuts[0].targetId = targetOrphan.id;
    } else if (!nextEdges.some((e) => e.sourceId === upstream.id && e.targetId === targetOrphan.id)) {
      nextEdges.push({
        id: nextEdgeId('fe_fix_orphan'),
        sourceId: upstream.id,
        targetId: targetOrphan.id,
        probabilityPct: isGatewayType(upstream.type) ? 20 : 100,
      });
    }
    mutations++;
  }

  // 4. Wire dead-end nodes with zero outgoing edges to End Event
  for (const node of nextNodes) {
    if (isTerminalEventType(node.type)) continue;
    if (node.type === 'boundary_sla_event' && node.attachedToNodeId) continue;
    const hasOut = nextEdges.some((e) => e.sourceId === node.id);
    if (!hasOut) {
      nextEdges.push({
        id: nextEdgeId(`fe_fix_${node.id}`),
        sourceId: node.id,
        targetId: endNode.id,
        probabilityPct: 100,
      });
      mutations++;
    }
  }

  // 5. Break isolated / infinite cycles (nodes with outgoing edges that cannot reach any End Event)
  for (let pass = 0; pass < 8; pass++) {
    const tempReport = lintFlowProcess({ ...state, nodes: nextNodes, edges: nextEdges });
    const cycleIssues = tempReport.issues.filter(
      (i) => (i.code === 'ISOLATED_CYCLE' || i.code === 'INFINITE_CYCLE_NO_END') && i.nodeId
    );
    if (cycleIssues.length === 0) break;

    const cycleIds = new Set(cycleIssues.map((i) => i.nodeId!));
    const candidates = nextNodes
      .filter((n) => cycleIds.has(n.id))
      .sort((a, b) => {
        const gwScoreA = isGatewayType(a.type) ? 1 : 0;
        const gwScoreB = isGatewayType(b.type) ? 1 : 0;
        if (gwScoreA !== gwScoreB) return gwScoreB - gwScoreA;
        return b.x - a.x;
      });
    const exitNode = candidates.find(
      (c) => !nextEdges.some((e) => e.sourceId === c.id && e.targetId === endNode!.id)
    );
    if (!exitNode) break;
    nextEdges.push({
      id: nextEdgeId(`fe_fix_cycle_${exitNode.id}`),
      sourceId: exitNode.id,
      targetId: endNode.id,
      conditionLabel: 'Exit to End',
      probabilityPct: 50,
    });
    mutations++;
  }

  // 6. Link missing DMN table on Business Rule Tasks
  for (const node of nextNodes) {
    if (node.type === 'business_rule_task' && !node.dmnTableId) {
      if (nextDmnTables.length === 0) {
        nextDmnTables = createDefaultDmnTables();
      }
      node.dmnTableId = nextDmnTables[0].id;
      mutations++;
    }
  }

  // 7. Normalize gateway branch weights & fallback flags AFTER any edge additions
  for (const node of nextNodes) {
    if (node.type !== 'xor_gateway' && node.type !== 'event_gateway') continue;
    const outs = nextEdges.filter((e) => e.sourceId === node.id);
    if (outs.length >= 2) {
      const sum = outs.reduce((s, e) => s + e.probabilityPct, 0);
      if (Math.abs(sum - 100) > 0.5) {
        normalizeGatewayBranchWeights(outs);
        mutations++;
      }
      if (node.type === 'xor_gateway' && !outs.some((e) => e.isFallback)) {
        outs[outs.length - 1].isFallback = true;
        mutations++;
      }
    }
  }

  const nextState: FlowState = {
    ...state,
    nodes: nextNodes,
    edges: nextEdges,
    dmnTables: nextDmnTables,
  };
  const afterLint = lintFlowProcess(nextState);
  const resolvedIssues = Math.max(0, beforeLint.issues.length - afterLint.issues.length);

  return {
    state: nextState,
    fixedCount: resolvedIssues > 0 ? resolvedIssues : mutations,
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
      visitedEdgePairs: [],
    };
  }

  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const laneMap = new Map(state.lanes.map((l) => [l.id, l]));
  const steps: SimulationStep[] = [];
  const visited = new Set<string>();
  const visitedEdgePairs: string[] = [];

  // Queue-based execution supporting AND parallel fan-out + single-cursor XOR/sequence paths
  interface TokenFrame {
    nodeId: string;
    incomingEdgeLabel?: string;
    incomingEdgePair?: string;
    parallelBranch?: boolean;
  }

  const queue: TokenFrame[] = [{ nodeId: startNode.id }];
  let cumulativeMinutes = 0;
  let cumulativeCost = 0;
  let completed = false;

  while (queue.length > 0 && steps.length < 48) {
    const frame = queue.shift()!;
    const current = nodeMap.get(frame.nodeId);
    if (!current || visited.has(current.id)) continue;

    visited.add(current.id);
    if (frame.incomingEdgePair) {
      visitedEdgePairs.push(frame.incomingEdgePair);
    }

    // For parallel branch tasks, accumulate cost; for sequential steps accumulate elapsed time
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
          current.type === 'script_task' ||
          current.type === 'business_rule_task'
      ),
      edgeLabel: frame.incomingEdgeLabel,
      incomingEdgePair: frame.incomingEdgePair,
      parallelBranch: frame.parallelBranch,
    });

    if (isTerminalEventType(current.type)) {
      completed = true;
      continue;
    }

    const outs = state.edges.filter((e) => e.sourceId === current.id);
    if (outs.length === 0) continue;

    if (current.type === 'and_gateway' && outs.length > 1) {
      // Fork across ALL parallel branches
      for (const branch of outs) {
        const pair = `${current.id}->${branch.targetId}`;
        if (!visited.has(branch.targetId)) {
          queue.push({
            nodeId: branch.targetId,
            incomingEdgeLabel: branch.conditionLabel || 'Parallel',
            incomingEdgePair: pair,
            parallelBranch: true,
          });
        }
      }
      continue;
    }

    let chosenEdge: FlowEdge = outs[0];
    const overrideEdgeId = gatewayBranchChoices[current.id];
    if (overrideEdgeId) {
      const match = outs.find((e) => e.id === overrideEdgeId);
      if (match) chosenEdge = match;
    } else if (outs.length > 1) {
      chosenEdge = [...outs].sort((a, b) => b.probabilityPct - a.probabilityPct)[0];
    }

    queue.unshift({
      nodeId: chosenEdge.targetId,
      incomingEdgeLabel: chosenEdge.conditionLabel,
      incomingEdgePair: `${current.id}->${chosenEdge.targetId}`,
      parallelBranch: frame.parallelBranch,
    });
  }

  const actionableSteps = steps.filter((s) => !isEventType(s.nodeType) && !isGatewayType(s.nodeType));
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
    visitedEdgePairs,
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
    if (node.automated || node.type === 'service_task' || node.type === 'script_task' || node.type === 'business_rule_task') continue;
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
    const visited = new Set<string>();
    const branchQueue: string[] = [startNode.id];
    let trialTouch = 0;
    let trialWait = 0;
    let trialCost = 0;
    let hops = 0;

    while (branchQueue.length > 0 && hops < 40) {
      const curId = branchQueue.shift()!;
      const cur = nodeMap.get(curId);
      if (!cur || visited.has(cur.id)) continue;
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
        cur.automated ||
          cur.type === 'service_task' ||
          cur.type === 'script_task' ||
          cur.type === 'business_rule_task'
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

      if (isTerminalEventType(cur.type)) continue;
      const outs = outgoingMap.get(cur.id) || [];
      if (outs.length === 0) continue;

      if (cur.type === 'and_gateway' && outs.length > 1) {
        for (const edge of outs) {
          if (!visited.has(edge.targetId)) branchQueue.push(edge.targetId);
        }
        continue;
      }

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
      branchQueue.unshift(chosen.targetId);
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
    if (!isEventType(node.type)) {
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

function mapBpmnTagToNodeType(tagLocal: string, innerXml = ''): BpmnNodeType | null {
  const t = tagLocal.toLowerCase();
  const innerLower = innerXml.toLowerCase();
  if (t === 'startevent') return 'start';
  if (t === 'endevent') {
    if (innerLower.includes('erroreventdefinition')) return 'end_error';
    return 'end';
  }
  if (t === 'usertask') return 'user_task';
  if (t === 'servicetask') return 'service_task';
  if (t === 'scripttask') return 'script_task';
  if (t === 'businessruletask') return 'business_rule_task';
  if (t === 'callactivity' || t === 'subprocess') return 'call_subprocess';
  if (t === 'exclusivegateway') return 'xor_gateway';
  if (t === 'parallelgateway') return 'and_gateway';
  if (t === 'inclusivegateway') return 'or_gateway';
  if (t === 'eventbasedgateway') return 'event_gateway';
  if (t === 'boundaryevent') return 'boundary_sla_event';
  if (t === 'intermediatecatchevent' || t === 'intermediatethrowevent') {
    if (innerLower.includes('timereventdefinition')) return 'timer_event';
    return 'intermediate_message';
  }
  if (t === 'task' || t === 'manualtask') return 'task';
  return null;
}

export function importBpmnXmlToFlowState(xmlString: string): {
  title: string;
  state: FlowState;
} {
  const processMatch = xmlString.match(/<(?:[a-zA-Z0-9_-]+:)?process\b([^>]*)>/i);
  const processAttrs = processMatch ? parseXmlAttributes(processMatch[1]) : {};
  const participantMatches = Array.from(
    xmlString.matchAll(/<(?:[a-zA-Z0-9_-]+:)?participant\b([^>]*?)\/?\s*>/gi)
  );
  const pools: FlowPool[] = participantMatches.map((pm, idx) => {
    const attrs = parseXmlAttributes(pm[1]);
    return {
      id: attrs.id || `pool_${idx + 1}`,
      name: attrs.name || processAttrs.name || 'Imported Process Pool',
    };
  });
  if (pools.length === 0) {
    pools.push({ id: 'pool_main', name: processAttrs.name || 'Imported Process Pool' });
  }
  const title = processAttrs.name || pools[0].name || 'Imported BPMN Process';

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
      poolId: attrs['calque:poolId'] || pools[0].id,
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
      poolId: pools[0].id,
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
    /<(?:[a-zA-Z0-9_-]+:)?(startEvent|endEvent|userTask|serviceTask|businessRuleTask|callActivity|subProcess|exclusiveGateway|parallelGateway|inclusiveGateway|eventBasedGateway|boundaryEvent|intermediateCatchEvent|intermediateThrowEvent|task|manualTask|scriptTask|sequenceFlow|messageFlow)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?\1>)/gi;

  let m: RegExpExecArray | null;
  const laneCounts = new Map<string, number>();
  while ((m = tagRegex.exec(xmlString)) !== null) {
    const localTag = m[1];
    const attrs = parseXmlAttributes(m[2]);
    const innerXml = m[3] || '';

    if (localTag.toLowerCase() === 'sequenceflow' || localTag.toLowerCase() === 'messageflow') {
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
          edgeKind: localTag.toLowerCase() === 'messageflow' ? 'message' : 'sequence',
        });
      }
      continue;
    }

    const mappedType = mapBpmnTagToNodeType(localTag, innerXml);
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
    const attachedPctRaw = Number(meta.attachedOffsetPct);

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
      attachedToNodeId: attrs.attachedToRef || meta.attachedToNodeId || undefined,
      attachedOffsetPct: Number.isFinite(attachedPctRaw) ? attachedPctRaw : undefined,
      nonInterrupting:
        attrs.cancelActivity === 'false' || meta.nonInterrupting === 'true'
          ? true
          : attrs.cancelActivity === 'true'
          ? false
          : undefined,
      expanded: meta.expanded === 'true' ? true : undefined,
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
        n.x = 36 + d * 256;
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
      pools,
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

  // Resolve named fields before loose legacy matches such as "case owner" or "actor".
  // A named activity can be at index zero, even though its positional default is one.
  const headers = parseCsvLine(rows[0]).map((h) => h.toLowerCase());
  const normalized = headers.map((h) => h.replace(/[\s_-]+/g, ''));
  const column = (names: string[], legacy: RegExp, fallback = -1) => {
    for (const name of names) {
      const index = normalized.indexOf(name);
      if (index !== -1) return index;
    }
    return Math.max(fallback, headers.findIndex((h) => legacy.test(h)));
  };
  const caseIdx = column(['caseid', 'case'], /case/, 0);
  const actIdx = column(['activity', 'activityname', 'step', 'action'], /act|step/, 1);
  const tsIdx = column(['timestamp'], /time|date|start/);
  const durIdx = column(['durationmin', 'durationminutes', 'duration', 'minutes'], /dur|min/);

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
    if (type === 'end' || type === 'end_error') return 'bpmn:endEvent';
    if (type === 'user_task') return 'bpmn:userTask';
    if (type === 'service_task') return 'bpmn:serviceTask';
    if (type === 'script_task') return 'bpmn:scriptTask';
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

  const pools: FlowPool[] =
    state.pools && state.pools.length > 0
      ? state.pools
      : [{ id: 'pool_main', name: title || 'Process Pool' }];

  const laneH = 148;
  const maxRightX = Math.max(
    1100,
    state.nodes.reduce((m, n) => Math.max(m, n.x + 260), 1100)
  );
  const laneIndexMap = new Map(state.lanes.map((l, idx) => [l.id, idx]));
  const lanePoolMap = new Map(state.lanes.map((l) => [l.id, l.poolId || pools[0].id]));
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));

  const findAttachedTaskId = (boundaryNode: FlowNode): string => {
    if (boundaryNode.attachedToNodeId && nodeMap.has(boundaryNode.attachedToNodeId)) {
      return boundaryNode.attachedToNodeId;
    }
    const candidates = state.nodes.filter(
      (n) => n.id !== boundaryNode.id && !isEventType(n.type) && !isGatewayType(n.type)
    );
    const sameLane = candidates.filter((n) => n.laneId === boundaryNode.laneId);
    const poolList = sameLane.length > 0 ? sameLane : candidates;
    if (poolList.length === 0) return state.nodes[0]?.id || boundaryNode.id;
    return [...poolList].sort(
      (a, b) => Math.abs(a.x - boundaryNode.x) - Math.abs(b.x - boundaryNode.x)
    )[0].id;
  };

  const nodeBoundsMap = new Map<string, FlowNodeRect>();
  for (const n of state.nodes) {
    if (n.attachedToNodeId && nodeMap.has(n.attachedToNodeId)) continue;
    const laneIdx = laneIndexMap.get(n.laneId) ?? 0;
    const isCircle = isEventType(n.type);
    const isDiamond = isGatewayType(n.type);
    const w = isCircle ? 40 : isDiamond ? 64 : n.expanded ? 248 : 186;
    const h = isCircle ? 40 : isDiamond ? 64 : n.expanded ? 104 : 78;
    const x = 140 + Math.round(n.x);
    const y = 60 + laneIdx * laneH + Math.round((laneH - h) / 2);
    nodeBoundsMap.set(n.id, {
      id: n.id,
      x,
      y,
      w,
      h,
      shape: isCircle ? 'circle' : isDiamond ? 'diamond' : 'rect',
    });
  }
  for (const n of state.nodes) {
    if (!n.attachedToNodeId || !nodeMap.has(n.attachedToNodeId)) continue;
    const hostRect = nodeBoundsMap.get(n.attachedToNodeId);
    if (hostRect) {
      const pct = n.attachedOffsetPct ?? 0.78;
      nodeBoundsMap.set(n.id, {
        id: n.id,
        x: Math.round(hostRect.x + hostRect.w * pct - 17),
        y: Math.round(hostRect.y + hostRect.h - 17),
        w: 34,
        h: 34,
        shape: 'circle',
      });
    }
  }

  const renderNodeXml = (n: FlowNode) => {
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
      n.attachedToNodeId ? `attachedToNodeId="${escapeXml(n.attachedToNodeId)}"` : '',
      n.attachedOffsetPct !== undefined ? `attachedOffsetPct="${n.attachedOffsetPct}"` : '',
      n.nonInterrupting ? `nonInterrupting="true"` : '',
      n.expanded ? `expanded="true"` : '',
      n.webhookConfig?.url ? `webhookUrl="${escapeXml(n.webhookConfig.url)}"` : '',
      n.webhookConfig?.method ? `method="${escapeXml(n.webhookConfig.method)}"` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const isBoundary = n.type === 'boundary_sla_event' || Boolean(n.attachedToNodeId);
    const attachedAttr = isBoundary
      ? ` attachedToRef="${escapeXml(findAttachedTaskId(n))}" cancelActivity="${
          n.nonInterrupting === false ? 'true' : 'false'
        }"`
      : '';
    const eventDefXml =
      n.type === 'timer_event' || n.type === 'boundary_sla_event'
        ? `\n      <bpmn:timerEventDefinition id="TimerDef_${escapeXml(n.id)}" />`
        : n.type === 'intermediate_message'
        ? `\n      <bpmn:messageEventDefinition id="MsgDef_${escapeXml(n.id)}" />`
        : n.type === 'end_error'
        ? `\n      <bpmn:errorEventDefinition id="ErrDef_${escapeXml(n.id)}" />`
        : '';

    return `    <${tag} id="${escapeXml(n.id)}" name="${escapeXml(n.label)}"${attachedAttr}>
      <bpmn:extensionElements>
        <calque:meta ${attrs} />
      </bpmn:extensionElements>${eventDefXml}
    </${tag}>`;
  };

  const messageFlows = state.edges.filter((e) => isCrossPoolEdge(state, e));
  const sequenceFlows = state.edges.filter((e) => !isCrossPoolEdge(state, e));

  const messageFlowsXml = messageFlows
    .map(
      (e) =>
        `    <bpmn:messageFlow id="${escapeXml(e.id)}" sourceRef="${escapeXml(e.sourceId)}" targetRef="${escapeXml(e.targetId)}"${
          e.conditionLabel ? ` name="${escapeXml(e.conditionLabel)}"` : ''
        } calque:probability="${e.probabilityPct}" />`
    )
    .join('\n');

  const processBlocksXml = pools
    .map((pool, poolIdx) => {
      const processId = pools.length === 1 && poolIdx === 0 ? 'Process_Main' : `Process_${pool.id}`;
      const poolLanes =
        pools.length === 1
          ? state.lanes
          : state.lanes.filter((l) => (l.poolId || pools[0].id) === pool.id);
      const poolLaneIds = new Set(poolLanes.map((l) => l.id));
      const poolNodes =
        pools.length === 1
          ? state.nodes
          : state.nodes.filter((n) => poolLaneIds.has(n.laneId));
      const poolNodeIds = new Set(poolNodes.map((n) => n.id));
      const poolSeqEdges =
        pools.length === 1
          ? sequenceFlows
          : sequenceFlows.filter((e) => poolNodeIds.has(e.sourceId) && poolNodeIds.has(e.targetId));

      const lanesXml = poolLanes
        .map((lane) => {
          const refs = poolNodes
            .filter((n) => n.laneId === lane.id)
            .map((n) => `        <bpmn:flowNodeRef>${escapeXml(n.id)}</bpmn:flowNodeRef>`)
            .join('\n');
          return `      <bpmn:lane id="${escapeXml(lane.id)}" name="${escapeXml(lane.name)}"${
            lane.poolId ? ` calque:poolId="${escapeXml(lane.poolId)}"` : ''
          } calque:role="${escapeXml(lane.role)}" calque:staffCount="${lane.staffCount ?? 2}" calque:hourlyRate="${lane.hourlyRate ?? 85}">\n${refs}\n      </bpmn:lane>`;
        })
        .join('\n');

      const nodesXml = poolNodes.map(renderNodeXml).join('\n');
      const edgesXml = poolSeqEdges
        .map(
          (e) =>
            `    <bpmn:sequenceFlow id="${escapeXml(e.id)}" sourceRef="${escapeXml(e.sourceId)}" targetRef="${escapeXml(e.targetId)}"${
              e.conditionLabel ? ` name="${escapeXml(e.conditionLabel)}"` : ''
            } calque:probability="${e.probabilityPct}"${e.isFallback ? ' calque:fallback="true"' : ''} />`
        )
        .join('\n');

      return `  <bpmn:process id="${escapeXml(processId)}" name="${escapeXml(
        pools.length === 1 ? title : pool.name
      )}" isExecutable="false">
    <bpmn:laneSet id="LaneSet_${escapeXml(pool.id)}">
${lanesXml}
    </bpmn:laneSet>
${nodesXml}
${edgesXml}
  </bpmn:process>`;
    })
    .join('\n');

  const participantsXml = pools
    .map((pool, idx) => {
      const processId = pools.length === 1 && idx === 0 ? 'Process_Main' : `Process_${pool.id}`;
      return `    <bpmn:participant id="${escapeXml(pool.id)}" name="${escapeXml(pool.name)}" processRef="${escapeXml(processId)}" />`;
    })
    .join('\n');

  const poolShapesXml = pools
    .map((pool, idx) => {
      const poolLaneIndices = state.lanes
        .map((l, lIdx) => ((lanePoolMap.get(l.id) || pools[0].id) === pool.id ? lIdx : -1))
        .filter((i) => i >= 0);
      const firstIdx = poolLaneIndices.length > 0 ? poolLaneIndices[0] : idx;
      const count = Math.max(1, poolLaneIndices.length);
      return `      <bpmndi:BPMNShape id="Shape_${escapeXml(pool.id)}" bpmnElement="${escapeXml(pool.id)}" isHorizontal="true">
        <dc:Bounds x="40" y="${60 + firstIdx * laneH}" width="${maxRightX}" height="${count * laneH}" />
      </bpmndi:BPMNShape>`;
    })
    .join('\n');

  const laneShapesXml = state.lanes
    .map(
      (lane, idx) => `      <bpmndi:BPMNShape id="Shape_${escapeXml(lane.id)}" bpmnElement="${escapeXml(lane.id)}" isHorizontal="true">
        <dc:Bounds x="70" y="${60 + idx * laneH}" width="${maxRightX - 30}" height="${laneH}" />
      </bpmndi:BPMNShape>`
    )
    .join('\n');

  const nodeShapesXml = state.nodes
    .map((n) => {
      const b = nodeBoundsMap.get(n.id)!;
      const gwAttr = isGatewayType(n.type) ? ' isMarkerVisible="true"' : '';
      return `      <bpmndi:BPMNShape id="Shape_${escapeXml(n.id)}" bpmnElement="${escapeXml(n.id)}"${gwAttr}>
        <dc:Bounds x="${Math.round(b.x)}" y="${Math.round(b.y)}" width="${b.w}" height="${b.h}" />
      </bpmndi:BPMNShape>`;
    })
    .join('\n');

  const allRects = Array.from(nodeBoundsMap.values());
  const edgeShapesXml = state.edges
    .map((e) => {
      const src = nodeBoundsMap.get(e.sourceId);
      const dst = nodeBoundsMap.get(e.targetId);
      if (!src || !dst) return '';
      const route = computeFlowEdgeRoute(src, dst, allRects, {
        isCrossPool: isCrossPoolEdge(state, e),
      });
      const waypointsXml = route.points
        .map((pt) => `        <di:waypoint x="${Math.round(pt.x)}" y="${Math.round(pt.y)}" />`)
        .join('\n');
      return `      <bpmndi:BPMNEdge id="Edge_${escapeXml(e.id)}" bpmnElement="${escapeXml(e.id)}">\n${waypointsXml}\n      </bpmndi:BPMNEdge>`;
    })
    .filter(Boolean)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:calque="https://calque.design/schema/1.0" id="Defs_CalqueFlow" targetNamespace="https://calque.design/bpmn">
  <bpmn:collaboration id="Collaboration_1">
${participantsXml}${messageFlowsXml ? `\n${messageFlowsXml}` : ''}
  </bpmn:collaboration>
${processBlocksXml}
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">
${poolShapesXml}
${laneShapesXml}
${nodeShapesXml}
${edgeShapesXml}
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>
`;
}

export function exportFlowToSvg(title: string, state: FlowState): string {
  const laneH = 148;
  const headerW = 190;
  const topPad = 56;
  const maxX = Math.max(1220, state.nodes.reduce((m, n) => Math.max(m, n.x + 280), 980));
  const totalW = headerW + maxX + 40;
  const totalH = topPad + Math.max(1, state.lanes.length) * laneH + 44;

  const laneIdxMap = new Map(state.lanes.map((l, idx) => [l.id, idx]));
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const rectMap = new Map<string, FlowNodeRect>();

  for (const n of state.nodes) {
    if (n.attachedToNodeId && nodeMap.has(n.attachedToNodeId)) continue;
    const laneIdx = laneIdxMap.get(n.laneId) ?? 0;
    const isCircle = isEventType(n.type);
    const isDiamond = isGatewayType(n.type);
    const w = isCircle ? 40 : isDiamond ? 120 : n.expanded ? 248 : 186;
    const h = isCircle ? 40 : isDiamond ? 76 : n.expanded ? 104 : 78;
    const x = headerW + Math.round(n.x);
    const y = topPad + laneIdx * laneH + Math.round((laneH - h) / 2);
    rectMap.set(n.id, {
      id: n.id,
      x,
      y,
      w,
      h,
      shape: isCircle ? 'circle' : isDiamond ? 'diamond' : 'rect',
    });
  }
  for (const n of state.nodes) {
    if (!n.attachedToNodeId || !nodeMap.has(n.attachedToNodeId)) continue;
    const hostRect = rectMap.get(n.attachedToNodeId);
    if (hostRect) {
      const pct = n.attachedOffsetPct ?? 0.78;
      rectMap.set(n.id, {
        id: n.id,
        x: Math.round(hostRect.x + hostRect.w * pct - 17),
        y: Math.round(hostRect.y + hostRect.h - 17),
        w: 34,
        h: 34,
        shape: 'circle',
      });
    }
  }

  const allRects = Array.from(rectMap.values());
  const lanesSvg = state.lanes
    .map((lane, idx) => {
      const y = topPad + idx * laneH;
      return `  <g>
    <rect x="20" y="${y}" width="${totalW - 40}" height="${laneH}" rx="8" fill="#ffffff" stroke="#e2e2df" stroke-width="1" />
    <rect x="20" y="${y}" width="${headerW - 20}" height="${laneH}" rx="8" fill="${escapeXml(lane.color || '#d8e6f8')}" opacity="0.45" />
    <text x="36" y="${y + 44}" font-family="Inter,system-ui,sans-serif" font-size="13" font-weight="700" fill="#18181b">${escapeXml(lane.name)}</text>
    <text x="36" y="${y + 64}" font-family="Inter,system-ui,sans-serif" font-size="11" fill="#52525b">${escapeXml(lane.role)}</text>
  </g>`;
    })
    .join('\n');

  const edgesSvg = state.edges
    .map((e) => {
      const src = rectMap.get(e.sourceId);
      const dst = rectMap.get(e.targetId);
      if (!src || !dst) return '';
      const isMsg = isCrossPoolEdge(state, e);
      const route = computeFlowEdgeRoute(src, dst, allRects, { isCrossPool: isMsg });
      const stroke = isMsg ? '#0f766e' : e.isFallback ? '#64748b' : '#334155';
      const dash = isMsg ? ' stroke-dasharray="6 4"' : e.isFallback ? ' stroke-dasharray="4 3"' : '';
      const markerEnd = isMsg ? 'url(#arrow-msg)' : 'url(#arrow-seq)';
      const markerStart = isMsg ? ' marker-start="url(#dot-msg)"' : '';
      const pill = e.conditionLabel
        ? `<g transform="translate(${route.labelX},${route.labelY})">
            <rect x="-54" y="-11" width="108" height="22" rx="11" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />
            <text x="0" y="3" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="600" fill="#1e293b">${escapeXml(e.conditionLabel)}</text>
          </g>`
        : '';
      return `  <g>
    <path d="${route.pathD}" fill="none" stroke="${stroke}" stroke-width="1.75"${dash}${markerStart} marker-end="${markerEnd}" />
    ${pill}
  </g>`;
    })
    .filter(Boolean)
    .join('\n');

  const nodesSvg = state.nodes
    .map((n) => {
      const r = rectMap.get(n.id);
      if (!r) return '';
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      if (isEventType(n.type)) {
        const radius = r.w / 2;
        const isEnd = isTerminalEventType(n.type);
        const isStart = n.type === 'start';
        const isBoundary = n.type === 'boundary_sla_event';
        const strokeColor = isEnd ? '#dc2626' : isStart ? '#059669' : '#d97706';
        const fill = isEnd ? '#fef2f2' : isStart ? '#ecfdf5' : '#fffbeb';
        const sw = isEnd ? 3 : 1.75;
        const innerRing =
          !isStart && !isEnd
            ? `<circle cx="${cx}" cy="${cy}" r="${radius - 4}" fill="none" stroke="${strokeColor}" stroke-width="1.25"${
                isBoundary && n.nonInterrupting !== false ? ' stroke-dasharray="3 2"' : ''
              } />`
            : '';
        return `  <g>
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${strokeColor}" stroke-width="${sw}"${
      isBoundary && n.nonInterrupting !== false ? ' stroke-dasharray="4 3"' : ''
    } />
    ${innerRing}
    <text x="${cx}" y="${r.y + r.h + 15}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="600" fill="#18181b">${escapeXml(n.label)}</text>
  </g>`;
      }
      if (isGatewayType(n.type)) {
        const sym =
          n.type === 'xor_gateway' ? '×' : n.type === 'and_gateway' ? '+' : n.type === 'or_gateway' ? '○' : '◇';
        return `  <g>
    <polygon points="${cx},${r.y} ${r.x + r.w},${cy} ${cx},${r.y + r.h} ${r.x},${cy}" fill="#fffbeb" stroke="#d97706" stroke-width="2" />
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="700" fill="#92400e">${sym}</text>
    <text x="${cx}" y="${r.y + r.h + 14}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="600" fill="#18181b">${escapeXml(n.label)}</text>
  </g>`;
      }
      return `  <g>
    <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="12" fill="#ffffff" stroke="#334155" stroke-width="1.5" />
    <text x="${r.x + 12}" y="${r.y + 24}" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="700" fill="#0f172a">${escapeXml(n.label)}</text>
    <text x="${r.x + 12}" y="${r.y + 44}" font-family="ui-monospace,monospace" font-size="10.5" fill="#64748b">${n.durationMinutes}m · $${n.costAmount}${
      n.itSystem ? ` · ${escapeXml(n.itSystem)}` : ''
    }</text>
  </g>`;
    })
    .filter(Boolean)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <defs>
    <marker id="arrow-seq" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="#334155" />
    </marker>
    <marker id="arrow-msg" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#0f766e" stroke-width="1.75" />
    </marker>
    <marker id="dot-msg" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6">
      <circle cx="5" cy="5" r="3.5" fill="#ffffff" stroke="#0f766e" stroke-width="1.5" />
    </marker>
  </defs>
  <rect width="${totalW}" height="${totalH}" fill="#fafaf8" />
  <text x="24" y="34" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="700" fill="#0f172a">${escapeXml(title)} — BPMN 2.0 Process Diagram</text>
${lanesSvg}
${edgesSvg}
${nodesSvg}
</svg>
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
    slaMinutes?: number;
    itSystem?: string;
    riskLevel?: FlowRiskLevel;
    regulationTag?: FlowRegulationTag;
    controlId?: string;
    auditEvidence?: string;
    aiConfig?: FlowAiNodeConfig;
  }[];
  edges: {
    sourceTempId: string;
    targetTempId: string;
    conditionLabel?: string;
    probabilityPct: number;
    isFallback?: boolean;
  }[];
  dmnTables?: {
    name: string;
    linkedNodeTempId?: string;
    hitPolicy?: DmnHitPolicy;
    inputs: { name: string; type: 'number' | 'string' | 'boolean' }[];
    outputs: { name: string }[];
    rules: { inputExprs: string[]; outputValues: string[]; annotation?: string }[];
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
  const rawNodes = (payload.nodes || []).slice(0, 24);
  rawNodes.forEach((n, idx) => {
    nodeTempMap.set(n.tempId, `fn_ai_${idx + 1}`);
  });

  const nodes: FlowNode[] = rawNodes.map((n, idx) => {
    const id = nodeTempMap.get(n.tempId)!;
    const isAuto =
      Boolean(n.aiConfig && n.aiConfig.mode === 'autonomous') ||
      n.type === 'service_task' ||
      n.type === 'script_task' ||
      n.type === 'business_rule_task' ||
      n.type === 'start' ||
      n.type === 'end' ||
      n.type === 'end_error' ||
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
      slaMinutes: n.slaMinutes && n.slaMinutes > 0 ? Math.round(n.slaMinutes) : undefined,
      automated: isAuto,
      itSystem: n.itSystem || undefined,
      riskLevel: n.riskLevel || 'none',
      regulationTag: n.regulationTag && n.regulationTag !== 'none' ? n.regulationTag : undefined,
      controlId: n.controlId || undefined,
      auditEvidence: n.auditEvidence || undefined,
      ...(n.aiConfig ? { aiConfig: n.aiConfig } : {}),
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

  const dmnTables: FlowDmnTable[] = (payload.dmnTables || []).slice(0, 6).map((dt, tIdx) => {
    const inputs = (dt.inputs || []).slice(0, 6).map((inp, iIdx) => ({
      id: `in_ai_${tIdx + 1}_${iIdx + 1}`,
      name: inp.name || `input_${iIdx + 1}`,
      type: inp.type || 'string',
    }));
    const outputs = (dt.outputs || [{ name: 'decision' }]).slice(0, 3).map((out, oIdx) => ({
      id: `out_ai_${tIdx + 1}_${oIdx + 1}`,
      name: out.name || `output_${oIdx + 1}`,
    }));
    const rules = (dt.rules || []).slice(0, 16).map((r, rIdx) => ({
      id: `r_ai_${tIdx + 1}_${rIdx + 1}`,
      inputExprs: inputs.map((_, iIdx) => r.inputExprs?.[iIdx] ?? '*'),
      outputValues: outputs.map((_, oIdx) => r.outputValues?.[oIdx] ?? ''),
      annotation: r.annotation || '',
    }));
    const linkedNodeId = dt.linkedNodeTempId ? nodeTempMap.get(dt.linkedNodeTempId) : undefined;
    return {
      id: `dmn_ai_${tIdx + 1}`,
      name: dt.name || `Decision Table ${tIdx + 1}`,
      linkedNodeId,
      hitPolicy: dt.hitPolicy || 'FIRST',
      inputs,
      outputs,
      rules,
    };
  });

  // Back-link DMN tables onto matching rule/gateway nodes
  const linkedNodes = nodes.map((n) => {
    const match = dmnTables.find((dt) => dt.linkedNodeId === n.id);
    return match ? { ...n, dmnTableId: match.id } : n;
  });

  const arrangedNodes = computeSugiyamaAutoArrange(lanes, linkedNodes, edges);

  return {
    title: payload.title || 'AI Synthesized Process',
    state: {
      version: 1,
      mode: 'model',
      showMetricsOverlay: true,
      heatmapMode: 'off',
      lanes,
      nodes: arrangedNodes,
      edges,
      dmnTables,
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

// ============================================================================
// AI-NATIVE AUTOPILOT HELPERS (PATCHING, ROI PREVIEW, DMN CHECK, ASL EXPORT)
// ============================================================================

export function normalizeGatewayProbabilities(edges: FlowEdge[], sourceId: string): FlowEdge[] {
  const outEdges = edges.filter((e) => e.sourceId === sourceId && e.edgeKind !== 'message');
  if (outEdges.length === 0) return edges;
  const total = outEdges.reduce((sum, e) => sum + Math.max(0, Number(e.probabilityPct) || 0), 0);
  const nextById = new Map<string, number>();

  if (total <= 0) {
    const equal = Math.floor(100 / outEdges.length);
    const rem = 100 - equal * outEdges.length;
    outEdges.forEach((e, idx) => nextById.set(e.id, equal + (idx === 0 ? rem : 0)));
  } else {
    let assigned = 0;
    outEdges.forEach((e, idx) => {
      if (idx === outEdges.length - 1) {
        nextById.set(e.id, Math.max(1, 100 - assigned));
      } else {
        const pct = Math.max(1, Math.round((Math.max(0, e.probabilityPct) / total) * 100));
        nextById.set(e.id, pct);
        assigned += pct;
      }
    });
  }

  return edges.map((e) => (nextById.has(e.id) ? { ...e, probabilityPct: nextById.get(e.id)! } : e));
}

export interface FlowAiEditPatch {
  summary: string;
  addLanes?: { tempId: string; name: string; role: string }[];
  addNodes?: {
    tempId: string;
    laneId?: string;
    laneTempId?: string;
    type: BpmnNodeType;
    label: string;
    description?: string;
    durationMinutes?: number;
    costAmount?: number;
    slaMinutes?: number;
    itSystem?: string;
    riskLevel?: FlowRiskLevel;
    regulationTag?: FlowRegulationTag;
    controlId?: string;
    auditEvidence?: string;
    aiConfig?: FlowAiNodeConfig;
    webhookUrl?: string;
  }[];
  updateNodes?: {
    id: string;
    label?: string;
    description?: string;
    type?: BpmnNodeType;
    laneId?: string;
    durationMinutes?: number;
    costAmount?: number;
    slaMinutes?: number;
    automated?: boolean;
    itSystem?: string;
    riskLevel?: FlowRiskLevel;
    regulationTag?: FlowRegulationTag;
    controlId?: string;
    auditEvidence?: string;
    stepGuideCaption?: string;
    aiConfig?: FlowAiNodeConfig;
    webhookUrl?: string;
  }[];
  removeNodeIds?: string[];
  addEdges?: {
    sourceId?: string;
    sourceTempId?: string;
    targetId?: string;
    targetTempId?: string;
    conditionLabel?: string;
    probabilityPct?: number;
    isFallback?: boolean;
    edgeKind?: 'sequence' | 'message';
  }[];
  removeEdgeIds?: string[];
  addDmnTables?: {
    name: string;
    linkedNodeId?: string;
    linkedNodeTempId?: string;
    hitPolicy?: DmnHitPolicy;
    inputs: { name: string; type: 'number' | 'string' | 'boolean' }[];
    outputs: { name: string }[];
    rules: { inputExprs: string[]; outputValues: string[]; annotation?: string }[];
  }[];
}

export interface FlowAiPatchResult {
  state: FlowState;
  summary: string;
  delta: {
    addedLanes: number;
    addedNodes: number;
    updatedNodes: number;
    removedNodes: number;
    addedEdges: number;
    removedEdges: number;
    addedDmnTables: number;
  };
}

export function applyFlowAiEditPatch(
  state: FlowState,
  patch: FlowAiEditPatch
): FlowAiPatchResult {
  const stamp = Date.now().toString(36);
  const laneTempMap = new Map<string, string>();
  const newLanes: FlowLane[] = (patch.addLanes || []).slice(0, 6).map((l, idx) => {
    const id = `ln_cp_${stamp}_${idx}`;
    laneTempMap.set(l.tempId, id);
    return {
      id,
      poolId: state.pools?.[0]?.id,
      name: l.name || `Actor ${state.lanes.length + idx + 1}`,
      role: l.role || 'Owner',
      color: LANE_COLORS[(state.lanes.length + idx) % LANE_COLORS.length],
      staffCount: 2,
      hourlyRate: 90,
    };
  });

  const lanes = [...state.lanes, ...newLanes];
  const validLaneIds = new Set(lanes.map((l) => l.id));

  const removeNodeSet = new Set(patch.removeNodeIds || []);
  let nodes = state.nodes.filter((n) => !removeNodeSet.has(n.id));

  const updateMap = new Map((patch.updateNodes || []).map((u) => [u.id, u]));
  let updatedNodes = 0;
  nodes = nodes.map((n) => {
    const u = updateMap.get(n.id);
    if (!u) return n;
    updatedNodes++;
    const nextDur = u.durationMinutes !== undefined ? Math.max(0, Number(u.durationMinutes) || 0) : n.durationMinutes;
    return {
      ...n,
      ...(u.label !== undefined ? { label: u.label } : {}),
      ...(u.description !== undefined ? { description: u.description } : {}),
      ...(u.type !== undefined ? { type: u.type } : {}),
      ...(u.laneId && validLaneIds.has(u.laneId) ? { laneId: u.laneId } : {}),
      durationMinutes: nextDur,
      ...(u.durationMinutes !== undefined
        ? {
            minDurationMinutes: Math.max(0, Math.round(nextDur * 0.65)),
            maxDurationMinutes: Math.max(nextDur, Math.round(nextDur * 1.6)),
          }
        : {}),
      ...(u.costAmount !== undefined ? { costAmount: Math.max(0, Number(u.costAmount) || 0) } : {}),
      ...(u.slaMinutes !== undefined ? { slaMinutes: Math.max(0, Math.round(u.slaMinutes)) } : {}),
      ...(u.automated !== undefined
        ? { automated: u.automated }
        : u.aiConfig?.mode === 'autonomous'
        ? { automated: true }
        : {}),
      ...(u.itSystem !== undefined ? { itSystem: u.itSystem || undefined } : {}),
      ...(u.riskLevel !== undefined ? { riskLevel: u.riskLevel } : {}),
      ...(u.regulationTag !== undefined ? { regulationTag: u.regulationTag } : {}),
      ...(u.controlId !== undefined ? { controlId: u.controlId || undefined } : {}),
      ...(u.auditEvidence !== undefined ? { auditEvidence: u.auditEvidence || undefined } : {}),
      ...(u.stepGuideCaption !== undefined ? { stepGuideCaption: u.stepGuideCaption || undefined } : {}),
      ...(u.aiConfig !== undefined ? { aiConfig: u.aiConfig } : {}),
      ...(u.webhookUrl
        ? {
            webhookConfig: {
              url: u.webhookUrl,
              method: n.webhookConfig?.method || 'POST',
              retryCount: n.webhookConfig?.retryCount ?? 3,
              payloadSample: n.webhookConfig?.payloadSample || '{"event":"step_executed"}',
            },
          }
        : {}),
    };
  });

  const nodeTempMap = new Map<string, string>();
  const createdNodes: FlowNode[] = (patch.addNodes || []).slice(0, 16).map((n, idx) => {
    const id = `fn_cp_${stamp}_${idx}`;
    nodeTempMap.set(n.tempId, id);
    const resolvedLaneId =
      (n.laneTempId && laneTempMap.get(n.laneTempId)) ||
      (n.laneId && validLaneIds.has(n.laneId) ? n.laneId : '') ||
      lanes[0]?.id ||
      'ln_1';
    const dur = Math.max(0, Number(n.durationMinutes) ?? 10);
    const isAuto =
      n.aiConfig?.mode === 'autonomous' ||
      n.type === 'service_task' ||
      n.type === 'script_task' ||
      n.type === 'business_rule_task' ||
      n.type === 'start' ||
      n.type === 'end' ||
      n.type === 'end_error' ||
      isGatewayType(n.type);
    return {
      id,
      laneId: resolvedLaneId,
      type: n.type || 'user_task',
      label: n.label || `AI Step ${idx + 1}`,
      description: n.description || '',
      x: 120 + (nodes.length + idx) * 210,
      durationMinutes: dur,
      minDurationMinutes: Math.max(0, Math.round(dur * 0.65)),
      maxDurationMinutes: Math.max(dur, Math.round(dur * 1.6)),
      costAmount: Math.max(0, Number(n.costAmount) ?? (isAuto ? 0.5 : 15)),
      slaMinutes: n.slaMinutes && n.slaMinutes > 0 ? Math.round(n.slaMinutes) : undefined,
      automated: isAuto,
      itSystem: n.itSystem || undefined,
      riskLevel: n.riskLevel || 'none',
      regulationTag: n.regulationTag && n.regulationTag !== 'none' ? n.regulationTag : undefined,
      controlId: n.controlId || undefined,
      auditEvidence: n.auditEvidence || undefined,
      ...(n.aiConfig ? { aiConfig: n.aiConfig } : {}),
      ...(n.webhookUrl
        ? {
            webhookConfig: {
              url: n.webhookUrl,
              method: 'POST',
              retryCount: 3,
              payloadSample: '{"event":"step_executed"}',
            },
          }
        : {}),
    };
  });

  nodes = [...nodes, ...createdNodes];
  const validNodeIds = new Set(nodes.map((n) => n.id));

  const removeEdgeSet = new Set(patch.removeEdgeIds || []);
  let edges = state.edges.filter(
    (e) =>
      !removeEdgeSet.has(e.id) &&
      !removeNodeSet.has(e.sourceId) &&
      !removeNodeSet.has(e.targetId)
  );
  const removedEdges = state.edges.length - edges.length;

  const existingPair = new Set(edges.map((e) => `${e.sourceId}->${e.targetId}`));
  const touchedGateways = new Set<string>();
  let addedEdges = 0;

  (patch.addEdges || []).forEach((e, idx) => {
    const sourceId = (e.sourceTempId && nodeTempMap.get(e.sourceTempId)) || e.sourceId || '';
    const targetId = (e.targetTempId && nodeTempMap.get(e.targetTempId)) || e.targetId || '';
    if (!validNodeIds.has(sourceId) || !validNodeIds.has(targetId) || sourceId === targetId) return;
    const key = `${sourceId}->${targetId}`;
    if (existingPair.has(key)) return;
    existingPair.add(key);
    edges.push({
      id: `fe_cp_${stamp}_${idx}`,
      sourceId,
      targetId,
      conditionLabel: e.conditionLabel || undefined,
      probabilityPct: Math.min(100, Math.max(1, Number(e.probabilityPct) || 100)),
      isFallback: Boolean(e.isFallback),
      ...(e.edgeKind ? { edgeKind: e.edgeKind } : {}),
    });
    addedEdges++;
    const srcNode = nodes.find((n) => n.id === sourceId);
    if (srcNode && isGatewayType(srcNode.type) && srcNode.type !== 'and_gateway') {
      touchedGateways.add(sourceId);
    }
  });

  touchedGateways.forEach((gwId) => {
    edges = normalizeGatewayProbabilities(edges, gwId);
  });

  const addedDmnTables: FlowDmnTable[] = (patch.addDmnTables || []).slice(0, 4).map((dt, tIdx) => {
    const inputs = (dt.inputs || []).slice(0, 6).map((inp, iIdx) => ({
      id: `in_cp_${stamp}_${tIdx}_${iIdx}`,
      name: inp.name || `input_${iIdx + 1}`,
      type: inp.type || 'string',
    }));
    const outputs = (dt.outputs || [{ name: 'decision' }]).slice(0, 3).map((out, oIdx) => ({
      id: `out_cp_${stamp}_${tIdx}_${oIdx}`,
      name: out.name || `output_${oIdx + 1}`,
    }));
    const rules = (dt.rules || []).slice(0, 16).map((r, rIdx) => ({
      id: `r_cp_${stamp}_${tIdx}_${rIdx}`,
      inputExprs: inputs.map((_, iIdx) => r.inputExprs?.[iIdx] ?? '*'),
      outputValues: outputs.map((_, oIdx) => r.outputValues?.[oIdx] ?? ''),
      annotation: r.annotation || '',
    }));
    const linkedNodeId =
      (dt.linkedNodeTempId && nodeTempMap.get(dt.linkedNodeTempId)) ||
      (dt.linkedNodeId && validNodeIds.has(dt.linkedNodeId) ? dt.linkedNodeId : undefined);
    return {
      id: `dmn_cp_${stamp}_${tIdx}`,
      name: dt.name || `AI Decision Table ${tIdx + 1}`,
      linkedNodeId,
      hitPolicy: dt.hitPolicy || 'FIRST',
      inputs,
      outputs,
      rules,
    };
  });

  const dmnTables = [...(state.dmnTables || []), ...addedDmnTables];
  if (addedDmnTables.length > 0) {
    nodes = nodes.map((n) => {
      const linked = addedDmnTables.find((dt) => dt.linkedNodeId === n.id);
      return linked ? { ...n, dmnTableId: linked.id } : n;
    });
  }

  const finalNodes =
    createdNodes.length > 0 || removeNodeSet.size > 0
      ? computeSugiyamaAutoArrange(lanes, nodes, edges)
      : nodes;

  return {
    state: {
      ...state,
      lanes,
      nodes: finalNodes,
      edges,
      dmnTables,
    },
    summary: patch.summary || 'Applied AI workflow edits.',
    delta: {
      addedLanes: newLanes.length,
      addedNodes: createdNodes.length,
      updatedNodes,
      removedNodes: state.nodes.length - (nodes.length - createdNodes.length),
      addedEdges,
      removedEdges,
      addedDmnTables: addedDmnTables.length,
    },
  };
}

export function applyAllFlowOptimizations(
  state: FlowState,
  suggestions: FlowOptimizationSuggestion[]
): FlowState {
  return suggestions.reduce((curr, s) => applyFlowOptimization(curr, s), state);
}

export interface FlowOptimizationRoiPreview {
  beforeP90Minutes: number;
  afterP90Minutes: number;
  p90DeltaMinutes: number;
  beforeAvgCost: number;
  afterAvgCost: number;
  costDelta: number;
  beforeSlaPassPct: number;
  afterSlaPassPct: number;
  slaDeltaPct: number;
  beforeAutomatedPct: number;
  afterAutomatedPct: number;
}

export function previewFlowOptimizationImpact(
  state: FlowState,
  suggestions: FlowOptimizationSuggestion[]
): FlowOptimizationRoiPreview {
  const beforeMc = runMonteCarloSimulation(state);
  const beforeCx = computeFlowComplexityMetrics(state);
  const afterState = applyAllFlowOptimizations(state, suggestions);
  const afterMc = runMonteCarloSimulation(afterState);
  const afterCx = computeFlowComplexityMetrics(afterState);
  return {
    beforeP90Minutes: beforeMc.p90Minutes,
    afterP90Minutes: afterMc.p90Minutes,
    p90DeltaMinutes: Math.round((afterMc.p90Minutes - beforeMc.p90Minutes) * 10) / 10,
    beforeAvgCost: beforeMc.avgCost,
    afterAvgCost: afterMc.avgCost,
    costDelta: Math.round((afterMc.avgCost - beforeMc.avgCost) * 100) / 100,
    beforeSlaPassPct: beforeMc.slaPassPct,
    afterSlaPassPct: afterMc.slaPassPct,
    slaDeltaPct: Math.round((afterMc.slaPassPct - beforeMc.slaPassPct) * 10) / 10,
    beforeAutomatedPct: beforeCx.automatedPct,
    afterAutomatedPct: afterCx.automatedPct,
  };
}

export interface DmnQualityIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  ruleIds?: string[];
}

export function detectDmnIssues(table: FlowDmnTable): DmnQualityIssue[] {
  const issues: DmnQualityIssue[] = [];
  if (table.rules.length === 0) {
    issues.push({
      id: 'dmn_empty',
      severity: 'error',
      message: 'Decision table has no rules defined.',
    });
    return issues;
  }

  // Check duplicate/overlapping rule input signatures
  const sigMap = new Map<string, string[]>();
  table.rules.forEach((rule) => {
    const sig = rule.inputExprs.map((e) => e.trim().toLowerCase() || '*').join(' | ');
    const list = sigMap.get(sig) || [];
    list.push(rule.id);
    sigMap.set(sig, list);
  });
  sigMap.forEach((ruleIds, sig) => {
    if (ruleIds.length > 1) {
      issues.push({
        id: `dmn_dup_${ruleIds[0]}`,
        severity: table.hitPolicy === 'UNIQUE' ? 'error' : 'warning',
        message: `Rules share identical conditions (${sig}). ${
          table.hitPolicy === 'UNIQUE'
            ? 'Violates UNIQUE hit policy.'
            : 'Consider tightening conditions or merging.'
        }`,
        ruleIds,
      });
    }
  });

  // Check wildcard catch-all fallback coverage
  const hasCatchAll = table.rules.some((r) =>
    r.inputExprs.every((e) => {
      const t = e.trim();
      return t === '' || t === '*' || t === '-';
    })
  );
  if (!hasCatchAll) {
    issues.push({
      id: 'dmn_missing_fallback',
      severity: 'warning',
      message: 'No catch-all fallback rule (*) found — unmatched inputs may leave gateway routing undefined.',
    });
  }

  return issues;
}

export function exportFlowToStepFunctionsAsl(title: string, state: FlowState): string {
  const startNode = state.nodes.find((n) => n.type === 'start') || state.nodes[0];
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const stateName = (id: string) => {
    const n = nodeMap.get(id);
    const clean = (n?.label || id).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return `${clean || 'Step'}_${id.slice(-4)}`;
  };

  const states: Record<string, Record<string, unknown>> = {};
  state.nodes.forEach((node) => {
    const sName = stateName(node.id);
    const out = state.edges.filter((e) => e.sourceId === node.id && e.edgeKind !== 'message');

    if (node.type === 'end') {
      states[sName] = { Type: 'Succeed', Comment: node.description || node.label };
      return;
    }
    if (node.type === 'end_error') {
      states[sName] = {
        Type: 'Fail',
        Error: 'ProcessError',
        Cause: node.description || node.label,
      };
      return;
    }
    if (node.type === 'timer_event') {
      states[sName] = {
        Type: 'Wait',
        Seconds: Math.max(10, Math.round(node.durationMinutes * 60)),
        ...(out[0] ? { Next: stateName(out[0].targetId) } : { End: true }),
      };
      return;
    }
    if (isGatewayType(node.type) && node.type !== 'and_gateway' && out.length > 1) {
      const fallback = out.find((e) => e.isFallback) || out[out.length - 1];
      const choices = out
        .filter((e) => e.id !== fallback.id)
        .map((e, idx) => ({
          Variable: '$.route',
          StringEquals: e.conditionLabel || `branch_${idx + 1}`,
          Next: stateName(e.targetId),
        }));
      states[sName] = {
        Type: 'Choice',
        Comment: node.label,
        Choices: choices,
        Default: stateName(fallback.targetId),
      };
      return;
    }
    if (node.type === 'and_gateway' && out.length > 1) {
      states[sName] = {
        Type: 'Parallel',
        Comment: node.label,
        Branches: out.map((e) => ({
          StartAt: stateName(e.targetId),
          States: {
            [stateName(e.targetId)]: {
              Type: 'Pass',
              End: true,
            },
          },
        })),
        End: true,
      };
      return;
    }

    const isAi = Boolean(node.aiConfig);
    states[sName] = {
      Type: 'Task',
      Comment: `${node.description || node.label}${
        node.aiConfig ? ` [AI ${node.aiConfig.mode}: ${node.aiConfig.model || 'gemini-4-hydrogen'}]` : ''
      }`,
      Resource: isAi
        ? 'arn:aws:states:::bedrock:invokeModel'
        : node.webhookConfig?.url
        ? node.webhookConfig.url
        : `arn:aws:lambda:us-east-1:000000000000:function:${sName.toLowerCase()}`,
      ...(node.slaMinutes ? { TimeoutSeconds: Math.max(30, Math.round(node.slaMinutes * 60)) } : {}),
      ...(node.aiConfig || node.type === 'service_task'
        ? {
            Retry: [
              {
                ErrorEquals: ['States.TaskFailed', 'States.Timeout'],
                IntervalSeconds: 2,
                MaxAttempts: node.webhookConfig?.retryCount ?? 3,
                BackoffRate: 2.0,
              },
            ],
          }
        : {}),
      ...(out[0] ? { Next: stateName(out[0].targetId) } : { End: true }),
    };
  });

  return JSON.stringify(
    {
      Comment: `${title} — Exported from Calque Flow`,
      StartAt: startNode ? stateName(startNode.id) : Object.keys(states)[0] || 'Start',
      States: states,
    },
    null,
    2
  );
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
        width: shapeType === 'rectangle' ? 132 : shapeType === 'ellipse' ? 48 : 64,
        height: shapeType === 'ellipse' ? 48 : 52,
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
