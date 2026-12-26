import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';

export type PlanViewMode = 'roadmap' | 'kanban' | 'dependencies' | 'table' | 'prioritize' | 'insights';
export type PlanItemKind = 'epic' | 'task' | 'milestone';
export type PlanStatus = 'triage' | 'backlog' | 'planned' | 'in_progress' | 'review' | 'shipped';
export type PlanPriority = 'p0' | 'p1' | 'p2' | 'p3';
export type PlanSwimlaneGroup = 'none' | 'squad' | 'priority' | 'kind' | 'epic';
export type PlanRecurrence = 'none' | 'weekly' | 'biweekly' | 'monthly';
export type PlanHealthStatus = 'on_track' | 'at_risk' | 'off_track';
export type PlanPrioritizationFramework = 'rice' | 'wsjf';
export type PlanQuadrantId = 'quick_win' | 'big_bet' | 'fill_in' | 'avoid';

export interface PlanSprint {
  id: string;
  name: string;
  shortLabel: string;
  startWeek: number; // inclusive, 0-based
  endWeek: number;   // exclusive (e.g. 0..2 = 2 weeks)
  monthLabel: string;
}

export interface PlanSquad {
  id: string;
  name: string;
  color: string;
  capacityPerSprint: number;
}

export interface PlanSubtask {
  id: string;
  title: string;
  done: boolean;
  owner?: string;
}

export interface PlanRiceScore {
  reach: number;       // estimated users / accounts impacted per quarter (e.g. 50..5000)
  impact: number;      // 0.25 (minimal), 0.5 (low), 1 (medium), 2 (high), 3 (massive)
  confidence: number;  // 50, 80, 100 (%)
  effort: number;      // person-weeks (0.5..20)
}

export interface PlanWsjfScore {
  businessValue: number;    // 1..10
  timeCriticality: number;  // 1..10
  riskReduction: number;    // 1..10
  jobSize: number;          // 1..10
}

export interface PlanCustomerRequest {
  id: string;
  accountName: string;
  arrUsd: number;
  quote: string;
  submittedAt: string;
}

export type PlanSlaPolicy = Record<PlanPriority, number>;

export interface PlanSlaEvaluation {
  status: 'ok' | 'at_risk' | 'breached' | 'none';
  hoursRemaining: number;
  targetHours: number;
  label: string;
}

export interface PlanHealthUpdate {
  id: string;
  dateLabel: string;
  health: PlanHealthStatus;
  summary: string;
  shippedKeys: string[];
  conflictCount: number;
  author: string;
}

export interface PlanRelease {
  id: string;
  version: string;
  dateLabel: string;
  notes: string;
  itemIds: string[];
}

export type PlanAutomationTrigger =
  | 'priority_p0'
  | 'all_subtasks_done'
  | 'high_arr_50k'
  | 'pr_linked';

export type PlanAutomationAction =
  | 'set_sla_4h'
  | 'move_to_review'
  | 'escalate_p0'
  | 'set_in_progress';

export interface PlanAutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: PlanAutomationTrigger;
  action: PlanAutomationAction;
}

export interface PlanSavedView {
  id: string;
  name: string;
  statusFilter: PlanStatus | 'all';
  squadFilter: string;
  priorityFilter: PlanPriority | 'all';
  onlyConflicts?: boolean;
  minArrUsd?: number;
}

export interface PlanCustomFieldDef {
  id: string;
  name: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
}

export interface PlanSprintSnapshot {
  sprintId: string;
  sprintName: string;
  committedPoints: number;
  completedPoints: number;
  rolledOverCount: number;
  closedAt: string;
}

export interface PlanItem {
  id: string;
  key: string;
  title: string;
  description: string;
  kind: PlanItemKind;
  status: PlanStatus;
  priority: PlanPriority;
  squadId: string;
  owner: string;
  startWeek: number;
  durationWeeks: number; // >= 1
  points: number;
  dependencies: string[]; // upstream blocker item IDs
  linkedTrackerUrl?: string;
  linkedBoardId?: string;
  // Phase A parity extensions (all optional for full backward compatibility)
  subtasks?: PlanSubtask[];
  rice?: PlanRiceScore;
  wsjf?: PlanWsjfScore;
  customerRequests?: PlanCustomerRequest[];
  slaHours?: number;
  createdAtIso?: string;
  actualPoints?: number;
  parentEpicId?: string;
  prUrl?: string;
  incidentUrl?: string;
  releaseVersion?: string;
  recurrence?: PlanRecurrence;
  customFields?: Record<string, string | number>;
  sourceChannel?: string;
  targetDateIso?: string;
  tags?: string[];
  reporter?: string;
  baselineStartWeek?: number;
  baselineDurationWeeks?: number;
}

export interface PlanHoliday {
  id: string;
  label: string;
  startWeek: number; // 0-based inclusive
  endWeek: number;   // 0-based exclusive (startWeek + duration)
  kind: 'holiday' | 'ooo' | 'freeze';
}

export interface PlanState {
  version: 1;
  viewMode: PlanViewMode;
  quarterLabel: string;
  totalWeeks: number;
  sprints: PlanSprint[];
  squads: PlanSquad[];
  wipLimits: Record<PlanStatus, number | null>;
  items: PlanItem[];
  showCriticalPath: boolean;
  // Phase A parity extensions
  updates?: PlanHealthUpdate[];
  releases?: PlanRelease[];
  rules?: PlanAutomationRule[];
  savedViews?: PlanSavedView[];
  customFieldDefs?: PlanCustomFieldDef[];
  slaPolicy?: PlanSlaPolicy;
  activeSprintId?: string;
  completedSprintHistory?: PlanSprintSnapshot[];
  kanbanSwimlane?: PlanSwimlaneGroup;
  quarterStartIso?: string;
  holidays?: PlanHoliday[];
  baselineLockedAtIso?: string;
}

export interface PlanDependencyEdge {
  fromId: string;
  toId: string;
  isConflict: boolean;
  overlapWeeks: number;
  isCrossSquad: boolean;
}

export interface PlanDependencyAnalysis {
  edges: PlanDependencyEdge[];
  conflictEdges: PlanDependencyEdge[];
  conflictItemIds: Set<string>;
  criticalItemIds: Set<string>;
  criticalPathWeeks: number;
}

export interface SquadSprintLoadCell {
  squadId: string;
  sprintId: string;
  items: PlanItem[];
  allocatedPoints: number;
  capacity: number;
  overloaded: boolean;
}

export interface PlanSummaryMetrics {
  totalItems: number;
  activeItems: number;
  triageCount: number;
  totalPoints: number;
  shippedPoints: number;
  completionPct: number;
  conflictCount: number;
  totalCustomerArr: number;
  byStatus: Record<PlanStatus, { count: number; points: number; wipLimit: number | null; wipExceeded: boolean }>;
}

export interface PlanBurndownPoint {
  day: number;
  label: string;
  idealRemaining: number;
  actualRemaining: number;
}

export interface PlanBurnupPoint {
  sprintLabel: string;
  totalScope: number;
  completedPoints: number;
}

export interface PlanVelocityPoint {
  sprintId: string;
  sprintLabel: string;
  committed: number;
  completed: number;
  capacity: number;
}

export interface PlanOwnerWorkload {
  owner: string;
  itemCount: number;
  activePoints: number;
  shippedPoints: number;
  overloaded: boolean;
}

export interface PlanSprintInsights {
  activeSprint: PlanSprint;
  activeSprintItems: PlanItem[];
  committedPoints: number;
  completedPoints: number;
  remainingPoints: number;
  burndown: PlanBurndownPoint[];
  burnup: PlanBurnupPoint[];
  velocity: PlanVelocityPoint[];
  avgVelocity: number;
  estimateAccuracyPct: number;
  cycleTimeDaysByStatus: Array<{ status: PlanStatus; label: string; avgDays: number; count: number }>;
  ownerWorkload: PlanOwnerWorkload[];
}

export interface PlanDuplicateMatch {
  item: PlanItem;
  similarity: number;
}

export const PLAN_STATUS_ORDER: PlanStatus[] = [
  'backlog',
  'planned',
  'in_progress',
  'review',
  'shipped',
];

export const PLAN_ALL_STATUSES: PlanStatus[] = [
  'triage',
  'backlog',
  'planned',
  'in_progress',
  'review',
  'shipped',
];

export const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  triage: 'Triage',
  backlog: 'Backlog',
  planned: 'Planned',
  in_progress: 'In Progress',
  review: 'Review',
  shipped: 'Shipped',
};

export const PLAN_PRIORITY_LABELS: Record<PlanPriority, string> = {
  p0: 'P0 · Critical',
  p1: 'P1 · High',
  p2: 'P2 · Medium',
  p3: 'P3 · Low',
};

export const DEFAULT_SLA_POLICY: PlanSlaPolicy = {
  p0: 4,
  p1: 24,
  p2: 72,
  p3: 168,
};

export const DEFAULT_PLAN_SPRINTS: PlanSprint[] = [
  { id: 'sp_13', name: 'Sprint 13', shortLabel: 'S13', startWeek: 0, endWeek: 2, monthLabel: 'Jul' },
  { id: 'sp_14', name: 'Sprint 14', shortLabel: 'S14', startWeek: 2, endWeek: 4, monthLabel: 'Jul' },
  { id: 'sp_15', name: 'Sprint 15', shortLabel: 'S15', startWeek: 4, endWeek: 6, monthLabel: 'Aug' },
  { id: 'sp_16', name: 'Sprint 16', shortLabel: 'S16', startWeek: 6, endWeek: 8, monthLabel: 'Aug' },
  { id: 'sp_17', name: 'Sprint 17', shortLabel: 'S17', startWeek: 8, endWeek: 10, monthLabel: 'Sep' },
  { id: 'sp_18', name: 'Sprint 18', shortLabel: 'S18', startWeek: 10, endWeek: 12, monthLabel: 'Sep' },
];

export const DEFAULT_PLAN_SQUADS: PlanSquad[] = [
  { id: 'sq_platform', name: 'Core Platform', color: '#c8e6cd', capacityPerSprint: 16 },
  { id: 'sq_product', name: 'Product Experience', color: '#dceeb1', capacityPerSprint: 15 },
  { id: 'sq_billing', name: 'Billing & Trust', color: '#f3c9b6', capacityPerSprint: 12 },
  { id: 'sq_infra', name: 'Cloud & Security', color: '#d8e6f8', capacityPerSprint: 14 },
];

export const DEFAULT_WIP_LIMITS: Record<PlanStatus, number | null> = {
  triage: null,
  backlog: null,
  planned: 8,
  in_progress: 3,
  review: 2,
  shipped: null,
};

export const DEFAULT_AUTOMATION_RULES: PlanAutomationRule[] = [
  {
    id: 'rule_p0_sla',
    name: 'P0 Critical assigns 4h SLA target',
    enabled: true,
    trigger: 'priority_p0',
    action: 'set_sla_4h',
  },
  {
    id: 'rule_subtasks_review',
    name: 'All subtasks completed moves item to Review',
    enabled: true,
    trigger: 'all_subtasks_done',
    action: 'move_to_review',
  },
  {
    id: 'rule_high_arr_p0',
    name: 'Customer ARR ≥ $100k escalates to P0',
    enabled: false,
    trigger: 'high_arr_50k',
    action: 'escalate_p0',
  },
];

export const DEFAULT_SAVED_VIEWS: PlanSavedView[] = [
  { id: 'sv_all', name: 'All Work', statusFilter: 'all', squadFilter: 'all', priorityFilter: 'all' },
  { id: 'sv_p0', name: 'P0 Critical', statusFilter: 'all', squadFilter: 'all', priorityFilter: 'p0' },
  { id: 'sv_conflicts', name: 'Conflicts', statusFilter: 'all', squadFilter: 'all', priorityFilter: 'all', onlyConflicts: true },
  { id: 'sv_high_arr', name: 'High ARR ($50k+)', statusFilter: 'all', squadFilter: 'all', priorityFilter: 'all', minArrUsd: 50000 },
];

export const DEFAULT_CUSTOM_FIELD_DEFS: PlanCustomFieldDef[] = [
  { id: 'cf_region', name: 'Region', type: 'select', options: ['Global', 'US-East', 'EU-West', 'APAC'] },
  { id: 'cf_risk', name: 'Risk Level', type: 'select', options: ['Low', 'Medium', 'High'] },
];

