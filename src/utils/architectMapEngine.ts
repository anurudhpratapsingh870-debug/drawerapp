import {
  ArchitectFlowDefinition,
  ArchitectFlowStep,
  ExcalidrawElement,
} from '../types/excalidraw';
import {
  ArchitectureModelKind,
  ArchitectureModelRecord,
  evaluateArchitectureRules,
  extractArchitectureModels,
} from './architectGovernanceEngine';

export interface ArchitectMapFilterState {
  kinds: ArchitectureModelKind[];
  tiers: Array<ArchitectureModelRecord['criticality']>;
  statuses: Array<ArchitectureModelRecord['status']>;
  owners: string[];
  tags: string[];
  query: string;
}

export const EMPTY_MAP_FILTERS: ArchitectMapFilterState = {
  kinds: [],
  tiers: [],
  statuses: [],
  owners: [],
  tags: [],
  query: '',
};

export function hasActiveMapFilters(filters: ArchitectMapFilterState): boolean {
  return (
    filters.kinds.length > 0 ||
    filters.tiers.length > 0 ||
    filters.statuses.length > 0 ||
    filters.owners.length > 0 ||
    (filters.tags?.length || 0) > 0 ||
    filters.query.trim().length > 0
  );
}

/**
 * Extracts explicit `#tag` tokens and `el.tags` entries on any canvas element.
 */
export function extractElementTags(el: ExcalidrawElement): string[] {
  const result = new Set<string>();
  if (Array.isArray(el.tags)) {
    for (const t of el.tags) {
      const clean = t.trim().replace(/^#/, '').toLowerCase();
      if (clean) result.add(clean);
    }
  }
  const blob = `${el.text || ''} ${el.subtitle || ''} ${el.description || ''} ${el.roleLayer || ''} ${el.c4Description || ''}`;
  const tagRegex = /(?:^|\s)#([a-zA-Z0-9_-]{2,24})/g;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(blob)) !== null) {
    result.add(m[1].toLowerCase());
  }
  return Array.from(result);
}

