import React from 'react';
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

  const dotClass = isError
    ? 'bg-[var(--velum-danger)]'
    : isSaving
    ? 'bg-[var(--velum-brass)] animate-pulse'
    : isCloudSynced
    ? 'bg-[var(--velum-pine)]'
    : 'bg-[var(--velum-ink-muted)]/55';

  return (
    <span
      role="status"
      title={label}
      data-testid="studio-sync-indicator"
      className={`inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-[var(--velum-surface-muted)] transition-colors shrink-0 ${className}`}
    >
      <span className={`w-2 h-2 rounded-full ${dotClass}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