export function createDefaultPlanState(templateId?: string): PlanState {
  const initialView: PlanViewMode =
    templateId === 'plan-sprint'
      ? 'kanban'
      : templateId === 'plan-pi'
      ? 'dependencies'
      : templateId === 'plan-prioritize'
      ? 'prioritize'
      : templateId === 'plan-insights'
      ? 'insights'
      : 'roadmap';

  const now = Date.now();
  const hoursAgoIso = (hours: number) => new Date(now - hours * 3600_000).toISOString();
  const daysFromNowIso = (days: number) => new Date(now + days * 86400_000).toISOString().slice(0, 10);
  const quarterStartIso = getDefaultQuarterStartIso(now);

  const items: PlanItem[] = [
    {
      id: 'pln_1',
      key: 'PLN-101',
      title: 'Auth & RBAC v2 Policy Migration',
      description: 'Roll out workspace-level RBAC guards and Firestore custom rules across all 8 flagship studio types.',
      kind: 'epic',
      status: 'shipped',
      priority: 'p0',
      squadId: 'sq_platform',
      owner: 'Priya N.',
      startWeek: 0,
      durationWeeks: 2,
      points: 8,
      actualPoints: 8,
      dependencies: [],
      releaseVersion: 'v2.4.0',
      createdAtIso: hoursAgoIso(320),
      rice: { reach: 1200, impact: 3, confidence: 100, effort: 2 },
      wsjf: { businessValue: 9, timeCriticality: 9, riskReduction: 10, jobSize: 3 },
      subtasks: [
        { id: 'st_101_1', title: 'Audit read/write scopes across REST & MCP', done: true, owner: 'Priya N.' },
        { id: 'st_101_2', title: 'Deploy Firestore custom rules & verify', done: true, owner: 'Priya N.' },
      ],
      customFields: { cf_region: 'Global', cf_risk: 'High' },
    },
    {
      id: 'pln_2',
      key: 'PLN-102',
      title: 'Realtime Yjs Sync Worker Pool',
      description: 'Scale regional WebSocket awareness rooms with automatic failover and conflict-free vector clock snapshots.',
      kind: 'epic',
      status: 'in_progress',
      priority: 'p1',
      squadId: 'sq_platform',
      owner: 'Dev K.',
      startWeek: 2,
      durationWeeks: 3,
      points: 13,
      actualPoints: 11,
      dependencies: ['pln_1'],
      prUrl: 'https://github.com/calque/suite/pull/412',
      createdAtIso: hoursAgoIso(180),
      rice: { reach: 2400, impact: 3, confidence: 80, effort: 4 },
      wsjf: { businessValue: 10, timeCriticality: 8, riskReduction: 9, jobSize: 5 },
      subtasks: [
        { id: 'st_102_1', title: 'Room state snapshot compaction', done: true, owner: 'Dev K.' },
        { id: 'st_102_2', title: 'Reconnect backoff & cursor replay', done: true, owner: 'Dev K.' },
        { id: 'st_102_3', title: 'Multi-region failover soak test', done: false, owner: 'Dev K.' },
      ],
      customerRequests: [
        { id: 'cr_102_1', accountName: 'Northstar FinTech', arrUsd: 120000, quote: 'Need 40+ architects editing live without lag.', submittedAt: '2026-07-08' },
        { id: 'cr_102_2', accountName: 'Helios Cloud', arrUsd: 65000, quote: 'Offline reconnect must preserve local edits.', submittedAt: '2026-07-11' },
      ],
      customFields: { cf_region: 'Global', cf_risk: 'High' },
    },
    {
      id: 'pln_3',
      key: 'PLN-103',
      title: '8-App Catalog & Studio Switcher',
      description: 'Ship unified 8-app catalog, dedicated mini landing pages, and instant studio switching across workspace.',
      kind: 'epic',
      status: 'review',
      priority: 'p1',
      squadId: 'sq_product',
      owner: 'Maya R.',
      startWeek: 2,
      durationWeeks: 2,
      points: 8,
      actualPoints: 9,
      dependencies: ['pln_1'],
      releaseVersion: 'v2.4.0',
      prUrl: 'https://github.com/calque/suite/pull/418',
      createdAtIso: hoursAgoIso(140),
      rice: { reach: 3000, impact: 2, confidence: 100, effort: 2.5 },
      wsjf: { businessValue: 8, timeCriticality: 7, riskReduction: 5, jobSize: 3 },
      subtasks: [
        { id: 'st_103_1', title: 'Suite launcher keyboard switcher', done: true, owner: 'Maya R.' },
        { id: 'st_103_2', title: 'Cross-app portal badge indicators', done: true, owner: 'Maya R.' },
      ],
      customFields: { cf_region: 'Global', cf_risk: 'Low' },
    },
    {
      id: 'pln_4',
      key: 'PLN-104',
      title: 'Calque Plan Multi-View Studio',
      description: 'Deliver synchronized Gantt Roadmap, WIP Kanban, PI Dependency Grid, RICE Prioritization, and Sprint Insights.',
      kind: 'epic',
      status: 'in_progress',
      priority: 'p0',
      squadId: 'sq_product',
      owner: 'Maya R.',
      startWeek: 4,
      durationWeeks: 3,
      points: 13,
      dependencies: ['pln_3'],
      createdAtIso: hoursAgoIso(96),
      rice: { reach: 1850, impact: 3, confidence: 100, effort: 3 },
      wsjf: { businessValue: 10, timeCriticality: 9, riskReduction: 6, jobSize: 4 },
      subtasks: [
        { id: 'st_104_1', title: 'RICE & WSJF prioritization matrix', done: true, owner: 'Maya R.' },
        { id: 'st_104_2', title: 'Burndown & squad velocity charts', done: true, owner: 'Maya R.' },
        { id: 'st_104_3', title: 'Triage inbox with SLA timers', done: false, owner: 'Maya R.' },
      ],
      customerRequests: [
        { id: 'cr_104_1', accountName: 'Vanguard Systems', arrUsd: 95000, quote: 'Consolidating Linear + Productboard into Calque.', submittedAt: '2026-07-14' },
      ],
      customFields: { cf_region: 'US-East', cf_risk: 'Medium' },
    },
    {
      id: 'pln_5',
      key: 'PLN-105',
      title: 'Stripe Seat Metering & Webhook Retries',
      description: 'Idempotent seat-billing sync with dead-letter retry queue and audit logging for team upgrades.',
      kind: 'task',
      status: 'in_progress',
      priority: 'p0',
      squadId: 'sq_billing',
      owner: 'Alex T.',
      startWeek: 4,
      durationWeeks: 4,
      points: 8,
      parentEpicId: 'pln_2',
      dependencies: ['pln_2'],
      createdAtIso: hoursAgoIso(64),
      rice: { reach: 900, impact: 3, confidence: 80, effort: 2.5 },
      wsjf: { businessValue: 9, timeCriticality: 10, riskReduction: 8, jobSize: 3 },
      customerRequests: [
        { id: 'cr_105_1', accountName: 'Meridian Bio', arrUsd: 80000, quote: 'Need true-up seat invoicing on annual contract.', submittedAt: '2026-07-10' },
      ],
      customFields: { cf_region: 'Global', cf_risk: 'High' },
    },
    {
      id: 'pln_6',
      key: 'PLN-106',
      title: 'SOC 2 Audit Log Exporter & Passcode Vault',
      description: 'Exportable workspace audit trails with AES-256 encrypted share gates and automated retention windows.',
      kind: 'task',
      status: 'planned',
      priority: 'p1',
      squadId: 'sq_infra',
      owner: 'Sora M.',
      startWeek: 5,
      durationWeeks: 3,
      points: 8,
      dependencies: ['pln_1'],
      createdAtIso: hoursAgoIso(48),
      rice: { reach: 650, impact: 2, confidence: 100, effort: 2 },
      wsjf: { businessValue: 7, timeCriticality: 8, riskReduction: 10, jobSize: 3 },
      customerRequests: [
        { id: 'cr_106_1', accountName: 'Aegis Bank', arrUsd: 150000, quote: 'Mandatory blocker for security sign-off.', submittedAt: '2026-07-12' },
      ],
      customFields: { cf_region: 'EU-West', cf_risk: 'High' },
    },
    {
      id: 'pln_7',
      key: 'PLN-107',
      title: 'Cross-App Live Board Portals API',
      description: 'Read-only reactive portal subscriptions allowing Deck slides to embed live Schema and Plan frames.',
      kind: 'epic',
      status: 'planned',
      priority: 'p2',
      squadId: 'sq_platform',
      owner: 'Dev K.',
      startWeek: 7,
      durationWeeks: 3,
      points: 8,
      parentEpicId: 'pln_4',
      dependencies: ['pln_2', 'pln_4'],
      createdAtIso: hoursAgoIso(36),
      rice: { reach: 1400, impact: 2, confidence: 80, effort: 3.5 },
      wsjf: { businessValue: 8, timeCriticality: 5, riskReduction: 4, jobSize: 5 },
      customFields: { cf_region: 'Global', cf_risk: 'Medium' },
    },
    {
      id: 'pln_8',
      key: 'PLN-108',
      title: 'GA Launch Readiness & Load Benchmark',
      description: 'Production soak tests, zero-downtime migration rehearsal, and customer release communications.',
      kind: 'milestone',
      status: 'planned',
      priority: 'p0',
      squadId: 'sq_infra',
      owner: 'Priya N.',
      startWeek: 7, // Intentionally overlaps pln_5 (ends week 8) & pln_6 (ends week 8) to showcase live conflict detection + auto-resolve!
      durationWeeks: 1,
      points: 3,
      parentEpicId: 'pln_4',
      targetDateIso: daysFromNowIso(21),
      dependencies: ['pln_4', 'pln_5', 'pln_6'],
      createdAtIso: hoursAgoIso(24),
      rice: { reach: 3500, impact: 3, confidence: 80, effort: 1 },
      wsjf: { businessValue: 10, timeCriticality: 10, riskReduction: 9, jobSize: 2 },
      customFields: { cf_region: 'Global', cf_risk: 'High' },
    },
    {
      id: 'pln_9',
      key: 'PLN-109',
      title: 'Enterprise SSO SCIM Provisioning',
      description: 'SAML 2.0 + SCIM group sync for large design and engineering organizations.',
      kind: 'task',
      status: 'backlog',
      priority: 'p2',
      squadId: 'sq_billing',
      owner: 'Alex T.',
      startWeek: 9,
      durationWeeks: 3,
      points: 8,
      parentEpicId: 'pln_1',
      dependencies: ['pln_6'],
      createdAtIso: hoursAgoIso(20),
      rice: { reach: 420, impact: 2, confidence: 80, effort: 4 },
      wsjf: { businessValue: 8, timeCriticality: 4, riskReduction: 7, jobSize: 6 },
      customerRequests: [
        { id: 'cr_109_1', accountName: 'Kestrel Aerospace', arrUsd: 110000, quote: 'Okta SCIM required before 500-seat rollout.', submittedAt: '2026-07-15' },
      ],
      customFields: { cf_region: 'US-East', cf_risk: 'Medium' },
    },
    {
      id: 'pln_10',
      key: 'PLN-110',
      title: 'Stripe webhook retry jitter spike on burst upgrades',
      description: 'Reported via #support-asks: duplicate invoice webhooks trigger 429 on seat sync worker when 20+ seats added at once.',
      kind: 'task',
      status: 'triage',
      priority: 'p0',
      squadId: 'sq_billing',
      owner: 'Unassigned',
      startWeek: 4,
      durationWeeks: 1,
      points: 3,
      dependencies: [],
      slaHours: 4,
      createdAtIso: hoursAgoIso(5.2), // Intentionally breached 4h P0 SLA for live demo visibility
      sourceChannel: 'Slack #support-asks',
      incidentUrl: 'https://sentry.io/organizations/calque/issues/88412/',
      rice: { reach: 480, impact: 3, confidence: 80, effort: 0.5 },
      wsjf: { businessValue: 8, timeCriticality: 10, riskReduction: 9, jobSize: 1 },
      customerRequests: [
        { id: 'cr_110_1', accountName: 'Meridian Bio', arrUsd: 80000, quote: 'Burst upgrade retried twice on checkout.', submittedAt: '2026-07-16' },
      ],
    },
    {
      id: 'pln_11',
      key: 'PLN-111',
      title: 'Realtime Yjs websocket failover reconnect lag',
      description: 'Incoming report from enterprise pilot: reconnecting regional Yjs worker rooms takes 4s on mobile Wi-Fi switch.',
      kind: 'task',
      status: 'triage',
      priority: 'p1',
      squadId: 'sq_platform',
      owner: 'Unassigned',
      startWeek: 4,
      durationWeeks: 1,
      points: 5,
      dependencies: [],
      slaHours: 24,
      createdAtIso: hoursAgoIso(20), // At risk (< 25% remaining)
      sourceChannel: 'Zendesk Intake',
      rice: { reach: 950, impact: 2, confidence: 80, effort: 1.5 },
      wsjf: { businessValue: 7, timeCriticality: 8, riskReduction: 7, jobSize: 2 },
    },
  ];

  return {
    version: 1,
    viewMode: initialView,
    quarterLabel: 'Q3 2026',
    quarterStartIso,
    totalWeeks: 12,
    sprints: DEFAULT_PLAN_SPRINTS.map((s) => ({ ...s })),
    squads: DEFAULT_PLAN_SQUADS.map((s) => ({ ...s })),
    wipLimits: { ...DEFAULT_WIP_LIMITS },
    items,
    showCriticalPath: true,
    activeSprintId: 'sp_15',
    kanbanSwimlane: 'none',
    slaPolicy: { ...DEFAULT_SLA_POLICY },
    rules: DEFAULT_AUTOMATION_RULES.map((r) => ({ ...r })),
    savedViews: DEFAULT_SAVED_VIEWS.map((v) => ({ ...v })),
    customFieldDefs: DEFAULT_CUSTOM_FIELD_DEFS.map((f) => ({ ...f, options: f.options ? [...f.options] : undefined })),
    completedSprintHistory: [
      { sprintId: 'sp_13', sprintName: 'Sprint 13', committedPoints: 24, completedPoints: 22, rolledOverCount: 1, closedAt: '2026-07-14' },
      { sprintId: 'sp_14', sprintName: 'Sprint 14', committedPoints: 29, completedPoints: 26, rolledOverCount: 1, closedAt: '2026-07-28' },
    ],
    updates: [
      {
        id: 'upd_1',
        dateLabel: 'Jul 28, 2026',
        health: 'at_risk',
        summary: 'Auth & RBAC v2 shipped on schedule. GA Launch Readiness (PLN-108) currently overlaps Stripe Seat Metering by 1 week; recommending auto-resolve cascade before Sprint 16 lock.',
        shippedKeys: ['PLN-101'],
        conflictCount: 2,
        author: 'Priya N.',
      },
    ],
    releases: [
      {
        id: 'rel_240',
        version: 'v2.4.0',
        dateLabel: 'Aug 2026',
        notes: 'Suite-wide RBAC policy hardening and unified 8-App Studio Switcher.',
        itemIds: ['pln_1', 'pln_3'],
      },
    ],
  };
}

