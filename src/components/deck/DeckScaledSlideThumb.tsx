import React from 'react';
import type { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  type DeckCanvasElement,
  type DeckSlide,
  compileDeckImageFilter,
  getImageMaskClipPath,
  getSlideBgCss,
  resolveLivePortalSummary,
} from '../../utils/deckEngine';
import { buildQrSvgString } from '../../utils/qrCodeSvg';
import { DECK_VECTOR_ICON_MAP } from './DeckVectorIcons';

const MINI_COLORS = ['#181a1f', '#3b4be0', '#16a34a', '#b45309'];

function MiniChart({ chartData }: { chartData: NonNullable<DeckCanvasElement['chartData']> }) {
  const rows = chartData.rows.slice(0, 6);
  const series = chartData.seriesNames.slice(0, 3);
  const maxVal = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => Math.max(0, v))));

  if (chartData.chartType === 'donut') {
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
                stroke={MINI_COLORS[i % MINI_COLORS.length]}
                strokeWidth="22"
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
                      backgroundColor: MINI_COLORS[sIdx % MINI_COLORS.length],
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
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT,
  className = '',
}: {
  slide: DeckSlide;
  allScenes?: SceneDocument[];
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

  const bgCss = getSlideBgCss(slide);
  const isDark = slide.surface === 'ink' && !slide.backgroundColor;
  const elements = (slide.elements || [])
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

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
          {elements.length > 0 ? (
            elements.map((el) => {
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
                const eff = el.textEffects;
                return (
                  <div
                    key={el.id}
                    style={{
                      ...commonStyle,
                      fontFamily:
                        el.fontFamily === 'Instrument Serif'
                          ? "'Instrument Serif', Georgia, serif"
                          : el.fontFamily === 'JetBrains Mono'
                            ? "'JetBrains Mono', monospace"
                            : `'${el.fontFamily || 'DM Sans'}', 'IBM Plex Sans', sans-serif`,
                      fontSize: `${el.fontSize || 32}px`,
                      fontWeight: el.fontWeight || 400,
                      fontStyle: el.italic ? 'italic' : 'normal',
                      textDecoration: [el.underline ? 'underline' : '', el.strikethrough ? 'line-through' : ''].filter(Boolean).join(' ') || 'none',
                      textTransform: eff?.uppercase ? 'uppercase' : undefined,
                      color: el.color || '#181a1f',
                      textAlign: el.align || 'left',
                      lineHeight: el.lineHeight ?? 1.15,
                      backgroundColor: el.bgFill || 'transparent',
                      whiteSpace: 'pre-wrap',
                      overflow: 'hidden',
                    }}
                  >
                    {el.text}
                  </div>
                );
              }

              if (el.kind === 'shape') {
                const fillCss = el.gradient
                  ? `linear-gradient(${el.gradient.angle}deg, ${el.gradient.from}, ${el.gradient.to})`
                  : el.fill || '#e8ecfb';
                if (el.shapeType === 'line' || el.shapeType === 'arrow' || el.shapeType === 'divider') {
                  return (
                    <svg key={el.id} style={commonStyle} viewBox={`0 0 ${el.width} ${el.height}`} preserveAspectRatio="none">
                      <line x1="0" y1={el.height / 2} x2={el.width} y2={el.height / 2} stroke={el.stroke || el.fill || '#181a1f'} strokeWidth={Math.max(2, el.strokeWidth || 4)} />
                    </svg>
                  );
                }
                if (el.shapeType === 'triangle') {
                  return <svg key={el.id} style={commonStyle} viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,4 96,96 4,96" fill={el.fill || '#e8ecfb'} /></svg>;
                }
                if (el.shapeType === 'diamond') {
                  return <svg key={el.id} style={commonStyle} viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,3 97,50 50,97 3,50" fill={el.fill || '#e8ecfb'} /></svg>;
                }
                if (el.shapeType === 'star') {
                  return <svg key={el.id} style={commonStyle} viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,4 63,36 97,38 71,60 79,94 50,75 21,94 29,60 3,38 37,36" fill={el.fill || '#e8ecfb'} /></svg>;
                }
                return (
                  <div
                    key={el.id}
                    style={{
                      ...commonStyle,
                      background: fillCss,
                      borderRadius: el.shapeType === 'circle' ? '50%' : el.shapeType === 'pill' ? '9999px' : el.shapeType === 'arch' ? '999px 999px 12px 12px' : `${el.borderRadius ?? 12}px`,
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

              if (el.kind === 'image' && el.src) {
                return (
                  <img
                    key={el.id}
                    src={el.src}
                    alt=""
                    style={{
                      ...commonStyle,
                      objectFit: el.objectFit || 'contain',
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
                    style={{ ...commonStyle, background: el.fill || '#ffffff', borderRadius: `${el.borderRadius ?? 12}px`, padding: '10px' }}
                    dangerouslySetInnerHTML={{ __html: buildQrSvgString(el.qrValue || 'https://calque.app', { fg: el.color || '#181a1f', bg: el.fill || '#ffffff' }) }}
                  />
                );
              }

              if (el.kind === 'icon') {
                const def = DECK_VECTOR_ICON_MAP.get(el.iconName || 'Sparkles') || DECK_VECTOR_ICON_MAP.get('Sparkles')!;
                const IconComp = def.Component;
                return (
                  <div key={el.id} style={{ ...commonStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', background: el.fill && el.fill !== 'transparent' ? el.fill : 'transparent', borderRadius: `${el.borderRadius ?? 16}px` }}>
                    <IconComp size={Math.round(Math.min(el.width, el.height) * (el.fill && el.fill !== 'transparent' ? 0.56 : 0.92))} strokeWidth={el.strokeWidth || 1.75} color={el.color || '#181a1f'} />
                  </div>
                );
              }

              if (el.kind === 'chart' && el.chartData) {
                return (
                  <div key={el.id} style={{ ...commonStyle, background: el.fill || '#fff', border: '1px solid #e2e4e8', borderRadius: `${el.borderRadius ?? 14}px`, overflow: 'hidden' }}>
                    <MiniChart chartData={el.chartData} />
                  </div>
                );
              }

              if (el.kind === 'table' && el.tableData) {
                return (
                  <div key={el.id} style={{ ...commonStyle, background: el.fill || '#fff', border: '1px solid #e2e4e8', borderRadius: `${el.borderRadius ?? 10}px`, overflow: 'hidden' }}>
                    <table className="w-full h-full border-collapse text-[18px]">
                      <thead>
                        <tr>
                          {el.tableMergeHeader ? (
                            <th colSpan={el.tableData.headers.length} className="text-center px-4 py-2 font-semibold bg-black/5">
                              {el.tableData.headers[0]}
                            </th>
                          ) : (
                            el.tableData.headers.map((h, i) => (
                              <th key={i} className="text-left px-4 py-2 font-semibold bg-black/5">{h}</th>
                            ))
                          )}
                        </tr>
                      </thead>
                      <tbody>{el.tableData.rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci} className="px-4 py-2 border-t border-black/5">{c}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                );
              }

              if (el.kind === 'video') {
                return (
                  <div
                    key={el.id}
                    style={{ ...commonStyle, background: '#14161c', color: '#eceef2', borderRadius: `${el.borderRadius ?? 12}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px' }}
                  >
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="6,4 20,12 6,20" />
                    </svg>
                    <span className="text-[22px] font-medium truncate max-w-[60%]">{el.name || 'Video clip'}</span>
                  </div>
                );
              }

              if (el.kind === 'link') {
                return (
                  <div key={el.id} style={{ ...commonStyle, backgroundColor: el.fill || '#181a1f', color: el.color || '#fff', borderRadius: `${el.borderRadius ?? 999}px`, fontSize: `${el.fontSize || 18}px`, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {el.text || 'Open link'}
                  </div>
                );
              }

              if (el.kind === 'portal') {
                const summary = resolveLivePortalSummary(allScenes.find((s) => s.id === el.portalSceneId));
                return (
                  <div key={el.id} style={{ ...commonStyle, background: '#fff', border: '1px solid #dfe2e8', borderRadius: '16px', padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <div className="text-[16px] uppercase tracking-wider text-[#3b4be0] font-semibold">Live Portal</div>
                    <div className="text-[32px] font-semibold text-[#181a1f] truncate">{summary?.title || 'Connected Board'}</div>
                  </div>
                );
              }

              return null;
            })
          ) : (
            <div className="w-full h-full flex flex-col justify-between p-[76px]" style={{ color: isDark ? '#f6f7f9' : '#181a1f' }}>
              <div className="flex items-center justify-between text-[20px] opacity-60">
                <span className="uppercase tracking-[0.08em] font-semibold">{slide.kicker || 'CALQUE'}</span>
                <span>{slide.layout}</span>
              </div>
              <div className="my-auto space-y-6">
                <div className="font-bold leading-[1.05] tracking-[-0.03em]" style={{ fontSize: slide.layout === 'title' ? '76px' : '56px' }}>
                  {slide.title || 'Untitled slide'}
                </div>
                {slide.subtitle && <div className="text-[28px] opacity-70 max-w-[920px] leading-snug">{slide.subtitle}</div>}
              </div>
              <div className="text-[18px] opacity-45">Calque Deck</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
