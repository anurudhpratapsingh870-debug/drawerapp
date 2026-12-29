import React, { useState } from 'react';
import {
  ChevronDown,
  Minimize2,
  Maximize2,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatClockMMSS, type StopwatchLap } from '../../utils/workshopPhase1Engine';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { playTactileSound } from '../../utils/tactileSound';
import { CalqueCheckbox } from '../ui/VelumPrimitives';

export type FocusSoundTrack = 'off' | 'lofi' | 'rain' | 'chimes';

const TRACK_LABELS: Record<FocusSoundTrack, string> = {
  off: 'Off (Silent)',
  lofi: 'Midnight Lo-Fi',
  rain: 'Studio Rain',
  chimes: 'Warm Chimes',
};

const TRACK_SUBLABELS: Record<FocusSoundTrack, string> = {
  off: 'Tap to play focus audio',
  lofi: 'Soft synthesized beats',
  rain: 'Filtered pink rain noise',
  chimes: 'Gentle harmonic intervals',
};

export interface SessionTimerMusicCardProps {
  clockMode: 'countdown' | 'stopwatch';
  presetMinutes: number;
  timerRunning: boolean;
  timerSeconds: number;
  timerChimeEnabled: boolean;
  stopwatchRunning: boolean;
  stopwatchSeconds: number;
  stopwatchLaps: StopwatchLap[];
  focusSoundMode: FocusSoundTrack;
  focusSoundVolume: number;
  onSetClockMode: (mode: 'countdown' | 'stopwatch') => void;
  onAddOneMinute: () => void;
  onToggleTimer: () => void;
  onSelectPreset: (min: number) => void;
  onResetTimer: () => void;
  onSetChimeEnabled: (enabled: boolean) => void;
  onSetStopwatchRunning: (updater: boolean | ((prev: boolean) => boolean)) => void;
  onCaptureLap: () => void;
  onResetStopwatch: () => void;
  onSetFocusSoundMode: (mode: FocusSoundTrack) => void;
  onSetFocusSoundVolume: (vol: number) => void;
  onSetLofiActive: (active: boolean) => void;
  onClose: () => void;
}

/**
 * Calque Atelier Floating Session Timer & Focus Turntable.
 * Combines a synced countdown/stopwatch clock with an original spinning vinyl
 * Web Audio focus player (works 100% offline with zero external audio URLs).
 */