export function hydratePlanState(scene: Pick<SceneDocument, 'studioData'>): PlanState {
  const raw = scene.studioData?.plan as Partial<PlanState> | undefined;
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) {
    return createDefaultPlanState();
  }
  const defaults = createDefaultPlanState();
  const validViewModes: PlanViewMode[] = ['roadmap', 'kanban', 'dependencies', 'table', 'prioritize', 'insights'];
  const viewMode: PlanViewMode = validViewModes.includes(raw.viewMode as PlanViewMode)
    ? (raw.viewMode as PlanViewMode)
    : 'roadmap';

  return {
    version: 1,
    viewMode,
    quarterLabel: typeof raw.quarterLabel === 'string' && raw.quarterLabel.trim() ? raw.quarterLabel : defaults.quarterLabel,
    quarterStartIso:
      typeof raw.quarterStartIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.quarterStartIso)
        ? raw.quarterStartIso
        : defaults.quarterStartIso,
    totalWeeks:
      typeof raw.totalWeeks === 'number' && Number.isFinite(raw.totalWeeks)
        ? Math.max(12, Math.min(26, Math.round(raw.totalWeeks)))
        : 12,
    sprints: Array.isArray(raw.sprints) && raw.sprints.length > 0 ? raw.sprints : defaults.sprints,
    squads: Array.isArray(raw.squads) && raw.squads.length > 0 ? raw.squads : defaults.squads,
    wipLimits: raw.wipLimits ? { ...defaults.wipLimits, ...raw.wipLimits } : defaults.wipLimits,
    items: raw.items.map((item) => ({
      ...item,
      status: PLAN_ALL_STATUSES.includes(item.status) ? item.status : 'planned',
      startWeek: Math.max(0, Math.min(25, Math.round(Number(item.startWeek) || 0))),
      durationWeeks: Math.max(1, Math.min(16, Math.round(Number(item.durationWeeks) || 1))),
      points: Math.max(0, Math.min(200, Math.round(Number(item.points) || 0))),
      dependencies: Array.isArray(item.dependencies) ? item.dependencies : [],
      subtasks: Array.isArray(item.subtasks) ? item.subtasks : undefined,
      customerRequests: Array.isArray(item.customerRequests) ? item.customerRequests : undefined,
      customFields: item.customFields && typeof item.customFields === 'object' ? item.customFields : undefined,
      targetDateIso:
        typeof item.targetDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.targetDateIso)
          ? item.targetDateIso
          : undefined,
    })),
    showCriticalPath: typeof raw.showCriticalPath === 'boolean' ? raw.showCriticalPath : true,
    updates: Array.isArray(raw.updates) ? raw.updates : defaults.updates,
    releases: Array.isArray(raw.releases) ? raw.releases : defaults.releases,
    rules: Array.isArray(raw.rules) ? raw.rules : defaults.rules,
    savedViews: Array.isArray(raw.savedViews) && raw.savedViews.length > 0 ? raw.savedViews : defaults.savedViews,
    customFieldDefs: Array.isArray(raw.customFieldDefs) ? raw.customFieldDefs : defaults.customFieldDefs,
    slaPolicy: raw.slaPolicy ? { ...DEFAULT_SLA_POLICY, ...raw.slaPolicy } : defaults.slaPolicy,
    activeSprintId: typeof raw.activeSprintId === 'string' ? raw.activeSprintId : defaults.activeSprintId,
    completedSprintHistory: Array.isArray(raw.completedSprintHistory) ? raw.completedSprintHistory : defaults.completedSprintHistory,
    kanbanSwimlane:
      raw.kanbanSwimlane === 'squad' ||
      raw.kanbanSwimlane === 'priority' ||
      raw.kanbanSwimlane === 'kind' ||
      raw.kanbanSwimlane === 'epic'
        ? raw.kanbanSwimlane
        : 'none',
  };
}

// ============================================================================
// Sub-Tasks, RICE/WSJF Scoring, Customer ARR & Git Helpers
// ============================================================================

export function computeSubtaskProgress(item: PlanItem): { done: number; total: number; pct: number } {
  const list = item.subtasks || [];
  if (list.length === 0) return { done: 0, total: 0, pct: 0 };
  const done = list.filter((s) => s.done).length;
  return { done, total: list.length, pct: Math.round((done / list.length) * 100) };
}

export function getDefaultRiceForItem(item: PlanItem): PlanRiceScore {
  if (item.rice) return item.rice;
  const priorityImpact = item.priority === 'p0' ? 3 : item.priority === 'p1' ? 2 : item.priority === 'p2' ? 1 : 0.5;
  const effort = Math.max(0.5, Math.round((item.durationWeeks * 0.8 + item.points * 0.15) * 2) / 2);
  const reach = item.kind === 'epic' ? 1200 : item.kind === 'milestone' ? 2000 : 600;
  return { reach, impact: priorityImpact, confidence: 80, effort };
}

export function computeRiceScore(item: PlanItem): number {
  const r = getDefaultRiceForItem(item);
  const effort = Math.max(0.25, Number(r.effort) || 1);
  const score = (Math.max(0, r.reach) * Math.max(0.1, r.impact) * (Math.max(10, Math.min(100, r.confidence)) / 100)) / effort;
  return Math.round(score * 10) / 10;
}

export function getDefaultWsjfForItem(item: PlanItem): PlanWsjfScore {
  if (item.wsjf) return item.wsjf;
  const baseVal = item.priority === 'p0' ? 9 : item.priority === 'p1' ? 7 : item.priority === 'p2' ? 5 : 3;
  const jobSize = Math.max(1, Math.min(10, Math.round(item.points / 2) || 2));
  return {
    businessValue: baseVal,
    timeCriticality: Math.max(1, baseVal - 1),
    riskReduction: item.kind === 'epic' ? 7 : 5,
    jobSize,
  };
}

export function computeWsjfScore(item: PlanItem): number {
  const w = getDefaultWsjfForItem(item);
  const jobSize = Math.max(1, Number(w.jobSize) || 1);
  const costOfDelay = Math.max(0, w.businessValue) + Math.max(0, w.timeCriticality) + Math.max(0, w.riskReduction);
  return Math.round((costOfDelay / jobSize) * 10) / 10;
}

/**
 * Classifies an item onto a 2x2 Impact (0..100) vs Effort (0..100) matrix.
 * High impact (>= 50) + Low effort (< 50) => Quick Win.
 */
export function classifyPrioritizationQuadrant(impactPct: number, effortPct: number): PlanQuadrantId {
  if (impactPct >= 50 && effortPct < 50) return 'quick_win';
  if (impactPct >= 50 && effortPct >= 50) return 'big_bet';
  if (impactPct < 50 && effortPct < 50) return 'fill_in';
  return 'avoid';
}

export function getNormalizedImpactEffort(item: PlanItem): { impactPct: number; effortPct: number; quadrant: PlanQuadrantId } {
  const rice = getDefaultRiceForItem(item);
  // Impact 0.25..3 mapped onto 12..96%
  const impactPct = Math.max(8, Math.min(96, Math.round((rice.impact / 3) * 90 + 6)));
  // Effort 0.5..8+ mapped onto 10..95%
  const effortPct = Math.max(8, Math.min(96, Math.round((Math.min(8, rice.effort) / 8) * 86 + 8)));
  return {
    impactPct,
    effortPct,
    quadrant: classifyPrioritizationQuadrant(impactPct, effortPct),
  };
}

export function computeTotalCustomerArr(item: PlanItem): number {
  if (!item.customerRequests || item.customerRequests.length === 0) return 0;
  return item.customerRequests.reduce((sum, req) => sum + Math.max(0, Number(req.arrUsd) || 0), 0);
}