export function extractAvailableMapTags(elements: ExcalidrawElement[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const el of elements) {
    if (el.isDeleted || el.isHidden) continue;
    for (const tag of extractElementTags(el)) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function computeMapFilterVisibility(
  elements: ExcalidrawElement[],
  filters: ArchitectMapFilterState
): {
  active: boolean;
  matchingElementIds: Set<string>;
  dimmedElementIds: Set<string>;
  matchedCount: number;
  totalModelCount: number;
} {
  const models = extractArchitectureModels(elements);
  const elById = new Map(elements.map((e) => [e.id, e]));
  const active = hasActiveMapFilters(filters);
  const matchingElementIds = new Set<string>();
  const dimmedElementIds = new Set<string>();

  if (!active) {
    for (const el of elements) {
      if (!el.isDeleted && !el.isHidden) matchingElementIds.add(el.id);
    }
    return {
      active: false,
      matchingElementIds,
      dimmedElementIds,
      matchedCount: models.length,
      totalModelCount: models.length,
    };
  }

  const q = filters.query.trim().toLowerCase();
  const activeTags = (filters.tags || []).map((t) => t.toLowerCase());
  let matchedCount = 0;

  for (const m of models) {
    const srcEl = elById.get(m.elementId);
    const elTags = srcEl ? extractElementTags(srcEl) : [];
    const kindOk = filters.kinds.length === 0 || filters.kinds.includes(m.kind);
    const tierOk = filters.tiers.length === 0 || filters.tiers.includes(m.criticality);
    const statusOk = filters.statuses.length === 0 || filters.statuses.includes(m.status);
    const ownerOk = filters.owners.length === 0 || filters.owners.includes(m.owner);
    const tagsOk = activeTags.length === 0 || activeTags.some((t) => elTags.includes(t));
    const queryOk =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.technology.toLowerCase().includes(q) ||
      m.owner.toLowerCase().includes(q) ||
      m.kind.toLowerCase().includes(q) ||
      elTags.some((t) => t.includes(q));

    if (kindOk && tierOk && statusOk && ownerOk && tagsOk && queryOk) {
      matchingElementIds.add(m.elementId);
      matchedCount++;
    } else {
      dimmedElementIds.add(m.elementId);
    }
  }

  // Also match non-model Elements (like sticky/text/badges) if only tag filter is active and they hold the tag
  if (
    activeTags.length > 0 &&
    filters.kinds.length === 0 &&
    filters.tiers.length === 0 &&
    filters.statuses.length === 0 &&
    filters.owners.length === 0
  ) {
    for (const el of elements) {
      if (el.isDeleted || el.isHidden) continue;
      if (el.type === 'arrow' || el.type === 'line') continue;
      if (matchingElementIds.has(el.id)) continue;
      const elTags = extractElementTags(el);
      if (activeTags.some((t) => elTags.includes(t))) {
        matchingElementIds.add(el.id);
        dimmedElementIds.delete(el.id);
      } else {
        dimmedElementIds.add(el.id);
      }
    }
  }

  // Keep connectors visible if both endpoints match; dim otherwise
  for (const el of elements) {
    if (el.isDeleted || el.isHidden) continue;
    if (el.type === 'arrow' || el.type === 'line') {
      const s = el.startBinding?.elementId;
      const e = el.endBinding?.elementId;
      if (s && e && matchingElementIds.has(s) && matchingElementIds.has(e)) {
        matchingElementIds.add(el.id);
      } else {
        dimmedElementIds.add(el.id);
      }
    }
  }

  return {
    active: true,
    matchingElementIds,
    dimmedElementIds,
    matchedCount,
    totalModelCount: models.length,
  };
}

export interface BlastRadiusResult {
  focusElementId: string;
  focusName: string;
  upstreamNodeIds: Set<string>;
  downstreamNodeIds: Set<string>;
  upstreamEdgeIds: Set<string>;
  downstreamEdgeIds: Set<string>;
  upstreamList: Array<{ id: string; name: string; depth: number; protocol?: string }>;
  downstreamList: Array<{ id: string; name: string; depth: number; protocol?: string }>;
}

/**
 * Traverses bound connectors upstream (callers) and downstream (dependencies)
 * from a selected node to compute full architectural Blast Radius impact.
 */
export function computeBlastRadius(
  elements: ExcalidrawElement[],
  focusElementId: string
): BlastRadiusResult | null {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const elById = new Map(active.map((e) => [e.id, e]));
  const focusEl = elById.get(focusElementId);
  if (!focusEl) return null;

  const connectors = active.filter(
    (e) => (e.type === 'arrow' || e.type === 'line') && e.startBinding?.elementId && e.endBinding?.elementId
  );

  const outEdges = new Map<string, ExcalidrawElement[]>();
  const inEdges = new Map<string, ExcalidrawElement[]>();

  for (const c of connectors) {
    const src = c.startBinding!.elementId;
    const dst = c.endBinding!.elementId;
    if (!outEdges.has(src)) outEdges.set(src, []);
    outEdges.get(src)!.push(c);
    if (!inEdges.has(dst)) inEdges.set(dst, []);
    inEdges.get(dst)!.push(c);
  }

  const downstreamNodeIds = new Set<string>();
  const downstreamEdgeIds = new Set<string>();
  const downstreamList: BlastRadiusResult['downstreamList'] = [];
  const dVisited = new Set<string>([focusElementId]);
  const dQueue: Array<{ id: string; depth: number }> = [{ id: focusElementId, depth: 0 }];

  while (dQueue.length > 0) {
    const cur = dQueue.shift()!;
    for (const edge of outEdges.get(cur.id) || []) {
      const dst = edge.endBinding!.elementId;
      downstreamEdgeIds.add(edge.id);
      if (!dVisited.has(dst)) {
        dVisited.add(dst);
        downstreamNodeIds.add(dst);
        const dstEl = elById.get(dst);
        downstreamList.push({
          id: dst,
          name: (dstEl?.text || dstEl?.name || 'Node').split('\n')[0].trim(),
          depth: cur.depth + 1,
          protocol: edge.text?.trim() || undefined,
        });
        dQueue.push({ id: dst, depth: cur.depth + 1 });
      }
    }
  }

  const upstreamNodeIds = new Set<string>();
  const upstreamEdgeIds = new Set<string>();
  const upstreamList: BlastRadiusResult['upstreamList'] = [];
  const uVisited = new Set<string>([focusElementId]);
  const uQueue: Array<{ id: string; depth: number }> = [{ id: focusElementId, depth: 0 }];

  while (uQueue.length > 0) {
    const cur = uQueue.shift()!;
    for (const edge of inEdges.get(cur.id) || []) {
      const src = edge.startBinding!.elementId;
      upstreamEdgeIds.add(edge.id);
      if (!uVisited.has(src)) {
        uVisited.add(src);
        upstreamNodeIds.add(src);
        const srcEl = elById.get(src);
        upstreamList.push({
          id: src,
          name: (srcEl?.text || srcEl?.name || 'Caller').split('\n')[0].trim(),
          depth: cur.depth + 1,
          protocol: edge.text?.trim() || undefined,
        });
        uQueue.push({ id: src, depth: cur.depth + 1 });
      }
    }
  }

  return {
    focusElementId,
    focusName: (focusEl.text || focusEl.name || 'Selected Node').split('\n')[0].trim(),
    upstreamNodeIds,
    downstreamNodeIds,
    upstreamEdgeIds,
    downstreamEdgeIds,
    upstreamList,
    downstreamList,
  };
}

/**
 * Traverses directed edges in the active canvas to auto-generate playable
 * step-by-step architecture walkthrough flows (e.g., request path from Edge -> DB).
 */
export function autoGenerateFlowsFromElements(
  elements: ExcalidrawElement[],
  pageId?: string
): ArchitectFlowDefinition[] {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const models = extractArchitectureModels(active).filter((m) => m.kind !== 'Boundary');
  const modelByElId = new Map(models.map((m) => [m.elementId, m]));
  const arrows = active.filter(
    (e) => (e.type === 'arrow' || e.type === 'line') && e.startBinding?.elementId && e.endBinding?.elementId
  );

  if (models.length === 0 || arrows.length === 0) return [];

  const outgoing = new Map<string, ExcalidrawElement[]>();
  const incomingCount = new Map<string, number>();
  for (const m of models) {
    outgoing.set(m.elementId, []);
    incomingCount.set(m.elementId, 0);
  }
  for (const a of arrows) {
    const src = a.startBinding!.elementId;
    const dst = a.endBinding!.elementId;
    if (outgoing.has(src) && modelByElId.has(dst)) {
      outgoing.get(src)!.push(a);
      incomingCount.set(dst, (incomingCount.get(dst) || 0) + 1);
    }
  }

  // Pick best ingress root (Client/Gateway with 0 incoming or highest fanout)
  const roots = [...models]
    .filter((m) => (outgoing.get(m.elementId)?.length || 0) > 0)
    .sort((a, b) => {
      const aRootScore =
        (incomingCount.get(a.elementId) === 0 ? 10 : 0) +
        (a.kind === 'Client' ? 6 : a.kind === 'Gateway' ? 5 : 0);
      const bRootScore =
        (incomingCount.get(b.elementId) === 0 ? 10 : 0) +
        (b.kind === 'Client' ? 6 : b.kind === 'Gateway' ? 5 : 0);
      return bRootScore - aRootScore;
    });

  if (roots.length === 0) return [];

  const root = roots[0];
  const steps: ArchitectFlowStep[] = [];
  const visitedNodes = new Set<string>([root.elementId]);

  steps.push({
    id: `step_0_${root.elementId}`,
    title: `1. Entry at ${root.name}`,
    detail: `Request originates at ${root.name} (${root.technology}) owned by ${root.owner}.`,
    nodeIds: [root.elementId],
    edgeIds: [],
  });

  // BFS level-by-level traversal creates crisp walkthrough hops
  let frontier = [root.elementId];
  let hop = 2;
  while (frontier.length > 0 && steps.length < 7) {
    const nextFrontier: string[] = [];
    const stepNodes: string[] = [];
    const stepEdges: string[] = [];
    const hopDescriptions: string[] = [];

    for (const srcId of frontier) {
      const srcModel = modelByElId.get(srcId);
      const edges = outgoing.get(srcId) || [];
      for (const edge of edges) {
        const dstId = edge.endBinding!.elementId;
        const dstModel = modelByElId.get(dstId);
        if (!dstModel) continue;
        stepEdges.push(edge.id);
        if (!visitedNodes.has(dstId)) {
          visitedNodes.add(dstId);
          nextFrontier.push(dstId);
          stepNodes.push(dstId);
          const proto = edge.text?.trim() ? ` via ${edge.text.trim()}` : '';
          hopDescriptions.push(`${srcModel?.name || 'Node'} → ${dstModel.name}${proto}`);
        }
      }
    }

    if (stepNodes.length > 0) {
      const targetNames = stepNodes
        .map((id) => modelByElId.get(id)?.name || 'Service')
        .slice(0, 3)
        .join(', ');
      steps.push({
        id: `step_${hop}_${stepNodes[0]}`,
        title: `${hop}. Route to ${targetNames}`,
        detail: hopDescriptions.join(' · '),
        nodeIds: [...frontier, ...stepNodes],
        edgeIds: stepEdges,
      });
      hop++;
    }
    frontier = nextFrontier;
  }

  return [
    {
      id: `flow_auto_${root.elementId}`,
      name: `${root.name} Request Walkthrough`,
      pageId,
      description: `End-to-end request path starting at ${root.name} across ${visitedNodes.size} components.`,
      steps,
    },
  ];
}

/**
 * Strips repetitive vendor prefixes from compact schema icon grid tiles while
 * preserving descriptive service names (e.g. "AWS Lambda" -> "Lambda").
 */
export function formatCompactSchemaIconLabel(name: string): string {
  const trimmed = name.trim();
  const stripped = trimmed.replace(/^(?:AWS|Amazon|Azure|Google Cloud|Google|OCI|K8s)\s+/i, '').trim();
  return stripped || trimmed;
}

/**
 * Generates a structured Markdown Architecture Design Document (RFC)
 * directly from the live canvas elements, including a synced live diagram embed token.
 */
export function generateArchitectDesignDoc(
  boardTitle: string,
  elements: ExcalidrawElement[],
  activePageId?: string,
  activePageName?: string
): string {
  const models = extractArchitectureModels(elements);
  const rules = evaluateArchitectureRules(elements);
  const connectors = elements.filter(
    (e) => !e.isDeleted && !e.isHidden && (e.type === 'arrow' || e.type === 'line')
  );
  const byId = new Map(models.map((m) => [m.elementId, m]));

  const services = models.filter((m) => m.kind === 'Service' || m.kind === 'Gateway' || m.kind === 'Client');
  const stores = models.filter((m) => m.kind === 'Datastore' || m.kind === 'Cache' || m.kind === 'Event Bus' || m.kind === 'Storage');
  const erdTables = models.filter((m) => m.kind === 'ERD Table');
  const boundaries = models.filter((m) => m.kind === 'Boundary');

  const plural = (n: number, singular: string, pluralWord?: string) =>
    `${n} ${n === 1 ? singular : pluralWord || `${singular}s`}`;

  const breakdownParts: string[] = [];
  if (services.length > 0) breakdownParts.push(`${plural(services.length, 'edge/compute service')}`);
  if (stores.length > 0) breakdownParts.push(`${plural(stores.length, 'data & messaging store')}`);
  if (erdTables.length > 0) breakdownParts.push(`${plural(erdTables.length, 'ERD table')}`);
  if (boundaries.length > 0) breakdownParts.push(`${plural(boundaries.length, 'security boundary', 'security boundaries')}`);
  const breakdownClause = breakdownParts.length > 0 ? ` (${breakdownParts.join(', ')})` : '';

  const flowLines = connectors
    .map((c) => {
      const src = c.startBinding?.elementId ? byId.get(c.startBinding.elementId) : null;
      const dst = c.endBinding?.elementId ? byId.get(c.endBinding.elementId) : null;
      if (!src || !dst) return null;
      const proto = c.text?.trim() || (c.strokeStyle === 'dashed' ? 'Async Event' : 'Sync RPC');
      return `- **${src.name}** → **${dst.name}** (\`${proto}\`)`;
    })
    .filter(Boolean) as string[];

  const passCount = rules.filter((r) => r.status === 'pass').length;
  const warnOrFail = rules.filter((r) => r.status !== 'pass');

  const embedLine = activePageId
    ? `[[diagram:${activePageId}|${activePageName || boardTitle || 'Primary Architecture View'}]]`
    : '';

  return [
    `# ${boardTitle || 'System Architecture Specification'}`,
    '',
    '> [!NOTE] Living Engineering RFC',
    `> Synchronized with live Calque Architect topology (**${plural(models.length, 'component')}**, **${plural(connectors.length, 'explicit data flow')}**, **${passCount}/${rules.length} checks passing**).`,
    '',
    '## 1. Executive Summary',
    `This engineering specification documents **${plural(models.length, 'architecture component')}**${breakdownClause} connected across **${plural(connectors.length, 'explicit data flow')}**.`,
    '',
    ...(embedLine ? ['## 2. Live Architecture Diagram', embedLine, ''] : []),
    '## 3. Component Inventory',
    '| Component | Kind | Technology | Owner | SLA |',
    '| --- | --- | --- | --- | --- |',
    ...(models.length > 0
      ? models.map(
          (m) => `| **${m.name}** | ${m.kind} | \`${m.technology}\` | ${m.owner} | ${m.slaMetric} |`
        )
      : ['| _No components yet_ | — | — | — | — |']),
    '',
    '## 4. Data Flows & Protocols',
    ...(flowLines.length > 0 ? flowLines : ['- Connect services on canvas to populate the data flow matrix.']),
    '',
    '## 5. Production Readiness Checklist',
    '- [x] Diagram topology synced with engineering spec',
    '- [ ] Threat model & VPC egress rules reviewed by Security',
    '- [ ] Failure modes, retry budgets, and idempotency keys verified',
    '- [ ] On-call runbook and SLO alerting dashboards linked',
    '',
    '## 6. Verification & Readiness',
    `Automated checks: **${passCount}/${rules.length} passed**.`,
    ...(warnOrFail.length > 0
      ? [
          '',
          '> [!WARNING] Open Architecture Checks',
          ...warnOrFail.map((r) => `> - **[${r.status.toUpperCase()}] ${r.title}**: ${r.detail}`),
        ]
      : ['- All architecture verification rules passed cleanly.']),
  ].join('\n');
}
