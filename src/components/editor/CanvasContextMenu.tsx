import React from 'react';
import { ExcalidrawElement, Point } from '../../types/excalidraw';
import { clampPopoverPosition } from '../../utils/viewportZoom';

interface CanvasContextMenuProps {
  x: number;
  y: number;
  worldPoint: Point;
  viewportWidth: number;
  viewportHeight: number;
  selectedIds: string[];
  selectedElements: ExcalidrawElement[];
  hasCopiedStyle: boolean;
  clipboardCount: number;
  activeGridLabel: string;
  onClose: () => void;
  onCut: () => void;
  onCopy: () => void;
  onDuplicate: () => void;
  onCopyStyles: () => void;
  onPasteStyles: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onGroupToggle: () => void;
  onTidyGrid: () => void;
  onToggleLockSelected: () => void;
  onWrapInFrame: () => void;
  onDeleteSelected: () => void;
  onPasteHere: (pt: Point) => void;
  onSelectAll: () => void;
  onCycleGridStyle: () => void;
  onResetViewport: () => void;
}

export function CanvasContextMenu({
  x,
  y,
  worldPoint,
  viewportWidth,
  viewportHeight,
  selectedIds,
  selectedElements,
  hasCopiedStyle,
  clipboardCount,
  activeGridLabel,
  onClose,
  onCut,
  onCopy,
  onDuplicate,
  onCopyStyles,
  onPasteStyles,
  onBringToFront,
  onSendToBack,
  onGroupToggle,
  onTidyGrid,
  onToggleLockSelected,
  onWrapInFrame,
  onDeleteSelected,
  onPasteHere,
  onSelectAll,
  onCycleGridStyle,
  onResetViewport,
}: CanvasContextMenuProps) {
  return (
    <div
      style={clampPopoverPosition(
        x,
        y,
        212,
        selectedIds.length > 0 ? 340 : 190,
        viewportWidth,
        viewportHeight
      )}
      className="fixed z-50 w-52 max-h-[calc(100dvh-24px)] overflow-y-auto velum-thin-scroll oc-floating-paper oc-popover-panel !rounded-[18px] p-1.5 text-[12px]"
    >
      {selectedIds.length > 0 ? (
        <>
          <button type="button" onClick={() => { onCut(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Cut</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌘X</span>
          </button>
          <button type="button" onClick={() => { onCopy(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Copy</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌘C</span>
          </button>
          <button type="button" onClick={() => { onDuplicate(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Duplicate</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌘D</span>
          </button>
          <div className="my-1 border-t border-[var(--velum-border)]" />
          <button type="button" onClick={() => { onCopyStyles(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Copy styles</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌥⌘C</span>
          </button>
          {hasCopiedStyle && (
            <button type="button" onClick={() => { onPasteStyles(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
              <span>Paste styles</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌥⌘V</span>
            </button>
          )}
          <div className="my-1 border-t border-[var(--velum-border)]" />
          <button type="button" onClick={() => { onBringToFront(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Bring to front</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">]</span>
          </button>
          <button type="button" onClick={() => { onSendToBack(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Send to back</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">[</span>
          </button>
          <button type="button" onClick={() => { onGroupToggle(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>{selectedElements.some((e) => e.groupIds?.length) ? 'Ungroup' : 'Group selection'}</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌘G</span>
          </button>
          {selectedIds.length >= 2 && (
            <button type="button" onClick={() => { onTidyGrid(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
              <span>Auto-tidy into grid</span>
            </button>
          )}
          <button type="button" onClick={() => { onToggleLockSelected(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>{selectedElements.every((e) => e.locked) ? 'Unlock' : 'Lock'}</span>
          </button>
          <button type="button" onClick={() => { onWrapInFrame(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer">
            <span>Wrap in slide frame</span>
          </button>
          <div className="my-1 border-t border-[var(--velum-border)]" />
          <button type="button" onClick={() => { onDeleteSelected(); onClose(); }} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer">
            <span>Delete</span><span className="text-[11px] tabular-nums">⌫</span>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={clipboardCount === 0}
            onClick={() => {
              onPasteHere(worldPoint);
              onClose();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] disabled:opacity-40 cursor-pointer"
          >
            <span>Paste here</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌘V</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectAll();
              onClose();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer"
          >
            <span>Select all</span><span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">⌘A</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCycleGridStyle();
              onClose();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer"
          >
            <span>Cycle grid ({activeGridLabel})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onResetViewport();
              onClose();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer"
          >
            <span>Reset viewport</span>
          </button>
        </>
      )}
    </div>
  );
}
