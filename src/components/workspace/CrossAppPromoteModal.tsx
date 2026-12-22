import React, { useEffect } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import {
  CrossAppBridgeId,
  getAvailableBridgesForScene,
} from '../../utils/crossAppBridgeEngine';
import { IconArrowRight, IconClose, VelumStudioEmblem } from '../icons/VelumIcons';
import { playTactileSound } from '../../utils/tactileSound';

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
      className="oc-command-overlay fixed inset-0 z-[115] flex items-center justify-center bg-[var(--overlay-scrim)] p-4"
    >
      <div className="oc-command-dialog oc-floating-paper w-full max-w-xl rounded-[12px] text-[var(--velum-ink)] shadow-[var(--shadow-l3)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--velum-border)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--velum-ink-muted)]">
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
            <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
              Graduate this board into another Calque studio while keeping the original intact.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close promote dialog"
            className="calque-icon-btn shrink-0"
          >
            <IconClose size={13} />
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
                  playTactileSound('success');
                  onRunBridge(scene, bridge.id);
                  onClose();
                }}
                className="t-raise w-full text-left p-4 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-hover)] hover:border-[var(--velum-border-strong)] transition-all group flex items-start gap-3.5 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-center shrink-0 mt-0.5">
                  <VelumStudioEmblem app={bridge.targetApp} size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[14px] font-bold text-[var(--velum-ink)]">
                      {bridge.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--velum-ink-secondary)] group-hover:text-[var(--velum-ink)] shrink-0">
                      <span>{targetDef.name}</span>
                      <IconArrowRight size={12} />
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-1 leading-relaxed">
                    {bridge.description}
                  </p>
                  <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] mt-1.5">
                    {bridge.outcomeSummary}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)]">
          <span>Your source {sourceDef.name} board stays untouched and linked.</span>
          <button
            type="button"
            onClick={onClose}
            className="calque-btn-secondary !h-7 !text-[11.5px]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
