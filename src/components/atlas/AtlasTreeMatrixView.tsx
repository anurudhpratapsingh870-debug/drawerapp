import React, { useMemo } from 'react';
import {
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasNode,
  AtlasNodeStatus,
  AtlasPriority,
  AtlasState,
  computeServiceReadinessScore,
  computeTeamCatalogRollups,
  computeTreeMatrixRows,
  getMatchingFilterNodeIds,
} from '../../utils/atlasEngine';
import { IconPlus } from '../icons/VelumIcons';

interface AtlasTreeMatrixViewProps {
  state: AtlasState;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<AtlasNode>) => void;
  onAddChild: (parentId: string) => void;
}

export function AtlasTreeMatrixView({
  state,
  selectedNodeId,
  onSelectNode,
  onUpdateNode,
  onAddChild,
}: AtlasTreeMatrixViewProps) {
  const rows = useMemo(() => computeTreeMatrixRows(state), [state]);
  const filterMatched = useMemo(() => getMatchingFilterNodeIds(state), [state]);
  const teamRollups = useMemo(() => computeTeamCatalogRollups(state), [state]);
  const nodeById = useMemo(
    () => new Map(state.nodes.map((n) => [n.id, n])),
    [state.nodes]
  );

  return (
    <div
      data-testid="atlas-treematrix-view"
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5"
    >
      <div className="max-w-full mx-auto space-y-4">
        <div className="pb-3 border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              2D Tree-Matrix &amp; Catalog Readiness Table
            </div>
            <p className="text-[12.5px] text-[var(--velum-ink-secondary)] mt-1">
              Compare every strategic pillar, service readiness tier, priority, owner, timeframe, and checklist roll-up side-by-side.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddChild(state.rootId)}
            className="calque-btn-secondary"
          >
            <IconPlus size={12} />
            <span>Add Pillar</span>
          </button>
        </div>

        {/* Team Readiness & Cost Rollup Strip */}
        {teamRollups.length > 0 && (
          <div
            data-testid="atlas-table-team-rollups"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
          >
            {teamRollups.slice(0, 4).map((team) => (
              <div
                key={team.team}
                className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold truncate">{team.team}</div>
                  <div className="font-mono text-[10px] text-[var(--velum-ink-muted)] tabular-nums">
                    {team.serviceCount} svc · ${team.monthlyCostUsd}/mo
                    {team.outageCount > 0 ? ` · ${team.outageCount} outage` : ''}
                  </div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                    team.avgReadinessPct >= 80
                      ? 'bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fde68a]'
                      : team.avgReadinessPct >= 50
                      ? 'bg-[#e2e8f0] text-[#334155] dark:bg-[#1e293b] dark:text-[#cbd5e1]'
                      : 'bg-[#ffedd5] text-[#9a3412] dark:bg-[#431407] dark:text-[#fdba74]'
                  }`}
                >
                  {team.avgReadinessPct}%
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden">
          <div className="overflow-x-auto velum-thin-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]">
                  <th className="py-2.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Pillar
                  </th>
                  <th className="py-2.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] min-w-[165px]">
                    Branch &amp; Sub-Topics
                  </th>
                  <th className="py-2.5 px-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Priority
                  </th>
                  <th className="py-2.5 px-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Status
                  </th>
                  <th className="py-2.5 px-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Owner
                  </th>
                  <th className="py-2.5 px-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Readiness
                  </th>
                  <th className="py-2.5 px-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Timeframe
                  </th>
                  <th className="py-2.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] text-right whitespace-nowrap">
                    Roll-Up
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--velum-border)]">
                {rows.map((row) => {
                  const isSelected = row.nodeId === selectedNodeId;
                  const dimmed = Boolean(filterMatched && !filterMatched.has(row.nodeId));
                  const nodeObj = nodeById.get(row.nodeId);
                  const readiness = nodeObj ? computeServiceReadinessScore(nodeObj) : null;
                  return (
                    <tr
                      key={row.nodeId}
                      data-testid={`atlas-treematrix-row-${row.nodeId}`}
                      onClick={() => onSelectNode(row.nodeId)}
                      className={`cursor-pointer transition-opacity ${
                        isSelected
                          ? 'bg-[var(--velum-accent-soft)]'
                          : 'hover:bg-[var(--velum-surface-muted)]/60'
                      } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <td className="py-2.5 px-2.5 text-[11px] font-medium whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: row.pillarColor }}
                          />
                          <span className="truncate max-w-[105px]">
                            {row.depth === 1 ? 'Pillar' : row.pillarTitle}
                          </span>
                        </div>
                      </td>
                      <td
                        className="py-2.5 pr-2.5"
                        style={{ paddingLeft: `${(row.depth - 1) * 14 + 10}px` }}
                      >
                        <div className={row.depth === 1 ? 'text-[12.5px] font-bold' : 'text-[12px] font-medium'}>
                          {row.title}
                        </div>
                        {row.notesPreview && (
                          <div className="text-[10.5px] text-[var(--velum-ink-muted)] truncate max-w-[215px] mt-0.5">
                            {row.notesPreview}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={row.priority}
                          aria-label={`Priority for ${row.title}`}
                          onChange={(e) =>
                            onUpdateNode(row.nodeId, { priority: e.target.value as AtlasPriority })
                          }
                          className="h-7 px-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] font-mono text-[10.5px] font-semibold focus:outline-none focus:border-[var(--velum-accent-brand)]"
                          style={{ color: ATLAS_PRIORITY_META[row.priority].color }}
                        >
                          {(['P1', 'P2', 'P3', 'P4', 'P5'] as AtlasPriority[]).map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={row.status}
                          aria-label={`Status for ${row.title}`}
                          onChange={(e) =>
                            onUpdateNode(row.nodeId, { status: e.target.value as AtlasNodeStatus })
                          }
                          className="h-7 px-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                        >
                          {(Object.keys(ATLAS_STATUS_META) as AtlasNodeStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ATLAS_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[11px] text-[var(--velum-ink-secondary)] whitespace-nowrap max-w-[105px] truncate">
                        {row.owner}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {readiness ? (
                          <span
                            className={`px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] font-semibold tabular-nums ${
                              readiness.tier === 'Gold'
                                ? 'bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fde68a]'
                                : readiness.tier === 'Silver'
                                ? 'bg-[#e2e8f0] text-[#334155] dark:bg-[#1e293b] dark:text-[#cbd5e1]'
                                : 'bg-[#ffedd5] text-[#9a3412] dark:bg-[#431407] dark:text-[#fdba74]'
                            }`}
                          >
                            {readiness.scorePct}% {readiness.tier}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[10.5px] text-[var(--velum-ink-muted)] whitespace-nowrap">
                        {row.timeframe}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                        {row.progressPct !== null ? `${row.progressPct}%` : '—'}
                        {row.excerptCount > 0 ? ` · ${row.excerptCount}c` : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
