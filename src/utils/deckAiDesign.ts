import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  DECK_THEME_PRESETS,
  createDeckCanvasElement,
  getSlideBgColor,
  nextDeckElId,
  type DeckCanvasElement,
} from './deckCanvas';
import {
  convertSlideToFreeCanvas,
  type DeckBrandKit,
  type DeckSlide,
  type DeckSlideSurface,
  type DeckState,
} from './deckEngine';
import { authorizedFetch } from '../services/clientAuth';

export interface DeckMagicDesignVariant {
  id: string;
  name: string;
  description: string;
  backgroundColor: string;
  surface: DeckSlideSurface;
  elements: DeckCanvasElement[];
}

export interface DeckDesignCriticIssue {
  id: string;
  elementId?: string;
  kind: 'overlap' | 'contrast' | 'off-canvas' | 'cramped-margin';
  severity: 'warning' | 'error';
  message: string;
  autoFixed: boolean;
}

export interface AiSourceMeta {
  source: 'ai' | 'local-deterministic';
  model?: string;
}

function extractSlideContent(slide: DeckSlide) {
  const hydrated = slide.elements?.length ? slide : convertSlideToFreeCanvas(slide);
  const els = (hydrated.elements || []).filter((e) => !e.hidden);

  const textEls = els
    .filter((e) => e.kind === 'text' && (e.text || '').trim())
    .sort((a, b) => (b.fontSize || 20) - (a.fontSize || 20) || a.y - b.y);

  const kickerEl = textEls.find((e) => e.role === 'kicker') || null;
  const headingEl =
    textEls.find((e) => e.role === 'display' || e.role === 'heading') ||
    textEls.find((e) => e.id !== kickerEl?.id) ||
    null;
  const bodyEls = textEls.filter((e) => e.id !== kickerEl?.id && e.id !== headingEl?.id);

  const kicker = (kickerEl?.text || slide.kicker || 'HIGHLIGHT').trim();
  const title = (headingEl?.text || slide.title || 'Strategic Overview').trim();
  const subtitle = (
    bodyEls[0]?.text ||
    slide.subtitle ||
    (slide.bullets?.length ? slide.bullets[0] : 'Key insights, metrics, and clear next actions.')
  ).trim();

  const extraPoints: string[] = [];
  for (const b of bodyEls.slice(1)) {
    if (b.text?.trim()) extraPoints.push(b.text.trim());
  }
  for (const b of slide.bullets || []) {
    if (b.trim() && !extraPoints.includes(b.trim()) && b.trim() !== subtitle) {
      extraPoints.push(b.trim());
    }
  }
  for (const m of slide.metrics || []) {
    extraPoints.push(`${m.label}: ${m.value} (${m.delta})`);
  }
  if (extraPoints.length === 0) {
    extraPoints.push(
      'Focused execution across core priorities',
      'Measurable outcome tracking every milestone',
      'Aligned ownership and launch timeline'
    );
  }

  const visualEl =
    els.find((e) => e.kind === 'image' || e.kind === 'chart' || e.kind === 'table' || e.kind === 'video') ||
    null;
  const linkEl = els.find((e) => e.kind === 'link') || null;

  return { kicker, title, subtitle, extraPoints, visualEl, linkEl, rawElements: els };
}

function resolveBrandAccent(deckTheme?: string, brandKit?: DeckBrandKit): { accent: string; headingFont: string; bodyFont: string } {
  const preset = DECK_THEME_PRESETS.find((t) => t.id === deckTheme || t.name === deckTheme);
  const accent =
    brandKit?.accentColor && /^#[0-9a-fA-F]{6}$/.test(brandKit.accentColor)
      ? brandKit.accentColor
      : preset?.accent || '#3b4be0';
  const headingFont =
    brandKit?.headingFont === 'editorial'
      ? 'Instrument Serif'
      : brandKit?.headingFont === 'mono'
        ? 'JetBrains Mono'
        : preset?.headingFont || 'DM Sans';
  const bodyFont = preset?.bodyFont || 'DM Sans';
  return { accent, headingFont, bodyFont };
}

/**
 * Deterministically composes 3 genuinely distinct layout variants from the slide's
 * real text, visual, chart, table, and brand/theme metadata.
 */
