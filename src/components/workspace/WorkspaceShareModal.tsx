import React, { useState, useEffect } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  BoardShareUpdate,
  buildEmbedIframeCode,
  buildShareableUrl,
  createBoardShareConfig,
  getOpenSessionRemainingLabel,
  revokeBoardShareConfig,
} from '../../utils/workspaceHubEngine';
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconShield,
  IconUsers,
} from '../icons/VelumIcons';
import { VelumButton } from '../ui/VelumPrimitives';

interface WorkspaceShareModalProps {
  scene: SceneDocument | null;
  allowOpenSessions?: boolean;
  onClose: () => void;
  onUpdateShare: (sceneId: string, patch: BoardShareUpdate) => void;
}

const SHARE_MODES: Array<{
  id: 'private' | 'view' | 'edit' | 'open-session';
  title: string;
  subtitle: string;
}> = [
  {
    id: 'private',
    title: 'Private Workspace',
    subtitle: 'Only workspace members can open this board',
  },
  {
    id: 'view',
    title: 'Read-Only Link',
    subtitle: 'Anyone with the link can inspect, pan & export',
  },
  {
    id: 'edit',
    title: 'Live Collaborate Link',
    subtitle: 'External teammates can join and edit in real time',
  },
  {
    id: 'open-session',
    title: '24h Open Session',
    subtitle: 'Guest workshop link with no login required (24 hours)',
  },
];

