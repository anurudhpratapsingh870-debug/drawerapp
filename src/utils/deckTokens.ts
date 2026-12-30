import {
  DECK_THEME_PRESETS,
  type DeckThemePreset,
  isDarkHex,
} from './deckCanvas';
import type { DeckFontFamily, DeckSlide, DeckState } from './deckEngine';

/**
 * Semantic DeckThemeTokens v3:
 * Binds slide backgrounds, surfaces, inks, accents, borders, chart series,
 * and typography to named roles so whole-deck theme switches are non-destructive.
 */
export interface DeckThemeTokens {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceMuted: string;
  ink: string;
  muted: string;
  accent: string;
  border: string;
  chartSeries: string[];
  headingFont: DeckFontFamily;
  bodyFont: DeckFontFamily;
  radiusScale: {
    sm: number;
    md: number;
    lg: number;
  };
}

export function buildThemeTokensFromPreset(preset: DeckThemePreset): DeckThemeTokens {
  const mode: 'light' | 'dark' = isDarkHex(preset.background) ? 'dark' : 'light';
  const primaryBar = mode === 'dark' ? '#e2e8f0' : preset.ink;
  return {
    id: preset.id,
    name: preset.name,
    mode,
    bg: preset.background,
    surface: preset.surface,
    surfaceMuted: preset.secondary,
    ink: preset.ink,
    muted: preset.muted,
    accent: preset.accent,
    border: mode === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(20,24,31,0.10)',
    chartSeries: [
      primaryBar,
      preset.accent,
      mode === 'dark' ? '#38bdf8' : '#0ea5e9',
      mode === 'dark' ? '#34d399' : '#15803d',
    ],
    headingFont: preset.headingFont,
    bodyFont: preset.bodyFont,
    radiusScale: { sm: 6, md: 10, lg: 16 },
  };
}

export const DECK_THEME_TOKENS_LIBRARY: DeckThemeTokens[] = DECK_THEME_PRESETS.map(
  buildThemeTokensFromPreset
);

export function resolveChartSeriesForSurface(
  seriesColors: string[] | undefined,
  darkSlide: boolean
): string[] {
  const fallback = darkSlide
    ? ['#e2e8f0', '#8090ff', '#38bdf8', '#34d399']
    : ['#181a1f', '#3b4be0', '#15803d', '#b45309'];
  if (!seriesColors || seriesColors.length === 0) return fallback;
  if (!darkSlide) return seriesColors;
  return seriesColors.map((hex, i) => (isDarkHex(hex) ? fallback[i % fallback.length] : hex));
}

export function applyThemeTokensToSlide(slide: DeckSlide, tokens: DeckThemeTokens): DeckSlide {
  const nextEls = slide.elements?.map((el) => {
    if (el.kind === 'text') {
      const isDisplay = el.role === 'display' || el.role === 'heading';
      const isMuted = el.role === 'caption' || el.role === 'kicker';
      return {
        ...el,
        color: isMuted ? tokens.muted : tokens.ink,
        fontFamily: isDisplay ? tokens.headingFont : el.role === 'body' ? tokens.bodyFont : el.fontFamily,
      };
    }
    if (el.kind === 'shape' && el.shapeType !== 'line' && el.shapeType !== 'arrow' && el.shapeType !== 'divider') {
      return {
        ...el,
        fill: tokens.surfaceMuted,
        stroke: tokens.border,
      };
    }
    if (el.kind === 'link') {
      return {
        ...el,
        fill: tokens.accent,
        color: isDarkHex(tokens.accent) ? '#ffffff' : '#111215',
      };
    }
    if (el.kind === 'chart' && el.chartData) {
      return {
        ...el,
        fill: tokens.mode === 'dark' ? 'rgba(255,255,255,0.06)' : '#ffffff',
        stroke: tokens.border,
        chartData: {
          ...el.chartData,
          seriesColors: tokens.chartSeries,
        },
      };
    }
    return el;
  });

  return {
    ...slide,
    backgroundColor: tokens.bg,
    backgroundGradient: null,
    surface: tokens.mode === 'dark' ? 'ink' : 'paper',
    elements: nextEls,
  };
}

export function applyThemeTokensToDeck(state: DeckState, tokens: DeckThemeTokens): DeckState {
  return {
    ...state,
    brandKit: {
      ...state.brandKit,
      accentColor: tokens.accent,
      headingFont:
        tokens.headingFont === 'Instrument Serif'
          ? 'editorial'
          : tokens.headingFont === 'JetBrains Mono'
            ? 'mono'
            : 'geometric',
    },
    slides: state.slides.map((sl) => applyThemeTokensToSlide(sl, tokens)),
  };
}
