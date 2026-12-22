import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';

export type AtlasViewMode =
  | 'mindmap'
  | 'tree'
  | 'fishbone'
  | 'timeline'
  | 'treematrix'
  | 'outline'
  | 'matrix'
  | 'topology';

export type AtlasNodeStatus = 'exploring' | 'aligned' | 'decided' | 'parked';
export type AtlasPriority = 'P1' | 'P2' | 'P3' | 'P4' | 'P5';
export type AtlasSkeletonTheme = 'monochrome' | 'rainbow' | 'print';
export type AtlasCloudProvider = 'aws' | 'gcp' | 'on-prem';
export type AtlasServiceHealth = 'healthy' | 'degraded' | 'outage';
export type AtlasServiceTier = 'Tier-1' | 'Tier-2' | 'Tier-3';

export interface AtlasChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface AtlasSourceExcerpt {
  id: string;
  quote: string;
  sourceTitle: string;
  sourceUrl?: string;
  pageRef?: string;
}

export interface AtlasRelationArc {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  dashed?: boolean;
}

export interface AtlasSummaryBracket {
  id: string;
  parentId: string;
  childIds: string[];
  label: string;
}

export interface AtlasSubtreeBoundary {
  id: string;
  nodeId: string;
  label: string;
  color?: string;
}

export type AtlasEnvironment = 'prod' | 'staging' | 'dev';

export interface AtlasPacketFlowStoryStep {
  id: string;
  nodeId: string;
  label: string;
  protocol?: string;
}

export interface AtlasPacketFlowStory {
  id: string;
  name: string;
  steps: AtlasPacketFlowStoryStep[];
}

export interface AtlasNode {
  id: string;
  parentId: string | null;
  title: string;
  owner: string;
  role?: string;
  status: AtlasNodeStatus;
  priority?: AtlasPriority;
  color: string;
  tags: string[];
  notesMarkdown: string;
  checklist: AtlasChecklistItem[];
  pros: string[];
  cons: string[];
  scores: Record<string, number>; // criterionId -> 1..5
  backlinkSceneIds: string[];
  collapsed?: boolean;
  isDecisionOption?: boolean;
  isOpenRole?: boolean;
  dottedManagerId?: string | null;
  floating?: boolean;
  floatX?: number;
  floatY?: number;
  timeframe?: string;
  excerpts?: AtlasSourceExcerpt[];
  serviceTier?: AtlasServiceTier;
  language?: string;
  cloudProvider?: AtlasCloudProvider;
  healthStatus?: AtlasServiceHealth;
  slaMetric?: string;
  slaBreached?: boolean;
  observedP99Ms?: number;
  targetP99Ms?: number;
  availabilityPct?: number;
  targetUptimePct?: number;
  environment?: AtlasEnvironment;
  monthlyCostUsd?: number;
  vpcBoundary?: string;
  runbookUrl?: string;
  onCall?: string;
  repoUrl?: string;
}

export interface AtlasDecisionCriterion {
  id: string;
  name: string;
  weight: number; // relative weight, e.g. 10..50
}

export interface AtlasState {
  version: number;
  viewMode: AtlasViewMode;
  rootId: string;
  nodes: AtlasNode[];
  criteria: AtlasDecisionCriterion[];
  focusBranchId: string | null;
  searchQuery: string;
  tagFilter: string | null;
  skeletonTheme?: AtlasSkeletonTheme;
  relations?: AtlasRelationArc[];
  summaries?: AtlasSummaryBracket[];
  boundaries?: AtlasSubtreeBoundary[];
  sessionGoal?: string;
  cloudFilter?: AtlasCloudProvider | 'all';
  tierFilter?: AtlasServiceTier | 'all';
  environmentFilter?: AtlasEnvironment | 'all';
  traceServiceId?: string | null;
  blastSourceId?: string | null;
  vpcOffsets?: Record<string, { dx: number; dy: number }>;
  packetStories?: AtlasPacketFlowStory[];
  activeStoryId?: string | null;
}

export interface AtlasLayoutRect {
  nodeId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'center' | 'left' | 'right' | 'down' | 'top' | 'bottom';
  depth: number;
}

export interface AtlasLayoutEdge {
  id: string;
  parentId: string;
  childId: string;
  side: 'left' | 'right' | 'down' | 'top' | 'bottom';
  color: string;
}

export interface AtlasLayoutResult {
  rects: AtlasLayoutRect[];
  edges: AtlasLayoutEdge[];
  width: number;
  height: number;
  spine?: { x1: number; y1: number; x2: number; y2: number };
}

export interface AtlasDecisionOptionRow {
  nodeId: string;
  title: string;
  owner: string;
  color: string;
  status: AtlasNodeStatus;
  scoresByCriterion: Record<string, number>;
  weightedAverage: number; // 0..5
  weightedPct: number; // 0..100
  prosCount: number;
  consCount: number;
  rank: number;
}

export interface AtlasDecisionMatrixResult {
  totalWeight: number;
  normalizedWeights: Record<string, number>; // criterionId -> 0..100%
  rows: AtlasDecisionOptionRow[];
  winnerNodeId: string | null;
}

export interface AtlasDecisionSensitivityResult {
  criterionId: string;
  criterionName: string;
  multiplier: number;
  baseWinnerId: string | null;
  sensitivityWinnerId: string | null;
  flipsWinner: boolean;
  rows: AtlasDecisionOptionRow[];
}

export interface AtlasNodeRollupStat {
  directChecklistDone: number;
  directChecklistTotal: number;
  subtreeChecklistDone: number;
  subtreeChecklistTotal: number;
  progressPct: number | null;
  descendantCount: number;
  teamHeadcount: number;
  openHiringCount: number;
}

export interface AtlasTreeMatrixRow {
  pillarId: string;
  pillarTitle: string;
  pillarColor: string;
  nodeId: string;
  title: string;
  depth: number;
  owner: string;
  status: AtlasNodeStatus;
  priority: AtlasPriority;
  timeframe: string;
  progressPct: number | null;
  excerptCount: number;
  notesPreview: string;
}

export interface AtlasPitchStep {
  nodeId: string;
  title: string;
  depth: number;
  owner: string;
  role?: string;
  status: AtlasNodeStatus;
  priority?: AtlasPriority;
  color: string;
  notesMarkdown: string;
  pros: string[];
  cons: string[];
  excerpts: AtlasSourceExcerpt[];
  breadcrumb: string[];
}

export interface AtlasFlashcard {
  id: string;
  nodeId: string;
  prompt: string;
  answer: string;
  hint: string;
  branchLabel: string;
}

export interface AtlasKnowledgeBacklink {
  sourceSceneId: string;
  sourceSceneTitle: string;
  sourceNodeId: string;
  sourceNodeTitle: string;
  kind: 'wikilink' | 'board_backlink' | 'relation';
  excerpt?: string;
}

export interface AtlasKnowledgeGraphNode {
  id: string;
  sceneId: string;
  label: string;
  subtitle: string;
  kind: 'atlas_node' | 'workspace_board';
  isCurrentScene: boolean;
  color: string;
  backlinkCount: number;
}

export interface AtlasKnowledgeGraphEdge {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  kind: 'wikilink' | 'hierarchy' | 'relation' | 'board_backlink';
}

export interface AtlasKnowledgeGraphResult {
  nodes: AtlasKnowledgeGraphNode[];
  edges: AtlasKnowledgeGraphEdge[];
  backlinksByNodeId: Record<string, AtlasKnowledgeBacklink[]>;
}

export interface AtlasTemplateInfo {
  id: string;
  name: string;
  description: string;
}

export const ATLAS_TEMPLATES: AtlasTemplateInfo[] = [
  {
    id: 'default',
    name: 'Strategy & Decision Map',
    description: 'Radial mind map with weighted scoring criteria and branch synthesis.',
  },
  {
    id: 'atlas-org-topology',
    name: 'Org Chart & Hiring Plan',
    description: 'Top-down org tree with headcount roll-ups, open roles & dotted lines.',
  },
  {
    id: 'atlas-fishbone-rca',
    name: 'Ishikawa Fishbone Root-Cause',
    description: 'Cause-and-effect spine across People, Process, Tech, Infra & Policy.',
  },
  {
    id: 'atlas-timeline-roadmap',
    name: 'Quarterly Strategy Timeline',
    description: 'Horizontal milestone spine grouping phased deliverables and owners.',
  },
  {
    id: 'atlas-service-topology',
    name: 'Microservice Topology & SRE Catalog',
    description: 'Multi-cloud AWS/GCP/On-Prem VPC zones, Tier-1 SLA pills, health aura, and blast radius.',
  },
];

export const ATLAS_BRANCH_COLORS = [
  '#d8e6f8',
  '#c8e6cd',
  '#f4ecd6',
  '#e4dcf7',
  '#f3c9b6',
  '#dceeb1',
];

export const ATLAS_STATUS_META: Record<
  AtlasNodeStatus,
  { label: string; dotColor: string }
> = {
  exploring: { label: 'Exploring', dotColor: '#2563eb' },
  aligned: { label: 'Aligned', dotColor: '#16a34a' },
  decided: { label: 'Decided', dotColor: '#000000' },
  parked: { label: 'Parked', dotColor: '#737373' },
};

export const ATLAS_PRIORITY_META: Record<
  AtlasPriority,
  { label: string; color: string }
> = {
  P1: { label: 'P1 Critical', color: '#991b1b' },
  P2: { label: 'P2 High', color: '#92400e' },
  P3: { label: 'P3 Medium', color: '#1d4ed8' },
  P4: { label: 'P4 Low', color: '#374151' },
  P5: { label: 'P5 Backlog', color: '#4b5563' },
};