export function WorkspaceShareModal({
  scene,
  allowOpenSessions = true,
  onClose,
  onUpdateShare,
}: WorkspaceShareModalProps) {
  const [selectedMode, setSelectedMode] = useState<'private' | 'view' | 'edit' | 'open-session'>(
    'private'
  );
  const [allowEmbed, setAllowEmbed] = useState(true);
  const [passwordHint, setPasswordHint] = useState('');
  const [copiedTarget, setCopiedTarget] = useState<'url' | 'embed' | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [hasPasscode, setHasPasscode] = useState(false);
  const [expirationWindow, setExpirationWindow] = useState<'none' | '24h' | '7d'>('none');
  const [protectionNote, setProtectionNote] = useState<string | null>(null);
  const [savingProtection, setSavingProtection] = useState(false);

  const shareProtectionKey = scene ? scene.shareId || scene.id : '';

  useEffect(() => {
    if (!scene) return;
    setSelectedMode(scene.shareMode || 'private');
    setAllowEmbed(scene.allowEmbed !== false);
    setPasswordHint(scene.sharePasswordHint || '');
    setPasscodeInput('');
    setCopiedTarget(null);
    setProtectionNote(null);
    let cancelled = false;
    void fetch(`/api/share/status/${encodeURIComponent(scene.shareId || scene.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((st: { hasPasscode?: boolean; expiresAt?: string | null; expired?: boolean } | null) => {
        if (cancelled || !st) return;
        setHasPasscode(Boolean(st.hasPasscode));
        if (st.expiresAt) {
          const hrs = (Date.parse(st.expiresAt) - Date.now()) / 3600000;
          setExpirationWindow(hrs > 36 ? '7d' : '24h');
        } else {
          setExpirationWindow('none');
        }
      })
      .catch(() => {
        // ignore offline protection check
      });
    return () => {
      cancelled = true;
    };
  }, [scene]);

  useEffect(() => {
    if (!scene) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scene, onClose]);

  if (!scene) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://velum.design';
  const previewScene: SceneDocument = {
    ...scene,
    shareMode: selectedMode,
    allowEmbed,
    sharePasswordHint: passwordHint || undefined,
  };
  const isShared = selectedMode !== 'private';
  const shareUrl = buildShareableUrl(previewScene, origin);
  const embedCode = buildEmbedIframeCode(previewScene, origin);
  const openSessionRemaining =
    scene.shareMode === 'open-session'
      ? getOpenSessionRemainingLabel(scene.openSessionExpiresAt)
      : selectedMode === 'open-session'
      ? '24h 0m left'
      : null;

  const applyMode = (mode: 'private' | 'view' | 'edit' | 'open-session') => {
    setSelectedMode(mode);
    if (mode === 'private') {
      onUpdateShare(scene.id, revokeBoardShareConfig());
      return;
    }
    const patch = createBoardShareConfig(scene, mode, {
      allowEmbed,
      passwordHint,
    });
    onUpdateShare(scene.id, patch);
  };

  const handleToggleEmbed = () => {
    const next = !allowEmbed;
    setAllowEmbed(next);
    if (selectedMode !== 'private') {
      onUpdateShare(
        scene.id,
        createBoardShareConfig(scene, selectedMode, {
          allowEmbed: next,
          passwordHint,
        })
      );
    }
  };

  const handleSaveHint = () => {
    if (selectedMode === 'private') return;
    onUpdateShare(
      scene.id,
      createBoardShareConfig(scene, selectedMode, {
        allowEmbed,
        passwordHint,
      })
    );
  };

  const handleSaveProtection = async (opts?: { clearPasscode?: boolean; nextExp?: 'none' | '24h' | '7d' }) => {
    if (!scene || !shareProtectionKey) return;
    const expChoice = opts?.nextExp ?? expirationWindow;
    const expiresAt =
      expChoice === '24h'
        ? new Date(Date.now() + 24 * 3600 * 1000).toISOString()
        : expChoice === '7d'
        ? new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
        : null;
    setSavingProtection(true);
    setProtectionNote(null);
    try {
      const resp = await fetch('/api/share/protect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: shareProtectionKey,
          sceneId: scene.id,
          passcode: opts?.clearPasscode ? undefined : passcodeInput.trim() || undefined,
          clearPasscode: Boolean(opts?.clearPasscode),
          expiresAt,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        hasPasscode?: boolean;
        error?: string;
      };
      if (resp.ok && data.ok) {
        setHasPasscode(Boolean(data.hasPasscode));
        if (opts?.clearPasscode || passcodeInput.trim()) {
          setPasscodeInput('');
        }
        setProtectionNote(
          opts?.clearPasscode
            ? 'Passcode cleared.'
            : data.hasPasscode
            ? 'Server passcode & expiry active.'
            : 'Link expiry policy saved.'
        );
      } else {
        setProtectionNote(data.error || 'Failed to save link protection.');
      }
    } catch {
      setProtectionNote('Offline: could not reach server policy store.');
    } finally {
      setSavingProtection(false);
    }
  };

  const handleCopy = async (kind: 'url' | 'embed', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback in restricted contexts
    }
    setCopiedTarget(kind);
    window.setTimeout(() => setCopiedTarget(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${scene.title}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[16px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--velum-shadow-lg)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--velum-border)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--velum-accent)]">
              <IconUsers size={13} />
              <span>Share, Embed &amp; Open Session</span>
            </div>
            <h2 className="font-display text-lg font-bold truncate mt-0.5">{scene.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-2.5">
              Access Level
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SHARE_MODES.map((mode) => {
                const disabled = mode.id === 'open-session' && !allowOpenSessions;
                const active = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => applyMode(mode.id)}
                    className={`text-left p-3 rounded-[10px] border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      active
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                        : 'border-[var(--velum-border)] bg-[var(--velum-bg)] hover:border-[var(--velum-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--velum-ink)]">
                        {mode.title}
                      </span>
                      {active && <IconCheck size={13} className="text-[var(--velum-accent)] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-1 leading-snug">
                      {disabled ? 'Disabled by workspace security policy' : mode.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {isShared && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="velum-share-url-input"
                    className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]"
                  >
                    Shareable URL
                  </label>
                  {openSessionRemaining && (
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-pine)]">
                      {openSessionRemaining}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="velum-share-url-input"
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 h-9 px-3 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs font-mono-tabular text-[var(--velum-ink-secondary)] outline-none"
                  />
                  <VelumButton
                    variant="primary"
                    size="sm"
                    onClick={() => handleCopy('url', shareUrl)}
                  >
                    {copiedTarget === 'url' ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    {copiedTarget === 'url' ? 'Copied' : 'Copy Link'}
                  </VelumButton>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--velum-border)] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--velum-ink)]">
                      Allow interactive &lt;iframe&gt; embed
                    </div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)]">
                      Embed live boards in Notion, Linear, Confluence, or docs.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowEmbed}
                    aria-label="Allow iframe embed"
                    onClick={handleToggleEmbed}
                    className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      allowEmbed ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                    }`}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                        allowEmbed ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {allowEmbed && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        Embed HTML Snippet
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('embed', embedCode)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                      >
                        {copiedTarget === 'embed' ? <IconCheck size={12} /> : <IconCopy size={12} />}
                        {copiedTarget === 'embed' ? 'Copied Embed' : 'Copy Embed Code'}
                      </button>
                    </div>
                    <pre className="p-2.5 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border)] text-[10.5px] font-mono-tabular text-[var(--velum-ink-secondary)] overflow-x-auto whitespace-pre-wrap break-all">
                      {embedCode}
                    </pre>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                    <IconShield size={13} />
                    <label htmlFor="velum-share-pass-hint">Access Note / Hint</label>
                  </div>
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      id="velum-share-pass-hint"
                      type="text"
                      value={passwordHint}
                      onChange={(e) => setPasswordHint(e.target.value)}
                      onBlur={handleSaveHint}
                      placeholder="Optional note for guests (e.g., Q4 Review)"
                      className="flex-1 h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border)] text-xs outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                </div>

                {/* Server-Enforced Passcode & Link Expiration */}
                <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)]/60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--velum-ink)]">
                      Server Passcode &amp; Expiration
                    </span>
                    {hasPasscode && (
                      <span className="text-[10.5px] font-mono-tabular font-semibold text-[var(--velum-pine)]">
                        Passcode Active
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder={hasPasscode ? 'Enter new passcode to replace' : 'Set required passcode…'}
                      aria-label="Share link passcode"
                      className="flex-1 min-w-[160px] h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-xs outline-none focus:border-[var(--velum-accent)]"
                    />
                    <select
                      aria-label="Share link expiration"
                      value={expirationWindow}
                      onChange={(e) => {
                        const nextExp = e.target.value as 'none' | '24h' | '7d';
                        setExpirationWindow(nextExp);
                        void handleSaveProtection({ nextExp });
                      }}
                      className="h-8 px-2 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-xs cursor-pointer"
                    >
                      <option value="none">No expiry</option>
                      <option value="24h">Expires in 24h</option>
                      <option value="7d">Expires in 7d</option>
                    </select>
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      disabled={savingProtection}
                      onClick={() => void handleSaveProtection()}
                    >
                      {savingProtection ? 'Saving…' : 'Apply'}
                    </VelumButton>
                    {hasPasscode && (
                      <button
                        type="button"
                        onClick={() => void handleSaveProtection({ clearPasscode: true })}
                        className="text-[11px] font-semibold text-[var(--velum-danger)] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {protectionNote && (
                    <div className="text-[11px] text-[var(--velum-accent)] font-medium">
                      {protectionNote}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-3.5 border-t border-[var(--velum-border)] bg-[var(--velum-bg)]/60">
          {isShared ? (
            <VelumButton
              variant="danger"
              size="sm"
              onClick={() => applyMode('private')}
            >
              Revoke Public Link
            </VelumButton>
          ) : (
            <span className="text-[11px] text-[var(--velum-ink-muted)]">
              Board is currently private to your workspace.
            </span>
          )}
          <VelumButton variant="secondary" size="sm" onClick={onClose}>
            Done
          </VelumButton>
        </div>
      </div>
    </div>
  );
}
