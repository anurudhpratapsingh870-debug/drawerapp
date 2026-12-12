import React, { useMemo, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  ArchitectureModelKind,
  ArchitectureModelRecord,
  extractArchitectureModels,
  summarizeModelCounts,
} from '../../utils/architectGovernanceEngine';
import {
  IconDatabase,
  IconFlowGraph,
  IconSearch,
} from '../icons/VelumIcons';

interface ArchitectModelsViewProps {
  elements: ExcalidrawElement[];
  onPatchElement: (
    elementId: string,
    patch: Partial<ExcalidrawElement>,
    historyLabel?: string
  ) => void;
  onJumpToMap: (elementId: string) => void;
  onLoadSample?: () => void;
}

const STATUS_OPTIONS: Array<{
  value: ArchitectureModelRecord['status'];
  label: string;
  toneClass: string;
}> = [
  { value: 'production', label: 'Production', toneClass: 'text-emerald-600 dark:text-emerald-400' },
  { value: 'healthy', label: 'Healthy', toneClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'staging', label: 'Staging', toneClass: 'text-amber-600 dark:text-amber-400' },
  { value: 'degraded', label: 'Degraded', toneClass: 'text-rose-600 dark:text-rose-400' },
];

export function ArchitectModelsView({
  elements,
  onPatchElement,
  onJumpToMap,
  onLoadSample,
}: ArchitectModelsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ArchitectureModelKind>('all');

  const models = useMemo(() => extractArchitectureModels(elements), [elements]);
  const countsByKind = useMemo(() => summarizeModelCounts(models), [models]);

  const connectorCount = useMemo(
    () =>
      elements.filter(
        (e) => !e.isDeleted && !e.isHidden && (e.type === 'arrow' || e.type === 'line')
      ).length,
    [elements]
  );

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return models.filter((m) => {
      if (kindFilter !== 'all' && m.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.kind.toLowerCase().includes(q) ||
        m.technology.toLowerCase().includes(q) ||
        m.owner.toLowerCase().includes(q) ||
        m.roleLayer.toLowerCase().includes(q)
      );
    });
  }, [models, searchQuery, kindFilter]);

  const tier1Count = useMemo(
    () => models.filter((m) => m.criticality === 'Tier 1').length,
    [models]
  );
  const datastoreCount = useMemo(
    () =>
      models.filter(
        (m) =>
          m.kind === 'Datastore' ||
          m.kind === 'Cache' ||
          m.kind === 'Event Bus' ||
          m.kind === 'Storage' ||
          m.kind === 'ERD Table'
      ).length,
    [models]
  );
  const boundaryCount = useMemo(
    () => models.filter((m) => m.kind === 'Boundary').length,
    [models]
  );

  return (
    <div
      data-testid="architect-models-view"
      className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas)] text-[var(--velum-ink)]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-5">
        {/* Header & Metrics */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--velum-border)] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
              <IconDatabase className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
              <span>Architecture Asset Inventory</span>
            </div>
            <h2 className="text-[20px] font-bold tracking-[-0.02em]">
              System Models &amp; Service Registry
            </h2>
            <p className="text-[12.5px] text-[var(--velum-ink-secondary)]">
              Live inventory extracted from your active Map. Edit runtime stack specs, team ownership, or deployment status directly and jump back to any component.
            </p>
          </div>
          {models.length === 0 && onLoadSample && (
            <button
              type="button"
              onClick={onLoadSample}
              className="h-8 px-3.5 rounded-[7px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer"
            >
              Load Sample Topology
            </button>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Total Assets', value: models.length },
            { label: 'Tier 1 Services', value: tier1Count },
            { label: 'Data & Queues', value: datastoreCount },
            { label: 'Trust Boundaries', value: boundaryCount },
            { label: 'Data Flows', value: connectorCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-3.5 py-2.5"
            >
              <div className="text-[10.5px] font-medium text-[var(--velum-ink-muted)]">
                {stat.label}
              </div>
              <div className="font-mono-tabular text-[19px] font-bold text-[var(--velum-ink)] mt-0.5">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setKindFilter('all')}
              className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                kindFilter === 'all'
                  ? 'bg-[var(--velum-accent)] text-white'
                  : 'border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              All ({models.length})
            </button>
            {countsByKind.map((entry) => (
              <button
                key={entry.kind}
                type="button"
                onClick={() => setKindFilter(entry.kind)}
                className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                  kindFilter === entry.kind
                    ? 'bg-[var(--velum-accent)] text-white'
                    : 'border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {entry.kind} ({entry.count})
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="architect-models-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter services, tech, or owners..."
              className="w-full h-8 pl-8 pr-2.5 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
            />
          </div>
        </div>

        {/* Registry Table */}
        <div
          data-testid="architect-models-table"
          className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto"
        >
          {filteredModels.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <p className="text-[13px] font-semibold text-[var(--velum-ink)]">
                No architecture components found
              </p>
              <p className="text-[12px] text-[var(--velum-ink-muted)] max-w-md mx-auto">
                Switch to Maps to place C4 containers, Cloud services, Datastores, or ERD tables onto the canvas—they automatically register here.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  <th className="py-2.5 px-3.5">Component</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Technology / Runtime</th>
                  <th className="py-2.5 px-3">Team Owner</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Links</th>
                  <th className="py-2.5 px-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--velum-border)]">
                {filteredModels.map((model) => {
                  const statusTone =
                    STATUS_OPTIONS.find((o) => o.value === model.status)?.toneClass ||
                    'text-[var(--velum-ink-secondary)]';
                  return (
                    <tr
                      key={model.id}
                      data-testid={`architect-model-row-${model.elementId}`}
                      className="hover:bg-[var(--velum-surface-muted)]/40 transition-colors"
                    >
                      <td className="py-2.5 px-3.5 font-semibold text-[var(--velum-ink)] max-w-[180px] truncate">
                        {model.name}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-mono text-[11px] text-[var(--velum-ink-secondary)]">
                          {model.kind}
                        </span>
                        <span className="ml-1.5 text-[10px] font-mono text-[var(--velum-ink-muted)]">
                          · {model.criticality}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          aria-label={`Technology for ${model.name}`}
                          value={model.technology === 'Unspecified' ? '' : model.technology}
                          placeholder="e.g. Go · gRPC"
                          onChange={(e) =>
                            onPatchElement(
                              model.elementId,
                              { subtitle: e.target.value },
                              `Update ${model.name} spec`
                            )
                          }
                          className="w-full min-w-[140px] h-7 px-2 rounded-[5px] bg-[var(--velum-surface-muted)]/60 border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          aria-label={`Owner for ${model.name}`}
                          value={model.owner}
                          placeholder="Owner team"
                          onChange={(e) =>
                            onPatchElement(
                              model.elementId,
                              { ownerName: e.target.value },
                              `Assign ${model.name} owner`
                            )
                          }
                          className="w-full min-w-[120px] h-7 px-2 rounded-[5px] bg-[var(--velum-surface-muted)]/60 border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${model.name}`}
                          value={model.status}
                          onChange={(e) =>
                            onPatchElement(
                              model.elementId,
                              {
                                healthStatus: e.target.value as ArchitectureModelRecord['status'],
                              },
                              `Set ${model.name} status`
                            )
                          }
                          className={`h-7 px-2 rounded-[5px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11.5px] font-semibold focus:outline-none focus:border-[var(--velum-accent)] cursor-pointer ${statusTone}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-[var(--velum-ink-secondary)]">
                        {model.connectionCount}
                      </td>
                      <td className="py-2 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onJumpToMap(model.elementId)}
                          className="h-7 px-2.5 rounded-[5px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <IconFlowGraph className="w-3 h-3" />
                          <span>Open on Map</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
