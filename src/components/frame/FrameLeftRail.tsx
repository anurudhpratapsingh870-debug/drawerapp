import React, { useState } from 'react';
import {
  DevicePresetId,
  FrameArtboard,
  FrameNode,
  FrameNodeType,
  FramePage,
  FrameState,
  UI_COMPONENT_KIT,
} from '../../utils/frameEngine';
import { getChildNodes, getRootNodes } from '../../utils/frameStudioPro';

interface FrameLeftRailProps {
  state: FrameState;
  pages?: FramePage[];
  activePageId?: string;
  visibleArtboards?: FrameArtboard[];
  selectedArtboard: FrameArtboard | null;
  selectedNodeId: string | null;
  selectedNodeIds?: string[];
  onSwitchPage?: (pageId: string) => void;
  onAddPage?: () => void;
  onAddArtboard: (preset: DevicePresetId) => void;
  onSelectArtboard: (artboardId: string) => void;
  onSelectNode: (artboardId: string, nodeId: string, additive?: boolean) => void;
  onInsertComponent: (kitType: FrameNodeType) => void;
  onReorderNode: (artboardId: string, nodeId: string, direction: 'up' | 'down') => void;
  onMoveLayerStack?: (artboardId: string, sourceNodeId: string, targetNodeId: string) => void;
  onReparentLayer?: (artboardId: string, sourceNodeId: string, targetParentId: string | null) => void;
  onDuplicateNode: (artboardId: string, nodeId: string) => void;
  onUpdateNode: (artboardId: string, nodeId: string, patch: Partial<FrameNode>) => void;
  onInsertMasterInstance: (masterId: string) => void;
  onPropagateMaster: (masterId: string) => void;
  onOpenTemplates?: () => void;
  onOpenImportCode?: () => void;
  mobileOpen?: boolean;
}

