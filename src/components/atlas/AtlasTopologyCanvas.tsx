import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtlasCloudProvider,
  AtlasNode,
  AtlasServiceHealth,
  AtlasState,
  computeTopologyLayout,
  getMatchingFilterNodeIds,
  inferNodeCloudProvider,
  isSlaMetricBreached,
  simulateBlastRadius,
  traceServiceDependencies,
} from '../../utils/atlasEngine';
import { IconPlus } from '../icons/VelumIcons';

interface AtlasTopologyCanvasProps {
  state: AtlasState;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<AtlasNode>) => void;
  onUpdateAtlasState: (patch: Partial<AtlasState>) => void;
  onAddService: (parentId: string) => void;
  onLoadTopologyTemplate: () => void;
  onClearFilters: () => void;
}

const CLOUD_META: Record<AtlasCloudProvider, { label: string; badgeClass: string }> = {
  aws: {
    label: 'AWS',
    badgeClass: 'bg-[#fff7ed] text-[#9a3412] border-[#fdba74]',
  },
  gcp: {
    label: 'GCP',
    badgeClass: 'bg-[#eff6ff] text-[#1d4ed8] border-[#93c5fd]',
  },
  'on-prem': {
    label: 'On-Premises',
    badgeClass: 'bg-[#f4f4f5] text-[#3f3f46] border-[#d4d4d8]',
  },
};

