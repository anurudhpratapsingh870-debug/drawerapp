import React, { useEffect, useMemo, useState } from 'react';
import type { SceneDocument, SubAppId } from '../../types/excalidraw';
import {
  type BrandKitConfig,
  type UnifiedGraphState,
  type VariableModeId,
  computeWorkspaceLiveVariables,
  loadUnifiedGraphState,
  saveUnifiedGraphState,
  subscribeUnifiedGraphState,
} from '../../utils/unifiedGraphEngine';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import { StudioPopover } from '../ui/StudioPopover';
import { IconCheck } from '../icons/VelumIcons';

export interface StudioBrandGraphButtonProps {
  allScenes: SceneDocument[];
  currentStudio?: SubAppId | 'workspace';
  onJumpToScene?: (sceneId: string) => void;
  onBrandChanged?: (kit: BrandKitConfig) => void;
  compact?: boolean;
}

export function StudioBrandGraphButton({
  allScenes,
  currentStudio = 'workspace',
  onJumpToScene,
  onBrandChanged,
  compact = false,
}: StudioBrandGraphButtonProps) {
  const [open, setOpen] = useState(false);
  const [graphState, setGraphState] = useState<UnifiedGraphState>(() => loadUnifiedGraphState());

  useEffect(() => {
    setGraphState(loadUnifiedGraphState());
    return subscribeUnifiedGraphState(setGraphState);
  }, []);

  const activeKit = useMemo(
    () =>
      graphState.brandKits.find((k) => k.id === graphState.activeBrandKitId) ||
      graphState.brandKits[0],
    [graphState.brandKits, graphState.activeBrandKitId]
  );

  const liveVars = useMemo(
    () => computeWorkspaceLiveVariables(allScenes, activeKit, graphState.customVariables),
    [allScenes, activeKit, graphState.customVariables]
  );

  const updateGraph = (updater: (prev: UnifiedGraphState) => UnifiedGraphState) => {
    setGraphState((prev) => {
      const next = updater(prev);
      saveUnifiedGraphState(next);
      return next;
    });
  };

  return (
    <StudioPopover
      open={open}
      onOpenChange={setOpen}
      align="right"
      widthClass="w-80 p-3"
      ariaLabel="Workspace Brand Kit and Live Graph"
      testId="studio-brand-graph-popover"
      trigger={
        <button
          type="button"
          data-testid={`brand-graph-trigger-${currentStudio}`}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title={`Active Brand Kit: ${activeKit.name} (${graphState.variableMode})`}
          className="calque-btn-secondary !h-[28px] !px-2 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
            style={{ backgroundColor: activeKit.primaryColor }}
          />
          <span className={compact ? 'sm:hidden text-[11.5px] font-medium' : 'hidden'}>
            Brand
          </span>
          <span
            className={
              compact
                ? 'hidden sm:inline text-[11.5px] max-w-[96px] truncate'
                : 'text-[11.5px] max-w-[120px] truncate'
            }
          >
            {activeKit.name}
          </span>
        </button>
      }
    >
      <div className="space-y-3 text-[12px] text-[var(--velum-ink)]">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold text-[12.5px]">Unified Brand &amp; Graph</div>
            <div className="text-[11px] text-[var(--velum-ink-muted)]">
              Synced live across all 8 Calque studios
            </div>
          </div>
          <div className="inline-flex rounded-[7px] bg-[var(--velum-surface-muted)] p-0.5 border border-[var(--velum-border)]">
            {(['light', 'dark', 'brand'] as VariableModeId[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateGraph((prev) => ({ ...prev, variableMode: mode }))}
                className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold uppercase cursor-pointer ${
                  graphState.variableMode === mode
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                    : 'text-[var(--velum-ink-muted)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Brand Kit
          </div>
          <div className="grid grid-cols-1 gap-1">
            {graphState.brandKits.map((kit) => {
              const isActive = kit.id === activeKit.id;
              return (
                <button
                  key={kit.id}
                  type="button"
                  data-testid={`brand-kit-select-${kit.id}`}
                  onClick={() => {
                    updateGraph((prev) => ({ ...prev, activeBrandKitId: kit.id }));
                    onBrandChanged?.(kit);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[8px] border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isActive
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] font-semibold'
                      : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: kit.primaryColor }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: kit.accentColor }}
                    />
                    <span className="truncate">{kit.name}</span>
                  </span>
                  {isActive && <IconCheck size={13} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Live Cross-Studio Variables
          </div>
          <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto velum-thin-scroll pr-0.5">
            {liveVars.slice(0, 6).map((v) => (
              <div
                key={v.key}
                className="px-2 py-1 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
              >
                <div className="font-mono text-[10px] text-[var(--velum-ink-muted)] truncate">
                  ${v.key}
                </div>
                <div className="font-semibold text-[11.5px] truncate">{v.value}</div>
              </div>
            ))}
          </div>
        </div>

        {onJumpToScene && allScenes.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-[var(--velum-border)]">
            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Open Studio Board
            </div>
            <div className="max-h-28 overflow-y-auto velum-thin-scroll space-y-0.5">
              {allScenes
                .filter((s) => !s.isTrashed)
                .slice(0, 8)
                .map((s) => {
                  const sub = resolveSceneSubApp(s);
                  const def = SUB_APP_DEFINITIONS[sub];
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onJumpToScene(s.id);
                      }}
                      className="w-full px-2 py-1 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="truncate font-medium">{s.title}</span>
                      <span className="font-mono text-[10px] text-[var(--velum-ink-muted)] shrink-0">
                        {def.name}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </StudioPopover>
  );
}
