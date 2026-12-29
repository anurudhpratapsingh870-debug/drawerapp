import React, { useState } from 'react';
import {
  ChevronDown,
  Code2,
  Diamond,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Frame as FrameIcon,
  Hash,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  MoreHorizontal,
  MousePointerClick,
  Plus,
  Search,
  Square,
  Type,
  Unlock,
  X,
} from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  StudioSegmentedControl,
} from '../ui';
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
  desktopOpen?: boolean;
  onCloseMobile?: () => void;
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
  desktopOpen = true,
  onCloseMobile,
}: FrameLeftRailProps) {
  const [topTab, setTopTab] = useState<'layers' | 'assets'>('layers');
  const [assetTab, setAssetTab] = useState<'kit' | 'components'>('kit');
  const [layerSearch, setLayerSearch] = useState('');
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
      id="frame-layer-panel"
      aria-label="Pages and layers"
      className="frame-layer-panel"
      data-desktop-open={desktopOpen}
      data-mobile-open={mobileOpen}
    >
      {/* Top sticky Layers | Assets switcher */}
      <div className="frame-rail-tabs">
        <StudioSegmentedControl
          size="sm"
          ariaLabel="Frame sidebar view"
          value={topTab}
          onChange={setTopTab}
          options={[
            { id: 'layers', label: 'Layers', testId: 'frame-rail-tab-layers' },
            { id: 'assets', label: 'Assets', testId: 'frame-rail-tab-assets' },
          ]}
        />
        {onCloseMobile && (
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden shrink-0 !w-7 !h-7"
            aria-label="Close layers panel"
            onClick={onCloseMobile}
          >
            <X size={15} strokeWidth={1.75} />
          </Button>
        )}
      </div>

      <div className="frame-layer-scroll velum-thin-scroll">
        {topTab === 'layers' ? (
          <>
            {pages && pages.length > 0 && onSwitchPage && (
              <section className="frame-rail-section" aria-label="Pages">
                <div className="frame-rail-heading">
                  <h2>Pages</h2>
                  {onAddPage && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="!w-6 !h-6"
                      data-testid="frame-add-page-btn"
                      aria-label="Add page"
                      title="Add page"
                      onClick={onAddPage}
                    >
                      <Plus size={13} strokeWidth={1.75} />
                    </Button>
                  )}
                </div>
                {pages.map((page) => (
                  <Button
                    key={page.id}
                    variant="ghost"
                    size="sm"
                    aria-current={page.id === activePageId ? 'page' : undefined}
                    onClick={() => onSwitchPage(page.id)}
                    className="frame-page-row"
                  >
                    <FileText size={13} strokeWidth={1.65} />
                    <span className="min-w-0 truncate">{page.name}</span>
                  </Button>
                ))}
              </section>
            )}

            <section className="frame-rail-section" aria-label="Artboards">
              <div className="frame-rail-heading">
                <h2>
                  Artboards <span className="tabular-nums">{artboardList.length}</span>
                </h2>
              </div>
              <div className="frame-artboard-add-grid">
                {(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`frame-add-${preset}-btn`}
                    aria-label={`Add ${preset} artboard`}
                    title={`Add ${preset} artboard`}
                    onClick={() => onAddArtboard(preset)}
                    className="frame-rail-shortcut capitalize"
                  >
                    +{preset}
                  </button>
                ))}
              </div>

              <div className="space-y-0.5 pt-0.5">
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
                    <Button
                      key={ab.id}
                      variant="ghost"
                      size="sm"
                      onClick={() => onSelectArtboard(ab.id)}
                      aria-current={active}
                      className="frame-page-row"
                    >
                      <FrameIcon size={13} strokeWidth={1.75} />
                      <span className="truncate min-w-0 flex-1 text-left">{ab.name}</span>
                      <span className={`frame-rail-meta shrink-0 ${statusTone}`}>{statusLabel}</span>
                    </Button>
                  );
                })}
              </div>
            </section>

            <section className="frame-rail-tab-content" aria-label="Layers">
              {!selectedArtboard && (
                <EmptyState
                  title="No artboard selected"
                  description="Add an artboard to build your layer stack."
                  actionLabel="Add artboard"
                  onAction={() => onAddArtboard('mobile')}
                />
              )}

              {selectedArtboard &&
                (() => {
                  const flatTree: {
                    node: FrameNode;
                    depth: number;
                    isContainer: boolean;
                    hasChildren: boolean;
                  }[] = [];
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
                  const q = layerSearch.trim().toLowerCase();
                  const visibleTree = q
                    ? flatTree.filter(({ node }) =>
                        node.label.toLowerCase().includes(q) || node.type.toLowerCase().includes(q)
                      )
                    : flatTree;

                  return (
                    <div data-testid="frame-layers-tree" className="space-y-1">
                      <div className="flex items-center justify-between px-1 pb-0.5">
                        <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
                          Layers
                        </span>
                        <span className="frame-rail-meta">
                          {selectedArtboard.nodes.length} · {selectedArtboard.layoutMode}
                        </span>
                      </div>
                      {flatTree.length > 0 && (
                        <div className="relative px-0.5 pb-1">
                          <Search size={12} className="absolute left-2.5 top-[9px] text-[var(--velum-ink-muted)] pointer-events-none" />
                          <input
                            type="search"
                            aria-label="Filter layers"
                            placeholder="Search layers…"
                            value={layerSearch}
                            onChange={(e) => setLayerSearch(e.target.value)}
                            className="w-full h-7 pl-7 pr-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[11.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)]"
                          />
                        </div>
                      )}
                      {flatTree.length === 0 && (
                        <EmptyState
                          title="No layers yet"
                          description="Open Assets to add your first UI component."
                          actionLabel="Open Assets"
                          onAction={() => {
                            setTopTab('assets');
                            setAssetTab('kit');
                          }}
                        />
                      )}
                      {visibleTree.map(({ node, depth, isContainer, hasChildren }, idx) => {
                        const selected =
                          selectedNodeId === node.id || selectedNodeIds.includes(node.id);
                        const isDropTarget = dragOverLayerId === node.id && draggedLayerId !== node.id;
                        const isCollapsed = Boolean(collapsedContainers[node.id]);
                        return (
                          <div
                            key={node.id}
                            data-testid={`frame-layer-row-${node.id}`}
                            style={{ marginLeft: `${Math.min(depth, 4) * 10}px` }}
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
                            className="frame-layer-row group"
                            data-active={selected}
                            data-drop-target={isDropTarget}
                            data-layer-hidden={Boolean(node.hidden)}
                          >
                            {hasChildren ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setCollapsedContainers((prev) => ({
                                    ...prev,
                                    [node.id]: !prev[node.id],
                                  }))
                                }
                                aria-label={isCollapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}
                                aria-expanded={!isCollapsed}
                                className="frame-layer-expand"
                              >
                                <ChevronDown
                                  size={12}
                                  strokeWidth={1.75}
                                  className={isCollapsed ? '-rotate-90 transition-transform' : 'transition-transform'}
                                />
                              </Button>
                            ) : (
                              <span className="frame-layer-expand-space" aria-hidden="true" />
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-pressed={selected}
                              onClick={(e) => onSelectNode(selectedArtboard.id, node.id, e.shiftKey)}
                              className="frame-layer-name"
                            >
                              {node.isMaster || node.masterId ? (
                                <Diamond size={12} strokeWidth={1.75} />
                              ) : isContainer ? (
                                <Hash size={12} strokeWidth={1.75} />
                              ) : node.type === 'metric' || node.type === 'list' ? (
                                <Type size={12} strokeWidth={1.75} />
                              ) : node.type === 'avatar' || node.type === 'hero' ? (
                                <ImageIcon size={12} strokeWidth={1.75} />
                              ) : node.type === 'button' ? (
                                <MousePointerClick size={12} strokeWidth={1.75} />
                              ) : node.type === 'card' || node.type === 'input' || node.type === 'modal' ? (
                                <Square size={12} strokeWidth={1.75} />
                              ) : (
                                <Layers size={12} strokeWidth={1.75} />
                              )}
                              <span className="min-w-0 truncate">{node.label}</span>
                            </Button>

                            {/* Hover-revealed & pinned Eye + Lock controls */}
                            <div
                              className="frame-layer-actions"
                              data-pinned={Boolean(node.hidden || node.locked)}
                            >
                              <button
                                type="button"
                                data-testid={`frame-layer-eye-${node.id}`}
                                onClick={() =>
                                  onUpdateNode(selectedArtboard.id, node.id, { hidden: !node.hidden })
                                }
                                aria-label={node.hidden ? `Show ${node.label}` : `Hide ${node.label}`}
                                title={node.hidden ? 'Show layer' : 'Hide layer'}
                                className={`w-5 h-5 rounded-[4px] flex items-center justify-center cursor-pointer transition-colors ${
                                  node.hidden
                                    ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                                }`}
                              >
                                {node.hidden ? (
                                  <EyeOff size={11} strokeWidth={1.75} />
                                ) : (
                                  <Eye size={11} strokeWidth={1.75} />
                                )}
                              </button>
                              <button
                                type="button"
                                data-testid={`frame-layer-lock-${node.id}`}
                                onClick={() =>
                                  onUpdateNode(selectedArtboard.id, node.id, { locked: !node.locked })
                                }
                                aria-label={node.locked ? `Unlock ${node.label}` : `Lock ${node.label}`}
                                title={node.locked ? 'Unlock layer' : 'Lock layer'}
                                className={`w-5 h-5 rounded-[4px] flex items-center justify-center cursor-pointer transition-colors ${
                                  node.locked
                                    ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                                }`}
                              >
                                {node.locked ? (
                                  <Lock size={11} strokeWidth={1.75} />
                                ) : (
                                  <Unlock size={11} strokeWidth={1.75} />
                                )}
                              </button>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="frame-layer-menu"
                                  aria-label={`Actions for ${node.label}`}
                                  title={`Actions for ${node.label}`}
                                >
                                  <MoreHorizontal size={13} strokeWidth={1.75} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  disabled={idx === 0}
                                  onSelect={() => onReorderNode(selectedArtboard.id, node.id, 'up')}
                                >
                                  Move up
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={idx === flatTree.length - 1}
                                  onSelect={() => onReorderNode(selectedArtboard.id, node.id, 'down')}
                                >
                                  Move down
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() => onDuplicateNode(selectedArtboard.id, node.id)}
                                >
                                  Duplicate
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
            </section>
          </>
        ) : (
          <section className="frame-rail-tab-content space-y-2.5" aria-label="Assets">
            <StudioSegmentedControl
              size="sm"
              ariaLabel="Asset sections"
              value={assetTab}
              onChange={setAssetTab}
              options={[
                { id: 'kit', label: 'UI Kit', testId: 'frame-rail-tab-kit' },
                { id: 'components', label: 'Components', testId: 'frame-rail-tab-components' },
              ]}
            />

            {assetTab === 'kit' ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-[var(--velum-ink-muted)] truncate px-1">
                  Insert into{' '}
                  <strong className="font-semibold text-[var(--velum-ink)]">
                    {selectedArtboard?.name || 'screen'}
                  </strong>
                </p>
                <div className="space-y-0.5">
                  {UI_COMPONENT_KIT.map((kit) => (
                    <button
                      key={kit.type}
                      type="button"
                      data-testid={`frame-kit-${kit.type}`}
                      onClick={() => onInsertComponent(kit.type)}
                      disabled={!selectedArtboard}
                      className="w-full text-left px-2 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer flex items-center justify-between gap-2 group disabled:opacity-45"
                    >
                      <span className="text-[12px] font-medium text-[var(--velum-ink-secondary)] group-hover:text-[var(--velum-ink)] truncate">
                        {kit.name}
                      </span>
                      <span className="text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                        {kit.category}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div data-testid="frame-components-library" className="space-y-2">
                <p className="text-[11px] text-[var(--velum-ink-muted)] leading-snug px-1">
                  Reusable master components sync styling &amp; Code Connect across screens.
                </p>
                {masters.length === 0 ? (
                  <div className="rounded-[8px] border border-dashed border-[var(--velum-border-strong)] p-3 text-[11.5px] text-[var(--velum-ink-muted)]">
                    Select any element and create a master from QA / A11y in the inspector.
                  </div>
                ) : (
                  masters.map((cmp) => (
                    <div
                      key={cmp.id}
                      className="rounded-[8px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-surface-subtle)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[12px] font-semibold truncate flex items-center gap-1">
                          <Diamond size={11} className="text-[var(--velum-accent-brand)] shrink-0" />
                          <span className="truncate">{cmp.name}</span>
                        </span>
                        <span className="text-[10.5px] text-[var(--velum-ink-muted)] tabular-nums shrink-0">
                          {countInstances(cmp.id)}
                        </span>
                      </div>
                      <div className="tabular-nums text-[10.5px] text-[var(--velum-ink-muted)]">
                        {cmp.type} · {cmp.variant} · {cmp.stateVariant}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid={`frame-insert-master-${cmp.id}`}
                          onClick={() => onInsertMasterInstance(cmp.id)}
                          className="calque-btn-secondary !h-7 !text-[11px]"
                        >
                          + Instance
                        </button>
                        <button
                          type="button"
                          onClick={() => onPropagateMaster(cmp.id)}
                          className="calque-btn-secondary !h-7 !text-[11px]"
                        >
                          Sync all
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Libraries footer */}
      {(onOpenTemplates || onOpenImportCode) && (
        <footer className="frame-rail-footer" aria-label="Libraries">
          {onOpenTemplates && (
            <button
              type="button"
              data-testid="frame-open-templates-btn"
              onClick={onOpenTemplates}
              className="frame-rail-shortcut flex-1"
            >
              <LayoutTemplate size={11} strokeWidth={1.75} />
              <span>Libraries</span>
              <ExternalLink size={10} strokeWidth={1.75} className="ml-auto opacity-60" />
            </button>
          )}
          {onOpenImportCode && (
            <button
              type="button"
              data-testid="frame-open-import-btn"
              onClick={onOpenImportCode}
              className="frame-rail-shortcut flex-1"
            >
              <Code2 size={11} strokeWidth={1.75} />
              <span>Import</span>
            </button>
          )}
        </footer>
      )}
    </aside>
  );
}
