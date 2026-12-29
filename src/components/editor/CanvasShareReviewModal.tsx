import React, { useEffect } from 'react';
import { IconClose, IconShare } from '../icons/VelumIcons';
import { SmartExportConfig } from '../SmartExportModal';

interface CanvasShareReviewModalProps {
  shareAccess: 'view' | 'edit';
  shareBusy: boolean;
  offlineShareBusy: boolean;
  shareUrl: string | null;
  offlineShareUrl: string | null;
  onChangeShareAccess: (mode: 'view' | 'edit') => void;
  onLaunchCustomerReview: () => void;
  onExportPNG: (cfg: SmartExportConfig) => void;
  onExportJPG?: (cfg: SmartExportConfig) => void;
  onExportSVG: (cfg: SmartExportConfig) => void;
  onExportMarkdownSpec: () => void;
  onExportDeck: () => void;
  onExportJSON: () => void;
  onLoadJSON: () => void;
  onPublishShare: () => void;
  onGenerateOfflineShareLink: () => void;
  onOpenCollabIdentity?: () => void;
  collabRoomId?: string;
  collabConnected?: boolean;
  collabPeerCount?: number;
  onClose: () => void;
}

export function CanvasShareReviewModal({
  shareAccess,
  shareBusy,
  offlineShareBusy,
  shareUrl,
  offlineShareUrl,
  onChangeShareAccess,
  onLaunchCustomerReview,
  onExportPNG,
  onExportJPG,
  onExportSVG,
  onExportMarkdownSpec,
  onExportDeck,
  onExportJSON,
  onLoadJSON,
  onPublishShare,
  onGenerateOfflineShareLink,
  onOpenCollabIdentity,
  collabRoomId,
  collabConnected,
  collabPeerCount = 0,
  onClose,
}: CanvasShareReviewModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      data-testid="share-review-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-50 oc-command-overlay flex items-center justify-center p-3 sm:p-4"
    >
      <div
        data-testid="share-review-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto velum-thin-scroll oc-floating-paper !rounded-[20px] shadow-[0_18px_48px_rgba(0,0,0,0.22)] p-6 space-y-4 velum-animate-in text-[var(--velum-ink)]"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--velum-border)]">
          <div className="flex items-center gap-2">
            <IconShare className="w-4 h-4 text-[var(--velum-ink)]" />
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em]">
              Share, Customer Review &amp; Export
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-share-modal-btn"
            aria-label="Close Share Modal"
            onClick={onClose}
            className="w-7.5 h-7.5 rounded-full bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {onOpenCollabIdentity && (
          <div className="p-3.5 rounded-[14px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[13px] font-semibold text-[var(--velum-ink)] flex items-center gap-2">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    collabConnected ? 'bg-[var(--velum-pine)]' : 'bg-[var(--velum-brass)]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">Live Multiplayer Room</span>
              </div>
              <p className="text-[11.5px] text-[var(--velum-ink-secondary)] font-mono tabular-nums truncate">
                {collabRoomId ? `Room ${collabRoomId}` : 'Local room'} · {collabPeerCount + 1} online
              </p>
            </div>
            <button
              type="button"
              data-testid="share-open-collab-btn"
              onClick={() => {
                onClose();
                onOpenCollabIdentity();
              }}
              className="px-3.5 h-8.5 rounded-full bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
            >
              Invite / Sign In
            </button>
          </div>
        )}

        <div className="p-3.5 rounded-[14px] border border-[var(--velum-accent)]/30 bg-[var(--velum-accent-soft)]/35 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
              Distraction-Free Customer Review Mode
            </div>
            <p className="text-[11.5px] text-[var(--velum-ink-secondary)]">
              Hides editing sidebars and docks while keeping Canvas Comments and Pan/Zoom active for stakeholders.
            </p>
          </div>
          <button
            type="button"
            data-testid="enter-customer-review-btn"
            onClick={onLaunchCustomerReview}
            className="px-3.5 h-8.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Launch Review
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            High-Res Image &amp; Vector Export (100% Free)
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {([1, 2, 3] as const).map((scale) => (
              <button
                key={scale}
                type="button"
                data-testid={`share-export-png-${scale}x`}
                onClick={() =>
                  onExportPNG({
                    region: 'all',
                    scale,
                    padding: 32,
                    transparent: false,
                  })
                }
                className="h-9 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-[11.5px] font-medium cursor-pointer transition-colors"
              >
                PNG {scale}×
              </button>
            ))}
            {onExportJPG && (
              <button
                type="button"
                data-testid="share-export-jpg"
                onClick={() =>
                  onExportJPG({
                    region: 'all',
                    scale: 2,
                    padding: 32,
                    transparent: false,
                  })
                }
                className="h-9 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-[11.5px] font-medium cursor-pointer transition-colors"
              >
                JPG 2×
              </button>
            )}
            <button
              type="button"
              data-testid="share-export-svg"
              onClick={() =>
                onExportSVG({
                  region: 'all',
                  scale: 2,
                  padding: 32,
                  transparent: false,
                })
              }
              className="h-9 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              SVG
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Docs, Slides &amp; Portable JSON
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button
              type="button"
              data-testid="share-export-md"
              onClick={onExportMarkdownSpec}
              className="h-9 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              Markdown RFC
            </button>
            <button
              type="button"
              data-testid="share-export-deck"
              onClick={onExportDeck}
              className="h-9 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              Slide Deck
            </button>
            <button
              type="button"
              data-testid="share-save-json"
              onClick={onExportJSON}
              className="h-9 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              Save JSON
            </button>
            <button
              type="button"
              data-testid="share-load-json"
              onClick={onLoadJSON}
              className="h-9 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              Load JSON
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Shareable Link
            </span>
            <div className="inline-flex p-0.5 rounded-full bg-[var(--velum-segment-track)] border border-[var(--velum-border)] text-[11px]">
              <button
                type="button"
                onClick={() => onChangeShareAccess('view')}
                className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                  shareAccess === 'view'
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)]'
                }`}
              >
                View-only
              </button>
              <button
                type="button"
                onClick={() => onChangeShareAccess('edit')}
                className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                  shareAccess === 'edit'
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)]'
                }`}
              >
                Can edit
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={shareBusy}
              onClick={onPublishShare}
              className="h-9 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer disabled:opacity-50 transition-colors"
            >
              {shareBusy ? 'Publishing...' : 'Copy Live Link'}
            </button>
            <button
              type="button"
              data-testid="copy-offline-link-btn"
              disabled={offlineShareBusy}
              onClick={onGenerateOfflineShareLink}
              className="h-9 rounded-full border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[12px] font-medium cursor-pointer disabled:opacity-50 transition-colors"
            >
              {offlineShareBusy ? 'Compressing...' : 'Copy Offline URL'}
            </button>
          </div>
          {shareUrl && (
            <div className="p-2.5 rounded-[12px] bg-[var(--velum-surface-muted)] font-mono text-[11px] break-all">
              {shareUrl}
            </div>
          )}
          {offlineShareUrl && (
            <div
              data-testid="offline-share-url-preview"
              className="p-2.5 rounded-[12px] bg-[var(--velum-surface-muted)] font-mono text-[11px] text-[var(--velum-ink-secondary)] break-all max-h-16 overflow-y-auto velum-thin-scroll"
            >
              {offlineShareUrl}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
