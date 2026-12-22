import React, { useState } from 'react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';
import { IconDownload } from './icons/VelumIcons';
import { playTactileSound } from '../utils/tactileSound';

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
      <button
        type="button"
        onClick={() => {
          playTactileSound('pop');
          void install();
        }}
        title="Install Calque Studio for offline desktop and mobile use"
        className={`t-raise oc-btn-push inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'h-8 px-2.5' : 'h-9 px-3'
        } ${className}`}
      >
        <IconDownload size={14} />
        <span>{compact ? 'Install App' : 'Install Offline App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <div className="relative inline-flex">
        <button
          type="button"
          onClick={() => {
            playTactileSound('pop');
            setShowIOSHint((v) => !v);
          }}
          className={`t-raise inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'h-8 px-2.5' : 'h-9 px-3'
          } ${className}`}
        >
          <span>Add to Home</span>
        </button>
        {showIOSHint && (
          <div
            data-side="bottom"
            className="oc-floating-paper oc-popover-panel absolute right-0 top-11 z-50 w-60 p-3 rounded-[10px] text-xs text-[var(--velum-ink-secondary)]"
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
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] border border-amber-500/40 bg-[#1a1815] text-amber-100 text-xs font-medium shadow-lg"
    >
      <span className="w-2 h-2 rounded-full bg-amber-400" />
      <span>Offline Mode — All edits are saved safely in your local IndexedDB vault</span>
    </div>
  );
}
