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
import { authorizedFetch } from '../../services/clientAuth';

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

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://calque.studio';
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

  const syncShareToServer = async (patch: BoardShareUpdate) => {
    try {
      const resp = await authorizedFetch('/api/share/open-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: scene.shareId || `share_${scene.id}`,
          sceneId: scene.id,
          mode: patch.shareMode || 'private',
          token: patch.shareLinkToken || scene.shareLinkToken || scene.shareId,
          allowEmbed: patch.allowEmbed !== false,
          passwordHint: patch.sharePasswordHint,
          expiresAt:
            typeof patch.openSessionExpiresAt === 'number'
              ? new Date(patch.openSessionExpiresAt).toISOString()
              : null,
          sceneSnapshot: patch.shareMode === 'private' ? undefined : scene,
        }),
      });
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        setProtectionNote(body.error || 'Could not sync share policy with server.');
      }
    } catch {
      // ignore offline
    }
  };

  const applyMode = (mode: 'private' | 'view' | 'edit' | 'open-session') => {
    setSelectedMode(mode);
    if (mode === 'private') {
      const revoked = revokeBoardShareConfig();
      onUpdateShare(scene.id, revoked);
      void syncShareToServer(revoked);
      return;
    }
    const patch = createBoardShareConfig(scene, mode, {
      allowEmbed,
      passwordHint,
    });
    onUpdateShare(scene.id, patch);
    void syncShareToServer(patch);
  };

  const handleToggleEmbed = () => {
    const next = !allowEmbed;
    setAllowEmbed(next);
    if (selectedMode !== 'private') {
      const patch = createBoardShareConfig(scene, selectedMode, {
        allowEmbed: next,
        passwordHint,
      });
      onUpdateShare(scene.id, patch);
      void syncShareToServer(patch);
    }
  };

  const handleSaveHint = () => {
    if (selectedMode === 'private') return;
    const patch = createBoardShareConfig(scene, selectedMode, {
      allowEmbed,
      passwordHint,
    });
    onUpdateShare(scene.id, patch);
    void syncShareToServer(patch);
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
      const resp = await authorizedFetch('/api/share/protect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: shareProtectionKey,
          sceneId: scene.id,
          mode: selectedMode,
          token: scene.shareLinkToken || shareProtectionKey,
          allowEmbed,
          passwordHint: passwordHint || undefined,
          sceneSnapshot: scene,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${scene.title}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#ffffff] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[#000000]/70 dark:text-white/70">
              <IconUsers size={13} />
              <span>Share, Embed &amp; Open Session</span>
            </div>
            <h2 className="font-display text-xl font-semibold tracking-[-0.02em] truncate mt-1">
              {scene.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-10 h-10 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] transition-colors cursor-pointer shrink-0"
          >
            <IconClose size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          <div>
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#000000]/65 dark:text-white/65 mb-2.5">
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
                    className={`text-left p-3.5 rounded-[16px] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      active
                        ? 'border-2 border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1f1f23]'
                        : 'border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000]/45 dark:hover:border-white/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#000000] dark:text-[#ffffff]">
                        {mode.title}
                      </span>
                      {active && (
                        <span className="w-4 h-4 rounded-full bg-[#1ea64a] text-white inline-flex items-center justify-center shrink-0">
                          <IconCheck size={10} />
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#000000]/65 dark:text-white/65 mt-1 leading-snug">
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
                    className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#000000]/65 dark:text-white/65"
                  >
                    Shareable URL
                  </label>
                  {openSessionRemaining && (
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#1ea64a]">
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
                    className="flex-1 h-10 px-3 rounded-[8px] bg-[#f7f7f5] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs font-mono-tabular text-[#000000] dark:text-[#ffffff] outline-none focus:border-[#000000] dark:focus:border-[#ffffff]"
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

              <div className="pt-4 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-[#000000] dark:text-[#ffffff]">
                      Allow interactive &lt;iframe&gt; embed
                    </div>
                    <p className="text-[11.5px] text-[#000000]/65 dark:text-white/65">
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
                      allowEmbed
                        ? 'bg-[#000000] dark:bg-[#ffffff]'
                        : 'bg-[#e6e6e6] dark:bg-[#2a2a2e]'
                    }`}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full shadow transition-transform ${
                        allowEmbed
                          ? 'translate-x-4.5 bg-[#ffffff] dark:bg-[#000000]'
                          : 'translate-x-0 bg-[#ffffff]'
                      }`}
                    />
                  </button>
                </div>

                {allowEmbed && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[#000000]/65 dark:text-white/65">
                        Embed HTML Snippet
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('embed', embedCode)}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#000000] dark:text-[#ffffff] hover:underline cursor-pointer"
                      >
                        {copiedTarget === 'embed' ? <IconCheck size={12} /> : <IconCopy size={12} />}
                        {copiedTarget === 'embed' ? 'Copied Embed' : 'Copy Embed Code'}
                      </button>
                    </div>
                    <pre className="p-3 rounded-[8px] bg-[#f7f7f5] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10.5px] font-mono-tabular text-[#000000]/80 dark:text-white/80 overflow-x-auto whitespace-pre-wrap break-all">
                      {embedCode}
                    </pre>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[#000000]/70 dark:text-white/70 shrink-0">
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
                      className="flex-1 h-9 px-3 rounded-[8px] bg-[#ffffff] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs outline-none focus:border-[#000000] dark:focus:border-[#ffffff] focus:ring-2 focus:ring-black/8 dark:focus:ring-white/15"
                    />
                  </div>
                </div>

                {/* Server-Enforced Passcode & Link Expiration */}
                <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#000000] dark:text-[#ffffff]">
                      Server Passcode &amp; Expiration
                    </span>
                    {hasPasscode && (
                      <span className="text-[10.5px] font-mono-tabular font-semibold text-[#1ea64a]">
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
                      className="flex-1 min-w-[160px] h-9 px-3 rounded-[8px] bg-[#ffffff] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs outline-none focus:border-[#000000] dark:focus:border-[#ffffff] focus:ring-2 focus:ring-black/8 dark:focus:ring-white/15"
                    />
                    <select
                      aria-label="Share link expiration"
                      value={expirationWindow}
                      onChange={(e) => {
                        const nextExp = e.target.value as 'none' | '24h' | '7d';
                        setExpirationWindow(nextExp);
                        void handleSaveProtection({ nextExp });
                      }}
                      className="h-9 px-2.5 rounded-[8px] bg-[#ffffff] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs cursor-pointer focus:border-[#000000] outline-none"
                    >
                      <option value="none">No expiry</option>
                      <option value="24h">Expires in 24h</option>
                      <option value="7d">Expires in 7d</option>
                    </select>
                    <VelumButton
                      variant="primary"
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
                    <div className="text-[11px] text-[#000000] dark:text-[#ffffff] font-medium">
                      {protectionNote}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e]">
          {isShared ? (
            <VelumButton
              variant="danger"
              size="sm"
              onClick={() => applyMode('private')}
            >
              Revoke Public Link
            </VelumButton>
          ) : (
            <span className="text-[11.5px] text-[#000000]/65 dark:text-white/65">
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
