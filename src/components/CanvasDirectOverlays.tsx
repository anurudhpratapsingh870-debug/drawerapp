import React, { useState, useRef, useEffect } from 'react';
import { ExcalidrawElement, Point } from '../types/excalidraw';
import { getNormalizedBounds } from '../utils/excalidrawEngine';
import {
  SpawnDirection,
  computeUniformSpacingLayout,
  OffCanvasCompassState,
  ClassifiedClipboard,
  SmartPasteMode,
} from '../utils/canvasFlowEngine';
import { IconClose, IconPlus } from './icons/VelumIcons';

export interface RadialMenuState {
  screenX: number;
  screenY: number;
  elementId: string;
}

export interface MicroNudgeState {
  id: string;
  message: string;
  shortcut?: string;
}

interface CanvasDirectOverlaysProps {
  selectedElements: ExcalidrawElement[];
  allVisibleElements?: ExcalidrawElement[];
  allVisibleCount: number;
  scrollX: number;
  scrollY: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
  isInteracting: boolean;
  isEditingText: boolean;
  isPresenting: boolean;
  viewModeEnabled: boolean;
  formatPainterArmed: boolean;
  formatPainterContinuous?: boolean;
  onToggleFormatPainterContinuous?: () => void;
  onCancelFormatPainter: () => void;
  // Pillar 1: 4-way directional spawn
  onDirectionalSpawn: (sourceId: string, direction: SpawnDirection) => void;
  // Pillar 2: Corner radius live drag & commit
  onCornerRadiusLive: (elementId: string, radius: number) => void;
  onCornerRadiusCommit: (elementId: string, radius: number) => void;
  // Pillar 2: Uniform spacing live drag & commit
  onUniformSpacingLive: (
    orderedIds: string[],
    axis: 'horizontal' | 'vertical',
    gapPx: number
  ) => void;
  onUniformSpacingCommit: (
    orderedIds: string[],
    axis: 'horizontal' | 'vertical',
    gapPx: number
  ) => void;
  // Pillar 2: Inline Table edge +Row / +Col
  onTableEdgeAction: (action: 'addRow' | 'addCol') => void;
  // Pillar 3: Off-Canvas Compass
  compass: OffCanvasCompassState | null;
  onCompassReturn: (targetScrollX: number, targetScrollY: number) => void;
  // Pillar 5: Smart Paste Intent Banner
  smartPaste: ClassifiedClipboard | null;
  onApplySmartPaste: (mode: SmartPasteMode) => void;
  onDismissSmartPaste: () => void;
  // Pillar 6: Ghost Starter Cards on Blank Canvas
  showGhostStarters: boolean;
  onPickGhostStarter: (kind: 'flowchart' | 'mindmap' | 'brainstorm' | 'blank') => void;
  // Pillar 6: One-time Contextual Micro-Nudge
  activeNudge: MicroNudgeState | null;
  onDismissNudge: (id: string) => void;
  // Pillar 7: Long-Press / Alt+Right-Click Radial Quick Menu
  radialMenu: RadialMenuState | null;
  onCloseRadialMenu: () => void;
  onRadialAction: (
    action: 'branch' | 'color' | 'formatCopy' | 'duplicate' | 'untangle' | 'delete',
    elementId: string
  ) => void;
  splitCandidateActive?: boolean;
  onVoteElement?: (elementId: string, delta: number) => void;
  votingBlindMode?: boolean;
  myVotesByElement?: Record<string, number>;
  onFollowElementLink?: (link: NonNullable<ExcalidrawElement['linkTarget']>) => void;
}

