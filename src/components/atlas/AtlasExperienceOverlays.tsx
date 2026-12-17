import React, { useEffect, useMemo, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasSkeletonTheme,
  AtlasState,
  buildKnowledgeGraph,
  buildPitchSequence,
  exportFlashcardsToAnkiCsv,
  extractFlashcardsFromAtlas,
} from '../../utils/atlasEngine';
import { IconCheck, IconClose, IconDownload } from '../icons/VelumIcons';
import { AtlasSpatialCanvas } from './AtlasSpatialCanvas';

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function triggerFileDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// 1. ZEN MODE OVERLAY (DISTRACTION-FREE CAPTURE + POMODORO + SESSION GOAL)
// ============================================================================

interface ZenModeOverlayProps {
  state: AtlasState;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onAddChild: (parentId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onAddFloatingTopic: () => void;
  onDockFloatingNode: (floatingId: string, targetParentId: string) => void;
  onSetSkeletonTheme: (theme: AtlasSkeletonTheme) => void;
  onUpdateGoal: (goal: string) => void;
  onExit: () => void;
}

export function ZenModeOverlay({
  state,
  selectedNodeId,
  onSelectNode,
  onAddChild,
  onToggleCollapse,
  onAddFloatingTopic,
  onDockFloatingNode,
  onSetSkeletonTheme,
  onUpdateGoal,
  onExit,
}: ZenModeOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  return (
    <div
      data-testid="atlas-zen-overlay"
      className="fixed inset-0 z-50 bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#f5f5f5] flex flex-col"
    >
      <div className="flex-1 min-h-0 flex relative">
        <AtlasSpatialCanvas
          state={state}
          selectedNodeId={selectedNodeId}
          onSelectNode={onSelectNode}
          onAddChild={onAddChild}
          onToggleCollapse={onToggleCollapse}
          onAddFloatingTopic={onAddFloatingTopic}
          onDockFloatingNode={onDockFloatingNode}
          onSetSkeletonTheme={onSetSkeletonTheme}
        />

        {/* Subtle Top-Right Exit */}
        <button
          type="button"
          data-testid="atlas-zen-exit-btn"
          onClick={onExit}
          className="absolute top-4 right-4 z-40 h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/90 dark:bg-[#141416]/90 hover:border-[#000000] dark:hover:border-[#ffffff] font-mono text-[11px] font-medium shadow-sm cursor-pointer"
        >
          Exit Zen (Esc)
        </button>

        {/* Subtle Bottom-Center Zen HUD: Goal + Pomodoro + Node Count */}
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-4 py-2 rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 shadow-lg flex flex-wrap items-center gap-3 text-[12px]">
          <input
            type="text"
            value={state.sessionGoal || ''}
            onChange={(e) => onUpdateGoal(e.target.value)}
            placeholder="Session goal..."
            aria-label="Zen mode session goal"
            className="w-64 sm:w-[410px] max-w-[48vw] h-7 px-2.5 rounded-[6px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium"
          />

          <div className="flex items-center gap-1.5 font-mono tabular-nums border-l border-[#e6e6e6] dark:border-[#2a2a2e] pl-3">
            <span data-testid="atlas-zen-timer" className="text-[13px] font-bold w-12">
              {formatTimer(secondsLeft)}
            </span>
            <button
              type="button"
              data-testid="atlas-zen-timer-toggle"
              onClick={() => setRunning((r) => !r)}
              className="h-6 px-2 rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[10.5px] font-semibold cursor-pointer"
            >
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(25 * 60);
              }}
              className="h-6 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10.5px] cursor-pointer"
            >
              Reset
            </button>
          </div>

