import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  type DeckCanvasElement,
  type DeckSlide,
  compileDeckImageFilter,
  getImageMaskClipPath,
  getSlideBgColor,
  getSlideBgCss,
  isDarkHex,
  resolveEffectiveSlide,
  resolveLivePortalSummary,
} from '../../utils/deckEngine';
import { resolveChartSeriesForSurface } from '../../utils/deckTokens';
import { BLOB_URI_PREFIX, getVaultBlob } from '../../utils/offlineVault';
import { buildQrSvgString } from '../../utils/qrCodeSvg';
import { DECK_VECTOR_ICON_MAP } from './DeckVectorIcons';
import { DeckRichTextRenderer } from './DeckRichTextEditor';

const MINI_COLORS = ['#181a1f', '#3b4be0', '#16a34a', '#b45309'];

function useThumbVaultUrls(uris: string[]): Record<string, string> {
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
    const active = blobKey ? blobKey.split('|') : [];
    let cancelled = false;

    for (const [k, entry] of Array.from(cacheRef.current.entries())) {
      if (!active.includes(k)) {
        if (entry.isObjectUrl) URL.revokeObjectURL(entry.resolved);
        cacheRef.current.delete(k);
      }
    }

    const sync = () => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [k, entry] of cacheRef.current.entries()) {
        next[k] = entry.resolved;
      }
      setResolvedMap(next);
    };

    const missing = active.filter((u) => !cacheRef.current.has(u));
    if (missing.length === 0) {
      sync();
      return;
    }

    Promise.all(
      missing.map(async (uri) => {
        const val = await getVaultBlob(uri);
        if (cancelled || !val) return;
        if (val instanceof Blob) {
          cacheRef.current.set(uri, { resolved: URL.createObjectURL(val), isObjectUrl: true });
        } else if (typeof val === 'string') {
          cacheRef.current.set(uri, { resolved: val, isObjectUrl: false });
        }
      })
    ).then(sync);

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

