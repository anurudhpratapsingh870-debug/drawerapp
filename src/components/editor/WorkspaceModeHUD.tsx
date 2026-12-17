import React, { useEffect, useState } from 'react';
import {
  CanvasGridStyle,
  DotVotingSession,
  FillStyle,
  RoughnessLevel,
  WorkshopStage,
  WorkspaceTierMode,
} from '../../types/excalidraw';
import {
  WORKSHOP_REACTION_STAMPS,
  WORKSPACE_TIER_MODES,
} from '../../utils/workspaceModeEngine';
import {
  IconCode,
  IconFlowGraph,
  IconPlay,
  IconSpark,
  IconTidyGrid,
} from '../icons/VelumIcons';

interface WorkspaceModeHUDProps {
  mode: WorkspaceTierMode;
  onChangeMode: (mode: WorkspaceTierMode) => void;
  onOpenWorkspaceSettings?: () => void;
  zenFadeActive?: boolean;
  inline?: boolean;

  // Sketch mode props
  zenFocusActive: boolean;
  onToggleZenFocus: () => void;
  smartShapeAssist: boolean;
  onToggleSmartShapeAssist: () => void;
  roughness: RoughnessLevel;
  onChangeRoughness: (r: RoughnessLevel) => void;
  fillStyle: FillStyle;
  onChangeFillStyle: (f: FillStyle) => void;
  isHighlighterActive: boolean;
  onToggleHighlighter: () => void;
  onInsertCalloutPin: () => void;

  // Workshop mode props
  workshopStage: WorkshopStage;
  onChangeWorkshopStage: (stage: WorkshopStage) => void;
  votingSession: DotVotingSession;
  onToggleVotingSession: () => void;
  onChangeVoteBudget: (budget: number) => void;
  onToggleBlindVoting: () => void;
  onRankVoteWinners: () => void;
  onResetVotes: () => void;
  onAutoClusterStickies: () => void;
  armedStamp: string | null;
  onSelectStamp: (emoji: string | null) => void;
  onTimerComplete?: () => void;

  // Pro Studio mode props
  onOpenMermaidSync: () => void;
  onOpenSchemaParser: () => void;
  onAutoLayout: (dir: 'horizontal' | 'vertical') => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  gridStyle: CanvasGridStyle;
  onCycleGridStyle: () => void;
  onInsertProPreset: (kind: 'c4' | 'swimlane' | 'vpc' | 'sla') => void;
}

const STAGES: { id: WorkshopStage; label: string }[] = [
  { id: 'ideate', label: 'Ideate' },
  { id: 'cluster', label: 'Cluster' },
  { id: 'decide', label: 'Decide' },
];

