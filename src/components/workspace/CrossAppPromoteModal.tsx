import React, { useEffect } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import {
  CrossAppBridgeId,
  getAvailableBridgesForScene,
} from '../../utils/crossAppBridgeEngine';
import { IconArrowRight, IconClose, VelumStudioEmblem } from '../icons/VelumIcons';

export interface CrossAppPromoteModalProps {
  scene: SceneDocument | null;
  onClose: () => void;
  onRunBridge: (scene: SceneDocument, bridgeId: CrossAppBridgeId) => void;
}

export function CrossAppPromoteModal({
  scene,
  onClose,
  onRunBridge,
}: CrossAppPromoteModalProps) {
  useEffect(() => {
    if (!scene) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene, onClose]);

  if (!scene) return null;

  const sourceApp = resolveSceneSubApp(scene);
  const sourceDef = SUB_APP_DEFINITIONS[sourceApp];
  const bridges = getAvailableBridgesForScene(scene);
  const activeCount = (scene.elements || []).filter((e) => !e.isDeleted).length;

  return (
    <div
      data-testid="cross-app-promote-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Promote ${scene.title} to another Calque app`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-xl rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#ffffff] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#000000]/55 dark:text-white/55">
              <VelumStudioEmblem app={sourceApp} size={15} />
              <span>{sourceDef.name}</span>
              <span>·</span>
              <span className="font-mono-tabular">{activeCount} objects</span>
              <span>·</span>
              <span>Non-destructive copy</span>
            </div>
            <h2 className="font-display text-[18px] font-bold tracking-[-0.02em] mt-1 truncate">
              Promote &ldquo;{scene.title}&rdquo;
            </h2>
            <p className="text-[12px] text-[#000000]/65 dark:text-white/65 mt-0.5">
              Graduate this board into another Calque studio while keeping the original intact.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close promote dialog"
            className="w-8 h-8 rounded-full border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center text-[#000000]/60 dark:text-white/60 hover:text-[#000000] dark:hover:text-[#ffffff] hover:border-[#000000]/40 dark:hover:border-white/40 transition-colors cursor-pointer shrink-0"
          >
            <IconClose size={14} />
          </button>
        </div>

        {/* Bridge Options */}
        <div className="p-5 space-y-2.5 max-h-[65vh] overflow-y-auto velum-thin-scroll">
          {bridges.map((bridge) => {
            const targetDef = SUB_APP_DEFINITIONS[bridge.targetApp];
            return (
              <button
                key={bridge.id}
                type="button"
                data-testid={`bridge-option-${bridge.id}`}
                onClick={() => {
                  onRunBridge(scene, bridge.id);
                  onClose();
                }}
                className="w-full text-left p-4 rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5]/60 dark:bg-[#1b1b1f]/60 hover:bg-[#ffffff] dark:hover:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] transition-all group flex items-start gap-3.5 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex items-center justify-center shrink-0 mt-0.5">
                  <VelumStudioEmblem app={bridge.targetApp} size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[14px] font-bold text-[#000000] dark:text-[#ffffff]">
                      {bridge.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#000000]/70 dark:text-white/70 group-hover:text-[#000000] dark:group-hover:text-[#ffffff] shrink-0">
                      <span>{targetDef.name}</span>
                      <IconArrowRight size={12} />
                    </span>
                  </div>
                  <p className="text-[12px] text-[#000000]/65 dark:text-white/65 mt-1 leading-relaxed">
                    {bridge.description}
                  </p>
                  <div className="text-[11px] font-medium text-[#000000]/50 dark:text-white/50 mt-1.5">
                    {bridge.outcomeSummary}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5]/50 dark:bg-[#111113] flex items-center justify-between text-[11px] text-[#000000]/55 dark:text-white/55">
          <span>Your source {sourceDef.name} board stays untouched and linked.</span>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px] font-semibold text-[#000000] dark:text-[#ffffff] hover:bg-[#ffffff] dark:hover:bg-[#1b1b1f] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
