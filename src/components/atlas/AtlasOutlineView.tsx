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
  compact?: boolean;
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
  compact = false,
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

  if (compact) return (
    <nav aria-label="Map branches" className="atlas-tree velum-thin-scroll">
      {rows.map(({node, depth, hasChildren}) => (
        <div key={node.id} style={{paddingInlineStart: Math.min(depth, 8) * 12}}>
          {hasChildren ? <button type="button" aria-expanded={!node.collapsed} aria-label={(node.collapsed ? "Expand " : "Collapse ") + node.title} onClick={() => onToggleCollapse(node.id)}>{node.collapsed ? "›" : "⌄"}</button> : <span aria-hidden>·</span>}
          <button type="button" className="min-w-0 truncate" aria-current={selectedNodeId === node.id} onClick={() => onSelectNode(node.id)}>{node.title}</button>
        </div>
      ))}
    </nav>
  );

  return (
    <div
      data-testid="atlas-outline-view"
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-5 sm:p-8"
    >
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="pb-4 border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
              Outline
            </div>
            <p className="text-[12.5px] text-[var(--velum-ink-secondary)] mt-1">
              <span className="tabular-nums font-semibold text-[var(--velum-ink)]">Tab</span> child ·{' '}
              <span className="tabular-nums font-semibold text-[var(--velum-ink)]">Enter</span> sibling ·{' '}
              <span className="tabular-nums font-semibold text-[var(--velum-ink)]">Shift+Tab</span> outdent ·{' '}
              <span className="font-mono font-semibold text-[var(--velum-ink)]">Alt+↑/↓</span> reorder
            </p>
          </div>
          <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
            {rows.length} visible of {state.nodes.length} nodes
          </span>
        </div>

        <div className="divide-y divide-[var(--velum-border)]/70">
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
                    ? 'bg-[var(--velum-accent-soft)]'
                    : 'hover:bg-[var(--velum-surface-muted)]/60'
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
                      className="w-5 h-5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] tabular-nums flex items-center justify-center shrink-0 cursor-pointer hover:border-[var(--velum-border-strong)]"
                    >
                      {node.collapsed ? '+' : '−'}
                    </button>
                  ) : (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 ml-1.5 mr-1 border border-black/15"
                      style={{ backgroundColor: node.color }}
                    />
                  )}

                  {priorityMeta && (
                    <span
                      className="tabular-nums text-[11px] font-bold shrink-0"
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

                <div className="hidden sm:flex items-center gap-2 text-[11px] text-[var(--velum-ink-muted)] shrink-0 tabular-nums">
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
                      className="w-6 h-6 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11px] tabular-nums cursor-pointer"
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
                      className="w-6 h-6 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11px] tabular-nums cursor-pointer"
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
                      className="w-6 h-6 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11px] tabular-nums cursor-pointer"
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
                        className="w-6 h-6 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11px] tabular-nums cursor-pointer"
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
                  className="calque-btn-secondary !h-7 !px-2 !text-[11px] shrink-0"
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