export function WorkspaceModeHUD({
  mode,
  onChangeMode,
  onOpenWorkspaceSettings,
  zenFadeActive = false,
  inline = false,
  zenFocusActive,
  onToggleZenFocus,
  smartShapeAssist,
  onToggleSmartShapeAssist,
  roughness,
  onChangeRoughness,
  fillStyle,
  onChangeFillStyle,
  isHighlighterActive,
  onToggleHighlighter,
  onInsertCalloutPin,
  workshopStage,
  onChangeWorkshopStage,
  votingSession,
  onToggleVotingSession,
  onChangeVoteBudget,
  onToggleBlindVoting,
  onRankVoteWinners,
  onResetVotes,
  onAutoClusterStickies,
  armedStamp,
  onSelectStamp,
  onTimerComplete,
  onOpenMermaidSync,
  onOpenSchemaParser,
  onAutoLayout,
  showRulers,
  onToggleRulers,
  gridStyle,
  onCycleGridStyle,
  onInsertProPreset,
}: WorkspaceModeHUDProps) {
  // Localized 1s interval workshop timer (never touches canvas RAF loop)
  const [secondsLeft, setSecondsLeft] = useState(5 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDonePulse, setTimerDonePulse] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerDonePulse(true);
          onTimerComplete?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, onTimerComplete]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const votesRemaining = Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed);

  const activeModeDef = WORKSPACE_TIER_MODES.find((m) => m.id === mode) || WORKSPACE_TIER_MODES[2];
  const stripLabel =
    mode === 'sketch'
      ? 'Sketch Tools'
      : mode === 'workshop'
      ? 'Workshop Tools'
      : 'Architect Tools';

  // Clean 1-row flush Top Bar 3-Mode Switcher [ Sketch | Workshop | Architect ]
  if (inline) {
    const renderModeIcon = (id: WorkspaceTierMode) => {
      if (id === 'sketch') {
        return (
          <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11.8 2.2l2 2-8.2 8.2-2.8.8.8-2.8 8.2-8.2z" />
          </svg>
        );
      }
      if (id === 'workshop') {
        return (
          <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
            <path d="M9.5 13.5v-3.5h4" />
          </svg>
        );
      }
      return (
        <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2.5" width="4.5" height="4.5" rx="1" />
          <rect x="9.5" y="2.5" width="4.5" height="4.5" rx="1" />
          <rect x="5.75" y="9.5" width="4.5" height="4.5" rx="1" />
          <path d="M6.5 4.75h3M4.25 7v1.5h7.5V7M8 8.5v1" />
        </svg>
      );
    };

    return (
      <div
        data-testid="workspace-mode-hud"
        onPointerDown={(e) => e.stopPropagation()}
        className={`hidden sm:flex items-center gap-1.5 pointer-events-auto transition-opacity duration-200 ${
          zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <div
          role="group"
          aria-label="Workspace Studio Mode"
          className="flex items-center p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)] shrink-0"
        >
          {WORKSPACE_TIER_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-testid={`mode-switch-${m.id}`}
                aria-pressed={active}
                title={`${m.label} — ${m.tagline}`}
                onClick={() => onChangeMode(m.id)}
                className={`h-[28px] px-3 rounded-[8px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {renderModeIcon(m.id)}
                <span>{m.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="workspace-mode-hud"
      onPointerDown={(e) => e.stopPropagation()}
      className={`hidden sm:flex flex-col items-center gap-1 fixed top-[116px] xl:top-[64px] left-1/2 -translate-x-1/2 z-[32] max-w-[calc(100vw-24px)] pointer-events-none transition-opacity duration-200 ${
        zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="velum-instrument-rail pointer-events-auto flex items-center gap-1 h-[36px] px-1.5 overflow-x-auto no-scrollbar max-w-full text-[11px]">
        {/* Always-Visible 3-Mode Segmented Switcher: [ Sketch ] [ Workshop ] [ Architect ] */}
        <div
          role="group"
          aria-label="Workspace Studio Mode"
          className="flex items-center p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)] shrink-0"
        >
          {WORKSPACE_TIER_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-testid={`mode-switch-${m.id}`}
                aria-pressed={active}
                title={`${m.label} — ${m.tagline}`}
                onClick={() => onChangeMode(m.id)}
                className={`h-[26px] px-2.5 rounded-[6px] text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Persistent Workspace Settings Button right beside switcher */}
        {onOpenWorkspaceSettings && (
          <button
            type="button"
            data-testid="workspace-settings-btn"
            aria-label="Workspace Settings"
            title="Workspace Settings — Paper presets, mode defaults & preferences"
            onClick={onOpenWorkspaceSettings}
            className="h-[28px] px-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="8" r="2.2" />
              <path d="M13.2 8a5.2 5.2 0 0 0-.1-.9l1.3-1-.9-1.6-1.5.5a5 5 0 0 0-1.5-.9L10.2 2.5H8.4l-.3 1.6a5 5 0 0 0-1.5.9l-1.5-.5-.9 1.6 1.3 1a5.2 5.2 0 0 0 0 1.8l-1.3 1 .9 1.6 1.5-.5a5 5 0 0 0 1.5.9l.3 1.6h1.8l.3-1.6a5 5 0 0 0 1.5-.9l1.5.5.9-1.6-1.3-1c.07-.3.1-.6.1-.9z" />
            </svg>
            <span className="hidden md:inline">Workspace Settings</span>
          </button>
        )}

        <div className="w-px h-4 bg-[var(--velum-border)] shrink-0" />

        {/* Clearly Labeled Mode-Exclusive Secondary Strip Prefix */}
        <span
          data-testid="mode-tools-strip-label"
          className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] whitespace-nowrap shrink-0"
        >
          {stripLabel}
        </span>

        {/* === MODE 1: MINIMAL SKETCH EXCLUSIVE TOOLS === */}
        {mode === 'sketch' && (
          <div data-testid="hud-sketch-controls" className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="sketch-zen-focus-btn"
              aria-pressed={zenFocusActive}
              title="Zen Focus Mode (Z) — Fades UI while actively drawing"
              onClick={onToggleZenFocus}
              className={`h-7 px-2 rounded-[8px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                zenFocusActive
                  ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              <span>Zen</span>
              <kbd className="text-[9.5px] font-mono opacity-80">Z</kbd>
            </button>

            <button
              type="button"
              data-testid="sketch-ink-to-shape-btn"
              aria-pressed={smartShapeAssist}
              title="Ink-to-Shape — Auto-converts rough strokes into clean sketchy shapes"
              onClick={onToggleSmartShapeAssist}
              className={`h-7 px-2 rounded-[8px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                smartShapeAssist
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              <IconSpark className="w-3.5 h-3.5" />
              <span>Ink→Shape</span>
            </button>

            <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

            {/* Sketch Texture Studio: 3 Jitter Levels */}
            <div className="flex items-center p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              {(
                [
                  { id: 0 as RoughnessLevel, label: 'Clean' },
                  { id: 1 as RoughnessLevel, label: 'Artist' },
                  { id: 2 as RoughnessLevel, label: 'Expr' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  data-testid={`sketch-jitter-${lvl.id}`}
                  onClick={() => onChangeRoughness(lvl.id)}
                  className={`h-5.5 px-1.5 rounded-[6px] text-[10.5px] font-semibold cursor-pointer ${
                    roughness === lvl.id
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>

            {/* Hachure / Cross-Hatch Fill Controls */}
            <div className="hidden lg:flex items-center p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              {(
                [
                  { id: 'solid' as FillStyle, label: 'Solid' },
                  { id: 'hachure' as FillStyle, label: 'Hatch' },
                  { id: 'cross-hatch' as FillStyle, label: 'Cross' },
                ] as const
              ).map((fs) => (
                <button
                  key={fs.id}
                  type="button"
                  data-testid={`sketch-fill-${fs.id}`}
                  onClick={() => onChangeFillStyle(fs.id)}
                  className={`h-5.5 px-1.5 rounded-[6px] text-[10.5px] font-semibold cursor-pointer ${
                    fillStyle === fs.id
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {fs.label}
                </button>
              ))}
            </div>

            <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

            <button
              type="button"
              data-testid="sketch-insert-callout-btn"
              onClick={onInsertCalloutPin}
              title="Insert numbered Callout Pin ①"
              className="h-7 px-2 rounded-[8px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>① Callout</span>
            </button>

            <button
              type="button"
              data-testid="sketch-highlighter-btn"
              aria-pressed={isHighlighterActive}
              onClick={onToggleHighlighter}
              title="Translucent Highlighter (M)"
              className={`h-7 px-2 rounded-[8px] font-semibold cursor-pointer ${
                isHighlighterActive
                  ? 'bg-amber-200/80 text-amber-950 dark:bg-amber-500/30 dark:text-amber-200'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              Marker
            </button>
          </div>
        )}

        {/* === MODE 2: COLLABORATIVE WORKSHOP EXCLUSIVE TOOLS === */}
        {mode === 'workshop' && (
          <div data-testid="hud-workshop-controls" className="flex items-center gap-1 shrink-0">
            {/* Stage Pill */}
            <div
              role="group"
              aria-label="Workshop Stage"
              className="flex items-center p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]"
            >
              {STAGES.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  data-testid={`workshop-stage-${st.id}`}
                  onClick={() => onChangeWorkshopStage(st.id)}
                  className={`h-5.5 px-1.5 rounded-[6px] text-[10.5px] font-semibold cursor-pointer ${
                    workshopStage === st.id
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {idx + 1}.{st.label}
                </button>
              ))}
            </div>

            {/* Interactive Timer */}
            <div
              data-testid="workshop-timer-pill"
              className={`flex items-center gap-1 h-7 px-1.5 rounded-[8px] border ${
                timerDonePulse
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300 animate-pulse'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink)]'
              }`}
            >
              <span className="font-mono-tabular tabular-nums font-bold text-[11px]">{mins}:{secs}</span>
              <button
                type="button"
                data-testid="workshop-timer-toggle"
                onClick={() => {
                  setTimerDonePulse(false);
                  if (secondsLeft === 0) setSecondsLeft(5 * 60);
                  setTimerRunning((r) => !r);
                }}
                className="px-1.5 py-0.5 rounded bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[10px] font-semibold cursor-pointer"
              >
                {timerRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                data-testid="workshop-timer-add1m"
                onClick={() => {
                  setTimerDonePulse(false);
                  setSecondsLeft((s) => s + 60);
                }}
                title="Add +1 minute"
                className="px-1 py-0.5 rounded hover:bg-[var(--velum-surface)] text-[10px] font-semibold cursor-pointer"
              >
                +1m
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerDonePulse(false);
                  setSecondsLeft(5 * 60);
                }}
                title="Reset to 05:00"
                className="px-1 py-0.5 rounded hover:bg-[var(--velum-surface)] text-[10px] text-[var(--velum-ink-muted)] cursor-pointer"
              >
                ↺
              </button>
            </div>

            <div className="w-px h-4 bg-[var(--velum-border)]" />

            {/* Dot Voting Engine */}
            <button
              type="button"
              data-testid="workshop-dot-vote-btn"
              aria-pressed={votingSession.active}
              onClick={onToggleVotingSession}
              className={`h-7 px-2.5 rounded-[50px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                votingSession.active
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
              }`}
            >
              <span>Vote</span>
              <span className="font-mono-tabular text-[10px] opacity-85">
                {votesRemaining}/{votingSession.budgetPerUser}
              </span>
            </button>

            {votingSession.active && (
              <select
                aria-label="Vote budget"
                value={votingSession.budgetPerUser}
                onChange={(e) => onChangeVoteBudget(Number(e.target.value))}
                className="h-6.5 px-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[10.5px] font-semibold cursor-pointer"
              >
                {[3, 5, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} dots
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              data-testid="workshop-blind-vote-btn"
              aria-pressed={votingSession.blindMode}
              onClick={onToggleBlindVoting}
              title="Blind Voting — hides dot counts until revealed"
              className={`h-7 px-1.5 rounded-[8px] text-[11px] font-semibold cursor-pointer ${
                votingSession.blindMode
                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              {votingSession.blindMode ? 'Blind ON' : 'Blind'}
            </button>

            <button
              type="button"
              data-testid="workshop-rank-winners-btn"
              onClick={onRankVoteWinners}
              title="Highlight & Rank Top Voted Cards"
              className="h-7 px-1.5 rounded-[8px] hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 text-[var(--velum-ink-secondary)] font-semibold cursor-pointer"
            >
              Rank ★
            </button>

            {(votingSession.votesUsed > 0 || votingSession.showWinners) && (
              <button
                type="button"
                data-testid="workshop-reset-votes-btn"
                onClick={onResetVotes}
                title="Clear all votes"
                className="h-7 px-1.5 rounded-[8px] hover:bg-rose-500/10 text-rose-600 text-[10.5px] font-semibold cursor-pointer"
              >
                Clear
              </button>
            )}

            <div className="w-px h-4 bg-[var(--velum-border)]" />

            {/* 1-Click Auto-Cluster Stickies */}
            <button
              type="button"
              data-testid="workshop-auto-cluster-btn"
              onClick={onAutoClusterStickies}
              title="Cluster stickies into columns grouped by color"
              className="h-7 px-1.5 rounded-[8px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] font-semibold transition-colors cursor-pointer"
            >
              Cluster
            </button>

            {/* Reaction Stamp Wheel */}
            <div className="hidden xl:flex items-center gap-0.5 pl-0.5">
              {WORKSHOP_REACTION_STAMPS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  data-testid={`workshop-stamp-${emoji}`}
                  aria-pressed={armedStamp === emoji}
                  onClick={() => onSelectStamp(armedStamp === emoji ? null : emoji)}
                  title={`Stamp ${emoji} onto cards`}
                  className={`w-6 h-6 rounded-[6px] text-[12px] flex items-center justify-center transition-transform cursor-pointer ${
                    armedStamp === emoji
                      ? 'bg-[var(--velum-accent)] scale-110 shadow-xs'
                      : 'hover:bg-[var(--velum-surface-muted)] hover:scale-110'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* === MODE 3: ARCHITECTURE PRO STUDIO EXCLUSIVE TOOLS === */}
        {mode === 'pro' && (
          <div data-testid="hud-pro-controls" className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="pro-mermaid-sync-btn"
              title="Bi-Directional Mermaid Code Sync"
              onClick={onOpenMermaidSync}
              className="h-7 px-1.5 rounded-[8px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <IconFlowGraph className="w-3.5 h-3.5" />
              <span>Mermaid</span>
            </button>

            <button
              type="button"
              data-testid="pro-schema-erd-btn"
              title="SQL DDL & Prisma Schema to Instant ERD Generator"
              onClick={onOpenSchemaParser}
              className="h-7 px-1.5 rounded-[8px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <IconCode className="w-3.5 h-3.5" />
              <span>SQL / ERD</span>
            </button>

            <div className="w-px h-4 bg-[var(--velum-border)]" />

            <button
              type="button"
              data-testid="pro-layout-lr-btn"
              onClick={() => onAutoLayout('horizontal')}
              title="1-Click Smart Auto-Layout Left→Right"
              className="h-7 px-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-semibold cursor-pointer whitespace-nowrap"
            >
              Layout LR
            </button>
            <button
              type="button"
              data-testid="pro-layout-td-btn"
              onClick={() => onAutoLayout('vertical')}
              title="1-Click Smart Auto-Layout Top→Down"
              className="h-7 px-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-semibold cursor-pointer whitespace-nowrap"
            >
              Layout TD
            </button>

            <div className="w-px h-4 bg-[var(--velum-border)]" />

            <button
              type="button"
              data-testid="pro-rulers-btn"
              aria-pressed={showRulers}
              onClick={onToggleRulers}
              className={`h-7 px-1.5 rounded-[8px] font-semibold cursor-pointer whitespace-nowrap ${
                showRulers
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              Rulers
            </button>

            <button
              type="button"
              data-testid="pro-grid-btn"
              onClick={onCycleGridStyle}
              className="h-7 px-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <IconTidyGrid className="w-3.5 h-3.5" />
              <span className="capitalize">{gridStyle}</span>
            </button>

            <div className="hidden xl:flex items-center gap-1 pl-0.5">
              <div className="w-px h-4 bg-[var(--velum-border)] mr-0.5" />
              <button
                type="button"
                data-testid="pro-insert-c4-btn"
                title="Insert C4 Container Card"
                onClick={() => onInsertProPreset('c4')}
                className="h-7 px-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-semibold cursor-pointer whitespace-nowrap"
              >
                + C4
              </button>
              <button
                type="button"
                data-testid="pro-insert-swimlane-btn"
                title="Insert Swimlane Process Container"
                onClick={() => onInsertProPreset('swimlane')}
                className="h-7 px-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-semibold cursor-pointer whitespace-nowrap"
              >
                + Lane
              </button>
              <button
                type="button"
                data-testid="pro-insert-vpc-btn"
                title="Insert Dashed VPC Boundary"
                onClick={() => onInsertProPreset('vpc')}
                className="h-7 px-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] font-semibold cursor-pointer whitespace-nowrap"
              >
                + VPC
              </button>
              <button
                type="button"
                data-testid="pro-insert-sla-btn"
                title="Insert Attachable SLA / Metric Pill"
                onClick={() => onInsertProPreset('sla')}
                className="h-7 px-1.5 rounded-[8px] bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <IconPlay className="w-3 h-3" />
                <span>+ SLA</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Subtle 1-Line Active Mode Unlock Subtitle */}
      <div
        data-testid="mode-unlock-subtitle"
        className="pointer-events-none px-2.5 py-0.5 rounded-[6px] bg-[var(--velum-surface)]/80 backdrop-blur-xs border border-[var(--velum-border)]/70 text-[10.5px] font-medium text-[var(--velum-ink-muted)] truncate max-w-[90vw]"
      >
        <span className="font-semibold text-[var(--velum-ink-secondary)]">{activeModeDef.label}:</span>{' '}
        {activeModeDef.tagline}
      </div>
    </div>
  );
}
