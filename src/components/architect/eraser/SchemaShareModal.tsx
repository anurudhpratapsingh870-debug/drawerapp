import React, { useState } from 'react';
import { authorizedFetch } from '../../../services/clientAuth';
import type { LinkAccessMode } from '../../../utils/eraserPhase1Core';
import { playTactileSound } from '../../../utils/tactileSound';
import { emitCalqueToast } from '../../ui/CalqueToast';
import { ErrorState } from '../../ui/ErrorState';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui';

export interface SchemaShareModalProps {
  open: boolean;
  fileId: string;
  boardTitle: string;
  onClose: () => void;
}

const LINK_ACCESS_MODES: Array<{ id: LinkAccessMode; label: string; desc: string }> = [
  { id: 'no-link-access', label: 'No link access', desc: 'Only explicitly invited team members can open.' },
  { id: 'publicly-viewable', label: 'Publicly viewable', desc: 'Anyone with the link can view.' },
  { id: 'publicly-editable', label: 'Publicly editable', desc: 'Anyone with the link can edit.' },
  { id: 'anyone-with-link-can-edit', label: 'Anyone with link can edit', desc: 'Collaborative editing via shared URL.' },
  { id: 'sso-readable', label: 'SSO readable', desc: 'Organization SSO users can view.' },
  { id: 'sso-editable', label: 'SSO editable', desc: 'Organization SSO users can edit.' },
];

/**
 * Exact `460px` Eraser.io Share Modal featuring all 6 canonical `linkAccess` modes
 * and live HMAC-signed Embed Token minting via `POST /api/embedTokens`.
 */
export function SchemaShareModal({
  open,
  fileId,
  boardTitle,
  onClose,
}: SchemaShareModalProps) {
  const [linkAccess, setLinkAccess] = useState<LinkAccessMode>('publicly-viewable');
  const [embedTheme, setEmbedTheme] = useState<'light' | 'dark'>('light');
  const [expiresIn, setExpiresIn] = useState('7d');
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleMintEmbed = async () => {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await authorizedFetch('/api/embedTokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId, theme: embedTheme, expiresIn, footer: 'auto', titleLink: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || `Failed to create embed token (${res.status})`);
        return;
      }
      setEmbedUrl(json.embedUrl);
      setStatusMsg('Signed embed link generated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        aria-label="Share and Embed"
        data-testid="schema-share-modal"
        style={{
          width: 'min(460px, calc(100vw - 24px))',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="schema-eraser-studio max-w-[460px] !rounded-[20px] p-0 overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <DialogTitle className="text-[15px] font-semibold text-[var(--text-primary)]">
              Share &amp; Embed
            </DialogTitle>
            <DialogDescription className="text-[11.5px] text-[var(--text-muted)] truncate max-w-[320px]">
              {boardTitle}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 h-7 rounded-full text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto velum-thin-scroll">
          <div className="space-y-1.5">
            <label htmlFor="schema-share-link-access" className="text-[11.5px] font-medium text-[var(--text-variant)] block">
              Link access (6 canonical modes)
            </label>
            <select
              id="schema-share-link-access"
              value={linkAccess}
              onChange={(e) => setLinkAccess(e.target.value as LinkAccessMode)}
              className="w-full h-9 px-3 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
            >
              {LINK_ACCESS_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--text-muted)]">
              {LINK_ACCESS_MODES.find((m) => m.id === linkAccess)?.desc}
            </p>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
            <div className="text-[12px] font-semibold">Signed Live Embed Token</div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Embed theme"
                value={embedTheme}
                onChange={(e) => setEmbedTheme(e.target.value as 'light' | 'dark')}
                className="h-8.5 px-2.5 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px]"
              >
                <option value="light">Light embed</option>
                <option value="dark">Dark embed</option>
              </select>
              <select
                aria-label="Embed expiration"
                value={expiresIn}
                onChange={(e) => setExpiresIn(e.target.value)}
                className="h-8.5 px-2.5 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px]"
              >
                <option value="1h">Expires in 1 hour</option>
                <option value="1d">Expires in 1 day</option>
                <option value="7d">Expires in 7 days</option>
                <option value="30d">Expires in 30 days</option>
              </select>
            </div>
            <button
              type="button"
              disabled={busy}
              aria-busy={busy}
              onClick={handleMintEmbed}
              className="t-raise oc-btn-push w-full h-8.5 rounded-full bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Generating...' : 'Generate Signed Embed URL'}
            </button>
          </div>

          {embedUrl && (
            <div className="p-2.5 rounded-[12px] bg-[var(--bg-subtle)] border border-[var(--border-default)] flex items-center gap-2">
              <input
                readOnly
                aria-label="Signed embed URL"
                value={embedUrl}
                className="flex-1 min-w-0 bg-transparent font-mono text-[11px] text-[var(--text-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard?.writeText(embedUrl);
                    playTactileSound('copy');
                    emitCalqueToast({ title: 'Embed URL copied', kind: 'success' });
                    setStatusMsg('Copied embed URL.');
                  } catch {
                    emitCalqueToast({ title: 'Clipboard unavailable', description: 'Copy the URL manually from the input field.', kind: 'error' });
                  }
                }}
                className="px-3 h-6.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-medium cursor-pointer shrink-0"
              >
                Copy
              </button>
            </div>
          )}

          {error && (
            <ErrorState
              compact
              title="Could not generate embed link"
              message={error}
              onRetry={() => void handleMintEmbed()}
              retrying={busy}
            />
          )}
          {statusMsg && !error && <div role="status" className="text-[11.5px] text-[var(--accent-green)]">{statusMsg}</div>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
