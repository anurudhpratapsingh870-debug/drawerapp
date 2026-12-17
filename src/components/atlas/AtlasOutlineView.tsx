import React, { useMemo } from 'react';
import {
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasNode,
  AtlasState,
  computeNodeRollupStats,
  getChildrenOf,
  getFocusBranchVisibleIds,
  getMatchingFilterNodeIds,
} from '../../utils/atlasEngine';
import { IconPlus } from '../icons/VelumIcons';

interface AtlasOutlineViewProps {
  state: AtlasState;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<AtlasNode>) => void;
  onAddChild: (parentId: string) => void;
  onAddSibling: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onReorderSibling: (nodeId: string, delta: -1 | 1) => void;
  onIndentNode: (nodeId: string) => void;
  onOutdentNode: (nodeId: string) => void;
}

interface OutlineRow {
  node: AtlasNode;
  depth: number;
  hasChildren: boolean;
}

export function AtlasOutlineView({
  state,
  selectedNodeId,
  onSelectNode,
  onUpdateNode,
  onAddChild,
  onAddSibling,
  onToggleCollapse,
  onReorderSibling,
  onIndentNode,
  onOutdentNode,
}: AtlasOutlineViewProps) {
  const focusVisible = useMemo(() => getFocusBranchVisibleIds(state), [state]);
  const filterMatched = useMemo(() => getMatchingFilterNodeIds(state), [state]);
  const rollups = useMemo(() => computeNodeRollupStats(state), [state]);

  const rows = useMemo(() => {
    const out: OutlineRow[] = [];
    const root = state.nodes.find((n) => n.id === state.rootId) || state.nodes[0];
    if (!root) return out;

    const visit = (node: AtlasNode, depth: number) => {
      const kids = getChildrenOf(state.nodes, node.id);
      out.push({ node, depth, hasChildren: kids.length > 0 });
      if (!node.collapsed) {
        for (const child of kids) {
          visit(child, depth + 1);
        }
      }
    };
    visit(root, 0);
    return out;
  }, [state.nodes, state.rootId]);

  return (
    <div
      data-testid="atlas-outline-view"
      className="flex-1 overflow-y-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 sm:p-8"
    >
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="pb-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-60">
              Linear Hierarchy Outline · Keyboard Synchronized
            </div>
            <p className="text-[12.5px] opacity-75 mt-1">
              <span className="font-mono font-semibold">Tab</span> child ·{' '}
              <span className="font-mono font-semibold">Enter</span> sibling ·{' '}
              <span className="font-mono font-semibold">Shift+Tab</span> outdent ·{' '}
              <span className="font-mono font-semibold">Alt+↑/↓</span> reorder
            </p>
          </div>
          <span className="font-mono text-[11px] opacity-65 tabular-nums">
            {rows.length} visible of {state.nodes.length} nodes
          </span>
        </div>

        <div className="divide-y divide-[#e6e6e6]/70 dark:divide-[#2a2a2e]/70">
          {rows.map(({ node, depth, hasChildren }) => {
            const isSelected = selectedNodeId === node.id;
            const statusMeta = ATLAS_STATUS_META[node.status];
            const priorityMeta = node.priority ? ATLAS_PRIORITY_META[node.priority] : null;
            const rollup = rollups[node.id];
            const isDimmed =
              (focusVisible && !focusVisible.has(node.id)) ||
              (filterMatched && !filterMatched.has(node.id));

            return (
              <div
                key={node.id}
                data-testid={`atlas-outline-row-${node.id}`}
                onClick={() => onSelectNode(node.id)}
                style={{ paddingLeft: `${depth * 24 + 8}px` }}
                className={`py-2.5 pr-3 flex items-center justify-between gap-2 rounded-[8px] transition-opacity cursor-pointer group ${
                  isSelected
                    ? 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                    : 'hover:bg-[#f7f7f5]/60 dark:hover:bg-[#141416]'
                } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {hasChildren ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleCollapse(node.id);
                      }}
                      aria-label={node.collapsed ? 'Expand branch' : 'Collapse branch'}
                      className="w-5 h-5 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10px] font-mono flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      {node.collapsed ? '+' : '−'}
                    </button>
                  ) : (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 ml-1.5 mr-1 border border-[#000000]/20"
                      style={{ backgroundColor: node.color }}
                    />
                  )}

                  {priorityMeta && (
                    <span
                      className="font-mono text-[10px] font-bold shrink-0"
                      style={{ color: priorityMeta.color }}
                    >
                      {node.priority}
                    </span>
                  )}

                  <input
                    type="text"
                    value={node.title}
                    aria-label={`Outline title for ${node.title}`}
                    onFocus={() => onSelectNode(node.id)}
                    onChange={(e) => onUpdateNode(node.id, { title: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && e.shiftKey) {
                        e.preventDefault();
                        onOutdentNode(node.id);
                      } else if (e.key === 'Tab') {
                        e.preventDefault();
                        onAddChild(node.id);
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        onAddSibling(node.id);
                      } else if (e.altKey && e.key === 'ArrowUp') {
                        e.preventDefault();
                        onReorderSibling(node.id, -1);
                      } else if (e.altKey && e.key === 'ArrowDown') {
                        e.preventDefault();
                        onReorderSibling(node.id, 1);
                      }
                    }}
                    className={`min-w-0 flex-1 bg-transparent focus:outline-none ${
                      depth === 0
                        ? 'text-[16px] font-bold'
                        : depth === 1
                        ? 'text-[14px] font-semibold'
                        : 'text-[13px] font-medium'
                    }`}
                  />
                </div>

                <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] opacity-65 shrink-0 tabular-nums">
                  {rollup && rollup.progressPct !== null && (
                    <span>{rollup.progressPct}%</span>
                  )}
                  <span>{node.owner}</span>
                  <span aria-hidden="true">·</span>
                  <span>{statusMeta.label}</span>
                </div>

                {depth > 0 && (
                  <div className="hidden md:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderSibling(node.id, -1);
                      }}
                      title="Move up (Alt+Up)"
                      aria-label={`Move ${node.title} up`}
                      className="w-6 h-6 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10px] font-mono cursor-pointer"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderSibling(node.id, 1);
                      }}
                      title="Move down (Alt+Down)"
                      aria-label={`Move ${node.title} down`}
                      className="w-6 h-6 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10px] font-mono cursor-pointer"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onIndentNode(node.id);
                      }}
                      title="Nest under previous sibling"
                      aria-label={`Indent ${node.title}`}
                      className="w-6 h-6 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10px] font-mono cursor-pointer"
                    >
                      →
                    </button>
                    {depth > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOutdentNode(node.id);
                        }}
                        title="Outdent (Shift+Tab)"
                        aria-label={`Outdent ${node.title}`}
                        className="w-6 h-6 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10px] font-mono cursor-pointer"
                      >
                        ←
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddChild(node.id);
                  }}
                  title="Add child branch"
                  className="h-7 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <IconPlus size={10} />
                  <span>Child</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