export function generateLocalMagicDesignVariants(
  slide: DeckSlide,
  deckTheme?: string,
  brandKit?: DeckBrandKit
): DeckMagicDesignVariant[] {
  const content = extractSlideContent(slide);
  const { accent, headingFont, bodyFont } = resolveBrandAccent(deckTheme, brandKit);
  const W = DECK_CANVAS_WIDTH;
  const H = DECK_CANVAS_HEIGHT;

  const cloneVisual = (x: number, y: number, w: number, h: number, z: number): DeckCanvasElement => {
    if (content.visualEl) {
      return {
        ...structuredClone(content.visualEl),
        id: nextDeckElId(content.visualEl.kind),
        x,
        y,
        width: w,
        height: h,
        zIndex: z,
      };
    }
    if (slide.mediaUrl) {
      return createDeckCanvasElement('image', {
        x,
        y,
        width: w,
        height: h,
        zIndex: z,
        src: slide.mediaUrl,
        alt: content.title,
        objectFit: 'cover',
        borderRadius: 18,
      });
    }
    return createDeckCanvasElement('shape', {
      x,
      y,
      width: w,
      height: h,
      zIndex: z,
      shapeType: 'rounded',
      fill: '#eaeef8',
      borderRadius: 20,
      label: content.extraPoints[0]?.slice(0, 40) || 'Visual Focus',
      color: '#181a1f',
      fontSize: 22,
    });
  };

  // Variant 1: Editorial Split (asymmetric editorial 2-column layout)
  const editorialElements: DeckCanvasElement[] = [
    createDeckCanvasElement('shape', {
      x: 72,
      y: 72,
      width: 48,
      height: 6,
      zIndex: 2,
      shapeType: 'pill',
      fill: accent,
      borderRadius: 999,
    }),
    createDeckCanvasElement('text', {
      x: 72,
      y: 94,
      width: 520,
      height: 32,
      zIndex: 3,
      text: content.kicker.toUpperCase(),
      role: 'kicker',
      fontFamily: bodyFont,
      fontSize: 15,
      fontWeight: 600,
      color: '#5d6370',
      letterSpacing: 0.08,
    }),
    createDeckCanvasElement('text', {
      x: 72,
      y: 148,
      width: 540,
      height: 220,
      zIndex: 4,
      text: content.title,
      role: 'display',
      fontFamily: 'Instrument Serif',
      fontSize: content.title.length > 48 ? 64 : 84,
      fontWeight: 400,
      italic: true,
      color: '#181a1f',
      lineHeight: 1.0,
    }),
    createDeckCanvasElement('text', {
      x: 72,
      y: 396,
      width: 520,
      height: 180,
      zIndex: 5,
      text: content.subtitle,
      role: 'body',
      fontFamily: bodyFont,
      fontSize: 22,
      fontWeight: 400,
      color: '#3f4450',
      lineHeight: 1.45,
    }),
    createDeckCanvasElement('shape', {
      x: 650,
      y: 64,
      width: 558,
      height: 592,
      zIndex: 1,
      shapeType: 'rounded',
      fill: '#f1ebe0',
      borderRadius: 24,
      strokeWidth: 0,
    }),
    cloneVisual(682, 96, 494, 528, 6),
  ];

  // Variant 2: Dark Spotlight (cinematic ink canvas with spotlight framing)
  const darkAccent = accent === '#000000' || accent === '#181a1f' ? '#6366f1' : accent;
  const darkElements: DeckCanvasElement[] = [
    createDeckCanvasElement('shape', {
      x: 68,
      y: 68,
      width: 190,
      height: 36,
      zIndex: 2,
      shapeType: 'pill',
      fill: darkAccent,
      label: content.kicker.slice(0, 24),
      color: '#ffffff',
      fontSize: 13,
      borderRadius: 999,
    }),
    createDeckCanvasElement('text', {
      x: 68,
      y: 134,
      width: 680,
      height: 170,
      zIndex: 4,
      text: content.title,
      role: 'display',
      fontFamily: headingFont,
      fontSize: content.title.length > 52 ? 52 : 68,
      fontWeight: 600,
      color: '#f8fafc',
      lineHeight: 1.06,
    }),
    createDeckCanvasElement('text', {
      x: 68,
      y: 326,
      width: 620,
      height: 120,
      zIndex: 5,
      text: content.subtitle,
      role: 'body',
      fontFamily: bodyFont,
      fontSize: 21,
      fontWeight: 400,
      color: '#cbd5e1',
      lineHeight: 1.45,
    }),
    createDeckCanvasElement('shape', {
      x: 68,
      y: 486,
      width: 620,
      height: 156,
      zIndex: 3,
      shapeType: 'rounded',
      fill: '#1e222d',
      stroke: '#303647',
      strokeWidth: 1,
      borderRadius: 16,
    }),
    createDeckCanvasElement('text', {
      x: 92,
      y: 508,
      width: 572,
      height: 112,
      zIndex: 6,
      text: content.extraPoints.slice(0, 3).map((p) => `•  ${p}`).join('\n'),
      role: 'body',
      fontFamily: bodyFont,
      fontSize: 18,
      fontWeight: 400,
      color: '#e2e8f0',
      lineHeight: 1.5,
    }),
    cloneVisual(732, 92, 476, 548, 4),
  ];

  // Variant 3: Metric Grid Cards (structured top banner + 3 aligned cards)
  const cardItems = (slide.metrics?.length
    ? slide.metrics.slice(0, 3).map((m) => ({
        eyebrow: m.label,
        headline: m.value,
        note: m.delta,
      }))
    : content.extraPoints.slice(0, 3).map((pt, idx) => ({
        eyebrow: `KEY POINT 0${idx + 1}`,
        headline: pt.length > 32 ? `${pt.slice(0, 29)}…` : pt,
        note: idx === 0 ? content.kicker : 'Aligned initiative',
      }))
  );
  while (cardItems.length < 3) {
    const idx = cardItems.length;
    cardItems.push({
      eyebrow: `PILLAR 0${idx + 1}`,
      headline: idx === 0 ? content.title.slice(0, 26) : 'Execution Track',
      note: 'Verified milestone',
    });
  }

  const cardGap = 24;
  const cardW = Math.floor((W - 144 - cardGap * 2) / 3);
  const cardColors = ['#ffffff', '#ffffff', '#ffffff'];
  const metricGridElements: DeckCanvasElement[] = [
    createDeckCanvasElement('text', {
      x: 72,
      y: 56,
      width: 520,
      height: 30,
      zIndex: 2,
      text: content.kicker,
      role: 'kicker',
      fontFamily: bodyFont,
      fontSize: 15,
      fontWeight: 600,
      color: accent,
      letterSpacing: 0.08,
    }),
    createDeckCanvasElement('text', {
      x: 72,
      y: 96,
      width: W - 144,
      height: 92,
      zIndex: 3,
      text: content.title,
      role: 'heading',
      fontFamily: headingFont,
      fontSize: content.title.length > 56 ? 44 : 56,
      fontWeight: 600,
      color: '#181a1f',
      lineHeight: 1.08,
    }),
    createDeckCanvasElement('text', {
      x: 72,
      y: 196,
      width: W - 144,
      height: 54,
      zIndex: 4,
      text: content.subtitle,
      role: 'body',
      fontFamily: bodyFont,
      fontSize: 20,
      fontWeight: 400,
      color: '#525866',
      lineHeight: 1.4,
    }),
    ...cardItems.flatMap((card, i) => {
      const cx = 72 + i * (cardW + cardGap);
      const cy = 286;
      const ch = H - cy - 72;
      return [
        createDeckCanvasElement('shape', {
          x: cx,
          y: cy,
          width: cardW,
          height: ch,
          zIndex: 2 + i,
          shapeType: 'rounded',
          fill: cardColors[i % cardColors.length],
          stroke: '#dce1ea',
          strokeWidth: 1,
          borderRadius: 18,
          shadow: true,
        }),
        createDeckCanvasElement('text', {
          x: cx + 28,
          y: cy + 32,
          width: cardW - 56,
          height: 30,
          zIndex: 10 + i,
          text: card.eyebrow,
          role: 'kicker',
          fontFamily: bodyFont,
          fontSize: 13,
          fontWeight: 600,
          color: accent,
        }),
        createDeckCanvasElement('text', {
          x: cx + 28,
          y: cy + 78,
          width: cardW - 56,
          height: 140,
          zIndex: 11 + i,
          text: card.headline,
          role: 'heading',
          fontFamily: headingFont,
          fontSize: card.headline.length > 16 ? 28 : 44,
          fontWeight: 600,
          color: '#181a1f',
          lineHeight: 1.15,
        }),
        createDeckCanvasElement('text', {
          x: cx + 28,
          y: cy + ch - 62,
          width: cardW - 56,
          height: 34,
          zIndex: 12 + i,
          text: card.note,
          role: 'caption',
          fontFamily: bodyFont,
          fontSize: 15,
          fontWeight: 500,
          color: '#5d6370',
        }),
      ];
    }),
  ];

  return [
    {
      id: 'variant_editorial_split',
      name: 'Editorial Split',
      description: 'Warm asymmetric two-column layout pairing serif headline with framed visual',
      backgroundColor: '#FAF6EE',
      surface: 'cream',
      elements: editorialElements,
    },
    {
      id: 'variant_dark_spotlight',
      name: 'Dark Spotlight',
      description: 'High-contrast ink backdrop with pill kicker, key points card, and hero stage',
      backgroundColor: '#14161C',
      surface: 'ink',
      elements: darkElements,
    },
    {
      id: 'variant_metric_grid',
      name: 'Metric Grid Cards',
      description: 'Clean executive top banner over three structured, balanced summary cards',
      backgroundColor: '#F4F6FA',
      surface: 'paper',
      elements: metricGridElements,
    },
  ];
}

