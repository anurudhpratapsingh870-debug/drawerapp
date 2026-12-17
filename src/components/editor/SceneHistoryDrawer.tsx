import React from 'react';
import { SceneVersionSnapshot } from '../../types/excalidraw';
import { IconClose, IconHistory, IconRotateCcw } from '../icons/VelumIcons';

interface SceneHistoryDrawerProps {
  versions?: SceneVersionSnapshot[];
  snapshotLabel: string;
  onChangeSnapshotLabel: (val: string) => void;
  onSaveSnapshot: () => void;
  onRestoreVersion: (ver: SceneVersionSnapshot) => void;
  onClose: () => void;
}

export function SceneHistoryDrawer({
  versions,
  snapshotLabel,
  onChangeSnapshotLabel,
  onSaveSnapshot,
  onRestoreVersion,
  onClose,
}: SceneHistoryDrawerProps) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed top-18 sm:top-20 right-2.5 sm:right-3.5 z-40 w-[min(20rem,calc(100vw-1.25rem))] max-h-[calc(100dvh-140px)] flex flex-col rounded-[16px] velum-glass-surface overflow-hidden velum-animate-in shadow-[0_12px_32px_rgba(0,0,0,0.18)] border border-[var(--velum-border-strong)]"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--velum-border)]/80">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <IconHistory className="w-4 h-4 text-[var(--velum-accent)]" />
          Version history
        </div>
        <button
          type="button"
          aria-label="Close Version History"
          onClick={onClose}
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
        >
          <IconClose className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="p-3.5 border-b border-[var(--velum-border)]/80 flex gap-2">
        <input
          type="text"
          value={snapshotLabel}
          onChange={(e) => onChangeSnapshotLabel(e.target.value)}
          placeholder="Checkpoint label (e.g. v2 Arch)"
          className="flex-1 min-w-0 text-xs px-2.5 py-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/85 text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
        />
        <button
          type="button"
          onClick={onSaveSnapshot}
          className="px-3 py-1.5 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          Save
        </button>
      </div>
      <div className="p-3 space-y-2 overflow-y-auto velum-thin-scroll flex-1">
        {!versions || versions.length === 0 ? (
          <p className="text-xs text-[var(--velum-ink-muted)] text-center py-6">
            Save a named checkpoint above to revert your canvas anytime.
          </p>
        ) : (
          versions.map((ver) => (
            <div
              key={ver.id}
              className="p-3 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{ver.label}</div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 font-mono-tabular">
                  {ver.timestamp} · {ver.elementCount} elements
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRestoreVersion(ver)}
                className="px-2.5 py-1 rounded-lg bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11px] font-semibold hover:border-[var(--velum-accent)] flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <IconRotateCcw className="w-3 h-3" />
                Restore
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
