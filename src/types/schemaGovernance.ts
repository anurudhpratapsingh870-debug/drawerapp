export type ArchMapLevel = 'estate' | 'region' | 'vpc' | 'subnet' | 'service';

export type ArchModelSource =
  | 'manual'
  | 'servicenow'
  | 'aws'
  | 'gcp'
  | 'azure'
  | 'terraform'
  | 'sql'
  | 'prisma'
  | 'openapi'
  | 'github'
  | 'csv';

export type ArchModelLifecycle =
  | 'planned'
  | 'active'
  | 'staging'
  | 'degraded'
  | 'deprecated'
  | 'retired';

export type ArchModelCriticality = 'Tier 1' | 'Tier 2' | 'Tier 3' | 'Infra';

export type ArchConnectionVerb =
  | 'posts_to'
  | 'feeds'
  | 'reads_from'
  | 'replicates_to'
  | 'depends_on'
  | 'protects';

export interface ArchModelConnection {
  id: string;
  verb: ArchConnectionVerb;
  targetModelKey: string;
  protocol?: string;
  label?: string;
}

export interface ArchModelRecord {
  id: string;
  key: string;
  name: string;
  kind:
    | 'Gateway'
    | 'Service'
    | 'Datastore'
    | 'Cache'
    | 'Event Bus'
    | 'Client'
    | 'Storage'
    | 'Boundary'
    | 'ERD Table'
    | 'External'
    | 'Network'
    | 'Component';
  systemGroup: string;
  description: string;
  owner: string;
  capability: string;
  criticality: ArchModelCriticality;
  lifecycle: ArchModelLifecycle;
  environment: 'production' | 'staging' | 'development' | 'dr';
  region: string;
  vpcName: string;
  subnetTier: 'edge' | 'public' | 'app' | 'data' | 'isolated' | 'none';
  database: string;
  runtime: string;
  slaTarget: string;
  tags: string[];
  source: ArchModelSource;
  sourceRef: string;
  lastSyncedAt: string | null;
  connections: ArchModelConnection[];
  linkedElementIds: string[];
  customFields: Record<string, string>;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface ArchFieldDiff {
  field: string;
  before: string;
  after: string;
}

export interface ArchModelHistoryEntry {
  id: string;
  modelId: string;
  modelKey: string;
  rev: number;
  actorType: 'human' | 'sync' | 'proposal_merge' | 'ai_agent';
  actorName: string;
  sourceLabel: string;
  summary: string;
  changedFields: ArchFieldDiff[];
  timestamp: string;
}

export interface ArchMapRecord {
  id: string;
  title: string;
  subtitle: string;
  level: ArchMapLevel;
  parentMapId: string | null;
  scopePath: string[];
  linkedModelKeys: string[];
  showLegend: boolean;
  syncSource: ArchModelSource;
  lastSyncedAt: string | null;
  updatedAt: string;
}

export type ArchRuleCategory =
  | 'business_fit'
  | 'business_sensitivity'
  | 'documentation'
  | 'standards_alignment'
  | 'security'
  | 'availability_recovery'
  | 'cost'
  | 'modernization';

export const ARCH_RULE_CATEGORY_META: ReadonlyArray<{
  id: ArchRuleCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'business_fit',
    label: 'Business fit',
    shortLabel: 'Business',
    description: 'Alignment to product goals, ownership clarity, and domain boundaries.',
  },
  {
    id: 'business_sensitivity',
    label: 'Business sensitivity',
    shortLabel: 'Sensitivity',
    description: 'PII/PCI classification, compliance scope, and data residency rules.',
  },
  {
    id: 'documentation',
    label: 'Documentation',
    shortLabel: 'Docs',
    description: 'Descriptions, runtime specs, diagrams, legends, and runbook links.',
  },
  {
    id: 'standards_alignment',
    label: 'Standards alignment',
    shortLabel: 'Standards',
    description: 'Naming conventions, required tags, approved stacks, and API protocols.',
  },
  {
    id: 'security',
    label: 'Security',
    shortLabel: 'Security',
    description: 'Network isolation, secret hygiene, encryption, and zero-trust ingress.',
  },
  {
    id: 'availability_recovery',
    label: 'Availability and recovery',
    shortLabel: 'Resilience',
    description: 'Multi-AZ/region standby, queues/DLQs, caching, and SLA targets.',
  },
  {
    id: 'cost',
    label: 'Cost',
    shortLabel: 'Cost',
    description: 'Right-sizing, idle resource checks, and cross-region egress awareness.',
  },
  {
    id: 'modernization',
    label: 'Modernization',
    shortLabel: 'Modernization',
    description: 'Deprecation tracking, supported DB/runtime versions, and tech debt.',
  },
] as const;

