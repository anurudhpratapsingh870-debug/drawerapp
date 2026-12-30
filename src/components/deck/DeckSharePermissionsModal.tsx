import React, { useState } from 'react';
import { Check, Copy, Link2, Lock, Shield, X } from 'lucide-react';
import type { DeckState } from '../../utils/deckEngine';
import { authorizedFetch } from '../../services/clientAuth';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  ErrorState,
  Field,
  Input,
} from '@/src/components/ui';

export interface DeckSharePermissionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sceneId: string;
  deckTitle: string;
  deckState: DeckState;
  onOpenExportModal: () => void;
  onNotify: (msg: string) => void;
}

type PermissionTier = 'view' | 'comment' | 'edit';

export function DeckSharePermissionsModal({
  open,
  onOpenChange,
  sceneId,
  deckTitle,
  deckState,
  onOpenExportModal,
  onNotify,
}: DeckSharePermissionsModalProps) {
  const [tier, setTier] = useState<PermissionTier>('comment');
  const [password, setPassword] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [disableDownloads, setDisableDownloads] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handlePublishRoom = async () => {
    setCreating(true);
    setError(null);
    try {
      const roomId = `deck_${sceneId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28)}`;
      const res = await authorizedFetch('/api/deck-rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          deckSceneId: sceneId,
          deckTitle,
          permissionTier: tier,
          deckState,
          permissions: {
            tier,
            ...(password.trim() ? { password: password.trim() } : { clearPassword: true }),
            expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
            disableDownloads,
          },
          config: {
            disableDownloads,
          },
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `Server returned ${res.status}`);
      }
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/room/${json.room?.roomId || roomId}`;
      setShareUrl(url);
      if (json.ownerToken && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`calque_room_owner_${roomId}`, json.ownerToken);
        } catch {
          // ignore storage errors
        }
      }
      onNotify(`Share link updated (${tier} access)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('Copied share link');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Select the URL below and copy manually');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        size="md"
        data-testid="deck-share-permissions-modal"
        className="max-w-lg rounded-[16px] p-0 overflow-hidden bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)]"
      >
        <div className="px-6 py-4 border-b border-[var(--velum-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="text-[15px] font-semibold text-[var(--velum-ink)] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--velum-accent-brand)]" />
              <span>Share &amp; permissions</span>
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
              Publish a permissioned review room link for external reviewers or teammates.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close share dialog"
            className="calque-icon-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-[13px]">
          <div className="space-y-2">
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Link access</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'view', label: 'Can view', hint: 'Read-only deck' },
                  { id: 'comment', label: 'Can comment', hint: 'Threads & approval' },
                  { id: 'edit', label: 'Can edit', hint: 'Full collaboration' },
                ] as const
              ).map((opt) => {
                const active = tier === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`deck-share-tier-${opt.id}`}
                    onClick={() => setTier(opt.id)}
                    className={`p-2.5 rounded-[10px] border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]/60 text-[var(--velum-ink)]'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)]/60'
                    }`}
                  >
                    <div className="text-[12.5px] font-semibold">{opt.label}</div>
                    <div className="text-[10.5px] text-[var(--velum-ink-muted)] mt-0.5">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Optional password" hint="Leave empty for open link access">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="No password"
                autoComplete="new-password"
              />
            </Field>
            <Field label="Expiration date" hint="Optional UTC expiry">
              <Input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2.5 text-[12.5px] text-[var(--velum-ink-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={disableDownloads}
              onChange={(e) => setDisableDownloads(e.target.checked)}
              className="size-4 accent-[var(--velum-accent-brand)]"
            />
            <Lock className="w-3.5 h-3.5" />
            <span>Disable downloads for viewers</span>
          </label>

          {error && (
            <ErrorState
              compact
              title="Couldn't update share link"
              message={error}
              onRetry={() => void handlePublishRoom()}
            />
          )}

          {shareUrl && (
            <div
              data-testid="deck-share-link-box"
              className="flex items-center gap-2 p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60"
            >
              <Link2 className="w-4 h-4 text-[var(--velum-accent-brand)] shrink-0" />
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Share link URL"
                className="flex-1 min-w-0 bg-transparent text-[12px] text-[var(--velum-ink)] focus:outline-none tabular-nums"
              />
              <Button variant="secondary" size="xs" onClick={() => void handleCopy()}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
          )}

          <div className="pt-2 border-t border-[var(--velum-border)] flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenExportModal();
              }}
            >
              Export / Import files…
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={creating}
              aria-busy={creating}
              data-testid="deck-share-publish-btn"
              onClick={() => void handlePublishRoom()}
            >
              {creating ? 'Updating…' : shareUrl ? 'Update share link' : 'Create share link'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
