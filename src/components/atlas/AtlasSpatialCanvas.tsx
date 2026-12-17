import React, { useEffect, useMemo, useRef } from 'react';
import {
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasSkeletonTheme,
  AtlasState,
  computeFishboneLayout,
  computeNodeRollupStats,
  computeRadialMindMapLayout,
  computeTimelineLayout,
  computeTopDownTreeLayout,
  getChildrenOf,
  getDescendantIds,
  getFloatingNodes,
  getFocusBranchVisibleIds,
  getMatchingFilterNodeIds,
  isSlaMetricBreached,
} from '../../utils/atlasEngine';
import { IconPlus } from '../icons/VelumIcons';

interface AtlasSpatialCanvasProps {
  state: AtlasState;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onAddChild: (parentId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onAddFloatingTopic: () => void;
  onDockFloatingNode: (floatingId: string, targetParentId: string) => void;
  onSetSkeletonTheme: (theme: AtlasSkeletonTheme) => void;
  onDeleteRelation?: (relationId: string) => void;
  onClearFilters?: () => void;
  isPresentation?: boolean;
}

export function AtlasSpatialCanvas({
  state,
  selectedNodeId,
  onSelectNode,
  onAddChild,
  onToggleCollapse,
  onAddFloatingTopic,
  onDockFloatingNode,
  onSetSkeletonTheme,
  onDeleteRelation,
  onClearFilters,
  isPresentation = false,
}: AtlasSpatialCanvasProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const mode =
    state.viewMode === 'tree' ||
    state.viewMode === 'fishbone' ||
    state.viewMode === 'timeline'
      ? state.viewMode
      : 'mindmap';

  const skeletonTheme: AtlasSkeletonTheme = state.skeletonTheme || 'monochrome';

  const layout = useMemo(() => {
    if (mode === 'tree') return computeTopDownTreeLayout(state);
    if (mode === 'fishbone') return computeFishboneLayout(state);
    if (mode === 'timeline') return computeTimelineLayout(state);
    return computeRadialMindMapLayout(state);
  }, [mode, state]);

  const rollups = useMemo(() => computeNodeRollupStats(state), [state]);
  const floatingNodes = useMemo(() => getFloatingNodes(state.nodes), [state.nodes]);

  const nodeMap = useMemo(
    () => new Map(state.nodes.map((n) => [n.id, n])),
    [state.nodes]
  );
  const rectMap = useMemo(
    () => new Map(layout.rects.map((r) => [r.nodeId, r])),
    [layout.rects]
  );

  const focusVisible = useMemo(() => getFocusBranchVisibleIds(state), [state]);
  const filterMatched = useMemo(() => getMatchingFilterNodeIds(state), [state]);

  // Precompute Subtree Boundary bounding boxes
  const boundaryBoxes = useMemo(() => {
    const out: Array<{ id: string; label: string; x: number; y: number; w: number; h: number }> = [];
    for (const b of state.boundaries || []) {
      const rootRect = rectMap.get(b.nodeId);
      if (!rootRect) continue;
      const descIds = getDescendantIds(state.nodes, b.nodeId);
      const memberRects = [rootRect];
      for (const did of descIds) {
        const dr = rectMap.get(did);
        if (dr) memberRects.push(dr);
      }
      const minX = Math.min(...memberRects.map((r) => r.x)) - 14;
      const minY = Math.min(...memberRects.map((r) => r.y)) - 26;
      const maxX = Math.max(...memberRects.map((r) => r.x + r.w)) + 14;
      const maxY = Math.max(...memberRects.map((r) => r.y + r.h)) + 14;
      out.push({
        id: b.id,
        label: b.label,
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY,
      });
    }
    return out;
  }, [rectMap, state.boundaries, state.nodes]);

  // Precompute Summary Brackets
  const summaryBrackets = useMemo(() => {
    const out: Array<{
      id: string;
      label: string;
      x: number;
      minY: number;
      maxY: number;
      side: 'left' | 'right';
    }> = [];
    if (mode !== 'mindmap') return out;
    for (const s of state.summaries || []) {
      const childRects = s.childIds
        .map((cid) => rectMap.get(cid))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      if (childRects.length < 2) continue;
      const side = childRects[0].side === 'left' ? 'left' : 'right';
      const minY = Math.min(...childRects.map((r) => r.y));
      const maxY = Math.max(...childRects.map((r) => r.y + r.h));
      const x =
        side === 'left'
          ? Math.min(...childRects.map((r) => r.x)) - 14
          : Math.max(...childRects.map((r) => r.x + r.w)) + 14;
      out.push({ id: s.id, label: s.label, x, minY, maxY, side });
    }
    return out;
  }, [mode, rectMap, state.summaries]);

  // Center canvas on visible focus branch or root node on view/focus switch
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (focusVisible && focusVisible.size > 0) {
      const visRects = layout.rects.filter((r) => focusVisible.has(r.nodeId));
      if (visRects.length > 0) {
        const minX = Math.min(...visRects.map((r) => r.x));
        const maxX = Math.max(...visRects.map((r) => r.x + r.w));
        const minY = Math.min(...visRects.map((r) => r.y));
        const maxY = Math.max(...visRects.map((r) => r.y + r.h));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        el.scrollTo({
          left: Math.max(0, Math.round(cx - el.clientWidth / 2)),
          top: Math.max(0, Math.round(cy - el.clientHeight / 2)),
        });
        return;
      }
    }

    const rootRect = layout.rects.find((r) => r.nodeId === state.rootId);
    if (!rootRect) return;
    const targetLeft = Math.max(
      0,
      Math.round(rootRect.x + rootRect.w / 2 - el.clientWidth / 2)
    );
    const targetTop = Math.max(
      0,
      Math.round(rootRect.y + rootRect.h / 2 - el.clientHeight / 2)
    );
    el.scrollTo({
      left: mode === 'fishbone' ? Math.max(0, layout.width - el.clientWidth) : mode === 'timeline' ? 0 : targetLeft,
      top: mode === 'tree' ? 0 : targetTop,
    });
  }, [focusVisible, layout.rects, layout.width, mode, state.focusBranchId, state.rootId]);

  const canvasTestId =
    mode === 'tree'
      ? 'atlas-tree-canvas'
      : mode === 'fishbone'
      ? 'atlas-fishbone-canvas'
      : mode === 'timeline'
      ? 'atlas-timeline-canvas'
      : 'atlas-mindmap-canvas';

  return (
    <div
      ref={scrollRef}
      data-testid={canvasTestId}
      className={`flex-1 overflow-auto relative select-none ${
        skeletonTheme === 'print'
          ? 'bg-[#ffffff] text-[#000000]'
          : 'bg-[#ffffff] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#f5f5f5]'
      }`}
    >
      {/* Subtle dot-grid backdrop */}
      <div
        className="relative mx-auto"
        style={{
          width: layout.width,
          height: layout.height,
          backgroundImage:
            skeletonTheme === 'print'
              ? 'none'
              : 'radial-gradient(rgba(115,115,115,0.22) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* SUBTREE SCOPE BOUNDARIES */}
        {boundaryBoxes.map((b) => (
          <div
            key={b.id}
            style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            className="absolute z-[5] rounded-[14px] border border-dashed border-[#000000]/35 dark:border-[#ffffff]/30 bg-[#f7f7f5]/45 dark:bg-[#141416]/45 pointer-events-none"
          >
            <div className="px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.06em] opacity-70 truncate">
              {b.label}
            </div>
          </div>
        ))}

        {/* SVG SPINE, CONNECTORS, DOTTED LINES, BRACKETS & CROSS-BRANCH RELATION ARCS */}
        <svg
          data-testid="atlas-edges-svg"
          width={layout.width}
          height={layout.height}
          className="absolute inset-0 pointer-events-none z-10 overflow-visible"
          aria-hidden="true"
        >
          {/* Fishbone / Timeline Axis Spine */}
          {layout.spine && (
            <g>
              <line
                x1={layout.spine.x1}
                y1={layout.spine.y1}
                x2={layout.spine.x2}
                y2={layout.spine.y2}
                stroke={skeletonTheme === 'print' ? '#000000' : '#737373'}
                strokeWidth={2.5}
              />
              {mode === 'fishbone' && (
                <polygon
                  points={`${layout.spine.x2},${layout.spine.y2} ${layout.spine.x2 - 10},${layout.spine.y2 - 6} ${layout.spine.x2 - 10},${layout.spine.y2 + 6}`}
                  fill={skeletonTheme === 'print' ? '#000000' : '#737373'}
                />
              )}
            </g>
          )}

          {/* Hierarchy Edges */}
          {layout.edges.map((edge) => {
            const p = rectMap.get(edge.parentId);
            const c = rectMap.get(edge.childId);
            if (!p || !c) return null;

            const isDimmed =
              (focusVisible &&
                (!focusVisible.has(edge.parentId) || !focusVisible.has(edge.childId))) ||
              (filterMatched &&
                !filterMatched.has(edge.childId) &&
                !filterMatched.has(edge.parentId));

            let d = '';
            if (mode === 'fishbone' && layout.spine) {
              if (edge.parentId === state.rootId) {
                // Diagonal rib from category box to horizontal spine
                const x1 = c.x + c.w / 2;
                const y1 = c.side === 'top' ? c.y + c.h : c.y;
                const anchorX = Math.min(layout.spine.x2 - 24, x1 + 48);
                const y2 = layout.spine.y1;
                d = `M ${x1} ${y1} L ${anchorX} ${y2}`;
              } else {
                // Horizontal/elbow sub-cause twig
                const x1 = p.x + p.w / 2;
                const y1 = p.side === 'top' ? p.y + p.h : p.y;
                const x2 = c.x;
                const y2 = c.y + c.h / 2;
                d = `M ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2}`;
              }
            } else if (mode === 'timeline') {
              if (edge.parentId === state.rootId) {
                const x1 = p.x + p.w;
                const y1 = p.y + p.h / 2;
                const x2 = c.x;
                const y2 = c.y + c.h / 2;
                d = `M ${x1} ${y1} L ${x2} ${y2}`;
              } else {
                const x1 = p.x + p.w / 2;
                const y1 = c.side === 'top' ? p.y : p.y + p.h;
                const x2 = c.x + c.w / 2;
                const y2 = c.side === 'top' ? c.y + c.h : c.y;
                d = `M ${x1} ${y1} L ${x2} ${y2}`;
              }
            } else if (edge.side === 'down') {
              const x1 = p.x + p.w / 2;
              const y1 = p.y + p.h;
              const x2 = c.x + c.w / 2;
              const y2 = c.y;
              const midY = y1 + (y2 - y1) / 2;
              d = `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
            } else if (edge.side === 'right') {
              const x1 = p.x + p.w;
              const y1 = p.y + p.h / 2;
              const x2 = c.x;
              const y2 = c.y + c.h / 2;
              const midX = x1 + (x2 - x1) * 0.55;
              d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
            } else {
              const x1 = p.x;
              const y1 = p.y + p.h / 2;
              const x2 = c.x + c.w;
              const y2 = c.y + c.h / 2;
              const midX = x1 - (x1 - x2) * 0.55;
              d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
            }

            const edgeStroke =
              skeletonTheme === 'rainbow'
                ? edge.color
                : skeletonTheme === 'print'
                ? '#000000'
                : '#737373';

            return (
              <path
                key={edge.id}
                d={d}
                fill="none"
                stroke={edgeStroke}
                strokeWidth={skeletonTheme === 'rainbow' ? 2.5 : 1.75}
                strokeOpacity={isDimmed ? 0.16 : skeletonTheme === 'rainbow' ? 0.92 : 0.68}
              />
            );
          })}

          {/* Org Chart Dotted Secondary Reporting Lines */}
          {mode === 'tree' &&
            state.nodes.map((n) => {
              if (!n.dottedManagerId) return null;
              const childR = rectMap.get(n.id);
              const mgrR = rectMap.get(n.dottedManagerId);
              if (!childR || !mgrR) return null;
              const x1 = mgrR.x + mgrR.w / 2;
              const y1 = mgrR.y + mgrR.h;
              const x2 = childR.x + childR.w / 2;
              const y2 = childR.y;
              const cy = Math.min(y1, y2) - 24;
              return (
                <path
                  key={`dot_${n.id}_${n.dottedManagerId}`}
                  d={`M ${x1} ${y1} Q ${(x1 + x2) / 2} ${cy}, ${x2} ${y2}`}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                />
              );
            })}

          {/* Summary Brackets */}
          {summaryBrackets.map((sb) => {
            const dir = sb.side === 'left' ? -8 : 8;
            const midY = (sb.minY + sb.maxY) / 2;
            const d = `M ${sb.x} ${sb.minY} L ${sb.x + dir} ${sb.minY} L ${sb.x + dir} ${sb.maxY} L ${sb.x} ${sb.maxY}`;
            return (
              <g key={sb.id}>
                <path d={d} fill="none" stroke="#525252" strokeWidth={1.5} />
                <text
                  x={sb.x + dir + (sb.side === 'left' ? -6 : 6)}
                  y={midY + 3}
                  textAnchor={sb.side === 'left' ? 'end' : 'start'}
                  fontSize="10"
                  fontFamily="ui-monospace, monospace"
                  fill="#525252"
                >
                  {sb.label}
                </text>
              </g>
            );
          })}

          {/* Cross-Branch Relationship Arcs */}
          {(state.relations || []).map((rel) => {
            const fromR = rectMap.get(rel.fromId);
            const toR = rectMap.get(rel.toId);
            if (!fromR || !toR) return null;
            const x1 = fromR.x + fromR.w / 2;
            const y1 = fromR.y;
            const x2 = toR.x + toR.w / 2;
            const y2 = toR.y;
            const spanMinX = Math.min(x1, x2) - 48;
            const spanMaxX = Math.max(x1, x2) + 48;
            const obstacleTops = layout.rects
              .filter(
                (r) =>
                  r.x + r.w >= spanMinX &&
                  r.x <= spanMaxX &&
                  r.y < Math.max(y1, y2) + 20
              )
              .map((r) => r.y);
            const minObstacleY =
              obstacleTops.length > 0 ? Math.min(...obstacleTops) : Math.min(y1, y2);
            const baseMidY = Math.min(y1, y2) - Math.max(42, Math.abs(x2 - x1) * 0.18);
            const desiredMidY = Math.max(28, Math.min(baseMidY, minObstacleY - 36));
            const cx = (x1 + x2) / 2;
            const cy = 2 * desiredMidY - 0.5 * (y1 + y2);
            const labelY = Math.max(16, desiredMidY - 10);
            return (
              <g key={rel.id}>
                <path
                  d={`M ${x1} ${y1} Q ${cx} ${cy}, ${x2} ${y2}`}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  strokeOpacity={0.85}
                />
                {rel.label && (() => {
                  const labelText = rel.label.length > 28 ? `${rel.label.slice(0, 26)}…` : rel.label;
                  const boxW = Math.max(96, Math.round(labelText.length * 6.3 + 20));
                  const clampedLabelX = Math.min(
                    Math.max(cx, boxW / 2 + 12),
                    Math.max(boxW / 2 + 12, layout.width - boxW / 2 - 12)
                  );
                  return (
                    <g transform={`translate(${clampedLabelX}, ${labelY})`}>
                      <rect
                        x={-boxW / 2}
                        y={-10}
                        width={boxW}
                        height={18}
                        rx={5}
                        fill="#ffffff"
                        stroke="#d97706"
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={2}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontFamily="ui-monospace, monospace"
                        fill="#92400e"
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                })()}
              </g>
            );
          })}
        </svg>

        {/* SPATIAL NODE CARDS */}
        {layout.rects.map((rect) => {
          const node = nodeMap.get(rect.nodeId);
          if (!node) return null;

          const isRoot = node.id === state.rootId;
          const isSelected = selectedNodeId === node.id;
          const kids = getChildrenOf(state.nodes, node.id);
          const hasChildren = kids.length > 0;
          const hiddenCount = node.collapsed ? getDescendantIds(state.nodes, node.id).size : 0;

          const isDimmedByFocus = Boolean(focusVisible && !focusVisible.has(node.id));
          const isHighlightedByFilter = Boolean(filterMatched && filterMatched.has(node.id));
          const isDimmedByFilter = Boolean(filterMatched && !filterMatched.has(node.id));
          const dimmed = isDimmedByFocus || isDimmedByFilter;

          const statusMeta = ATLAS_STATUS_META[node.status];
          const priorityMeta = node.priority ? ATLAS_PRIORITY_META[node.priority] : null;
          const rollup = rollups[node.id];

          const cardBg =
            skeletonTheme === 'print'
              ? '#ffffff'
              : node.isOpenRole
              ? '#f7f7f5'
              : node.color;

          return (
            <div
              key={node.id}
              data-testid={`atlas-node-${node.id}`}
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.w,
                height: rect.h,
                backgroundColor: cardBg,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(node.id);
              }}
              className={`absolute z-20 group px-3 py-1.5 flex flex-col justify-between text-[#000000] transition-opacity cursor-pointer ${
                isRoot
                  ? 'rounded-[14px] border-2 border-[#000000] shadow-sm'
                  : node.isOpenRole
                  ? 'rounded-[10px] border-2 border-dashed border-[#525252]'
                  : 'rounded-[10px] border border-[#000000]/25'
              } ${
                isSelected
                  ? 'ring-2 ring-[#000000] dark:ring-[#ffffff] shadow-md z-[25]'
                  : isHighlightedByFilter
                  ? 'ring-2 ring-[#2563eb]'
                  : ''
              } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
            >
              {/* Top line: priority + owner + checklist/org rollup */}
              <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] opacity-80">
                <span className="flex items-center gap-1 truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: statusMeta.dotColor }}
                  />
                  {priorityMeta && (
                    <span
                      className="font-bold shrink-0"
                      style={{ color: priorityMeta.color }}
                    >
                      {node.priority}
                    </span>
                  )}
                  <span className="truncate">
                    {mode === 'timeline' && node.timeframe ? node.timeframe : node.owner}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {mode === 'tree' && rollup && rollup.descendantCount > 0
                    ? `Team ${rollup.teamHeadcount}${rollup.openHiringCount > 0 ? `+${rollup.openHiringCount}` : ''}`
                    : rollup && rollup.progressPct !== null
                    ? `${rollup.progressPct}%`
                    : statusMeta.label}
                </span>
              </div>

              {/* Primary Title */}
              <div
                className={`${
                  isRoot ? 'text-[12.5px] font-bold' : 'text-[11.5px] font-semibold'
                } leading-snug line-clamp-2 text-left`}
              >
                {node.title}
              </div>

              {/* Optional SRE / SLA Micro-Strip or Roll-up checklist bar */}
              {(node.slaMetric || node.serviceTier) ? (
                <div className="flex items-center justify-between gap-1 font-mono text-[8.5px] pt-0.5">
                  {node.serviceTier && (
                    <span className="px-1 rounded bg-[#000000]/10 font-bold whitespace-nowrap shrink-0">
                      {node.serviceTier}
                    </span>
                  )}
                  {node.slaMetric && (
                    <span
                      className={`px-1 rounded truncate font-semibold ${
                        node.healthStatus === 'outage' ||
                        isSlaMetricBreached(node.slaMetric, node.healthStatus, node.slaBreached)
                          ? 'bg-[#fee2e2] text-[#991b1b]'
                          : 'bg-[#ecfdf5] text-[#065f46]'
                      }`}
                    >
                      {node.slaMetric}
                    </span>
                  )}
                </div>
              ) : (
                rollup &&
                rollup.progressPct !== null && (
                  <div className="w-full h-1 rounded-full bg-[#000000]/10 overflow-hidden">
                    <div
                      className="h-full bg-[#000000]/70 transition-all"
                      style={{ width: `${rollup.progressPct}%` }}
                    />
                  </div>
                )
              )}

              {/* Collapse / Expand toggle */}
              {hasChildren && (
                <button
                  type="button"
                  data-testid={`atlas-collapse-${node.id}`}
                  aria-label={node.collapsed ? `Expand ${node.title}` : `Collapse ${node.title}`}
                  title={node.collapsed ? `Expand ${hiddenCount} hidden nodes` : 'Collapse branch'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCollapse(node.id);
                  }}
                  className={`absolute ${
                    mode === 'tree'
                      ? '-bottom-3 left-1/2 -translate-x-1/2'
                      : rect.side === 'left'
                      ? '-left-3 top-1/2 -translate-y-1/2'
                      : '-right-3 top-1/2 -translate-y-1/2'
                  } min-w-[22px] h-[22px] px-1 rounded-full bg-[#ffffff] text-[#000000] border border-[#000000]/35 hover:border-[#000000] font-mono text-[10px] font-bold flex items-center justify-center shadow-sm cursor-pointer`}
                >
                  {node.collapsed ? `+${hiddenCount}` : '−'}
                </button>
              )}

              {/* Quick + Child affordance on hover/select */}
              {!isPresentation && (
                <button
                  type="button"
                  data-testid={`atlas-add-child-${node.id}`}
                  aria-label={`Add child under ${node.title}`}
                  title="Add child branch (Tab)"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddChild(node.id);
                  }}
                  className={`absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#000000] text-[#ffffff] border-2 border-[#ffffff] flex items-center justify-center shadow cursor-pointer transition-opacity ${
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <IconPlus size={10} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* FLOATING PARKING LOT PANEL (WHEN FLOATING TOPICS EXIST) */}
      {!isPresentation && floatingNodes.length > 0 && (
        <div
          data-testid="atlas-floating-dock"
          className="sticky top-3 left-3 w-fit max-w-md z-30 ml-3 mt-3 p-2.5 rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 text-[#000000] dark:text-[#f5f5f5] shadow-md space-y-1.5"
        >
          <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
            Parking Lot Topics ({floatingNodes.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {floatingNodes.map((fn) => (
              <div
                key={fn.id}
                onClick={() => onSelectNode(fn.id)}
                className={`px-2.5 py-1.5 rounded-[7px] border text-[11.5px] flex items-center gap-2 cursor-pointer ${
                  selectedNodeId === fn.id
                    ? 'border-[#000000] dark:border-[#ffffff] bg-[#f4ecd6] text-[#000000]'
                    : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                }`}
              >
                <span className="font-medium truncate max-w-[130px]">{fn.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const dockTarget =
                      selectedNodeId && selectedNodeId !== fn.id ? selectedNodeId : state.rootId;
                    onDockFloatingNode(fn.id, dockTarget);
                  }}
                  className="font-mono text-[10px] underline cursor-pointer"
                >
                  Dock
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EMPTY FILTER OVERLAY */}
      {!isPresentation && filterMatched && filterMatched.size === 0 && (
        <div
          data-testid="atlas-spatial-empty-filter"
          className="sticky top-4 left-1/2 -translate-x-1/2 w-fit z-30 mx-auto px-4 py-2.5 rounded-[10px] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2]/95 dark:bg-[#2a1215]/95 text-[#991b1b] dark:text-[#fca5a5] shadow-md flex items-center gap-3 text-[12px]"
        >
          <span>
            No branches or services match &ldquo;{state.searchQuery || `#${state.tagFilter}`}&rdquo;.
          </span>
          {onClearFilters && (
            <button
              type="button"
              data-testid="atlas-spatial-clear-filter-btn"
              onClick={onClearFilters}
              className="h-6 px-2.5 rounded-[6px] border border-[#fca5a5] dark:border-[#991b1b] bg-[#ffffff] dark:bg-[#1b1b1f] text-[#991b1b] dark:text-[#fca5a5] font-mono text-[10.5px] font-semibold cursor-pointer"
            >
              Clear Filter
            </button>
          )}
        </div>
      )}

      {/* BOTTOM HUD: KEYBOARD SHORTCUTS + SKELETON THEME + PARKING LOT */}
      {!isPresentation && (
        <div className="sticky bottom-3 left-2 right-2 px-2 flex flex-wrap items-center justify-between gap-1.5 z-30 pointer-events-none text-[#000000] dark:text-[#f5f5f5]">
          <div className="pointer-events-auto hidden sm:flex px-2.5 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 font-mono text-[10px] opacity-90 items-center gap-1.5 shadow-sm whitespace-nowrap">
            <span>Tab · Child</span>
            <span aria-hidden="true">/</span>
            <span>Enter · Sibling</span>
            <span aria-hidden="true" className="hidden 2xl:inline">/</span>
            <span className="hidden 2xl:inline">Shift+Enter · Parent</span>
            <span className="hidden 2xl:inline" aria-hidden="true">/</span>
            <span className="hidden 2xl:inline">Alt+↑↓ · Reorder</span>
            <span aria-hidden="true">/</span>
            <span>Space · Collapse</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 ml-auto">
            {(state.relations || []).length > 0 && onDeleteRelation && (
              <button
                type="button"
                onClick={() => onDeleteRelation(state.relations![state.relations!.length - 1].id)}
                title="Remove last cross-branch arc"
                className="h-7 px-2 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 font-mono text-[10px] whitespace-nowrap shadow-sm cursor-pointer"
              >
                Clear Arc ({state.relations!.length})
              </button>
            )}
            <button
              type="button"
              data-testid="atlas-add-floating-btn"
              onClick={onAddFloatingTopic}
              className="h-7 px-2 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 hover:border-[#000000] dark:hover:border-[#ffffff] font-mono text-[10px] whitespace-nowrap shadow-sm cursor-pointer"
            >
              + Parking Lot
            </button>
            <div className="inline-flex items-center p-0.5 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 shadow-sm">
              {(['monochrome', 'rainbow', 'print'] as const).map((th) => (
                <button
                  key={th}
                  type="button"
                  data-testid={`atlas-skeleton-${th}`}
                  onClick={() => onSetSkeletonTheme(th)}
                  className={`h-6 px-2 rounded-[5px] font-mono text-[10px] capitalize whitespace-nowrap cursor-pointer ${
                    skeletonTheme === th
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                      : 'text-[#404040] dark:text-[#d4d4d8] hover:text-[#000000] dark:hover:text-[#ffffff]'
                  }`}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
