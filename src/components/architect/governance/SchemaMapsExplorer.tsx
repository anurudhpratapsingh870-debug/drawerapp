import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Database,
  Globe,
  Layers,
  Loader2,
  Maximize2,
  RefreshCw,
  Server,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  ArchMapRecord,
  ArchModelRecord,
  ArchReviewFinding,
} from '../../../types/schemaGovernance';

interface SchemaMapsExplorerProps {
  maps: ArchMapRecord[];
  models: ArchModelRecord[];
  findings: ArchReviewFinding[];
  activeMapId: string;
  onSelectMap: (mapId: string) => void;
  inspectedModelKey: string | null;
  onInspectModel: (key: string) => void;
  onSyncFromCanvas: () => Promise<void>;
  onOpenImport: () => void;
  onOpenCanvas: () => void;
  onApplyNlMapEdit: (instruction: string) => Promise<void>;
  busyAction: string | null;
}

const SUBNET_ORDER: ArchModelRecord['subnetTier'][] = ['edge', 'public', 'app', 'data', 'isolated', 'none'];

const SUBNET_LABELS: Record<ArchModelRecord['subnetTier'], string> = {
  edge: 'Edge & ingress',
  public: 'Public subnet',
  app: 'App subnets',
  data: 'Data subnets (private)',
  isolated: 'Isolated / PCI vault',
  none: 'Boundaries & shared',
};

function kindIcon(kind: ArchModelRecord['kind']) {
  if (kind === 'Datastore' || kind === 'Cache' || kind === 'ERD Table' || kind === 'Storage') {
    return <Database className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />;
  }
  if (kind === 'Gateway' || kind === 'External' || kind === 'Client') {
    return <Globe className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />;
  }
  if (kind === 'Boundary' || kind === 'Network') {
    return <Layers className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />;
  }
  return <Server className="w-3.5 h-3.5 text-[var(--text-variant)] shrink-0" />;
}

