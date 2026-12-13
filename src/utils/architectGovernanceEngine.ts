import { ArchitectCustomRule, ExcalidrawElement } from '../types/excalidraw';

export type ArchitectureModelKind =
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
  | 'Component';

export interface ArchitectureModelRecord {
  id: string;
  elementId: string;
  name: string;
  kind: ArchitectureModelKind;
  technology: string;
  owner: string;
  roleLayer: string;
  criticality: 'Tier 1' | 'Tier 2' | 'Infra';
  status: 'healthy' | 'degraded' | 'staging' | 'production';
  slaMetric: string;
  connectionCount: number;
}

export interface ArchitectureRuleCheck {
  id: string;
  title: string;
  category: 'Security' | 'Reliability' | 'Documentation' | 'Standards';
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  affectedElementIds: string[];
}

export interface ProposalBillOfMaterials {
  totalNodes: number;
  services: ArchitectureModelRecord[];
  datastores: ArchitectureModelRecord[];
  boundaries: ArchitectureModelRecord[];
  connectorsCount: number;
  erdTableCount: number;
  defaultProposalMarkdown: string;
}

function classifyElementKind(el: ExcalidrawElement): ArchitectureModelKind {
  if (el.shapeVariant === 'erd-table') return 'ERD Table';
  if (el.shapeVariant === 'vpc-boundary' || el.shapeVariant === 'swimlane') {
    return 'Boundary';
  }
  if (
    el.iconKey === 'gateway' ||
    el.iconKey === 'balancer' ||
    el.iconKey === 'loadbalancer' ||
    el.iconKey === 'cdn'
  ) {
    return 'Gateway';
  }
  if (el.iconKey === 'database' || el.iconKey === 'postgres' || el.shapeVariant === 'cylinder') {
    return 'Datastore';
  }
  if (el.iconKey === 'cache' || el.iconKey === 'redis') return 'Cache';
  if (el.iconKey === 'queue') return 'Event Bus';
  if (
    el.iconKey === 'webapp' ||
    el.iconKey === 'web' ||
    el.iconKey === 'mobile' ||
    el.iconKey === 'user' ||
    el.iconKey === 'person' ||
    el.iconKey === 'browser' ||
    el.shapeVariant === 'browser' ||
    el.shapeVariant === 'phone' ||
    el.shapeVariant === 'actor'
  ) {
    return 'Client';
  }
  if (el.iconKey === 'storage') return 'Storage';
  if (
    el.iconKey === 'service' ||
    el.iconKey === 'lambda' ||
    el.iconKey === 'ai' ||
    el.iconKey === 'auth' ||
    el.iconKey === 'analytics' ||
    el.shapeVariant === 'c4-container'
  ) {
    return 'Service';
  }
  if (el.iconKey === 'external' || el.iconKey === 'cloud' || el.shapeVariant === 'cloud') {
    return 'External';
  }
  return 'Component';
}

function isModelEligibleElement(el: ExcalidrawElement): boolean {
  if (el.isDeleted || el.isHidden) return false;
  if (el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw' || el.type === 'text') {
    return false;
  }
  if (el.type === 'frame' || el.type === 'sticky') return false;
  if (el.shapeVariant === 'status-badge' || el.shapeVariant === 'sla-pill' || el.shapeVariant === 'legend-card') {
    return false;
  }
  return true;
}

export function extractArchitectureModels(elements: ExcalidrawElement[]): ArchitectureModelRecord[] {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');

  return active.filter(isModelEligibleElement).map((el) => {
    const kind = classifyElementKind(el);
    const rawName = (el.text || el.name || kind).split('\n')[0].trim() || kind;
    const techFromErd =
      el.tableData && el.tableData.rows.length > 0
        ? `${el.tableData.rows.length} columns`
        : '';
    const technology = el.subtitle?.trim() || techFromErd || el.roleLayer?.trim() || 'Unspecified';
    const connectionCount = connectors.filter(
      (c) => c.startBinding?.elementId === el.id || c.endBinding?.elementId === el.id
    ).length;

    const criticality: ArchitectureModelRecord['criticality'] =
      kind === 'Gateway' || kind === 'Datastore' || kind === 'Service' || kind === 'Event Bus'
        ? 'Tier 1'
        : kind === 'Boundary'
        ? 'Infra'
        : 'Tier 2';

    return {
      id: `model_${el.id}`,
      elementId: el.id,
      name: rawName,
      kind,
      technology,
      owner: el.ownerName?.trim() || 'Platform Team',
      roleLayer: el.roleLayer?.trim() || kind,
      criticality,
      status: el.healthStatus || 'production',
      slaMetric: el.slaMetric?.trim() || '—',
      connectionCount,
    };
  });
}

