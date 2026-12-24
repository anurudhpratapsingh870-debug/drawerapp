import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEVICE_PRESETS,
  FrameState,
  PrototypeComment,
  PrototypeTransition,
  PrototypeVarMap,
  auditArtboardAccessibility,
  computeSmartAnimateMatches,
  evaluatePrototypeInteraction,
  getInitialPrototypeVars,
  resolveActiveTokenPalette,
} from '../../utils/frameEngine';
import { IconClose, IconComment } from '../icons/VelumIcons';
import { FrameNodeRenderer } from './FrameNodeRenderer';

interface FramePrototypePlayerProps {
  state: FrameState;
  initialArtboardId?: string;
  currentUserName: string;
  onAddComment: (comment: Omit<PrototypeComment, 'id'>) => void;
  onResolveComment: (commentId: string) => void;
  onClose: () => void;
}

interface ClickRecord {
  artboardId: string;
  xPct: number;
  yPct: number;
  hitHotspot: boolean;
}

export function FramePrototypePlayer({
  state,
  initialArtboardId,
  currentUserName,
  onAddComment,
  onResolveComment,
  onClose,
}: FramePrototypePlayerProps) {
  const startBoard =
    state.artboards.find((a) => a.isStartScreen) ||
    state.artboards.find((a) => a.id === initialArtboardId) ||
    state.artboards[0];

  const [history, setHistory] = useState<string[]>([startBoard.id]);
  const [overlayArtboardId, setOverlayArtboardId] = useState<string | null>(null);
  const [runtimeVars, setRuntimeVars] = useState<PrototypeVarMap>(() =>
    getInitialPrototypeVars(state)
  );
  const [lastTransition, setLastTransition] = useState<PrototypeTransition>('fade');
  const [transitionKey, setTransitionKey] = useState(0);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showComments, setShowComments] = useState(false);
  const [commentPinMode, setCommentPinMode] = useState(false);
  const [pendingPin, setPendingPin] = useState<{ xPct: number; yPct: number } | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [recordHeatmap, setRecordHeatmap] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [clickLog, setClickLog] = useState<ClickRecord[]>([]);
  const [scrollTop, setScrollTop] = useState(0);
  const [smartMorphLabels, setSmartMorphLabels] = useState<Set<string>>(new Set());
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);

  const currentArtboardId = history[history.length - 1];
  const currentArtboard =
    state.artboards.find((a) => a.id === currentArtboardId) || state.artboards[0];
  const overlayArtboard = overlayArtboardId
    ? state.artboards.find((a) => a.id === overlayArtboardId) || null
    : null;

  const palette = useMemo(() => resolveActiveTokenPalette(state.tokens), [state.tokens]);
  const a11yReport = useMemo(
    () => auditArtboardAccessibility(currentArtboard, state.tokens),
    [currentArtboard, state.tokens]
  );

  const viewportSpec = DEVICE_PRESETS[currentArtboard.preset];
  const viewportHeight = Math.min(currentArtboard.height, viewportSpec.height);
  const isScrollable =
    Boolean(currentArtboard.scrollable) || currentArtboard.height > viewportSpec.height;

  const disabledNodeIds = useMemo(
    () =>
      new Set(
        currentArtboard.nodes
          .filter((n) => n.stateVariant === 'disabled')
          .map((n) => n.id)
      ),
    [currentArtboard.nodes]
  );

  const wiredNodeIds = useMemo(
    () =>
      new Set(
        state.edges
          .filter(
            (e) =>
              e.sourceArtboardId === currentArtboard.id &&
              !disabledNodeIds.has(e.sourceNodeId)
          )
          .map((e) => e.sourceNodeId)
      ),
    [currentArtboard.id, disabledNodeIds, state.edges]
  );

  const screenComments = useMemo(
    () => state.comments.filter((c) => c.artboardId === currentArtboard.id && !c.resolved),
    [currentArtboard.id, state.comments]
  );

  useEffect(() => {
    setScrollTop(0);
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTop = 0;
    }
  }, [currentArtboard.id, transitionKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'r' || e.key === 'R') {
        setOverlayArtboardId(null);
        setHistory([startBoard.id]);
        setRuntimeVars(getInitialPrototypeVars(state));
        setTransitionKey((k) => k + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startBoard.id, state]);

  useEffect(() => {
    const delayEdge = state.edges.find(
      (e) => e.sourceArtboardId === currentArtboard.id && e.trigger === 'delay'
    );
    if (!delayEdge) return;
    const ms = Math.max(400, Math.min(8000, delayEdge.delayMs || 1800));
    const timer = window.setTimeout(() => {
      const evaluated = evaluatePrototypeInteraction(
        state,
        currentArtboard.id,
        delayEdge.sourceNodeId,
        'delay',
        runtimeVars
      );
      if (evaluated) {
        setRuntimeVars(evaluated.nextVars);
        if (evaluated.actionType === 'open-overlay' && evaluated.targetArtboard) {
          setOverlayArtboardId(evaluated.targetArtboard.id);
        } else if (evaluated.targetArtboard) {
          setLastTransition(evaluated.edge.transition);
          setTransitionKey((k) => k + 1);
          setHistory((prev) => [...prev, evaluated.targetArtboard!.id]);
        }
      }
    }, ms);
    return () => window.clearTimeout(timer);
  }, [currentArtboard.id, runtimeVars, state]);

  const navigateTo = (targetId: string, transition: PrototypeTransition) => {
    const targetAb = state.artboards.find((a) => a.id === targetId);
    if (transition === 'smart-morph' && targetAb) {
      const matches = computeSmartAnimateMatches(currentArtboard, targetAb);
      setSmartMorphLabels(new Set(matches.map((m) => m.toNode.id)));
    } else {
      setSmartMorphLabels(new Set());
    }
    setOverlayArtboardId(null);
    setLastTransition(transition);
    setTransitionKey((k) => k + 1);
    setPendingPin(null);
    setHistory((prev) => [...prev, targetId]);
  };

  const handleBack = () => {
    if (overlayArtboardId) {
      setOverlayArtboardId(null);
      return;
    }
    if (history.length <= 1) return;
    setLastTransition('fade');
    setTransitionKey((k) => k + 1);
    setPendingPin(null);
    setHistory((prev) => prev.slice(0, -1));
  };

  const handleRestart = () => {
    setOverlayArtboardId(null);
    setLastTransition('instant');
    setTransitionKey((k) => k + 1);
    setPendingPin(null);
    setRuntimeVars(getInitialPrototypeVars(state));
    setHistory([startBoard.id]);
  };

  const triggerNodeInteraction = (
    artboardId: string,
    nodeId: string,
    trigger: 'click' | 'hover'
  ) => {
    const ab = state.artboards.find((a) => a.id === artboardId);
    const srcNode = ab?.nodes.find((n) => n.id === nodeId);
    if (srcNode?.stateVariant === 'disabled') return;
    const evaluated = evaluatePrototypeInteraction(
      state,
      artboardId,
      nodeId,
      trigger,
      runtimeVars
    );
    if (!evaluated) return;
    setRuntimeVars(evaluated.nextVars);
    if (evaluated.actionType === 'back') {
      handleBack();
      return;
    }
    if (evaluated.actionType === 'open-overlay' && evaluated.targetArtboard) {
      setOverlayArtboardId(evaluated.targetArtboard.id);
      return;
    }
    if (evaluated.targetArtboard) {
      navigateTo(evaluated.targetArtboard.id, evaluated.edge.transition);
    }
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(4, Math.min(96, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(4, Math.min(96, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    if (recordHeatmap) {
      setClickLog((prev) => [...prev, { artboardId: currentArtboard.id, xPct, yPct, hitHotspot: false }]);
    }
    if (!commentPinMode) return;
    setPendingPin({ xPct, yPct });
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!pendingPin || !text) return;
    onAddComment({
      artboardId: currentArtboard.id,
      xPct: pendingPin.xPct,
      yPct: pendingPin.yPct,
      author: currentUserName || 'Reviewer',
      text,
      resolved: false,
      createdAt: 'Just now',
    });
    setCommentDraft('');
    setPendingPin(null);
    setCommentPinMode(false);
    setShowComments(true);
  };

  const scaleFactor =
    currentArtboard.preset === 'desktop'
      ? 0.8
      : currentArtboard.preset === 'tablet'
      ? 0.84
      : 0.9;

  const activeClicks = clickLog.filter((c) => c.artboardId === currentArtboard.id);
  const varEntries = Object.entries(runtimeVars);

  return (
    <div
      data-testid="frame-prototype-player"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Prototype Player"
      className="fixed inset-0 z-50 bg-[#0a0a0b] text-[#ffffff] flex flex-col overflow-hidden"
    >
      {/* Top Prototype Player Chrome */}
      <header className="h-[44px] shrink-0 border-b border-[#2a2a2e] bg-[#141416] px-3.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] px-2 py-0.5 rounded-[4px] bg-[#ffffff] text-[#000000] shrink-0 whitespace-nowrap font-semibold">
            Prototype
          </span>
          <select
            aria-label="Jump to prototype screen"
            value={currentArtboard.id}
            onChange={(e) => navigateTo(e.target.value, 'fade')}
            className="h-8 rounded-[8px] border border-[#2a2a2e] bg-[#1b1b1f] px-2.5 text-[12.5px] font-medium max-w-[190px]"
          >
            {state.artboards.map((ab) => (
              <option key={ab.id} value={ab.id}>
                {ab.name}
              </option>
            ))}
          </select>
          <span className="hidden xl:inline font-mono text-[11px] opacity-60 whitespace-nowrap tabular-nums">
            {viewportSpec.shortLabel} · Step {history.length}
          </span>
          <span
            data-testid="player-wcag-gate"
            className={`hidden md:inline font-mono text-[11px] px-2 py-0.5 rounded border whitespace-nowrap tabular-nums ${
              a11yReport.failCount === 0
                ? 'border-[#16a34a]/40 bg-[#16a34a]/15 text-[#4ade80]'
                : 'border-[#d97706]/40 bg-[#d97706]/15 text-[#fbbf24]'
            }`}
          >
            WCAG {a11yReport.score}%
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={history.length <= 1 && !overlayArtboardId}
            onClick={handleBack}
            data-testid="player-back-btn"
            className="h-8 px-2.5 rounded-[8px] border border-[#2a2a2e] hover:bg-[#1f1f23] disabled:opacity-40 text-[12px] cursor-pointer whitespace-nowrap"
          >
            ← Back
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="h-8 px-2.5 rounded-[8px] border border-[#2a2a2e] hover:bg-[#1f1f23] text-[12px] cursor-pointer whitespace-nowrap"
          >
            Restart
          </button>
          <button
            type="button"
            data-testid="player-record-heatmap-btn"
            onClick={() => {
              setRecordHeatmap((v) => !v);
              setShowHeatmap(true);
            }}
            aria-pressed={recordHeatmap}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] cursor-pointer hidden md:inline-flex items-center gap-1.5 whitespace-nowrap ${
              recordHeatmap
                ? 'border-[#dc2626] bg-[#dc2626]/20 text-[#fca5a5]'
                : 'border-[#2a2a2e] opacity-80 hover:opacity-100'
            }`}
          >
            <span>{recordHeatmap ? `Recording (${clickLog.length})` : 'Click-Test'}</span>
          </button>
          {clickLog.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              className="h-8 px-2.5 rounded-[8px] border border-[#2a2a2e] text-[11.5px] font-mono cursor-pointer hidden md:inline-flex items-center whitespace-nowrap"
            >
              Heatmap {showHeatmap ? 'On' : 'Off'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            aria-pressed={showHotspots}
            className={`h-8 px-3 rounded-[6px] border text-[12px] cursor-pointer hidden sm:inline-flex items-center whitespace-nowrap transition-colors ${
              showHotspots
                ? 'border-[#ffffff] bg-[#ffffff] text-[#000000] font-medium'
                : 'border-[#2a2a2e] opacity-75'
            }`}
          >
            Hotspots {showHotspots ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            data-testid="player-comments-toggle"
            onClick={() => setShowComments((v) => !v)}
            aria-pressed={showComments}
            className={`h-8 px-3 rounded-[6px] border text-[12px] cursor-pointer inline-flex items-center whitespace-nowrap tabular-nums transition-colors ${
              showComments
                ? 'border-[#ffffff] bg-[#ffffff] text-[#000000] font-medium'
                : 'border-[#2a2a2e] opacity-80 hover:opacity-100'
            }`}
          >
            Comments: {showComments ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => {
              setCommentPinMode((v) => !v);
              setPendingPin(null);
            }}
            data-testid="player-comment-mode-btn"
            aria-pressed={commentPinMode}
            className={`h-8 px-2.5 rounded-[6px] border text-[12px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              commentPinMode
                ? 'border-[#ffffff] bg-[#ffffff] text-[#000000] font-semibold'
                : 'border-[#2a2a2e] hover:bg-[#1f1f23]'
            }`}
          >
            <IconComment size={13} />
            <span className="hidden sm:inline">Pin Comment</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            data-testid="player-close-btn"
            aria-label="Close prototype player"
            className="w-8 h-8 rounded-[6px] border border-[#2a2a2e] hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer shrink-0"
          >
            <IconClose size={15} />
          </button>
        </div>
      </header>

      {/* Live Prototype State Variables Strip */}
      {varEntries.length > 0 && (
        <div
          data-testid="player-variables-bar"
          className="shrink-0 border-b border-[#2a2a2e] bg-[#111113] px-4 py-1.5 flex items-center gap-3 overflow-x-auto text-[11px] font-mono"
        >
          <span className="uppercase opacity-55 shrink-0">State Variables:</span>
          {varEntries.map(([name, val]) => (
            <span
              key={name}
              data-testid={`player-var-${name}`}
              className="px-2 py-0.5 rounded bg-[#1b1b1f] border border-[#2a2a2e] whitespace-nowrap tabular-nums"
            >
              <span className="opacity-70">{name}</span>={' '}
              <strong className={val === true ? 'text-[#4ade80]' : 'text-[#ffffff]'}>
                {String(val)}
              </strong>
            </span>
          ))}
        </div>
      )}

      {/* Main Clickable Device Stage */}
      <div className="flex-1 overflow-auto flex flex-col items-center p-6 relative">
        <div
          key={`${currentArtboard.id}-${transitionKey}`}
          data-testid="player-active-screen"
          data-screen-id={currentArtboard.id}
          data-transition={lastTransition}
          data-scrollable={isScrollable ? 'true' : 'false'}
          style={{
            width: currentArtboard.width * scaleFactor,
            height: viewportHeight * scaleFactor,
          }}
          className={`relative shrink-0 my-auto frame-transition-${lastTransition}`}
        >
          <div
            ref={scrollViewportRef}
            data-testid="player-device-viewport"
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            onClick={handleSurfaceClick}
            style={{
              width: currentArtboard.width,
              height: viewportHeight,
              transform: Math.abs(scaleFactor - 1) < 0.001 ? undefined : `scale(${scaleFactor})`,
              transformOrigin: 'top left',
              backgroundColor: palette.surface,
            }}
            className={`relative rounded-[24px] shadow-[0_12px_32px_rgba(0,0,0,0.18)] border-4 border-[#2a2a2e] ${
              isScrollable ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'
            } ${commentPinMode ? 'cursor-crosshair' : ''} ${
              lastTransition === 'modal-sheet' || lastTransition === 'smart-morph'
                ? 'ring-2 ring-[#2563eb]/50'
                : ''
            }`}
          >
            <div
              className="relative"
              style={{
                width: currentArtboard.width,
                height: Math.max(viewportHeight, currentArtboard.height),
              }}
            >
              {currentArtboard.nodes
                .filter((n) => !n.hidden)
                .map((node) => {
                  const hasEdge = wiredNodeIds.has(node.id);
                  const hoverEdge = state.edges.some(
                    (e) =>
                      e.sourceArtboardId === currentArtboard.id &&
                      e.sourceNodeId === node.id &&
                      e.trigger === 'hover'
                  );
                  const isStickyTop = node.sticky === 'top';
                  const isStickyBottom = node.sticky === 'bottom';
                  const computedTop = isStickyTop
                    ? Math.max(node.y, scrollTop + node.y)
                    : isStickyBottom
                    ? Math.max(0, scrollTop + viewportHeight - node.height - 12)
                    : node.y;

                  return (
                    <div
                      key={node.id}
                      data-testid={`player-node-${node.id}`}
                      data-sticky={node.sticky || 'none'}
                      style={{
                        left: node.x,
                        top: computedTop,
                        width: node.width,
                        height: node.height,
                        zIndex: isStickyTop || isStickyBottom ? 25 : 10,
                        transition:
                          smartMorphLabels.has(node.id)
                            ? 'all 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                            : undefined,
                      }}
                      className="absolute"
                    >
                      <FrameNodeRenderer
                        node={node}
                        tokens={state.tokens}
                        interactive={!commentPinMode}
                        hasEdge={hasEdge}
                        showHotspot={showHotspots && !commentPinMode}
                        runtimeVars={runtimeVars}
                        onInputVarChange={(varKey, value) =>
                          setRuntimeVars((prev) => ({ ...prev, [varKey]: value }))
                        }
                        onInteractiveClick={() => {
                          if (recordHeatmap) {
                            setClickLog((prev) => [
                              ...prev,
                              {
                                artboardId: currentArtboard.id,
                                xPct: Math.round(((node.x + node.width / 2) / currentArtboard.width) * 100),
                                yPct: Math.round(((node.y + node.height / 2) / currentArtboard.height) * 100),
                                hitHotspot: true,
                              },
                            ]);
                          }
                          triggerNodeInteraction(currentArtboard.id, node.id, 'click');
                        }}
                        onInteractiveHover={
                          hoverEdge
                            ? () => triggerNodeInteraction(currentArtboard.id, node.id, 'hover')
                            : undefined
                        }
                      />
                    </div>
                  );
                })}

              {/* Click-Test Heatmap Dots */}
              {showHeatmap &&
                activeClicks.map((pt, idx) => (
                  <div
                    key={`${pt.xPct}-${pt.yPct}-${idx}`}
                    style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full pointer-events-none z-25 ${
                      pt.hitHotspot
                        ? 'bg-[#16a34a]/35 border border-[#16a34a]'
                        : 'bg-[#dc2626]/35 border border-[#dc2626]'
                    }`}
                  />
                ))}

              {/* Review Comments (Hidden by default in clean Play Mode unless toggled On or Pinning) */}
              {(showComments || commentPinMode) &&
                screenComments.map((comment, idx) => (
                  <div
                    key={comment.id}
                    data-testid={`player-comment-pin-${comment.id}`}
                    style={{ left: `${comment.xPct}%`, top: `${comment.yPct}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 group z-30"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="w-6 h-6 rounded-full bg-[#2563eb] text-[#ffffff] border-2 border-[#ffffff] font-mono text-[11px] font-bold flex items-center justify-center shadow">
                      {idx + 1}
                    </div>
                    <div className="hidden group-hover:block absolute left-7 top-0 w-56 rounded-[8px] bg-[#141416] text-[#ffffff] border border-[#2a2a2e] p-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.06)] text-[11.5px]">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold">{comment.author}</span>
                        <button
                          type="button"
                          onClick={() => onResolveComment(comment.id)}
                          className="font-mono text-[11px] underline opacity-75 hover:opacity-100 cursor-pointer"
                        >
                          Resolve
                        </button>
                      </div>
                      <p className="opacity-85 leading-snug">{comment.text}</p>
                    </div>
                  </div>
                ))}
            </div>

            {/* Modal Sheet / Overlay Screen */}
            {overlayArtboard && (
              <div
                data-testid="player-overlay-sheet"
                onClick={(e) => {
                  e.stopPropagation();
                  setOverlayArtboardId(null);
                }}
                className="sticky bottom-0 inset-0 h-full z-35 bg-[#000000]/55 flex items-end justify-center p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{ backgroundColor: palette.surface, color: palette.textPrimary }}
                  className="w-full max-h-[82%] rounded-[10px] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)] p-4 overflow-y-auto space-y-3 frame-transition-modal-sheet"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--velum-border)]">
                    <span className="text-[13px] font-semibold">{overlayArtboard.name}</span>
                    <button
                      type="button"
                      onClick={() => setOverlayArtboardId(null)}
                      className="font-mono text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      Close ✕
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {overlayArtboard.nodes
                      .filter((n) => !n.hidden)
                      .map((oNode) => {
                        const oHasEdge = state.edges.some(
                          (e) =>
                            e.sourceArtboardId === overlayArtboard.id &&
                            e.sourceNodeId === oNode.id
                        );
                        return (
                          <div key={oNode.id} style={{ height: Math.min(140, oNode.height) }}>
                            <FrameNodeRenderer
                              node={oNode}
                              tokens={state.tokens}
                              interactive
                              hasEdge={oHasEdge}
                              showHotspot={showHotspots}
                              runtimeVars={runtimeVars}
                              onInputVarChange={(varKey, value) =>
                                setRuntimeVars((prev) => ({ ...prev, [varKey]: value }))
                              }
                              onInteractiveClick={() =>
                                triggerNodeInteraction(overlayArtboard.id, oNode.id, 'click')
                              }
                            />
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* Pending Comment Composer */}
            {pendingPin && (
              <form
                onSubmit={handleSubmitComment}
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: `${Math.min(62, Math.max(8, pendingPin.xPct))}%`,
                  top: `${Math.min(72, Math.max(10, pendingPin.yPct))}%`,
                }}
                className="absolute z-40 w-60 rounded-[10px] bg-[#141416] text-[#ffffff] border border-[#2a2a2e] p-3 shadow-[var(--shadow-l3)] space-y-2"
              >
                <div className="font-mono text-[11px] uppercase opacity-65">
                  Pin Review Comment
                </div>
                <input
                  type="text"
                  autoFocus
                  data-testid="player-comment-input"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Leave feedback on this screen…"
                  className="w-full rounded-[8px] border border-[#2a2a2e] bg-[#1b1b1f] px-2.5 py-1.5 text-[12px] text-[#ffffff]"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPendingPin(null)}
                    className="px-2 py-1 text-[11px] opacity-70 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-testid="player-comment-submit"
                    className="px-3 py-1 rounded-[6px] bg-[#ffffff] text-[#000000] text-[11px] font-medium cursor-pointer hover:opacity-90"
                  >
                    Post
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Hint Bar */}
      <footer className="h-10 shrink-0 border-t border-[#2a2a2e] bg-[#141416] px-4 flex items-center justify-between text-[11.5px] font-mono opacity-75">
        <span>
          {commentPinMode
            ? 'Click anywhere on the device screen to pin a reviewer note'
            : `Click blue-outlined hotspots to navigate · Press R to restart (${wiredNodeIds.size} targets)`}
        </span>
        <span className="tabular-nums">
          {screenComments.length} open comment{screenComments.length === 1 ? '' : 's'}
        </span>
      </footer>
    </div>
  );
}
