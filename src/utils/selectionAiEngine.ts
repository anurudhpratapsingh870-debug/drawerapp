import { ExcalidrawElement } from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import { isStickyElement } from './huddleEngine';

export type SelectionAiActionKind =
  | 'clarify'
  | 'expand'
  | 'connect'
  | 'summarize'
  | 'promote-plan';

export interface SelectionAiTransformSpec {
  summary: string;
  rewrites?: Array<{
    elementId: string;
    text: string;
    subtitle?: string;
  }>;
  newNodes?: Array<{
    label: string;
    subtitle?: string;
    kind?: 'service' | 'datastore' | 'cache' | 'gateway' | 'sticky' | 'card';
  }>;
  connectorLabels?: Array<{
    sourceId?: string;
    targetId?: string;
    label: string;
  }>;
  summaryTitle?: string;
  summaryBullets?: string[];
  planTasks?: Array<{
    title: string;
    description: string;
    priority: 'p0' | 'p1' | 'p2';
  }>;
}

export interface SelectionAiApplyResult {
  nextElements: ExcalidrawElement[];
  createdIds: string[];
  summary: string;
  promotedTasks: Array<{
    title: string;
    description: string;
    priority: 'p0' | 'p1' | 'p2';
  }>;
}

function getElementLabel(el: ExcalidrawElement): string {
  const raw = (el.text || el.frameName || el.name || '').trim();
  if (!raw) {
    if (el.shapeVariant === 'erd-table' && el.tableData?.rows?.[0]?.[0]) {
      return el.tableData.rows[0][0];
    }
    return el.roleLayer || el.type;
  }
  return raw.split('\n')[0].trim();
}

export function buildSelectionSummaryContext(
  selectedElements: ExcalidrawElement[],
  allElements: ExcalidrawElement[],
  workspaceMode: 'sketch' | 'workshop' | 'pro'
): { compactContext: string; count: number; primaryKind: string } {
  const activeSelected = selectedElements.filter((el) => !el.isDeleted);
  const connectors = allElements.filter(
    (el) => !el.isDeleted && (el.type === 'arrow' || el.type === 'line')
  );

  const selectedIds = new Set(activeSelected.map((e) => e.id));
  const itemsText = activeSelected.slice(0, 12).map((el) => {
    const label = getElementLabel(el);
    const kind = isStickyElement(el)
      ? 'sticky'
      : el.shapeVariant || el.iconKey || el.type;
    const sub = el.subtitle ? ` (${el.subtitle})` : '';
    return `- [${el.id}] (${kind}): "${label}"${sub}`;
  });

  const relevantEdges = connectors
    .filter(
      (c) =>
        (c.startBinding?.elementId && selectedIds.has(c.startBinding.elementId)) ||
        (c.endBinding?.elementId && selectedIds.has(c.endBinding.elementId)) ||
        selectedIds.has(c.id)
    )
    .slice(0, 12)
    .map(
      (c) =>
        `- Edge [${c.id}]: ${c.startBinding?.elementId || '?'} -> ${c.endBinding?.elementId || '?'} label="${c.text || ''}"`
    );

  const primaryKind = activeSelected[0]
    ? isStickyElement(activeSelected[0])
      ? 'sticky'
      : activeSelected[0].shapeVariant || activeSelected[0].type
    : 'none';

  return {
    compactContext: [
      `Studio Mode: ${workspaceMode}`,
      `Selected Elements (${activeSelected.length}):`,
      ...itemsText,
      ...(relevantEdges.length > 0 ? ['Related Connectors:', ...relevantEdges] : []),
    ].join('\n'),
    count: activeSelected.length,
    primaryKind,
  };
}

function inferDefaultProtocolLabel(
  source: ExcalidrawElement,
  target: ExcalidrawElement,
  workspaceMode: 'sketch' | 'workshop' | 'pro'
): string {
  if (workspaceMode !== 'pro') return 'Next';
  const targetKind = `${target.iconKey || ''} ${target.shapeVariant || ''} ${target.text || ''}`.toLowerCase();
  const sourceKind = `${source.iconKey || ''} ${source.shapeVariant || ''} ${source.text || ''}`.toLowerCase();
  if (/postgres|database|sql|erd/.test(targetKind)) return 'SQL';
  if (/redis|cache/.test(targetKind)) return 'Cache';
  if (/queue|kafka|event/.test(targetKind) || /queue|kafka/.test(sourceKind)) return 'Async Event';
  if (/gateway|web|client|browser/.test(sourceKind)) return 'HTTPS';
  return 'gRPC';
}