export function formatUsdCompact(amount: number): string {
  if (amount <= 0) return '$0';
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${Math.round(amount / 1_000)}k`;
  return `$${Math.round(amount)}`;
}

export function buildGitBranchName(item: Pick<PlanItem, 'key' | 'title' | 'kind'>): string {
  const prefix = item.kind === 'milestone' ? 'release' : /bug|fix|spike|lag|error/i.test(item.title) ? 'fix' : 'feat';
  const keySlug = item.key.toLowerCase().replace(/[^a-z0-9-]+/g, '');
  const titleSlug = item.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36)
    .replace(/-+$/, '');
  return `${prefix}/${keySlug}-${titleSlug || 'work-item'}`;
}

// ============================================================================
// Triage SLA Engine & Duplicate Detector
// ============================================================================

export function evaluateItemSla(
  item: PlanItem,
  policy: PlanSlaPolicy = DEFAULT_SLA_POLICY,
  nowMs: number = Date.now()
): PlanSlaEvaluation {
  if (item.status === 'shipped') {
    return { status: 'none', hoursRemaining: 0, targetHours: 0, label: 'Closed' };
  }
  const targetHours = typeof item.slaHours === 'number' && item.slaHours > 0
    ? item.slaHours
    : item.status === 'triage' || item.priority === 'p0'
    ? policy[item.priority]
    : 0;

  if (!targetHours || !item.createdAtIso) {
    return { status: 'none', hoursRemaining: 0, targetHours: 0, label: 'No SLA' };
  }

  const createdMs = Date.parse(item.createdAtIso);
  if (Number.isNaN(createdMs)) {
    return { status: 'none', hoursRemaining: 0, targetHours, label: 'No SLA' };
  }

  const elapsedHours = (nowMs - createdMs) / 3600_000;
  const hoursRemaining = Math.round((targetHours - elapsedHours) * 10) / 10;

  if (hoursRemaining <= 0) {
    const overdue = Math.abs(hoursRemaining);
    return {
      status: 'breached',
      hoursRemaining,
      targetHours,
      label: `SLA breached ${overdue < 24 ? `${overdue.toFixed(1)}h` : `${Math.round(overdue / 24)}d`}`,
    };
  }
  if (hoursRemaining <= targetHours * 0.25) {
    return {
      status: 'at_risk',
      hoursRemaining,
      targetHours,
      label: `${hoursRemaining.toFixed(1)}h left`,
    };
  }
  return {
    status: 'ok',
    hoursRemaining,
    targetHours,
    label: hoursRemaining < 24 ? `${Math.round(hoursRemaining)}h SLA` : `${Math.round(hoursRemaining / 24)}d SLA`,
  };
}

const DUPLICATE_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'when', 'need', 'across', 'via',
]);

function tokenizeForDuplicate(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !DUPLICATE_STOPWORDS.has(w));
  return new Set(words);
}

export function findPotentialDuplicates(
  target: PlanItem,
  allItems: PlanItem[],
  threshold = 0.28
): PlanDuplicateMatch[] {
  const targetTokens = tokenizeForDuplicate(`${target.title} ${target.description}`);
  if (targetTokens.size === 0) return [];

  const matches: PlanDuplicateMatch[] = [];
  for (const candidate of allItems) {
    if (candidate.id === target.id) continue;
    const candTokens = tokenizeForDuplicate(`${candidate.title} ${candidate.description}`);
    if (candTokens.size === 0) continue;
    let intersection = 0;
    for (const token of targetTokens) {
      if (candTokens.has(token)) intersection += 1;
    }
    const union = targetTokens.size + candTokens.size - intersection;
    const similarity = union > 0 ? intersection / union : 0;
    if (similarity >= threshold) {
      matches.push({ item: candidate, similarity: Math.round(similarity * 100) / 100 });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity).slice(0, 3);
}

// ============================================================================
// Workflow Automation Rules Engine
// ============================================================================

export function applyPlanAutomationRules(
  item: PlanItem,
  rules: PlanAutomationRule[] = []
): { item: PlanItem; triggeredRuleNames: string[] } {
  let next: PlanItem = { ...item };
  const triggeredRuleNames: string[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    let matched = false;

    if (rule.trigger === 'priority_p0') {
      matched = next.priority === 'p0';
    } else if (rule.trigger === 'all_subtasks_done') {
      const prog = computeSubtaskProgress(next);
      matched = prog.total > 0 && prog.done === prog.total && next.status !== 'shipped' && next.status !== 'review';
    } else if (rule.trigger === 'high_arr_50k') {
      matched = computeTotalCustomerArr(next) >= 100000 && next.priority !== 'p0';
    } else if (rule.trigger === 'pr_linked') {
      matched = Boolean(next.prUrl && next.prUrl.trim()) && (next.status === 'planned' || next.status === 'backlog');
    }

    if (!matched) continue;

    if (rule.action === 'set_sla_4h' && next.slaHours !== 4) {
      next = { ...next, slaHours: 4, createdAtIso: next.createdAtIso || new Date().toISOString() };
      triggeredRuleNames.push(rule.name);
    } else if (rule.action === 'move_to_review' && next.status !== 'review') {
      next = { ...next, status: 'review' };
      triggeredRuleNames.push(rule.name);
    } else if (rule.action === 'escalate_p0' && next.priority !== 'p0') {
      next = { ...next, priority: 'p0' };
      triggeredRuleNames.push(rule.name);
    } else if (rule.action === 'set_in_progress' && next.status !== 'in_progress') {
      next = { ...next, status: 'in_progress' };
      triggeredRuleNames.push(rule.name);
    }
  }

  return { item: next, triggeredRuleNames };
}

// ============================================================================
// Dependency DAG & Conflict Analysis
// ============================================================================

/**
 * Returns true if adding `proposedBlockerId` as an upstream dependency of `itemId`
 * would introduce a self-loop or directed cycle.
 */
export function wouldCreateDependencyCycle(
  items: PlanItem[],
  itemId: string,
  proposedBlockerId: string
): boolean {
  if (itemId === proposedBlockerId) return true;
  const byId = new Map<string, PlanItem>();
  for (const item of items) byId.set(item.id, item);

  const visited = new Set<string>();
  const stack = [proposedBlockerId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === itemId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    const node = byId.get(curr);
    if (!node) continue;
    for (const depId of node.dependencies) {
      if (!visited.has(depId)) stack.push(depId);
    }
  }
  return false;
}

/**
 * Analyzes all Finish-to-Start dependencies, detects schedule overlaps (conflicts),
 * and computes the longest dependency chain (Critical Path).
 */
export function analyzePlanDependencies(items: PlanItem[]): PlanDependencyAnalysis {
  const byId = new Map<string, PlanItem>();
  for (const item of items) byId.set(item.id, item);

  const edges: PlanDependencyEdge[] = [];
  const conflictEdges: PlanDependencyEdge[] = [];
  const conflictItemIds = new Set<string>();

  for (const target of items) {
    for (const blockerId of target.dependencies) {
      const blocker = byId.get(blockerId);
      if (!blocker) continue;
      const blockerEnd = blocker.startWeek + blocker.durationWeeks;
      const overlapWeeks = Math.max(0, blockerEnd - target.startWeek);
      const isConflict = overlapWeeks > 0;
      const edge: PlanDependencyEdge = {
        fromId: blocker.id,
        toId: target.id,
        isConflict,
        overlapWeeks,
        isCrossSquad: blocker.squadId !== target.squadId,
      };
      edges.push(edge);
      if (isConflict) {
        conflictEdges.push(edge);
        conflictItemIds.add(blocker.id);
        conflictItemIds.add(target.id);
      }
    }
  }

  const memo = new Map<string, { len: number; prev: string | null }>();
  const visiting = new Set<string>();

  const longestEndingAt = (id: string): { len: number; prev: string | null } => {
    const cached = memo.get(id);
    if (cached) return cached;
    const item = byId.get(id);
    if (!item || visiting.has(id)) return { len: 0, prev: null };
    visiting.add(id);

    let bestPrev: string | null = null;
    let bestUpstream = 0;
    for (const depId of item.dependencies) {
      if (!byId.has(depId)) continue;
      const res = longestEndingAt(depId);
      if (res.len > bestUpstream) {
        bestUpstream = res.len;
        bestPrev = depId;
      }
    }

    visiting.delete(id);
    const out = { len: bestUpstream + item.durationWeeks, prev: bestPrev };
    memo.set(id, out);
    return out;
  };

  let maxLen = 0;
  let endNodeId: string | null = null;
  for (const item of items) {
    const res = longestEndingAt(item.id);
    if (res.len > maxLen) {
      maxLen = res.len;
      endNodeId = item.id;
    }
  }

  const criticalItemIds = new Set<string>();
  let cursor = endNodeId;
  let guard = 0;
  while (cursor && guard < items.length + 2) {
    criticalItemIds.add(cursor);
    cursor = memo.get(cursor)?.prev ?? null;
    guard += 1;
  }

  return {
    edges,
    conflictEdges,
    conflictItemIds,
    criticalItemIds,
    criticalPathWeeks: maxLen,
  };
}

/**
 * Resolves all Finish-to-Start schedule conflicts by cascading dependent items
 * forward so every item starts at or after its latest blocker's finish week.
 */
export function autoResolveConflicts(items: PlanItem[]): {
  items: PlanItem[];
  shiftedCount: number;
  requiredWeeks: number;
} {
  const next = items.map((item) => ({ ...item, dependencies: [...item.dependencies] }));
  const byId = new Map<string, PlanItem>();
  for (const item of next) byId.set(item.id, item);

  const shifted = new Set<string>();
  const maxPasses = next.length + 2;
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const item of next) {
      let minStart = item.startWeek;
      for (const depId of item.dependencies) {
        const blocker = byId.get(depId);
        if (!blocker) continue;
        const blockerEnd = blocker.startWeek + blocker.durationWeeks;
        if (blockerEnd > minStart) {
          minStart = blockerEnd;
        }
      }
      if (minStart > item.startWeek) {
        item.startWeek = minStart;
        shifted.add(item.id);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const requiredWeeks = next.reduce(
    (maxW, item) => Math.max(maxW, item.startWeek + item.durationWeeks),
    12
  );

  return { items: next, shiftedCount: shifted.size, requiredWeeks };
}

/**
 * Cascade-shifts downstream dependent tasks forward when an upstream blocker moves or is in conflict.
 * If upstreamItemId is provided, only transitive dependents of that item are pushed forward.
 * If upstreamItemId is omitted, all items that have blocker schedule conflicts are pushed forward.
 */
export function cascadeShiftDownstream(
  items: PlanItem[],
  upstreamItemId?: string
): {
  items: PlanItem[];
  shiftedCount: number;
  maxShiftWeeks: number;
  requiredWeeks: number;
} {
  const next = items.map((item) => ({ ...item, dependencies: [...item.dependencies] }));
  const byId = new Map<string, PlanItem>();
  for (const item of next) byId.set(item.id, item);

  let targetScope: Set<string> | null = null;
  if (upstreamItemId) {
    targetScope = new Set<string>();
    const queue = [upstreamItemId];
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      for (const candidate of next) {
        if (candidate.dependencies.includes(currentId) && !targetScope.has(candidate.id)) {
          targetScope.add(candidate.id);
          queue.push(candidate.id);
        }
      }
    }
  }

  const shifted = new Set<string>();
  let maxShiftWeeks = 0;
  const maxPasses = next.length + 2;

  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const item of next) {
      if (targetScope && !targetScope.has(item.id)) continue;
      let minStart = item.startWeek;
      for (const depId of item.dependencies) {
        const blocker = byId.get(depId);
        if (!blocker) continue;
        const blockerEnd = blocker.startWeek + blocker.durationWeeks;
        if (blockerEnd > minStart) {
          minStart = blockerEnd;
        }
      }
      if (minStart > item.startWeek) {
        const delta = minStart - item.startWeek;
        if (delta > maxShiftWeeks) maxShiftWeeks = delta;
        item.startWeek = minStart;
        shifted.add(item.id);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const requiredWeeks = next.reduce(
    (maxW, item) => Math.max(maxW, item.startWeek + item.durationWeeks),
    12
  );

  return { items: next, shiftedCount: shifted.size, maxShiftWeeks, requiredWeeks };
}

export function computeSquadSprintLoad(
  items: PlanItem[],
  squads: PlanSquad[],
  sprints: PlanSprint[]
): SquadSprintLoadCell[] {
  const activeItems = items.filter((i) => i.status !== 'triage');
  const cells: SquadSprintLoadCell[] = [];
  for (const squad of squads) {
    for (const sprint of sprints) {
      const sprintItems = activeItems.filter(
        (item) =>
          item.squadId === squad.id &&
          item.startWeek >= sprint.startWeek &&
          item.startWeek < sprint.endWeek
      );
      const allocatedPoints = sprintItems.reduce((sum, i) => sum + i.points, 0);
      cells.push({
        squadId: squad.id,
        sprintId: sprint.id,
        items: sprintItems,
        allocatedPoints,
        capacity: squad.capacityPerSprint,
        overloaded: allocatedPoints > squad.capacityPerSprint,
      });
    }
  }
  return cells;
}

export function computePlanMetrics(
  items: PlanItem[],
  wipLimits: Record<PlanStatus, number | null>
): PlanSummaryMetrics {
  const analysis = analyzePlanDependencies(items);
  const byStatus = {} as PlanSummaryMetrics['byStatus'];
  for (const st of PLAN_ALL_STATUSES) {
    const group = items.filter((i) => i.status === st);
    const limit = wipLimits[st] ?? null;
    byStatus[st] = {
      count: group.length,
      points: group.reduce((s, i) => s + i.points, 0),
      wipLimit: limit,
      wipExceeded: limit !== null && group.length > limit,
    };
  }
  const activeItems = items.filter((i) => i.status !== 'triage');
  const totalPoints = activeItems.reduce((s, i) => s + i.points, 0);
  const shippedPoints = byStatus.shipped.points;
  const completionPct = totalPoints > 0 ? Math.round((shippedPoints / totalPoints) * 100) : 0;
  const totalCustomerArr = items.reduce((s, i) => s + computeTotalCustomerArr(i), 0);

  return {
    totalItems: items.length,
    activeItems: activeItems.length,
    triageCount: byStatus.triage.count,
    totalPoints,
    shippedPoints,
    completionPct,
    conflictCount: analysis.conflictEdges.length,
    totalCustomerArr,
    byStatus,
  };
}

// ============================================================================
// Sprint Cycles, Burndown, Burnup, Velocity & Rollover Analytics
// ============================================================================

export function computeSprintInsights(state: PlanState): PlanSprintInsights {
  const activeItems = state.items.filter((i) => i.status !== 'triage');
  const activeSprint =
    state.sprints.find((s) => s.id === state.activeSprintId) ||
    state.sprints[Math.min(2, state.sprints.length - 1)] ||
    DEFAULT_PLAN_SPRINTS[0];

  const activeSprintItems = activeItems.filter(
    (item) => item.startWeek >= activeSprint.startWeek && item.startWeek < activeSprint.endWeek
  );
  const committedPoints = Math.max(
    1,
    activeSprintItems.reduce((s, i) => s + i.points, 0) ||
      activeItems.filter((i) => i.status === 'in_progress' || i.status === 'review').reduce((s, i) => s + i.points, 0)
  );
  const completedInSprint = activeSprintItems.reduce((sum, item) => {
    if (item.status === 'shipped') return sum + item.points;
    if (item.status === 'review') return sum + Math.round(item.points * 0.75);
    if (item.status === 'in_progress') {
      const sub = computeSubtaskProgress(item);
      const frac = sub.total > 0 ? sub.pct / 100 : 0.35;
      return sum + Math.round(item.points * frac);
    }
    return sum;
  }, 0);
  const remainingPoints = Math.max(0, committedPoints - completedInSprint);

  // 10-day sprint burndown curve (ideal straight line vs realistic actual trajectory ending at current remaining)
  const totalDays = 10;
  const currentDay = 6;
  const burndown: PlanBurndownPoint[] = [];
  for (let d = 0; d <= totalDays; d++) {
    const idealRemaining = Math.round((committedPoints * (1 - d / totalDays)) * 10) / 10;
    let actualRemaining: number;
    if (d === 0) {
      actualRemaining = committedPoints;
    } else if (d <= currentDay) {
      const t = d / currentDay;
      // Slightly realistic step-down curve
      const ease = t < 0.4 ? t * 0.65 : 0.26 + (t - 0.4) * 1.233;
      actualRemaining = Math.max(remainingPoints, Math.round((committedPoints - (committedPoints - remainingPoints) * Math.min(1, ease)) * 10) / 10);
    } else {
      // Projected flat/slight tail based on remaining
      actualRemaining = remainingPoints;
    }
    burndown.push({ day: d, label: `D${d}`, idealRemaining, actualRemaining });
  }

  // Velocity across sprints (combining historical snapshots + current schedule)
  const historyMap = new Map((state.completedSprintHistory || []).map((h) => [h.sprintId, h]));
  const totalCapacity = state.squads.reduce((s, sq) => s + sq.capacityPerSprint, 0);
  const velocity: PlanVelocityPoint[] = state.sprints.map((sp) => {
    const hist = historyMap.get(sp.id);
    if (hist) {
      return {
        sprintId: sp.id,
        sprintLabel: sp.shortLabel,
        committed: hist.committedPoints,
        completed: hist.completedPoints,
        capacity: totalCapacity,
      };
    }
    const spItems = activeItems.filter((i) => i.startWeek >= sp.startWeek && i.startWeek < sp.endWeek);
    const committed = spItems.reduce((s, i) => s + i.points, 0);
    const completed = spItems.reduce((s, i) => {
      if (i.status === 'shipped') return s + i.points;
      if (i.status === 'review') return s + Math.round(i.points * 0.8);
      return s;
    }, 0);
    return {
      sprintId: sp.id,
      sprintLabel: sp.shortLabel,
      committed,
      completed,
      capacity: totalCapacity,
    };
  });

  // Cumulative scope burnup across sprints
  let runningScope = 0;
  let runningCompleted = 0;
  const burnup: PlanBurnupPoint[] = velocity.map((v) => {
    runningScope += v.committed;
    runningCompleted += v.completed;
    return {
      sprintLabel: v.sprintLabel,
      totalScope: runningScope,
      completedPoints: runningCompleted,
    };
  });

  const nonZeroVel = velocity.filter((v) => v.completed > 0);
  const avgVelocity = nonZeroVel.length > 0
    ? Math.round(nonZeroVel.reduce((s, v) => s + v.completed, 0) / nonZeroVel.length)
    : 0;

  // Estimate vs Actual accuracy
  const measuredItems = activeItems.filter((i) => typeof i.actualPoints === 'number' && i.actualPoints > 0 && i.points > 0);
  const estimateAccuracyPct = measuredItems.length > 0
    ? Math.round(
        (measuredItems.reduce((acc, i) => {
          const ratio = 1 - Math.min(1, Math.abs((i.actualPoints || i.points) - i.points) / Math.max(1, i.points));
          return acc + ratio;
        }, 0) /
          measuredItems.length) *
          100
      )
    : 92;

  // Cycle time averages by active workflow status
  const baseDaysByStatus: Record<PlanStatus, number> = {
    triage: 0.6,
    backlog: 6.4,
    planned: 3.2,
    in_progress: 4.8,
    review: 1.5,
    shipped: 0,
  };
  const cycleTimeDaysByStatus = PLAN_STATUS_ORDER.filter((s) => s !== 'shipped').map((st) => {
    const group = activeItems.filter((i) => i.status === st);
    const avgPts = group.length > 0 ? group.reduce((s, i) => s + i.points, 0) / group.length : 5;
    const avgDays = Math.round((baseDaysByStatus[st] * (0.75 + avgPts / 20)) * 10) / 10;
    return { status: st, label: PLAN_STATUS_LABELS[st], avgDays, count: group.length };
  });

  // Per-owner workload balance
  const ownerMap = new Map<string, PlanOwnerWorkload>();
  for (const item of activeItems) {
    const owner = item.owner?.trim() || 'Unassigned';
    const curr = ownerMap.get(owner) || { owner, itemCount: 0, activePoints: 0, shippedPoints: 0, overloaded: false };
    curr.itemCount += 1;
    if (item.status === 'shipped') curr.shippedPoints += item.points;
    else curr.activePoints += item.points;
    ownerMap.set(owner, curr);
  }
  const ownerWorkload = Array.from(ownerMap.values())
    .map((o) => ({ ...o, overloaded: o.activePoints > 16 }))
    .sort((a, b) => b.activePoints - a.activePoints);

  return {
    activeSprint,
    activeSprintItems,
    committedPoints,
    completedPoints: completedInSprint,
    remainingPoints,
    burndown,
    burnup,
    velocity,
    avgVelocity,
    estimateAccuracyPct,
    cycleTimeDaysByStatus,
    ownerWorkload,
  };
}

/**
 * Completes the active sprint: records a velocity snapshot, rolls all unfinished items
 * in that sprint forward into the next sprint, and advances `activeSprintId`.
 */
export function rolloverActiveSprint(state: PlanState): {
  state: PlanState;
  rolledOverCount: number;
  completedPoints: number;
  nextSprintName: string;
} {
  const sprints = state.sprints.length > 0 ? state.sprints : DEFAULT_PLAN_SPRINTS;
  const activeIdx = Math.max(
    0,
    sprints.findIndex((s) => s.id === state.activeSprintId)
  );
  const currSprint = sprints[activeIdx];
  const nextSprint = sprints[Math.min(sprints.length - 1, activeIdx + 1)];

  const inSprint = state.items.filter(
    (item) =>
      item.status !== 'triage' &&
      item.startWeek >= currSprint.startWeek &&
      item.startWeek < currSprint.endWeek
  );
  const committedPoints = inSprint.reduce((s, i) => s + i.points, 0);
  const completedPoints = inSprint.filter((i) => i.status === 'shipped').reduce((s, i) => s + i.points, 0);

  let rolledOverCount = 0;
  const nextItems = state.items.map((item) => {
    if (
      item.status !== 'triage' &&
      item.status !== 'shipped' &&
      item.startWeek >= currSprint.startWeek &&
      item.startWeek < currSprint.endWeek &&
      nextSprint.id !== currSprint.id
    ) {
      rolledOverCount += 1;
      return { ...item, startWeek: nextSprint.startWeek };
    }
    return item;
  });

  const snapshot: PlanSprintSnapshot = {
    sprintId: currSprint.id,
    sprintName: currSprint.name,
    committedPoints,
    completedPoints,
    rolledOverCount,
    closedAt: new Date().toISOString().slice(0, 10),
  };

  const prevHistory = (state.completedSprintHistory || []).filter((h) => h.sprintId !== currSprint.id);

  return {
    state: {
      ...state,
      items: nextItems,
      activeSprintId: nextSprint.id,
      completedSprintHistory: [...prevHistory, snapshot],
    },
    rolledOverCount,
    completedPoints,
    nextSprintName: nextSprint.name,
  };
}

// ============================================================================
// Weekly Updates, Releases & Item Templates
// ============================================================================

export function buildAutoUpdateDraft(state: PlanState): Omit<PlanHealthUpdate, 'id'> {
  const metrics = computePlanMetrics(state.items, state.wipLimits);
  const shipped = state.items.filter((i) => i.status === 'shipped');
  const inReview = state.items.filter((i) => i.status === 'review');
  const breachedTriage = state.items.filter(
    (i) => i.status === 'triage' && evaluateItemSla(i, state.slaPolicy).status === 'breached'
  );

  const health: PlanHealthStatus =
    metrics.conflictCount >= 2 || breachedTriage.length >= 2
      ? 'off_track'
      : metrics.conflictCount > 0 || breachedTriage.length > 0
      ? 'at_risk'
      : 'on_track';

  const summaryParts = [
    `${metrics.completionPct}% quarter points shipped (${metrics.shippedPoints}/${metrics.totalPoints} pts).`,
    shipped.length > 0 ? `Completed: ${shipped.map((i) => `${i.key} ${i.title}`).join('; ')}.` : 'No items shipped yet this cycle.',
    inReview.length > 0 ? `In review: ${inReview.map((i) => i.key).join(', ')}.` : '',
    metrics.conflictCount > 0 ? `Attention needed: ${metrics.conflictCount} finish-to-start schedule conflict(s) open.` : 'Dependency graph is conflict-free.',
    breachedTriage.length > 0 ? `${breachedTriage.length} triage item(s) exceeded SLA target.` : '',
  ].filter(Boolean);

  return {
    dateLabel: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    health,
    summary: summaryParts.join(' '),
    shippedKeys: shipped.map((i) => i.key),
    conflictCount: metrics.conflictCount,
    author: 'Team Lead',
  };
}

export function compileReleaseChangelogMarkdown(
  projectTitle: string,
  release: PlanRelease,
  items: PlanItem[]
): string {
  const linked = items.filter((i) => release.itemIds.includes(i.id) || i.releaseVersion === release.version);
  const epics = linked.filter((i) => i.kind === 'epic');
  const tasks = linked.filter((i) => i.kind === 'task');
  const milestones = linked.filter((i) => i.kind === 'milestone');

  const lines: string[] = [
    `# ${projectTitle} — Release ${release.version} (${release.dateLabel})`,
    '',
    release.notes || 'Production release summary.',
    '',
  ];

  if (epics.length > 0) {
    lines.push('## Highlights & Features', '');
    for (const item of epics) {
      lines.push(`- **${item.key}** — ${item.title}: ${item.description}`);
    }
    lines.push('');
  }
  if (tasks.length > 0) {
    lines.push('## Improvements & Fixes', '');
    for (const item of tasks) {
      lines.push(`- **${item.key}** — ${item.title}`);
    }
    lines.push('');
  }
  if (milestones.length > 0) {
    lines.push('## Milestones Reached', '');
    for (const item of milestones) {
      lines.push(`- **${item.key}** — ${item.title}`);
    }
    lines.push('');
  }
  if (linked.length === 0) {
    lines.push('_No items linked to this release yet._');
  }
  return lines.join('\n');
}

