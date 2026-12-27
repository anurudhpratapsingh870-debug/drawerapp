import React, { useEffect, useState } from 'react';
import {
  Menu,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Play,
  Redo2,
  Search,
  Sun,
  Timer,
  Undo2,
  Vote,
} from 'lucide-react';
import type {
  DotVotingSession,
  ExcalidrawElement,
  HuddleCaptionEntry,
  LocalSaveStatus,
  RemoteCollaborator,
  SceneDocument,
  WorkshopStage,
} from '../../types/excalidraw';
import type { RaisedHandPeer } from '../../services/collabClient';
import {
  formatClockMMSS,
  type BreakoutGroup,
  type StopwatchLap,
} from '../../utils/workshopPhase1Engine';
import {
  WORKSHOP_PLAYBOOK_PHASES,
  type FacilitationPhasePreset,
} from '../../utils/workshopFacilitationEngine';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { playTactileSound } from '../../utils/tactileSound';
import { CalqueCheckbox, CalqueGlidingTabs } from '../../components/ui/VelumPrimitives';
import { StudioSyncIndicator } from '../../components/ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from '../../components/ui/LinkedSuiteSwitcher';
import { WorkshopRandomizerPopover } from '../../components/workshop/WorkshopRandomizerPopover';
import { HdStudioBadge } from '../../components/icons/HdUiIcons';
import {
  IconChevronDown,
  IconClose,
  IconComment,
  IconMenu,
  IconMoon,
  IconPlay,
  IconRedo,
  IconSearch,
  IconShare,
  IconSpark,
  IconSun,
  IconUndo,
} from '../../components/icons/VelumIcons';

export type WorkshopHeaderPopoverId =
  | 'timer'
  | 'voting'
  | 'playbook'
  | 'randomizer'
  | 'room-compact'
  | null;

export interface WorkshopStudioHeaderProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  visibleElements: ExcalidrawElement[];
  frameCount: number;
  currentUserName: string;
  remotePeers: RemoteCollaborator[];
  isDark: boolean;
  effectiveTheme: 'light' | 'dark';
  zenFadeActive: boolean;
  showMainMenu: boolean;
  showThemeGridPopover: boolean;
  showCommentsDrawer: boolean;
  showAudioHuddlePopover: boolean;
  tool: string;
  workshopStage: WorkshopStage;
  workshopHeaderPopover: WorkshopHeaderPopoverId;
  workshopClockMode: 'countdown' | 'stopwatch';
  workshopTimerPresetMin: number;
  timerRunning: boolean;
  timerSeconds: number;
  timerChimeEnabled: boolean;
  stopwatchRunning: boolean;
  stopwatchSeconds: number;
  stopwatchLaps: StopwatchLap[];
  focusSoundMode: 'off' | 'lofi' | 'rain' | 'chimes';
  focusSoundVolume: number;
  votingSession: DotVotingSession;
  activePlaybookPhaseId: string | null;
  facilitatorMode: boolean;
  privateBrainstormActive: boolean;
  spotlightPeerId: string | null;
  spotlightFollowerCount: number;
  followSpotlight: boolean;
  localClientId?: string;
  raisedHands: RaisedHandPeer[];
  localMediaActive: boolean;
  audioMuted: boolean;
  screenSharing: boolean;
  rtcMediaStatus: string;
  rtcPeerCount: number;
  rtcTurnConfigured: boolean;
  captionsEnabled: boolean;
  huddleCaptions: HuddleCaptionEntry[];
  captionDraft: string;
  unreadNotificationsCount: number;
  canUndo: boolean;
  canRedo: boolean;
  localSaveStatus?: LocalSaveStatus;
  cloudSyncStatus?: 'guest' | 'saving' | 'synced';
  onBackToWorkspace: () => void;
  onToggleMainMenu: () => void;
  onUpdateScene: (updated: SceneDocument) => void;
  onUpdateAppState: (patch: Partial<SceneDocument['appState']>) => void;
  onSwitchScene?: (sceneId: string, focusElementId?: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToast: (message: string) => void;
  closeAllTransientPopovers: () => void;
  onSetWorkshopHeaderPopover: (id: WorkshopHeaderPopoverId) => void;
  onSetWorkshopClockMode: (mode: 'countdown' | 'stopwatch') => void;
  onAddOneMinuteTimer: () => void;
  onToggleWorkshopTimer: () => void;
  onSelectWorkshopTimerPreset: (min: number) => void;
  onResetWorkshopTimer: () => void;
  onSetTimerChimeEnabled: (next: boolean) => void;
  onSetStopwatchRunning: (updater: boolean | ((prev: boolean) => boolean)) => void;
  onCaptureStopwatchLap: () => void;
  onResetStopwatch: () => void;
  onSetFocusSoundMode: (mode: 'off' | 'lofi' | 'rain' | 'chimes') => void;
  onSetFocusSoundVolume: (vol: number) => void;
  onSetLofiActive: (active: boolean) => void;
  onToggleWorkshopVoting: () => void;
  onChangeWorkshopVoteBudget: (budget: number) => void;
  onEndVotingAndShowResults: () => void;
  onHighlightTopVoted: () => void;
  onResetWorkshopVotes: () => void;
  onRunWorkshopPlaybookPhase: (phase: FacilitationPhasePreset) => void;
  onExportWorkshopReportMd: () => void;
  onOpenVotingResultsModal: () => void;
  onFocusWorkshopElement: (targetEl: ExcalidrawElement) => void;
  onSpawnBreakoutGroups: (groups: BreakoutGroup[], promptTitle: string) => void;
  onLaunchBreakoutRooms: (groups: BreakoutGroup[], promptTitle: string, durationMin: number) => void;
  onSetShowAudioHuddlePopover: (open: boolean) => void;
  onSetFollowSpotlight: (follow: boolean) => void;
  onToggleHuddleAudio: () => Promise<void>;
  onToggleHuddleScreen: () => Promise<void>;
  onToggleCaptions: () => void;
  onAddTranscriptSticky: () => void;
  onDownloadTranscriptTxt: () => void;
  onSetCaptionDraft: (draft: string) => void;
  onSubmitManualCaption: () => void;
  onLeaveAudioHuddle: () => void;
  onSetFacilitatorMode: (next: boolean) => void;
  onTogglePrivateBrainstorm: () => void;
  onToggleSpotlight: () => void;
  onSummonAll: () => void;
  onOpenTalktrackModal: () => void;
  onToggleRaiseHand: () => void;
  onOpenCommandPalette: () => void;
  onToggleCommentsDrawer: () => void;
  onSetShowThemeGridPopover: (open: boolean) => void;
  onOpenShareModal: () => void;
  onStartPresent: () => void;
  onOpenCreativeAction?: (action: 'pro' | 'brand' | 'resize' | 'motion' | 'codirector') => void;
  creativeProMode?: boolean;
  showMotionTimeline?: boolean;
}

