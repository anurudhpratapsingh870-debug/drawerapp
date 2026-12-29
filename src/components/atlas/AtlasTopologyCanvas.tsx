import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ATLAS_STATUS_META,
  AtlasCloudProvider,
  AtlasNode,
  AtlasNodeStatus,
  AtlasPacketFlowStory,
  AtlasServiceHealth,
  AtlasState,
  computeAtlasRelationArcPath,
  computeServiceReadinessScore,
  computeTeamCatalogRollups,
  computeTopologyLayout,
  detectCircularDependencies,
  evaluateNodeSlaBreach,
  getMatchingFilterNodeIds,
  inferNodeCloudProvider,
  isDarkHexColor,
  sanitizeSafeHttpUrl,
  simulateBlastRadius,
  traceServiceDependencies,
} from '../../utils/atlasEngine';
import { Minus, Plus } from 'lucide-react';
import { IconPlus } from '../icons/VelumIcons';
import { Select } from '../ui';
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme';
import { resolveAdaptiveSurface } from '../../utils/adaptiveCardColor';
import { hasExplicitCloudProviders, isCloudInfrastructureBoard } from './atlasUiUtils';

interface AtlasTopologyCanvasProps {
  state: AtlasState;
  selectedNodeId: string | null;
  focusMatchTick?: number;
  onSelectNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<AtlasNode>) => void;
  onDeleteNode?: (nodeId: string) => void;
  onUpdateAtlasState: (patch: Partial<AtlasState>) => void;
  onAddService: (parentId: string) => void;
  onLoadTopologyTemplate: () => void;
  onClearFilters: () => void;
  onNotify?: (msg: string) => void;
  onCreateIncidentPack?: () => void;
}

const CLOUD_META: Record<AtlasCloudProvider, { label: string; badgeClass: string }> = {
  aws: {
    label: 'AWS',
    badgeClass: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/35',
  },
  gcp: {
    label: 'GCP',
    badgeClass: 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/35',
  },
  'on-prem': {
    label: 'On-Premises',
    badgeClass: 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] border-[var(--velum-border-strong)]',
  },
};

