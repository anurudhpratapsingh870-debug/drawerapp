import React from 'react';
import { BreakoutAnnouncement, BreakoutSessionState, RemoteCollaborator } from '../../types/excalidraw';
import { formatClockMMSS } from '../../utils/workshopPhase1Engine';
import { IconClose } from '../icons/VelumIcons';

interface WorkshopBreakoutOverlaysProps {
  breakoutSession?: BreakoutSessionState;
  activePageId: string;
  timerSeconds: number;
  broadcastText: string;
  onChangeBroadcastText: (val: string) => void;
  onBroadcastBreakoutMessage: () => void;
  onRecallBreakoutRooms: () => void;
  onSelectPage: (pageId: string) => void;
  activeBreakoutAnnouncement: BreakoutAnnouncement | null;
  onDismissAnnouncement: () => void;
  spotlightPeerId: string | null;
  myClientId?: string;
  currentUserName: string;
  spotlightLeaderName: string;
  remotePeers: RemoteCollaborator[];
  spotlightFollowerCount: number;
  followSpotlight: boolean;
  onToggleFollowSpotlight: () => void;
  onSummonAll: () => void;
  onToggleSpotlight: () => void;
  onTakeLead: () => void;
  topOffsetClass?: string;
}

export function WorkshopBreakoutOverlays({
  breakoutSession,
  activePageId,
  timerSeconds,
  broadcastText,
  onChangeBroadcastText,
  onBroadcastBreakoutMessage,
  onRecallBreakoutRooms,
  onSelectPage,
  activeBreakoutAnnouncement,
  onDismissAnnouncement,
  spotlightPeerId,
  myClientId,
  currentUserName,
  spotlightLeaderName,
  remotePeers,
  spotlightFollowerCount,
  followSpotlight,
  onToggleFollowSpotlight,
  onSummonAll,
  onToggleSpotlight,
  onTakeLead,
  topOffsetClass = 'top-[68px]',
}: WorkshopBreakoutOverlaysProps) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={`absolute ${topOffsetClass} left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 max-w-[calc(100%-2rem)] pointer-events-none`}
    >
      {breakoutSession?.active && (
        <div
          data-testid="workshop-breakout-bar"
          className="pointer-events-auto !rounded-full oc-floating-paper px-3 py-1.5 shadow-lg flex flex-wrap lg:flex-nowrap items-center gap-1.5 text-[11px]"
        >
          <div className="flex items-center gap-1 pr-1.5 border-r border-[var(--velum-border)] overflow-x-auto max-w-[38vw]">
            <button
              type="button"
              data-testid="breakout-room-tab-main"
              onClick={() => onSelectPage(breakoutSession.mainPageId)}
              className={`h-6.5 px-2.5 rounded-full font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                activePageId === breakoutSession.mainPageId
                  ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Main
            </button>
            {breakoutSession.rooms.map((rm) => {
              const isActiveRoom = activePageId === rm.pageId;
              const shortRoomName = rm.name.replace(/^Breakout\s+/i, '');
              return (
                <button
                  key={rm.id}
                  type="button"
                  data-testid={`breakout-room-tab-${rm.id}`}
                  title={`${rm.name} — Members: ${rm.members.join(', ')}`}
                  onClick={() => onSelectPage(rm.pageId)}
                  className={`h-6.5 px-2.5 rounded-full font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    isActiveRoom
                      ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {shortRoomName} ({rm.members.length})
                </button>
              );
            })}
          </div>

          <span className="font-mono-tabular font-semibold text-[var(--velum-accent)] px-1 whitespace-nowrap">
            {formatClockMMSS(timerSeconds)}
          </span>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onBroadcastBreakoutMessage();
            }}
            className="flex items-center gap-1"
          >
            <input
              type="text"
              data-testid="breakout-broadcast-input"
              value={broadcastText}
              onChange={(e) => onChangeBroadcastText(e.target.value)}
              placeholder="Broadcast..."
              className="h-6.5 w-28 sm:w-32 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
            />
            <button
              type="submit"
              data-testid="breakout-broadcast-send-btn"
              className="h-6.5 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer whitespace-nowrap transition-colors"
            >
              Broadcast
            </button>
          </form>

          <button
            type="button"
            data-testid="breakout-recall-all-btn"
            onClick={onRecallBreakoutRooms}
            className="h-6.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            Recall &amp; Collect
          </button>
        </div>
      )}

      {activeBreakoutAnnouncement && (
        <div
          data-testid="workshop-breakout-announcement"
          className="pointer-events-auto rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] px-3.5 py-1.5 shadow-lg flex items-center gap-2.5 text-[11.5px] font-medium"
        >
          <span>
            <strong>{activeBreakoutAnnouncement.from}:</strong> {activeBreakoutAnnouncement.text}
          </span>
          <button
            type="button"
            aria-label="Dismiss broadcast"
            onClick={onDismissAnnouncement}
            className="opacity-80 hover:opacity-100 cursor-pointer"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {spotlightPeerId && (
        <div
          data-testid="workshop-spotlight-banner"
          className="pointer-events-auto !rounded-full oc-floating-paper px-3.5 py-1.5 shadow-md border border-[var(--velum-accent)]/40 flex items-center gap-2.5 text-[11.5px]"
        >
          <span className="font-semibold text-[var(--velum-ink)]">
            Spotlight:{' '}
            {spotlightPeerId === myClientId
              ? currentUserName || 'You'
              : spotlightLeaderName ||
                remotePeers.find((p) => p.clientId === spotlightPeerId)?.name ||
                'Facilitator'}
          </span>
          <span
            data-testid="spotlight-follower-count"
            className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]"
          >
            {spotlightFollowerCount} following
          </span>
          {spotlightPeerId === myClientId ? (
            <>
              <button
                type="button"
                data-testid="spotlight-banner-summon-btn"
                onClick={onSummonAll}
                className="h-6 px-2.5 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Summon All
              </button>
              <button
                type="button"
                onClick={onToggleSpotlight}
                className="h-6 px-2.5 rounded-full border border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap"
              >
                End Spotlight
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                data-testid="spotlight-toggle-follow-btn"
                onClick={onToggleFollowSpotlight}
                className="h-6 px-2.5 rounded-full border border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer whitespace-nowrap"
              >
                {followSpotlight ? 'Stop Following' : 'Follow Presenter'}
              </button>
              <button
                type="button"
                data-testid="spotlight-take-lead-btn"
                onClick={onTakeLead}
                className="h-6 px-2.5 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Take the Lead
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