const PHRASE_TRANSLATIONS: Record<string, Record<string, string>> = {
  es: {
    overview: 'Resumen',
    summary: 'Resumen ejecutivo',
    roadmap: 'Hoja de ruta',
    launch: 'Lanzamiento',
    metrics: 'Métricas',
    'next steps': 'Próximos pasos',
    'thank you': 'Gracias',
    'q&a': 'Preguntas y respuestas',
    timeline: 'Cronograma',
    highlights: 'Aspectos destacados',
  },
  fr: {
    overview: 'Aperçu',
    summary: 'Synthèse',
    roadmap: 'Feuille de route',
    launch: 'Lancement',
    metrics: 'Indicateurs',
    'next steps': 'Prochaines étapes',
    'thank you': 'Merci',
    'q&a': 'Questions et réponses',
    timeline: 'Calendrier',
    highlights: 'Points clés',
  },
  de: {
    overview: 'Überblick',
    summary: 'Zusammenfassung',
    roadmap: 'Roadmap',
    launch: 'Markteinführung',
    metrics: 'Kennzahlen',
    'next steps': 'Nächste Schritte',
    'thank you': 'Vielen Dank',
    'q&a': 'Fragen & Antworten',
    timeline: 'Zeitplan',
    highlights: 'Wichtigste Punkte',
  },
  pt: {
    overview: 'Visão geral',
    summary: 'Resumo',
    roadmap: 'Roteiro',
    launch: 'Lançamento',
    metrics: 'Métricas',
    'next steps': 'Próximos passos',
    'thank you': 'Obrigado',
    'q&a': 'Perguntas e respostas',
    timeline: 'Cronograma',
    highlights: 'Destaques',
  },
  ja: {
    overview: '概要',
    summary: 'サマリー',
    roadmap: 'ロードマップ',
    launch: 'ローンチ',
    metrics: '指標',
    'next steps': '次のステップ',
    'thank you': 'ありがとうございました',
    'q&a': '質疑応答',
    timeline: 'タイムライン',
    highlights: 'ハイライト',
  },
};

