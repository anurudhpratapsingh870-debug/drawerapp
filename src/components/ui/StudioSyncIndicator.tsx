import React from 'react';
import { AlertCircle, Cloud, CloudOff, Loader2 } from 'lucide-react';
import { LocalSaveStatus } from '../../types/excalidraw';

export interface StudioSyncIndicatorProps {
  localSaveStatus?: LocalSaveStatus;
  cloudSyncStatus?: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  className?: string;
}

export function StudioSyncIndicator({
  localSaveStatus = 'saved',
  cloudSyncStatus = 'guest',
  className = '',
}: StudioSyncIndicatorProps) {
  const isError = localSaveStatus === 'error';
  const isSaving =
    localSaveStatus === 'saving' ||
    cloudSyncStatus === 'saving' ||
    cloudSyncStatus === 'loading';
  const isCloudSynced = cloudSyncStatus === 'synced';
  const isOffline = cloudSyncStatus === 'offline';

  const label = isError
    ? 'Save warning — check browser storage'
    : isSaving
    ? 'Saving changes…'
    : isCloudSynced
    ? 'Synced to cloud & saved locally'
    : isOffline
    ? 'Offline — saved locally'
    : 'Saved locally';

  const toneClass = isError
    ? 'text-[var(--velum-danger)]'
    : isSaving
    ? 'text-[var(--velum-brass)]'
    : isCloudSynced
    ? 'text-[var(--velum-pine)]'
    : 'text-[var(--velum-ink-muted)]';

  return (
    <span
      role="status"
      title={label}
      data-testid="studio-sync-indicator"
      className={`inline-flex items-center justify-center w-6 h-6 rounded-[6px] hover:bg-[var(--velum-surface-muted)] transition-colors shrink-0 ${toneClass} ${className}`}
    >
      {isError ? (
        <AlertCircle size={13.5} strokeWidth={1.85} aria-hidden="true" />
      ) : isSaving ? (
        <Loader2 size={13} strokeWidth={1.85} className="animate-spin" aria-hidden="true" />
      ) : isOffline ? (
        <CloudOff size={13.5} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Cloud size={13.5} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span className="sr-only">{label}</span>
    </span>
  );
}
