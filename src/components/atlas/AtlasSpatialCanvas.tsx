import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasNode,
  AtlasSkeletonTheme,
  AtlasState,
  computeAtlasRelationArcPath,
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
import { Link2, Minus, Plus, StickyNote } from 'lucide-react';
import { resolveInlineTitleCommit, getSafeNodeImageUrl } from './atlasUiUtils';
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme';
import { resolveAdaptiveSurface } from '../../utils/adaptiveCardColor';

interface AtlasSpatialCanvasProps {
  state: AtlasState;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateNode?: (nodeId: string, patch: Partial<AtlasNode>) => void;
  onAddChild: (parentId: string) => void;
  onAddBranch?: () => void;
  onOpenNote?: () => void;
  onOpenLink?: () => void;
  onToggleCollapse: (nodeId: string) => void;
  onAddFloatingTopic: () => void;
  onDockFloatingNode: (floatingId: string, targetParentId: string) => void;
  onSetSkeletonTheme: (theme: AtlasSkeletonTheme) => void;
  onDeleteRelation?: (relationId: string) => void;
  onClearFilters?: () => void;
  isPresentation?: boolean;
  hideBottomPill?: boolean;
}

export function AtlasSpatialCanvas({
  state,
  selectedNodeId,
  onSelectNode,
  onUpdateNode,
  onAddChild,
  onAddBranch,
  onOpenNote,
  onOpenLink,
  onToggleCollapse,
  onAddFloatingTopic,
  onDockFloatingNode,
  onDeleteRelation,
  onClearFilters,
  isPresentation = false,
  hideBottomPill = false,
}: AtlasSpatialCanvasProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isDark = useIsDarkTheme();
  const [zoomPct, setZoomPct] = useState(100);
  const hasManualZoomRef = useRef(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingTitleDraft, setEditingTitleDraft] = useState('');
  const zoomScale = zoomPct / 100;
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

  // Recenter only on navigation. Edits and branch expansion should preserve the viewport.
  const centeredView = useRef('');
  useEffect(() => {
    if (!selectedNodeId || !scrollRef.current) return;
    const canvas = scrollRef.current;
    const frame = requestAnimationFrame(() => {
      const selected = canvas.querySelector<HTMLElement>('[data-canvas-item][data-selected="true"]');
      if (!selected) return;
      const rect = selected.getBoundingClientRect();
      const bounds = canvas.getBoundingClientRect();
      if (rect.left < bounds.left + 12 || rect.right > bounds.right - 12 ||
          rect.top < bounds.top + 48 || rect.bottom > bounds.bottom - 60) {
        canvas.scrollBy({
          left: rect.left + rect.width / 2 - bounds.left - bounds.width / 2,
          top: rect.top + rect.height / 2 - bounds.top - bounds.height / 2,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedNodeId, mode]);

  // Auto-fit Map cleanly on initial load and whenever viewport/inspector width changes
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const applyAutoFit = () => {
      if (hasManualZoomRef.current || mode !== 'mindmap') return;
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      if (cw <= 0 || ch <= 0) return;
      const fitW = (cw - 64) / Math.max(1, layout.width);
      const fitH = (ch - 140) / Math.max(1, layout.height);
      const nextFit = Math.min(100, Math.max(48, Math.floor(Math.min(fitW, fitH) * 100)));
      setZoomPct((prev) => (prev === nextFit ? prev : nextFit));
      requestAnimationFrame(() => {
        el.scrollTo({
          left: Math.max(0, Math.round((el.scrollWidth - el.clientWidth) / 2)),
          top: Math.max(0, Math.round((el.scrollHeight - el.clientHeight) / 2)),
        });
      });
    };

    const key = [mode, state.rootId, state.focusBranchId].join('/');
    if (centeredView.current !== key) {
      centeredView.current = key;
      hasManualZoomRef.current = false;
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
            left: Math.max(0, Math.round((cx * zoomPct) / 100 - el.clientWidth / 2)),
            top: Math.max(0, Math.round((cy * zoomPct) / 100 - el.clientHeight / 2)),
          });
          return;
        }
      }
      if (mode === 'mindmap') {
        applyAutoFit();
      } else {
        const rootRect = layout.rects.find((r) => r.nodeId === state.rootId);
        if (rootRect) {
          const targetLeft = Math.max(0, Math.round(rootRect.x + rootRect.w / 2 - el.clientWidth / 2));
          const targetTop = Math.max(0, Math.round(rootRect.y + rootRect.h / 2 - el.clientHeight / 2));
          el.scrollTo({
            left: mode === 'fishbone' ? Math.max(0, layout.width - el.clientWidth) : mode === 'timeline' ? 0 : targetLeft,
            top: mode === 'tree' ? 0 : targetTop,
          });
        }
      }
    }

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => applyAutoFit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [focusVisible, layout.height, layout.rects, layout.width, mode, state.focusBranchId, state.rootId, zoomPct]);

  const canvasTestId =
    mode === 'tree'
      ? 'atlas-tree-canvas'
      : mode === 'fishbone'
      ? 'atlas-fishbone-canvas'
      : mode === 'timeline'
      ? 'atlas-timeline-canvas'
      : 'atlas-mindmap-canvas';

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
    <div
      ref={scrollRef}
      data-testid={canvasTestId}
      data-paper={skeletonTheme}
      data-canvas-mode={mode}
      style={mode === 'mindmap' ? { backgroundImage: 'none' } : undefined}
      className={`atlas-viewport flex-1 overflow-auto velum-thin-scroll relative select-none ${
        skeletonTheme === 'print'
          ? 'bg-white text-slate-900'
          : 'bg-[var(--atlas-canvas-paper,var(--velum-canvas-bg))] text-[var(--velum-ink)]'
      }`}
    >
      {/* Subtle dot-grid backdrop with zoom wrapper */}
      <div
        className="atlas-map-sheet relative mx-auto"
        style={{
          width: Math.round(layout.width * zoomScale),
          height: Math.round(layout.height * zoomScale),
        }}
      >
      <div
        className="relative origin-top-left"
        style={{
          width: layout.width,
          height: layout.height,
          transform: zoomScale === 1 ? undefined : `scale(${zoomScale})`,

        }}
      >
        {/* SUBTREE SCOPE BOUNDARIES */}
        {boundaryBoxes.map((b) => (
          <div
            key={b.id}
            style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            className="absolute z-[5] rounded-[12px] border border-dashed border-[var(--velum-border-strong)]/80 bg-[var(--velum-surface-muted)]/35 pointer-events-none"
          >
            <div className="px-3 py-1.5 text-[11px] font-medium tracking-[-0.005em] text-[var(--velum-ink-muted)] truncate">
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

            const isMainBranch = edge.parentId === state.rootId;
            const edgeStroke =
              skeletonTheme === 'print'
                ? '#334155'
                : skeletonTheme === 'rainbow'
                ? `color-mix(in srgb, ${edge.color} 86%, var(--velum-ink))`
                : mode === 'mindmap'
                ? isDark
                  ? `color-mix(in srgb, ${edge.color} 72%, #e2e8f0)`
                  : `color-mix(in srgb, ${edge.color} 68%, #475569)`
                : 'var(--atlas-line, var(--velum-border-strong))';

            return (
              <path
                key={edge.id}
                pathLength={1}
                data-branch={isMainBranch ? 'main' : 'child'}
                d={d}
                fill="none"
                stroke={edgeStroke}
                strokeLinecap="round"
                strokeWidth={
                  skeletonTheme === 'rainbow'
                    ? isMainBranch ? 2.75 : 2
                    : mode === 'mindmap'
                    ? isMainBranch ? 2.5 : 1.5
                    : 1.5
                }
                strokeOpacity={isDimmed ? 0.16 : skeletonTheme === 'rainbow' ? 0.94 : 0.88}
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
                  stroke="var(--velum-accent-brand, #3957a6)"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  strokeOpacity={0.82}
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
                <path
                  d={d}
                  fill="none"
                  stroke="var(--velum-border-strong)"
                  strokeWidth={1.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  x={sb.x + dir + (sb.side === 'left' ? -8 : 8)}
                  y={midY + 3.5}
                  textAnchor={sb.side === 'left' ? 'end' : 'start'}
                  fontSize="10.5"
                  fontWeight="500"
                  fontFamily="var(--font-sans, Inter, system-ui, sans-serif)"
                  fill="var(--velum-ink-muted)"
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
            const route = computeAtlasRelationArcPath(fromR, toR, layout.rects, layout.width);
            return (
              <g key={rel.id}>
                <path
                  d={route.d}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  strokeOpacity={0.88}
                />
                {rel.label && (() => {
                  const fullLabel = rel.label.trim();
                  const shouldWrap = route.mode === 'side-gutter' && fullLabel.length > 14;
                  const lines: string[] = [];
                  if (shouldWrap) {
                    const words = fullLabel.split(/\s+/);
                    let cur = '';
                    for (const w of words) {
                      if (!cur) cur = w;
                      else if ((cur + ' ' + w).length <= 15) cur += ' ' + w;
                      else {
                        lines.push(cur);
                        cur = w;
                      }
                    }
                    if (cur) lines.push(cur);
                    if (lines.length > 2) {
                      lines[1] = `${lines[1].slice(0, 12)}…`;
                      lines.length = 2;
                    }
                  } else {
                    lines.push(fullLabel.length > 28 ? `${fullLabel.slice(0, 26)}…` : fullLabel);
                  }
                  const maxLen = Math.max(...lines.map((l) => l.length));
                  const boxW = Math.max(88, Math.round(maxLen * 5.8 + 18));
                  const boxH = lines.length > 1 ? 30 : 20;
                  const gutterOffset = 2;
                  const labelCenterX =
                    route.mode === 'side-gutter'
                      ? route.side === 'right'
                        ? route.labelX + gutterOffset + boxW / 2
                        : route.labelX - gutterOffset - boxW / 2
                      : Math.min(
                          Math.max(route.labelX, boxW / 2 + 12),
                          Math.max(boxW / 2 + 12, layout.width - boxW / 2 - 12)
                        );
                  return (
                    <g transform={`translate(${labelCenterX}, ${route.labelY})`}>
                      <rect
                        x={-boxW / 2}
                        y={-boxH / 2}
                        width={boxW}
                        height={boxH}
                        rx={6}
                        fill="var(--velum-surface, #ffffff)"
                        stroke="var(--velum-brass, #d97706)"
                        strokeOpacity={0.55}
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={lines.length > 1 ? -2.5 : 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="500"
                        fontFamily="var(--font-sans, Inter, system-ui, sans-serif)"
                        fill="var(--velum-ink-secondary, #475569)"
                      >
                        {lines.map((ln, idx) => (
                          <tspan key={idx} x={0} dy={idx === 0 ? 0 : 12}>
                            {ln}
                          </tspan>
                        ))}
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
          const isCategoryPill = mode === 'mindmap' && node.parentId === state.rootId;
          const isOrganicLeaf = mode === 'mindmap' && !isRoot && !isCategoryPill && !node.slaMetric && !node.serviceTier;
          const safeImageUrl = getSafeNodeImageUrl(node as AtlasNode & { imageUrl?: string });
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

          const isPrint = skeletonTheme === 'print';
          const baseColor = node.isOpenRole ? '#f7f7f5' : node.color;
          const adaptive = resolveAdaptiveSurface(baseColor, isDark && !isPrint, {
            tintPct: 18,
            borderTintPct: 34,
            isEmphasized: isRoot,
          });
          const inverseRoot = isRoot && mode === 'mindmap' && !isPrint;
          const cardBg = inverseRoot
            ? 'var(--velum-ink)'
            : isOrganicLeaf && !isPrint
            ? 'transparent'
            : isPrint
            ? '#ffffff'
            : adaptive.backgroundColor;
          const cardBorderColor = inverseRoot
            ? 'var(--velum-ink)'
            : isOrganicLeaf
            ? 'transparent'
            : isPrint
            ? '#cbd5e1'
            : adaptive.borderColor;
          const priorityColor = priorityMeta
            ? isDark && !isPrint
              ? `color-mix(in srgb, ${priorityMeta.color} 72%, #f8fafc)`
              : priorityMeta.color
            : undefined;

          return (
            <div
              key={node.id}
              data-testid={`atlas-node-${node.id}`}
                role="group" tabIndex={0} aria-label={node.title}
                data-canvas-item="" data-selected={selectedNodeId === node.id} data-root={isRoot}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.click();
                }}
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.w,
                height: rect.h,
                backgroundColor: cardBg,
                borderColor: cardBorderColor,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(node.id);
              }}
              onDoubleClick={(e) => {
                if (isPresentation || !onUpdateNode) return;
                e.stopPropagation();
                onSelectNode(node.id);
                setEditingNodeId(node.id);
                setEditingTitleDraft(node.title);
              }}
              className={`absolute z-20 group flex flex-col transition-[opacity,box-shadow,border-color] duration-150 cursor-pointer ${
                isOrganicLeaf
                  ? 'px-2 py-1 justify-center rounded-[10px] hover:bg-[var(--velum-surface-muted)]/60'
                  : isCategoryPill
                  ? 'px-3.5 py-2 justify-center rounded-[16px] border shadow-[0_1px_3px_rgba(15,23,42,0.05)] hover:shadow-[0_4px_14px_-4px_rgba(15,23,42,0.12)]'
                  : isRoot
                  ? 'px-4 py-2.5 justify-center rounded-[14px] border-[1.5px] shadow-[0_6px_20px_-6px_rgba(15,23,42,0.22)]'
                  : node.isOpenRole
                  ? 'px-2.5 py-1.5 justify-between rounded-[9px] border border-dashed'
                  : 'px-2.5 py-1.5 justify-between rounded-[9px] border shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:shadow-[0_4px_12px_-3px_rgba(15,23,42,0.10)]'
              } ${
                inverseRoot ? 'text-[var(--velum-surface)]' : isPrint ? 'text-slate-900' : 'text-[var(--velum-ink)]'
              } ${
                isSelected
                  ? 'ring-2 ring-[var(--velum-selection-halo)] shadow-md z-[25]'
                  : isHighlightedByFilter
                  ? 'ring-2 ring-[var(--velum-accent-brand)]'
                  : ''
              } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
            >
              {/* Top line: omitted on calm organic mindmap leaves/pills for airy clarity */}
              {!isOrganicLeaf && !(mode === 'mindmap' && (isRoot || isCategoryPill)) && (
              <div className="flex items-center justify-between gap-1.5 text-[10.5px] font-medium leading-none shrink-0">
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: statusMeta.dotColor }}
                  />
                  {priorityMeta && (
                    <span
                      className="font-semibold tracking-[-0.01em] shrink-0"
                      style={{ color: inverseRoot ? undefined : priorityColor }}
                    >
                      {node.priority}
                    </span>
                  )}
                  {mode === 'timeline' && node.timeframe ? (
                    <span className="truncate opacity-80">{node.timeframe}</span>
                  ) : node.owner ? (
                    <span
                      title={node.owner}
                      aria-label={node.owner}
                      className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-semibold leading-none shrink-0 ${
                        inverseRoot
                          ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)]'
                          : isPrint
                          ? 'bg-slate-900/10 text-slate-800'
                          : isDark
                          ? 'bg-white/12 text-[var(--velum-ink)]'
                          : 'bg-slate-900/[0.08] text-slate-700'
                      }`}
                    >
                      {node.owner
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`shrink-0 tabular-nums text-[10.5px] font-medium ${
                    inverseRoot ? 'opacity-90' : isPrint ? 'text-slate-600' : isDark ? 'text-[var(--velum-ink-secondary)]' : 'text-slate-600'
                  }`}
                >
                  {mode === 'tree' && rollup && rollup.descendantCount > 0
                    ? `Team ${rollup.teamHeadcount}${rollup.openHiringCount > 0 ? `+${rollup.openHiringCount}` : ''}`
                    : rollup && rollup.progressPct !== null
                    ? `${rollup.progressPct}%`
                    : statusMeta.label}
                </span>
              </div>
              )}

              {/* Optional rich node image thumbnail */}
              {safeImageUrl && !isRoot && (
                <img
                  src={safeImageUrl}
                  alt={node.title}
                  className="w-full h-9 object-cover rounded-[6px] mb-1 border border-[var(--velum-border)]"
                />
              )}

              {/* Primary Title (double-click to edit inline) */}
              {editingNodeId === node.id ? (
                <input
                  type="text"
                  autoFocus
                  data-testid={`atlas-inline-edit-${node.id}`}
                  aria-label="Node title"
                  value={editingTitleDraft}
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditingTitleDraft(e.target.value)}
                  onBlur={() => {
                    const nextTitle = resolveInlineTitleCommit(editingTitleDraft, node.title);
                    if (nextTitle && onUpdateNode) {
                      onUpdateNode(node.id, { title: nextTitle });
                    }
                    setEditingNodeId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      (e.currentTarget as HTMLInputElement).blur();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setEditingNodeId(null);
                    }
                  }}
                  className="w-full px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-surface)] border border-[var(--velum-accent-brand)] text-[var(--velum-ink)] text-[12px] font-semibold focus:outline-none"
                />
              ) : isOrganicLeaf ? (
                <div
                  title={isPresentation || !onUpdateNode ? undefined : 'Double-click to rename'}
                  className="flex items-center gap-2 min-w-0"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: isPrint
                        ? '#334155'
                        : `color-mix(in srgb, ${node.color} 78%, var(--velum-ink))`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-[12.5px] font-medium leading-[1.2] line-clamp-2 text-left text-[var(--velum-ink)]">
                    {node.title}
                  </span>
                </div>
              ) : (
                <div
                  title={isPresentation || !onUpdateNode ? undefined : 'Double-click to rename'}
                  className={`${
                    isRoot
                      ? 'text-[14.5px] font-semibold tracking-[-0.02em] text-center'
                      : isCategoryPill
                      ? 'text-[13px] font-semibold tracking-[-0.015em] flex items-center gap-1.5'
                      : 'text-[12.5px] font-semibold tracking-[-0.01em]'
                  } leading-[1.2] line-clamp-2 text-left`}
                >
                  {isCategoryPill && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor:
                          statusMeta.dotColor === '#000000'
                            ? 'var(--velum-ink)'
                            : statusMeta.dotColor,
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{node.title}</span>
                </div>
              )}

              {/* Optional SRE / SLA Micro-Strip or Roll-up checklist bar (hidden on calm organic map nodes) */}
              {mode !== 'mindmap' && ((node.slaMetric || node.serviceTier) ? (
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-medium pt-0.5">
                  {node.serviceTier && (
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] font-semibold whitespace-nowrap shrink-0 ${
                        isDark && !isPrint ? 'bg-white/10 text-[var(--velum-ink)]' : 'bg-slate-900/[0.07] text-slate-700'
                      }`}
                    >
                      {node.serviceTier}
                    </span>
                  )}
                  {node.slaMetric && (
                    <span
                      className={`px-1.5 py-0.5 rounded-[4px] truncate font-semibold tabular-nums ${
                        node.healthStatus === 'outage' ||
                        isSlaMetricBreached(node.slaMetric, node.healthStatus, node.slaBreached)
                          ? 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
                          : 'bg-[var(--velum-pine-soft)] text-[var(--velum-pine)]'
                      }`}
                    >
                      {node.slaMetric}
                    </span>
                  )}
                </div>
              ) : (
                rollup &&
                rollup.progressPct !== null && (
                  <div
                    className={`w-full h-[3px] rounded-full overflow-hidden ${
                      isDark && !isPrint ? 'bg-white/10' : 'bg-slate-900/10'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${rollup.progressPct}%`,
                        backgroundColor: isPrint ? '#334155' : statusMeta.dotColor,
                      }}
                    />
                  </div>
                )
              ))}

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
                  } min-w-[20px] h-[20px] px-1 rounded-full bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-border-strong)] hover:border-[var(--velum-accent-brand)] text-[10.5px] font-semibold tabular-nums flex items-center justify-center shadow-xs cursor-pointer transition-colors`}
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
                  className={`absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-2 border-[var(--velum-surface)] flex items-center justify-center shadow-sm cursor-pointer transition-opacity ${
                    isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <Plus size={11} strokeWidth={2.25} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      </div>

      {/* FLOATING PARKING LOT PANEL (WHEN FLOATING TOPICS EXIST) */}
      {!isPresentation && floatingNodes.length > 0 && (
        <div
          data-testid="atlas-floating-dock"
          className="sticky top-14 left-3 w-fit max-w-md z-30 ml-3 mt-3 p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-elevated)] text-[var(--velum-ink)] shadow-[var(--shadow-l2)] space-y-1.5"
        >
          <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
            Parking lot topics ({floatingNodes.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {floatingNodes.map((fn) => (
              <div
                key={fn.id}
                onClick={() => onSelectNode(fn.id)}
                className={`px-2.5 py-1.5 rounded-[7px] border text-[11.5px] flex items-center gap-2 cursor-pointer transition-colors ${
                  selectedNodeId === fn.id
                    ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-brass-soft)] text-[var(--velum-ink)]'
                    : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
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
                  className="text-[11px] font-medium underline cursor-pointer"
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
          className="sticky top-14 left-1/2 -translate-x-1/2 w-fit z-30 mx-auto px-4 py-2.5 rounded-[8px] border border-[var(--velum-danger)]/35 bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] shadow-[var(--shadow-l2)] flex items-center gap-3 text-[12px]"
        >
          <span>
            No branches or services match &ldquo;{state.searchQuery || `#${state.tagFilter}`}&rdquo;.
          </span>
          {onClearFilters && (
            <button
              type="button"
              data-testid="atlas-spatial-clear-filter-btn"
              onClick={onClearFilters}
              className="calque-btn-secondary !h-6 !px-2.5 !text-[11px]"
            >
              Clear Filter
            </button>
          )}
        </div>
      )}
    </div>

      {/* BOTTOM CENTERED FLOATING PILL (+ Branch | Child | Note | Link) + BOTTOM-RIGHT ZOOM PILL */}
      {!isPresentation && (
        <>
          {!hideBottomPill && (
            <div
              role="toolbar"
              aria-label="Atlas map quick actions"
              data-testid="atlas-bottom-pill"
              className="atlas-bottom-pill"
            >
              <button
                type="button"
                data-testid="atlas-pill-branch-btn"
                data-primary="true"
                onClick={() => (onAddBranch ? onAddBranch() : onAddChild(state.rootId))}
                className="atlas-bottom-pill-btn"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Branch</span>
              </button>
              <button
                type="button"
                data-testid="atlas-pill-child-btn"
                onClick={() => onAddChild(selectedNodeId || state.rootId)}
                className="atlas-bottom-pill-btn"
              >
                <Plus size={13} aria-hidden="true" />
                <span>Child</span>
              </button>
              <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" aria-hidden="true" />
              <button
                type="button"
                data-testid="atlas-pill-note-btn"
                onClick={() => {
                  if (onOpenNote) onOpenNote();
                  else onSelectNode(selectedNodeId || state.rootId);
                }}
                className="atlas-bottom-pill-btn"
              >
                <StickyNote size={13} aria-hidden="true" />
                <span>Note</span>
              </button>
              <button
                type="button"
                data-testid="atlas-pill-link-btn"
                onClick={() => {
                  if (onOpenLink) onOpenLink();
                  else onSelectNode(selectedNodeId || state.rootId);
                }}
                className="atlas-bottom-pill-btn"
              >
                <Link2 size={13} aria-hidden="true" />
                <span>Link</span>
              </button>
              {(state.relations || []).length > 0 && onDeleteRelation && (
                <button
                  type="button"
                  onClick={() => onDeleteRelation(state.relations![state.relations!.length - 1].id)}
                  title="Remove last cross-branch arc"
                  className="atlas-bottom-pill-btn hidden sm:inline-flex text-[var(--velum-ink-muted)] tabular-nums"
                >
                  Clear arc ({state.relations!.length})
                </button>
              )}
              <button
                type="button"
                data-testid="atlas-add-floating-btn"
                onClick={onAddFloatingTopic}
                className="atlas-bottom-pill-btn hidden md:inline-flex"
                title="Add unattached Parking Lot idea"
              >
                <span>Parking lot</span>
              </button>
            </div>
          )}

          <div
            data-testid="atlas-spatial-zoom-controls"
            className="atlas-zoom-pill text-[11.5px] font-medium tabular-nums text-[var(--velum-ink)]"
          >
            <button
              type="button"
              data-testid="atlas-spatial-zoom-out"
              onClick={() => {
                hasManualZoomRef.current = true;
                setZoomPct((z) => Math.max(48, z - 10));
              }}
              aria-label="Zoom out"
              disabled={zoomPct <= 48}
              className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors disabled:opacity-35"
            >
              <Minus size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="atlas-spatial-zoom-reset"
              onClick={() => {
                hasManualZoomRef.current = true;
                setZoomPct(100);
              }}
              title="Reset zoom to 100%"
              className="h-7 px-1.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer min-w-[42px] text-[var(--velum-ink)]"
            >
              {zoomPct}%
            </button>
            <button
              type="button"
              data-testid="atlas-spatial-zoom-in"
              onClick={() => {
                hasManualZoomRef.current = true;
                setZoomPct((z) => Math.min(160, z + 10));
              }}
              aria-label="Zoom in"
              disabled={zoomPct >= 160}
              className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors disabled:opacity-35"
            >
              <Plus size={13} aria-hidden="true" />
            </button>
            <span className="w-[1px] h-3.5 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
            <button
              type="button"
              data-testid="atlas-spatial-zoom-fit"
              onClick={() => {
                hasManualZoomRef.current = false;
                const el = scrollRef.current;
                if (!el) return;
                const fit = Math.min(
                  100,
                  Math.max(
                    48,
                    Math.floor(Math.min((el.clientWidth - 64) / layout.width, (el.clientHeight - 140) / layout.height) * 100)
                  )
                );
                setZoomPct(fit);
                requestAnimationFrame(() => {
                  el.scrollTo({
                    left: Math.max(0, Math.round((el.scrollWidth - el.clientWidth) / 2)),
                    top: Math.max(0, Math.round((el.scrollHeight - el.clientHeight) / 2)),
                  });
                });
              }}
              className="h-7 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors"
            >
              Fit
            </button>
          </div>
        </>
      )}
    </div>
  );
}