/**
 * Dedicated calm monochrome Workshop facilitation header extracted from WhiteboardEditor.tsx.
 * Removes loud orange/ping noise while preserving every facilitation workflow and `data-testid`.
 */
export function WorkshopStudioHeader(props: WorkshopStudioHeaderProps) {
  const {
    scene,
    allScenes,
    visibleElements,
    frameCount,
    currentUserName,
    remotePeers,
    isDark,
    effectiveTheme,
    zenFadeActive,
    showMainMenu,
    showThemeGridPopover,
    showCommentsDrawer,
    showAudioHuddlePopover,
    tool,
    workshopStage,
    workshopHeaderPopover,
    workshopClockMode,
    workshopTimerPresetMin,
    timerRunning,
    timerSeconds,
    timerChimeEnabled,
    stopwatchRunning,
    stopwatchSeconds,
    stopwatchLaps,
    focusSoundMode,
    focusSoundVolume,
    votingSession,
    activePlaybookPhaseId,
    facilitatorMode,
    privateBrainstormActive,
    spotlightPeerId,
    spotlightFollowerCount,
    followSpotlight,
    localClientId,
    raisedHands,
    localMediaActive,
    audioMuted,
    screenSharing,
    rtcMediaStatus,
    rtcPeerCount,
    rtcTurnConfigured,
    captionsEnabled,
    huddleCaptions,
    captionDraft,
    unreadNotificationsCount,
    canUndo,
    canRedo,
    localSaveStatus,
    cloudSyncStatus,
    closeAllTransientPopovers,
  } = props;

  const openCommentsCount = scene.comments.filter((c) => !c.resolved).length;
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    const onDown = () => setMoreMenuOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [moreMenuOpen]);

  const activeClockReadout = timerRunning
    ? formatClockMMSS(timerSeconds)
    : stopwatchRunning
    ? formatClockMMSS(stopwatchSeconds)
    : `${String(Math.max(1, workshopTimerPresetMin)).padStart(2, '0')}:00`;

  const stageLabel = workshopStage[0].toUpperCase() + workshopStage.slice(1);

  return (
    <header
      data-testid="workshop-top-bar"
      onPointerDown={(e) => e.stopPropagation()}
      className={`hidden sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] pointer-events-none fixed top-3 left-3 right-3 z-40 items-center gap-3 workshop-calm-studio transition-opacity duration-150 ${
        zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top-Left Floating Island (44px, 12px radius) — Mark · Title · Sync Dot */}
      <div className="pointer-events-auto at-island relative flex items-center gap-1 h-[44px] px-2 min-w-0 max-w-full justify-self-start">
        <button
          type="button"
          data-testid="top-velum-home-btn"
          onClick={props.onBackToWorkspace}
          title="Back to Overview (switch apps)"
          aria-label="Overview — Back to Workspace"
          className="at-icon-btn at-focus-ring text-[var(--at-ink)]"
        >
          <HdStudioBadge appType="workshop" size={20} />
        </button>

        {!scene.appState.zenModeEnabled && (
          <>
            <input
              type="text"
              aria-label="Workshop Board Title"
              title={scene.title}
              value={scene.title}
              onChange={(e) => props.onUpdateScene({ ...scene, title: e.target.value })}
              className="bg-transparent font-semibold text-[15px] tracking-[-0.02em] text-[var(--at-ink)] w-32 md:w-44 lg:w-56 min-w-0 truncate focus:outline-none focus:ring-2 focus:ring-[var(--at-accent)] hover:bg-[var(--at-surface-hover)] rounded-[6px] px-2 h-8 transition-colors"
            />
            <StudioSyncIndicator localSaveStatus={localSaveStatus} cloudSyncStatus={cloudSyncStatus} />
          </>
        )}
      </div>

      {/* Top-Center Compact Session Pill (Ideate · 05:00) */}
      {!scene.appState.zenModeEnabled ? (
        <div
          data-testid="workshop-header-collab-cluster"
          className="pointer-events-auto justify-self-center relative"
        >
          <button
            type="button"
            data-testid="workshop-header-room-compact-btn"
            title="Session Phase, Timer & Facilitation"
            onClick={() => {
              const next = workshopHeaderPopover === 'room-compact' ? null : 'room-compact';
              setMoreMenuOpen(false);
              closeAllTransientPopovers();
              props.onSetWorkshopHeaderPopover(next);
            }}
            className="at-island at-focus-ring h-[44px] px-4 inline-flex items-center gap-2 text-[13.5px] font-medium text-[var(--at-ink)] cursor-pointer hover:bg-[var(--at-surface-sub)] transition-colors"
          >
            {(timerRunning || stopwatchRunning || votingSession.active) && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--at-accent)] shrink-0" aria-hidden="true" />
            )}
            <span>{stageLabel}</span>
            <span className="text-[var(--at-ink-muted)]" aria-hidden="true">·</span>
            <span className="tabular-nums text-[var(--at-ink-2)]">{activeClockReadout}</span>
          </button>

          {/* Popover host wrappers (triggers live inside Session pill & ⋯ menu) */}
          <div className="sr-only">
            {timerRunning && (
              <span data-testid="workshop-running-timer-pill">
                <span data-testid="workshop-running-timer-readout">{formatClockMMSS(timerSeconds)}</span>
              </span>
            )}
            {stopwatchRunning && !timerRunning && (
              <span data-testid="workshop-running-stopwatch-pill">
                <span data-testid="workshop-running-stopwatch-readout">{formatClockMMSS(stopwatchSeconds)}</span>
              </span>
            )}
          </div>

          <div className="absolute top-0 right-0 pointer-events-auto">
            {/* Timer Popover Host */}
            <div className="relative">
              <button
                type="button"
                data-testid="workshop-header-timer-btn"
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => {
                  const next = workshopHeaderPopover === 'timer' ? null : 'timer';
                  closeAllTransientPopovers();
                  props.onSetWorkshopHeaderPopover(next);
                }}
                className="sr-only"
              >
                Timer
              </button>

              {workshopHeaderPopover === 'timer' && (
                <div
                  data-testid="workshop-header-timer-popover"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="oc-floating-paper oc-popover-panel fixed top-[52px] right-[180px] z-50 w-72 !rounded-[12px] p-3.5 space-y-2.5 text-[12px]"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Workshop Clock
                    </span>
                    <button
                      type="button"
                      aria-label="Close Timer Popover"
                      onClick={() => props.onSetWorkshopHeaderPopover(null)}
                      className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                    <button
                      type="button"
                      data-testid="workshop-clock-tab-countdown"
                      onClick={() => props.onSetWorkshopClockMode('countdown')}
                      className={`h-7 rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer ${
                        workshopClockMode === 'countdown'
                          ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                          : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      Countdown
                    </button>
                    <button
                      type="button"
                      data-testid="workshop-clock-tab-stopwatch"
                      onClick={() => props.onSetWorkshopClockMode('stopwatch')}
                      className={`h-7 rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer ${
                        workshopClockMode === 'stopwatch'
                          ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                          : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      Stopwatch
                    </button>
                  </div>

                  {workshopClockMode === 'countdown' ? (
                    <>
                      <div className="flex items-center justify-center gap-2 py-1">
                        <span className="font-mono-tabular text-[22px] font-semibold text-[var(--velum-ink)]">
                          {formatClockMMSS(timerSeconds)}
                        </span>
                        <button
                          type="button"
                          data-testid="workshop-timer-add1m-btn"
                          onClick={props.onAddOneMinuteTimer}
                          className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-accent)] cursor-pointer"
                        >
                          +1m
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 3, 5, 10].map((min) => (
                          <button
                            key={min}
                            type="button"
                            data-testid={`workshop-timer-preset-${min}`}
                            onClick={() => props.onSelectWorkshopTimerPreset(min)}
                            className={`h-7 rounded-[6px] border text-[12px] font-medium cursor-pointer transition-colors ${
                              workshopTimerPresetMin === min && !timerRunning
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            {min}m
                          </button>
                        ))}
                      </div>
                      <CalqueCheckbox
                        checked={timerChimeEnabled}
                        onChange={(next) => {
                          playTactileSound('tick');
                          props.onSetTimerChimeEnabled(next);
                        }}
                        label="Completion chime"
                        className="pt-0.5 text-[12px] text-[var(--velum-ink-secondary)]"
                      />
                      <div className="space-y-1.5 pt-1.5 border-t border-[var(--velum-border)]">
                        <div className="flex items-center justify-between text-[12px] text-[var(--velum-ink-secondary)]">
                          <span className="font-medium">Focus Soundscape</span>
                          {focusSoundMode !== 'off' && (
                            <span className="text-[12px] text-[var(--velum-pine)] font-medium">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'off', label: 'Mute Audio' },
                              { id: 'lofi', label: 'Ambient Lo-Fi' },
                              { id: 'rain', label: 'Soft Rain' },
                              { id: 'chimes', label: 'Zen Chimes' },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`workshop-soundscape-${item.id}`}
                              onClick={() => {
                                props.onSetFocusSoundMode(item.id);
                                if (item.id === 'off') {
                                  canvasAudio.stopFocusSound();
                                  props.onSetLofiActive(false);
                                } else {
                                  canvasAudio.startFocusSound(item.id);
                                  props.onSetLofiActive(item.id === 'lofi');
                                }
                              }}
                              className={`h-7 px-2 rounded-[6px] text-[12px] font-medium border cursor-pointer transition-colors ${
                                focusSoundMode === item.id
                                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border-[var(--velum-accent)]'
                                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] border-[var(--velum-border)] hover:text-[var(--velum-ink)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                        {focusSoundMode !== 'off' && (
                          <div className="flex items-center gap-2 pt-0.5 text-[12px] text-[var(--velum-ink-muted)]">
                            <span>Vol</span>
                            <input
                              type="range"
                              min="0.1"
                              max="1"
                              step="0.05"
                              value={focusSoundVolume}
                              aria-label="Soundscape volume"
                              data-testid="workshop-soundscape-volume-slider"
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                props.onSetFocusSoundVolume(val);
                                canvasAudio.setMasterVolume(val);
                              }}
                              className="flex-1 h-1 bg-[var(--velum-border)] rounded-[6px] appearance-none cursor-pointer accent-[var(--velum-accent)]"
                            />
                            <span className="tabular-nums text-[12px] w-7 text-right">{Math.round(focusSoundVolume * 100)}%</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          data-testid="workshop-timer-toggle-btn"
                          onClick={props.onToggleWorkshopTimer}
                          className="flex-1 h-8 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer"
                        >
                          {timerRunning ? 'Pause' : 'Start Timer'}
                        </button>
                        <button
                          type="button"
                          data-testid="workshop-timer-reset-btn"
                          onClick={props.onResetWorkshopTimer}
                          className="h-8 px-3 rounded-[6px] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-center py-1.5">
                        <span
                          data-testid="workshop-stopwatch-readout"
                          className="font-mono-tabular text-[26px] font-semibold text-[var(--velum-ink)] tracking-tight"
                        >
                          {formatClockMMSS(stopwatchSeconds)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="workshop-stopwatch-toggle-btn"
                          onClick={() => props.onSetStopwatchRunning((r) => !r)}
                          className="flex-1 h-8 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer"
                        >
                          {stopwatchRunning ? 'Pause' : stopwatchSeconds > 0 ? 'Resume' : 'Start'}
                        </button>
                        <button
                          type="button"
                          data-testid="workshop-stopwatch-lap-btn"
                          onClick={props.onCaptureStopwatchLap}
                          className="h-8 px-3 rounded-[6px] border border-[var(--velum-border-strong)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium cursor-pointer"
                        >
                          Lap
                        </button>
                        <button
                          type="button"
                          data-testid="workshop-stopwatch-reset-btn"
                          onClick={props.onResetStopwatch}
                          className="h-8 px-3 rounded-[6px] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                      {stopwatchLaps.length > 0 && (
                        <div
                          data-testid="workshop-stopwatch-laps"
                          className="pt-2 border-t border-[var(--velum-border)] space-y-1 max-h-32 overflow-y-auto velum-thin-scroll"
                        >
                          {stopwatchLaps.map((lap) => (
                            <div
                              key={lap.id}
                              className="flex items-center justify-between text-[12px] px-2 py-1 rounded-[6px] bg-[var(--velum-surface-muted)]"
                            >
                              <span className="font-medium text-[var(--velum-ink)]">{lap.label}</span>
                              <span className="font-mono-tabular text-[var(--velum-ink-secondary)]">
                                +{formatClockMMSS(lap.splitSeconds)} · {formatClockMMSS(lap.elapsedSeconds)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Dot-Voting Popover Host */}
            <div className="relative">
              <button
                type="button"
                data-testid="workshop-header-voting-btn"
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => {
                  const next = workshopHeaderPopover === 'voting' ? null : 'voting';
                  closeAllTransientPopovers();
                  props.onSetWorkshopHeaderPopover(next);
                }}
                className="sr-only"
              >
                Dot-Vote
              </button>

              {workshopHeaderPopover === 'voting' && (
                <div
                  data-testid="workshop-header-voting-popover"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="oc-floating-paper oc-popover-panel fixed top-[52px] right-[120px] z-50 w-72 !rounded-[12px] p-3.5 space-y-2.5 text-[12px]"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Dot-Voting
                    </span>
                    <button
                      type="button"
                      aria-label="Close Dot-Voting Popover"
                      onClick={() => props.onSetWorkshopHeaderPopover(null)}
                      className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="workshop-voting-prompt-input"
                      className="text-[12px] font-medium text-[var(--velum-ink-secondary)] block"
                    >
                      Voting Prompt
                    </label>
                    <input
                      id="workshop-voting-prompt-input"
                      data-testid="workshop-voting-prompt-input"
                      type="text"
                      value={votingSession.prompt || ''}
                      onChange={(e) =>
                        props.onUpdateAppState({
                          votingSession: { ...votingSession, prompt: e.target.value },
                        })
                      }
                      placeholder="e.g. Which bet ships first?"
                      className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>

                  <button
                    type="button"
                    data-testid="workshop-voting-toggle-btn"
                    onClick={props.onToggleWorkshopVoting}
                    className={`w-full h-8 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                      votingSession.active
                        ? 'bg-[var(--velum-pine)] text-white hover:opacity-90'
                        : 'bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)]'
                    }`}
                  >
                    {votingSession.active
                      ? `Voting Active · ${Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed)} left`
                      : 'Start Dot-Voting'}
                  </button>

                  <div className="space-y-1">
                    <div className="text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                      Votes per Participant
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[3, 5, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => props.onChangeWorkshopVoteBudget(n)}
                          className={`h-7 rounded-[6px] border text-[12px] font-medium cursor-pointer ${
                            votingSession.budgetPerUser === n
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          {n} votes
                        </button>
                      ))}
                    </div>
                  </div>

                  <CalqueCheckbox
                    testId="workshop-voting-blind-toggle"
                    checked={Boolean(votingSession.blindMode)}
                    onChange={(next) => {
                      playTactileSound('tick');
                      props.onUpdateAppState({
                        votingSession: { ...votingSession, blindMode: next },
                      });
                    }}
                    label="Blind voting (hide tallies until end)"
                    className="text-[12px] text-[var(--velum-ink-secondary)]"
                  />

                  <button
                    type="button"
                    data-testid="workshop-voting-end-results-btn"
                    onClick={props.onEndVotingAndShowResults}
                    className="w-full h-8 rounded-[6px] border border-[var(--velum-accent)]/35 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer transition-colors"
                  >
                    End Voting &amp; View Results
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="workshop-voting-rank-btn"
                      onClick={props.onHighlightTopVoted}
                      className="h-7.5 rounded-[6px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink)] hover:border-[var(--velum-accent)] cursor-pointer"
                    >
                      Group Top
                    </button>
                    <button
                      type="button"
                      data-testid="workshop-voting-reset-btn"
                      onClick={props.onResetWorkshopVotes}
                      className="h-7.5 rounded-[6px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-danger)] cursor-pointer"
                    >
                      Reset Votes
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Playbook Popover */}
            {workshopHeaderPopover === 'playbook' && (
              <div
                data-testid="workshop-playbook-popover"
                onPointerDown={(e) => e.stopPropagation()}
                className="oc-floating-paper oc-popover-panel fixed top-[52px] right-[140px] z-50 w-76 rounded-[12px] p-3.5 space-y-2.5 text-[12px]"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Guided Playbook
                    </div>
                    <div className="text-[12px] text-[var(--velum-ink-secondary)]">
                      One-click timer, privacy &amp; voting presets
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close Guided Playbook"
                    onClick={() => props.onSetWorkshopHeaderPopover(null)}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    <IconClose className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {WORKSHOP_PLAYBOOK_PHASES.map((phase) => {
                    const isActive = activePlaybookPhaseId === phase.id;
                    const mins = Math.max(1, Math.round(phase.durationSeconds / 60));
                    return (
                      <button
                        key={phase.id}
                        type="button"
                        data-testid={`workshop-phase-${phase.id}`}
                        onClick={() => props.onRunWorkshopPlaybookPhase(phase)}
                        className={`w-full text-left p-2.5 rounded-[8px] border transition-colors cursor-pointer space-y-0.5 ${
                          isActive
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[12px] text-[var(--velum-ink)]">
                            {phase.label}
                          </span>
                          <span className="font-mono text-[12px] text-[var(--velum-accent)] font-medium">
                            {mins}m
                          </span>
                        </div>
                        <div className="text-[12px] text-[var(--velum-ink-secondary)] leading-snug">
                          {phase.description}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1.5 border-t border-[var(--velum-border)] flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="playbook-export-report-btn"
                    onClick={() => {
                      props.onExportWorkshopReportMd();
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="flex-1 h-8 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer"
                  >
                    Export Action Report (.md)
                  </button>
                  <button
                    type="button"
                    data-testid="playbook-open-results-btn"
                    onClick={() => {
                      props.onOpenVotingResultsModal();
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="h-8 px-3 rounded-[6px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink)] hover:border-[var(--velum-accent)] cursor-pointer"
                  >
                    Results
                  </button>
                </div>
              </div>
            )}

            {workshopHeaderPopover === 'randomizer' && (
              <WorkshopRandomizerPopover
                theme={effectiveTheme}
                elements={visibleElements}
                activePeerNames={[currentUserName, ...remotePeers.map((p) => p.name)].filter(Boolean)}
                onFocusElement={props.onFocusWorkshopElement}
                onSpawnBreakoutGroups={props.onSpawnBreakoutGroups}
                onLaunchBreakoutRooms={props.onLaunchBreakoutRooms}
                onClose={() => props.onSetWorkshopHeaderPopover(null)}
              />
            )}

            {showAudioHuddlePopover && (
              <div
                data-testid="workshop-header-audio-popover"
                onPointerDown={(e) => e.stopPropagation()}
                className="oc-floating-paper oc-popover-panel fixed top-[52px] right-[120px] z-50 w-80 rounded-[12px] p-3.5 space-y-2.5 text-[12px]"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Live WebRTC Huddle
                    </span>
                    <span className="text-[12px] font-mono-tabular text-[var(--velum-ink-muted)]">
                      {rtcTurnConfigured ? 'TURN Ready' : 'STUN Direct'}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Close Audio Huddle Popover"
                    onClick={() => props.onSetShowAudioHuddlePopover(false)}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    <IconClose className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[12px] text-[var(--velum-ink-secondary)]" data-testid="workshop-audio-status">
                  {rtcMediaStatus} · {rtcPeerCount} peer connections
                </div>
                {spotlightPeerId && spotlightPeerId !== localClientId && (
                  <CalqueCheckbox
                    checked={followSpotlight}
                    onChange={(next) => {
                      playTactileSound('tick');
                      props.onSetFollowSpotlight(next);
                    }}
                    label="Follow spotlight presenter"
                    className="text-[12px] text-[var(--velum-ink)]"
                  />
                )}
                {raisedHands.length > 0 && (
                  <div className="rounded-[8px] bg-[var(--velum-surface-muted)] p-2 space-y-1">
                    <div className="text-[12px] font-semibold uppercase text-[var(--velum-ink-muted)]">
                      Raised Hands ({raisedHands.length})
                    </div>
                    {raisedHands.map((h) => (
                      <div key={h.clientId} className="text-[12px] text-[var(--velum-ink)]">
                        {h.name}
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    data-testid="workshop-rtc-mic-btn"
                    onClick={() => void props.onToggleHuddleAudio()}
                    className="h-8 px-2 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer whitespace-nowrap"
                  >
                    {localMediaActive ? (audioMuted ? 'Unmute' : 'Mute') : 'Join Mic'}
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-rtc-screen-btn"
                    onClick={() => void props.onToggleHuddleScreen()}
                    className="h-8 px-2 rounded-[6px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
                  >
                    {screenSharing ? 'Stop Share' : 'Share'}
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-huddle-captions-btn"
                    onClick={props.onToggleCaptions}
                    className={`h-8 px-2 rounded-[6px] border text-[12px] font-medium cursor-pointer whitespace-nowrap ${
                      captionsEnabled
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    {captionsEnabled ? 'CC On' : 'CC Off'}
                  </button>
                </div>

                <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Live Transcript ({huddleCaptions.length})
                    </span>
                    {huddleCaptions.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="workshop-huddle-to-sticky-btn"
                          onClick={props.onAddTranscriptSticky}
                          className="text-[12px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer"
                        >
                          To Sticky
                        </button>
                        <button
                          type="button"
                          data-testid="workshop-huddle-download-btn"
                          onClick={props.onDownloadTranscriptTxt}
                          className="text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                        >
                          .txt
                        </button>
                      </div>
                    )}
                  </div>
                  <div
                    data-testid="workshop-huddle-transcript"
                    className="max-h-28 overflow-y-auto velum-thin-scroll rounded-[8px] bg-[var(--velum-surface-muted)]/70 p-2 space-y-1 text-[12px]"
                  >
                    {huddleCaptions.length === 0 ? (
                      <div className="text-[var(--velum-ink-muted)]">
                        Enable CC or log spoken decisions below.
                      </div>
                    ) : (
                      huddleCaptions.map((cap) => (
                        <div key={cap.id} className="leading-snug text-[var(--velum-ink-secondary)]">
                          <span className="font-mono-tabular text-[12px] text-[var(--velum-ink-muted)] mr-1">
                            {cap.timestamp}
                          </span>
                          <span className="font-semibold text-[var(--velum-ink)]">
                            {cap.speaker}:{' '}
                          </span>
                          <span>{cap.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      props.onSubmitManualCaption();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      aria-label="Live caption or decision"
                      data-testid="workshop-huddle-caption-input"
                      value={captionDraft}
                      onChange={(e) => props.onSetCaptionDraft(e.target.value)}
                      placeholder="Add live caption / decision..."
                      className="flex-1 h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
                    />
                    <button
                      type="submit"
                      data-testid="workshop-huddle-caption-submit"
                      className="h-7.5 px-3 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer"
                    >
                      Log
                    </button>
                  </form>
                </div>

                {(localMediaActive || screenSharing) && (
                  <button
                    type="button"
                    onClick={props.onLeaveAudioHuddle}
                    className="w-full h-7.5 rounded-[6px] border border-[var(--velum-danger)]/40 text-[var(--velum-danger)] text-[12px] font-medium cursor-pointer"
                  >
                    Leave Huddle
                  </button>
                )}
              </div>
            )}

            {/* Unified Session Menu Popover (houses Stage switcher + Timer + Voting + Facilitation) */}
            <div className="relative">
              {workshopHeaderPopover === 'room-compact' && (
                <div
                  data-testid="workshop-header-room-compact-popover"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="at-popover fixed top-[64px] left-1/2 -translate-x-1/2 z-50 w-68 p-2 space-y-1 text-[13px]"
                >
                  <div className="px-1.5 pt-1 pb-1.5 border-b border-[var(--at-border)]">
                    <div className="text-[12px] font-medium text-[var(--at-ink-muted)] mb-1.5">
                      Session Phase
                    </div>
                    <CalqueGlidingTabs<WorkshopStage>
                      ariaLabel="Workshop Phases"
                      value={workshopStage}
                      onChange={(stage) => {
                        playTactileSound('tick');
                        props.onUpdateAppState({ workshopStage: stage });
                        props.onToast(`Workshop phase → ${stage[0].toUpperCase() + stage.slice(1)}`);
                      }}
                      buttonClassName="capitalize"
                      items={(['ideate', 'cluster', 'decide'] as WorkshopStage[]).map((stage) => ({
                        id: stage,
                        testId: `workshop-phase-${stage}`,
                        label: stage,
                      }))}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeAllTransientPopovers();
                      props.onSetWorkshopHeaderPopover('timer');
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Timer className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                      <span>Timer &amp; Stopwatch</span>
                    </span>
                    <span className="tabular-nums text-[var(--at-ink-muted)]">{activeClockReadout}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeAllTransientPopovers();
                      props.onSetWorkshopHeaderPopover('voting');
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Vote className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                      <span>Dot-Voting</span>
                    </span>
                    {votingSession.active && (
                      <span className="tabular-nums text-[var(--at-accent)] font-medium">
                        {Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed)} left
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-playbook-btn"
                    onClick={() => {
                      closeAllTransientPopovers();
                      props.onSetWorkshopHeaderPopover('playbook');
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>Guided Playbook</span>
                    {activePlaybookPhaseId && <span className="text-[12px] font-medium text-[var(--at-accent)]">Active</span>}
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-randomizer-btn"
                    onClick={() => {
                      closeAllTransientPopovers();
                      props.onSetWorkshopHeaderPopover('randomizer');
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>Randomizer &amp; Breakouts</span>
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-facilitator-btn"
                    onClick={() => {
                      const next = !facilitatorMode;
                      props.onSetFacilitatorMode(next);
                      props.onToast(
                        next
                          ? 'Facilitator Mode enabled — Facilitator Lock controls unlocked'
                          : 'Participant View active — Facilitator-locked frames are protected'
                      );
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>{facilitatorMode ? 'Mode: Host (Facilitator)' : 'Mode: Participant'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-blind-btn"
                    disabled={privateBrainstormActive && !facilitatorMode}
                    onClick={() => {
                      props.onTogglePrivateBrainstorm();
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer disabled:opacity-45"
                  >
                    <span>{privateBrainstormActive ? 'Reveal Private Cards' : 'Blind Brainstorm'}</span>
                  </button>
                  <div className="my-1 border-t border-[var(--velum-border)]" />
                  <button
                    type="button"
                    data-testid="workshop-header-spotlight-btn"
                    onClick={() => {
                      props.onToggleSpotlight();
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>{spotlightPeerId ? `Spotlight On${spotlightFollowerCount > 0 ? ` · ${spotlightFollowerCount}` : ''}` : 'Spotlight / Follow Me'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-summon-btn"
                    onClick={() => {
                      props.onSummonAll();
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>Summon All</span>
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-talktrack-btn"
                    onClick={() => {
                      closeAllTransientPopovers();
                      props.onOpenTalktrackModal();
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>Talktrack{scene.talktracks && scene.talktracks.length > 0 ? ` (${scene.talktracks.length})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-raisehand-btn"
                    onClick={() => {
                      props.onToggleRaiseHand();
                      props.onSetWorkshopHeaderPopover(null);
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>Raise Hand{raisedHands.length > 0 ? ` (${raisedHands.length})` : ''}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="workshop-header-audio-btn"
                    onClick={() => {
                      closeAllTransientPopovers();
                      props.onSetShowAudioHuddlePopover(true);
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                  >
                    <span>{localMediaActive ? (audioMuted ? 'Huddle (Muted)' : 'Live Mic Active') : 'Audio Huddle'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div />
      )}

      {/* Top-Right Floating Island (44px, 12px radius) — Avatars · Search · Present · Share · ⋯ */}
      {!scene.appState.zenModeEnabled && (
        <div className="pointer-events-auto at-island relative flex items-center gap-1 h-[44px] px-1.5 shrink-0 justify-self-end">
          {remotePeers.length > 0 && (
            <div className="flex items-center -space-x-1.5 pr-1.5 mr-0.5 border-r border-[var(--at-border)] shrink-0">
              {remotePeers.slice(0, 3).map((peer, i) => (
                <div
                  key={peer.clientId || i}
                  title={peer.name}
                  className="w-6 h-6 rounded-full ring-2 ring-[var(--at-surface)] flex items-center justify-center text-[12px] font-semibold text-white shrink-0"
                  style={{ backgroundColor: peer.color }}
                >
                  {peer.name.charAt(0).toUpperCase()}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            data-testid="top-command-palette-btn"
            title="Quick Finder & Commands (⌘K)"
            aria-label="⌘K Search commands"
            onClick={() => {
              setMoreMenuOpen(false);
              closeAllTransientPopovers();
              props.onOpenCommandPalette();
            }}
            className="at-icon-btn at-focus-ring"
          >
            <Search className="w-4 h-4" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            data-testid="editor-present-btn"
            title="Start Presentation Walkthrough"
            aria-label={`Present slides${frameCount > 0 ? ` (${frameCount})` : ''}`}
            onClick={() => {
              setMoreMenuOpen(false);
              closeAllTransientPopovers();
              props.onStartPresent();
            }}
            className="at-icon-btn at-focus-ring"
          >
            <Play className="w-4 h-4" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            data-testid="editor-share-btn"
            title="Share & Export"
            aria-label="Share and Export"
            onClick={() => {
              setMoreMenuOpen(false);
              closeAllTransientPopovers();
              props.onOpenShareModal();
            }}
            className="at-btn-primary at-focus-ring h-8 px-3.5 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Share</span>
          </button>

          <div className="relative">
            <button
              type="button"
              data-testid="workshop-header-more-btn"
              data-active={moreMenuOpen ? 'true' : 'false'}
              title="Board menu, comments, theme & tools"
              aria-label="More board options"
              aria-expanded={moreMenuOpen}
              onClick={() => {
                const next = !moreMenuOpen;
                closeAllTransientPopovers();
                setMoreMenuOpen(next);
              }}
              className="at-icon-btn at-focus-ring relative"
            >
              <MoreHorizontal className="w-4 h-4" strokeWidth={1.7} />
              {(openCommentsCount > 0 || unreadNotificationsCount > 0) && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]" aria-hidden="true" />
              )}
            </button>

            {moreMenuOpen && (
              <div
                data-testid="workshop-header-more-popover"
                onPointerDown={(e) => e.stopPropagation()}
                className="at-popover fixed top-[64px] right-3 z-50 w-64 p-1.5 space-y-0.5 text-[13px]"
              >
                <button
                  type="button"
                  data-testid="studio-app-menu-btn"
                  data-active={showMainMenu ? 'true' : 'false'}
                  onClick={() => {
                    setMoreMenuOpen(false);
                    props.onToggleMainMenu();
                  }}
                  className="w-full h-8 px-2.5 rounded-[6px] flex items-center gap-2 text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                  <span>Board &amp; File Menu</span>
                </button>
                <button
                  type="button"
                  data-testid="top-comment-btn"
                  data-active={tool === 'comment' || showCommentsDrawer ? 'true' : 'false'}
                  onClick={() => {
                    setMoreMenuOpen(false);
                    props.onToggleCommentsDrawer();
                  }}
                  className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                    <span>Comments &amp; Inbox</span>
                  </span>
                  {(openCommentsCount > 0 || unreadNotificationsCount > 0) && (
                    <span className="tabular-nums text-[var(--at-ink-muted)]">{openCommentsCount + unreadNotificationsCount}</span>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="top-theme-grid-btn"
                  data-active={showThemeGridPopover ? 'true' : 'false'}
                  onClick={() => {
                    setMoreMenuOpen(false);
                    closeAllTransientPopovers();
                    props.onSetShowThemeGridPopover(!showThemeGridPopover);
                  }}
                  className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    {isDark ? <Moon className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} /> : <Sun className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />}
                    <span>Theme &amp; Grid</span>
                  </span>
                  <span className="text-[var(--at-ink-muted)]">{isDark ? 'Dark' : 'Light'}</span>
                </button>

                {props.onOpenCreativeAction && (
                  <>
                    <div className="h-px bg-[var(--at-border)] my-1" />
                    <div className="px-2.5 pt-1 pb-0.5 text-[12px] font-medium text-[var(--at-ink-muted)]">
                      Creative Tools
                    </div>
                    <button
                      type="button"
                      data-testid="creative-pro-toggle"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        props.onOpenCreativeAction?.('pro');
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span>{props.creativeProMode ? 'Mode: Pro Stack' : 'Mode: Easy'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="open-brand-graph-btn"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        props.onOpenCreativeAction?.('brand');
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      Brand &amp; Graph
                    </button>
                    <button
                      type="button"
                      data-testid="open-magic-resize-btn"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        props.onOpenCreativeAction?.('resize');
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      Magic Resize
                    </button>
                    <button
                      type="button"
                      data-testid="open-motion-timeline-btn"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        props.onOpenCreativeAction?.('motion');
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      <span>Motion Timeline</span>
                      {props.showMotionTimeline && <span className="w-1.5 h-1.5 rounded-full bg-[var(--at-accent)]" />}
                    </button>
                    <button
                      type="button"
                      data-testid="open-codirector-btn"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        props.onOpenCreativeAction?.('codirector');
                      }}
                      className="w-full h-8 px-2.5 rounded-[6px] flex items-center text-left text-[var(--at-ink)] hover:bg-[var(--at-surface-hover)] cursor-pointer"
                    >
                      Co-Director
                    </button>
                  </>
                )}

                <div className="h-px bg-[var(--at-border)] my-1" />
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={() => {
                      props.onUndo();
                      setMoreMenuOpen(false);
                    }}
                    className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] disabled:opacity-35 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={() => {
                      props.onRedo();
                      setMoreMenuOpen(false);
                    }}
                    className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] text-[var(--at-ink-2)] hover:bg-[var(--at-surface-hover)] hover:text-[var(--at-ink)] disabled:opacity-35 cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                    <span>Redo</span>
                  </button>
                </div>
                <div className="pt-1">
                  <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={props.onSwitchScene} className="w-full" />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