export function CanvasDirectOverlays({
  selectedElements,
  allVisibleElements = [],
  allVisibleCount,
  scrollX,
  scrollY,
  zoom,
  viewportWidth,
  viewportHeight,
  isInteracting,
  isEditingText,
  isPresenting,
  viewModeEnabled,
  formatPainterArmed,
  formatPainterContinuous = false,
  onToggleFormatPainterContinuous,
  onCancelFormatPainter,
  onDirectionalSpawn,
  onCornerRadiusLive,
  onCornerRadiusCommit,
  onUniformSpacingLive,
  onUniformSpacingCommit,
  onTableEdgeAction,
  compass,
  onCompassReturn,
  smartPaste,
  onApplySmartPaste,
  onDismissSmartPaste,
  showGhostStarters,
  onPickGhostStarter,
  activeNudge,
  onDismissNudge,
  radialMenu,
  onCloseRadialMenu,
  onRadialAction,
  splitCandidateActive = false,
  onVoteElement,
  votingBlindMode = false,
  myVotesByElement,
  onFollowElementLink,
}: CanvasDirectOverlaysProps) {
  const [activeRadiusDrag, setActiveRadiusDrag] = useState<{
    elementId: string;
    radius: number;
  } | null>(null);
  const [activeSpacingDrag, setActiveSpacingDrag] = useState<{
    axis: 'horizontal' | 'vertical';
    orderedIds: string[];
    startClient: number;
    startGap: number;
    currentGap: number;
  } | null>(null);
  const radiusOriginRef = useRef<{
    elementId: string;
    minX: number;
    minY: number;
    maxR: number;
  } | null>(null);

  useEffect(() => {
    if (!radialMenu && !smartPaste && !formatPainterArmed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (radialMenu) {
        e.preventDefault();
        onCloseRadialMenu();
      } else if (smartPaste) {
        e.preventDefault();
        onDismissSmartPaste();
      } else if (formatPainterArmed) {
        e.preventDefault();
        onCancelFormatPainter();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    radialMenu,
    smartPaste,
    formatPainterArmed,
    onCloseRadialMenu,
    onDismissSmartPaste,
    onCancelFormatPainter,
  ]);

  const worldToScreen = (pt: Point) => ({
    x: pt.x * zoom + scrollX,
    y: pt.y * zoom + scrollY,
  });

  const single = selectedElements.length === 1 ? selectedElements[0] : null;
  const canShowDirectHandles =
    !isInteracting &&
    !isEditingText &&
    !isPresenting &&
    !viewModeEnabled &&
    zoom >= 0.3;

  // Pillar 1: Directional "+" handles for single non-connector, non-frame, non-table, non-text, non-image unlocked shape
  const showSpawnHandles =
    canShowDirectHandles &&
    single &&
    !single.locked &&
    single.type !== 'arrow' &&
    single.type !== 'line' &&
    single.type !== 'frame' &&
    single.type !== 'table' &&
    single.type !== 'freedraw' &&
    single.type !== 'text' &&
    single.type !== 'image';

  const singleBounds = single ? getNormalizedBounds(single) : null;
  const singleScreen = singleBounds
    ? {
        left: singleBounds.minX * zoom + scrollX,
        top: singleBounds.minY * zoom + scrollY,
        right: singleBounds.maxX * zoom + scrollX,
        bottom: singleBounds.maxY * zoom + scrollY,
        cx: singleBounds.centerX * zoom + scrollX,
        cy: singleBounds.centerY * zoom + scrollY,
        w: singleBounds.width * zoom,
        h: singleBounds.height * zoom,
      }
    : null;

  const rotateScreenOffset = (x: number, y: number, cx: number, cy: number, angleRad: number) => {
    if (!angleRad) return { x, y };
    const dx = x - cx;
    const dy = y - cy;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
    };
  };

  // Pillar 2: Corner radius handle for single rectangle (not sticky notes or interactive widgets)
  const isInteractiveWidgetVariant =
    single?.shapeVariant === 'timeline-roadmap' ||
    single?.shapeVariant === 'live-poll' ||
    single?.shapeVariant === 'project-tracker' ||
    single?.shapeVariant === 'code-block' ||
    single?.shapeVariant === 'matrix-2x2' ||
    single?.shapeVariant === 'swimlane' ||
    single?.shapeVariant === 'washi-tape' ||
    single?.shapeVariant === 'kanban-column';
  const showCornerRadiusHandle =
    canShowDirectHandles &&
    single &&
    !single.locked &&
    single.type === 'rectangle' &&
    !isInteractiveWidgetVariant &&
    singleScreen &&
    singleScreen.w >= 84 &&
    singleScreen.h >= 56;

  // Pillar 2: Inline Table +Row / +Col ghost strips (only when clear of sibling tables, quickbar, & bottom bar)
  const baseTableStripOk =
    canShowDirectHandles &&
    single &&
    !single.locked &&
    single.type === 'table' &&
    singleScreen &&
    singleScreen.w >= 110;

  const overlapsSibling = (minX: number, minY: number, maxX: number, maxY: number) => {
    for (const el of allVisibleElements) {
      if (
        el.isDeleted ||
        el.isHidden ||
        el.id === single?.id ||
        el.type === 'arrow' ||
        el.type === 'line' ||
        el.type === 'frame' ||
        el.shapeVariant === 'vpc-boundary' ||
        el.shapeVariant === 'swimlane'
      ) {
        continue;
      }
      const b = getNormalizedBounds(el);
      const sl = b.minX * zoom + scrollX;
      const st = b.minY * zoom + scrollY;
      const sr = b.maxX * zoom + scrollX;
      const sb = b.maxY * zoom + scrollY;
      if (minX < sr + 6 && maxX > sl - 6 && minY < sb + 6 && maxY > st - 6) {
        return true;
      }
    }
    return false;
  };

  // SelectionQuickBar sits below when top < 110; bottom dock sits near viewportHeight - 64
  const showTableAddRow =
    Boolean(baseTableStripOk) &&
    Boolean(singleScreen) &&
    singleScreen!.top >= 110 &&
    singleScreen!.bottom + 36 <= viewportHeight - 64 &&
    !overlapsSibling(
      singleScreen!.left,
      singleScreen!.bottom + 8,
      singleScreen!.right,
      singleScreen!.bottom + 32
    );

  const showTableAddCol =
    Boolean(baseTableStripOk) &&
    Boolean(singleScreen) &&
    single!.shapeVariant !== 'erd-table' &&
    singleScreen!.right + 38 <= viewportWidth - 20 &&
    !overlapsSibling(
      singleScreen!.right + 8,
      singleScreen!.top,
      singleScreen!.right + 36,
      singleScreen!.bottom
    );

  // Pillar 2: Uniform Spacing Bars for 3+ selected unlocked non-grouped shapes
  const firstGroupId = selectedElements[0]?.groupIds?.[0];
  const allSameGroup =
    Boolean(firstGroupId) &&
    selectedElements.every((el) => el.groupIds?.includes(firstGroupId!));
  const allFreedraw = selectedElements.every((el) => el.type === 'freedraw');
  const spacingLayout =
    canShowDirectHandles && selectedElements.length >= 3 && !allSameGroup && !allFreedraw
      ? computeUniformSpacingLayout(selectedElements)
      : null;

  const handleRadiusPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!single || !singleBounds) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const maxR = Math.max(0, Math.min(48, Math.floor(Math.min(singleBounds.width, singleBounds.height) / 2)));
    radiusOriginRef.current = {
      elementId: single.id,
      minX: singleBounds.minX,
      minY: singleBounds.minY,
      maxR,
    };
    setActiveRadiusDrag({ elementId: single.id, radius: single.borderRadius ?? 8 });
  };

  const handleRadiusPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const info = radiusOriginRef.current;
    if (!info) return;
    e.stopPropagation();
    const wx = (e.clientX - scrollX) / zoom;
    const wy = (e.clientY - scrollY) / zoom;
    const dx = Math.max(0, wx - info.minX);
    const dy = Math.max(0, wy - info.minY);
    const nextR = Math.max(0, Math.min(info.maxR, Math.round((dx + dy) / 2 - 4)));
    setActiveRadiusDrag({ elementId: info.elementId, radius: nextR });
    onCornerRadiusLive(info.elementId, nextR);
  };

  const handleRadiusPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const info = radiusOriginRef.current;
    if (!info) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalR = activeRadiusDrag?.radius ?? (single?.borderRadius ?? 8);
    radiusOriginRef.current = null;
    setActiveRadiusDrag(null);
    onCornerRadiusCommit(info.elementId, finalR);
  };

  const handleSpacingPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    orderedIds: string[],
    axis: 'horizontal' | 'vertical',
    initialGap: number
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveSpacingDrag({
      axis,
      orderedIds,
      startClient: axis === 'horizontal' ? e.clientX : e.clientY,
      startGap: Math.max(0, initialGap),
      currentGap: Math.max(0, initialGap),
    });
  };

  const handleSpacingPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!activeSpacingDrag) return;
    e.stopPropagation();
    const curClient = activeSpacingDrag.axis === 'horizontal' ? e.clientX : e.clientY;
    const deltaWorld = (curClient - activeSpacingDrag.startClient) / zoom;
    const nextGap = Math.max(0, Math.min(320, Math.round(activeSpacingDrag.startGap + deltaWorld)));
    setActiveSpacingDrag((prev) => (prev ? { ...prev, currentGap: nextGap } : null));
    onUniformSpacingLive(activeSpacingDrag.orderedIds, activeSpacingDrag.axis, nextGap);
  };

  const handleSpacingPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!activeSpacingDrag) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const snap = activeSpacingDrag;
    setActiveSpacingDrag(null);
    onUniformSpacingCommit(snap.orderedIds, snap.axis, snap.currentGap);
  };

  // Clamp radial menu inside viewport
  const radialClamped = radialMenu
    ? {
        x: Math.max(108, Math.min(viewportWidth - 108, radialMenu.screenX)),
        y: Math.max(118, Math.min(viewportHeight - 122, radialMenu.screenY)),
        elementId: radialMenu.elementId,
      }
    : null;

  const radialItems: Array<{
    id: 'branch' | 'color' | 'formatCopy' | 'duplicate' | 'untangle' | 'delete';
    label: string;
    angleDeg: number;
    danger?: boolean;
  }> = [
    { id: 'branch', label: 'Branch', angleDeg: -90 },
    { id: 'color', label: 'Color', angleDeg: -30 },
    { id: 'formatCopy', label: 'Copy style', angleDeg: 30 },
    { id: 'duplicate', label: 'Duplicate', angleDeg: 90 },
    { id: 'untangle', label: 'Untangle', angleDeg: 150 },
    { id: 'delete', label: 'Delete', angleDeg: 210, danger: true },
  ];

  const topBannerOffset = 'top-3';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {/* PILLAR 1: 4-Way Zero-Tool-Switch Directional "+" Spawn Handles */}
      {showSpawnHandles && single && singleScreen && (
        <>
          {(
            [
              { dir: 'top' as SpawnDirection, x: singleScreen.cx, y: singleScreen.top - 24, label: 'Spawn connected node above' },
              { dir: 'right' as SpawnDirection, x: singleScreen.right + 24, y: singleScreen.cy, label: 'Spawn connected node right' },
              { dir: 'bottom' as SpawnDirection, x: singleScreen.cx, y: singleScreen.bottom + 24, label: 'Spawn connected node below' },
              { dir: 'left' as SpawnDirection, x: singleScreen.left - 24, y: singleScreen.cy, label: 'Spawn connected node left' },
            ] as const
          ).map((rawHandle) => {
            const pt = rotateScreenOffset(
              rawHandle.x,
              rawHandle.y,
              singleScreen.cx,
              singleScreen.cy,
              single.angle || 0
            );
            const handle = { ...rawHandle, x: pt.x, y: pt.y };
            if (
              handle.x < 16 ||
              handle.x > viewportWidth - 16 ||
              handle.y < 60 ||
              handle.y > viewportHeight - 60
            ) {
              return null;
            }
            return (
              <button
                key={handle.dir}
                type="button"
                data-testid={`spawn-handle-${handle.dir}`}
                aria-label={handle.label}
                title={`Click to branch ${handle.dir}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onDirectionalSpawn(single.id, handle.dir);
                }}
                style={{ left: `${handle.x}px`, top: `${handle.y}px` }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full border border-[var(--velum-accent)]/45 bg-[var(--velum-surface)]/92 text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] hover:scale-110 hover:border-[var(--velum-accent)] shadow-sm backdrop-blur-md flex items-center justify-center transition-all duration-150 cursor-pointer"
              >
                <IconPlus size={12} />
              </button>
            );
          })}
        </>
      )}

      {/* Direct Floating "+1 Vote" chip on selected sticky / card */}
      {canShowDirectHandles &&
        single &&
        !single.locked &&
        onVoteElement &&
        singleScreen &&
        (single.type === 'sticky' || single.type === 'rectangle') &&
        singleScreen.right > 32 &&
        singleScreen.right < viewportWidth - 16 &&
        singleScreen.bottom > 70 &&
        singleScreen.bottom < viewportHeight - 50 && (() => {
          const myVoteCount = myVotesByElement?.[single.id] ?? 0;
          const visibleVotes = votingBlindMode ? myVoteCount : (single.voteDots?.length ?? single.votes ?? 0);
          const chipLabel = votingBlindMode
            ? myVoteCount > 0
              ? `My vote: ${myVoteCount} 🔒`
              : '+1 Vote'
            : visibleVotes > 0
            ? `+1 Vote · ${visibleVotes}`
            : '+1 Vote';
          return (
            <button
              type="button"
              data-testid="canvas-direct-vote-chip"
              aria-label={votingBlindMode ? `Cast private dot vote (${myVoteCount})` : `Add dot vote (${visibleVotes})`}
              title={votingBlindMode ? 'Cast private dot vote (Blind Mode active)' : 'Click to +1 vote on this card'}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onVoteElement(single.id, 1);
              }}
              style={{ left: `${singleScreen.right - 6}px`, top: `${singleScreen.bottom + 8}px` }}
              className="pointer-events-auto absolute -translate-x-full px-2 py-0.5 rounded-[8px] velum-menu-surface border border-[var(--velum-accent)]/40 text-[11px] font-mono-tabular font-semibold text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] transition-colors cursor-pointer"
            >
              {chipLabel}
            </button>
          );
        })()}

      {/* Clickable Card-to-Page / Card-to-Bookmark Portal Badges */}
      {!isInteracting &&
        !isEditingText &&
        !isPresenting &&
        zoom >= 0.35 &&
        onFollowElementLink &&
        allVisibleElements
          .filter((el) => Boolean(el.linkTarget))
          .slice(0, 12)
          .map((el) => {
            if (!el.linkTarget) return null;
            const b = getNormalizedBounds(el);
            const sx = b.maxX * zoom + scrollX;
            const sy = b.minY * zoom + scrollY;
            if (sx < 24 || sx > viewportWidth - 24 || sy < 60 || sy > viewportHeight - 40) {
              return null;
            }
            return (
              <button
                key={`link_badge_${el.id}`}
                type="button"
                data-testid={`element-link-badge-${el.id}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onFollowElementLink(el.linkTarget!);
                }}
                title={`Jump to ${el.linkTarget.label}`}
                style={{ left: `${sx}px`, top: `${sy - 8}px` }}
                className="pointer-events-auto absolute -translate-x-full -translate-y-full h-6 px-2 rounded-[8px] velum-menu-surface border border-[var(--velum-accent)]/40 text-[10.5px] font-semibold text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>↗</span>
                <span className="max-w-[110px] truncate">{el.linkTarget.label}</span>
              </button>
            );
          })}

      {/* Clickable External URL Link Badges (Excalidraw+ Shape Links) */}
      {!isInteracting &&
        !isEditingText &&
        !isPresenting &&
        zoom >= 0.35 &&
        allVisibleElements
          .filter(
            (el) =>
              Boolean(el.docsUrl) &&
              el.shapeVariant !== 'web-embed' &&
              /^https?:\/\//i.test(el.docsUrl || '')
          )
          .slice(0, 12)
          .map((el) => {
            const b = getNormalizedBounds(el);
            const sx = b.maxX * zoom + scrollX;
            const sy = b.minY * zoom + scrollY;
            if (sx < 24 || sx > viewportWidth - 24 || sy < 60 || sy > viewportHeight - 40) {
              return null;
            }
            let host = el.docsUrl || '';
            try {
              host = new URL(el.docsUrl!).hostname.replace(/^www\./i, '');
            } catch {
              // keep raw
            }
            return (
              <a
                key={`ext_link_badge_${el.id}`}
                href={el.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`element-external-link-${el.id}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                title={`Open ${el.docsUrl}`}
                style={{ left: `${sx}px`, top: `${sy - 6}px` }}
                className="pointer-events-auto absolute -translate-x-full -translate-y-full h-5.5 px-2.5 rounded-[50px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] shadow-[0_4px_16px_rgba(0,0,0,0.06)] text-[10px] font-medium text-[#000000] dark:text-[#ffffff] hover:bg-[#000000] hover:text-[#ffffff] dark:hover:bg-[#ffffff] dark:hover:text-[#000000] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>↗</span>
                <span className="max-w-[116px] truncate">{host}</span>
              </a>
            );
          })}

      {/* Drop-to-Split Arrow Notice */}
      {splitCandidateActive && (
        <div
          data-testid="arrow-split-notice"
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 ${topBannerOffset} z-30 h-8 px-3 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-semibold flex items-center gap-1.5 shadow-md`}
        >
          <span>Release to splice card into arrow</span>
        </div>
      )}

      {/* PILLAR 2: Direct On-Canvas Corner Radius Handle */}
      {showCornerRadiusHandle && single && singleScreen && (
        (() => {
          const currentR =
            activeRadiusDrag?.elementId === single.id
              ? activeRadiusDrag.radius
              : single.borderRadius ?? (single.type === 'sticky' ? 6 : 8);
          const insetPx = Math.max(12, Math.min(40, (currentR + 10) * zoom));
          const hx = singleScreen.left + insetPx;
          const hy = singleScreen.top + insetPx;
          return (
            <>
              <button
                type="button"
                data-testid="corner-radius-handle"
                aria-label={`Drag corner radius (${currentR}px)`}
                title={`Corner radius: ${currentR}px — drag diagonally`}
                onPointerDown={handleRadiusPointerDown}
                onPointerMove={handleRadiusPointerMove}
                onPointerUp={handleRadiusPointerUp}
                style={{ left: `${hx}px`, top: `${hy}px` }}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 transition-transform cursor-nwse-resize ${
                  activeRadiusDrag
                    ? 'bg-[var(--velum-accent)] border-white scale-125 shadow-md'
                    : 'bg-[var(--velum-surface)] border-[var(--velum-accent)] hover:scale-125 shadow-xs'
                }`}
              />
              {activeRadiusDrag && (
                <div
                  style={{ left: `${hx + 16}px`, top: `${hy - 18}px` }}
                  className="absolute px-2 py-0.5 rounded-[8px] velum-menu-surface text-[11px] font-mono-tabular font-semibold text-[var(--velum-accent)]"
                >
                  {activeRadiusDrag.radius}px
                </div>
              )}
            </>
          );
        })()
      )}

      {/* PILLAR 2: Live Equal-Spacing Bars (3+ selected shapes) */}
      {spacingLayout && (() => {
        const renderedBars: typeof spacingLayout.bars = [];
        const minScreenDist = 28;
        for (const bar of spacingLayout.bars) {
          // Skip overlapping stacked negative gaps unless dragging actively
          if (bar.gapPx < -8 && !activeSpacingDrag) continue;
          const pt = worldToScreen({ x: bar.x, y: bar.y });
          const collides = renderedBars.some((prev) => {
            const ppt = worldToScreen({ x: prev.x, y: prev.y });
            return Math.hypot(pt.x - ppt.x, pt.y - ppt.y) < minScreenDist;
          });
          if (!collides) renderedBars.push(bar);
        }
        return (
          <>
            {renderedBars.map((bar) => {
              const pt = worldToScreen({ x: bar.x, y: bar.y });
              const isHoriz = spacingLayout.axis === 'horizontal';
              const barLen = Math.max(22, Math.min(54, bar.length * zoom));
              const displayGap = activeSpacingDrag ? activeSpacingDrag.currentGap : bar.gapPx;
              return (
                <div
                  key={bar.index}
                  style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 group"
                >
                  <button
                    type="button"
                    data-testid={`spacing-bar-${bar.index}`}
                    aria-label={`Adjust uniform spacing (${displayGap}px)`}
                    title={`Drag to adjust spacing (${displayGap}px)`}
                    onPointerDown={(e) =>
                      handleSpacingPointerDown(e, spacingLayout.orderedIds, spacingLayout.axis, spacingLayout.averageGap)
                    }
                    onPointerMove={handleSpacingPointerMove}
                    onPointerUp={handleSpacingPointerUp}
                    style={
                      isHoriz
                        ? { width: '10px', height: `${barLen}px` }
                        : { width: `${barLen}px`, height: '10px' }
                    }
                    className={`rounded-full flex items-center justify-center transition-all ${
                      isHoriz ? 'cursor-ew-resize' : 'cursor-ns-resize'
                    }`}
                  >
                    <span
                      className={`rounded-full transition-colors ${
                        activeSpacingDrag
                          ? 'bg-[var(--velum-accent)]'
                          : 'bg-[var(--velum-accent)]/60 group-hover:bg-[var(--velum-accent)]'
                      }`}
                      style={
                        isHoriz
                          ? { width: '4px', height: '100%' }
                          : { width: '100%', height: '4px' }
                      }
                    />
                  </button>
                  <div
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -top-6 px-1.5 py-0.5 rounded-[6px] velum-menu-surface text-[10px] font-mono-tabular font-semibold text-[var(--velum-accent)] whitespace-nowrap transition-opacity ${
                      activeSpacingDrag ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {displayGap}px
                  </div>
                </div>
              );
            })}
          </>
        );
      })()}

      {/* PILLAR 2: Inline Table Edge "+ Row" & "+ Col" Ghost Strips */}
      {showTableAddRow && singleScreen && (
        <button
          type="button"
          data-testid="table-inline-add-row"
          aria-label="Add table row"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onTableEdgeAction('addRow');
          }}
          style={{
            left: `${singleScreen.left}px`,
            top: `${singleScreen.bottom + 8}px`,
            width: `${singleScreen.w}px`,
          }}
          className="pointer-events-auto absolute h-6 rounded-[8px] border border-dashed border-[var(--velum-accent)]/40 bg-[var(--velum-surface)]/80 hover:bg-[var(--velum-accent-soft)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] backdrop-blur-sm flex items-center justify-center gap-1 transition-all cursor-pointer"
        >
          <span>+ Row</span>
        </button>
      )}
      {showTableAddCol && singleScreen && (
        <button
          type="button"
          data-testid="table-inline-add-col"
          aria-label="Add table column"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onTableEdgeAction('addCol');
          }}
          style={{
            left: `${singleScreen.right + 8}px`,
            top: `${singleScreen.top}px`,
            height: `${singleScreen.h}px`,
          }}
          className="pointer-events-auto absolute w-7 rounded-[8px] border border-dashed border-[var(--velum-accent)]/40 bg-[var(--velum-surface)]/80 hover:bg-[var(--velum-accent-soft)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] backdrop-blur-sm flex items-center justify-center transition-all cursor-pointer"
        >
          <span className="leading-none">+</span>
        </button>
      )}

      {/* PILLAR 3: Off-Canvas Compass Pill ("Never Get Lost") */}
      {compass && !isPresenting && (
        <button
          type="button"
          data-testid="off-canvas-compass"
          aria-label={`Back to your board (${compass.elementCount} items)`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onCompassReturn(compass.targetScrollX, compass.targetScrollY);
          }}
          style={{ left: `${compass.screenX}px`, top: `${compass.screenY}px` }}
          className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 h-9 px-3.5 rounded-full velum-menu-surface border border-[var(--velum-accent)]/35 text-[12px] font-semibold text-[var(--velum-ink)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] flex items-center gap-2 transition-all hover:scale-[1.03] cursor-pointer whitespace-nowrap"
        >
          <svg
            className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0"
            style={{ transform: `rotate(${compass.angleDeg}deg)` }}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
          <span>Back to board</span>
          <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
            · {compass.elementCount}
          </span>
        </button>
      )}

      {/* PILLAR 4: Format Painter Active Banner */}
      {formatPainterArmed && !isPresenting && (
        <div
          data-testid="format-painter-banner"
          onPointerDown={(e) => e.stopPropagation()}
          className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${topBannerOffset} z-30 h-9 px-3 rounded-full velum-menu-surface border border-[var(--velum-accent)]/45 flex items-center gap-2 text-[12px] text-[var(--velum-ink)] max-w-[calc(100vw-1.5rem)]`}
        >
          <span className="w-2 h-2 rounded-full bg-[var(--velum-accent)] animate-pulse shrink-0" />
          <span className="font-medium truncate">Click any shape to stamp style</span>
          {onToggleFormatPainterContinuous && (
            <button
              type="button"
              data-testid="format-painter-mode-toggle"
              onClick={onToggleFormatPainterContinuous}
              title="Toggle Single vs Continuous format painting"
              className={`h-6 px-2 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer shrink-0 ${
                formatPainterContinuous
                  ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {formatPainterContinuous ? 'Multi-stamp' : 'Single'}
            </button>
          )}
          <button
            type="button"
            onClick={onCancelFormatPainter}
            className="h-6 px-2 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] text-[11px] font-semibold text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer shrink-0"
          >
            Done
          </button>
        </div>
      )}

      {/* PILLAR 5: Smart Paste Intent Banner ("Paste Anything" Magic) */}
      {smartPaste && !isPresenting && (
        <div
          data-testid="smart-paste-banner"
          onPointerDown={(e) => e.stopPropagation()}
          className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${topBannerOffset} z-30 max-w-[calc(100vw-1.5rem)] px-3 py-2 rounded-[16px] velum-menu-surface flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--velum-ink)]`}
        >
          <span className="font-semibold text-[var(--velum-ink)] mr-1">
            Paste {smartPaste.summary} as:
          </span>
          {smartPaste.kind === 'url' && (
            <button
              type="button"
              onClick={() => onApplySmartPaste('linkcard')}
              className="h-7 px-2.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold hover:opacity-95 transition-opacity cursor-pointer"
            >
              Link Card
            </button>
          )}
          {smartPaste.kind === 'table' && (
            <>
              <button
                type="button"
                data-testid="smart-paste-sticky-matrix-btn"
                onClick={() => onApplySmartPaste('stickyMatrix')}
                className="h-7 px-2.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                Sticky Matrix
              </button>
              <button
                type="button"
                data-testid="smart-paste-table-btn"
                onClick={() => onApplySmartPaste('table')}
                className="h-7 px-2.5 rounded-[8px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] font-semibold transition-colors cursor-pointer"
              >
                Editable Table
              </button>
            </>
          )}
          {smartPaste.kind === 'outline' && (
            <>
              <button
                type="button"
                data-testid="smart-paste-sticky-matrix-btn"
                onClick={() => onApplySmartPaste('stickyMatrix')}
                className="h-7 px-2.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                Sticky Matrix
              </button>
              <button
                type="button"
                onClick={() => onApplySmartPaste('flowchart')}
                className="h-7 px-2.5 rounded-[8px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] font-semibold transition-colors cursor-pointer"
              >
                Flowchart
              </button>
              <button
                type="button"
                onClick={() => onApplySmartPaste('mindmap')}
                className="h-7 px-2.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium transition-colors cursor-pointer"
              >
                Mindmap
              </button>
              <button
                type="button"
                onClick={() => onApplySmartPaste('checklist')}
                className="h-7 px-2.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-medium transition-colors cursor-pointer"
              >
                Checklist
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onApplySmartPaste('text')}
            className="h-7 px-2.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium transition-colors cursor-pointer"
          >
            Plain Text
          </button>
          <button
            type="button"
            aria-label="Dismiss smart paste"
            onClick={onDismissSmartPaste}
            className="w-6 h-6 ml-0.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
          >
            <IconClose size={14} />
          </button>
        </div>
      )}

      {/* PILLAR 6: Calm Ghost Starter Cards on Blank Canvas */}
      {showGhostStarters && allVisibleCount === 0 && !isPresenting && !viewModeEnabled && (
        <div
          data-testid="ghost-starter-cards"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(560px,calc(100vw-2rem))] rounded-[24px] velum-glass-surface p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--velum-ink)]">
                Start with a gentle structure
              </h2>
              <p className="text-[12.5px] text-[var(--velum-ink-muted)] mt-0.5">
                Pick a starter or double-click anywhere on the canvas to write freely.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onPickGhostStarter('blank')}
              aria-label="Dismiss starter cards"
              className="h-7 px-2.5 rounded-[8px] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
            >
              Blank canvas
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              {
                id: 'flowchart' as const,
                title: 'Flowchart',
                desc: '3 linked steps ready to branch',
                svg: (
                  <svg className="w-full h-12 text-[var(--velum-accent)]" viewBox="0 0 120 44" fill="none">
                    <rect x="4" y="13" width="28" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.08" />
                    <path d="M32 22h14m-3-3l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="46" y="13" width="28" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.08" />
                    <path d="M74 22h14m-3-3l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="88" y="13" width="28" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.08" />
                  </svg>
                ),
              },
              {
                id: 'mindmap' as const,
                title: 'Mindmap',
                desc: 'Central idea with radial branches',
                svg: (
                  <svg className="w-full h-12 text-[var(--velum-accent)]" viewBox="0 0 120 44" fill="none">
                    <rect x="8" y="14" width="34" height="16" rx="5" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.1" />
                    <path d="M42 22c14 0 16-12 30-12M42 22h30M42 22c14 0 16 12 30 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    <rect x="72" y="4" width="38" height="10" rx="3" stroke="currentColor" strokeWidth="1.4" />
                    <rect x="72" y="17" width="38" height="10" rx="3" stroke="currentColor" strokeWidth="1.4" />
                    <rect x="72" y="30" width="38" height="10" rx="3" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                ),
              },
              {
                id: 'brainstorm' as const,
                title: 'Sticky wall',
                desc: 'Clustered notes for quick ideas',
                svg: (
                  <svg className="w-full h-12 text-[var(--velum-brass)]" viewBox="0 0 120 44" fill="none">
                    <rect x="14" y="8" width="26" height="26" rx="3" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.12" />
                    <rect x="47" y="10" width="26" height="26" rx="3" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.12" />
                    <rect x="80" y="7" width="26" height="26" rx="3" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.12" />
                  </svg>
                ),
              },
            ].map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onPickGhostStarter(card.id)}
                className="text-left p-3 rounded-[13px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] bg-[var(--velum-surface)]/75 hover:bg-[var(--velum-accent-soft)]/45 transition-all cursor-pointer group"
              >
                <div className="mb-2 opacity-85 group-hover:opacity-100 transition-opacity">
                  {card.svg}
                </div>
                <div className="text-[13px] font-semibold text-[var(--velum-ink)]">{card.title}</div>
                <div className="text-[11.5px] text-[var(--velum-ink-muted)] mt-0.5 leading-snug">
                  {card.desc}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PILLAR 6: One-Time Contextual Micro-Nudge */}
      {activeNudge && !isPresenting && (
        <div
          data-testid="contextual-micro-nudge"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed bottom-16 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-2rem)] px-3.5 py-2 rounded-full velum-menu-surface flex items-center gap-2.5 text-[12px] text-[var(--velum-ink)]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)] shrink-0" />
          <span className="font-medium">{activeNudge.message}</span>
          {activeNudge.shortcut && (
            <kbd className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[10.5px] font-mono-tabular text-[var(--velum-ink-secondary)]">
              {activeNudge.shortcut}
            </kbd>
          )}
          <button
            type="button"
            aria-label="Dismiss tip"
            onClick={() => onDismissNudge(activeNudge.id)}
            className="w-5 h-5 rounded-full hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
          >
            <IconClose size={12} />
          </button>
        </div>
      )}

      {/* PILLAR 7: Long-Press / Alt+Right-Click Radial Quick Menu */}
      {radialClamped && (
        <div
          data-testid="radial-quick-menu"
          className="pointer-events-auto fixed inset-0 z-40"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) onCloseRadialMenu();
          }}
        >
          <div
            style={{ left: `${radialClamped.x}px`, top: `${radialClamped.y}px` }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            {/* Soft frosted ring center */}
            <button
              type="button"
              aria-label="Close radial quick menu"
              onClick={onCloseRadialMenu}
              className="w-10 h-10 rounded-full velum-menu-surface border border-[var(--velum-border-strong)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
            >
              <IconClose size={14} />
            </button>

            {radialItems.map((item) => {
              const rad = (item.angleDeg * Math.PI) / 180;
              const radiusPx = 74;
              const ox = Math.cos(rad) * radiusPx;
              const oy = Math.sin(rad) * radiusPx;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`radial-action-${item.id}`}
                  onClick={() => {
                    onRadialAction(item.id, radialClamped.elementId);
                    onCloseRadialMenu();
                  }}
                  style={{
                    left: `calc(50% + ${ox}px)`,
                    top: `calc(50% + ${oy}px)`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 h-8 px-3 rounded-full velum-menu-surface text-[11.5px] font-semibold whitespace-nowrap transition-transform hover:scale-105 cursor-pointer ${
                    item.danger
                      ? 'text-[var(--velum-danger)] hover:bg-[var(--velum-danger)] hover:text-white'
                      : 'text-[var(--velum-ink)] hover:text-[var(--velum-accent)] hover:border-[var(--velum-accent)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
