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
  ShieldAlert,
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
  const [showLegend, setShowLegend] = useState(true);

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
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[var(--bg-page)]">
        <div className="max-w-md space-y-4">
          <div className="w-11 h-11 mx-auto rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-center">
            <Layers className="w-5 h-5 text-[var(--accent-blue)]" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)]">
              Map your live IT architecture
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
              Every diagram is drawn from canonical Models. Sync elements from your freeform canvas
              or import SQL, Prisma, Terraform, OpenAPI, or CMDB CSV/JSON.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              data-testid="maps-sync-canvas-btn"
              onClick={() => void onSyncFromCanvas()}
              disabled={busyAction === 'sync-canvas'}
              className="h-9 px-4 rounded-[var(--radius-md)] calque-btn-primary text-[12.5px] font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
              className="h-9 px-3.5 rounded-[var(--radius-md)] calque-btn-secondary text-[12.5px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import infra / schema
            </button>
            <button
              type="button"
              onClick={onOpenCanvas}
              className="h-9 px-3.5 rounded-[var(--radius-md)] calque-btn-secondary text-[12.5px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Open canvas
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
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-page)]">
      {/* Breadcrumb & Controls Header */}
      <div className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <nav aria-label="Map drill-down breadcrumbs" className="flex items-center gap-1 text-[12px] flex-wrap">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />}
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
          <p className="text-[11.5px] text-[var(--text-muted)] truncate">
            {activeMap?.subtitle || 'Layered architecture view'} ·{' '}
            <span className="tabular-nums">{scopedModels.length}</span> record
            {scopedModels.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onSyncFromCanvas()}
            disabled={busyAction === 'sync-canvas'}
            className="h-8 px-3 rounded-[var(--radius-md)] calque-btn-secondary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync-canvas' ? 'animate-spin' : ''}`} />
            Sync canvas
          </button>
          <button
            type="button"
            data-testid="maps-open-canvas-btn"
            onClick={onOpenCanvas}
            className="h-8 px-3 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Freeform canvas
          </button>
        </div>
      </div>

      {/* Natural-language Map Edit Bar */}
      <form
        onSubmit={handleNlSubmit}
        className="px-5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center gap-2"
      >
        <Sparkles className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
        <input
          type="text"
          data-testid="maps-nl-input"
          value={nlPrompt}
          onChange={(e) => setNlPrompt(e.target.value)}
          placeholder='Ask in plain words: "Add a Redis cache in the data subnet connected from payments-api via TLS"'
          className="flex-1 min-w-0 h-7 bg-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!nlPrompt.trim() || busyAction === 'nl-map-edit'}
          className="h-7 px-3 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11.5px] font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-45 cursor-pointer inline-flex items-center gap-1.5"
        >
          {busyAction === 'nl-map-edit' && <Loader2 className="w-3 h-3 animate-spin" />}
          Apply edit
        </button>
      </form>

      {/* Main Drill-Down Blueprint Canvas */}
      <div className="relative flex-1 overflow-auto p-5">
        <div
          className="min-h-full rounded-[var(--radius-lg)] border border-[var(--border-hairline)] p-5 space-y-5"
          style={{
            backgroundColor: 'var(--bg-page)',
            backgroundImage: 'radial-gradient(var(--bg-canvas-dot) 0.9px, transparent 0.9px)',
            backgroundSize: '20px 20px',
          }}
        >
          {/* Drill-down child boundaries (Regions / VPCs / Subnets) */}
          {childMaps.length > 0 && activeMap?.level !== 'vpc' && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                Drill into {activeMap?.level === 'estate' ? 'regions' : 'VPCs'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {childMaps.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onSelectMap(child.id)}
                    className="group p-3.5 rounded-[var(--radius-md)] border border-[var(--border-default)] border-dashed bg-[var(--bg-surface)]/95 hover:border-[var(--accent-blue)] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                        {child.title}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--text-subtle)] group-hover:text-[var(--accent-blue)] shrink-0" />
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--text-muted)] tabular-nums">
                      {child.linkedModelKeys.length} component
                      {child.linkedModelKeys.length === 1 ? '' : 's'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Layered Subnet Swimlanes */}
          <div className="space-y-4">
            {bySubnet.map((group) => {
              const isData = group.tier === 'data' || group.tier === 'isolated';
              return (
                <section
                  key={group.tier}
                  className={`rounded-[var(--radius-md)] border p-3.5 ${
                    isData
                      ? 'border-[var(--accent-blue)]/40 bg-[var(--accent-blue-soft)]/35'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)]/90'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-variant)]">
                      {group.label}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {group.items.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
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
                          className={`p-3 rounded-[var(--radius-md)] border text-left transition-all cursor-pointer bg-[var(--bg-surface)] ${
                            selected
                              ? 'border-[var(--accent-blue)] ring-2 ring-[var(--accent-blue-soft)]'
                              : hasMustFix
                              ? 'border-[var(--accent-red)]/60 hover:border-[var(--accent-red)]'
                              : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              {kindIcon(model.kind)}
                              <span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                                {model.name}
                              </span>
                            </span>
                            {recFindings.length > 0 && (
                              <span
                                title={recFindings.map((f) => f.ruleCode).join(', ')}
                                className={`inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold shrink-0 ${
                                  hasMustFix
                                    ? 'text-[var(--accent-red)]'
                                    : 'text-[var(--accent-amber)]'
                                }`}
                              >
                                <ShieldAlert className="w-3 h-3" />
                                {recFindings[0].ruleCode}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                            <span className="truncate font-mono">
                              {model.database || model.runtime || model.kind}
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {model.connections.length > 0
                                ? `${model.connections.length} link${model.connections.length === 1 ? '' : 's'}`
                                : ''}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-subtle)]">
                            <span className="truncate">{model.owner}</span>
                            <span className="capitalize shrink-0">{model.source}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {/* Bottom-left Legend Toggle */}
        <div className="sticky bottom-2 left-2 mt-3 inline-flex items-center gap-3 px-3 py-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)]/95 text-[11px] text-[var(--text-muted)] shadow-[var(--shadow-card)]">
          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className="font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            Legend
          </button>
          {showLegend && (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-[2px] border border-[var(--accent-blue)]/60 bg-[var(--accent-blue-soft)]" />
                Private data tier
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-[2px] border border-[var(--accent-red)]" />
                Rule finding
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-[2px] border border-dashed border-[var(--border-strong)]" />
                Drill-down boundary
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