export function FrameLeftRail({
  state,
  pages,
  activePageId,
  visibleArtboards,
  selectedArtboard,
  selectedNodeId,
  selectedNodeIds = [],
  onSwitchPage,
  onAddPage,
  onAddArtboard,
  onSelectArtboard,
  onSelectNode,
  onInsertComponent,
  onReorderNode,
  onMoveLayerStack,
  onReparentLayer,
  onDuplicateNode,
  onUpdateNode,
  onInsertMasterInstance,
  onPropagateMaster,
  onOpenTemplates,
  onOpenImportCode,
  mobileOpen = false,
}: FrameLeftRailProps) {
  const [railTab, setRailTab] = useState<'kit' | 'layers' | 'components'>('kit');
  const [draggedLayerId, setDraggedLayerId] = useState<string | null>(null);
  const [dragOverLayerId, setDragOverLayerId] = useState<string | null>(null);
  const [collapsedContainers, setCollapsedContainers] = useState<Record<string, boolean>>({});
  const masters = state.components || [];
  const artboardList = visibleArtboards || state.artboards;

  const countInstances = (masterId: string) =>
    state.artboards.reduce(
      (sum, ab) => sum + ab.nodes.filter((n) => n.masterId === masterId).length,
      0
    );

  return (
    <aside
      data-testid="frame-left-rail"
      className={`${
        mobileOpen
          ? 'flex fixed top-[44px] bottom-0 left-0 z-40 shadow-[var(--shadow-l3)]'
          : 'hidden md:flex'
      } w-[240px] shrink-0 border-r border-[var(--velum-border)] bg-[var(--velum-surface)] flex-col overflow-hidden`}
    >
      {/* Pages Strip */}
      {pages && pages.length > 0 && onSwitchPage && (
        <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Pages</span>
            {onAddPage && (
              <button
                type="button"
                data-testid="frame-add-page-btn"
                onClick={onAddPage}
                className="text-[11px] font-medium text-[var(--velum-accent-ink)] hover:underline cursor-pointer"
              >
                + Page
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {pages.map((p) => {
              const isAct = p.id === activePageId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchPage(p.id)}
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-medium truncate max-w-full cursor-pointer transition-colors ${
                    isAct
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                      : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Artboards Section */}
      <div className="p-3 border-b border-[var(--velum-border)] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
            Artboards ({artboardList.length})
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => (
            <button
              key={preset}
              type="button"
              data-testid={`frame-add-${preset}-btn`}
              onClick={() => onAddArtboard(preset)}
              className="h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)] hover:text-[var(--velum-accent-ink)] text-[11px] font-medium capitalize cursor-pointer whitespace-nowrap transition-colors"
            >
              + {preset}
            </button>
          ))}
        </div>

        {(onOpenTemplates || onOpenImportCode) && (
          <div className="grid grid-cols-2 gap-1">
            {onOpenTemplates && (
              <button
                type="button"
                data-testid="frame-open-templates-btn"
                onClick={onOpenTemplates}
                className="h-6.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 hover:border-[var(--velum-accent-brand)] hover:text-[var(--velum-accent-ink)] text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
              >
                Templates
              </button>
            )}
            {onOpenImportCode && (
              <button
                type="button"
                data-testid="frame-open-import-btn"
                onClick={onOpenImportCode}
                className="h-6.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 hover:border-[var(--velum-accent-brand)] hover:text-[var(--velum-accent-ink)] text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
              >
                Import code
              </button>
            )}
          </div>
        )}

        <div className="max-h-36 overflow-y-auto velum-thin-scroll space-y-1 pt-0.5">
          {artboardList.map((ab) => {
            const active = selectedArtboard?.id === ab.id;
            const statusLabel =
              ab.devStatus === 'ready-for-dev'
                ? 'Ready'
                : ab.devStatus === 'in-review'
                ? 'Review'
                : 'Draft';
            const statusTone =
              ab.devStatus === 'ready-for-dev'
                ? 'text-[var(--velum-pine)]'
                : ab.devStatus === 'in-review'
                ? 'text-[var(--velum-brass)]'
                : 'text-[var(--velum-ink-muted)]';
            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => onSelectArtboard(ab.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                }`}
              >
                <span className="truncate min-w-0 flex-1">{ab.name}</span>
                <span className="flex items-center gap-1.5 shrink-0 text-[10.5px] tabular-nums">
                  <span className={statusTone}>{statusLabel}</span>
                  <span className="text-[var(--velum-ink-muted)]">{ab.nodes.length}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Left Rail Tab Switcher: Kit · Layers · Components */}
      <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60">
        <div className="calque-segment-track w-full grid grid-cols-3">
        {(
          [
            { id: 'kit', label: 'UI Kit' },
            { id: 'layers', label: 'Layers' },
            { id: 'components', label: `Comp (${masters.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`frame-rail-tab-${tab.id}`}
            data-active={railTab === tab.id ? 'true' : 'false'}
            onClick={() => setRailTab(tab.id)}
            className="calque-segment-btn !px-1 !text-[11px] truncate"
          >
            {tab.label}
          </button>
        ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-2">
        {railTab === 'kit' && (
          <>
            <p className="text-[11px] text-[var(--velum-ink-muted)] truncate">
              Insert into{' '}
              <strong className="font-semibold text-[var(--velum-ink)]">{selectedArtboard?.name || 'screen'}</strong>
            </p>
            <div className="space-y-0.5">
              {UI_COMPONENT_KIT.map((kit) => (
                <button
                  key={kit.type}
                  type="button"
                  data-testid={`frame-kit-${kit.type}`}
                  onClick={() => onInsertComponent(kit.type)}
                  className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer flex items-center justify-between gap-2 group"
                >
                  <span className="text-[12.5px] font-medium tracking-normal text-[var(--velum-ink-secondary)] group-hover:text-[var(--velum-ink)] truncate">{kit.name}</span>
                  <span className="text-[11px] tracking-normal text-[var(--velum-ink-muted)] shrink-0">{kit.category}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {railTab === 'layers' && selectedArtboard && (() => {
          const flatTree: { node: FrameNode; depth: number; isContainer: boolean; hasChildren: boolean }[] = [];
          const visit = (nodes: FrameNode[], depth: number) => {
            for (const n of nodes) {
              const isC = Boolean(n.isContainer || n.type === 'container');
              const kids = isC ? getChildNodes(selectedArtboard, n.id) : [];
              flatTree.push({ node: n, depth, isContainer: isC, hasChildren: kids.length > 0 });
              if (isC && kids.length > 0 && !collapsedContainers[n.id]) {
                visit(kids, depth + 1);
              }
            }
          };
          visit(getRootNodes(selectedArtboard), 0);

          return (
          <div data-testid="frame-layers-tree" className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)]">
              <span className="font-medium">
                {selectedArtboard.nodes.length} layers · {selectedArtboard.layoutMode}
              </span>
              <span className="opacity-80">Drag to nest</span>
            </div>
            {flatTree.map(({ node, depth, isContainer, hasChildren }, idx) => {
              const selected =
                selectedNodeId === node.id || selectedNodeIds.includes(node.id);
              const isDropTarget = dragOverLayerId === node.id && draggedLayerId !== node.id;
              const isCollapsed = Boolean(collapsedContainers[node.id]);
              return (
                <div
                  key={node.id}
                  data-testid={`frame-layer-row-${node.id}`}
                  style={{ marginLeft: `${Math.min(depth, 4) * 12}px` }}
                  draggable
                  onDragStart={(e) => {
                    setDraggedLayerId(node.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', node.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverLayerId !== node.id) setDragOverLayerId(node.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverLayerId === node.id) setDragOverLayerId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const srcId = draggedLayerId || e.dataTransfer.getData('text/plain');
                    setDraggedLayerId(null);
                    setDragOverLayerId(null);
                    if (srcId && srcId !== node.id) {
                      if (isContainer && onReparentLayer) {
                        onReparentLayer(selectedArtboard.id, srcId, node.id);
                      } else if (onMoveLayerStack) {
                        onMoveLayerStack(selectedArtboard.id, srcId, node.id);
                      }
                    }
                  }}
                  onDragEnd={() => {
                    setDraggedLayerId(null);
                    setDragOverLayerId(null);
                  }}
                  className={`group rounded-[6px] border px-2 py-1.5 text-[11.5px] space-y-1 transition-colors ${
                    isDropTarget
                      ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-soft)]'
                      : selected
                      ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-soft)]/70'
                      : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]/60'
                  } ${node.hidden ? 'opacity-45' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={(e) =>
                        onSelectNode(selectedArtboard.id, node.id, e.shiftKey)
                      }
                      className="text-left min-w-0 flex-1 flex items-center gap-1.5 cursor-pointer"
                    >
                      <span
                        className="text-[var(--velum-ink-muted)] opacity-50 group-hover:opacity-100 cursor-grab tabular-nums text-[11px] shrink-0"
                        title="Drag to reorder layer z-index"
                      >
                        ⋮⋮
                      </span>
                      {hasChildren && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCollapsedContainers((prev) => ({
                              ...prev,
                              [node.id]: !prev[node.id],
                            }));
                          }}
                          aria-label={isCollapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}
                          className="w-4 h-4 flex items-center justify-center rounded-[3px] hover:bg-[var(--velum-surface-muted)] text-[10px] shrink-0"
                        >
                          {isCollapsed ? '▸' : '▾'}
                        </button>
                      )}
                      {node.isMaster ? (
                        <span
                          className="tabular-nums text-[11px] text-[var(--velum-accent-brand)] shrink-0"
                          title="Master Component"
                        >
                          ◆
                        </span>
                      ) : node.masterId ? (
                        <span
                          className="tabular-nums text-[11px] text-[var(--velum-accent-brand)] shrink-0"
                          title="Component Instance"
                        >
                          ◇
                        </span>
                      ) : isContainer ? (
                        <span
                          className="tabular-nums text-[10.5px] text-[var(--velum-ink-muted)] shrink-0"
                          title="Auto-Layout Container"
                        >
                          #
                        </span>
                      ) : null}
                      <span className="truncate font-medium">{node.label}</span>
                    </button>

                    {/* Hover-revealed & pinned Eye (visibility) + Lock quick SVG icons */}
                    <div
                      className={`flex items-center gap-0.5 shrink-0 ${
                        node.hidden || node.locked
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                      } transition-opacity`}
                    >
                      <button
                        type="button"
                        data-testid={`frame-layer-eye-${node.id}`}
                        onClick={() =>
                          onUpdateNode(selectedArtboard.id, node.id, { hidden: !node.hidden })
                        }
                        aria-label={node.hidden ? `Show ${node.label}` : `Hide ${node.label}`}
                        title={node.hidden ? 'Show layer' : 'Hide layer'}
                        className={`w-6 h-6 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
                          node.hidden
                            ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          {node.hidden ? (
                            <>
                              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                              <line x1="1" y1="1" x2="23" y2="23" />
                            </>
                          ) : (
                            <>
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </>
                          )}
                        </svg>
                      </button>
                      <button
                        type="button"
                        data-testid={`frame-layer-lock-${node.id}`}
                        onClick={() =>
                          onUpdateNode(selectedArtboard.id, node.id, { locked: !node.locked })
                        }
                        aria-label={node.locked ? `Unlock ${node.label}` : `Lock ${node.label}`}
                        title={node.locked ? 'Unlock layer' : 'Lock layer'}
                        className={`w-6 h-6 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
                          node.locked
                            ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          {node.locked ? (
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          ) : (
                            <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                          )}
                        </svg>
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1 tabular-nums text-[11px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderNode(selectedArtboard.id, node.id, 'up')}
                        aria-label={`Move ${node.label} up`}
                        className="px-1.5 py-0.5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface)] disabled:opacity-35 cursor-pointer hover:border-[var(--velum-border-strong)]"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === flatTree.length - 1}
                        onClick={() => onReorderNode(selectedArtboard.id, node.id, 'down')}
                        aria-label={`Move ${node.label} down`}
                        className="px-1.5 py-0.5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface)] disabled:opacity-35 cursor-pointer hover:border-[var(--velum-border-strong)]"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateNode(selectedArtboard.id, node.id)}
                        aria-label={`Duplicate ${node.label}`}
                        className="px-1.5 py-0.5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface)] cursor-pointer hover:border-[var(--velum-border-strong)]"
                      >
                        Dup
                      </button>
                    </div>
                    <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      {node.sticky && node.sticky !== 'none' ? `pin:${node.sticky} · ` : ''}
                      {node.type}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          );
        })()}

        {railTab === 'components' && (
          <div data-testid="frame-components-library" className="space-y-2">
            <p className="text-[11px] text-[var(--velum-ink-muted)] leading-snug">
              Reusable Master Components propagate styling &amp; Code Connect across all screens.
            </p>
            {masters.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[var(--velum-border)] p-3 text-[11.5px] text-[var(--velum-ink-muted)]">
                Select any element and click &ldquo;Create Master&rdquo; in the Inspector.
              </div>
            ) : (
              masters.map((cmp) => (
                <div
                  key={cmp.id}
                  className="rounded-[8px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-surface-muted)]/55"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-semibold truncate">
                      <span className="text-[var(--velum-accent-brand)] mr-1">◆</span>
                      {cmp.name}
                    </span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                      {countInstances(cmp.id)} uses
                    </span>
                  </div>
                  <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                    {cmp.type} · {cmp.variant} · {cmp.stateVariant} · {cmp.sizeVariant}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid={`frame-insert-master-${cmp.id}`}
                      onClick={() => onInsertMasterInstance(cmp.id)}
                      className="calque-btn-primary !h-7 !text-[11px]"
                    >
                      + Instance
                    </button>
                    <button
                      type="button"
                      onClick={() => onPropagateMaster(cmp.id)}
                      className="calque-btn-secondary !h-7 !text-[11px]"
                    >
                      Sync All
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