function translateDeterministicText(text: string, lang: string): string {
  const trimmed = text.trim();
  if (!trimmed) return text;
  const code = lang.trim().toLowerCase().slice(0, 2);
  const dict = PHRASE_TRANSLATIONS[code];
  if (dict) {
    let out = trimmed;
    for (const [en, tr] of Object.entries(dict)) {
      const re = new RegExp(`\\b${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      out = out.replace(re, tr);
    }
    if (out !== trimmed) return out;
  }
  const label = lang.trim() ? lang.trim().toUpperCase() : 'TRANSLATED';
  return `[${label}] ${trimmed}`;
}

/**
 * Deterministic Magic Switch conversions across output formats:
 * - `summary-doc`: structured Markdown brief
 * - `reel-9x16`: 1080×1920 vertical story/reel slides with staggered animations
 * - `translate`: deterministic phrase localization across slides & text elements
 */
export function localMagicSwitch(
  target: 'summary-doc' | 'reel-9x16' | 'translate',
  deck: DeckState,
  opts?: { language?: string }
): { summaryMarkdown?: string; slides?: DeckSlide[] } {
  const visibleSlides = (deck.slides || []).filter((s) => !s.hidden);

  if (target === 'summary-doc') {
    const title = deck.reviewRoom?.title || deck.brandKit?.footerText || 'Deck Summary';
    const lines: string[] = [`# ${title}`, ''];
    visibleSlides.forEach((slide, idx) => {
      const content = extractSlideContent(slide);
      lines.push(`## ${idx + 1}. ${content.title}`);
      if (content.kicker) {
        lines.push(`*${content.kicker}*`);
      }
      if (content.subtitle) {
        lines.push('', content.subtitle);
      }
      if (content.extraPoints.length > 0 && slide.bullets?.length) {
        lines.push('');
        for (const pt of slide.bullets) {
          lines.push(`- ${pt}`);
        }
      }
      if (slide.metrics?.length) {
        lines.push('');
        for (const m of slide.metrics) {
          lines.push(`- **${m.label}**: ${m.value} (${m.delta})`);
        }
      }
      if (slide.speakerNotes?.trim()) {
        lines.push('', `> **Speaker Notes:** ${slide.speakerNotes.trim()}`);
      }
      lines.push('');
    });
    return { summaryMarkdown: lines.join('\n').trim() };
  }

  if (target === 'reel-9x16') {
    const reelW = 1080;
    const reelH = 1920;
    const slides: DeckSlide[] = visibleSlides.map((rawSlide, slideIdx) => {
      const content = extractSlideContent(rawSlide);
      const isInk = rawSlide.surface === 'ink';
      const bg = getSlideBgColor(rawSlide);
      const ink = isInk ? '#f8fafc' : '#181a1f';
      const muted = isInk ? '#cbd5e1' : '#525866';
      const dur = 4;

      const els: DeckCanvasElement[] = [
        createDeckCanvasElement('text', {
          x: 84,
          y: 160,
          width: reelW - 168,
          height: 40,
          zIndex: 2,
          text: (content.kicker || `SCENE 0${slideIdx + 1}`).toUpperCase(),
          role: 'kicker',
          fontFamily: 'DM Sans',
          fontSize: 22,
          fontWeight: 600,
          color: muted,
          align: 'center',
          animation: { enter: 'fade', emphasis: 'none', exit: 'fade', order: 1, durationMs: 420, delayMs: 0, startSec: 0, endSec: dur },
        }),
        createDeckCanvasElement('text', {
          x: 80,
          y: 232,
          width: reelW - 160,
          height: 300,
          zIndex: 4,
          text: content.title,
          role: 'display',
          fontFamily: 'Instrument Serif',
          fontSize: content.title.length > 40 ? 96 : 128,
          fontWeight: 400,
          italic: true,
          color: ink,
          align: 'center',
          lineHeight: 0.96,
          animation: { enter: 'rise', emphasis: 'none', exit: 'sink', order: 2, durationMs: 560, delayMs: 0, startSec: 0.15, endSec: dur },
        }),
      ];

      if (content.visualEl) {
        els.push({
          ...structuredClone(content.visualEl),
          id: nextDeckElId(content.visualEl.kind),
          x: 110,
          y: 590,
          width: reelW - 220,
          height: 760,
          zIndex: 3,
          animation: { enter: 'pop', emphasis: 'ken-burns', exit: 'fade', order: 3, durationMs: 650, delayMs: 0, startSec: 0.25, endSec: dur },
        });
      } else {
        els.push(
          createDeckCanvasElement('shape', {
            x: 100,
            y: 620,
            width: reelW - 200,
            height: 620,
            zIndex: 3,
            shapeType: 'rounded',
            fill: isInk ? '#1f2330' : '#f1f4fb',
            borderRadius: 28,
            label: content.extraPoints.slice(0, 2).join(' · '),
            color: ink,
            fontSize: 32,
            animation: { enter: 'pop', emphasis: 'float', exit: 'fade', order: 3, durationMs: 600, delayMs: 0, startSec: 0.25, endSec: dur },
          })
        );
      }

      els.push(
        createDeckCanvasElement('text', {
          x: 96,
          y: 1440,
          width: reelW - 192,
          height: 220,
          zIndex: 5,
          text: content.subtitle,
          role: 'body',
          fontFamily: 'DM Sans',
          fontSize: 34,
          fontWeight: 500,
          color: muted,
          align: 'center',
          lineHeight: 1.38,
          animation: { enter: 'fade', emphasis: 'none', exit: 'fade', order: 4, durationMs: 500, delayMs: 0, startSec: 0.45, endSec: dur },
        })
      );

      return {
        ...structuredClone(rawSlide),
        id: nextDeckElId('sl'),
        backgroundColor: bg,
        transition: 'slide',
        sceneDurationSec: dur,
        elements: els,
      };
    });
    return { slides };
  }

  // target === 'translate'
  const lang = opts?.language || 'es';
  const slides = (deck.slides || []).map((slide) => ({
    ...structuredClone(slide),
    kicker: slide.kicker ? translateDeterministicText(slide.kicker, lang) : slide.kicker,
    title: slide.title ? translateDeterministicText(slide.title, lang) : slide.title,
    subtitle: slide.subtitle ? translateDeterministicText(slide.subtitle, lang) : slide.subtitle,
    bullets: (slide.bullets || []).map((b) => translateDeterministicText(b, lang)),
    elements: slide.elements?.map((el) =>
      el.kind === 'text' && el.text
        ? {
            ...el,
            text: translateDeterministicText(el.text, lang),
            richSpans: undefined,
          }
        : el
    ),
  }));
  return { slides };
}

/**
 * Deterministic inline copy polish for text elements and inspector actions.
 */
export function localInlineRewrite(
  mode: 'rewrite' | 'shorten' | 'expand' | 'grammar' | 'tone',
  text: string,
  tone?: string
): string {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  if (mode === 'grammar') {
    let out = cleaned
      .replace(/\bteh\b/gi, 'the')
      .replace(/\brecieve\b/gi, 'receive')
      .replace(/\bseperate\b/gi, 'separate')
      .replace(/\boccured\b/gi, 'occurred')
      .replace(/\bi\b/g, 'I')
      .replace(/\s+([,.;!?])/g, '$1');
    out = out.charAt(0).toUpperCase() + out.slice(1);
    if (!/[.!?…]$/.test(out) && out.split(' ').length >= 4) {
      out += '.';
    }
    return out;
  }

  if (mode === 'shorten') {
    const stripped = cleaned
      .replace(/\b(in order to|basically|actually|very|really|currently|we are able to|that is)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const firstSentence = stripped.split(/(?<=[.!?])\s+/)[0] || stripped;
    const words = firstSentence.split(' ');
    if (words.length > 10) {
      return `${words.slice(0, 9).join(' ').replace(/[,:;]$/, '')}.`;
    }
    return firstSentence;
  }

  if (mode === 'expand') {
    const base = cleaned.replace(/[.!?]+$/, '');
    return `${base} — driving measurable clarity, faster team alignment, and predictable delivery across every milestone.`;
  }

  if (mode === 'tone') {
    const t = (tone || 'executive').toLowerCase();
    const base = cleaned.replace(/[.!?]+$/, '');
    if (t.includes('casual') || t.includes('friendly')) {
      return `Here’s the gist: ${base.charAt(0).toLowerCase() + base.slice(1)}!`;
    }
    if (t.includes('bold') || t.includes('persuasive')) {
      return `Make the shift now: ${base}.`;
    }
    if (t.includes('technical')) {
      return `Architecture impact: ${base} with deterministic validation.`;
    }
    return `Strategic takeaway: ${base}.`;
  }

  // 'rewrite'
  const polished = cleaned
    .replace(/\bvery good\b/gi, 'high-impact')
    .replace(/\ba lot of\b/gi, 'significant')
    .replace(/\bthings\b/gi, 'initiatives');
  return polished.charAt(0).toUpperCase() + polished.slice(1);
}

function parseHexRgb(hex?: string): [number, number, number] | null {
  if (typeof hex !== 'string') return null;
  const trimmed = hex.trim();
  const m3 = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (m3) {
    const h = m3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  const m6 = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (m6) {
    const h = m6[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  return null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(hexA: string, hexB: string): number | null {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return null;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function overlapArea(a: DeckCanvasElement, b: DeckCanvasElement): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

/**
 * Audits a slide for overlapping boxes, low WCAG contrast (< 4.5:1),
 * and off-canvas / cramped margin elements, returning actionable issues + auto-fixed elements.
 */
export function auditAndFixSlideDesign(
  slide: DeckSlide,
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT
): { issues: DeckDesignCriticIssue[]; fixedElements: DeckCanvasElement[] } {
  const elements = (slide.elements || []).map((el) => structuredClone(el));
  const issues: DeckDesignCriticIssue[] = [];
  const slideBg = getSlideBgColor(slide);
  const safeMargin = 24;

  // 1. Off-canvas & cramped margins
  for (const el of elements) {
    if (el.hidden || el.locked || el.positionLocked) continue;
    const isFullBleedBackdrop =
      el.kind === 'shape' &&
      el.width >= canvasWidth * 0.9 &&
      el.height >= canvasHeight * 0.9;
    if (isFullBleedBackdrop) continue;

    const outLeft = el.x < 0;
    const outTop = el.y < 0;
    const outRight = el.x + el.width > canvasWidth;
    const outBottom = el.y + el.height > canvasHeight;
    const cramped =
      !outLeft &&
      !outTop &&
      !outRight &&
      !outBottom &&
      (el.x < 16 || el.y < 16 || el.x + el.width > canvasWidth - 16 || el.y + el.height > canvasHeight - 16);

    if (outLeft || outTop || outRight || outBottom) {
      issues.push({
        id: `offcanvas_${el.id}`,
        elementId: el.id,
        kind: 'off-canvas',
        severity: 'error',
        message: `Element "${el.text?.slice(0, 24) || el.name || el.kind}" extends outside the ${canvasWidth}×${canvasHeight} canvas.`,
        autoFixed: true,
      });
      el.width = Math.min(el.width, Math.max(40, canvasWidth - safeMargin * 2));
      el.height = Math.min(el.height, Math.max(24, canvasHeight - safeMargin * 2));
      el.x = Math.max(safeMargin, Math.min(canvasWidth - el.width - safeMargin, el.x));
      el.y = Math.max(safeMargin, Math.min(canvasHeight - el.height - safeMargin, el.y));
    } else if (cramped) {
      issues.push({
        id: `margin_${el.id}`,
        elementId: el.id,
        kind: 'cramped-margin',
        severity: 'warning',
        message: `Element "${el.text?.slice(0, 24) || el.name || el.kind}" sits closer than 16px to the slide edge.`,
        autoFixed: true,
      });
      el.width = Math.min(el.width, Math.max(40, canvasWidth - safeMargin * 2));
      el.height = Math.min(el.height, Math.max(24, canvasHeight - safeMargin * 2));
      el.x = Math.max(safeMargin, Math.min(canvasWidth - el.width - safeMargin, el.x));
      el.y = Math.max(safeMargin, Math.min(canvasHeight - el.height - safeMargin, el.y));
    }
  }

  // 2. Low contrast (< 4.5:1)
  for (const el of elements) {
    if (el.hidden) continue;
    if (el.kind !== 'text' && el.kind !== 'link' && !(el.kind === 'shape' && el.label)) continue;

    // Determine effective background behind this element
    let effectiveBg = slideBg;
    if ((el.kind === 'link' || el.kind === 'shape') && parseHexRgb(el.fill)) {
      effectiveBg = el.fill!;
    } else if (parseHexRgb(el.bgFill)) {
      effectiveBg = el.bgFill!;
    } else {
      // Check if an opaque card shape sits directly behind this text element
      const backdrop = [...elements]
        .filter(
          (other) =>
            other.id !== el.id &&
            !other.hidden &&
            other.kind === 'shape' &&
            (other.zIndex ?? 0) <= (el.zIndex ?? 0) &&
            parseHexRgb(other.fill) &&
            overlapArea(el, other) >= el.width * el.height * 0.6
        )
        .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0))[0];
      if (backdrop?.fill) effectiveBg = backdrop.fill;
    }

    const fg = el.color || '#181a1f';
    const ratio = contrastRatio(fg, effectiveBg);
    if (ratio !== null && ratio < 4.5) {
      const darkRatio = contrastRatio('#181a1f', effectiveBg) ?? 0;
      const lightRatio = contrastRatio('#ffffff', effectiveBg) ?? 0;
      const fixedColor = darkRatio >= lightRatio ? '#181a1f' : '#ffffff';
      issues.push({
        id: `contrast_${el.id}`,
        elementId: el.id,
        kind: 'contrast',
        severity: 'error',
        message: `Low contrast (${ratio.toFixed(2)}:1 < 4.5:1) between ${fg} and ${effectiveBg}.`,
        autoFixed: true,
      });
      el.color = fixedColor;
    }
  }

  // 3. Overlapping sibling content boxes
  const contentEls = elements
    .filter((el) => !el.hidden && el.kind !== 'shape')
    .sort((a, b) => a.y - b.y || a.x - b.x);

  for (let i = 0; i < contentEls.length; i++) {
    for (let j = i + 1; j < contentEls.length; j++) {
      const a = contentEls[i];
      const b = contentEls[j];
      const area = overlapArea(a, b);
      if (area <= 0) continue;
      const minArea = Math.min(a.width * a.height, b.width * b.height);
      if (minArea <= 0 || area / minArea < 0.12) continue;

      issues.push({
        id: `overlap_${a.id}_${b.id}`,
        elementId: b.id,
        kind: 'overlap',
        severity: 'warning',
        message: `Elements "${a.text?.slice(0, 18) || a.kind}" and "${b.text?.slice(0, 18) || b.kind}" overlap by ${Math.round((area / minArea) * 100)}%.`,
        autoFixed: !b.locked && !b.positionLocked,
      });

      if (!b.locked && !b.positionLocked) {
        const belowY = a.y + a.height + 16;
        if (belowY + b.height <= canvasHeight - safeMargin) {
          b.y = Math.round(belowY);
        } else {
          const rightX = a.x + a.width + 16;
          if (rightX + b.width <= canvasWidth - safeMargin) {
            b.x = Math.round(rightX);
          } else {
            b.y = Math.max(safeMargin, Math.round(canvasHeight - b.height - safeMargin));
          }
        }
      }
    }
  }

  return { issues, fixedElements: elements };
}

async function postStudioAssist<T>(body: Record<string, unknown>): Promise<T | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }
  try {
    const resp = await authorizedFetch('/api/ai/studio-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!resp.ok) return null;
    const json = (await resp.json().catch(() => null)) as T | null;
    return json;
  } catch {
    return null;
  }
}

export async function requestMagicDesign(
  slide: DeckSlide,
  deckTheme?: string,
  brandKit?: DeckBrandKit
): Promise<{ variants: DeckMagicDesignVariant[] } & AiSourceMeta> {
  const remote = await postStudioAssist<{
    ok?: boolean;
    source?: 'ai' | 'local-deterministic';
    model?: string;
    result?: { variants?: DeckMagicDesignVariant[] };
  }>({
    action: 'deck-magic-design',
    slide,
    deckTheme,
    brandKit,
  });

  if (remote?.ok && Array.isArray(remote.result?.variants) && remote.result.variants.length > 0) {
    return {
      variants: remote.result.variants,
      source: remote.source === 'local-deterministic' ? 'local-deterministic' : 'ai',
      model: remote.model,
    };
  }

  return {
    variants: generateLocalMagicDesignVariants(slide, deckTheme, brandKit),
    source: 'local-deterministic',
  };
}

export async function requestMagicSwitch(
  target: 'summary-doc' | 'reel-9x16' | 'translate',
  deck: DeckState,
  opts?: { language?: string }
): Promise<{ summaryMarkdown?: string; slides?: DeckSlide[] } & AiSourceMeta> {
  const remote = await postStudioAssist<{
    ok?: boolean;
    source?: 'ai' | 'local-deterministic';
    model?: string;
    result?: { summaryMarkdown?: string; slides?: DeckSlide[] };
  }>({
    action: 'deck-magic-switch',
    target,
    language: opts?.language,
    deckTitle: deck.reviewRoom?.title || deck.brandKit?.footerText || 'Calque Deck',
    slides: deck.slides,
  });

  if (remote?.ok && remote.result && (remote.result.summaryMarkdown || remote.result.slides?.length)) {
    return {
      summaryMarkdown: remote.result.summaryMarkdown,
      slides: remote.result.slides,
      source: remote.source === 'local-deterministic' ? 'local-deterministic' : 'ai',
      model: remote.model,
    };
  }

  return {
    ...localMagicSwitch(target, deck, opts),
    source: 'local-deterministic',
  };
}

export async function requestInlineRewrite(
  mode: 'rewrite' | 'shorten' | 'expand' | 'grammar' | 'tone',
  text: string,
  tone?: string
): Promise<{ text: string } & AiSourceMeta> {
  const remote = await postStudioAssist<{
    ok?: boolean;
    source?: 'ai' | 'local-deterministic';
    model?: string;
    result?: { text?: string };
  }>({
    action: 'deck-inline-rewrite',
    mode,
    tone,
    text,
  });

  if (remote?.ok && typeof remote.result?.text === 'string' && remote.result.text.trim()) {
    return {
      text: remote.result.text,
      source: remote.source === 'local-deterministic' ? 'local-deterministic' : 'ai',
      model: remote.model,
    };
  }

  return {
    text: localInlineRewrite(mode, text, tone),
    source: 'local-deterministic',
  };
}

export async function requestDesignCritic(
  slide: DeckSlide,
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT
): Promise<{ issues: DeckDesignCriticIssue[]; fixedElements: DeckCanvasElement[] } & AiSourceMeta> {
  const remote = await postStudioAssist<{
    ok?: boolean;
    source?: 'ai' | 'local-deterministic';
    model?: string;
    result?: { issues?: DeckDesignCriticIssue[]; fixedElements?: DeckCanvasElement[] };
  }>({
    action: 'deck-design-critic',
    slide,
    canvasWidth,
    canvasHeight,
  });

  if (remote?.ok && remote.result && Array.isArray(remote.result.fixedElements)) {
    return {
      issues: Array.isArray(remote.result.issues) ? remote.result.issues : [],
      fixedElements: remote.result.fixedElements,
      source: remote.source === 'local-deterministic' ? 'local-deterministic' : 'ai',
      model: remote.model,
    };
  }

  return {
    ...auditAndFixSlideDesign(slide, canvasWidth, canvasHeight),
    source: 'local-deterministic',
  };
}