export function summarizeModelCounts(
  models: ArchitectureModelRecord[]
): Array<{ kind: ArchitectureModelKind; count: number }> {
  const counts = new Map<ArchitectureModelKind, number>();
  for (const m of models) {
    counts.set(m.kind, (counts.get(m.kind) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count);
}

export function buildProposalBillOfMaterials(
  elements: ExcalidrawElement[],
  boardTitle: string
): ProposalBillOfMaterials {
  const models = extractArchitectureModels(elements);
  const connectors = elements.filter(
    (e) => !e.isDeleted && !e.isHidden && (e.type === 'arrow' || e.type === 'line')
  );
  const services = models.filter(
    (m) => m.kind === 'Service' || m.kind === 'Gateway' || m.kind === 'Client' || m.kind === 'Component'
  );
  const datastores = models.filter(
    (m) => m.kind === 'Datastore' || m.kind === 'Cache' || m.kind === 'Event Bus' || m.kind === 'Storage' || m.kind === 'ERD Table'
  );
  const boundaries = models.filter((m) => m.kind === 'Boundary');
  const erdTableCount = models.filter((m) => m.kind === 'ERD Table').length;

  const lines = [
    `# Architecture Proposal: ${boardTitle || 'System Design'}`,
    '',
    '## Summary',
    `Target topology covering **${services.length} compute/edge components**, **${datastores.length} data & messaging stores**, and **${boundaries.length} network/isolation boundaries** linked across **${connectors.length} data flows**.`,
    '',
    '## Components & Bill of Materials',
    ...models.slice(0, 14).map((m) => `- **${m.name}** (${m.kind}) — ${m.technology} · Owner: ${m.owner}`),
    '',
    '## Reliability & Security Notes',
    '- Enforce TLS/mTLS across ingress and internal service-to-service boundaries.',
    '- Isolate primary datastores inside private subnets with automated backup verification.',
  ];

  return {
    totalNodes: models.length,
    services,
    datastores,
    boundaries,
    connectorsCount: connectors.length,
    erdTableCount,
    defaultProposalMarkdown: lines.join('\n'),
  };
}

export function evaluateArchitectureRules(elements: ExcalidrawElement[]): ArchitectureRuleCheck[] {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const models = extractArchitectureModels(active);
  const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');
  const boundaries = models.filter((m) => m.kind === 'Boundary');
  const computeModels = models.filter(
    (m) => m.kind !== 'Boundary' && m.kind !== 'ERD Table'
  );

  // Rule 1: Technology & Owner Metadata
  const unannotated = computeModels.filter(
    (m) => m.technology === 'Unspecified'
  );
  const ruleMeta: ArchitectureRuleCheck = {
    id: 'rule_metadata',
    title: 'Runtime & Technology Spec Defined',
    category: 'Documentation',
    status: computeModels.length === 0 ? 'warn' : unannotated.length === 0 ? 'pass' : 'warn',
    detail:
      computeModels.length === 0
        ? 'Add services or datastores to evaluate component metadata.'
        : unannotated.length === 0
        ? `All ${computeModels.length} components specify runtime or role metadata.`
        : `${unannotated.length} component(s) missing runtime/technology subtitle (${unannotated.map((u) => u.name).slice(0, 3).join(', ')}).`,
    affectedElementIds: unannotated.map((u) => u.elementId),
  };

  // Rule 2: Network Isolation / VPC Boundary
  const hasDatastore = models.some((m) => m.kind === 'Datastore' || m.kind === 'Cache');
  const ruleBoundary: ArchitectureRuleCheck = {
    id: 'rule_boundary',
    title: 'VPC / Security Boundary Isolation',
    category: 'Security',
    status: boundaries.length > 0 ? 'pass' : hasDatastore ? 'fail' : 'warn',
    detail:
      boundaries.length > 0
        ? `${boundaries.length} network/isolation boundary zone(s) protect workload topology.`
        : hasDatastore
        ? 'Datastores or caches exist without a VPC or Private Subnet boundary.'
        : 'Add a VPC Zone or Subnet container to define network trust boundaries.',
    affectedElementIds: boundaries.map((b) => b.elementId),
  };

  // Rule 3: Protocol-Labeled Data Flows
  const unlabeledEdges = connectors.filter((c) => !c.text || c.text.trim().length === 0);
  const ruleProtocols: ArchitectureRuleCheck = {
    id: 'rule_protocols',
    title: 'Connectors Declare Transport Protocol',
    category: 'Standards',
    status:
      connectors.length === 0
        ? 'warn'
        : unlabeledEdges.length === 0
        ? 'pass'
        : 'warn',
    detail:
      connectors.length === 0
        ? 'No system connectors drawn yet.'
        : unlabeledEdges.length === 0
        ? `All ${connectors.length} connectors specify transport protocols (HTTPS, gRPC, SQL, etc.).`
        : `${unlabeledEdges.length} connector(s) have no transport protocol label.`,
    affectedElementIds: unlabeledEdges.map((c) => c.id),
  };

  // Rule 4: Connected Topology (No Orphan Components)
  const orphans = computeModels.filter((m) => m.connectionCount === 0);
  const ruleOrphans: ArchitectureRuleCheck = {
    id: 'rule_orphans',
    title: 'No Unlinked / Orphan Workloads',
    category: 'Reliability',
    status:
      computeModels.length <= 1
        ? 'pass'
        : orphans.length === 0
        ? 'pass'
        : 'warn',
    detail:
      orphans.length === 0 || computeModels.length <= 1
        ? 'Every architecture node participates in at least one data flow.'
        : `${orphans.length} node(s) have zero bound connections (${orphans.map((o) => o.name).slice(0, 3).join(', ')}).`,
    affectedElementIds: orphans.map((o) => o.elementId),
  };

  // Rule 5: Event/Cache Resilience Check
  const hasEventOrCache = models.some(
    (m) => m.kind === 'Event Bus' || m.kind === 'Cache'
  );
  const ruleResilience: ArchitectureRuleCheck = {
    id: 'rule_resilience',
    title: 'Async Buffering or Cache Tiering',
    category: 'Reliability',
    status: hasEventOrCache ? 'pass' : 'warn',
    detail: hasEventOrCache
      ? 'Topology includes async event streaming or low-latency caching.'
      : 'Consider adding an Event Bus or Cache tier for spike buffering.',
    affectedElementIds: models
      .filter((m) => m.kind === 'Event Bus' || m.kind === 'Cache')
      .map((m) => m.elementId),
  };

  // Rule 6: Diagram Legend / Status Indicator
  const hasLegendOrStatus = active.some(
    (e) => e.shapeVariant === 'legend-card' || e.shapeVariant === 'status-badge'
  );
  const ruleLegend: ArchitectureRuleCheck = {
    id: 'rule_legend',
    title: 'Review Status or Diagram Legend Present',
    category: 'Documentation',
    status: hasLegendOrStatus ? 'pass' : 'warn',
    detail: hasLegendOrStatus
      ? 'Board includes stakeholder status or color-coded legend.'
      : 'Insert a 1-click Diagram Legend on Maps for executive readability.',
    affectedElementIds: [],
  };

  return [ruleMeta, ruleBoundary, ruleProtocols, ruleOrphans, ruleResilience, ruleLegend];
}

export const DEFAULT_ARCHITECT_TEAM_RULES: ArchitectCustomRule[] = [
  {
    id: 'team_rule_owner',
    title: 'Every Tier-1 Service Declares an Owner Team',
    category: 'Standards',
    severity: 'warn',
    kind: 'require_owner',
    enabled: true,
  },
  {
    id: 'team_rule_sla',
    title: 'Tier-1 Workloads Specify SLA Target',
    category: 'Reliability',
    severity: 'warn',
    kind: 'require_sla',
    enabled: true,
  },
  {
    id: 'team_rule_db_vpc',
    title: 'Datastores Must Reside Inside a VPC / Security Boundary',
    category: 'Security',
    severity: 'fail',
    kind: 'require_boundary_for_datastores',
    enabled: true,
  },
];

export function evaluateCustomTeamRules(
  elements: ExcalidrawElement[],
  customRules: ArchitectCustomRule[]
): ArchitectureRuleCheck[] {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const models = extractArchitectureModels(active);
  const boundaries = active.filter(
    (e) => e.shapeVariant === 'vpc-boundary' || e.shapeVariant === 'swimlane'
  );
  const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');
  const results: ArchitectureRuleCheck[] = [];

  for (const rule of customRules) {
    if (!rule.enabled) continue;
    if (rule.kind === 'require_owner') {
      const missing = active.filter((el) => {
        const m = models.find((rec) => rec.elementId === el.id);
        return m && m.criticality === 'Tier 1' && (!el.ownerName || !el.ownerName.trim());
      });
      results.push({
        id: rule.id,
        title: rule.title,
        category: rule.category,
        status: missing.length === 0 ? 'pass' : rule.severity,
        detail:
          missing.length === 0
            ? 'All Tier-1 workloads declare an explicit owner.'
            : `${missing.length} Tier-1 node(s) missing an explicit owner (${missing.map((e) => (e.text || e.id).split('\n')[0]).slice(0, 3).join(', ')}).`,
        affectedElementIds: missing.map((e) => e.id),
      });
    } else if (rule.kind === 'require_sla') {
      const missing = active.filter((el) => {
        const m = models.find((rec) => rec.elementId === el.id);
        return m && m.criticality === 'Tier 1' && (!el.slaMetric || !el.slaMetric.trim());
      });
      results.push({
        id: rule.id,
        title: rule.title,
        category: rule.category,
        status: missing.length === 0 ? 'pass' : rule.severity,
        detail:
          missing.length === 0
            ? 'All Tier-1 workloads define an SLA metric.'
            : `${missing.length} Tier-1 node(s) missing SLA target.`,
        affectedElementIds: missing.map((e) => e.id),
      });
    } else if (rule.kind === 'require_boundary_for_datastores') {
      const exposed = active.filter((el) => {
        const m = models.find((rec) => rec.elementId === el.id);
        if (!m || (m.kind !== 'Datastore' && m.kind !== 'Cache')) return false;
        const cx = el.x + el.width / 2;
        const cy = el.y + el.height / 2;
        const enclosed = boundaries.some(
          (b) => cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height
        );
        return !enclosed;
      });
      results.push({
        id: rule.id,
        title: rule.title,
        category: rule.category,
        status: exposed.length === 0 ? 'pass' : rule.severity,
        detail:
          exposed.length === 0
            ? 'Every datastore and cache sits inside a network boundary.'
            : `${exposed.length} datastore/cache node(s) sit outside a VPC boundary.`,
        affectedElementIds: exposed.map((e) => e.id),
      });
    } else if (rule.kind === 'require_protocol_labels') {
      const unlabeled = connectors.filter((c) => !c.text || !c.text.trim());
      results.push({
        id: rule.id,
        title: rule.title,
        category: rule.category,
        status: unlabeled.length === 0 ? 'pass' : rule.severity,
        detail:
          unlabeled.length === 0
            ? 'Every connector specifies a transport protocol.'
            : `${unlabeled.length} connector(s) missing protocol label.`,
        affectedElementIds: unlabeled.map((c) => c.id),
      });
    } else if (rule.kind === 'require_keyword' && rule.targetValue?.trim()) {
      const needle = rule.targetValue.trim().toLowerCase();
      const matched = active.filter((el) =>
        `${el.text || ''} ${el.subtitle || ''} ${el.roleLayer || ''}`.toLowerCase().includes(needle)
      );
      results.push({
        id: rule.id,
        title: rule.title,
        category: rule.category,
        status: matched.length > 0 ? 'pass' : rule.severity,
        detail:
          matched.length > 0
            ? `Found "${rule.targetValue.trim()}" across ${matched.length} element(s).`
            : `Required standard "${rule.targetValue.trim()}" was not found on any canvas element.`,
        affectedElementIds: matched.map((e) => e.id),
      });
    } else if (rule.kind === 'forbid_keyword' && rule.targetValue?.trim()) {
      const needle = rule.targetValue.trim().toLowerCase();
      const offenders = active.filter((el) =>
        `${el.text || ''} ${el.subtitle || ''} ${el.roleLayer || ''}`.toLowerCase().includes(needle)
      );
      results.push({
        id: rule.id,
        title: rule.title,
        category: rule.category,
        status: offenders.length === 0 ? 'pass' : rule.severity,
        detail:
          offenders.length === 0
            ? `No forbidden "${rule.targetValue.trim()}" references detected.`
            : `Found forbidden "${rule.targetValue.trim()}" on ${offenders.length} element(s).`,
        affectedElementIds: offenders.map((e) => e.id),
      });
    }
  }

  return results;
}

export function evaluateAllVerificationRules(
  elements: ExcalidrawElement[],
  customRules?: ArchitectCustomRule[],
  dismissedRuleIds: string[] = []
): Array<ArchitectureRuleCheck & { source: 'built-in' | 'team'; dismissed: boolean }> {
  const dismissedSet = new Set(dismissedRuleIds);
  const builtIn = evaluateArchitectureRules(elements).map((r) => ({
    ...r,
    source: 'built-in' as const,
    dismissed: dismissedSet.has(r.id),
  }));
  const team = evaluateCustomTeamRules(elements, customRules ?? DEFAULT_ARCHITECT_TEAM_RULES).map(
    (r) => ({
      ...r,
      source: 'team' as const,
      dismissed: dismissedSet.has(r.id),
    })
  );
  return [...builtIn, ...team];
}

