import { createDeckCanvasElement, type DeckCanvasElement, type DeckImageMask } from './deckCanvas';
import {
  DEFAULT_BRAND_KIT,
  type DeckSlide,
  type DeckSlideBackgroundTexture,
  type DeckState,
} from './deckEngine';
import { DECK_EDITORIAL_ARTWORKS } from './deckMediaCatalog';

export type DeckTemplateCategory =
  | 'Business'
  | 'Startups'
  | 'Consulting'
  | 'Finance'
  | 'Marketing'
  | 'Sales'
  | 'Technology'
  | 'Education'
  | 'HR'
  | 'Events'
  | 'Creative'
  | 'Editorial'
  | 'Print'
  | 'Social'
  | 'Video'
  | 'Product';

export interface DeckTemplateCollection {
  id: string;
  label: string;
  category: DeckTemplateCategory;
  description: string;
  accent: string;
  secondaryAccent?: string;
  bg: string;
  ink: string;
  headingFont: 'geometric' | 'editorial' | 'mono';
  formatId?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  tags?: string[];
  slides: DeckSlide[];
}

type SlideTone = {
  bg: string;
  altBg: string;
  ink: string;
  mutedInk: string;
  cardBg: string;
  cardBorder: string;
  accent: string;
  secondaryAccent: string;
  headingFont: string;
  bodyFont: string;
  isDark: boolean;
  texture?: DeckSlideBackgroundTexture;
  brandLabel: string;
};

function makeEditorialFrameChrome(
  tone: SlideTone,
  kicker: string,
  pageNum: string,
  canvasW = 1280
): DeckCanvasElement[] {
  return [
    createDeckCanvasElement('text', {
      x: 72,
      y: 44,
      width: Math.min(540, Math.round(canvasW * 0.48)),
      height: 28,
      zIndex: 4,
      text: kicker.toUpperCase(),
      role: 'kicker',
      fontFamily: tone.bodyFont,
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: 0.12,
      color: tone.accent,
    }),
    createDeckCanvasElement('text', {
      x: Math.max(72, canvasW - 332),
      y: 44,
      width: 260,
      height: 28,
      zIndex: 4,
      text: `${tone.brandLabel.toUpperCase()}  ·  ${pageNum}`,
      role: 'caption',
      fontFamily: tone.bodyFont,
      fontSize: 12,
      fontWeight: 600,
      letterSpacing: 0.08,
      color: tone.mutedInk,
      align: 'right',
    }),
  ];
}

function buildCoverSlide(
  id: string,
  tone: SlideTone,
  opts: {
    kicker: string;
    title: string;
    subtitle: string;
    artwork: string;
    mask?: DeckImageMask;
    variant: 'split-panel' | 'full-band' | 'arch-showcase' | 'dark-stage';
    metaChips?: string[];
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const elements: DeckCanvasElement[] = [];

  if (opts.variant === 'split-panel') {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 740,
        y: 0,
        width: 540,
        height: 720,
        zIndex: 1,
        shapeType: 'rect',
        fill: tone.altBg,
        strokeWidth: 0,
        borderRadius: 0,
      }),
      createDeckCanvasElement('image', {
        x: 786,
        y: 88,
        width: 430,
        height: 544,
        zIndex: 3,
        src: opts.artwork,
        alt: `${opts.title} cover artwork`,
        objectFit: 'cover',
        maskShape: opts.mask || 'rounded',
        borderRadius: 24,
      })
    );
  } else if (opts.variant === 'arch-showcase') {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 0,
        y: 548,
        width: 1280,
        height: 172,
        zIndex: 1,
        shapeType: 'rect',
        fill: tone.altBg,
        strokeWidth: 0,
        borderRadius: 0,
      }),
      createDeckCanvasElement('image', {
        x: 770,
        y: 76,
        width: 436,
        height: 568,
        zIndex: 3,
        src: opts.artwork,
        alt: `${opts.title} cover visual`,
        objectFit: 'cover',
        maskShape: 'arch',
      })
    );
  } else if (opts.variant === 'dark-stage') {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 700,
        y: 64,
        width: 516,
        height: 592,
        zIndex: 1,
        shapeType: 'rounded',
        fill: tone.cardBg,
        stroke: tone.cardBorder,
        strokeWidth: 1.5,
        borderRadius: 28,
      }),
      createDeckCanvasElement('image', {
        x: 724,
        y: 88,
        width: 468,
        height: 544,
        zIndex: 3,
        src: opts.artwork,
        alt: `${opts.title} stage artwork`,
        objectFit: 'cover',
        maskShape: opts.mask || 'rounded',
        borderRadius: 20,
      })
    );
  } else {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 0,
        y: 0,
        width: 24,
        height: 720,
        zIndex: 2,
        shapeType: 'rect',
        fill: tone.accent,
        strokeWidth: 0,
        borderRadius: 0,
      }),
      createDeckCanvasElement('image', {
        x: 748,
        y: 108,
        width: 464,
        height: 504,
        zIndex: 3,
        src: opts.artwork,
        alt: `${opts.title} visual`,
        objectFit: 'cover',
        maskShape: opts.mask || 'rounded',
        borderRadius: 22,
      })
    );
  }

  elements.push(
    ...makeEditorialFrameChrome(tone, opts.kicker, '01'),
    createDeckCanvasElement('text', {
      x: 72,
      y: 146,
      width: 620,
      height: 230,
      zIndex: 5,
      text: opts.title,
      role: 'display',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 84 : 68,
      fontWeight: isSerif ? 400 : 700,
      italic: isSerif,
      color: tone.ink,
      lineHeight: 1.0,
      letterSpacing: -0.02,
      animation: { enter: 'rise', emphasis: 'none', exit: 'fade', order: 1, durationMs: 550, delayMs: 0, startSec: 0, endSec: 5 },
    }),
    createDeckCanvasElement('text', {
      x: 72,
      y: 396,
      width: 600,
      height: 112,
      zIndex: 5,
      text: opts.subtitle,
      role: 'body',
      fontFamily: tone.bodyFont,
      fontSize: 23,
      fontWeight: 400,
      color: tone.mutedInk,
      lineHeight: 1.4,
    }),
    createDeckCanvasElement('shape', {
      x: 72,
      y: 534,
      width: 96,
      height: 6,
      zIndex: 5,
      shapeType: 'pill',
      fill: tone.accent,
      strokeWidth: 0,
      borderRadius: 99,
    })
  );

  if (opts.metaChips?.length) {
    let chipX = 72;
    opts.metaChips.slice(0, 3).forEach((chip, i) => {
      const w = Math.min(210, Math.max(120, chip.length * 10 + 36));
      elements.push(
        createDeckCanvasElement('shape', {
          x: chipX,
          y: 580,
          width: w,
          height: 38,
          zIndex: 6,
          shapeType: 'pill',
          fill: i === 0 ? tone.accent : tone.cardBg,
          stroke: i === 0 ? tone.accent : tone.cardBorder,
          strokeWidth: 1,
          borderRadius: 999,
          label: chip,
          color: i === 0 ? '#ffffff' : tone.ink,
          fontSize: 13,
          fontFamily: tone.bodyFont,
        })
      );
      chipX += w + 12;
    });
  }

  return {
    id,
    layout: 'title',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    transitionDurationSec: 0.4,
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: 'Cover',
    title: opts.title,
    subtitle: opts.subtitle,
    bullets: [],
    metrics: [],
    speakerNotes: opts.notes || `Open with ${opts.title} and frame the core objective.`,
    stepBuildEnabled: false,
    elements,
  };
}

function buildSplitBulletsSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    section: string;
    title: string;
    subtitle?: string;
    bullets: string[];
    artwork?: string;
    mask?: DeckImageMask;
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const hasArt = Boolean(opts.artwork);
  const elements: DeckCanvasElement[] = [
    ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
    createDeckCanvasElement('text', {
      x: 72,
      y: 96,
      width: hasArt ? 670 : 1080,
      height: 108,
      zIndex: 5,
      text: opts.title,
      role: 'heading',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 54 : 46,
      fontWeight: isSerif ? 400 : 700,
      color: tone.ink,
      lineHeight: 1.08,
    }),
  ];

  if (opts.subtitle) {
    elements.push(
      createDeckCanvasElement('text', {
        x: 72,
        y: 208,
        width: hasArt ? 650 : 960,
        height: 54,
        zIndex: 5,
        text: opts.subtitle,
        role: 'body',
        fontFamily: tone.bodyFont,
        fontSize: 20,
        color: tone.mutedInk,
        lineHeight: 1.35,
      })
    );
  }

  if (hasArt && opts.artwork) {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 786,
        y: 88,
        width: 422,
        height: 556,
        zIndex: 2,
        shapeType: 'rounded',
        fill: tone.altBg,
        stroke: tone.cardBorder,
        strokeWidth: 1,
        borderRadius: 24,
      }),
      createDeckCanvasElement('image', {
        x: 806,
        y: 108,
        width: 382,
        height: 516,
        zIndex: 3,
        src: opts.artwork,
        alt: opts.title,
        objectFit: 'cover',
        maskShape: opts.mask || 'rounded',
        borderRadius: 18,
      })
    );

    const startY = opts.subtitle ? 278 : 232;
    opts.bullets.slice(0, 4).forEach((b, i) => {
      const by = startY + i * 94;
      elements.push(
        createDeckCanvasElement('shape', {
          x: 72,
          y: by,
          width: 676,
          height: 80,
          zIndex: 3,
          shapeType: 'rounded',
          fill: tone.cardBg,
          stroke: tone.cardBorder,
          strokeWidth: 1,
          borderRadius: 14,
        }),
        createDeckCanvasElement('shape', {
          x: 90,
          y: by + 22,
          width: 36,
          height: 36,
          zIndex: 4,
          shapeType: 'circle',
          fill: tone.accent,
          strokeWidth: 0,
          label: `0${i + 1}`,
          color: '#ffffff',
          fontSize: 13,
          fontFamily: tone.bodyFont,
        }),
        createDeckCanvasElement('text', {
          x: 142,
          y: by + 16,
          width: 584,
          height: 50,
          zIndex: 5,
          text: b,
          role: 'body',
          fontFamily: tone.bodyFont,
          fontSize: 18,
          fontWeight: 500,
          color: tone.ink,
          lineHeight: 1.35,
        })
      );
    });
  } else {
    const startY = opts.subtitle ? 286 : 244;
    opts.bullets.slice(0, 4).forEach((b, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 72 + col * 580;
      const by = startY + row * 176;
      elements.push(
        createDeckCanvasElement('shape', {
          x: bx,
          y: by,
          width: 556,
          height: 152,
          zIndex: 3,
          shapeType: 'rounded',
          fill: tone.cardBg,
          stroke: tone.cardBorder,
          strokeWidth: 1.2,
          borderRadius: 16,
        }),
        createDeckCanvasElement('shape', {
          x: bx,
          y: by,
          width: 8,
          height: 152,
          zIndex: 4,
          shapeType: 'rect',
          fill: i % 2 === 0 ? tone.accent : tone.secondaryAccent,
          strokeWidth: 0,
          borderRadius: 0,
        }),
        createDeckCanvasElement('text', {
          x: bx + 28,
          y: by + 22,
          width: 84,
          height: 26,
          zIndex: 5,
          text: `0${i + 1}`,
          role: 'caption',
          fontFamily: tone.bodyFont,
          fontSize: 14,
          fontWeight: 700,
          color: tone.accent,
        }),
        createDeckCanvasElement('text', {
          x: bx + 28,
          y: by + 56,
          width: 500,
          height: 78,
          zIndex: 5,
          text: b,
          role: 'body',
          fontFamily: tone.bodyFont,
          fontSize: 20,
          fontWeight: 500,
          color: tone.ink,
          lineHeight: 1.38,
        })
      );
    });
  }

  return {
    id,
    layout: 'split',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: opts.subtitle || '',
    bullets: opts.bullets,
    metrics: [],
    speakerNotes: opts.notes || '',
    stepBuildEnabled: true,
    elements,
  };
}

function buildMetricsSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    section: string;
    title: string;
    subtitle?: string;
    metrics: { label: string; value: string; delta: string }[];
    highlightBanner?: string;
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const elements: DeckCanvasElement[] = [
    ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
    createDeckCanvasElement('text', {
      x: 72,
      y: 94,
      width: 1080,
      height: 100,
      zIndex: 5,
      text: opts.title,
      role: 'heading',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 56 : 48,
      fontWeight: isSerif ? 400 : 700,
      color: tone.ink,
      lineHeight: 1.08,
    }),
  ];

  if (opts.subtitle) {
    elements.push(
      createDeckCanvasElement('text', {
        x: 72,
        y: 198,
        width: 920,
        height: 44,
        zIndex: 5,
        text: opts.subtitle,
        role: 'body',
        fontFamily: tone.bodyFont,
        fontSize: 20,
        color: tone.mutedInk,
      })
    );
  }

  const count = Math.max(1, Math.min(4, opts.metrics.length));
  const gap = 24;
  const cardW = Math.round((1136 - gap * (count - 1)) / count);
  const topY = opts.subtitle ? 268 : 236;

  opts.metrics.slice(0, 4).forEach((m, i) => {
    const mx = 72 + i * (cardW + gap);
    const featured = i === 0;
    elements.push(
      createDeckCanvasElement('shape', {
        x: mx,
        y: topY,
        width: cardW,
        height: 274,
        zIndex: 3,
        shapeType: 'rounded',
        fill: featured ? tone.accent : tone.cardBg,
        stroke: featured ? tone.accent : tone.cardBorder,
        strokeWidth: 1.4,
        borderRadius: 20,
      }),
      createDeckCanvasElement('text', {
        x: mx + 28,
        y: topY + 32,
        width: cardW - 56,
        height: 28,
        zIndex: 5,
        text: m.label.toUpperCase(),
        role: 'caption',
        fontFamily: tone.bodyFont,
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: 0.08,
        color: featured ? '#ffffff' : tone.accent,
        opacity: featured ? 88 : 100,
      }),
      createDeckCanvasElement('text', {
        x: mx + 28,
        y: topY + 86,
        width: cardW - 56,
        height: 88,
        zIndex: 5,
        text: m.value,
        role: 'display',
        fontFamily: tone.headingFont,
        fontSize: count === 4 ? 50 : 62,
        fontWeight: isSerif ? 400 : 700,
        color: featured ? '#ffffff' : tone.ink,
      }),
      createDeckCanvasElement('text', {
        x: mx + 28,
        y: topY + 204,
        width: cardW - 56,
        height: 36,
        zIndex: 5,
        text: m.delta,
        role: 'caption',
        fontFamily: tone.bodyFont,
        fontSize: 16,
        fontWeight: 500,
        color: featured ? '#ffffff' : tone.mutedInk,
        opacity: featured ? 90 : 100,
      })
    );
  });

  if (opts.highlightBanner) {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 72,
        y: 576,
        width: 1136,
        height: 82,
        zIndex: 3,
        shapeType: 'rounded',
        fill: tone.altBg,
        stroke: tone.cardBorder,
        strokeWidth: 1,
        borderRadius: 16,
      }),
      createDeckCanvasElement('text', {
        x: 100,
        y: 602,
        width: 1080,
        height: 34,
        zIndex: 5,
        text: opts.highlightBanner,
        role: 'body',
        fontFamily: tone.bodyFont,
        fontSize: 18,
        fontWeight: 500,
        color: tone.ink,
      })
    );
  }

  return {
    id,
    layout: 'metrics',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: opts.subtitle || '',
    bullets: [],
    metrics: opts.metrics.map((m, i) => ({ id: `${id}_m${i}`, ...m })),
    speakerNotes: opts.notes || '',
    stepBuildEnabled: true,
    elements,
  };
}

function buildChartSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    section: string;
    title: string;
    subtitle?: string;
    chart: NonNullable<DeckSlide['chartData']>;
    takeawayTitle: string;
    takeawayBody: string;
    statCallout?: { value: string; label: string };
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const elements: DeckCanvasElement[] = [
    ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
    createDeckCanvasElement('text', {
      x: 72,
      y: 92,
      width: 1080,
      height: 92,
      zIndex: 5,
      text: opts.title,
      role: 'heading',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 52 : 44,
      fontWeight: isSerif ? 400 : 700,
      color: tone.ink,
      lineHeight: 1.08,
    }),
    createDeckCanvasElement('chart', {
      x: 72,
      y: 224,
      width: 780,
      height: 432,
      zIndex: 4,
      fill: tone.cardBg,
      stroke: tone.cardBorder,
      strokeWidth: 1.2,
      borderRadius: 18,
      chartData: {
        ...opts.chart,
        showLegend: true,
        showLabels: true,
        seriesColors: opts.chart.seriesColors || [tone.accent, tone.secondaryAccent, '#64748b'],
      },
    }),
    createDeckCanvasElement('shape', {
      x: 876,
      y: 224,
      width: 332,
      height: 432,
      zIndex: 3,
      shapeType: 'rounded',
      fill: tone.altBg,
      stroke: tone.cardBorder,
      strokeWidth: 1.2,
      borderRadius: 18,
    }),
    createDeckCanvasElement('text', {
      x: 904,
      y: 256,
      width: 276,
      height: 36,
      zIndex: 5,
      text: opts.takeawayTitle.toUpperCase(),
      role: 'caption',
      fontFamily: tone.bodyFont,
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: 0.08,
      color: tone.accent,
    }),
    createDeckCanvasElement('text', {
      x: 904,
      y: 304,
      width: 276,
      height: 170,
      zIndex: 5,
      text: opts.takeawayBody,
      role: 'body',
      fontFamily: tone.bodyFont,
      fontSize: 19,
      color: tone.ink,
      lineHeight: 1.45,
    }),
  ];

  if (opts.statCallout) {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 904,
        y: 500,
        width: 276,
        height: 126,
        zIndex: 4,
        shapeType: 'rounded',
        fill: tone.cardBg,
        stroke: tone.cardBorder,
        strokeWidth: 1,
        borderRadius: 14,
      }),
      createDeckCanvasElement('text', {
        x: 924,
        y: 518,
        width: 236,
        height: 54,
        zIndex: 5,
        text: opts.statCallout.value,
        role: 'display',
        fontFamily: tone.headingFont,
        fontSize: 42,
        fontWeight: isSerif ? 400 : 700,
        color: tone.accent,
      }),
      createDeckCanvasElement('text', {
        x: 924,
        y: 576,
        width: 236,
        height: 34,
        zIndex: 5,
        text: opts.statCallout.label,
        role: 'caption',
        fontFamily: tone.bodyFont,
        fontSize: 14,
        color: tone.mutedInk,
      })
    );
  }

  return {
    id,
    layout: 'chart',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: opts.subtitle || '',
    bullets: [],
    metrics: [],
    chartData: opts.chart,
    speakerNotes: opts.notes || '',
    stepBuildEnabled: false,
    elements,
  };
}

function buildTableSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    section: string;
    title: string;
    subtitle?: string;
    headers: string[];
    rows: string[][];
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const tableData = { headers: opts.headers, rows: opts.rows };
  const elements: DeckCanvasElement[] = [
    ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
    createDeckCanvasElement('text', {
      x: 72,
      y: 92,
      width: 1120,
      height: 88,
      zIndex: 5,
      text: opts.title,
      role: 'heading',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 52 : 44,
      fontWeight: isSerif ? 400 : 700,
      color: tone.ink,
    }),
    ...(opts.subtitle
      ? [
          createDeckCanvasElement('text', {
            x: 72,
            y: 184,
            width: 960,
            height: 36,
            zIndex: 5,
            text: opts.subtitle,
            role: 'body',
            fontFamily: tone.bodyFont,
            fontSize: 19,
            color: tone.mutedInk,
          }),
        ]
      : []),
    createDeckCanvasElement('table', {
      x: 72,
      y: opts.subtitle ? 240 : 210,
      width: 1136,
      height: 416,
      zIndex: 4,
      fill: tone.cardBg,
      stroke: tone.cardBorder,
      strokeWidth: 1,
      borderRadius: 14,
      color: tone.ink,
      fontFamily: tone.bodyFont,
      fontSize: 17,
      tableData,
      tableHeaderBg: tone.accent,
      tableStriped: true,
      tableBorderColor: tone.cardBorder,
      tableBorderPreset: 'horizontal',
    }),
  ];

  return {
    id,
    layout: 'comparison',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: opts.subtitle || '',
    bullets: [],
    metrics: [],
    tableData,
    speakerNotes: opts.notes || '',
    stepBuildEnabled: false,
    elements,
  };
}

function buildTimelineSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    section: string;
    title: string;
    subtitle?: string;
    milestones: Array<{ phase: string; headline: string; detail: string }>;
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const items = opts.milestones.slice(0, 4);
  const gap = 22;
  const colW = Math.round((1136 - gap * (items.length - 1)) / items.length);

  const elements: DeckCanvasElement[] = [
    ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
    createDeckCanvasElement('text', {
      x: 72,
      y: 92,
      width: 1100,
      height: 92,
      zIndex: 5,
      text: opts.title,
      role: 'heading',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 52 : 44,
      fontWeight: isSerif ? 400 : 700,
      color: tone.ink,
    }),
    createDeckCanvasElement('shape', {
      x: 100,
      y: 274,
      width: 1080,
      height: 4,
      zIndex: 2,
      shapeType: 'line',
      stroke: tone.cardBorder,
      strokeWidth: 3,
      fill: tone.cardBorder,
    }),
  ];

  items.forEach((m, i) => {
    const cx = 72 + i * (colW + gap);
    elements.push(
      createDeckCanvasElement('shape', {
        x: cx,
        y: 248,
        width: 118,
        height: 36,
        zIndex: 4,
        shapeType: 'pill',
        fill: i === 0 ? tone.accent : tone.cardBg,
        stroke: tone.accent,
        strokeWidth: 1.5,
        borderRadius: 999,
        label: m.phase,
        color: i === 0 ? '#ffffff' : tone.accent,
        fontSize: 13,
        fontFamily: tone.bodyFont,
      }),
      createDeckCanvasElement('shape', {
        x: cx,
        y: 312,
        width: colW,
        height: 324,
        zIndex: 3,
        shapeType: 'rounded',
        fill: tone.cardBg,
        stroke: tone.cardBorder,
        strokeWidth: 1.2,
        borderRadius: 18,
      }),
      createDeckCanvasElement('text', {
        x: cx + 22,
        y: 340,
        width: colW - 44,
        height: 68,
        zIndex: 5,
        text: m.headline,
        role: 'heading',
        fontFamily: tone.bodyFont,
        fontSize: 22,
        fontWeight: 700,
        color: tone.ink,
        lineHeight: 1.25,
      }),
      createDeckCanvasElement('text', {
        x: cx + 22,
        y: 422,
        width: colW - 44,
        height: 184,
        zIndex: 5,
        text: m.detail,
        role: 'body',
        fontFamily: tone.bodyFont,
        fontSize: 17,
        color: tone.mutedInk,
        lineHeight: 1.45,
      })
    );
  });

  return {
    id,
    layout: 'split',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'slide',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: opts.subtitle || '',
    bullets: items.map((m) => `${m.phase}: ${m.headline}`),
    metrics: [],
    speakerNotes: opts.notes || '',
    stepBuildEnabled: true,
    elements,
  };
}

function buildComparisonSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    section: string;
    title: string;
    leftTitle: string;
    leftItems: string[];
    rightTitle: string;
    rightItems: string[];
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  const elements: DeckCanvasElement[] = [
    ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
    createDeckCanvasElement('text', {
      x: 72,
      y: 92,
      width: 1100,
      height: 88,
      zIndex: 5,
      text: opts.title,
      role: 'heading',
      fontFamily: tone.headingFont,
      fontSize: isSerif ? 52 : 44,
      fontWeight: isSerif ? 400 : 700,
      color: tone.ink,
    }),
    // Left column card
    createDeckCanvasElement('shape', {
      x: 72,
      y: 204,
      width: 552,
      height: 452,
      zIndex: 2,
      shapeType: 'rounded',
      fill: tone.cardBg,
      stroke: tone.cardBorder,
      strokeWidth: 1.2,
      borderRadius: 20,
    }),
    createDeckCanvasElement('text', {
      x: 104,
      y: 238,
      width: 488,
      height: 40,
      zIndex: 4,
      text: opts.leftTitle,
      role: 'heading',
      fontFamily: tone.bodyFont,
      fontSize: 24,
      fontWeight: 700,
      color: tone.mutedInk,
    }),
    createDeckCanvasElement('text', {
      x: 104,
      y: 298,
      width: 488,
      height: 320,
      zIndex: 5,
      text: opts.leftItems.map((item) => `•  ${item}`).join('\n\n'),
      role: 'body',
      fontFamily: tone.bodyFont,
      fontSize: 20,
      color: tone.ink,
      lineHeight: 1.45,
    }),
    // Right highlighted card
    createDeckCanvasElement('shape', {
      x: 656,
      y: 204,
      width: 552,
      height: 452,
      zIndex: 2,
      shapeType: 'rounded',
      fill: tone.altBg,
      stroke: tone.accent,
      strokeWidth: 2,
      borderRadius: 20,
    }),
    createDeckCanvasElement('text', {
      x: 688,
      y: 238,
      width: 488,
      height: 40,
      zIndex: 4,
      text: opts.rightTitle,
      role: 'heading',
      fontFamily: tone.bodyFont,
      fontSize: 24,
      fontWeight: 700,
      color: tone.accent,
    }),
    createDeckCanvasElement('text', {
      x: 688,
      y: 298,
      width: 488,
      height: 320,
      zIndex: 5,
      text: opts.rightItems.map((item) => `✓  ${item}`).join('\n\n'),
      role: 'body',
      fontFamily: tone.bodyFont,
      fontSize: 20,
      fontWeight: 500,
      color: tone.ink,
      lineHeight: 1.45,
    }),
  ];

  return {
    id,
    layout: 'comparison',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.bg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: '',
    bullets: [],
    metrics: [],
    leftColumnTitle: opts.leftTitle,
    leftColumnBullets: opts.leftItems,
    rightColumnTitle: opts.rightTitle,
    rightColumnBullets: opts.rightItems,
    speakerNotes: opts.notes || '',
    stepBuildEnabled: false,
    elements,
  };
}

function buildClosingSlide(
  id: string,
  tone: SlideTone,
  pageNum: string,
  opts: {
    kicker: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    artwork: string;
    notes?: string;
  }
): DeckSlide {
  const isSerif = tone.headingFont === 'Instrument Serif';
  return {
    id,
    layout: 'closing',
    surface: tone.isDark ? 'ink' : 'paper',
    backgroundColor: tone.altBg,
    backgroundTexture: tone.texture || 'none',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: 'Closing',
    title: opts.title,
    subtitle: opts.subtitle,
    bullets: [],
    metrics: [],
    speakerNotes: opts.notes || '',
    stepBuildEnabled: false,
    elements: [
      ...makeEditorialFrameChrome(tone, opts.kicker, pageNum),
      createDeckCanvasElement('image', {
        x: 744,
        y: 112,
        width: 464,
        height: 496,
        zIndex: 3,
        src: opts.artwork,
        alt: opts.title,
        objectFit: 'cover',
        maskShape: 'arch',
      }),
      createDeckCanvasElement('text', {
        x: 72,
        y: 176,
        width: 620,
        height: 210,
        zIndex: 5,
        text: opts.title,
        role: 'display',
        fontFamily: tone.headingFont,
        fontSize: isSerif ? 74 : 60,
        fontWeight: isSerif ? 400 : 700,
        italic: isSerif,
        color: tone.ink,
        lineHeight: 1.02,
      }),
      createDeckCanvasElement('text', {
        x: 72,
        y: 406,
        width: 590,
        height: 100,
        zIndex: 5,
        text: opts.subtitle,
        role: 'body',
        fontFamily: tone.bodyFont,
        fontSize: 22,
        color: tone.mutedInk,
        lineHeight: 1.4,
      }),
      createDeckCanvasElement('link', {
        x: 72,
        y: 540,
        width: 280,
        height: 54,
        zIndex: 6,
        text: opts.ctaLabel,
        fill: tone.accent,
        color: '#ffffff',
        borderRadius: 999,
        fontFamily: tone.bodyFont,
        fontSize: 17,
        fontWeight: 600,
        link: { type: 'slide', target: '1', label: opts.ctaLabel },
      }),
    ],
  };
}

function toneFor(opts: {
  bg: string;
  altBg: string;
  ink: string;
  mutedInk?: string;
  cardBg?: string;
  cardBorder?: string;
  accent: string;
  secondaryAccent: string;
  headingFont: 'geometric' | 'editorial' | 'mono';
  texture?: DeckSlideBackgroundTexture;
  brandLabel: string;
}): SlideTone {
  const isDark = opts.ink === '#f8fafc' || opts.ink === '#ffffff';
  return {
    bg: opts.bg,
    altBg: opts.altBg,
    ink: opts.ink,
    mutedInk: opts.mutedInk || (isDark ? '#cbd5e1' : '#475569'),
    cardBg: opts.cardBg || (isDark ? '#161b26' : '#ffffff'),
    cardBorder: opts.cardBorder || (isDark ? '#2b3447' : '#e2e8f0'),
    accent: opts.accent,
    secondaryAccent: opts.secondaryAccent,
    headingFont:
      opts.headingFont === 'editorial'
        ? 'Instrument Serif'
        : opts.headingFont === 'mono'
          ? 'JetBrains Mono'
          : 'DM Sans',
    bodyFont: opts.headingFont === 'mono' ? 'IBM Plex Sans' : 'DM Sans',
    isDark,
    texture: opts.texture,
    brandLabel: opts.brandLabel,
  };
}

// ============================================================================
// 0..11 CORE COLLECTIONS (PRESERVED IDS, INDICES & CATEGORIES)
// ============================================================================

