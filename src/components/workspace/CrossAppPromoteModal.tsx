import React from 'react';
import { SceneDocument } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import {
  CrossAppBridgeId,
  getAvailableBridgesForScene,
} from '../../utils/crossAppBridgeEngine';
import { IconArrowRight, VelumStudioEmblem } from '../icons/VelumIcons';
import { playTactileSound } from '../../utils/tactileSound';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  emitCalqueToast,
} from '../ui';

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
  if (!scene) return null;

  const sourceApp = resolveSceneSubApp(scene);
  const sourceDef = SUB_APP_DEFINITIONS[sourceApp];
  const bridges = getAvailableBridgesForScene(scene);
  const activeCount = (scene.elements || []).filter((e) => !e.isDeleted).length;

  return (
    <Dialog open={Boolean(scene)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="lg"
        data-testid="cross-app-promote-modal"
        aria-label={`Promote ${scene.title} to another Calque app`}
        className="max-w-xl"
      >
        <DialogHeader>
          <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--velum-ink-muted)]">
            <VelumStudioEmblem app={sourceApp} size={15} />
            <span>{sourceDef.name}</span>
            <span>·</span>
            <span className="font-mono-tabular tabular-nums">{activeCount} objects</span>
            <span>·</span>
            <span>Non-destructive copy</span>
          </div>
          <DialogTitle className="font-display text-[18px] font-bold truncate mt-1">
            Promote &ldquo;{scene.title}&rdquo;
          </DialogTitle>
          <DialogDescription>
            Graduate this board into another Calque studio while keeping the original intact.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-2.5">
          {bridges.length === 0 ? (
            <EmptyState
              compact
              title="No cross-studio bridges available"
              description="Add elements or structured content to promote this board into another studio."
              actionLabel="Close"
              onAction={onClose}
            />
          ) : (
            bridges.map((bridge) => {
              const targetDef = SUB_APP_DEFINITIONS[bridge.targetApp];
              return (
                <button
                  key={bridge.id}
                  type="button"
                  data-testid={`bridge-option-${bridge.id}`}
                  onClick={() => {
                    playTactileSound('success');
                    onRunBridge(scene, bridge.id);
                    emitCalqueToast({
                      title: `Promoted to ${targetDef.name}`,
                      tone: 'success',
                    });
                    onClose();
                  }}
                  className="t-raise w-full text-left p-4 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] hover:bg-[var(--velum-surface-hover)] hover:border-[var(--velum-border-strong)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group flex items-start gap-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
                >
                  <div className="w-8 h-8 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-center shrink-0 mt-0.5">
                    <VelumStudioEmblem app={bridge.targetApp} size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[14px] font-bold text-[var(--velum-ink)] truncate">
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
            })
          )}
        </DialogBody>

        <DialogFooter className="justify-between text-[11.5px] text-[var(--velum-ink-muted)]">
          <span className="truncate">Your source {sourceDef.name} board stays untouched and linked.</span>
          <Button variant="secondary" size="xs" onClick={onClose}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
