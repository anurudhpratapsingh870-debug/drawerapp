import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardPaste,
  Copy,
  Group,
  Lock,
  MessageSquare,
  Paintbrush,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type { RemoteCollaborator, SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  type DeckBrandKit,
  type DeckCanvasElement,
  type DeckMotionCurve,
  type DeckPinnedComment,
  type DeckRichTextSpan,
  type DeckSlide,
  type DeckSnapGuide,
  type DeckSpacingBadge,
  type DeckViewFormat,
  compileDeckImageFilter,
  computeDeckSnap,
  computeSpacingBadges,
  createDeckCanvasElement,
  evaluateElementMotionAtTime,
  findOpenCanvasPosition,
  getImageMaskClipPath,
  getSlideBgColor,
  getSlideBgCss,
  getSlideTransitionStyle,
  isDarkHex,
  resolveEffectiveSlide,
  resolveLivePortalSummary,
  sanitizeDeckSvg,
} from '../../utils/deckEngine';
import { resolveChartSeriesForSurface } from '../../utils/deckTokens';
import { computeSpacingMeasurementChips } from '../../utils/deckAutoLayout';
import { IconRotateHandle } from './DeckEditorIcons';
import { ImageCropOverlay } from './ImageCropOverlay';
import {
  computeMatchMovePairs,
  evaluateMotionCurveAtProgress,
  interpolateMatchMoveElement,
  smoothMotionPoints,
} from '../../utils/deckMotionPaths';
import { getVaultBlob, BLOB_URI_PREFIX } from '../../utils/offlineVault';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { buildQrSvgString } from '../../utils/qrCodeSvg';
import { ensureDeckFontLoaded, getDeckFontCss } from '../../utils/deckFonts';
import { DECK_VECTOR_ICON_MAP } from './DeckVectorIcons';
import { DeckSlideStage } from './DeckSlideStage';
import {
  DeckRichTextEditor,
  DeckRichTextRenderer,
  type DeckRichTextEditorHandle,
} from './DeckRichTextEditor';
import { DeckVideoPlayer } from './DeckVideoPlayer';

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
  onContextAction?: (
    action: 'duplicate' | 'copy-style' | 'paste-style' | 'forward' | 'backward' | 'lock' | 'delete',
    elId: string
  ) => void;
  // Optional Phase A-D extensions (kept optional for M2 compatibility)
  masterSlides?: DeckSlide[];
  stageScrollerRef?: React.RefObject<HTMLDivElement | null>;
  onZoomScaleChange?: (nextScale: number) => void;
  cropElementId?: string | null;
  onCropElementIdChange?: (id: string | null) => void;
  onCommitRichText?: (id: string, text: string, richSpans: DeckRichTextSpan[]) => void;
  richTextEditorRef?: React.RefObject<DeckRichTextEditorHandle | null>;
  selectedTableCells?: { elementId: string; cells: string[] } | null;
  onSelectTableCells?: (selection: { elementId: string; cells: string[] } | null) => void;
  onInsertDroppedElements?: (elements: DeckCanvasElement[], label?: string) => void;
  onInsertDroppedTemplateSlide?: (slide: DeckSlide) => void;
  drawingMotionCurveForId?: string | null;
  onFinishMotionCurveDraw?: (elementId: string, curve: DeckMotionCurve) => void;
  onCancelMotionCurveDraw?: () => void;
  previousSlide?: DeckSlide;
  matchMoveActive?: boolean;
  matchMoveProgress?: number;
  comments?: DeckPinnedComment[];
  commentPinMode?: boolean;
  activeCommentId?: string | null;
  onAddCommentPin?: (xPct: number, yPct: number) => void;
  onSelectCommentPin?: (commentId: string) => void;
  collaborators?: RemoteCollaborator[];
  onOpenQuickActions?: (clientX: number, clientY: number, canvasX: number, canvasY: number) => void;
}

const CHART_PALETTE = ['#181a1f', '#3b4be0', '#16a34a', '#b45309', '#be123c'];