export const SchemaMapsExplorer: React.FC<SchemaMapsExplorerProps> = ({
  maps,
  models,
  findings,
  activeMapId,
  onSelectMap,
  inspectedModelKey,
  onInspectModel,
  onSyncFromCanvas,
  onOpenImport,
  onOpenCanvas,
  onApplyNlMapEdit,
  busyAction,
}) => {
  const [nlPrompt, setNlPrompt] = useState('');
  const [mapMode, setMapMode] = useState<'edit' | 'present'>('edit');
  const [views, setViews] = useState<Array<{ id: string; label: string; tierFilter: ArchModelRecord['subnetTier'] | 'all' }>>([
    { id: 'view_all', label: 'View 1', tierFilter: 'all' },
  ]);
  const [activeViewId, setActiveViewId] = useState('view_all');

  const activeLens = views.find((v) => v.id === activeViewId) || views[0];

  const activeMap = useMemo(
    () => maps.find((m) => m.id === activeMapId) || maps[0],
    [maps, activeMapId]
  );

  const breadcrumbs = useMemo(() => {
    const chain: ArchMapRecord[] = [];
    let curr: ArchMapRecord | undefined = activeMap;
    while (curr) {
      chain.unshift(curr);
      curr = curr.parentMapId ? maps.find((m) => m.id === curr?.parentMapId) : undefined;
    }
    return chain;
  }, [maps, activeMap]);

  const childMaps = useMemo(
    () => (activeMap ? maps.filter((m) => m.parentMapId === activeMap.id) : []),
    [maps, activeMap]
  );

  const scopedModels = useMemo(() => {
    if (!activeMap) return models;
    const keySet = new Set(activeMap.linkedModelKeys);
    return models.filter((m) => keySet.has(m.key));
  }, [models, activeMap]);

  const findingsByKey = useMemo(() => {
    const map = new Map<string, ArchReviewFinding[]>();
    for (const f of findings) {
      for (const k of f.affectedModelKeys) {
        const list = map.get(k) || [];
        list.push(f);
        map.set(k, list);
      }
    }
    return map;
  }, [findings]);

  const handleNlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nlPrompt.trim();
    if (!trimmed) return;
    try {
      await onApplyNlMapEdit(trimmed);
      setNlPrompt('');
    } catch {
      // Error surfaced cleanly via governance banner
    }
  };

  if (models.length === 0) {
    return (
      <div
        className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[var(--bg-page)]"
        style={{
          backgroundImage: 'radial-gradient(var(--bg-canvas-dot) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div className="max-w-md w-full rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] p-7 space-y-4">
          <div className="w-11 h-11 mx-auto rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center">
            <Layers className="w-5 h-5 text-[var(--accent-blue)]" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)]">
              No architecture models yet
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed">
              Sync elements from your canvas or import SQL, Prisma, Terraform, OpenAPI, or CMDB CSV/JSON.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="maps-sync-canvas-btn"
              onClick={() => void onSyncFromCanvas()}
              disabled={busyAction === 'sync-canvas'}
              className="h-9 px-4 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] hover:opacity-90 text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {busyAction === 'sync-canvas' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Sync from canvas
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="h-9 px-3.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import schema
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Group scoped models by subnet tier for clean Eraser-style layered rendering
  const bySubnet = SUBNET_ORDER.map((tier) => ({
    tier,
    label: SUBNET_LABELS[tier],
    items: scopedModels.filter((m) => m.subnetTier === tier),
  })).filter((g) => g.items.length > 0 && (activeLens.tierFilter === 'all' || g.tier === activeLens.tierFilter));

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      {/* Crisp Header matching Schema Dashboard #16 */}
      <div className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <nav aria-label="Map drill-down breadcrumbs" className="flex items-center gap-1.5 text-[14px] flex-wrap">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />}
                  <button
                    type="button"
                    onClick={() => onSelectMap(crumb.id)}
                    className={`cursor-pointer truncate transition-colors ${
                      isLast
                        ? 'text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {crumb.title}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
          <p className="text-[12.5px] text-[var(--text-muted)] truncate">
            {activeMap?.subtitle || 'Layered architecture view'} ·{' '}
            <span className="tabular-nums">{scopedModels.length}</span> record
            {scopedModels.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div role="tablist" aria-label="Map interaction mode" className="at-seg-track !h-8">
            {(['edit', 'present'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={mapMode === mode}
                data-active={mapMode === mode ? 'true' : 'false'}
                onClick={() => setMapMode(mode)}
                className="at-seg-tab !px-2.5 !text-[12.5px] capitalize"
              >
                {mode}
              </button>
            ))}
          </div>

          {mapMode === 'edit' && (
            <>
              <button
                type="button"
                onClick={() => void onSyncFromCanvas()}
                disabled={busyAction === 'sync-canvas'}
                className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync-canvas' ? 'animate-spin' : ''}`} />
                Sync canvas
              </button>
              <button
                type="button"
                data-testid="maps-open-canvas-btn"
                onClick={onOpenCanvas}
                className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Freeform canvas
              </button>
            </>
          )}
        </div>
      </div>

      {/* Unified Lens & Command Row (single crisp bar matching #16 filter bar) */}
      <div className="px-6 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setActiveViewId(v.id)}
              className={`h-8 px-3 rounded-[6px] text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                v.id === activeViewId
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] font-medium'
              }`}
            >
              {v.label}
            </button>
          ))}
          {mapMode === 'edit' && (
            <button
              type="button"
              onClick={() => {
                const tiers: Array<ArchModelRecord['subnetTier'] | 'all'> = ['all', 'edge', 'app', 'data'];
                const nextTier = tiers[views.length % tiers.length];
                const nextId = `view_${Date.now()}`;
                const nextLabel = nextTier === 'all' ? `View ${views.length + 1}` : `${SUBNET_LABELS[nextTier].split(' ')[0]} Lens`;
                setViews((prev) => [...prev, { id: nextId, label: nextLabel, tierFilter: nextTier }]);
                setActiveViewId(nextId);
              }}
              className="h-8 px-2.5 rounded-[6px] text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap"
            >
              + Add view
            </button>
          )}
        </div>

        {mapMode === 'edit' ? (
          <form onSubmit={handleNlSubmit} className="flex items-center gap-2 flex-1 max-w-md min-w-[240px]">
            <div className="flex-1 h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center gap-2 focus-within:border-[var(--text-primary)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                data-testid="maps-nl-input"
                value={nlPrompt}
                onChange={(e) => setNlPrompt(e.target.value)}
                placeholder="Ask to add or connect a service..."
                className="flex-1 min-w-0 bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!nlPrompt.trim() || busyAction === 'nl-map-edit'}
              className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
            >
              {busyAction === 'nl-map-edit' && <Loader2 className="w-3 h-3 animate-spin" />}
              Apply
            </button>
          </form>
        ) : (
          <span className="text-[12.5px] font-medium text-[var(--accent-blue)] whitespace-nowrap">
            Present mode · Read-only lens
          </span>
        )}
      </div>

      {/* Main Pure-White Layered Architecture View matching #16 calm restraint */}
      <div className="relative flex-1 overflow-auto p-6 bg-[var(--bg-surface)]">
        <div className="max-w-6xl space-y-6">
          {/* Drill-down child boundaries (Regions / VPCs) */}
          {childMaps.length > 0 && activeMap?.level !== 'vpc' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Regions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {childMaps.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectMap(child.id)}
                    className="group px-4 py-3.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[var(--border-default)] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                        {child.title}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0" />
                    </div>
                    <p className="mt-1 text-[12px] text-[var(--text-muted)] tabular-nums">
                      {child.linkedModelKeys.length} component
                      {child.linkedModelKeys.length === 1 ? '' : 's'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Calm Pure-White Swimlanes — quiet hairlines, compact rule badges (zero loud red rectangles!) */}
          <div className="space-y-5">
            {bySubnet.map((group) => (
              <section key={group.tier} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)]">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                    {group.label}
                  </span>
                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    {group.items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {group.items.map((model) => {
                    const recFindings = findingsByKey.get(model.key) || [];
                    const hasMustFix = recFindings.some((f) => f.severity === 'must_fix');
                    const selected = inspectedModelKey === model.key;
                    return (
                      <button
                        key={model.key}
                        type="button"
                        data-testid={`map-node-${model.key}`}
                        onClick={() => onInspectModel(model.key)}
                        className={`p-3.5 rounded-[8px] border text-left transition-colors cursor-pointer bg-[var(--bg-surface)] ${
                          selected
                            ? 'border-[var(--text-primary)] ring-1 ring-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] hover:border-[var(--border-default)] hover:bg-[var(--bg-hover)]/45'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex items-center gap-2 min-w-0">
                            {kindIcon(model.kind)}
                            <span className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                              {model.name}
                            </span>
                          </span>
                          {recFindings.length > 0 && (
                            <span
                              title={recFindings.map((f) => f.ruleCode).join(', ')}
                              className={`px-1.5 py-0.5 rounded-[4px] inline-flex items-center gap-1 text-[11px] font-mono font-medium shrink-0 ${
                                hasMustFix
                                  ? 'bg-[var(--accent-red)]/10 text-[var(--accent-red)]'
                                  : 'bg-[var(--accent-amber)]/12 text-[var(--accent-amber)]'
                              }`}
                            >
                              {recFindings[0].ruleCode}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)]">
                          <span className="truncate font-mono">
                            {model.database || model.runtime || model.kind}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {model.connections.length > 0
                              ? `${model.connections.length} link${model.connections.length === 1 ? '' : 's'}`
                              : ''}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
                          <span className="truncate">{model.owner}</span>
                          <span className="capitalize shrink-0">{model.source}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>

        {/* Clean inline key note matching Dashboard #16 restraint (no floating overlay clutter) */}
        <div className="max-w-6xl mt-6 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-[2px] bg-[var(--accent-red)]/60" />
            Must-fix finding badge
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-[2px] bg-[var(--accent-amber)]/70" />
            Optional review badge
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-[2px] border border-[var(--border-default)] bg-[var(--bg-subtle)]" />
            Drill-down region
          </span>
        </div>
      </div>
    </div>
  );
};