function tightenCopyText(raw: string): string {
  const cleaned = raw
    .replace(/\b(basically|actually|really|very|just|kind of|sort of|maybe|we should|need to)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Core Step';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function computeSelectionUnionBounds(selected: ExcalidrawElement[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of selected) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(120, maxX - minX),
    height: Math.max(80, maxY - minY),
  };
}

function inferSiblingNodesFallback(
  anchor: ExcalidrawElement,
  workspaceMode: 'sketch' | 'workshop' | 'pro'
): NonNullable<SelectionAiTransformSpec['newNodes']> {
  const label = getElementLabel(anchor);
  if (workspaceMode === 'pro') {
    const lower = label.toLowerCase();
    if (/gateway|edge|ingress|client/.test(lower)) {
      return [
        { label: 'Auth Policy Guard', subtitle: 'JWT · RBAC', kind: 'service' },
        { label: 'Rate Limit Cache', subtitle: 'Redis Token Bucket', kind: 'cache' },
      ];
    }
    if (/service|api|worker|engine|orchestrator/.test(lower)) {
      return [
        { label: `${label} Store`, subtitle: 'PostgreSQL Primary', kind: 'datastore' },
        { label: `${label} Cache`, subtitle: 'Redis · Low-Latency', kind: 'cache' },
      ];
    }
    return [
      { label: `${label} Worker`, subtitle: 'Async Consumer', kind: 'service' },
      { label: 'Audit Ledger', subtitle: 'PostgreSQL · Append-Only', kind: 'datastore' },
    ];
  }

  if (workspaceMode === 'workshop' || isStickyElement(anchor)) {
    return [
      { label: `Owner & Success Metric for ${label}`, kind: 'sticky' },
      { label: `Key Risk / Blocker: ${label}`, kind: 'sticky' },
    ];
  }

  return [
    { label: `${label} — Validation`, kind: 'card' },
    { label: `${label} — Confirmation`, kind: 'card' },
  ];
}