export function createDefaultAtlasState(templateId?: string): AtlasState {
  const criteria: AtlasDecisionCriterion[] = [
    { id: 'crit_impact', name: 'Customer Impact', weight: 35 },
    { id: 'crit_velocity', name: 'Delivery Velocity', weight: 25 },
    { id: 'crit_revenue', name: 'Revenue Upside', weight: 25 },
    { id: 'crit_risk', name: 'Low Execution Risk', weight: 15 },
  ];

  if (templateId === 'atlas-fishbone-rca') {
    const nodes: AtlasNode[] = [
      {
        id: 'an_root',
        parentId: null,
        title: 'Checkout Conversion Drop (-14%)',
        owner: 'Maya Lin',
        role: 'Incident Commander',
        status: 'exploring',
        priority: 'P1',
        color: '#f3c9b6',
        tags: ['rca', 'fishbone', 'checkout'],
        notesMarkdown:
          'Post-mortem Ishikawa root-cause map investigating checkout drop across mobile & desktop sessions. Linked to [[Latency Budget & SLA]].',
        checklist: [
          { id: 'ck_fb_1', text: 'Verify mobile Safari 3DS redirect metrics', done: true },
          { id: 'ck_fb_2', text: 'Patch retry backoff & deploy hotfix', done: false },
        ],
        pros: [],
        cons: ['Revenue impact ~$42k/day until resolved'],
        scores: {},
        backlinkSceneIds: [],
        excerpts: [
          {
            id: 'ex_fb_1',
            quote: '38% of mobile Apple Pay retries timed out after gateway switch.',
            sourceTitle: 'Q3 Checkout Telemetry Report',
            pageRef: 'p. 4',
          },
        ],
      },
      {
        id: 'an_fb_people',
        parentId: 'an_root',
        title: 'People & Handoffs',
        owner: 'Elena Rostova',
        status: 'aligned',
        priority: 'P2',
        color: '#d8e6f8',
        tags: ['people'],
        notesMarkdown: 'Cross-team ownership gaps between Payments and Growth squads.',
        checklist: [{ id: 'ck_fb_p1', text: 'Assign single on-call responder', done: true }],
        pros: [],
        cons: [],
        scores: { crit_impact: 4, crit_velocity: 5, crit_revenue: 3, crit_risk: 5 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_fb_people_1',
        parentId: 'an_fb_people',
        title: 'No Dedicated Checkout QA Owner',
        owner: 'Elena Rostova',
        status: 'decided',
        priority: 'P2',
        color: '#d8e6f8',
        tags: ['qa'],
        notesMarkdown: 'Mobile payment wallet regression tests ran manually pre-release.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
      {
        id: 'an_fb_process',
        parentId: 'an_root',
        title: 'Process & QA',
        owner: 'Noah Vance',
        status: 'aligned',
        priority: 'P1',
        color: '#c8e6cd',
        tags: ['process'],
        notesMarkdown: 'Release gating missing synthetic payment smoke test.',
        checklist: [{ id: 'ck_fb_pr1', text: 'Add Canary synthetic checkout check', done: false }],
        pros: [],
        cons: [],
        scores: { crit_impact: 5, crit_velocity: 4, crit_revenue: 4, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_fb_process_1',
        parentId: 'an_fb_process',
        title: 'Unstaged Gateway Rollout',
        owner: 'Noah Vance',
        status: 'exploring',
        priority: 'P1',
        color: '#c8e6cd',
        tags: ['release'],
        notesMarkdown: '100% traffic shifted simultaneously without 5% canary validation.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
      {
        id: 'an_fb_tech',
        parentId: 'an_root',
        title: 'Technology & SDKs',
        owner: 'Kira Sato',
        status: 'exploring',
        priority: 'P1',
        color: '#e4dcf7',
        tags: ['tech'],
        notesMarkdown: 'Client wallet tokenization SDK latency & retry race condition.',
        checklist: [],
        pros: [],
        cons: [],
        scores: { crit_impact: 5, crit_velocity: 4, crit_revenue: 5, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_fb_tech_1',
        parentId: 'an_fb_tech',
        title: 'Safari ITP Cookie Blocked Redirect',
        owner: 'Kira Sato',
        status: 'decided',
        priority: 'P1',
        color: '#e4dcf7',
        tags: ['safari', '3ds'],
        notesMarkdown: 'Third-party 3DS challenge frame failed state hydration on iOS 19.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
      {
        id: 'an_fb_infra',
        parentId: 'an_root',
        title: 'Infrastructure & Edge',
        owner: 'Devon Patel',
        status: 'aligned',
        priority: 'P2',
        color: '#f4ecd6',
        tags: ['infra'],
        notesMarkdown: 'Regional gateway timeout spike in EU-West edge POPs.',
        checklist: [],
        pros: [],
        cons: [],
        scores: { crit_impact: 4, crit_velocity: 3, crit_revenue: 4, crit_risk: 3 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_fb_infra_1',
        parentId: 'an_fb_infra',
        title: 'Latency Budget & SLA',
        owner: 'Devon Patel',
        status: 'aligned',
        priority: 'P2',
        color: '#f4ecd6',
        tags: ['latency'],
        notesMarkdown: 'Timeout set to 1800ms while upstream p99 reached 2400ms during peak.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
      {
        id: 'an_fb_policy',
        parentId: 'an_root',
        title: 'Policy & Fraud Rules',
        owner: 'Samir Rao',
        status: 'exploring',
        priority: 'P3',
        color: '#dceeb1',
        tags: ['policy', 'fraud'],
        notesMarkdown: 'Over-aggressive velocity rule triggering false positives for team cards.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
    ];

    return {
      version: 1,
      viewMode: 'fishbone',
      rootId: 'an_root',
      nodes,
      criteria,
      focusBranchId: null,
      searchQuery: '',
      tagFilter: null,
      skeletonTheme: 'monochrome',
      relations: [
        {
          id: 'rel_fb_1',
          fromId: 'an_fb_process_1',
          toId: 'an_fb_tech_1',
          label: 'Amplified blast radius',
          dashed: true,
        },
      ],
      summaries: [],
      boundaries: [
        { id: 'bnd_fb_1', nodeId: 'an_fb_tech', label: 'Immediate Hotfix Scope' },
      ],
      sessionGoal: 'Isolate top 2 root causes & ship canary mitigation',
    };
  }

  if (templateId === 'atlas-timeline-roadmap') {
    const nodes: AtlasNode[] = [
      {
        id: 'an_root',
        parentId: null,
        title: '2026 Platform Launch Timeline',
        owner: 'Maya Lin',
        role: 'Program Lead',
        status: 'aligned',
        priority: 'P1',
        color: '#f4ecd6',
        tags: ['timeline', 'launch'],
        notesMarkdown: 'Phased rollout milestones from private alpha through enterprise GA.',
        checklist: [{ id: 'ck_tl_1', text: 'Confirm Q2 design freeze', done: true }],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        timeframe: 'FY 2026',
      },
      {
        id: 'an_tl_q1',
        parentId: 'an_root',
        title: 'Phase 1 · Core Architecture',
        owner: 'Devon Patel',
        status: 'decided',
        priority: 'P1',
        color: '#d8e6f8',
        tags: ['q1', 'core'],
        notesMarkdown: 'CRDT sync layer and offline IndexedDB vault stabilization.',
        checklist: [{ id: 'ck_tl_q1', text: 'Zero-data-loss soak test', done: true }],
        pros: ['De-risks all downstream studios'],
        cons: [],
        scores: { crit_impact: 5, crit_velocity: 4, crit_revenue: 3, crit_risk: 5 },
        backlinkSceneIds: [],
        isDecisionOption: true,
        timeframe: 'Q1 · Jan–Mar',
      },
      {
        id: 'an_tl_q1_a',
        parentId: 'an_tl_q1',
        title: 'Yjs Room Persistence',
        owner: 'Kira Sato',
        status: 'decided',
        priority: 'P1',
        color: '#d8e6f8',
        tags: ['yjs'],
        notesMarkdown: 'Durable snapshot compaction.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        timeframe: 'Feb 14',
      },
      {
        id: 'an_tl_q2',
        parentId: 'an_root',
        title: 'Phase 2 · Studio Parity',
        owner: 'Elena Rostova',
        status: 'aligned',
        priority: 'P1',
        color: '#c8e6cd',
        tags: ['q2', 'studios'],
        notesMarkdown: 'Ship Plan, Frame, Flow, Atlas & Deck flagship capabilities.',
        checklist: [{ id: 'ck_tl_q2', text: 'Complete Atlas & Deck parity', done: false }],
        pros: ['Drives design partner adoption'],
        cons: [],
        scores: { crit_impact: 5, crit_velocity: 5, crit_revenue: 5, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
        timeframe: 'Q2 · Apr–Jun',
      },
      {
        id: 'an_tl_q2_a',
        parentId: 'an_tl_q2',
        title: 'Design Partner Beta (50 Teams)',
        owner: 'Noah Vance',
        status: 'exploring',
        priority: 'P2',
        color: '#c8e6cd',
        tags: ['beta'],
        notesMarkdown: 'Weekly usability feedback cycles.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        timeframe: 'May 20',
      },
      {
        id: 'an_tl_q3',
        parentId: 'an_root',
        title: 'Phase 3 · Enterprise GA',
        owner: 'Samir Rao',
        status: 'exploring',
        priority: 'P2',
        color: '#e4dcf7',
        tags: ['q3', 'enterprise'],
        notesMarkdown: 'SOC 2, SAML SSO, SCIM & BYOK governance launch.',
        checklist: [],
        pros: ['Unlocks enterprise expansion'],
        cons: [],
        scores: { crit_impact: 4, crit_velocity: 3, crit_revenue: 5, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
        timeframe: 'Q3 · Jul–Sep',
      },
    ];

    return {
      version: 1,
      viewMode: 'timeline',
      rootId: 'an_root',
      nodes,
      criteria,
      focusBranchId: null,
      searchQuery: '',
      tagFilter: null,
      skeletonTheme: 'monochrome',
      relations: [],
      summaries: [],
      boundaries: [],
      sessionGoal: 'Sequence milestones and validate Q2–Q3 dependencies',
    };
  }

  if (templateId === 'atlas-service-topology') {
    const nodes: AtlasNode[] = [
      {
        id: 'an_root',
        parentId: null,
        title: 'API Gateway Edge',
        owner: 'Platform Core',
        role: 'Ingress Proxy',
        status: 'aligned',
        priority: 'P1',
        color: '#d8e6f8',
        tags: ['gateway', 'aws', 'tier-1'],
        notesMarkdown: 'Primary public edge gateway handling TLS termination, rate limiting, and JWT routing.',
        checklist: [{ id: 'ck_topo_1', text: 'Verify multi-AZ health probe failover', done: true }],
        pros: ['Sub-15ms edge routing'],
        cons: [],
        scores: { crit_impact: 5, crit_velocity: 4, crit_revenue: 5, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
        serviceTier: 'Tier-1',
        language: 'Go',
        cloudProvider: 'aws',
        healthStatus: 'healthy',
        observedP99Ms: 18,
        targetP99Ms: 100,
        availabilityPct: 99.99,
        targetUptimePct: 99.9,
        environment: 'prod',
        monthlyCostUsd: 340,
        slaMetric: 'p99: 18ms · 99.99%',
        vpcBoundary: 'Prod VPC · us-east-1',
        runbookUrl: 'https://runbooks.internal/api-gateway',
        onCall: '@core-sre-primary',
        repoUrl: 'https://github.com/calque-demo/api-gateway',
      },
      {
        id: 'an_svc_auth',
        parentId: 'an_root',
        title: 'Auth & Token Service',
        owner: 'Identity Squad',
        role: 'OAuth / SAML',
        status: 'aligned',
        priority: 'P1',
        color: '#c8e6cd',
        tags: ['auth', 'go', 'aws'],
        notesMarkdown: 'Issues OIDC/JWT access tokens and validates enterprise SAML assertions.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: 'Tier-1',
        language: 'Go',
        cloudProvider: 'aws',
        healthStatus: 'healthy',
        observedP99Ms: 24,
        targetP99Ms: 100,
        availabilityPct: 99.99,
        targetUptimePct: 99.9,
        environment: 'prod',
        monthlyCostUsd: 290,
        slaMetric: 'p99: 24ms · 99.99%',
        vpcBoundary: 'Prod VPC · us-east-1',
        runbookUrl: 'https://runbooks.internal/auth-service',
        onCall: '@identity-oncall',
        repoUrl: 'https://github.com/calque-demo/auth-service',
      },
      {
        id: 'an_svc_billing',
        parentId: 'an_root',
        title: 'Billing & Ledger API',
        owner: 'Payments Team',
        role: 'Metering & Invoices',
        status: 'aligned',
        priority: 'P1',
        color: '#f4ecd6',
        tags: ['billing', 'node', 'aws'],
        notesMarkdown: 'Processes seat metering, usage webhooks, and invoice reconciliation.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: 'Tier-1',
        language: 'Node',
        cloudProvider: 'aws',
        healthStatus: 'healthy',
        observedP99Ms: 42,
        targetP99Ms: 100,
        availabilityPct: 99.99,
        targetUptimePct: 99.9,
        environment: 'prod',
        monthlyCostUsd: 380,
        slaMetric: 'p99: 42ms · 99.99%',
        vpcBoundary: 'Prod VPC · us-east-1',
        runbookUrl: 'https://runbooks.internal/billing-api',
        onCall: '@billing-oncall',
        repoUrl: 'https://github.com/calque-demo/billing-api',
      },
      {
        id: 'an_svc_risk',
        parentId: 'an_root',
        title: 'Fraud ML Scorer',
        owner: 'Trust & Safety',
        role: 'Inference Worker',
        status: 'exploring',
        priority: 'P2',
        color: '#e4dcf7',
        tags: ['ml', 'python', 'gcp'],
        notesMarkdown: 'Real-time transaction anomaly scoring deployed on Vertex AI / GKE.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: 'Tier-2',
        language: 'Python',
        cloudProvider: 'gcp',
        healthStatus: 'degraded',
        observedP99Ms: 95,
        targetP99Ms: 120,
        availabilityPct: 99.9,
        targetUptimePct: 99.8,
        environment: 'prod',
        monthlyCostUsd: 520,
        slaMetric: 'p99: 95ms · 99.90%',
        vpcBoundary: 'ML Mesh · us-central1',
        runbookUrl: 'https://runbooks.internal/fraud-scorer',
        onCall: '@ml-platform',
        repoUrl: 'https://github.com/calque-demo/fraud-scorer',
      },
      {
        id: 'an_db_redis',
        parentId: 'an_svc_auth',
        title: 'Redis Session Cluster',
        owner: 'Data Infra',
        role: 'In-Memory Cache',
        status: 'aligned',
        priority: 'P1',
        color: '#f3c9b6',
        tags: ['redis', 'cache', 'aws'],
        notesMarkdown: 'Low-latency session token & rate-limit state store.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: 'Tier-1',
        language: 'Redis',
        cloudProvider: 'aws',
        healthStatus: 'healthy',
        observedP99Ms: 4,
        targetP99Ms: 25,
        availabilityPct: 99.99,
        targetUptimePct: 99.95,
        environment: 'prod',
        monthlyCostUsd: 460,
        slaMetric: 'p99: 4ms · 99.99%',
        vpcBoundary: 'Prod VPC · us-east-1',
        runbookUrl: 'https://runbooks.internal/redis-cluster',
        onCall: '@data-infra',
        repoUrl: 'https://github.com/calque-demo/redis-cluster',
      },
      {
        id: 'an_db_postgres',
        parentId: 'an_svc_billing',
        title: 'PostgreSQL Primary',
        owner: 'Data Infra',
        role: 'Relational Ledger',
        status: 'aligned',
        priority: 'P1',
        color: '#d8e6f8',
        tags: ['postgres', 'sql', 'aws'],
        notesMarkdown: 'Multi-AZ transactional Postgres 16 cluster storing accounts and ledger entries.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: 'Tier-1',
        language: 'Postgres',
        cloudProvider: 'aws',
        healthStatus: 'healthy',
        observedP99Ms: 14,
        targetP99Ms: 50,
        availabilityPct: 99.99,
        targetUptimePct: 99.95,
        environment: 'prod',
        monthlyCostUsd: 640,
        slaMetric: 'p99: 14ms · 99.99%',
        vpcBoundary: 'Prod VPC · us-east-1',
        runbookUrl: 'https://runbooks.internal/postgres-primary',
        onCall: '@data-infra',
        repoUrl: 'https://github.com/calque-demo/postgres-infra',
      },
      {
        id: 'an_onprem_core',
        parentId: 'an_svc_billing',
        title: 'On-Prem Settlement Vault',
        owner: 'Core Banking Ops',
        role: 'HSM / ACH Bridge',
        status: 'decided',
        priority: 'P2',
        color: '#dceeb1',
        tags: ['on-prem', 'rust', 'settlement'],
        notesMarkdown: 'Dedicated hardware HSM settlement bridge in customer colocation.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: 'Tier-2',
        language: 'Rust',
        cloudProvider: 'on-prem',
        healthStatus: 'healthy',
        observedP99Ms: 38,
        targetP99Ms: 100,
        availabilityPct: 99.95,
        targetUptimePct: 99.9,
        environment: 'prod',
        monthlyCostUsd: 410,
        slaMetric: 'p99: 38ms · 99.95%',
        vpcBoundary: 'DC-East Colocation',
        runbookUrl: 'https://runbooks.internal/settlement-vault',
        onCall: '@banking-sre',
        repoUrl: 'https://github.com/calque-demo/settlement-vault',
      },
    ];
    return {
      version: 1,
      viewMode: 'topology',
      rootId: 'an_root',
      nodes,
      criteria,
      focusBranchId: null,
      searchQuery: '',
      tagFilter: null,
      skeletonTheme: 'rainbow',
      cloudFilter: 'all',
      tierFilter: 'all',
      environmentFilter: 'prod',
      traceServiceId: null,
      blastSourceId: null,
      vpcOffsets: {},
      packetStories: [
        {
          id: 'story_jwt_login',
          name: 'JWT Login & Session Verification',
          steps: [
            { id: 'st_1', nodeId: 'an_root', label: 'Ingress TLS & Rate Limit', protocol: 'HTTPS' },
            { id: 'st_2', nodeId: 'an_svc_auth', label: 'Verify SAML & Mint JWT', protocol: 'gRPC' },
            { id: 'st_3', nodeId: 'an_db_redis', label: 'Persist Session Window', protocol: 'RESP' },
          ],
        },
        {
          id: 'story_checkout_ledger',
          name: 'Invoice Settlement & Risk Check',
          steps: [
            { id: 'st_b1', nodeId: 'an_root', label: 'Webhook Ingress', protocol: 'HTTPS' },
            { id: 'st_b2', nodeId: 'an_svc_billing', label: 'Validate Idempotency Key', protocol: 'REST' },
            { id: 'st_b3', nodeId: 'an_db_postgres', label: 'Commit Double-Entry Ledger', protocol: 'SQL' },
            { id: 'st_b4', nodeId: 'an_onprem_core', label: 'HSM Sign ACH Batch', protocol: 'mTLS' },
          ],
        },
      ],
      activeStoryId: null,
      relations: [
        {
          id: 'rel_topo_1',
          fromId: 'an_svc_billing',
          toId: 'an_db_redis',
          label: 'Idempotency keys',
          dashed: true,
        },
        {
          id: 'rel_topo_2',
          fromId: 'an_svc_risk',
          toId: 'an_db_postgres',
          label: 'Feature read replica',
          dashed: true,
        },
      ],
      summaries: [],
      boundaries: [],
      sessionGoal: 'Monitor Tier-1 SLAs, VPC boundaries, and blast-radius resilience',
    };
  }

  if (templateId === 'atlas-org-topology') {
    const nodes: AtlasNode[] = [
      {
        id: 'an_root',
        parentId: null,
        title: 'Product & Engineering Org',
        owner: 'Maya Lin',
        role: 'VP Engineering',
        status: 'aligned',
        priority: 'P1',
        color: '#f4ecd6',
        tags: ['org', 'q3'],
        notesMarkdown: 'Core reporting structure for platform, studio, and enterprise reliability groups.',
        checklist: [{ id: 'ck_1', text: 'Finalize Q3 headcount plan', done: true }],
        pros: ['Clear domain boundaries'],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
      {
        id: 'an_b1',
        parentId: 'an_root',
        title: 'Core Canvas Platform',
        owner: 'Devon Patel',
        role: 'Director, Core',
        status: 'decided',
        priority: 'P1',
        color: '#d8e6f8',
        tags: ['platform', 'sync'],
        notesMarkdown: 'Owns local-first IndexedDB vault, Yjs multiplayer engine, and rendering performance.',
        checklist: [{ id: 'ck_2', text: 'Hire Staff CRDT Engineer', done: false }],
        pros: ['High technical leverage', 'Shared by all 8 studios'],
        cons: ['Cross-team dependency bottleneck'],
        scores: { crit_impact: 5, crit_velocity: 4, crit_revenue: 4, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_b2',
        parentId: 'an_root',
        title: 'Studio Workflows',
        owner: 'Elena Rostova',
        role: 'Director, Studios',
        status: 'aligned',
        priority: 'P1',
        color: '#c8e6cd',
        tags: ['product', 'ux'],
        notesMarkdown: 'Builds end-to-end studios for Trace, Plan, Frame, Flow, Atlas, and Deck.',
        checklist: [{ id: 'ck_3', text: 'Ship Atlas Decision Matrix', done: true }],
        pros: ['Direct customer differentiation', 'Rapid feedback loop'],
        cons: ['Surface area coordination'],
        scores: { crit_impact: 5, crit_velocity: 5, crit_revenue: 5, crit_risk: 4 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_b3',
        parentId: 'an_root',
        title: 'Enterprise Trust & Ops',
        owner: 'Samir Rao',
        role: 'Security Lead',
        status: 'exploring',
        priority: 'P2',
        color: '#e4dcf7',
        tags: ['security', 'soc2'],
        notesMarkdown: 'SSO/SAML, RBAC, audit logs, and BYOK AI governance controls.',
        checklist: [{ id: 'ck_4', text: 'Complete SOC 2 Type II audit', done: false }],
        pros: ['Unlocks enterprise procurement'],
        cons: ['Longer enterprise sales cycle'],
        scores: { crit_impact: 4, crit_velocity: 3, crit_revenue: 5, crit_risk: 3 },
        backlinkSceneIds: [],
        isDecisionOption: true,
      },
      {
        id: 'an_b1_1',
        parentId: 'an_b1',
        title: 'Multiplayer & Sync Squad',
        owner: 'Kira Sato',
        role: 'Tech Lead',
        status: 'aligned',
        priority: 'P2',
        color: '#d8e6f8',
        tags: ['yjs', 'realtime'],
        notesMarkdown: 'Maintains WebSocket presence, conflict-free merges, and offline queue replay.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
      },
      {
        id: 'an_b1_2',
        parentId: 'an_b1',
        title: 'Staff CRDT Engineer (Open)',
        owner: 'Hiring · Q3',
        role: 'Open Requisition',
        status: 'exploring',
        priority: 'P1',
        color: '#d8e6f8',
        tags: ['hiring', 'crdt'],
        notesMarkdown: 'Backfill approved in Q3 headcount budget.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        isOpenRole: true,
      },
      {
        id: 'an_b2_1',
        parentId: 'an_b2',
        title: 'Design Systems & Accessibility',
        owner: 'Noah Vance',
        role: 'Design Lead',
        status: 'aligned',
        priority: 'P2',
        color: '#c8e6cd',
        tags: ['a11y', 'tokens'],
        notesMarkdown: 'Enforces consistent keyboard shortcuts, WCAG AA contrast, and shared icons.',
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        dottedManagerId: 'an_b1',
      },
    ];
    return {
      version: 1,
      viewMode: 'tree',
      rootId: 'an_root',
      nodes,
      criteria,
      focusBranchId: null,
      searchQuery: '',
      tagFilter: null,
      skeletonTheme: 'monochrome',
      relations: [],
      summaries: [],
      boundaries: [],
      sessionGoal: 'Balance squad span-of-control and prioritize open requisitions',
    };
  }

  // Default: Strategic Product Discovery & Decision Atlas
  const nodes: AtlasNode[] = [
    {
      id: 'an_root',
      parentId: null,
      title: 'Q3 Enterprise Expansion Strategy',
      owner: 'Maya Lin',
      role: 'VP Product',
      status: 'aligned',
      priority: 'P1',
      color: '#f4ecd6',
      tags: ['strategy', 'q3', 'exec'],
      notesMarkdown:
        'Evaluate four strategic bets for Q3. Compare customer pull, engineering velocity, ARR expansion, and delivery risk before locking roadmap commitments. Directly complements [[Self-Serve Team Onboarding]] and [[Zero-Trust Enterprise Vault]].',
      checklist: [
        { id: 'ck_r1', text: 'Collect 12 enterprise customer interviews', done: true },
        { id: 'ck_r2', text: 'Score all 4 bets in Decision Matrix', done: true },
        { id: 'ck_r3', text: 'Graduate winning branch into Calque Plan', done: false },
      ],
      pros: ['Unified suite narrative across teams'],
      cons: ['Fixed Q3 engineering capacity (4 squads)'],
      scores: {},
      backlinkSceneIds: [],
      timeframe: 'Q3 2026',
      excerpts: [
        {
          id: 'ex_root_1',
          quote: '82% of buyers cited fast team activation plus SSO as top two selection factors.',
          sourceTitle: 'FY26 Enterprise Win/Loss Research',
          pageRef: 'Slide 11',
        },
      ],
    },
    {
      id: 'an_opt_1',
      parentId: 'an_root',
      title: 'Self-Serve Team Onboarding',
      owner: 'Elena Rostova',
      role: 'Growth PM',
      status: 'aligned',
      priority: 'P1',
      color: '#d8e6f8',
      tags: ['growth', 'onboarding'],
      notesMarkdown:
        'Reduce time-to-first-shared-board under 90 seconds with curated templates and instant guest links. Feeds discovery straight into [[Live Cross-App Portals]].',
      checklist: [
        { id: 'ck_1a', text: 'Launch 8-studio starter templates', done: true },
        { id: 'ck_1b', text: 'Add 1-click guest workshop invite', done: false },
      ],
      pros: ['Fastest activation lift', 'Low maintenance overhead', 'Compounds organic invites'],
      cons: ['Lower initial ACV than enterprise deals'],
      scores: { crit_impact: 5, crit_velocity: 5, crit_revenue: 4, crit_risk: 5 },
      backlinkSceneIds: [],
      isDecisionOption: true,
      timeframe: 'Q3 · Sprint 1–2',
      excerpts: [
        {
          id: 'ex_1_1',
          quote: 'Teams inviting 3+ collaborators in session one retain at 3.4x baseline.',
          sourceTitle: 'PLG Funnel Cohort Study',
          pageRef: '§2.3',
        },
      ],
    },
    {
      id: 'an_opt_1_a',
      parentId: 'an_opt_1',
      title: 'Interactive Starter Templates',
      owner: 'Noah Vance',
      role: 'Product Designer',
      status: 'decided',
      priority: 'P2',
      color: '#d8e6f8',
      tags: ['templates', 'ux'],
      notesMarkdown: 'Pre-populated real-world templates for every studio so new users never face a blank canvas.',
      checklist: [],
      pros: ['Immediate comprehension'],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      timeframe: 'July',
    },
    {
      id: 'an_opt_1_b',
      parentId: 'an_opt_1',
      title: '24h Frictionless Guest Mode',
      owner: 'Kira Sato',
      role: 'Staff Engineer',
      status: 'exploring',
      priority: 'P2',
      color: '#d8e6f8',
      tags: ['collab', 'growth'],
      notesMarkdown: 'Allow external stakeholders to vote, comment, and inspect prototypes without forced signup.',
      checklist: [],
      pros: ['High viral loop'],
      cons: ['Requires rate-limiting guardrails'],
      scores: {},
      backlinkSceneIds: [],
      timeframe: 'August',
    },
    {
      id: 'an_opt_2',
      parentId: 'an_root',
      title: 'Zero-Trust Enterprise Vault',
      owner: 'Samir Rao',
      role: 'Security Lead',
      status: 'aligned',
      priority: 'P1',
      color: '#c8e6cd',
      tags: ['enterprise', 'security'],
      notesMarkdown:
        'Deliver SAML SSO, SCIM seat provisioning, BYOK AI keys, and immutable audit logs for regulated teams.',
      checklist: [
        { id: 'ck_2a', text: 'Ship workspace BYOK governance', done: true },
        { id: 'ck_2b', text: 'Certify SAML Okta + Entra ID', done: false },
      ],
      pros: ['Unlocks $100k+ annual contracts', 'Strong compliance moat'],
      cons: ['Slower QA & security review cycles'],
      scores: { crit_impact: 4, crit_velocity: 3, crit_revenue: 5, crit_risk: 4 },
      backlinkSceneIds: [],
      isDecisionOption: true,
      timeframe: 'Q3 · Sprint 2–4',
    },
    {
      id: 'an_opt_2_a',
      parentId: 'an_opt_2',
      title: 'SAML SSO & SCIM Sync',
      owner: 'Samir Rao',
      role: 'Security Lead',
      status: 'exploring',
      priority: 'P2',
      color: '#c8e6cd',
      tags: ['sso', 'identity'],
      notesMarkdown: 'Automated workspace role mapping from Okta and Azure AD groups.',
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      timeframe: 'August',
    },
    {
      id: 'an_opt_2_b',
      parentId: 'an_opt_2',
      title: 'BYOK & Zero-Retention AI',
      owner: 'Devon Patel',
      role: 'Infra Architect',
      status: 'decided',
      priority: 'P1',
      color: '#c8e6cd',
      tags: ['ai', 'privacy'],
      notesMarkdown: 'Customer-owned model keys with strict server-side proxy enforcement.',
      checklist: [],
      pros: ['Removes procurement blocker'],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      timeframe: 'July',
    },
    {
      id: 'an_opt_3',
      parentId: 'an_root',
      title: 'Live Cross-App Portals',
      owner: 'Devon Patel',
      role: 'Director, Core',
      status: 'exploring',
      priority: 'P2',
      color: '#e4dcf7',
      tags: ['suite', 'portals'],
      notesMarkdown:
        'Embed live updating Schema diagrams, Plan roadmaps, and Flow simulations directly inside Deck slides.',
      checklist: [
        { id: 'ck_3a', text: 'Define shared scene snapshot resolver', done: false },
      ],
      pros: ['Category-defining suite differentiation', 'Eliminates stale screenshots'],
      cons: ['Higher rendering complexity across studios'],
      scores: { crit_impact: 5, crit_velocity: 3, crit_revenue: 4, crit_risk: 3 },
      backlinkSceneIds: [],
      isDecisionOption: true,
      timeframe: 'Q3 · Sprint 3–5',
    },
    {
      id: 'an_opt_3_a',
      parentId: 'an_opt_3',
      title: '1-Click Branch-to-Plan Sync',
      owner: 'Elena Rostova',
      role: 'Growth PM',
      status: 'exploring',
      priority: 'P3',
      color: '#e4dcf7',
      tags: ['bridge', 'plan'],
      notesMarkdown: 'Promote any approved Atlas decision branch directly into sequenced Plan epics.',
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      timeframe: 'September',
    },
    {
      id: 'an_opt_4',
      parentId: 'an_root',
      title: 'Offline Desktop Companion',
      owner: 'Kira Sato',
      role: 'Staff Engineer',
      status: 'parked',
      priority: 'P4',
      color: '#f3c9b6',
      tags: ['desktop', 'offline'],
      notesMarkdown: 'Native wrapper with local filesystem sync and macOS/Windows global quick-capture.',
      checklist: [],
      pros: ['Loved by power users'],
      cons: ['Browser IndexedDB Vault already solves 85% of offline needs', 'High multi-OS build cost'],
      scores: { crit_impact: 3, crit_velocity: 2, crit_revenue: 2, crit_risk: 2 },
      backlinkSceneIds: [],
      isDecisionOption: true,
      timeframe: 'Q4 Candidate',
    },
  ];

  return {
    version: 1,
    viewMode: 'mindmap',
    rootId: 'an_root',
    nodes,
    criteria,
    focusBranchId: null,
    searchQuery: '',
    tagFilter: null,
    skeletonTheme: 'monochrome',
    relations: [
      {
        id: 'rel_1',
        fromId: 'an_opt_1_a',
        toId: 'an_opt_3_a',
        label: 'Shared template metadata',
        dashed: true,
      },
    ],
    summaries: [
      {
        id: 'sum_1',
        parentId: 'an_opt_1',
        childIds: ['an_opt_1_a', 'an_opt_1_b'],
        label: 'PLG Activation Pack',
      },
    ],
    boundaries: [
      {
        id: 'bnd_1',
        nodeId: 'an_opt_1',
        label: 'Phase 1 Priority Scope',
      },
    ],
    sessionGoal: 'Select Q3 anchor initiative & synthesize executive brief',
  };
}

export function hydrateAtlasState(scene: SceneDocument): AtlasState {
  const raw = scene.studioData?.atlas as Partial<AtlasState> | undefined;
  if (raw && Array.isArray(raw.nodes) && raw.nodes.length > 0 && typeof raw.rootId === 'string') {
    const validViewModes: AtlasViewMode[] = [
      'mindmap',
      'tree',
      'fishbone',
      'timeline',
      'treematrix',
      'outline',
      'matrix',
      'topology',
    ];
    const validPriorities = new Set<AtlasPriority>(['P1', 'P2', 'P3', 'P4', 'P5']);
    const fallback = createDefaultAtlasState();
    const hasRoot = raw.nodes.some((n) => n.id === raw.rootId);
    return {
      version: 1,
      viewMode: validViewModes.includes(raw.viewMode as AtlasViewMode)
        ? (raw.viewMode as AtlasViewMode)
        : 'mindmap',
      rootId: hasRoot ? raw.rootId : raw.nodes[0].id,
      nodes: raw.nodes.map((n) => ({
        ...n,
        tags: Array.isArray(n.tags) ? n.tags : [],
        checklist: Array.isArray(n.checklist) ? n.checklist : [],
        pros: Array.isArray(n.pros) ? n.pros : [],
        cons: Array.isArray(n.cons) ? n.cons : [],
        scores: n.scores && typeof n.scores === 'object' ? n.scores : {},
        backlinkSceneIds: Array.isArray(n.backlinkSceneIds) ? n.backlinkSceneIds : [],
        notesMarkdown: typeof n.notesMarkdown === 'string' ? n.notesMarkdown : '',
        owner: typeof n.owner === 'string' ? n.owner : 'Unassigned',
        status: n.status || 'exploring',
        priority: n.priority && validPriorities.has(n.priority) ? n.priority : undefined,
        color: n.color || '#d8e6f8',
        isOpenRole: Boolean(n.isOpenRole),
        dottedManagerId: typeof n.dottedManagerId === 'string' ? n.dottedManagerId : null,
        floating: Boolean(n.floating),
        floatX: typeof n.floatX === 'number' ? n.floatX : undefined,
        floatY: typeof n.floatY === 'number' ? n.floatY : undefined,
        timeframe: typeof n.timeframe === 'string' ? n.timeframe : undefined,
        excerpts: Array.isArray(n.excerpts) ? n.excerpts : [],
        serviceTier: n.serviceTier,
        language: typeof n.language === 'string' ? n.language : undefined,
        cloudProvider: n.cloudProvider,
        healthStatus: n.healthStatus,
        slaMetric: typeof n.slaMetric === 'string' ? n.slaMetric : undefined,
        slaBreached: typeof n.slaBreached === 'boolean' ? n.slaBreached : undefined,
        observedP99Ms: typeof n.observedP99Ms === 'number' ? n.observedP99Ms : undefined,
        targetP99Ms: typeof n.targetP99Ms === 'number' ? n.targetP99Ms : undefined,
        availabilityPct: typeof n.availabilityPct === 'number' ? n.availabilityPct : undefined,
        targetUptimePct: typeof n.targetUptimePct === 'number' ? n.targetUptimePct : undefined,
        environment:
          n.environment === 'prod' || n.environment === 'staging' || n.environment === 'dev'
            ? n.environment
            : undefined,
        monthlyCostUsd: typeof n.monthlyCostUsd === 'number' ? n.monthlyCostUsd : undefined,
        vpcBoundary: typeof n.vpcBoundary === 'string' ? n.vpcBoundary : undefined,
        runbookUrl: typeof n.runbookUrl === 'string' ? n.runbookUrl : undefined,
        onCall: typeof n.onCall === 'string' ? n.onCall : undefined,
        repoUrl: typeof n.repoUrl === 'string' ? n.repoUrl : undefined,
      })),
      criteria:
        Array.isArray(raw.criteria) && raw.criteria.length > 0 ? raw.criteria : fallback.criteria,
      focusBranchId: typeof raw.focusBranchId === 'string' ? raw.focusBranchId : null,
      searchQuery: typeof raw.searchQuery === 'string' ? raw.searchQuery : '',
      tagFilter: typeof raw.tagFilter === 'string' ? raw.tagFilter : null,
      skeletonTheme:
        raw.skeletonTheme === 'rainbow' || raw.skeletonTheme === 'print'
          ? raw.skeletonTheme
          : 'monochrome',
      relations: Array.isArray(raw.relations) ? raw.relations : [],
      summaries: Array.isArray(raw.summaries) ? raw.summaries : [],
      boundaries: Array.isArray(raw.boundaries) ? raw.boundaries : [],
      sessionGoal: typeof raw.sessionGoal === 'string' ? raw.sessionGoal : fallback.sessionGoal,
      cloudFilter:
        raw.cloudFilter === 'aws' || raw.cloudFilter === 'gcp' || raw.cloudFilter === 'on-prem'
          ? raw.cloudFilter
          : 'all',
      tierFilter:
        raw.tierFilter === 'Tier-1' || raw.tierFilter === 'Tier-2' || raw.tierFilter === 'Tier-3'
          ? raw.tierFilter
          : 'all',
      environmentFilter:
        raw.environmentFilter === 'prod' ||
        raw.environmentFilter === 'staging' ||
        raw.environmentFilter === 'dev' ||
        raw.environmentFilter === 'all'
          ? raw.environmentFilter
          : 'prod',
      traceServiceId: typeof raw.traceServiceId === 'string' ? raw.traceServiceId : null,
      blastSourceId: typeof raw.blastSourceId === 'string' ? raw.blastSourceId : null,
      vpcOffsets: raw.vpcOffsets && typeof raw.vpcOffsets === 'object' ? raw.vpcOffsets : {},
      packetStories: Array.isArray(raw.packetStories) ? raw.packetStories : [],
      activeStoryId: typeof raw.activeStoryId === 'string' ? raw.activeStoryId : null,
    };
  }
  return createDefaultAtlasState();
}

export function getChildrenOf(nodes: AtlasNode[], parentId: string | null): AtlasNode[] {
  return nodes.filter((n) => !n.floating && n.parentId === parentId);
}

export function getFloatingNodes(nodes: AtlasNode[]): AtlasNode[] {
  return nodes.filter((n) => Boolean(n.floating));
}

export function getNodeDepth(nodes: AtlasNode[], nodeId: string): number {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let depth = 0;
  let cur = byId.get(nodeId);
  const visited = new Set<string>();
  while (cur && cur.parentId && !visited.has(cur.id)) {
    visited.add(cur.id);
    depth += 1;
    cur = byId.get(cur.parentId);
  }
  return depth;
}

export function getDescendantIds(nodes: AtlasNode[], nodeId: string): Set<string> {
  const result = new Set<string>();
  const stack = [nodeId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    for (const child of nodes) {
      if (!child.floating && child.parentId === id && !result.has(child.id)) {
        result.add(child.id);
        stack.push(child.id);
      }
    }
  }
  return result;
}

export function getAncestorIds(nodes: AtlasNode[], nodeId: string): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const result = new Set<string>();
  let cur = byId.get(nodeId);
  const guard = new Set<string>();
  while (cur && cur.parentId && !guard.has(cur.id)) {
    guard.add(cur.id);
    result.add(cur.parentId);
    cur = byId.get(cur.parentId);
  }
  return result;
}

export function getFocusBranchVisibleIds(state: AtlasState): Set<string> | null {
  if (!state.focusBranchId) return null;
  const exists = state.nodes.some((n) => n.id === state.focusBranchId);
  if (!exists) return null;
  const visible = new Set<string>([state.focusBranchId]);
  for (const id of getAncestorIds(state.nodes, state.focusBranchId)) visible.add(id);
  for (const id of getDescendantIds(state.nodes, state.focusBranchId)) visible.add(id);
  return visible;
}

export function getMatchingFilterNodeIds(state: AtlasState): Set<string> | null {
  const q = state.searchQuery.trim().toLowerCase();
  const tag = state.tagFilter;
  if (!q && !tag) return null;
  const matched = new Set<string>();
  for (const node of state.nodes) {
    const matchesTag = !tag || node.tags.includes(tag);
    const matchesQuery =
      !q ||
      node.title.toLowerCase().includes(q) ||
      node.owner.toLowerCase().includes(q) ||
      (node.role || '').toLowerCase().includes(q) ||
      (node.priority || '').toLowerCase().includes(q) ||
      (node.timeframe || '').toLowerCase().includes(q) ||
      (node.language || '').toLowerCase().includes(q) ||
      (node.serviceTier || '').toLowerCase().includes(q) ||
      (node.cloudProvider || '').toLowerCase().includes(q) ||
      (node.vpcBoundary || '').toLowerCase().includes(q) ||
      (node.slaMetric || '').toLowerCase().includes(q) ||
      (node.onCall || '').toLowerCase().includes(q) ||
      (node.healthStatus || '').toLowerCase().includes(q) ||
      node.notesMarkdown.toLowerCase().includes(q) ||
      node.tags.some((t) => t.toLowerCase().includes(q)) ||
      (node.excerpts || []).some(
        (ex) =>
          ex.quote.toLowerCase().includes(q) ||
          ex.sourceTitle.toLowerCase().includes(q)
      );
    if (matchesTag && matchesQuery) {
      matched.add(node.id);
    }
  }
  return matched;
}

export function addChildNode(
  state: AtlasState,
  parentId: string,
  title = 'New Branch Idea'
): { state: AtlasState; newNodeId: string } {
  const parent = state.nodes.find((n) => n.id === parentId) || state.nodes[0];
  if (!parent) return { state, newNodeId: '' };

  const isTopLevelChild = parent.id === state.rootId;
  const siblingCount = state.nodes.filter((n) => !n.floating && n.parentId === parent.id).length;
  const color = isTopLevelChild
    ? ATLAS_BRANCH_COLORS[siblingCount % ATLAS_BRANCH_COLORS.length]
    : parent.color;

  const newNodeId = `an_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const defaultScores: Record<string, number> = {};
  if (isTopLevelChild) {
    for (const c of state.criteria) defaultScores[c.id] = 3;
  }

  const newNode: AtlasNode = {
    id: newNodeId,
    parentId: parent.id,
    title,
    owner: parent.owner || 'Unassigned',
    status: 'exploring',
    color,
    tags: [],
    notesMarkdown: '',
    checklist: [],
    pros: [],
    cons: [],
    scores: defaultScores,
    backlinkSceneIds: [],
    isDecisionOption: isTopLevelChild,
    excerpts: [],
  };

  // Ensure parent is expanded and not floating so the new child is immediately visible
  const nextNodes = state.nodes
    .map((n) => (n.id === parent.id ? { ...n, collapsed: false, floating: false } : n))
    .concat(newNode);

  return {
    state: { ...state, nodes: nextNodes },
    newNodeId,
  };
}

export function addSiblingNode(
  state: AtlasState,
  nodeId: string,
  title = 'New Sibling Topic'
): { state: AtlasState; newNodeId: string } {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || target.parentId === null || target.floating) {
    return addChildNode(state, state.rootId, title);
  }
  return addChildNode(state, target.parentId, title);
}

/**
 * Shift+Enter: Inserts an intermediate parent node directly above `nodeId`.
 */
export function insertParentNode(
  state: AtlasState,
  nodeId: string,
  title = 'Grouped Parent Topic'
): { state: AtlasState; newNodeId: string } {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || target.parentId === null || target.id === state.rootId || target.floating) {
    return { state, newNodeId: '' };
  }

  const newNodeId = `an_grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const isTopLevel = target.parentId === state.rootId;
  const newNode: AtlasNode = {
    id: newNodeId,
    parentId: target.parentId,
    title,
    owner: target.owner || 'Unassigned',
    status: target.status,
    priority: target.priority,
    color: target.color,
    tags: [],
    notesMarkdown: '',
    checklist: [],
    pros: [],
    cons: [],
    scores: isTopLevel ? { ...target.scores } : {},
    backlinkSceneIds: [],
    isDecisionOption: isTopLevel,
    excerpts: [],
  };

  const nextNodes: AtlasNode[] = [];
  for (const n of state.nodes) {
    if (n.id === target.id) {
      nextNodes.push(newNode);
      nextNodes.push({ ...n, parentId: newNodeId });
    } else {
      nextNodes.push(n);
    }
  }

  return {
    state: { ...state, nodes: nextNodes },
    newNodeId,
  };
}

/**
 * Alt+Up / Alt+Down: Reorders a sibling node relative to other children of the same parent.
 */
export function reorderSiblingNode(
  state: AtlasState,
  nodeId: string,
  delta: -1 | 1
): AtlasState {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || target.parentId === null || target.floating) return state;

  const siblingIndices: number[] = [];
  state.nodes.forEach((n, idx) => {
    if (!n.floating && n.parentId === target.parentId) {
      siblingIndices.push(idx);
    }
  });

  const currentSibPos = siblingIndices.findIndex(
    (idx) => state.nodes[idx].id === nodeId
  );
  if (currentSibPos < 0) return state;

  const swapSibPos = currentSibPos + delta;
  if (swapSibPos < 0 || swapSibPos >= siblingIndices.length) return state;

  const idxA = siblingIndices[currentSibPos];
  const idxB = siblingIndices[swapSibPos];
  const nextNodes = [...state.nodes];
  const tmp = nextNodes[idxA];
  nextNodes[idxA] = nextNodes[idxB];
  nextNodes[idxB] = tmp;

  return { ...state, nodes: nextNodes };
}

/**
 * Indents a node in outline order by nesting it under its immediately preceding sibling.
 */
export function indentNode(state: AtlasState, nodeId: string): AtlasState {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || target.parentId === null || target.id === state.rootId || target.floating) {
    return state;
  }
  const siblings = state.nodes.filter((n) => !n.floating && n.parentId === target.parentId);
  const idx = siblings.findIndex((s) => s.id === nodeId);
  if (idx <= 0) return state;
  const newParent = siblings[idx - 1];
  return {
    ...state,
    nodes: state.nodes.map((n) => {
      if (n.id === nodeId) return { ...n, parentId: newParent.id };
      if (n.id === newParent.id) return { ...n, collapsed: false };
      return n;
    }),
  };
}

/**
 * Outdents a node (Shift+Tab) by promoting it to become a sibling of its current parent.
 */
export function outdentNode(state: AtlasState, nodeId: string): AtlasState {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target || !target.parentId || target.parentId === state.rootId || target.floating) {
    return state;
  }
  const parent = state.nodes.find((n) => n.id === target.parentId);
  if (!parent || parent.parentId === null) return state;
  return {
    ...state,
    nodes: state.nodes.map((n) =>
      n.id === nodeId ? { ...n, parentId: parent.parentId } : n
    ),
  };
}

export function addFloatingTopic(
  state: AtlasState,
  title = 'Parking Lot Idea',
  x = 40,
  y = 40
): { state: AtlasState; newNodeId: string } {
  const newNodeId = `an_flt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const newNode: AtlasNode = {
    id: newNodeId,
    parentId: null,
    title,
    owner: 'Parking Lot',
    status: 'exploring',
    color: '#f4ecd6',
    tags: ['floating'],
    notesMarkdown: '',
    checklist: [],
    pros: [],
    cons: [],
    scores: {},
    backlinkSceneIds: [],
    floating: true,
    floatX: x,
    floatY: y,
    excerpts: [],
  };
  return {
    state: { ...state, nodes: [...state.nodes, newNode] },
    newNodeId,
  };
}

export function dockFloatingNode(
  state: AtlasState,
  floatingNodeId: string,
  targetParentId: string
): AtlasState {
  const targetParent = state.nodes.find((n) => n.id === targetParentId && !n.floating);
  if (!targetParent) return state;
  return {
    ...state,
    nodes: state.nodes.map((n) => {
      if (n.id === floatingNodeId) {
        return {
          ...n,
          floating: false,
          parentId: targetParent.id,
          color: targetParent.id === state.rootId ? n.color : targetParent.color,
          tags: n.tags.filter((t) => t !== 'floating'),
        };
      }
      if (n.id === targetParent.id) {
        return { ...n, collapsed: false };
      }
      return n;
    }),
  };
}

export function updateAtlasNode(
  state: AtlasState,
  nodeId: string,
  patch: Partial<AtlasNode>
): AtlasState {
  return {
    ...state,
    nodes: state.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
  };
}

export function deleteAtlasNode(state: AtlasState, nodeId: string): AtlasState {
  if (nodeId === state.rootId) return state;
  const toRemove = getDescendantIds(state.nodes, nodeId);
  toRemove.add(nodeId);
  return {
    ...state,
    nodes: state.nodes.filter((n) => !toRemove.has(n.id)),
    relations: (state.relations || []).filter(
      (r) => !toRemove.has(r.fromId) && !toRemove.has(r.toId)
    ),
    boundaries: (state.boundaries || []).filter((b) => !toRemove.has(b.nodeId)),
    summaries: (state.summaries || [])
      .map((s) => ({ ...s, childIds: s.childIds.filter((cid) => !toRemove.has(cid)) }))
      .filter((s) => !toRemove.has(s.parentId) && s.childIds.length > 0),
    focusBranchId:
      state.focusBranchId && toRemove.has(state.focusBranchId) ? null : state.focusBranchId,
  };
}

export function toggleCollapseNode(state: AtlasState, nodeId: string): AtlasState {
  return {
    ...state,
    nodes: state.nodes.map((n) => (n.id === nodeId ? { ...n, collapsed: !n.collapsed } : n)),
  };
}

export function setExpandDepth(state: AtlasState, maxDepth: 1 | 2 | 'all'): AtlasState {
  return {
    ...state,
    nodes: state.nodes.map((n) => {
      if (maxDepth === 'all') return { ...n, collapsed: false };
      const depth = getNodeDepth(state.nodes, n.id);
      const hasChildren = state.nodes.some((c) => !c.floating && c.parentId === n.id);
      if (!hasChildren) return { ...n, collapsed: false };
      return { ...n, collapsed: depth >= maxDepth };
    }),
  };
}

export function addRelationArc(
  state: AtlasState,
  fromId: string,
  toId: string,
  label = 'Relates to'
): AtlasState {
  if (!fromId || !toId || fromId === toId) return state;
  const existing = (state.relations || []).some(
    (r) => (r.fromId === fromId && r.toId === toId) || (r.fromId === toId && r.toId === fromId)
  );
  if (existing) return state;
  const arc: AtlasRelationArc = {
    id: `rel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    fromId,
    toId,
    label: label.trim() || 'Cross-link',
    dashed: true,
  };
  return { ...state, relations: [...(state.relations || []), arc] };
}

export function deleteRelationArc(state: AtlasState, relationId: string): AtlasState {
  return {
    ...state,
    relations: (state.relations || []).filter((r) => r.id !== relationId),
  };
}

export function toggleSubtreeBoundary(
  state: AtlasState,
  nodeId: string,
  label = 'Scope Boundary'
): AtlasState {
  const existing = (state.boundaries || []).find((b) => b.nodeId === nodeId);
  if (existing) {
    return {
      ...state,
      boundaries: (state.boundaries || []).filter((b) => b.nodeId !== nodeId),
    };
  }
  const node = state.nodes.find((n) => n.id === nodeId);
  const nextBoundary: AtlasSubtreeBoundary = {
    id: `bnd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    nodeId,
    label: node ? `${node.title.slice(0, 20)} Scope` : label,
  };
  return {
    ...state,
    boundaries: [...(state.boundaries || []), nextBoundary],
  };
}

export function toggleSummaryBracketForParent(
  state: AtlasState,
  parentId: string,
  label = 'Cluster Summary'
): AtlasState {
  const existing = (state.summaries || []).find((s) => s.parentId === parentId);
  if (existing) {
    return {
      ...state,
      summaries: (state.summaries || []).filter((s) => s.parentId !== parentId),
    };
  }
  const kids = getChildrenOf(state.nodes, parentId);
  if (kids.length < 2) return state;
  const summary: AtlasSummaryBracket = {
    id: `sum_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    parentId,
    childIds: kids.map((k) => k.id),
    label,
  };
  return {
    ...state,
    summaries: [...(state.summaries || []), summary],
  };
}

export function spawnChildInsightFromExcerpt(
  state: AtlasState,
  parentId: string,
  excerpt: AtlasSourceExcerpt
): { state: AtlasState; newNodeId: string } {
  const snippet = excerpt.quote.trim().slice(0, 48).replace(/[.!?]+$/, '');
  const title = snippet ? `Insight: ${snippet}` : `Insight (${excerpt.sourceTitle})`;
  const res = addChildNode(state, parentId, title);
  if (!res.newNodeId) return res;
  const citationNote = `> "${excerpt.quote}"\n\n— **${excerpt.sourceTitle}**${excerpt.pageRef ? ` (${excerpt.pageRef})` : ''}${excerpt.sourceUrl ? `\n${excerpt.sourceUrl}` : ''}`;
  return {
    state: updateAtlasNode(res.state, res.newNodeId, {
      notesMarkdown: citationNote,
      tags: ['insight', 'evidence'],
      excerpts: [{ ...excerpt, id: `ex_sp_${Date.now().toString(36)}` }],
    }),
    newNodeId: res.newNodeId,
  };
}

// ============================================================================
// NODE ROLL-UP STATS (CHECKLIST PROGRESS % + ORG HEADCOUNT)
// ============================================================================

export function computeNodeRollupStats(state: AtlasState): Record<string, AtlasNodeRollupStat> {
  const result: Record<string, AtlasNodeRollupStat> = {};
  const byId = new Map(state.nodes.map((n) => [n.id, n]));

  const compute = (nodeId: string, visited: Set<string>): AtlasNodeRollupStat => {
    if (result[nodeId]) return result[nodeId];
    const node = byId.get(nodeId);
    if (!node || visited.has(nodeId)) {
      return {
        directChecklistDone: 0,
        directChecklistTotal: 0,
        subtreeChecklistDone: 0,
        subtreeChecklistTotal: 0,
        progressPct: null,
        descendantCount: 0,
        teamHeadcount: 0,
        openHiringCount: 0,
      };
    }
    visited.add(nodeId);

    const directDone = node.checklist.filter((c) => c.done).length;
    const directTotal = node.checklist.length;
    let subDone = directDone;
    let subTotal = directTotal;
    let descendantCount = 0;
    let teamHeadcount = node.isOpenRole ? 0 : 1;
    let openHiringCount = node.isOpenRole ? 1 : 0;

    const kids = state.nodes.filter((c) => !c.floating && c.parentId === nodeId);
    for (const kid of kids) {
      const childStat = compute(kid.id, visited);
      subDone += childStat.subtreeChecklistDone;
      subTotal += childStat.subtreeChecklistTotal;
      descendantCount += 1 + childStat.descendantCount;
      teamHeadcount += childStat.teamHeadcount;
      openHiringCount += childStat.openHiringCount;
    }

    const stat: AtlasNodeRollupStat = {
      directChecklistDone: directDone,
      directChecklistTotal: directTotal,
      subtreeChecklistDone: subDone,
      subtreeChecklistTotal: subTotal,
      progressPct: subTotal > 0 ? Math.round((subDone / subTotal) * 100) : null,
      descendantCount,
      teamHeadcount,
      openHiringCount,
    };
    result[nodeId] = stat;
    return stat;
  };

  for (const node of state.nodes) {
    if (!node.floating) {
      compute(node.id, new Set<string>());
    }
  }
  return result;
}

// ============================================================================
// ZERO-OVERLAP DETERMINISTIC LAYOUT ENGINES
// (MIND MAP, ORG TREE, ISHIKAWA FISHBONE, HORIZONTAL TIMELINE)
// ============================================================================

const MIND_ROOT_W = 204;
const MIND_ROOT_H = 74;
const MIND_NODE_W = 176;
const MIND_NODE_H = 66;
const MIND_GAP_X = 52;
const MIND_GAP_Y = 20;

export function computeRadialMindMapLayout(state: AtlasState): AtlasLayoutResult {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes.find((n) => !n.floating) || state.nodes[0];
  if (!root) return { rects: [], edges: [], width: 900, height: 500 };

  const visibleChildren = (id: string): AtlasNode[] => {
    const node = byId.get(id);
    if (!node || node.collapsed) return [];
    return state.nodes.filter((n) => !n.floating && n.parentId === id);
  };

  const subtreeH = new Map<string, number>();
  const measure = (id: string, depth: number): number => {
    const h = depth === 0 ? MIND_ROOT_H : MIND_NODE_H;
    const kids = visibleChildren(id);
    if (kids.length === 0) {
      subtreeH.set(id, h);
      return h;
    }
    let total = 0;
    kids.forEach((k, idx) => {
      total += measure(k.id, depth + 1);
      if (idx > 0) total += MIND_GAP_Y;
    });
    const span = Math.max(h, total);
    subtreeH.set(id, span);
    return span;
  };

  const rootKids = visibleChildren(root.id);
  const rightKids: AtlasNode[] = [];
  const leftKids: AtlasNode[] = [];
  rootKids.forEach((child, idx) => {
    if (idx % 2 === 0) rightKids.push(child);
    else leftKids.push(child);
  });

  const rightTotalH =
    rightKids.reduce((sum, k, i) => sum + measure(k.id, 1) + (i > 0 ? MIND_GAP_Y : 0), 0) ||
    MIND_ROOT_H;
  const leftTotalH =
    leftKids.reduce((sum, k, i) => sum + measure(k.id, 1) + (i > 0 ? MIND_GAP_Y : 0), 0) ||
    MIND_ROOT_H;

  const maxDepthOf = (id: string, d: number): number => {
    const kids = visibleChildren(id);
    if (kids.length === 0) return d;
    return Math.max(...kids.map((k) => maxDepthOf(k.id, d + 1)));
  };
  const leftMaxDepth = leftKids.length > 0 ? Math.max(...leftKids.map((k) => maxDepthOf(k.id, 1))) : 0;
  const rightMaxDepth = rightKids.length > 0 ? Math.max(...rightKids.map((k) => maxDepthOf(k.id, 1))) : 0;

  const padX = 64;
  const padY = 64;
  const leftSpanW = leftMaxDepth * (MIND_NODE_W + MIND_GAP_X);
  const rightSpanW = rightMaxDepth * (MIND_NODE_W + MIND_GAP_X);

  const rootX = padX + leftSpanW;
  const contentH = Math.max(MIND_ROOT_H, rightTotalH, leftTotalH);
  const rootY = padY + Math.round((contentH - MIND_ROOT_H) / 2);

  const rects: AtlasLayoutRect[] = [
    {
      nodeId: root.id,
      x: rootX,
      y: rootY,
      w: MIND_ROOT_W,
      h: MIND_ROOT_H,
      side: 'center',
      depth: 0,
    },
  ];
  const edges: AtlasLayoutEdge[] = [];

  const placeSubtree = (
    node: AtlasNode,
    side: 'left' | 'right',
    depth: number,
    parentX: number,
    parentW: number,
    topY: number
  ) => {
    const span = subtreeH.get(node.id) || MIND_NODE_H;
    const x =
      side === 'right'
        ? parentX + parentW + MIND_GAP_X
        : parentX - MIND_GAP_X - MIND_NODE_W;
    const y = Math.round(topY + (span - MIND_NODE_H) / 2);

    rects.push({
      nodeId: node.id,
      x,
      y,
      w: MIND_NODE_W,
      h: MIND_NODE_H,
      side,
      depth,
    });

    const kids = visibleChildren(node.id);
    let cursorY = topY;
    for (const child of kids) {
      const childSpan = subtreeH.get(child.id) || MIND_NODE_H;
      edges.push({
        id: `ae_${node.id}_${child.id}`,
        parentId: node.id,
        childId: child.id,
        side,
        color: child.color,
      });
      placeSubtree(child, side, depth + 1, x, MIND_NODE_W, cursorY);
      cursorY += childSpan + MIND_GAP_Y;
    }
  };

  let rightCursorY = padY + Math.round((contentH - rightTotalH) / 2);
  for (const child of rightKids) {
    edges.push({
      id: `ae_${root.id}_${child.id}`,
      parentId: root.id,
      childId: child.id,
      side: 'right',
      color: child.color,
    });
    placeSubtree(child, 'right', 1, rootX, MIND_ROOT_W, rightCursorY);
    rightCursorY += (subtreeH.get(child.id) || MIND_NODE_H) + MIND_GAP_Y;
  }

  let leftCursorY = padY + Math.round((contentH - leftTotalH) / 2);
  for (const child of leftKids) {
    edges.push({
      id: `ae_${root.id}_${child.id}`,
      parentId: root.id,
      childId: child.id,
      side: 'left',
      color: child.color,
    });
    placeSubtree(child, 'left', 1, rootX, MIND_ROOT_W, leftCursorY);
    leftCursorY += (subtreeH.get(child.id) || MIND_NODE_H) + MIND_GAP_Y;
  }

  return {
    rects,
    edges,
    width: Math.max(980, padX * 2 + leftSpanW + MIND_ROOT_W + rightSpanW),
    height: Math.max(560, padY * 2 + contentH),
  };
}

const TREE_NODE_W = 180;
const TREE_NODE_H = 70;
const TREE_GAP_X = 22;
const TREE_GAP_Y = 58;

export function computeTopDownTreeLayout(state: AtlasState): AtlasLayoutResult {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes.find((n) => !n.floating) || state.nodes[0];
  if (!root) return { rects: [], edges: [], width: 900, height: 500 };

  const visibleChildren = (id: string): AtlasNode[] => {
    const node = byId.get(id);
    if (!node || node.collapsed) return [];
    return state.nodes.filter((n) => !n.floating && n.parentId === id);
  };

  const subtreeW = new Map<string, number>();
  const measureW = (id: string): number => {
    const kids = visibleChildren(id);
    if (kids.length === 0) {
      subtreeW.set(id, TREE_NODE_W);
      return TREE_NODE_W;
    }
    let total = 0;
    kids.forEach((k, idx) => {
      total += measureW(k.id);
      if (idx > 0) total += TREE_GAP_X;
    });
    const span = Math.max(TREE_NODE_W, total);
    subtreeW.set(id, span);
    return span;
  };

  const totalW = measureW(root.id);
  const padX = 64;
  const padY = 52;

  const rects: AtlasLayoutRect[] = [];
  const edges: AtlasLayoutEdge[] = [];
  let maxBottom = 0;

  const place = (node: AtlasNode, depth: number, leftX: number) => {
    const span = subtreeW.get(node.id) || TREE_NODE_W;
    const x = Math.round(leftX + (span - TREE_NODE_W) / 2);
    const y = padY + depth * (TREE_NODE_H + TREE_GAP_Y);
    maxBottom = Math.max(maxBottom, y + TREE_NODE_H);

    rects.push({
      nodeId: node.id,
      x,
      y,
      w: TREE_NODE_W,
      h: TREE_NODE_H,
      side: depth === 0 ? 'center' : 'down',
      depth,
    });

    const kids = visibleChildren(node.id);
    const kidsWidth =
      kids.reduce((s, k, i) => s + (subtreeW.get(k.id) || TREE_NODE_W) + (i > 0 ? TREE_GAP_X : 0), 0);
    let cursorX = leftX + Math.round((span - kidsWidth) / 2);
    for (const child of kids) {
      const childW = subtreeW.get(child.id) || TREE_NODE_W;
      edges.push({
        id: `ae_${node.id}_${child.id}`,
        parentId: node.id,
        childId: child.id,
        side: 'down',
        color: child.color,
      });
      place(child, depth + 1, cursorX);
      cursorX += childW + TREE_GAP_X;
    }
  };

  place(root, 0, padX);

  return {
    rects,
    edges,
    width: Math.max(980, totalW + padX * 2),
    height: Math.max(560, maxBottom + padY),
  };
}

/**
 * Ishikawa Fishbone (Root-Cause Analysis) Layout
 * Horizontal spine from left tail into Root Effect Box on the right.
 * Major categories branch diagonally above and below the spine, with zero-overlap horizontal twigs.
 */
export function computeFishboneLayout(state: AtlasState): AtlasLayoutResult {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes.find((n) => !n.floating) || state.nodes[0];
  if (!root) return { rects: [], edges: [], width: 980, height: 560 };

  const visibleChildren = (id: string): AtlasNode[] => {
    const node = byId.get(id);
    if (!node || node.collapsed) return [];
    return state.nodes.filter((n) => !n.floating && n.parentId === id);
  };

  const collectSubtreeBFS = (branchRoot: AtlasNode): Array<{ node: AtlasNode; depth: number }> => {
    const out: Array<{ node: AtlasNode; depth: number }> = [];
    const walk = (n: AtlasNode, d: number) => {
      for (const kid of visibleChildren(n.id)) {
        out.push({ node: kid, depth: d });
        walk(kid, d + 1);
      }
    };
    walk(branchRoot, 2);
    return out;
  };

  const NODE_W = 166;
  const NODE_H = 58;
  const ROOT_W = 204;
  const ROOT_H = 74;
  const LEAF_STEP_Y = 74;

  const categories = visibleChildren(root.id);
  const topCats: AtlasNode[] = [];
  const bottomCats: AtlasNode[] = [];
  categories.forEach((c, idx) => {
    if (idx % 2 === 0) topCats.push(c);
    else bottomCats.push(c);
  });

  const topSubtrees = topCats.map((c) => ({ cat: c, descendants: collectSubtreeBFS(c) }));
  const bottomSubtrees = bottomCats.map((c) => ({ cat: c, descendants: collectSubtreeBFS(c) }));

  const maxTopCount = topSubtrees.reduce((m, s) => Math.max(m, s.descendants.length), 0);
  const maxBottomCount = bottomSubtrees.reduce((m, s) => Math.max(m, s.descendants.length), 0);

  const padX = 56;
  const padY = 56;
  const spineGapHalf = 48;
  const topArmHeight = NODE_H + 34 + Math.max(1, maxTopCount) * LEAF_STEP_Y;
  const bottomArmHeight = NODE_H + 34 + Math.max(1, maxBottomCount) * LEAF_STEP_Y;
  const spineY = padY + topArmHeight + spineGapHalf;

  const slotW = NODE_W + 64;
  const topColsW = topSubtrees.length * slotW;
  const bottomColsW = bottomSubtrees.length * slotW;
  const colsSpanW = Math.max(460, topColsW, bottomColsW + 84);

  const rootX = padX + colsSpanW + 48;
  const rootY = Math.round(spineY - ROOT_H / 2);

  const rects: AtlasLayoutRect[] = [
    {
      nodeId: root.id,
      x: rootX,
      y: rootY,
      w: ROOT_W,
      h: ROOT_H,
      side: 'center',
      depth: 0,
    },
  ];
  const edges: AtlasLayoutEdge[] = [];

  topSubtrees.forEach(({ cat, descendants }, idx) => {
    const colX = padX + idx * slotW;
    const catY = padY;
    rects.push({
      nodeId: cat.id,
      x: colX,
      y: catY,
      w: NODE_W,
      h: NODE_H,
      side: 'top',
      depth: 1,
    });
    edges.push({
      id: `fb_${root.id}_${cat.id}`,
      parentId: root.id,
      childId: cat.id,
      side: 'top',
      color: cat.color,
    });

    descendants.forEach(({ node, depth }, dIdx) => {
      const leafX = colX + Math.min(28, (depth - 2) * 16);
      const leafY = catY + NODE_H + 22 + dIdx * LEAF_STEP_Y;
      rects.push({
        nodeId: node.id,
        x: leafX,
        y: leafY,
        w: NODE_W,
        h: NODE_H,
        side: 'top',
        depth,
      });
      edges.push({
        id: `fb_${node.parentId}_${node.id}`,
        parentId: node.parentId || cat.id,
        childId: node.id,
        side: 'top',
        color: node.color,
      });
    });
  });

  bottomSubtrees.forEach(({ cat, descendants }, idx) => {
    // Stagger horizontally by 42px so bottom diagonal ribs intersect spine between top ribs
    const colX = padX + 42 + idx * slotW;
    const catY = spineY + spineGapHalf + Math.max(1, maxBottomCount) * LEAF_STEP_Y + 26;
    rects.push({
      nodeId: cat.id,
      x: colX,
      y: catY,
      w: NODE_W,
      h: NODE_H,
      side: 'bottom',
      depth: 1,
    });
    edges.push({
      id: `fb_${root.id}_${cat.id}`,
      parentId: root.id,
      childId: cat.id,
      side: 'bottom',
      color: cat.color,
    });

    descendants.forEach(({ node, depth }, dIdx) => {
      const leafX = colX + Math.min(28, (depth - 2) * 16);
      const leafY = spineY + spineGapHalf + 18 + dIdx * LEAF_STEP_Y;
      rects.push({
        nodeId: node.id,
        x: leafX,
        y: leafY,
        w: NODE_W,
        h: NODE_H,
        side: 'bottom',
        depth,
      });
      edges.push({
        id: `fb_${node.parentId}_${node.id}`,
        parentId: node.parentId || cat.id,
        childId: node.id,
        side: 'bottom',
        color: node.color,
      });
    });
  });

  return {
    rects,
    edges,
    width: Math.max(980, rootX + ROOT_W + padX),
    height: Math.max(580, spineY + spineGapHalf + bottomArmHeight + padY),
    spine: { x1: padX, y1: spineY, x2: rootX, y2: spineY },
  };
}

/**
 * Horizontal Strategy Timeline Layout
 * Central horizontal axis with Root anchor at left and phase pillars across X,
 * placing child milestones vertically above & below each phase.
 */
export function computeTimelineLayout(state: AtlasState): AtlasLayoutResult {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes.find((n) => !n.floating) || state.nodes[0];
  if (!root) return { rects: [], edges: [], width: 980, height: 560 };

  const visibleChildren = (id: string): AtlasNode[] => {
    const node = byId.get(id);
    if (!node || node.collapsed) return [];
    return state.nodes.filter((n) => !n.floating && n.parentId === id);
  };

  const collectDescendants = (pillar: AtlasNode): Array<{ node: AtlasNode; depth: number }> => {
    const out: Array<{ node: AtlasNode; depth: number }> = [];
    const walk = (n: AtlasNode, d: number) => {
      for (const kid of visibleChildren(n.id)) {
        out.push({ node: kid, depth: d });
        walk(kid, d + 1);
      }
    };
    walk(pillar, 2);
    return out;
  };

  const ROOT_W = 196;
  const ROOT_H = 72;
  const PILLAR_W = 186;
  const PILLAR_H = 68;
  const CHILD_W = 176;
  const CHILD_H = 60;
  const COL_GAP = 42;
  const STEP_Y = 76;

  const pillars = visibleChildren(root.id);
  const pillarData = pillars.map((p, idx) => ({
    pillar: p,
    descendants: collectDescendants(p),
    direction: idx % 2 === 0 ? ('top' as const) : ('bottom' as const),
  }));

  const maxTopSteps = pillarData
    .filter((d) => d.direction === 'top')
    .reduce((m, d) => Math.max(m, d.descendants.length), 0);
  const maxBottomSteps = pillarData
    .filter((d) => d.direction === 'bottom')
    .reduce((m, d) => Math.max(m, d.descendants.length), 0);

  const padX = 56;
  const padY = 60;
  const axisY = padY + Math.max(1, maxTopSteps) * STEP_Y + 54;

  const rootX = padX;
  const rootY = Math.round(axisY - ROOT_H / 2);

  const rects: AtlasLayoutRect[] = [
    {
      nodeId: root.id,
      x: rootX,
      y: rootY,
      w: ROOT_W,
      h: ROOT_H,
      side: 'center',
      depth: 0,
    },
  ];
  const edges: AtlasLayoutEdge[] = [];

  let cursorX = rootX + ROOT_W + 52;
  pillarData.forEach(({ pillar, descendants, direction }) => {
    const px = cursorX;
    const py = Math.round(axisY - PILLAR_H / 2);
    rects.push({
      nodeId: pillar.id,
      x: px,
      y: py,
      w: PILLAR_W,
      h: PILLAR_H,
      side: direction,
      depth: 1,
    });
    edges.push({
      id: `tl_${root.id}_${pillar.id}`,
      parentId: root.id,
      childId: pillar.id,
      side: 'right',
      color: pillar.color,
    });

    descendants.forEach(({ node, depth }, dIdx) => {
      const cy =
        direction === 'top'
          ? py - (dIdx + 1) * STEP_Y
          : py + PILLAR_H + 16 + dIdx * STEP_Y;
      const cx = px + Math.round((PILLAR_W - CHILD_W) / 2);
      rects.push({
        nodeId: node.id,
        x: cx,
        y: cy,
        w: CHILD_W,
        h: CHILD_H,
        side: direction,
        depth,
      });
      edges.push({
        id: `tl_${node.parentId}_${node.id}`,
        parentId: node.parentId || pillar.id,
        childId: node.id,
        side: direction,
        color: node.color,
      });
    });

    cursorX += PILLAR_W + COL_GAP;
  });

  const totalW = Math.max(980, cursorX + padX);
  const totalH = Math.max(
    560,
    axisY + Math.round(PILLAR_H / 2) + Math.max(1, maxBottomSteps) * STEP_Y + padY + 30
  );

  return {
    rects,
    edges,
    width: totalW,
    height: totalH,
    spine: {
      x1: rootX + ROOT_W,
      y1: axisY,
      x2: Math.max(rootX + ROOT_W + 40, cursorX - COL_GAP + 20),
      y2: axisY,
    },
  };
}

// ============================================================================
// 2D TREE-MATRIX COMPARISON TABLE PROJECTION
// ============================================================================

export function computeTreeMatrixRows(state: AtlasState): AtlasTreeMatrixRow[] {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes.find((n) => !n.floating);
  if (!root) return [];

  const rollups = computeNodeRollupStats(state);
  const rows: AtlasTreeMatrixRow[] = [];

  const pillars = state.nodes.filter((n) => !n.floating && n.parentId === root.id);
  const walk = (node: AtlasNode, pillar: AtlasNode, depth: number) => {
    const stat = rollups[node.id];
    rows.push({
      pillarId: pillar.id,
      pillarTitle: pillar.title,
      pillarColor: pillar.color,
      nodeId: node.id,
      title: node.title,
      depth,
      owner: node.owner || 'Unassigned',
      status: node.status,
      priority: node.priority || 'P3',
      timeframe: node.timeframe || '—',
      progressPct: stat ? stat.progressPct : null,
      excerptCount: (node.excerpts || []).length,
      notesPreview: node.notesMarkdown.replace(/\s+/g, ' ').trim().slice(0, 120),
    });

    if (!node.collapsed) {
      const kids = state.nodes.filter((n) => !n.floating && n.parentId === node.id);
      for (const kid of kids) {
        walk(kid, pillar, depth + 1);
      }
    }
  };

  for (const pillar of pillars) {
    walk(pillar, pillar, 1);
  }
  return rows;
}

// ============================================================================
// WEIGHTED DECISION MATRIX ENGINE + SENSITIVITY ANALYSIS
// ============================================================================

export function evaluateDecisionMatrix(state: AtlasState): AtlasDecisionMatrixResult {
  const criteria = state.criteria;
  const totalWeight = criteria.reduce((sum, c) => sum + Math.max(0, c.weight), 0);
  const normalizedWeights: Record<string, number> = {};
  for (const c of criteria) {
    normalizedWeights[c.id] =
      totalWeight > 0 ? Math.round((Math.max(0, c.weight) / totalWeight) * 100) : 0;
  }

  let options = state.nodes.filter((n) => !n.floating && n.isDecisionOption);
  if (options.length === 0) {
    options = state.nodes.filter((n) => !n.floating && n.parentId === state.rootId);
  }

  const rawRows = options.map((opt) => {
    const scoresByCriterion: Record<string, number> = {};
    let weightedSum = 0;
    for (const c of criteria) {
      const val = Math.max(1, Math.min(5, Math.round(opt.scores[c.id] ?? 3)));
      scoresByCriterion[c.id] = val;
      weightedSum += val * Math.max(0, c.weight);
    }
    const weightedAverage =
      totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : 0;
    const weightedPct = Math.round((weightedAverage / 5) * 100);
    return {
      nodeId: opt.id,
      title: opt.title,
      owner: opt.owner,
      color: opt.color,
      status: opt.status,
      scoresByCriterion,
      weightedAverage,
      weightedPct,
      prosCount: opt.pros.length,
      consCount: opt.cons.length,
      rank: 1,
    };
  });

  rawRows.sort((a, b) => b.weightedAverage - a.weightedAverage || a.title.localeCompare(b.title));
  const rows = rawRows.map((row, idx) => ({ ...row, rank: idx + 1 }));

  return {
    totalWeight,
    normalizedWeights,
    rows,
    winnerNodeId: rows[0]?.nodeId || null,
  };
}

export function evaluateDecisionMatrixSensitivity(
  state: AtlasState,
  criterionId: string,
  multiplier = 1.5
): AtlasDecisionSensitivityResult {
  const base = evaluateDecisionMatrix(state);
  const targetCrit = state.criteria.find((c) => c.id === criterionId) || state.criteria[0];
  if (!targetCrit) {
    return {
      criterionId,
      criterionName: 'None',
      multiplier,
      baseWinnerId: base.winnerNodeId,
      sensitivityWinnerId: base.winnerNodeId,
      flipsWinner: false,
      rows: base.rows,
    };
  }

  const clampedMult = Math.max(0, Math.min(3, multiplier));
  const simulatedState: AtlasState = {
    ...state,
    criteria: state.criteria.map((c) =>
      c.id === targetCrit.id ? { ...c, weight: Math.round(c.weight * clampedMult) } : c
    ),
  };
  const simulated = evaluateDecisionMatrix(simulatedState);
  return {
    criterionId: targetCrit.id,
    criterionName: targetCrit.name,
    multiplier: clampedMult,
    baseWinnerId: base.winnerNodeId,
    sensitivityWinnerId: simulated.winnerNodeId,
    flipsWinner:
      Boolean(base.winnerNodeId) &&
      Boolean(simulated.winnerNodeId) &&
      base.winnerNodeId !== simulated.winnerNodeId,
    rows: simulated.rows,
  };
}

export function exportDecisionRationaleMarkdown(title: string, state: AtlasState): string {
  const matrix = evaluateDecisionMatrix(state);
  const winner = matrix.rows[0];
  const runnerUp = matrix.rows[1];
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const lines: string[] = [
    `# ${title} — Decision Rationale`,
    '',
    winner
      ? `**Recommended Pick:** **${winner.title}** (${winner.weightedAverage.toFixed(2)} / 5.00 · ${winner.weightedPct}% fit, Owner: ${winner.owner})`
      : 'No decision options scored yet.',
    '',
  ];
  if (winner && runnerUp) {
    const lead = (winner.weightedAverage - runnerUp.weightedAverage).toFixed(2);
    lines.push(
      `Leads runner-up **${runnerUp.title}** (${runnerUp.weightedAverage.toFixed(2)} / 5.00) by **+${lead}** points across ${state.criteria.length} weighted criteria.`,
      ''
    );
  }
  lines.push('## Criteria Weights', '');
  state.criteria.forEach((c) => {
    lines.push(`- **${c.name}**: weight ${c.weight} (${matrix.normalizedWeights[c.id] ?? 0}%)`);
  });
  lines.push('', '## Ranked Options & Trade-Offs', '');
  matrix.rows.forEach((row) => {
    const node = nodeMap.get(row.nodeId);
    lines.push(`### #${row.rank} ${row.title} — ${row.weightedAverage.toFixed(2)} / 5.00 (${row.weightedPct}%)`);
    if (node?.pros.length) lines.push(`- **Pros:** ${node.pros.join('; ')}`);
    if (node?.cons.length) lines.push(`- **Cons / Risks:** ${node.cons.join('; ')}`);
    lines.push('');
  });
  return lines.join('\n');
}

export function updateOptionScore(
  state: AtlasState,
  nodeId: string,
  criterionId: string,
  score: number
): AtlasState {
  const clamped = Math.max(1, Math.min(5, Math.round(score)));
  return {
    ...state,
    nodes: state.nodes.map((n) =>
      n.id === nodeId
        ? { ...n, isDecisionOption: true, scores: { ...n.scores, [criterionId]: clamped } }
        : n
    ),
  };
}

export function updateCriterionWeight(
  state: AtlasState,
  criterionId: string,
  weight: number
): AtlasState {
  const safe = Math.max(0, Math.min(100, Math.round(weight)));
  return {
    ...state,
    criteria: state.criteria.map((c) => (c.id === criterionId ? { ...c, weight: safe } : c)),
  };
}

export function addDecisionCriterion(
  state: AtlasState,
  name: string,
  weight = 20
): AtlasState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  const id = `crit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  return {
    ...state,
    criteria: [...state.criteria, { id, name: trimmed, weight: Math.max(5, Math.min(100, weight)) }],
  };
}

// ============================================================================
// BI-DIRECTIONAL [[WIKILINKS]], BACKLINKS & KNOWLEDGE GRAPH
// ============================================================================

export function extractWikiLinksFromMarkdown(markdown: string): string[] {
  if (!markdown) return [];
  const matches = new Set<string>();
  const regex = /\[\[([^\]\n]{1,100})\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(markdown)) !== null) {
    const cleaned = m[1].trim();
    if (cleaned) matches.add(cleaned);
  }
  return Array.from(matches);
}

export function buildKnowledgeGraph(
  currentSceneId: string,
  currentSceneTitle: string,
  state: AtlasState,
  allScenes: SceneDocument[]
): AtlasKnowledgeGraphResult {
  const nodes: AtlasKnowledgeGraphNode[] = [];
  const edges: AtlasKnowledgeGraphEdge[] = [];
  const backlinksByNodeId: Record<string, AtlasKnowledgeBacklink[]> = {};
  const edgeKeys = new Set<string>();

  const pushBacklink = (targetNodeId: string, link: AtlasKnowledgeBacklink) => {
    if (!backlinksByNodeId[targetNodeId]) backlinksByNodeId[targetNodeId] = [];
    const exists = backlinksByNodeId[targetNodeId].some(
      (b) =>
        b.sourceSceneId === link.sourceSceneId &&
        b.sourceNodeId === link.sourceNodeId &&
        b.kind === link.kind
    );
    if (!exists) backlinksByNodeId[targetNodeId].push(link);
  };

  const pushEdge = (edge: AtlasKnowledgeGraphEdge) => {
    if (edge.fromId === edge.toId) return;
    const key = `${edge.fromId}->${edge.toId}:${edge.kind}`;
    if (!edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push(edge);
    }
  };

  const currentNodesByNormalizedTitle = new Map<string, AtlasNode>();
  for (const n of state.nodes) {
    currentNodesByNormalizedTitle.set(n.title.trim().toLowerCase(), n);
  }

  // 1. Scan active map's nodes for [[WikiLinks]] & parent hierarchy
  for (const n of state.nodes) {
    if (!n.floating && n.parentId) {
      pushEdge({
        id: `kg_h_${n.parentId}_${n.id}`,
        fromId: `node:${n.parentId}`,
        toId: `node:${n.id}`,
        label: 'branch',
        kind: 'hierarchy',
      });
    }

    const wikiRefs = extractWikiLinksFromMarkdown(n.notesMarkdown);
    for (const refTitle of wikiRefs) {
      const targetLocal = currentNodesByNormalizedTitle.get(refTitle.toLowerCase());
      if (targetLocal && targetLocal.id !== n.id) {
        pushBacklink(targetLocal.id, {
          sourceSceneId: currentSceneId,
          sourceSceneTitle: currentSceneTitle,
          sourceNodeId: n.id,
          sourceNodeTitle: n.title,
          kind: 'wikilink',
          excerpt: n.notesMarkdown.slice(0, 120),
        });
        pushEdge({
          id: `kg_w_${n.id}_${targetLocal.id}`,
          fromId: `node:${n.id}`,
          toId: `node:${targetLocal.id}`,
          label: `[[${refTitle}]]`,
          kind: 'wikilink',
        });
      }
    }
  }

  // 2. Relationship arcs
  for (const rel of state.relations || []) {
    const fromNode = state.nodes.find((n) => n.id === rel.fromId);
    const toNode = state.nodes.find((n) => n.id === rel.toId);
    if (!fromNode || !toNode) continue;
    pushBacklink(toNode.id, {
      sourceSceneId: currentSceneId,
      sourceSceneTitle: currentSceneTitle,
      sourceNodeId: fromNode.id,
      sourceNodeTitle: fromNode.title,
      kind: 'relation',
      excerpt: rel.label,
    });
    pushEdge({
      id: `kg_r_${rel.id}`,
      fromId: `node:${fromNode.id}`,
      toId: `node:${toNode.id}`,
      label: rel.label || 'relates',
      kind: 'relation',
    });
  }

  // 3. Cross-workspace scenes: explicit backlinks + external [[WikiLinks]] matching nodes in active map
  const linkedBoardIds = new Set<string>();
  for (const n of state.nodes) {
    for (const sid of n.backlinkSceneIds) {
      linkedBoardIds.add(sid);
    }
  }

  for (const other of allScenes) {
    if (other.isTrashed || other.id === currentSceneId) continue;
    const otherAtlas = other.studioData?.atlas as Partial<AtlasState> | undefined;
    let referencedActiveMap = false;

    if (otherAtlas && Array.isArray(otherAtlas.nodes)) {
      for (const otherNode of otherAtlas.nodes) {
        const refs = extractWikiLinksFromMarkdown(otherNode.notesMarkdown || '');
        for (const r of refs) {
          const hit = currentNodesByNormalizedTitle.get(r.toLowerCase());
          if (hit) {
            referencedActiveMap = true;
            pushBacklink(hit.id, {
              sourceSceneId: other.id,
              sourceSceneTitle: other.title,
              sourceNodeId: otherNode.id,
              sourceNodeTitle: otherNode.title,
              kind: 'wikilink',
              excerpt: (otherNode.notesMarkdown || '').slice(0, 110),
            });
            pushEdge({
              id: `kg_extw_${other.id}_${otherNode.id}_${hit.id}`,
              fromId: `board:${other.id}`,
              toId: `node:${hit.id}`,
              label: `[[${hit.title}]]`,
              kind: 'wikilink',
            });
          }
        }
        if (Array.isArray(otherNode.backlinkSceneIds) && otherNode.backlinkSceneIds.includes(currentSceneId)) {
          referencedActiveMap = true;
          pushBacklink(state.rootId, {
            sourceSceneId: other.id,
            sourceSceneTitle: other.title,
            sourceNodeId: otherNode.id,
            sourceNodeTitle: otherNode.title,
            kind: 'board_backlink',
          });
          pushEdge({
            id: `kg_extb_${other.id}_${state.rootId}`,
            fromId: `board:${other.id}`,
            toId: `node:${state.rootId}`,
            label: 'Backlink',
            kind: 'board_backlink',
          });
        }
      }
    }

    if (linkedBoardIds.has(other.id) || referencedActiveMap) {
      nodes.push({
        id: `board:${other.id}`,
        sceneId: other.id,
        label: other.title,
        subtitle: other.appType ? `Calque ${other.appType.toUpperCase()}` : 'Workspace Board',
        kind: 'workspace_board',
        isCurrentScene: false,
        color: '#f7f7f5',
        backlinkCount: 0,
      });
    }
  }

  // Also add edges for active node -> workspace board backlinks
  for (const n of state.nodes) {
    for (const sid of n.backlinkSceneIds) {
      if (nodes.some((gn) => gn.id === `board:${sid}`)) {
        pushEdge({
          id: `kg_b_${n.id}_${sid}`,
          fromId: `node:${n.id}`,
          toId: `board:${sid}`,
          label: 'Links to board',
          kind: 'board_backlink',
        });
      }
    }
  }

  // Prepend active map's nodes
  const activeGraphNodes: AtlasKnowledgeGraphNode[] = state.nodes.map((n) => ({
    id: `node:${n.id}`,
    sceneId: currentSceneId,
    label: n.title,
    subtitle: `${n.owner} · ${ATLAS_STATUS_META[n.status].label}`,
    kind: 'atlas_node',
    isCurrentScene: true,
    color: n.color,
    backlinkCount: (backlinksByNodeId[n.id] || []).length,
  }));

  return {
    nodes: [...activeGraphNodes, ...nodes],
    edges,
    backlinksByNodeId,
  };
}

// ============================================================================
// PITCH MODE & SPACED-REPETITION FLASHCARDS
// ============================================================================

export function buildPitchSequence(state: AtlasState): AtlasPitchStep[] {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes.find((n) => !n.floating);
  if (!root) return [];

  const steps: AtlasPitchStep[] = [];
  const walk = (node: AtlasNode, depth: number, breadcrumb: string[]) => {
    const nextBreadcrumb = [...breadcrumb, node.title];
    steps.push({
      nodeId: node.id,
      title: node.title,
      depth,
      owner: node.owner,
      role: node.role,
      status: node.status,
      priority: node.priority,
      color: node.color,
      notesMarkdown: node.notesMarkdown,
      pros: node.pros,
      cons: node.cons,
      excerpts: node.excerpts || [],
      breadcrumb: nextBreadcrumb,
    });
    if (!node.collapsed) {
      const kids = state.nodes.filter((c) => !c.floating && c.parentId === node.id);
      for (const kid of kids) {
        walk(kid, depth + 1, nextBreadcrumb);
      }
    }
  };
  walk(root, 0, []);
  return steps;
}

export function extractFlashcardsFromAtlas(state: AtlasState): AtlasFlashcard[] {
  const cards: AtlasFlashcard[] = [];
  const byId = new Map(state.nodes.map((n) => [n.id, n]));

  for (const node of state.nodes) {
    if (node.floating) continue;
    const kids = state.nodes.filter((c) => !c.floating && c.parentId === node.id);
    const parent = node.parentId ? byId.get(node.parentId) : null;
    const branchLabel = parent ? parent.title : 'Root Map';

    if (kids.length >= 2) {
      cards.push({
        id: `fc_branch_${node.id}`,
        nodeId: node.id,
        prompt: `What are the ${kids.length} sub-branches under "${node.title}"?`,
        answer: kids.map((k, idx) => `${idx + 1}. ${k.title}`).join('\n'),
        hint: `Owner: ${node.owner}`,
        branchLabel,
      });
    }

    if (node.notesMarkdown.trim().length > 16 && node.id !== state.rootId) {
      cards.push({
        id: `fc_note_${node.id}`,
        nodeId: node.id,
        prompt: `Explain "${node.title}" (${branchLabel})`,
        answer: [
          node.notesMarkdown.trim(),
          node.pros.length ? `Pros: ${node.pros.join('; ')}` : '',
          node.cons.length ? `Risks: ${node.cons.join('; ')}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
        hint: `${ATLAS_STATUS_META[node.status].label}${node.priority ? ` · ${node.priority}` : ''}`,
        branchLabel,
      });
    }
  }

  return cards;
}

export function exportFlashcardsToAnkiCsv(title: string, state: AtlasState): string {
  const cards = extractFlashcardsFromAtlas(state);
  const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/\r?\n/g, '<br>')}"`;
  const lines = ['Front,Back,Tags'];
  const safeTag = title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  for (const card of cards) {
    lines.push(`${esc(card.prompt)},${esc(card.answer)},${esc(`calque_atlas ${safeTag}`)}`);
  }
  return lines.join('\n');
}

// ============================================================================
// AI BRANCH EXPANDER & SUBTREE SYNTHESIZER
// ============================================================================

export function expandBranchWithSuggestions(
  state: AtlasState,
  parentId: string
): { state: AtlasState; addedCount: number } {
  const parent = state.nodes.find((n) => n.id === parentId);
  if (!parent) return { state, addedCount: 0 };

  const existingTitles = new Set(
    state.nodes
      .filter((n) => n.parentId === parent.id)
      .map((n) => n.title.toLowerCase().trim())
  );

  const base = parent.title.replace(/\?$/, '').trim();
  const candidates = [
    `${base} — Success Metrics`,
    `${base} — Key Risks & Mitigations`,
    `${base} — 30-Day Rollout Plan`,
  ].filter((t) => !existingTitles.has(t.toLowerCase()));

  let nextState = state;
  for (const title of candidates) {
    nextState = addChildNode(nextState, parent.id, title).state;
  }
  return { state: nextState, addedCount: candidates.length };
}

export interface AiExpandedBranchPayload {
  summary?: string;
  children?: Array<{
    title: string;
    notes?: string;
    owner?: string;
    priority?: AtlasPriority;
    pros?: string[];
    cons?: string[];
  }>;
  parentPros?: string[];
  parentCons?: string[];
}

export function applyAiExpandedNodes(
  state: AtlasState,
  parentId: string,
  payload: AiExpandedBranchPayload
): { state: AtlasState; addedCount: number } {
  let nextState = state;
  const parent = nextState.nodes.find((n) => n.id === parentId);
  if (!parent) return { state, addedCount: 0 };

  if (Array.isArray(payload.parentPros) || Array.isArray(payload.parentCons)) {
    nextState = updateAtlasNode(nextState, parentId, {
      pros: Array.from(new Set([...parent.pros, ...(payload.parentPros || [])])),
      cons: Array.from(new Set([...parent.cons, ...(payload.parentCons || [])])),
    });
  }

  let addedCount = 0;
  const existingTitles = new Set(
    nextState.nodes
      .filter((n) => n.parentId === parentId)
      .map((n) => n.title.toLowerCase().trim())
  );

  for (const item of payload.children || []) {
    const cleanTitle = (item.title || '').trim();
    if (!cleanTitle || existingTitles.has(cleanTitle.toLowerCase())) continue;
    existingTitles.add(cleanTitle.toLowerCase());
    const added = addChildNode(nextState, parentId, cleanTitle);
    nextState = added.state;
    if (added.newNodeId) {
      addedCount += 1;
      nextState = updateAtlasNode(nextState, added.newNodeId, {
        notesMarkdown: (item.notes || '').trim(),
        owner: item.owner?.trim() || parent.owner,
        priority: item.priority,
        pros: Array.isArray(item.pros) ? item.pros : [],
        cons: Array.isArray(item.cons) ? item.cons : [],
      });
    }
  }

  return { state: nextState, addedCount };
}

export interface AiExtractedAtlasDocPayload {
  rootTitle: string;
  summary?: string;
  branches: Array<{
    title: string;
    owner?: string;
    priority?: AtlasPriority;
    notes?: string;
    quote?: string;
    sourceTitle?: string;
    children?: Array<{
      title: string;
      notes?: string;
      priority?: AtlasPriority;
    }>;
  }>;
}

export function buildAtlasFromExtractedDoc(
  payload: AiExtractedAtlasDocPayload,
  fallbackTitle = 'Extracted Knowledge Atlas'
): AtlasState {
  const base = createDefaultAtlasState();
  const rootId = 'an_ext_root';
  const rootTitle = (payload.rootTitle || fallbackTitle).trim().slice(0, 80);

  const nodes: AtlasNode[] = [
    {
      id: rootId,
      parentId: null,
      title: rootTitle,
      owner: 'Research Synthesis',
      status: 'aligned',
      priority: 'P1',
      color: '#f4ecd6',
      tags: ['extracted', 'synthesis'],
      notesMarkdown: payload.summary || `Synthesized from source document into "${rootTitle}".`,
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      excerpts: [],
    },
  ];

  (payload.branches || []).slice(0, 8).forEach((branch, bIdx) => {
    const bId = `an_ext_b_${bIdx + 1}`;
    const color = ATLAS_BRANCH_COLORS[bIdx % ATLAS_BRANCH_COLORS.length];
    const scores: Record<string, number> = {};
    for (const c of base.criteria) scores[c.id] = 3;

    nodes.push({
      id: bId,
      parentId: rootId,
      title: (branch.title || `Theme ${bIdx + 1}`).trim(),
      owner: branch.owner || 'Lead',
      status: bIdx < 2 ? 'aligned' : 'exploring',
      priority: branch.priority || 'P2',
      color,
      tags: ['extracted'],
      notesMarkdown: (branch.notes || '').trim(),
      checklist: [],
      pros: [],
      cons: [],
      scores,
      backlinkSceneIds: [],
      isDecisionOption: true,
      excerpts: branch.quote
        ? [
            {
              id: `ex_doc_${bIdx + 1}`,
              quote: branch.quote.trim(),
              sourceTitle: branch.sourceTitle || 'Source Document',
            },
          ]
        : [],
    });

    (branch.children || []).slice(0, 5).forEach((child, cIdx) => {
      nodes.push({
        id: `an_ext_c_${bIdx + 1}_${cIdx + 1}`,
        parentId: bId,
        title: (child.title || `Detail ${cIdx + 1}`).trim(),
        owner: branch.owner || 'Lead',
        status: 'exploring',
        priority: child.priority || 'P3',
        color,
        tags: [],
        notesMarkdown: (child.notes || '').trim(),
        checklist: [],
        pros: [],
        cons: [],
        scores: {},
        backlinkSceneIds: [],
        excerpts: [],
      });
    });
  });

  return {
    ...base,
    rootId,
    nodes,
    relations: [],
    summaries: [],
    boundaries: [],
  };
}

export function synthesizeSubtreeBrief(title: string, state: AtlasState, focusId?: string): string {
  const targetId = focusId || state.rootId;
  const target = state.nodes.find((n) => n.id === targetId) || state.nodes[0];
  if (!target) return `# ${title}\n\n_Empty map._`;

  const kids = getChildrenOf(state.nodes, target.id);
  const matrix = evaluateDecisionMatrix(state);
  const lines: string[] = [
    `# ${title} — Executive Synthesis`,
    '',
    `**Focus Branch:** ${target.title} (${target.owner} · ${ATLAS_STATUS_META[target.status].label}${target.priority ? ` · ${target.priority}` : ''})`,
    '',
  ];

  if (target.notesMarkdown.trim()) {
    lines.push(target.notesMarkdown.trim(), '');
  }

  if (kids.length > 0) {
    lines.push(`## Sub-Branches (${kids.length})`, '');
    kids.forEach((k, idx) => {
      lines.push(
        `${idx + 1}. **${k.title}** — Owner: ${k.owner} (${ATLAS_STATUS_META[k.status].label})`
      );
      if (k.notesMarkdown.trim()) {
        lines.push(`   ${k.notesMarkdown.trim()}`);
      }
    });
    lines.push('');
  }

  if (matrix.rows.length > 0 && target.id === state.rootId) {
    lines.push('## Weighted Decision Recommendation', '');
    matrix.rows.forEach((row) => {
      lines.push(
        `- **#${row.rank} ${row.title}**: ${row.weightedAverage.toFixed(2)} / 5.00 (${row.weightedPct}%)`
      );
    });
  }

  return lines.join('\n');
}

// ============================================================================
// OPEN-FORMAT INTEROP SERIALIZERS (MARKDOWN, OPML 2.0, OBSIDIAN .CANVAS, SVG, HTML)
// ============================================================================

export function exportAtlasToMarkdown(title: string, state: AtlasState): string {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes[0];
  if (!root) return `# ${title}\n`;

  const lines: string[] = [`# ${title}`, ''];

  const walk = (node: AtlasNode, depth: number) => {
    const indent = '  '.repeat(depth);
    const meta = [node.owner, node.status, node.priority, ...node.tags.map((t) => `#${t}`)]
      .filter(Boolean)
      .join(' · ');
    lines.push(`${indent}- **${node.title}** _(${meta})_`);
    if (node.notesMarkdown.trim()) {
      lines.push(`${indent}  > ${node.notesMarkdown.trim().replace(/\n+/g, ' ')}`);
    }
    for (const ex of node.excerpts || []) {
      lines.push(`${indent}  > "${ex.quote}" — _${ex.sourceTitle}_`);
    }
    const kids = state.nodes.filter((n) => !n.floating && n.parentId === node.id);
    for (const child of kids) {
      walk(child, depth + 1);
    }
  };

  walk(root, 0);

  const matrix = evaluateDecisionMatrix(state);
  if (matrix.rows.length > 0) {
    lines.push('', '## Decision Matrix Ranking', '');
    lines.push('| Rank | Option | Score | Weighted % | Owner |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const row of matrix.rows) {
      lines.push(
        `| #${row.rank} | ${row.title} | ${row.weightedAverage.toFixed(2)} / 5 | ${row.weightedPct}% | ${row.owner} |`
      );
    }
  }

  return lines.join('\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportAtlasToOpml(title: string, state: AtlasState): string {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const root = byId.get(state.rootId) || state.nodes[0];

  const renderNode = (node: AtlasNode, indent: string): string => {
    const kids = state.nodes.filter((n) => !n.floating && n.parentId === node.id);
    const noteAttr = node.notesMarkdown.trim()
      ? ` _note="${escapeXml(node.notesMarkdown.trim())}"`
      : '';
    if (kids.length === 0) {
      return `${indent}<outline text="${escapeXml(node.title)}"${noteAttr} />`;
    }
    const inner = kids.map((k) => renderNode(k, `${indent}  `)).join('\n');
    return `${indent}<outline text="${escapeXml(node.title)}"${noteAttr}>\n${inner}\n${indent}</outline>`;
  };

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head>',
    `    <title>${escapeXml(title)}</title>`,
    '  </head>',
    '  <body>',
    root ? renderNode(root, '    ') : '',
    '  </body>',
    '</opml>',
  ].join('\n');
}

/**
 * Exports active Atlas layout as an open JSON Canvas 1.0 (.canvas) file compatible with Obsidian Canvas.
 */
export function exportAtlasToObsidianCanvas(title: string, state: AtlasState): string {
  const layout =
    state.viewMode === 'tree'
      ? computeTopDownTreeLayout(state)
      : state.viewMode === 'fishbone'
      ? computeFishboneLayout(state)
      : state.viewMode === 'timeline'
      ? computeTimelineLayout(state)
      : computeRadialMindMapLayout(state);

  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const colorToCanvasIndex = (hex: string): string => {
    const idx = ATLAS_BRANCH_COLORS.indexOf(hex);
    return idx >= 0 ? String((idx % 6) + 1) : '4';
  };

  const canvasNodes = layout.rects.map((r) => {
    const node = byId.get(r.nodeId);
    const body = node
      ? `**${node.title}**\n\n${node.notesMarkdown || `_Owner: ${node.owner}_`}`.trim()
      : title;
    return {
      id: r.nodeId,
      type: 'text',
      x: r.x,
      y: r.y,
      width: Math.max(200, r.w),
      height: Math.max(96, r.h + 24),
      color: node ? colorToCanvasIndex(node.color) : '1',
      text: body,
    };
  });

  const canvasEdges = [
    ...layout.edges.map((e) => ({
      id: e.id,
      fromNode: e.parentId,
      fromSide: e.side === 'down' ? 'bottom' : e.side === 'left' ? 'left' : 'right',
      toNode: e.childId,
      toSide: e.side === 'down' ? 'top' : e.side === 'left' ? 'right' : 'left',
    })),
    ...(state.relations || []).map((rel) => ({
      id: rel.id,
      fromNode: rel.fromId,
      toNode: rel.toId,
      label: rel.label || '',
    })),
  ];

  return JSON.stringify({ nodes: canvasNodes, edges: canvasEdges }, null, 2);
}

/**
 * Imports an Obsidian JSON Canvas (.canvas) document back into a structured AtlasState.
 */
export function importObsidianCanvasToAtlas(
  jsonText: string,
  baseTitle = 'Obsidian Canvas Map'
): AtlasState {
  const base = createDefaultAtlasState();
  let parsed: { nodes?: Array<Record<string, unknown>>; edges?: Array<Record<string, unknown>> };
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return base;
  }
  const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
  if (rawNodes.length === 0) return base;

  const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
  const parentByChild = new Map<string, string>();
  for (const e of rawEdges) {
    const from = typeof e.fromNode === 'string' ? e.fromNode : '';
    const to = typeof e.toNode === 'string' ? e.toNode : '';
    if (from && to && from !== to && !parentByChild.has(to)) {
      parentByChild.set(to, from);
    }
  }

  // Pick a node with no parent as root, or synthesize root
  const roots = rawNodes.filter((n) => typeof n.id === 'string' && !parentByChild.has(n.id));
  let rootId: string;
  const atlasNodes: AtlasNode[] = [];

  if (roots.length === 1 && typeof roots[0].id === 'string') {
    rootId = roots[0].id;
  } else {
    rootId = 'an_canv_root';
    atlasNodes.push({
      id: rootId,
      parentId: null,
      title: baseTitle,
      owner: 'Imported',
      status: 'exploring',
      color: '#f4ecd6',
      tags: ['obsidian-canvas'],
      notesMarkdown: '',
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      excerpts: [],
    });
  }

  rawNodes.forEach((rn, idx) => {
    const id = typeof rn.id === 'string' ? rn.id : `an_c_${idx}`;
    const rawText =
      typeof rn.text === 'string'
        ? rn.text
        : typeof rn.file === 'string'
        ? rn.file
        : `Node ${idx + 1}`;
    const cleanLines = rawText.trim().split(/\r?\n/);
    const title = cleanLines[0].replace(/^#+\s*/, '').replace(/\*\*/g, '').trim() || `Node ${idx + 1}`;
    const notesMarkdown = cleanLines.slice(1).join('\n').trim();
    const assignedParent =
      id === rootId ? null : parentByChild.get(id) || rootId;

    atlasNodes.push({
      id,
      parentId: assignedParent,
      title,
      owner: 'Imported',
      status: 'exploring',
      color: ATLAS_BRANCH_COLORS[idx % ATLAS_BRANCH_COLORS.length],
      tags: ['canvas'],
      notesMarkdown,
      checklist: [],
      pros: [],
      cons: [],
      scores: assignedParent === rootId ? Object.fromEntries(base.criteria.map((c) => [c.id, 3])) : {},
      backlinkSceneIds: [],
      isDecisionOption: assignedParent === rootId,
      excerpts: [],
    });
  });

  return {
    ...base,
    rootId,
    nodes: atlasNodes,
    relations: [],
    summaries: [],
    boundaries: [],
  };
}

export function exportAtlasToSvg(title: string, state: AtlasState): string {
  const layout =
    state.viewMode === 'tree'
      ? computeTopDownTreeLayout(state)
      : state.viewMode === 'fishbone'
      ? computeFishboneLayout(state)
      : state.viewMode === 'timeline'
      ? computeTimelineLayout(state)
      : computeRadialMindMapLayout(state);

  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const rectMap = new Map(layout.rects.map((r) => [r.nodeId, r]));

  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`,
    `  <rect width="100%" height="100%" fill="#ffffff" />`,
    `  <text x="28" y="34" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="700" fill="#000000">${escapeXml(title)}</text>`,
  ];

  if (layout.spine) {
    lines.push(
      `  <line x1="${layout.spine.x1}" y1="${layout.spine.y1}" x2="${layout.spine.x2}" y2="${layout.spine.y2}" stroke="#000000" stroke-width="2.5" />`
    );
  }

  for (const edge of layout.edges) {
    const p = rectMap.get(edge.parentId);
    const c = rectMap.get(edge.childId);
    if (!p || !c) continue;
    const x1 = p.x + p.w / 2;
    const y1 = p.y + p.h / 2;
    const x2 = c.x + c.w / 2;
    const y2 = c.y + c.h / 2;
    lines.push(
      `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#737373" stroke-width="1.5" stroke-opacity="0.7" />`
    );
  }

  for (const r of layout.rects) {
    const node = byId.get(r.nodeId);
    if (!node) continue;
    const strokeW = r.depth === 0 ? 2 : 1;
    lines.push(
      `  <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="10" fill="${escapeXml(node.color)}" stroke="#000000" stroke-width="${strokeW}" />`,
      `  <text x="${r.x + 12}" y="${r.y + 24}" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="600" fill="#000000">${escapeXml(node.title.slice(0, 28))}</text>`,
      `  <text x="${r.x + 12}" y="${r.y + 42}" font-family="ui-monospace, monospace" font-size="10" fill="#404040">${escapeXml(node.owner)}</text>`
    );
  }

  lines.push('</svg>');
  return lines.join('\n');
}

export function exportAtlasToPrintHtml(title: string, state: AtlasState): string {
  const svg = exportAtlasToSvg(title, state);
  const md = exportAtlasToMarkdown(title, state)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return [
    '<!doctype html>',
    '<html><head><meta charset="utf-8" />',
    `<title>${escapeXml(title)} — Calque Atlas Poster</title>`,
    '<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:1100px;margin:32px auto;padding:0 24px;color:#000}h1{font-size:22px;margin-bottom:16px}.diagram{border:1px solid #e6e6e6;border-radius:12px;overflow:auto;padding:12px;margin-bottom:24px}pre{background:#f7f7f5;padding:16px;border-radius:10px;white-space:pre-wrap;font-size:12px;line-height:1.5}</style>',
    '</head><body>',
    `<h1>${escapeXml(title)}</h1>`,
    `<div class="diagram">${svg}</div>`,
    `<pre>${md}</pre>`,
    '</body></html>',
  ].join('\n');
}

export function parseMarkdownOutlineToAtlas(markdown: string, baseTitle = 'Imported Map'): AtlasState {
  const base = createDefaultAtlasState();
  const rawLines = markdown
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, '  '))
    .filter((line) => /^\s*[-*]\s+/.test(line));

  if (rawLines.length === 0) return base;

  const rootId = 'an_imp_root';
  const nodes: AtlasNode[] = [
    {
      id: rootId,
      parentId: null,
      title: baseTitle,
      owner: 'Imported',
      status: 'exploring',
      color: '#f4ecd6',
      tags: ['imported'],
      notesMarkdown: '',
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      excerpts: [],
    },
  ];

  const stack: { indent: number; id: string; color: string }[] = [
    { indent: -1, id: rootId, color: '#f4ecd6' },
  ];

  let topCount = 0;
  rawLines.forEach((line, idx) => {
    const match = line.match(/^(\s*)[-*]\s+(.+)$/);
    if (!match) return;
    const indent = match[1].length;
    const text = match[2].replace(/^\*\*(.+?)\*\*.*$/, '$1').trim();
    if (!text) return;

    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    const isTop = parent.id === rootId;
    const color = isTop
      ? ATLAS_BRANCH_COLORS[topCount++ % ATLAS_BRANCH_COLORS.length]
      : parent.color;

    const id = `an_imp_${idx + 1}`;
    nodes.push({
      id,
      parentId: parent.id,
      title: text,
      owner: 'Team',
      status: 'exploring',
      color,
      tags: [],
      notesMarkdown: '',
      checklist: [],
      pros: [],
      cons: [],
      scores: isTop
        ? Object.fromEntries(base.criteria.map((c) => [c.id, 3]))
        : {},
      backlinkSceneIds: [],
      isDecisionOption: isTop,
      excerpts: [],
    });
    stack.push({ indent, id, color });
  });

  return {
    ...base,
    rootId,
    nodes,
  };
}