const CORE_COLLECTIONS: DeckTemplateCollection[] = (() => {
  // 0: startup-seed-pitch
  const t0 = toneFor({
    bg: '#ffffff',
    altBg: '#eef2ff',
    ink: '#141824',
    accent: '#3b4be0',
    secondaryAccent: '#f59e0b',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Seed Pitch',
  });
  const c0: DeckTemplateCollection = {
    id: 'startup-seed-pitch',
    label: 'Seed Investor Pitch',
    category: 'Startups',
    description: '8-slide fundraising deck: editorial cover, problem, product architecture, traction KPIs, ARR chart, unit economics table, roadmap & ask.',
    accent: t0.accent,
    secondaryAccent: t0.secondaryAccent,
    bg: t0.bg,
    ink: t0.ink,
    headingFont: 'editorial',
    tags: ['startup', 'fundraising', 'seed', 'investor'],
    slides: [
      buildCoverSlide('startup-seed-pitch_cover', t0, {
        kicker: 'Startups · Seed Round',
        title: 'Seed Investor\nPitch.',
        subtitle: 'Building the local-first visual workspace where product specs, live diagrams, and executive decks stay synchronized.',
        artwork: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
        variant: 'split-panel',
        metaChips: ['$3.2M Seed', '8,420 Teams', 'Q4 2026'],
      }),
      buildSplitBulletsSlide('startup-seed-pitch_s1', t0, '02', {
        kicker: '01 · The Problem',
        section: 'Story',
        title: 'Teams juggle six disconnected tools.',
        subtitle: 'Context fractures every time an engineering spec turns into a board deck.',
        bullets: [
          'Whiteboards, docs, and decks live in separate silos with stale screenshots.',
          'Stakeholder review comments drift away from live system diagrams.',
          'Manual slide formatting burns 6+ hours before every customer or board meeting.',
          'Browser-only suites stall when decks cross 80 slides or drop offline.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.slateIsometric,
        mask: 'rounded',
      }),
      buildComparisonSlide('startup-seed-pitch_s2', t0, '03', {
        kicker: '02 · The Shift',
        section: 'Solution',
        title: 'One calm workspace, eight connected studios.',
        leftTitle: 'Legacy Slide Workflows',
        leftItems: [
          'Copy-pasted screenshots of Jira & Figma',
          'Static charts disconnected from live tables',
          'Broken permissions across external links',
          'Zero offline continuity on flights',
        ],
        rightTitle: 'Calque Unified Studio',
        rightItems: [
          'Live portals to architecture & roadmap docs',
          'Two-way spreadsheet & Plan table charts',
          'Permissioned Review Rooms with sign-off log',
          'Local-first IndexedDB vault with instant sync',
        ],
      }),
      buildMetricsSlide('startup-seed-pitch_s3', t0, '04', {
        kicker: '03 · Traction',
        section: 'Metrics',
        title: 'Compounding organic adoption.',
        metrics: [
          { label: 'Active Workspaces', value: '8,420', delta: '+42% QoQ organic' },
          { label: 'Weekly Retention', value: '68%', delta: '+9 pts YoY cohort' },
          { label: 'Net Promoter', value: '62', delta: '74% referral share' },
        ],
        highlightBanner: 'Zero paid acquisition spend to date — 81% of new teams arrive via shared Review Room links.',
      }),
      buildChartSlide('startup-seed-pitch_s4', t0, '05', {
        kicker: '04 · Revenue Velocity',
        section: 'Financials',
        title: 'Annual recurring revenue trajectory.',
        chart: {
          chartType: 'bar',
          unit: '$k',
          seriesNames: ['Self-Serve ARR', 'Team ARR'],
          rows: [
            { label: 'Q1', values: [120, 60] },
            { label: 'Q2', values: [190, 120] },
            { label: 'Q3', values: [280, 240] },
            { label: 'Q4', values: [390, 450] },
          ],
        },
        takeawayTitle: 'Expansion Signal',
        takeawayBody: 'Team tier overtook self-serve revenue in Q4 as engineering and product orgs standardized on shared brand kits.',
        statCallout: { value: '$840K', label: 'Exiting Q4 Run-Rate ARR' },
      }),
      buildTableSlide('startup-seed-pitch_s5', t0, '06', {
        kicker: '05 · Unit Economics',
        section: 'Efficiency',
        title: 'Disciplined SaaS economics at seed scale.',
        headers: ['Metric', 'Q2 Actual', 'Q4 Actual', '24-Mo Target'],
        rows: [
          ['Gross Margin', '78%', '82%', '84%'],
          ['LTV : CAC Ratio', '4.1×', '5.8×', '6.5×'],
          ['CAC Payback', '6.4 mo', '4.2 mo', '3.5 mo'],
          ['Net Dollar Retention', '112%', '124%', '130%'],
        ],
      }),
      buildTimelineSlide('startup-seed-pitch_s6', t0, '07', {
        kicker: '06 · Execution Roadmap',
        section: 'Plan',
        title: 'Next 12 months of product milestones.',
        milestones: [
          { phase: 'Q1 · Trust', headline: 'Enterprise SSO & Audit', detail: 'SAML 2.0, role-scoped Review Rooms, and SOC2 Type II readiness.' },
          { phase: 'Q2 · Sync', headline: 'CRDT Co-Editing', detail: 'Sub-50ms Yjs canvas presence across Deck, Frame, and Plan.' },
          { phase: 'Q3 · AI', headline: 'Magic Design Suite', detail: 'Instant doc-to-deck synthesis with deterministic brand guardrails.' },
          { phase: 'Q4 · Scale', headline: 'Template Marketplace', detail: 'Verified partner templates & native PPTX/GIF studio export.' },
        ],
      }),
      buildClosingSlide('startup-seed-pitch_s7', t0, '08', {
        kicker: '07 · The Ask',
        title: '$3.2M Seed\n24 mo runway.',
        subtitle: '60% Core & AI Engineering · 25% Ecosystem & Templates · 15% Developer & Design GTM.',
        ctaLabel: 'Review data room →',
        artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
      }),
    ],
  };

  // 1: board-quarterly-review
  const t1 = toneFor({
    bg: '#f8fafc',
    altBg: '#e2e8f0',
    ink: '#0f172a',
    accent: '#0f172a',
    secondaryAccent: '#0284c7',
    headingFont: 'geometric',
    texture: 'grid',
    brandLabel: 'Board Review',
  });
  const c1: DeckTemplateCollection = {
    id: 'board-quarterly-review',
    label: 'Quarterly Board Review',
    category: 'Business',
    description: 'Executive governance deck covering KPI scorecard, enterprise revenue mix, risk register table, and next-quarter decisions.',
    accent: t1.accent,
    secondaryAccent: t1.secondaryAccent,
    bg: t1.bg,
    ink: t1.ink,
    headingFont: 'geometric',
    tags: ['board', 'executive', 'quarterly', 'kpi'],
    slides: [
      buildCoverSlide('board-quarterly-review_cover', t1, {
        kicker: 'Business · Board Governance',
        title: 'Q4 Quarterly\nBoard Review',
        subtitle: 'Operational performance, enterprise expansion, cash efficiency, and FY2027 capital allocation decisions.',
        artwork: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
        variant: 'split-panel',
        metaChips: ['Q4 FY2026', 'Confidential', 'Board Packet'],
      }),
      buildMetricsSlide('board-quarterly-review_s1', t1, '02', {
        kicker: 'Executive Summary',
        section: 'Overview',
        title: 'Execution ahead of operating plan.',
        metrics: [
          { label: 'Net Retention', value: '118%', delta: '+4 pts vs plan' },
          { label: 'Gross Margin', value: '79.4%', delta: '+1.8 pts YoY' },
          { label: 'Cash Runway', value: '26 mo', delta: '$11.4M on hand' },
          { label: 'Burn Multiple', value: '0.7×', delta: 'Top-decile SaaS' },
        ],
        highlightBanner: 'Enterprise ACV rose 34% following the launch of permissioned Review Rooms and SSO.',
      }),
      buildChartSlide('board-quarterly-review_s2', t1, '03', {
        kicker: 'Revenue Mix',
        section: 'Financials',
        title: 'Enterprise tier doubled revenue share.',
        chart: {
          chartType: 'stacked_bar',
          unit: '$k',
          seriesNames: ['Team Plan', 'Enterprise'],
          rows: [
            { label: 'Q1', values: [240, 120] },
            { label: 'Q2', values: [260, 190] },
            { label: 'Q3', values: [290, 280] },
            { label: 'Q4', values: [310, 410] },
          ],
        },
        takeawayTitle: 'Mix Shift',
        takeawayBody: 'Enterprise contracts now represent 57% of net-new ARR, driven by 14 multi-year expansions signed in Q4.',
        statCallout: { value: '57%', label: 'Enterprise share of new ARR' },
      }),
      buildTableSlide('board-quarterly-review_s3', t1, '04', {
        kicker: 'Risk & Governance',
        section: 'Operations',
        title: 'Key operational risks & active mitigations.',
        headers: ['Risk Area', 'Severity', 'Owner', 'Mitigation Status'],
        rows: [
          ['Self-hosted Postgres migration', 'Medium', 'VP Infra', 'Dual-write shadow test passing'],
          ['Enterprise SAML onboarding lag', 'Low', 'Solutions', 'Self-serve wizard ships Feb 12'],
          ['EMEA localization backlog', 'Medium', 'Product', 'FR/DE/JP packs in QA review'],
          ['Launch week support spikes', 'Low', 'CX Lead', 'Triage bot + 24h SLA coverage'],
        ],
      }),
      buildSplitBulletsSlide('board-quarterly-review_s4', t1, '05', {
        kicker: 'Department Highlights',
        section: 'Operations',
        title: 'Cross-functional wins this quarter.',
        bullets: [
          'Launched live audience Q&A, polls, and real-time review rooms with zero downtime.',
          'Reduced CI build & Playwright verification time by 45% across release trains.',
          'Closed 14 annual mid-market & enterprise accounts averaging $48K ACV.',
          'Completed full WCAG 2.2 AA accessibility audit across core editor views.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
      }),
      buildClosingSlide('board-quarterly-review_s5', t1, '06', {
        kicker: 'Board Decisions',
        title: 'Decisions requested\ntoday.',
        subtitle: '1. Approve FY2027 headcount envelope (+11 roles) · 2. Ratify enterprise pricing uplift · 3. Greenlight EMEA pilot budget.',
        ctaLabel: 'Return to executive summary →',
        artwork: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
      }),
    ],
  };

  // 2: strategy-consulting-brief
  const t2 = toneFor({
    bg: '#fdfdfc',
    altBg: '#ecfdf5',
    ink: '#0f291e',
    mutedInk: '#3f5e50',
    cardBg: '#ffffff',
    cardBorder: '#ccebd9',
    accent: '#15803d',
    secondaryAccent: '#0ea5e9',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Strategy Brief',
  });
  const c2: DeckTemplateCollection = {
    id: 'strategy-consulting-brief',
    label: 'Consulting Strategy Brief',
    category: 'Consulting',
    description: 'Editorial management-consulting brief with diagnostic findings, peer benchmark chart, impact model, and 90-day rollout.',
    accent: t2.accent,
    secondaryAccent: t2.secondaryAccent,
    bg: t2.bg,
    ink: t2.ink,
    headingFont: 'editorial',
    tags: ['consulting', 'strategy', 'mckinsey', 'transformation'],
    slides: [
      buildCoverSlide('strategy-consulting-brief_cover', t2, {
        kicker: 'Consulting · Diagnostic Brief',
        title: 'Operating\nVelocity Brief.',
        subtitle: 'Diagnostic findings, quantified benchmark gaps, and a pragmatic 90-day transformation roadmap.',
        artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
        variant: 'arch-showcase',
        metaChips: ['90-Day Plan', '$1.4M Impact', 'Board Advisory'],
      }),
      buildSplitBulletsSlide('strategy-consulting-brief_s1', t2, '02', {
        kicker: '01 · Diagnostic',
        section: 'Diagnosis',
        title: 'Three bottlenecks explain 70% of cycle lag.',
        bullets: [
          'Handoff queues between product strategy and design average 6.5 idle days.',
          'Duplicate status reporting across 4 disconnected tools consumes 18% of lead time.',
          'Late technical feasibility reviews trigger costly rework during sprint 3.',
          'Missing template governance creates inconsistent executive readouts.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
        mask: 'arch',
      }),
      buildChartSlide('strategy-consulting-brief_s2', t2, '03', {
        kicker: '02 · Peer Benchmark',
        section: 'Diagnosis',
        title: 'Cycle time vs. top-quartile peers (days).',
        chart: {
          chartType: 'line',
          unit: 'days',
          seriesNames: ['Current State', 'Top Quartile'],
          rows: [
            { label: 'Spec', values: [11, 5] },
            { label: 'Design', values: [14, 7] },
            { label: 'Build', values: [22, 16] },
            { label: 'QA', values: [8, 4] },
          ],
        },
        takeawayTitle: 'Key Finding',
        takeawayBody: 'Discovery & Spec handoffs account for 2× the peer benchmark delay. Early architecture sign-off removes 13 days per release.',
        statCallout: { value: '-42%', label: 'Addressable Cycle Lag' },
      }),
      buildMetricsSlide('strategy-consulting-brief_s3', t2, '04', {
        kicker: '03 · Quantified Impact',
        section: 'Recommendations',
        title: 'Projected annual efficiency gain.',
        metrics: [
          { label: 'Time Saved', value: '38%', delta: 'Per major launch' },
          { label: 'Cost Avoided', value: '$1.4M', delta: 'Annualized run-rate' },
          { label: 'Payback Period', value: '4 mo', delta: 'Conservative case' },
        ],
        highlightBanner: 'Savings require zero headcount reduction — capacity redirects directly to core customer roadmap.',
      }),
      buildTimelineSlide('strategy-consulting-brief_s4', t2, '05', {
        kicker: '04 · Implementation',
        section: 'Roadmap',
        title: 'Phased 90-day rollout plan.',
        milestones: [
          { phase: 'Days 1–30', headline: 'Baseline & Pilot', detail: 'Instrument cycle-time telemetry across 2 flagship product squads.' },
          { phase: 'Days 31–60', headline: 'Unified Playbook', detail: 'Consolidate specs, diagrams, and weekly reviews into shared templates.' },
          { phase: 'Days 61–90', headline: 'Org Enablement', detail: 'Roll out governance gates and train 120 PMs and engineering leads.' },
          { phase: 'Day 90+', headline: 'Continuous Audit', detail: 'Monthly executive scorecard tracking throughput and quality.' },
        ],
      }),
      buildClosingSlide('strategy-consulting-brief_s5', t2, '06', {
        kicker: 'Next Steps',
        title: 'Ready to launch\nWave 1 Monday.',
        subtitle: 'Steering committee sign-off unlocks pilot squad kickoff and baseline telemetry setup.',
        ctaLabel: 'Review pilot charter →',
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
      }),
    ],
  };

  // 3: finance-annual-report
  const t3 = toneFor({
    bg: '#ffffff',
    altBg: '#eff6ff',
    ink: '#0f172a',
    accent: '#1d4ed8',
    secondaryAccent: '#10b981',
    headingFont: 'geometric',
    texture: 'dots',
    brandLabel: 'FY26 Report',
  });
  const c3: DeckTemplateCollection = {
    id: 'finance-annual-report',
    label: 'Finance Annual Report',
    category: 'Finance',
    description: 'Audited annual financial narrative with EBITDA scorecard, quarterly revenue chart, P&L breakdown table, and FY2027 guidance.',
    accent: t3.accent,
    secondaryAccent: t3.secondaryAccent,
    bg: t3.bg,
    ink: t3.ink,
    headingFont: 'geometric',
    tags: ['finance', 'annual report', 'ebitda', 'earnings'],
    slides: [
      buildCoverSlide('finance-annual-report_cover', t3, {
        kicker: 'Finance · Annual Report',
        title: 'FY2026 Annual\nFinancial Report',
        subtitle: 'Audited revenue performance, operating leverage, free cash flow expansion, and FY2027 capital framework.',
        artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
        variant: 'split-panel',
        metaChips: ['$42.6M Rev', '14.2% Op Margin', 'Audited'],
      }),
      buildMetricsSlide('finance-annual-report_s1', t3, '02', {
        kicker: 'Financial Highlights',
        section: 'Summary',
        title: 'Profitable scale across every segment.',
        metrics: [
          { label: 'Total Revenue', value: '$42.6M', delta: '+31% YoY growth' },
          { label: 'Operating Margin', value: '14.2%', delta: '+6.1 pts expansion' },
          { label: 'Free Cash Flow', value: '$6.8M', delta: '16.0% FCF margin' },
        ],
        highlightBanner: 'Fourth consecutive quarter of positive operating cash flow alongside 30%+ top-line expansion.',
      }),
      buildChartSlide('finance-annual-report_s2', t3, '03', {
        kicker: 'Sequential Trajectory',
        section: 'Performance',
        title: 'Quarterly revenue & EBITDA bridge ($M).',
        chart: {
          chartType: 'bar',
          unit: '$M',
          seriesNames: ['Revenue', 'Adjusted EBITDA'],
          rows: [
            { label: 'Q1', values: [8.4, 0.9] },
            { label: 'Q2', values: [9.9, 1.3] },
            { label: 'Q3', values: [11.2, 1.7] },
            { label: 'Q4', values: [13.1, 2.2] },
          ],
        },
        takeawayTitle: 'Operating Leverage',
        takeawayBody: 'Cloud infrastructure optimization and self-serve onboarding lifted Q4 EBITDA margin to 16.8%.',
        statCallout: { value: '+31%', label: 'Full-Year Revenue Growth' },
      }),
      buildTableSlide('finance-annual-report_s3', t3, '04', {
        kicker: 'Income Statement Summary',
        section: 'P&L',
        title: 'Condensed FY2026 consolidated P&L.',
        headers: ['Line Item ($M)', 'FY2025', 'FY2026', 'YoY Change'],
        rows: [
          ['Subscription Revenue', '$28.1M', '$38.4M', '+36.7%'],
          ['Services & Enterprise', '$4.4M', '$4.2M', '-4.5%'],
          ['Gross Profit', '$24.7M', '$34.5M', '+39.7%'],
          ['Operating Income (GAAP)', '$2.6M', '$6.1M', '+134.6%'],
        ],
      }),
      buildSplitBulletsSlide('finance-annual-report_s4', t3, '05', {
        kicker: 'Capital Allocation',
        section: 'Outlook',
        title: 'Disciplined reinvestment framework.',
        bullets: [
          '48% allocated to core R&D, performance, and AI-native workflow automation.',
          '24% invested in partner channels and enterprise field expansion.',
          '16% dedicated to multi-region data residency and compliance infrastructure.',
          '12% retained in strategic liquidity reserves for opportunistic M&A.',
        ],
      }),
      buildClosingSlide('finance-annual-report_s5', t3, '06', {
        kicker: 'FY2027 Guidance',
        title: 'Targeting $54–56M\nwith 16%+ FCF.',
        subtitle: 'Sustaining 27–31% revenue growth while expanding free cash flow margin and enterprise retention.',
        ctaLabel: 'Download full appendix →',
        artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
      }),
    ],
  };

  // 4: marketing-campaign-plan
  const t4 = toneFor({
    bg: '#fffaf5',
    altBg: '#ffedd5',
    ink: '#1f1612',
    mutedInk: '#6b4c3d',
    cardBg: '#ffffff',
    cardBorder: '#fed7aa',
    accent: '#ea5216',
    secondaryAccent: '#f59e0b',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'GTM Campaign',
  });
  const c4: DeckTemplateCollection = {
    id: 'marketing-campaign-plan',
    label: 'Marketing Campaign Plan',
    category: 'Marketing',
    description: 'Product launch playbook with audience pillars, conversion funnel chart, channel scorecard, and 4-week rollout calendar.',
    accent: t4.accent,
    secondaryAccent: t4.secondaryAccent,
    bg: t4.bg,
    ink: t4.ink,
    headingFont: 'editorial',
    tags: ['marketing', 'campaign', 'funnel', 'launch'],
    slides: [
      buildCoverSlide('marketing-campaign-plan_cover', t4, {
        kicker: 'Marketing · Launch Playbook',
        title: 'Spring Launch\nCampaign.',
        subtitle: 'Narrative pillars, multi-channel conversion funnel, creative asset matrix, and 4-week launch calendar.',
        artwork: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
        variant: 'split-panel',
        metaChips: ['60-Day Sprint', '120K Reach', '36% Activation'],
      }),
      buildSplitBulletsSlide('marketing-campaign-plan_s1', t4, '02', {
        kicker: 'Target Personas',
        section: 'Strategy',
        title: 'Built for high-intent design & product leads.',
        bullets: [
          'Series A–C product leads tired of rebuilding specs inside generic slide tools.',
          'Creative agencies delivering interactive branded Review Rooms for clients.',
          'Educators & facilitators running live audience Q&A and instant polls.',
          'Founders crafting investor narratives backed by live financial charts.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
        mask: 'circle',
      }),
      buildChartSlide('marketing-campaign-plan_s2', t4, '03', {
        kicker: 'Conversion Forecast',
        section: 'Forecast',
        title: 'Expected 60-day launch funnel.',
        chart: {
          chartType: 'funnel',
          unit: 'users',
          seriesNames: ['Projected Volume'],
          rows: [
            { label: 'Impressions', values: [120000] },
            { label: 'Site Visits', values: [18400] },
            { label: 'Signups', values: [3200] },
            { label: 'Activated', values: [1180] },
          ],
        },
        takeawayTitle: 'Conversion Lever',
        takeawayBody: 'Interactive template previews on the landing page lift signup-to-first-deck activation from 24% to 36%.',
        statCallout: { value: '1,180', label: 'Activated Teams in 60 Days' },
      }),
      buildMetricsSlide('marketing-campaign-plan_s3', t4, '04', {
        kicker: 'Channel KPIs',
        section: 'Measurement',
        title: 'Campaign efficiency targets.',
        metrics: [
          { label: 'Blended CPA', value: '$14', delta: 'Paid social + search' },
          { label: 'Activation', value: '36%', delta: 'First deck in <5m' },
          { label: 'Viral Share', value: '22%', delta: 'Review room invites' },
        ],
        highlightBanner: 'Creator template showcases drive 2.4× higher 30-day retention than generic ad traffic.',
      }),
      buildTimelineSlide('marketing-campaign-plan_s4', t4, '05', {
        kicker: 'Launch Calendar',
        section: 'Execution',
        title: 'Four-week rollout cadence.',
        milestones: [
          { phase: 'Week 1', headline: 'Teaser & Waitlist', detail: '9:16 vertical motion reel + founder essay to 14K subscribers.' },
          { phase: 'Week 2', headline: 'Public Launch Day', detail: 'Product Hunt launch, live interactive demo room, and press kit.' },
          { phase: 'Week 3', headline: 'Creator Showcase', detail: '10 guest design leaders publish remixable template packs.' },
          { phase: 'Week 4', headline: 'Case Study & Webinar', detail: 'Customer ROI breakdown and live AMA workshop.' },
        ],
      }),
      buildClosingSlide('marketing-campaign-plan_s5', t4, '06', {
        kicker: 'Ready to Ship',
        title: 'Creative assets\nlocked for launch.',
        subtitle: 'All social carousels, 9:16 reels, and landing hero graphics live in the shared Brand Kit.',
        ctaLabel: 'Open creative calendar →',
        artwork: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
      }),
    ],
  };

  // 5: enterprise-sales-proposal
  const t5 = toneFor({
    bg: '#ffffff',
    altBg: '#eef2ff',
    ink: '#181a1f',
    accent: '#4338ca',
    secondaryAccent: '#0284c7',
    headingFont: 'geometric',
    texture: 'dots',
    brandLabel: 'Enterprise',
  });
  const c5: DeckTemplateCollection = {
    id: 'enterprise-sales-proposal',
    label: 'Enterprise Sales Proposal',
    category: 'Sales',
    description: 'Client-facing solution proposal with consolidation case, ROI metrics, package comparison table, security posture, and 30-day rollout.',
    accent: t5.accent,
    secondaryAccent: t5.secondaryAccent,
    bg: t5.bg,
    ink: t5.ink,
    headingFont: 'geometric',
    tags: ['sales', 'enterprise', 'proposal', 'roi'],
    slides: [
      buildCoverSlide('enterprise-sales-proposal_cover', t5, {
        kicker: 'Sales · Solution Proposal',
        title: 'Enterprise\nWorkspace Proposal',
        subtitle: 'Prepared exclusively for your Product, Architecture, and Executive Leadership teams.',
        artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
        variant: 'split-panel',
        metaChips: ['80 Seats', '$64K Savings', '30-Day Rollout'],
      }),
      buildSplitBulletsSlide('enterprise-sales-proposal_s1', t5, '02', {
        kicker: 'Why Consolidate Now',
        section: 'Business Case',
        title: 'Replace three fragmented tools with one platform.',
        bullets: [
          'Eliminate overlapping whiteboard, slide, and diagramming seat licenses.',
          'Keep technical RFC architecture synced directly inside leadership decks.',
          'Standardize brand-locked Review Rooms for faster client & exec sign-off.',
          'Enforce SAML SSO, SCIM provisioning, and export governance in one place.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.slateIsometric,
      }),
      buildMetricsSlide('enterprise-sales-proposal_s2', t5, '03', {
        kicker: 'Projected 12-Month ROI',
        section: 'Value',
        title: 'Measured time and license savings.',
        metrics: [
          { label: 'License Savings', value: '$64K', delta: 'Year-1 consolidation' },
          { label: 'Hours Reclaimed', value: '1,400h', delta: 'Across 80 builders' },
          { label: 'Review Velocity', value: '2.1×', delta: 'Faster approvals' },
        ],
        highlightBanner: 'Conservative ROI exceeds 4.8× annual contract value within two quarters of deployment.',
      }),
      buildTableSlide('enterprise-sales-proposal_s3', t5, '04', {
        kicker: 'Deployment Tiers',
        section: 'Commercials',
        title: 'Recommended Enterprise workspace package.',
        headers: ['Capability', 'Team Standard', 'Enterprise Proposed', 'Included SLA'],
        rows: [
          ['Seats & Review Rooms', 'Up to 25 seats', '80 seats + unlimited guests', '99.95% Uptime'],
          ['SSO / SAML & Audit Logs', '—', 'Full Okta / Azure AD + JSON logs', '24h Security'],
          ['Custom Brand Kits & Fonts', '1 Brand Kit', 'Unlimited + Font Locking', 'Dedicated CSM'],
          ['Annual Investment', '$18,000 / yr', '$34,000 / yr (bundled)', 'Net-30 Terms'],
        ],
      }),
      buildTimelineSlide('enterprise-sales-proposal_s4', t5, '05', {
        kicker: 'Zero-Friction Onboarding',
        section: 'Rollout',
        title: '30-day enterprise implementation plan.',
        milestones: [
          { phase: 'Week 1', headline: 'SSO & Security', detail: 'Provision Okta SSO, workspace roles, and pilot group.' },
          { phase: 'Week 2', headline: 'Brand & Templates', detail: 'Import corporate PPTX decks, fonts, and custom brand kits.' },
          { phase: 'Week 3', headline: 'Team Enablement', detail: 'Live 45-minute workshops for PM, Design, and Sales leads.' },
          { phase: 'Week 4', headline: 'Org Rollout', detail: 'Retire legacy tools and review 30-day adoption metrics.' },
        ],
      }),
      buildClosingSlide('enterprise-sales-proposal_s5', t5, '06', {
        kicker: 'Next Steps',
        title: 'Kick off your\n14-day pilot.',
        subtitle: 'Includes dedicated solutions architect, custom brand kit migration, and executive readout.',
        ctaLabel: 'Confirm pilot dates →',
        artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
      }),
    ],
  };

  // 6: engineering-architecture-review
  const t6 = toneFor({
    bg: '#0b0e17',
    altBg: '#161b2c',
    ink: '#f8fafc',
    mutedInk: '#94a3b8',
    cardBg: '#121726',
    cardBorder: '#263048',
    accent: '#818cf8',
    secondaryAccent: '#22d3ee',
    headingFont: 'mono',
    texture: 'grid',
    brandLabel: 'RFC-042',
  });
  const c6: DeckTemplateCollection = {
    id: 'engineering-architecture-review',
    label: 'Architecture Review Deck',
    category: 'Technology',
    description: 'Dark-theme engineering RFC walkthrough with latency SLOs, throughput chart, failure-mode matrix, and canary rollout.',
    accent: t6.accent,
    secondaryAccent: t6.secondaryAccent,
    bg: t6.bg,
    ink: t6.ink,
    headingFont: 'mono',
    tags: ['engineering', 'architecture', 'rfc', 'sre'],
    slides: [
      buildCoverSlide('engineering-architecture-review_cover', t6, {
        kicker: 'Technology · RFC-042',
        title: 'CRDT Sync &\nExport Engine',
        subtitle: 'System boundaries, sub-100ms P95 latency budgets, deterministic exports, and zero-downtime canary plan.',
        artwork: DECK_EDITORIAL_ARTWORKS.midnightAurora,
        variant: 'dark-stage',
        metaChips: ['RFC-042', 'P95 < 85ms', 'Zero Data Loss'],
      }),
      buildSplitBulletsSlide('engineering-architecture-review_s1', t6, '02', {
        kicker: 'Goals & Non-Goals',
        section: 'Scope',
        title: 'Predictable sub-100ms canvas interaction.',
        bullets: [
          'Zero main-thread frame drops across 120-slide decks with embedded video.',
          'Incremental CRDT state sync + server-side file locking prevents clobbers.',
          'Deterministic native PPTX, PDF, and animated GIF export pipelines.',
          'Non-goal: legacy IE11 polyfills or synchronous blocking XHR writes.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
      }),
      buildMetricsSlide('engineering-architecture-review_s2', t6, '03', {
        kicker: 'Production SLOs',
        section: 'Performance',
        title: 'Target latency & reliability budgets.',
        metrics: [
          { label: 'P95 API Latency', value: '82ms', delta: 'US & EU edge' },
          { label: 'Canvas FPS', value: '60 fps', delta: 'Drag & scrub' },
          { label: 'Availability', value: '99.95%', delta: 'Monthly SLO' },
        ],
        highlightBanner: 'Yjs binary delta compression cuts room sync payload size by 78% compared to full JSON snapshots.',
      }),
      buildChartSlide('engineering-architecture-review_s3', t6, '04', {
        kicker: 'Benchmark Telemetry',
        section: 'Benchmarks',
        title: 'P95 sync latency by deck size (ms).',
        chart: {
          chartType: 'area',
          unit: 'ms',
          seriesNames: ['CRDT Delta', 'Legacy Snapshot'],
          rows: [
            { label: '10 Slides', values: [14, 48] },
            { label: '30 Slides', values: [22, 118] },
            { label: '60 Slides', values: [34, 240] },
            { label: '120 Slides', values: [49, 510] },
          ],
        },
        takeawayTitle: 'O(1) Edits',
        takeawayBody: 'Delta updates keep P95 replication under 50ms even at 120 slides, avoiding serialization spikes.',
        statCallout: { value: '10.4×', label: 'Faster Sync at 120 Slides' },
      }),
      buildTableSlide('engineering-architecture-review_s4', t6, '05', {
        kicker: 'Failure Mode Analysis',
        section: 'Reliability',
        title: 'Graceful degradation across edge failures.',
        headers: ['Failure Scenario', 'Detection', 'Automatic Mitigation', 'User Impact'],
        rows: [
          ['WebSocket disconnect', 'Heartbeat < 5s', 'Queue deltas in IndexedDB vault', 'Zero lost edits'],
          ['Concurrent room edit', 'File mutex lock', 'CRDT merge + conflict banner', 'Auto-reconciled'],
          ['Corrupt PPTX upload', 'XML schema guard', 'Reject safely with diagnostic', 'State untouched'],
          ['Upstream AI timeout', '12s AbortController', 'Deterministic local fallback', 'Instant response'],
        ],
      }),
      buildClosingSlide('engineering-architecture-review_s5', t6, '06', {
        kicker: 'Rollout Plan',
        title: 'Canary 5% →\n100% in 10 days.',
        subtitle: 'Gated on automated Playwright 1440px/390px smoke checks and zero 5xx telemetry.',
        ctaLabel: 'Inspect test suite →',
        artwork: DECK_EDITORIAL_ARTWORKS.midnightAurora,
      }),
    ],
  };

  // 7: university-research-lecture
  const t7 = toneFor({
    bg: '#fdfbf7',
    altBg: '#f3efe3',
    ink: '#1c1917',
    mutedInk: '#57534e',
    cardBg: '#ffffff',
    cardBorder: '#e7e0d0',
    accent: '#b45309',
    secondaryAccent: '#15803d',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Seminar 402',
  });
  const c7: DeckTemplateCollection = {
    id: 'university-research-lecture',
    label: 'Academic Research Lecture',
    category: 'Education',
    description: 'Editorial seminar lecture template covering thesis, empirical cohort chart, methodology table, and seminar discussion.',
    accent: t7.accent,
    secondaryAccent: t7.secondaryAccent,
    bg: t7.bg,
    ink: t7.ink,
    headingFont: 'editorial',
    tags: ['education', 'academic', 'lecture', 'research'],
    slides: [
      buildCoverSlide('university-research-lecture_cover', t7, {
        kicker: 'Education · Department Seminar',
        title: 'Visual Scaffolds\n& Recall.',
        subtitle: 'Empirical evidence from a 12-week multi-cohort study on spatial diagrams and interactive lecture retention.',
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
        variant: 'arch-showcase',
        metaChips: ['N = 420 Students', '12-Week Study', 'Open Dataset'],
      }),
      buildSplitBulletsSlide('university-research-lecture_s1', t7, '02', {
        kicker: 'Research Question',
        section: 'Introduction',
        title: 'How do visual scaffolds shape 30-day recall?',
        bullets: [
          'Compare dense linear bullet slides against structured spatial diagrams.',
          'Measure delayed comprehension at Day 7 and Day 28 across 3 cohorts.',
          'Control for prior domain familiarity using standardized pre-tests.',
          'Evaluate effect of live in-lecture poll checkpoints every 12 minutes.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
        mask: 'arch',
      }),
      buildChartSlide('university-research-lecture_s2', t7, '03', {
        kicker: 'Empirical Findings',
        section: 'Results',
        title: 'Delayed recall accuracy across cohorts (%).',
        chart: {
          chartType: 'bar',
          unit: '%',
          seriesNames: ['Day 7 Recall', 'Day 28 Recall'],
          rows: [
            { label: 'Dense Text', values: [62, 41] },
            { label: 'Structured', values: [76, 59] },
            { label: 'Interactive', values: [88, 79] },
          ],
        },
        takeawayTitle: 'Primary Effect',
        takeawayBody: 'Interactive visual checkpoints nearly doubled 28-day recall compared to dense text-only slide decks (p < 0.001).',
        statCallout: { value: '+38 pts', label: '28-Day Retention Lift' },
      }),
      buildTableSlide('university-research-lecture_s3', t7, '04', {
        kicker: 'Cohort Methodology',
        section: 'Method',
        title: 'Randomized instructional design matrix.',
        headers: ['Cohort', 'Sample Size', 'Slide Density', 'Live Polls'],
        rows: [
          ['Group A (Control)', 'n = 140', 'Text bullets (85 words/slide)', 'None'],
          ['Group B (Visual)', 'n = 140', 'Diagram + concise caption', 'None'],
          ['Group C (Interactive)', 'n = 140', 'Diagram + concept map', 'Every 12 min'],
        ],
      }),
      buildClosingSlide('university-research-lecture_s4', t7, '05', {
        kicker: 'Seminar Discussion',
        title: 'Questions &\nreading list.',
        subtitle: 'Open the live audience link to submit seminar questions or download the anonymized dataset.',
        ctaLabel: 'Open seminar Q&A →',
        artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
      }),
    ],
  };

  // 8: hr-onboarding-handbook
  const t8 = toneFor({
    bg: '#ffffff',
    altBg: '#f0fdfa',
    ink: '#132a27',
    mutedInk: '#476964',
    cardBg: '#ffffff',
    cardBorder: '#ccfbf1',
    accent: '#0d9488',
    secondaryAccent: '#f59e0b',
    headingFont: 'geometric',
    texture: 'dots',
    brandLabel: 'People & Culture',
  });
  const c8: DeckTemplateCollection = {
    id: 'hr-onboarding-handbook',
    label: 'New Hire Onboarding Deck',
    category: 'HR',
    description: 'Welcoming first-week guide covering operating principles, 30-60-90 day ramp milestones, team rituals, and key contacts.',
    accent: t8.accent,
    secondaryAccent: t8.secondaryAccent,
    bg: t8.bg,
    ink: t8.ink,
    headingFont: 'geometric',
    tags: ['hr', 'onboarding', 'handbook', 'culture'],
    slides: [
      buildCoverSlide('hr-onboarding-handbook_cover', t8, {
        kicker: 'HR · Welcome Guide',
        title: 'Welcome to\nthe Team.',
        subtitle: 'Everything you need for a calm, high-context first 90 days — principles, tools, rituals, and mentors.',
        artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
        variant: 'split-panel',
        metaChips: ['First 90 Days', 'Buddy Program', 'Remote-Friendly'],
      }),
      buildSplitBulletsSlide('hr-onboarding-handbook_s1', t8, '02', {
        kicker: 'How We Work',
        section: 'Culture',
        title: 'Four principles we build by every day.',
        bullets: [
          'Write clearly first — shared context beats unscheduled meetings.',
          'Default to transparency across roadmaps, reviews, and postmortems.',
          'Protect deep-work blocks on Tuesday & Thursday mornings.',
          'Ship small, verify with real users, and celebrate craft weekly.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
      }),
      buildMetricsSlide('hr-onboarding-handbook_s2', t8, '03', {
        kicker: 'Your Ramp Plan',
        section: 'Milestones',
        title: '30 / 60 / 90 day onboarding milestones.',
        metrics: [
          { label: 'First 30 Days', value: 'Learn', delta: 'Ship first PR & shadow calls' },
          { label: 'By Day 60', value: 'Own', delta: 'Lead a feature end-to-end' },
          { label: 'By Day 90', value: 'Lead', delta: 'Shape next-quarter roadmap' },
        ],
        highlightBanner: 'Your onboarding buddy checks in twice weekly for your first month to unblock tools and context.',
      }),
      buildTableSlide('hr-onboarding-handbook_s3', t8, '04', {
        kicker: 'Weekly Rituals',
        section: 'Cadence',
        title: 'Team operating rhythm at a glance.',
        headers: ['Day', 'Ritual', 'Format', 'Purpose'],
        rows: [
          ['Monday', 'Sprint Kickoff', 'Async Plan doc', 'Align top 3 weekly outcomes'],
          ['Wednesday', 'Design & Eng Critique', 'Live Frame + Deck', 'Early feedback before build'],
          ['Friday', 'Demo Hour', '30-min Live Room', 'Celebrate shipped craft'],
          ['Monthly', 'All-Hands AMA', 'Live Q&A + Polls', 'Company metrics & Q&A'],
        ],
      }),
      buildClosingSlide('hr-onboarding-handbook_s4', t8, '05', {
        kicker: 'We’re Glad You’re Here',
        title: 'Ask anything,\nanytime.',
        subtitle: 'Check your Week-1 checklist or message #welcome-team for lunch intros.',
        ctaLabel: 'Open Week-1 checklist →',
        artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
      }),
    ],
  };

  // 9: conference-keynote-story
  const t9 = toneFor({
    bg: '#0b0c10',
    altBg: '#1c1121',
    ink: '#f8fafc',
    mutedInk: '#cbd5e1',
    cardBg: '#16131d',
    cardBorder: '#32263d',
    accent: '#f43f5e',
    secondaryAccent: '#f59e0b',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Keynote 27',
  });
  const c9: DeckTemplateCollection = {
    id: 'conference-keynote-story',
    label: 'Conference Keynote',
    category: 'Events',
    description: 'High-contrast dark mainstage keynote deck for bold narrative acts, dramatic numbers, and live audience Q&A.',
    accent: t9.accent,
    secondaryAccent: t9.secondaryAccent,
    bg: t9.bg,
    ink: t9.ink,
    headingFont: 'editorial',
    tags: ['keynote', 'conference', 'stage', 'dark'],
    slides: [
      buildCoverSlide('conference-keynote-story_cover', t9, {
        kicker: 'Events · Mainstage Keynote',
        title: 'Effortless\nby Design.',
        subtitle: 'Why calm, local-first software wins — lessons from shipping eight connected creative studios.',
        artwork: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
        variant: 'dark-stage',
        metaChips: ['Main Stage', '25 Min Talk', 'Live Q&A'],
      }),
      buildSplitBulletsSlide('conference-keynote-story_s1', t9, '02', {
        kicker: 'Act I · The Thesis',
        section: 'Act I',
        title: 'Simplicity takes twice the craft.',
        subtitle: 'Every invisible default is a decision a team made so the user never had to.',
        bullets: [
          'Speed is a visual feature: 16ms response changes how boldly people explore.',
          'Progressive disclosure keeps everyday controls calm while hiding power neatly.',
          'Consistent keyboard shortcuts turn first-time guests into fluent editors.',
          'Offline resilience builds trust when Wi-Fi fails five minutes before stage time.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
      }),
      buildMetricsSlide('conference-keynote-story_s2', t9, '03', {
        kicker: 'Act II · The Shift',
        section: 'Act II',
        title: 'From static decks to living stages.',
        metrics: [
          { label: 'Iteration Speed', value: '10×', delta: 'Instant templates & AI' },
          { label: 'Tool Sprawl', value: '1 view', delta: 'Diagrams + Slides + Poll' },
          { label: 'Audience Sync', value: 'Live', delta: 'Sub-second Q&A' },
        ],
        highlightBanner: 'When audience members vote from their phones, passive talks become shared workshops.',
      }),
      buildChartSlide('conference-keynote-story_s3', t9, '04', {
        kicker: 'Act III · Adoption Curve',
        section: 'Act III',
        title: 'Interactive talks keep attention twice as long.',
        chart: {
          chartType: 'line',
          unit: '%',
          seriesNames: ['Interactive Deck', 'Static Slides'],
          rows: [
            { label: '5m', values: [96, 92] },
            { label: '10m', values: [92, 74] },
            { label: '15m', values: [89, 56] },
            { label: '20m', values: [86, 44] },
          ],
        },
        takeawayTitle: 'Attention Retention',
        takeawayBody: 'Live polls and spatial transitions sustain 86% audience attention through minute 20.',
        statCallout: { value: '86%', label: 'Attention at Minute 20' },
      }),
      buildClosingSlide('conference-keynote-story_s4', t9, '05', {
        kicker: 'Thank You',
        title: 'Build tools worthy\nof your audience.',
        subtitle: 'Scan or tap to join the live Q&A and remix today’s keynote deck.',
        ctaLabel: 'Join live Q&A →',
        artwork: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
      }),
    ],
  };

  // 10: creative-brand-guidelines
  const t10 = toneFor({
    bg: '#fdf2f8',
    altBg: '#fce7f3',
    ink: '#1f1620',
    mutedInk: '#6b4760',
    cardBg: '#ffffff',
    cardBorder: '#f5d0fe',
    accent: '#be185d',
    secondaryAccent: '#f59e0b',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Brand System',
  });
  const c10: DeckTemplateCollection = {
    id: 'creative-brand-guidelines',
    label: 'Brand Identity Guidelines',
    category: 'Creative',
    description: 'Studio-grade identity manual for typography pairing, color tokens, photography framing, and editorial voice.',
    accent: t10.accent,
    secondaryAccent: t10.secondaryAccent,
    bg: t10.bg,
    ink: t10.ink,
    headingFont: 'editorial',
    tags: ['brand', 'guidelines', 'identity', 'design system'],
    slides: [
      buildCoverSlide('creative-brand-guidelines_cover', t10, {
        kicker: 'Creative · Identity Manual',
        title: 'Brand Identity\nGuidelines.',
        subtitle: 'Typography hierarchy, semantic color tokens, editorial photography framing, and calm product voice.',
        artwork: DECK_EDITORIAL_ARTWORKS.studioPortrait,
        variant: 'arch-showcase',
        metaChips: ['v4.2 Tokens', 'Serif + Sans', 'WCAG AA'],
      }),
      buildSplitBulletsSlide('creative-brand-guidelines_s1', t10, '02', {
        kicker: '01 · Typography',
        section: 'System',
        title: 'Expressive serif meets crisp geometric sans.',
        bullets: [
          'Display Headlines: Instrument Serif, tight leading (0.94–1.06), calm authority.',
          'UI & Body Copy: DM Sans 18–22px with generous 1.42 line height.',
          'Metrics & Tables: Strict tabular-nums alignment across all numeric columns.',
          'Technical Labels: JetBrains Mono reserved strictly for tokens and code.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.studioPortrait,
        mask: 'arch',
      }),
      buildTableSlide('creative-brand-guidelines_s2', t10, '03', {
        kicker: '02 · Color Tokens',
        section: 'Color',
        title: 'Semantic palette & contrast guarantees.',
        headers: ['Token Role', 'Hex Value', 'Usage Rule', 'Contrast Target'],
        rows: [
          ['Primary Ink', '#1F1620', 'Headlines & primary body text', '14.2:1 AAA'],
          ['Brand Accent', '#BE185D', 'Primary CTAs, active tabs, kickers', '5.8:1 AA'],
          ['Editorial Rose', '#FDF2F8', 'Canvas backdrop & warm surfaces', 'Surface L0'],
          ['Warm Amber', '#F59E0B', 'Secondary chart & highlight accent', 'Large UI'],
        ],
      }),
      buildComparisonSlide('creative-brand-guidelines_s3', t10, '04', {
        kicker: '03 · Voice & Tone',
        section: 'Copy',
        title: 'Confident, calm, human interface writing.',
        leftTitle: 'Avoid',
        leftItems: [
          'Over-hyped marketing adjectives',
          'Vague errors without a next step',
          'Mixed Title Case and sentence case',
          'Competing primary buttons per screen',
        ],
        rightTitle: 'Practice',
        rightItems: [
          'Short active verbs on every button',
          'Plain-language cause + 1-click Retry',
          'Consistent sentence-case hierarchy',
          'One clear focal action per slide',
        ],
      }),
      buildClosingSlide('creative-brand-guidelines_s4', t10, '05', {
        kicker: 'Governance',
        title: 'Lock your Brand Kit\nin one click.',
        subtitle: 'Distribute approved logos, custom fonts, and palettes across every team deck.',
        ctaLabel: 'Apply Brand Kit →',
        artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
      }),
    ],
  };

  // 11: product-launch-gtm
  const t11 = toneFor({
    bg: '#ffffff',
    altBg: '#eff6ff',
    ink: '#181a1f',
    accent: '#2563eb',
    secondaryAccent: '#7c3aed',
    headingFont: 'geometric',
    texture: 'dots',
    brandLabel: 'GTM Launch',
  });
  const c11: DeckTemplateCollection = {
    id: 'product-launch-gtm',
    label: 'Product Launch GTM',
    category: 'Marketing',
    description: 'Cross-functional go-to-market alignment deck covering positioning, readiness scorecard, adoption chart, and launch runbook.',
    accent: t11.accent,
    secondaryAccent: t11.secondaryAccent,
    bg: t11.bg,
    ink: t11.ink,
    headingFont: 'geometric',
    tags: ['gtm', 'product launch', 'marketing', 'alignment'],
    slides: [
      buildCoverSlide('product-launch-gtm_cover', t11, {
        kicker: 'Marketing · GTM Alignment',
        title: 'Product Launch\nPlaybook',
        subtitle: 'Shared messaging, QA readiness gates, launch-day runbook, and 30-day adoption telemetry.',
        artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
        variant: 'split-panel',
        metaChips: ['GA Launch', '100% QA Pass', 'Cross-Functional'],
      }),
      buildSplitBulletsSlide('product-launch-gtm_s1', t11, '02', {
        kicker: '01 · Positioning',
        section: 'Story',
        title: 'One crisp promise across every channel.',
        bullets: [
          'What it is: Unified presentation, diagram, and review workspace.',
          'Who it serves: Cross-functional product, design, and leadership teams.',
          'Why now: AI-assisted layout variants without sacrificing precision edits.',
          'Proof point: Real-time audience sync & native PPTX/GIF fidelity.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
      }),
      buildMetricsSlide('product-launch-gtm_s2', t11, '03', {
        kicker: '02 · Launch Readiness',
        section: 'Checklist',
        title: 'Release gate status across teams.',
        metrics: [
          { label: 'QA Verification', value: '100%', delta: '1440px & 390px pass' },
          { label: 'Launch Guides', value: '12', delta: 'Templates + help docs' },
          { label: 'Beta NPS', value: '68', delta: 'Zero P0 blockers' },
        ],
        highlightBanner: 'Support macros, billing webhooks, and status page monitors verified 72 hours pre-launch.',
      }),
      buildChartSlide('product-launch-gtm_s3', t11, '04', {
        kicker: '03 · Adoption Forecast',
        section: 'Targets',
        title: 'Projected 30-day weekly active teams.',
        chart: {
          chartType: 'line',
          unit: 'teams',
          seriesNames: ['Target', 'Stretch'],
          rows: [
            { label: 'Wk 1', values: [420, 560] },
            { label: 'Wk 2', values: [840, 1120] },
            { label: 'Wk 3', values: [1380, 1850] },
            { label: 'Wk 4', values: [2100, 2800] },
          ],
        },
        takeawayTitle: 'Activation Driver',
        takeawayBody: 'In-app template gallery prompts lift Week-1 export completion rate above 64%.',
        statCallout: { value: '2,100', label: '30-Day Active Team Goal' },
      }),
      buildClosingSlide('product-launch-gtm_s4', t11, '05', {
        kicker: 'Launch Day Runbook',
        title: 'All systems green\nfor Tuesday 9 AM.',
        subtitle: 'War-room channel opens at 08:30 UTC · Hourly telemetry check-ins through Day 3.',
        ctaLabel: 'Open runbook →',
        artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
      }),
    ],
  };

  return [c0, c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11];
})();

// ============================================================================
// 12..27 EXPANDED ART-DIRECTED CATALOG (28 TOTAL COLLECTIONS)
// ============================================================================

function buildPosterCollection(opts: {
  id: string;
  label: string;
  description: string;
  bg: string;
  ink: string;
  accent: string;
  kicker: string;
  headline: string;
  footer: string;
  artwork: string;
  formatId: string;
  width: number;
  height: number;
}): DeckTemplateCollection {
  const isArch = opts.formatId === 'poster-a3';
  const slide: DeckSlide = {
    id: `${opts.id}_s1`,
    layout: 'title',
    surface: opts.ink === '#f8fafc' ? 'ink' : 'cream',
    backgroundColor: opts.bg,
    backgroundTexture: 'grain',
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    title: opts.headline,
    subtitle: opts.footer,
    bullets: [],
    metrics: [],
    speakerNotes: `Print-ready ${opts.width}x${opts.height} layout.`,
    stepBuildEnabled: false,
    elements: [
      createDeckCanvasElement('text', {
        x: 84,
        y: 78,
        width: opts.width - 168,
        height: 36,
        zIndex: 2,
        text: opts.kicker.toUpperCase(),
        role: 'kicker',
        fontFamily: 'DM Sans',
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: 0.1,
        color: opts.accent,
      }),
      createDeckCanvasElement('text', {
        x: 80,
        y: 138,
        width: opts.width - 160,
        height: 320,
        zIndex: 5,
        text: opts.headline,
        role: 'display',
        fontFamily: 'Instrument Serif',
        fontSize: 176,
        fontWeight: 400,
        italic: true,
        color: opts.ink,
        lineHeight: 0.9,
      }),
      createDeckCanvasElement('image', {
        x: 110,
        y: 480,
        width: opts.width - 220,
        height: opts.height - 760,
        zIndex: 3,
        src: opts.artwork,
        alt: opts.label,
        objectFit: 'cover',
        maskShape: isArch ? 'arch' : 'rounded',
        borderRadius: 24,
      }),
      createDeckCanvasElement('text', {
        x: 84,
        y: opts.height - 220,
        width: opts.width - 340,
        height: 110,
        zIndex: 5,
        text: opts.footer,
        role: 'body',
        fontFamily: 'DM Sans',
        fontSize: 28,
        fontWeight: 500,
        color: opts.ink,
        lineHeight: 1.35,
      }),
      createDeckCanvasElement('qr', {
        x: opts.width - 244,
        y: opts.height - 244,
        width: 160,
        height: 160,
        zIndex: 6,
        qrValue: 'https://calque.app/events',
        fill: '#ffffff',
        color: '#181a1f',
        borderRadius: 16,
      }),
    ],
  };

  return {
    id: opts.id,
    label: opts.label,
    category: 'Print',
    description: opts.description,
    accent: opts.accent,
    bg: opts.bg,
    ink: opts.ink,
    headingFont: 'editorial',
    formatId: opts.formatId,
    canvasWidth: opts.width,
    canvasHeight: opts.height,
    tags: ['poster', 'print', 'flyer', 'event'],
    slides: [slide],
  };
}

function buildSocialCollection(opts: {
  id: string;
  label: string;
  description: string;
  bg: string;
  altBg: string;
  ink: string;
  accent: string;
  artwork: string;
  formatId: string;
  width: number;
  height: number;
  slidesSpec: Array<{ kicker: string; title: string; body: string }>;
}): DeckTemplateCollection {
  const slides: DeckSlide[] = opts.slidesSpec.map((s, idx) => ({
    id: `${opts.id}_s${idx + 1}`,
    layout: idx === 0 ? 'title' : 'split',
    surface: opts.ink === '#f8fafc' ? 'ink' : 'paper',
    backgroundColor: idx % 2 === 0 ? opts.bg : opts.altBg,
    backgroundTexture: 'grain',
    transition: 'slide',
    sceneDurationSec: 4,
    kicker: s.kicker,
    title: s.title,
    subtitle: s.body,
    bullets: [],
    metrics: [],
    speakerNotes: `Social slide ${idx + 1} (${opts.width}x${opts.height}).`,
    stepBuildEnabled: false,
    elements: [
      createDeckCanvasElement('shape', {
        x: 72,
        y: 72,
        width: 220,
        height: 44,
        zIndex: 3,
        shapeType: 'pill',
        fill: opts.accent,
        label: s.kicker.toUpperCase(),
        color: '#ffffff',
        fontSize: 15,
        fontFamily: 'DM Sans',
      }),
      createDeckCanvasElement('text', {
        x: 72,
        y: 128,
        width: opts.width - 144,
        height: 30,
        zIndex: 2,
        text: `0${idx + 1} / 0${opts.slidesSpec.length}`,
        role: 'kicker',
        fontFamily: 'DM Sans',
        fontSize: 16,
        fontWeight: 700,
        color: opts.accent,
      }),
      createDeckCanvasElement('text', {
        x: 72,
        y: 174,
        width: opts.width - 144,
        height: 260,
        zIndex: 5,
        text: s.title,
        role: 'display',
        fontFamily: 'Instrument Serif',
        fontSize: 112,
        fontWeight: 400,
        italic: true,
        color: opts.ink,
        lineHeight: 0.96,
      }),
      createDeckCanvasElement('image', {
        x: 72,
        y: 458,
        width: opts.width - 144,
        height: Math.max(280, opts.height - 680),
        zIndex: 4,
        src: opts.artwork,
        alt: s.title,
        objectFit: 'cover',
        maskShape: 'rounded',
        borderRadius: 24,
      }),
      createDeckCanvasElement('text', {
        x: 72,
        y: opts.height - 170,
        width: opts.width - 144,
        height: 100,
        zIndex: 5,
        text: s.body,
        role: 'body',
        fontFamily: 'DM Sans',
        fontSize: 28,
        fontWeight: 500,
        color: opts.ink,
        lineHeight: 1.35,
      }),
    ],
  }));

  return {
    id: opts.id,
    label: opts.label,
    category: 'Social',
    description: opts.description,
    accent: opts.accent,
    bg: opts.bg,
    ink: opts.ink,
    headingFont: 'editorial',
    formatId: opts.formatId,
    canvasWidth: opts.width,
    canvasHeight: opts.height,
    tags: ['social', 'carousel', 'instagram', 'linkedin'],
    slides,
  };
}

function buildVideoReelCollection(opts: {
  id: string;
  label: string;
  description: string;
  bg: string;
  altBg: string;
  ink: string;
  accent: string;
  artworkA: string;
  artworkB: string;
  formatId: string;
  width: number;
  height: number;
}): DeckTemplateCollection {
  const isVertical = opts.height > opts.width;
  const scenes: DeckSlide[] = [
    {
      id: `${opts.id}_s1`,
      layout: 'title',
      surface: 'ink',
      backgroundColor: opts.bg,
      backgroundTexture: 'mesh',
      transition: 'match-move',
      transitionDurationSec: 0.45,
      sceneDurationSec: 4,
      kicker: 'Scene 01 · Hook',
      title: 'Meet the new\nstandard.',
      subtitle: 'Designed for speed & visual clarity',
      bullets: [],
      metrics: [],
      speakerNotes: 'Hook frame — keep headline legible in first 1.5s.',
      stepBuildEnabled: false,
      elements: [
        createDeckCanvasElement('text', {
          x: 80,
          y: isVertical ? 160 : 54,
          width: opts.width - 160,
          height: 36,
          zIndex: 4,
          text: 'SCENE 01  ·  LAUNCH REEL',
          role: 'kicker',
          fontFamily: 'DM Sans',
          fontSize: isVertical ? 24 : 15,
          fontWeight: 700,
          color: opts.accent,
          align: isVertical ? 'center' : 'left',
          animation: { enter: 'fade', emphasis: 'none', exit: 'fade', order: 1, durationMs: 400, delayMs: 0, startSec: 0, endSec: 4 },
        }),
        createDeckCanvasElement('text', {
          x: 80,
          y: isVertical ? 250 : 140,
          width: isVertical ? opts.width - 160 : 580,
          height: 280,
          zIndex: 5,
          text: 'Meet the new\nstandard.',
          role: 'display',
          fontFamily: 'Instrument Serif',
          fontSize: isVertical ? 148 : 96,
          fontWeight: 400,
          italic: true,
          color: opts.ink,
          align: isVertical ? 'center' : 'left',
          lineHeight: 0.94,
          matchMoveKey: 'hero_title',
          animation: { enter: 'rise', emphasis: 'none', exit: 'fade', order: 2, durationMs: 600, delayMs: 0, startSec: 0.1, endSec: 4 },
        }),
        createDeckCanvasElement('image', {
          x: isVertical ? 90 : 700,
          y: isVertical ? 640 : 100,
          width: isVertical ? opts.width - 180 : 500,
          height: isVertical ? 820 : 520,
          zIndex: 3,
          src: opts.artworkA,
          alt: 'Reel scene 1 artwork',
          objectFit: 'cover',
          maskShape: 'rounded',
          borderRadius: 28,
          matchMoveKey: 'hero_media',
          animation: { enter: 'blur-in', emphasis: 'ken-burns', exit: 'fade', order: 3, durationMs: 700, delayMs: 0, startSec: 0.15, endSec: 4 },
        }),
      ],
    },
    {
      id: `${opts.id}_s2`,
      layout: 'split',
      surface: 'ink',
      backgroundColor: opts.altBg,
      backgroundTexture: 'mesh',
      transition: 'match-move',
      transitionDurationSec: 0.45,
      sceneDurationSec: 4,
      kicker: 'Scene 02 · Proof',
      title: '10× faster\nfrom draft to live.',
      subtitle: 'Export MP4, WebM, GIF, or native PPTX',
      bullets: [],
      metrics: [],
      speakerNotes: 'Second beat synced to soundtrack.',
      stepBuildEnabled: false,
      elements: [
        createDeckCanvasElement('text', {
          x: 80,
          y: isVertical ? 160 : 54,
          width: opts.width - 160,
          height: 36,
          zIndex: 4,
          text: 'SCENE 02  ·  WORKFLOW',
          role: 'kicker',
          fontFamily: 'DM Sans',
          fontSize: isVertical ? 24 : 15,
          fontWeight: 700,
          color: opts.accent,
          align: isVertical ? 'center' : 'left',
        }),
        createDeckCanvasElement('text', {
          x: 80,
          y: isVertical ? 240 : 150,
          width: isVertical ? opts.width - 160 : 580,
          height: 260,
          zIndex: 5,
          text: '10× faster\nfrom draft to live.',
          role: 'display',
          fontFamily: 'Instrument Serif',
          fontSize: isVertical ? 136 : 84,
          fontWeight: 400,
          italic: true,
          color: opts.ink,
          align: isVertical ? 'center' : 'left',
          lineHeight: 0.96,
          matchMoveKey: 'hero_title',
          animation: { enter: 'rise', emphasis: 'none', exit: 'fade', order: 1, durationMs: 550, delayMs: 0, startSec: 0.1, endSec: 4 },
        }),
        createDeckCanvasElement('image', {
          x: isVertical ? 110 : 710,
          y: isVertical ? 620 : 110,
          width: isVertical ? opts.width - 220 : 490,
          height: isVertical ? 760 : 500,
          zIndex: 3,
          src: opts.artworkB,
          alt: 'Reel scene 2 artwork',
          objectFit: 'cover',
          maskShape: 'circle',
          matchMoveKey: 'hero_media',
          animation: { enter: 'pop', emphasis: 'float', exit: 'fade', order: 2, durationMs: 650, delayMs: 0, startSec: 0.2, endSec: 4 },
        }),
        createDeckCanvasElement('shape', {
          x: isVertical ? 240 : 80,
          y: isVertical ? 1520 : 510,
          width: isVertical ? opts.width - 480 : 340,
          height: isVertical ? 96 : 64,
          zIndex: 6,
          shapeType: 'pill',
          fill: opts.accent,
          label: 'Try it free →',
          color: '#ffffff',
          fontSize: isVertical ? 32 : 20,
          fontFamily: 'DM Sans',
          animation: { enter: 'pop', emphasis: 'pulse', exit: 'fade', order: 3, durationMs: 500, delayMs: 0, startSec: 0.6, endSec: 4 },
        }),
      ],
    },
  ];

  return {
    id: opts.id,
    label: opts.label,
    category: 'Video',
    description: opts.description,
    accent: opts.accent,
    bg: opts.bg,
    ink: opts.ink,
    headingFont: 'editorial',
    formatId: opts.formatId,
    canvasWidth: opts.width,
    canvasHeight: opts.height,
    tags: ['video', 'reel', 'motion', 'promo'],
    slides: scenes,
  };
}

const EXPANDED_COLLECTIONS: DeckTemplateCollection[] = (() => {
  // 12: Series A Growth Narrative (Startups)
  const t12 = toneFor({
    bg: '#faf8f3',
    altBg: '#fff0bc',
    ink: '#181a1f',
    accent: '#ea5216',
    secondaryAccent: '#181a1f',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Series A',
  });
  const c12: DeckTemplateCollection = {
    id: 'startup-series-a-growth',
    label: 'Series A Growth Narrative',
    category: 'Startups',
    description: 'High-conviction Series A deck with cohort retention curves, NRR metrics, GTM motion comparison, and 18-month expansion plan.',
    accent: t12.accent,
    bg: t12.bg,
    ink: t12.ink,
    headingFont: 'editorial',
    tags: ['startup', 'series a', 'growth', 'vc'],
    slides: [
      buildCoverSlide('startup-series-a-growth_cover', t12, {
        kicker: 'Startups · Series A',
        title: 'Category\nInflection.',
        subtitle: 'Scaling from $2.4M to $10M ARR with 132% net dollar retention and bottom-up enterprise pull.',
        artwork: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
        variant: 'split-panel',
        metaChips: ['$12M Series A', '$2.4M ARR', '132% NRR'],
      }),
      buildMetricsSlide('startup-series-a-growth_s1', t12, '02', {
        kicker: 'Scale Proof',
        section: 'Traction',
        title: 'Efficient growth at 3.1× YoY velocity.',
        metrics: [
          { label: 'ARR Run-Rate', value: '$2.4M', delta: '+210% YoY' },
          { label: 'Net Retention', value: '132%', delta: 'Enterprise cohorts' },
          { label: 'Magic Number', value: '1.35', delta: 'Capital efficient' },
        ],
      }),
      buildChartSlide('startup-series-a-growth_s2', t12, '03', {
        kicker: 'Cohort Retention',
        section: 'Retention',
        title: 'Revenue expansion by annual cohort ($k).',
        chart: {
          chartType: 'area',
          unit: '$k',
          seriesNames: ['2025 Cohort', '2026 Cohort'],
          rows: [
            { label: 'M1', values: [80, 140] },
            { label: 'M4', values: [110, 210] },
            { label: 'M8', values: [148, 295] },
            { label: 'M12', values: [195, 390] },
          ],
        },
        takeawayTitle: 'Seat Expansion',
        takeawayBody: 'Teams double active seats within 6 months as decks and roadmaps become shared weekly rituals.',
        statCallout: { value: '132%', label: '12-Month Net Retention' },
      }),
      buildTimelineSlide('startup-series-a-growth_s3', t12, '04', {
        kicker: 'Use of Proceeds',
        section: 'Plan',
        title: '18-month path to $10M ARR.',
        milestones: [
          { phase: 'H1 · Core', headline: 'AI Layout Studio', detail: 'Launch automated deck generation & brand-locked teams.' },
          { phase: 'H1 · Sales', headline: 'Mid-Market Pod', detail: 'Hire 4 AEs converting bottom-up multi-team champions.' },
          { phase: 'H2 · Global', headline: 'EU Residency', detail: 'Deploy Frankfurt cluster + SOC2 / ISO-27001 certification.' },
          { phase: 'H2 · Target', headline: '$10M ARR', detail: '220+ enterprise accounts at $45K average contract.' },
        ],
      }),
      buildClosingSlide('startup-series-a-growth_s4', t12, '05', {
        kicker: 'Series A Partner',
        title: 'Let’s scale the\nvisual OS.',
        subtitle: 'Data room, cohort SQL extracts, and customer reference calls available immediately.',
        ctaLabel: 'Open investor appendix →',
        artwork: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
      }),
    ],
  };

  // 13: Executive Diagnostic Playbook (Consulting)
  const t13 = toneFor({
    bg: '#f8fafc',
    altBg: '#e0f2fe',
    ink: '#0f172a',
    accent: '#0284c7',
    secondaryAccent: '#0f766e',
    headingFont: 'geometric',
    texture: 'grid',
    brandLabel: 'Advisory',
  });
  const c13: DeckTemplateCollection = {
    id: 'consulting-executive-diagnostic',
    label: 'Executive Diagnostic Playbook',
    category: 'Consulting',
    description: 'Structured management consulting deck with market sizing waterfall, initiative prioritization table, and operating model.',
    accent: t13.accent,
    bg: t13.bg,
    ink: t13.ink,
    headingFont: 'geometric',
    tags: ['consulting', 'advisory', 'waterfall', 'operating model'],
    slides: [
      buildCoverSlide('consulting-executive-diagnostic_cover', t13, {
        kicker: 'Consulting · Value Creation',
        title: 'Commercial\nGrowth Diagnostic',
        subtitle: 'Pricing architecture, margin waterfall, and prioritized commercial levers across EMEA & North America.',
        artwork: DECK_EDITORIAL_ARTWORKS.slateIsometric,
        variant: 'split-panel',
        metaChips: ['+$18M EBITDA', '6 Levers', 'Phase II'],
      }),
      buildChartSlide('consulting-executive-diagnostic_s1', t13, '02', {
        kicker: 'EBITDA Bridge',
        section: 'Value Bridge',
        title: 'Path to +$18.4M annualized margin lift ($M).',
        chart: {
          chartType: 'waterfall',
          unit: '$M',
          seriesNames: ['Impact'],
          rows: [
            { label: 'Baseline', values: [42.0] },
            { label: 'Pricing', values: [7.2] },
            { label: 'Churn Cut', values: [5.4] },
            { label: 'Ops Auto', values: [5.8] },
          ],
        },
        takeawayTitle: 'Highest Leverage',
        takeawayBody: 'Packaging & discount governance delivers 39% of total EBITDA uplift inside 120 days.',
        statCallout: { value: '+$18.4M', label: 'Identified Annual Uplift' },
      }),
      buildTableSlide('consulting-executive-diagnostic_s2', t13, '03', {
        kicker: 'Initiative Matrix',
        section: 'Prioritization',
        title: 'Ranked commercial initiatives by effort & impact.',
        headers: ['Initiative', 'EBITDA Impact', 'Time to Value', 'Confidence'],
        rows: [
          ['Discount floor governance', '+$4.8M', '45 days', 'High'],
          ['Enterprise tier repackaging', '+$5.6M', '90 days', 'High'],
          ['Automated renewal playbooks', '+$4.2M', '120 days', 'Medium'],
          ['Partner channel incentives', '+$3.8M', '150 days', 'Medium'],
        ],
      }),
      buildClosingSlide('consulting-executive-diagnostic_s3', t13, '04', {
        kicker: 'Steering Sign-Off',
        title: 'Approve Wave-1\nworkstreams.',
        subtitle: 'Pricing council and renewal taskforce ready to mobilize next Monday.',
        ctaLabel: 'Review charter →',
        artwork: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
      }),
    ],
  };

  // 14: Annual Operating Plan (Business / Board)
  const t14 = toneFor({
    bg: '#ffffff',
    altBg: '#f1f5f9',
    ink: '#0f172a',
    accent: '#334155',
    secondaryAccent: '#3b4be0',
    headingFont: 'geometric',
    texture: 'dots',
    brandLabel: 'AOP FY27',
  });
  const c14: DeckTemplateCollection = {
    id: 'business-annual-operating-plan',
    label: 'Annual Operating Plan (AOP)',
    category: 'Business',
    description: 'Board & leadership annual plan aligning headcount, revenue targets, OKRs, and quarterly capital milestones.',
    accent: t14.accent,
    bg: t14.bg,
    ink: t14.ink,
    headingFont: 'geometric',
    tags: ['board', 'aop', 'okr', 'planning'],
    slides: [
      buildCoverSlide('business-annual-operating-plan_cover', t14, {
        kicker: 'Business · FY2027 Plan',
        title: 'FY2027 Annual\nOperating Plan',
        subtitle: 'Company-wide OKRs, department headcount envelope, and quarterly revenue execution plan.',
        artwork: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
        variant: 'full-band',
        metaChips: ['FY2027', '4 Pillars', 'Board Approved'],
      }),
      buildMetricsSlide('business-annual-operating-plan_s1', t14, '02', {
        kicker: 'North Star Targets',
        section: 'OKRs',
        title: 'FY2027 headline company commitments.',
        metrics: [
          { label: 'Ending ARR', value: '$56M', delta: '+31% YoY plan' },
          { label: 'Rule of 40', value: '45%', delta: 'Balanced growth' },
          { label: 'Team Size', value: '148', delta: '+16 strategic hires' },
        ],
      }),
      buildTableSlide('business-annual-operating-plan_s2', t14, '03', {
        kicker: 'Resource Plan',
        section: 'Budget',
        title: 'Department headcount & budget allocation.',
        headers: ['Function', 'Current HC', 'FY27 Additions', 'Primary Mandate'],
        rows: [
          ['Engineering & AI', '54', '+8', 'Real-time sync & export fidelity'],
          ['Product & Design', '18', '+2', 'Template marketplace & Brand Kits'],
          ['Go-To-Market', '42', '+5', 'Enterprise & EMEA expansion'],
          ['G&A & Security', '18', '+1', 'SOC2 / ISO compliance automation'],
        ],
      }),
      buildClosingSlide('business-annual-operating-plan_s3', t14, '04', {
        kicker: 'Alignment',
        title: 'Quarterly reviews\nevery 90 days.',
        subtitle: 'Live OKR progress tracked continuously inside linked Plan & Deck boards.',
        ctaLabel: 'Open Q1 OKRs →',
        artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
      }),
    ],
  };

  // 15: Mutual Action Plan & ROI Case (Sales)
  const t15 = toneFor({
    bg: '#ffffff',
    altBg: '#eef2ff',
    ink: '#141824',
    accent: '#4f46e5',
    secondaryAccent: '#10b981',
    headingFont: 'geometric',
    texture: 'grain',
    brandLabel: 'Mutual Plan',
  });
  const c15: DeckTemplateCollection = {
    id: 'sales-mutual-action-plan',
    label: 'Mutual Action Plan & ROI',
    category: 'Sales',
    description: 'Deal-closing sales room template with buyer success criteria, security checklist table, and joint go-live timeline.',
    accent: t15.accent,
    bg: t15.bg,
    ink: t15.ink,
    headingFont: 'geometric',
    tags: ['sales', 'mutual action plan', 'deal room', 'b2b'],
    slides: [
      buildCoverSlide('sales-mutual-action-plan_cover', t15, {
        kicker: 'Sales · Joint Evaluation',
        title: 'Mutual Action\nPlan & ROI.',
        subtitle: 'Shared evaluation milestones, security review tracker, and target go-live schedule.',
        artwork: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
        variant: 'split-panel',
        metaChips: ['Target Go-Live: Mar 1', '4.8× ROI', 'Security Cleared'],
      }),
      buildTableSlide('sales-mutual-action-plan_s1', t15, '02', {
        kicker: 'Evaluation Tracker',
        section: 'Milestones',
        title: 'Joint path to production rollout.',
        headers: ['Milestone', 'Buyer Lead', 'Vendor Lead', 'Target Date'],
        rows: [
          ['Technical sandbox & SSO test', 'IT Security', 'Solutions Eng', 'Feb 05 · Done'],
          ['Brand Kit & PPTX import check', 'Design Ops', 'Customer Success', 'Feb 12 · Active'],
          ['MSA & DPA redline review', 'Legal Counsel', 'Deal Desk', 'Feb 19 · Scheduled'],
          ['Workspace launch & training', 'VP Product', 'CSM Team', 'Mar 01 · Target'],
        ],
      }),
      buildMetricsSlide('sales-mutual-action-plan_s2', t15, '03', {
        kicker: 'Validated Business Case',
        section: 'ROI',
        title: 'Pilot outcomes measured across 25 users.',
        metrics: [
          { label: 'Deck Prep Time', value: '-58%', delta: '3.8 hrs saved/week' },
          { label: 'Approval Cycle', value: '1.4 days', delta: 'Down from 5 days' },
          { label: 'Pilot CSAT', value: '96%', delta: '24/25 active daily' },
        ],
      }),
      buildClosingSlide('sales-mutual-action-plan_s3', t15, '04', {
        kicker: 'Ready for Sign-Off',
        title: 'Next checkpoint:\nLegal review.',
        subtitle: 'All security questionnaires and SOC2 artifacts are attached in the Review Room.',
        ctaLabel: 'Review security pack →',
        artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
      }),
    ],
  };

  // 16: SaaS Unit Economics & Cohort Deck (Finance)
  const t16 = toneFor({
    bg: '#f8fafc',
    altBg: '#dbeafe',
    ink: '#0f172a',
    accent: '#0369a1',
    secondaryAccent: '#15803d',
    headingFont: 'mono',
    texture: 'grid',
    brandLabel: 'Unit Econ',
  });
  const c16: DeckTemplateCollection = {
    id: 'finance-saas-unit-economics',
    label: 'SaaS Unit Economics',
    category: 'Finance',
    description: 'FP&A deep-dive into gross margin, CAC payback, logo vs dollar retention, and ARR bridge charts.',
    accent: t16.accent,
    bg: t16.bg,
    ink: t16.ink,
    headingFont: 'mono',
    tags: ['finance', 'saas', 'unit economics', 'fpa'],
    slides: [
      buildCoverSlide('finance-saas-unit-economics_cover', t16, {
        kicker: 'Finance · FP&A Deep Dive',
        title: 'SaaS Unit\nEconomics.',
        subtitle: 'CAC payback, contribution margin by segment, cohort retention curves, and ARR waterfall.',
        artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
        variant: 'split-panel',
        metaChips: ['82% GM', '4.2 mo Payback', '5.8× LTV/CAC'],
      }),
      buildChartSlide('finance-saas-unit-economics_s1', t16, '02', {
        kicker: 'ARR Movement',
        section: 'Waterfall',
        title: 'Quarterly net-new ARR bridge ($k).',
        chart: {
          chartType: 'waterfall',
          unit: '$k',
          seriesNames: ['ARR Bridge'],
          rows: [
            { label: 'Start', values: [1820] },
            { label: 'New Logo', values: [410] },
            { label: 'Expansion', values: [290] },
            { label: 'Churn', values: [-120] },
          ],
        },
        takeawayTitle: 'Net Expansion',
        takeawayBody: 'Expansion ARR outpaced gross churn 2.4×, keeping net retention comfortably above 120%.',
        statCallout: { value: '$2.40M', label: 'Ending Q4 ARR' },
      }),
      buildTableSlide('finance-saas-unit-economics_s2', t16, '03', {
        kicker: 'Segment Breakdown',
        section: 'Segments',
        title: 'Economics by customer tier.',
        headers: ['Tier', 'ACV', 'Gross Margin', 'CAC Payback'],
        rows: [
          ['Self-Serve Pro', '$480', '88%', '1.8 mo'],
          ['Team Growth', '$6,400', '83%', '3.9 mo'],
          ['Enterprise', '$46,000', '79%', '6.2 mo'],
        ],
      }),
      buildClosingSlide('finance-saas-unit-economics_s3', t16, '04', {
        kicker: 'FP&A Appendix',
        title: 'Live model linked\nto Plan tables.',
        subtitle: 'Update driver assumptions in Calque Plan to refresh every chart in one click.',
        ctaLabel: 'Inspect model →',
        artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
      }),
    ],
  };

  // 17: Interactive Workshop & Syllabus (Education)
  const t17 = toneFor({
    bg: '#fffbeb',
    altBg: '#fef3c7',
    ink: '#1c1917',
    accent: '#d97706',
    secondaryAccent: '#0d9488',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Workshop',
  });
  const c17: DeckTemplateCollection = {
    id: 'education-interactive-workshop',
    label: 'Interactive Workshop & Syllabus',
    category: 'Education',
    description: 'Hands-on classroom and studio workshop deck with learning objectives, timed agenda table, and reflection prompts.',
    accent: t17.accent,
    bg: t17.bg,
    ink: t17.ink,
    headingFont: 'editorial',
    tags: ['education', 'workshop', 'syllabus', 'training'],
    slides: [
      buildCoverSlide('education-interactive-workshop_cover', t17, {
        kicker: 'Education · Studio Lab',
        title: 'Visual Systems\nWorkshop.',
        subtitle: 'A 90-minute interactive session on hierarchy, typography pairing, and storytelling with data.',
        artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
        variant: 'arch-showcase',
        metaChips: ['90 Minutes', '3 Exercises', 'Live Critiques'],
      }),
      buildTableSlide('education-interactive-workshop_s1', t17, '02', {
        kicker: 'Session Agenda',
        section: 'Schedule',
        title: '90-minute workshop run of show.',
        headers: ['Block', 'Duration', 'Activity', 'Outcome'],
        rows: [
          ['01 · Warmup', '15 min', 'Hierarchy teardown', 'Spot 3 layout anti-patterns'],
          ['02 · Pairing', '25 min', 'Serif + Sans sprint', 'Build 1 art-directed cover'],
          ['03 · Data Story', '30 min', 'Chart + single insight', 'Distill noisy table to 1 KPI'],
          ['04 · Shareout', '20 min', 'Live Review Room votes', 'Peer feedback & takeaways'],
        ],
      }),
      buildSplitBulletsSlide('education-interactive-workshop_s2', t17, '03', {
        kicker: 'Lab Rules',
        section: 'Guidelines',
        title: 'Four habits for calm, persuasive slides.',
        bullets: [
          'Start with the takeaway in the headline — never label a chart just "Results".',
          'Leave 30% open canvas breathing room around focal cards and visuals.',
          'Limit every slide to one primary color accent and two font sizes.',
          'End every section with a concrete question or decision prompt.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
      }),
      buildClosingSlide('education-interactive-workshop_s3', t17, '04', {
        kicker: 'Homework & Resources',
        title: 'Remix the lab\ntemplate pack.',
        subtitle: 'Duplicate this workspace and submit your 3-slide makeover before Friday.',
        ctaLabel: 'Open lab brief →',
        artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
      }),
    ],
  };

  // 18: Product Summit Mainstage (Events / Keynote)
  const t18 = toneFor({
    bg: '#14111d',
    altBg: '#271934',
    ink: '#f8fafc',
    accent: '#f59e0b',
    secondaryAccent: '#f43f5e',
    headingFont: 'editorial',
    texture: 'mesh',
    brandLabel: 'Summit 27',
  });
  const c18: DeckTemplateCollection = {
    id: 'events-product-summit-keynote',
    label: 'Product Summit Mainstage',
    category: 'Events',
    description: 'Cinematic keynote deck for product announcements, big release numbers, live feature reveals, and stage roadmap.',
    accent: t18.accent,
    bg: t18.bg,
    ink: t18.ink,
    headingFont: 'editorial',
    tags: ['keynote', 'summit', 'announcement', 'stage'],
    slides: [
      buildCoverSlide('events-product-summit-keynote_cover', t18, {
        kicker: 'Events · Product Summit',
        title: 'Calque 3.0\nMainstage.',
        subtitle: 'Introducing real-time multiplayer decks, Match & Move choreography, and native PPTX intelligence.',
        artwork: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
        variant: 'dark-stage',
        metaChips: ['Spring Release', '14 Features', 'Live Now'],
      }),
      buildMetricsSlide('events-product-summit-keynote_s1', t18, '02', {
        kicker: 'Community Milestone',
        section: 'Scale',
        title: 'Built with our creative community.',
        metrics: [
          { label: 'Decks Created', value: '1.8M', delta: 'This year alone' },
          { label: 'Live Rooms', value: '420K', delta: 'Interactive reviews' },
          { label: 'Export Fidelity', value: '60 fps', delta: 'WebM, GIF & PPTX' },
        ],
      }),
      buildTimelineSlide('events-product-summit-keynote_s2', t18, '03', {
        kicker: 'Today’s Releases',
        section: 'Releases',
        title: 'Four marquee launches shipping today.',
        milestones: [
          { phase: '01 · Design', headline: 'AI Magic Variants', detail: 'Generate 3 distinct editorial layouts from any draft slide.' },
          { phase: '02 · Motion', headline: 'Match & Move', detail: 'Automatic hero morph transitions and curved motion paths.' },
          { phase: '03 · Audio', headline: 'Beat Sync Cuts', detail: 'Snap slide cuts cleanly to detected soundtrack transients.' },
          { phase: '04 · Teams', headline: 'CRDT Co-Editing', detail: 'Live cursors, @mentions, and permissioned approval rooms.' },
        ],
      }),
      buildClosingSlide('events-product-summit-keynote_s3', t18, '04', {
        kicker: 'Available Today',
        title: 'Open your workspace\nand try 3.0 now.',
        subtitle: 'Every collection in the gallery has been upgraded with art-directed layouts.',
        ctaLabel: 'Explore templates →',
        artwork: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
      }),
    ],
  };

  // 19: Design Studio Portfolio (Creative)
  const t19 = toneFor({
    bg: '#faf3eb',
    altBg: '#f2e4d5',
    ink: '#261812',
    accent: '#c2410c',
    secondaryAccent: '#d97706',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Atelier',
  });
  const c19: DeckTemplateCollection = {
    id: 'creative-design-portfolio',
    label: 'Design Studio Portfolio',
    category: 'Creative',
    description: 'Editorial portfolio & agency credentials deck featuring case-study arches, client outcome KPIs, and capability matrix.',
    accent: t19.accent,
    bg: t19.bg,
    ink: t19.ink,
    headingFont: 'editorial',
    tags: ['portfolio', 'creative', 'agency', 'case study'],
    slides: [
      buildCoverSlide('creative-design-portfolio_cover', t19, {
        kicker: 'Creative · Studio Portfolio',
        title: 'Atelier\nSelected Works.',
        subtitle: 'Brand systems, digital products, and exhibition graphics crafted for ambitious teams.',
        artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
        variant: 'arch-showcase',
        metaChips: ['2024–2026', '18 Launches', 'San Francisco'],
      }),
      buildSplitBulletsSlide('creative-design-portfolio_s1', t19, '02', {
        kicker: 'Case Study 01 · Flora',
        section: 'Case Studies',
        title: 'Botanical exhibition identity & digital guide.',
        bullets: [
          'Commissioned full visual system spanning A3 print posters and mobile audio guide.',
          'Paired Instrument Serif display headlines with botanical macro photography.',
          'Delivered modular social carousels that lifted opening-week RSVPs by 64%.',
          'Built reusable Review Room templates for curatorial approvals.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.studioPortrait,
        mask: 'arch',
      }),
      buildMetricsSlide('creative-design-portfolio_s2', t19, '03', {
        kicker: 'Client Outcomes',
        section: 'Impact',
        title: 'Design craft measured in business lift.',
        metrics: [
          { label: 'Conversion Lift', value: '+44%', delta: 'Post-rebrand median' },
          { label: 'Design Velocity', value: '3.2×', delta: 'Tokenized systems' },
          { label: 'Client Retention', value: '92%', delta: 'Multi-year retainers' },
        ],
      }),
      buildClosingSlide('creative-design-portfolio_s3', t19, '04', {
        kicker: 'New Commissions',
        title: 'Let’s craft your\nnext chapter.',
        subtitle: 'Booking Q2 & Q3 brand identity and flagship product engagements.',
        ctaLabel: 'Book discovery call →',
        artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
      }),
    ],
  };

  // 20: Architecture & Lookbook Folio (Creative / Editorial)
  const t20 = toneFor({
    bg: '#f4f7f0',
    altBg: '#e4ecde',
    ink: '#172219',
    accent: '#15803d',
    secondaryAccent: '#b45309',
    headingFont: 'editorial',
    texture: 'grain',
    brandLabel: 'Lookbook',
  });
  const c20: DeckTemplateCollection = {
    id: 'editorial-architecture-lookbook',
    label: 'Architecture & Lookbook Folio',
    category: 'Editorial',
    description: 'Minimalist spatial lookbook for architectural proposals, material palettes, and curated visual spreads.',
    accent: t20.accent,
    bg: t20.bg,
    ink: t20.ink,
    headingFont: 'editorial',
    tags: ['editorial', 'portfolio', 'architecture', 'lookbook'],
    slides: [
      buildCoverSlide('editorial-architecture-lookbook_cover', t20, {
        kicker: 'Editorial · Spatial Folio',
        title: 'Timber, Light\n& Courtyard.',
        subtitle: 'Concept study for the North Pavilion — daylight geometry, timber structure, and seasonal planting.',
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
        variant: 'split-panel',
        metaChips: ['North Pavilion', 'LEED Gold', 'Spring 2027'],
      }),
      buildSplitBulletsSlide('editorial-architecture-lookbook_s1', t20, '02', {
        kicker: 'Material Palette',
        section: 'Materials',
        title: 'Honest natural finishes aged for longevity.',
        bullets: [
          'Cross-laminated Douglas fir beams expose warm acoustic rhythm overhead.',
          'Honed limestone plinths anchor gallery seating and passive thermal mass.',
          'Brushed bronze hardware weathers gracefully in coastal daylight.',
          'Permeable gravel courtyards capture 100% of seasonal rainwater runoff.',
        ],
        artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
      }),
      buildTableSlide('editorial-architecture-lookbook_s2', t20, '03', {
        kicker: 'Program Schedule',
        section: 'Specs',
        title: 'Spatial allocation & daylight targets.',
        headers: ['Zone', 'Area (m²)', 'Primary Finish', 'Daylight Factor'],
        rows: [
          ['Main Conservatory', '640 m²', 'Douglas Fir & Glass', '5.8%'],
          ['Print & Archive Room', '210 m²', 'Limestone & Oak', '1.4% (UV-filtered)'],
          ['Public Atrium', '380 m²', 'Terrazzo & Bronze', '4.2%'],
        ],
      }),
      buildClosingSlide('editorial-architecture-lookbook_s3', t20, '04', {
        kicker: 'Phase II Review',
        title: 'Schematic sign-off\nready.',
        subtitle: 'Full CAD elevations linked in Architect studio.',
        ctaLabel: 'Open linked CAD board →',
        artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
      }),
    ],
  };

  // 21: AI Platform Technical Deep Dive (Technology)
  const t21 = toneFor({
    bg: '#090b10',
    altBg: '#151926',
    ink: '#f8fafc',
    accent: '#22d3ee',
    secondaryAccent: '#818cf8',
    headingFont: 'mono',
    texture: 'grid',
    brandLabel: 'AI Core',
  });
  const c21: DeckTemplateCollection = {
    id: 'technology-ai-platform-deepdive',
    label: 'AI Platform Technical Deep Dive',
    category: 'Technology',
    description: 'Technical AI systems deck covering model routing, eval benchmarks, latency telemetry, and safety guardrails.',
    accent: t21.accent,
    bg: t21.bg,
    ink: t21.ink,
    headingFont: 'mono',
    tags: ['ai', 'technology', 'ml', 'evals'],
    slides: [
      buildCoverSlide('technology-ai-platform-deepdive_cover', t21, {
        kicker: 'Technology · AI Systems',
        title: 'Multi-Model\nRouting Core.',
        subtitle: 'Deterministic schema validation, latency-aware model fallback, and local-first privacy guardrails.',
        artwork: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
        variant: 'dark-stage',
        metaChips: ['<450ms TTFT', '99.4% JSON Pass', 'Zero PII'],
      }),
      buildChartSlide('technology-ai-platform-deepdive_s1', t21, '02', {
        kicker: 'Eval Benchmarks',
        section: 'Benchmarks',
        title: 'Structured JSON accuracy across task tiers (%).',
        chart: {
          chartType: 'radar',
          unit: '%',
          seriesNames: ['Calque Router', 'Single Model'],
          rows: [
            { label: 'Layout', values: [96, 82] },
            { label: 'Charts', values: [98, 86] },
            { label: 'Rewrite', values: [94, 89] },
            { label: 'Critic', values: [95, 79] },
          ],
        },
        takeawayTitle: 'Task Routing',
        takeawayBody: 'Routing fast copy edits to flash tiers and multi-slide synthesis to reasoning tiers lifts both speed and accuracy.',
        statCallout: { value: '96.5%', label: 'Composite Eval Score' },
      }),
      buildMetricsSlide('technology-ai-platform-deepdive_s2', t21, '03', {
        kicker: 'Runtime Telemetry',
        section: 'Telemetry',
        title: 'Production inference efficiency.',
        metrics: [
          { label: 'Median TTFT', value: '380ms', delta: 'Streaming enabled' },
          { label: 'Fallback Rate', value: '0.4%', delta: 'Automatic retry' },
          { label: 'Token Cost', value: '-44%', delta: 'Via prompt caching' },
        ],
      }),
      buildClosingSlide('technology-ai-platform-deepdive_s3', t21, '04', {
        kicker: 'Safety & Governance',
        title: 'Offline fallback\nalways ready.',
        subtitle: 'Every AI assist action degrades gracefully to deterministic local engines.',
        ctaLabel: 'Review safety specs →',
        artwork: DECK_EDITORIAL_ARTWORKS.midnightAurora,
      }),
    ],
  };

  // 22 & 23: Poster / Print Collections
  const c22 = buildPosterCollection({
    id: 'print-exhibition-poster',
    label: 'Exhibition A3 Poster',
    description: 'Print-ready 1080×1528 A3 exhibition poster with arch artwork centerpiece and event QR code.',
    bg: '#FAF5E8',
    ink: '#1D1915',
    accent: '#EA5216',
    kicker: 'North Conservatory · May 14–Aug 30',
    headline: 'Wild\nColor.',
    footer: 'Opening night preview\nThursday 6:00 PM · Free entry',
    artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
    formatId: 'poster-a3',
    width: 1080,
    height: 1528,
  });

  const c23 = buildPosterCollection({
    id: 'print-summit-flyer',
    label: 'Design Summit Flyer',
    description: 'Bold 3:4 portrait event flyer with stage prism artwork, speaker schedule details, and ticket QR.',
    bg: '#0E1118',
    ink: '#f8fafc',
    accent: '#818cf8',
    kicker: 'Annual Product & Design Summit · Oct 18',
    headline: 'Shape\nNext.',
    footer: 'Mainstage Keynotes & Live Workshops\nPier 27 · San Francisco',
    artwork: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    formatId: 'flyer-portrait',
    width: 1080,
    height: 1400,
  });

  // 24 & 25: Social Collections (4:5 Carousel + 1:1 Square)
  const c24 = buildSocialCollection({
    id: 'social-carousel-insights',
    label: 'Editorial Carousel (4:5)',
    description: '4-slide 1080×1350 LinkedIn & Instagram carousel built for swipeable product storytelling.',
    bg: '#EEF2FF',
    altBg: '#FFFFFF',
    ink: '#141824',
    accent: '#3B4BE0',
    artwork: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
    formatId: 'carousel-4x5',
    width: 1080,
    height: 1350,
    slidesSpec: [
      { kicker: 'Swipe · 01', title: '5 rules for\ncalm decks.', body: 'How top product teams cut deck prep time in half.' },
      { kicker: 'Rule · 02', title: 'One bold\ninsight.', body: 'Lead every chart slide with the decision, not the axis label.' },
      { kicker: 'Rule · 03', title: 'Respect\nwhitespace.', body: 'Leave 30% open canvas so key numbers breathe.' },
      { kicker: 'Save · 04', title: 'Remix this\ntemplate.', body: 'Try Calque Deck free — link in bio.' },
    ],
  });

  const c25 = buildSocialCollection({
    id: 'social-launch-square',
    label: 'Launch Post (1:1 Square)',
    description: '3-slide 1080×1080 square social kit for product announcements and release highlights.',
    bg: '#FFF0BC',
    altBg: '#FAF7F0',
    ink: '#181A1F',
    accent: '#EA5216',
    artwork: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
    formatId: 'instagram-post',
    width: 1080,
    height: 1080,
    slidesSpec: [
      { kicker: 'Now Live', title: 'Design at\nspeed.', body: 'Art-directed templates + Match & Move transitions.' },
      { kicker: 'New in 3.0', title: 'Native\nPPTX & GIF.', body: 'Editable charts and crisp 60fps loops in one click.' },
      { kicker: 'Try Today', title: 'Open in\nCalque.', body: 'Free for teams up to 5 · calque.app' },
    ],
  });

  // 26 & 27: Video Collections (9:16 Reel + 16:9 Product Bumper)
  const c26 = buildVideoReelCollection({
    id: 'video-kinetic-reel-9x16',
    label: 'Kinetic Promo Reel (9:16)',
    description: 'Vertical 1080×1920 motion reel with Match & Move transitions, Ken Burns artwork, and beat-ready scene timing.',
    bg: '#0B0E19',
    altBg: '#1E1B4B',
    ink: '#f8fafc',
    accent: '#F43F5E',
    artworkA: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    artworkB: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    formatId: 'story-reel',
    width: 1080,
    height: 1920,
  });

  const c27 = buildVideoReelCollection({
    id: 'video-product-bumper-16x9',
    label: 'Product Launch Bumper (16:9)',
    description: 'Widescreen 1280×720 animated video intro & feature bumper ready for WebM or GIF export.',
    bg: '#0F172A',
    altBg: '#164E63',
    ink: '#f8fafc',
    accent: '#22D3EE',
    artworkA: DECK_EDITORIAL_ARTWORKS.midnightAurora,
    artworkB: DECK_EDITORIAL_ARTWORKS.productDevices,
    formatId: 'youtube-thumb',
    width: 1280,
    height: 720,
  });

  const extraSpecs: Array<{
    id: string;
    label: string;
    category: DeckTemplateCategory;
    description: string;
    bg: string;
    altBg: string;
    ink: string;
    accent: string;
    secondary: string;
    headingFont: 'geometric' | 'editorial' | 'mono';
    brandLabel: string;
    artwork: string;
    kicker: string;
    title: string;
    subtitle: string;
    variant: 'split-panel' | 'full-band' | 'arch-showcase' | 'dark-stage';
    isDark?: boolean;
    metrics: Array<[string, string]>;
  }> = [
    {
      id: 'healthcare-clinical-brief', label: 'Clinical Outcomes Brief', category: 'Business',
      description: 'Clean calm briefing for hospital operations, patient satisfaction, and care quality programs.',
      bg: '#F4FBF8', altBg: '#FFFFFF', ink: '#0F2920', accent: '#0F766E', secondary: '#0284C7',
      headingFont: 'geometric', brandLabel: 'CareOps', artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
      kicker: 'Healthcare · Outcomes', title: 'Better care,\nmeasurable speed.', subtitle: 'Reducing discharge delays and improving readmission tracking across 14 regional clinics.',
      variant: 'split-panel', metrics: [['-31%', 'Wait time'], ['94.2%', 'CSAT'], ['14', 'Clinics']],
    },
    {
      id: 'nonprofit-impact-report', label: 'Annual Impact Report', category: 'Editorial',
      description: 'Warm editorial storytelling deck for foundations, donor updates, and community grant proposals.',
      bg: '#FBF7F0', altBg: '#F3ECE0', ink: '#1E1A16', accent: '#C2410C', secondary: '#15803D',
      headingFont: 'editorial', brandLabel: 'Common Good', artwork: DECK_EDITORIAL_ARTWORKS.botanicalSage,
      kicker: 'Foundation · 2026 Report', title: 'Roots built\nfor the long run.', subtitle: 'Verified grant distribution, regional reach, and stories from 120 partner classrooms.',
      variant: 'arch-showcase', metrics: [['$8.4M', 'Granted'], ['42k', 'Learners'], ['98%', 'Direct aid']],
    },
    {
      id: 'legal-policy-briefing', label: 'Regulatory & Policy Brief', category: 'Consulting',
      description: 'High-trust structured deck for legal reviews, compliance readiness, and governance committees.',
      bg: '#F5F7FA', altBg: '#FFFFFF', ink: '#0F172A', accent: '#1E3A8A', secondary: '#475569',
      headingFont: 'geometric', brandLabel: 'Counsel', artwork: DECK_EDITORIAL_ARTWORKS.slateIsometric,
      kicker: 'Compliance · Brief', title: 'Readiness &\nrisk posture.', subtitle: 'Clear mapping of regulatory deadlines, ownership boundaries, and mitigation milestones.',
      variant: 'split-panel', metrics: [['100%', 'Audited'], ['0', 'Critical gaps'], ['Q3', 'Sign-off']],
    },
    {
      id: 'real-estate-offering', label: 'Property Offering Memo', category: 'Finance',
      description: 'Architectural investment memorandum with location metrics, yield tables, and tenant profile.',
      bg: '#F8F6F2', altBg: '#FFFFFF', ink: '#1F1B18', accent: '#9A3412', secondary: '#0F766E',
      headingFont: 'editorial', brandLabel: 'Meridian', artwork: DECK_EDITORIAL_ARTWORKS.terracottaArch,
      kicker: 'Commercial · Memo', title: 'Harborview\nCommons.', subtitle: 'Class-A mixed-use waterfront asset with 96% occupancy and long-term anchor leases.',
      variant: 'arch-showcase', metrics: [['6.8%', 'Cap rate'], ['96%', 'Occupied'], ['142k', 'Sq ft']],
    },
    {
      id: 'ecommerce-brand-drop', label: 'Seasonal Drop Lookbook', category: 'Marketing',
      description: 'High-contrast retail campaign presentation for product merchandising and creator launch kits.',
      bg: '#FFF6F8', altBg: '#FFFFFF', ink: '#1F1620', accent: '#BE185D', secondary: '#F59E0B',
      headingFont: 'editorial', brandLabel: 'Atelier', artwork: DECK_EDITORIAL_ARTWORKS.studioPortrait,
      kicker: 'Autumn Campaign', title: 'Soft forms,\nbold color.', subtitle: 'Hero SKU lineup, channel roll-out calendar, and projected conversion benchmarks.',
      variant: 'full-band', metrics: [['3.4×', 'ROAS target'], ['48', 'Creators'], ['24%', 'Repeat rate']],
    },
    {
      id: 'podcast-media-kit', label: 'Show & Media Sponsor Kit', category: 'Creative',
      description: 'Bold dark audio showcase for podcast sponsors, audience demographics, and episode packages.',
      bg: '#0E1220', altBg: '#171C30', ink: '#F8FAFC', accent: '#38BDF8', secondary: '#A855F7',
      headingFont: 'geometric', brandLabel: 'Signal FM', artwork: DECK_EDITORIAL_ARTWORKS.audioWaveform,
      kicker: 'Media Kit · Season 4', title: 'Reach builders\nwho listen.', subtitle: 'Weekly deep dives with engineering leaders, founders, and product designers worldwide.',
      variant: 'dark-stage', isDark: true, metrics: [['185k', 'Listeners/mo'], ['78%', 'Completion'], ['42%', 'VP / Founder']],
    },
    {
      id: 'architecture-studio-pitch', label: 'Studio Concept Proposal', category: 'Creative',
      description: 'Minimalist spatial-design pitch built for architectural studios, interiors, and urban planners.',
      bg: '#F8FAFC', altBg: '#EEF2F6', ink: '#0F172A', accent: '#0284C7', secondary: '#0F766E',
      headingFont: 'editorial', brandLabel: 'Nordic Form', artwork: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
      kicker: 'Concept · Phase 01', title: 'Daylight &\ntimber.', subtitle: 'Passive solar orientation, modular glulam framing, and public courtyard circulation.',
      variant: 'split-panel', metrics: [['-44%', 'Embodied CO₂'], ['18 mo', 'Build'], ['LEED', 'Platinum']],
    },
    {
      id: 'sports-season-preview', label: 'Club & Season Preview', category: 'Events',
      description: 'High-energy widescreen dark template for athletic programs, sponsorships, and broadcast partners.',
      bg: '#101018', altBg: '#1B1A2B', ink: '#F8FAFC', accent: '#F43F5E', secondary: '#F59E0B',
      headingFont: 'geometric', brandLabel: 'Velocity FC', artwork: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
      kicker: '2026 Season', title: 'Built for\nthe moment.', subtitle: 'Roster highlights, matchday hospitality packages, and regional streaming growth.',
      variant: 'dark-stage', isDark: true, metrics: [['12.4k', 'Avg crowd'], ['+62%', 'Merch YoY'], ['28', 'Home dates']],
    },
    {
      id: 'science-lab-seminar', label: 'Research Lab Seminar', category: 'Education',
      description: 'Crisp technical deck for peer reviews, grant updates, and hypothesis/results storytelling.',
      bg: '#F4F7FB', altBg: '#FFFFFF', ink: '#0F172A', accent: '#2563EB', secondary: '#10B981',
      headingFont: 'mono', brandLabel: 'BioLab', artwork: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
      kicker: 'Seminar · Peer Review', title: 'Assay scaling\n& reproducibility.', subtitle: 'Methodology comparisons, statistical power curves, and open benchmark datasets.',
      variant: 'split-panel', metrics: [['p<0.01', 'Significance'], ['n=480', 'Samples'], ['99.1%', 'QC pass']],
    },
    {
      id: 'product-spec-prd', label: 'Feature Spec & Launch Brief', category: 'Product',
      description: 'Structured PM specification deck covering user pain, flows, rollout gates, and success metrics.',
      bg: '#F5F7FF', altBg: '#FFFFFF', ink: '#111827', accent: '#3B4BE0', secondary: '#7C3AED',
      headingFont: 'geometric', brandLabel: 'Calque PM', artwork: DECK_EDITORIAL_ARTWORKS.productDevices,
      kicker: 'Product · RFC-42', title: 'Real-time\nreview loops.', subtitle: 'Aligning design, engineering, and go-to-market around a single measurable release target.',
      variant: 'split-panel', metrics: [['-50%', 'Review cycle'], ['v2.4', 'Target'], ['100%', 'Rollout Q2']],
    },
    {
      id: 'design-sprint-readout', label: 'Design Sprint Readout', category: 'Technology',
      description: 'Fast 5-day sprint synthesis template covering problem framing, prototype insights, and next bets.',
      bg: '#FFF8F1', altBg: '#FFFFFF', ink: '#1F1612', accent: '#EA5216', secondary: '#3B4BE0',
      headingFont: 'geometric', brandLabel: 'Sprint Lab', artwork: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
      kicker: 'Day 5 · Readout', title: 'What users\ntold us.', subtitle: 'Synthesized findings from 6 moderated prototype sessions and ranked follow-on bets.',
      variant: 'full-band', metrics: [['6/6', 'Completed'], ['4.7/5', 'Ease score'], ['3', 'Top bets']],
    },
    {
      id: 'team-offsite-workshop', label: 'Annual Offsite & Retreat', category: 'HR',
      description: 'Friendly structured deck for company offsites, retrospective norms, and cross-team working sessions.',
      bg: '#F2F9F6', altBg: '#FFFFFF', ink: '#0F291E', accent: '#15803D', secondary: '#D97706',
      headingFont: 'editorial', brandLabel: 'Together', artwork: DECK_EDITORIAL_ARTWORKS.emeraldContours,
      kicker: 'Offsite · Day 01', title: 'Pause, align,\nand build.', subtitle: 'Shared agenda, team principles, breakout prompts, and commitments for the half ahead.',
      variant: 'arch-showcase', metrics: [['3 days', 'Agenda'], ['4', 'Tracks'], ['48', 'Teammates']],
    },
  ];

  const extraCollections: DeckTemplateCollection[] = extraSpecs.map((spec) => {
    const tone: SlideTone = {
      bg: spec.bg,
      altBg: spec.altBg,
      ink: spec.ink,
      mutedInk: spec.isDark ? 'rgba(248,250,252,0.72)' : 'rgba(24,26,31,0.68)',
      cardBg: spec.isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
      cardBorder: spec.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.1)',
      accent: spec.accent,
      secondaryAccent: spec.secondary,
      headingFont:
        spec.headingFont === 'editorial'
          ? 'Instrument Serif'
          : spec.headingFont === 'mono'
            ? 'JetBrains Mono'
            : 'DM Sans',
      bodyFont: 'DM Sans',
      isDark: Boolean(spec.isDark),
      brandLabel: spec.brandLabel,
    };

    const s1 = buildCoverSlide(`${spec.id}_s1`, tone, {
      kicker: spec.kicker,
      title: spec.title,
      subtitle: spec.subtitle,
      artwork: spec.artwork,
      variant: spec.variant,
      metaChips: spec.metrics.map(([v, l]) => `${v} ${l}`),
    });

    const s2: DeckSlide = {
      id: `${spec.id}_s2`,
      layout: 'split',
      surface: spec.isDark ? 'ink' : 'paper',
      backgroundColor: tone.altBg,
      transition: 'match-move',
      kicker: `${spec.kicker} · Context`,
      title: 'Key outcomes at a glance',
      subtitle: spec.subtitle,
      bullets: [],
      metrics: [],
      speakerNotes: '',
      stepBuildEnabled: false,
      elements: [
        ...makeEditorialFrameChrome(tone, 'Executive snapshot', '02'),
        createDeckCanvasElement('text', {
          x: 72, y: 102, width: 920, height: 68, text: 'Key outcomes at a glance',
          role: 'heading', fontFamily: tone.headingFont, fontSize: 48, fontWeight: 700, color: tone.ink,
        }),
        ...spec.metrics.flatMap(([val, label], i) => {
          const x = 72 + i * 388;
          return [
            createDeckCanvasElement('shape', {
              x, y: 224, width: 356, height: 220, shapeType: 'rounded',
              fill: tone.cardBg, stroke: tone.cardBorder, strokeWidth: 1.5, borderRadius: 18,
            }),
            createDeckCanvasElement('shape', {
              x: x + 28, y: 256, width: 44, height: 5, shapeType: 'rounded',
              fill: i === 1 ? tone.secondaryAccent : tone.accent, borderRadius: 99,
            }),
            createDeckCanvasElement('text', {
              x: x + 28, y: 282, width: 300, height: 74, text: val,
              fontFamily: tone.headingFont, fontSize: 56, fontWeight: 700, color: tone.ink,
            }),
            createDeckCanvasElement('text', {
              x: x + 28, y: 368, width: 300, height: 34, text: label,
              fontFamily: tone.bodyFont, fontSize: 18, fontWeight: 600, color: tone.mutedInk,
            }),
          ];
        }),
        createDeckCanvasElement('text', {
          x: 72, y: 500, width: 1120, height: 90,
          text: spec.subtitle,
          fontFamily: tone.bodyFont, fontSize: 22, lineHeight: 1.45, color: tone.mutedInk,
        }),
      ],
    };

    const s3: DeckSlide = {
      id: `${spec.id}_s3`,
      layout: 'split',
      surface: spec.isDark ? 'ink' : 'paper',
      backgroundColor: tone.bg,
      transition: 'fade',
      kicker: `${spec.kicker} · Plan`,
      title: 'Execution priorities',
      subtitle: '',
      bullets: [],
      metrics: [],
      speakerNotes: '',
      stepBuildEnabled: false,
      elements: [
        ...makeEditorialFrameChrome(tone, 'Action plan', '03'),
        createDeckCanvasElement('text', {
          x: 72, y: 102, width: 920, height: 64, text: 'Three focused priorities',
          role: 'heading', fontFamily: tone.headingFont, fontSize: 46, fontWeight: 700, color: tone.ink,
        }),
        ...['Align owners & targets', 'Execute flagship milestone', 'Review signals & iterate'].flatMap((step, i) => {
          const x = 72 + i * 388;
          return [
            createDeckCanvasElement('shape', {
              x, y: 218, width: 356, height: 340, shapeType: 'rounded',
              fill: tone.cardBg, stroke: tone.cardBorder, strokeWidth: 1.5, borderRadius: 18,
            }),
            createDeckCanvasElement('text', {
              x: x + 28, y: 252, width: 80, height: 36, text: `0${i + 1}`,
              fontFamily: tone.bodyFont, fontSize: 20, fontWeight: 700, color: tone.accent,
            }),
            createDeckCanvasElement('text', {
              x: x + 28, y: 300, width: 300, height: 84, text: step,
              fontFamily: tone.headingFont, fontSize: 30, fontWeight: 700, color: tone.ink, lineHeight: 1.2,
            }),
            createDeckCanvasElement('text', {
              x: x + 28, y: 406, width: 300, height: 112,
              text: 'Replace with your team deliverable, owner name, and target checkpoint date.',
              fontFamily: tone.bodyFont, fontSize: 17, color: tone.mutedInk, lineHeight: 1.5,
            }),
          ];
        }),
      ],
    };

    const s4: DeckSlide = {
      id: `${spec.id}_s4`,
      layout: 'title',
      surface: spec.isDark ? 'ink' : 'paper',
      backgroundColor: spec.isDark ? spec.bg : spec.accent,
      transition: 'fade',
      kicker: 'Closing',
      title: 'Thank you & next steps',
      subtitle: '',
      bullets: [],
      metrics: [],
      speakerNotes: '',
      stepBuildEnabled: false,
      elements: [
        createDeckCanvasElement('text', {
          x: 96, y: 220, width: 1080, height: 110, text: 'Let’s move forward.',
          role: 'display', fontFamily: tone.headingFont, fontSize: 78, fontWeight: 700, color: '#FFFFFF',
        }),
        createDeckCanvasElement('text', {
          x: 96, y: 356, width: 820, height: 64,
          text: `${spec.brandLabel} · ${spec.label}`,
          fontFamily: tone.bodyFont, fontSize: 24, color: 'rgba(255,255,255,0.84)',
        }),
      ],
    };

    return {
      id: spec.id,
      label: spec.label,
      category: spec.category,
      description: spec.description,
      accent: spec.accent,
      secondaryAccent: spec.secondary,
      bg: spec.bg,
      ink: spec.ink,
      headingFont: spec.headingFont,
      slides: [s1, s2, s3, s4],
    };
  });

  return [c12, c13, c14, c15, c16, c17, c18, c19, c20, c21, c22, c23, c24, c25, c26, c27, ...extraCollections];
})();

export const DECK_TEMPLATE_COLLECTIONS: DeckTemplateCollection[] = [
  ...CORE_COLLECTIONS,
  ...EXPANDED_COLLECTIONS,
];

export function buildDeckStateFromCollection(collection: DeckTemplateCollection): DeckState {
  const canvasWidth = collection.canvasWidth || 1280;
  const canvasHeight = collection.canvasHeight || 720;
  const formatId = collection.formatId || 'presentation-16x9';

  return {
    version: 2,
    mode: 'edit',
    viewFormat: 'slides',
    formatId,
    canvasWidth,
    canvasHeight,
    brandKit: {
      ...DEFAULT_BRAND_KIT,
      logoLabel: collection.category.toUpperCase(),
      accentColor: collection.accent,
      headingFont: collection.headingFont,
    },
    reviewRoom: {
      roomId: `room_${collection.id}`,
      title: collection.label,
      subtitle: collection.description,
      ctaLabel: 'Review & approve',
      linkedBoardIds: [],
    },
    slides: JSON.parse(JSON.stringify(collection.slides)) as DeckSlide[],
    walkthroughChapters: [],
    aspectRatio: '16:9',
  };
}

export function adaptSlideToDeckStyle(slide: DeckSlide, targetDeck: DeckState): DeckSlide {
  const cloned = JSON.parse(JSON.stringify(slide)) as DeckSlide;
  const headingFamily =
    targetDeck.brandKit.headingFont === 'editorial'
      ? 'Instrument Serif'
      : targetDeck.brandKit.headingFont === 'mono'
        ? 'JetBrains Mono'
        : 'DM Sans';
  const accent = targetDeck.brandKit.accentColor || '#3b4be0';
  return {
    ...cloned,
    id: `sl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    elements: cloned.elements?.map((el) => ({
      ...el,
      id: `${el.kind}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      fontFamily:
        el.kind === 'text' && (el.role === 'display' || el.role === 'heading')
          ? headingFamily
          : el.fontFamily,
      color: el.kind === 'text' && el.role === 'kicker' ? accent : el.color,
    })),
  };
}