function MiniChart({
  chartData,
  darkSlide = false,
}: {
  chartData: NonNullable<DeckCanvasElement['chartData']>;
  darkSlide?: boolean;
}) {
  const rawPalette =
    chartData.seriesColors && chartData.seriesColors.length > 0
      ? chartData.seriesColors
      : MINI_COLORS;
  const palette = resolveChartSeriesForSurface(rawPalette, darkSlide);
  const rows = chartData.rows.slice(0, 6);
  const series = chartData.seriesNames.slice(0, 3);
  const maxVal = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => Math.max(0, v))));

  if (chartData.chartType === 'donut' || chartData.chartType === 'pie') {
    const totals = rows.map((r) => Math.max(0, r.values[0] || 0));
    const sum = Math.max(1, totals.reduce((a, b) => a + b, 0));
    const radius = 58;
    const circ = 2 * Math.PI * radius;
    let acc = 0;
    return (
      <div className="w-full h-full flex items-center justify-center gap-10 p-8">
        <svg viewBox="0 0 160 160" className="w-44 h-44 shrink-0">
          {rows.map((row, i) => {
            const val = Math.max(0, row.values[0] || 0);
            const len = (val / sum) * circ;
            const offset = -acc;
            acc += len;
            return (
              <circle
                key={row.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={palette[i % palette.length]}
                strokeWidth={chartData.chartType === 'pie' ? '48' : '22'}
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={offset}
                transform="rotate(-90 80 80)"
              />
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col justify-end p-8 gap-4">
      <div className="flex-1 flex items-end gap-5">
        {rows.map((row) => (
          <div key={row.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
            <div className="w-full flex items-end justify-center gap-1.5 flex-1">
              {series.map((sName, sIdx) => {
                const v = Math.max(0, row.values[sIdx] ?? 0);
                return (
                  <div
                    key={sName}
                    className="flex-1 max-w-[44px] rounded-t-[6px]"
                    style={{
                      height: `${Math.max(8, Math.round((v / maxVal) * 100))}%`,
                      backgroundColor: palette[sIdx % palette.length],
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Renders any DeckSlide in its true logical dimensions (16:9, A3 Poster, 1:1 Social, 9:16 Reel, etc.)
 * scaled smoothly inside any thumbnail container.
 */
export function DeckScaledSlideThumb({
  slide,
  allScenes = [],
  masterSlides,
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT,
  className = '',
}: {
  slide: DeckSlide;
  allScenes?: SceneDocument[];
  masterSlides?: DeckSlide[];
  canvasWidth?: number;
  canvasHeight?: number;
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = React.useState(0.14);

  React.useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const update = () => {
      if (node.clientWidth > 0 && node.clientHeight > 0) {
        setScale(Math.min(node.clientWidth / canvasWidth, node.clientHeight / canvasHeight));
      } else if (node.clientWidth > 0) {
        setScale(node.clientWidth / canvasWidth);
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [canvasWidth, canvasHeight]);

  const effectiveSlide = useMemo(
    () => resolveEffectiveSlide(slide, masterSlides ? { masterSlides } : undefined),
    [masterSlides, slide]
  );

  const bgCss = effectiveSlide.backgroundVisible === false ? 'transparent' : getSlideBgCss(effectiveSlide);
  const isDark = effectiveSlide.surface === 'ink' && !effectiveSlide.backgroundColor;
  const elements = useMemo(
    () =>
      (effectiveSlide.elements || [])
        .filter((el) => !el.hidden)
        .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)),
    [effectiveSlide.elements]
  );

  const vaultUris = useMemo(
    () => elements.map((e) => e.src || '').filter(Boolean),
    [elements]
  );
  const resolvedVaultUrls = useThumbVaultUrls(vaultUris);

  return (
    <div
      ref={containerRef}
      style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
      className={`relative w-full overflow-hidden select-none flex items-center justify-center bg-[var(--velum-surface-muted)]/60 ${className}`}
      aria-hidden="true"
    >
      <div
        className="relative overflow-hidden shrink-0"
        style={{
          width: `${Math.round(canvasWidth * scale)}px`,
          height: `${Math.round(canvasHeight * scale)}px`,
          background: bgCss,
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left pointer-events-none"
          style={{
            width: `${canvasWidth}px`,
            height: `${canvasHeight}px`,
            transform: `scale(${scale})`,
          }}
        >
          {effectiveSlide.backgroundTexture && effectiveSlide.backgroundTexture !== 'none' && (
            <div
              className="absolute inset-0 pointer-events-none"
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

          {elements.length > 0 ? (
            <>
              {elements.map((el) => {
                const commonStyle: React.CSSProperties = {
                  position: 'absolute',
                  left: `${el.x}px`,
                  top: `${el.y}px`,
                  width: `${el.width}px`,
                  height: `${el.height}px`,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  opacity: (el.opacity ?? 100) / 100,
                  mixBlendMode: el.blendMode || 'normal',
                  zIndex: el.zIndex ?? 1,
                };

                if (el.kind === 'text') {
                  return (
                    <div key={el.id} style={commonStyle}>
                      <DeckRichTextRenderer element={el} compact />
                    </div>
                  );
                }

                if (el.kind === 'shape') {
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
                      <svg key={el.id} style={commonStyle} viewBox={`0 0 ${el.width} ${el.height}`} preserveAspectRatio="none">
                        <line
                          x1="0"
                          y1={el.height / 2}
                          x2={el.width - (el.shapeType === 'arrow' ? 16 : 0)}
                          y2={el.height / 2}
                          stroke={el.stroke || el.fill || '#181a1f'}
                          strokeWidth={Math.max(2, el.strokeWidth || 4)}
                          strokeDasharray={dashArray}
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
                  if (el.shapeType === 'triangle') {
                    return (
                      <svg key={el.id} style={commonStyle} viewBox="0 0 100 100" preserveAspectRatio="none">
                        <polygon points="50,4 96,96 4,96" fill={el.fill || '#e8ecfb'} />
                      </svg>
                    );
                  }
                  if (el.shapeType === 'diamond') {
                    return (
                      <svg key={el.id} style={commonStyle} viewBox="0 0 100 100" preserveAspectRatio="none">
                        <polygon points="50,3 97,50 50,97 3,50" fill={el.fill || '#e8ecfb'} />
                      </svg>
                    );
                  }
                  if (el.shapeType === 'star') {
                    return (
                      <svg key={el.id} style={commonStyle} viewBox="0 0 100 100" preserveAspectRatio="none">
                        <polygon points="50,4 63,36 97,38 71,60 79,94 50,75 21,94 29,60 3,38 37,36" fill={el.fill || '#e8ecfb'} />
                      </svg>
                    );
                  }
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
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
                                ? '999px 999px 12px 12px'
                                : `${el.borderRadius ?? 12}px`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: el.color || '#181a1f',
                        fontSize: `${el.fontSize || 20}px`,
                        fontWeight: 500,
                      }}
                    >
                      {el.label}
                    </div>
                  );
                }

                if (el.kind === 'image') {
                  const imgSrc =
                    el.src && el.src.startsWith(BLOB_URI_PREFIX)
                      ? resolvedVaultUrls[el.src] || ''
                      : el.src || '';
                  if (!imgSrc) {
                    return el.isPhotoFrame ? (
                      <div
                        key={el.id}
                        style={{
                          ...commonStyle,
                          backgroundColor: '#ecebe5',
                          borderRadius: `${el.borderRadius ?? 12}px`,
                          clipPath: getImageMaskClipPath(el.maskShape),
                        }}
                      />
                    ) : null;
                  }
                  return (
                    <img
                      key={el.id}
                      src={imgSrc}
                      alt=""
                      style={{
                        ...commonStyle,
                        objectFit: el.objectFit || 'contain',
                        objectPosition: `${el.cropX ?? 50}% ${el.cropY ?? 50}%`,
                        borderRadius: `${el.borderRadius ?? 0}px`,
                        filter: compileDeckImageFilter(el.filters),
                        clipPath: getImageMaskClipPath(el.maskShape),
                      }}
                    />
                  );
                }

                if (el.kind === 'qr') {
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        background: el.fill || '#ffffff',
                        borderRadius: `${el.borderRadius ?? 12}px`,
                        padding: '10px',
                      }}
                      dangerouslySetInnerHTML={{
                        __html: buildQrSvgString(el.qrValue || 'https://calque.app', {
                          fg: el.color || '#181a1f',
                          bg: el.fill || '#ffffff',
                        }),
                      }}
                    />
                  );
                }

                if (el.kind === 'icon') {
                  const def =
                    DECK_VECTOR_ICON_MAP.get(el.iconName || 'Sparkles') ||
                    DECK_VECTOR_ICON_MAP.get('Sparkles')!;
                  const IconComp = def.Component;
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: el.fill && el.fill !== 'transparent' ? el.fill : 'transparent',
                        borderRadius: `${el.borderRadius ?? 16}px`,
                      }}
                    >
                      <IconComp
                        size={Math.round(
                          Math.min(el.width, el.height) *
                            (el.fill && el.fill !== 'transparent' ? 0.56 : 0.92)
                        )}
                        strokeWidth={el.strokeWidth || 1.75}
                        color={el.color || '#181a1f'}
                      />
                    </div>
                  );
                }

                if (el.kind === 'chart' && el.chartData) {
                  const darkSlide = isDarkHex(getSlideBgColor(slide));
                  const rawFill = (el.fill || '').trim().toLowerCase();
                  const adaptiveDark = darkSlide && (!rawFill || rawFill === '#ffffff' || rawFill === '#fff');
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        background: adaptiveDark ? 'rgba(255,255,255,0.08)' : (el.fill || '#fff'),
                        border: adaptiveDark ? '1px solid rgba(255,255,255,0.16)' : '1px solid #e2e4e8',
                        borderRadius: `${el.borderRadius ?? 14}px`,
                        overflow: 'hidden',
                      }}
                    >
                      <MiniChart chartData={el.chartData} darkSlide={adaptiveDark} />
                    </div>
                  );
                }

                if (el.kind === 'table' && el.tableData) {
                  const colCount = Math.max(1, el.tableData.headers.length);
                  const colWidths =
                    el.tableColWidths && el.tableColWidths.length === colCount
                      ? el.tableColWidths
                      : Array.from({ length: colCount }, () => 1 / colCount);
                  const borderPreset = el.tableBorderPreset || 'all';
                  const cellBorderCls =
                    borderPreset === 'none'
                      ? 'border-0'
                      : borderPreset === 'horizontal' || borderPreset === 'minimal'
                        ? 'border-t border-black/10'
                        : 'border-t border-r last:border-r-0 border-black/10';
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        background: el.fill || '#fff',
                        border: borderPreset === 'none' ? 'none' : `1px solid ${el.tableBorderColor || '#e2e4e8'}`,
                        borderRadius: `${el.borderRadius ?? 10}px`,
                        overflow: 'hidden',
                      }}
                    >
                      <table className="w-full h-full border-collapse table-fixed text-[18px]">
                        <colgroup>
                          {colWidths.map((w, ci) => (
                            <col key={ci} style={{ width: `${Math.round(w * 1000) / 10}%` }} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr style={{ backgroundColor: el.tableHeaderBg || 'rgba(0,0,0,0.05)' }}>
                            {el.tableMergeHeader ? (
                              <th colSpan={el.tableData.headers.length} className="text-center px-4 py-2 font-semibold">
                                {el.tableData.headers[0]}
                              </th>
                            ) : (
                              el.tableData.headers.map((h, i) => {
                                const cStyle = el.tableCellStyles?.[`h:${i}`];
                                if (cStyle?.hiddenByMerge) return null;
                                return (
                                  <th
                                    key={i}
                                    colSpan={cStyle?.colSpan}
                                    rowSpan={cStyle?.rowSpan}
                                    className="px-4 py-2 font-semibold truncate"
                                    style={{
                                      textAlign: cStyle?.align || 'left',
                                      backgroundColor: cStyle?.bg,
                                      color: cStyle?.color,
                                    }}
                                  >
                                    {h}
                                  </th>
                                );
                              })
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {el.tableData.rows.map((r, ri) => (
                            <tr
                              key={ri}
                              style={{
                                backgroundColor:
                                  el.tableStriped && ri % 2 === 1 ? 'rgba(24,26,31,0.03)' : 'transparent',
                              }}
                            >
                              {r.map((c, ci) => {
                                const cStyle = el.tableCellStyles?.[`${ri}:${ci}`];
                                if (cStyle?.hiddenByMerge) return null;
                                return (
                                  <td
                                    key={ci}
                                    colSpan={cStyle?.colSpan}
                                    rowSpan={cStyle?.rowSpan}
                                    className={`px-4 py-2 truncate ${cellBorderCls}`}
                                    style={{
                                      textAlign: cStyle?.align || 'left',
                                      backgroundColor: cStyle?.bg,
                                      color: cStyle?.color,
                                      fontWeight: cStyle?.bold ? 600 : undefined,
                                    }}
                                  >
                                    {c}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                if (el.kind === 'video') {
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        background: '#14161c',
                        color: '#eceef2',
                        borderRadius: `${el.borderRadius ?? 12}px`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '14px',
                      }}
                    >
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <polygon points="6,4 20,12 6,20" />
                      </svg>
                      <span className="text-[22px] font-medium truncate max-w-[60%]">
                        {el.name || 'Video clip'}
                      </span>
                    </div>
                  );
                }

                if (el.kind === 'link') {
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        backgroundColor: el.fill || '#181a1f',
                        color: el.color || '#fff',
                        borderRadius: `${el.borderRadius ?? 999}px`,
                        fontSize: `${el.fontSize || 18}px`,
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {el.text || 'Open link'}
                    </div>
                  );
                }

                if (el.kind === 'portal') {
                  const summary = resolveLivePortalSummary(allScenes.find((s) => s.id === el.portalSceneId));
                  return (
                    <div
                      key={el.id}
                      style={{
                        ...commonStyle,
                        background: '#fff',
                        border: '1px solid #dfe2e8',
                        borderRadius: '16px',
                        padding: '28px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                      }}
                    >
                      <div className="text-[16px] uppercase tracking-wider text-[#3b4be0] font-semibold">
                        Live Portal
                      </div>
                      <div className="text-[32px] font-semibold text-[#181a1f] truncate">
                        {summary?.title || 'Connected Board'}
                      </div>
                    </div>
                  );
                }

                return null;
              })}

              {/* Motion curve subtle preview */}
              {elements
                .filter((el) => el.motionCurve && el.motionCurve.points.length >= 2)
                .map((el) => {
                  const cx = el.x + el.width / 2;
                  const cy = el.y + el.height / 2;
                  const pts = el.motionCurve!.points.map((p) => `${cx + p.x},${cy + p.y}`).join(' ');
                  return (
                    <svg
                      key={`tmc-${el.id}`}
                      className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                      style={{ zIndex: 990 }}
                    >
                      <polyline
                        points={pts}
                        fill="none"
                        stroke="#3b4be0"
                        strokeWidth="4"
                        strokeDasharray="10 8"
                        strokeLinecap="round"
                        opacity="0.55"
                      />
                    </svg>
                  );
                })}
            </>
          ) : (
            <div
              className="w-full h-full flex flex-col justify-between p-[76px]"
              style={{ color: isDark ? '#f6f7f9' : '#181a1f' }}
            >
              <div className="flex items-center justify-between text-[20px] opacity-60">
                <span className="uppercase tracking-[0.08em] font-semibold">
                  {effectiveSlide.kicker || 'CALQUE'}
                </span>
                <span>{effectiveSlide.layout}</span>
              </div>
              <div className="my-auto space-y-6">
                <div
                  className="font-bold leading-[1.05] tracking-[-0.03em]"
                  style={{ fontSize: effectiveSlide.layout === 'title' ? '76px' : '56px' }}
                >
                  {effectiveSlide.title || 'Untitled slide'}
                </div>
                {effectiveSlide.subtitle && (
                  <div className="text-[28px] opacity-70 max-w-[920px] leading-snug">
                    {effectiveSlide.subtitle}
                  </div>
                )}
              </div>
              <div className="text-[18px] opacity-45">Calque Deck</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
