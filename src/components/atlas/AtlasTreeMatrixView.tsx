import React, { useMemo } from 'react';
import {
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasNode,
  AtlasNodeStatus,
  AtlasPriority,
  AtlasState,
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

  return (
    <div
      data-testid="atlas-treematrix-view"
      className="flex-1 overflow-y-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 sm:p-8"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="pb-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-60">
              2D Tree-Matrix Comparison Table
            </div>
            <p className="text-[12.5px] opacity-75 mt-1">
              Compare every strategic pillar, sub-branch, priority, owner, timeframe, and checklist roll-up side-by-side.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddChild(state.rootId)}
            className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <IconPlus size={12} />
            <span>Add Pillar</span>
          </button>
        </div>

        <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416]">
                  <th className="py-2.5 px-4 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                    Pillar
                  </th>
                  <th className="py-2.5 px-4 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65 min-w-[210px]">
                    Branch &amp; Sub-Topics
                  </th>
                  <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                    Priority
                  </th>
                  <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                    Status
                  </th>
                  <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                    Owner
                  </th>
                  <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                    Timeframe
                  </th>
                  <th className="py-2.5 px-4 font-mono text-[10px] uppercase tracking-[0.06em] opacity-65 text-right">
                    Checklist Roll-Up
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                {rows.map((row) => {
                  const isSelected = row.nodeId === selectedNodeId;
                  const dimmed = Boolean(filterMatched && !filterMatched.has(row.nodeId));
                  return (
                    <tr
                      key={row.nodeId}
                      data-testid={`atlas-treematrix-row-${row.nodeId}`}
                      onClick={() => onSelectNode(row.nodeId)}
                      className={`cursor-pointer transition-opacity ${
                        isSelected
                          ? 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                          : 'hover:bg-[#f7f7f5]/60 dark:hover:bg-[#141416]'
                      } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <td className="py-3 px-4 text-[11.5px] font-medium whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/20"
                            style={{ backgroundColor: row.pillarColor }}
                          />
                          <span className="truncate max-w-[140px]">
                            {row.depth === 1 ? 'Pillar' : row.pillarTitle}
                          </span>
                        </div>
                      </td>
                      <td
                        className="py-3 px-4"
                        style={{ paddingLeft: `${(row.depth - 1) * 18 + 16}px` }}
                      >
                        <div className={row.depth === 1 ? 'text-[13px] font-bold' : 'text-[12.5px] font-medium'}>
                          {row.title}
                        </div>
                        {row.notesPreview && (
                          <div className="text-[11px] opacity-65 truncate max-w-[300px] mt-0.5">
                            {row.notesPreview}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={row.priority}
                          aria-label={`Priority for ${row.title}`}
                          onChange={(e) =>
                            onUpdateNode(row.nodeId, { priority: e.target.value as AtlasPriority })
                          }
                          className="h-7 px-1.5 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] font-mono text-[11px] font-semibold"
                          style={{ color: ATLAS_PRIORITY_META[row.priority].color }}
                        >
                          {(['P1', 'P2', 'P3', 'P4', 'P5'] as AtlasPriority[]).map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={row.status}
                          aria-label={`Status for ${row.title}`}
                          onChange={(e) =>
                            onUpdateNode(row.nodeId, { status: e.target.value as AtlasNodeStatus })
                          }
                          className="h-7 px-1.5 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] text-[11.5px]"
                        >
                          {(Object.keys(ATLAS_STATUS_META) as AtlasNodeStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ATLAS_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11.5px] opacity-80 whitespace-nowrap">
                        {row.owner}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] opacity-70 whitespace-nowrap">
                        {row.timeframe}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11.5px] tabular-nums whitespace-nowrap">
                        {row.progressPct !== null ? `${row.progressPct}%` : '—'}
                        {row.excerptCount > 0 ? ` · ${row.excerptCount} cites` : ''}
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
