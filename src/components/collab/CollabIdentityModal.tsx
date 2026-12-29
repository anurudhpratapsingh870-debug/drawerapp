import React, { useEffect, useState } from 'react';
import type { RemoteCollaborator } from '../../types/excalidraw';
import type { CollabConnectionStatus } from '../../services/collabClient';
import {
  COLLAB_IDENTITY_COLORS,
  buildLiveRoomInviteUrl,
  generateLiveRoomCode,
  generateUniqueCollabId,
  getInitials,
  sanitizeRoomCode,
  type CollabIdentity,
} from '../../utils/collabIdentity';
import {
  ErrorState,
  Field,
  Input,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useCalqueToast,
} from '../ui';

/* -------------------------------------------------------------------------- */
/* Bespoke 16x16 inline SVGs matching Calque header icons (Search/Play/Share) */
/* -------------------------------------------------------------------------- */

function SvgCursorChat({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 4.25A1.75 1.75 0 0 1 4.25 2.5h7.5a1.75 1.75 0 0 1 1.75 1.75v5a1.75 1.75 0 0 1-1.75 1.75H7.4L4.25 13.75V11h0A1.75 1.75 0 0 1 2.5 9.25v-5Z" />
      <path d="M5.5 6h5M5.5 8.5h3" />
    </svg>
  );
}

function SvgLink({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.75 9.25a3 3 0 0 0 4.24 0l2-2a3 3 0 0 0-4.24-4.24l-.9.9" />
      <path d="M9.25 6.75a3 3 0 0 0-4.24 0l-2 2a3 3 0 1 0 4.24 4.24l.9-.9" />
    </svg>
  );
}

function SvgCheck({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m3 8.25 3.25 3.25L13 4.75" />
    </svg>
  );
}

function SvgCopy({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" />
    </svg>
  );
}

function SvgPlus({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8 3.25v9.5M3.25 8h9.5" />
    </svg>
  );
}

function SvgRefresh({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M13 8a5 5 0 1 1-1.35-3.42" />
      <path d="M13 3v2.5h-2.5" />
    </svg>
  );
}

function SvgJoinRoom({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.5 3.5H4A1.5 1.5 0 0 0 2.5 5v6A1.5 1.5 0 0 0 4 12.5h2.5" />
      <path d="M10.25 5.25 13 8l-2.75 2.75M13 8H6.5" />
    </svg>
  );
}

function SvgExport({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8 2.75v7.5M5.25 7.5 8 10.25l2.75-2.75" />
      <path d="M2.75 11.25v1a1.5 1.5 0 0 0 1.5 1.5h7.5a1.5 1.5 0 0 0 1.5-1.5v-1" />
    </svg>
  );
}

function SvgShieldCheck({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8 1.75 13 3.7v4.1c0 3.05-2.1 5.3-5 6.45-2.9-1.15-5-3.4-5-6.45V3.7l5-1.95Z" />
      <path d="m5.75 8 1.6 1.6 3.1-3.1" />
    </svg>
  );
}

function SvgSignOut({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6.25 2.75H4A1.25 1.25 0 0 0 2.75 4v8A1.25 1.25 0 0 0 4 13.25h2.25" />
      <path d="M10.5 5.25 13.25 8l-2.75 2.75M13.25 8H6.5" />
    </svg>
  );
}

function SvgLivePeers({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="6" cy="5.5" r="2.25" />
      <path d="M2.25 12.75c0-2 1.68-3.5 3.75-3.5s3.75 1.5 3.75 3.5" />
      <circle cx="11.25" cy="6" r="1.75" />
      <path d="M11.75 9.6c1.25.25 2.25 1.3 2.25 2.65" />
    </svg>
  );
}