export function applySelectionAiTransform(params: {
  selectedElements: ExcalidrawElement[];
  allElements: ExcalidrawElement[];
  action: SelectionAiActionKind;
  aiSpec?: SelectionAiTransformSpec | null;
  workspaceMode: 'sketch' | 'workshop' | 'pro';
  theme: 'light' | 'dark';
}): SelectionAiApplyResult {
  const { selectedElements, allElements, action, aiSpec, workspaceMode, theme } = params;
  const activeSelected = selectedElements.filter((el) => !el.isDeleted);
  if (activeSelected.length === 0) {
    return {
      nextElements: allElements,
      createdIds: [],
      summary: 'Select at least one canvas element first.',
      promotedTasks: [],
    };
  }

  const isDark = theme === 'dark';

  if (action === 'clarify') {
    const rewriteMap = new Map(
      (aiSpec?.rewrites || []).map((r) => [r.elementId, r])
    );
    let updatedCount = 0;
    const nextElements = allElements.map((el) => {
      if (!activeSelected.some((s) => s.id === el.id)) return el;
      const aiRewrite = rewriteMap.get(el.id);
      const nextText = aiRewrite?.text?.trim() || tightenCopyText(el.text || getElementLabel(el));
      const nextSubtitle =
        aiRewrite?.subtitle?.trim() ||
        (workspaceMode === 'pro' && el.type !== 'arrow' && el.type !== 'line' && !el.subtitle?.trim()
          ? el.roleLayer || 'Stateless Service'
          : el.subtitle);
      updatedCount += 1;
      return {
        ...el,
        text: nextText,
        subtitle: nextSubtitle,
        version: el.version + 1,
      };
    });
    return {
      nextElements,
      createdIds: [],
      summary: aiSpec?.summary || `Clarified copy on ${updatedCount} selected element${updatedCount === 1 ? '' : 's'}.`,
      promotedTasks: [],
    };
  }

  if (action === 'connect') {
    const nodes = activeSelected
      .filter((el) => el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw')
      .sort((a, b) => a.x - b.x || a.y - b.y);
    if (nodes.length < 2) {
      return {
        nextElements: allElements,
        createdIds: [],
        summary: 'Select at least two cards or shapes to connect.',
        promotedTasks: [],
      };
    }

    const existingArrows = allElements.filter(
      (el) => !el.isDeleted && (el.type === 'arrow' || el.type === 'line')
    );
    const createdArrows: ExcalidrawElement[] = [];
    const customEdges = aiSpec?.connectorLabels || [];

    const pairList: Array<{ src: ExcalidrawElement; dst: ExcalidrawElement; label?: string }> = [];
    if (customEdges.length > 0) {
      for (const ce of customEdges) {
        const src = nodes.find((n) => n.id === ce.sourceId);
        const dst = nodes.find((n) => n.id === ce.targetId);
        if (src && dst && src.id !== dst.id) {
          pairList.push({ src, dst, label: ce.label });
        }
      }
    }
    if (pairList.length === 0) {
      for (let i = 0; i < nodes.length - 1; i += 1) {
        pairList.push({ src: nodes[i], dst: nodes[i + 1] });
      }
    }

    for (const { src, dst, label } of pairList) {
      const alreadyLinked = existingArrows.some(
        (a) =>
          (a.startBinding?.elementId === src.id && a.endBinding?.elementId === dst.id) ||
          (a.startBinding?.elementId === dst.id && a.endBinding?.elementId === src.id)
      );
      if (alreadyLinked) continue;

      const sb = getNormalizedBounds(src);
      const tb = getNormalizedBounds(dst);
      const sx = sb.maxX;
      const sy = sb.centerY;
      const dx = tb.minX - sx;
      const dy = tb.centerY - sy;

      const arrow = createExcalidrawElement({
        type: 'arrow',
        x: sx,
        y: sy,
        width: dx,
        height: dy,
        points: [
          { x: 0, y: 0 },
          { x: dx, y: dy },
        ],
        text: label || inferDefaultProtocolLabel(src, dst, workspaceMode),
        strokeColor: isDark ? '#94A3B8' : '#475569',
        textColor: isDark ? '#E2E8F0' : '#0F172A',
        strokeWidth: 2,
        roughness: workspaceMode === 'sketch' ? 1 : 0,
        arrowRouting: workspaceMode === 'pro' ? 'elbow' : 'curved',
        endArrowhead: 'arrow',
        startBinding: { elementId: src.id, focus: 0, gap: 4, port: 'right' },
        endBinding: { elementId: dst.id, focus: 0, gap: 4, port: 'left' },
      });
      createdArrows.push(arrow);
    }

    return {
      nextElements: [...allElements, ...createdArrows],
      createdIds: createdArrows.map((a) => a.id),
      summary:
        createdArrows.length > 0
          ? `Wired ${createdArrows.length} labeled connector${createdArrows.length === 1 ? '' : 's'} across selection.`
          : 'Selected components are already connected.',
      promotedTasks: [],
    };
  }

  if (action === 'expand') {
    const isContainer = (el: ExcalidrawElement) =>
      el.shapeVariant === 'vpc-boundary' || el.shapeVariant === 'swimlane' || el.type === 'frame';
    const anchor =
      activeSelected.find((el) => el.type !== 'arrow' && el.type !== 'line' && !isContainer(el)) ||
      activeSelected.find((el) => el.type !== 'arrow' && el.type !== 'line') ||
      activeSelected[0];
    const bounds = computeSelectionUnionBounds(activeSelected);
    const specs = (aiSpec?.newNodes && aiSpec.newNodes.length > 0
      ? aiSpec.newNodes
      : inferSiblingNodesFallback(anchor, workspaceMode)
    ).slice(0, 3);

    const createdNodes: ExcalidrawElement[] = [];
    const createdArrows: ExcalidrawElement[] = [];
    const gapX = 88;
    const gapY = 76;
    const nodeW = anchor.type === 'sticky' || isStickyElement(anchor) ? 186 : 196;
    const nodeH = anchor.type === 'sticky' || isStickyElement(anchor) ? 136 : 86;
    const stepY = nodeH + 28;
    const stepX = nodeW + 28;
    const totalH = specs.length * nodeH + Math.max(0, specs.length - 1) * 28;

    const obstacles = allElements
      .filter(
        (el) =>
          !el.isDeleted &&
          !el.isHidden &&
          el.type !== 'arrow' &&
          el.type !== 'line' &&
          !isContainer(el)
      )
      .map((el) => getNormalizedBounds(el));

    const collides = (rects: Array<{ x: number; y: number; w: number; h: number }>) => {
      const pad = 16;
      return rects.some((r) =>
        obstacles.some(
          (ob) =>
            r.x - pad < ob.maxX &&
            r.x + r.w + pad > ob.minX &&
            r.y - pad < ob.maxY &&
            r.y + r.h + pad > ob.minY
        )
      );
    };

    const centeredY = Math.round(bounds.minY + (bounds.height - totalH) / 2);
    const rightLayout = specs.map((_, idx) => ({
      x: Math.round(bounds.maxX + gapX),
      y: Math.round(centeredY + idx * stepY),
      w: nodeW,
      h: nodeH,
    }));
    const belowLayout = specs.map((_, idx) => ({
      x: Math.round(bounds.minX + idx * stepX),
      y: Math.round(bounds.maxY + gapY),
      w: nodeW,
      h: nodeH,
    }));
    const sceneMaxX = obstacles.reduce((m, o) => Math.max(m, o.maxX), bounds.maxX);
    const farRightLayout = specs.map((_, idx) => ({
      x: Math.round(sceneMaxX + gapX),
      y: Math.round(centeredY + idx * stepY),
      w: nodeW,
      h: nodeH,
    }));

    let placementMode: 'right' | 'below' = 'right';
    let chosenSlots = rightLayout;
    if (collides(rightLayout)) {
      if (!collides(belowLayout)) {
        placementMode = 'below';
        chosenSlots = belowLayout;
      } else {
        placementMode = 'right';
        chosenSlots = farRightLayout;
      }
    }

    const ab = getNormalizedBounds(anchor);

    specs.forEach((spec, idx) => {
      const slot = chosenSlots[idx];
      const isSticky = spec.kind === 'sticky' || workspaceMode === 'workshop';
      const iconKey =
        spec.kind === 'datastore'
          ? 'postgres'
          : spec.kind === 'cache'
          ? 'redis'
          : spec.kind === 'gateway'
          ? 'gateway'
          : workspaceMode === 'pro'
          ? 'service'
          : undefined;

      const node = createExcalidrawElement({
        type: isSticky ? 'sticky' : 'rectangle',
        x: slot.x,
        y: slot.y,
        width: nodeW,
        height: nodeH,
        text: spec.label,
        subtitle: spec.subtitle,
        iconKey,
        roleLayer:
          spec.kind === 'datastore'
            ? 'Datastore'
            : spec.kind === 'cache'
            ? 'Cache'
            : spec.kind === 'gateway'
            ? 'Gateway'
            : workspaceMode === 'pro'
            ? 'Service'
            : undefined,
        strokeColor: isSticky
          ? '#FDE68A'
          : spec.kind === 'datastore'
          ? '#10B981'
          : spec.kind === 'cache'
          ? '#F43F5E'
          : isDark
          ? '#60A5FA'
          : '#2563EB',
        backgroundColor: isSticky
          ? '#FEF3C7'
          : isDark
          ? '#161B26'
          : spec.kind === 'datastore'
          ? '#ECFDF5'
          : '#EFF6FF',
        textColor: isSticky ? '#1F2937' : isDark ? '#F8FAFC' : '#0F172A',
        fillStyle: 'solid',
        roughness: workspaceMode === 'sketch' ? 1 : 0,
        borderRadius: isSticky ? 6 : 10,
      });
      createdNodes.push(node);

      const sx = placementMode === 'below' ? ab.centerX : ab.maxX;
      const sy = placementMode === 'below' ? ab.maxY : ab.centerY;
      const tx = placementMode === 'below' ? node.x + node.width / 2 : node.x;
      const ty = placementMode === 'below' ? node.y : node.y + node.height / 2;
      const dx = tx - sx;
      const dy = ty - sy;
      const arrow = createExcalidrawElement({
        type: 'arrow',
        x: sx,
        y: sy,
        width: dx,
        height: dy,
        points: [
          { x: 0, y: 0 },
          { x: dx, y: dy },
        ],
        text: inferDefaultProtocolLabel(anchor, node, workspaceMode),
        strokeColor: isDark ? '#94A3B8' : '#475569',
        textColor: isDark ? '#E2E8F0' : '#0F172A',
        strokeWidth: 2,
        roughness: workspaceMode === 'sketch' ? 1 : 0,
        arrowRouting: workspaceMode === 'pro' ? 'elbow' : 'curved',
        endArrowhead: 'arrow',
        startBinding: {
          elementId: anchor.id,
          focus: 0,
          gap: 4,
          port: placementMode === 'below' ? 'bottom' : 'right',
        },
        endBinding: {
          elementId: node.id,
          focus: 0,
          gap: 4,
          port: placementMode === 'below' ? 'top' : 'left',
        },
      });
      createdArrows.push(arrow);
    });

    const created = [...createdNodes, ...createdArrows];
    return {
      nextElements: [...allElements, ...created],
      createdIds: createdNodes.map((n) => n.id),
      summary:
        aiSpec?.summary ||
        `Expanded "${getElementLabel(anchor)}" into ${createdNodes.length} connected step${createdNodes.length === 1 ? '' : 's'}.`,
      promotedTasks: [],
    };
  }

  if (action === 'summarize') {
    const bounds = computeSelectionUnionBounds(activeSelected);
    const labels = activeSelected
      .filter((el) => el.type !== 'arrow' && el.type !== 'line')
      .map(getElementLabel)
      .filter(Boolean);
    const bullets =
      aiSpec?.summaryBullets && aiSpec.summaryBullets.length > 0
        ? aiSpec.summaryBullets.slice(0, 5)
        : [
            `Scope: ${labels.slice(0, 4).join(', ') || `${activeSelected.length} selected items`}`,
            workspaceMode === 'pro'
              ? 'Recommendation: verify owner/SLA metadata & network boundary isolation'
              : 'Next: assign clear owner + target launch milestone in Calque Plan',
          ];

    const title = aiSpec?.summaryTitle?.trim() || 'AI Selection Synthesis';
    const cardW = 320;
    const cardH = Math.max(132, 64 + bullets.length * 24);
    const summaryCard = createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'action-card',
      x: Math.round(bounds.minX),
      y: Math.round(bounds.maxY + 36),
      width: cardW,
      height: cardH,
      text: `${title}\n${bullets.map((b) => `• ${b}`).join('\n')}`,
      textAlign: 'left',
      verticalAlign: 'top',
      fontSize: 13,
      fontFamily: workspaceMode === 'pro' ? 3 : 2,
      strokeColor: isDark ? '#38BDF8' : '#2563EB',
      backgroundColor: isDark ? '#141B2D' : '#F8FAFC',
      textColor: isDark ? '#F1F5F9' : '#0F172A',
      fillStyle: 'solid',
      roughness: 0,
      borderRadius: 10,
    });

    return {
      nextElements: [...allElements, summaryCard],
      createdIds: [summaryCard.id],
      summary: aiSpec?.summary || `Added "${title}" synthesis card below selection.`,
      promotedTasks: [],
    };
  }

  // promote-plan
  const fallbackTasks = activeSelected
    .filter((el) => el.type !== 'arrow' && el.type !== 'line')
    .slice(0, 5)
    .map((el, idx) => ({
      title: `Deliver ${getElementLabel(el)}`,
      description: el.subtitle
        ? `Implement ${getElementLabel(el)} (${el.subtitle}) promoted from canvas.`
        : `Implement ${getElementLabel(el)} promoted directly from canvas selection.`,
      priority: (idx === 0 ? 'p0' : 'p1') as 'p0' | 'p1' | 'p2',
    }));

  const tasks =
    aiSpec?.planTasks && aiSpec.planTasks.length > 0 ? aiSpec.planTasks : fallbackTasks;

  return {
    nextElements: allElements,
    createdIds: [],
    summary:
      aiSpec?.summary ||
      `Prepared ${tasks.length} delivery task${tasks.length === 1 ? '' : 's'} for Calque Plan.`,
    promotedTasks: tasks,
  };
}
