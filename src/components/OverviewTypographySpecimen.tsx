import React, { useState, useMemo } from 'react';
import {
  STUDIO_DISPLAY_FONTS,
  STUDIO_CURSIVE_FONTS,
  StudioStylePreferences,
} from './StudioStyleDrawer';
import { TypographyAnatomySpecimenSVG } from './illustrations/VelumIllustrations';
import { computeSpecimenMetrics, OVERVIEW_SPECIMEN_PRESETS } from '../utils/overviewTypography';

interface OverviewTypographySpecimenProps {
  stylePrefs: StudioStylePreferences;
  onUpdatePref: <K extends keyof StudioStylePreferences>(
    key: K,
    val: StudioStylePreferences[K]
  ) => void;
}

export function OverviewTypographySpecimen({
  stylePrefs,
  onUpdatePref,
}: OverviewTypographySpecimenProps) {
  const [sampleText, setSampleText] = useState<string>(OVERVIEW_SPECIMEN_PRESETS[0]);

  const activeDisplay =
    STUDIO_DISPLAY_FONTS.find((f) => f.id === stylePrefs.displayFont) || STUDIO_DISPLAY_FONTS[0];
  const activeCursive =
    STUDIO_CURSIVE_FONTS.find((c) => c.id === stylePrefs.cursiveFont) || STUDIO_CURSIVE_FONTS[0];

  const metrics = useMemo(
    () => computeSpecimenMetrics(sampleText || OVERVIEW_SPECIMEN_PRESETS[0]),
    [sampleText]
  );

  return (
    <section
      id="typography-atelier"
      aria-label="Live Typography and Calligraphic Specimen"
      className="py-12 sm:py-16 px-4 sm:px-6 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]/55 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--velum-accent)]">
              Type &amp; Script Atelier
            </div>
            <h2 className="font-display velum-section-title font-bold text-[var(--velum-ink)]">
              Architectural display type paired with living calligraphic ink
            </h2>
            <p className="text-sm text-[var(--velum-ink-secondary)] leading-relaxed">
              Type any phrase below to test Calque&apos;s synchronized display faces, italic editorial contrast, flowing cursive annotation scripts, and tabular monospace metrics live.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto min-w-0">
            <label htmlFor="overview-specimen-input" className="sr-only">
              Live Specimen Text
            </label>
            <input
              id="overview-specimen-input"
              type="text"
              maxLength={48}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Type your headline phrase..."
              className="h-10 px-3.5 rounded-[9px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-sm text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)] focus:outline-none focus:ring-2 focus:ring-[var(--velum-accent-ring)] focus:border-[var(--velum-accent)] w-full sm:w-64 min-w-0"
            />
            <div className="velum-instrument-rail inline-flex flex-wrap items-center gap-0.5 p-0.5">
              {OVERVIEW_SPECIMEN_PRESETS.slice(0, 3).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-active={sampleText === preset ? 'true' : 'false'}
                  onClick={() => setSampleText(preset)}
                  className={`velum-instrument-btn px-2.5 py-2 rounded-[7px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sampleText === preset
                      ? 'text-[var(--velum-accent)]'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {preset.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Open Hairline-Ruled Broadsheet Spread (No enclosing card box) */}
        <div className="border-y border-[var(--velum-border-strong)] py-7 sm:py-9">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left: Editorial Display & Italic Contrast Specimen */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-[var(--velum-border)] pb-7 lg:pb-0 lg:pr-10 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular uppercase tracking-wider text-[11px] text-[var(--velum-ink-muted)]">
                  Display · {activeDisplay.label}
                </span>
                <div className="velum-instrument-rail inline-flex flex-wrap items-center gap-0.5 p-0.5">
                  {STUDIO_DISPLAY_FONTS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      data-active={stylePrefs.displayFont === f.id ? 'true' : 'false'}
                      onClick={() => onUpdatePref('displayFont', f.id)}
                      style={{ fontFamily: f.cssFamily }}
                      className={`velum-instrument-btn px-2 py-1 rounded-[6px] text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        stylePrefs.displayFont === f.id
                          ? 'text-[var(--velum-accent)]'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {f.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="py-2 space-y-2.5 min-w-0">
                <div
                  className="font-display font-bold tracking-[-0.028em] text-[var(--velum-ink)] leading-[1.08] break-words transition-all"
                  style={{ fontSize: `clamp(1.5rem, 2.5vw + 0.65rem, ${Math.min(44, metrics.displaySizePx)}px)` }}
                >
                  {sampleText || OVERVIEW_SPECIMEN_PRESETS[0]}
                </div>
                <div className="font-editorial-italic text-base sm:text-xl text-[var(--velum-accent)] break-words">
                  {sampleText || OVERVIEW_SPECIMEN_PRESETS[0]} — Editorial Italic Accent
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                <span>--font-display: {activeDisplay.label}</span>
                <span>
                  {metrics.glyphCount} glyphs · {metrics.wordCount} words · Ratio {metrics.scaleRatioLabel}
                </span>
              </div>
            </div>

            {/* Right: Cursive Calligraphic Script & Baseline Ruler Specimen */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-6 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular uppercase tracking-wider text-[11px] text-[var(--velum-ink-muted)]">
                  Ink Script · {activeCursive.label}
                </span>
                <div className="velum-instrument-rail inline-flex flex-wrap items-center gap-0.5 p-0.5">
                  {STUDIO_CURSIVE_FONTS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-active={stylePrefs.cursiveFont === c.id ? 'true' : 'false'}
                      onClick={() => onUpdatePref('cursiveFont', c.id)}
                      style={{
                        fontFamily: c.cssFamily,
                        fontStyle: c.italic ? 'italic' : 'normal',
                      }}
                      className={`velum-instrument-btn px-2 py-0.5 rounded-[6px] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        stylePrefs.cursiveFont === c.id
                          ? 'text-[var(--velum-accent)]'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {c.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="py-1 min-w-0">
                <div
                  className="font-cursive text-[var(--velum-accent)] leading-[1.12] break-words transition-all"
                  style={{ fontSize: `clamp(1.65rem, 2.8vw + 0.7rem, ${Math.min(40, metrics.cursiveSizePx)}px)` }}
                >
                  {sampleText || OVERVIEW_SPECIMEN_PRESETS[0]}
                </div>
              </div>

              <div className="space-y-1.5">
                <TypographyAnatomySpecimenSVG className="w-full h-14" />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  <span>--font-cursive: {activeCursive.label}</span>
                  <span>UI Body: DM Sans · {metrics.captionSizePx}px</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