function CanvasChartSvg({
  chart,
  darkSlide = false,
}: {
  chart: NonNullable<DeckCanvasElement['chartData']>;
  darkSlide?: boolean;
}) {
  const rawPalette = chart.seriesColors && chart.seriesColors.length > 0 ? chart.seriesColors : CHART_PALETTE;
  const palette = resolveChartSeriesForSurface(rawPalette, darkSlide);
  const rows = chart.rows.slice(0, 8);
  const series = chart.seriesNames.slice(0, 4);
  const maxVal = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => Math.max(0, v))));
  const maxStack = Math.max(1, ...rows.map((r) => r.values.reduce((s, v) => s + Math.max(0, v), 0)));

  if (chart.chartType === 'pie') {
    const totals = rows.map((r) => Math.max(0, r.values[0] || 0));
    const sum = Math.max(1, totals.reduce((a, b) => a + b, 0));
    let acc = 0;
    const toXY = (pct: number) => [
      90 + 74 * Math.cos(2 * Math.PI * pct - Math.PI / 2),
      90 + 74 * Math.sin(2 * Math.PI * pct - Math.PI / 2),
    ];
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
              <span className="w-3 h-3 rounded-[3px] shrink-0" style={{ backgroundColor: palette[i % palette.length] }} />
              <span className="font-medium truncate">{row.label}</span>
              <span className="text-[#5d6370] tabular-nums ml-auto">
                {Math.round(((row.values[0] || 0) / sum) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chart.chartType === 'area') {
    const w = 620;
    const h = 230;
    const padX = 36;
    const padY = 26;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;
    return (
      <div className="w-full h-full flex flex-col p-6 gap-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="flex-1 w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <line key={t} x1={padX} x2={w - padX} y1={padY + plotH * t} y2={padY + plotH * t} stroke="#e5e7eb" strokeWidth="1" />
          ))}
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, ri) => ({
              x: rows.length === 1 ? padX + plotW / 2 : padX + (ri / (rows.length - 1)) * plotW,
              y: padY + plotH - (Math.max(0, r.values[sIdx] ?? 0) / maxVal) * plotH,
              label: r.label,
              val: r.values[sIdx] ?? 0,
            }));
            const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const areaD = `${lineD} L ${pts[pts.length - 1]?.x ?? padX} ${padY + plotH} L ${pts[0]?.x ?? padX} ${padY + plotH} Z`;
            const col = palette[sIdx % palette.length];
            return (
              <g key={sName}>
                <path d={areaD} fill={col} fillOpacity="0.18" />
                <path d={lineD} fill="none" stroke={col} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                {pts.map((p, pi) => (
                  <g key={pi}>
                    <circle cx={p.x} cy={p.y} r="4.5" fill={col}>
                      <title>{`${sName} · ${p.label}: ${p.val}`}</title>
                    </circle>
                    {sIdx === 0 && (
                      <text x={p.x} y={h - 4} textAnchor="middle" fontSize="13" fill="#5d6370">
                        {p.label}
                      </text>
                    )}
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
    const w = 620;
    const h = 230;
    const padX = 42;
    const padY = 26;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;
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
                <circle
                  key={`${sName}-${ri}`}
                  cx={cx}
                  cy={cy}
                  r={8 + (val / maxVal) * 8}
                  fill={palette[sIdx % palette.length]}
                  fillOpacity="0.8"
                >
                  <title>{`${sName} · ${r.label}: ${val}`}</title>
                </circle>
              );
            })
          )}
          {rows.map((r, ri) => (
            <text key={r.label} x={padX + ((ri + 0.5) / Math.max(1, rows.length)) * plotW} y={h - 4} textAnchor="middle" fontSize="13" fill="#5d6370">
              {r.label}
            </text>
          ))}
        </svg>
      </div>
    );
  }

  if (chart.chartType === 'radar') {
    const cx = 120;
    const cy = 110;
    const maxR = 78;
    const count = Math.max(3, rows.length);
    const pt = (idx: number, ratio: number) => {
      const ang = (Math.PI * 2 * idx) / count - Math.PI / 2;
      return [cx + Math.cos(ang) * maxR * ratio, cy + Math.sin(ang) * maxR * ratio];
    };
    return (
      <div className="w-full h-full flex items-center justify-center p-4">
        <svg viewBox="0 0 240 220" className="h-full max-w-full">
          {[0.25, 0.5, 0.75, 1].map((lvl) => (
            <polygon
              key={lvl}
              points={Array.from({ length: count }, (_, i) => pt(i, lvl).join(',')).join(' ')}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1"
            />
          ))}
          {rows.map((r, i) => {
            const [lx, ly] = pt(i, 1.18);
            const [ax, ay] = pt(i, 1);
            return (
              <g key={r.label}>
                <line x1={cx} y1={cy} x2={ax} y2={ay} stroke="#e2e8f0" strokeWidth="1" />
                <text x={lx} y={ly + 4} textAnchor="middle" fontSize="10" fill="#475569">
                  {r.label}
                </text>
              </g>
            );
          })}
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, i) => pt(i, Math.max(0.05, Math.min(1, (r.values[sIdx] ?? 0) / maxVal))).join(',')).join(' ');
            const col = palette[sIdx % palette.length];
            return (
              <polygon key={sName} points={pts} fill={col} fillOpacity="0.22" stroke={col} strokeWidth="2">
                <title>{sName}</title>
              </polygon>
            );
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
                <span className="text-[11px] tabular-nums text-[#475569] mb-1">
                  {b.delta >= 0 && i > 0 ? `+${b.delta}` : b.delta}
                </span>
                <div
                  className="w-full max-w-[54px] rounded-[5px]"
                  style={{ height: `${hPct}%`, marginBottom: `${botPct}%`, backgroundColor: col }}
                  title={`${b.label}: ${b.delta} (total ${b.end})`}
                />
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
            return (
              <circle
                key={row.label}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={palette[i % palette.length]}
                strokeWidth="22"
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 90 90)"
              />
            );
          })}
          <text x="90" y="88" textAnchor="middle" fontSize="24" fontWeight="600" fill="#181a1f">
            {sum.toLocaleString()}
          </text>
          <text x="90" y="109" textAnchor="middle" fontSize="13" fill="#6b7280">
            {chart.unit || 'total'}
          </text>
        </svg>
        <div className="space-y-2.5 min-w-0">
          {rows.map((row, i) => (
            <div key={row.label} className="flex items-center gap-3 text-[16px] text-[#181a1f]">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: palette[i % palette.length] }} />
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
                <span className="tabular-nums text-[#5d6370]">
                  {val.toLocaleString()} ({Math.round((val / top) * 100)}%)
                </span>
              </div>
              <div className="w-full flex justify-center">
                <div
                  className="h-7 rounded-[6px]"
                  style={{ width: `${Math.max(16, Math.round((val / top) * 100))}%`, backgroundColor: palette[i % palette.length] }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (chart.chartType === 'line') {
    const w = 620;
    const h = 230;
    const padX = 36;
    const padY = 26;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;
    return (
      <div className="w-full h-full flex flex-col p-6 gap-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="flex-1 w-full">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <line key={t} x1={padX} x2={w - padX} y1={padY + plotH * t} y2={padY + plotH * t} stroke="#e5e7eb" strokeWidth="1" />
          ))}
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, ri) => ({
              x: rows.length === 1 ? padX + plotW / 2 : padX + (ri / (rows.length - 1)) * plotW,
              y: padY + plotH - (Math.max(0, r.values[sIdx] ?? 0) / maxVal) * plotH,
              label: r.label,
            }));
            return (
              <g key={sName}>
                <path
                  d={pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
                  fill="none"
                  stroke={palette[sIdx % palette.length]}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {pts.map((p, pi) => (
                  <g key={pi}>
                    <circle cx={p.x} cy={p.y} r="5" fill={palette[sIdx % palette.length]} />
                    {sIdx === 0 && (
                      <text x={p.x} y={h - 4} textAnchor="middle" fontSize="13" fill="#5d6370">
                        {p.label}
                      </text>
                    )}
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
                  <div
                    key={sName}
                    style={{
                      height: `${(Math.max(0, row.values[sIdx] ?? 0) / denom) * 100}%`,
                      backgroundColor: palette[sIdx % palette.length],
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="w-full flex-1 flex items-end justify-center gap-1.5">
                {series.map((sName, sIdx) => {
                  const v = Math.max(0, row.values[sIdx] ?? 0);
                  return (
                    <div key={sName} className="flex-1 max-w-[40px] h-full flex flex-col justify-end items-center gap-1">
                      <span className="text-[12px] text-[#525866] tabular-nums">{v.toLocaleString()}</span>
                      <div
                        className="w-full rounded-t-[6px]"
                        style={{
                          height: `${Math.max(5, Math.round((v / denom) * 100)) * 0.85}%`,
                          backgroundColor: palette[sIdx % palette.length],
                        }}
                      />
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
            <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: palette[i % palette.length] }} />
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

function getAnchorPoint(
  el: { x: number; y: number; width: number; height: number },
  anchor: 'n' | 'e' | 's' | 'w' = 'e'
): { x: number; y: number } {
  switch (anchor) {
    case 'n':
      return { x: el.x + el.width / 2, y: el.y };
    case 's':
      return { x: el.x + el.width / 2, y: el.y + el.height };
    case 'w':
      return { x: el.x, y: el.y + el.height / 2 };
    case 'e':
    default:
      return { x: el.x + el.width, y: el.y + el.height / 2 };
  }
}

function computeConnectedArrowGeometry(
  connector: DeckCanvasElement,
  byId: Map<string, DeckCanvasElement>
): Partial<DeckCanvasElement> | null {
  if (!connector.connectorFromId && !connector.connectorToId) return null;
  const fromEl = connector.connectorFromId ? byId.get(connector.connectorFromId) : undefined;
  const toEl = connector.connectorToId ? byId.get(connector.connectorToId) : undefined;
  if (!fromEl && !toEl) return null;

  const currentAngleRad = ((connector.rotation || 0) * Math.PI) / 180;
  const currentCx = connector.x + connector.width / 2;
  const currentCy = connector.y + connector.height / 2;
  const halfLen = connector.width / 2;
  const fallbackP1 = {
    x: currentCx - Math.cos(currentAngleRad) * halfLen,
    y: currentCy - Math.sin(currentAngleRad) * halfLen,
  };
  const fallbackP2 = {
    x: currentCx + Math.cos(currentAngleRad) * halfLen,
    y: currentCy + Math.sin(currentAngleRad) * halfLen,
  };

  const p1 = fromEl ? getAnchorPoint(fromEl, connector.connectorFromAnchor || 'e') : fallbackP1;
  const p2 = toEl ? getAnchorPoint(toEl, connector.connectorToAnchor || 'w') : fallbackP2;

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.max(24, Math.hypot(dx, dy));
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const h = Math.max(24, connector.height || 24);
  const rotation = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) / 10;

  return {
    x: Math.round(cx - len / 2),
    y: Math.round(cy - h / 2),
    width: Math.round(len),
    height: h,
    rotation,
  };
}

function parseCellKey(key: string): { row: number; col: number } | null {
  const parts = key.split(':');
  if (parts.length !== 2) return null;
  const row = parts[0] === 'h' ? -1 : Number(parts[0]);
  const col = Number(parts[1]);
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  return { row, col };
}

function useResolvedVaultMedia(uris: string[]): Record<string, string> {
  const cacheRef = useRef<Map<string, { resolved: string; isObjectUrl: boolean }>>(new Map());
  const [resolvedMap, setResolvedMap] = useState<Record<string, string>>({});

  const blobKey = useMemo(
    () =>
      Array.from(new Set(uris.filter((u) => typeof u === 'string' && u.startsWith(BLOB_URI_PREFIX))))
        .sort()
        .join('|'),
    [uris]
  );

  useEffect(() => {
    const activeUris = blobKey ? blobKey.split('|') : [];
    let cancelled = false;

    for (const [k, entry] of Array.from(cacheRef.current.entries())) {
      if (!activeUris.includes(k)) {
        if (entry.isObjectUrl) URL.revokeObjectURL(entry.resolved);
        cacheRef.current.delete(k);
      }
    }

    const syncState = () => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [k, entry] of cacheRef.current.entries()) {
        next[k] = entry.resolved;
      }
      setResolvedMap(next);
    };

    const missing = activeUris.filter((u) => !cacheRef.current.has(u));
    if (missing.length === 0) {
      syncState();
      return;
    }

    Promise.all(
      missing.map(async (uri) => {
        const val = await getVaultBlob(uri);
        if (cancelled || !val) return;
        if (val instanceof Blob) {
          const objUrl = URL.createObjectURL(val);
          cacheRef.current.set(uri, { resolved: objUrl, isObjectUrl: true });
        } else if (typeof val === 'string') {
          cacheRef.current.set(uri, { resolved: val, isObjectUrl: false });
        }
      })
    ).then(syncState);

    return () => {
      cancelled = true;
    };
  }, [blobKey]);

  useEffect(() => {
    return () => {
      for (const entry of cacheRef.current.values()) {
        if (entry.isObjectUrl) URL.revokeObjectURL(entry.resolved);
      }
      cacheRef.current.clear();
    };
  }, []);

  return resolvedMap;
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface InteractionState {
  mode: 'move' | 'resize' | 'rotate' | 'marquee' | 'crop-pan';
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
  startCropX?: number;
  startCropY?: number;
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
  masterSlides,
  stageScrollerRef,
  onZoomScaleChange,
  cropElementId,
  onCropElementIdChange,
  onCommitRichText,
  richTextEditorRef,
  selectedTableCells,
  onSelectTableCells,
  onInsertDroppedElements,
  onInsertDroppedTemplateSlide,
  drawingMotionCurveForId,
  onFinishMotionCurveDraw,
  onCancelMotionCurveDraw,
  previousSlide,
  matchMoveActive = false,
  matchMoveProgress = 0,
  comments,
  commentPinMode = false,
  activeCommentId = null,
  onAddCommentPin,
  onSelectCommentPin,
  collaborators,
  onOpenQuickActions,
}: DeckCanvasStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [snapGuides, setSnapGuides] = useState<DeckSnapGuide[]>([]);
  const [spacingBadges, setSpacingBadges] = useState<DeckSpacingBadge[]>([]);
  const [dragState, setDragState] = useState<InteractionState | null>(null);
  const [liveRotationDeg, setLiveRotationDeg] = useState<number | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; elId: string } | null>(null);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [hoveredPhotoFrameId, setHoveredPhotoFrameId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isolatedGroupMemberId, setIsolatedGroupMemberId] = useState<string | null>(null);
  const [altHeld, setAltHeld] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{ clientX: number; clientY: number; scrollLeft: number; scrollTop: number; scroller: HTMLElement } | null>(null);
  const pinchOriginRef = useRef<{ dist: number; startScale: number } | null>(null);
  const [internalCropId, setInternalCropId] = useState<string | null>(null);
  const [internalTableCells, setInternalTableCells] = useState<{ elementId: string; cells: string[] } | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<{ x: number; y: number }[] | null>(null);

  const activeCropId = cropElementId !== undefined ? cropElementId : internalCropId;
  const setActiveCropId = useCallback(
    (id: string | null) => {
      if (onCropElementIdChange) onCropElementIdChange(id);
      else setInternalCropId(id);
    },
    [onCropElementIdChange]
  );

  const activeTableSelection = selectedTableCells !== undefined ? selectedTableCells : internalTableCells;
  const setActiveTableSelection = useCallback(
    (sel: { elementId: string; cells: string[] } | null) => {
      if (onSelectTableCells) onSelectTableCells(sel);
      else setInternalTableCells(sel);
    },
    [onSelectTableCells]
  );

  const effectiveSlide = useMemo(
    () => resolveEffectiveSlide(slide, masterSlides ? { masterSlides } : undefined),
    [masterSlides, slide]
  );

  const effectivePrevSlide = useMemo(
    () =>
      previousSlide
        ? resolveEffectiveSlide(previousSlide, masterSlides ? { masterSlides } : undefined)
        : undefined,
    [masterSlides, previousSlide]
  );

  const ownElementIds = useMemo(
    () => new Set((slide.elements || []).map((el) => el.id)),
    [slide.elements]
  );

  const elements = useMemo(
    () =>
      [...(effectiveSlide.elements || [])]
        .filter((el) => !el.hidden)
        .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)),
    [effectiveSlide.elements]
  );

  // Resolve velum-blob:// URIs cleanly with automatic URL revocation
  const vaultUris = useMemo(() => {
    const uris: string[] = [];
    for (const el of elements) {
      if (el.src) uris.push(el.src);
      if (el.videoPoster) uris.push(el.videoPoster);
    }
    return uris;
  }, [elements]);

  const resolvedVaultUrls = useResolvedVaultMedia(vaultUris);
  const resolveMediaSrc = useCallback(
    (src?: string) => {
      if (!src) return '';
      if (src.startsWith(BLOB_URI_PREFIX)) return resolvedVaultUrls[src] || '';
      return src;
    },
    [resolvedVaultUrls]
  );

  const getScrollerNode = useCallback((): HTMLElement | null => {
    if (stageScrollerRef?.current) return stageScrollerRef.current;
    return (stageRef.current?.closest('.deck-stage-scroller') as HTMLElement | null) ?? null;
  }, [stageScrollerRef]);

  const hasFreeElements = (effectiveSlide.elements?.length || 0) > 0;
  const bgCss = effectiveSlide.backgroundVisible === false ? 'transparent' : getSlideBgCss(effectiveSlide);
  const sceneDuration = Math.max(1, effectiveSlide.sceneDurationSec || 5);

  const transitionAnim = useMemo(() => {
    if (matchMoveActive) return {};
    if (!previewTransitionKey && !interactiveMode) return {};
    return getSlideTransitionStyle(
      effectiveSlide.transition || 'fade',
      effectiveSlide.transitionDurationSec ?? 0.4,
      effectiveSlide.transitionEase || 'out'
    );
  }, [
    effectiveSlide.transition,
    effectiveSlide.transitionDurationSec,
    effectiveSlide.transitionEase,
    interactiveMode,
    matchMoveActive,
    previewTransitionKey,
  ]);

  // Match & Move element interpolation list when active
  const renderItems = useMemo(() => {
    if (matchMoveActive && effectivePrevSlide) {
      const { pairs, unmatchedFrom, unmatchedTo } = computeMatchMovePairs(effectivePrevSlide, effectiveSlide);
      const p = Math.max(0, Math.min(1, matchMoveProgress));
      const items: { el: DeckCanvasElement; fadeMultiplier: number; key: string }[] = [];
      for (const pair of pairs) {
        items.push({
          key: `mm-pair-${pair.key}`,
          el: interpolateMatchMoveElement(pair.fromEl, pair.toEl, p),
          fadeMultiplier: 1,
        });
      }
      if (p < 0.99) {
        for (const uFrom of unmatchedFrom) {
          items.push({
            key: `mm-from-${uFrom.id}`,
            el: uFrom,
            fadeMultiplier: 1 - p,
          });
        }
      }
      if (p > 0.01) {
        for (const uTo of unmatchedTo) {
          items.push({
            key: `mm-to-${uTo.id}`,
            el: uTo,
            fadeMultiplier: p,
          });
        }
      }
      return items.sort((a, b) => (a.el.zIndex ?? 0) - (b.el.zIndex ?? 0));
    }
    return elements.map((el) => ({ el, fadeMultiplier: 1, key: el.id }));
  }, [effectivePrevSlide, effectiveSlide, elements, matchMoveActive, matchMoveProgress]);

  // Reset isolated group member when selection empties or changes away
  useEffect(() => {
    if (isolatedGroupMemberId && !selectedIds.includes(isolatedGroupMemberId)) {
      setIsolatedGroupMemberId(null);
    }
  }, [isolatedGroupMemberId, selectedIds]);

  // Alt & Space keyboard tracking for distance inspection & Space+Drag pan
  useEffect(() => {
    if (interactiveMode) return;
    const isInputFocused = () => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return false;
      const tag = active.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || active.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltHeld(true);
      if (e.code === 'Space' && !isInputFocused()) {
        e.preventDefault();
        setSpaceHeld(true);
      }
      if (e.key === 'Escape') {
        if (activeCropId) {
          e.preventDefault();
          setActiveCropId(null);
        }
        if (drawingMotionCurveForId) {
          e.preventDefault();
          setDrawingPoints(null);
          onCancelMotionCurveDraw?.();
        }
      }
      if (e.key === 'Enter' && activeCropId && !isInputFocused()) {
        e.preventDefault();
        setActiveCropId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltHeld(false);
      if (e.code === 'Space') {
        setSpaceHeld(false);
        setIsPanning(false);
        panOriginRef.current = null;
      }
    };
    const onBlur = () => {
      setAltHeld(false);
      setSpaceHeld(false);
      setIsPanning(false);
      panOriginRef.current = null;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeCropId, drawingMotionCurveForId, interactiveMode, onCancelMotionCurveDraw, setActiveCropId]);

  // Context menu dismissal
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

  // Alt-hover sibling distance badges
  const altHoverBadges = useMemo<DeckSpacingBadge[]>(() => {
    if (!altHeld || dragState || interactiveMode || selectedIds.length === 0 || !hoveredId) return [];
    if (selectedIds.includes(hoveredId)) return [];
    const hoveredEl = elements.find((e) => e.id === hoveredId);
    const selEls = elements.filter((e) => selectedIds.includes(e.id));
    if (!hoveredEl || selEls.length === 0) return [];
    const minX = Math.min(...selEls.map((e) => e.x));
    const minY = Math.min(...selEls.map((e) => e.y));
    const maxX = Math.max(...selEls.map((e) => e.x + e.width));
    const maxY = Math.max(...selEls.map((e) => e.y + e.height));
    const selBox = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };

    const direct = computeSpacingBadges(selBox, [hoveredEl]);
    if (direct.length > 0) return direct;

    // Also show orthogonal edge distances when elements don't overlap on either axis
    const out: DeckSpacingBadge[] = [];
    if (hoveredEl.x >= selBox.x + selBox.width) {
      const y = Math.round(selBox.y + selBox.height / 2);
      out.push({ axis: 'x', x1: selBox.x + selBox.width, y1: y, x2: hoveredEl.x, y2: y, px: Math.round(hoveredEl.x - (selBox.x + selBox.width)) });
    } else if (selBox.x >= hoveredEl.x + hoveredEl.width) {
      const y = Math.round(selBox.y + selBox.height / 2);
      out.push({ axis: 'x', x1: hoveredEl.x + hoveredEl.width, y1: y, x2: selBox.x, y2: y, px: Math.round(selBox.x - (hoveredEl.x + hoveredEl.width)) });
    }
    if (hoveredEl.y >= selBox.y + selBox.height) {
      const x = Math.round(selBox.x + selBox.width / 2);
      out.push({ axis: 'y', x1: x, y1: selBox.y + selBox.height, x2: x, y2: hoveredEl.y, px: Math.round(hoveredEl.y - (selBox.y + selBox.height)) });
    } else if (selBox.y >= hoveredEl.y + hoveredEl.height) {
      const x = Math.round(selBox.x + selBox.width / 2);
      out.push({ axis: 'y', x1: x, y1: hoveredEl.y + hoveredEl.height, x2: x, y2: selBox.y, px: Math.round(selBox.y - (hoveredEl.y + hoveredEl.height)) });
    }
    return out;
  }, [altHeld, dragState, elements, hoveredId, interactiveMode, selectedIds]);

  // Helper to insert pasted/dropped elements with fallback if optional callback isn't wired
  const commitInsertedElements = useCallback(
    (newEls: DeckCanvasElement[], label?: string) => {
      if (newEls.length === 0) return;
      if (onInsertDroppedElements) {
        onInsertDroppedElements(newEls, label);
      } else {
        const existing = slide.elements || [];
        let maxZ = existing.reduce((m, e, idx) => Math.max(m, e.zIndex ?? idx + 1), 0);
        const withZ = newEls.map((el) => ({ ...el, zIndex: ++maxZ }));
        onCommitElementHistory?.();
        onUpdateSlide({ elements: [...existing, ...withZ] });
        onSelectIds(withZ.map((e) => e.id));
      }
    },
    [onCommitElementHistory, onInsertDroppedElements, onSelectIds, onUpdateSlide, slide.elements]
  );

  // Build updated patches including any connected diagram arrows
  const applyMovesWithConnectors = useCallback(
    (basePatches: Record<string, Partial<DeckCanvasElement>>) => {
      const byId = new Map<string, DeckCanvasElement>();
      for (const el of slide.elements || []) {
        const p = basePatches[el.id];
        byId.set(el.id, p ? { ...el, ...p } : el);
      }
      const movedIds = new Set(Object.keys(basePatches));
      const allPatches: Record<string, Partial<DeckCanvasElement>> = { ...basePatches };
      for (const el of slide.elements || []) {
        if (movedIds.has(el.id)) continue;
        if (
          (el.connectorFromId && movedIds.has(el.connectorFromId)) ||
          (el.connectorToId && movedIds.has(el.connectorToId))
        ) {
          const geom = computeConnectedArrowGeometry(el, byId);
          if (geom) allPatches[el.id] = geom;
        }
      }
      if (onBatchUpdateElements) {
        onBatchUpdateElements(allPatches);
      } else {
        const entries = Object.entries(allPatches);
        if (entries.length === 1) {
          onUpdateElement(entries[0][0], entries[0][1]);
        } else {
          onUpdateSlide({
            elements: (slide.elements || []).map((el) =>
              allPatches[el.id] ? { ...el, ...allPatches[el.id] } : el
            ),
          });
        }
      }
    },
    [onBatchUpdateElements, onUpdateElement, onUpdateSlide, slide.elements]
  );

  // Pointer drag / resize / rotate / crop-pan / marquee loop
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

      if (dragState.mode === 'crop-pan') {
        const nextCropX = Math.max(
          0,
          Math.min(100, Math.round((dragState.startCropX ?? 50) - (dx / Math.max(40, dragState.startW)) * 100))
        );
        const nextCropY = Math.max(
          0,
          Math.min(100, Math.round((dragState.startCropY ?? 50) - (dy / Math.max(40, dragState.startH)) * 100))
        );
        onUpdateElement(dragState.elementId, { cropX: nextCropX, cropY: nextCropY });
        return;
      }

      if (dragState.mode === 'move') {
        const rawX = dragState.startX + dx;
        const rawY = dragState.startY + dy;
        const movingIds = new Set(
          (dragState.multiOrigins || [{ id: dragState.elementId, x: dragState.startX, y: dragState.startY }]).map(
            (m) => m.id
          )
        );
        const others = elements.filter((el) => !movingIds.has(el.id));
        const snapped = e.altKey
          ? { x: Math.round(rawX), y: Math.round(rawY), guides: [] }
          : computeDeckSnap(
              { x: rawX, y: rawY, width: dragState.startW, height: dragState.startH },
              others,
              8,
              canvasWidth,
              canvasHeight
            );
        setSnapGuides(snapped.guides);
        setSpacingBadges(
          e.altKey
            ? []
            : computeSpacingBadges(
                { x: snapped.x, y: snapped.y, width: dragState.startW, height: dragState.startH },
                others
              )
        );
        const shiftX = snapped.x - dragState.startX;
        const shiftY = snapped.y - dragState.startY;
        const patches: Record<string, Partial<DeckCanvasElement>> = {};
        if (dragState.multiOrigins && dragState.multiOrigins.length > 1) {
          for (const m of dragState.multiOrigins) {
            patches[m.id] = { x: Math.round(m.x + shiftX), y: Math.round(m.y + shiftY) };
          }
        } else {
          patches[dragState.elementId] = { x: snapped.x, y: snapped.y };
        }
        applyMovesWithConnectors(patches);
      } else if (dragState.mode === 'resize' && dragState.handle) {
        let nx = dragState.startX;
        let ny = dragState.startY;
        let nw = dragState.startW;
        let nh = dragState.startH;
        const h = dragState.handle;
        const isCorner = h.length === 2;
        const targetEl = elements.find((el) => el.id === dragState.elementId);
        const isMediaAspectDefault = Boolean(
          targetEl && (targetEl.kind === 'image' || targetEl.kind === 'icon' || targetEl.kind === 'qr' || targetEl.kind === 'video')
        );

        if (h.includes('e')) nw = Math.max(28, dragState.startW + dx);
        if (h.includes('s')) nh = Math.max(20, dragState.startH + dy);
        if (h.includes('w')) {
          const nextW = Math.max(28, dragState.startW - dx);
          nx = dragState.startX + (dragState.startW - nextW);
          nw = nextW;
        }
        if (h.includes('n')) {
          const nextH = Math.max(20, dragState.startH - dy);
          ny = dragState.startY + (dragState.startH - nextH);
          nh = nextH;
        }

        const lockAspect =
          dragState.startH > 0 &&
          ((isMediaAspectDefault && isCorner && !e.shiftKey) ||
            (!isMediaAspectDefault && (e.shiftKey || (Boolean(dragState.startFontSize) && isCorner))));

        if (lockAspect) {
          const ratio = dragState.startW / dragState.startH;
          nh = Math.max(20, nw / ratio);
          if (h.includes('n')) ny = dragState.startY + (dragState.startH - nh);
        }

        const fontPatch =
          isCorner && dragState.startFontSize && dragState.startW > 0
            ? { fontSize: Math.max(10, Math.min(320, Math.round(dragState.startFontSize * (nw / dragState.startW)))) }
            : {};

        applyMovesWithConnectors({
          [dragState.elementId]: {
            x: Math.round(nx),
            y: Math.round(ny),
            width: Math.round(nw),
            height: Math.round(nh),
            ...fontPatch,
          },
        });
      } else if (dragState.mode === 'rotate') {
        const angleRad = Math.atan2(e.clientY - dragState.centerY, e.clientX - dragState.centerX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        // Normalize to -180..180 for clean readout
        deg = ((((deg + 180) % 360) + 360) % 360) - 180;
        const nearest15 = Math.round(deg / 15) * 15;
        if (e.shiftKey || Math.abs(deg - nearest15) <= 4) {
          deg = nearest15;
        }
        setLiveRotationDeg(deg);
        onUpdateElement(dragState.elementId, { rotation: deg });
      }
    };
    const onUp = () => {
      if (dragState.mode === 'marquee' && marquee && marquee.w > 6 && marquee.h > 6) {
        const hit = elements
          .filter(
            (el) =>
              ownElementIds.has(el.id) &&
              el.x + el.width >= marquee.x &&
              el.x <= marquee.x + marquee.w &&
              el.y + el.height >= marquee.y &&
              el.y <= marquee.y + marquee.h
          )
          .map((el) => el.id);
        onSelectIds(hit);
      }
      setMarquee(null);
      setSnapGuides([]);
      setSpacingBadges([]);
      setLiveRotationDeg(null);
      setDragState(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [
    applyMovesWithConnectors,
    canvasHeight,
    canvasWidth,
    dragState,
    elements,
    marquee,
    onSelectIds,
    onUpdateElement,
    ownElementIds,
    scale,
  ]);

  // Space + Drag panning loop
  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: PointerEvent) => {
      const origin = panOriginRef.current;
      if (!origin) return;
      origin.scroller.scrollLeft = origin.scrollLeft - (e.clientX - origin.clientX);
      origin.scroller.scrollTop = origin.scrollTop - (e.clientY - origin.clientY);
    };
    const onUp = () => {
      setIsPanning(false);
      panOriginRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isPanning]);

  // Ctrl/Cmd + Wheel cursor-centered zoom
  useEffect(() => {
    if (interactiveMode || !onZoomScaleChange) return;
    const targetNode = getScrollerNode() || stageRef.current;
    if (!targetNode) return;

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const scroller = getScrollerNode();
      const factor = Math.exp(-e.deltaY * 0.0022);
      const nextScale = Math.max(0.2, Math.min(3.0, Math.round(scale * factor * 100) / 100));
      if (Math.abs(nextScale - scale) < 0.005) return;

      if (scroller && stageRef.current) {
        const stageRect = stageRef.current.getBoundingClientRect();
        const pointerOffsetX = e.clientX - stageRect.left;
        const pointerOffsetY = e.clientY - stageRect.top;
        const ratio = nextScale / Math.max(0.1, scale);
        const dx = pointerOffsetX * (ratio - 1);
        const dy = pointerOffsetY * (ratio - 1);
        onZoomScaleChange(nextScale);
        requestAnimationFrame(() => {
          scroller.scrollLeft += dx;
          scroller.scrollTop += dy;
        });
      } else {
        onZoomScaleChange(nextScale);
      }
    };

    targetNode.addEventListener('wheel', onWheel, { passive: false });
    return () => targetNode.removeEventListener('wheel', onWheel);
  }, [getScrollerNode, interactiveMode, onZoomScaleChange, scale]);

  // OS Clipboard Paste (Images, Sanitized SVG, HTML Tables, Plain Text)
  const handleStagePaste = useCallback(
    async (clipboardData: DataTransfer | null) => {
      if (!clipboardData || interactiveMode || editingTextId || activeCropId) return false;
      const existing = effectiveSlide.elements || [];

      // 1. Image file
      const files = Array.from(clipboardData.files || []);
      const imgFile = files.find((f) => f.type.startsWith('image/'));
      if (imgFile) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(imgFile);
        });
        if (!dataUrl) return false;
        const uploaded = await uploadBlobToServer({
          dataUrl,
          mimeType: imgFile.type || 'image/png',
          fileName: imgFile.name || 'pasted-image.png',
        });
        const pos = findOpenCanvasPosition(existing, 420, 320, canvasWidth, canvasHeight);
        commitInsertedElements(
          [
            createDeckCanvasElement('image', {
              x: pos.x,
              y: pos.y,
              width: 420,
              height: 320,
              src: uploaded?.url || dataUrl,
              alt: imgFile.name || 'Pasted image',
              objectFit: 'contain',
            }),
          ],
          'Pasted image'
        );
        return true;
      }

      // 2. HTML <table>
      const html = clipboardData.getData('text/html') || '';
      if (html && /<table[\s>]/i.test(html) && typeof DOMParser !== 'undefined') {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const table = doc.querySelector('table');
        if (table) {
          const trs = Array.from(table.querySelectorAll('tr')).map((tr) =>
            Array.from(tr.querySelectorAll('th,td')).map((cell) => (cell.textContent || '').trim())
          );
          if (trs.length > 0 && trs[0].length > 0) {
            const colCount = Math.max(...trs.map((r) => r.length));
            const padRow = (r: string[]) =>
              Array.from({ length: colCount }, (_, i) => r[i] ?? '');
            const headers = padRow(trs[0]);
            const rows = trs.slice(1).map(padRow);
            const pos = findOpenCanvasPosition(existing, 680, 260, canvasWidth, canvasHeight);
            commitInsertedElements(
              [
                createDeckCanvasElement('table', {
                  x: pos.x,
                  y: pos.y,
                  width: 680,
                  height: Math.max(180, Math.min(480, 64 + rows.length * 46)),
                  tableData: {
                    headers,
                    rows: rows.length > 0 ? rows : [Array(colCount).fill('')],
                  },
                }),
              ],
              'Pasted table'
            );
            return true;
          }
        }
      }

      // 3. SVG markup
      const svgMime = clipboardData.getData('image/svg+xml') || '';
      const plain = clipboardData.getData('text/plain') || '';
      const svgCandidate = svgMime.trim().startsWith('<svg')
        ? svgMime.trim()
        : plain.trim().startsWith('<svg')
          ? plain.trim()
          : '';
      if (svgCandidate) {
        const cleanSvg = sanitizeDeckSvg(svgCandidate);
        if (cleanSvg) {
          const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`;
          const pos = findOpenCanvasPosition(existing, 320, 320, canvasWidth, canvasHeight);
          commitInsertedElements(
            [
              createDeckCanvasElement('image', {
                x: pos.x,
                y: pos.y,
                width: 320,
                height: 320,
                src: svgUrl,
                alt: 'Pasted SVG graphic',
                objectFit: 'contain',
              }),
            ],
            'Pasted SVG'
          );
          return true;
        }
      }

      // 4. Plain text
      if (plain.trim()) {
        const pos = findOpenCanvasPosition(existing, 520, 120, canvasWidth, canvasHeight);
        commitInsertedElements(
          [
            createDeckCanvasElement('text', {
              x: pos.x,
              y: pos.y,
              width: 520,
              height: Math.min(340, Math.max(96, plain.split('\n').length * 44)),
              text: plain.trim(),
              role: 'body',
              fontSize: 24,
              fontWeight: 400,
            }),
          ],
          'Pasted text'
        );
        return true;
      }

      return false;
    },
    [activeCropId, canvasHeight, canvasWidth, commitInsertedElements, editingTextId, effectiveSlide.elements, interactiveMode]
  );

  useEffect(() => {
    if (interactiveMode) return;
    const onWindowPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented) return;
      const active = document.activeElement as HTMLElement | null;
      if (active) {
        const tag = active.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || active.isContentEditable) {
          return;
        }
      }
      if (!e.clipboardData) return;
      const hasFiles = Array.from(e.clipboardData.files || []).some((f) => f.type.startsWith('image/'));
      const hasHtml = Boolean(e.clipboardData.getData('text/html'));
      const hasPlain = Boolean(e.clipboardData.getData('text/plain'));
      if (!hasFiles && !hasHtml && !hasPlain) return;
      e.preventDefault();
      void handleStagePaste(e.clipboardData);
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [handleStagePaste, interactiveMode]);

  const handleElementPointerDown = (e: React.PointerEvent, el: DeckCanvasElement) => {
    if (interactiveMode || e.button === 2 || commentPinMode || drawingMotionCurveForId) return;
    const isMasterInherited = !slide.isMaster && !ownElementIds.has(el.id);
    if (isMasterInherited) return;

    if (spaceHeld || e.button === 1) {
      const scroller = getScrollerNode();
      if (scroller) {
        e.preventDefault();
        e.stopPropagation();
        panOriginRef.current = {
          clientX: e.clientX,
          clientY: e.clientY,
          scrollLeft: scroller.scrollLeft,
          scrollTop: scroller.scrollTop,
          scroller,
        };
        setIsPanning(true);
      }
      return;
    }

    setContextMenu(null);
    if (editingTextId === el.id) {
      e.stopPropagation();
      return;
    }
    if (activeCropId === el.id) {
      e.stopPropagation();
      setDragState({
        mode: 'crop-pan',
        elementId: el.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: el.x,
        startY: el.y,
        startW: el.width,
        startH: el.height,
        startRot: el.rotation || 0,
        startCropX: el.cropX ?? 50,
        startCropY: el.cropY ?? 50,
        centerX: 0,
        centerY: 0,
      });
      return;
    }
    if (activeCropId && activeCropId !== el.id) {
      setActiveCropId(null);
    }

    e.stopPropagation();
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      setIsolatedGroupMemberId(null);
      onSelectIds(
        selectedIds.includes(el.id)
          ? selectedIds.filter((id) => id !== el.id)
          : [...selectedIds, el.id]
      );
      return;
    }

    const isFixedPos = Boolean(el.locked || el.positionLocked);

    if (e.altKey && onAltDragDuplicate && !isFixedPos) {
      const cloned = onAltDragDuplicate(el.id);
      if (cloned) {
        onSelectIds([cloned.id]);
        setDragState({
          mode: 'move',
          elementId: cloned.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startX: cloned.x,
          startY: cloned.y,
          startW: cloned.width,
          startH: cloned.height,
          startRot: cloned.rotation || 0,
          centerX: 0,
          centerY: 0,
          multiOrigins: [{ id: cloned.id, x: cloned.x, y: cloned.y }],
        });
        return;
      }
    }

    const alreadyIsolated = isolatedGroupMemberId === el.id;
    const alreadyInMulti = selectedIds.length > 1 && selectedIds.includes(el.id);
    const groupSiblings =
      el.groupId && !alreadyIsolated
        ? elements.filter((x) => x.groupId === el.groupId && ownElementIds.has(x.id)).map((x) => x.id)
        : [el.id];
    const nextSelected = alreadyInMulti ? selectedIds : groupSiblings;
    if (!alreadyIsolated && el.groupId) setIsolatedGroupMemberId(null);
    onSelectIds(nextSelected);

    if (isFixedPos) return;
    onCommitElementHistory?.();
    const multiOrigins = nextSelected
      .map((id) => elements.find((x) => x.id === id))
      .filter((x): x is DeckCanvasElement => Boolean(x && !x.locked && !x.positionLocked))
      .map((x) => ({ id: x.id, x: x.x, y: x.y }));
    setDragState({
      mode: 'move',
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: el.x,
      startY: el.y,
      startW: el.width,
      startH: el.height,
      startRot: el.rotation || 0,
      centerX: 0,
      centerY: 0,
      multiOrigins,
    });
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (interactiveMode) return;
    setContextMenu(null);

    if (spaceHeld || e.button === 1) {
      const scroller = getScrollerNode();
      if (scroller) {
        e.preventDefault();
        panOriginRef.current = {
          clientX: e.clientX,
          clientY: e.clientY,
          scrollLeft: scroller.scrollLeft,
          scrollTop: scroller.scrollTop,
          scroller,
        };
        setIsPanning(true);
      }
      return;
    }

    if (commentPinMode && stageRef.current && e.button === 0) {
      const rect = stageRef.current.getBoundingClientRect();
      const xPct = Math.max(2, Math.min(98, Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 1000) / 10));
      const yPct = Math.max(2, Math.min(98, Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 1000) / 10));
      onAddCommentPin?.(xPct, yPct);
      return;
    }

    setActiveCropId(null);
    setIsolatedGroupMemberId(null);
    setActiveTableSelection(null);
    onSelectIds([]);
    onStartEditText(null);
    if (!stageRef.current || e.button !== 0) return;
    const rect = stageRef.current.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / scale;
    const sy = (e.clientY - rect.top) / scale;
    setDragState({
      mode: 'marquee',
      elementId: '',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: sx,
      startY: sy,
      startW: 0,
      startH: 0,
      startRot: 0,
      centerX: 0,
      centerY: 0,
    });
  };

  const handleResizeDown = (e: React.PointerEvent, el: DeckCanvasElement, handle: HandleDir) => {
    e.stopPropagation();
    if (el.locked || el.positionLocked) return;
    onCommitElementHistory?.();
    setDragState({
      mode: 'resize',
      elementId: el.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: el.x,
      startY: el.y,
      startW: el.width,
      startH: el.height,
      startFontSize: el.kind === 'text' ? el.fontSize || 32 : undefined,
      startRot: el.rotation || 0,
      centerX: 0,
      centerY: 0,
    });
  };

  const handleRotateDown = (e: React.PointerEvent, el: DeckCanvasElement) => {
    e.stopPropagation();
    if (el.locked || el.positionLocked || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    onCommitElementHistory?.();
    setLiveRotationDeg(Math.round(el.rotation || 0));
    setDragState({
      mode: 'rotate',
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: el.x,
      startY: el.y,
      startW: el.width,
      startH: el.height,
      startRot: el.rotation || 0,
      centerX: rect.left + (el.x + el.width / 2) * scale,
      centerY: rect.top + (el.y + el.height / 2) * scale,
    });
  };

  const handleElementLinkClick = (el: DeckCanvasElement) => {
    if (!el.link) return;
    if (el.link.type === 'slide') {
      const n = parseInt(el.link.target, 10);
      if (Number.isFinite(n) && n >= 1) onNavigateSlide?.(n);
    } else if (el.link.type === 'board' && el.link.target) {
      onOpenPortalScene?.(el.link.target);
    } else if (el.link.type === 'url' && el.link.target) {
      window.open(
        /^https?:\/\//i.test(el.link.target) ? el.link.target : `https://${el.link.target}`,
        el.link.openInNewTab !== false ? '_blank' : '_self',
        'noopener,noreferrer'
      );
    }
  };

  const handleTableCellChange = (
    el: DeckCanvasElement,
    rowIdx: number,
    colIdx: number,
    value: string,
    isHeader = false
  ) => {
    if (!el.tableData) return;
    if (isHeader) {
      const nextHeaders = [...el.tableData.headers];
      nextHeaders[colIdx] = value;
      onUpdateElement(el.id, { tableData: { ...el.tableData, headers: nextHeaders } });
    } else {
      const nextRows = el.tableData.rows.map((r, ri) =>
        ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? value : c)) : r
      );
      onUpdateElement(el.id, { tableData: { ...el.tableData, rows: nextRows } });
    }
  };

  const handleTableCellClick = (e: React.MouseEvent, el: DeckCanvasElement, rowIdx: number, colIdx: number) => {
    if (interactiveMode || !el.tableData) return;
    const key = rowIdx < 0 ? `h:${colIdx}` : `${rowIdx}:${colIdx}`;
    if (e.shiftKey && activeTableSelection?.elementId === el.id && activeTableSelection.cells.length > 0) {
      const first = parseCellKey(activeTableSelection.cells[0]);
      if (first) {
        const rMin = Math.min(first.row, rowIdx);
        const rMax = Math.max(first.row, rowIdx);
        const cMin = Math.min(first.col, colIdx);
        const cMax = Math.max(first.col, colIdx);
        const rangeKeys: string[] = [];
        for (let r = rMin; r <= rMax; r++) {
          for (let c = cMin; c <= cMax; c++) {
            rangeKeys.push(r < 0 ? `h:${c}` : `${r}:${c}`);
          }
        }
        setActiveTableSelection({ elementId: el.id, cells: rangeKeys });
        return;
      }
    }
    setActiveTableSelection({ elementId: el.id, cells: [key] });
  };

  const startTableColResize = (e: React.PointerEvent, el: DeckCanvasElement, colIdx: number) => {
    if (interactiveMode || el.locked || el.positionLocked || !el.tableData) return;
    e.preventDefault();
    e.stopPropagation();
    const colCount = Math.max(1, el.tableData.headers.length);
    const baseWidths =
      el.tableColWidths && el.tableColWidths.length === colCount
        ? [...el.tableColWidths]
        : Array.from({ length: colCount }, () => 1 / colCount);
    const startClientX = e.clientX;
    const tablePxWidth = Math.max(80, el.width);
    onCommitElementHistory?.();

    const onMove = (me: PointerEvent) => {
      const deltaFrac = (me.clientX - startClientX) / (tablePxWidth * Math.max(0.1, scale));
      const pairSum = baseWidths[colIdx] + baseWidths[colIdx + 1];
      const minFrac = Math.min(0.12, pairSum * 0.25);
      const nextLeft = Math.max(minFrac, Math.min(pairSum - minFrac, baseWidths[colIdx] + deltaFrac));
      const nextRight = pairSum - nextLeft;
      const next = [...baseWidths];
      next[colIdx] = Math.round(nextLeft * 1000) / 1000;
      next[colIdx + 1] = Math.round(nextRight * 1000) / 1000;
      onUpdateElement(el.id, { tableColWidths: next });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Detect photo frame at logical (x, y) during drag-over or drop
  const findPhotoFrameAtPoint = useCallback(
    (lx: number, ly: number): DeckCanvasElement | null => {
      for (let i = elements.length - 1; i >= 0; i--) {
        const el = elements[i];
        if (!ownElementIds.has(el.id) || el.locked) continue;
        if (!el.isPhotoFrame) continue;
        if (lx >= el.x && lx <= el.x + el.width && ly >= el.y && ly <= el.y + el.height) {
          return el;
        }
      }
      return null;
    },
    [elements, ownElementIds]
  );

  // Active group sibling boundary when isolated inside a group
  const activeGroupOutline = useMemo(() => {
    if (!isolatedGroupMemberId) return null;
    const member = elements.find((e) => e.id === isolatedGroupMemberId);
    if (!member?.groupId) return null;
    const siblings = elements.filter((e) => e.groupId === member.groupId);
    if (siblings.length < 2) return null;
    const minX = Math.min(...siblings.map((s) => s.x));
    const minY = Math.min(...siblings.map((s) => s.y));
    const maxX = Math.max(...siblings.map((s) => s.x + s.width));
    const maxY = Math.max(...siblings.map((s) => s.y + s.height));
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }, [elements, isolatedGroupMemberId]);

  const slideComments = useMemo(
    () => (comments || []).filter((c) => c.slideId === slide.id),
    [comments, slide.id]
  );

  const slideCollaborators = useMemo(
    () => (collaborators || []).filter((c) => !c.slideId || c.slideId === slide.id),
    [collaborators, slide.id]
  );

  const scaledW = Math.round(canvasWidth * scale);
  const scaledH = Math.round(canvasHeight * scale);

  return (
    <div
      tabIndex={interactiveMode ? undefined : -1}
      className="relative select-none outline-none"
      style={{
        width: `${scaledW}px`,
        height: `${scaledH}px`,
        cursor: spaceHeld ? (isPanning ? 'grabbing' : 'grab') : commentPinMode ? 'crosshair' : undefined,
      }}
      onKeyDown={(e) => {
        if (interactiveMode) return;
        if (e.key === '/' && !editingTextId && !activeCropId && onOpenQuickActions && stageRef.current) {
          const target = e.target as HTMLElement | null;
          const tag = target?.tagName?.toLowerCase();
          if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
          e.preventDefault();
          const rect = stageRef.current.getBoundingClientRect();
          onOpenQuickActions(
            Math.round(rect.left + rect.width / 2),
            Math.round(rect.top + rect.height / 3),
            Math.round(canvasWidth / 2),
            Math.round(canvasHeight / 2)
          );
        }
      }}
      onTouchStart={(e) => {
        if (interactiveMode || e.touches.length !== 2 || !onZoomScaleChange) return;
        const [t1, t2] = [e.touches[0], e.touches[1]];
        pinchOriginRef.current = {
          dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
          startScale: scale,
        };
      }}
      onTouchMove={(e) => {
        if (interactiveMode || e.touches.length !== 2 || !pinchOriginRef.current || !onZoomScaleChange) return;
        e.preventDefault();
        const [t1, t2] = [e.touches[0], e.touches[1]];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const ratio = dist / Math.max(10, pinchOriginRef.current.dist);
        const nextScale = Math.max(0.2, Math.min(3.0, Math.round(pinchOriginRef.current.startScale * ratio * 100) / 100));
        onZoomScaleChange(nextScale);
      }}
      onTouchEnd={() => {
        pinchOriginRef.current = null;
      }}
      onDragOver={(e) => {
        if (interactiveMode) return;
        const hasAsset = e.dataTransfer.types.includes('application/x-calque-deck-asset');
        const hasFiles = e.dataTransfer.types.includes('Files');
        if (!hasAsset && !hasFiles) return;
        e.preventDefault();
        setIsDragOverFile(true);
        if (stageRef.current) {
          const rect = stageRef.current.getBoundingClientRect();
          const lx = (e.clientX - rect.left) / Math.max(0.1, scale);
          const ly = (e.clientY - rect.top) / Math.max(0.1, scale);
          const pf = findPhotoFrameAtPoint(lx, ly);
          setHoveredPhotoFrameId(pf?.id || null);
        }
      }}
      onDragLeave={() => {
        setIsDragOverFile(false);
        setHoveredPhotoFrameId(null);
      }}
      onDrop={async (e) => {
        if (interactiveMode || !stageRef.current) return;
        setIsDragOverFile(false);
        const rect = stageRef.current.getBoundingClientRect();
        const dropX = Math.round((e.clientX - rect.left) / Math.max(0.1, scale));
        const dropY = Math.round((e.clientY - rect.top) / Math.max(0.1, scale));
        const targetFrame = findPhotoFrameAtPoint(dropX, dropY);
        setHoveredPhotoFrameId(null);

        const rawAsset = e.dataTransfer.getData('application/x-calque-deck-asset');
        if (rawAsset) {
          e.preventDefault();
          try {
            const payload = JSON.parse(rawAsset) as {
              kind: 'element' | 'elements' | 'template-slide' | 'media' | 'photo-frame';
              element?: Partial<DeckCanvasElement>;
              elements?: DeckCanvasElement[];
              src?: string;
              alt?: string;
              slide?: DeckSlide;
            };

            if (targetFrame && (payload.kind === 'media' || payload.element?.kind === 'image') && (payload.src || payload.element?.src)) {
              const imgSrc = payload.src || payload.element?.src || '';
              onCommitElementHistory?.();
              onUpdateElement(targetFrame.id, {
                src: imgSrc,
                alt: payload.alt || payload.element?.alt || targetFrame.alt || 'Framed photo',
                objectFit: 'cover',
                cropX: 50,
                cropY: 50,
              });
              onSelectIds([targetFrame.id]);
              return;
            }

            if (payload.kind === 'template-slide' && payload.slide) {
              onInsertDroppedTemplateSlide?.(payload.slide);
              return;
            }

            if (payload.kind === 'elements' && Array.isArray(payload.elements) && payload.elements.length > 0) {
              const minX = Math.min(...payload.elements.map((el) => el.x));
              const minY = Math.min(...payload.elements.map((el) => el.y));
              const maxX = Math.max(...payload.elements.map((el) => el.x + el.width));
              const maxY = Math.max(...payload.elements.map((el) => el.y + el.height));
              const cx = (minX + maxX) / 2;
              const cy = (minY + maxY) / 2;
              const shifted = payload.elements.map((el) =>
                createDeckCanvasElement(el.kind, {
                  ...el,
                  id: undefined,
                  x: Math.round(el.x + (dropX - cx)),
                  y: Math.round(el.y + (dropY - cy)),
                })
              );
              commitInsertedElements(shifted, 'Dropped diagram');
              return;
            }

            if (payload.kind === 'media' && payload.src) {
              const w = 420;
              const h = 320;
              commitInsertedElements(
                [
                  createDeckCanvasElement('image', {
                    src: payload.src,
                    alt: payload.alt || 'Media',
                    x: Math.max(0, Math.round(dropX - w / 2)),
                    y: Math.max(0, Math.round(dropY - h / 2)),
                    width: w,
                    height: h,
                    objectFit: 'contain',
                  }),
                ],
                payload.alt || 'Dropped media'
              );
              return;
            }

            if ((payload.kind === 'element' || payload.kind === 'photo-frame') && payload.element) {
              const kind = payload.element.kind || 'shape';
              const base = createDeckCanvasElement(kind, payload.element);
              const centered = {
                ...base,
                x: Math.max(0, Math.round(dropX - base.width / 2)),
                y: Math.max(0, Math.round(dropY - base.height / 2)),
              };
              commitInsertedElements([centered], centered.name || 'Dropped item');
              return;
            }
          } catch {
            // Fall through to File drop
          }
        }

        const file = e.dataTransfer.files?.[0];
        if (!file || !file.type.startsWith('image/')) return;
        e.preventDefault();

        if (targetFrame) {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
          if (dataUrl) {
            const uploaded = await uploadBlobToServer({
              dataUrl,
              mimeType: file.type || 'image/png',
              fileName: file.name,
            });
            onCommitElementHistory?.();
            onUpdateElement(targetFrame.id, {
              src: uploaded?.url || dataUrl,
              alt: file.name,
              objectFit: 'cover',
              cropX: 50,
              cropY: 50,
            });
            onSelectIds([targetFrame.id]);
          }
          return;
        }

        if (onDropImageFile) {
          onDropImageFile(file, dropX, dropY);
        }
      }}
    >
      <div
        ref={stageRef}
        key={`${slide.id}-${previewTransitionKey}`}
        data-testid="deck-canvas-stage"
        onPointerDown={handleStagePointerDown}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute top-0 left-0 origin-top-left overflow-hidden rounded-[2px] ${
          isDragOverFile ? 'ring-2 ring-[var(--velum-accent-brand)]' : ''
        }`}
        style={{
          width: `${canvasWidth}px`,
          height: `${canvasHeight}px`,
          transform: `scale(${scale})`,
          background: bgCss,
          boxShadow: '0 2px 6px rgba(15,23,42,0.06), 0 24px 56px -18px rgba(15,23,42,0.16)',
          ...transitionAnim,
        }}
      >
        {/* Background Texture Overlay */}
        {effectiveSlide.backgroundTexture && effectiveSlide.backgroundTexture !== 'none' && (
          <div
            className="pointer-events-none absolute inset-0 z-[0]"
            style={{
              opacity: effectiveSlide.backgroundTexture === 'grain' ? 0.08 : 0.16,
              backgroundImage:
                effectiveSlide.backgroundTexture === 'dots'
                  ? 'radial-gradient(rgba(24,26,31,0.28) 1px, transparent 1px)'
                  : effectiveSlide.backgroundTexture === 'grid'
                    ? 'linear-gradient(to right, rgba(24,26,31,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,26,31,0.12) 1px, transparent 1px)'
                    : effectiveSlide.backgroundTexture === 'mesh'
                      ? 'radial-gradient(circle at 20% 20%, rgba(59,75,224,0.22), transparent 45%), radial-gradient(circle at 80% 75%, rgba(234,82,22,0.18), transparent 48%)'
                      : 'radial-gradient(rgba(24,26,31,0.25) 0.75px, transparent 0.75px)',
              backgroundSize:
                effectiveSlide.backgroundTexture === 'dots'
                  ? '24px 24px'
                  : effectiveSlide.backgroundTexture === 'grid'
                    ? '40px 40px'
                    : effectiveSlide.backgroundTexture === 'grain'
                      ? '6px 6px'
                      : undefined,
            }}
          />
        )}

        {/* Optional Rule-of-Thirds, Safe Margin & User Custom Draggable Guides */}
        {showGuides && !interactiveMode && (
          <div className="absolute inset-0 z-[990] pointer-events-none">
            <div
              className="absolute border border-dashed border-[var(--velum-accent-brand)]/45"
              style={{ inset: `${Math.round(canvasHeight * 0.06)}px ${Math.round(canvasWidth * 0.05)}px` }}
            />
            <div className="absolute top-0 bottom-0 left-1/3 w-px bg-[var(--velum-accent-brand)]/25" />
            <div className="absolute top-0 bottom-0 left-2/3 w-px bg-[var(--velum-accent-brand)]/25" />
            <div className="absolute left-0 right-0 top-1/3 h-px bg-[var(--velum-accent-brand)]/25" />
            <div className="absolute left-0 right-0 top-2/3 h-px bg-[var(--velum-accent-brand)]/25" />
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
                    const nextPos = Math.round(
                      Math.max(0, Math.min(g.axis === 'x' ? canvasWidth : canvasHeight, startPos + delta))
                    );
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
                className={`pointer-events-auto absolute ${
                  g.axis === 'x'
                    ? 'top-0 bottom-0 w-[5px] -ml-[2px] cursor-col-resize'
                    : 'left-0 right-0 h-[5px] -mt-[2px] cursor-row-resize'
                } flex items-center justify-center group`}
                style={g.axis === 'x' ? { left: `${g.pos}px` } : { top: `${g.pos}px` }}
              >
                <span
                  className={`${
                    g.axis === 'x' ? 'w-px h-full' : 'h-px w-full'
                  } bg-[var(--velum-danger)]/80 group-hover:bg-[var(--velum-danger)]`}
                />
              </div>
            ))}
          </div>
        )}

        {/* Print Bleed & Crop Marks Overlay */}
        {showBleed &&
          !interactiveMode &&
          (() => {
            const bleed = Math.round(Math.min(canvasWidth, canvasHeight) * 0.03);
            return (
              <div className="pointer-events-none absolute inset-0 z-[991]">
                <div className="absolute border border-dashed border-[var(--velum-danger)]/75" style={{ inset: `${bleed}px` }} />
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
                  <div
                    key={`cm-${i}`}
                    className="absolute bg-[var(--velum-danger)]/80"
                    style={{ left: m.l, top: m.t, width: m.w, height: m.h }}
                  />
                ))}
              </div>
            );
          })()}

        {!hasFreeElements && (
          <div className="absolute inset-0">
            <DeckSlideStage
              slide={effectiveSlide}
              slideNumber={slideNumber}
              totalSlides={totalSlides}
              allScenes={allScenes}
              brandKit={brandKit}
              viewFormat={viewFormat}
              isPresenting={interactiveMode}
              presenterBuildStep={presenterBuildStep}
              onVotePoll={onVotePoll}
              onSubmitWord={onSubmitWord}
              onOpenPortalScene={onOpenPortalScene}
              onRequestPickPortal={onRequestPickPortal}
              onUpdateSlide={onUpdateSlide}
            />
          </div>
        )}

        {/* Group outline when editing/selecting a single child inside a group */}
        {activeGroupOutline && !interactiveMode && (
          <div
            className="pointer-events-none absolute border border-dashed border-[var(--velum-accent-brand)]/55 z-[992]"
            style={{
              left: `${activeGroupOutline.x}px`,
              top: `${activeGroupOutline.y}px`,
              width: `${activeGroupOutline.width}px`,
              height: `${activeGroupOutline.height}px`,
            }}
          />
        )}

        {renderItems.map(({ el, fadeMultiplier, key }) => {
          const isMasterInherited = !slide.isMaster && !ownElementIds.has(el.id);
          const isSelected = !interactiveMode && !isMasterInherited && selectedIds.includes(el.id);
          const isEditing = !interactiveMode && !isMasterInherited && editingTextId === el.id;
          const isCropping = !interactiveMode && !isMasterInherited && activeCropId === el.id;
          const isHovered =
            !interactiveMode &&
            !isMasterInherited &&
            hoveredId === el.id &&
            !isSelected &&
            !isEditing &&
            !isCropping;
          const isPhotoDropTarget = hoveredPhotoFrameId === el.id;

          const hiddenByStep =
            interactiveMode &&
            Boolean(el.animation) &&
            el.animation!.enter !== 'none' &&
            (el.animation!.trigger || 'on-click') === 'on-click' &&
            el.animation!.order > presenterBuildStep;

          const motion =
            motionPlayheadSec !== null ? evaluateElementMotionAtTime(el, sceneDuration, motionPlayheadSec) : null;
          if (motion && !motion.visible) return null;

          let curveOffset = { dx: 0, dy: 0, angleDeg: 0 };
          if (motionPlayheadSec !== null && el.motionCurve?.points?.length) {
            const startS = el.animation?.startSec ?? 0;
            const endS = el.animation?.endSec ?? sceneDuration;
            const span = Math.max(0.2, endS - startS);
            const prog = Math.max(0, Math.min(1, (motionPlayheadSec - startS) / span));
            curveOffset = evaluateMotionCurveAtProgress(el.motionCurve, prog);
          }

          const totalOffX = (motion?.offsetX || 0) + curveOffset.dx;
          const totalOffY = (motion?.offsetY || 0) + curveOffset.dy;
          const totalRot = (el.rotation || 0) + (motion?.rotationDeg || 0) + curveOffset.angleDeg;

          const transformParts = [
            totalOffX || totalOffY ? `translate(${totalOffX.toFixed(1)}px, ${totalOffY.toFixed(1)}px)` : '',
            totalRot ? `rotate(${totalRot}deg)` : '',
            motion && motion.scale !== 1 ? `scale(${motion.scale.toFixed(3)})` : '',
          ]
            .filter(Boolean)
            .join(' ');

          const baseStyle: React.CSSProperties = {
            position: 'absolute',
            left: `${el.x}px`,
            top: `${el.y}px`,
            width: `${el.width}px`,
            height: `${el.height}px`,
            transform: transformParts || undefined,
            opacity: hiddenByStep
              ? 0
              : (motion ? motion.opacity : (el.opacity ?? 100) / 100) * fadeMultiplier,
            mixBlendMode: el.blendMode || 'normal',
            filter: motion && motion.blurPx > 0.2 ? `blur(${motion.blurPx.toFixed(1)}px)` : undefined,
            zIndex: el.zIndex ?? 1,
            pointerEvents: isMasterInherited && !interactiveMode ? 'none' : undefined,
            cursor: interactiveMode
              ? el.link
                ? 'pointer'
                : 'default'
              : spaceHeld
                ? 'grab'
                : isCropping
                  ? 'grab'
                  : el.locked
                    ? 'not-allowed'
                    : isEditing
                      ? 'text'
                      : el.positionLocked
                        ? 'default'
                        : 'move',
            transition: interactiveMode ? 'opacity 280ms ease-out, transform 280ms ease-out' : undefined,
          };

          const handleSize = Math.max(8, Math.round(10 / Math.max(0.45, scale)));
          const halfH = Math.round(handleSize / 2);
          const resolvedSrc = resolveMediaSrc(el.src);
          const resolvedPoster = resolveMediaSrc(el.videoPoster);

          return (
            <div
              key={key}
              data-testid={`deck-el-${el.id}`}
              style={baseStyle}
              onPointerEnter={() => {
                if (!interactiveMode && !isMasterInherited) setHoveredId(el.id);
              }}
              onPointerLeave={() => {
                if (hoveredId === el.id) setHoveredId(null);
              }}
              onPointerDown={(e) => handleElementPointerDown(e, el)}
              onContextMenu={(e) => {
                if (interactiveMode || isMasterInherited) return;
                e.preventDefault();
                e.stopPropagation();
                onSelectIds([el.id]);
                setContextMenu({ x: e.clientX, y: e.clientY, elId: el.id });
              }}
              onClick={(e) => {
                if (interactiveMode && el.link) {
                  e.stopPropagation();
                  handleElementLinkClick(el);
                }
              }}
              onDoubleClick={(e) => {
                if (interactiveMode || isMasterInherited) return;
                e.stopPropagation();
                if (el.groupId && isolatedGroupMemberId !== el.id) {
                  setIsolatedGroupMemberId(el.id);
                  onSelectIds([el.id]);
                  return;
                }
                if (el.kind === 'image' && !el.locked) {
                  onSelectIds([el.id]);
                  setActiveCropId(el.id);
                  return;
                }
                if ((el.kind === 'text' || el.kind === 'link' || el.kind === 'shape') && !el.locked) {
                  onSelectIds([el.id]);
                  onStartEditText(el.id);
                }
              }}
            >
              {el.kind === 'text' &&
                (isEditing ? (
                  <DeckRichTextEditor
                    ref={richTextEditorRef}
                    element={el}
                    onChange={(nextText, nextSpans) => {
                      if (onCommitRichText) {
                        onCommitRichText(el.id, nextText, nextSpans);
                      } else {
                        onUpdateElement(el.id, { text: nextText, richSpans: nextSpans });
                      }
                    }}
                    onCommitTextAndSpans={(nextText, nextSpans) => {
                      if (onCommitRichText) {
                        onCommitRichText(el.id, nextText, nextSpans);
                      } else {
                        onUpdateElement(el.id, { text: nextText, richSpans: nextSpans });
                      }
                    }}
                    onExit={() => onStartEditText(null)}
                  />
                ) : (
                  <DeckRichTextRenderer
                    element={el}
                    motionPlayheadSec={motionPlayheadSec}
                    showOverflowBadge={!interactiveMode}
                  />
                ))}

              {el.kind === 'shape' &&
                (() => {
                  const fillCss = el.gradient
                    ? `linear-gradient(${el.gradient.angle}deg, ${el.gradient.from}, ${el.gradient.to})`
                    : el.fill || '#e8ecfb';
                  const dashArray =
                    el.strokeDash === 'dotted'
                      ? '3 6'
                      : el.strokeDash === 'dashed' || el.shapeType === 'divider'
                        ? '12 8'
                        : undefined;

                  if (el.shapeType === 'line' || el.shapeType === 'arrow' || el.shapeType === 'divider') {
                    return (
                      <svg
                        className="w-full h-full overflow-visible"
                        viewBox={`0 0 ${el.width} ${el.height}`}
                        preserveAspectRatio="none"
                      >
                        <line
                          x1="0"
                          y1={el.height / 2}
                          x2={el.width - (el.shapeType === 'arrow' ? 16 : 0)}
                          y2={el.height / 2}
                          stroke={el.stroke || el.fill || '#181a1f'}
                          strokeWidth={Math.max(2, el.strokeWidth || (el.shapeType === 'divider' ? 2 : 4))}
                          strokeDasharray={dashArray}
                          strokeLinecap="round"
                        />
                        {el.shapeType === 'arrow' && (
                          <polygon
                            points={`${el.width},${el.height / 2} ${el.width - 18},${el.height / 2 - 10} ${el.width - 18},${el.height / 2 + 10}`}
                            fill={el.stroke || el.fill || '#181a1f'}
                          />
                        )}
                      </svg>
                    );
                  }
                  if (
                    el.shapeType === 'triangle' ||
                    el.shapeType === 'diamond' ||
                    el.shapeType === 'star' ||
                    el.shapeType === 'badge' ||
                    el.shapeType === 'bubble'
                  ) {
                    const pts =
                      el.shapeType === 'triangle'
                        ? '50,3 97,97 3,97'
                        : el.shapeType === 'diamond'
                          ? '50,3 97,50 50,97 3,50'
                          : el.shapeType === 'star'
                            ? '50,4 63,36 97,38 71,60 79,94 50,75 21,94 29,60 3,38 37,36'
                            : '50,2 62,15 79,11 84,28 98,37 92,53 98,69 83,77 77,94 60,90 50,98 40,90 23,94 17,77 2,69 8,53 2,37 16,28 21,11 38,15';
                    return (
                      <div className="relative w-full h-full flex items-center justify-center">
                        {el.shapeType === 'bubble' ? (
                          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 120 100" preserveAspectRatio="none">
                            <path
                              d="M12,6 H108 Q116,6 116,14 V68 Q116,76 108,76 H40 L18,95 L22,76 H12 Q4,76 4,68 V14 Q4,6 12,6 Z"
                              fill={el.fill || '#e8ecfb'}
                              stroke={el.strokeWidth ? el.stroke || '#181a1f' : undefined}
                              strokeWidth={el.strokeWidth || 0}
                              strokeDasharray={dashArray}
                            />
                          </svg>
                        ) : (
                          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                            <polygon
                              points={pts}
                              fill={el.fill || '#e8ecfb'}
                              stroke={el.strokeWidth ? el.stroke || '#181a1f' : undefined}
                              strokeWidth={el.strokeWidth || 0}
                              strokeDasharray={dashArray}
                            />
                          </svg>
                        )}
                        {isEditing ? (
                          <input
                            autoFocus
                            value={el.label || ''}
                            onChange={(e) => onUpdateElement(el.id, { label: e.target.value })}
                            onBlur={() => onStartEditText(null)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter' || e.key === 'Escape') onStartEditText(null);
                            }}
                            className="relative z-10 w-[80%] bg-transparent text-center outline-none"
                            style={{
                              fontFamily: fontStack(el.fontFamily),
                              fontSize: `${el.fontSize || 20}px`,
                              color: el.color || '#181a1f',
                              fontWeight: 600,
                            }}
                          />
                        ) : (
                          el.label && (
                            <span
                              className="relative z-10 text-center px-3"
                              style={{
                                fontFamily: fontStack(el.fontFamily),
                                fontSize: `${el.fontSize || 20}px`,
                                color: el.color || '#181a1f',
                                fontWeight: 600,
                              }}
                            >
                              {el.label}
                            </span>
                          )
                        )}
                      </div>
                    );
                  }
                  return (
                    <div
                      className="w-full h-full flex items-center justify-center p-4 overflow-hidden"
                      style={{
                        background: fillCss,
                        border: el.strokeWidth
                          ? `${el.strokeWidth}px ${el.strokeDash || 'solid'} ${el.stroke || '#181a1f'}`
                          : undefined,
                        borderRadius:
                          el.shapeType === 'circle'
                            ? '50%'
                            : el.shapeType === 'pill'
                              ? '9999px'
                              : el.shapeType === 'arch'
                                ? '999px 999px 14px 14px'
                                : `${el.borderRadius ?? 12}px`,
                        boxShadow: el.shadow ? '0 22px 48px -16px rgba(20,24,31,0.22)' : undefined,
                      }}
                    >
                      {isEditing ? (
                        <input
                          autoFocus
                          value={el.label || ''}
                          onChange={(e) => onUpdateElement(el.id, { label: e.target.value })}
                          onBlur={() => onStartEditText(null)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' || e.key === 'Escape') onStartEditText(null);
                          }}
                          className="w-full bg-transparent text-center outline-none"
                          style={{
                            fontFamily: fontStack(el.fontFamily),
                            fontSize: `${el.fontSize || 20}px`,
                            color: el.color || '#181a1f',
                            fontWeight: 500,
                          }}
                        />
                      ) : (
                        el.label && (
                          <span
                            className="text-center break-words"
                            style={{
                              fontFamily: fontStack(el.fontFamily),
                              fontSize: `${el.fontSize || 20}px`,
                              color: el.color || '#181a1f',
                              fontWeight: 500,
                            }}
                          >
                            {el.label}
                          </span>
                        )
                      )}
                    </div>
                  );
                })()}

              {el.kind === 'image' && (
                <>
                  {/* Crop exterior ghost spill when in visual crop mode */}
                  {isCropping && resolvedSrc && (
                    <div
                      className="pointer-events-none absolute -inset-6 overflow-visible opacity-35"
                      aria-hidden="true"
                    >
                      <img
                        src={resolvedSrc}
                        alt=""
                        draggable={false}
                        className="w-full h-full"
                        style={{
                          objectFit: el.objectFit || 'cover',
                          objectPosition: `${el.cropX ?? 50}% ${el.cropY ?? 50}%`,
                          transform: `${el.flipX ? 'scaleX(-1) ' : ''}scale(${(el.imageZoom || 1) * 1.15})`,
                          filter: compileDeckImageFilter(el.filters),
                        }}
                      />
                      <div className="absolute inset-0 bg-[var(--velum-bg)]/45" />
                    </div>
                  )}

                  <div
                    className={`w-full h-full overflow-hidden ${isCropping ? '' : 'pointer-events-none'} ${
                      el.isPhotoFrame && !resolvedSrc ? 'bg-[var(--velum-surface-muted)] flex items-center justify-center border border-dashed border-[var(--velum-border-strong)]' : ''
                    }`}
                    style={{
                      borderRadius:
                        el.maskShape && el.maskShape !== 'none' ? undefined : `${el.borderRadius ?? 0}px`,
                      clipPath: getImageMaskClipPath(el.maskShape),
                      boxShadow: el.shadow ? '0 22px 48px -16px rgba(20,24,31,0.22)' : undefined,
                    }}
                  >
                    {resolvedSrc ? (
                      <img
                        src={resolvedSrc}
                        alt={el.alt || ''}
                        draggable={false}
                        className="w-full h-full pointer-events-none"
                        style={{
                          objectFit: el.objectFit || 'contain',
                          objectPosition: `${el.cropX ?? 50}% ${el.cropY ?? 50}%`,
                          transform:
                            `${el.flipX ? 'scaleX(-1) ' : ''}${
                              el.imageZoom && el.imageZoom !== 1 ? `scale(${el.imageZoom})` : ''
                            }`.trim() || undefined,
                          filter: compileDeckImageFilter(el.filters),
                        }}
                      />
                    ) : (
                      <span className="text-[14px] font-medium text-[var(--velum-ink-muted)] px-4 text-center">
                        Drop image into frame
                      </span>
                    )}
                  </div>

                  {/* Canva x Apple Photos Crop Overlay (52% dimmed bleed, white L-brackets, rule-of-thirds, aspect pills) */}
                  {isCropping && (
                    <ImageCropOverlay
                      element={el}
                      scale={scale}
                      onUpdate={(patch) => onUpdateElement(el.id, patch)}
                      onDone={() => setActiveCropId(null)}
                      onCancel={() => setActiveCropId(null)}
                    />
                  )}
                </>
              )}

              {el.kind === 'qr' && (
                <div
                  className="w-full h-full p-2.5 flex items-center justify-center overflow-hidden shadow-xs"
                  style={{ backgroundColor: el.fill || '#ffffff', borderRadius: `${el.borderRadius ?? 12}px` }}
                  dangerouslySetInnerHTML={{
                    __html: buildQrSvgString(el.qrValue || 'https://calque.app', {
                      fg: el.color || '#181a1f',
                      bg: el.fill || '#ffffff',
                    }),
                  }}
                />
              )}

              {el.kind === 'icon' &&
                (() => {
                  const def =
                    DECK_VECTOR_ICON_MAP.get(el.iconName || 'Sparkles') ||
                    DECK_VECTOR_ICON_MAP.get('Sparkles')!;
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

              {el.kind === 'chart' && el.chartData && (() => {
                const darkSlide = isDarkHex(getSlideBgColor(slide));
                const rawFill = (el.fill || '').trim().toLowerCase();
                const isDefaultLight = !rawFill || rawFill === '#ffffff' || rawFill === '#fff';
                const adaptiveDark = darkSlide && isDefaultLight;
                return (
                  <div
                    className={`w-full h-full overflow-hidden ${adaptiveDark ? 'deck-chart-dark' : ''}`}
                    style={{
                      backgroundColor: adaptiveDark ? 'rgba(255, 255, 255, 0.06)' : (el.fill || '#ffffff'),
                      border: adaptiveDark
                        ? '1px solid rgba(255, 255, 255, 0.14)'
                        : `${el.strokeWidth ?? 1}px solid ${el.stroke || '#e2e4e8'}`,
                      borderRadius: `${el.borderRadius ?? 14}px`,
                    }}
                  >
                    <CanvasChartSvg chart={el.chartData} darkSlide={adaptiveDark} />
                  </div>
                );
              })()}

              {el.kind === 'video' && (
                <div
                  className="w-full h-full overflow-hidden flex items-center justify-center bg-[#0f1117] text-white"
                  style={{ borderRadius: `${el.borderRadius ?? 12}px` }}
                >
                  {resolvedSrc ? (
                    <DeckVideoPlayer
                      src={resolvedSrc}
                      poster={resolvedPoster || undefined}
                      loop={el.videoLoop !== false}
                      muted={el.videoMuted !== false}
                      autoPlay={Boolean(el.videoAutoplay)}
                      controls={Boolean(interactiveMode)}
                      speed={el.videoSpeed ?? 1}
                      startSec={el.videoStartSec ?? 0}
                      endSec={el.videoEndSec}
                      volume={el.videoVolume ?? 80}
                      captionsSrt={el.videoCaptionsSrt}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="p-6 text-center space-y-1.5">
                      <div className="text-[18px] font-semibold">Video clip</div>
                      <div className="text-[13px] opacity-70">
                        Upload an MP4/WebM or paste a URL in the right inspector
                      </div>
                    </div>
                  )}
                </div>
              )}

              {el.kind === 'table' &&
                el.tableData &&
                (() => {
                  const colCount = Math.max(1, el.tableData.headers.length);
                  const colWidths =
                    el.tableColWidths && el.tableColWidths.length === colCount
                      ? el.tableColWidths
                      : Array.from({ length: colCount }, () => 1 / colCount);
                  const borderPreset = el.tableBorderPreset || 'all';
                  const borderColor = el.tableBorderColor || 'rgba(0,0,0,0.1)';
                  const cellBorderCls =
                    borderPreset === 'none'
                      ? 'border-0'
                      : borderPreset === 'horizontal'
                        ? 'border-b border-r-0'
                        : borderPreset === 'minimal'
                          ? 'border-b border-r-0'
                          : 'border-b border-r last:border-r-0';
                  const isActiveTable = activeTableSelection?.elementId === el.id;

                  return (
                    <div
                      className="w-full h-full overflow-hidden"
                      style={{
                        backgroundColor: el.fill || '#ffffff',
                        border:
                          borderPreset === 'none'
                            ? 'none'
                            : `${el.strokeWidth ?? 1}px solid ${el.tableBorderColor || el.stroke || '#e2e4e8'}`,
                        borderRadius: `${el.borderRadius ?? 10}px`,
                        color: el.color || '#181a1f',
                        fontFamily: fontStack(el.fontFamily),
                      }}
                    >
                      <table className="w-full h-full border-collapse table-fixed" style={{ fontSize: `${el.fontSize || 16}px` }}>
                        <colgroup>
                          {colWidths.map((w, ci) => (
                            <col key={ci} style={{ width: `${Math.round(w * 1000) / 10}%` }} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr style={{ backgroundColor: el.tableHeaderBg || 'rgba(24,26,31,0.055)' }}>
                            {el.tableMergeHeader ? (
                              <th
                                colSpan={el.tableData.headers.length}
                                className="border-b p-0 text-center font-semibold"
                                style={{ borderColor }}
                              >
                                {interactiveMode ? (
                                  <div className="px-4 py-2.5">{el.tableData.headers[0]}</div>
                                ) : (
                                  <input
                                    type="text"
                                    value={el.tableData.headers[0]}
                                    aria-label="Merged table header"
                                    onPointerDown={(e) => {
                                      if (isSelected) e.stopPropagation();
                                    }}
                                    onChange={(e) => handleTableCellChange(el, -1, 0, e.target.value, true)}
                                    className="w-full bg-transparent px-4 py-2.5 text-center font-semibold outline-none focus:bg-blue-500/5"
                                  />
                                )}
                              </th>
                            ) : (
                              el.tableData.headers.map((h, ci) => {
                                const cellKey = `h:${ci}`;
                                const cStyle = el.tableCellStyles?.[cellKey];
                                if (cStyle?.hiddenByMerge) return null;
                                const cellSel = isActiveTable && activeTableSelection?.cells.includes(cellKey);
                                return (
                                  <th
                                    key={ci}
                                    colSpan={cStyle?.colSpan}
                                    rowSpan={cStyle?.rowSpan}
                                    onClick={(e) => handleTableCellClick(e, el, -1, ci)}
                                    className={`relative ${cellBorderCls} p-0 font-semibold ${
                                      cellSel ? 'ring-2 ring-inset ring-[var(--velum-accent-brand)]' : ''
                                    }`}
                                    style={{
                                      borderColor,
                                      textAlign: cStyle?.align || 'left',
                                      backgroundColor: cStyle?.bg,
                                      color: cStyle?.color,
                                    }}
                                  >
                                    {interactiveMode ? (
                                      <div className="px-4 py-2.5 truncate">{h}</div>
                                    ) : (
                                      <input
                                        type="text"
                                        value={h}
                                        aria-label={`Table header ${ci + 1}`}
                                        onPointerDown={(e) => {
                                          if (isSelected) e.stopPropagation();
                                        }}
                                        onChange={(e) => handleTableCellChange(el, -1, ci, e.target.value, true)}
                                        style={{ textAlign: cStyle?.align || 'left' }}
                                        className="w-full bg-transparent px-4 py-2.5 font-semibold outline-none focus:bg-blue-500/5"
                                      />
                                    )}
                                    {!interactiveMode && isSelected && !el.locked && !el.positionLocked && ci < colCount - 1 && (
                                      <div
                                        role="separator"
                                        aria-orientation="vertical"
                                        title="Drag to resize column"
                                        onPointerDown={(ev) => startTableColResize(ev, el, ci)}
                                        className="absolute top-0 bottom-0 -right-1 w-2 cursor-col-resize z-10 hover:bg-[var(--velum-accent-brand)]/40"
                                      />
                                    )}
                                  </th>
                                );
                              })
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {el.tableData.rows.map((row, ri) => (
                            <tr
                              key={ri}
                              style={{
                                backgroundColor:
                                  el.tableStriped && ri % 2 === 1 ? 'rgba(24,26,31,0.03)' : 'transparent',
                              }}
                            >
                              {row.map((cell, ci) => {
                                const cellKey = `${ri}:${ci}`;
                                const cStyle = el.tableCellStyles?.[cellKey];
                                if (cStyle?.hiddenByMerge) return null;
                                const cellSel = isActiveTable && activeTableSelection?.cells.includes(cellKey);
                                return (
                                  <td
                                    key={ci}
                                    colSpan={cStyle?.colSpan}
                                    rowSpan={cStyle?.rowSpan}
                                    onClick={(e) => handleTableCellClick(e, el, ri, ci)}
                                    className={`${cellBorderCls} last:border-b-0 p-0 ${
                                      cellSel ? 'ring-2 ring-inset ring-[var(--velum-accent-brand)]' : ''
                                    }`}
                                    style={{
                                      borderColor,
                                      textAlign: cStyle?.align || 'left',
                                      backgroundColor: cStyle?.bg,
                                      color: cStyle?.color,
                                      fontWeight: cStyle?.bold ? 600 : undefined,
                                    }}
                                  >
                                    {interactiveMode ? (
                                      <div className="px-4 py-2.5 truncate">{cell}</div>
                                    ) : (
                                      <input
                                        type="text"
                                        data-cell={`${el.id}-${ri}-${ci}`}
                                        value={cell}
                                        aria-label={`Row ${ri + 1} column ${ci + 1}`}
                                        onPointerDown={(e) => {
                                          if (isSelected) e.stopPropagation();
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const nextInput = e.currentTarget
                                              .closest('table')
                                              ?.querySelector<HTMLInputElement>(
                                                `input[data-cell="${el.id}-${ri + 1}-${ci}"]`
                                              );
                                            nextInput?.focus();
                                          }
                                        }}
                                        onChange={(e) => handleTableCellChange(el, ri, ci, e.target.value)}
                                        style={{
                                          textAlign: cStyle?.align || 'left',
                                          fontWeight: cStyle?.bold ? 600 : undefined,
                                        }}
                                        className="w-full bg-transparent px-4 py-2.5 outline-none focus:bg-blue-500/5"
                                      />
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {/* Notion x Canva hover edge + rails to add rows/columns inline */}
                      {!interactiveMode && isSelected && !el.locked && el.tableData && (
                        <>
                          <button
                            type="button"
                            data-testid={`deck-table-add-col-rail-${el.id}`}
                            title="Add column"
                            aria-label="Add table column"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              const td = el.tableData!;
                              onUpdateElement(el.id, {
                                tableData: {
                                  ...td,
                                  headers: [...td.headers, `Col ${td.headers.length + 1}`],
                                  rows: td.rows.map((r) => [...r, '']),
                                },
                              });
                            }}
                            className="deck-tactile-btn absolute top-1 bottom-1 -right-6 w-4 rounded-[4px] bg-[var(--velum-surface-muted)]/90 hover:bg-[var(--velum-accent-brand)] hover:text-white border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] text-[12px] font-semibold flex items-center justify-center opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            data-testid={`deck-table-add-row-rail-${el.id}`}
                            title="Add row"
                            aria-label="Add table row"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              const td = el.tableData!;
                              onUpdateElement(el.id, {
                                tableData: {
                                  ...td,
                                  rows: [...td.rows, td.headers.map(() => '')],
                                },
                              });
                            }}
                            className="deck-tactile-btn absolute left-1 right-1 -bottom-6 h-4 rounded-[4px] bg-[var(--velum-surface-muted)]/90 hover:bg-[var(--velum-accent-brand)] hover:text-white border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] text-[12px] font-semibold flex items-center justify-center opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                          >
                            +
                          </button>
                        </>
                      )}
                    </div>
                  );
                })()}

              {el.kind === 'link' && (
                <div
                  className="w-full h-full flex items-center justify-center px-5"
                  style={{
                    backgroundColor: el.fill || '#181a1f',
                    color: el.color || '#ffffff',
                    borderRadius: `${el.borderRadius ?? 999}px`,
                    fontFamily: fontStack(el.fontFamily),
                    fontSize: `${el.fontSize || 17}px`,
                    fontWeight: el.fontWeight || 500,
                  }}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      value={el.text || ''}
                      onChange={(e) => onUpdateElement(el.id, { text: e.target.value })}
                      onBlur={() => onStartEditText(null)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter' || e.key === 'Escape') onStartEditText(null);
                      }}
                      className="w-full bg-transparent text-center outline-none text-inherit"
                    />
                  ) : (
                    <span className="truncate">{el.text || 'Open link'}</span>
                  )}
                </div>
              )}

              {el.kind === 'portal' &&
                (() => {
                  const summary = resolveLivePortalSummary(allScenes.find((s) => s.id === el.portalSceneId));
                  return (
                    <div
                      className="w-full h-full rounded-[16px] border border-[#dce0e8] bg-white p-8 flex flex-col justify-between shadow-xs"
                      style={{ borderRadius: `${el.borderRadius ?? 16}px` }}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#3b4be0]">
                            Live {summary?.appName || 'Calque'} Portal
                          </div>
                          <div className="text-[32px] font-semibold text-[#181a1f] mt-1">
                            {summary?.title || 'Select a linked board'}
                          </div>
                        </div>
                        {el.portalSceneId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenPortalScene?.(el.portalSceneId!);
                            }}
                            className="h-10 px-4 rounded-full bg-[#181a1f] text-white text-[15px] font-medium cursor-pointer"
                          >
                            Open live →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

              {/* Hover Outline & Photo Frame Drop Zone Highlight */}
              {(isHovered || isPhotoDropTarget) && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    border: `${Math.max(1, 1.5 / Math.max(0.45, scale))}px ${
                      isPhotoDropTarget ? 'dashed' : 'solid'
                    } var(--velum-accent-brand)`,
                    backgroundColor: isPhotoDropTarget ? 'var(--velum-accent-brand-soft)' : undefined,
                  }}
                />
              )}

              {/* Selection Ring, Padlock Badge, Resize Handles & Rotation Handle */}
              {isSelected && !isCropping && (
                <>
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ border: `${Math.max(1.5, 1.5 / Math.max(0.45, scale))}px solid var(--velum-accent-brand)` }}
                  />
                  {(el.locked || el.positionLocked) && (
                    <div
                      data-testid={`deck-el-lock-badge-${el.id}`}
                      title={el.locked ? 'Locked' : 'Position locked — text & style editable'}
                      className="pointer-events-none absolute -top-2.5 -right-2.5 h-5 px-1.5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-[var(--velum-ink)] shadow-xs inline-flex items-center gap-0.5 text-[10px] font-medium"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      {el.positionLocked && !el.locked && <span>Pos</span>}
                    </div>
                  )}
                  {!el.locked && !el.positionLocked && selectedIds.length === 1 && (() => {
                    const inv = Math.max(0.45, scale);
                    const cornerSize = Math.round(11 / inv);
                    const pillLen = Math.round(20 / inv);
                    const pillThick = Math.max(4, Math.round(5.5 / inv));
                    const showEdgeBars = el.width * scale >= 42 && el.height * scale >= 42;
                    return (
                    <>
                      {/* Canva floating bottom Rotate button (never hits top toolbar) */}
                      <button
                        type="button"
                        data-testid={`deck-rotate-handle-${el.id}`}
                        aria-label="Rotate element"
                        title="Drag to rotate (Shift snaps 15°)"
                        onPointerDown={(e) => handleRotateDown(e, el)}
                        className="deck-handle-circle absolute left-1/2 -translate-x-1/2 rounded-full flex items-center justify-center text-[#181a1f] cursor-grab active:cursor-grabbing z-20"
                        style={{
                          bottom: `${-38 / inv}px`,
                          width: `${Math.round(26 / inv)}px`,
                          height: `${Math.round(26 / inv)}px`,
                        }}
                      >
                        <IconRotateHandle size={Math.round(13 / inv)} />
                      </button>
                      {dragState?.mode === 'rotate' && dragState.elementId === el.id && liveRotationDeg !== null && (
                        <div
                          data-testid="deck-rotate-degree-pill"
                          className="pointer-events-none absolute left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-[5px] bg-[#14171f] text-white font-mono font-semibold tabular-nums whitespace-nowrap shadow-md"
                          style={{
                            bottom: `${-66 / inv}px`,
                            fontSize: `${Math.round(11 / inv)}px`,
                          }}
                        >
                          {liveRotationDeg}°
                        </div>
                      )}
                      {/* 4 Always-White Circular Corner Handles (Light & Dark crisp) */}
                      {(
                        [
                          { d: 'nw', x: 0, y: 0, c: 'nwse-resize' },
                          { d: 'ne', x: '100%', y: 0, c: 'nesw-resize' },
                          { d: 'se', x: '100%', y: '100%', c: 'nwse-resize' },
                          { d: 'sw', x: 0, y: '100%', c: 'nesw-resize' },
                        ] as const
                      ).map((h) => (
                        <div
                          key={h.d}
                          onPointerDown={(e) => handleResizeDown(e, el, h.d)}
                          className="deck-handle-circle absolute rounded-full z-10"
                          style={{
                            left: h.x,
                            top: h.y,
                            width: `${cornerSize}px`,
                            height: `${cornerSize}px`,
                            marginLeft: `${-cornerSize / 2}px`,
                            marginTop: `${-cornerSize / 2}px`,
                            cursor: h.c,
                          }}
                        />
                      ))}
                      {/* 4 Canva Always-White Pill Edge Bars */}
                      {showEdgeBars && (
                        [
                          { d: 'n', x: '50%', y: 0, w: pillLen, h: pillThick, c: 'ns-resize' },
                          { d: 's', x: '50%', y: '100%', w: pillLen, h: pillThick, c: 'ns-resize' },
                          { d: 'e', x: '100%', y: '50%', w: pillThick, h: pillLen, c: 'ew-resize' },
                          { d: 'w', x: 0, y: '50%', w: pillThick, h: pillLen, c: 'ew-resize' },
                        ] as const
                      ).map((b) => (
                        <div
                          key={b.d}
                          onPointerDown={(e) => handleResizeDown(e, el, b.d)}
                          className="deck-handle-pill absolute rounded-full z-10"
                          style={{
                            left: b.x,
                            top: b.y,
                            width: `${b.w}px`,
                            height: `${b.h}px`,
                            marginLeft: `${-b.w / 2}px`,
                            marginTop: `${-b.h / 2}px`,
                            cursor: b.c,
                          }}
                        />
                      ))}
                      {/* Compact Dimension Badge shown prominently during active resize/drag */}
                      <div
                        className={`absolute left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-[5px] bg-[var(--velum-accent-brand)] text-white font-medium tabular-nums whitespace-nowrap pointer-events-none transition-opacity duration-150 ${
                          dragState?.elementId === el.id ? 'opacity-100 shadow-sm' : 'opacity-80'
                        }`}
                        style={{
                          top: `${-26 / inv}px`,
                          fontSize: `${Math.round(10.5 / inv)}px`,
                        }}
                      >
                        {Math.round(el.width)} × {Math.round(el.height)}
                      </div>
                    </>
                    );
                  })()}
                </>
              )}
            </div>
          );
        })}

        {/* Existing Motion Curve Trajectories Preview */}
        {!interactiveMode &&
          elements
            .filter(
              (el) =>
                el.motionCurve &&
                el.motionCurve.points.length >= 2 &&
                (selectedIds.includes(el.id) ||
                  drawingMotionCurveForId === el.id ||
                  motionPlayheadSec !== null)
            )
            .map((el) => {
              const cx = el.x + el.width / 2;
              const cy = el.y + el.height / 2;
              const pts = el.motionCurve!.points.map((p) => `${cx + p.x},${cy + p.y}`).join(' ');
              const last = el.motionCurve!.points[el.motionCurve!.points.length - 1];
              return (
                <svg
                  key={`mc-${el.id}`}
                  className="pointer-events-none absolute inset-0 w-full h-full z-[993] overflow-visible"
                >
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="var(--velum-accent-brand)"
                    strokeWidth={Math.max(2, 2.5 / Math.max(0.45, scale))}
                    strokeDasharray="8 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx={cx} cy={cy} r={5} fill="var(--velum-accent-brand)" />
                  <circle
                    cx={cx + last.x}
                    cy={cy + last.y}
                    r={6}
                    fill="var(--velum-surface)"
                    stroke="var(--velum-accent-brand)"
                    strokeWidth={2.5}
                  />
                </svg>
              );
            })}

        {/* Freehand Motion Path Drawing Overlay */}
        {!interactiveMode && drawingMotionCurveForId && (() => {
          const targetEl = elements.find((e) => e.id === drawingMotionCurveForId);
          if (!targetEl) return null;
          const originX = targetEl.x + targetEl.width / 2;
          const originY = targetEl.y + targetEl.height / 2;
          return (
            <div
              data-testid="deck-motion-curve-draw-overlay"
              className="absolute inset-0 z-[998] cursor-crosshair bg-[var(--velum-accent-brand)]/5"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (!stageRef.current) return;
                const rect = stageRef.current.getBoundingClientRect();
                const lx = (e.clientX - rect.left) / Math.max(0.1, scale);
                const ly = (e.clientY - rect.top) / Math.max(0.1, scale);
                setDrawingPoints([{ x: lx - originX, y: ly - originY }]);
              }}
              onPointerMove={(e) => {
                if (!drawingPoints || !stageRef.current) return;
                const rect = stageRef.current.getBoundingClientRect();
                const lx = (e.clientX - rect.left) / Math.max(0.1, scale);
                const ly = (e.clientY - rect.top) / Math.max(0.1, scale);
                setDrawingPoints((prev) =>
                  prev ? [...prev, { x: lx - originX, y: ly - originY }] : prev
                );
              }}
              onPointerUp={() => {
                if (!drawingPoints || drawingPoints.length < 2) {
                  setDrawingPoints(null);
                  return;
                }
                const smoothed = smoothMotionPoints(drawingPoints, 4);
                const curve: DeckMotionCurve = {
                  points: smoothed,
                  pacing: 'smooth',
                  orientToPath: false,
                };
                setDrawingPoints(null);
                if (onFinishMotionCurveDraw) {
                  onFinishMotionCurveDraw(drawingMotionCurveForId, curve);
                } else {
                  onUpdateElement(drawingMotionCurveForId, { motionCurve: curve });
                }
              }}
            >
              <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[13px] font-medium shadow-md">
                Drag on canvas to draw motion path · Esc to cancel
              </div>
              {drawingPoints && drawingPoints.length >= 2 && (
                <svg className="pointer-events-none absolute inset-0 w-full h-full overflow-visible">
                  <polyline
                    points={drawingPoints.map((p) => `${originX + p.x},${originY + p.y}`).join(' ')}
                    fill="none"
                    stroke="var(--velum-accent-brand)"
                    strokeWidth="3"
                    strokeDasharray="8 5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </div>
          );
        })()}

        {marquee && marquee.w > 4 && marquee.h > 4 && (
          <div
            className="absolute pointer-events-none border border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand)]/10 z-[995]"
            style={{
              left: `${marquee.x}px`,
              top: `${marquee.y}px`,
              width: `${marquee.w}px`,
              height: `${marquee.h}px`,
            }}
          />
        )}

        {snapGuides.map((g, i) => (
          <div
            key={`${g.axis}-${g.position}-${i}`}
            className="absolute pointer-events-none bg-[var(--velum-danger)]"
            style={
              g.axis === 'x'
                ? { left: `${g.position}px`, top: 0, bottom: 0, width: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`, zIndex: 999 }
                : { top: `${g.position}px`, left: 0, right: 0, height: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`, zIndex: 999 }
            }
          />
        ))}

        {/* Smart Distance Spacing Badges (drag alignment OR Alt-hover sibling distance) */}
        {[...spacingBadges, ...altHoverBadges].map((b, i) => {
          const isX = b.axis === 'x';
          const midX = (b.x1 + b.x2) / 2;
          const midY = (b.y1 + b.y2) / 2;
          return (
            <React.Fragment key={`sp-${i}`}>
              <div
                className="absolute pointer-events-none bg-[var(--velum-danger)]"
                style={
                  isX
                    ? {
                        left: `${b.x1}px`,
                        top: `${b.y1}px`,
                        width: `${Math.max(1, b.x2 - b.x1)}px`,
                        height: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`,
                        zIndex: 999,
                      }
                    : {
                        left: `${b.x1}px`,
                        top: `${b.y1}px`,
                        height: `${Math.max(1, b.y2 - b.y1)}px`,
                        width: `${Math.max(1, 1.5 / Math.max(0.5, scale))}px`,
                        zIndex: 999,
                      }
                }
              />
              <div
                className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-danger)] text-[var(--velum-on-accent-brand)] font-mono font-medium tabular-nums whitespace-nowrap z-[1000]"
                style={{
                  left: `${midX}px`,
                  top: `${midY}px`,
                  fontSize: `${Math.round(10 / Math.max(0.45, scale))}px`,
                }}
              >
                {b.px}
              </div>
            </React.Fragment>
          );
        })}

        {/* Pinned Comment Markers */}
        {!interactiveMode &&
          slideComments.map((c, idx) => {
            const isActive = activeCommentId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                data-testid={`deck-comment-pin-${c.id}`}
                title={`${c.author}: ${c.text}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCommentPin?.(c.id);
                }}
                style={{
                  left: `${c.xPct}%`,
                  top: `${c.yPct}%`,
                  transform: `translate(-50%, -100%) scale(${1 / Math.max(0.55, scale)})`,
                }}
                className={`absolute z-[996] h-7 min-w-[28px] px-1.5 rounded-full border shadow-[var(--shadow-l2)] inline-flex items-center justify-center gap-1 text-[11px] font-semibold tabular-nums cursor-pointer ${
                  c.resolved
                    ? 'bg-[var(--velum-surface)] border-[var(--velum-pine)] text-[var(--velum-pine)]'
                    : isActive
                      ? 'bg-[var(--velum-accent-brand)] border-[var(--velum-on-accent-brand)] text-[var(--velum-on-accent-brand)]'
                      : 'bg-[var(--velum-surface)] border-[var(--velum-accent-brand)] text-[var(--velum-accent-brand)]'
                }`}
              >
                <MessageSquare className="w-3 h-3 shrink-0" />
                <span>{idx + 1}</span>
              </button>
            );
          })}

        {/* Live Collaborator Cursors */}
        {!interactiveMode &&
          slideCollaborators.map((peer) => (
            <div
              key={peer.clientId}
              data-testid={`deck-collab-cursor-${peer.clientId}`}
              className="pointer-events-none absolute z-[997]"
              style={{
                left: `${peer.x}px`,
                top: `${peer.y}px`,
                transform: `scale(${1 / Math.max(0.6, scale)})`,
                transformOrigin: 'top left',
              }}
            >
              <svg width="16" height="20" viewBox="0 0 16 20" fill="none" aria-hidden="true">
                <path
                  d="M1 1L14 10L7.5 11.5L5 18L1 1Z"
                  fill={peer.color || '#3b4be0'}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </svg>
              <span
                className="ml-3 -mt-1 inline-block px-2 py-0.5 rounded-full text-[11px] font-medium text-white shadow-xs whitespace-nowrap"
                style={{ backgroundColor: peer.color || '#3b4be0' }}
              >
                {peer.name}
              </span>
            </div>
          ))}

        {/* Global Master Footer & Automatic Page Numbers */}
        {(showFooterBar || showPageNumbers) && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between z-[980]"
            style={{
              padding: `0 ${Math.round(canvasWidth * 0.05)}px ${Math.round(canvasHeight * 0.032)}px`,
              fontFamily: "'DM Sans', sans-serif",
              fontSize: `${Math.max(12, Math.round(Math.min(canvasWidth, canvasHeight) * 0.019))}px`,
              fontWeight: 500,
              color:
                effectiveSlide.surface === 'ink' && !effectiveSlide.backgroundColor
                  ? 'rgba(255,255,255,0.62)'
                  : 'rgba(24,26,31,0.52)',
            }}
          >
            <span className="truncate">{showFooterBar ? brandKit?.footerText || '' : ''}</span>
            <span className="tabular-nums shrink-0">
              {showPageNumbers
                ? `${String(slideNumber).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`
                : ''}
            </span>
          </div>
        )}

        {isDragOverFile && (
          <div className="absolute inset-0 bg-[var(--velum-accent-brand)]/10 flex items-center justify-center z-[998] pointer-events-none">
            <div className="px-6 py-3 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[22px] font-semibold shadow-lg">
              {hoveredPhotoFrameId ? 'Snap photo into frame' : 'Drop onto canvas'}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Pixel Rulers — click to add custom draggable guides */}
      {showGuides && !interactiveMode && (
        <>
          <div
            title="Click ruler to add a vertical guide"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              const rect = ev.currentTarget.getBoundingClientRect();
              const guideId = `gx_${Date.now().toString(36)}`;
              onUpdateSlide({
                customGuides: [
                  ...(slide.customGuides || []),
                  {
                    id: guideId,
                    axis: 'x',
                    pos: Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * canvasWidth),
                  },
                ],
              });
            }}
            className="absolute -top-4 left-0 right-0 h-4 border-b border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/95 flex items-end overflow-hidden z-[985] cursor-copy"
          >
            {Array.from({ length: Math.floor(canvasWidth / 200) + 1 }, (_, i) => i * 200).map((px) => (
              <span
                key={`rx-${px}`}
                className="pointer-events-none absolute bottom-0 border-l border-[var(--velum-ink-muted)]/60 pl-0.5 text-[9px] font-mono tabular-nums text-[var(--velum-ink-muted)] leading-none pb-0.5"
                style={{ left: `${Math.round(px * scale)}px` }}
              >
                {px}
              </span>
            ))}
          </div>
          <div
            title="Click ruler to add a horizontal guide"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              const rect = ev.currentTarget.getBoundingClientRect();
              const guideId = `gy_${Date.now().toString(36)}`;
              onUpdateSlide({
                customGuides: [
                  ...(slide.customGuides || []),
                  {
                    id: guideId,
                    axis: 'y',
                    pos: Math.round(((ev.clientY - rect.top) / Math.max(1, rect.height)) * canvasHeight),
                  },
                ],
              });
            }}
            className="absolute top-0 bottom-0 -left-7 w-7 border-r border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/95 overflow-hidden z-[985] cursor-copy"
          >
            {Array.from({ length: Math.floor(canvasHeight / 200) + 1 }, (_, i) => i * 200).map((px) => (
              <span
                key={`ry-${px}`}
                className="pointer-events-none absolute right-0.5 border-t border-[var(--velum-ink-muted)]/60 pt-0.5 text-[9px] font-mono tabular-nums text-[var(--velum-ink-muted)] leading-none"
                style={{ top: `${Math.round(px * scale)}px` }}
              >
                {px}
              </span>
            ))}
          </div>
        </>
      )}

      {/* Canva-style Floating Contextual Action Pill (Single or Multi-select / Group) */}
      {!interactiveMode &&
        selectedIds.length >= 2 &&
        (onGroupSelected || onDistributeSelected) &&
        (() => {
          const selItems = elements.filter((x) => selectedIds.includes(x.id) && ownElementIds.has(x.id));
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
              className="absolute z-[996] -translate-x-1/2 h-9 px-1.5 rounded-[12px] ring-1 ring-[var(--velum-border-strong)] bg-[var(--velum-surface)]/95 backdrop-blur-md shadow-[var(--shadow-l2)] hidden sm:inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink)] whitespace-nowrap"
              style={{ top: `${topPx}px`, left: `${clampedLeft}px` }}
            >
              <span className="px-1.5 text-[var(--velum-ink-muted)] tabular-nums">{selItems.length} selected</span>
              {onGroupSelected && !hasGroup && (
                <button
                  type="button"
                  onClick={onGroupSelected}
                  className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Group size={13} />
                  <span>Group</span>
                </button>
              )}
              {onUngroupSelected && hasGroup && (
                <button
                  type="button"
                  onClick={onUngroupSelected}
                  className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ungroup size={13} />
                  <span>Ungroup</span>
                </button>
              )}
              {onDistributeSelected && selItems.length >= 3 && (
                <>
                  <span className="w-px h-4 bg-[var(--velum-border)]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => onDistributeSelected('horizontal')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    Even H
                  </button>
                  <button
                    type="button"
                    onClick={() => onDistributeSelected('vertical')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    Even V
                  </button>
                </>
              )}
            </div>
          );
        })()}

      {/* Figma Alt-key live rose pixel distance measurement chips */}
      {!interactiveMode &&
        altHeld &&
        selectedIds.length === 1 &&
        (() => {
          const active = elements.find((x) => x.id === selectedIds[0]);
          if (!active) return null;
          const chips = computeSpacingMeasurementChips(active, elements);
          if (chips.length === 0) return null;
          return (
            <div data-testid="deck-alt-distance-chips" className="pointer-events-none absolute inset-0 z-[997]">
              {chips.map((c, idx) => {
                const isH = c.orientation === 'horizontal';
                const left = Math.round(Math.min(c.x1, c.x2) * scale);
                const top = Math.round(Math.min(c.y1, c.y2) * scale);
                const len = Math.max(2, Math.round((isH ? Math.abs(c.x2 - c.x1) : Math.abs(c.y2 - c.y1)) * scale));
                return (
                  <React.Fragment key={idx}>
                    <div
                      className="absolute bg-[var(--deck-guide-snap)]"
                      style={isH ? { left, top, width: len, height: 1.5 } : { left, top, width: 1.5, height: len }}
                    />
                    <span
                      className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[4px] bg-[var(--deck-distance-chip-bg)] text-[var(--deck-distance-chip-fg)] font-mono text-[10px] font-semibold tabular-nums shadow-sm"
                      style={{
                        left: isH ? left + len / 2 : left + 16,
                        top: isH ? top - 11 : top + len / 2,
                      }}
                    >
                      {c.px}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          );
        })()}

      {!interactiveMode &&
        selectedIds.length === 1 &&
        !editingTextId &&
        !activeCropId &&
        onContextAction &&
        (() => {
          const sel = elements.find((x) => x.id === selectedIds[0] && ownElementIds.has(x.id));
          if (!sel) return null;
          const barHalfW = 122;
          const barTopAbove = sel.y * scale - 62;
          const leftCenter = Math.round((sel.x + sel.width / 2) * scale);
          const clampedLeft = Math.max(barHalfW + 8, Math.min(scaledW - barHalfW - 8, leftCenter));
          const barLeftCanvas = (clampedLeft - barHalfW) / scale;
          const barRightCanvas = (clampedLeft + barHalfW) / scale;
          const barTopCanvas = barTopAbove / scale;
          const barBottomCanvas = (barTopAbove + 36) / scale;
          const collidesAbove = elements.some((other) => {
            if (other.id === sel.id || other.hidden) return false;
            const horizOverlap = other.x < barRightCanvas + 12 && other.x + other.width > barLeftCanvas - 12;
            const vertOverlap = other.y < barBottomCanvas + 6 && other.y + other.height > barTopCanvas - 6;
            return horizOverlap && vertOverlap;
          });
          const showBelow = sel.y * scale < 72 || collidesAbove;
          const belowTop = Math.round((sel.y + sel.height) * scale) + 52;
          const finalTop = showBelow
            ? belowTop <= scaledH - 42
              ? belowTop
              : 10
            : Math.max(10, Math.round(barTopAbove));
          return (
            <div
              data-testid="deck-selection-floating-bar"
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute z-[996] -translate-x-1/2 h-9 px-1 rounded-[12px] ring-1 ring-[var(--velum-border-strong)] bg-[var(--deck-surface-glass)] backdrop-blur-md shadow-[var(--shadow-l2)] hidden sm:inline-flex items-center gap-0.5 text-[var(--velum-ink)]"
              style={{ top: `${finalTop}px`, left: `${clampedLeft}px` }}
            >
              {sel.groupId && onUngroupSelected && (
                <>
                  <button
                    type="button"
                    title="Ungroup (⌘⇧G)"
                    aria-label="Ungroup"
                    onClick={onUngroupSelected}
                    className="h-7 px-2 rounded-[6px] inline-flex items-center gap-1 text-[11px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    <Ungroup size={13} />
                    <span>Ungroup</span>
                  </button>
                  <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
                </>
              )}
              <button
                type="button"
                title="Duplicate (⌘D)"
                aria-label="Duplicate selected element"
                onClick={() => onContextAction('duplicate', sel.id)}
                className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <Copy size={13.5} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                title="Copy style (⌘⇧C)"
                aria-label="Copy style"
                onClick={() => onContextAction('copy-style', sel.id)}
                className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <Paintbrush size={13.5} strokeWidth={1.7} />
              </button>
              {hasCopiedStyle && (
                <button
                  type="button"
                  title="Paste style (⌘⇧V)"
                  aria-label="Paste style"
                  onClick={() => onContextAction('paste-style', sel.id)}
                  className="h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)] cursor-pointer"
                >
                  <ClipboardPaste size={13.5} strokeWidth={1.7} />
                </button>
              )}
              <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
              <button
                type="button"
                title="Bring forward"
                aria-label="Bring forward"
                onClick={() => onContextAction('forward', sel.id)}
                className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <ArrowUp size={13.5} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                title="Send backward"
                aria-label="Send backward"
                onClick={() => onContextAction('backward', sel.id)}
                className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <ArrowDown size={13.5} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                title={sel.locked ? 'Unlock' : 'Lock'}
                aria-label={sel.locked ? 'Unlock element' : 'Lock element'}
                onClick={() => onContextAction('lock', sel.id)}
                className="h-7 w-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                {sel.locked ? <Lock size={13.5} strokeWidth={1.7} /> : <Unlock size={13.5} strokeWidth={1.7} />}
              </button>
              <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
              <button
                type="button"
                title="Delete (Del)"
                aria-label="Delete selected element"
                onClick={() => onContextAction('delete', sel.id)}
                className="h-7 w-7 rounded-[6px] flex items-center justify-center text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer"
              >
                <Trash2 size={13.5} strokeWidth={1.7} />
              </button>
            </div>
          );
        })()}

      {/* Right-Click Context Menu */}
      {contextMenu && onContextAction && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-[100] w-44 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-1 shadow-[var(--shadow-l3)] text-[12.5px] text-[var(--velum-ink)]"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 190),
            top: Math.min(contextMenu.y, window.innerHeight - 260),
          }}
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
              className={`w-full h-8 px-2.5 rounded-[6px] text-left cursor-pointer hover:bg-[var(--velum-surface-muted)] ${
                item.danger ? 'text-[var(--velum-danger)]' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {!interactiveMode && !hasFreeElements && (
        <button
          type="button"
          data-testid="deck-convert-free-canvas-btn"
          onClick={(e) => {
            e.stopPropagation();
            onConvertLegacyToCanvas();
          }}
          className="absolute bottom-2.5 right-2.5 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] shadow-xs cursor-pointer"
        >
          Convert to free canvas
        </button>
      )}
    </div>
  );
}