function GoogleMarkSvg() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export interface CollabIdentityModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomId: string;
  identity: CollabIdentity;
  googleUser?: { displayName: string; email?: string | null } | null;
  connectionStatus: CollabConnectionStatus;
  peers: readonly RemoteCollaborator[];
  studioLabel: string;
  displayName?: string;
  showFloatingPill?: boolean;
  cursorChatOpen?: boolean;
  unreadChatCount?: number;
  onToggleCursorChat?: () => void;
  onSaveIdentity: (next: CollabIdentity) => void;
  onSwitchRoom: (nextRoomId: string) => void;
  onReconnect: () => void;
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  onOpenShareExport?: () => void;
}

/**
 * Native Calque Atelier (`at-island` / `at-icon-btn` / `at-popover`)
 * Live Collaboration Island & Anchored Popover.
 * Built with the exact 44px island height, 12px outer radius, 6px inner button
 * radius, and bespoke 16x16 inline SVGs matching Search, Play, and Share.
 */
export function CollabIdentityModal({
  open,
  onOpenChange,
  roomId,
  identity,
  googleUser,
  connectionStatus,
  peers,
  studioLabel,
  displayName,
  showFloatingPill = true,
  cursorChatOpen = false,
  unreadChatCount = 0,
  onToggleCursorChat,
  onSaveIdentity,
  onSwitchRoom,
  onReconnect,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenShareExport,
}: CollabIdentityModalProps) {
  const { showToast } = useCalqueToast();
  const [activeTab, setActiveTab] = useState<'room' | 'identity'>('room');
  const [nameDraft, setNameDraft] = useState(identity.displayName);
  const [idDraft, setIdDraft] = useState(identity.uniqueId);
  const [colorDraft, setColorDraft] = useState(identity.color);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNameDraft(googleUser?.displayName || identity.displayName);
    setIdDraft(identity.uniqueId);
    setColorDraft(identity.color);
    setGoogleError(null);
    setJoinError(null);
  }, [open, identity, googleUser?.displayName]);

  const selfName = googleUser?.displayName || displayName || identity.displayName || 'You';
  const inviteUrl = buildLiveRoomInviteUrl(roomId);
  const isLive = connectionStatus === 'connected';
  const totalOnline = peers.length + 1;

  const statusToneClass = isLive
    ? 'bg-[var(--velum-pine)]'
    : connectionStatus === 'offline'
    ? 'bg-[var(--velum-danger)]'
    : 'bg-[var(--velum-brass)]';

  const statusText = isLive
    ? peers.length > 0
      ? `${totalOnline} live`
      : 'Live'
    : connectionStatus === 'reconnecting'
    ? 'Syncing'
    : connectionStatus === 'connecting'
    ? 'Connecting'
    : 'Offline';

  const handleCopyInvite = async (targetRoom = roomId) => {
    const url = buildLiveRoomInviteUrl(targetRoom);
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
      showToast({
        title: `Live ${studioLabel} link copied`,
        description: `Room ${targetRoom}`,
        tone: 'success',
      });
    } catch {
      showToast({ title: 'Copy unavailable', description: url, tone: 'warning' });
    }
  };

  const handleCopyRoomCode = async () => {
    try {
      await navigator.clipboard?.writeText(roomId);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1500);
    } catch {
      // silent fallback
    }
  };

  const handleCopyUniqueId = async () => {
    try {
      await navigator.clipboard?.writeText(idDraft);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
      showToast({ title: 'Unique ID copied', description: idDraft, tone: 'success' });
    } catch {
      showToast({ title: 'Copy unavailable', description: idDraft, tone: 'warning' });
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameDraft.trim().slice(0, 48) || `Creator ${idDraft.slice(-4)}`;
    const cleanId =
      idDraft.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || generateUniqueCollabId();
    onSaveIdentity({
      uniqueId: cleanId,
      displayName: cleanName,
      color: colorDraft,
      updatedAt: Date.now(),
    });
    showToast({
      title: 'Identity updated',
      description: `${cleanName} · ${cleanId}`,
      tone: 'success',
    });
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeRoomCode(joinInput);
    if (!clean || clean.length < 3) {
      setJoinError('Enter a room code (RM-…) or paste a Calque invite link.');
      return;
    }
    setJoinError(null);
    setJoinInput('');
    setJoinOpen(false);
    onSwitchRoom(clean);
    showToast({
      title: `Joined room ${clean}`,
      description: 'Synced live via WebSocket + Yjs.',
      tone: 'success',
    });
  };

  const handleNewSharedRoom = () => {
    const code = generateLiveRoomCode();
    onSwitchRoom(code);
    void handleCopyInvite(code);
  };

  const handleGoogleClick = async () => {
    if (!onSignInGoogle) {
      setGoogleError(
        'Google Sign-In is not connected here. Use your Unique ID below to collaborate instantly.'
      );
      return;
    }
    setGoogleBusy(true);
    setGoogleError(null);
    try {
      await onSignInGoogle();
      showToast({ title: 'Signed in with Google', tone: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Popup was closed or blocked.';
      setGoogleError(`${msg} You can keep collaborating with your Unique ID below.`);
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {showFloatingPill && (
        <PopoverAnchor asChild>
          <div
            data-testid="live-room-island"
            onPointerDown={(e) => e.stopPropagation()}
            style={{ backgroundColor: 'var(--velum-surface)' }}
            className="hidden sm:flex fixed top-[64px] right-3 z-20 h-[44px] px-1.5 items-center gap-1 rounded-[12px] border border-[var(--velum-border-strong)] text-[var(--velum-ink)] shadow-[var(--shadow-l2)] select-none"
          >
            {/* Collaborators / Room button — native 32px height, 6px radius */}
            <button
              type="button"
              data-testid="live-room-pill"
              data-active={open ? 'true' : 'false'}
              aria-expanded={open}
              aria-haspopup="dialog"
              onClick={() => onOpenChange(!open)}
              title={`Room ${roomId} · Invite, manage peers, or sign in`}
              className={`h-8 px-1.5 rounded-[6px] inline-flex items-center gap-2 cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] ${
                open
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
              }`}
            >
              <span className="inline-flex items-center -space-x-1.5 shrink-0" aria-hidden="true">
                <span
                  style={{ backgroundColor: identity.color }}
                  className="relative inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white ring-2 ring-[var(--velum-surface)]"
                >
                  {getInitials(selfName)}
                  <span
                    className={`absolute -bottom-[1px] -right-[1px] h-2 w-2 rounded-full ring-[1.5px] ring-[var(--velum-surface)] ${statusToneClass} ${
                      isLive ? '' : 'motion-safe:animate-pulse'
                    }`}
                  />
                </span>
                {peers.slice(0, 2).map((peer) => (
                  <span
                    key={peer.clientId}
                    style={{ backgroundColor: peer.color }}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white ring-2 ring-[var(--velum-surface)]"
                  >
                    {getInitials(peer.name)}
                  </span>
                ))}
                {peers.length > 2 && (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--velum-surface-muted)] text-[10px] font-semibold tabular-nums text-[var(--velum-ink-secondary)] ring-2 ring-[var(--velum-surface)]">
                    +{peers.length - 2}
                  </span>
                )}
              </span>

              <span className="tabular-nums whitespace-nowrap text-[12.5px] font-medium text-[var(--velum-ink)] pr-0.5">
                {statusText}
              </span>
            </button>

            <div className="w-px h-5 bg-[var(--velum-border)] shrink-0" aria-hidden="true" />

            {/* 1-Click Copy Invite Link — native 32x32 6px-radius icon button */}
            <button
              type="button"
              data-testid="live-room-quick-copy-btn"
              aria-label="Copy live room link"
              title={copiedLink ? 'Link copied' : `Copy live invite link (${roomId})`}
              onClick={() => void handleCopyInvite()}
              className="w-8 h-8 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
            >
              {copiedLink ? (
                <SvgCheck className="w-4 h-4 text-[var(--velum-pine)]" />
              ) : (
                <SvgLink className="w-4 h-4" />
              )}
            </button>

            {/* Room Chat — native 32x32 6px-radius icon button */}
            {onToggleCursorChat && (
              <button
                type="button"
                data-testid="live-cursor-chat-trigger"
                data-active={cursorChatOpen ? 'true' : 'false'}
                aria-label="Open Room Chat"
                aria-pressed={cursorChatOpen}
                title="Open Room Chat (press / on canvas for cursor chat)"
                onClick={onToggleCursorChat}
                className={`relative w-8 h-8 rounded-[6px] inline-flex items-center justify-center cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] ${
                  cursorChatOpen
                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <SvgCursorChat className="w-4 h-4" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--velum-accent-brand)] text-white text-[9.5px] font-bold tabular-nums inline-flex items-center justify-center">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </PopoverAnchor>
      )}

      {/* Solid Anchored Popover (12px radius, global --velum-* tokens so portals are NEVER transparent) */}
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        collisionPadding={12}
        data-testid="collab-identity-modal"
        onPointerDown={(e) => e.stopPropagation()}
        style={{ backgroundColor: 'var(--velum-surface)', color: 'var(--velum-ink)' }}
        className="w-[336px] max-w-[calc(100vw-24px)] p-0 rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l2)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <SvgLivePeers className="w-4 h-4 text-[var(--velum-ink-secondary)] shrink-0" />
              <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)] truncate">
                {studioLabel} Live Room
              </h2>
            </div>
            <button
              type="button"
              data-testid="collab-active-room-code"
              onClick={() => void handleCopyRoomCode()}
              title="Copy room code"
              className="mt-0.5 ml-6 inline-flex items-center gap-1 font-mono text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <span>{roomId}</span>
              {copiedCode ? (
                <SvgCheck className="w-3 h-3 text-[var(--velum-pine)]" />
              ) : (
                <SvgCopy className="w-3 h-3 opacity-70" />
              )}
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 h-6 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[11px] font-medium tabular-nums text-[var(--velum-ink-secondary)] shrink-0">
            <span className={`w-1.5 h-1.5 rounded-full ${statusToneClass}`} aria-hidden="true" />
            {statusText}
          </span>
        </div>

        {/* Underline Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'room' | 'identity')}>
          <TabsList
            variant="underline"
            className="w-full justify-start gap-5 border-b border-[var(--velum-border)] px-4"
          >
            <TabsTrigger value="room" className="pb-2 text-[12.5px]">
              People &amp; Link
            </TabsTrigger>
            <TabsTrigger value="identity" className="pb-2 text-[12.5px]">
              Identity &amp; Google
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Invite Link & Active Roster */}
          <TabsContent value="room" className="mt-0 divide-y divide-[var(--velum-border)]">
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 h-9 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] pl-2.5 pr-1 focus-within:ring-2 focus-within:ring-[var(--velum-accent-brand)]">
                <SvgLink className="w-3.5 h-3.5 shrink-0 text-[var(--velum-ink-muted)]" />
                <input
                  readOnly
                  aria-label="Live room invite link"
                  value={inviteUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 bg-transparent font-mono text-[11.5px] text-[var(--velum-ink-secondary)] focus:outline-none truncate"
                />
                <button
                  type="button"
                  data-testid="collab-copy-invite-btn"
                  onClick={() => void handleCopyInvite()}
                  className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] hover:opacity-90 inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer shrink-0 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                >
                  {copiedLink ? <SvgCheck className="w-3 h-3" /> : <SvgCopy className="w-3 h-3" />}
                  <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[12px]">
                <button
                  type="button"
                  data-testid="collab-new-room-btn"
                  onClick={handleNewSharedRoom}
                  className="h-7 px-2 -ml-1 rounded-[6px] inline-flex items-center gap-1.5 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                >
                  <SvgPlus className="w-3.5 h-3.5" />
                  <span>New room</span>
                </button>
                <div className="flex items-center gap-1">
                  {!isLive && (
                    <button
                      type="button"
                      onClick={onReconnect}
                      className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <SvgRefresh className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setJoinOpen((v) => !v)}
                    className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)] cursor-pointer transition-colors font-medium"
                  >
                    <SvgJoinRoom className="w-3.5 h-3.5" />
                    <span>Join</span>
                  </button>
                  {onOpenShareExport && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        onOpenShareExport();
                      }}
                      className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      <SvgExport className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>
                  )}
                </div>
              </div>

              {joinOpen && (
                <form onSubmit={handleJoinRoom} className="pt-1 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <Input
                      autoFocus
                      data-testid="collab-join-room-input"
                      aria-label="Room code or invite link"
                      aria-invalid={joinError ? 'true' : undefined}
                      value={joinInput}
                      onChange={(e) => {
                        setJoinInput(e.target.value);
                        if (joinError) setJoinError(null);
                      }}
                      placeholder="RM-XXXX-XXXX or paste URL"
                      className="h-8 min-w-0 flex-1 font-mono text-[12px] rounded-[6px]"
                    />
                    <button
                      type="submit"
                      data-testid="collab-join-room-submit"
                      className="h-8 px-3 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors shrink-0"
                    >
                      Go
                    </button>
                  </div>
                  {joinError && (
                    <p role="alert" className="text-[11.5px] font-medium text-[var(--velum-danger)]">
                      {joinError}
                    </p>
                  )}
                </form>
              )}
            </div>

            {/* Active Roster */}
            <div className="p-2">
              <div className="px-2 pt-1 pb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                <span>Active now</span>
                <span className="tabular-nums">{totalOnline}</span>
              </div>

              <div className="space-y-0.5 max-h-[192px] overflow-y-auto velum-thin-scroll">
                <button
                  type="button"
                  onClick={() => setActiveTab('identity')}
                  className="w-full flex items-center justify-between gap-2.5 rounded-[6px] px-2 py-1.5 text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="relative inline-flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                      style={{ backgroundColor: colorDraft }}
                    >
                      {getInitials(selfName)}
                      <span
                        className={`absolute -bottom-[1px] -right-[1px] h-2 w-2 rounded-full ring-[1.5px] ring-[var(--velum-surface)] ${statusToneClass}`}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[var(--velum-ink)]">
                        {selfName}{' '}
                        <span className="font-normal text-[var(--velum-ink-muted)]">(you)</span>
                      </div>
                      <div className="truncate font-mono text-[11px] text-[var(--velum-ink-muted)]">
                        {googleUser?.email || identity.uniqueId}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] shrink-0">
                    {googleUser ? 'Google' : 'Edit'}
                  </span>
                </button>

                {peers.length === 0 ? (
                  <div
                    data-testid="collab-solo-empty"
                    className="mx-1 mt-1 rounded-[6px] bg-[var(--velum-surface-muted)] px-2.5 py-2 text-[12px] leading-snug text-[var(--velum-ink-muted)]"
                  >
                    Open the invite link in another browser to see live cursors and edits sync.
                  </div>
                ) : (
                  <div data-testid="collab-peers-list" className="space-y-0.5">
                    {peers.map((peer) => (
                      <div
                        key={peer.clientId}
                        className="flex items-center justify-between gap-2.5 rounded-[6px] px-2 py-1.5 hover:bg-[var(--velum-surface-muted)] transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="relative inline-flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                            style={{ backgroundColor: peer.color || 'var(--velum-accent-brand)' }}
                          >
                            {getInitials(peer.name)}
                            <span className="absolute -bottom-[1px] -right-[1px] h-2 w-2 rounded-full bg-[var(--velum-pine)] ring-[1.5px] ring-[var(--velum-surface)]" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-[var(--velum-ink)]">
                              {peer.name}
                            </div>
                            <div className="truncate font-mono text-[11px] text-[var(--velum-ink-muted)]">
                              {peer.uniqueId || peer.clientId}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-[var(--velum-pine)] shrink-0">
                          Live
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: Identity & Google Sign-In */}
          <TabsContent value="identity" className="mt-0 p-3.5 space-y-3">
            {googleUser ? (
              <div className="flex items-center justify-between gap-2.5 rounded-[6px] bg-[var(--velum-surface-muted)] px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <SvgShieldCheck className="w-4 h-4 shrink-0 text-[var(--velum-pine)]" />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-[var(--velum-ink)]">
                      {googleUser.displayName}
                    </div>
                    <div className="truncate text-[11px] text-[var(--velum-ink-muted)]">
                      {googleUser.email || 'Signed in with Google'}
                    </div>
                  </div>
                </div>
                {onSignOutGoogle && (
                  <button
                    type="button"
                    onClick={() => void onSignOutGoogle()}
                    className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[12px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                  >
                    <SvgSignOut className="w-3.5 h-3.5" />
                    <span>Out</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={googleBusy}
                  aria-busy={googleBusy}
                  data-testid="collab-google-signin-btn"
                  onClick={() => void handleGoogleClick()}
                  className="w-full h-9 px-3 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[13px] font-medium text-[var(--velum-ink)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                >
                  <GoogleMarkSvg />
                  <span>{googleBusy ? 'Signing in…' : 'Continue with Google'}</span>
                </button>
                {googleError && (
                  <ErrorState
                    compact
                    title="Google Sign-In unavailable"
                    message={googleError}
                    onRetry={() => void handleGoogleClick()}
                  />
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <div className="h-px flex-1 bg-[var(--velum-border)]" />
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                or unique ID
              </span>
              <div className="h-px flex-1 bg-[var(--velum-border)]" />
            </div>

            <form onSubmit={handleSave} className="space-y-2.5">
              <Field label="Display name">
                <Input
                  data-testid="collab-name-input"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Aman, Maya, Reviewer"
                  maxLength={48}
                  className="h-8.5 text-[13px] rounded-[6px]"
                />
              </Field>

              <Field label="Unique Collaborator ID">
                <div className="flex items-center gap-1.5">
                  <Input
                    data-testid="collab-unique-id-input"
                    value={idDraft}
                    onChange={(e) => setIdDraft(e.target.value)}
                    className="h-8.5 min-w-0 flex-1 font-mono text-[12px] rounded-[6px]"
                    maxLength={32}
                  />
                  <button
                    type="button"
                    aria-label="Copy Unique ID"
                    onClick={() => void handleCopyUniqueId()}
                    className="w-8 h-8 rounded-[6px] inline-flex items-center justify-center border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                  >
                    {copiedId ? (
                      <SvgCheck className="w-3.5 h-3.5 text-[var(--velum-pine)]" />
                    ) : (
                      <SvgCopy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Generate new Unique ID"
                    onClick={() => setIdDraft(generateUniqueCollabId())}
                    className="w-8 h-8 rounded-[6px] inline-flex items-center justify-center border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
                  >
                    <SvgRefresh className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Field>

              <div className="space-y-1.5">
                <span className="block text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                  Cursor color
                </span>
                <div className="flex flex-wrap gap-2">
                  {COLLAB_IDENTITY_COLORS.map((hex) => {
                    const active = colorDraft.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Select color ${hex}`}
                        aria-pressed={active}
                        onClick={() => setColorDraft(hex)}
                        className={`h-6 w-6 cursor-pointer rounded-full transition-transform duration-150 ease-out hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--velum-accent-brand)] ${
                          active
                            ? 'ring-2 ring-[var(--velum-ink)] ring-offset-2 ring-offset-[var(--velum-surface)] scale-105'
                            : ''
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                data-testid="collab-save-identity-btn"
                className="w-full h-8.5 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] hover:opacity-90 text-[13px] font-medium cursor-pointer transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
              >
                Save &amp; Update Live
              </button>
            </form>
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