export type PlanItemTemplateKind = 'task' | 'epic' | 'bug' | 'security';

export function createItemFromTemplate(
  template: PlanItemTemplateKind,
  squads: PlanSquad[],
  existingItems: PlanItem[],
  status: PlanStatus = 'planned'
): PlanItem {
  const key = getNextPlanKey(existingItems);
  const id = `pln_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const defaultSquad = squads[0]?.id || 'sq_platform';
  const nowIso = new Date().toISOString();

  if (template === 'epic') {
    return {
      id,
      key,
      title: 'New Product Epic',
      description: 'Goal:\n- Define measurable user outcome\n\nScope:\n- Backend contract + UI workflow + rollout telemetry',
      kind: 'epic',
      status,
      priority: 'p1',
      squadId: squads[1]?.id || defaultSquad,
      owner: 'Unassigned',
      startWeek: 2,
      durationWeeks: 3,
      points: 13,
      dependencies: [],
      createdAtIso: nowIso,
      rice: { reach: 1000, impact: 2, confidence: 80, effort: 3 },
      wsjf: { businessValue: 8, timeCriticality: 6, riskReduction: 6, jobSize: 5 },
      subtasks: [
        { id: `st_${id}_1`, title: 'Author RFC & success metrics', done: false },
        { id: `st_${id}_2`, title: 'Implement core vertical slice', done: false },
        { id: `st_${id}_3`, title: 'QA verification & staged rollout', done: false },
      ],
    };
  }
  if (template === 'bug') {
    return {
      id,
      key,
      title: 'Bug: Reproduce & patch edge-case regression',
      description: 'Steps to reproduce:\n1.\n2.\n\nExpected vs Actual:\n- ',
      kind: 'task',
      status: status === 'planned' ? 'triage' : status,
      priority: 'p0',
      squadId: defaultSquad,
      owner: 'Unassigned',
      startWeek: 2,
      durationWeeks: 1,
      points: 3,
      dependencies: [],
      slaHours: 4,
      createdAtIso: nowIso,
      rice: { reach: 400, impact: 3, confidence: 100, effort: 0.5 },
      wsjf: { businessValue: 7, timeCriticality: 10, riskReduction: 8, jobSize: 1 },
      subtasks: [
        { id: `st_${id}_1`, title: 'Add failing regression test', done: false },
        { id: `st_${id}_2`, title: 'Deploy fix & verify telemetry', done: false },
      ],
    };
  }
  if (template === 'security') {
    return {
      id,
      key,
      title: 'Security Audit: Threat Model & Access Controls',
      description: 'Verify authentication boundaries, rate limits, secret hygiene, and audit log coverage.',
      kind: 'task',
      status,
      priority: 'p0',
      squadId: squads[3]?.id || defaultSquad,
      owner: 'Sora M.',
      startWeek: 3,
      durationWeeks: 2,
      points: 5,
      dependencies: [],
      slaHours: 24,
      createdAtIso: nowIso,
      rice: { reach: 800, impact: 3, confidence: 100, effort: 1.5 },
      wsjf: { businessValue: 6, timeCriticality: 9, riskReduction: 10, jobSize: 2 },
      subtasks: [
        { id: `st_${id}_1`, title: 'OWASP & RBAC permission check', done: false },
        { id: `st_${id}_2`, title: 'Penetration test sign-off', done: false },
      ],
    };
  }

  return {
    id,
    key,
    title: 'New Delivery Item',
    description: 'Define scope, acceptance criteria, and linked artifacts.',
    kind: 'task',
    status,
    priority: 'p2',
    squadId: defaultSquad,
    owner: 'Unassigned',
    startWeek: 2,
    durationWeeks: 2,
    points: 5,
    dependencies: [],
    createdAtIso: nowIso,
    rice: { reach: 500, impact: 1, confidence: 80, effort: 1.5 },
    wsjf: { businessValue: 5, timeCriticality: 5, riskReduction: 4, jobSize: 3 },
  };
}

// ============================================================================
// Keys, Formatting, CSV & Markdown Exporters
// ============================================================================

export function getDefaultQuarterStartIso(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const utcDay = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  // Anchor Week 4 (Sprint 15 active sprint) on the current week's Monday
  const week0Monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMonday - 28));
  return week0Monday.toISOString().slice(0, 10);
}

export function getWeekStartDate(weekIndex: number, quarterStartIso?: string): Date {
  const baseIso =
    quarterStartIso && /^\d{4}-\d{2}-\d{2}$/.test(quarterStartIso)
      ? quarterStartIso
      : getDefaultQuarterStartIso();
  const [y, m, day] = baseIso.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, (m || 1) - 1, (day || 1) + Math.max(0, weekIndex) * 7));
}

export function formatWeekCalendarDate(weekIndex: number, quarterStartIso?: string): string {
  const dt = getWeekStartDate(weekIndex, quarterStartIso);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function getItemTargetDateIso(item: PlanItem, quarterStartIso?: string): string {
  if (item.targetDateIso && /^\d{4}-\d{2}-\d{2}$/.test(item.targetDateIso)) {
    return item.targetDateIso;
  }
  const base = getWeekStartDate(item.startWeek, quarterStartIso);
  const offsetDays = Math.max(1, item.durationWeeks * 7 - 3);
  const end = new Date(base.getTime() + offsetDays * 86400_000);
  return end.toISOString().slice(0, 10);
}

export function computeItemReadinessPct(item: PlanItem, allItems: PlanItem[]): number {
  if (item.status === 'shipped') return 100;
  const sub = computeSubtaskProgress(item);
  if (sub.total > 0) return sub.pct;

  const byId = new Map(allItems.map((i) => [i.id, i]));
  const blockers = item.dependencies.map((id) => byId.get(id)).filter((b): b is PlanItem => Boolean(b));
  const statusWeight: Record<PlanStatus, number> = {
    triage: 0,
    backlog: 10,
    planned: 25,
    in_progress: 60,
    review: 85,
    shipped: 100,
  };
  if (blockers.length > 0) {
    const sum = blockers.reduce((acc, b) => acc + statusWeight[b.status], 0) + statusWeight[item.status];
    return Math.round(sum / (blockers.length + 1));
  }
  return statusWeight[item.status];
}

export interface MilestoneCountdownEvaluation {
  targetDateIso: string;
  dateLabel: string;
  daysRemaining: number;
  status: 'shipped' | 'overdue' | 'soon' | 'on_track';
  countdownLabel: string;
  readinessPct: number;
}

export function evaluateMilestoneCountdown(
  item: PlanItem,
  allItems: PlanItem[],
  quarterStartIso?: string,
  nowMs: number = Date.now()
): MilestoneCountdownEvaluation {
  const targetDateIso = getItemTargetDateIso(item, quarterStartIso);
  const [y, m, d] = targetDateIso.split('-').map((n) => parseInt(n, 10));
  const targetDateUtc = Date.UTC(y, (m || 1) - 1, d || 1);
  const todayUtc = (() => {
    const dt = new Date(nowMs);
    return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  })();
  const daysRemaining = Math.round((targetDateUtc - todayUtc) / 86400_000);
  const dateLabel = new Date(targetDateUtc).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const readinessPct = computeItemReadinessPct(item, allItems);

  if (item.status === 'shipped') {
    return {
      targetDateIso,
      dateLabel,
      daysRemaining,
      status: 'shipped',
      countdownLabel: `Shipped · ${dateLabel}`,
      readinessPct: 100,
    };
  }
  if (daysRemaining < 0) {
    return {
      targetDateIso,
      dateLabel,
      daysRemaining,
      status: 'overdue',
      countdownLabel: `${Math.abs(daysRemaining)}d overdue`,
      readinessPct,
    };
  }
  if (daysRemaining === 0) {
    return {
      targetDateIso,
      dateLabel,
      daysRemaining: 0,
      status: 'soon',
      countdownLabel: 'Due today',
      readinessPct,
    };
  }
  if (daysRemaining <= 7) {
    return {
      targetDateIso,
      dateLabel,
      daysRemaining,
      status: 'soon',
      countdownLabel: `${daysRemaining}d left`,
      readinessPct,
    };
  }
  return {
    targetDateIso,
    dateLabel,
    daysRemaining,
    status: 'on_track',
    countdownLabel: `${daysRemaining}d left`,
    readinessPct,
  };
}

export function getNextPlanKey(items: PlanItem[]): string {
  let maxNum = 100;
  for (const item of items) {
    const m = /PLN-(\d+)/i.exec(item.key);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `PLN-${maxNum + 1}`;
}

export function formatWeekLabel(weekIndex: number, quarterStartIso?: string): string {
  if (quarterStartIso && /^\d{4}-\d{2}-\d{2}$/.test(quarterStartIso)) {
    const dt = getWeekStartDate(weekIndex, quarterStartIso);
    const month = dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const weekInMonth = Math.floor((dt.getUTCDate() - 1) / 7) + 1;
    return `${month} W${weekInMonth}`;
  }
  const months = ['Jul', 'Jul', 'Jul', 'Jul', 'Aug', 'Aug', 'Aug', 'Aug', 'Sep', 'Sep', 'Sep', 'Sep', 'Oct', 'Oct', 'Oct', 'Oct'];
  const month = months[weekIndex] || `W${weekIndex + 1}`;
  const weekInMonth = (weekIndex % 4) + 1;
  return `${month} W${weekInMonth}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPlanToCsv(items: PlanItem[], squads: PlanSquad[]): string {
  const squadName = new Map(squads.map((s) => [s.id, s.name]));
  const keyById = new Map(items.map((i) => [i.id, i.key]));
  const header = [
    'Key',
    'Title',
    'Kind',
    'Status',
    'Priority',
    'Squad',
    'Owner',
    'StartWeek',
    'DurationWeeks',
    'Points',
    'Dependencies',
    'RiceScore',
    'CustomerArrUsd',
    'TargetDate',
    'Description',
  ];
  const rows = items.map((item) =>
    [
      item.key,
      item.title,
      item.kind,
      item.status,
      item.priority,
      squadName.get(item.squadId) || item.squadId,
      item.owner,
      item.startWeek + 1,
      item.durationWeeks,
      item.points,
      item.dependencies.map((id) => keyById.get(id) || id).join(';'),
      computeRiceScore(item),
      computeTotalCustomerArr(item),
      item.targetDateIso || '',
      item.description || '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

function parseRfc4180Csv(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"' && cleaned[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function normalizeCsvStatus(raw: string): PlanStatus {
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (PLAN_ALL_STATUSES.includes(s as PlanStatus)) return s as PlanStatus;
  if (['todo', 'to_do', 'ready', 'open', 'unstarted', 'upcoming'].includes(s)) return 'planned';
  if (['doing', 'started', 'active', 'inprogress', 'wip'].includes(s)) return 'in_progress';
  if (['in_review', 'qa', 'testing', 'code_review'].includes(s)) return 'review';
  if (['done', 'completed', 'complete', 'closed', 'ship', 'released', 'resolved'].includes(s)) return 'shipped';
  if (['inbox', 'intake'].includes(s)) return 'triage';
  if (['icebox', 'later'].includes(s)) return 'backlog';
  return 'planned';
}

function normalizeCsvPriority(raw: string): PlanPriority {
  const p = raw.trim().toLowerCase();
  if (!p) return 'p2';
  if (['p0', '0', 'urgent', 'critical', 'highest', 'blocker'].includes(p) || p.startsWith('p0')) return 'p0';
  if (['p1', '1', 'high'].includes(p) || p.startsWith('p1')) return 'p1';
  if (['p2', '2', 'medium', 'normal'].includes(p) || p.startsWith('p2')) return 'p2';
  if (['p3', '3', 'low', 'lowest', 'minor'].includes(p) || p.startsWith('p3')) return 'p3';
  return 'p2';
}

function parseBoundedStartWeek(raw: string, quarterStartIso?: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 1;
  // ISO date string like 2026-08-01 -> convert relative to quarter start and clamp
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsedMs = Date.parse(trimmed.slice(0, 10));
    if (!Number.isNaN(parsedMs)) {
      const qStartMs = getWeekStartDate(0, quarterStartIso).getTime();
      const diffWeeks = Math.round((parsedMs - qStartMs) / (7 * 86400_000));
      return Math.max(0, Math.min(23, diffWeeks));
    }
    return 1;
  }
  // Week label like "W4" or "4"
  const numMatch = /^\s*w?(-?\d+)\s*$/i.exec(trimmed);
  if (numMatch) {
    const num = parseInt(numMatch[1], 10);
    // Reject obvious years (e.g. 2026) or out-of-range numbers
    if (num >= 1 && num <= 26) return num - 1;
    return 1;
  }
  return 1;
}

export function parsePlanCsvToItems(
  csvText: string,
  squads: PlanSquad[],
  existingItems: PlanItem[],
  quarterStartIso?: string
): PlanItem[] {
  const rows = parseRfc4180Csv(csvText);
  if (rows.length === 0) return [];

  const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');
  const KNOWN_HEADERS = new Set([
    'key', 'id', 'identifier', 'issuekey',
    'title', 'summary', 'name', 'issue',
    'kind', 'type', 'issuetype',
    'status', 'state',
    'priority',
    'squad', 'team', 'department',
    'owner', 'assignee', 'lead',
    'startweek', 'start', 'week',
    'durationweeks', 'duration', 'weeks',
    'points', 'estimate', 'storypoints', 'pts',
    'dependencies', 'blockedby',
    'ricescore', 'rice',
    'customerarrusd', 'arr', 'customerarr',
    'targetdate', 'duedate', 'deadline',
    'created', 'createdat', 'createdatiso',
    'description', 'notes', 'body',
  ]);

  const firstRowNormalized = rows[0].map(normHeader);
  const hasHeaderRow = firstRowNormalized.some((h) => KNOWN_HEADERS.has(h));
  const dataRows = hasHeaderRow ? rows.slice(1) : rows;
  if (dataRows.length === 0) return [];

  const headerIndex = new Map<string, number>();
  if (hasHeaderRow) {
    firstRowNormalized.forEach((h, idx) => {
      if (h && !headerIndex.has(h)) headerIndex.set(h, idx);
    });
  }

  const pickByHeader = (cols: string[], aliases: string[], positionalIdx?: number): string => {
    if (hasHeaderRow) {
      for (const alias of aliases) {
        const idx = headerIndex.get(alias);
        if (idx !== undefined && cols[idx] !== undefined) {
          return cols[idx];
        }
      }
      return '';
    }
    return positionalIdx !== undefined && cols[positionalIdx] !== undefined ? cols[positionalIdx] : '';
  };

  const defaultSquadId = squads[0]?.id || 'sq_platform';
  const imported: PlanItem[] = [];
  const rawDepsByIndex: string[] = [];
  let runningItems = [...existingItems];
  const baseTs = Date.now();

  for (let i = 0; i < dataRows.length; i++) {
    const cols = dataRows[i];
    const rawTitle = pickByHeader(cols, ['title', 'summary', 'name', 'issue'], 1) || (!hasHeaderRow ? cols[0] : '');
    const title = rawTitle.trim();
    if (!title) continue;

    const rawKey = pickByHeader(cols, ['key', 'identifier', 'id', 'issuekey'], 0).trim();
    const key = /^[A-Z]{1,12}-\d+$/i.test(rawKey)
      ? rawKey.toUpperCase()
      : getNextPlanKey(runningItems);

    const rawKind = pickByHeader(cols, ['kind', 'type', 'issuetype'], 2).toLowerCase();
    const kind: PlanItemKind =
      rawKind.includes('epic')
        ? 'epic'
        : rawKind.includes('milestone')
        ? 'milestone'
        : 'task';

    const status = normalizeCsvStatus(pickByHeader(cols, ['status', 'state'], 3));
    const priority = normalizeCsvPriority(pickByHeader(cols, ['priority'], 4));

    const rawSquad = pickByHeader(cols, ['squad', 'team', 'department'], 5).trim();
    const squadLower = rawSquad.toLowerCase();
    const squadMatch = rawSquad
      ? squads.find(
          (s) =>
            s.id.toLowerCase() === squadLower ||
            s.name.toLowerCase() === squadLower ||
            s.name.toLowerCase().includes(squadLower) ||
            squadLower.includes(s.name.toLowerCase())
        )
      : undefined;

    const owner = pickByHeader(cols, ['owner', 'assignee', 'lead'], 6).trim() || 'Unassigned';
    const rawStartWeek = pickByHeader(cols, ['startweek', 'start', 'week'], 7);
    const startWeek = parseBoundedStartWeek(rawStartWeek, quarterStartIso);

    const rawDuration = pickByHeader(cols, ['durationweeks', 'duration', 'weeks'], 8);
    const parsedDur = parseInt(rawDuration, 10);
    const durationWeeks = Number.isFinite(parsedDur) && parsedDur >= 1 ? Math.min(12, parsedDur) : 2;

    const rawPoints = pickByHeader(cols, ['points', 'estimate', 'storypoints', 'pts'], 9);
    const parsedPts = parseFloat(rawPoints);
    const points = Number.isFinite(parsedPts) && parsedPts >= 0 ? Math.min(100, Math.round(parsedPts)) : 3;

    const rawDeps = pickByHeader(cols, ['dependencies', 'blockedby'], 10);
    const rawRice = parseFloat(pickByHeader(cols, ['ricescore', 'rice'], 11));
    const rawArr = parseFloat(
      pickByHeader(cols, ['customerarrusd', 'arr', 'customerarr'], 12).replace(/[$,\s]/g, '')
    );
    const rawTargetDate = pickByHeader(cols, ['targetdate', 'duedate', 'deadline'], 13).trim();
    const rawCreated = pickByHeader(cols, ['created', 'createdat', 'createdatiso']).trim();
    const rawDesc = pickByHeader(cols, ['description', 'notes', 'body'], 14).trim();

    const targetDateIso = /^\d{4}-\d{2}-\d{2}/.test(rawTargetDate)
      ? rawTargetDate.slice(0, 10)
      : undefined;
    const createdAtIso =
      rawCreated && !Number.isNaN(Date.parse(rawCreated))
        ? new Date(Date.parse(rawCreated)).toISOString()
        : new Date(baseTs).toISOString();

    const id = `pln_csv_${baseTs}_${i}`;
    const item: PlanItem = {
      id,
      key,
      title,
      description: rawDesc || 'Imported from CSV',
      kind,
      status,
      priority,
      squadId: squadMatch?.id || defaultSquadId,
      owner,
      startWeek,
      durationWeeks,
      points,
      dependencies: [],
      createdAtIso,
      ...(targetDateIso ? { targetDateIso } : {}),
      ...(Number.isFinite(rawArr) && rawArr > 0
        ? {
            customerRequests: [
              {
                id: `cr_csv_${baseTs}_${i}`,
                accountName: 'Imported CSV Demand',
                arrUsd: Math.round(rawArr),
                quote: 'Imported via spreadsheet sync.',
                submittedAt: new Date(baseTs).toISOString().slice(0, 10),
              },
            ],
          }
        : {}),
      ...(Number.isFinite(rawRice) && rawRice > 0
        ? {
            rice: {
              reach: Math.max(50, Math.round(rawRice / 2)),
              impact: 2,
              confidence: 100,
              effort: 1,
            },
          }
        : {}),
    };

    imported.push(item);
    rawDepsByIndex.push(rawDeps);
    runningItems.push(item);
  }

  // Second pass: resolve dependency keys/IDs against both existing items and newly imported items
  const idLookup = new Map<string, string>();
  for (const it of [...existingItems, ...imported]) {
    idLookup.set(it.id.toLowerCase(), it.id);
    idLookup.set(it.key.toLowerCase(), it.id);
  }
  imported.forEach((item, idx) => {
    const rawDeps = rawDepsByIndex[idx];
    if (!rawDeps) return;
    const tokens = rawDeps
      .split(/[;,\s]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const resolvedIds = tokens
      .map((t) => idLookup.get(t))
      .filter((id): id is string => Boolean(id) && id !== item.id);
    item.dependencies = Array.from(new Set(resolvedIds));
  });

  return imported;
}

export function exportPlanToMarkdownDigest(
  title: string,
  state: PlanState,
  options?: { stakeholderSafe?: boolean }
): string {
  const stakeholderSafe = Boolean(options?.stakeholderSafe);
  const visibleItems = stakeholderSafe
    ? state.items.filter((i) => i.status !== 'triage' && !/^bug:/i.test(i.title))
    : state.items;
  const metrics = computePlanMetrics(visibleItems, state.wipLimits);
  const analysis = analyzePlanDependencies(visibleItems);
  const squadMap = new Map(state.squads.map((s) => [s.id, s.name]));
  const itemMap = new Map(visibleItems.map((i) => [i.id, i]));

  const lines: string[] = [
    `# ${title} — ${state.quarterLabel} ${stakeholderSafe ? 'Executive Roadmap' : 'Delivery Digest'}`,
    '',
    `- **Total Work Items**: ${metrics.totalItems}`,
    ...(stakeholderSafe
      ? [`- **Quarter Progress**: ${metrics.completionPct}% complete`]
      : [
          `- **Progress**: ${metrics.shippedPoints} / ${metrics.totalPoints} pts (${metrics.completionPct}% complete)`,
          `- **Critical Path Length**: ${analysis.criticalPathWeeks} weeks`,
          `- **Schedule Conflicts**: ${metrics.conflictCount}`,
          `- **Backed Customer ARR**: ${formatUsdCompact(metrics.totalCustomerArr)}`,
        ]),
    '',
  ];

  if (!stakeholderSafe && analysis.conflictEdges.length > 0) {
    lines.push('## Active Dependency Conflicts', '');
    for (const edge of analysis.conflictEdges) {
      const from = itemMap.get(edge.fromId);
      const to = itemMap.get(edge.toId);
      if (from && to) {
        lines.push(
          `- **${from.key} (${from.title})** overlaps **${to.key} (${to.title})** by ${edge.overlapWeeks}w`
        );
      }
    }
    lines.push('');
  }

  if (stakeholderSafe) {
    lines.push('## Roadmap Milestones', '', '| Initiative | Squad | Status | Target Window |', '| --- | --- | --- | --- |');
    for (const item of visibleItems) {
      const start = formatWeekLabel(item.startWeek);
      const end = formatWeekLabel(item.startWeek + item.durationWeeks - 1);
      lines.push(
        `| ${item.title} | ${squadMap.get(item.squadId) || item.squadId} | ${PLAN_STATUS_LABELS[item.status]} | ${start} – ${end} |`
      );
    }
  } else {
    lines.push('## Delivery Schedule', '', '| Key | Work Item | Squad | Owner | Status | Window | Points | RICE |', '| --- | --- | --- | --- | --- | --- | ---: | ---: |');
    for (const item of visibleItems) {
      const start = formatWeekLabel(item.startWeek);
      const end = formatWeekLabel(item.startWeek + item.durationWeeks - 1);
      lines.push(
        `| ${item.key} | ${item.title} | ${squadMap.get(item.squadId) || item.squadId} | ${item.owner} | ${PLAN_STATUS_LABELS[item.status]} | ${start} – ${end} | ${item.points} | ${computeRiceScore(item)} |`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Generates a structured, dependency-linked set of epics, tasks, and a launch milestone
 * for any user initiative goal (works deterministically offline or paired with AI assist).
 */
export function generateInitiativePlanItems(
  goal: string,
  squads: PlanSquad[],
  existingItems: PlanItem[],
  startWeek = 1
): PlanItem[] {
  const cleanGoal = goal.trim() || 'New Product Initiative';
  const shortTitle = cleanGoal.length > 42 ? `${cleanGoal.slice(0, 39)}...` : cleanGoal;
  const sq0 = squads[0]?.id || 'sq_platform';
  const sq1 = squads[1]?.id || sq0;
  const sq2 = squads[2]?.id || sq0;
  const sq3 = squads[3]?.id || sq1;

  const baseTs = Date.now();
  const running = [...existingItems];
  const allocKey = () => {
    const k = getNextPlanKey(running);
    running.push({ key: k } as PlanItem);
    return k;
  };

  const id1 = `pln_gen_${baseTs}_1`;
  const id2 = `pln_gen_${baseTs}_2`;
  const id3 = `pln_gen_${baseTs}_3`;
  const id4 = `pln_gen_${baseTs}_4`;
  const id5 = `pln_gen_${baseTs}_5`;
  const nowIso = new Date().toISOString();

  return [
    {
      id: id1,
      key: allocKey(),
      title: `RFC & Architecture Spec: ${shortTitle}`,
      description: `Define domain schema, API contracts, and security review boundaries for ${cleanGoal}.`,
      kind: 'task',
      status: 'planned',
      priority: 'p0',
      squadId: sq0,
      owner: 'Priya N.',
      startWeek,
      durationWeeks: 2,
      points: 5,
      dependencies: [],
      createdAtIso: nowIso,
      rice: { reach: 1200, impact: 2, confidence: 100, effort: 1.5 },
      wsjf: { businessValue: 8, timeCriticality: 9, riskReduction: 9, jobSize: 2 },
    },
    {
      id: id2,
      key: allocKey(),
      title: `Core Backend & Persistence: ${shortTitle}`,
      description: `Implement backend services, migrations, and integration tests supporting ${cleanGoal}.`,
      kind: 'epic',
      status: 'planned',
      priority: 'p0',
      squadId: sq0,
      owner: 'Dev K.',
      startWeek: startWeek + 2,
      durationWeeks: 3,
      points: 13,
      dependencies: [id1],
      createdAtIso: nowIso,
      rice: { reach: 1600, impact: 3, confidence: 80, effort: 3.5 },
      wsjf: { businessValue: 9, timeCriticality: 8, riskReduction: 8, jobSize: 5 },
    },
    {
      id: id3,
      key: allocKey(),
      title: `Interactive UX & Flows: ${shortTitle}`,
      description: `Build responsive frontend views, empty/error states, and keyboard workflows for ${cleanGoal}.`,
      kind: 'epic',
      status: 'planned',
      priority: 'p1',
      squadId: sq1,
      owner: 'Maya R.',
      startWeek: startWeek + 2,
      durationWeeks: 3,
      points: 8,
      dependencies: [id1],
      createdAtIso: nowIso,
      rice: { reach: 1800, impact: 2, confidence: 80, effort: 3 },
      wsjf: { businessValue: 8, timeCriticality: 7, riskReduction: 5, jobSize: 4 },
    },
    {
      id: id4,
      key: allocKey(),
      title: `Security, Billing & QA Verification`,
      description: `Run end-to-end acceptance tests, permissions audit, and rollout checklist for ${cleanGoal}.`,
      kind: 'task',
      status: 'backlog',
      priority: 'p1',
      squadId: sq2,
      owner: 'Alex T.',
      startWeek: startWeek + 5,
      durationWeeks: 2,
      points: 5,
      dependencies: [id2, id3],
      createdAtIso: nowIso,
      rice: { reach: 1000, impact: 2, confidence: 100, effort: 2 },
      wsjf: { businessValue: 7, timeCriticality: 8, riskReduction: 9, jobSize: 3 },
    },
    {
      id: id5,
      key: allocKey(),
      title: `Launch Milestone: ${shortTitle}`,
      description: `Production release and telemetry sign-off for ${cleanGoal}.`,
      kind: 'milestone',
      status: 'backlog',
      priority: 'p0',
      squadId: sq3,
      owner: 'Sora M.',
      startWeek: startWeek + 7,
      durationWeeks: 1,
      points: 3,
      dependencies: [id4],
      createdAtIso: nowIso,
      rice: { reach: 2000, impact: 3, confidence: 80, effort: 1 },
      wsjf: { businessValue: 10, timeCriticality: 9, riskReduction: 8, jobSize: 1 },
    },
  ];
}

/**
 * Projects live PlanState into compact vector ExcalidrawElement[] cards so the
 * Workspace Dashboard thumbnail, search indexer, and Deck portals stay live.
 */
export function syncPlanToPreviewElements(title: string, state: PlanState): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [
    createExcalidrawElement({
      id: 'plan_preview_title',
      type: 'text',
      x: 40,
      y: 28,
      width: 640,
      height: 36,
      text: `${title} · ${state.quarterLabel}`,
      fontSize: 22,
      fontFamily: 2,
      fontWeight: 'bold',
      textAlign: 'left',
      strokeColor: '#000000',
      backgroundColor: 'transparent',
      roughness: 0,
    }),
  ];

  const squadIndex = new Map(state.squads.map((s, idx) => [s.id, idx]));
  const squadColor = new Map(state.squads.map((s) => [s.id, s.color]));
  const activeItems = state.items.filter((i) => i.status !== 'triage');
  const analysis = analyzePlanDependencies(activeItems);

  state.squads.forEach((sq, idx) => {
    elements.push(
      createExcalidrawElement({
        id: `plan_lane_${sq.id}`,
        type: 'frame',
        x: 40,
        y: 80 + idx * 108,
        width: 960,
        height: 94,
        text: sq.name,
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      })
    );
  });

  activeItems.slice(0, 18).forEach((item, i) => {
    const laneIdx = squadIndex.get(item.squadId) ?? 0;
    const x = 180 + item.startWeek * 64;
    const w = Math.max(96, item.durationWeeks * 62);
    const y = 104 + laneIdx * 108 + (i % 2) * 8;
    const isConflict = analysis.conflictItemIds.has(item.id);
    elements.push(
      createExcalidrawElement({
        id: `plan_card_${item.id}`,
        type: item.kind === 'milestone' ? 'diamond' : 'rectangle',
        x,
        y,
        width: item.kind === 'milestone' ? 76 : w,
        height: 54,
        text: `${item.key} ${item.title.slice(0, 24)}`,
        backgroundColor: isConflict ? '#f3c9b6' : squadColor.get(item.squadId) || '#c8e6cd',
        fillStyle: 'solid',
        strokeColor: isConflict ? '#b91c1c' : '#000000',
        roughness: 0,
      })
    );
  });

  return elements;
}

// ============================================================================
// Audit Phase Upgrades: Recurrence, Capacity-Aware Resolve, What-If, Rollups
// ============================================================================

export function computeArrWeightedRiceScore(item: PlanItem): number {
  const baseRice = computeRiceScore(item);
  const arr = computeTotalCustomerArr(item);
  const multiplier = 1 + Math.min(2.0, arr / 200_000);
  return Math.round(baseRice * multiplier * 10) / 10;
}

export function formatItemMarkdownLink(item: Pick<PlanItem, 'key' | 'title' | 'priority' | 'status' | 'points'>): string {
  return `[${item.key}] ${item.title} (${item.priority.toUpperCase()} · ${PLAN_STATUS_LABELS[item.status]} · ${item.points} pts)`;
}

export function spawnNextRecurringItem(
  completedItem: PlanItem,
  existingItems: PlanItem[]
): PlanItem | null {
  const rec = completedItem.recurrence || 'none';
  if (rec === 'none') return null;
  const weekStep = rec === 'weekly' ? 1 : rec === 'biweekly' ? 2 : 4;
  const nextStart = completedItem.startWeek + weekStep;
  const nextKey = getNextPlanKey(existingItems);
  const nowIso = new Date().toISOString();
  const nextTargetDateIso = completedItem.targetDateIso && /^\d{4}-\d{2}-\d{2}$/.test(completedItem.targetDateIso)
    ? new Date(Date.parse(`${completedItem.targetDateIso}T00:00:00Z`) + weekStep * 7 * 86400_000)
        .toISOString()
        .slice(0, 10)
    : undefined;
  return {
    ...completedItem,
    id: `pln_rec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    key: nextKey,
    status: 'planned',
    startWeek: nextStart,
    dependencies: [],
    prUrl: undefined,
    actualPoints: undefined,
    createdAtIso: nowIso,
    targetDateIso: nextTargetDateIso,
    subtasks: (completedItem.subtasks || []).map((st, idx) => ({
      ...st,
      id: `st_rec_${Date.now()}_${idx}`,
      done: false,
    })),
  };
}

export function capacityAwareAutoResolve(
  items: PlanItem[],
  squads: PlanSquad[],
  sprints: PlanSprint[]
): {
  items: PlanItem[];
  shiftedCount: number;
  leveledCount: number;
  requiredWeeks: number;
} {
  const base = autoResolveConflicts(items);
  const next = base.items.map((it) => ({ ...it, dependencies: [...it.dependencies] }));
  const squadCapMap = new Map(squads.map((s) => [s.id, Math.max(1, s.capacityPerSprint)]));
  const sortedSprints = [...sprints].sort((a, b) => a.startWeek - b.startWeek);

  const loadFor = (squadId: string, startW: number, endW: number, excludeId: string) =>
    next
      .filter(
        (i) =>
          i.id !== excludeId &&
          i.status !== 'triage' &&
          i.status !== 'shipped' &&
          i.squadId === squadId &&
          i.startWeek >= startW &&
          i.startWeek < endW
      )
      .reduce((sum, i) => sum + i.points, 0);

  let leveledCount = 0;
  // Level lower-priority items first so P0/high-priority work keeps its scheduled sprint slot
  const priorityRank: Record<PlanPriority, number> = { p0: 0, p1: 1, p2: 2, p3: 3 };
  const candidates = next
    .filter((i) => i.status !== 'triage' && i.status !== 'shipped')
    .sort((a, b) => a.startWeek - b.startWeek || priorityRank[b.priority] - priorityRank[a.priority]);

  const byId = new Map(next.map((i) => [i.id, i]));
  for (const item of candidates) {
    const cap = squadCapMap.get(item.squadId);
    if (!cap || sortedSprints.length === 0) continue;
    const spIdx = sortedSprints.findIndex(
      (s) => item.startWeek >= s.startWeek && item.startWeek < s.endWeek
    );
    if (spIdx === -1) continue;
    const currSp = sortedSprints[spIdx];
    const currentLoad = loadFor(item.squadId, currSp.startWeek, currSp.endWeek, item.id);
    if (currentLoad + item.points <= cap) continue;

    // Look for earliest subsequent sprint with capacity headroom
    for (let j = spIdx + 1; j < sortedSprints.length; j++) {
      const targetSp = sortedSprints[j];
      const latestBlockerEnd = item.dependencies.reduce((maxEnd, depId) => {
        const b = byId.get(depId);
        return b ? Math.max(maxEnd, b.startWeek + b.durationWeeks) : maxEnd;
      }, 0);
      const proposedStart = Math.max(targetSp.startWeek, latestBlockerEnd);
      if (proposedStart >= targetSp.endWeek) continue;
      const targetLoad = loadFor(item.squadId, targetSp.startWeek, targetSp.endWeek, item.id);
      if (targetLoad + item.points <= cap) {
        item.startWeek = proposedStart;
        leveledCount += 1;
        break;
      }
    }
  }

  // Re-run dependency alignment pass if leveling shifted any upstream blockers
  const finalPass = leveledCount > 0 ? autoResolveConflicts(next) : { items: next, shiftedCount: 0, requiredWeeks: base.requiredWeeks };
  const requiredWeeks = finalPass.items.reduce(
    (maxW, it) => Math.max(maxW, it.startWeek + it.durationWeeks),
    12
  );

  return {
    items: finalPass.items,
    shiftedCount: base.shiftedCount + finalPass.shiftedCount,
    leveledCount,
    requiredWeeks,
  };
}

export interface SlippageImpactRow {
  itemId: string;
  key: string;
  title: string;
  kind: PlanItemKind;
  oldStartWeek: number;
  newStartWeek: number;
  slipWeeks: number;
}

export function simulateItemSlip(
  items: PlanItem[],
  itemId: string,
  slipWeeks: number
): {
  impacted: SlippageImpactRow[];
  impactedMilestoneCount: number;
  maxSlipWeeks: number;
} {
  const delta = Math.max(0, Math.round(slipWeeks));
  if (delta === 0) return { impacted: [], impactedMilestoneCount: 0, maxSlipWeeks: 0 };

  const baselineMap = new Map(items.map((i) => [i.id, i]));
  const mutated = items.map((i) =>
    i.id === itemId ? { ...i, startWeek: i.startWeek + delta } : { ...i, dependencies: [...i.dependencies] }
  );
  const cascaded = cascadeShiftDownstream(mutated, itemId);

  const impacted: SlippageImpactRow[] = [];
  let maxSlipWeeks = delta;
  for (const after of cascaded.items) {
    if (after.id === itemId) continue;
    const before = baselineMap.get(after.id);
    if (!before) continue;
    const diff = after.startWeek - before.startWeek;
    if (diff > 0) {
      if (diff > maxSlipWeeks) maxSlipWeeks = diff;
      impacted.push({
        itemId: after.id,
        key: after.key,
        title: after.title,
        kind: after.kind,
        oldStartWeek: before.startWeek,
        newStartWeek: after.startWeek,
        slipWeeks: diff,
      });
    }
  }

  return {
    impacted: impacted.sort((a, b) => a.newStartWeek - b.newStartWeek),
    impactedMilestoneCount: impacted.filter((r) => r.kind === 'milestone').length,
    maxSlipWeeks,
  };
}

export function computeEpicRollup(
  epic: PlanItem,
  allItems: PlanItem[]
): {
  childCount: number;
  totalPoints: number;
  completedPoints: number;
  completionPct: number;
  minStartWeek: number;
  maxEndWeek: number;
} {
  const children = allItems.filter((i) => i.parentEpicId === epic.id);
  if (children.length === 0) {
    return {
      childCount: 0,
      totalPoints: epic.points,
      completedPoints: epic.status === 'shipped' ? epic.points : 0,
      completionPct: epic.status === 'shipped' ? 100 : 0,
      minStartWeek: epic.startWeek,
      maxEndWeek: epic.startWeek + epic.durationWeeks,
    };
  }
  const totalPoints = children.reduce((s, c) => s + c.points, 0);
  const completedPoints = children
    .filter((c) => c.status === 'shipped')
    .reduce((s, c) => s + c.points, 0);
  const completionPct = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;
  const minStartWeek = Math.min(...children.map((c) => c.startWeek));
  const maxEndWeek = Math.max(...children.map((c) => c.startWeek + c.durationWeeks));
  return {
    childCount: children.length,
    totalPoints,
    completedPoints,
    completionPct,
    minStartWeek,
    maxEndWeek,
  };
}

export function promoteSubtaskToItem(
  parentItem: PlanItem,
  subtaskId: string,
  existingItems: PlanItem[]
): { updatedParent: PlanItem; newItem: PlanItem } | null {
  const sub = (parentItem.subtasks || []).find((s) => s.id === subtaskId);
  if (!sub) return null;
  const key = getNextPlanKey(existingItems);
  const newItem: PlanItem = {
    id: `pln_sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    key,
    title: sub.title,
    description: `Promoted from subtask of ${parentItem.key} (${parentItem.title}).`,
    kind: 'task',
    status: sub.done ? 'shipped' : 'planned',
    priority: parentItem.priority,
    squadId: parentItem.squadId,
    owner: sub.owner || parentItem.owner,
    startWeek: parentItem.startWeek,
    durationWeeks: 1,
    points: Math.max(1, Math.min(5, Math.round(parentItem.points / Math.max(1, (parentItem.subtasks || []).length)))),
    dependencies: [],
    parentEpicId: parentItem.kind === 'epic' ? parentItem.id : parentItem.parentEpicId,
    createdAtIso: new Date().toISOString(),
  };
  const updatedParent: PlanItem = {
    ...parentItem,
    subtasks: (parentItem.subtasks || []).filter((s) => s.id !== subtaskId),
  };
  return { updatedParent, newItem };
}

export interface CapacityAllocationBucket {
  id: 'features' | 'bugs' | 'security' | 'escalations';
  label: string;
  points: number;
  count: number;
  pct: number;
}

export function computeCapacityAllocation(items: PlanItem[]): CapacityAllocationBucket[] {
  const active = items.filter((i) => i.status !== 'triage');
  const totals: Record<CapacityAllocationBucket['id'], { points: number; count: number; label: string }> = {
    features: { label: 'Feature Delivery', points: 0, count: 0 },
    bugs: { label: 'Bugs & Reliability', points: 0, count: 0 },
    security: { label: 'Security & Infra', points: 0, count: 0 },
    escalations: { label: 'Customer Escalations', points: 0, count: 0 },
  };
  for (const item of active) {
    const text = `${item.title} ${item.description}`.toLowerCase();
    const hasHighArr = computeTotalCustomerArr(item) >= 100_000;
    const key: CapacityAllocationBucket['id'] =
      /\b(bug|fix|jitter|lag|spike|regression|retry|error|incident)\b/.test(text)
        ? 'bugs'
        : /\b(soc\s*2|security|audit|rbac|sso|scim|auth|vpc|vault)\b/.test(text)
        ? 'security'
        : hasHighArr
        ? 'escalations'
        : 'features';
    totals[key].points += item.points;
    totals[key].count += 1;
  }
  const sumPts = Object.values(totals).reduce((s, b) => s + b.points, 0);
  return (['features', 'security', 'escalations', 'bugs'] as CapacityAllocationBucket['id'][]).map((id) => ({
    id,
    label: totals[id].label,
    points: totals[id].points,
    count: totals[id].count,
    pct: sumPts > 0 ? Math.round((totals[id].points / sumPts) * 100) : 0,
  }));
}