export function AtlasTopologyCanvas({
  state,
  selectedNodeId,
  onSelectNode,
  onUpdateNode,
  onUpdateAtlasState,
  onAddService,
  onLoadTopologyTemplate,
  onClearFilters,
}: AtlasTopologyCanvasProps) {
  const layout = useMemo(() => computeTopologyLayout(state), [state]);
  const filterMatched = useMemo(() => getMatchingFilterNodeIds(state), [state]);

  const [draggingZone, setDraggingZone] = useState<{
    label: string;
    startX: number;
    startY: number;
    origDx: number;
    origDy: number;
  } | null>(null);
  const [liveDragOffset, setLiveDragOffset] = useState<{ label: string; dx: number; dy: number } | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const cloudFilter = state.cloudFilter || 'all';
  const traceId = state.traceServiceId || null;
  const blastSourceId = state.blastSourceId || null;

  const traceResult = useMemo(
    () => (traceId ? traceServiceDependencies(state, traceId) : null),
    [state, traceId]
  );

  // Also trigger automatic blast radius if any node explicitly has outage status when no manual blastSourceId is chosen
  const explicitOutageNode = useMemo(
    () => state.nodes.find((n) => !n.floating && n.healthStatus === 'outage') || null,
    [state.nodes]
  );
  const [blastDismissed, setBlastDismissed] = useState(false);
  useEffect(() => {
    setBlastDismissed(false);
  }, [blastSourceId, explicitOutageNode?.id]);
  const effectiveBlastId = blastSourceId || (!blastDismissed ? explicitOutageNode?.id : null) || null;

  const blastResult = useMemo(
    () => (effectiveBlastId ? simulateBlastRadius(state, effectiveBlastId) : null),
    [effectiveBlastId, state]
  );

  const nodeMap = useMemo(() => new Map(state.nodes.map((n) => [n.id, n])), [state.nodes]);

  const effectiveRects = useMemo(() => {
    const zoneByNode = new Map<string, string>();
    for (const z of layout.vpcZones) {
      for (const nid of z.nodeIds) zoneByNode.set(nid, z.label);
    }
    return layout.rects.map((r) => {
      const zLabel = zoneByNode.get(r.nodeId);
      if (liveDragOffset && zLabel === liveDragOffset.label) {
        const existing = state.vpcOffsets?.[zLabel] || { dx: 0, dy: 0 };
        return {
          ...r,
          x: r.x + (liveDragOffset.dx - existing.dx),
          y: r.y + (liveDragOffset.dy - existing.dy),
        };
      }
      return r;
    });
  }, [layout.rects, layout.vpcZones, liveDragOffset, state.vpcOffsets]);

  const effectiveZones = useMemo(() => {
    return layout.vpcZones.map((z) => {
      if (liveDragOffset && z.label === liveDragOffset.label) {
        const existing = state.vpcOffsets?.[z.label] || { dx: 0, dy: 0 };
        return {
          ...z,
          x: Math.max(16, z.x + (liveDragOffset.dx - existing.dx)),
          y: Math.max(16, z.y + (liveDragOffset.dy - existing.dy)),
        };
      }
      return z;
    });
  }, [layout.vpcZones, liveDragOffset, state.vpcOffsets]);

  const rectMap = useMemo(
    () => new Map(effectiveRects.map((r) => [r.nodeId, r])),
    [effectiveRects]
  );

  const hasServiceCatalogData = useMemo(
    () =>
      state.nodes.some(
        (n) => Boolean(n.serviceTier || n.language || n.slaMetric || n.vpcBoundary)
      ),
    [state.nodes]
  );

  const cloudCounts = useMemo(() => {
    const counts = { all: 0, aws: 0, gcp: 0, 'on-prem': 0 };
    for (const n of state.nodes) {
      if (n.floating) continue;
      counts.all += 1;
      counts[inferNodeCloudProvider(n)] += 1;
    }
    return counts;
  }, [state.nodes]);

  const handleZonePointerDown = (label: string, e: React.PointerEvent) => {
    e.stopPropagation();
    const existing = state.vpcOffsets?.[label] || { dx: 0, dy: 0 };
    setDraggingZone({
      label,
      startX: e.clientX,
      startY: e.clientY,
      origDx: existing.dx,
      origDy: existing.dy,
    });
    setLiveDragOffset({ label, dx: existing.dx, dy: existing.dy });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingZone) return;
    const dx = Math.round(draggingZone.origDx + (e.clientX - draggingZone.startX));
    const dy = Math.round(draggingZone.origDy + (e.clientY - draggingZone.startY));
    setLiveDragOffset({ label: draggingZone.label, dx, dy });
  };

  const handlePointerUp = () => {
    if (!draggingZone || !liveDragOffset) {
      setDraggingZone(null);
      setLiveDragOffset(null);
      return;
    }
    onUpdateAtlasState({
      vpcOffsets: {
        ...(state.vpcOffsets || {}),
        [draggingZone.label]: { dx: liveDragOffset.dx, dy: liveDragOffset.dy },
      },
    });
    setDraggingZone(null);
    setLiveDragOffset(null);
  };

  const activeBlastNode = effectiveBlastId ? nodeMap.get(effectiveBlastId) : null;
  const activeTraceNode = traceId ? nodeMap.get(traceId) : null;
  const hasAnyVpcOffsets = Object.values(state.vpcOffsets || {}).some(
    (v) => v && (v.dx !== 0 || v.dy !== 0)
  );

  return (
    <div
      ref={containerRef}
      data-testid="atlas-topology-canvas"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#f5f5f5] relative overflow-hidden"
    >
      {/* SRE TOPOLOGY CONTROL STRIP */}
      <div className="shrink-0 px-4 py-2 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5]/80 dark:bg-[#141416] flex flex-wrap items-center justify-between gap-2 z-30">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Multi-Cloud Tag Switcher */}
          <div
            role="group"
            aria-label="Multi-cloud filter"
            className="inline-flex items-center p-0.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f]"
          >
            {(
              [
                ['all', `All (${cloudCounts.all})`],
                ['aws', `AWS (${cloudCounts.aws})`],
                ['gcp', `GCP (${cloudCounts.gcp})`],
                ['on-prem', `On-Prem (${cloudCounts['on-prem']})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={`atlas-cloud-filter-${key}`}
                onClick={() => onUpdateAtlasState({ cloudFilter: key })}
                className={`h-6 px-2.5 rounded-[6px] font-mono text-[10.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  cloudFilter === key
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                    : 'text-[#000000] dark:text-[#f5f5f5] opacity-75 hover:opacity-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Dependency Trace Toggle */}
          <button
            type="button"
            data-testid="atlas-trace-toggle-btn"
            onClick={() => {
              const target = traceId ? null : selectedNodeId || state.rootId;
              onUpdateAtlasState({ traceServiceId: target, blastSourceId: null });
            }}
            className={`h-7 px-2.5 rounded-[7px] border font-mono text-[10.5px] font-medium whitespace-nowrap cursor-pointer ${
              traceId
                ? 'bg-[#2563eb] text-[#ffffff] border-[#2563eb]'
                : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff]'
            }`}
          >
            {traceId
              ? `Tracing: ${activeTraceNode?.title.slice(0, 18) || 'Service'} ×`
              : 'Trace Dependencies'}
          </button>

          {/* Blast Radius Simulator Toggle */}
          <button
            type="button"
            data-testid="atlas-blast-toggle-btn"
            onClick={() => {
              if (blastSourceId) {
                onUpdateAtlasState({ blastSourceId: null });
              } else {
                const candidate =
                  (selectedNodeId && selectedNodeId !== state.rootId ? selectedNodeId : null) ||
                  state.nodes.find((n) => /redis|postgres|db|cache/i.test(n.title))?.id ||
                  state.nodes[state.nodes.length - 1]?.id ||
                  state.rootId;
                onUpdateAtlasState({ blastSourceId: candidate, traceServiceId: null });
              }
            }}
            className={`h-7 px-2.5 rounded-[7px] border font-mono text-[10.5px] font-medium whitespace-nowrap cursor-pointer ${
              blastSourceId
                ? 'bg-[#dc2626] text-[#ffffff] border-[#dc2626]'
                : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#dc2626]'
            }`}
          >
            {blastSourceId
              ? `Stop Outage Sim (${blastResult?.impactedIds.size || 0} impacted)`
              : 'Simulate Blast Radius'}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {!hasServiceCatalogData && (
            <button
              type="button"
              data-testid="atlas-load-topology-starter"
              onClick={onLoadTopologyTemplate}
              className="h-7 px-2.5 rounded-[7px] border border-[#2563eb]/40 bg-[#eff6ff] text-[#1d4ed8] font-mono text-[10.5px] font-semibold cursor-pointer whitespace-nowrap"
            >
              Load SRE Starter Catalog
            </button>
          )}
          {hasAnyVpcOffsets && (
            <button
              type="button"
              data-testid="atlas-reset-vpc-btn"
              onClick={() => onUpdateAtlasState({ vpcOffsets: {} })}
              className="h-7 px-2.5 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] font-mono text-[10.5px] cursor-pointer whitespace-nowrap"
            >
              Reset VPC Layout
            </button>
          )}
          <button
            type="button"
            data-testid="atlas-topology-add-service"
            onClick={() => onAddService(selectedNodeId || state.rootId)}
            className="h-7 px-2.5 rounded-[7px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <IconPlus size={11} />
            <span>Add Service</span>
          </button>
        </div>
      </div>

      {/* ACTIVE SIMULATION OR TRACE BANNER */}
      {(blastResult || traceResult) && (
        <div
          data-testid={blastResult ? 'atlas-blast-banner' : 'atlas-trace-banner'}
          className={`shrink-0 px-4 py-2 border-b text-[12px] flex flex-wrap items-center justify-between gap-2 ${
            blastResult
              ? 'bg-[#fef2f2] dark:bg-[#3f1515] border-[#fecaca] dark:border-[#7f1d1d] text-[#991b1b] dark:text-[#fecaca]'
              : 'bg-[#eff6ff] dark:bg-[#172554] border-[#bfdbfe] dark:border-[#1e3a8a] text-[#1e40af] dark:text-[#bfdbfe]'
          }`}
        >
          {blastResult ? (
            <span>
              <strong>Failure Blast Radius</strong> from{' '}
              <strong>{activeBlastNode?.title || 'Service'}</strong>:{' '}
              {blastResult.impactedIds.size} services impacted ·{' '}
              {blastResult.impactedTier1Count} Tier-1 critical ·{' '}
              {blastResult.impactedSlaCount} SLAs at risk
            </span>
          ) : (
            <span>
              <strong>Dependency Trace</strong> for{' '}
              <strong>{activeTraceNode?.title || 'Service'}</strong>:{' '}
              {traceResult?.upstreamIds.size || 0} upstream callers ·{' '}
              {traceResult?.downstreamIds.size || 0} downstream dependencies
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setBlastDismissed(true);
              onUpdateAtlasState({
                blastSourceId: null,
                traceServiceId: null,
              });
            }}
            className="font-mono text-[11px] underline cursor-pointer shrink-0"
          >
            Clear Spotlight
          </button>
        </div>
      )}

      {/* 0-MATCH SEARCH EMPTY STATE */}
      {filterMatched && filterMatched.size === 0 && (
        <div
          data-testid="atlas-search-empty-state"
          className="shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-[10px] border border-[#d97706]/40 bg-[#fffbeb] dark:bg-[#29200d] text-[#92400e] dark:text-[#fcd34d] flex items-center justify-between gap-3 text-[12px]"
        >
          <span>
            <strong>0 matches</strong> found for{' '}
            {state.searchQuery.trim() ? `"${state.searchQuery.trim()}"` : 'active filter'}.
          </span>
          <button
            type="button"
            onClick={onClearFilters}
            className="h-7 px-2.5 rounded-[6px] border border-current font-mono text-[11px] font-semibold cursor-pointer"
          >
            Clear Filter
          </button>
        </div>
      )}

      {/* SCROLLABLE VPC & SERVICE TOPOLOGY STAGE */}
      <div className="flex-1 overflow-auto relative select-none">
        <div
          className="relative mx-auto"
          style={{
            width: layout.width,
            height: layout.height,
            backgroundImage: 'radial-gradient(rgba(115,115,115,0.22) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          {/* MOVABLE VPC NETWORK BOUNDARIES */}
          {effectiveZones.map((zone) => {
            const cMeta = CLOUD_META[zone.cloudProvider];
            const zoneDimmed = cloudFilter !== 'all' && zone.cloudProvider !== cloudFilter;
            return (
              <div
                key={zone.id}
                data-testid={`atlas-vpc-zone-${zone.id}`}
                style={{ left: zone.x, top: zone.y, width: zone.w, height: zone.h }}
                className={`absolute z-[5] rounded-[14px] border-2 border-dashed border-[#000000]/25 dark:border-[#ffffff]/25 bg-[#f7f7f5]/55 dark:bg-[#141416]/65 transition-opacity ${
                  zoneDimmed ? 'opacity-30' : 'opacity-100'
                }`}
              >
                <div
                  onPointerDown={(e) => handleZonePointerDown(zone.label, e)}
                  data-testid={`atlas-vpc-drag-${zone.id}`}
                  title="Drag VPC boundary header to reposition network zone"
                  className="px-3 py-1.5 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing border-b border-dashed border-[#000000]/15 dark:border-[#ffffff]/15"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] font-bold truncate">
                      VPC · {zone.label}
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded-[5px] border font-mono text-[9px] font-semibold shrink-0 ${cMeta.badgeClass}`}
                  >
                    {cMeta.label}
                  </span>
                </div>
              </div>
            );
          })}

          {/* SERVICE CALL & RELATION EDGES SVG */}
          <svg
            width={layout.width}
            height={layout.height}
            className="absolute inset-0 pointer-events-none z-10 overflow-visible"
            aria-hidden="true"
          >
            {layout.edges.map((edge) => {
              const p = rectMap.get(edge.parentId);
              const c = rectMap.get(edge.childId);
              if (!p || !c) return null;

              const x1 = p.x + p.w / 2;
              const y1 = p.y + p.h;
              const x2 = c.x + c.w / 2;
              const y2 = c.y;
              const midY = (y1 + y2) / 2;
              const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

              const isBlastEdge =
                blastResult &&
                blastResult.impactedIds.has(edge.parentId) &&
                blastResult.impactedIds.has(edge.childId);
              const isTraceEdge =
                traceResult &&
                traceResult.connectedIds.has(edge.parentId) &&
                traceResult.connectedIds.has(edge.childId);

              const stroke = isBlastEdge
                ? '#dc2626'
                : isTraceEdge
                ? '#2563eb'
                : '#737373';
              const dimmed =
                (blastResult && !isBlastEdge) || (traceResult && !isTraceEdge);

              return (
                <path
                  key={edge.id}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isBlastEdge || isTraceEdge ? 2.5 : 1.75}
                  strokeOpacity={dimmed ? 0.16 : 0.8}
                />
              );
            })}

            {(state.relations || []).map((rel) => {
              const fromR = rectMap.get(rel.fromId);
              const toR = rectMap.get(rel.toId);
              if (!fromR || !toR) return null;
              const x1 = fromR.x + fromR.w;
              const y1 = fromR.y + fromR.h / 2;
              const x2 = toR.x;
              const y2 = toR.y + toR.h / 2;
              const cx = (x1 + x2) / 2;
              const cy = Math.min(y1, y2) - 28;
              const isBlastEdge =
                blastResult &&
                blastResult.impactedIds.has(rel.fromId) &&
                blastResult.impactedIds.has(rel.toId);
              const isTraceEdge =
                traceResult &&
                traceResult.connectedIds.has(rel.fromId) &&
                traceResult.connectedIds.has(rel.toId);

              return (
                <g key={rel.id}>
                  <path
                    d={`M ${x1} ${y1} Q ${cx} ${cy}, ${x2} ${y2}`}
                    fill="none"
                    stroke={isBlastEdge ? '#dc2626' : isTraceEdge ? '#2563eb' : '#d97706'}
                    strokeWidth={isBlastEdge || isTraceEdge ? 2.25 : 1.5}
                    strokeDasharray="5 4"
                    strokeOpacity={
                      (blastResult && !isBlastEdge) || (traceResult && !isTraceEdge) ? 0.18 : 0.85
                    }
                  />
                </g>
              );
            })}
          </svg>

          {/* MICROSERVICE CATALOG CARDS */}
          {effectiveRects.map((rect) => {
            const node = nodeMap.get(rect.nodeId);
            if (!node) return null;

            const cloud = inferNodeCloudProvider(node);
            const cMeta = CLOUD_META[cloud];
            const tier = node.serviceTier || (rect.depth === 0 ? 'Tier-1' : 'Tier-2');
            const language = node.language || 'Service';
            const isBlastImpacted = Boolean(blastResult?.impactedIds.has(node.id));
            const isBlastSource = blastResult?.sourceId === node.id;
            const effectiveHealth: AtlasServiceHealth = isBlastSource
              ? 'outage'
              : isBlastImpacted && (node.healthStatus || 'healthy') === 'healthy'
              ? 'degraded'
              : node.healthStatus || 'healthy';

            const slaBreached = isSlaMetricBreached(
              node.slaMetric,
              effectiveHealth,
              node.slaBreached
            );

            const isSelected = selectedNodeId === node.id;
            const isCloudHidden = cloudFilter !== 'all' && cloud !== cloudFilter;
            const isFilterDimmed = Boolean(filterMatched && !filterMatched.has(node.id));
            const isTraceDimmed = Boolean(traceResult && !traceResult.connectedIds.has(node.id));
            const isBlastDimmed = Boolean(blastResult && !isBlastImpacted);
            const dimmed = isCloudHidden || isFilterDimmed || isTraceDimmed || isBlastDimmed;

            const healthBorderClass =
              effectiveHealth === 'outage'
                ? 'border-2 border-[#dc2626] ring-4 ring-[#dc2626]/30 shadow-[0_0_20px_rgba(220,38,38,0.35)]'
                : effectiveHealth === 'degraded'
                ? 'border-2 border-[#d97706] ring-3 ring-[#d97706]/25 shadow-[0_0_14px_rgba(217,119,6,0.25)]'
                : 'border border-[#000000]/25 shadow-xs';

            const healthDotColor =
              effectiveHealth === 'outage'
                ? '#dc2626'
                : effectiveHealth === 'degraded'
                ? '#d97706'
                : '#10b981';

            return (
              <div
                key={node.id}
                data-testid={`atlas-topo-node-${node.id}`}
                data-health={effectiveHealth}
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.w,
                  height: rect.h,
                  backgroundColor: node.color || '#ffffff',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode(node.id);
                }}
                className={`absolute z-20 rounded-[12px] px-3 py-2 flex flex-col justify-between text-[#000000] transition-all cursor-pointer ${healthBorderClass} ${
                  isSelected ? 'ring-2 ring-[#000000] dark:ring-[#ffffff] z-[25]' : ''
                } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
              >
                {/* Telemetry Health Aura Pulse Ring for Outage/Degraded */}
                {effectiveHealth !== 'healthy' && (
                  <span
                    aria-hidden="true"
                    data-testid={`atlas-health-aura-${node.id}`}
                    className={`pointer-events-none absolute -inset-1 rounded-[14px] border-2 animate-pulse ${
                      effectiveHealth === 'outage'
                        ? 'border-[#dc2626]/70'
                        : 'border-[#d97706]/60'
                    }`}
                  />
                )}

                {/* Row 1: Tier + Language + Health Aura Status + Cloud */}
                <div className="flex items-center justify-between gap-1 font-mono text-[9.5px]">
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: healthDotColor }}
                      title={`Health: ${effectiveHealth}`}
                    />
                    <span className="px-1 py-0.2 rounded bg-[#000000]/10 font-bold shrink-0">
                      {tier}
                    </span>
                    <span className="font-semibold truncate opacity-85">{language}</span>
                  </div>
                  <span
                    className={`px-1 rounded-[4px] border text-[8.5px] font-semibold shrink-0 ${cMeta.badgeClass}`}
                  >
                    {cloud === 'on-prem' ? 'On-Prem' : cMeta.label}
                  </span>
                </div>

                {/* Row 2: Service Name + Team */}
                <div className="min-w-0">
                  <div className="text-[12px] font-bold leading-tight truncate">{node.title}</div>
                  <div className="font-mono text-[9.5px] opacity-75 truncate mt-0.5">
                    {node.owner}
                    {node.onCall ? ` · ${node.onCall}` : ''}
                  </div>
                </div>

                {/* Row 3: Attachable SLA Metric Pill + Quick Trace/Blast */}
                <div className="flex items-center justify-between gap-1.5">
                  {node.slaMetric ? (
                    <button
                      type="button"
                      data-testid={`atlas-sla-pill-${node.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(node.id);
                      }}
                      title="Inspect or edit SLA metric in sidecar"
                      className={`px-2 py-0.5 rounded-full border font-mono text-[9.5px] font-bold flex items-center gap-1.5 truncate cursor-pointer ${
                        slaBreached
                          ? 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                          : 'bg-[#ecfdf5] border-[#059669] text-[#065f46]'
                      }`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: slaBreached ? '#ef4444' : '#10b981' }}
                      />
                      <span className="truncate">{node.slaMetric}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`atlas-attach-sla-${node.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateNode(node.id, {
                          slaMetric: 'p99: 42ms · 99.99%',
                          serviceTier: node.serviceTier || 'Tier-1',
                        });
                        onSelectNode(node.id);
                      }}
                      className="px-2 py-0.5 rounded-full border border-dashed border-[#000000]/35 bg-[#ffffff]/70 hover:bg-[#ffffff] font-mono text-[9.5px] font-medium cursor-pointer"
                    >
                      + Attach SLA
                    </button>
                  )}

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Trace upstream & downstream dependencies"
                      data-testid={`atlas-topo-trace-${node.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateAtlasState({
                          traceServiceId: traceId === node.id ? null : node.id,
                          blastSourceId: null,
                        });
                      }}
                      className={`h-5 px-1.5 rounded font-mono text-[9px] font-semibold cursor-pointer ${
                        traceId === node.id
                          ? 'bg-[#2563eb] text-[#ffffff]'
                          : 'bg-[#ffffff]/80 hover:bg-[#ffffff] border border-[#000000]/20'
                      }`}
                    >
                      Trace
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
