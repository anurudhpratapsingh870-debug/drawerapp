import { ExcalidrawElement } from '../types/excalidraw';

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
