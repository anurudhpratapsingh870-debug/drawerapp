import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Group,
  Lock,
  Paintbrush,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  type DeckBrandKit,
  type DeckCanvasElement,
  type DeckSlide,
  type DeckSnapGuide,
  type DeckSpacingBadge,
  type DeckViewFormat,
  compileDeckImageFilter,
  computeDeckSnap,
  computeSpacingBadges,
  evaluateElementMotionAtTime,
  getImageMaskClipPath,
  getSlideBgCss,
  getSlideTransitionStyle,
  resolveLivePortalSummary,
} from '../../utils/deckEngine';
import { buildQrSvgString } from '../../utils/qrCodeSvg';
import { ensureDeckFontLoaded, getDeckFontCss } from '../../utils/deckFonts';
import { DECK_VECTOR_ICON_MAP } from './DeckVectorIcons';
import { DeckSlideStage } from './DeckSlideStage';

export interface DeckCanvasStageProps {
  slide: DeckSlide;
  slideNumber: number;
  totalSlides: number;
  allScenes: SceneDocument[];
  brandKit?: DeckBrandKit;
  viewFormat?: DeckViewFormat;
  canvasWidth?: number;
  canvasHeight?: number;
  scale: number;
  selectedIds: string[];
  editingTextId: string | null;
  previewTransitionKey?: number;
  motionPlayheadSec?: number | null; // non-null while timeline open/playing
  showGuides?: boolean;
  showBleed?: boolean;
  showPageNumbers?: boolean;
  showFooterBar?: boolean;
  interactiveMode?: boolean;
  presenterBuildStep?: number;
  hasCopiedStyle?: boolean;
  onSelectIds: (ids: string[]) => void;
  onStartEditText: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<DeckCanvasElement>) => void;
  onBatchUpdateElements?: (patches: Record<string, Partial<DeckCanvasElement>>) => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onDistributeSelected?: (axis: 'horizontal' | 'vertical') => void;
  onAltDragDuplicate?: (elId: string) => DeckCanvasElement | null;
  onCommitElementHistory?: () => void;
  onUpdateSlide: (patch: Partial<DeckSlide>) => void;
  onConvertLegacyToCanvas: () => void;
  onDropImageFile?: (file: File, x: number, y: number) => void;
  onNavigateSlide?: (slideNumber1Based: number) => void;
  onOpenPortalScene?: (sceneId: string) => void;
  onRequestPickPortal?: () => void;
  onVotePoll?: (optionId: string) => void;
  onSubmitWord?: (word: string) => void;
  onContextAction?: (action: 'duplicate' | 'copy-style' | 'paste-style' | 'forward' | 'backward' | 'lock' | 'delete', elId: string) => void;
}

const CHART_PALETTE = ['#181a1f', '#3b4be0', '#16a34a', '#b45309', '#be123c'];

