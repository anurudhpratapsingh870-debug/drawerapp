import React, { useMemo, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  DeckBrandKit,
  DeckChartData,
  DeckSlide,
  DeckViewFormat,
  computeWordCloudLayout,
  isDarkColorHex,
  resolveLivePortalSummary,
  sanitizeDeckSvg,
} from '../../utils/deckEngine';

interface DeckSlideStageProps {
  slide: DeckSlide;
  slideNumber: number;
  totalSlides: number;
  allScenes: SceneDocument[];
  brandKit?: DeckBrandKit;
  viewFormat?: DeckViewFormat;
  /** When in Presenter Mode, controls progressive build step visibility */
  presenterBuildStep?: number;
  isPresenting?: boolean;
  pinnedQa?: { author: string; text: string } | null;
  onVotePoll?: (optionId: string) => void;
  onSubmitWord?: (word: string) => void;
  onOpenPortalScene?: (sceneId: string) => void;
  onRequestPickPortal?: () => void;
  onUpdateSlide?: (patch: Partial<DeckSlide>) => void;
}

const CHART_PALETTE_LIGHT = ['#000000', '#52525b', '#16a34a', '#d97706'];
const CHART_PALETTE_DARK = ['#ffffff', '#a1a1aa', '#22c55e', '#f59e0b'];