export type ArchRulePredicateKind =
  | 'require_owner'
  | 'require_sla'
  | 'require_description'
  | 'require_tags'
  | 'require_naming_pattern'
  | 'require_private_subnet_for_data'
  | 'require_boundary_for_datastores'
  | 'require_protocol_labels'
  | 'require_no_orphans'
  | 'require_no_secrets'
  | 'require_async_queue_or_dlq'
  | 'require_runtime_spec'
  | 'require_non_deprecated_deps'
  | 'custom_ai';

export interface ArchRuleRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  category: ArchRuleCategory;
  severity: 'must_fix' | 'optional';
  checkKind: 'programmatic' | 'ai' | 'both';
  predicateKind: ArchRulePredicateKind;
  predicatePattern?: string;
  scopeTags: string[];
  enabled: boolean;
  sourceDocRef?: string;
  createdAt: string;
  updatedAt: string;
}

export type ArchProposalStatus =
  | 'draft'
  | 'draft_ready'
  | 'in_review'
  | 'changes_requested'
  | 'approved'
  | 'merged'
  | 'rejected';

export interface ArchBomDeltaItem {
  id: string;
  modelKey: string;
  name: string;
  kind: ArchModelRecord['kind'];
  resourceType: string;
  change: 'added' | 'modified' | 'removed';
  detail: string;
  owner: string;
  beforeSnapshot?: Partial<ArchModelRecord>;
  afterSnapshot?: Partial<ArchModelRecord>;
}

export interface ArchProposalReviewerDecision {
  reviewerName: string;
  role: string;
  decision: 'pending' | 'approved' | 'changes_requested';
  updatedAt: string;
  note?: string;
}

export interface ArchProposalRecord {
  id: string;
  title: string;
  summary: string;
  status: ArchProposalStatus;
  authorType: 'human' | 'mcp_agent' | 'ai_drafter';
  authorName: string;
  baseRevision: number;
  planMarkdown: string;
  appliedRuleCodes: string[];
  bomDelta: ArchBomDeltaItem[];
  targetModels: ArchModelRecord[];
  requiredApprovals: number;
  reviewerDecisions: ArchProposalReviewerDecision[];
  githubPrRef?: {
    repo: string;
    prNumber: number;
    url: string;
    branch: string;
    commitSha: string;
  };
  latestRunVersion: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArchReviewFinding {
  id: string;
  ruleCode: string;
  category: ArchRuleCategory;
  severity: 'must_fix' | 'optional';
  checkMode: 'programmatic' | 'ai';
  title: string;
  detail: string;
  affectedModelKeys: string[];
  suggestedFix: string;
  resolved?: boolean;
}

export interface ArchReviewCategorySummary {
  category: ArchRuleCategory;
  label: string;
  mustFixCount: number;
  optionalCount: number;
  programmaticRan: boolean;
  aiRan: boolean;
}

export interface ArchReviewRun {
  id: string;
  proposalId: string;
  versionLabel: string;
  commitRef: string;
  engineSummary: string;
  findings: ArchReviewFinding[];
  categorySummary: ArchReviewCategorySummary[];
  mustFixCount: number;
  optionalCount: number;
  authorName: string;
  createdAt: string;
}

export interface ArchThreadReply {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface ArchThreadRecord {
  id: string;
  proposalId: string | null;
  modelKey: string | null;
  mapId: string | null;
  anchorLabel: string;
  body: string;
  replies: ArchThreadReply[];
  resolved: boolean;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export type ArchImportFormat = 'sql' | 'prisma' | 'terraform' | 'openapi' | 'csv' | 'json';

export interface ArchImportDiffItem {
  key: string;
  name: string;
  change: 'new' | 'changed' | 'unchanged' | 'removed';
  record: Partial<ArchModelRecord>;
  fieldDiffs: ArchFieldDiff[];
}

export interface ArchImportPreviewResult {
  format: ArchImportFormat;
  sourceLabel: string;
  items: ArchImportDiffItem[];
  counts: {
    newCount: number;
    changedCount: number;
    unchangedCount: number;
    removedCount: number;
  };
  warnings: string[];
}

export interface ArchGitWatchConfig {
  enabled: boolean;
  repo: string;
  defaultBranch: string;
  monitoredGlobs: string[];
  autoDraftProposal: boolean;
  autoRunReview: boolean;
  lastCheckedAt: string | null;
}

export interface ArchTrustSettings {
  noAiTraining: boolean;
  privateModelRoutingLabel: string;
  requireQuorumBeforeMerge: boolean;
  blockMergeOnMustFix: boolean;
}

export type SchemaPillarId = 'maps' | 'models' | 'rules' | 'proposals' | 'reviews' | 'approvals';
