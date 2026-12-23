import React, { useState } from 'react';
import { authorizedFetch } from '../../../services/clientAuth';
import type { LinkAccessMode } from '../../../utils/eraserPhase1Core';
import { playTactileSound } from '../../../utils/tactileSound';
import { emitCalqueToast } from '../../ui/CalqueToast';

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

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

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
    <div
      data-testid="schema-share-modal-backdrop"
      onClick={onClose}
      className="oc-command-overlay fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/45"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share and Embed"
        data-testid="schema-share-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(460px, 100%)',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="oc-command-dialog oc-floating-paper !rounded-[20px] overflow-hidden text-[var(--text-primary)]"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold">Share &amp; Embed</h2>
            <p className="text-[11.5px] text-[var(--text-muted)] truncate max-w-[320px]">{boardTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 h-7 rounded-full text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11.5px] font-medium text-[var(--text-variant)] block">
              Link access (6 canonical modes)
            </label>
            <select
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
                value={embedTheme}
                onChange={(e) => setEmbedTheme(e.target.value as 'light' | 'dark')}
                className="h-8.5 px-2.5 rounded-[10px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px]"
              >
                <option value="light">Light embed</option>
                <option value="dark">Dark embed</option>
              </select>
              <select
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
                value={embedUrl}
                className="flex-1 bg-transparent font-mono text-[11px] text-[var(--text-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(embedUrl).catch(() => {});
                  playTactileSound('copy');
                  emitCalqueToast({ title: 'Embed URL copied', kind: 'success' });
                  setStatusMsg('Copied embed URL.');
                }}
                className="px-3 h-6.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-medium cursor-pointer"
              >
                Copy
              </button>
            </div>
          )}

          {error && <div className="text-[11.5px] text-[#EC2C40]">{error}</div>}
          {statusMsg && !error && <div className="text-[11.5px] text-[var(--accent-green)]">{statusMsg}</div>}
        </div>
      </div>
    </div>
  );
}