function CanvasChartSvg({ chart }: { chart: NonNullable<DeckCanvasElement['chartData']> }) {
  const palette = chart.seriesColors && chart.seriesColors.length > 0 ? chart.seriesColors : CHART_PALETTE;
  const rows = chart.rows.slice(0, 8);
  const series = chart.seriesNames.slice(0, 4);
  const maxVal = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => Math.max(0, v))));
  const maxStack = Math.max(1, ...rows.map((r) => r.values.reduce((s, v) => s + Math.max(0, v), 0)));

  if (chart.chartType === 'pie') {
    const totals = rows.map((r) => Math.max(0, r.values[0] || 0));
    const sum = Math.max(1, totals.reduce((a, b) => a + b, 0));
    let acc = 0;
    const toXY = (pct: number) => [90 + 74 * Math.cos(2 * Math.PI * pct - Math.PI / 2), 90 + 74 * Math.sin(2 * Math.PI * pct - Math.PI / 2)];
    return (
      <div className="w-full h-full flex items-center justify-center gap-10 p-6">
        <svg viewBox="0 0 180 180" className="h-[85%] max-w-[46%] shrink-0">
          {rows.map((row, i) => {
            const val = Math.max(0, row.values[0] || 0);
            const startPct = acc;
            const slicePct = val / sum;
            acc += slicePct;
            const [x1, y1] = toXY(startPct);
            const [x2, y2] = toXY(acc);
            const large = slicePct > 0.5 ? 1 : 0;
            const d = `M 90 90 L ${x1} ${y1} A 74 74 0 ${large} 1 ${x2} ${y2} Z`;
            return (
              <path key={row.label} d={d} fill={palette[i % palette.length]} stroke="#ffffff" strokeWidth="2">
                <title>{`${row.label}: ${val.toLocaleString()} (${Math.round(slicePct * 100)}%)`}</title>
              </path>
            );
          })}
        </svg>
        <div className="space-y-2 min-w-0">
          {rows.map((row, i) => (
            <div key={row.label} className="flex items-center gap-2.5 text-[15px] text-[#181a1f]">
              <span className="w-3 h-3 rounded-[3px] shrink-0" style={{ backgroundColor: palette[i % CHART_PALETTE.length] }} />
              <span className="font-medium truncate">{row.label}</span>
              <span className="text-[#5d6370] tabular-nums ml-auto">{Math.round(((row.values[0] || 0) / sum) * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chart.chartType === 'area') {
    const w = 620; const h = 230; const padX = 36; const padY = 26;
    const plotW = w - padX * 2; const plotH = h - padY * 2;
    return (
      <div className="w-full h-full flex flex-col p-6 gap-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="flex-1 w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => <line key={t} x1={padX} x2={w - padX} y1={padY + plotH * t} y2={padY + plotH * t} stroke="#e5e7eb" strokeWidth="1" />)}
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, ri) => ({
              x: rows.length === 1 ? padX + plotW / 2 : padX + (ri / (rows.length - 1)) * plotW,
              y: padY + plotH - (Math.max(0, r.values[sIdx] ?? 0) / maxVal) * plotH,
              label: r.label,
              val: r.values[sIdx] ?? 0,
            }));
            const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const areaD = `${lineD} L ${pts[pts.length - 1]?.x ?? padX} ${padY + plotH} L ${pts[0]?.x ?? padX} ${padY + plotH} Z`;
            const col = palette[sIdx % CHART_PALETTE.length];
            return (
              <g key={sName}>
                <path d={areaD} fill={col} fillOpacity="0.18" />
                <path d={lineD} fill="none" stroke={col} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                {pts.map((p, pi) => (
                  <g key={pi}>
                    <circle cx={p.x} cy={p.y} r="4.5" fill={col}><title>{`${sName} · ${p.label}: ${p.val}`}</title></circle>
                    {sIdx === 0 && <text x={p.x} y={h - 4} textAnchor="middle" fontSize="13" fill="#5d6370">{p.label}</text>}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (chart.chartType === 'scatter') {
    const w = 620; const h = 230; const padX = 42; const padY = 26;
    const plotW = w - padX * 2; const plotH = h - padY * 2;
    return (
      <div className="w-full h-full flex flex-col p-6">
        <svg viewBox={`0 0 ${w} ${h}`} className="flex-1 w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line x1={padX} x2={w - padX} y1={padY + plotH * t} y2={padY + plotH * t} stroke="#e5e7eb" strokeWidth="1" />
              <line x1={padX + plotW * t} x2={padX + plotW * t} y1={padY} y2={padY + plotH} stroke="#f1f5f9" strokeWidth="1" />
            </g>
          ))}
          {series.map((sName, sIdx) =>
            rows.map((r, ri) => {
              const cx = padX + ((ri + 0.5) / Math.max(1, rows.length)) * plotW + (sIdx - (series.length - 1) / 2) * 14;
              const val = Math.max(0, r.values[sIdx] ?? 0);
              const cy = padY + plotH - (val / maxVal) * plotH;
              return (
                <circle key={`${sName}-${ri}`} cx={cx} cy={cy} r={8 + (val / maxVal) * 8} fill={palette[sIdx % CHART_PALETTE.length]} fillOpacity="0.8">
                  <title>{`${sName} · ${r.label}: ${val}`}</title>
                </circle>
              );
            })
          )}
          {rows.map((r, ri) => (
            <text key={r.label} x={padX + ((ri + 0.5) / Math.max(1, rows.length)) * plotW} y={h - 4} textAnchor="middle" fontSize="13" fill="#5d6370">{r.label}</text>
          ))}
        </svg>
      </div>
    );
  }

  if (chart.chartType === 'radar') {
    const cx = 120; const cy = 110; const maxR = 78;
    const count = Math.max(3, rows.length);
    const pt = (idx: number, ratio: number) => {
      const ang = (Math.PI * 2 * idx) / count - Math.PI / 2;
      return [cx + Math.cos(ang) * maxR * ratio, cy + Math.sin(ang) * maxR * ratio];
    };
    return (
      <div className="w-full h-full flex items-center justify-center p-4">
        <svg viewBox="0 0 240 220" className="h-full max-w-full">
          {[0.25, 0.5, 0.75, 1].map((lvl) => (
            <polygon key={lvl} points={Array.from({ length: count }, (_, i) => pt(i, lvl).join(',')).join(' ')} fill="none" stroke="#e2e8f0" strokeWidth="1" />
          ))}
          {rows.map((r, i) => {
            const [lx, ly] = pt(i, 1.18);
            const [ax, ay] = pt(i, 1);
            return (
              <g key={r.label}>
                <line x1={cx} y1={cy} x2={ax} y2={ay} stroke="#e2e8f0" strokeWidth="1" />
                <text x={lx} y={ly + 4} textAnchor="middle" fontSize="10" fill="#475569">{r.label}</text>
              </g>
            );
          })}
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, i) => pt(i, Math.max(0.05, Math.min(1, (r.values[sIdx] ?? 0) / maxVal))).join(',')).join(' ');
            const col = palette[sIdx % CHART_PALETTE.length];
            return <polygon key={sName} points={pts} fill={col} fillOpacity="0.22" stroke={col} strokeWidth="2"><title>{sName}</title></polygon>;
          })}
        </svg>
      </div>
    );
  }

  if (chart.chartType === 'waterfall') {
    const vals = rows.map((r) => r.values[0] ?? 0);
    let running = 0;
    const bars = vals.map((v, i) => {
      const start = i === 0 ? 0 : running;
      const end = start + v;
      running = end;
      return { label: rows[i].label, delta: v, start, end };
    });
    const peak = Math.max(1, ...bars.map((b) => Math.max(b.start, b.end, 0)));
    return (
      <div className="w-full h-full flex flex-col p-6 gap-2">
        <div className="flex-1 flex items-end gap-3 min-h-0">
          {bars.map((b, i) => {
            const botPct = (Math.min(b.start, b.end) / peak) * 85;
            const hPct = Math.max(6, (Math.abs(b.end - b.start) / peak) * 85);
            const col = i === 0 ? '#181a1f' : b.delta >= 0 ? '#15803d' : '#b91c1c';
            return (
              <div key={b.label} className="flex-1 h-full flex flex-col justify-end items-center relative">
                <span className="text-[11px] tabular-nums text-[#475569] mb-1">{b.delta >= 0 && i > 0 ? `+${b.delta}` : b.delta}</span>
                <div className="w-full max-w-[54px] rounded-[5px]" style={{ height: `${hPct}%`, marginBottom: `${botPct}%`, backgroundColor: col }} title={`${b.label}: ${b.delta} (total ${b.end})`} />
                <span className="text-[12px] text-[#434853] truncate max-w-full mt-1">{b.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (chart.chartType === 'donut') {
    const totals = rows.map((r) => Math.max(0, r.values[0] || 0));
    const sum = Math.max(1, totals.reduce((a, b) => a + b, 0));
    const radius = 64;
    const circ = 2 * Math.PI * radius;
    let offsetAcc = 0;
    return (
      <div className="w-full h-full flex items-center justify-center gap-10 p-6">
        <svg viewBox="0 0 180 180" className="h-[85%] max-w-[46%] shrink-0">
          {rows.map((row, i) => {
            const val = Math.max(0, row.values[0] || 0);
            const len = (val / sum) * circ;
            const dashOffset = -offsetAcc;
            offsetAcc += len;
            return <circle key={row.label} cx="90" cy="90" r={radius} fill="none" stroke={palette[i % CHART_PALETTE.length]} strokeWidth="22" strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={dashOffset} transform="rotate(-90 90 90)" />;
          })}
          <text x="90" y="88" textAnchor="middle" fontSize="24" fontWeight="600" fill="#181a1f">{sum.toLocaleString()}</text>
          <text x="90" y="109" textAnchor="middle" fontSize="13" fill="#6b7280">{chart.unit || 'total'}</text>
        </svg>
        <div className="space-y-2.5 min-w-0">
          {rows.map((row, i) => (
            <div key={row.label} className="flex items-center gap-3 text-[16px] text-[#181a1f]">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: palette[i % CHART_PALETTE.length] }} />
              <span className="font-medium truncate">{row.label}</span>
              <span className="text-[#5d6370] tabular-nums ml-auto">{(row.values[0] || 0).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chart.chartType === 'funnel') {
    const top = Math.max(1, rows[0]?.values[0] || 1);
    return (
      <div className="w-full h-full flex flex-col justify-center gap-3.5 p-7">
        {rows.map((row, i) => {
          const val = Math.max(0, row.values[0] || 0);
          return (
            <div key={row.label} className="space-y-1">
              <div className="flex items-center justify-between text-[15px] text-[#181a1f]">
                <span className="font-medium">{row.label}</span>
                <span className="tabular-nums text-[#5d6370]">{val.toLocaleString()} ({Math.round((val / top) * 100)}%)</span>
              </div>
              <div className="w-full flex justify-center">
                <div className="h-7 rounded-[6px]" style={{ width: `${Math.max(16, Math.round((val / top) * 100))}%`, backgroundColor: palette[i % CHART_PALETTE.length] }} />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (chart.chartType === 'line') {
    const w = 620; const h = 230; const padX = 36; const padY = 26;
    const plotW = w - padX * 2; const plotH = h - padY * 2;
    return (
      <div className="w-full h-full flex flex-col p-6 gap-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="flex-1 w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => <line key={t} x1={padX} x2={w - padX} y1={padY + plotH * t} y2={padY + plotH * t} stroke="#e5e7eb" strokeWidth="1" />)}
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, ri) => ({
              x: rows.length === 1 ? padX + plotW / 2 : padX + (ri / (rows.length - 1)) * plotW,
              y: padY + plotH - (Math.max(0, r.values[sIdx] ?? 0) / maxVal) * plotH,
              label: r.label,
            }));
            return (
              <g key={sName}>
                <path d={pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')} fill="none" stroke={palette[sIdx % CHART_PALETTE.length]} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                {pts.map((p, pi) => (
                  <g key={pi}>
                    <circle cx={p.x} cy={p.y} r="5" fill={palette[sIdx % CHART_PALETTE.length]} />
                    {sIdx === 0 && <text x={p.x} y={h - 4} textAnchor="middle" fontSize="13" fill="#5d6370">{p.label}</text>}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  const isStacked = chart.chartType === 'stacked_bar';
  const denom = isStacked ? maxStack : maxVal;

  return (
    <div className="w-full h-full flex flex-col p-6 gap-3">
      <div className="flex-1 flex items-end gap-5 pt-4 min-h-0">
        {rows.map((row) => (
          <div key={row.label} className="flex-1 h-full flex flex-col justify-end items-center gap-2">
            {isStacked ? (
              <div className="w-full max-w-[68px] flex-1 flex flex-col justify-end rounded-t-[6px] overflow-hidden">
                {series.map((sName, sIdx) => (
                  <div key={sName} style={{ height: `${(Math.max(0, row.values[sIdx] ?? 0) / denom) * 100}%`, backgroundColor: palette[sIdx % CHART_PALETTE.length] }} />
                ))}
              </div>
            ) : (
              <div className="w-full flex-1 flex items-end justify-center gap-1.5">
                {series.map((sName, sIdx) => {
                  const v = Math.max(0, row.values[sIdx] ?? 0);
                  return (
                    <div key={sName} className="flex-1 max-w-[40px] h-full flex flex-col justify-end items-center gap-1">
                      <span className="text-[12px] text-[#525866] tabular-nums">{v.toLocaleString()}</span>
                      <div className="w-full rounded-t-[6px]" style={{ height: `${Math.max(5, Math.round((v / denom) * 100)) * 0.85}%`, backgroundColor: palette[sIdx % CHART_PALETTE.length] }} />
                    </div>
                  );
                })}
              </div>
            )}
            <span className="text-[14px] font-medium text-[#434853] truncate max-w-full">{row.label}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-5 text-[14px] text-[#525866] shrink-0">
        {series.map((name, i) => (
          <span key={name} className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: palette[i % CHART_PALETTE.length] }} />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

function fontStack(font?: string): string {
  if (font) ensureDeckFontLoaded(font);
  return getDeckFontCss(font);
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface InteractionState {
  mode: 'move' | 'resize' | 'rotate' | 'marquee';
  elementId: string;
  handle?: HandleDir;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
  startFontSize?: number;
  startRot: number;
  centerX: number;
  centerY: number;
  multiOrigins?: { id: string; x: number; y: number }[];
}

export function DeckCanvasStage({
  slide,
  slideNumber,
  totalSlides,
  allScenes,
  brandKit,
  viewFormat = 'slides',
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT,
  scale,
  selectedIds,
  editingTextId,
  previewTransitionKey = 0,
  motionPlayheadSec = null,
  showGuides = false,
  showBleed = false,
  showPageNumbers = false,
  showFooterBar = false,
  interactiveMode = false,
  presenterBuildStep = 999,
  hasCopiedStyle = false,
  onSelectIds,
  onStartEditText,
  onUpdateElement,
  onBatchUpdateElements,
  onGroupSelected,
  onUngroupSelected,
  onDistributeSelected,
  onAltDragDuplicate,
  onCommitElementHistory,
  onUpdateSlide,
  onConvertLegacyToCanvas,
  onDropImageFile,
  onNavigateSlide,
  onOpenPortalScene,
  onRequestPickPortal,
  onVotePoll,
  onSubmitWord,
  onContextAction,
}: DeckCanvasStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [snapGuides, setSnapGuides] = useState<DeckSnapGuide[]>([]);
  const [spacingBadges, setSpacingBadges] = useState<DeckSpacingBadge[]>([]);
  const [dragState, setDragState] = useState<InteractionState | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; elId: string } | null>(null);
  const [isDragOverFile, setIsDragOverFile] = useState(false);

  const elements = useMemo(
    () => [...(slide.elements || [])].filter((el) => !el.hidden).sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)),
    [slide.elements]
  );

  const hasFreeElements = (slide.elements?.length || 0) > 0;
  const bgCss = slide.backgroundVisible === false ? 'transparent' : getSlideBgCss(slide);
  const sceneDuration = Math.max(1, slide.sceneDurationSec || 5);

  const transitionAnim = useMemo(() => {
    if (!previewTransitionKey && !interactiveMode) return {};
    return getSlideTransitionStyle(slide.transition || 'fade', slide.transitionDurationSec ?? 0.4, slide.transitionEase || 'out');
  }, [interactiveMode, previewTransitionKey, slide.transition, slide.transitionDurationSec, slide.transitionEase]);

  useEffect(() => {
    if (!contextMenu) return;
    const dismiss = () => setContextMenu(null);
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const dx = (e.clientX - dragState.startClientX) / Math.max(0.1, scale);
      const dy = (e.clientY - dragState.startClientY) / Math.max(0.1, scale);

      if (dragState.mode === 'marquee') {
        const mx = dx >= 0 ? dragState.startX : dragState.startX + dx;
        const my = dy >= 0 ? dragState.startY : dragState.startY + dy;
        setMarquee({ x: mx, y: my, w: Math.abs(dx), h: Math.abs(dy) });
        return;
      }

      if (dragState.mode === 'move') {
        const rawX = dragState.startX + dx;
        const rawY = dragState.startY + dy;
        const movingIds = new Set((dragState.multiOrigins || [{ id: dragState.elementId, x: dragState.startX, y: dragState.startY }]).map((m) => m.id));
        const others = elements.filter((el) => !movingIds.has(el.id));
        const snapped = e.altKey
          ? { x: Math.round(rawX), y: Math.round(rawY), guides: [] }
          : computeDeckSnap({ x: rawX, y: rawY, width: dragState.startW, height: dragState.startH }, others, 8, canvasWidth, canvasHeight);
        setSnapGuides(snapped.guides);
        setSpacingBadges(
          e.altKey ? [] : computeSpacingBadges({ x: snapped.x, y: snapped.y, width: dragState.startW, height: dragState.startH }, others)
        );
        const shiftX = snapped.x - dragState.startX;
        const shiftY = snapped.y - dragState.startY;
        if (dragState.multiOrigins && dragState.multiOrigins.length > 1 && onBatchUpdateElements) {
          const patches: Record<string, Partial<DeckCanvasElement>> = {};
          for (const m of dragState.multiOrigins) {
            patches[m.id] = { x: Math.round(m.x + shiftX), y: Math.round(m.y + shiftY) };
          }
          onBatchUpdateElements(patches);
        } else {
          onUpdateElement(dragState.elementId, { x: snapped.x, y: snapped.y });
        }
      } else if (dragState.mode === 'resize' && dragState.handle) {
        let nx = dragState.startX; let ny = dragState.startY;
        let nw = dragState.startW; let nh = dragState.startH;
        const h = dragState.handle;
        const isCorner = h.length === 2;
        if (h.includes('e')) nw = Math.max(28, dragState.startW + dx);
        if (h.includes('s')) nh = Math.max(20, dragState.startH + dy);
        if (h.includes('w')) { const nextW = Math.max(28, dragState.startW - dx); nx = dragState.startX + (dragState.startW - nextW); nw = nextW; }
        if (h.includes('n')) { const nextH = Math.max(20, dragState.startH - dy); ny = dragState.startY + (dragState.startH - nextH); nh = nextH; }
        if ((e.shiftKey || (dragState.startFontSize && isCorner)) && dragState.startH > 0) {
          const ratio = dragState.startW / dragState.startH;
          if (isCorner && dragState.startFontSize) {
            nh = Math.max(20, nw / ratio);
            if (h.includes('n')) ny = dragState.startY + (dragState.startH - nh);
          } else {
            nh = Math.max(20, nw / ratio);
          }
        }
        const fontPatch =
          isCorner && dragState.startFontSize && dragState.startW > 0
            ? { fontSize: Math.max(10, Math.min(320, Math.round(dragState.startFontSize * (nw / dragState.startW)))) }
            : {};
        onUpdateElement(dragState.elementId, { x: Math.round(nx), y: Math.round(ny), width: Math.round(nw), height: Math.round(nh), ...fontPatch });
      } else if (dragState.mode === 'rotate') {
        const angleRad = Math.atan2(e.clientY - dragState.centerY, e.clientX - dragState.centerX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        onUpdateElement(dragState.elementId, { rotation: deg });
      }
    };
    const onUp = () => {
      if (dragState.mode === 'marquee' && marquee && marquee.w > 6 && marquee.h > 6) {
        const hit = elements
          .filter((el) => el.x + el.width >= marquee.x && el.x <= marquee.x + marquee.w && el.y + el.height >= marquee.y && el.y <= marquee.y + marquee.h)
          .map((el) => el.id);
        onSelectIds(hit);
      }
      setMarquee(null);
      setSnapGuides([]);
      setSpacingBadges([]);
      setDragState(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [canvasHeight, canvasWidth, dragState, elements, marquee, onBatchUpdateElements, onSelectIds, onUpdateElement, scale]);

  const handleElementPointerDown = (e: React.PointerEvent, el: DeckCanvasElement) => {
    if (interactiveMode || e.button === 2) return;
    setContextMenu(null);
    if (editingTextId === el.id) { e.stopPropagation(); return; }
    e.stopPropagation();
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      onSelectIds(selectedIds.includes(el.id) ? selectedIds.filter((id) => id !== el.id) : [...selectedIds, el.id]);
      return;
    }
    if (e.altKey && onAltDragDuplicate && !el.locked) {
      const cloned = onAltDragDuplicate(el.id);
      if (cloned) {
        onSelectIds([cloned.id]);
        setDragState({ mode: 'move', elementId: cloned.id, startClientX: e.clientX, startClientY: e.clientY, startX: cloned.x, startY: cloned.y, startW: cloned.width, startH: cloned.height, startRot: cloned.rotation || 0, centerX: 0, centerY: 0, multiOrigins: [{ id: cloned.id, x: cloned.x, y: cloned.y }] });
        return;
      }
    }
    const alreadyInMulti = selectedIds.length > 1 && selectedIds.includes(el.id);
    const groupSiblings = el.groupId ? elements.filter((x) => x.groupId === el.groupId).map((x) => x.id) : [el.id];
    const nextSelected = alreadyInMulti ? selectedIds : groupSiblings;
    onSelectIds(nextSelected);
    if (el.locked) return;
    onCommitElementHistory?.();
    const multiOrigins = nextSelected
      .map((id) => elements.find((x) => x.id === id))
      .filter((x): x is DeckCanvasElement => Boolean(x && !x.locked))
      .map((x) => ({ id: x.id, x: x.x, y: x.y }));
    setDragState({ mode: 'move', elementId: el.id, startClientX: e.clientX, startClientY: e.clientY, startX: el.x, startY: el.y, startW: el.width, startH: el.height, startRot: el.rotation || 0, centerX: 0, centerY: 0, multiOrigins });
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (interactiveMode) return;
    setContextMenu(null);
    onSelectIds([]);
    onStartEditText(null);
    if (!stageRef.current || e.button !== 0) return;
    const rect = stageRef.current.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / scale;
    const sy = (e.clientY - rect.top) / scale;
    setDragState({ mode: 'marquee', elementId: '', startClientX: e.clientX, startClientY: e.clientY, startX: sx, startY: sy, startW: 0, startH: 0, startRot: 0, centerX: 0, centerY: 0 });
  };

  const handleResizeDown = (e: React.PointerEvent, el: DeckCanvasElement, handle: HandleDir) => {
    e.stopPropagation();
    if (el.locked) return;
    onCommitElementHistory?.();
    setDragState({ mode: 'resize', elementId: el.id, handle, startClientX: e.clientX, startClientY: e.clientY, startX: el.x, startY: el.y, startW: el.width, startH: el.height, startFontSize: el.kind === 'text' ? (el.fontSize || 32) : undefined, startRot: el.rotation || 0, centerX: 0, centerY: 0 });
  };

  const handleRotateDown = (e: React.PointerEvent, el: DeckCanvasElement) => {
    e.stopPropagation();
    if (el.locked || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    onCommitElementHistory?.();
    setDragState({ mode: 'rotate', elementId: el.id, startClientX: e.clientX, startClientY: e.clientY, startX: el.x, startY: el.y, startW: el.width, startH: el.height, startRot: el.rotation || 0, centerX: rect.left + (el.x + el.width / 2) * scale, centerY: rect.top + (el.y + el.height / 2) * scale });
  };

  const handleElementLinkClick = (el: DeckCanvasElement) => {
    if (!el.link) return;
    if (el.link.type === 'slide') { const n = parseInt(el.link.target, 10); if (Number.isFinite(n) && n >= 1) onNavigateSlide?.(n); }
    else if (el.link.type === 'board' && el.link.target) onOpenPortalScene?.(el.link.target);
    else if (el.link.type === 'url' && el.link.target) window.open(/^https?:\/\//i.test(el.link.target) ? el.link.target : `https://${el.link.target}`, el.link.openInNewTab !== false ? '_blank' : '_self', 'noopener,noreferrer');
  };

  const handleTableCellChange = (el: DeckCanvasElement, rowIdx: number, colIdx: number, value: string, isHeader = false) => {
    if (!el.tableData) return;
    if (isHeader) {
      const nextHeaders = [...el.tableData.headers]; nextHeaders[colIdx] = value;
      onUpdateElement(el.id, { tableData: { ...el.tableData, headers: nextHeaders } });
    } else {
      const nextRows = el.tableData.rows.map((r, ri) => (ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? value : c)) : r));
      onUpdateElement(el.id, { tableData: { ...el.tableData, rows: nextRows } });
    }
  };

  const scaledW = Math.round(canvasWidth * scale);
  const scaledH = Math.round(canvasHeight * scale);

  return (
    <div
      className="relative select-none"
      style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
      onDragOver={(e) => { if (!interactiveMode && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setIsDragOverFile(true); } }}
      onDragLeave={() => setIsDragOverFile(false)}
      onDrop={(e) => {
        if (interactiveMode) return;
        setIsDragOverFile(false);
        const file = e.dataTransfer.files?.[0];
        if (!file || !file.type.startsWith('image/') || !stageRef.current || !onDropImageFile) return;
        e.preventDefault();
        const rect = stageRef.current.getBoundingClientRect();
        onDropImageFile(file, Math.round((e.clientX - rect.left) / scale), Math.round((e.clientY - rect.top) / scale));
      }}
    >
      <div
        ref={stageRef}
        key={`${slide.id}-${previewTransitionKey}`}
        data-testid="deck-canvas-stage"
        onPointerDown={handleStagePointerDown}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute top-0 left-0 origin-top-left overflow-hidden rounded-[2px] ${isDragOverFile ? 'ring-2 ring-[var(--velum-accent-brand)]' : ''}`}
        style={{
          width: `${canvasWidth}px`,
          height: `${canvasHeight}px`,
          transform: `scale(${scale})`,
          background: bgCss,
          boxShadow: '0 2px 6px rgba(15,23,42,0.06), 0 24px 56px -18px rgba(15,23,42,0.16)',
          ...transitionAnim,
        }}
      >
        {/* Optional Rule-of-Thirds, Safe Margin & User Custom Draggable Guides */}
        {showGuides && !interactiveMode && (
          <div className="absolute inset-0 z-[990] pointer-events-none">
            <div className="absolute border border-dashed border-[#3b4be0]/45" style={{ inset: `${Math.round(canvasHeight * 0.06)}px ${Math.round(canvasWidth * 0.05)}px` }} />
            <div className="absolute top-0 bottom-0 left-1/3 w-px bg-[#3b4be0]/25" />
            <div className="absolute top-0 bottom-0 left-2/3 w-px bg-[#3b4be0]/25" />
            <div className="absolute left-0 right-0 top-1/3 h-px bg-[#3b4be0]/25" />
            <div className="absolute left-0 right-0 top-2/3 h-px bg-[#3b4be0]/25" />
            {(slide.customGuides || []).map((g) => (
              <div
                key={g.id}
                role="separator"
                aria-orientation={g.axis === 'x' ? 'vertical' : 'horizontal'}
                title="Drag to move guide · Double-click to remove"
                onPointerDown={(ev) => {
                  ev.stopPropagation();
                  const startPos = g.pos;
                  const startClient = g.axis === 'x' ? ev.clientX : ev.clientY;
                  const onMove = (me: PointerEvent) => {
                    const delta = ((g.axis === 'x' ? me.clientX : me.clientY) - startClient) / Math.max(0.1, scale);
                    const nextPos = Math.round(Math.max(0, Math.min(g.axis === 'x' ? canvasWidth : canvasHeight, startPos + delta)));
                    onUpdateSlide({
                      customGuides: (slide.customGuides || []).map((item) =>
                        item.id === g.id ? { ...item, pos: nextPos } : item
                      ),
                    });
                  };
                  const onUp = () => {
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                  };
                  window.addEventListener('pointermove', onMove);
                  window.addEventListener('pointerup', onUp);
                }}
                onDoubleClick={(ev) => {
                  ev.stopPropagation();
                  onUpdateSlide({
                    customGuides: (slide.customGuides || []).filter((item) => item.id !== g.id),
                  });
                }}
                className={`pointer-events-auto absolute ${g.axis === 'x' ? 'top-0 bottom-0 w-[5px] -ml-[2px] cursor-col-resize' : 'left-0 right-0 h-[5px] -mt-[2px] cursor-row-resize'} flex items-center justify-center group`}
                style={g.axis === 'x' ? { left: `${g.pos}px` } : { top: `${g.pos}px` }}
              >
                <span className={`${g.axis === 'x' ? 'w-px h-full' : 'h-px w-full'} bg-[#e11d48]/80 group-hover:bg-[#e11d48]`} />
              </div>
            ))}
          </div>
        )}

        {/* Print Bleed & Crop Marks Overlay */}
        {showBleed && !interactiveMode && (() => {
          const bleed = Math.round(Math.min(canvasWidth, canvasHeight) * 0.03);
          return (
            <div className="pointer-events-none absolute inset-0 z-[991]">
              <div className="absolute border border-dashed border-rose-500/75" style={{ inset: `${bleed}px` }} />
              {[
                { l: bleed, t: 0, w: 1, h: bleed - 4 },
                { l: 0, t: bleed, w: bleed - 4, h: 1 },
                { l: canvasWidth - bleed, t: 0, w: 1, h: bleed - 4 },
                { l: canvasWidth - bleed + 4, t: bleed, w: bleed - 4, h: 1 },
                { l: bleed, t: canvasHeight - bleed + 4, w: 1, h: bleed - 4 },
                { l: 0, t: canvasHeight - bleed, w: bleed - 4, h: 1 },
                { l: canvasWidth - bleed, t: canvasHeight - bleed + 4, w: 1, h: bleed - 4 },
                { l: canvasWidth - bleed + 4, t: canvasHeight - bleed, w: bleed - 4, h: 1 },
              ].map((m, i) => (
                <div key={`cm-${i}`} className="absolute bg-rose-500/80" style={{ left: m.l, top: m.t, width: m.w, height: m.h }} />
              ))}
            </div>
          );
        })()}

        {!hasFreeElements && (
          <div className="absolute inset-0">
            <DeckSlideStage slide={slide} slideNumber={slideNumber} totalSlides={totalSlides} allScenes={allScenes} brandKit={brandKit} viewFormat={viewFormat} isPresenting={interactiveMode} presenterBuildStep={presenterBuildStep} onVotePoll={onVotePoll} onSubmitWord={onSubmitWord} onOpenPortalScene={onOpenPortalScene} onRequestPickPortal={onRequestPickPortal} onUpdateSlide={onUpdateSlide} />
          </div>
        )}

        {elements.map((el) => {
          const isSelected = !interactiveMode && selectedIds.includes(el.id);
          const isEditing = !interactiveMode && editingTextId === el.id;
          const hiddenByStep =
            interactiveMode &&
            Boolean(el.animation) &&
            el.animation!.enter !== 'none' &&
            (el.animation!.trigger || 'on-click') === 'on-click' &&
            el.animation!.order > presenterBuildStep;
          const motion = motionPlayheadSec !== null ? evaluateElementMotionAtTime(el, sceneDuration, motionPlayheadSec) : null;
          if (motion && !motion.visible) return null;

          const transformParts = [
            motion && (motion.offsetX || motion.offsetY) ? `translate(${motion.offsetX.toFixed(1)}px, ${motion.offsetY.toFixed(1)}px)` : '',
            el.rotation || motion?.rotationDeg ? `rotate(${(el.rotation || 0) + (motion?.rotationDeg || 0)}deg)` : '',
            motion && motion.scale !== 1 ? `scale(${motion.scale.toFixed(3)})` : '',
          ].filter(Boolean).join(' ');

          const baseStyle: React.CSSProperties = {
            position: 'absolute',
            left: `${el.x}px`,
            top: `${el.y}px`,
            width: `${el.width}px`,
            height: `${el.height}px`,
            transform: transformParts || undefined,
            opacity: hiddenByStep ? 0 : motion ? motion.opacity : (el.opacity ?? 100) / 100,
            mixBlendMode: el.blendMode || 'normal',
            filter: motion && motion.blurPx > 0.2 ? `blur(${motion.blurPx.toFixed(1)}px)` : undefined,
            zIndex: el.zIndex ?? 1,
            cursor: interactiveMode ? (el.link ? 'pointer' : 'default') : el.locked ? 'not-allowed' : isEditing ? 'text' : 'move',
            transition: interactiveMode ? 'opacity 280ms ease-out, transform 280ms ease-out' : undefined,
          };

          const handleSize = Math.max(8, Math.round(10 / Math.max(0.45, scale)));
          const halfH = Math.round(handleSize / 2);

          return (
            <div
              key={el.id}
              data-testid={`deck-el-${el.id}`}
              style={baseStyle}
              onPointerDown={(e) => handleElementPointerDown(e, el)}
              onContextMenu={(e) => {
                if (interactiveMode) return;
                e.preventDefault(); e.stopPropagation();
                onSelectIds([el.id]);
                setContextMenu({ x: e.clientX, y: e.clientY, elId: el.id });
              }}
              onClick={(e) => { if (interactiveMode && el.link) { e.stopPropagation(); handleElementLinkClick(el); } }}
              onDoubleClick={(e) => {
                if (interactiveMode) return;
                e.stopPropagation();
                if (el.kind === 'text' || el.kind === 'link' || el.kind === 'shape') { onSelectIds([el.id]); onStartEditText(el.id); }
              }}
            >
              {el.kind === 'text' && (() => {
                const eff = el.textEffects;
                const textGrad = eff?.textGradient;
                const shadowStr = eff?.glow
                  ? `0 0 22px ${eff.glowColor || el.color || '#3b4be0'}`
                  : eff?.echo
                    ? `6px 6px 0 rgba(24,26,31,0.22)`
                    : eff?.lift
                      ? `0 10px 24px rgba(15,23,42,0.34)`
                      : eff?.shadow
                        ? `0 6px 18px ${eff.shadowColor || 'rgba(15,23,42,0.28)'}`
                        : undefined;
                const sharedTextStyle: React.CSSProperties = {
                  fontFamily: fontStack(el.fontFamily),
                  fontSize: `${el.fontSize || 36}px`,
                  fontWeight: el.fontWeight || 400,
                  fontStyle: el.italic ? 'italic' : 'normal',
                  textDecoration: [el.underline ? 'underline' : '', el.strikethrough ? 'line-through' : ''].filter(Boolean).join(' ') || 'none',
                  textTransform: eff?.uppercase ? 'uppercase' : undefined,
                  color: eff?.hollow ? 'transparent' : textGrad ? 'transparent' : el.color || '#181a1f',
                  backgroundImage: !eff?.hollow && textGrad ? `linear-gradient(${textGrad.angle}deg, ${textGrad.from}, ${textGrad.to})` : undefined,
                  WebkitBackgroundClip: !eff?.hollow && textGrad ? 'text' : undefined,
                  backgroundClip: !eff?.hollow && textGrad ? 'text' : undefined,
                  WebkitTextStroke: eff?.hollow
                    ? `${Math.max(2, Math.round((el.fontSize || 36) * 0.035))}px ${el.color || '#181a1f'}`
                    : eff?.outlineWidth ? `${eff.outlineWidth}px ${eff.outlineColor || '#181a1f'}` : undefined,
                  textShadow: shadowStr,
                  textAlign: el.align || 'left',
                  lineHeight: el.lineHeight ?? 1.15,
                  letterSpacing: el.letterSpacing !== undefined ? `${el.letterSpacing}em` : undefined,
                  backgroundColor: !textGrad ? el.bgFill || 'transparent' : undefined,
                  paddingInline: '2px',
                  boxSizing: 'border-box',
                };
                const curveVal = eff?.curve || 0;
                const useCurve = !isEditing && Math.abs(curveVal) >= 5;
                if (useCurve) {
                  const midX = el.width / 2;
                  const midY = el.height / 2;
                  const bend = (curveVal / 100) * Math.max(40, el.width * 0.42);
                  const pathD = `M 16 ${midY} Q ${midX} ${midY - bend} ${Math.max(32, el.width - 16)} ${midY}`;
                  const pathId = `curve_${el.id}`;
                  return (
                    <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${Math.max(40, el.width)} ${Math.max(40, el.height)}`}>
                      <defs>
                        <path id={pathId} d={pathD} fill="none" />
                      </defs>
                      <text
                        fill={eff?.hollow ? 'transparent' : el.color || '#181a1f'}
                        stroke={eff?.hollow ? el.color || '#181a1f' : eff?.outlineWidth ? eff.outlineColor || '#181a1f' : undefined}
                        strokeWidth={eff?.hollow ? 1.5 : eff?.outlineWidth || 0}
                        fontFamily={fontStack(el.fontFamily)}
                        fontSize={el.fontSize || 36}
                        fontWeight={el.fontWeight || 400}
                        fontStyle={el.italic ? 'italic' : 'normal'}
                        direction={el.direction || 'ltr'}
                        textAnchor={el.align === 'left' ? 'start' : el.align === 'right' ? 'end' : 'middle'}
                      >
                        <textPath
                          href={`#${pathId}`}
                          startOffset={el.align === 'left' ? '0%' : el.align === 'right' ? '100%' : '50%'}
                        >
                          {(el.text || '').replace(/\n+/g, ' ')}
                        </textPath>
                      </text>
                    </svg>
                  );
                }
                return isEditing ? (
                  <textarea
                    autoFocus
                    dir={el.direction || 'ltr'}
                    data-testid={`deck-el-textarea-${el.id}`}
                    value={el.text || ''}
                    onChange={(e) => onUpdateElement(el.id, { text: e.target.value })}
                    onBlur={() => onStartEditText(null)}
                    onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onStartEditText(null); }}
                    className="w-full h-full resize-none bg-transparent outline-none p-0 m-0 border-0"
                    style={{ ...sharedTextStyle, color: el.color || '#181a1f', WebkitBackgroundClip: undefined, backgroundImage: undefined }}
                  />
                ) : (
                  <div dir={el.direction || 'ltr'} className="w-full h-full overflow-visible whitespace-pre-wrap break-words" style={sharedTextStyle}>
                    {(() => {
                      const rawText = el.text || 'Double-click to type';
                      if (motionPlayheadSec !== null && el.animation?.enter === 'typewriter') {
                        const startS = el.animation.startSec ?? 0;
                        const durS = Math.max(0.25, (el.animation.durationMs || 900) / 1000);
                        const progress = Math.max(0, Math.min(1, (motionPlayheadSec - startS) / durS));
                        return rawText.slice(0, Math.round(rawText.length * progress));
                      }
                      return rawText;
                    })()}
                  </div>
                );
              })()}

              {el.kind === 'shape' && (() => {
                const fillCss = el.gradient ? `linear-gradient(${el.gradient.angle}deg, ${el.gradient.from}, ${el.gradient.to})` : el.fill || '#e8ecfb';
                if (el.shapeType === 'line' || el.shapeType === 'arrow' || el.shapeType === 'divider') {
                  return (
                    <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${el.width} ${el.height}`} preserveAspectRatio="none">
                      <line x1="0" y1={el.height / 2} x2={el.width - (el.shapeType === 'arrow' ? 16 : 0)} y2={el.height / 2} stroke={el.stroke || el.fill || '#181a1f'} strokeWidth={Math.max(2, el.strokeWidth || (el.shapeType === 'divider' ? 2 : 4))} strokeDasharray={el.strokeDash === 'dashed' || el.shapeType === 'divider' ? '12 8' : undefined} strokeLinecap="round" />
                      {el.shapeType === 'arrow' && <polygon points={`${el.width},${el.height / 2} ${el.width - 18},${el.height / 2 - 10} ${el.width - 18},${el.height / 2 + 10}`} fill={el.stroke || el.fill || '#181a1f'} />}
                    </svg>
                  );
                }
                if (el.shapeType === 'triangle' || el.shapeType === 'diamond' || el.shapeType === 'star' || el.shapeType === 'badge' || el.shapeType === 'bubble') {
                  const pts =
                    el.shapeType === 'triangle' ? '50,3 97,97 3,97'
                      : el.shapeType === 'diamond' ? '50,3 97,50 50,97 3,50'
                      : el.shapeType === 'star' ? '50,4 63,36 97,38 71,60 79,94 50,75 21,94 29,60 3,38 37,36'
                      : '50,2 62,15 79,11 84,28 98,37 92,53 98,69 83,77 77,94 60,90 50,98 40,90 23,94 17,77 2,69 8,53 2,37 16,28 21,11 38,15';
                  return (
                    <div className="relative w-full h-full flex items-center justify-center">
                      {el.shapeType === 'bubble' ? (
                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 120 100" preserveAspectRatio="none">
                          <path d="M12,6 H108 Q116,6 116,14 V68 Q116,76 108,76 H40 L18,95 L22,76 H12 Q4,76 4,68 V14 Q4,6 12,6 Z" fill={el.fill || '#e8ecfb'} stroke={el.strokeWidth ? el.stroke || '#181a1f' : undefined} strokeWidth={el.strokeWidth || 0} />
                        </svg>
                      ) : (
                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                          <polygon points={pts} fill={el.fill || '#e8ecfb'} stroke={el.strokeWidth ? el.stroke || '#181a1f' : undefined} strokeWidth={el.strokeWidth || 0} />
                        </svg>
                      )}
                      {el.label && <span className="relative z-10 text-center px-3" style={{ fontFamily: fontStack(el.fontFamily), fontSize: `${el.fontSize || 20}px`, color: el.color || '#181a1f', fontWeight: 600 }}>{el.label}</span>}
                    </div>
                  );
                }
                return (
                  <div className="w-full h-full flex items-center justify-center p-4 overflow-hidden" style={{ background: fillCss, border: el.strokeWidth ? `${el.strokeWidth}px ${el.strokeDash || 'solid'} ${el.stroke || '#181a1f'}` : undefined, borderRadius: el.shapeType === 'circle' ? '50%' : el.shapeType === 'pill' ? '9999px' : el.shapeType === 'arch' ? '999px 999px 14px 14px' : `${el.borderRadius ?? 12}px`, boxShadow: el.shadow ? '0 22px 48px -16px rgba(20,24,31,0.22)' : undefined }}>
                    {isEditing ? (
                      <input autoFocus value={el.label || ''} onChange={(e) => onUpdateElement(el.id, { label: e.target.value })} onBlur={() => onStartEditText(null)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') onStartEditText(null); }} className="w-full bg-transparent text-center outline-none" style={{ fontFamily: fontStack(el.fontFamily), fontSize: `${el.fontSize || 20}px`, color: el.color || '#181a1f', fontWeight: 500 }} />
                    ) : (
                      el.label && <span className="text-center break-words" style={{ fontFamily: fontStack(el.fontFamily), fontSize: `${el.fontSize || 20}px`, color: el.color || '#181a1f', fontWeight: 500 }}>{el.label}</span>
                    )}
                  </div>
                );
              })()}

              {el.kind === 'image' && el.src && (
                <div
                  className="w-full h-full overflow-hidden pointer-events-none"
                  style={{
                    borderRadius: el.maskShape && el.maskShape !== 'none' ? undefined : `${el.borderRadius ?? 0}px`,
                    clipPath: getImageMaskClipPath(el.maskShape),
                    boxShadow: el.shadow ? '0 22px 48px -16px rgba(20,24,31,0.22)' : undefined,
                  }}
                >
                  <img
                    src={el.src}
                    alt={el.alt || ''}
                    draggable={false}
                    className="w-full h-full pointer-events-none"
                    style={{
                      objectFit: el.objectFit || 'contain',
                      objectPosition: `${el.cropX ?? 50}% ${el.cropY ?? 50}%`,
                      transform: `${el.flipX ? 'scaleX(-1) ' : ''}${el.imageZoom && el.imageZoom !== 1 ? `scale(${el.imageZoom})` : ''}`.trim() || undefined,
                      filter: compileDeckImageFilter(el.filters),
                    }}
                  />
                </div>
              )}

              {el.kind === 'qr' && (
                <div
                  className="w-full h-full p-2.5 flex items-center justify-center overflow-hidden shadow-xs"
                  style={{ backgroundColor: el.fill || '#ffffff', borderRadius: `${el.borderRadius ?? 12}px` }}
                  dangerouslySetInnerHTML={{ __html: buildQrSvgString(el.qrValue || 'https://calque.app', { fg: el.color || '#181a1f', bg: el.fill || '#ffffff' }) }}
                />
              )}

              {el.kind === 'icon' && (() => {
                const def = DECK_VECTOR_ICON_MAP.get(el.iconName || 'Sparkles') || DECK_VECTOR_ICON_MAP.get('Sparkles')!;
                const IconComp = def.Component;
                const hasBg = Boolean(el.fill && el.fill !== 'transparent');
                return (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      backgroundColor: hasBg ? el.fill : 'transparent',
                      borderRadius: `${el.borderRadius ?? 16}px`,
                      boxShadow: el.shadow ? '0 14px 32px -12px rgba(20,24,31,0.22)' : undefined,
                    }}
                  >
                    <IconComp
                      size={Math.round(Math.min(el.width, el.height) * (hasBg ? 0.56 : 0.92))}
                      strokeWidth={el.strokeWidth || 1.75}
                      color={el.color || '#181a1f'}
                    />
                  </div>
                );
              })()}

              {el.kind === 'chart' && el.chartData && (
                <div className="w-full h-full overflow-hidden" style={{ backgroundColor: el.fill || '#ffffff', border: `${el.strokeWidth ?? 1}px solid ${el.stroke || '#e2e4e8'}`, borderRadius: `${el.borderRadius ?? 14}px` }}>
                  <CanvasChartSvg chart={el.chartData} />
                </div>
              )}

              {el.kind === 'video' && (
                <div
                  className="w-full h-full overflow-hidden flex items-center justify-center bg-[#0f1117] text-white"
                  style={{ borderRadius: `${el.borderRadius ?? 12}px` }}
                >
                  {el.src ? (
                    <video
                      src={el.src}
                      poster={el.videoPoster}
                      loop={el.videoLoop !== false}
                      muted={el.videoMuted !== false}
                      autoPlay={Boolean(el.videoAutoplay)}
                      controls={Boolean(interactiveMode)}
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="p-6 text-center space-y-1.5">
                      <div className="text-[18px] font-semibold">Video clip</div>
                      <div className="text-[13px] opacity-70">Upload an MP4/WebM or paste a URL in the right inspector</div>
                    </div>
                  )}
                </div>
              )}

              {el.kind === 'table' && el.tableData && (
                <div className="w-full h-full overflow-hidden" style={{ backgroundColor: el.fill || '#ffffff', border: `${el.strokeWidth ?? 1}px solid ${el.tableBorderColor || el.stroke || '#e2e4e8'}`, borderRadius: `${el.borderRadius ?? 10}px`, color: el.color || '#181a1f', fontFamily: fontStack(el.fontFamily) }}>
                  <table className="w-full h-full border-collapse" style={{ fontSize: `${el.fontSize || 16}px` }}>
                    <thead>
                      <tr style={{ backgroundColor: el.tableHeaderBg || 'rgba(24,26,31,0.055)' }}>
                        {el.tableMergeHeader ? (
                          <th colSpan={el.tableData.headers.length} className="border-b p-0 text-center font-semibold" style={{ borderColor: el.tableBorderColor || 'rgba(0,0,0,0.1)' }}>
                            {interactiveMode ? <div className="px-4 py-2.5">{el.tableData.headers[0]}</div> : <input type="text" value={el.tableData.headers[0]} aria-label="Merged table header" onPointerDown={(e) => { if (isSelected) e.stopPropagation(); }} onChange={(e) => handleTableCellChange(el, -1, 0, e.target.value, true)} className="w-full bg-transparent px-4 py-2.5 text-center font-semibold outline-none focus:bg-blue-500/5" />}
                          </th>
                        ) : (
                          el.tableData.headers.map((h, ci) => <th key={ci} className="border-b border-r last:border-r-0 p-0 text-left font-semibold" style={{ borderColor: el.tableBorderColor || 'rgba(0,0,0,0.1)' }}>{interactiveMode ? <div className="px-4 py-2.5">{h}</div> : <input type="text" value={h} aria-label={`Table header ${ci + 1}`} onPointerDown={(e) => { if (isSelected) e.stopPropagation(); }} onChange={(e) => handleTableCellChange(el, -1, ci, e.target.value, true)} className="w-full bg-transparent px-4 py-2.5 font-semibold outline-none focus:bg-blue-500/5" />}</th>)
                        )}
                      </tr>
                    </thead>
                    <tbody>{el.tableData.rows.map((row, ri) => <tr key={ri} style={{ backgroundColor: el.tableStriped && ri % 2 === 1 ? 'rgba(24,26,31,0.03)' : 'transparent' }}>{row.map((cell, ci) => <td key={ci} className="border-b last:border-b-0 border-r last:border-r-0 p-0" style={{ borderColor: el.tableBorderColor || 'rgba(0,0,0,0.08)' }}>{interactiveMode ? <div className="px-4 py-2.5">{cell}</div> : <input type="text" data-cell={`${el.id}-${ri}-${ci}`} value={cell} aria-label={`Row ${ri + 1} column ${ci + 1}`} onPointerDown={(e) => { if (isSelected) e.stopPropagation(); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const nextInput = e.currentTarget.closest('table')?.querySelector<HTMLInputElement>(`input[data-cell="${el.id}-${ri + 1}-${ci}"]`); nextInput?.focus(); } }} onChange={(e) => handleTableCellChange(el, ri, ci, e.target.value)} className="w-full bg-transparent px-4 py-2.5 outline-none focus:bg-blue-500/5" />}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              )}

              {el.kind === 'link' && (
                <div className="w-full h-full flex items-center justify-center px-5" style={{ backgroundColor: el.fill || '#181a1f', color: el.color || '#ffffff', borderRadius: `${el.borderRadius ?? 999}px`, fontFamily: fontStack(el.fontFamily), fontSize: `${el.fontSize || 17}px`, fontWeight: el.fontWeight || 500 }}>
                  {isEditing ? <input autoFocus value={el.text || ''} onChange={(e) => onUpdateElement(el.id, { text: e.target.value })} onBlur={() => onStartEditText(null)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') onStartEditText(null); }} className="w-full bg-transparent text-center outline-none text-inherit" /> : <span className="truncate">{el.text || 'Open link'}</span>}
                </div>
              )}

              {el.kind === 'portal' && (() => {
                const summary = resolveLivePortalSummary(allScenes.find((s) => s.id === el.portalSceneId));
                return (
                  <div className="w-full h-full rounded-[16px] border border-[#dce0e8] bg-white p-8 flex flex-col justify-between shadow-xs" style={{ borderRadius: `${el.borderRadius ?? 16}px` }}>
                    <div className="flex items-center justify-between gap-4">
                      <div><div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#3b4be0]">Live {summary?.appName || 'Calque'} Portal</div><div className="text-[32px] font-semibold text-[#181a1f] mt-1">{summary?.title || 'Select a linked board'}</div></div>
                      {el.portalSceneId && <button type="button" onClick={(e) => { e.stopPropagation(); onOpenPortalScene?.(el.portalSceneId!); }} className="h-10 px-4 rounded-full bg-[#181a1f] text-white text-[15px] font-medium cursor-pointer">Open live →</button>}
                    </div>
                  </div>
                );
              })()}

              {isSelected && (
                <>
                  <div className="absolute inset-0 pointer-events-none" style={{ border: `${Math.max(1.5, 1.5 / Math.max(0.45, scale))}px solid #3b4be0` }} />
                  {!el.locked && selectedIds.length === 1 && (
                    <>
                      <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none bg-[#3b4be0]" style={{ top: `${-26 / Math.max(0.5, scale)}px`, width: `${1.5 / Math.max(0.5, scale)}px`, height: `${26 / Math.max(0.5, scale)}px` }} />
                      <button type="button" aria-label="Rotate element" onPointerDown={(e) => handleRotateDown(e, el)} className="absolute left-1/2 -translate-x-1/2 rounded-full bg-white border-2 border-[#3b4be0] cursor-grab" style={{ top: `${-32 / Math.max(0.5, scale)}px`, width: `${handleSize + 2}px`, height: `${handleSize + 2}px` }} />
                      {([
                        { d: 'nw', x: 0, y: 0, c: 'nwse-resize' }, { d: 'n', x: '50%', y: 0, c: 'ns-resize' },
                        { d: 'ne', x: '100%', y: 0, c: 'nesw-resize' }, { d: 'e', x: '100%', y: '50%', c: 'ew-resize' },
                        { d: 'se', x: '100%', y: '100%', c: 'nwse-resize' }, { d: 's', x: '50%', y: '100%', c: 'ns-resize' },
                        { d: 'sw', x: 0, y: '100%', c: 'nesw-resize' }, { d: 'w', x: 0, y: '50%', c: 'ew-resize' },
                      ] as const).map((h) => (
                        <div key={h.d} onPointerDown={(e) => handleResizeDown(e, el, h.d)} className="absolute bg-white border border-[#3b4be0]" style={{ left: h.x, top: h.y, width: `${handleSize}px`, height: `${handleSize}px`, marginLeft: `${-halfH}px`, marginTop: `${-halfH}px`, cursor: h.c, borderRadius: h.d.length === 1 ? '999px' : '2px' }} />
                      ))}
                      <div className="absolute left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-[5px] bg-[#3b4be0] text-white font-medium tabular-nums whitespace-nowrap pointer-events-none" style={{ bottom: `${-26 / Math.max(0.5, scale)}px`, fontSize: `${Math.round(11 / Math.max(0.45, scale))}px` }}>
                        {Math.round(el.width)} × {Math.round(el.height)}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          );
        })}

        {marquee && marquee.w > 4 && marquee.h > 4 && (
          <div className="absolute pointer-events-none border border-[#3b4be0] bg-[#3b4be0]/10 z-[995]" style={{ left: `${marquee.x}px`, top: `${marquee.y}px`, width: `${marquee.w}px`, height: `${marquee.h}px` }} />
        )}

        {snapGuides.map((g, i) => (
          <div key={`${g.axis}-${g.position}-${i}`} className="absolute pointer-events-none bg-[#e11d48]" style={g.axis === 'x' ? { left: `${g.position}px`, top: 0, bottom: 0, width: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`, zIndex: 999 } : { top: `${g.position}px`, left: 0, right: 0, height: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`, zIndex: 999 }} />
        ))}

        {/* Smart Distance Spacing Badges (px gaps between neighbors) */}
        {spacingBadges.map((b, i) => {
          const isX = b.axis === 'x';
          const midX = (b.x1 + b.x2) / 2;
          const midY = (b.y1 + b.y2) / 2;
          return (
            <React.Fragment key={`sp-${i}`}>
              <div
                className="absolute pointer-events-none bg-[#e11d48]"
                style={
                  isX
                    ? { left: `${b.x1}px`, top: `${b.y1}px`, width: `${b.x2 - b.x1}px`, height: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`, zIndex: 999 }
                    : { left: `${b.x1}px`, top: `${b.y1}px`, height: `${b.y2 - b.y1}px`, width: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`, zIndex: 999 }
                }
              />
              <div
                className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[4px] bg-[#e11d48] text-white font-mono font-medium tabular-nums whitespace-nowrap z-[1000]"
                style={{ left: `${midX}px`, top: `${midY}px`, fontSize: `${Math.round(10 / Math.max(0.45, scale))}px` }}
              >
                {b.px}
              </div>
            </React.Fragment>
          );
        })}

        {/* Global Master Footer & Automatic Page Numbers */}
        {(showFooterBar || showPageNumbers) && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between z-[980]"
            style={{
              padding: `0 ${Math.round(canvasWidth * 0.05)}px ${Math.round(canvasHeight * 0.032)}px`,
              fontFamily: "'DM Sans', sans-serif",
              fontSize: `${Math.max(12, Math.round(Math.min(canvasWidth, canvasHeight) * 0.019))}px`,
              fontWeight: 500,
              color: slide.surface === 'ink' && !slide.backgroundColor ? 'rgba(255,255,255,0.62)' : 'rgba(24,26,31,0.52)',
            }}
          >
            <span className="truncate">{showFooterBar ? (brandKit?.footerText || '') : ''}</span>
            <span className="tabular-nums shrink-0">
              {showPageNumbers ? `${String(slideNumber).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}` : ''}
            </span>
          </div>
        )}

        {isDragOverFile && (
          <div className="absolute inset-0 bg-[#3b4be0]/10 flex items-center justify-center z-[998] pointer-events-none">
            <div className="px-6 py-3 rounded-full bg-[#3b4be0] text-white text-[22px] font-semibold shadow-lg">Drop image onto canvas</div>
          </div>
        )}
      </div>

      {/* Interactive Pixel Rulers — click to add custom draggable guides */}
      {showGuides && !interactiveMode && (
        <>
          <div
            title="Click ruler to add a horizontal guide"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              const rect = ev.currentTarget.getBoundingClientRect();
              const relY = Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * canvasHeight);
              const guideId = `gx_${Date.now().toString(36)}`;
              onUpdateSlide({
                customGuides: [...(slide.customGuides || []), { id: guideId, axis: 'x', pos: Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * canvasWidth) }],
              });
              void relY;
            }}
            className="absolute -top-4 left-0 right-0 h-4 border-b border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/95 flex items-end overflow-hidden z-[985] cursor-copy"
          >
            {Array.from({ length: Math.floor(canvasWidth / 200) + 1 }, (_, i) => i * 200).map((px) => (
              <span key={`rx-${px}`} className="pointer-events-none absolute bottom-0 border-l border-[var(--velum-ink-muted)]/60 pl-0.5 text-[9px] font-mono tabular-nums text-[var(--velum-ink-muted)] leading-none pb-0.5" style={{ left: `${Math.round(px * scale)}px` }}>
                {px}
              </span>
            ))}
          </div>
          <div
            title="Click ruler to add a vertical guide"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              const rect = ev.currentTarget.getBoundingClientRect();
              const guideId = `gy_${Date.now().toString(36)}`;
              onUpdateSlide({
                customGuides: [...(slide.customGuides || []), { id: guideId, axis: 'y', pos: Math.round(((ev.clientY - rect.top) / Math.max(1, rect.height)) * canvasHeight) }],
              });
            }}
            className="absolute top-0 bottom-0 -left-7 w-7 border-r border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/95 overflow-hidden z-[985] cursor-copy"
          >
            {Array.from({ length: Math.floor(canvasHeight / 200) + 1 }, (_, i) => i * 200).map((px) => (
              <span key={`ry-${px}`} className="pointer-events-none absolute right-0.5 border-t border-[var(--velum-ink-muted)]/60 pt-0.5 text-[9px] font-mono tabular-nums text-[var(--velum-ink-muted)] leading-none" style={{ top: `${Math.round(px * scale)}px` }}>
                {px}
              </span>
            ))}
          </div>
        </>
      )}

      {/* Canva-style Floating Contextual Action Pill (Single or Multi-select / Group) */}
      {!interactiveMode && selectedIds.length >= 2 && (onGroupSelected || onDistributeSelected) && (() => {
        const selItems = elements.filter((x) => selectedIds.includes(x.id));
        if (selItems.length < 2) return null;
        const minX = Math.min(...selItems.map((x) => x.x));
        const maxX = Math.max(...selItems.map((x) => x.x + x.width));
        const minY = Math.min(...selItems.map((x) => x.y));
        const topPx = Math.max(8, Math.round(minY * scale) - 44);
        const clampedLeft = Math.max(150, Math.min(scaledW - 150, Math.round(((minX + maxX) / 2) * scale)));
        const hasGroup = selItems.some((x) => Boolean(x.groupId));
        return (
          <div
            data-testid="deck-multiselect-floating-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute z-[996] -translate-x-1/2 h-9 px-1.5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l2)] inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink)] whitespace-nowrap"
            style={{ top: `${topPx}px`, left: `${clampedLeft}px` }}
          >
            <span className="px-1.5 text-[var(--velum-ink-muted)] tabular-nums">{selItems.length} selected</span>
            {onGroupSelected && !hasGroup && (
              <button type="button" onClick={onGroupSelected} className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"><Group size={13} /><span>Group</span></button>
            )}
            {onUngroupSelected && hasGroup && (
              <button type="button" onClick={onUngroupSelected} className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"><Ungroup size={13} /><span>Ungroup</span></button>
            )}
            {onDistributeSelected && selItems.length >= 3 && (
              <>
                <span className="w-px h-4 bg-[var(--velum-border)]" aria-hidden="true" />
                <button type="button" onClick={() => onDistributeSelected('horizontal')} className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Even H</button>
                <button type="button" onClick={() => onDistributeSelected('vertical')} className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer">Even V</button>
              </>
            )}
          </div>
        );
      })()}

      {!interactiveMode && selectedIds.length === 1 && !editingTextId && onContextAction && (() => {
        const sel = elements.find((x) => x.id === selectedIds[0]);
        if (!sel) return null;
        const topPx = Math.max(8, Math.round(sel.y * scale) - 44);
        const leftCenter = Math.round((sel.x + sel.width / 2) * scale);
        const clampedLeft = Math.max(120, Math.min(scaledW - 120, leftCenter));
        const showBelow = sel.y * scale < 56;
        const finalTop = showBelow ? Math.min(scaledH - 38, Math.round((sel.y + sel.height) * scale) + 32) : topPx;
        return (
          <div
            data-testid="deck-selection-floating-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute z-[996] -translate-x-1/2 h-9 px-1 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l2)] inline-flex items-center gap-0.5 text-[var(--velum-ink)]"
            style={{ top: `${finalTop}px`, left: `${clampedLeft}px` }}
          >
            {sel.groupId && onUngroupSelected && (
              <>
                <button type="button" title="Ungroup (⌘⇧G)" aria-label="Ungroup" onClick={onUngroupSelected} className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[11px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer"><Ungroup size={13} /><span>Ungroup</span></button>
                <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
              </>
            )}
            <button type="button" title="Duplicate (⌘D)" aria-label="Duplicate selected element" onClick={() => onContextAction('duplicate', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"><Copy size={13.5} strokeWidth={1.7} /></button>
            <button type="button" title="Copy style (⌘⇧C)" aria-label="Copy style" onClick={() => onContextAction('copy-style', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"><Paintbrush size={13.5} strokeWidth={1.7} /></button>
            {hasCopiedStyle && (
              <button type="button" title="Paste style (⌘⇧V)" aria-label="Paste style" onClick={() => onContextAction('paste-style', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)] cursor-pointer"><ClipboardPaste size={13.5} strokeWidth={1.7} /></button>
            )}
            <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
            <button type="button" title="Bring forward" aria-label="Bring forward" onClick={() => onContextAction('forward', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"><ArrowUp size={13.5} strokeWidth={1.7} /></button>
            <button type="button" title="Send backward" aria-label="Send backward" onClick={() => onContextAction('backward', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"><ArrowDown size={13.5} strokeWidth={1.7} /></button>
            <button type="button" title={sel.locked ? 'Unlock' : 'Lock'} aria-label={sel.locked ? 'Unlock element' : 'Lock element'} onClick={() => onContextAction('lock', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer">{sel.locked ? <Lock size={13.5} strokeWidth={1.7} /> : <Unlock size={13.5} strokeWidth={1.7} />}</button>
            <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
            <button type="button" title="Delete (Del)" aria-label="Delete selected element" onClick={() => onContextAction('delete', sel.id)} className="h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer"><Trash2 size={13.5} strokeWidth={1.7} /></button>
          </div>
        );
      })()}

      {/* Right-Click Context Menu */}
      {contextMenu && onContextAction && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-[100] w-44 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-1 shadow-[var(--shadow-l3)] text-[12.5px] text-[var(--velum-ink)]"
          style={{ left: Math.min(contextMenu.x, window.innerWidth - 190), top: Math.min(contextMenu.y, window.innerHeight - 260) }}
        >
          {[
            { id: 'duplicate', label: 'Duplicate (Ctrl+D)' },
            { id: 'copy-style', label: 'Copy style' },
            ...(hasCopiedStyle ? [{ id: 'paste-style', label: 'Paste style' }] : []),
            { id: 'forward', label: 'Bring forward' },
            { id: 'backward', label: 'Send backward' },
            { id: 'lock', label: 'Lock / Unlock' },
            { id: 'delete', label: 'Delete', danger: true },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onContextAction(item.id as never, contextMenu.elId);
                setContextMenu(null);
              }}
              className={`w-full h-8 px-2.5 rounded-[6px] text-left cursor-pointer hover:bg-[var(--velum-surface-muted)] ${item.danger ? 'text-[var(--velum-danger)]' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {!interactiveMode && !hasFreeElements && (
        <button type="button" data-testid="deck-convert-free-canvas-btn" onClick={(e) => { e.stopPropagation(); onConvertLegacyToCanvas(); }} className="absolute bottom-2.5 right-2.5 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] shadow-xs cursor-pointer">
          Convert to free canvas
        </button>
      )}
    </div>
  );
}