function DeckChartVisual({
  chart,
  isInk,
}: {
  chart: DeckChartData;
  isInk: boolean;
}) {
  const palette = isInk ? CHART_PALETTE_DARK : CHART_PALETTE_LIGHT;
  const rows = (chart.rows || []).slice(0, 8);
  const series = (chart.seriesNames || []).slice(0, 4);
  const maxSingle = Math.max(
    1,
    ...rows.flatMap((r) => r.values.map((v) => Math.max(0, v)))
  );
  const maxStacked = Math.max(
    1,
    ...rows.map((r) => r.values.reduce((sum, v) => sum + Math.max(0, v), 0))
  );

  if (chart.chartType === 'donut') {
    const totals = rows.map((r) => Math.max(0, r.values[0] || 0));
    const sum = Math.max(1, totals.reduce((a, b) => a + b, 0));
    const radius = 58;
    const circ = 2 * Math.PI * radius;
    let offsetAcc = 0;

    return (
      <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
        <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0" role="img" aria-label="Donut chart">
          {rows.map((row, idx) => {
            const val = Math.max(0, row.values[0] || 0);
            const len = (val / sum) * circ;
            const dashOffset = -offsetAcc;
            offsetAcc += len;
            return (
              <circle
                key={row.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={palette[idx % palette.length]}
                strokeWidth="20"
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 80 80)"
              />
            );
          })}
          <text
            x="80"
            y="77"
            textAnchor="middle"
            fill="currentColor"
            className="tabular-nums text-[16px] font-bold"
          >
            {sum}
          </text>
          <text
            x="80"
            y="95"
            textAnchor="middle"
            fill="currentColor"
            opacity="0.6"
            className="tabular-nums text-[11px]"
          >
            {chart.unit || 'TOTAL'}
          </text>
        </svg>

        <div className="flex-1 w-full space-y-2">
          {rows.map((row, idx) => {
            const val = Math.max(0, row.values[0] || 0);
            const pct = Math.round((val / sum) * 100);
            return (
              <div key={row.label} className="flex items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: palette[idx % palette.length] }}
                  />
                  <span className="truncate font-medium">{row.label}</span>
                </div>
                <span className="tabular-nums opacity-75 shrink-0">
                  {val}
                  {chart.unit ? ` ${chart.unit}` : ''} · {pct}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (chart.chartType === 'funnel') {
    const topVal = Math.max(1, rows[0]?.values[0] || 1);
    return (
      <div className="space-y-2.5 py-1" role="img" aria-label="Funnel chart">
        {rows.map((row, idx) => {
          const val = Math.max(0, row.values[0] || 0);
          const widthPct = Math.max(18, Math.round((val / topVal) * 100));
          const convPct = Math.round((val / topVal) * 100);
          return (
            <div key={row.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-medium truncate">{row.label}</span>
                <span className="tabular-nums opacity-75">
                  {val.toLocaleString()} ({convPct}%)
                </span>
              </div>
              <div className="w-full flex justify-center">
                <div
                  className="h-6 rounded-[6px] transition-all"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: palette[idx % palette.length],
                    opacity: 0.9 - idx * 0.08,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (chart.chartType === 'line') {
    const w = 520;
    const h = 155;
    const padX = 28;
    const padY = 18;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    return (
      <div className="space-y-2">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40 overflow-visible" role="img" aria-label="Line chart">
          <line
            x1={padX}
            y1={h - padY}
            x2={w - padX}
            y2={h - padY}
            stroke="currentColor"
            strokeOpacity="0.2"
          />
          {series.map((sName, sIdx) => {
            const pts = rows.map((r, rIdx) => {
              const x =
                rows.length === 1
                  ? padX + plotW / 2
                  : padX + (rIdx / (rows.length - 1)) * plotW;
              const val = Math.max(0, r.values[sIdx] ?? 0);
              const y = padY + plotH - (val / maxSingle) * plotH;
              return { x, y, val, label: r.label };
            });
            const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const color = palette[sIdx % palette.length];
            return (
              <g key={sName}>
                <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
                {pts.map((p, pi) => (
                  <g key={pi}>
                    <circle cx={p.x} cy={p.y} r="4" fill={color} />
                    {sIdx === 0 && (
                      <text
                        x={p.x}
                        y={h - 2}
                        textAnchor="middle"
                        fill="currentColor"
                        opacity="0.65"
                        className="tabular-nums text-[11px]"
                      >
                        {p.label}
                      </text>
                    )}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
        <div className="flex flex-wrap items-center gap-4 tabular-nums text-[11px] opacity-75">
          {series.map((name, sIdx) => (
            <span key={name} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: palette[sIdx % palette.length] }}
              />
              {name}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // Default: 'bar' or 'stacked_bar'
  const isStacked = chart.chartType === 'stacked_bar';
  const denom = isStacked ? maxStacked : maxSingle;

  return (
    <div className="space-y-3" role="img" aria-label={isStacked ? 'Stacked bar chart' : 'Bar chart'}>
      <div className="grid grid-cols-1 gap-2.5">
        {rows.map((row) => (
          <div key={row.label} className="space-y-1">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium truncate">{row.label}</span>
              <span className="tabular-nums opacity-75">
                {row.values.join(' / ')}
                {chart.unit ? ` ${chart.unit}` : ''}
              </span>
            </div>
            {isStacked ? (
              <div className={`h-5 rounded-[6px] ${isInk ? 'bg-white/10' : 'bg-black/10'} overflow-hidden flex`}>
                {series.map((sName, sIdx) => {
                  const val = Math.max(0, row.values[sIdx] ?? 0);
                  const wPct = Math.round((val / denom) * 100);
                  return (
                    <div
                      key={sName}
                      style={{
                        width: `${wPct}%`,
                        backgroundColor: palette[sIdx % palette.length],
                      }}
                      title={`${sName}: ${val}`}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="space-y-1">
                {series.map((sName, sIdx) => {
                  const val = Math.max(0, row.values[sIdx] ?? 0);
                  const wPct = Math.max(4, Math.round((val / denom) * 100));
                  return (
                    <div
                      key={sName}
                      className={`h-3 rounded-[4px] ${isInk ? 'bg-white/10' : 'bg-black/10'} overflow-hidden`}
                    >
                      <div
                        className="h-full rounded-[4px]"
                        style={{
                          width: `${wPct}%`,
                          backgroundColor: palette[sIdx % palette.length],
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 tabular-nums text-[11px] opacity-75">
        {series.map((name, sIdx) => (
          <span key={name} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: palette[sIdx % palette.length] }}
            />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function DeckSlideStage({
  slide,
  slideNumber,
  totalSlides,
  allScenes,
  brandKit,
  viewFormat = 'slides',
  presenterBuildStep,
  isPresenting = false,
  pinnedQa,
  onVotePoll,
  onSubmitWord,
  onOpenPortalScene,
  onRequestPickPortal,
  onUpdateSlide,
}: DeckSlideStageProps) {
  const [wordInput, setWordInput] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(slide.title);
  const sanitizedSvg = useMemo(() => sanitizeDeckSvg(slide.customSvg), [slide.customSvg]);
  const isInk = slide.surface === 'ink';
  const surfaceClass = isInk
    ? 'bg-zinc-950 text-white border-zinc-800'
    : slide.surface === 'cream'
    ? 'bg-stone-100 text-zinc-950 border-zinc-200'
    : 'bg-white text-zinc-950 border-zinc-200';

  const subtleBorder = isInk ? 'border-zinc-800' : 'border-zinc-200';
  const cardBg = isInk
    ? 'bg-zinc-900'
    : slide.surface === 'cream'
    ? 'bg-white'
    : 'bg-stone-100';

  const headingFontClass =
    brandKit?.headingFont === 'mono' ? 'font-mono' : '';
  const headingFontStyle: React.CSSProperties =
    brandKit?.headingFont === 'editorial'
      ? { fontFamily: "'Instrument Serif', Georgia, serif" }
      : brandKit?.headingFont === 'mono'
      ? { fontFamily: 'var(--mono)' }
      : { fontFamily: "'DM Sans', var(--sans)" };

  const accentHex = brandKit?.accentColor && /^#[0-9a-f]{3,8}$/i.test(brandKit.accentColor)
    ? brandKit.accentColor
    : undefined;

  const linkedScene = useMemo(() => {
    if (!slide.portal) return undefined;
    if (slide.portal.sceneId) {
      return allScenes.find((s) => s.id === slide.portal?.sceneId && !s.isTrashed);
    }
    return allScenes.find((s) => !s.isTrashed && s.appType !== 'deck');
  }, [allScenes, slide.portal]);

  const portalSummary = useMemo(
    () => resolveLivePortalSummary(linkedScene),
    [linkedScene]
  );

  const cloudTokens = useMemo(
    () => computeWordCloudLayout(slide.wordCloudEntries || []),
    [slide.wordCloudEntries]
  );

  const isRevealed = (stepIndex: number) => {
    if (!isPresenting || !slide.stepBuildEnabled || presenterBuildStep === undefined) {
      return true;
    }
    return stepIndex <= presenterBuildStep;
  };

  const safeBullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const safeMetrics = Array.isArray(slide.metrics) ? slide.metrics : [];
  const safeTitle = typeof slide.title === 'string' ? slide.title : 'Untitled Slide';
  const safePollOptions = Array.isArray(slide.poll?.options) ? slide.poll!.options : [];
  const pollTotalVotes = safePollOptions.reduce((s, o) => s + (Number(o.votes) || 0), 0);
  const ratingAverage = useMemo(() => {
    if (slide.poll?.kind !== 'rating') return null;
    const opts = Array.isArray(slide.poll.options) ? slide.poll.options : [];
    let sum = 0;
    let total = 0;
    opts.forEach((o, i) => {
      sum += (i + 1) * (Number(o.votes) || 0);
      total += Number(o.votes) || 0;
    });
    return total > 0 ? (sum / total).toFixed(2) : '—';
  }, [slide.poll]);

  // Automatic readability font-scale guardrail when bullets exceed 4 lines
  const denseBullets = safeBullets.length > 4 || safeTitle.length > 68;
  const containerSizingClass =
    viewFormat === 'fluid'
      ? 'min-h-[420px] h-auto'
      : 'min-h-[260px] sm:aspect-[16/9] sm:overflow-hidden';

  return (
    <div
      data-testid={`deck-slide-stage-${slide.id}`}
      className={`w-full rounded-[10px] border shadow-sm flex flex-col justify-between gap-2 p-5 sm:p-7 lg:p-8 transition-colors relative ${containerSizingClass} ${surfaceClass}`}
      style={headingFontStyle}
    >
      {/* Top Kicker & Brand Kit Row */}
      <div className="flex items-center justify-between gap-4 tabular-nums text-[11px] uppercase tracking-[0.07em] opacity-85 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {brandKit?.logoLabel && (
            <>
              <span
                className={`font-bold tracking-[0.1em] ${isInk ? 'text-indigo-300' : ''}`}
                style={accentHex && !isInk ? { color: accentHex } : undefined}
              >
                {brandKit.logoLabel}
              </span>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span className="truncate">{slide.kicker || `Slide ${slideNumber}`}</span>
          {slide.sectionTitle && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate hidden sm:inline">{slide.sectionTitle}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 tabular-nums">
          {slide.narration && (
            <span className="text-emerald-600 font-semibold">
              ● {slide.narration.durationSec}s
            </span>
          )}
          <span>
            {String(slideNumber).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Pinned Q&A Live Stage Banner */}
      {pinnedQa && (
        <div
          data-testid="deck-stage-pinned-qa"
          className="mt-2 rounded-[8px] border border-amber-600 bg-amber-50 text-black px-3.5 py-2 flex items-center justify-between gap-3 shrink-0"
        >
          <div className="min-w-0">
            <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] font-bold text-amber-700">
              Pinned Live Q&amp;A · {pinnedQa.author}
            </span>
            <div className="text-[12.5px] font-semibold truncate">{pinnedQa.text}</div>
          </div>
        </div>
      )}

      {/* Main Content Stage by Layout */}
      <div
        className={`flex-1 min-h-0 flex flex-col ${
          slide.layout === 'portal'
            ? 'justify-start py-1 overflow-hidden'
            : viewFormat === 'fluid'
              ? 'justify-center py-2'
              : 'py-1 sm:overflow-y-auto'
        }`}
      >
        {slide.layout === 'title' && (
          <div className="max-w-3xl space-y-4">
            {editingTitle && !isPresenting && onUpdateSlide ? (
              <input
                type="text"
                autoFocus
                data-testid="deck-inline-title-input"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  setEditingTitle(false);
                  const clean = titleDraft.trim();
                  if (clean && clean !== slide.title) onUpdateSlide({ title: clean });
                  else setTitleDraft(slide.title);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                  if (e.key === 'Escape') {
                    setTitleDraft(slide.title);
                    setEditingTitle(false);
                  }
                }}
                className={`w-full bg-transparent border-b border-[var(--velum-accent-brand)] !outline-none font-bold tracking-tight leading-[1.12] ${headingFontClass} ${
                  denseBullets ? 'text-[24px] sm:text-[32px]' : 'text-[28px] sm:text-[38px]'
                }`}
              />
            ) : isPresenting ? (
              <h1
                className={`font-bold tracking-tight leading-[1.12] text-balance ${headingFontClass} ${
                  denseBullets ? 'text-[24px] sm:text-[32px]' : 'text-[28px] sm:text-[38px]'
                }`}
              >
                {slide.title}
              </h1>
            ) : (
              <h2
                title={onUpdateSlide ? 'Double-click to edit headline inline' : undefined}
                onDoubleClick={() => {
                  if (onUpdateSlide) {
                    setTitleDraft(slide.title);
                    setEditingTitle(true);
                  }
                }}
                className={`font-bold tracking-tight leading-[1.12] text-balance ${headingFontClass} ${
                  onUpdateSlide ? 'cursor-text hover:opacity-90' : ''
                } ${denseBullets ? 'text-[24px] sm:text-[32px]' : 'text-[28px] sm:text-[38px]'}`}
              >
                {slide.title}
              </h2>
            )}
            {slide.subtitle && (
              <p className="text-[14px] sm:text-[16px] opacity-75 leading-relaxed max-w-2xl">
                {slide.subtitle}
              </p>
            )}
            {safeBullets.length > 0 && (
              <ul className="pt-3 flex flex-col gap-1.5 text-[13.5px] font-medium tracking-[-0.005em] opacity-80">
                {safeBullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 leading-snug">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[var(--velum-accent-brand)] opacity-75 shrink-0"
                    />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {slide.layout === 'metrics' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h2 className={`text-[24px] sm:text-[30px] font-bold tracking-tight leading-tight ${headingFontClass}`}>
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className="text-[13.5px] opacity-70">{slide.subtitle}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {safeMetrics.slice(0, 3).map((m, idx) => (
                <div
                  key={m.id}
                  className={`rounded-[8px] border p-4 transition-opacity ${subtleBorder} ${cardBg} ${
                    isRevealed(idx + 1) ? 'opacity-100' : 'opacity-15'
                  }`}
                >
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-60">
                    {m.label}
                  </div>
                  <div className="tabular-nums text-[26px] sm:text-[32px] font-bold mt-1.5 leading-none">
                    {m.value}
                  </div>
                  <div className="tabular-nums text-[11px] opacity-70 mt-2">{m.delta}</div>
                </div>
              ))}
            </div>

            {safeBullets.length > 0 && (
              <ul className="space-y-1 text-[13px] opacity-80 list-disc pl-5">
                {safeBullets.slice(0, 2).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {slide.layout === 'chart' && (
          <div className="space-y-3 min-h-0 flex flex-col justify-center">
            <div>
              <h2 className={`text-[22px] sm:text-[26px] font-bold tracking-tight leading-tight ${headingFontClass}`}>
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className="text-[12.5px] opacity-70 mt-0.5">{slide.subtitle}</p>
              )}
            </div>
            <div
              data-testid="deck-chart-visual"
              className={`rounded-[10px] border p-4 ${subtleBorder} ${cardBg}`}
            >
              {slide.chartData ? (
                <DeckChartVisual chart={slide.chartData} isInk={isInk} />
              ) : (
                <div className="tabular-nums text-[12px] opacity-60 py-6 text-center">
                  No chart data attached. Paste CSV in the Slide Inspector.
                </div>
              )}
            </div>
          </div>
        )}

        {slide.layout === 'word-cloud' && (
          <div className="space-y-4">
            <div>
              <h2 className={`text-[22px] sm:text-[26px] font-bold tracking-tight leading-tight ${headingFontClass}`}>
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className="text-[12.5px] opacity-70 mt-0.5">{slide.subtitle}</p>
              )}
            </div>

            <div
              data-testid="deck-word-cloud-stage"
              className={`rounded-[10px] border p-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 min-h-[160px] ${subtleBorder} ${cardBg}`}
            >
              {cloudTokens.length === 0 ? (
                <span className="tabular-nums text-[12px] opacity-60">
                  No words submitted yet — audience entries appear here live.
                </span>
              ) : (
                cloudTokens.map((token) => (
                  <span
                    key={token.word}
                    style={{
                      fontSize: `${token.fontSizePx}px`,
                      fontWeight: token.weight,
                      opacity: token.opacity,
                    }}
                    className="leading-none tracking-tight inline-flex items-baseline gap-1"
                  >
                    <span>{token.word}</span>
                    <sup className="tabular-nums text-[11px] opacity-55 ">
                      {token.count}
                    </sup>
                  </span>
                ))
              )}
            </div>

            {onSubmitWord && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = wordInput.trim();
                  if (!clean) return;
                  setWordInput('');
                  onSubmitWord(clean);
                }}
                className="flex items-center gap-2 max-w-md"
              >
                <input
                  type="text"
                  data-testid="deck-wordcloud-inline-input"
                  value={wordInput}
                  onChange={(e) => setWordInput(e.target.value)}
                  placeholder={slide.wordCloudPrompt || 'Add a word to the cloud…'}
                  className={`flex-1 h-8 px-2.5 rounded-[8px] border text-[12px] ${
                    isInk
                      ? 'border-zinc-700 bg-zinc-900 text-white'
                      : 'border-zinc-300 bg-white text-black'
                  }`}
                />
                <button
                  type="submit"
                  data-testid="deck-wordcloud-inline-submit"
                  className={`h-8 px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer ${
                    isInk ? 'bg-white text-zinc-950' : 'bg-zinc-950 text-white'
                  }`}
                >
                  Add Word
                </button>
              </form>
            )}
          </div>
        )}

        {slide.layout === 'code-quote' && (
          <div className="space-y-4">
            <div>
              <h2 className={`text-[22px] sm:text-[26px] font-bold tracking-tight leading-tight ${headingFontClass}`}>
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className="text-[12.5px] opacity-70 mt-0.5">{slide.subtitle}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {slide.quoteCallout?.quote && (
                <blockquote
                  className={`rounded-[10px] border p-5 flex flex-col justify-between gap-3 ${subtleBorder} ${cardBg} ${
                    !slide.codeBlock?.code && !slide.mediaUrl ? 'md:col-span-2' : ''
                  }`}
                >
                  <p className="text-[16px] sm:text-[18px] font-medium leading-relaxed">
                    “{slide.quoteCallout.quote}”
                  </p>
                  <footer className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-65">
                    — {slide.quoteCallout.author}
                  </footer>
                </blockquote>
              )}

              {slide.codeBlock?.code && (
                <div
                  className={`rounded-[10px] border p-4 tabular-nums text-[12px] leading-relaxed overflow-auto ${subtleBorder} bg-zinc-950 text-zinc-100 ${
                    !slide.quoteCallout?.quote && !slide.mediaUrl ? 'md:col-span-2' : ''
                  }`}
                >
                  <div className="text-[11px] uppercase tracking-[0.06em] opacity-55 mb-2">
                    {slide.codeBlock.language || 'code'}
                  </div>
                  <pre className="whitespace-pre-wrap break-words">{slide.codeBlock.code}</pre>
                </div>
              )}

              {slide.mediaUrl && (
                <div
                  className={`rounded-[10px] border overflow-hidden flex items-center justify-center max-h-56 ${subtleBorder} ${cardBg} ${
                    !slide.quoteCallout?.quote && !slide.codeBlock?.code ? 'md:col-span-2' : ''
                  }`}
                >
                  <img
                    src={slide.mediaUrl}
                    alt={slide.title}
                    className="max-h-52 w-auto object-contain"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {slide.layout === 'portal' && (
          <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className={`text-[19px] sm:text-[23px] font-bold tracking-tight leading-tight truncate ${headingFontClass}`}>
                  {slide.title}
                </h2>
                {slide.subtitle && (
                  <p className="text-[12px] opacity-70 truncate mt-0.5">{slide.subtitle}</p>
                )}
              </div>
              {portalSummary && onOpenPortalScene && (
                <button
                  type="button"
                  data-testid="deck-portal-open-source"
                  onClick={() => onOpenPortalScene(portalSummary.sceneId)}
                  className={`h-7 px-2.5 rounded-[8px] border text-[11px] font-medium shrink-0 cursor-pointer ${
                    isInk
                      ? 'border-zinc-700 hover:border-white'
                      : 'border-zinc-300 hover:border-black'
                  }`}
                >
                  Open Live {portalSummary.appName} →
                </button>
              )}
            </div>

            {/* LIVE CALQUE PORTAL FRAME */}
            <div
              data-testid="deck-live-portal-frame"
              className={`flex-1 min-h-0 rounded-[10px] border p-3 flex flex-col justify-between gap-2 overflow-hidden ${subtleBorder} ${cardBg}`}
            >
              {portalSummary ? (
                <>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--velum-border)]/70 shrink-0">
                    <div className="min-w-0">
                      <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-65">
                        Live Synced Portal · {portalSummary.appName} · {slide.portal?.zoomPct || 100}% zoom
                      </div>
                      <div className="text-[14px] font-bold truncate mt-0.5">
                        {portalSummary.title}
                      </div>
                    </div>
                    <div className="tabular-nums text-[11px] opacity-70 shrink-0 hidden sm:block ">
                      {portalSummary.headlineStats.join(' · ')}
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll grid grid-cols-2 sm:grid-cols-3 gap-2 py-1 content-start">
                    {portalSummary.previewItems.length > 0 ? (
                      portalSummary.previewItems.slice(0, 6).map((item, idx) => {
                        const darkItemBg = isDarkColorHex(item.color);
                        return (
                          <div
                            key={idx}
                            data-testid={`deck-portal-item-${idx}`}
                            style={{ backgroundColor: item.color }}
                            className={`rounded-[8px] border px-2.5 py-1.5 min-w-0 ${
                              darkItemBg
                                ? 'border-white/20 text-zinc-100'
                                : 'border-black/15 text-zinc-950'
                            }`}
                          >
                            <div className="text-[11.5px] font-semibold truncate">{item.label}</div>
                            <div
                              className={`tabular-nums text-[11px] truncate mt-0.5 ${
                                darkItemBg ? 'text-zinc-300' : 'text-zinc-700'
                              }`}
                            >
                              {item.meta}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="col-span-full text-center tabular-nums text-[12px] opacity-65 py-4">
                        Live board connected ({portalSummary.elementCount} canvas elements)
                      </div>
                    )}
                  </div>

                  <div className="tabular-nums text-[11px] opacity-60 flex items-center justify-between shrink-0 pt-1 border-t border-[var(--velum-border)]/50">
                    <span className="truncate">{slide.portal?.caption}</span>
                    <span className="shrink-0">Synced · {portalSummary.updatedAt}</span>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2">
                  <div className="text-[14px] font-semibold">No Live Board Linked Yet</div>
                  <p className="text-[12px] opacity-65 max-w-sm">
                    Link any Trace, Huddle, Schema, Plan, Frame, Flow, or Atlas board to display a live portal here.
                  </p>
                  {onRequestPickPortal && (
                    <button
                      type="button"
                      onClick={onRequestPickPortal}
                      className="h-8 px-3 rounded-[8px] bg-black text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Select Workspace Board
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {slide.layout === 'comparison' && (
          <div className="my-auto space-y-2.5">
            <div>
              <h2 className={`text-[20px] sm:text-[24px] font-bold tracking-tight leading-tight ${headingFontClass}`}>
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className="text-[12px] opacity-70 mt-0.5">{slide.subtitle}</p>
              )}
            </div>

            {(!slide.poll?.enabled ||
              (slide.leftColumnBullets || []).length > 0 ||
              (slide.rightColumnBullets || []).length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={`rounded-[8px] border p-3 transition-opacity ${subtleBorder} ${cardBg} ${
                    isRevealed(1) ? 'opacity-100' : 'opacity-15'
                  }`}
                >
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] font-bold">
                    {slide.leftColumnTitle || 'Option A'}
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[12px] list-disc pl-4 opacity-85">
                    {(slide.leftColumnBullets || []).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
                <div
                  className={`rounded-[8px] border p-3 transition-opacity ${subtleBorder} ${cardBg} ${
                    isRevealed(2) ? 'opacity-100' : 'opacity-15'
                  }`}
                >
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] font-bold">
                    {slide.rightColumnTitle || 'Option B'}
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[12px] list-disc pl-4 opacity-85">
                    {(slide.rightColumnBullets || []).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {slide.poll?.enabled && (
              <div
                data-testid="deck-slide-poll"
                className={`rounded-[8px] border p-2.5 sm:p-3 transition-opacity ${subtleBorder} ${cardBg} ${
                  isRevealed(3) ? 'opacity-100' : 'opacity-15'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <span className="text-[12px] font-semibold">
                    {slide.poll.kind === 'quiz' ? 'Quiz: ' : slide.poll.kind === 'rating' ? 'Rating (1–5): ' : ''}
                    {slide.poll.question}
                  </span>
                  <span className="tabular-nums text-[11px] opacity-65 ">
                    {ratingAverage !== null
                      ? `Avg ${ratingAverage} / 5 · ${pollTotalVotes} responses`
                      : `${pollTotalVotes} votes · click to vote`}
                  </span>
                </div>
                <div
                  className={`grid gap-2 ${
                    safePollOptions.length >= 5
                      ? 'grid-cols-2 sm:grid-cols-5'
                      : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  {safePollOptions.map((opt) => {
                    const pct =
                      pollTotalVotes > 0 ? Math.round((opt.votes / pollTotalVotes) * 100) : 0;
                    const isQuizCorrect =
                      slide.poll?.kind === 'quiz' &&
                      slide.poll?.revealed &&
                      slide.poll?.correctOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`deck-poll-opt-${opt.id}`}
                        onClick={() => onVotePoll?.(opt.id)}
                        className={`text-left rounded-[8px] border px-2.5 py-1.5 cursor-pointer transition-colors ${
                          isQuizCorrect
                            ? 'border-emerald-600 bg-emerald-100 text-black'
                            : isInk
                            ? 'border-zinc-700 hover:border-white'
                            : 'border-zinc-300 hover:border-black bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 text-[11.5px] font-medium">
                          <span className="leading-snug break-words text-left">
                            {isQuizCorrect ? '✓ ' : ''}
                            {opt.label}
                          </span>
                          <span className="tabular-nums text-[11px] shrink-0 pt-0.5">
                            {pct}% ({opt.votes})
                          </span>
                        </div>
                        <div className={`h-1.5 rounded-full mt-1.5 overflow-hidden ${isInk ? 'bg-zinc-800' : 'bg-zinc-200'}`}>
                          <div
                            className={`h-full rounded-full transition-[width] duration-500 ease-out ${isQuizCorrect ? 'bg-emerald-600' : isInk ? 'bg-white' : 'bg-zinc-950'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {(slide.layout === 'split' || slide.layout === 'closing') && (
          <div className="max-w-3xl space-y-4">
            {editingTitle && !isPresenting && onUpdateSlide ? (
              <input
                type="text"
                autoFocus
                data-testid="deck-inline-title-input"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  setEditingTitle(false);
                  const clean = titleDraft.trim();
                  if (clean && clean !== slide.title) onUpdateSlide({ title: clean });
                  else setTitleDraft(slide.title);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                  if (e.key === 'Escape') {
                    setTitleDraft(slide.title);
                    setEditingTitle(false);
                  }
                }}
                className={`w-full bg-transparent border-b border-[var(--velum-accent-brand)] !outline-none font-bold tracking-tight leading-tight ${headingFontClass} ${
                  denseBullets ? 'text-[22px] sm:text-[28px]' : 'text-[26px] sm:text-[34px]'
                }`}
              />
            ) : (
              <h2
                title={!isPresenting && onUpdateSlide ? 'Double-click to edit headline inline' : undefined}
                onDoubleClick={() => {
                  if (!isPresenting && onUpdateSlide) {
                    setTitleDraft(slide.title);
                    setEditingTitle(true);
                  }
                }}
                className={`font-bold tracking-tight leading-tight ${headingFontClass} ${
                  !isPresenting && onUpdateSlide ? 'cursor-text hover:opacity-90' : ''
                } ${denseBullets ? 'text-[22px] sm:text-[28px]' : 'text-[26px] sm:text-[34px]'}`}
              >
                {slide.title}
              </h2>
            )}
            {slide.subtitle && (
              <p className="text-[14px] sm:text-[15.5px] opacity-75 leading-relaxed">
                {slide.subtitle}
              </p>
            )}
            {safeBullets.length > 0 && (
              <ul className={`pt-2 ${denseBullets ? 'space-y-1.5' : 'space-y-2.5'}`}>
                {safeBullets.map((b, idx) => (
                  <li
                    key={idx}
                    className={`flex items-start gap-3 transition-opacity ${
                      denseBullets ? 'text-[12.5px]' : 'text-[14px]'
                    } ${isRevealed(idx + 1) ? 'opacity-100' : 'opacity-15'}`}
                  >
                    <span className="tabular-nums text-[11px] opacity-55 mt-0.5 ">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Structured Data Table Block (Audit #6) */}
        {slide.tableData && Array.isArray(slide.tableData.headers) && slide.tableData.headers.length > 0 && (
          <div
            data-testid="deck-slide-table"
            className={`mt-4 rounded-[8px] border overflow-hidden ${subtleBorder} ${cardBg}`}
          >
            <table className="w-full text-left border-collapse text-[11.5px]">
              <thead>
                <tr className={`border-b ${subtleBorder}`}>
                  {slide.tableData.headers.map((h, i) => (
                    <th key={i} className="px-3 py-2 font-mono text-[11px] uppercase tracking-[0.05em] opacity-70 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(slide.tableData.rows || []).map((row, ri) => (
                  <tr key={ri} className={ri > 0 ? `border-t ${subtleBorder}` : ''}>
                    {row.map((cell, ci) => (
                      <td key={ci} className={`px-3 py-1.5 ${ci === 0 ? 'font-semibold' : 'opacity-85'}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Sanitized AI-Generated SVG Infographic / Diagram (Audit #40) */}
        {sanitizedSvg && (
          <div
            data-testid="deck-slide-custom-svg"
            className={`mt-4 rounded-[8px] border p-3 flex items-center justify-center overflow-hidden ${subtleBorder} ${cardBg} [&>svg]:max-h-52 [&>svg]:w-full`}
            dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
          />
        )}
      </div>

      {/* Subtle Footer Bar */}
      <div className="flex items-center justify-between gap-4 tabular-nums text-[11px] opacity-55 shrink-0">
        <span className="truncate">
          {brandKit?.footerText || 'Calque Deck · Live Workspace Presentation'}
        </span>
        <span className="shrink-0">
          {slide.owner ? `${slide.owner} · ` : ''}
          {slide.stepBuildEnabled ? 'Step-build' : 'Single reveal'}
          {slide.transition ? ` · ${slide.transition}` : ''}
        </span>
      </div>
    </div>
  );
}