export function AtlasTopologyCanvas({
  state,
  selectedNodeId,
  focusMatchTick = 0,
  onSelectNode,
  onUpdateNode,
  onDeleteNode,
  onUpdateAtlasState,
  onAddService,
  onLoadTopologyTemplate,
  onClearFilters,
  onNotify,
  onCreateIncidentPack,
}: AtlasTopologyCanvasProps) {
  const isDark = useIsDarkTheme();
  const layout = useMemo(() => computeTopologyLayout(state), [state]);
  const filterMatched = useMemo(() => getMatchingFilterNodeIds(state), [state]);
  const cycleInfo = useMemo(() => detectCircularDependencies(state), [state]);
  const teamRollups = useMemo(() => computeTeamCatalogRollups(state), [state]);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const [flashNodeId, setFlashNodeId] = useState<string | null>(null);

  const [contextMenu, setContextMenu] = useState<{
    nodeId: string;
    x: number;
    y: number;
  } | null>(null);

  // Packet Flow Story playback & authoring
  const packetStories = useMemo(() => state.packetStories || [], [state.packetStories]);
  const activeStory = useMemo(
    () => packetStories.find((s) => s.id === state.activeStoryId) || null,
    [packetStories, state.activeStoryId]
  );
  const [storyStepIdx, setStoryStepIdx] = useState(0);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const [storyDraftOpen, setStoryDraftOpen] = useState(false);
  const [newStoryName, setNewStoryName] = useState('');
  const [newStoryNodeIds, setNewStoryNodeIds] = useState<string[]>([]);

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
  const stageRef = useRef<HTMLDivElement | null>(null);

  const cloudFilter = state.cloudFilter || 'all';
  const tierFilter = state.tierFilter || 'all';
  const envFilter = state.environmentFilter || 'prod';
  const traceId = state.traceServiceId || null;
  const blastSourceId = state.blastSourceId || null;

  const traceResult = useMemo(
    () => (traceId ? traceServiceDependencies(state, traceId) : null),
    [state, traceId]
  );

  // Automatic blast radius if any node explicitly has outage status when no manual blastSourceId is chosen
  const explicitOutageNode = useMemo(
    () => state.nodes.find((n) => !n.floating && n.healthStatus === 'outage') || null,
    [state.nodes]
  );
  const [blastDismissed, setBlastDismissed] = useState(false);
  const [starterDismissed, setStarterDismissed] = useState(false);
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

  const hasManualZoomRef = useRef(false);
  const lastAutoFitRef = useRef<{ layoutW: number; stageW: number } | null>(null);

  const handleFitView = useCallback(() => {
    hasManualZoomRef.current = false;
    const stageEl = stageRef.current;
    if (!stageEl) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const stageW = stageEl.clientWidth;
    const availW = Math.max(240, stageW - 32);
    const availH = Math.max(240, stageEl.clientHeight - 32);
    const fitScale = Math.min(1, availW / Math.max(1, layout.width), availH / Math.max(1, layout.height));
    setZoom(Number(Math.max(0.25, Math.floor(fitScale * 100) / 100).toFixed(2)));
    setPan({ x: 0, y: 0 });
    lastAutoFitRef.current = { layoutW: layout.width, stageW };
  }, [layout.height, layout.width]);

  // Auto-fit wide topologies on mount, board switch, and stage resize (e.g. 1440px -> 390px)
  // so cards & action buttons stay within the viewport cleanly when not manually zoomed.
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const runAutoFit = () => {
      if (hasManualZoomRef.current) return;
      const stageW = stageEl.clientWidth;
      if (stageW <= 0) return;
      const prev = lastAutoFitRef.current;
      if (prev && prev.layoutW === layout.width && prev.stageW === stageW) return;
      const availW = Math.max(240, stageW - 32);
      if (stageW <= 640 || layout.width > availW) {
        const fitScale = Math.min(1, availW / Math.max(1, layout.width));
        setZoom(Number(Math.max(0.25, Math.floor(fitScale * 100) / 100).toFixed(2)));
        setPan({ x: 0, y: 0 });
      } else {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
      lastAutoFitRef.current = { layoutW: layout.width, stageW };
    };

    runAutoFit();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      runAutoFit();
    });
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, [layout.width]);

  // Shift+1 keyboard shortcut for Fit View & Escape to close context menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.key === 'Escape') {
        setContextMenu(null);
        return;
      }
      if (!editing && e.shiftKey && (e.key === '!' || e.code === 'Digit1')) {
        e.preventDefault();
        handleFitView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFitView]);

  // Close right-click menu on outside click
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [contextMenu]);

  // Focus & Flash Match when focusMatchTick increments
  useEffect(() => {
    if (focusMatchTick <= 0 || !filterMatched || filterMatched.size === 0) return;
    const firstId = Array.from(filterMatched)[0];
    const r = rectMap.get(firstId);
    const stageEl = stageRef.current;
    if (r && stageEl) {
      const targetCx = r.x + r.w / 2;
      const targetCy = r.y + r.h / 2;
      const viewCx = stageEl.clientWidth / 2;
      const viewCy = stageEl.clientHeight / 2;
      setPan({
        x: Math.round(viewCx - targetCx * zoom),
        y: Math.round(viewCy - targetCy * zoom),
      });
    }
    setFlashNodeId(firstId);
    const t = window.setTimeout(() => setFlashNodeId(null), 1800);
    return () => window.clearTimeout(t);
  }, [filterMatched, focusMatchTick, rectMap, zoom]);

  // Story playback timer
  useEffect(() => {
    if (!storyPlaying || !activeStory || activeStory.steps.length === 0) return;
    const id = window.setInterval(() => {
      setStoryStepIdx((idx) => (idx + 1) % activeStory.steps.length);
    }, 1500);
    return () => window.clearInterval(id);
  }, [activeStory, storyPlaying]);

  useEffect(() => {
    setStoryStepIdx(0);
    setStoryPlaying(false);
  }, [activeStory?.id]);

  const hasServiceCatalogData = useMemo(
    () => isCloudInfrastructureBoard({ nodes: state.nodes }),
    [state.nodes]
  );

  const showCloudFilters = useMemo(
    () => hasExplicitCloudProviders(state.nodes),
    [state.nodes]
  );

  const [statusFilter, setStatusFilter] = useState<'all' | AtlasNodeStatus>('all');

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | AtlasNodeStatus, number> = {
      all: 0,
      exploring: 0,
      aligned: 0,
      decided: 0,
      parked: 0,
    };
    for (const n of state.nodes) {
      if (n.floating) continue;
      counts.all += 1;
      if (counts[n.status] !== undefined) counts[n.status] += 1;
    }
    return counts;
  }, [state.nodes]);

  const cloudCounts = useMemo(() => {
    const counts = { all: 0, aws: 0, gcp: 0, 'on-prem': 0 };
    if (!showCloudFilters) return counts;
    for (const n of state.nodes) {
      if (n.floating) continue;
      counts.all += 1;
      counts[inferNodeCloudProvider(n)] += 1;
    }
    return counts;
  }, [showCloudFilters, state.nodes]);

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

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setContextMenu(null);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingZone) {
      const dx = Math.round(draggingZone.origDx + (e.clientX - draggingZone.startX) / zoom);
      const dy = Math.round(draggingZone.origDy + (e.clientY - draggingZone.startY) / zoom);
      setLiveDragOffset({ label: draggingZone.label, dx, dy });
      return;
    }
    if (isPanning && panStartRef.current) {
      setPan({
        x: Math.round(panStartRef.current.origX + (e.clientX - panStartRef.current.x)),
        y: Math.round(panStartRef.current.origY + (e.clientY - panStartRef.current.y)),
      });
    }
  };

  const handlePointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
    }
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

  const handleStageWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      hasManualZoomRef.current = true;
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      setZoom((z) => Number(Math.max(0.25, Math.min(1.85, z + delta)).toFixed(2)));
    } else if (Math.abs(e.deltaX) > 2 || Math.abs(e.deltaY) > 2) {
      setPan((prev) => ({
        x: Math.round(prev.x - e.deltaX * 0.65),
        y: Math.round(prev.y - e.deltaY * 0.65),
      }));
    }
  };

  const activeBlastNode = effectiveBlastId ? nodeMap.get(effectiveBlastId) : null;
  const activeTraceNode = traceId ? nodeMap.get(traceId) : null;
  const hasAnyVpcOffsets = Object.values(state.vpcOffsets || {}).some(
    (v) => v && (v.dx !== 0 || v.dy !== 0)
  );

  const activeStoryStepsMap = useMemo(() => {
    const map = new Map<string, number>();
    if (activeStory) {
      activeStory.steps.forEach((st, idx) => {
        if (!map.has(st.nodeId)) map.set(st.nodeId, idx + 1);
      });
    }
    return map;
  }, [activeStory]);
  const currentStoryStep = activeStory?.steps[storyStepIdx] || null;

  const handleCreateStory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStoryName.trim();
    if (!trimmed || newStoryNodeIds.length < 2) return;
    const story: AtlasPacketFlowStory = {
      id: `story_${Date.now().toString(36)}`,
      name: trimmed,
      steps: newStoryNodeIds.map((nid, idx) => ({
        id: `st_${idx + 1}`,
        nodeId: nid,
        label: `${nodeMap.get(nid)?.title || nid} hop`,
        protocol: idx === 0 ? 'HTTPS' : 'gRPC',
      })),
    };
    onUpdateAtlasState({
      packetStories: [...packetStories, story],
      activeStoryId: story.id,
    });
    setNewStoryName('');
    setNewStoryNodeIds([]);
    setStoryDraftOpen(false);
    onNotify?.(`Created Packet Flow Story "${trimmed}"`);
  };

  const contextNode = contextMenu ? nodeMap.get(contextMenu.nodeId) || null : null;

  return (
    <div
      ref={containerRef}
      data-testid="atlas-topology-canvas"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] relative overflow-hidden"
    >
      {/* TOPOLOGY CONTROL STRIP — shows cloud provider filters ONLY when nodes have cloud metadata */}
      <div className="shrink-0 px-4 pt-14 pb-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-wrap items-center justify-between gap-2 z-20">
        <div className="flex flex-wrap items-center gap-1.5">
          {showCloudFilters ? (
            <div
              role="group"
              aria-label="Multi-cloud filter"
              className="calque-segment-track"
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
                  data-active={cloudFilter === key ? 'true' : 'false'}
                  onClick={() => onUpdateAtlasState({ cloudFilter: key })}
                  className="calque-segment-btn !text-[11.5px] font-medium tabular-nums"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <div
              role="group"
              aria-label="Branch status filter"
              data-testid="atlas-status-filter-strip"
              className="calque-segment-track"
            >
              {(
                [
                  ['all', `All (${statusCounts.all})`],
                  ['exploring', `Exploring (${statusCounts.exploring})`],
                  ['aligned', `Aligned (${statusCounts.aligned})`],
                  ['decided', `Decided (${statusCounts.decided})`],
                  ['parked', `Parked (${statusCounts.parked})`],
                ] as const
              )
                .filter(([key, _]) => key === 'all' || statusCounts[key] > 0)
                .map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    data-testid={`atlas-status-filter-${key}`}
                    data-active={statusFilter === key ? 'true' : 'false'}
                    onClick={() => setStatusFilter(key)}
                    className="calque-segment-btn !text-[11.5px] font-medium tabular-nums"
                  >
                    {label}
                  </button>
                ))}
            </div>
          )}

          {/* Dependency Trace Toggle */}
          <button
            type="button"
            data-testid="atlas-trace-toggle-btn"
            onClick={() => {
              const target = traceId ? null : selectedNodeId || state.rootId;
              onUpdateAtlasState({ traceServiceId: target, blastSourceId: null });
            }}
            className={`h-7 px-3 rounded-[7px] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              traceId
                ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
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
            className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              blastSourceId
                ? 'bg-[var(--velum-danger)] text-white'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-danger-soft)]'
            }`}
          >
            {blastSourceId
              ? `Stop Outage Sim (${blastResult?.impactedIds.size || 0} impacted)`
              : 'Simulate Blast Radius'}
          </button>

          {/* Interactive Packet Flow Stories Selector */}
          <div
            data-testid="atlas-packet-story-bar"
            className="inline-flex items-center gap-1 p-0.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)]"
          >
            <Select
              ariaLabel="Packet Flow Story"
              testId="atlas-packet-story-select"
              compact
              className="w-[162px]"
              value={state.activeStoryId || ''}
              onChange={(val) => {
                setStoryStepIdx(0);
                onUpdateAtlasState({ activeStoryId: val || null });
              }}
              options={[
                { value: '', label: `Packet Flows (${packetStories.length})` },
                ...packetStories.map((st) => ({
                  value: st.id,
                  label: `▶ ${st.name}`,
                })),
              ]}
            />
            {activeStory && (
              <>
                <button
                  type="button"
                  data-testid="atlas-story-play-btn"
                  onClick={() => setStoryPlaying((v) => !v)}
                  className="h-6 px-2.5 rounded-[6px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[11px] font-semibold cursor-pointer"
                >
                  {storyPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  data-testid="atlas-story-next-btn"
                  onClick={() => {
                    setStoryPlaying(false);
                    setStoryStepIdx((i) => (i + 1) % Math.max(1, activeStory.steps.length));
                  }}
                  className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-hover)] text-[11px] font-medium cursor-pointer"
                  title="Next hop"
                >
                  Step →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStoryPlaying(false);
                    onUpdateAtlasState({ activeStoryId: null });
                  }}
                  className="h-6 px-1.5 rounded-[6px] text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  title="Exit story"
                >
                  ×
                </button>
              </>
            )}
            <button
              type="button"
              data-testid="atlas-story-new-btn"
              onClick={() => setStoryDraftOpen((v) => !v)}
              className="h-6 px-1.5 rounded-[6px] border border-dashed border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-hover)] text-[11px] font-medium cursor-pointer"
              title="Author new Packet Flow Story"
            >
              + Story
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {hasAnyVpcOffsets && (
            <button
              type="button"
              data-testid="atlas-reset-vpc-btn"
              onClick={() => onUpdateAtlasState({ vpcOffsets: {} })}
              className="calque-btn-secondary !h-7 !text-[11.5px]"
            >
              Reset VPC Layout
            </button>
          )}
        </div>
      </div>

      {/* AUTHOR NEW PACKET FLOW STORY BAR */}
      {storyDraftOpen && (
        <form
          onSubmit={handleCreateStory}
          data-testid="atlas-story-author-form"
          className="shrink-0 px-4 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)] flex flex-wrap items-center gap-2 text-[11.5px]"
        >
          <span className="text-[11px] uppercase tracking-[0.06em] font-semibold text-[var(--velum-ink-secondary)]">
            New Packet Story:
          </span>
          <input
            type="text"
            value={newStoryName}
            onChange={(e) => setNewStoryName(e.target.value)}
            placeholder="Story name (e.g. Checkout Flow)"
            className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-[11.5px] w-48 focus:outline-none focus:border-[var(--velum-accent-brand)]"
          />
          <div className="flex flex-wrap items-center gap-1">
            {state.nodes
              .filter((n) => !n.floating)
              .slice(0, 7)
              .map((n) => {
                const idx = newStoryNodeIds.indexOf(n.id);
                const checked = idx >= 0;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() =>
                      setNewStoryNodeIds((prev) =>
                        prev.includes(n.id) ? prev.filter((id) => id !== n.id) : [...prev, n.id]
                      )
                    }
                    className={`h-6 px-2.5 rounded-[6px] border text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent'
                        : 'bg-[var(--velum-surface)] border-[var(--velum-border)] hover:bg-[var(--velum-surface-hover)]'
                    }`}
                  >
                    {checked ? `${idx + 1}. ` : '+ '}
                    {n.title.slice(0, 14)}
                  </button>
                );
              })}
          </div>
          <button
            type="submit"
            disabled={!newStoryName.trim() || newStoryNodeIds.length < 2}
            className="calque-btn-primary !h-7 !text-[11px] disabled:opacity-40"
          >
            Save ({newStoryNodeIds.length} hops)
          </button>
        </form>
      )}

      {/* OWNING TEAM COST & RISK ROLLUP STRIP */}
      {teamRollups.length > 0 && hasServiceCatalogData && (
        <div
          data-testid="atlas-team-rollup-bar"
          className="shrink-0 px-4 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-2 overflow-x-auto no-scrollbar text-[11px]"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] shrink-0">
            Teams
          </span>
          {teamRollups.map((t) => (
            <button
              key={t.team}
              type="button"
              onClick={() =>
                onUpdateAtlasState({
                  searchQuery: state.searchQuery === t.team ? '' : t.team,
                })
              }
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] border text-[11px] tabular-nums cursor-pointer transition-colors ${
                state.searchQuery === t.team
                  ? 'border-[var(--velum-accent-brand)]/40 bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                  : 'border-transparent bg-[var(--velum-surface-muted)]/65 hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              <span className="font-semibold">{t.team}:</span>
              <span className="text-[var(--velum-ink-muted)]">
                {t.serviceCount} svc · ${t.monthlyCostUsd}/mo
              </span>
              {t.outageCount > 0 && (
                <span className="text-[var(--velum-danger)] font-bold">· {t.outageCount} outage</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* CIRCULAR RUNTIME DEPENDENCY WARNING BANNER */}
      {cycleInfo.hasCycle && (
        <div
          data-testid="atlas-cycle-warning-banner"
          className="shrink-0 px-4 py-1.5 border-b border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3 text-[11.5px]"
        >
          <span>
            <strong>Circular Dependency Detected:</strong>{' '}
            {cycleInfo.cyclePaths[0]?.join(' → ') || 'Runtime call loop'}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] shrink-0">
            Amber Cycle Edges Highlighted
          </span>
        </div>
      )}

      {/* ACTIVE SIMULATION, TRACE, OR PACKET STORY BANNER */}
      {(blastResult || traceResult || currentStoryStep) && (
        <div
          data-testid={
            blastResult
              ? 'atlas-blast-banner'
              : traceResult
              ? 'atlas-trace-banner'
              : 'atlas-story-active-banner'
          }
          className={`shrink-0 px-4 py-2 border-b text-[12px] flex flex-wrap items-center justify-between gap-2 ${
            blastResult
              ? 'bg-rose-500/10 border-rose-500/35 text-rose-800 dark:text-rose-200'
              : 'bg-sky-500/10 border-sky-500/35 text-sky-800 dark:text-sky-200'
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
          ) : traceResult ? (
            <span>
              <strong>Dependency Trace</strong> for{' '}
              <strong>{activeTraceNode?.title || 'Service'}</strong>:{' '}
              {traceResult?.upstreamIds.size || 0} upstream callers ·{' '}
              {traceResult?.downstreamIds.size || 0} downstream dependencies
            </span>
          ) : (
            <span>
              <strong>Flow Story · {activeStory?.name}</strong> — Step {storyStepIdx + 1}/
              {activeStory?.steps.length}: <strong>{currentStoryStep?.label}</strong>{' '}
              <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                ({currentStoryStep?.protocol || 'RPC'})
              </span>
            </span>
          )}

          <div className="flex items-center gap-3 shrink-0">
            {blastResult && onCreateIncidentPack && (
              <button
                type="button"
                data-testid="atlas-create-incident-pack-btn"
                onClick={onCreateIncidentPack}
                className="h-7 px-3 rounded-[8px] bg-[var(--velum-danger)] text-white hover:opacity-90 font-semibold text-[11px] cursor-pointer whitespace-nowrap transition-opacity"
              >
                Create Incident Deck + Remediation Tasks →
              </button>
            )}
            <button
              type="button"
              data-testid="atlas-clear-spotlight-btn"
              onClick={() => {
                setBlastDismissed(true);
                setStoryPlaying(false);
                onUpdateAtlasState({
                  blastSourceId: null,
                  traceServiceId: null,
                  activeStoryId: null,
                });
              }}
              className="text-[11px] font-semibold underline cursor-pointer shrink-0"
            >
              Clear Spotlight
            </button>
          </div>
        </div>
      )}

      {/* 0-MATCH SEARCH EMPTY STATE */}
      {filterMatched && filterMatched.size === 0 && (
        <div
          data-testid="atlas-search-empty-state"
          className="shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-[8px] border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3 text-[12px]"
        >
          <span>
            <strong>0 matches</strong> found for{' '}
            {state.searchQuery.trim() ? `"${state.searchQuery.trim()}"` : 'active filter'}.
          </span>
          <button
            type="button"
            onClick={onClearFilters}
            className="h-7 px-2.5 rounded-[6px] border border-current text-[11px] font-semibold cursor-pointer"
          >
            Clear Filter
          </button>
        </div>
      )}

      {/* COMPACT NON-SRE TOPOLOGY CALLOUT BAR (only when stage is sparse & not dismissed) */}
      {!hasServiceCatalogData && layout.rects.length <= 2 && !starterDismissed && (
        <div
          data-testid="atlas-empty-sre-starter-card"
          className="shrink-0 mx-3 mt-2 px-3.5 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px]">
            <span className="font-semibold text-[var(--velum-ink)]">SRE Service Catalog</span>
            <span className="text-[var(--velum-ink-muted)]">Load the 7-service starter with VPC boundaries, p99 SLOs, and Packet Flow stories.</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="atlas-empty-load-sre-btn"
              onClick={onLoadTopologyTemplate}
              className="calque-btn-secondary !h-7 !text-[11.5px] !border-[var(--velum-accent-brand)]/35 !text-[var(--velum-accent-brand)] hover:!bg-[var(--velum-accent-brand-soft)]"
            >
              Load SRE Starter
            </button>
            <button
              type="button"
              aria-label="Dismiss starter banner"
              onClick={() => setStarterDismissed(true)}
              className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
            >
              <span aria-hidden="true" className="text-[14px] leading-none">×</span>
            </button>
          </div>
        </div>
      )}

      {/* SCROLLABLE / PANNABLE / ZOOMABLE VPC & SERVICE TOPOLOGY STAGE */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onWheel={handleStageWheel}
        className={`flex-1 overflow-auto relative select-none velum-thin-scroll ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          className="relative mx-auto"
          style={{
            width: Math.ceil(layout.width * zoom),
            height: Math.ceil(layout.height * zoom),
          }}
        >
        <div
          className="relative transition-transform duration-75"
          style={{
            width: layout.width,
            height: layout.height,
            transform:
              Math.abs(zoom - 1) < 0.001
                ? pan.x === 0 && pan.y === 0
                  ? undefined
                  : `translate(${Math.round(pan.x)}px, ${Math.round(pan.y)}px)`
                : `translate(${Math.round(pan.x)}px, ${Math.round(pan.y)}px) scale(${zoom})`,
            transformOrigin: 'top left',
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
                className={`absolute z-[5] rounded-[12px] border-2 border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/60 transition-opacity ${
                  zoneDimmed ? 'opacity-30' : 'opacity-100'
                }`}
              >
                <div
                  onPointerDown={(e) => handleZonePointerDown(zone.label, e)}
                  data-testid={`atlas-vpc-drag-${zone.id}`}
                  title="Drag VPC boundary header to reposition network zone"
                  className="px-3 py-1.5 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing border-b border-dashed border-[var(--velum-border)]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] uppercase tracking-[0.06em] font-bold truncate text-[var(--velum-ink)]">
                      VPC · {zone.label}
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded-[6px] border text-[11px] font-semibold shrink-0 ${cMeta.badgeClass}`}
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
              const isCycleEdge = cycleInfo.cycleEdgeIds.has(edge.id);
              const isStoryEdge =
                activeStory &&
                activeStoryStepsMap.has(edge.parentId) &&
                activeStoryStepsMap.has(edge.childId);

              const stroke = isBlastEdge
                ? 'var(--velum-danger)'
                : isCycleEdge
                ? 'var(--velum-brass)'
                : isTraceEdge || isStoryEdge
                ? 'var(--velum-accent-brand)'
                : 'var(--velum-ink-muted)';
              const dimmed =
                (blastResult && !isBlastEdge) ||
                (traceResult && !isTraceEdge) ||
                (activeStory && !isStoryEdge);

              return (
                <path
                  key={edge.id}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isBlastEdge || isTraceEdge || isCycleEdge || isStoryEdge ? 2.75 : 1.75}
                  strokeOpacity={dimmed ? 0.16 : 0.85}
                />
              );
            })}

            {(state.relations || []).map((rel) => {
              const fromR = rectMap.get(rel.fromId);
              const toR = rectMap.get(rel.toId);
              if (!fromR || !toR) return null;
              const isSameCol =
                Math.abs(fromR.x + fromR.w / 2 - (toR.x + toR.w / 2)) <
                Math.max(fromR.w, toR.w) * 0.7;
              const d = isSameCol
                ? computeAtlasRelationArcPath(fromR, toR, effectiveRects).d
                : (() => {
                    const x1 = fromR.x + fromR.w;
                    const y1 = fromR.y + fromR.h / 2;
                    const x2 = toR.x;
                    const y2 = toR.y + toR.h / 2;
                    const cx = (x1 + x2) / 2;
                    const cy = Math.min(y1, y2) - 28;
                    return `M ${x1} ${y1} Q ${cx} ${cy}, ${x2} ${y2}`;
                  })();
              const isBlastEdge =
                blastResult &&
                blastResult.impactedIds.has(rel.fromId) &&
                blastResult.impactedIds.has(rel.toId);
              const isTraceEdge =
                traceResult &&
                traceResult.connectedIds.has(rel.fromId) &&
                traceResult.connectedIds.has(rel.toId);
              const isCycleEdge = cycleInfo.cycleEdgeIds.has(rel.id);

              return (
                <g key={rel.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      isBlastEdge
                        ? 'var(--velum-danger)'
                        : isCycleEdge
                        ? 'var(--velum-brass)'
                        : isTraceEdge
                        ? 'var(--velum-accent-brand)'
                        : 'var(--velum-brass)'
                    }
                    strokeWidth={isBlastEdge || isTraceEdge || isCycleEdge ? 2.5 : 1.5}
                    strokeDasharray={isCycleEdge ? undefined : '5 4'}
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
            const nodeEnv = node.environment || 'prod';
            const branchRole =
              rect.depth === 0 ? 'Root' : rect.depth === 1 ? 'Pillar' : rect.depth === 2 ? 'Initiative' : 'Detail';
            const statusMeta = ATLAS_STATUS_META[node.status];
            const checklistDone = node.checklist.filter((c) => c.done).length;
            const checklistTotal = node.checklist.length;
            const isBlastImpacted = Boolean(blastResult?.impactedIds.has(node.id));
            const isBlastSource = blastResult?.sourceId === node.id;
            const effectiveHealth: AtlasServiceHealth = isBlastSource
              ? 'outage'
              : isBlastImpacted && (node.healthStatus || 'healthy') === 'healthy'
              ? 'degraded'
              : node.healthStatus || 'healthy';

            const slaBreached = evaluateNodeSlaBreach({
              ...node,
              healthStatus: effectiveHealth,
            });
            const readiness = computeServiceReadinessScore(node);

            const isSelected = selectedNodeId === node.id;
            const isFlashed = flashNodeId === node.id;
            const isCloudHidden = showCloudFilters && cloudFilter !== 'all' && cloud !== cloudFilter;
            const isStatusHidden = !showCloudFilters && statusFilter !== 'all' && node.status !== statusFilter;
            const isTierHidden = hasServiceCatalogData && tierFilter !== 'all' && tier !== tierFilter;
            const isEnvHidden = hasServiceCatalogData && envFilter !== 'all' && nodeEnv !== envFilter;
            const isFilterDimmed = Boolean(filterMatched && !filterMatched.has(node.id));
            const isTraceDimmed = Boolean(traceResult && !traceResult.connectedIds.has(node.id));
            const isBlastDimmed = Boolean(blastResult && !isBlastImpacted);
            const storyStepNumber = activeStoryStepsMap.get(node.id);
            const isCurrentStoryHop = currentStoryStep?.nodeId === node.id;
            const isStoryDimmed = Boolean(activeStory && !storyStepNumber);

            const dimmed =
              isCloudHidden ||
              isStatusHidden ||
              isTierHidden ||
              isEnvHidden ||
              isFilterDimmed ||
              isTraceDimmed ||
              isBlastDimmed ||
              isStoryDimmed;

            const darkCardBg = isDarkHexColor(node.color);
            const useDarkText = Boolean(node.color && !darkCardBg && !isDark);
            const topoSurface = node.color
              ? darkCardBg
                ? { backgroundColor: node.color, borderColor: 'rgba(255,255,255,0.22)' }
                : resolveAdaptiveSurface(node.color, isDark, { tintPct: 22, borderTintPct: 38 })
              : { backgroundColor: 'var(--velum-surface)', borderColor: 'var(--velum-border-strong)' };

            const healthBorderClass =
              effectiveHealth === 'outage'
                ? 'border-[1.5px] border-[var(--velum-danger)] ring-2 ring-[var(--velum-danger)]/20'
                : effectiveHealth === 'degraded'
                ? 'border-[1.5px] border-[var(--velum-brass)] ring-2 ring-[var(--velum-brass)]/18'
                : isCurrentStoryHop
                ? 'border-[1.5px] border-[var(--velum-accent-brand)] ring-2 ring-[var(--velum-accent-ring)]'
                : 'border shadow-xs';

            const healthDotColor =
              effectiveHealth === 'outage'
                ? 'var(--velum-danger)'
                : effectiveHealth === 'degraded'
                ? 'var(--velum-brass)'
                : 'var(--velum-pine)';

            return (
              <div
                key={node.id}
                data-testid={`atlas-topo-node-${node.id}`}
                data-health={effectiveHealth}
                data-canvas-item="" data-selected={isSelected}
                role="group" tabIndex={0} aria-label={node.title}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    event.currentTarget.click();
                  } else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
                    event.preventDefault();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    onSelectNode(node.id);
                    setContextMenu({nodeId: node.id, x: bounds.left, y: bounds.bottom});
                  }
                }}
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.w,
                  height: rect.h,
                  backgroundColor: topoSurface.backgroundColor,
                  ...(effectiveHealth === 'healthy' && !isCurrentStoryHop
                    ? { borderColor: topoSurface.borderColor }
                    : {}),
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenu(null);
                  onSelectNode(node.id);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectNode(node.id);
                  setContextMenu({ nodeId: node.id, x: e.clientX, y: e.clientY });
                }}
                className={`group/node absolute z-20 rounded-[11px] px-3 py-2 flex flex-col justify-between transition-[box-shadow,opacity,transform] duration-150 cursor-pointer shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_12px_-4px_rgba(16,24,40,0.08)] hover:shadow-[0_6px_20px_-6px_rgba(16,24,40,0.14)] ${
                  darkCardBg ? 'text-white' : useDarkText ? 'text-slate-900' : 'text-[var(--velum-ink)]'
                } ${healthBorderClass} ${
                  isSelected ? 'ring-2 ring-[var(--velum-selection-halo)] z-[25]' : ''
                } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
              >
                {/* Flash Match Ring */}
                {isFlashed && (
                  <span
                    data-testid="atlas-topo-flash-ring"
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1.5 rounded-[12px] border-2 border-[var(--velum-accent-brand)] ring-4 ring-[var(--velum-accent-ring)]"
                  />
                )}

                {/* Telemetry Health Aura Ring for Outage/Degraded */}
                {effectiveHealth !== 'healthy' && (
                  <span
                    aria-hidden="true"
                    data-testid={`atlas-health-aura-${node.id}`}
                    className={`pointer-events-none absolute -inset-1 rounded-[12px] border-2 ${
                      effectiveHealth === 'outage'
                        ? 'border-[var(--velum-danger)]/75'
                        : 'border-[var(--velum-brass)]/65'
                    }`}
                  />
                )}

                {/* Packet Story Step Number Badge */}
                {storyStepNumber && (
                  <span
                    data-testid={`atlas-story-step-badge-${storyStepNumber}`}
                    className={`absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center shadow-md ${
                      isCurrentStoryHop
                        ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] scale-110'
                        : 'bg-[var(--velum-ink)] text-[var(--velum-bg)]'
                    }`}
                  >
                    {storyStepNumber}
                  </span>
                )}

                {/* Row 1: Honest branch metadata on strategy maps; SRE metadata only on cloud infra boards */}
                {hasServiceCatalogData ? (
                  <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: healthDotColor }}
                        title={`Health: ${effectiveHealth}`}
                      />
                      <span
                        className={`px-1.5 py-px rounded-[5px] font-semibold shrink-0 ${
                          darkCardBg || isDark ? 'bg-white/14' : 'bg-black/[0.07]'
                        }`}
                      >
                        {tier}
                      </span>
                      <span className="font-medium truncate opacity-85">{language}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        title={`Readiness: ${readiness.scorePct}% (${readiness.tier})`}
                        className={`px-1.5 rounded-[6px] text-[10.5px] font-semibold tabular-nums ${
                          readiness.tier === 'Gold'
                            ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
                            : readiness.tier === 'Silver'
                            ? 'bg-[var(--velum-surface-hover)] text-[var(--velum-ink-secondary)]'
                            : 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
                        }`}
                      >
                        {readiness.scorePct}%
                      </span>
                      {showCloudFilters && (
                        <span
                          className={`px-1.5 rounded-[6px] border text-[10.5px] font-semibold shrink-0 ${cMeta.badgeClass}`}
                        >
                          {cloud === 'on-prem' ? 'On-Prem' : cMeta.label}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            statusMeta.dotColor === '#000000'
                              ? 'var(--velum-ink)'
                              : statusMeta.dotColor,
                        }}
                      />
                      <span className="font-medium truncate opacity-80">{branchRole}</span>
                      {node.priority && (
                        <span
                          className={`px-1.5 py-px rounded-[5px] font-semibold shrink-0 ${
                            darkCardBg || isDark ? 'bg-white/14' : 'bg-black/[0.07]'
                          }`}
                        >
                          {node.priority}
                        </span>
                      )}
                    </div>
                    <span className="px-1.5 py-px rounded-full bg-[var(--velum-surface)]/75 text-[10.5px] font-medium text-[var(--velum-ink-secondary)] border border-[var(--velum-border)] shrink-0">
                      {statusMeta.label}
                    </span>
                  </div>
                )}

                {/* Row 2: Name + Owner */}
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold leading-tight truncate">{node.title}</div>
                  <div className="text-[11px] opacity-75 truncate mt-0.5">
                    {node.owner}
                    {hasServiceCatalogData && node.onCall ? ` · ${node.onCall}` : node.timeframe ? ` · ${node.timeframe}` : ''}
                  </div>
                </div>

                {/* Row 3: SLA pill (infra boards) OR honest checklist progress (strategy boards) + Quick Trace */}
                <div className="flex items-center justify-between gap-1.5">
                  {hasServiceCatalogData ? (
                    node.slaMetric ? (
                      <button
                        type="button"
                        data-testid={`atlas-sla-pill-${node.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectNode(node.id);
                        }}
                        title="Inspect or edit SLA metric in sidecar"
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold tabular-nums flex items-center gap-1.5 truncate cursor-pointer ${
                          slaBreached
                            ? 'bg-rose-500/12 border-rose-500/40 text-rose-800 dark:text-rose-200'
                            : 'bg-emerald-500/12 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: slaBreached ? 'var(--velum-danger)' : 'var(--velum-pine)' }}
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
                            observedP99Ms: 42,
                            targetP99Ms: 100,
                            availabilityPct: 99.99,
                            targetUptimePct: 99.9,
                            slaMetric: 'p99: 42ms / 100ms · 99.99%',
                            slaBreached: false,
                            serviceTier: node.serviceTier || 'Tier-1',
                          });
                          onSelectNode(node.id);
                        }}
                        className={`px-2 py-0.5 rounded-full border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/90 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] text-[11px] font-medium cursor-pointer transition-opacity duration-150 ${
                          isSelected ? 'opacity-100' : 'opacity-0 group-hover/node:opacity-100 group-focus-within/node:opacity-100'
                        }`}
                      >
                        + SLA
                      </button>
                    )
                  ) : checklistTotal > 0 ? (
                    <span className="text-[11px] font-medium opacity-80 tabular-nums">
                      {checklistDone}/{checklistTotal} done
                    </span>
                  ) : (
                    <span className="text-[11px] opacity-60 truncate">
                      {node.tags.length > 0 ? `#${node.tags[0]}` : ''}
                    </span>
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
                      className={`h-5 px-2 rounded-[5px] text-[11px] font-medium cursor-pointer transition-opacity duration-150 ${
                        traceId === node.id
                          ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] opacity-100'
                          : `bg-[var(--velum-surface)]/90 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] border border-[var(--velum-border)] ${
                              isSelected ? 'opacity-100' : 'opacity-0 group-hover/node:opacity-100 group-focus-within/node:opacity-100'
                            }`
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

        {/* BOTTOM-RIGHT NATIVE ZOOM / PAN / FIT CONTROLS */}
        <div
          data-testid="atlas-topo-zoom-controls"
          onPointerDown={(e) => e.stopPropagation()}
          className="atlas-zoom-pill text-[11.5px] font-medium tabular-nums"
        >
          <button
            type="button"
            data-testid="atlas-topo-zoom-out"
            aria-label="Zoom out topology"
            onClick={() => {
              hasManualZoomRef.current = true;
              setZoom((z) => Number(Math.max(0.25, z - 0.15).toFixed(2)));
            }}
            className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            data-testid="atlas-topo-zoom-label"
            onClick={() => {
              hasManualZoomRef.current = true;
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="h-6 px-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] tabular-nums min-w-[42px] cursor-pointer text-[var(--velum-ink)]"
            title="Reset zoom to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            data-testid="atlas-topo-zoom-in"
            aria-label="Zoom in topology"
            onClick={() => {
              hasManualZoomRef.current = true;
              setZoom((z) => Number(Math.min(1.85, z + 0.15).toFixed(2)));
            }}
            className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
          >
            <Plus size={12} />
          </button>
          <span className="w-[1px] h-3.5 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
          <button
            type="button"
            data-testid="atlas-topo-zoom-fit"
            onClick={handleFitView}
            className="h-6 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            title="Fit Topology View (Shift+1)"
          >
            Fit View (Shift+1)
          </button>
        </div>
      </div>

      {/* RIGHT-CLICK SERVICE CARD CONTEXT MENU */}
      {contextMenu && contextNode && (
        <div
          data-testid="atlas-topo-context-menu"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: Math.min(contextMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 230),
            top: Math.min(contextMenu.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 290),
          }}
          className="fixed z-50 w-56 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-elevated)] backdrop-blur-md shadow-[var(--shadow-l3)] p-1.5 text-[12px] space-y-0.5 velum-animate-in"
        >
          <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] truncate">
            {contextNode.title}
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateAtlasState({ traceServiceId: contextNode.id, blastSourceId: null });
              setContextMenu(null);
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-hover)] cursor-pointer"
          >
            Trace Dependencies
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateAtlasState({ blastSourceId: contextNode.id, traceServiceId: null });
              setContextMenu(null);
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] cursor-pointer"
          >
            Simulate Blast Radius
          </button>
          <button
            type="button"
            onClick={() => {
              onAddService(contextNode.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-hover)] cursor-pointer"
          >
            + Add Downstream Service
          </button>
          <div className="my-1 border-t border-[var(--velum-border)]" />
          <div className="px-2.5 py-1 flex items-center gap-1">
            {(['healthy', 'degraded', 'outage'] as AtlasServiceHealth[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  onUpdateNode(contextNode.id, { healthStatus: st });
                  setContextMenu(null);
                }}
                className={`flex-1 h-6 rounded-[6px] border text-[11px] font-medium capitalize cursor-pointer ${
                  (contextNode.healthStatus || 'healthy') === st
                    ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent'
                    : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-hover)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={async () => {
              const safe = sanitizeSafeHttpUrl(contextNode.runbookUrl);
              if (safe) {
                try {
                  await navigator.clipboard.writeText(safe);
                  onNotify?.('Copied verified runbook URL');
                } catch {
                  onNotify?.(safe);
                }
              } else {
                onNotify?.('No valid http/https runbook link set');
              }
              setContextMenu(null);
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-hover)] cursor-pointer"
          >
            Copy Runbook Link
          </button>
          {contextNode.vpcBoundary && (
            <button
              type="button"
              onClick={() => {
                onUpdateNode(contextNode.id, { vpcBoundary: undefined });
                setContextMenu(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-hover)] cursor-pointer"
            >
              Detach from VPC
            </button>
          )}
          {onDeleteNode && contextNode.id !== state.rootId && (
            <button
              type="button"
              onClick={() => {
                onDeleteNode(contextNode.id);
                setContextMenu(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] font-medium cursor-pointer"
            >
              Delete Service
            </button>
          )}
        </div>
      )}
    </div>
  );
}
