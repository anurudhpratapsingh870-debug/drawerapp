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
  IconCopy,
  IconShield,
  IconUsers,
} from '../icons/VelumIcons';
import { CalqueSwitch } from '../ui/VelumPrimitives';
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  Field,
  Input,
  Select,
  emitCalqueToast,
} from '../ui';
import { playTactileSound } from '../../utils/tactileSound';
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

const EXPIRATION_OPTIONS = [
  { value: 'none', label: 'No expiry' },
  { value: '24h', label: 'Expires in 24h' },
  { value: '7d', label: 'Expires in 7d' },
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
  const [protectionNote, setProtectionNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingProtection, setSavingProtection] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const shareProtectionKey = scene ? scene.shareId || scene.id : '';

  const loadShareStatus = React.useCallback(async (targetKey: string) => {
    setStatusError(null);
    try {
      const r = await fetch(`/api/share/status/${encodeURIComponent(targetKey)}`);
      if (!r.ok) {
        if (r.status >= 500) {
          throw new Error(`Share policy status check failed (HTTP ${r.status}).`);
        }
        return;
      }
      const st = (await r.json()) as {
        hasPasscode?: boolean;
        expiresAt?: string | null;
      } | null;
      if (!st) return;
      setHasPasscode(Boolean(st.hasPasscode));
      if (st.expiresAt) {
        const hrs = (Date.parse(st.expiresAt) - Date.now()) / 3600000;
        setExpirationWindow(hrs > 36 ? '7d' : '24h');
      } else {
        setExpirationWindow('none');
      }
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to check server share protection status.'
      );
    }
  }, []);

  useEffect(() => {
    if (!scene) return;
    setSelectedMode(scene.shareMode || 'private');
    setAllowEmbed(scene.allowEmbed !== false);
    setPasswordHint(scene.sharePasswordHint || '');
    setPasscodeInput('');
    setCopiedTarget(null);
    setProtectionNote(null);
    void loadShareStatus(scene.shareId || scene.id);
  }, [scene, loadShareStatus]);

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
        setProtectionNote({
          ok: false,
          text: body.error || 'Could not sync share policy with server.',
        });
      }
    } catch {
      setProtectionNote({
        ok: false,
        text: 'Offline: share preference saved locally, server sync deferred.',
      });
    }
  };

  const applyMode = (mode: 'private' | 'view' | 'edit' | 'open-session') => {
    setSelectedMode(mode);
    if (mode === 'private') {
      const revoked = revokeBoardShareConfig();
      onUpdateShare(scene.id, revoked);
      void syncShareToServer(revoked);
      emitCalqueToast({ title: 'Board link revoked (Private)', tone: 'info' });
      return;
    }
    const patch = createBoardShareConfig(scene, mode, {
      allowEmbed,
      passwordHint,
    });
    onUpdateShare(scene.id, patch);
    void syncShareToServer(patch);
    emitCalqueToast({
      title: `Share access set to ${SHARE_MODES.find((m) => m.id === mode)?.title}`,
      tone: 'success',
    });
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
      emitCalqueToast({
        title: next ? 'Embed iframe enabled' : 'Embed iframe disabled',
        tone: 'info',
      });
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
        const msg = opts?.clearPasscode
          ? 'Passcode cleared.'
          : data.hasPasscode
          ? 'Server passcode & expiry active.'
          : 'Link expiry policy saved.';
        setProtectionNote({ ok: true, text: msg });
        emitCalqueToast({ title: msg, tone: 'success' });
      } else {
        setProtectionNote({
          ok: false,
          text: data.error || 'Failed to save link protection.',
        });
      }
    } catch {
      setProtectionNote({
        ok: false,
        text: 'Offline: could not reach server policy store.',
      });
    } finally {
      setSavingProtection(false);
    }
  };

  const handleCopy = async (kind: 'url' | 'embed', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      emitCalqueToast({
        title: 'Clipboard access blocked',
        description: 'Copy the text manually from the field.',
        tone: 'warning',
      });
    }
    playTactileSound('copy');
    emitCalqueToast({
      message: kind === 'embed' ? 'Copied embed snippet to clipboard.' : 'Copied share link to clipboard.',
      tone: 'success',
    });
    setCopiedTarget(kind);
    window.setTimeout(() => setCopiedTarget(null), 1800);
  };

  return (
    <Dialog open={Boolean(scene)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="lg"
        aria-label={`Share ${scene.title}`}
        className="max-w-xl"
      >
        <DialogHeader>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[var(--velum-ink-muted)]">
            <IconUsers size={13} />
            <span>Share, Embed &amp; Open Session</span>
          </div>
          <DialogTitle className="font-display text-xl truncate mt-0.5">
            {scene.title}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure access level, iframe embed, passcode, and link expiration.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-5">
          {statusError && (
            <ErrorState
              compact
              title="Could not verify server share policy"
              message={statusError}
              onRetry={() => void loadShareStatus(shareProtectionKey)}
            />
          )}

          <div>
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-2.5">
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
                    className={`text-left p-3.5 rounded-[10px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
                      active
                        ? 'border-2 border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]'
                        : 'border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--velum-ink)]">
                        {mode.title}
                      </span>
                      {active && (
                        <span className="w-4 h-4 rounded-full bg-[var(--velum-pine)] text-[var(--velum-on-accent-brand)] inline-flex items-center justify-center shrink-0">
                          <IconCheck size={10} />
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-1 leading-snug">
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
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Shareable URL
                  </span>
                  {openSessionRemaining && (
                    <Badge variant="success">{openSessionRemaining}</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Field label="Shareable URL" labelClassName="sr-only" className="flex-1">
                    <Input
                      id="velum-share-url-input"
                      type="text"
                      readOnly
                      value={shareUrl}
                      className="font-mono-tabular text-xs bg-[var(--velum-surface-muted)]"
                    />
                  </Field>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => void handleCopy('url', shareUrl)}
                  >
                    {copiedTarget === 'url' ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{copiedTarget === 'url' ? 'Copied' : 'Copy Link'}</span>
                  </Button>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--velum-border)] space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
                      Allow interactive &lt;iframe&gt; embed
                    </div>
                    <p className="text-[11.5px] text-[var(--velum-ink-secondary)]">
                      Embed live boards in Notion, Linear, Confluence, or docs.
                    </p>
                  </div>
                  <CalqueSwitch
                    checked={allowEmbed}
                    onChange={handleToggleEmbed}
                    ariaLabel="Allow iframe embed"
                  />
                </div>

                {allowEmbed && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[var(--velum-ink-muted)]">
                        Embed HTML Snippet
                      </span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => void handleCopy('embed', embedCode)}
                      >
                        {copiedTarget === 'embed' ? <IconCheck size={12} /> : <IconCopy size={12} />}
                        <span>{copiedTarget === 'embed' ? 'Copied Embed' : 'Copy Embed Code'}</span>
                      </Button>
                    </div>
                    <pre className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11px] font-mono-tabular text-[var(--velum-ink-secondary)] overflow-x-auto whitespace-pre-wrap break-all">
                      {embedCode}
                    </pre>
                  </div>
                )}

                <Field
                  label={
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--velum-ink-secondary)]">
                      <IconShield size={13} />
                      <span>Access Note / Hint</span>
                    </span>
                  }
                >
                  <Input
                    id="velum-share-pass-hint"
                    type="text"
                    value={passwordHint}
                    onChange={(e) => setPasswordHint(e.target.value)}
                    onBlur={handleSaveHint}
                    placeholder="Optional note for guests (e.g., Q4 Review)"
                    className="bg-[var(--velum-canvas-bg)]"
                  />
                </Field>

                {/* Server-Enforced Passcode & Link Expiration */}
                <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                      Server Passcode &amp; Expiration
                    </span>
                    {hasPasscode && <Badge variant="success">Passcode Active</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Field label="Share link passcode" labelClassName="sr-only" className="flex-1 min-w-[160px]">
                      <Input
                        type="password"
                        value={passcodeInput}
                        onChange={(e) => setPasscodeInput(e.target.value)}
                        placeholder={hasPasscode ? 'Enter new passcode to replace' : 'Set required passcode…'}
                        className="bg-[var(--velum-surface)] text-xs"
                      />
                    </Field>
                    <Select
                      ariaLabel="Share link expiration"
                      value={expirationWindow}
                      onChange={(next) => {
                        const nextExp = next as 'none' | '24h' | '7d';
                        setExpirationWindow(nextExp);
                        void handleSaveProtection({ nextExp });
                      }}
                      options={EXPIRATION_OPTIONS}
                      className="w-40"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={savingProtection}
                      onClick={() => void handleSaveProtection()}
                    >
                      {savingProtection ? 'Saving…' : 'Apply'}
                    </Button>
                    {hasPasscode && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => void handleSaveProtection({ clearPasscode: true })}
                        className="text-[var(--velum-danger)]"
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  {protectionNote && (
                    <div
                      role={protectionNote.ok ? 'status' : 'alert'}
                      className={`text-[11.5px] font-medium ${
                        protectionNote.ok ? 'text-[var(--velum-success)]' : 'text-[var(--velum-danger)]'
                      }`}
                    >
                      {protectionNote.text}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogBody>

        <DialogFooter className="justify-between">
          {isShared ? (
            <Button variant="danger" size="sm" onClick={() => applyMode('private')}>
              Revoke Public Link
            </Button>
          ) : (
            <span className="text-[11.5px] text-[var(--velum-ink-secondary)]">
              Board is currently private to your workspace.
            </span>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