export function syncAtlasToPreviewElements(
  title: string,
  state: AtlasState
): ExcalidrawElement[] {
  const layout =
    state.viewMode === 'topology'
      ? computeTopologyLayout(state)
      : state.viewMode === 'tree'
      ? computeTopDownTreeLayout(state)
      : state.viewMode === 'fishbone'
      ? computeFishboneLayout(state)
      : state.viewMode === 'timeline'
      ? computeTimelineLayout(state)
      : computeRadialMindMapLayout(state);

  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const elements: ExcalidrawElement[] = [
    createExcalidrawElement({
      id: 'atlas_preview_title',
      type: 'text',
      x: 40,
      y: 16,
      width: 440,
      height: 28,
      text: title,
      fontSize: 18,
      strokeColor: '#000000',
    }),
  ];

  for (const rect of layout.rects.slice(0, 14)) {
    const node = byId.get(rect.nodeId);
    if (!node) continue;
    elements.push(
      createExcalidrawElement({
        id: `atlas_prev_${rect.nodeId}`,
        type: 'rectangle',
        x: Math.round(rect.x * 0.72),
        y: Math.round(rect.y * 0.72) + 40,
        width: Math.round(rect.w * 0.72),
        height: Math.round(rect.h * 0.72),
        backgroundColor: node.color,
        strokeColor: '#000000',
        strokeWidth: rect.depth === 0 ? 2 : 1,
        text: node.title,
        fontSize: 12,
        roundness: true,
      })
    );
  }
  return elements;
}

