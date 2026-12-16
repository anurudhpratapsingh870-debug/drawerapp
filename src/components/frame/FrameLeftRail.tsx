import React, { useState } from 'react';
import {
  DevicePresetId,
  FrameArtboard,
  FrameNode,
  FrameNodeType,
  FrameState,
  UI_COMPONENT_KIT,
} from '../../utils/frameEngine';

interface FrameLeftRailProps {
  state: FrameState;
  selectedArtboard: FrameArtboard | null;
  selectedNodeId: string | null;
  onAddArtboard: (preset: DevicePresetId) => void;
  onSelectArtboard: (artboardId: string) => void;
  onSelectNode: (artboardId: string, nodeId: string) => void;
  onInsertComponent: (kitType: FrameNodeType) => void;
  onReorderNode: (artboardId: string, nodeId: string, direction: 'up' | 'down') => void;
  onDuplicateNode: (artboardId: string, nodeId: string) => void;
  onUpdateNode: (artboardId: string, nodeId: string, patch: Partial<FrameNode>) => void;
  onInsertMasterInstance: (masterId: string) => void;
  onPropagateMaster: (masterId: string) => void;
}

export function FrameLeftRail({
  state,
  selectedArtboard,
  selectedNodeId,
  onAddArtboard,
  onSelectArtboard,
  onSelectNode,
  onInsertComponent,
  onReorderNode,
  onDuplicateNode,
  onUpdateNode,
  onInsertMasterInstance,
  onPropagateMaster,
}: FrameLeftRailProps) {
  const [railTab, setRailTab] = useState<'kit' | 'layers' | 'components'>('kit');
  const masters = state.components || [];

  const countInstances = (masterId: string) =>
    state.artboards.reduce(
      (sum, ab) => sum + ab.nodes.filter((n) => n.masterId === masterId).length,
      0
    );

  return (
    <aside className="hidden md:flex w-[248px] shrink-0 border-r border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex-col overflow-hidden">
      {/* Artboards Section */}
      <div className="p-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
            Artboards ({state.artboards.length})
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => (
            <button
              key={preset}
              type="button"
              data-testid={`frame-add-${preset}-btn`}
              onClick={() => onAddArtboard(preset)}
              className="h-7 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium capitalize cursor-pointer"
            >
              + {preset}
            </button>
          ))}
        </div>

        <div className="max-h-36 overflow-y-auto space-y-1 pt-0.5">
          {state.artboards.map((ab) => {
            const active = selectedArtboard?.id === ab.id;
            const statusDot =
              ab.devStatus === 'ready-for-dev'
                ? 'bg-[#16a34a]'
                : ab.devStatus === 'in-review'
                ? 'bg-[#d97706]'
                : 'bg-[#a1a1aa]';
            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => onSelectArtboard(ab.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                    : 'hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23]'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot}`}
                    title={ab.devStatus || 'draft'}
                  />
                  <span className="truncate">{ab.name}</span>
                </span>
                <span className="font-mono text-[10px] opacity-65 shrink-0 tabular-nums">
                  {ab.nodes.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Left Rail Tab Switcher: Kit · Layers · Components */}
      <div className="px-3 py-2 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#111113] grid grid-cols-3 gap-1">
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
            onClick={() => setRailTab(tab.id)}
            className={`h-7 rounded-[6px] text-[11px] font-medium cursor-pointer truncate px-1 ${
              railTab === tab.id
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {railTab === 'kit' && (
          <>
            <p className="text-[11px] opacity-60 leading-snug">
              Click to insert into{' '}
              <strong className="font-semibold">{selectedArtboard?.name || 'screen'}</strong>.
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {UI_COMPONENT_KIT.map((kit) => (
                <button
                  key={kit.type}
                  type="button"
                  data-testid={`frame-kit-${kit.type}`}
                  onClick={() => onInsertComponent(kit.type)}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] bg-[#f7f7f5]/60 dark:bg-[#1b1b1f]/70 transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <span className="text-[12px] font-medium truncate">{kit.name}</span>
                  <span className="font-mono text-[10px] opacity-55 shrink-0">{kit.category}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {railTab === 'layers' && selectedArtboard && (
          <div data-testid="frame-layers-tree" className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase opacity-60">
              {selectedArtboard.nodes.length} Layers · {selectedArtboard.layoutMode}
            </div>
            {selectedArtboard.nodes.map((node, idx) => {
              const selected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  className={`rounded-[8px] border px-2 py-1.5 text-[11.5px] space-y-1 ${
                    selected
                      ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                      : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                  } ${node.hidden ? 'opacity-45' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectNode(selectedArtboard.id, node.id)}
                      className="text-left min-w-0 flex-1 flex items-center gap-1.5 cursor-pointer"
                    >
                      {node.isMaster ? (
                        <span className="font-mono text-[10px] text-[#2563eb]" title="Master Component">
                          ◆
                        </span>
                      ) : node.masterId ? (
                        <span className="font-mono text-[10px] text-[#2563eb]" title="Component Instance">
                          ◇
                        </span>
                      ) : null}
                      <span className="truncate font-medium">{node.label}</span>
                    </button>
                    <span className="font-mono text-[9.5px] opacity-55 shrink-0">{node.type}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderNode(selectedArtboard.id, node.id, 'up')}
                        aria-label={`Move ${node.label} up`}
                        className="px-1.5 py-0.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] disabled:opacity-35 cursor-pointer"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedArtboard.nodes.length - 1}
                        onClick={() => onReorderNode(selectedArtboard.id, node.id, 'down')}
                        aria-label={`Move ${node.label} down`}
                        className="px-1.5 py-0.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] disabled:opacity-35 cursor-pointer"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateNode(selectedArtboard.id, node.id)}
                        aria-label={`Duplicate ${node.label}`}
                        className="px-1.5 py-0.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] cursor-pointer"
                      >
                        Dup
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateNode(selectedArtboard.id, node.id, { hidden: !node.hidden })
                        }
                        aria-label={node.hidden ? `Show ${node.label}` : `Hide ${node.label}`}
                        className="px-1.5 py-0.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] cursor-pointer"
                      >
                        {node.hidden ? 'Show' : 'Hide'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateNode(selectedArtboard.id, node.id, { locked: !node.locked })
                        }
                        aria-label={node.locked ? `Unlock ${node.label}` : `Lock ${node.label}`}
                        className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                          node.locked
                            ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                            : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                        }`}
                      >
                        {node.locked ? 'Locked' : 'Lock'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {railTab === 'components' && (
          <div data-testid="frame-components-library" className="space-y-2">
            <p className="text-[11px] opacity-65 leading-snug">
              Reusable Master Components propagate styling &amp; Code Connect across all screens.
            </p>
            {masters.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[#e6e6e6] dark:border-[#2a2a2e] p-3 text-[11.5px] opacity-65">
                Select any element and click &ldquo;Create Master&rdquo; in the Inspector.
              </div>
            ) : (
              masters.map((cmp) => (
                <div
                  key={cmp.id}
                  className="rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 space-y-2 bg-[#f7f7f5]/60 dark:bg-[#1b1b1f]/60"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-semibold truncate">
                      <span className="text-[#2563eb] mr-1">◆</span>
                      {cmp.name}
                    </span>
                    <span className="font-mono text-[10px] opacity-60 tabular-nums">
                      {countInstances(cmp.id)} uses
                    </span>
                  </div>
                  <div className="font-mono text-[10px] opacity-65">
                    {cmp.type} · {cmp.variant} · {cmp.stateVariant} · {cmp.sizeVariant}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid={`frame-insert-master-${cmp.id}`}
                      onClick={() => onInsertMasterInstance(cmp.id)}
                      className="h-7 rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold cursor-pointer"
                    >
                      + Instance
                    </button>
                    <button
                      type="button"
                      onClick={() => onPropagateMaster(cmp.id)}
                      className="h-7 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] font-medium cursor-pointer"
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