          <span className="font-mono text-[11px] opacity-65 tabular-nums border-l border-[#e6e6e6] dark:border-[#2a2a2e] pl-3">
            {state.nodes.length} nodes
          </span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. PITCH MODE OVERLAY (BRANCH-BY-BRANCH ANIMATED PRESENTER)
// ============================================================================

interface PitchModeOverlayProps {
  title: string;
  state: AtlasState;
  onExit: () => void;
}

export function PitchModeOverlay({ title, state, onExit }: PitchModeOverlayProps) {
  const steps = useMemo(() => buildPitchSequence(state), [state]);
  const [stepIdx, setStepIdx] = useState(0);

  const clampedIdx = Math.min(stepIdx, Math.max(0, steps.length - 1));
  const current = steps[clampedIdx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setStepIdx((i) => Math.min(steps.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, steps.length]);

  const pitchFocusState: AtlasState = useMemo(
    () => ({
      ...state,
      focusBranchId: current?.nodeId || state.rootId,
    }),
    [current?.nodeId, state]
  );

  if (!current) return null;

  return (
    <div
      data-testid="atlas-pitch-overlay"
      className="fixed inset-0 z-50 bg-[#0a0a0b] text-[#f5f5f5] flex flex-col"
    >
      {/* Top Bar */}
      <div className="h-14 px-5 border-b border-[#2a2a2e] bg-[#141416] flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] px-2 py-0.5 rounded-[6px] bg-[#ffffff] text-[#000000] font-semibold">
            Pitch Mode
          </span>
          <span className="text-[13px] font-semibold truncate">{title}</span>
          <span className="hidden md:inline font-mono text-[11px] opacity-60 truncate">
            {current.breadcrumb.join(' › ')}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="atlas-pitch-counter"
            className="font-mono text-[11.5px] tabular-nums opacity-75 mr-2"
          >
            {clampedIdx + 1} / {steps.length}
          </span>
          <button
            type="button"
            data-testid="atlas-pitch-prev-btn"
            disabled={clampedIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="h-8 px-3 rounded-[8px] border border-[#2a2a2e] hover:border-[#ffffff] text-[12px] disabled:opacity-35 cursor-pointer"
          >
            ← Prev
          </button>
          <button
            type="button"
            data-testid="atlas-pitch-next-btn"
            disabled={clampedIdx >= steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
            className="h-8 px-3 rounded-[8px] bg-[#ffffff] text-[#000000] text-[12px] font-semibold disabled:opacity-35 cursor-pointer"
          >
            Next →
          </button>
          <button
            type="button"
            data-testid="atlas-pitch-exit-btn"
            onClick={onExit}
            className="h-8 px-3 rounded-[8px] border border-[#2a2a2e] hover:border-[#ffffff] text-[12px] cursor-pointer ml-1"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Body: Canvas Spotlight + Presenter Note Cue Card */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 flex relative overflow-hidden">
          <AtlasSpatialCanvas
            state={pitchFocusState}
            selectedNodeId={current.nodeId}
            onSelectNode={(id) => {
              const found = steps.findIndex((s) => s.nodeId === id);
              if (found >= 0) setStepIdx(found);
            }}
            onAddChild={() => {}}
            onToggleCollapse={() => {}}
            onAddFloatingTopic={() => {}}
            onDockFloatingNode={() => {}}
            onSetSkeletonTheme={() => {}}
            isPresentation
          />
        </div>

        <aside className="w-full lg:w-[400px] border-t lg:border-t-0 lg:border-l border-[#2a2a2e] bg-[#141416] p-6 overflow-y-auto space-y-5 shrink-0">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-70">
              <span>{ATLAS_STATUS_META[current.status].label}</span>
              {current.priority && (
                <span style={{ color: ATLAS_PRIORITY_META[current.priority].color }}>
                  · {current.priority}
                </span>
              )}
              <span>· {current.owner}</span>
            </div>
            <h2
              data-testid="atlas-pitch-step-title"
              className="text-[22px] font-bold leading-snug tracking-tight"
            >
              {current.title}
            </h2>
          </div>

          <div
            data-testid="atlas-pitch-notes"
            className="p-4 rounded-[8px] border border-[#2a2a2e] bg-[#1b1b1f] text-[13.5px] leading-relaxed whitespace-pre-wrap"
          >
            {current.notesMarkdown.trim()
              ? current.notesMarkdown
                  .trim()
                  .split(/(\[\[[^\]]+\]\])/g)
                  .map((segment, idx) => {
                    const match = segment.match(/^\[\[([^\]]+)\]\]$/);
                    if (!match) return <React.Fragment key={idx}>{segment}</React.Fragment>;
                    const targetLabel = match[1].trim();
                    const targetStepIdx = steps.findIndex(
                      (s) => s.title.toLowerCase() === targetLabel.toLowerCase()
                    );
                    if (targetStepIdx >= 0) {
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setStepIdx(targetStepIdx)}
                          className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-[6px] bg-[#2563eb]/20 border border-[#3b82f6]/50 text-[#93c5fd] hover:bg-[#2563eb]/35 font-medium text-[12.5px] cursor-pointer"
                          title={`Jump to branch "${targetLabel}"`}
                        >
                          <span>↗</span>
                          <span>{targetLabel}</span>
                        </button>
                      );
                    }
                    return (
                      <span
                        key={idx}
                        className="inline-flex items-center mx-0.5 px-1.5 py-0.5 rounded-[6px] bg-[#27272a] border border-[#3f3f46] text-[#e4e4e7] font-medium text-[12.5px]"
                      >
                        {targetLabel}
                      </span>
                    );
                  })
              : 'No presenter talking points added for this branch.'}
          </div>

          {(current.pros.length > 0 || current.cons.length > 0) && (
            <div className="grid grid-cols-1 gap-3 text-[12.5px]">
              {current.pros.length > 0 && (
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#86efac]">
                    Strengths
                  </div>
                  {current.pros.map((p, i) => (
                    <div key={i}>+ {p}</div>
                  ))}
                </div>
              )}
              {current.cons.length > 0 && (
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#fca5a5]">
                    Risks
                  </div>
                  {current.cons.map((c, i) => (
                    <div key={i}>− {c}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {current.excerpts.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#2a2a2e]">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                Supporting Evidence
              </div>
              {current.excerpts.map((ex) => (
                <blockquote
                  key={ex.id}
                  className="p-3 rounded-[8px] border border-[#2a2a2e] text-[12px] italic opacity-90"
                >
                  &ldquo;{ex.quote}&rdquo;
                  <div className="not-italic font-mono text-[10px] opacity-65 mt-1">
                    — {ex.sourceTitle}
                  </div>
                </blockquote>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// ============================================================================
// 3. KNOWLEDGE GRAPH EXPLORER MODAL
// ============================================================================

interface KnowledgeGraphModalProps {
  currentSceneId: string;
  title: string;
  state: AtlasState;
  allScenes: SceneDocument[];
  onSelectLocalNode: (nodeId: string) => void;
  onOpenExternalScene: (sceneId: string) => void;
  onClose: () => void;
}

export function KnowledgeGraphModal({
  currentSceneId,
  title,
  state,
  allScenes,
  onSelectLocalNode,
  onOpenExternalScene,
  onClose,
}: KnowledgeGraphModalProps) {
  const graph = useMemo(
    () => buildKnowledgeGraph(currentSceneId, title, state, allScenes),
    [allScenes, currentSceneId, state, title]
  );

  // Arrange nodes cleanly on concentric rings around center
  const positioned = useMemo(() => {
    const W = 760;
    const H = 440;
    const cx = W / 2;
    const cy = H / 2;
    const map = new Map<string, { x: number; y: number }>();
    const total = graph.nodes.length;
    graph.nodes.forEach((gn, idx) => {
      if (idx === 0) {
        map.set(gn.id, { x: cx, y: cy });
        return;
      }
      const angle = ((idx - 1) / Math.max(1, total - 1)) * Math.PI * 2;
      const radiusX = gn.kind === 'workspace_board' ? 285 : 210;
      const radiusY = gn.kind === 'workspace_board' ? 168 : 138;
      map.set(gn.id, {
        x: cx + Math.cos(angle) * radiusX,
        y: cy + Math.sin(angle) * radiusY,
      });
    });
    return { W, H, map };
  }, [graph.nodes]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="atlas-kg-title"
        data-testid="atlas-knowledge-graph-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
          <div>
            <h2 id="atlas-kg-title" className="text-[15px] font-semibold">
              Workspace Knowledge Graph
            </h2>
            <p className="font-mono text-[11px] opacity-65">
              {graph.nodes.length} nodes · {graph.edges.length} connections (branches, [[WikiLinks]], relations &amp; cross-board backlinks)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close knowledge graph"
            className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="p-4 bg-[#f7f7f5] dark:bg-[#0a0a0b] overflow-auto">
          <svg
            viewBox={`0 0 ${positioned.W} ${positioned.H}`}
            className="w-full h-[430px] rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416]"
          >
            {graph.edges.map((edge) => {
              const p1 = positioned.map.get(edge.fromId);
              const p2 = positioned.map.get(edge.toId);
              if (!p1 || !p2) return null;
              const stroke =
                edge.kind === 'wikilink'
                  ? '#2563eb'
                  : edge.kind === 'relation'
                  ? '#d97706'
                  : edge.kind === 'board_backlink'
                  ? '#16a34a'
                  : '#a3a3a3';
              return (
                <line
                  key={edge.id}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={stroke}
                  strokeWidth={edge.kind === 'hierarchy' ? 1 : 1.75}
                  strokeDasharray={edge.kind === 'wikilink' || edge.kind === 'relation' ? '4 3' : undefined}
                  strokeOpacity={edge.kind === 'hierarchy' ? 0.35 : 0.85}
                />
              );
            })}

            {graph.nodes.map((gn) => {
              const pos = positioned.map.get(gn.id);
              if (!pos) return null;
              const isExternal = gn.kind === 'workspace_board';
              const radius = isExternal ? 14 : Math.min(18, 9 + gn.backlinkCount * 2);
              return (
                <g
                  key={gn.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  className="cursor-pointer"
                  onClick={() => {
                    if (isExternal) {
                      onOpenExternalScene(gn.sceneId);
                    } else {
                      onSelectLocalNode(gn.id.replace(/^node:/, ''));
                    }
                    onClose();
                  }}
                >
                  <title>{gn.label}</title>
                  <circle
                    r={radius}
                    fill={gn.color}
                    stroke={isExternal ? '#16a34a' : '#000000'}
                    strokeWidth={isExternal ? 2 : 1.5}
                  />
                  <text
                    y={radius + 13}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="currentColor"
                  >
                    {gn.label.length > 24 ? `${gn.label.slice(0, 22)}…` : gn.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. SPACED-REPETITION FLASHCARD QUIZ MODAL
// ============================================================================

interface FlashcardsStudyModalProps {
  title: string;
  state: AtlasState;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export function FlashcardsStudyModal({
  title,
  state,
  onClose,
  onNotify,
}: FlashcardsStudyModalProps) {
  const cards = useMemo(() => extractFlashcardsFromAtlas(state), [state]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratings, setRatings] = useState<Record<string, 'again' | 'good' | 'easy'>>({});

  const activeCard = cards[idx % Math.max(1, cards.length)];
  const masteredCount = Object.values(ratings).filter((r) => r === 'easy' || r === 'good').length;

  const rateCard = (rating: 'again' | 'good' | 'easy') => {
    if (!activeCard) return;
    setRatings((prev) => ({ ...prev, [activeCard.id]: rating }));
    setFlipped(false);
    setIdx((prev) => (prev + 1) % Math.max(1, cards.length));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="atlas-flashcards-title"
        data-testid="atlas-flashcards-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
          <div>
            <h2 id="atlas-flashcards-title" className="text-[15px] font-semibold">
              Spaced-Repetition Study Deck
            </h2>
            <p className="font-mono text-[11px] opacity-65 tabular-nums">
              {cards.length} cards generated from branches &amp; notes · {masteredCount} reviewed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close study flashcards"
            className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {activeCard ? (
            <>
              <div
                onClick={() => setFlipped((f) => !f)}
                data-testid="atlas-flashcard-surface"
                className="min-h-[190px] rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-6 flex flex-col justify-between cursor-pointer select-none"
              >
                <div className="flex items-center justify-between font-mono text-[10.5px] opacity-60">
                  <span>{activeCard.branchLabel}</span>
                  <span>
                    Card {(idx % cards.length) + 1} / {cards.length}
                  </span>
                </div>

                <div className="my-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-55 mb-1">
                    {flipped ? 'Answer' : 'Prompt'}
                  </div>
                  <div className="text-[15px] font-semibold whitespace-pre-wrap leading-relaxed">
                    {flipped ? activeCard.answer : activeCard.prompt}
                  </div>
                </div>

                <div className="font-mono text-[10.5px] opacity-60">
                  {flipped ? 'Rate recall confidence below' : `Hint: ${activeCard.hint} · Click card to reveal answer`}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="atlas-flashcard-flip-btn"
                    onClick={() => setFlipped((f) => !f)}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
                  >
                    {flipped ? 'Show Prompt' : 'Reveal Answer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => rateCard('again')}
                    className="h-8 px-3 rounded-[8px] border border-[#dc2626]/40 text-[#dc2626] text-[12px] font-medium cursor-pointer"
                  >
                    Again
                  </button>
                  <button
                    type="button"
                    onClick={() => rateCard('good')}
                    className="h-8 px-3.5 rounded-[50px] border border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] text-[12px] font-medium cursor-pointer"
                  >
                    Good
                  </button>
                  <button
                    type="button"
                    data-testid="atlas-flashcard-easy-btn"
                    onClick={() => rateCard('easy')}
                    className="h-8 px-3 rounded-[8px] bg-[#16a34a] text-[#ffffff] text-[12px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <IconCheck size={12} />
                    <span>Easy</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="atlas-anki-export-btn"
                  onClick={() => {
                    const csv = exportFlashcardsToAnkiCsv(title, state);
                    triggerFileDownload(
                      `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-atlas'}-anki.csv`,
                      csv,
                      'text/csv;charset=utf-8'
                    );
                    onNotify?.('Downloaded Anki CSV deck');
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <IconDownload size={12} />
                  <span>Anki .CSV</span>
                </button>
              </div>
            </>
          ) : (
            <div className="p-6 text-center text-[13px] opacity-70">
              Add branch notes or 2+ child topics to generate study flashcards automatically.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
