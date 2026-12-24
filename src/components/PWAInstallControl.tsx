import React, { useState } from 'react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import { IconDownload } from './icons/VelumIcons';
import { playTactileSound } from '../utils/tactileSound';
import { Button } from './ui';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);

  if (isInstalled) return null;

  if (canInstall) {
    return (
      <Button
        variant="secondary"
        size={compact ? 'sm' : 'md'}
        onClick={() => {
          playTactileSound('pop');
          void install();
        }}
        title="Install Calque Studio for offline desktop and mobile use"
        className={className}
      >
        <IconDownload size={14} />
        <span>{compact ? 'Install App' : 'Install Offline App'}</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <div className="relative inline-flex">
        <Button
          variant="secondary"
          size={compact ? 'sm' : 'md'}
          onClick={() => {
            playTactileSound('pop');
            setShowIOSHint((v) => !v);
          }}
          className={className}
        >
          <span>Add to Home</span>
        </Button>
        {showIOSHint && (
          <div
            data-side="bottom"
            className="oc-floating-paper oc-popover-panel absolute right-0 top-11 z-50 w-60 p-3 rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l2)] text-xs text-[var(--velum-ink-secondary)]"
          >
            Tap Share in Safari, then choose <strong className="text-[var(--velum-ink)]">Add to Home Screen</strong> for full offline use.
          </div>
        )}
      </div>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] border border-[color-mix(in_srgb,var(--velum-warning)_35%,transparent)] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-xs font-medium shadow-[var(--shadow-l2)]"
    >
      <span className="w-2 h-2 rounded-full bg-[var(--velum-warning)] shrink-0" aria-hidden="true" />
      <span>Offline Mode — All edits are saved safely in your local IndexedDB vault</span>
    </div>
  );
}