// ============================================================================
// SRE Service Catalog & Multi-Cloud Topology Extensions
// ============================================================================

export interface AtlasVpcZoneRect {
  id: string;
  label: string;
  cloudProvider: AtlasCloudProvider;
  nodeIds: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasTopologyLayoutResult extends AtlasLayoutResult {
  vpcZones: AtlasVpcZoneRect[];
}

export interface AtlasDependencyTraceResult {
  serviceId: string;
  upstreamIds: Set<string>;
  downstreamIds: Set<string>;
  connectedIds: Set<string>;
}

export interface AtlasBlastRadiusResult {
  sourceId: string;
  impactedIds: Set<string>;
  impactedTier1Count: number;
  impactedSlaCount: number;
}

export function inferNodeCloudProvider(node: AtlasNode): AtlasCloudProvider {
  if (node.cloudProvider) return node.cloudProvider;
  const hay = `${node.vpcBoundary || ''} ${node.tags.join(' ')} ${node.title} ${node.language || ''}`.toLowerCase();
  if (/\bgcp\b|vertex|gke|bigquery|cloud run|us-central1/.test(hay)) return 'gcp';
  if (/on-prem|onprem|colocation|datacenter|dc-east|bare metal|legacy/.test(hay)) return 'on-prem';
  return 'aws';
}

export function sanitizeSafeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function isDarkHexColor(hex?: string): boolean {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export function formatStructuredSlaMetric(params: {
  observedP99Ms?: number;
  targetP99Ms?: number;
  availabilityPct?: number;
  targetUptimePct?: number;
}): { slaMetric: string; breached: boolean } {
  const { observedP99Ms, targetP99Ms, availabilityPct, targetUptimePct } = params;
  const latencyBreach =
    typeof observedP99Ms === 'number' &&
    typeof targetP99Ms === 'number' &&
    targetP99Ms > 0 &&
    observedP99Ms > targetP99Ms;
  const uptimeBreach =
    typeof availabilityPct === 'number' &&
    typeof targetUptimePct === 'number' &&
    availabilityPct < targetUptimePct;
  const breached = Boolean(latencyBreach || uptimeBreach);

  const parts: string[] = [];
  if (typeof observedP99Ms === 'number') {
    if (typeof targetP99Ms === 'number' && targetP99Ms > 0) {
      parts.push(
        latencyBreach
          ? `p99: ${observedP99Ms}ms > ${targetP99Ms}ms SLO`
          : `p99: ${observedP99Ms}ms / ${targetP99Ms}ms`
      );
    } else {
      parts.push(`p99: ${observedP99Ms}ms`);
    }
  }
  if (typeof availabilityPct === 'number') {
    if (typeof targetUptimePct === 'number' && uptimeBreach) {
      parts.push(`${availabilityPct.toFixed(2)}% < ${targetUptimePct.toFixed(2)}%`);
    } else {
      parts.push(`${availabilityPct.toFixed(2)}%`);
    }
  }
  if (breached && parts.length > 0) {
    parts.push('BREACH');
  }
  return {
    slaMetric: parts.join(' · '),
    breached,
  };
}

export function isSlaMetricBreached(
  slaMetric?: string,
  healthStatus?: AtlasServiceHealth,
  explicitBreached?: boolean,
  thresholds?: {
    observedP99Ms?: number;
    targetP99Ms?: number;
    availabilityPct?: number;
    targetUptimePct?: number;
  }
): boolean {
  if (explicitBreached) return true;
  if (healthStatus === 'outage') return true;
  if (thresholds) {
    if (
      typeof thresholds.observedP99Ms === 'number' &&
      typeof thresholds.targetP99Ms === 'number' &&
      thresholds.targetP99Ms > 0 &&
      thresholds.observedP99Ms > thresholds.targetP99Ms
    ) {
      return true;
    }
    if (
      typeof thresholds.availabilityPct === 'number' &&
      typeof thresholds.targetUptimePct === 'number' &&
      thresholds.availabilityPct < thresholds.targetUptimePct
    ) {
      return true;
    }
  }
  const text = slaMetric || '';
  if (/breach|outage|down|crit|fail|5xx/i.test(text)) return true;
  const cmpMatch = text.match(/p99[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*ms\s*>\s*([0-9]+(?:\.[0-9]+)?)\s*ms/i);
  if (cmpMatch && parseFloat(cmpMatch[1]) > parseFloat(cmpMatch[2])) {
    return true;
  }
  const p99Match = text.match(/p99[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*(ms|s)/i);
  if (p99Match) {
    const ms = p99Match[2].toLowerCase() === 's' ? parseFloat(p99Match[1]) * 1000 : parseFloat(p99Match[1]);
    if (ms >= 150) return true;
  }
  const pctMatch = text.match(/([0-9]+(?:\.[0-9]+)?)\s*%/);
  if (pctMatch && parseFloat(pctMatch[1]) < 99.8) return true;
  return false;
}

export function evaluateNodeSlaBreach(node: AtlasNode): boolean {
  return isSlaMetricBreached(node.slaMetric, node.healthStatus, node.slaBreached, {
    observedP99Ms: node.observedP99Ms,
    targetP99Ms: node.targetP99Ms,
    availabilityPct: node.availabilityPct,
    targetUptimePct: node.targetUptimePct,
  });
}

export function computeTopologyLayout(state: AtlasState): AtlasTopologyLayoutResult {
  const nonFloating = state.nodes.filter((n) => !n.floating);
  const byId = new Map(nonFloating.map((n) => [n.id, n]));
  const cardW = 220;
  const cardH = 112;
  const colGap = 24;
  const rowGap = 72;

  // Group nodes by tree depth so service tiers stack cleanly top-to-bottom
  const depthOf = (id: string): number => {
    let d = 0;
    let cur = byId.get(id);
    const seen = new Set<string>();
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      d += 1;
      cur = byId.get(cur.parentId);
    }
    return d;
  };

  const rowsByDepth = new Map<number, AtlasNode[]>();
  let maxDepth = 0;
  for (const n of nonFloating) {
    const d = depthOf(n.id);
    maxDepth = Math.max(maxDepth, d);
    const arr = rowsByDepth.get(d) || [];
    arr.push(n);
    rowsByDepth.set(d, arr);
  }

  let maxCols = 1;
  for (const list of rowsByDepth.values()) {
    maxCols = Math.max(maxCols, list.length);
  }

  const stagePadX = 28;
  const stagePadY = 56;
  const totalContentW = maxCols * cardW + Math.max(0, maxCols - 1) * colGap;
  const baseWidth = Math.max(820, totalContentW + stagePadX * 2);

  const rects: AtlasLayoutRect[] = [];
  const edges: AtlasLayoutEdge[] = [];

  for (let d = 0; d <= maxDepth; d++) {
    const list = rowsByDepth.get(d) || [];
    // Sort within row by VPC boundary so VPC zones cluster cleanly without interleaving
    list.sort((a, b) => (a.vpcBoundary || '').localeCompare(b.vpcBoundary || ''));
    const rowW = list.length * cardW + Math.max(0, list.length - 1) * colGap;
    const startX = Math.max(stagePadX, Math.round((baseWidth - rowW) / 2));
    const y = stagePadY + d * (cardH + rowGap);

    list.forEach((n, idx) => {
      const offset = n.vpcBoundary ? state.vpcOffsets?.[n.vpcBoundary] || { dx: 0, dy: 0 } : { dx: 0, dy: 0 };
      rects.push({
        nodeId: n.id,
        x: startX + idx * (cardW + colGap) + offset.dx,
        y: y + offset.dy,
        w: cardW,
        h: cardH,
        side: 'down',
        depth: d,
      });
    });
  }

  for (const n of nonFloating) {
    if (n.parentId && byId.has(n.parentId)) {
      edges.push({
        id: `topo_e_${n.parentId}_${n.id}`,
        parentId: n.parentId,
        childId: n.id,
        side: 'down',
        color: n.color || '#737373',
      });
    }
  }

  // Compute bounding VPC boundary boxes around grouped services
  const rectByNodeId = new Map(rects.map((r) => [r.nodeId, r]));
  const nodesByVpc = new Map<string, AtlasNode[]>();
  for (const n of nonFloating) {
    const label = (n.vpcBoundary || '').trim();
    if (!label) continue;
    const arr = nodesByVpc.get(label) || [];
    arr.push(n);
    nodesByVpc.set(label, arr);
  }

  const vpcZones: AtlasVpcZoneRect[] = [];
  let zoneIdx = 0;
  for (const [label, members] of nodesByVpc.entries()) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const nodeIds: string[] = [];
    for (const m of members) {
      const r = rectByNodeId.get(m.id);
      if (!r) continue;
      nodeIds.push(m.id);
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.w);
      maxY = Math.max(maxY, r.y + r.h);
    }
    if (nodeIds.length === 0 || !Number.isFinite(minX)) continue;
    const zonePadX = 18;
    const zonePadTop = 34;
    const zonePadBottom = 18;
    vpcZones.push({
      id: `vpc_${zoneIdx++}`,
      label,
      cloudProvider: inferNodeCloudProvider(members[0]),
      nodeIds,
      x: Math.max(16, minX - zonePadX),
      y: Math.max(16, minY - zonePadTop),
      w: maxX - minX + zonePadX * 2,
      h: maxY - minY + zonePadTop + zonePadBottom,
    });
  }

  let maxRight = baseWidth;
  let maxBottom = stagePadY + (maxDepth + 1) * (cardH + rowGap);
  for (const r of rects) {
    maxRight = Math.max(maxRight, r.x + r.w + stagePadX);
    maxBottom = Math.max(maxBottom, r.y + r.h + stagePadY);
  }
  for (const z of vpcZones) {
    maxRight = Math.max(maxRight, z.x + z.w + 32);
    maxBottom = Math.max(maxBottom, z.y + z.h + 32);
  }

  return {
    rects,
    edges,
    vpcZones,
    width: Math.max(960, Math.round(maxRight)),
    height: Math.max(540, Math.round(maxBottom)),
  };
}

export function traceServiceDependencies(
  state: AtlasState,
  serviceId: string
): AtlasDependencyTraceResult {
  const nonFloating = state.nodes.filter((n) => !n.floating);
  const byId = new Map(nonFloating.map((n) => [n.id, n]));
  const upstreamIds = new Set<string>();
  const downstreamIds = new Set<string>();

  if (!byId.has(serviceId)) {
    return { serviceId, upstreamIds, downstreamIds, connectedIds: new Set<string>() };
  }

  // Upstream callers: parent hierarchy + incoming relation arcs (fromId -> cur)
  const upQueue = [serviceId];
  const upVisited = new Set<string>([serviceId]);
  while (upQueue.length > 0) {
    const curId = upQueue.shift()!;
    const cur = byId.get(curId);
    if (cur?.parentId && byId.has(cur.parentId) && !upVisited.has(cur.parentId)) {
      upVisited.add(cur.parentId);
      upstreamIds.add(cur.parentId);
      upQueue.push(cur.parentId);
    }
    for (const rel of state.relations || []) {
      if (rel.toId === curId && byId.has(rel.fromId) && !upVisited.has(rel.fromId)) {
        upVisited.add(rel.fromId);
        upstreamIds.add(rel.fromId);
        upQueue.push(rel.fromId);
      }
    }
  }

  // Downstream dependencies: child services + outgoing relation arcs (cur -> toId)
  const downQueue = [serviceId];
  const downVisited = new Set<string>([serviceId]);
  while (downQueue.length > 0) {
    const curId = downQueue.shift()!;
    for (const n of nonFloating) {
      if (n.parentId === curId && !downVisited.has(n.id)) {
        downVisited.add(n.id);
        downstreamIds.add(n.id);
        downQueue.push(n.id);
      }
    }
    for (const rel of state.relations || []) {
      if (rel.fromId === curId && byId.has(rel.toId) && !downVisited.has(rel.toId)) {
        downVisited.add(rel.toId);
        downstreamIds.add(rel.toId);
        downQueue.push(rel.toId);
      }
    }
  }

  const connectedIds = new Set<string>([serviceId, ...upstreamIds, ...downstreamIds]);
  return { serviceId, upstreamIds, downstreamIds, connectedIds };
}

export function simulateBlastRadius(
  state: AtlasState,
  sourceId: string
): AtlasBlastRadiusResult {
  const nonFloating = state.nodes.filter((n) => !n.floating);
  const byId = new Map(nonFloating.map((n) => [n.id, n]));
  const impactedIds = new Set<string>();

  if (!byId.has(sourceId)) {
    return { sourceId, impactedIds, impactedTier1Count: 0, impactedSlaCount: 0 };
  }

  // Outage at sourceId impacts sourceId itself, upstream callers depending on it, and owned sub-components
  const trace = traceServiceDependencies(state, sourceId);
  impactedIds.add(sourceId);
  for (const uid of trace.upstreamIds) impactedIds.add(uid);
  for (const did of getDescendantIds(nonFloating, sourceId)) impactedIds.add(did);

  let impactedTier1Count = 0;
  let impactedSlaCount = 0;
  for (const id of impactedIds) {
    const node = byId.get(id);
    if (!node) continue;
    if (node.serviceTier === 'Tier-1') impactedTier1Count += 1;
    if (node.slaMetric) impactedSlaCount += 1;
  }

  return {
    sourceId,
    impactedIds,
    impactedTier1Count,
    impactedSlaCount,
  };
}

// ============================================================================
// PRODUCTION READINESS SCORECARD, CYCLE DETECTION & TEAM ROLLUPS
// ============================================================================

export type AtlasReadinessTier = 'Gold' | 'Silver' | 'Bronze';

export interface AtlasServiceReadinessResult {
  scorePct: number;
  tier: AtlasReadinessTier;
  checks: Array<{ id: string; label: string; passed: boolean; points: number }>;
}

export function computeServiceReadinessScore(node: AtlasNode): AtlasServiceReadinessResult {
  const hasTier = Boolean(node.serviceTier);
  const hasRunbook = Boolean(sanitizeSafeHttpUrl(node.runbookUrl));
  const hasOnCall = Boolean(node.onCall && node.onCall.trim().length > 1);
  const hasNumericSlo =
    (typeof node.targetP99Ms === 'number' && node.targetP99Ms > 0) ||
    (typeof node.targetUptimePct === 'number' && node.targetUptimePct > 0) ||
    Boolean(node.slaMetric && /\d/.test(node.slaMetric));
  const hasRepoAndVpc =
    Boolean(sanitizeSafeHttpUrl(node.repoUrl)) &&
    Boolean(node.vpcBoundary && node.vpcBoundary.trim().length > 0);

  const checks = [
    { id: 'tier', label: 'Service Tier assigned', passed: hasTier, points: 20 },
    { id: 'runbook', label: 'Valid Runbook URL (http/https)', passed: hasRunbook, points: 20 },
    { id: 'oncall', label: 'On-Call handle assigned', passed: hasOnCall, points: 20 },
    { id: 'slo', label: 'Numeric SLO Target set', passed: hasNumericSlo, points: 20 },
    { id: 'repo_vpc', label: 'Git Repo & VPC Boundary', passed: hasRepoAndVpc, points: 20 },
  ];
  const scorePct = checks.reduce((acc, c) => acc + (c.passed ? c.points : 0), 0);
  const tier: AtlasReadinessTier = scorePct >= 80 ? 'Gold' : scorePct >= 50 ? 'Silver' : 'Bronze';
  return { scorePct, tier, checks };
}

export interface AtlasCircularDependencyResult {
  hasCycle: boolean;
  cycleEdgeIds: Set<string>;
  cycleNodeIds: Set<string>;
  cyclePaths: string[][];
}

export function detectCircularDependencies(state: AtlasState): AtlasCircularDependencyResult {
  const nonFloating = state.nodes.filter((n) => !n.floating);
  const byId = new Map(nonFloating.map((n) => [n.id, n]));
  const adj = new Map<string, Array<{ toId: string; edgeId: string }>>();

  const addDirected = (fromId: string, toId: string, edgeId: string) => {
    if (!byId.has(fromId) || !byId.has(toId) || fromId === toId) return;
    const arr = adj.get(fromId) || [];
    arr.push({ toId, edgeId });
    adj.set(fromId, arr);
  };

  for (const n of nonFloating) {
    if (n.parentId && byId.has(n.parentId)) {
      addDirected(n.parentId, n.id, `topo_e_${n.parentId}_${n.id}`);
    }
  }
  for (const rel of state.relations || []) {
    addDirected(rel.fromId, rel.toId, rel.id);
  }

  const color = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const stack: Array<{ nodeId: string; viaEdgeId: string | null }> = [];
  const cycleEdgeIds = new Set<string>();
  const cycleNodeIds = new Set<string>();
  const cyclePaths: string[][] = [];

  const dfs = (u: string) => {
    color.set(u, 1);
    for (const edge of adj.get(u) || []) {
      const c = color.get(edge.toId) || 0;
      if (c === 1) {
        // Found a back-edge closing a cycle
        cycleEdgeIds.add(edge.edgeId);
        const startIdx = stack.findIndex((s) => s.nodeId === edge.toId);
        const pathIds: string[] = [];
        if (startIdx >= 0) {
          for (let i = startIdx; i < stack.length; i++) {
            const item = stack[i];
            pathIds.push(item.nodeId);
            cycleNodeIds.add(item.nodeId);
            if (i > startIdx && item.viaEdgeId) cycleEdgeIds.add(item.viaEdgeId);
          }
          pathIds.push(edge.toId);
          cyclePaths.push(pathIds.map((id) => byId.get(id)?.title || id));
        }
      } else if (c === 0) {
        stack.push({ nodeId: edge.toId, viaEdgeId: edge.edgeId });
        dfs(edge.toId);
        stack.pop();
      }
    }
    color.set(u, 2);
  };

  for (const n of nonFloating) {
    if ((color.get(n.id) || 0) === 0) {
      stack.push({ nodeId: n.id, viaEdgeId: null });
      dfs(n.id);
      stack.pop();
    }
  }

  return {
    hasCycle: cycleEdgeIds.size > 0,
    cycleEdgeIds,
    cycleNodeIds,
    cyclePaths,
  };
}

export interface AtlasTeamCatalogRollup {
  team: string;
  serviceCount: number;
  outageCount: number;
  degradedCount: number;
  breachedCount: number;
  avgReadinessPct: number;
  monthlyCostUsd: number;
}

export function inferNodeMonthlyCostUsd(node: AtlasNode): number {
  if (typeof node.monthlyCostUsd === 'number' && node.monthlyCostUsd >= 0) {
    return Math.round(node.monthlyCostUsd);
  }
  const tier = node.serviceTier || 'Tier-2';
  const hay = `${node.title} ${node.language || ''}`.toLowerCase();
  const isStateful = /postgres|redis|mysql|mongo|kafka|vault|db|storage/.test(hay);
  if (tier === 'Tier-1') return isStateful ? 480 : 320;
  if (tier === 'Tier-3') return 90;
  return isStateful ? 260 : 180;
}

export function computeTeamCatalogRollups(state: AtlasState): AtlasTeamCatalogRollup[] {
  const groups = new Map<string, AtlasNode[]>();
  for (const n of state.nodes) {
    if (n.floating) continue;
    const team = (n.owner || 'Unassigned').trim() || 'Unassigned';
    const arr = groups.get(team) || [];
    arr.push(n);
    groups.set(team, arr);
  }

  const rollups: AtlasTeamCatalogRollup[] = [];
  for (const [team, members] of groups.entries()) {
    let outageCount = 0;
    let degradedCount = 0;
    let breachedCount = 0;
    let readinessSum = 0;
    let monthlyCostUsd = 0;
    for (const m of members) {
      if (m.healthStatus === 'outage') outageCount += 1;
      else if (m.healthStatus === 'degraded') degradedCount += 1;
      if (evaluateNodeSlaBreach(m)) breachedCount += 1;
      readinessSum += computeServiceReadinessScore(m).scorePct;
      monthlyCostUsd += inferNodeMonthlyCostUsd(m);
    }
    rollups.push({
      team,
      serviceCount: members.length,
      outageCount,
      degradedCount,
      breachedCount,
      avgReadinessPct: Math.round(readinessSum / Math.max(1, members.length)),
      monthlyCostUsd,
    });
  }

  return rollups.sort((a, b) => {
    if (b.outageCount !== a.outageCount) return b.outageCount - a.outageCount;
    if (b.monthlyCostUsd !== a.monthlyCostUsd) return b.monthlyCostUsd - a.monthlyCostUsd;
    return a.team.localeCompare(b.team);
  });
}

// ============================================================================
// SPOTIFY BACKSTAGE CATALOG-INFO.YAML BIDIRECTIONAL IMPORTER & EXPORTER
// ============================================================================

function toBackstageSlug(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'service';
}

function inferBackstageKind(node: AtlasNode): 'Component' | 'API' | 'Resource' {
  const hay = `${node.title} ${node.role || ''} ${node.language || ''} ${node.tags.join(' ')}`.toLowerCase();
  if (/postgres|redis|mysql|mongo|vault|cache|database|ledger|cluster|bucket/.test(hay)) {
    return 'Resource';
  }
  if (/gateway|api|graphql|webhook/.test(hay) && node.parentId === null) {
    return 'API';
  }
  return 'Component';
}

function stripYamlQuotes(raw: string): string {
  const t = raw.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

export function exportAtlasToBackstageYaml(title: string, state: AtlasState): string {
  const nonFloating = state.nodes.filter((n) => !n.floating);
  const byId = new Map(nonFloating.map((n) => [n.id, n]));
  const systemSlug = toBackstageSlug(title);
  const slugById = new Map<string, string>();
  const kindById = new Map<string, 'Component' | 'API' | 'Resource'>();

  for (const n of nonFloating) {
    slugById.set(n.id, toBackstageSlug(n.title));
    kindById.set(n.id, inferBackstageKind(n));
  }

  const docs = nonFloating.map((node) => {
    const kind = kindById.get(node.id) || 'Component';
    const name = slugById.get(node.id) || 'service';
    const ownerSlug = toBackstageSlug(node.owner || 'platform-team');
    const deps = new Set<string>();

    if (node.parentId && byId.has(node.parentId)) {
      const pKind = (kindById.get(node.parentId) || 'Component').toLowerCase();
      const pSlug = slugById.get(node.parentId)!;
      deps.add(`${pKind}:default/${pSlug}`);
    }
    for (const rel of state.relations || []) {
      if (rel.fromId === node.id && byId.has(rel.toId)) {
        const tKind = (kindById.get(rel.toId) || 'Component').toLowerCase();
        const tSlug = slugById.get(rel.toId)!;
        deps.add(`${tKind}:default/${tSlug}`);
      }
    }

    const annotations: Array<[string, string]> = [];
    const repoSafe = sanitizeSafeHttpUrl(node.repoUrl);
    if (repoSafe) annotations.push(['github.com/project-slug', repoSafe.replace(/^https?:\/\/github\.com\//i, '')]);
    const runbookSafe = sanitizeSafeHttpUrl(node.runbookUrl);
    if (runbookSafe) annotations.push(['calque.app/runbook-url', runbookSafe]);
    if (node.onCall) annotations.push(['calque.app/oncall', node.onCall]);
    if (node.slaMetric) annotations.push(['calque.app/sla-metric', node.slaMetric]);
    if (node.vpcBoundary) annotations.push(['calque.app/vpc-boundary', node.vpcBoundary]);
    if (node.cloudProvider) annotations.push(['calque.app/cloud-provider', node.cloudProvider]);
    if (node.healthStatus) annotations.push(['calque.app/health-status', node.healthStatus]);
    if (node.serviceTier) annotations.push(['calque.app/tier', node.serviceTier]);
    if (typeof node.observedP99Ms === 'number') {
      annotations.push(['calque.app/observed-p99-ms', String(node.observedP99Ms)]);
    }
    if (typeof node.targetP99Ms === 'number') {
      annotations.push(['calque.app/target-p99-ms', String(node.targetP99Ms)]);
    }

    const specType =
      kind === 'Resource' ? 'database' : kind === 'API' ? 'openapi' : node.language ? node.language.toLowerCase() : 'service';

    const lines: string[] = [
      'apiVersion: backstage.io/v1alpha1',
      `kind: ${kind}`,
      'metadata:',
      `  name: ${name}`,
      `  title: "${node.title.replace(/"/g, '\\"')}"`,
      `  description: "${(node.notesMarkdown || node.role || `${node.title} service`).replace(/\s+/g, ' ').replace(/"/g, '\\"').slice(0, 180)}"`,
    ];

    if (node.tags.length > 0) {
      lines.push('  tags:');
      for (const tag of node.tags.slice(0, 8)) {
        lines.push(`    - ${toBackstageSlug(tag)}`);
      }
    }

    if (annotations.length > 0) {
      lines.push('  annotations:');
      for (const [k, v] of annotations) {
        lines.push(`    ${k}: "${v.replace(/"/g, '\\"')}"`);
      }
    }

    lines.push('spec:');
    lines.push(`  type: ${specType}`);
    lines.push(`  lifecycle: ${node.environment === 'staging' ? 'experimental' : 'production'}`);
    lines.push(`  owner: group:default/${ownerSlug}`);
    lines.push(`  system: ${systemSlug}`);
    if (deps.size > 0) {
      lines.push('  dependsOn:');
      for (const dep of deps) {
        lines.push(`    - ${dep}`);
      }
    }

    return lines.join('\n');
  });

  return docs.join('\n---\n');
}

interface ParsedBackstageEntity {
  kind: string;
  name: string;
  title: string;
  description: string;
  tags: string[];
  annotations: Record<string, string>;
  type: string;
  lifecycle: string;
  owner: string;
  dependsOn: string[];
}

export function importBackstageYamlToAtlas(
  yamlText: string,
  fallbackTitle = 'Backstage Service Catalog'
): AtlasState {
  const base = createDefaultAtlasState('atlas-service-topology');
  const rawDocs = yamlText
    .split(/\r?\n---\s*(?:\r?\n|$)/)
    .map((d) => d.trim())
    .filter(Boolean);

  const entities: ParsedBackstageEntity[] = [];

  for (const doc of rawDocs) {
    const entity: ParsedBackstageEntity = {
      kind: 'Component',
      name: '',
      title: '',
      description: '',
      tags: [],
      annotations: {},
      type: 'service',
      lifecycle: 'production',
      owner: 'Platform Engineering',
      dependsOn: [],
    };

    let section: '' | 'metadata' | 'spec' = '';
    let subSection: '' | 'tags' | 'annotations' | 'dependsOn' = '';

    for (const rawLine of doc.split(/\r?\n/)) {
      const noComment = rawLine.replace(/\s+#.*$/, '');
      if (!noComment.trim() || noComment.trim().startsWith('#')) continue;
      const indent = noComment.search(/\S/);
      const trimmed = noComment.trim();

      if (indent === 0) {
        subSection = '';
        if (trimmed === 'metadata:') {
          section = 'metadata';
          continue;
        }
        if (trimmed === 'spec:') {
          section = 'spec';
          continue;
        }
        section = '';
        const kv = trimmed.match(/^([A-Za-z0-9_.-]+):\s*(.*)$/);
        if (kv) {
          if (kv[1] === 'kind') entity.kind = stripYamlQuotes(kv[2]);
        }
        continue;
      }

      if (trimmed.startsWith('- ')) {
        const val = stripYamlQuotes(trimmed.slice(2));
        if (subSection === 'tags' && val) entity.tags.push(val);
        else if (subSection === 'dependsOn' && val) entity.dependsOn.push(val);
        continue;
      }

      if (indent <= 2) subSection = '';

      const kv = trimmed.match(/^([A-Za-z0-9_./-]+):\s*(.*)$/);
      if (!kv) continue;
      const key = kv[1];
      const val = stripYamlQuotes(kv[2]);

      if (section === 'metadata') {
        if (key === 'name' && indent <= 2) entity.name = val;
        else if (key === 'title' && indent <= 2) entity.title = val;
        else if (key === 'description' && indent <= 2) entity.description = val;
        else if (key === 'tags') subSection = 'tags';
        else if (key === 'annotations') subSection = 'annotations';
        else if (subSection === 'annotations' && val) {
          entity.annotations[key] = val;
        }
      } else if (section === 'spec') {
        if (key === 'type' && indent <= 2) entity.type = val;
        else if (key === 'lifecycle' && indent <= 2) entity.lifecycle = val;
        else if (key === 'owner' && indent <= 2) {
          entity.owner = val.replace(/^(group|user):[^/]+\//i, '').replace(/[-_]+/g, ' ');
        } else if (key === 'dependsOn') subSection = 'dependsOn';
      }
    }

    if (entity.name || entity.title) {
      entities.push(entity);
    }
  }

  if (entities.length === 0) return base;

  const idBySlug = new Map<string, string>();
  entities.forEach((ent, idx) => {
    const slug = toBackstageSlug(ent.name || ent.title || `svc-${idx + 1}`);
    idBySlug.set(slug, idx === 0 ? 'an_bs_root' : `an_bs_${idx + 1}`);
  });

  const rootEntity = entities[0];
  const rootId = 'an_bs_root';

  const extractDepSlug = (ref: string) =>
    toBackstageSlug(ref.replace(/^(component|api|resource|system):[^/]+\//i, ''));

  const relations: AtlasRelationArc[] = [];
  const nodes: AtlasNode[] = entities.map((ent, idx) => {
    const slug = toBackstageSlug(ent.name || ent.title || `svc-${idx + 1}`);
    const id = idBySlug.get(slug)!;
    const isRoot = idx === 0;
    const rawDeps = ent.dependsOn.map(extractDepSlug).filter((d) => idBySlug.has(d) && d !== slug);

    const primaryParent = isRoot
      ? null
      : rawDeps.length > 0
      ? idBySlug.get(rawDeps[0])!
      : rootId;

    rawDeps.slice(isRoot ? 0 : 1).forEach((depSlug, rIdx) => {
      const targetId = idBySlug.get(depSlug);
      if (targetId && targetId !== id) {
        relations.push({
          id: `rel_bs_${idx}_${rIdx}`,
          fromId: id,
          toId: targetId,
          label: 'dependsOn',
          dashed: true,
        });
      }
    });

    const ann = ent.annotations;
    const obsP99 = ann['calque.app/observed-p99-ms'] ? Number(ann['calque.app/observed-p99-ms']) : undefined;
    const tgtP99 = ann['calque.app/target-p99-ms'] ? Number(ann['calque.app/target-p99-ms']) : undefined;
    const repoSlug = ann['github.com/project-slug'];
    const repoUrl = repoSlug
      ? /^https?:\/\//i.test(repoSlug)
        ? repoSlug
        : `https://github.com/${repoSlug}`
      : undefined;
    const rawCloud = ann['calque.app/cloud-provider'] as AtlasCloudProvider | undefined;
    const cloudProvider: AtlasCloudProvider =
      rawCloud === 'gcp' || rawCloud === 'on-prem' || rawCloud === 'aws'
        ? rawCloud
        : ent.kind === 'Resource'
        ? 'aws'
        : 'aws';
    const rawHealth = ann['calque.app/health-status'] as AtlasServiceHealth | undefined;
    const healthStatus: AtlasServiceHealth =
      rawHealth === 'outage' || rawHealth === 'degraded' || rawHealth === 'healthy'
        ? rawHealth
        : 'healthy';
    const rawTier = ann['calque.app/tier'] as AtlasServiceTier | undefined;
    const serviceTier: AtlasServiceTier =
      rawTier === 'Tier-1' || rawTier === 'Tier-2' || rawTier === 'Tier-3'
        ? rawTier
        : ent.kind === 'API' || isRoot
        ? 'Tier-1'
        : 'Tier-2';

    const slaMetric =
      ann['calque.app/sla-metric'] ||
      (typeof obsP99 === 'number'
        ? formatStructuredSlaMetric({ observedP99Ms: obsP99, targetP99Ms: tgtP99 }).slaMetric
        : 'p99: 32ms · 99.95%');

    const title = ent.title || ent.name || `Service ${idx + 1}`;
    const node: AtlasNode = {
      id,
      parentId: primaryParent,
      title,
      owner: ent.owner || 'Platform Team',
      role: `${ent.kind} · ${ent.type}`,
      status: healthStatus === 'outage' ? 'parked' : 'aligned',
      priority: serviceTier === 'Tier-1' ? 'P1' : 'P2',
      color: isRoot ? '#d8e6f8' : ATLAS_BRANCH_COLORS[idx % ATLAS_BRANCH_COLORS.length],
      tags: ent.tags.length > 0 ? ent.tags : [ent.kind.toLowerCase(), ent.type],
      notesMarkdown: ent.description || `Imported from Backstage ${ent.kind} "${title}".`,
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [],
      serviceTier,
      language: ent.type,
      cloudProvider,
      healthStatus,
      observedP99Ms: Number.isFinite(obsP99) ? obsP99 : undefined,
      targetP99Ms: Number.isFinite(tgtP99) ? tgtP99 : undefined,
      environment: ent.lifecycle === 'experimental' ? 'staging' : 'prod',
      slaMetric,
      slaBreached: isSlaMetricBreached(slaMetric, healthStatus, false, {
        observedP99Ms: obsP99,
        targetP99Ms: tgtP99,
      }),
      vpcBoundary: ann['calque.app/vpc-boundary'] || 'Backstage Mesh',
      runbookUrl: ann['calque.app/runbook-url'],
      onCall: ann['calque.app/oncall'] || `@${toBackstageSlug(ent.owner || 'sre')}`,
      repoUrl,
    };
    return node;
  });

  return {
    ...base,
    viewMode: 'topology',
    rootId,
    nodes,
    relations,
    sessionGoal: `Backstage Catalog Topology · ${rootEntity.title || fallbackTitle}`,
  };
}

// ============================================================================
// TELEMETRY JSON SNAPSHOT INGESTOR
// ============================================================================

export interface TelemetryServiceSnapshotItem {
  id?: string;
  title?: string;
  name?: string;
  p99Ms?: number;
  targetP99Ms?: number;
  availabilityPct?: number;
  targetUptimePct?: number;
  errorRate?: number;
  status?: AtlasServiceHealth;
}

export function ingestTelemetrySnapshot(
  state: AtlasState,
  jsonText: string
): { state: AtlasState; updatedCount: number; breachedCount: number; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { state, updatedCount: 0, breachedCount: 0, error: 'Invalid JSON syntax.' };
  }

  const rawItems: TelemetryServiceSnapshotItem[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { services?: unknown }).services)
    ? ((parsed as { services: TelemetryServiceSnapshotItem[] }).services)
    : [];

  if (rawItems.length === 0) {
    return {
      state,
      updatedCount: 0,
      breachedCount: 0,
      error: 'Expected a JSON array of service metrics [{ id, p99Ms, errorRate, status }].',
    };
  }

  let updatedCount = 0;
  let breachedCount = 0;

  const byKey = new Map<string, TelemetryServiceSnapshotItem>();
  for (const item of rawItems) {
    if (item.id) byKey.set(item.id.trim().toLowerCase(), item);
    if (item.title) byKey.set(item.title.trim().toLowerCase(), item);
    if (item.name) byKey.set(item.name.trim().toLowerCase(), item);
  }

  const nextNodes = state.nodes.map((node) => {
    const match =
      byKey.get(node.id.toLowerCase()) ||
      byKey.get(node.title.trim().toLowerCase()) ||
      byKey.get(toBackstageSlug(node.title));
    if (!match) return node;

    updatedCount += 1;
    const observedP99Ms =
      typeof match.p99Ms === 'number' ? Math.max(0, Math.round(match.p99Ms)) : node.observedP99Ms;
    const targetP99Ms =
      typeof match.targetP99Ms === 'number' ? Math.max(1, Math.round(match.targetP99Ms)) : node.targetP99Ms ?? 100;
    const derivedAvail =
      typeof match.availabilityPct === 'number'
        ? match.availabilityPct
        : typeof match.errorRate === 'number'
        ? Math.max(0, Math.min(100, Number((100 - match.errorRate).toFixed(2))))
        : node.availabilityPct;
    const targetUptimePct =
      typeof match.targetUptimePct === 'number' ? match.targetUptimePct : node.targetUptimePct ?? 99.9;

    const healthStatus: AtlasServiceHealth =
      match.status === 'outage' || match.status === 'degraded' || match.status === 'healthy'
        ? match.status
        : typeof match.errorRate === 'number' && match.errorRate >= 5
        ? 'outage'
        : typeof match.errorRate === 'number' && match.errorRate >= 1
        ? 'degraded'
        : typeof observedP99Ms === 'number' && observedP99Ms > targetP99Ms * 2
        ? 'outage'
        : typeof observedP99Ms === 'number' && observedP99Ms > targetP99Ms
        ? 'degraded'
        : 'healthy';

    const formatted = formatStructuredSlaMetric({
      observedP99Ms,
      targetP99Ms,
      availabilityPct: derivedAvail,
      targetUptimePct,
    });
    const slaBreached = formatted.breached || healthStatus === 'outage';
    if (slaBreached) breachedCount += 1;

    return {
      ...node,
      observedP99Ms,
      targetP99Ms,
      availabilityPct: derivedAvail,
      targetUptimePct,
      healthStatus,
      slaMetric: formatted.slaMetric || node.slaMetric,
      slaBreached,
    };
  });

  return {
    state: {
      ...state,
      nodes: nextNodes,
    },
    updatedCount,
    breachedCount,
  };
}

// =============================================================================
// AI-NATIVE ATLAS ENGINE HELPERS (COPILOT PATCH, RAG Q&A, BREADCRUMBS, ROLLUP)
// =============================================================================

export interface AtlasTopologyCostRollup {
  totalMonthlyUsd: number;
  serviceCount: number;
  byCloud: Record<string, number>;
  byEnvironment: Record<string, number>;
}

export function deleteAtlasNodePromoteChildren(state: AtlasState, nodeId: string): AtlasState {
  if (nodeId === state.rootId) return state;
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target) return state;
  const nextParentId = target.parentId || state.rootId;
  return {
    ...state,
    nodes: state.nodes
      .filter((n) => n.id !== nodeId)
      .map((n) => (n.parentId === nodeId ? { ...n, parentId: nextParentId } : n)),
    relations: (state.relations || []).filter((r) => r.fromId !== nodeId && r.toId !== nodeId),
    boundaries: (state.boundaries || []).filter((b) => b.nodeId !== nodeId),
    summaries: (state.summaries || [])
      .map((s) => ({
        ...s,
        parentId: s.parentId === nodeId ? nextParentId : s.parentId,
        childIds: s.childIds.filter((cid) => cid !== nodeId),
      }))
      .filter((s) => s.childIds.length > 0),
    focusBranchId: state.focusBranchId === nodeId ? nextParentId : state.focusBranchId,
  };
}

export function getAtlasNodeAncestryPath(
  state: AtlasState,
  nodeId: string | null | undefined
): AtlasNode[] {
  if (!nodeId) return [];
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const chain: AtlasNode[] = [];
  const visited = new Set<string>();
  let curr = byId.get(nodeId) || null;
  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    chain.unshift(curr);
    curr = curr.parentId ? byId.get(curr.parentId) || null : null;
  }
  return chain;
}

export function computeTopologyCostRollup(state: AtlasState): AtlasTopologyCostRollup {
  let totalMonthlyUsd = 0;
  let serviceCount = 0;
  const byCloud: Record<string, number> = {};
  const byEnvironment: Record<string, number> = {};
  for (const n of state.nodes) {
    if (n.floating) continue;
    const cost = typeof n.monthlyCostUsd === 'number' && Number.isFinite(n.monthlyCostUsd) ? n.monthlyCostUsd : 0;
    if (cost > 0) {
      totalMonthlyUsd += cost;
      serviceCount += 1;
      const cloud = n.cloudProvider || 'unassigned';
      byCloud[cloud] = (byCloud[cloud] || 0) + cost;
      const env = n.environment || 'prod';
      byEnvironment[env] = (byEnvironment[env] || 0) + cost;
    }
  }
  return {
    totalMonthlyUsd: Math.round(totalMonthlyUsd),
    serviceCount,
    byCloud,
    byEnvironment,
  };
}

export function extractWorkspaceContextForAtlas(allScenes: SceneDocument[], excludeSceneId?: string): string {
  const parts: string[] = [];
  allScenes
    .filter((s) => !s.isTrashed && s.id !== excludeSceneId)
    .slice(0, 12)
    .forEach((s) => {
      const sd = (s.studioData || {}) as {
        schema?: { nodes?: Array<{ name?: string; title?: string }> };
        plan?: { issues?: Array<{ key?: string; title?: string }> };
        atlas?: { rootId?: string; nodes?: AtlasNode[] };
        frame?: { artboards?: Array<{ name?: string }> };
      };
      if (sd.schema && Array.isArray(sd.schema.nodes) && sd.schema.nodes.length > 0) {
        const names = sd.schema.nodes.slice(0, 6).map((n) => n.name || n.title || '').filter(Boolean);
        if (names.length > 0) parts.push(`Schema "${s.title}": ${names.join(', ')}`);
      } else if (sd.plan && Array.isArray(sd.plan.issues) && sd.plan.issues.length > 0) {
        const titles = sd.plan.issues.slice(0, 5).map((i) => `${i.key || ''} ${i.title || ''}`.trim());
        parts.push(`Plan "${s.title}": ${titles.join('; ')}`);
      } else if (sd.atlas && Array.isArray(sd.atlas.nodes) && sd.atlas.nodes.length > 0) {
        const root = sd.atlas.nodes.find((n) => n.id === sd.atlas?.rootId) || sd.atlas.nodes[0];
        parts.push(`Atlas "${s.title}" (${sd.atlas.nodes.length} nodes): ${root?.title || ''}`);
      } else if (sd.frame && Array.isArray(sd.frame.artboards) && sd.frame.artboards.length > 0) {
        const abs = sd.frame.artboards.slice(0, 4).map((a) => a.name || '').filter(Boolean);
        parts.push(`Frame "${s.title}": ${abs.join(', ')}`);
      } else if (s.title) {
        parts.push(`Board "${s.title}"`);
      }
    });
  return parts.join('\n').slice(0, 2400);
}

export function buildAtlasRagIndex(state: AtlasState, maxNodes = 60): string {
  return state.nodes
    .slice(0, maxNodes)
    .map((n) => {
      const bits = [
        `[${n.id}] ${n.title}`,
        `status=${n.status}`,
        n.priority ? `priority=${n.priority}` : '',
        n.owner ? `owner=${n.owner}` : '',
        n.serviceTier ? `tier=${n.serviceTier}` : '',
        typeof n.observedP99Ms === 'number' ? `p99=${n.observedP99Ms}ms` : '',
        typeof n.availabilityPct === 'number' ? `uptime=${n.availabilityPct}%` : '',
        typeof n.monthlyCostUsd === 'number' ? `cost=$${n.monthlyCostUsd}/mo` : '',
        n.onCall ? `onCall=${n.onCall}` : '',
        n.tags.length > 0 ? `tags=${n.tags.join(',')}` : '',
        n.pros.length > 0 ? `pros=${n.pros.slice(0, 2).join(' | ')}` : '',
        n.cons.length > 0 ? `cons=${n.cons.slice(0, 2).join(' | ')}` : '',
        n.notesMarkdown ? `notes=${n.notesMarkdown.replace(/\s+/g, ' ').slice(0, 180)}` : '',
      ].filter(Boolean);
      return bits.join(' · ');
    })
    .join('\n');
}

export interface AtlasAiEditPatch {
  summary: string;
  addNodes?: Array<{
    parentId?: string | null;
    title: string;
    owner?: string;
    priority?: AtlasPriority;
    status?: AtlasNodeStatus;
    notesMarkdown?: string;
    tags?: string[];
    pros?: string[];
    cons?: string[];
    serviceTier?: AtlasServiceTier;
    cloudProvider?: AtlasCloudProvider;
    monthlyCostUsd?: number;
    onCall?: string;
    runbookUrl?: string;
  }>;
  updateNodes?: Array<{
    id: string;
    title?: string;
    owner?: string;
    priority?: AtlasPriority;
    status?: AtlasNodeStatus;
    notesMarkdown?: string;
    tags?: string[];
    pros?: string[];
    cons?: string[];
    serviceTier?: AtlasServiceTier;
    cloudProvider?: AtlasCloudProvider;
    healthStatus?: AtlasServiceHealth;
    monthlyCostUsd?: number;
    onCall?: string;
    runbookUrl?: string;
    slaMetric?: string;
  }>;
  removeNodeIds?: string[];
  addRelations?: Array<{
    fromId: string;
    toId: string;
    label: string;
  }>;
}

export interface AtlasAiPatchResult {
  nextState: AtlasState;
  summary: string;
  delta: {
    addedNodes: number;
    updatedNodes: number;
    removedNodes: number;
    addedRelations: number;
  };
}

export interface AtlasQaCitation {
  nodeId: string;
  title: string;
  snippet: string;
}

export interface AtlasQaResponse {
  answer: string;
  citations: AtlasQaCitation[];
  followUpQuestions?: string[];
}

export function applyAtlasAiEditPatch(
  state: AtlasState,
  patch: AtlasAiEditPatch,
  fallbackParentId?: string | null
): AtlasAiPatchResult {
  let next = state;
  let addedNodes = 0;
  let updatedNodes = 0;
  let removedNodes = 0;
  let addedRelations = 0;

  const validIds = new Set(next.nodes.map((n) => n.id));
  const rootParent = fallbackParentId && validIds.has(fallbackParentId) ? fallbackParentId : next.rootId;

  if (Array.isArray(patch.updateNodes)) {
    const nextNodes = next.nodes.map((node) => {
      const upd = patch.updateNodes!.find((u) => u.id === node.id);
      if (!upd) return node;
      updatedNodes += 1;
      return {
        ...node,
        title: typeof upd.title === 'string' && upd.title.trim() ? upd.title.trim().slice(0, 140) : node.title,
        owner: typeof upd.owner === 'string' && upd.owner.trim() ? upd.owner.trim().slice(0, 60) : node.owner,
        priority: upd.priority || node.priority,
        status: upd.status || node.status,
        notesMarkdown:
          typeof upd.notesMarkdown === 'string' ? upd.notesMarkdown.slice(0, 4000) : node.notesMarkdown,
        tags: Array.isArray(upd.tags)
          ? upd.tags.map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean).slice(0, 10)
          : node.tags,
        pros: Array.isArray(upd.pros) ? upd.pros.map((p) => String(p).trim()).filter(Boolean).slice(0, 8) : node.pros,
        cons: Array.isArray(upd.cons) ? upd.cons.map((c) => String(c).trim()).filter(Boolean).slice(0, 8) : node.cons,
        serviceTier: upd.serviceTier || node.serviceTier,
        cloudProvider: upd.cloudProvider || node.cloudProvider,
        healthStatus: upd.healthStatus || node.healthStatus,
        monthlyCostUsd: typeof upd.monthlyCostUsd === 'number' && Number.isFinite(upd.monthlyCostUsd)
          ? Math.max(0, Math.round(upd.monthlyCostUsd))
          : node.monthlyCostUsd,
        onCall: typeof upd.onCall === 'string' && upd.onCall.trim() ? upd.onCall.trim() : node.onCall,
        runbookUrl: typeof upd.runbookUrl === 'string' ? sanitizeSafeHttpUrl(upd.runbookUrl) || node.runbookUrl : node.runbookUrl,
        slaMetric: typeof upd.slaMetric === 'string' && upd.slaMetric.trim() ? upd.slaMetric.trim() : node.slaMetric,
      };
    });
    next = { ...next, nodes: nextNodes };
  }

  if (Array.isArray(patch.addNodes)) {
    const added: AtlasNode[] = [];
    const ts = Date.now().toString(36);
    patch.addNodes.slice(0, 14).forEach((item, idx) => {
      if (!item || typeof item.title !== 'string' || !item.title.trim()) return;
      const pid = item.parentId && validIds.has(item.parentId) ? item.parentId : rootParent;
      const newId = `an_ai_${ts}_${idx}`;
      validIds.add(newId);
      addedNodes += 1;
      added.push({
        id: newId,
        parentId: pid,
        title: item.title.trim().slice(0, 140),
        owner: (item.owner || 'Unassigned').trim().slice(0, 60),
        status: item.status || 'exploring',
        priority: item.priority || 'P2',
        color: '#6b7280',
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean).slice(0, 6)
          : [],
        notesMarkdown: typeof item.notesMarkdown === 'string' ? item.notesMarkdown.slice(0, 3000) : '',
        checklist: [],
        pros: Array.isArray(item.pros) ? item.pros.map((p) => String(p).trim()).filter(Boolean).slice(0, 5) : [],
        cons: Array.isArray(item.cons) ? item.cons.map((c) => String(c).trim()).filter(Boolean).slice(0, 5) : [],
        scores: {},
        backlinkSceneIds: [],
        serviceTier: item.serviceTier,
        cloudProvider: item.cloudProvider,
        monthlyCostUsd: typeof item.monthlyCostUsd === 'number' && Number.isFinite(item.monthlyCostUsd)
          ? Math.max(0, Math.round(item.monthlyCostUsd))
          : undefined,
        onCall: item.onCall,
        runbookUrl: item.runbookUrl ? sanitizeSafeHttpUrl(item.runbookUrl) || undefined : undefined,
      });
    });
    if (added.length > 0) {
      next = { ...next, nodes: [...next.nodes, ...added] };
    }
  }

  if (Array.isArray(patch.removeNodeIds)) {
    for (const rid of patch.removeNodeIds) {
      if (rid && rid !== next.rootId && next.nodes.some((n) => n.id === rid)) {
        next = deleteAtlasNodePromoteChildren(next, rid);
        removedNodes += 1;
      }
    }
  }

  if (Array.isArray(patch.addRelations)) {
    const finalValid = new Set(next.nodes.map((n) => n.id));
    for (const rel of patch.addRelations.slice(0, 10)) {
      if (rel.fromId && rel.toId && rel.fromId !== rel.toId && finalValid.has(rel.fromId) && finalValid.has(rel.toId)) {
        const beforeCount = (next.relations || []).length;
        next = addRelationArc(next, rel.fromId, rel.toId, rel.label || 'Relates to');
        if ((next.relations || []).length > beforeCount) addedRelations += 1;
      }
    }
  }

  return {
    nextState: next,
    summary: patch.summary || 'Applied AI edits to Atlas',
    delta: { addedNodes, updatedNodes, removedNodes, addedRelations },
  };
}

export interface AtlasRelationRoute {
  d: string;
  labelX: number;
  labelY: number;
  mode: 'top-arc' | 'side-gutter';
  side?: 'left' | 'right';
}

export function computeAtlasRelationArcPath(
  fromR: Pick<AtlasLayoutRect, 'x' | 'y' | 'w' | 'h'>,
  toR: Pick<AtlasLayoutRect, 'x' | 'y' | 'w' | 'h'>,
  allRects: Array<Pick<AtlasLayoutRect, 'x' | 'y' | 'w' | 'h'>>,
  canvasWidth = 1400
): AtlasRelationRoute {
  const fromCx = fromR.x + fromR.w / 2;
  const toCx = toR.x + toR.w / 2;
  const fromCy = fromR.y + fromR.h / 2;
  const toCy = toR.y + toR.h / 2;
  const minY = Math.min(fromR.y, toR.y);
  const maxY = Math.max(fromR.y + fromR.h, toR.y + toR.h);
  const horizontalOverlap =
    Math.min(fromR.x + fromR.w, toR.x + toR.w) - Math.max(fromR.x, toR.x);
  const sameColumn =
    Math.abs(fromCx - toCx) < Math.max(fromR.w, toR.w) * 0.7 || horizontalOverlap > -24;

  const hitsObstacleVertically = allRects.some((r) => {
    const isEndpoint =
      (Math.abs(r.x - fromR.x) < 1 && Math.abs(r.y - fromR.y) < 1) ||
      (Math.abs(r.x - toR.x) < 1 && Math.abs(r.y - toR.y) < 1);
    if (isEndpoint) return false;
    const xOverlap =
      r.x + r.w > Math.min(fromR.x, toR.x) - 12 &&
      r.x < Math.max(fromR.x + fromR.w, toR.x + toR.w) + 12;
    const yBetween = r.y + r.h > minY && r.y < maxY;
    return xOverlap && yBetween;
  });

  if (sameColumn && (hitsObstacleVertically || Math.abs(fromCy - toCy) > Math.max(fromR.h, toR.h))) {
    const colRight = Math.max(fromR.x + fromR.w, toR.x + toR.w);
    const colLeft = Math.min(fromR.x, toR.x);
    const obstaclesInBand = allRects.filter(
      (r) => r.y + r.h > minY - 12 && r.y < maxY + 12
    );
    const maxBandRight = obstaclesInBand.reduce((m, r) => Math.max(m, r.x + r.w), colRight);
    const minBandLeft = obstaclesInBand.reduce((m, r) => Math.min(m, r.x), colLeft);
    const rightSpace = maxBandRight - colRight;
    const leftSpace = colLeft - minBandLeft;
    const useRight = rightSpace <= leftSpace;
    const gutterX = useRight
      ? Math.max(colRight + 44, maxBandRight + 44)
      : Math.max(24, minBandLeft - 44);
    const x1 = useRight ? fromR.x + fromR.w : fromR.x;
    const x2 = useRight ? toR.x + toR.w : toR.x;
    const radius = Math.min(14, Math.abs(toCy - fromCy) / 2);
    const dir = useRight ? 1 : -1;
    const yDir = fromCy <= toCy ? 1 : -1;
    const d = [
      `M ${x1} ${fromCy}`,
      `L ${gutterX - dir * radius} ${fromCy}`,
      `Q ${gutterX} ${fromCy}, ${gutterX} ${fromCy + yDir * radius}`,
      `L ${gutterX} ${toCy - yDir * radius}`,
      `Q ${gutterX} ${toCy}, ${gutterX - dir * radius} ${toCy}`,
      `L ${x2} ${toCy}`,
    ].join(' ');
    return {
      d,
      labelX: useRight ? Math.min(canvasWidth + 140, gutterX + 10) : gutterX - 10,
      labelY: (fromCy + toCy) / 2,
      mode: 'side-gutter',
      side: useRight ? 'right' : 'left',
    };
  }

  const x1 = fromCx;
  const y1 = fromR.y;
  const x2 = toCx;
  const y2 = toR.y;
  const spanMinX = Math.min(x1, x2) - 48;
  const spanMaxX = Math.max(x1, x2) + 48;
  const obstacleTops = allRects
    .filter((r) => r.x + r.w >= spanMinX && r.x <= spanMaxX && r.y < Math.max(y1, y2) + 20)
    .map((r) => r.y);
  const minObstacleY = obstacleTops.length > 0 ? Math.min(...obstacleTops) : minY;
  const baseMidY = minY - Math.max(42, Math.abs(x2 - x1) * 0.18);
  const desiredMidY = Math.max(28, Math.min(baseMidY, minObstacleY - 36));
  const cx = (x1 + x2) / 2;
  const cy = 2 * desiredMidY - 0.5 * (y1 + y2);
  return {
    d: `M ${x1} ${y1} Q ${cx} ${cy}, ${x2} ${y2}`,
    labelX: cx,
    labelY: Math.max(16, desiredMidY - 10),
    mode: 'top-arc',
  };
}