export function SessionTimerMusicCard({
  clockMode,
  presetMinutes,
  timerRunning,
  timerSeconds,
  timerChimeEnabled,
  stopwatchRunning,
  stopwatchSeconds,
  stopwatchLaps,
  focusSoundMode,
  focusSoundVolume,
  onSetClockMode,
  onAddOneMinute,
  onToggleTimer,
  onSelectPreset,
  onResetTimer,
  onSetChimeEnabled,
  onSetStopwatchRunning,
  onCaptureLap,
  onResetStopwatch,
  onSetFocusSoundMode,
  onSetFocusSoundVolume,
  onSetLofiActive,
  onClose,
}: SessionTimerMusicCardProps) {
  const [minimized, setMinimized] = useState(false);
  const [trackMenuOpen, setTrackMenuOpen] = useState(false);

  const isMusicPlaying = focusSoundMode !== 'off';
  const totalPresetSeconds = Math.max(60, presetMinutes * 60);
  const progressPct =
    clockMode === 'countdown'
      ? Math.max(0, Math.min(100, (timerSeconds / totalPresetSeconds) * 100))
      : ((stopwatchSeconds % 60) / 60) * 100;

  const activeTime =
    clockMode === 'countdown' ? formatClockMMSS(timerSeconds) : formatClockMMSS(stopwatchSeconds);
  const [mm, ss] = activeTime.split(':');

  const selectTrack = (track: FocusSoundTrack) => {
    playTactileSound('tick');
    onSetFocusSoundMode(track);
    if (track === 'off') {
      canvasAudio.stopFocusSound();
      onSetLofiActive(false);
    } else {
      canvasAudio.startFocusSound(track);
      onSetLofiActive(track === 'lofi');
    }
    setTrackMenuOpen(false);
  };

  if (minimized) {
    return (
      <div
        data-testid="workshop-header-timer-popover"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed top-[66px] left-3 z-50 h-11 pl-2.5 pr-1.5 rounded-full border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l2)] flex items-center gap-2.5 select-none"
      >
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
            isMusicPlaying ? 'motion-safe:animate-[spin_5s_linear_infinite]' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle at center, #3b4be0 0% 24%, #1e293b 25% 100%)',
          }}
          aria-hidden="true"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-surface)]" />
        </span>
        <span className="font-mono tabular-nums text-[15px] font-bold tracking-tight text-[var(--velum-ink)]">
          {activeTime}
        </span>
        <button
          type="button"
          onClick={
            clockMode === 'countdown'
              ? onToggleTimer
              : () => onSetStopwatchRunning((r) => !r)
          }
          aria-label={
            (clockMode === 'countdown' ? timerRunning : stopwatchRunning)
              ? 'Pause timer'
              : 'Start timer'
          }
          className="w-7 h-7 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        >
          {(clockMode === 'countdown' ? timerRunning : stopwatchRunning) ? (
            <Pause className="w-3.5 h-3.5" strokeWidth={2.2} />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" strokeWidth={2.2} />
          )}
        </button>
        <button
          type="button"
          aria-label="Expand timer and focus player"
          onClick={() => setMinimized(false)}
          className="w-7 h-7 rounded-full text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="workshop-header-timer-popover"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed top-[66px] left-3 z-50 w-[292px] rounded-[16px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[0_2px_6px_rgba(15,23,42,0.06),0_20px_48px_-12px_rgba(15,23,42,0.22)] overflow-visible select-none"
    >
      {/* Top Progress Accent Ribbon */}
      <div className="h-[4px] w-full rounded-t-[16px] bg-[var(--velum-surface-muted)] overflow-hidden">
        <div
          className="h-full bg-[var(--velum-accent-brand)] transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Header row */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2">
        <div className="inline-flex p-0.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
          <button
            type="button"
            data-testid="workshop-clock-tab-countdown"
            onClick={() => onSetClockMode('countdown')}
            className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
              clockMode === 'countdown'
                ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Timer
          </button>
          <button
            type="button"
            data-testid="workshop-clock-tab-stopwatch"
            onClick={() => onSetClockMode('stopwatch')}
            className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
              clockMode === 'stopwatch'
                ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Stopwatch
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={isMusicPlaying ? 'Mute focus audio' : 'Play ambient lo-fi'}
            title={isMusicPlaying ? 'Mute focus audio' : 'Play ambient lo-fi'}
            onClick={() => selectTrack(isMusicPlaying ? 'off' : 'lofi')}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
          >
            {isMusicPlaying ? (
              <Volume2 className="w-4 h-4 text-[var(--velum-accent-brand)]" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            aria-label="Minimize timer widget"
            title="Minimize"
            onClick={() => setMinimized(true)}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close Timer Popover"
            title="Close"
            onClick={onClose}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sculpted Split-Flap Readout */}
      <div className="px-4 py-2 flex items-center justify-between gap-3">
        <div
          data-testid={clockMode === 'stopwatch' ? 'workshop-stopwatch-readout' : undefined}
          className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[38px] leading-none font-bold tracking-[-0.04em] text-[var(--velum-ink)]"
        >
          <span className="inline-flex items-center justify-center min-w-[58px] h-[52px] rounded-[10px] bg-[var(--velum-surface-muted)]/75 border border-[var(--velum-border)] shadow-inner">
            {mm}
          </span>
          <span
            className={`text-[var(--velum-ink-muted)] -mt-1 ${
              (clockMode === 'countdown' ? timerRunning : stopwatchRunning)
                ? 'motion-safe:animate-pulse'
                : ''
            }`}
          >
            :
          </span>
          <span className="inline-flex items-center justify-center min-w-[58px] h-[52px] rounded-[10px] bg-[var(--velum-surface-muted)]/75 border border-[var(--velum-border)] shadow-inner">
            {ss}
          </span>
        </div>

        {clockMode === 'countdown' && (
          <div className="grid grid-cols-2 gap-1 shrink-0">
            {[1, 3, 5, 10].map((min) => (
              <button
                key={min}
                type="button"
                data-testid={`workshop-timer-preset-${min}`}
                onClick={() => onSelectPreset(min)}
                className={`h-6.5 w-9 rounded-[7px] text-[11px] font-semibold tabular-nums cursor-pointer transition-colors border ${
                  presetMinutes === min && !timerRunning
                    ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                    : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                {min}m
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Turntable Focus Music Player */}
      <div className="mx-3 my-1.5 p-2.5 rounded-[12px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] flex items-center gap-3 relative">
        {/* Spinning Vinyl Disc with animated tonearm */}
        <button
          type="button"
          onClick={() => selectTrack(isMusicPlaying ? 'off' : 'lofi')}
          aria-label={isMusicPlaying ? 'Pause focus vinyl' : 'Spin focus vinyl'}
          className="relative w-14 h-14 shrink-0 cursor-pointer group"
        >
          <svg
            viewBox="0 0 60 60"
            className="w-14 h-14 drop-shadow-[0_4px_10px_rgba(15,23,42,0.18)]"
            aria-hidden="true"
          >
            <g
              className={
                isMusicPlaying
                  ? 'origin-[28px_30px] motion-safe:animate-[spin_5.5s_linear_infinite]'
                  : 'origin-[28px_30px]'
              }
            >
              <circle cx="28" cy="30" r="25" fill="#14171f" stroke="#2d3340" strokeWidth="1" />
              <circle cx="28" cy="30" r="20.5" fill="none" stroke="#272c38" strokeWidth="0.9" />
              <circle cx="28" cy="30" r="16" fill="none" stroke="#232833" strokeWidth="0.9" />
              {/* Subtle specular sheen */}
              <path
                d="M14 14 A22 22 0 0 1 38 11"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.16"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Warm amber + cobalt Calque center label */}
              <circle cx="28" cy="30" r="9.5" fill="#facc15" stroke="#ca8a04" strokeWidth="0.8" />
              <path d="M23.5 27.5 Q28 32 32.5 27.5" fill="none" stroke="#1e293b" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="25.5" cy="26.5" r="0.9" fill="#1e293b" />
              <circle cx="30.5" cy="26.5" r="0.9" fill="#1e293b" />
              <circle cx="28" cy="30" r="2" fill="#3b4be0" />
            </g>
            {/* Pivoting brushed-aluminum tonearm */}
            <g
              style={{
                transformOrigin: '52px 10px',
                transform: isMusicPlaying ? 'rotate(18deg)' : 'rotate(-4deg)',
                transition: 'transform 240ms cubic-bezier(0.23, 1, 0.32, 1)',
              }}
            >
              <circle cx="52" cy="10" r="3.2" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
              <line x1="52" y1="10" x2="48" y2="35" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="52" y1="10" x2="48" y2="35" stroke="#64748b" strokeWidth="0.8" strokeLinecap="round" />
              <rect x="45.2" y="33" width="4.8" height="6.8" rx="1" fill="#334155" transform="rotate(14 47.6 36.4)" />
            </g>
          </svg>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Focus Audio
            </span>
            {isMusicPlaying && (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--velum-pine)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-pine)]" />
                On
              </span>
            )}
          </div>
          <div className="relative">
            <button
              type="button"
              data-testid="workshop-music-dropdown-btn"
              onClick={() => setTrackMenuOpen((v) => !v)}
              className="w-full h-7 px-2 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] flex items-center justify-between gap-1 text-[12px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              <span className="truncate">{TRACK_LABELS[focusSoundMode]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
            </button>
            {trackMenuOpen && (
              <div className="absolute left-0 right-0 top-8 z-50 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l2)] p-1 space-y-0.5">
                {(['lofi', 'rain', 'chimes', 'off'] as FocusSoundTrack[]).map((track) => (
                  <button
                    key={track}
                    type="button"
                    data-testid={`workshop-soundscape-${track}`}
                    onClick={() => selectTrack(track)}
                    className={`w-full px-2 py-1.5 rounded-[7px] text-left cursor-pointer transition-colors ${
                      focusSoundMode === track
                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    }`}
                  >
                    <div className="text-[12px] font-semibold leading-tight">{TRACK_LABELS[track]}</div>
                    <div className="text-[10.5px] text-[var(--velum-ink-muted)]">{TRACK_SUBLABELS[track]}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          {isMusicPlaying && (
            <div className="flex items-center gap-2 pt-0.5">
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
                  onSetFocusSoundVolume(val);
                  canvasAudio.setMasterVolume(val);
                }}
                className="flex-1 h-1 rounded-full appearance-none bg-[var(--velum-border-strong)] accent-[var(--velum-accent-brand)] cursor-pointer"
              />
              <span className="tabular-nums text-[10.5px] font-medium text-[var(--velum-ink-muted)] w-7 text-right">
                {Math.round(focusSoundVolume * 100)}%
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls Bar */}
      <div className="px-3 py-2.5 border-t border-[var(--velum-border)] flex items-center justify-between gap-2">
        {clockMode === 'countdown' ? (
          <>
            <button
              type="button"
              data-testid="workshop-timer-add1m-btn"
              onClick={onAddOneMinute}
              className="h-9 px-3.5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[12.5px] font-semibold text-[var(--velum-ink)] tabular-nums cursor-pointer transition-colors"
            >
              +1 min
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="workshop-timer-reset-btn"
                aria-label="Stop and reset timer"
                title="Stop & Reset"
                onClick={onResetTimer}
                className="w-9 h-9 rounded-full border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
              <button
                type="button"
                data-testid="workshop-timer-toggle-btn"
                aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                title={timerRunning ? 'Pause' : 'Start'}
                onClick={onToggleTimer}
                className="w-9 h-9 rounded-full bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] flex items-center justify-center shadow-xs cursor-pointer transition-transform active:scale-95"
              >
                {timerRunning ? (
                  <Pause className="w-4 h-4" strokeWidth={2.2} />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" strokeWidth={2.2} />
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              data-testid="workshop-stopwatch-lap-btn"
              onClick={onCaptureLap}
              className="h-9 px-3.5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[12.5px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              Lap
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="workshop-stopwatch-reset-btn"
                aria-label="Reset stopwatch"
                onClick={onResetStopwatch}
                className="w-9 h-9 rounded-full border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
              <button
                type="button"
                data-testid="workshop-stopwatch-toggle-btn"
                aria-label={stopwatchRunning ? 'Pause stopwatch' : 'Start stopwatch'}
                onClick={() => onSetStopwatchRunning((r) => !r)}
                className="w-9 h-9 rounded-full bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] flex items-center justify-center cursor-pointer"
              >
                {stopwatchRunning ? (
                  <Pause className="w-4 h-4" strokeWidth={2.2} />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" strokeWidth={2.2} />
                )}
              </button>
            </div>
          </>
        )}
      </div>

      {clockMode === 'countdown' && (
        <div className="px-3.5 pb-2.5">
          <CalqueCheckbox
            checked={timerChimeEnabled}
            onChange={(next) => {
              playTactileSound('tick');
              onSetChimeEnabled(next);
            }}
            label="Completion chime"
            className="text-[11.5px] text-[var(--velum-ink-muted)]"
          />
        </div>
      )}

      {clockMode === 'stopwatch' && stopwatchLaps.length > 0 && (
        <div
          data-testid="workshop-stopwatch-laps"
          className="px-3 pb-3 space-y-1 max-h-28 overflow-y-auto velum-thin-scroll"
        >
          {stopwatchLaps.map((lap) => (
            <div
              key={lap.id}
              className="flex items-center justify-between text-[11.5px] px-2.5 py-1 rounded-[7px] bg-[var(--velum-surface-muted)]"
            >
              <span className="font-medium text-[var(--velum-ink)]">{lap.label}</span>
              <span className="font-mono tabular-nums text-[var(--velum-ink-secondary)]">
                +{formatClockMMSS(lap.splitSeconds)} · {formatClockMMSS(lap.elapsedSeconds)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
