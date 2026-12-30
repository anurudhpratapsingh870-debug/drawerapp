import { pptxCanvas } from './deckPptx';
import { exportCanvasSlide } from './deckPptxExport';
import { getDeckCanvasSize } from './deckCanvas';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from './subAppEngine';

export type DeckStudioMode = 'edit' | 'grid' | 'notes' | 'analytics';
export type DeckViewFormat = 'slides' | 'fluid';
export type DeckSlideLayout =
  | 'title'
  | 'split'
  | 'metrics'
  | 'portal'
  | 'comparison'
  | 'chart'
  | 'word-cloud'
  | 'code-quote'
  | 'closing';
export type DeckSlideTransition = 'fade' | 'slide' | 'push' | 'scale' | 'match-move';
export type DeckSlideBackgroundTexture = 'none' | 'grain' | 'dots' | 'grid' | 'mesh';

export interface DeckPinnedCommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface DeckPinnedComment {
  id: string;
  slideId: string;
  xPct: number;
  yPct: number;
  author: string;
  text: string;
  mentions?: string[];
  assignee?: string;
  resolved?: boolean;
  createdAt: string;
  replies?: DeckPinnedCommentReply[];
}

export interface DeckApprovalLogEntry {
  status: string;
  actor: string;
  note?: string;
  ts: string;
}

export interface DeckApprovalState {
  status: 'draft' | 'in_review' | 'approved' | 'needs_changes';
  reviewer?: string;
  updatedAt?: string;
  log?: DeckApprovalLogEntry[];
}

export interface DeckSharePermissions {
  permission: 'view' | 'comment' | 'edit';
  hasPassword?: boolean;
  expiresAt?: string | null;
  disableDownloads?: boolean;
}

export interface DeckAudioTrack {
  src: string;
  title: string;
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  startOffsetSec?: number;
  trimEndSec?: number;
  muted?: boolean;
  beatTimesSec?: number[];
}

export interface DeckCustomFont {
  name: string;
  dataUrl: string;
}
export type DeckSlideSurface = 'paper' | 'cream' | 'ink';
export type DeckSlideStatus = 'draft' | 'review' | 'approved';
export type DeckChartType =
  | 'bar'
  | 'stacked_bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'donut'
  | 'scatter'
  | 'radar'
  | 'funnel'
  | 'waterfall';

export interface DeckMetricCard {
  id: string;
  label: string;
  value: string;
  delta: string;
}

export interface DeckPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface DeckPollWidget {
  enabled: boolean;
  kind?: 'multiple' | 'rating' | 'quiz';
  question: string;
  options: DeckPollOption[];
  correctOptionId?: string;
  revealed?: boolean;
  ratingScores?: number[]; // counts for 1..5
}

export interface DeckChartRow {
  label: string;
  values: number[];
}

export interface DeckChartData {
  chartType: DeckChartType;
  unit?: string;
  seriesNames: string[];
  rows: DeckChartRow[];
  seriesColors?: string[];
  showLegend?: boolean;
  showLabels?: boolean;
}

export interface DeckWordCloudEntry {
  word: string;
  count: number;
  hidden?: boolean;
}

export interface DeckSlideNarration {
  mode: 'audio' | 'video';
  mediaUrl: string;
  durationSec: number;
  recordedAt: string;
}

export interface DeckLivePortal {
  sceneId: string;
  caption: string;
  zoomPct: number; // 75..150
}

export interface DeckBrandKit {
  locked: boolean;
  footerText: string;
  logoLabel: string;
  accentColor: string;
  headingFont: 'geometric' | 'editorial' | 'mono';
}

export interface DeckReviewRoomConfig {
  roomId: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  linkedBoardIds: string[];
  disableDownloads?: boolean;
}

import {
  createBlankDeckState,
  createEditorialShowcaseDeckState,
  createPosterShowcaseDeckState,
  createReelMotionDeckState,
  createSocialSquareDeckState,
} from './deckCanvas';
import type {
  DeckCanvasElement,
  DeckElementGradient,
  DeckFontFamily,
  DeckTransitionEase,
} from './deckCanvas';
export * from './deckCanvas';

export interface DeckSlide {
  id: string;
  layout: DeckSlideLayout;
  surface: DeckSlideSurface;
  transition: DeckSlideTransition;
  transitionDurationSec?: number;
  transitionEase?: DeckTransitionEase;
  sceneDurationSec?: number;
  backgroundColor?: string;
  backgroundGradient?: DeckElementGradient | null;
  backgroundTexture?: DeckSlideBackgroundTexture;
  backgroundVisible?: boolean;
  masterSlideId?: string;
  isMaster?: boolean;
  comments?: DeckPinnedComment[];
  elements?: DeckCanvasElement[];
  bodyFont?: DeckFontFamily;
  status?: DeckSlideStatus;
  owner?: string;
  sectionTitle?: string;
  kicker: string;
  title: string;
  subtitle: string;
  bullets: string[];
  metrics: DeckMetricCard[];
  leftColumnTitle?: string;
  leftColumnBullets?: string[];
  rightColumnTitle?: string;
  rightColumnBullets?: string[];
  portal?: DeckLivePortal | null;
  poll?: DeckPollWidget | null;
  chartData?: DeckChartData | null;
  wordCloudPrompt?: string;
  wordCloudEntries?: DeckWordCloudEntry[];
  codeBlock?: { language: string; code: string } | null;
  quoteCallout?: { quote: string; author: string } | null;
  tableData?: { headers: string[]; rows: string[][] } | null;
  customSvg?: string;
  mediaUrl?: string;
  narration?: DeckSlideNarration | null;
  speakerNotes: string;
  stepBuildEnabled: boolean;
  hidden?: boolean;
  customGuides?: { id: string; axis: 'x' | 'y'; pos: number }[];
}

export interface DeckWalkthroughChapter {
  id: string;
  slideId: string;
  slideTitle: string;
  timestampSec: number;
  note: string;
}

export interface DeckState {
  version: number;
  mode: DeckStudioMode;
  viewFormat: DeckViewFormat;
  formatId?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  showPageNumbers?: boolean;
  showFooterBar?: boolean;
  snapshots?: { id: string; label: string; savedAt: string; slides: DeckSlide[] }[];
  audioTrack?: DeckAudioTrack | null;
  starredFonts?: string[];
  recentFonts?: string[];
  customFonts?: DeckCustomFont[];
  starredTemplateIds?: string[];
  recentColors?: string[];
  masterSlides?: DeckSlide[];
  approval?: DeckApprovalState;
  comments?: DeckPinnedComment[];
  shareSettings?: DeckSharePermissions;
  brandKit: DeckBrandKit;
  reviewRoom: DeckReviewRoomConfig;
  slides: DeckSlide[];
  walkthroughChapters: DeckWalkthroughChapter[];
  aspectRatio: '16:9';
}

export function resolveEffectiveSlide(
  slide: DeckSlide,
  deckState?: Pick<DeckState, 'masterSlides'>
): DeckSlide {
  if (!slide.masterSlideId || !deckState?.masterSlides?.length) {
    return slide;
  }
  const master = deckState.masterSlides.find((m) => m.id === slide.masterSlideId);
  if (!master || master.id === slide.id) {
    return slide;
  }

  const slideEls = slide.elements || [];
  const slideIds = new Set(slideEls.map((el) => el.id));
  const slideMatchKeys = new Set(
    slideEls.map((el) => el.matchMoveKey).filter((k): k is string => Boolean(k))
  );

  const keptMasterEls = (master.elements || []).filter(
    (mEl) => !slideIds.has(mEl.id) && !(mEl.matchMoveKey && slideMatchKeys.has(mEl.matchMoveKey))
  );

  let mergedElements = slide.elements;
  if (keptMasterEls.length > 0) {
    const minSlideZ = slideEls.length > 0
      ? Math.min(...slideEls.map((el) => el.zIndex ?? 1))
      : 1;
    const maxMasterZ = Math.max(...keptMasterEls.map((el, i) => el.zIndex ?? i + 1));
    const shift = maxMasterZ >= minSlideZ ? maxMasterZ - minSlideZ + 1 : 0;
    const shiftedMasterEls = keptMasterEls.map((el, i) => ({
      ...el,
      zIndex: (el.zIndex ?? i + 1) - shift,
    }));
    mergedElements = [...shiftedMasterEls, ...slideEls];
  }

  return {
    ...slide,
    surface: slide.surface || master.surface,
    backgroundColor: slide.backgroundColor ?? master.backgroundColor,
    backgroundGradient:
      slide.backgroundGradient !== undefined ? slide.backgroundGradient : master.backgroundGradient,
    backgroundTexture: slide.backgroundTexture ?? master.backgroundTexture,
    backgroundVisible:
      slide.backgroundVisible !== undefined ? slide.backgroundVisible : master.backgroundVisible,
    elements: mergedElements,
  };
}

export interface TeamMasterSlide {
  id: string;
  name: string;
  category: string;
  savedAt: string;
  slide: DeckSlide;
}

export interface LivePortalSummary {
  sceneId: string;
  title: string;
  appName: string;
  appId: string;
  updatedAt: string;
  headlineStats: string[];
  previewItems: { label: string; meta: string; color: string }[];
  elementCount: number;
}

export interface DeckReadabilityIssue {
  id: string;
  slideId: string;
  slideIndex: number;
  slideTitle: string;
  severity: 'warning' | 'info';
  message: string;
}

export interface DeckLiveQaQuestion {
  id: string;
  author: string;
  text: string;
  upvotes: number;
  voterIds?: string[];
  pinned?: boolean;
  answered?: boolean;
  createdAt: string;
}

export interface DeckLiveReactionEvent {
  id: string;
  emoji: string;
  author: string;
  createdAt: number;
}

export interface DeckLiveSessionState {
  sessionId: string;
  deckSceneId: string;
  deckTitle: string;
  activeSlideIndex: number;
  slides: DeckSlide[];
  qaQuestions: DeckLiveQaQuestion[];
  reactions: DeckLiveReactionEvent[];
  participantCount: number;
  updatedAt: string;
}

export interface DeckViewerAnalyticsSummary {
  deckId: string;
  totalViews: number;
  uniqueViewers: number;
  completionRatePct: number;
  avgTotalDwellSec: number;
  perSlide: {
    slideId: string;
    slideTitle: string;
    views: number;
    avgDwellSec: number;
    dropoffPct: number;
  }[];
  recentSessions: {
    viewerLabel: string;
    source: 'Presenter' | 'Review Room' | 'Audience Live';
    startedAt: string;
    slidesViewed: number;
    dwellSec: number;
  }[];
}

export const DECK_LAYOUT_META: {
  id: DeckSlideLayout;
  label: string;
  description: string;
}[] = [
  { id: 'title', label: 'Title Cover', description: 'Editorial cover with kicker and key theme' },
  { id: 'split', label: 'Split Narrative', description: 'Key points paired with live visual or bullets' },
  { id: 'metrics', label: 'Metric Grid', description: 'Three tabular KPI cards with summary narrative' },
  { id: 'chart', label: 'Data Chart', description: 'SVG Bar, Line, Donut, or Funnel chart from CSV/table' },
  { id: 'portal', label: 'Live Portal Stage', description: 'Full live zoomable frame from any Calque board' },
  { id: 'comparison', label: 'Comparison & Poll', description: 'Side-by-side trade-offs with Poll, Rating, or Quiz' },
  { id: 'word-cloud', label: 'Word Cloud', description: 'Live audience-fed word cloud with frequency scaling' },
  { id: 'code-quote', label: 'Quote / Code & Media', description: 'Executive pull-quote, syntax block, or uploaded visual' },
  { id: 'closing', label: 'Closing CTA', description: 'Decisions, owners, and immediate next steps' },
];

export const DEFAULT_BRAND_KIT: DeckBrandKit = {
  locked: false,
  footerText: 'Calque Deck · Live Workspace Presentation',
  logoLabel: 'CALQUE',
  accentColor: '#000000',
  headingFont: 'geometric',
};

export const DECK_STARTER_TEMPLATES: {
  id: string;
  label: string;
  description: string;
}[] = [
  {
    id: 'executive-review',
    label: 'Q3 Executive Review (Default)',
    description: 'Cover, metrics, live portal, comparison poll, and decisions closing',
  },
  {
    id: 'editorial-showcase',
    label: 'Opening night (Editorial)',
    description: 'Instrument Serif showcase with draggable botanical studies, KPI cards, chart & closing link',
  },
  {
    id: 'blank',
    label: 'Blank Canvas Deck',
    description: 'Single clean editable 16:9 slide ready for free-form design',
  },
  {
    id: 'poster-exhibition',
    label: 'Exhibition Poster (A3)',
    description: 'Print-ready portrait poster with editorial serif headline, botanical art & QR code',
  },
  {
    id: 'social-square',
    label: 'Instagram Post (1:1)',
    description: 'Square launch graphic ready for social feeds with bold gradient badge & PNG export',
  },
  {
    id: 'reel-motion',
    label: 'Animated Reel (9:16)',
    description: 'Vertical motion video scenes with staggered keyframes & one-click .webm export',
  },
  {
    id: 'growth-metrics-charts',
    label: 'Growth & Revenue Data Deck',
    description: 'Includes live Bar/Line/Funnel charts, KPI cards, and pull-quotes',
  },
  {
    id: 'live-all-hands',
    label: 'Interactive All-Hands & Mentimeter',
    description: 'Includes Live Word Cloud, 1–5 Rating Scale, Quiz & Q&A starter',
  },
  {
    id: 'deck-design-critique',
    label: 'Design Critique & Prototype Deck',
    description: 'Tailored for Calque Frame & Trace walkthrough reviews',
  },
];

export function createDefaultDeckState(templateId?: string): DeckState {
  if (templateId === 'editorial-showcase') {
    return createEditorialShowcaseDeckState();
  }
  if (templateId === 'blank') {
    return createBlankDeckState();
  }
  if (templateId === 'poster-exhibition') {
    return createPosterShowcaseDeckState();
  }
  if (templateId === 'social-square') {
    return createSocialSquareDeckState();
  }
  if (templateId === 'reel-motion') {
    return createReelMotionDeckState();
  }
  const defaultBrandKit: DeckBrandKit = { ...DEFAULT_BRAND_KIT };
  const defaultRoom: DeckReviewRoomConfig = {
    roomId: 'room_q3_exec_review',
    title: 'Q3 Architecture & Product Review Room',
    subtitle: 'Interactive executive deck + live linked workspace boards',
    ctaLabel: 'Open Calque Workspace',
    linkedBoardIds: [],
    disableDownloads: false,
  };

  if (templateId === 'growth-metrics-charts') {
    const slides: DeckSlide[] = [
      {
        id: 'ds_c1',
        layout: 'title',
        surface: 'paper',
        transition: 'fade',
        status: 'approved',
        owner: 'Maya Lin',
        sectionTitle: 'Opening',
        kicker: 'Q3 Revenue & Product Analytics',
        title: 'Net Dollar Retention & Activation Funnel Report',
        subtitle: 'Live telemetry charts compiled straight from workspace revenue and onboarding tables.',
        bullets: ['124% Net Retention', '$4.8M ARR Pipeline', '4.1× Trial Conversion'],
        metrics: [],
        speakerNotes: 'Open with the topline NDR trend before drilling into channel conversion.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_c2',
        layout: 'chart',
        surface: 'cream',
        transition: 'slide',
        status: 'approved',
        owner: 'Devon Patel',
        sectionTitle: 'Performance',
        kicker: '01 · Quarterly ARR Trend',
        title: 'Enterprise ARR Expanded +38% Over 4 Quarters',
        subtitle: 'Edit rows inline or paste CSV to update every bar and KPI.',
        bullets: [],
        metrics: [],
        chartData: {
          chartType: 'bar',
          unit: '$K',
          seriesNames: ['Self-Serve', 'Enterprise'],
          rows: [
            { label: 'Q4', values: [420, 680] },
            { label: 'Q1', values: [510, 840] },
            { label: 'Q2', values: [630, 1090] },
            { label: 'Q3', values: [740, 1380] },
          ],
        },
        speakerNotes: 'Enterprise ACV crossed $1.38M in Q3 driven by SSO + Governance seats.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_c3',
        layout: 'chart',
        surface: 'paper',
        transition: 'slide',
        status: 'review',
        owner: 'Elena Rostova',
        kicker: '02 · Activation Funnel',
        title: 'Workspace Onboarding Funnel Health',
        subtitle: 'Conversion from landing sign-up to shared multi-user board.',
        bullets: [],
        metrics: [],
        chartData: {
          chartType: 'funnel',
          unit: 'Teams',
          seriesNames: ['Active Teams'],
          rows: [
            { label: 'Signups', values: [4800] },
            { label: 'First Board', values: [3120] },
            { label: 'Invited Team', values: [1640] },
            { label: 'Paid Workspace', values: [690] },
          ],
        },
        speakerNotes: 'Notice the sharp drop between First Board and Invited Team—our Q4 priority.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_c4',
        layout: 'code-quote',
        surface: 'cream',
        transition: 'fade',
        status: 'approved',
        owner: 'Maya Lin',
        kicker: '03 · Customer Signal',
        title: 'Why Regulated Teams Consolidate Into Calque',
        subtitle: 'Direct executive interview quote from Series-C Fintech CTO.',
        bullets: [],
        metrics: [],
        quoteCallout: {
          quote:
            'Replacing five disconnected diagramming, roadmap, and slide tools cut our quarterly architecture review prep from two days to 45 minutes.',
          author: 'Rachel Vance · CTO, Meridian Clearing',
        },
        speakerNotes: 'Anchor the quantitative funnel with direct buyer proof.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_c5',
        layout: 'closing',
        surface: 'ink',
        transition: 'fade',
        status: 'draft',
        owner: 'Maya Lin',
        kicker: '04 · Q4 Focus',
        title: 'Target: Double Team Invite Rate by December',
        subtitle: 'Syncing pricing experiments directly in Calque Plan.',
        bullets: [
          'Ship 1-click Slack/Teams Review Room link sharing',
          'Launch self-serve SOC 2 & Governance trial pack',
          'Track weekly funnel velocity in live board',
        ],
        metrics: [],
        speakerNotes: 'Close with explicit owner check-in.',
        stepBuildEnabled: true,
      },
    ];
    return {
      version: 1,
      mode: 'edit',
      viewFormat: 'slides',
      brandKit: defaultBrandKit,
      reviewRoom: { ...defaultRoom, title: 'Growth & Revenue Data Room' },
      slides,
      walkthroughChapters: [],
      aspectRatio: '16:9',
    };
  }

  if (templateId === 'live-all-hands') {
    const slides: DeckSlide[] = [
      {
        id: 'ds_ah1',
        layout: 'title',
        surface: 'paper',
        transition: 'fade',
        status: 'approved',
        owner: 'Samir Rao',
        kicker: 'Monthly Company All-Hands · Live Session',
        title: 'Shipping Together: Q4 Pulse & Live Q&A',
        subtitle: 'Scan the QR code in Presenter View to vote, submit words, and upvote Q&A live.',
        bullets: ['Live Word Cloud', 'Team Confidence Rating', 'Upvoted Q&A'],
        metrics: [],
        speakerNotes: 'Give everyone 30 seconds to scan the QR code before advancing.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_ah2',
        layout: 'word-cloud',
        surface: 'cream',
        transition: 'scale',
        status: 'approved',
        owner: 'Samir Rao',
        kicker: '01 · Live Word Cloud',
        title: 'In one or two words, what shipped best this sprint?',
        subtitle: 'Audience submissions scale dynamically by frequency in real time.',
        bullets: [],
        metrics: [],
        wordCloudPrompt: 'Submit 1–2 words describing our biggest sprint win',
        wordCloudEntries: [
          { word: 'Zero-Downtime Deploy', count: 9 },
          { word: 'Fishbone Atlas', count: 7 },
          { word: 'Faster Reviews', count: 6 },
          { word: 'Mobile UX', count: 5 },
          { word: 'WCAG Contrast', count: 4 },
          { word: 'Customer Trust', count: 4 },
          { word: 'Telemetry', count: 3 },
        ],
        speakerNotes: 'Call out the top cluster themes and thank engineering leads.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_ah3',
        layout: 'comparison',
        surface: 'paper',
        transition: 'slide',
        status: 'approved',
        owner: 'Maya Lin',
        kicker: '02 · Confidence Pulse & Quiz',
        title: 'Q4 Launch Readiness Pulse (1–5 Rating Scale)',
        subtitle: 'Use your phone or click below to score launch readiness.',
        bullets: [],
        metrics: [],
        leftColumnTitle: 'Green Lights',
        leftColumnBullets: ['Core reliability SLOs at 99.96%', 'Enterprise SSO pilot signed off'],
        rightColumnTitle: 'Watch Items',
        rightColumnBullets: ['Mobile performance profiling', 'Docs localization batch'],
        poll: {
          enabled: true,
          kind: 'rating',
          question: 'How confident are you in hitting our Q4 launch target (1 = Low, 5 = High)?',
          options: [
            { id: 'r1', label: '1 · Blocked', votes: 1 },
            { id: 'r2', label: '2 · Concerned', votes: 2 },
            { id: 'r3', label: '3 · Cautious', votes: 5 },
            { id: 'r4', label: '4 · Confident', votes: 14 },
            { id: 'r5', label: '5 · Ready', votes: 8 },
          ],
          ratingScores: [1, 2, 5, 14, 8],
        },
        speakerNotes: 'Discuss any concerns raised by scores 1–3 openly.',
        stepBuildEnabled: false,
      },
      {
        id: 'ds_ah4',
        layout: 'metrics',
        surface: 'cream',
        transition: 'fade',
        status: 'review',
        owner: 'Kira Sato',
        kicker: '03 · Engineering Health',
        title: 'Core Velocity & Reliability Snapshot',
        subtitle: 'Real delivery metrics across all 8 product pillars.',
        bullets: ['P0 triage SLA held under 3.5h average'],
        metrics: [
          { id: 'ah_m1', label: 'Release Cadence', value: '18 / wk', delta: '+4 vs last mo' },
          { id: 'ah_m2', label: 'Uptime SLA', value: '99.96%', delta: 'Zero SEV-1' },
          { id: 'ah_m3', label: 'NPS Pulse', value: '64', delta: '+9 pts QoQ' },
        ],
        speakerNotes: 'Keep metrics slide crisp.',
        stepBuildEnabled: true,
      },
      {
        id: 'ds_ah5',
        layout: 'closing',
        surface: 'ink',
        transition: 'fade',
        status: 'approved',
        owner: 'Samir Rao',
        kicker: '04 · Live Q&A Stage',
        title: 'Open Floor Q&A',
        subtitle: 'Upvote questions in the Live Audience tab to bring them to the top.',
        bullets: [
          'Ask anonymously or with your name',
          'Presenter pins active question directly on stage',
        ],
        metrics: [],
        speakerNotes: 'Open the Q&A drawer in Presenter View.',
        stepBuildEnabled: false,
      },
    ];
    return {
      version: 1,
      mode: 'edit',
      viewFormat: 'slides',
      brandKit: defaultBrandKit,
      reviewRoom: { ...defaultRoom, title: 'All-Hands Live Pulse & Q&A Room' },
      slides,
      walkthroughChapters: [],
      aspectRatio: '16:9',
    };
  }

  const slides: DeckSlide[] = [
    {
      id: 'ds_1',
      layout: 'title',
      surface: 'paper',
      transition: 'fade',
      status: 'approved',
      owner: 'Maya Lin',
      sectionTitle: 'Executive Context',
      kicker: 'Calque Suite · Q3 Executive Review',
      title: 'From Strategy to Shipped Architecture in One Workspace',
      subtitle:
        'Live roadmaps, validated workflows, and interactive prototypes—presented directly from source boards with zero stale screenshots.',
      bullets: ['8 connected visual studios', 'Local-first + cloud synced', 'Live interactive portals'],
      metrics: [],
      speakerNotes:
        'Welcome everyone. Instead of static slide screenshots that go stale by Monday, every diagram and roadmap in this deck is a live Calque portal.',
      stepBuildEnabled: false,
    },
    {
      id: 'ds_2',
      layout: 'metrics',
      surface: 'cream',
      transition: 'slide',
      status: 'approved',
      owner: 'Devon Patel',
      sectionTitle: 'Impact',
      kicker: '01 · Delivery Velocity',
      title: 'Unified Suite Impact Across Engineering & Product',
      subtitle: 'Measured across 14 product teams over the past 90 days.',
      bullets: [
        'Design-to-engineering handoff review cycles dropped by 42%.',
        'Process linting eliminated broken approval handoffs prior to rollout.',
      ],
      metrics: [
        { id: 'dm_1', label: 'Cycle Time Reduction', value: '−42%', delta: 'Trace → Frame → Plan' },
        { id: 'dm_2', label: 'Active Weekly Portals', value: '1,280', delta: '+34% QoQ' },
        { id: 'dm_3', label: 'SOP Audit Compliance', value: '99.4%', delta: 'Zero dead-end flows' },
      ],
      speakerNotes:
        'Highlight the 42% cycle-time reduction first, then walk through how teams link Trace wireframes directly into Plan milestones.',
      stepBuildEnabled: true,
    },
    {
      id: 'ds_3',
      layout: 'portal',
      surface: 'paper',
      transition: 'scale',
      status: 'review',
      owner: 'Elena Rostova',
      sectionTitle: 'Live Systems',
      kicker: '02 · Live Calque Portal',
      title: 'Live Board Walkthrough — Always Up To Date',
      subtitle:
        'Embedded directly from your workspace. Updates made in the source studio reflect here automatically.',
      bullets: ['Click any linked board to inspect live state', 'Zoom portal cleanly during executive Q&A'],
      metrics: [],
      portal: {
        sceneId: '',
        caption: 'Live workspace portal — select any Trace, Plan, Frame, Flow, Schema, or Atlas board',
        zoomPct: 100,
      },
      speakerNotes:
        'Pause here to walk through the embedded board live. If leadership asks a detail question, jump straight into the live studio with one click.',
      stepBuildEnabled: false,
    },
    {
      id: 'ds_4',
      layout: 'comparison',
      surface: 'paper',
      transition: 'slide',
      status: 'review',
      owner: 'Maya Lin',
      sectionTitle: 'Alignment Vote',
      kicker: '03 · Strategic Trade-Offs',
      title: 'Q3 Investment Focus: Self-Serve Growth vs. Enterprise Vault',
      subtitle: 'Vote directly on this slide during the leadership review.',
      bullets: [],
      metrics: [],
      leftColumnTitle: 'Option A · Self-Serve Growth',
      leftColumnBullets: [
        'Fastest activation lift (< 90s time to first shared board)',
        '24h frictionless guest voting & workshop links',
        'Weighted Atlas fit: 4.75 / 5.0',
      ],
      rightColumnTitle: 'Option B · Enterprise Trust Vault',
      rightColumnBullets: [
        'Unlocks $100k+ regulated annual contracts',
        'SAML SSO, SCIM provisioning & BYOK AI governance',
        'Immutable workspace audit trail',
      ],
      poll: {
        enabled: true,
        kind: 'multiple',
        question: 'Which Q3 track should receive the first dedicated squad?',
        options: [
          { id: 'po_1', label: 'Self-Serve Team Onboarding', votes: 6 },
          { id: 'po_2', label: 'Enterprise Trust Vault (SSO + BYOK)', votes: 4 },
          { id: 'po_3', label: 'Split 50/50 Across Both Tracks', votes: 2 },
        ],
      },
      speakerNotes:
        'Use the live embedded poll to capture executive alignment in real time before locking Q3 sprint allocations in Calque Plan.',
      stepBuildEnabled: true,
    },
    {
      id: 'ds_5',
      layout: 'closing',
      surface: 'ink',
      transition: 'fade',
      status: 'draft',
      owner: 'Maya Lin',
      sectionTitle: 'Decisions',
      kicker: '04 · Decisions & Next Steps',
      title: 'Ready to Lock Q3 Commitments',
      subtitle: 'Approved initiatives sync directly into Calque Plan and Flow SOPs this afternoon.',
      bullets: [
        'Finalize Q3 squad capacity in Calque Plan by Friday 4 PM',
        'Publish updated Customer Onboarding SOP from Calque Flow',
        'Share interactive Deck walkthrough link with all department leads',
      ],
      metrics: [],
      speakerNotes:
        'Wrap up by confirming owners for each action item and sharing the standalone HTML/PDF export with stakeholders.',
      stepBuildEnabled: true,
    },
  ];

  if (templateId === 'deck-design-critique') {
    slides[0].title = 'Product Design Critique & Prototype Walkthrough';
    slides[0].kicker = 'Calque Frame × Deck · Live Critique';
  }

  return {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    brandKit: defaultBrandKit,
    reviewRoom: defaultRoom,
    slides,
    walkthroughChapters: [
      {
        id: 'wc_1',
        slideId: 'ds_1',
        slideTitle: slides[0].title,
        timestampSec: 0,
        note: 'Opening context and why live portals replace stale screenshots.',
      },
      {
        id: 'wc_2',
        slideId: 'ds_2',
        slideTitle: slides[1].title,
        timestampSec: 35,
        note: '90-day velocity metrics across product and engineering squads.',
      },
    ],
    aspectRatio: '16:9',
  };
}

export function hydrateDeckState(scene: SceneDocument): DeckState {
  const raw = scene.studioData?.deck as Partial<DeckState> | undefined;
  if (raw && Array.isArray(raw.slides) && raw.slides.length > 0) {
    const validModes: DeckStudioMode[] = ['edit', 'grid', 'notes', 'analytics'];
    return {
      version: 1,
      mode: validModes.includes(raw.mode as DeckStudioMode)
        ? (raw.mode as DeckStudioMode)
        : 'edit',
      viewFormat: raw.viewFormat === 'fluid' ? 'fluid' : 'slides',
      ...(typeof raw.formatId === 'string' ? { formatId: raw.formatId } : {}),
      ...(typeof raw.canvasWidth === 'number' && raw.canvasWidth >= 200 ? { canvasWidth: Math.round(raw.canvasWidth) } : {}),
      ...(typeof raw.canvasHeight === 'number' && raw.canvasHeight >= 200 ? { canvasHeight: Math.round(raw.canvasHeight) } : {}),
      ...(raw.audioTrack !== undefined ? { audioTrack: raw.audioTrack } : {}),
      ...(Array.isArray(raw.starredFonts) ? { starredFonts: raw.starredFonts } : {}),
      ...(Array.isArray(raw.recentFonts) ? { recentFonts: raw.recentFonts } : {}),
      ...(Array.isArray(raw.customFonts) ? { customFonts: raw.customFonts } : {}),
      ...(Array.isArray(raw.starredTemplateIds) ? { starredTemplateIds: raw.starredTemplateIds } : {}),
      ...(Array.isArray(raw.recentColors) ? { recentColors: raw.recentColors } : {}),
      ...(Array.isArray(raw.masterSlides) ? { masterSlides: raw.masterSlides } : {}),
      ...(raw.approval ? { approval: raw.approval } : {}),
      ...(Array.isArray(raw.comments) ? { comments: raw.comments } : {}),
      ...(raw.shareSettings ? { shareSettings: raw.shareSettings } : {}),
      brandKit: {
        ...DEFAULT_BRAND_KIT,
        ...(raw.brandKit || {}),
      },
      reviewRoom: {
        roomId: raw.reviewRoom?.roomId || `room_${scene.id.replace(/[^a-z0-9_-]/gi, '').slice(0, 28)}`,
        title: raw.reviewRoom?.title || `${scene.title} Review Room`,
        subtitle: raw.reviewRoom?.subtitle || 'Interactive executive deck & linked workspace boards',
        ctaLabel: raw.reviewRoom?.ctaLabel || 'Open Calque Workspace',
        linkedBoardIds: Array.isArray(raw.reviewRoom?.linkedBoardIds) ? raw.reviewRoom!.linkedBoardIds : [],
        disableDownloads: Boolean(raw.reviewRoom?.disableDownloads),
      },
      slides: raw.slides.map((s) => ({
        ...s,
        bullets: Array.isArray(s.bullets) ? s.bullets : [],
        metrics: Array.isArray(s.metrics) ? s.metrics : [],
        wordCloudEntries: Array.isArray(s.wordCloudEntries) ? s.wordCloudEntries : undefined,
        elements: Array.isArray(s.elements) ? s.elements : undefined,
        speakerNotes: typeof s.speakerNotes === 'string' ? s.speakerNotes : '',
        stepBuildEnabled: Boolean(s.stepBuildEnabled),
        surface: s.surface || 'paper',
        transition: s.transition || 'fade',
        layout: s.layout || 'split',
        status: s.status || 'draft',
        owner: typeof s.owner === 'string' ? s.owner : 'Team',
      })),
      walkthroughChapters: Array.isArray(raw.walkthroughChapters)
        ? raw.walkthroughChapters
        : [],
      aspectRatio: '16:9',
    };
  }
  return createDefaultDeckState();
}

export function buildSlideTemplateDefaults(layout: DeckSlideLayout, indexNum: number): DeckSlide {
  const id = `ds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  return {
    id,
    layout,
    surface: layout === 'closing' ? 'ink' : layout === 'metrics' || layout === 'chart' ? 'cream' : 'paper',
    transition: 'fade',
    status: 'draft',
    owner: 'Team',
    kicker: `${String(indexNum).padStart(2, '0')} · ${
      DECK_LAYOUT_META.find((m) => m.id === layout)?.label || 'New Slide'
    }`,
    title:
      layout === 'portal'
        ? 'Live Calque Board Portal'
        : layout === 'metrics'
        ? 'Key Outcomes & Targets'
        : layout === 'chart'
        ? 'Quarterly Performance Breakdown'
        : layout === 'word-cloud'
        ? 'Live Audience Word Cloud'
        : layout === 'code-quote'
        ? 'Executive Principle & Architecture Note'
        : layout === 'comparison'
        ? 'Option A vs. Option B'
        : layout === 'closing'
        ? 'Decisions & Next Steps'
        : 'Key Narrative Point',
    subtitle: 'Add supporting context or link a live board from your Calque workspace.',
    bullets:
      layout === 'chart' || layout === 'word-cloud' || layout === 'code-quote'
        ? []
        : ['Primary insight or takeaway', 'Supporting evidence or milestone'],
    metrics:
      layout === 'metrics'
        ? [
            { id: `${id}_m1`, label: 'Metric 01', value: '98%', delta: '+12% MoM' },
            { id: `${id}_m2`, label: 'Metric 02', value: '4.8×', delta: 'Throughput' },
            { id: `${id}_m3`, label: 'Metric 03', value: '14d', delta: 'Lead time' },
          ]
        : [],
    leftColumnTitle: layout === 'comparison' ? 'Approach A' : undefined,
    leftColumnBullets: layout === 'comparison' ? ['Fast initial rollout', 'Lower upfront cost'] : undefined,
    rightColumnTitle: layout === 'comparison' ? 'Approach B' : undefined,
    rightColumnBullets: layout === 'comparison' ? ['Higher long-term scale', 'Enterprise ready'] : undefined,
    portal:
      layout === 'portal'
        ? { sceneId: '', caption: 'Select a workspace board in the inspector', zoomPct: 100 }
        : null,
    poll: null,
    chartData:
      layout === 'chart'
        ? {
            chartType: 'bar',
            unit: 'K',
            seriesNames: ['Target', 'Actual'],
            rows: [
              { label: 'Q1', values: [40, 44] },
              { label: 'Q2', values: [55, 62] },
              { label: 'Q3', values: [70, 81] },
              { label: 'Q4', values: [90, 96] },
            ],
          }
        : null,
    wordCloudPrompt:
      layout === 'word-cloud' ? 'What single theme matters most for next quarter?' : undefined,
    wordCloudEntries:
      layout === 'word-cloud'
        ? [
            { word: 'Reliability', count: 8 },
            { word: 'Speed', count: 6 },
            { word: 'Simplicity', count: 5 },
            { word: 'Multiplayer', count: 4 },
            { word: 'Trust', count: 3 },
          ]
        : undefined,
    codeBlock:
      layout === 'code-quote'
        ? {
            language: 'ts',
            code: `export async function publishRelease(tag: string) {\n  await verifySlos(tag);\n  return { status: 'shipped', tag };\n}`,
          }
        : null,
    quoteCallout:
      layout === 'code-quote'
        ? {
            quote: 'Clarity at the review table turns multi-week debates into same-day execution.',
            author: 'Principal Product Lead',
          }
        : null,
    speakerNotes: '',
    stepBuildEnabled: layout !== 'chart' && layout !== 'word-cloud',
  };
}

export function addDeckSlide(
  state: DeckState,
  layout: DeckSlideLayout = 'split',
  insertAfterId?: string
): { state: DeckState; newSlideId: string } {
  const slides = [...state.slides];
  const afterIdx = insertAfterId ? slides.findIndex((s) => s.id === insertAfterId) : -1;
  const insertAt = afterIdx >= 0 ? afterIdx + 1 : slides.length;
  const newSlide = buildSlideTemplateDefaults(layout, insertAt + 1);
  if (afterIdx >= 0) {
    slides.splice(insertAt, 0, newSlide);
  } else {
    slides.push(newSlide);
  }
  return { state: { ...state, slides }, newSlideId: newSlide.id };
}

export function duplicateDeckSlide(
  state: DeckState,
  slideId: string
): { state: DeckState; newSlideId: string } {
  const index = state.slides.findIndex((s) => s.id === slideId);
  if (index < 0) return { state, newSlideId: slideId };
  const source = state.slides[index];
  const newSlideId = `ds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const copy: DeckSlide = {
    ...source,
    id: newSlideId,
    title: `${source.title} (Copy)`,
    bullets: [...source.bullets],
    metrics: source.metrics.map((m, i) => ({ ...m, id: `${newSlideId}_m${i}` })),
    portal: source.portal ? { ...source.portal } : null,
    poll: source.poll
      ? {
          ...source.poll,
          options: source.poll.options.map((o) => ({ ...o })),
          ratingScores: source.poll.ratingScores ? [...source.poll.ratingScores] : undefined,
        }
      : null,
    chartData: source.chartData
      ? {
          ...source.chartData,
          seriesNames: [...source.chartData.seriesNames],
          rows: source.chartData.rows.map((r) => ({ label: r.label, values: [...r.values] })),
        }
      : null,
    wordCloudEntries: source.wordCloudEntries
      ? source.wordCloudEntries.map((e) => ({ ...e }))
      : undefined,
    codeBlock: source.codeBlock ? { ...source.codeBlock } : null,
    quoteCallout: source.quoteCallout ? { ...source.quoteCallout } : null,
  };
  const slides = [...state.slides];
  slides.splice(index + 1, 0, copy);
  return { state: { ...state, slides }, newSlideId };
}

export function deleteDeckSlide(state: DeckState, slideId: string): DeckState {
  if (state.slides.length <= 1) return state;
  return {
    ...state,
    slides: state.slides.filter((s) => s.id !== slideId),
  };
}

export function reorderDeckSlide(
  state: DeckState,
  slideId: string,
  direction: 'up' | 'down'
): DeckState {
  const idx = state.slides.findIndex((s) => s.id === slideId);
  if (idx < 0) return state;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= state.slides.length) return state;
  const slides = [...state.slides];
  const [moved] = slides.splice(idx, 1);
  slides.splice(targetIdx, 0, moved);
  return { ...state, slides };
}

export function moveDeckSlideToIndex(
  state: DeckState,
  slideId: string,
  targetIndex: number
): DeckState {
  const fromIdx = state.slides.findIndex((s) => s.id === slideId);
  if (fromIdx < 0) return state;
  const boundedTarget = Math.max(0, Math.min(state.slides.length - 1, targetIndex));
  if (fromIdx === boundedTarget) return state;
  const slides = [...state.slides];
  const [moved] = slides.splice(fromIdx, 1);
  slides.splice(boundedTarget, 0, moved);
  return { ...state, slides };
}

export function updateDeckSlide(
  state: DeckState,
  slideId: string,
  patch: Partial<DeckSlide>
): DeckState {
  return {
    ...state,
    slides: state.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
  };
}

export function toggleSlideHidden(state: DeckState, slideId: string): DeckState {
  return {
    ...state,
    slides: state.slides.map((s) => (s.id === slideId ? { ...s, hidden: !s.hidden } : s)),
  };
}

export function attachPortalToSlide(
  state: DeckState,
  slideId: string,
  sceneId: string,
  caption?: string
): DeckState {
  return {
    ...state,
    slides: state.slides.map((s) =>
      s.id === slideId
        ? {
            ...s,
            layout: s.layout === 'title' ? 'portal' : s.layout,
            portal: {
              sceneId,
              caption: caption || s.portal?.caption || 'Live Calque Board Portal',
              zoomPct: s.portal?.zoomPct || 100,
            },
          }
        : s
    ),
  };
}

export function voteDeckSlidePoll(
  state: DeckState,
  slideId: string,
  optionId: string
): DeckState {
  return {
    ...state,
    slides: state.slides.map((s) => {
      if (s.id !== slideId || !s.poll) return s;
      const optIdx = s.poll.options.findIndex((o) => o.id === optionId);
      const nextRatingScores = s.poll.ratingScores
        ? s.poll.ratingScores.map((count, i) => (i === optIdx ? count + 1 : count))
        : undefined;
      return {
        ...s,
        poll: {
          ...s.poll,
          ratingScores: nextRatingScores,
          options: s.poll.options.map((opt) =>
            opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
          ),
        },
      };
    }),
  };
}

export function submitWordCloudEntry(
  state: DeckState,
  slideId: string,
  rawWord: string
): DeckState {
  const clean = rawWord.trim().replace(/\s+/g, ' ').slice(0, 32);
  if (!clean) return state;
  return {
    ...state,
    slides: state.slides.map((s) => {
      if (s.id !== slideId) return s;
      const existing = s.wordCloudEntries || [];
      const idx = existing.findIndex(
        (item) => item.word.toLowerCase() === clean.toLowerCase()
      );
      const next =
        idx >= 0
          ? existing.map((item, i) =>
              i === idx ? { ...item, count: item.count + 1, hidden: false } : item
            )
          : [...existing, { word: clean, count: 1, hidden: false }];
      return { ...s, wordCloudEntries: next };
    }),
  };
}

export function toggleWordCloudHidden(
  state: DeckState,
  slideId: string,
  word: string
): DeckState {
  return {
    ...state,
    slides: state.slides.map((s) => {
      if (s.id !== slideId || !s.wordCloudEntries) return s;
      return {
        ...s,
        wordCloudEntries: s.wordCloudEntries.map((entry) =>
          entry.word.toLowerCase() === word.toLowerCase()
            ? { ...entry, hidden: !entry.hidden }
            : entry
        ),
      };
    }),
  };
}

// ============================================================================
// SLASH COMMAND QUICK-INSERT MENU (/metric, /chart, /portal, /poll, /wordcloud...)
// ============================================================================

export type DeckSlashCommandId =
  | '/title'
  | '/metric'
  | '/chart'
  | '/portal'
  | '/poll'
  | '/wordcloud'
  | '/rating'
  | '/quote'
  | '/code'
  | '/2col';

export const DECK_SLASH_COMMANDS: {
  command: DeckSlashCommandId;
  label: string;
  description: string;
}[] = [
  { command: '/title', label: 'Title Cover', description: 'Editorial cover slide with headline, subtitle & themes' },
  { command: '/metric', label: 'Metric KPI Grid', description: 'Insert 3 tabular KPI metric cards' },
  { command: '/chart', label: 'Live Data Chart', description: 'Bar, Line, Donut, or Funnel SVG chart' },
  { command: '/portal', label: 'Live Calque Portal', description: 'Embed a live Plan, Frame, Flow, or Atlas board' },
  { command: '/poll', label: 'Interactive Poll / Quiz', description: 'Add multi-option audience vote or quiz' },
  { command: '/wordcloud', label: 'Live Word Cloud', description: 'Audience word cloud with live moderation' },
  { command: '/rating', label: '1–5 Rating Scale', description: 'Add a 1–5 pulse confidence scale slide' },
  { command: '/quote', label: 'Executive Pull-Quote', description: 'Editorial customer or leader quote card' },
  { command: '/code', label: 'Syntax Code Block', description: 'Clean technical snippet & narrative slide' },
  { command: '/2col', label: '2-Column Comparison', description: 'Side-by-side Option A vs. Option B' },
];

export function applySlashCommand(
  state: DeckState,
  command: DeckSlashCommandId,
  insertAfterId?: string
): { state: DeckState; newSlideId: string } {
  const layoutMap: Record<DeckSlashCommandId, DeckSlideLayout> = {
    '/title': 'title',
    '/metric': 'metrics',
    '/chart': 'chart',
    '/portal': 'portal',
    '/poll': 'comparison',
    '/wordcloud': 'word-cloud',
    '/rating': 'comparison',
    '/quote': 'code-quote',
    '/code': 'code-quote',
    '/2col': 'comparison',
  };
  const added = addDeckSlide(state, layoutMap[command], insertAfterId);
  let nextState = added.state;
  const sid = added.newSlideId;

  if (command === '/title') {
    nextState = updateDeckSlide(nextState, sid, {
      title: 'Section Title & Narrative Shift',
      subtitle: 'Introduce the core thesis before diving into supporting boards.',
      bullets: ['Key Theme 01', 'Key Theme 02', 'Live Workspace Sync'],
    });
  } else if (command === '/poll') {
    nextState = updateDeckSlide(nextState, sid, {
      title: 'Live Audience Poll',
      poll: {
        enabled: true,
        kind: 'multiple',
        question: 'Which initiative should we prioritize first?',
        options: [
          { id: `${sid}_p1`, label: 'Option A · Velocity', votes: 3 },
          { id: `${sid}_p2`, label: 'Option B · Reliability', votes: 5 },
          { id: `${sid}_p3`, label: 'Option C · Ecosystem', votes: 2 },
        ],
      },
    });
  } else if (command === '/rating') {
    nextState = updateDeckSlide(nextState, sid, {
      title: 'Team Confidence Rating (1–5)',
      poll: {
        enabled: true,
        kind: 'rating',
        question: 'Rate your confidence in our Q4 shipping plan (1–5)',
        options: [
          { id: `${sid}_r1`, label: '1 · Low', votes: 0 },
          { id: `${sid}_r2`, label: '2 · Fair', votes: 1 },
          { id: `${sid}_r3`, label: '3 · Solid', votes: 3 },
          { id: `${sid}_r4`, label: '4 · High', votes: 6 },
          { id: `${sid}_r5`, label: '5 · Peak', votes: 4 },
        ],
        ratingScores: [0, 1, 3, 6, 4],
      },
    });
  } else if (command === '/quote') {
    nextState = updateDeckSlide(nextState, sid, {
      title: 'Customer Voice & Signal',
      codeBlock: null,
      quoteCallout: {
        quote: 'Every board in our deck updates automatically before our Monday review begins.',
        author: 'VP of Product Engineering',
      },
    });
  } else if (command === '/code') {
    nextState = updateDeckSlide(nextState, sid, {
      title: 'Architecture Contract & SDK Surface',
      quoteCallout: null,
      codeBlock: {
        language: 'ts',
        code: `const room = await collab.connect({ boardId, mode: 'live-deck' });\nroom.broadcastSlideStep(slideIdx);`,
      },
    });
  }

  return { state: nextState, newSlideId: sid };
}

// ============================================================================
// CHART CSV PARSER + WORD CLOUD LAYOUT
// ============================================================================

export function parseChartCsv(csvText: string, chartType: DeckChartType = 'bar'): DeckChartData {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return {
      chartType,
      seriesNames: ['Value'],
      rows: [{ label: 'Item 1', values: [10] }],
    };
  }
  const splitRow = (line: string) =>
    line
      .split(/[\t,;]/)
      .map((cell) => cell.trim().replace(/^"|"$/g, ''));

  const headers = splitRow(lines[0]);
  const seriesNames =
    headers.slice(1).filter(Boolean).length > 0 ? headers.slice(1).filter(Boolean) : ['Value'];
  const rows: DeckChartRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    if (!cells[0]) continue;
    const vals = seriesNames.map((_, idx) => {
      const raw = (cells[idx + 1] || '0').replace(/[$%,\s]/g, '');
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : 0;
    });
    rows.push({ label: cells[0].slice(0, 24), values: vals });
  }

  return {
    chartType,
    seriesNames,
    rows: rows.length > 0 ? rows : [{ label: 'Item 1', values: [0] }],
  };
}

export function serializeChartCsv(chartData: DeckChartData): string {
  const header = ['Label', ...chartData.seriesNames].join(', ');
  const lines = chartData.rows.map((r) => [r.label, ...r.values.map((v) => String(v))].join(', '));
  return [header, ...lines].join('\n');
}

export interface WordCloudToken {
  word: string;
  count: number;
  fontSizePx: number;
  weight: number;
  opacity: number;
}

export function computeWordCloudLayout(entries: DeckWordCloudEntry[]): WordCloudToken[] {
  const visible = entries.filter((e) => !e.hidden && e.count > 0);
  if (visible.length === 0) return [];
  const sorted = [...visible].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  const maxCount = Math.max(...sorted.map((e) => e.count));
  const minCount = Math.min(...sorted.map((e) => e.count));
  const span = Math.max(1, maxCount - minCount);

  return sorted.slice(0, 28).map((entry) => {
    const norm = (entry.count - minCount) / span;
    return {
      word: entry.word,
      count: entry.count,
      fontSizePx: Math.round(14 + norm * 22), // 14px..36px
      weight: norm > 0.6 ? 700 : norm > 0.25 ? 600 : 500,
      opacity: Number((0.68 + norm * 0.32).toFixed(2)),
    };
  });
}

// ============================================================================
// TEAM MASTER SLIDES LIBRARY & BRAND KIT
// ============================================================================

const TEAM_MASTER_STORAGE_KEY = 'calque_team_master_slides_v1';

export const TEAM_MASTER_STARTERS: TeamMasterSlide[] = [
  {
    id: 'tm_company_overview',
    name: 'Company Overview & Footprint',
    category: 'Executive',
    savedAt: 'Built-in Master',
    slide: {
      id: 'master_co_1',
      layout: 'metrics',
      surface: 'paper',
      transition: 'fade',
      status: 'approved',
      owner: 'Leadership',
      kicker: 'Company Snapshot · Team Master',
      title: 'One Spatial Operating System for Engineering & Product',
      subtitle: 'Trusted by 1,200+ product engineering orgs worldwide.',
      bullets: ['Zero-lock-in open standards', 'Real-time multiplayer + local-first speed'],
      metrics: [
        { id: 'tm_m1', label: 'Active Workspaces', value: '1,240', delta: '+41% YoY' },
        { id: 'tm_m2', label: 'Enterprise Retention', value: '128%', delta: 'NDR' },
        { id: 'tm_m3', label: 'Uptime SLA', value: '99.96%', delta: 'Multi-region' },
      ],
      speakerNotes: 'Reusable company overview master slide.',
      stepBuildEnabled: true,
    },
  },
  {
    id: 'tm_security_trust',
    name: 'Security, SOC 2 & Governance',
    category: 'Enterprise Trust',
    savedAt: 'Built-in Master',
    slide: {
      id: 'master_sec_1',
      layout: 'split',
      surface: 'ink',
      transition: 'fade',
      status: 'approved',
      owner: 'Security Team',
      kicker: 'Trust & Compliance · Team Master',
      title: 'Enterprise-Grade Security Without Workflow Friction',
      subtitle: 'Built for regulated engineering, finance, and healthcare squads.',
      bullets: [
        'TOTP 2FA enforcement, granular RBAC & immutable audit trails',
        'Server-side AI isolation (store: false, zero browser keys)',
        'Zero-lock-in JSON, BPMN 2.0 XML, OOXML PPTX & W3C Tokens',
      ],
      metrics: [],
      speakerNotes: 'Cover compliance guarantees quickly for procurement stakeholders.',
      stepBuildEnabled: true,
    },
  },
  {
    id: 'tm_pricing_tiers',
    name: 'Quarterly Packaging & Plans',
    category: 'Commercial',
    savedAt: 'Built-in Master',
    slide: {
      id: 'master_price_1',
      layout: 'comparison',
      surface: 'cream',
      transition: 'slide',
      status: 'approved',
      owner: 'RevOps',
      kicker: 'Commercial Plans · Team Master',
      title: 'Transparent Seat Licensing Across All 8 Studios',
      subtitle: 'Every seat unlocks Trace, Huddle, Schema, Plan, Frame, Flow, Atlas & Deck.',
      bullets: [],
      metrics: [],
      leftColumnTitle: 'Growth Team · $18 / editor / mo',
      leftColumnBullets: ['Unlimited boards across all 8 apps', 'Live multiplayer & Review Rooms', 'Free unlimited read-only viewers'],
      rightColumnTitle: 'Enterprise Vault · Custom Annual',
      rightColumnBullets: ['SAML SSO, SCIM & TOTP enforcement', 'Audit logs, custom retention & BYOK AI', 'Dedicated SLA & onboarding engineer'],
      speakerNotes: 'Walk through the two commercial tiers.',
      stepBuildEnabled: true,
    },
  },
];

export function loadTeamMasterSlides(): TeamMasterSlide[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [...TEAM_MASTER_STARTERS];
  }
  try {
    const raw = window.localStorage.getItem(TEAM_MASTER_STORAGE_KEY);
    if (!raw) return [...TEAM_MASTER_STARTERS];
    const parsed = JSON.parse(raw) as TeamMasterSlide[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [...TEAM_MASTER_STARTERS];
    return parsed;
  } catch {
    return [...TEAM_MASTER_STARTERS];
  }
}

export function saveTeamMasterSlide(
  slide: DeckSlide,
  name?: string,
  category = 'Custom Team'
): TeamMasterSlide[] {
  const existing = loadTeamMasterSlides();
  const entry: TeamMasterSlide = {
    id: `tm_${Date.now().toString(36)}`,
    name: (name || slide.title || 'Master Slide').trim().slice(0, 60),
    category,
    savedAt: new Date().toISOString().slice(0, 10),
    slide: {
      ...slide,
      id: `master_${Date.now().toString(36)}`,
      status: 'approved',
    },
  };
  const next = [entry, ...existing].slice(0, 24);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(TEAM_MASTER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function deleteTeamMasterSlide(masterId: string): TeamMasterSlide[] {
  const next = loadTeamMasterSlides().filter((m) => m.id !== masterId);
  const resolved = next.length > 0 ? next : [...TEAM_MASTER_STARTERS];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(TEAM_MASTER_STORAGE_KEY, JSON.stringify(resolved));
    } catch {
      // ignore storage errors
    }
  }
  return resolved;
}

export function insertMasterSlideIntoDeck(
  state: DeckState,
  master: TeamMasterSlide,
  insertAfterId?: string
): { state: DeckState; newSlideId: string } {
  const newSlideId = `ds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const cloned: DeckSlide = {
    ...master.slide,
    id: newSlideId,
    bullets: [...master.slide.bullets],
    metrics: master.slide.metrics.map((m, i) => ({ ...m, id: `${newSlideId}_m${i}` })),
    portal: master.slide.portal ? { ...master.slide.portal } : null,
    poll: master.slide.poll
      ? { ...master.slide.poll, options: master.slide.poll.options.map((o) => ({ ...o })) }
      : null,
    chartData: master.slide.chartData
      ? {
          ...master.slide.chartData,
          seriesNames: [...master.slide.chartData.seriesNames],
          rows: master.slide.chartData.rows.map((r) => ({ label: r.label, values: [...r.values] })),
        }
      : null,
  };
  const slides = [...state.slides];
  const afterIdx = insertAfterId ? slides.findIndex((s) => s.id === insertAfterId) : -1;
  if (afterIdx >= 0) {
    slides.splice(afterIdx + 1, 0, cloned);
  } else {
    slides.push(cloned);
  }
  return { state: { ...state, slides }, newSlideId };
}

// ============================================================================
// READABILITY & BACK-ROW LEGIBILITY AUDITOR
// ============================================================================

export function auditDeckReadability(state: DeckState): DeckReadabilityIssue[] {
  const issues: DeckReadabilityIssue[] = [];
  state.slides.forEach((slide, idx) => {
    const wordsText = [
      slide.title,
      slide.subtitle,
      ...slide.bullets,
      ...(slide.leftColumnBullets || []),
      ...(slide.rightColumnBullets || []),
      slide.quoteCallout?.quote || '',
    ].join(' ');
    const wordCount = wordsText.trim() ? wordsText.trim().split(/\s+/).length : 0;

    if (wordCount > 70) {
      issues.push({
        id: `ri_words_${slide.id}`,
        slideId: slide.id,
        slideIndex: idx,
        slideTitle: slide.title,
        severity: 'warning',
        message: `Dense slide (${wordCount} words — target ≤70 words for back-row legibility).`,
      });
    }
    if (slide.title.trim().length > 85) {
      issues.push({
        id: `ri_title_${slide.id}`,
        slideId: slide.id,
        slideIndex: idx,
        slideTitle: slide.title,
        severity: 'warning',
        message: 'Headline exceeds 85 characters; consider tightening to one scannable line.',
      });
    }
    if (!slide.speakerNotes.trim()) {
      issues.push({
        id: `ri_notes_${slide.id}`,
        slideId: slide.id,
        slideIndex: idx,
        slideTitle: slide.title,
        severity: 'info',
        message: 'Missing speaker notes for presenter handoff.',
      });
    }
    if (slide.layout === 'portal' && !slide.portal?.sceneId) {
      issues.push({
        id: `ri_portal_${slide.id}`,
        slideId: slide.id,
        slideIndex: idx,
        slideTitle: slide.title,
        severity: 'info',
        message: 'Live portal uses fallback auto-link; pick an explicit workspace board.',
      });
    }
    if ((slide.status || 'draft') === 'draft') {
      issues.push({
        id: `ri_status_${slide.id}`,
        slideId: slide.id,
        slideIndex: idx,
        slideTitle: slide.title,
        severity: 'info',
        message: 'Slide workflow status is still Draft.',
      });
    }
  });
  return issues;
}

// ============================================================================
// PRESENTER STEP-BUILD SEQUENCER
// ============================================================================

export function getPresentableSlides(slides: DeckSlide[]): DeckSlide[] {
  const visible = slides.filter((s) => !s.hidden);
  return visible.length > 0 ? visible : slides;
}

export function getSlideBuildStepCount(slide: DeckSlide): number {
  const maxCanvasOrder = (slide.elements || []).reduce((max, el) => {
    if (!el.animation || el.animation.enter === 'none') return max;
    if ((el.animation.trigger || 'on-click') !== 'on-click') return max;
    return Math.max(max, Math.max(0, el.animation.order || 0));
  }, 0);
  if (!slide.stepBuildEnabled) return Math.max(1, maxCanvasOrder);
  if (slide.layout === 'metrics') return Math.max(1, slide.metrics.length, maxCanvasOrder);
  if (slide.layout === 'comparison') return Math.max(slide.poll?.enabled ? 3 : 2, maxCanvasOrder);
  if (slide.bullets.length > 0) return Math.max(1, slide.bullets.length, maxCanvasOrder);
  return Math.max(1, maxCanvasOrder);
}

export function advancePresenterStep(
  slides: DeckSlide[],
  currentSlideIdx: number,
  currentBuildStep: number,
  delta: 1 | -1
): { slideIdx: number; buildStep: number } {
  const deck = getPresentableSlides(slides);
  if (deck.length === 0) return { slideIdx: 0, buildStep: 1 };
  const clampedIdx = Math.max(0, Math.min(deck.length - 1, currentSlideIdx));
  const currentSlide = deck[clampedIdx];
  const maxSteps = getSlideBuildStepCount(currentSlide);

  if (delta === 1) {
    if (currentBuildStep < maxSteps) {
      return { slideIdx: clampedIdx, buildStep: currentBuildStep + 1 };
    }
    if (clampedIdx < deck.length - 1) {
      return { slideIdx: clampedIdx + 1, buildStep: 1 };
    }
    return { slideIdx: clampedIdx, buildStep: maxSteps };
  }

  if (currentBuildStep > 1) {
    return { slideIdx: clampedIdx, buildStep: currentBuildStep - 1 };
  }
  if (clampedIdx > 0) {
    const prevIdx = clampedIdx - 1;
    return { slideIdx: prevIdx, buildStep: getSlideBuildStepCount(deck[prevIdx]) };
  }
  return { slideIdx: 0, buildStep: 1 };
}

// ============================================================================
// LIVE CALQUE PORTAL RESOLVER (PULLS LIVE DATA FROM ANY OF THE 8 STUDIOS)
// ============================================================================

export function isDarkColorHex(rawColor?: string): boolean {
  if (!rawColor) return false;
  const c = rawColor.trim().toLowerCase();
  if (!c || c === 'transparent') return false;
  let r = 255;
  let g = 255;
  let b = 255;
  if (c.startsWith('#')) {
    const hex = c.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else if (hex.length >= 6) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
    }
  } else {
    const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (!m) return false;
    r = Number(m[1]);
    g = Number(m[2]);
    b = Number(m[3]);
  }
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return false;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum < 0.46;
}

export function resolveLivePortalSummary(scene: SceneDocument | undefined): LivePortalSummary | null {
  if (!scene) return null;
  const appId = resolveSceneSubApp(scene);
  const appName = SUB_APP_DEFINITIONS[appId]?.name || 'Calque';
  const headlineStats: string[] = [];
  const previewItems: { label: string; meta: string; color: string }[] = [];

  const sd = scene.studioData as Record<string, any> | undefined;

  if (appId === 'plan' && sd?.plan?.items) {
    const items = (sd.plan.items as any[]).filter((i) => i.status !== 'triage');
    const done = items.filter((i) => i.status === 'shipped').length;
    const pts = items.reduce((s, i) => s + (Number(i.points ?? i.effortPoints) || 0), 0);
    headlineStats.push(`${items.length} work items`, `${done} shipped`, `${pts} pts`);
    const milestones = items.filter((i) => i.kind === 'milestone').slice(0, 2);
    const nonMilestones = items.filter((i) => i.kind !== 'milestone').slice(0, 6 - milestones.length);
    const featured = [...nonMilestones, ...milestones].slice(0, 6);
    for (const item of featured) {
      const startW = Number(item.startWeek ?? 0);
      const durW = Math.max(1, Number(item.durationWeeks ?? 2));
      const endW = item.endWeek !== undefined ? Number(item.endWeek) : startW + durW;
      const itemPts = Number(item.points ?? item.effortPoints ?? 0);
      const prefix = item.kind === 'milestone' ? '◆ ' : item.key ? `${item.key} · ` : '';
      previewItems.push({
        label: `${prefix}${item.title}`,
        meta: `${item.owner || 'Unassigned'} · W${startW + 1}–W${endW} · ${itemPts}p`,
        color: item.kind === 'milestone' ? '#fef3c7' : item.status === 'shipped' ? '#dcfce7' : '#d8e6f8',
      });
    }
  } else if (appId === 'frame' && sd?.frame?.artboards) {
    const boards = sd.frame.artboards as any[];
    const edges = (sd.frame.edges as any[]) || [];
    headlineStats.push(`${boards.length} artboards`, `${edges.length} prototype links`);
    for (const ab of boards.slice(0, 4)) {
      previewItems.push({
        label: ab.name,
        meta: `${ab.width}×${ab.height} · ${(ab.nodes || []).length} layers`,
        color: '#e4dcf7',
      });
    }
  } else if (appId === 'flow' && sd?.flow?.nodes) {
    const lanes = (sd.flow.lanes as any[]) || [];
    const nodes = sd.flow.nodes as any[];
    const totalMins = nodes.reduce((s, n) => s + (Number(n.durationMinutes) || 0), 0);
    headlineStats.push(`${lanes.length} swimlanes`, `${nodes.length} BPMN steps`, `${totalMins}m total`);
    for (const n of nodes.slice(0, 5)) {
      previewItems.push({
        label: n.label,
        meta: `${n.durationMinutes}m · ${n.automated ? 'Auto' : 'Manual'}`,
        color: '#c8e6cd',
      });
    }
  } else if (appId === 'atlas' && sd?.atlas?.nodes) {
    const nodes = sd.atlas.nodes as any[];
    const criteria = (sd.atlas.criteria as any[]) || [];
    headlineStats.push(`${nodes.length} map nodes`, `${criteria.length} decision criteria`);
    for (const n of nodes.slice(0, 5)) {
      previewItems.push({
        label: n.title,
        meta: `${n.owner} · ${n.status}`,
        color: n.color || '#f4ecd6',
      });
    }
  } else if (appId === 'architect') {
    const shapes = (scene.elements || []).filter((e) => !e.isDeleted);
    const nodes = shapes.filter((e) => e.c4Title?.trim() || (e.type !== 'arrow' && e.type !== 'line' && e.text?.trim()));
    const connectors = shapes.filter((e) => e.type === 'arrow' || e.type === 'line');
    const pageCount = Array.isArray(scene.pages) && scene.pages.length > 0 ? scene.pages.length : 1;
    headlineStats.push(
      `${nodes.length} C4/cloud nodes`,
      `${connectors.length} links`,
      `${pageCount} ${pageCount === 1 ? 'diagram' : 'diagrams'}`
    );
    for (const el of nodes.slice(0, 6)) {
      const label = (el.c4Title || el.text || 'Service Node').split('\n')[0].slice(0, 42);
      const extra = el as unknown as { cloudService?: string; c4Kind?: string };
      const tech = el.c4Technology || extra.cloudService || extra.c4Kind || el.type;
      previewItems.push({
        label,
        meta: tech,
        color:
          el.backgroundColor && el.backgroundColor !== 'transparent'
            ? el.backgroundColor
            : '#f3c9b6',
      });
    }
  } else if (appId === 'workshop') {
    const shapes = (scene.elements || []).filter((e) => !e.isDeleted);
    const stickies = shapes.filter((e) => e.type === 'sticky' || (e.text?.trim() && e.backgroundColor && e.backgroundColor !== 'transparent'));
    const totalVotes = shapes.reduce((sum, e) => sum + (Number((e as any).votes) || 0), 0);
    headlineStats.push(`${stickies.length} sticky cards`, `${totalVotes} dot votes`, `${shapes.length} objects`);
    for (const el of (stickies.length > 0 ? stickies : shapes.filter((e) => e.text?.trim())).slice(0, 6)) {
      previewItems.push({
        label: (el.text || 'Sticky Note').split('\n')[0].slice(0, 42),
        meta: (el as any).votes ? `${(el as any).votes} votes` : el.type,
        color:
          el.backgroundColor && el.backgroundColor !== 'transparent'
            ? el.backgroundColor
            : '#fef3c7',
      });
    }
  } else if (appId === 'sketch') {
    const shapes = (scene.elements || []).filter((e) => !e.isDeleted);
    const framesOrBoxes = shapes.filter((e) => e.type === 'rectangle' || e.type === 'diamond' || e.type === 'ellipse' || e.type === 'frame');
    const connectors = shapes.filter((e) => e.type === 'arrow' || e.type === 'line');
    const labeled = shapes.filter((e) => e.text?.trim());
    headlineStats.push(
      `${framesOrBoxes.length} wireframe shapes`,
      `${connectors.length} connectors`,
      `${labeled.length} labeled notes`
    );
    for (const el of labeled.slice(0, 6)) {
      previewItems.push({
        label: el.text!.split('\n')[0].slice(0, 42),
        meta: el.type === 'text' ? 'Callout' : el.type,
        color:
          el.backgroundColor && el.backgroundColor !== 'transparent'
            ? el.backgroundColor
            : '#dceeb1',
      });
    }
  } else {
    const shapes = (scene.elements || []).filter((e) => !e.isDeleted);
    headlineStats.push(`${shapes.length} live canvas objects`, `Updated ${scene.updatedAt}`);
    for (const el of shapes.filter((e) => e.text?.trim()).slice(0, 6)) {
      previewItems.push({
        label: el.text!.split('\n')[0].slice(0, 42),
        meta: el.type,
        color:
          el.backgroundColor && el.backgroundColor !== 'transparent'
            ? el.backgroundColor
            : '#f4ecd6',
      });
    }
  }

  return {
    sceneId: scene.id,
    title: scene.title,
    appName,
    appId,
    updatedAt: scene.updatedAt,
    headlineStats,
    previewItems,
    elementCount: (scene.elements || []).filter((e) => !e.isDeleted).length,
  };
}

// ============================================================================
// AI STORYTELLER & MERGERS (LIVE WORKSPACE + GEMINI INTERACTIONS API)
// ============================================================================

export function generateDeckFromWorkspaceScenes(
  deckTitle: string,
  allScenes: SceneDocument[],
  currentSceneId: string,
  selectedBoardIds?: string[]
): DeckState {
  const candidates = allScenes.filter(
    (s) => !s.isTrashed && s.id !== currentSceneId
  );
  const chosenBoards =
    selectedBoardIds && selectedBoardIds.length > 0
      ? selectedBoardIds
          .map((id) => candidates.find((c) => c.id === id))
          .filter((b): b is SceneDocument => Boolean(b))
      : candidates.slice(0, 8);
  const slides: DeckSlide[] = [
    {
      id: `ds_ai_cover_${Date.now().toString(36)}`,
      layout: 'title',
      surface: 'paper',
      transition: 'fade',
      status: 'review',
      owner: 'Workspace Lead',
      kicker: 'AI Storyteller · Auto-Compiled From Live Workspace',
      title: deckTitle,
      subtitle: `Connected directly to ${chosenBoards.length} live Calque boards across your workspace.`,
      bullets: chosenBoards.slice(0, 5).map((s) => `${SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name}: ${s.title}`),
      metrics: [],
      speakerNotes: 'Auto-generated executive narrative pulling live snapshots from active workspace boards.',
      stepBuildEnabled: false,
    },
  ];

  chosenBoards.forEach((board, idx) => {
    const appName = SUB_APP_DEFINITIONS[resolveSceneSubApp(board)].name;
    slides.push({
      id: `ds_ai_p_${idx + 1}_${Date.now().toString(36)}`,
      layout: 'portal',
      surface: idx % 2 === 0 ? 'cream' : 'paper',
      transition: 'scale',
      status: 'review',
      owner: 'Workspace Lead',
      kicker: `${String(idx + 1).padStart(2, '0')} · Live ${appName} Portal`,
      title: board.title,
      subtitle: `Live workspace portal synced with ${appName} · Updated ${board.updatedAt}.`,
      bullets: [],
      metrics: [],
      portal: {
        sceneId: board.id,
        caption: `${appName} — ${board.title}`,
        zoomPct: 100,
      },
      speakerNotes: `Walk stakeholders through the live ${appName} board "${board.title}".`,
      stepBuildEnabled: false,
    });
  });

  slides.push({
    id: `ds_ai_close_${Date.now().toString(36)}`,
    layout: 'closing',
    surface: 'ink',
    transition: 'fade',
    status: 'draft',
    owner: 'Workspace Lead',
    kicker: 'Decisions & Alignment',
    title: 'Next Steps & Owners',
    subtitle: 'All updates made in linked boards remain automatically reflected in this deck.',
    bullets: [
      'Confirm owners and sprint milestones in Calque Plan',
      'Share branded Review Room link with executive stakeholders',
    ],
    metrics: [],
    speakerNotes: 'Confirm next steps and wrap up.',
    stepBuildEnabled: true,
  });

  return {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    brandKit: { ...DEFAULT_BRAND_KIT },
    reviewRoom: {
      roomId: `room_${Date.now().toString(36)}`,
      title: `${deckTitle} Review Room`,
      subtitle: 'Live workspace presentation & connected boards',
      ctaLabel: 'Open Workspace',
      linkedBoardIds: chosenBoards.map((b) => b.id),
    },
    slides,
    walkthroughChapters: [],
    aspectRatio: '16:9',
  };
}

export interface AiDeckStorytellerPayload {
  deckTitle?: string;
  slides: {
    layout: DeckSlideLayout;
    surface?: DeckSlideSurface;
    kicker?: string;
    title: string;
    subtitle?: string;
    bullets?: string[];
    metrics?: { label: string; value: string; delta: string }[];
    portalSceneId?: string;
    chartTitle?: string;
    chartCsv?: string;
    speakerNotes?: string;
  }[];
}

export function applyAiDeckStorytellerResult(
  prevState: DeckState,
  payload: AiDeckStorytellerPayload
): DeckState {
  if (!payload || !Array.isArray(payload.slides) || payload.slides.length === 0) {
    return prevState;
  }
  const allowedLayouts: DeckSlideLayout[] = [
    'title',
    'split',
    'metrics',
    'portal',
    'comparison',
    'chart',
    'word-cloud',
    'code-quote',
    'closing',
  ];
  const stamp = Date.now().toString(36);
  const slides: DeckSlide[] = payload.slides.slice(0, 12).map((item, idx) => {
    const layout = allowedLayouts.includes(item.layout) ? item.layout : 'split';
    const id = `ds_ai_${stamp}_${idx}`;
    const base = buildSlideTemplateDefaults(layout, idx + 1);
    return {
      ...base,
      id,
      layout,
      surface:
        item.surface === 'ink' || item.surface === 'cream' || item.surface === 'paper'
          ? item.surface
          : layout === 'closing'
          ? 'ink'
          : idx % 2 === 1
          ? 'cream'
          : 'paper',
      status: 'review',
      kicker: item.kicker || `${String(idx + 1).padStart(2, '0')} · AI Storyteller`,
      title: item.title || base.title,
      subtitle: item.subtitle || '',
      bullets: Array.isArray(item.bullets) ? item.bullets.slice(0, 5) : base.bullets,
      metrics:
        layout === 'metrics' && Array.isArray(item.metrics) && item.metrics.length > 0
          ? item.metrics.slice(0, 3).map((m, mi) => ({
              id: `${id}_m${mi}`,
              label: m.label || `KPI ${mi + 1}`,
              value: m.value || '—',
              delta: m.delta || '',
            }))
          : base.metrics,
      portal:
        layout === 'portal' && item.portalSceneId
          ? { sceneId: item.portalSceneId, caption: item.title, zoomPct: 100 }
          : base.portal,
      chartData:
        layout === 'chart' && item.chartCsv
          ? parseChartCsv(item.chartCsv, 'bar')
          : base.chartData,
      speakerNotes: item.speakerNotes || '',
    };
  });

  return {
    ...prevState,
    slides,
  };
}

// ============================================================================
// OOXML POWERPOINT (.PPTX) REAL BINARY CODEC (EXPORT & IMPORT VIA FFLATE)
// ============================================================================

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function buildPptxTextParagraphs(lines: string[], fontSizeHalfPts: number, colorHex: string, bold = false): string {
  const safeLines = lines.length > 0 ? lines : [' '];
  return safeLines
    .map(
      (line) => `<a:p><a:r><a:rPr lang="en-US" sz="${fontSizeHalfPts}" ${
        bold ? 'b="1"' : ''
      } dirty="0"><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill></a:rPr><a:t>${escapeXml(
        line
      )}</a:t></a:r></a:p>`
    )
    .join('');
}

function buildPptxShapeXml(
  shapeId: number,
  name: string,
  x: number,
  y: number,
  cx: number,
  cy: number,
  paragraphsXml: string,
  fillHex?: string,
  borderHex?: string
): string {
  const fillXml = fillHex
    ? `<a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill>`
    : '<a:noFill/>';
  const lnXml = borderHex
    ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${borderHex}"/></a:solidFill></a:ln>`
    : '<a:ln><a:noFill/></a:ln>';
  return `<p:sp>
  <p:nvSpPr><p:cNvPr id="${shapeId}" name="${escapeXml(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
  <p:spPr>
    <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
    <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom>
    ${fillXml}
    ${lnXml}
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" lIns="137160" tIns="91440" rIns="137160" bIns="91440"/>
    <a:lstStyle/>
    ${paragraphsXml}
  </p:txBody>
</p:sp>`;
}

function summarizeSlideBodyLinesForPptx(
  slide: DeckSlide,
  sceneById: Map<string, SceneDocument>
): string[] {
  const lines: string[] = [];
  if (slide.subtitle) lines.push(slide.subtitle);
  if (slide.metrics.length > 0) {
    slide.metrics.forEach((m) => lines.push(`${m.label}: ${m.value} (${m.delta})`));
  }
  if (slide.chartData && slide.chartData.rows.length > 0) {
    lines.push(
      `Chart (${slide.chartData.chartType}): ${slide.chartData.seriesNames.join(' / ')}`
    );
    slide.chartData.rows.forEach((r) => {
      lines.push(`• ${r.label}: ${r.values.join(' | ')}${slide.chartData?.unit ? ` ${slide.chartData.unit}` : ''}`);
    });
  }
  if (slide.wordCloudEntries && slide.wordCloudEntries.length > 0) {
    lines.push(
      'Top Word Cloud Themes: ' +
        slide.wordCloudEntries
          .filter((e) => !e.hidden)
          .sort((a, b) => b.count - a.count)
          .slice(0, 8)
          .map((e) => `${e.word} (${e.count})`)
          .join(', ')
    );
  }
  if (slide.portal?.sceneId) {
    const portal = resolveLivePortalSummary(sceneById.get(slide.portal.sceneId));
    if (portal) {
      lines.push(`Live ${portal.appName} Portal: ${portal.title} — ${portal.headlineStats.join(' · ')}`);
    }
  }
  if (slide.leftColumnTitle || slide.rightColumnTitle) {
    if (slide.leftColumnTitle) {
      lines.push(slide.leftColumnTitle);
      (slide.leftColumnBullets || []).forEach((b) => lines.push(`• ${b}`));
    }
    if (slide.rightColumnTitle) {
      lines.push(slide.rightColumnTitle);
      (slide.rightColumnBullets || []).forEach((b) => lines.push(`• ${b}`));
    }
  }
  if (slide.poll?.enabled) {
    lines.push(`Poll: ${slide.poll.question}`);
    slide.poll.options.forEach((o) => lines.push(`• ${o.label}: ${o.votes} votes`));
  }
  if (slide.quoteCallout?.quote) {
    lines.push(`"${slide.quoteCallout.quote}" — ${slide.quoteCallout.author}`);
  }
  if (slide.codeBlock?.code) {
    lines.push(`[${slide.codeBlock.language}] ${slide.codeBlock.code.replace(/\n/g, ' ')}`);
  }
  slide.bullets.forEach((b) => lines.push(`• ${b}`));
  return lines;
}

export function exportDeckToPptxBytes(
  title: string,
  state: DeckState,
  allScenes: SceneDocument[] = []
): Uint8Array {
  const slides = state.slides.length > 0 ? state.slides : createDefaultDeckState().slides;
  const sceneById = new Map(allScenes.map((s) => [s.id, s]));
  const files: Record<string, Uint8Array> = {};
  const size = getDeckCanvasSize(state);

  const slideContentTypes: string[] = [];
  const notesContentTypes: string[] = [];
  const presRels: string[] = [
    `<Relationship Id="rIdMaster1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
    `<Relationship Id="rIdTheme1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>`,
  ];
  const sldIdLst: string[] = [];

  slides.forEach((slide, idx) => {
    const num = idx + 1;
    const isInk = slide.surface === 'ink';
    const bgHex = isInk ? '0A0A0B' : slide.surface === 'cream' ? 'F7F7F5' : 'FFFFFF';
    const fgHex = isInk ? 'FFFFFF' : '000000';
    const mutedHex = isInk ? 'A1A1AA' : '52525B';
    const cardHex = isInk ? '141416' : slide.surface === 'cream' ? 'FFFFFF' : 'F7F7F5';
    const borderHex = isInk ? '2A2A2E' : 'E6E6E6';

    const shapes: string[] = [];
    // Kicker
    shapes.push(
      buildPptxShapeXml(
        2,
        'Kicker',
        685800,
        457200,
        10820400,
        365760,
        buildPptxTextParagraphs([slide.kicker || `Slide ${num}`], 1100, mutedHex, true)
      )
    );
    // Title
    shapes.push(
      buildPptxShapeXml(
        3,
        'Headline',
        685800,
        914400,
        10820400,
        1097280,
        buildPptxTextParagraphs([slide.title], 2800, fgHex, true)
      )
    );

    const bodyLines = summarizeSlideBodyLinesForPptx(slide, sceneById);
    if (slide.metrics.length > 0 && slide.layout === 'metrics') {
      slide.metrics.slice(0, 3).forEach((m, mi) => {
        const cardX = 685800 + mi * 3657600;
        const cardParagraphs =
          buildPptxTextParagraphs([m.label], 1100, mutedHex, true) +
          buildPptxTextParagraphs([m.value], 2600, fgHex, true) +
          buildPptxTextParagraphs([m.delta], 1100, mutedHex, false);
        shapes.push(
          buildPptxShapeXml(
            4 + mi,
            `Metric ${mi + 1}`,
            cardX,
            2377440,
            3429000,
            1920240,
            cardParagraphs,
            cardHex,
            borderHex
          )
        );
      });
      if (slide.bullets.length > 0) {
        shapes.push(
          buildPptxShapeXml(
            8,
            'Bullets',
            685800,
            4572000,
            10820400,
            1600200,
            buildPptxTextParagraphs(slide.bullets.map((b) => `• ${b}`), 1400, fgHex)
          )
        );
      }
    } else {
      shapes.push(
        buildPptxShapeXml(
          4,
          'Body',
          685800,
          2194560,
          10820400,
          3931920,
          buildPptxTextParagraphs(bodyLines, 1500, fgHex),
          cardHex,
          borderHex
        )
      );
    }

    // Footer
    shapes.push(
      buildPptxShapeXml(
        10,
        'Footer',
        685800,
        6217920,
        10820400,
        320040,
        buildPptxTextParagraphs(
          [`${state.brandKit.footerText || 'Calque Deck'} · ${num} / ${slides.length}`],
          1000,
          mutedHex
        )
      )
    );

    const effectiveSlide = resolveEffectiveSlide(slide, state);
    const canvas = effectiveSlide.elements ? exportCanvasSlide(effectiveSlide, num, files, escapeXml) : null;
    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${canvas?.background || bgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${(canvas?.shapes ?? shapes).join('\n      ')}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;

    const notesText = slide.speakerNotes.trim() || `Slide ${num}: ${slide.title}`;
    const notesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    ${buildPptxShapeXml(
      2,
      'Speaker Notes',
      685800,
      914400,
      5486400,
      4572000,
      buildPptxTextParagraphs(notesText.split('\n'), 1200, '000000')
    )}
  </p:spTree></p:cSld>
</p:notes>`;

    files[`ppt/slides/slide${num}.xml`] = strToU8(slideXml);
    files[`ppt/slides/_rels/slide${num}.xml.rels`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${num}.xml"/>
  ${canvas?.relationships || ''}
</Relationships>`
    );

    files[`ppt/notesSlides/notesSlide${num}.xml`] = strToU8(notesXml);
    files[`ppt/notesSlides/_rels/notesSlide${num}.xml.rels`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${num}.xml"/>
</Relationships>`
    );

    slideContentTypes.push(
      `<Override PartName="/ppt/slides/slide${num}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );
    notesContentTypes.push(
      `<Override PartName="/ppt/notesSlides/notesSlide${num}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
    );
    presRels.push(
      `<Relationship Id="rIdSlide${num}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${num}.xml"/>`
    );
    sldIdLst.push(`<p:sldId id="${256 + idx}" r:id="rIdSlide${num}"/>`);
  });

  files['[Content_Types].xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${['png', 'jpeg', 'gif', 'webp'].map(ext => `<Default Extension="${ext}" ContentType="image/${ext}"/>`).join('')}
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideContentTypes.join('\n  ')}
  ${notesContentTypes.join('\n  ')}
  ${Object.keys(files).filter((p) => /^ppt\/charts\/chart\d+\.xml$/i.test(p)).map((p) => `<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('\n  ')}
</Types>`
  );

  files['_rels/.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  files['ppt/presentation.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdLst.join('')}</p:sldIdLst>
  <p:sldSz cx="${Math.round(size.width * 9525)}" cy="${Math.round(size.height * 9525)}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  files['ppt/_rels/presentation.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels.join('\n  ')}
</Relationships>`
  );

  files['ppt/slideMasters/slideMaster1.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rIdLayout1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rIdTheme1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  files['ppt/slideLayouts/slideLayout1.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`
  );

  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  files['ppt/theme/theme1.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${escapeXml(title || 'Calque Theme')}">
  <a:themeElements>
    <a:clrScheme name="Calque">
      <a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="141416"/></a:dk2><a:lt2><a:srgbClr val="F7F7F5"/></a:lt2>
      <a:accent1><a:srgbClr val="000000"/></a:accent1><a:accent2><a:srgbClr val="16A34A"/></a:accent2>
      <a:accent3><a:srgbClr val="D97706"/></a:accent3><a:accent4><a:srgbClr val="DC2626"/></a:accent4>
      <a:accent5><a:srgbClr val="52525B"/></a:accent5><a:accent6><a:srgbClr val="71717A"/></a:accent6>
      <a:hlink><a:srgbClr val="000000"/></a:hlink><a:folHlink><a:srgbClr val="52525B"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Calque">
      <a:majorFont><a:latin typeface="Plus Jakarta Sans"/></a:majorFont>
      <a:minorFont><a:latin typeface="Plus Jakarta Sans"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Calque"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  return zipSync(files, { level: 6 });
}

function extractXmlShapeLines(xml: string): string[][] {
  const shapeBlocks = xml.match(/<p:sp\b[\s\S]*?<\/p:sp>/g) || [];
  const shapes: string[][] = [];
  for (const sp of shapeBlocks) {
    const paragraphs = sp.match(/<a:p\b[\s\S]*?<\/a:p>/g) || [];
    const lines: string[] = [];
    for (const p of paragraphs) {
      const texts = Array.from(p.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
        unescapeXml(m[1])
      );
      const line = texts.join('').trim();
      if (line) lines.push(line);
    }
    if (lines.length > 0) shapes.push(lines);
  }
  if (shapes.length === 0) {
    const allTexts = Array.from(xml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g))
      .map((m) => unescapeXml(m[1]).trim())
      .filter(Boolean);
    if (allTexts.length > 0) shapes.push(allTexts);
  }
  return shapes;
}

export function importPptxBytesToDeck(bytes: Uint8Array, fileName = 'Imported.pptx'): DeckState {
  const archive = unzipSync(bytes);
  const slidePaths = Object.keys(archive)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(/slide(\d+)/i.exec(a)?.[1] || 0);
      const nb = Number(/slide(\d+)/i.exec(b)?.[1] || 0);
      return na - nb;
    });

  if (slidePaths.length === 0) {
    throw new Error('No slides found inside PPTX archive (expected ppt/slides/slide*.xml).');
  }

  const stamp = Date.now().toString(36);
  const canvas = pptxCanvas(archive, slidePaths);
  const importedSlides: DeckSlide[] = canvas.paths.map((slidePath, idx) => {
    const numMatch = /slide(\d+)\.xml$/i.exec(slidePath);
    const slideNum = numMatch ? numMatch[1] : String(idx + 1);
    const slideXml = strFromU8(archive[slidePath]);
    const shapes = extractXmlShapeLines(slideXml);
    const flatLines = shapes.flat().filter((l) => !/calque deck · \d+ \/ \d+/i.test(l));

    // Check linked notesSlide via .rels or numbering
    const relPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
    let notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    if (archive[relPath]) {
      const relXml = strFromU8(archive[relPath]);
      const notesTarget = /Target="([^"]*notesSlide\d+\.xml)"/i.exec(relXml)?.[1];
      if (notesTarget) {
        notesPath = notesTarget.replace(/^\.\.\//, 'ppt/');
      }
    }
    const speakerNotes = archive[notesPath]
      ? extractXmlShapeLines(strFromU8(archive[notesPath]))
          .flat()
          .filter((l) => !/^\d+$/.test(l))
          .join('\n')
      : '';

    const hasExplicitKicker = flatLines.length >= 3 && flatLines[0].length < 48;
    const kicker = hasExplicitKicker ? flatLines[0] : `Slide ${idx + 1} · PPTX Import`;
    const title = (hasExplicitKicker ? flatLines[1] : flatLines[0]) || `Imported Slide ${idx + 1}`;
    const bodyRaw = hasExplicitKicker ? flatLines.slice(2) : flatLines.slice(1);
    const cleanedBody = bodyRaw.map((l) => l.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean);

    const layout: DeckSlideLayout =
      idx === 0
        ? 'title'
        : idx === slidePaths.length - 1 && /next steps|decision|closing|thank/i.test(title)
        ? 'closing'
        : 'split';

    return {
      id: `ds_pptx_${stamp}_${idx}`,
      ...canvas.convert(slidePath),
      layout,
      surface: layout === 'closing' ? 'ink' : idx % 2 === 1 ? 'cream' : 'paper',
      transition: 'fade',
      status: 'review',
      owner: 'Imported',
      kicker,
      title,
      subtitle: cleanedBody[0] && cleanedBody.length > 1 ? cleanedBody[0] : '',
      bullets: (cleanedBody.length > 1 ? cleanedBody.slice(1) : cleanedBody).slice(0, 6),
      metrics: [],
      speakerNotes,
      stepBuildEnabled: layout !== 'title',
    };
  });

  const cleanTitle = fileName.replace(/\.pptx$/i, '').replace(/[_-]+/g, ' ').trim();
  return {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    brandKit: { ...DEFAULT_BRAND_KIT },
    reviewRoom: {
      roomId: `room_pptx_${stamp}`,
      title: cleanTitle || 'Imported Presentation Room',
      subtitle: 'Imported from PowerPoint (.pptx)',
      ctaLabel: 'Open Workspace',
      linkedBoardIds: [],
    },
    slides: importedSlides,
    canvasWidth: canvas.canvasWidth,
    canvasHeight: canvas.canvasHeight,
    walkthroughChapters: [],
    aspectRatio: '16:9',
  };
}

export function importMarkdownToDeck(mdText: string): DeckState {
  const chunks = mdText
    .split(/^---\s*$/m)
    .map((c) => c.trim())
    .filter(Boolean);
  const stamp = Date.now().toString(36);
  const slides: DeckSlide[] = (chunks.length > 0 ? chunks : ['# Imported Markdown Deck']).map(
    (chunk, idx) => {
      const lines = chunk.split(/\r?\n/);
      let title = `Slide ${idx + 1}`;
      let kicker = `${String(idx + 1).padStart(2, '0')} · Markdown Slide`;
      const bullets: string[] = [];
      const noteLines: string[] = [];
      let subtitle = '';

      for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;
        if (/^#{1,3}\s+/.test(line)) {
          title = line.replace(/^#{1,3}\s+/, '').replace(/^Slide\s+\d+:\s*/i, '');
        } else if (line.startsWith('>')) {
          noteLines.push(line.replace(/^>\s*(\*\*Speaker Notes:\*\*\s*)?/i, '').trim());
        } else if (/^[-*•]\s+/.test(line)) {
          bullets.push(line.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim());
        } else if (!subtitle) {
          subtitle = line;
        } else {
          bullets.push(line);
        }
      }

      const layout: DeckSlideLayout =
        idx === 0 ? 'title' : idx === chunks.length - 1 ? 'closing' : 'split';

      return {
        id: `ds_md_${stamp}_${idx}`,
        layout,
        surface: layout === 'closing' ? 'ink' : idx % 2 === 1 ? 'cream' : 'paper',
        transition: 'fade',
        status: 'draft',
        owner: 'Author',
        kicker,
        title,
        subtitle,
        bullets,
        metrics: [],
        speakerNotes: noteLines.join('\n'),
        stepBuildEnabled: layout !== 'title',
      };
    }
  );

  return {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    brandKit: { ...DEFAULT_BRAND_KIT },
    reviewRoom: {
      roomId: `room_md_${stamp}`,
      title: slides[0]?.title || 'Markdown Deck',
      subtitle: 'Imported from Markdown',
      ctaLabel: 'Open Workspace',
      linkedBoardIds: [],
    },
    slides,
    walkthroughChapters: [],
    aspectRatio: '16:9',
  };
}

// ============================================================================
// POST-SESSION AUDIENCE ENGAGEMENT EXPORT (CSV & MARKDOWN)
// ============================================================================

export function exportEngagementToCsv(
  title: string,
  slides: DeckSlide[],
  qaQuestions: DeckLiveQaQuestion[] = []
): string {
  const rows: string[][] = [['Section', 'Slide', 'Item', 'Count / Votes', 'Status']];
  slides.forEach((s, idx) => {
    const label = `S${idx + 1}: ${s.title}`;
    if (s.poll?.enabled) {
      s.poll.options.forEach((o) => {
        rows.push(['Poll', label, o.label, String(o.votes), s.poll?.question || '']);
      });
    }
    if (s.wordCloudEntries) {
      s.wordCloudEntries.forEach((w) => {
        rows.push(['Word Cloud', label, w.word, String(w.count), w.hidden ? 'Hidden' : 'Visible']);
      });
    }
  });
  qaQuestions.forEach((q) => {
    rows.push([
      'Audience Q&A',
      title,
      `${q.author}: ${q.text}`,
      String(q.upvotes),
      q.answered ? 'Answered' : q.pinned ? 'Pinned' : 'Open',
    ]);
  });

  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

export function exportEngagementToMarkdown(
  title: string,
  slides: DeckSlide[],
  qaQuestions: DeckLiveQaQuestion[] = []
): string {
  const lines: string[] = [`# ${title} — Audience Engagement Summary`, ''];
  slides.forEach((s, idx) => {
    if (s.poll?.enabled) {
      lines.push(`## Poll (Slide ${idx + 1}): ${s.poll.question}`);
      const total = s.poll.options.reduce((sum, o) => sum + o.votes, 0);
      s.poll.options.forEach((o) => {
        const pct = total > 0 ? Math.round((o.votes / total) * 100) : 0;
        lines.push(`- **${o.label}**: ${o.votes} votes (${pct}%)`);
      });
      lines.push('');
    }
    if (s.wordCloudEntries && s.wordCloudEntries.length > 0) {
      lines.push(`## Word Cloud (Slide ${idx + 1}): ${s.title}`);
      s.wordCloudEntries
        .filter((e) => !e.hidden)
        .sort((a, b) => b.count - a.count)
        .forEach((e) => lines.push(`- ${e.word} (${e.count})`));
      lines.push('');
    }
  });
  if (qaQuestions.length > 0) {
    lines.push('## Audience Q&A Transcript');
    qaQuestions
      .slice()
      .sort((a, b) => b.upvotes - a.upvotes)
      .forEach((q) => {
        const tag = q.answered ? ' [Answered]' : q.pinned ? ' [Pinned]' : '';
        lines.push(`- **${q.upvotes} upvotes** · *${q.author}*${tag}: ${q.text}`);
      });
  }
  return lines.join('\n');
}

// ============================================================================
// STANDALONE INTERACTIVE HTML, MARKDOWN HANDOUT & PREVIEW SYNC
// ============================================================================

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportDeckToMarkdownHandout(title: string, state: DeckState): string {
  const lines: string[] = [`# ${title}`, ''];
  state.slides.forEach((slide, idx) => {
    lines.push(`## Slide ${idx + 1}: ${slide.title}${slide.hidden ? ' *(Hidden)*' : ''}`);
    if (slide.subtitle) lines.push('', slide.subtitle);
    if (slide.metrics.length > 0) {
      lines.push('');
      slide.metrics.forEach((m) => lines.push(`- **${m.label}**: ${m.value} (${m.delta})`));
    }
    if (slide.chartData && slide.chartData.rows.length > 0) {
      lines.push('');
      slide.chartData.rows.forEach((r) =>
        lines.push(`- **${r.label}**: ${r.values.join(', ')}`)
      );
    }
    if (slide.bullets.length > 0) {
      lines.push('');
      slide.bullets.forEach((b) => lines.push(`- ${b}`));
    }
    if (slide.speakerNotes.trim()) {
      lines.push('', `> **Speaker Notes:** ${slide.speakerNotes.trim()}`);
    }
    lines.push('', '---', '');
  });
  return lines.join('\n');
}

export function exportDeckToStandaloneHtml(
  title: string,
  state: DeckState,
  allScenes: SceneDocument[]
): string {
  const visible = getPresentableSlides(state.slides);
  const sceneById = new Map(allScenes.map((s) => [s.id, s]));
  const sections = visible
    .map((slide, idx) => {
      const bg =
        slide.surface === 'ink'
          ? '#0a0a0b'
          : slide.surface === 'cream'
          ? '#f7f7f5'
          : '#ffffff';
      const fg = slide.surface === 'ink' ? '#ffffff' : '#000000';
      const portalSummary = slide.portal?.sceneId
        ? resolveLivePortalSummary(sceneById.get(slide.portal.sceneId))
        : null;

      const metricsHtml =
        slide.metrics.length > 0
          ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:24px;">${slide.metrics
              .map(
                (m) =>
                  `<div style="border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:16px;"><div style="font-size:12px;opacity:.65;text-transform:uppercase">${escapeHtml(
                    m.label
                  )}</div><div style="font-size:32px;font-weight:700;margin-top:6px">${escapeHtml(
                    m.value
                  )}</div><div style="font-size:12px;opacity:.7;margin-top:4px">${escapeHtml(
                    m.delta
                  )}</div></div>`
              )
              .join('')}</div>`
          : '';

      const portalHtml = portalSummary
        ? `<div style="margin-top:24px;border:1px solid rgba(128,128,128,.3);border-radius:12px;padding:18px;"><div style="font-size:12px;opacity:.65;text-transform:uppercase">Live Calque Portal · ${escapeHtml(
            portalSummary.appName
          )}</div><div style="font-size:18px;font-weight:600;margin-top:4px">${escapeHtml(
            portalSummary.title
          )}</div><div style="font-size:13px;opacity:.75;margin-top:4px">${escapeHtml(
            portalSummary.headlineStats.join(' · ')
          )}</div></div>`
        : '';

      const chartHtml =
        slide.chartData && slide.chartData.rows.length > 0
          ? `<div style="margin-top:24px;border:1px solid rgba(128,128,128,.3);border-radius:12px;padding:18px;"><div style="font-size:12px;opacity:.65;text-transform:uppercase">Data Chart (${escapeHtml(
              slide.chartData.chartType
            )})</div><table style="width:100%;margin-top:8px;border-collapse:collapse;font-size:14px"><thead><tr><th style="text-align:left;padding:6px">Category</th>${slide.chartData.seriesNames
              .map((s) => `<th style="text-align:right;padding:6px">${escapeHtml(s)}</th>`)
              .join('')}</tr></thead><tbody>${slide.chartData.rows
              .map(
                (r) =>
                  `<tr><td style="padding:6px;border-top:1px solid rgba(128,128,128,.2)">${escapeHtml(
                    r.label
                  )}</td>${r.values
                    .map(
                      (v) =>
                        `<td style="text-align:right;padding:6px;border-top:1px solid rgba(128,128,128,.2)">${v}</td>`
                    )
                    .join('')}</tr>`
              )
              .join('')}</tbody></table></div>`
          : '';

      const bulletsHtml =
        slide.bullets.length > 0
          ? `<ul style="margin-top:20px;padding-left:20px;line-height:1.7">${slide.bullets
              .map((b) => `<li>${escapeHtml(b)}</li>`)
              .join('')}</ul>`
          : '';

      if (slide.elements && slide.elements.length > 0) {
        const bgStyle = slide.backgroundGradient
          ? `linear-gradient(${slide.backgroundGradient.angle}deg,${slide.backgroundGradient.from},${slide.backgroundGradient.to})`
          : slide.backgroundColor || bg;
        const elsHtml = [...slide.elements]
          .filter((el) => !el.hidden)
          .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
          .map((el) => {
            const box = `position:absolute;left:${(el.x / 1280 * 100).toFixed(2)}%;top:${(el.y / 720 * 100).toFixed(2)}%;width:${(el.width / 1280 * 100).toFixed(2)}%;height:${(el.height / 720 * 100).toFixed(2)}%;opacity:${((el.opacity ?? 100) / 100).toFixed(2)};${el.rotation ? `transform:rotate(${el.rotation}deg);` : ''}`;
            if (el.kind === 'text') {
              return `<div style="${box}font-family:'${escapeHtml(el.fontFamily || 'DM Sans')}',sans-serif;font-size:${Math.round((el.fontSize || 32) * 0.78)}px;font-weight:${el.fontWeight || 400};${el.italic ? 'font-style:italic;' : ''}color:${escapeHtml(el.color || '#181a1f')};text-align:${el.align || 'left'};line-height:${el.lineHeight ?? 1.15};white-space:pre-wrap;">${escapeHtml(el.text || '')}</div>`;
            }
            if (el.kind === 'image' && el.src) {
              return `<img src="${escapeHtml(el.src)}" alt="${escapeHtml(el.alt || '')}" style="${box}object-fit:${el.objectFit || 'contain'};border-radius:${el.borderRadius ?? 0}px;" />`;
            }
            if (el.kind === 'shape') {
              const sbg = el.gradient ? `linear-gradient(${el.gradient.angle}deg,${el.gradient.from},${el.gradient.to})` : escapeHtml(el.fill || '#e8ecfb');
              return `<div style="${box}background:${sbg};border-radius:${el.shapeType === 'circle' ? '50%' : `${el.borderRadius ?? 12}px`};display:flex;align-items:center;justify-content:center;color:${escapeHtml(el.color || '#181a1f')};">${escapeHtml(el.label || '')}</div>`;
            }
            if (el.kind === 'link') {
              const href = el.link?.type === 'url' ? escapeHtml(el.link.target) : '#';
              return `<a href="${href}" style="${box}background:${escapeHtml(el.fill || '#181a1f')};color:${escapeHtml(el.color || '#ffffff')};border-radius:999px;display:flex;align-items:center;justify-content:center;text-decoration:none;font-weight:500;">${escapeHtml(el.text || 'Open')}</a>`;
            }
            return '';
          })
          .join('');
        return `<section class="slide" data-idx="${idx}" style="display:${idx === 0 ? 'block' : 'none'};position:relative;background:${bgStyle};width:100vw;height:100vh;overflow:hidden;box-sizing:border-box;">${elsHtml}${slide.speakerNotes.trim() ? `<aside class="notes" style="display:none">${escapeHtml(slide.speakerNotes)}</aside>` : ''}</section>`;
      }

      return `<section class="slide" data-idx="${idx}" style="display:${
        idx === 0 ? 'flex' : 'none'
      };background:${bg};color:${fg};flex-direction:column;justify-content:center;padding:64px;height:100vh;box-sizing:border-box;">
        <div style="font-family:monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.6">${escapeHtml(
          slide.kicker
        )}</div>
        <h1 style="font-size:44px;line-height:1.12;margin:12px 0 0;max-width:960px">${escapeHtml(
          slide.title
        )}</h1>
        ${
          slide.subtitle
            ? `<p style="font-size:19px;opacity:.75;max-width:780px;margin-top:14px">${escapeHtml(
                slide.subtitle
              )}</p>`
            : ''
        }
        ${metricsHtml}${portalHtml}${chartHtml}${bulletsHtml}
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)} — Calque Deck</title>
<style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;overflow:hidden}.nav{position:fixed;bottom:18px;right:24px;display:flex;gap:8px;font-family:monospace;font-size:12px}.nav button{padding:6px 12px;border-radius:8px;border:1px solid #d4d4d8;background:#fff;cursor:pointer}</style>
</head>
<body>
${sections}
<div class="nav"><button onclick="go(-1)">← Prev</button><span id="ctr" style="align-self:center;padding:0 6px;background:rgba(255,255,255,.85);border-radius:6px">1 / ${visible.length}</span><button onclick="go(1)">Next →</button></div>
<script>let i=0;const s=document.querySelectorAll('.slide');function go(d){s[i].style.display='none';i=Math.max(0,Math.min(s.length-1,i+d));s[i].style.display='flex';document.getElementById('ctr').textContent=(i+1)+' / '+s.length;}window.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key===' ')go(1);if(e.key==='ArrowLeft')go(-1);});</script>
</body>
</html>`;
}

export function syncDeckToPreviewElements(
  title: string,
  state: DeckState
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [
    createExcalidrawElement({
      id: 'deck_preview_title',
      type: 'text',
      x: 40,
      y: 20,
      width: 440,
      height: 28,
      text: `${title} (${state.slides.length} slides)`,
      fontSize: 18,
      strokeColor: '#000000',
    }),
  ];

  state.slides.slice(0, 6).forEach((slide, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    elements.push(
      createExcalidrawElement({
        id: `deck_prev_${slide.id}`,
        type: 'rectangle',
        x: 40 + col * 240,
        y: 66 + row * 150,
        width: 220,
        height: 128,
        backgroundColor:
          slide.surface === 'ink'
            ? '#1b1b1f'
            : slide.surface === 'cream'
            ? '#f4ecd6'
            : '#d8e6f8',
        strokeColor: '#000000',
        strokeWidth: 1,
        text: `${idx + 1}. ${slide.title}`,
        fontSize: 12,
        roundness: true,
      })
    );
  });

  return elements;
}

// ============================================================================
// REAL MULTI-PAGE 16:9 VECTOR PDF EXPORT (%PDF-1.4, ZERO EXTERNAL DEPS)
// ============================================================================

function toPdfAscii(value: string): string {
  return String(value || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2212/g, '-')
    .replace(/\u00d7/g, 'x')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7e]/g, ' ');
}

function pdfEscapeText(value: string): string {
  return toPdfAscii(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapPdfLines(text: string, maxChars: number): string[] {
  const clean = toPdfAscii(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function exportDeckToPdfBytes(
  title: string,
  state: DeckState,
  allScenes: SceneDocument[] = []
): Uint8Array {
  const slides = getPresentableSlides(state.slides);
  const activeSlides = slides.length > 0 ? slides : createDefaultDeckState().slides;
  const sceneById = new Map(allScenes.map((s) => [s.id, s]));

  // PDF Objects:
  // 1: Catalog
  // 2: Pages
  // 3: Helvetica (/F1)
  // 4: Helvetica-Bold (/F2)
  // 5: Courier (/F3)
  // 6..: Pairs of (Page object, Content stream object) per slide
  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  // Placeholder slots 1..5
  objects.push('');
  objects.push('');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

  const W = 960;
  const H = 540; // Exact 16:9

  activeSlides.forEach((slide, idx) => {
    const isInk = slide.surface === 'ink';
    const bgRgb = isInk
      ? '0.039 0.039 0.043'
      : slide.surface === 'cream'
      ? '0.969 0.969 0.961'
      : '1.000 1.000 1.000';
    const fgRgb = isInk ? '1.000 1.000 1.000' : '0.000 0.000 0.000';
    const mutedRgb = isInk ? '0.680 0.680 0.720' : '0.420 0.420 0.450';
    const cardRgb = isInk
      ? '0.086 0.086 0.094'
      : slide.surface === 'cream'
      ? '1.000 1.000 1.000'
      : '0.969 0.969 0.961';
    const borderRgb = isInk ? '0.200 0.200 0.220' : '0.880 0.880 0.880';

    const ops: string[] = [];
    const drawText = (
      font: 'F1' | 'F2' | 'F3',
      size: number,
      x: number,
      y: number,
      rgb: string,
      text: string
    ) => {
      ops.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscapeText(text)}) Tj ET`);
    };
    const drawBox = (x: number, y: number, w: number, h: number, fill: string, stroke?: string) => {
      ops.push(`${fill} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
      if (stroke) {
        ops.push(`0.75 w ${stroke} RG ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
      }
    };

    // Full 16:9 Slide background
    drawBox(0, 0, W, H, bgRgb);

    // Kicker + Brand + Counter
    const logo = state.brandKit.logoLabel ? `${state.brandKit.logoLabel} / ` : '';
    drawText('F3', 10, 56, 492, mutedRgb, `${logo}${slide.kicker || `SLIDE ${idx + 1}`}`.slice(0, 90));
    drawText(
      'F3',
      10,
      852,
      492,
      mutedRgb,
      `${String(idx + 1).padStart(2, '0')} / ${String(activeSlides.length).padStart(2, '0')}`
    );

    // Headline
    const titleSize = slide.layout === 'title' ? 30 : 24;
    const titleLines = wrapPdfLines(slide.title, slide.layout === 'title' ? 46 : 56).slice(0, 3);
    let cursorY = slide.layout === 'title' ? 370 : 448;
    titleLines.forEach((line) => {
      drawText('F2', titleSize, 56, cursorY, fgRgb, line);
      cursorY -= titleSize * 1.25;
    });

    // Subtitle
    if (slide.subtitle) {
      const subLines = wrapPdfLines(slide.subtitle, 82).slice(0, 2);
      cursorY -= 4;
      subLines.forEach((line) => {
        drawText('F1', 13, 56, cursorY, mutedRgb, line);
        cursorY -= 18;
      });
    }

    // Layout-specific structured body
    if (slide.layout === 'metrics' && slide.metrics.length > 0) {
      const cardY = cursorY - 125;
      const cardW = 268;
      slide.metrics.slice(0, 3).forEach((m, mi) => {
        const cx = 56 + mi * 288;
        drawBox(cx, cardY, cardW, 108, cardRgb, borderRgb);
        drawText('F3', 9.5, cx + 16, cardY + 84, mutedRgb, m.label.slice(0, 32));
        drawText('F2', 26, cx + 16, cardY + 46, fgRgb, m.value.slice(0, 14));
        drawText('F3', 10, cx + 16, cardY + 18, mutedRgb, m.delta.slice(0, 34));
      });
      cursorY = cardY - 26;
    } else if (slide.layout === 'comparison') {
      const colH = slide.poll?.enabled ? 128 : 196;
      const colY = cursorY - colH - 12;
      drawBox(56, colY, 412, colH, cardRgb, borderRgb);
      drawBox(492, colY, 412, colH, cardRgb, borderRgb);
      drawText('F3', 10.5, 72, colY + colH - 24, fgRgb, (slide.leftColumnTitle || 'OPTION A').slice(0, 44));
      (slide.leftColumnBullets || []).slice(0, 4).forEach((b, bi) => {
        drawText('F1', 11.5, 72, colY + colH - 48 - bi * 20, fgRgb, `* ${b.slice(0, 56)}`);
      });
      drawText('F3', 10.5, 508, colY + colH - 24, fgRgb, (slide.rightColumnTitle || 'OPTION B').slice(0, 44));
      (slide.rightColumnBullets || []).slice(0, 4).forEach((b, bi) => {
        drawText('F1', 11.5, 508, colY + colH - 48 - bi * 20, fgRgb, `* ${b.slice(0, 56)}`);
      });
      if (slide.poll?.enabled) {
        const pollY = colY - 96;
        drawBox(56, pollY, 848, 82, cardRgb, borderRgb);
        drawText('F2', 11, 72, pollY + 58, fgRgb, slide.poll.question.slice(0, 88));
        const totalVotes = Math.max(1, slide.poll.options.reduce((s, o) => s + o.votes, 0));
        slide.poll.options.slice(0, 4).forEach((opt, oi) => {
          const pct = Math.round((opt.votes / totalVotes) * 100);
          drawText(
            'F1',
            10,
            72 + (oi % 2) * 420,
            pollY + 34 - Math.floor(oi / 2) * 18,
            mutedRgb,
            `${opt.label.slice(0, 34)} - ${pct}% (${opt.votes})`
          );
        });
      }
    } else if (slide.layout === 'portal') {
      const portalSummary = slide.portal?.sceneId
        ? resolveLivePortalSummary(sceneById.get(slide.portal.sceneId))
        : null;
      const boxY = 86;
      const boxH = Math.max(140, cursorY - boxY - 12);
      drawBox(56, boxY, 848, boxH, cardRgb, borderRgb);
      if (portalSummary) {
        drawText(
          'F3',
          10,
          74,
          boxY + boxH - 24,
          mutedRgb,
          `LIVE ${portalSummary.appName.toUpperCase()} PORTAL · ${portalSummary.headlineStats.join(' · ')}`.slice(0, 96)
        );
        drawText('F2', 15, 74, boxY + boxH - 48, fgRgb, portalSummary.title.slice(0, 72));
        portalSummary.previewItems.slice(0, 6).forEach((item, pi) => {
          const col = pi % 2;
          const row = Math.floor(pi / 2);
          const ix = 74 + col * 412;
          const iy = boxY + boxH - 102 - row * 56;
          if (iy > boxY + 14) {
            drawBox(ix, iy, 396, 46, bgRgb, borderRgb);
            drawText('F2', 11, ix + 12, iy + 27, fgRgb, item.label.slice(0, 44));
            drawText('F3', 9.5, ix + 12, iy + 10, mutedRgb, item.meta.slice(0, 48));
          }
        });
      } else {
        drawText('F1', 12, 74, boxY + boxH / 2, mutedRgb, slide.portal?.caption || 'Live Calque Board Portal');
      }
    } else if (slide.layout === 'chart' && slide.chartData) {
      const boxY = 92;
      const boxH = Math.max(140, cursorY - boxY - 12);
      drawBox(56, boxY, 848, boxH, cardRgb, borderRgb);
      drawText(
        'F3',
        10,
        74,
        boxY + boxH - 24,
        mutedRgb,
        `CHART (${slide.chartData.chartType.toUpperCase()}): ${slide.chartData.seriesNames.join(' / ')}`
      );
      slide.chartData.rows.slice(0, 6).forEach((r, ri) => {
        drawText(
          'F1',
          12,
          74,
          boxY + boxH - 54 - ri * 28,
          fgRgb,
          `${r.label}: ${r.values.join(' / ')}${slide.chartData?.unit ? ` ${slide.chartData.unit}` : ''}`
        );
      });
    } else if (slide.layout === 'word-cloud' && slide.wordCloudEntries) {
      const boxY = 96;
      const boxH = Math.max(120, cursorY - boxY - 12);
      drawBox(56, boxY, 848, boxH, cardRgb, borderRgb);
      const summary = slide.wordCloudEntries
        .filter((e) => !e.hidden)
        .sort((a, b) => b.count - a.count)
        .slice(0, 12)
        .map((e) => `${e.word} (${e.count})`)
        .join('  |  ');
      wrapPdfLines(summary, 78).forEach((line, li) => {
        drawText('F2', 14, 76, boxY + boxH - 44 - li * 26, fgRgb, line);
      });
    } else if (slide.layout === 'code-quote') {
      const boxY = 96;
      const boxH = Math.max(120, cursorY - boxY - 12);
      drawBox(56, boxY, 848, boxH, cardRgb, borderRgb);
      let lineY = boxY + boxH - 36;
      if (slide.quoteCallout?.quote) {
        wrapPdfLines(`"${slide.quoteCallout.quote}"`, 74).slice(0, 3).forEach((l) => {
          drawText('F2', 14, 76, lineY, fgRgb, l);
          lineY -= 22;
        });
        drawText('F3', 10.5, 76, lineY, mutedRgb, `-- ${slide.quoteCallout.author}`);
        lineY -= 26;
      }
      if (slide.codeBlock?.code) {
        slide.codeBlock.code.split('\n').slice(0, 5).forEach((cl) => {
          drawText('F3', 10.5, 76, lineY, fgRgb, cl.slice(0, 86));
          lineY -= 16;
        });
      }
    }

    // Standard Bullets (for title / split / metrics / closing)
    if (slide.bullets.length > 0 && slide.layout !== 'comparison') {
      let by = Math.min(cursorY - 8, 250);
      slide.bullets.slice(0, 5).forEach((b, bi) => {
        if (by > 72) {
          const text = slide.layout === 'title' ? b : `${String(bi + 1).padStart(2, '0')}.  ${b}`;
          wrapPdfLines(text, 82).slice(0, 2).forEach((line) => {
            if (by > 72) {
              drawText('F1', 12.5, 56, by, fgRgb, line);
              by -= 20;
            }
          });
          by -= 4;
        }
      });
    }

    // Footer bar
    const footerLeft = `${state.brandKit.footerText || title || 'Calque Deck'}`.slice(0, 72);
    const footerRight = `${slide.owner ? `${slide.owner} · ` : ''}${slide.transition}`.slice(0, 32);
    drawText('F3', 9.5, 56, 32, mutedRgb, footerLeft);
    drawText('F3', 9.5, 760, 32, mutedRgb, footerRight);

    const streamStr = ops.join('\n');
    const pageObjId = objects.length + 1;
    const streamObjId = objects.length + 2;
    pageObjectIds.push(pageObjId);

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${streamObjId} 0 R >>`
    );
    objects.push(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream`);
  });

  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`;

  // Assemble PDF with exact byte offsets
  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let bytePos = chunks[0].length;

  objects.forEach((body, idx) => {
    offsets.push(bytePos);
    const entry = `${idx + 1} 0 obj\n${body}\nendobj\n`;
    chunks.push(entry);
    bytePos += entry.length;
  });

  const xrefOffset = bytePos;
  const xrefLines = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
  ];
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(xrefLines.join(''), trailer);

  return strToU8(chunks.join(''));
}

// ============================================================================
// AI-NATIVE DECK ENGINE HELPERS (COPILOT PATCH, SVG SANITIZER, BUDGET, METRICS)
// ============================================================================

export function sanitizeDeckSvg(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let out = raw.trim();
  if (!out) return '';
  // Strip dangerous tags and blocks
  out = out.replace(/<(script|foreignObject|iframe|object|embed|link|meta|style)[\s\S]*?<\/\1>/gi, '');
  out = out.replace(/<(script|foreignObject|iframe|object|embed|link|meta|base)[^>]*\/?>/gi, '');
  // Strip inline event handlers
  out = out.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Strip javascript: / vbscript: / data:text/html URIs
  out = out.replace(/(href|xlink:href|src)\s*=\s*("|\')\s*(javascript:|vbscript:|data:\s*text\/html)[\s\S]*?\2/gi, '$1=""');
  if (!/^<svg[\s>]/i.test(out)) return '';
  return out.slice(0, 12000);
}

export interface DeckSpeakingBudget {
  totalWords: number;
  totalSeconds: number;
  perSlide: Array<{ slideId: string; words: number; seconds: number }>;
  formattedTotal: string;
}

export function computeDeckSpeakingBudget(
  slides: DeckSlide[],
  wordsPerMinute = 130
): DeckSpeakingBudget {
  const wpm = Math.max(80, wordsPerMinute);
  let totalWords = 0;
  let totalSeconds = 0;
  const perSlide = slides
    .filter((s) => !s.hidden)
    .map((s) => {
      const words = s.speakerNotes.trim() ? s.speakerNotes.trim().split(/\s+/).length : 0;
      const seconds = Math.max(15, Math.round((words / wpm) * 60));
      totalWords += words;
      totalSeconds += seconds;
      return { slideId: s.id, words, seconds };
    });
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return {
    totalWords,
    totalSeconds,
    perSlide,
    formattedTotal: mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`,
  };
}

export function resetDeckSlidePollVotes(state: DeckState, slideId: string): DeckState {
  return {
    ...state,
    slides: state.slides.map((s) => {
      if (s.id !== slideId) return s;
      return {
        ...s,
        poll: s.poll
          ? {
              ...s.poll,
              revealed: false,
              options: s.poll.options.map((o) => ({ ...o, votes: 0 })),
              ratingScores: s.poll.ratingScores ? [0, 0, 0, 0, 0] : undefined,
            }
          : s.poll,
        wordCloudEntries: s.wordCloudEntries ? [] : s.wordCloudEntries,
      };
    }),
  };
}

export function extractDeckWorkspaceMetrics(
  allScenes: SceneDocument[],
  excludeSceneId?: string
): string {
  const lines: string[] = [];
  allScenes
    .filter((s) => !s.isTrashed && s.id !== excludeSceneId)
    .slice(0, 10)
    .forEach((s) => {
      const sd = (s.studioData || {}) as {
        plan?: { issues?: Array<{ status?: string; arrImpact?: number; key?: string; title?: string }> };
        schema?: { nodes?: Array<{ name?: string; title?: string; monthlyCost?: number }> };
        atlas?: { nodes?: Array<{ title?: string; healthStatus?: string; monthlyCostUsd?: number }> };
        frame?: { artboards?: Array<{ name?: string }> };
      };
      if (sd.plan && Array.isArray(sd.plan.issues) && sd.plan.issues.length > 0) {
        const done = sd.plan.issues.filter((i) => i.status === 'done').length;
        const arr = sd.plan.issues.reduce((sum, i) => sum + (Number(i.arrImpact) || 0), 0);
        lines.push(`Plan "${s.title}": ${sd.plan.issues.length} issues (${done} done)${arr > 0 ? `, $${Math.round(arr / 1000)}k ARR impact` : ''}`);
      } else if (sd.schema && Array.isArray(sd.schema.nodes) && sd.schema.nodes.length > 0) {
        const cost = sd.schema.nodes.reduce((sum, n) => sum + (Number(n.monthlyCost) || 0), 0);
        lines.push(`Schema "${s.title}": ${sd.schema.nodes.length} nodes${cost > 0 ? `, ~$${Math.round(cost)}/mo` : ''}`);
      } else if (sd.atlas && Array.isArray(sd.atlas.nodes) && sd.atlas.nodes.length > 0) {
        const outages = sd.atlas.nodes.filter((n) => n.healthStatus === 'outage').length;
        const cost = sd.atlas.nodes.reduce((sum, n) => sum + (Number(n.monthlyCostUsd) || 0), 0);
        lines.push(`Atlas "${s.title}": ${sd.atlas.nodes.length} nodes${outages > 0 ? `, ${outages} outage` : ''}${cost > 0 ? `, $${Math.round(cost)}/mo` : ''}`);
      } else if (sd.frame && Array.isArray(sd.frame.artboards) && sd.frame.artboards.length > 0) {
        lines.push(`Frame "${s.title}": ${sd.frame.artboards.length} screens (${sd.frame.artboards.slice(0, 3).map((a) => a.name).join(', ')})`);
      } else if (s.title) {
        lines.push(`Board "${s.title}"`);
      }
    });
  return lines.join('\n').slice(0, 2400);
}

export interface DeckAiEditPatch {
  summary: string;
  updateSlides?: Array<{
    id?: string;
    layout?: DeckSlideLayout;
    surface?: DeckSlideSurface;
    kicker?: string;
    title?: string;
    subtitle?: string;
    bullets?: string[];
    metrics?: Array<{ label: string; value: string; delta: string }>;
    tableData?: { headers: string[]; rows: string[][] };
    customSvg?: string;
    speakerNotes?: string;
  }>;
  addSlides?: Array<{
    layout: DeckSlideLayout;
    surface?: DeckSlideSurface;
    kicker?: string;
    title: string;
    subtitle?: string;
    bullets?: string[];
    metrics?: Array<{ label: string; value: string; delta: string }>;
    tableData?: { headers: string[]; rows: string[][] };
    customSvg?: string;
    speakerNotes?: string;
  }>;
  removeSlideIds?: string[];
}

export interface DeckAiPatchResult {
  nextState: DeckState;
  summary: string;
  delta: {
    addedSlides: number;
    updatedSlides: number;
    removedSlides: number;
  };
}

export function applyDeckAiEditPatch(
  state: DeckState,
  patch: DeckAiEditPatch,
  activeSlideId?: string
): DeckAiPatchResult {
  let nextSlides = [...state.slides];
  let addedSlides = 0;
  let updatedSlides = 0;
  let removedSlides = 0;

  if (Array.isArray(patch.updateSlides)) {
    nextSlides = nextSlides.map((slide) => {
      const upd = patch.updateSlides!.find(
        (u) => (u.id && u.id === slide.id) || (!u.id && activeSlideId && slide.id === activeSlideId)
      );
      if (!upd) return slide;
      updatedSlides += 1;
      const cleanSvg = typeof upd.customSvg === 'string' ? sanitizeDeckSvg(upd.customSvg) : undefined;
      return {
        ...slide,
        layout: upd.layout || slide.layout,
        surface: upd.surface || slide.surface,
        kicker: typeof upd.kicker === 'string' ? upd.kicker.slice(0, 60) : slide.kicker,
        title: typeof upd.title === 'string' && upd.title.trim() ? upd.title.trim().slice(0, 140) : slide.title,
        subtitle: typeof upd.subtitle === 'string' ? upd.subtitle.slice(0, 280) : slide.subtitle,
        bullets: Array.isArray(upd.bullets)
          ? upd.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
          : slide.bullets,
        metrics: Array.isArray(upd.metrics) && upd.metrics.length > 0
          ? upd.metrics.slice(0, 4).map((m, i) => ({
              id: `dm_ai_${Date.now().toString(36)}_${i}`,
              label: String(m.label || 'Metric').slice(0, 40),
              value: String(m.value || '—').slice(0, 24),
              delta: String(m.delta || '').slice(0, 32),
            }))
          : slide.metrics,
        tableData: upd.tableData && Array.isArray(upd.tableData.headers) && Array.isArray(upd.tableData.rows)
          ? {
              headers: upd.tableData.headers.slice(0, 6).map((h) => String(h).slice(0, 32)),
              rows: upd.tableData.rows.slice(0, 8).map((r) =>
                Array.isArray(r) ? r.slice(0, 6).map((c) => String(c).slice(0, 48)) : []
              ),
            }
          : slide.tableData,
        customSvg: cleanSvg !== undefined ? cleanSvg || undefined : slide.customSvg,
        speakerNotes: typeof upd.speakerNotes === 'string' ? upd.speakerNotes.slice(0, 2000) : slide.speakerNotes,
      };
    });
  }

  if (Array.isArray(patch.addSlides)) {
    const ts = Date.now().toString(36);
    const additions: DeckSlide[] = [];
    patch.addSlides.slice(0, 6).forEach((s, idx) => {
      if (!s || typeof s.title !== 'string' || !s.title.trim()) return;
      const cleanSvg = typeof s.customSvg === 'string' ? sanitizeDeckSvg(s.customSvg) : '';
      addedSlides += 1;
      additions.push({
        id: `ds_ai_${ts}_${idx}`,
        layout: s.layout || 'split',
        surface: s.surface || 'paper',
        transition: 'fade',
        status: 'draft',
        kicker: (s.kicker || 'AI Draft').slice(0, 60),
        title: s.title.trim().slice(0, 140),
        subtitle: (s.subtitle || '').slice(0, 280),
        bullets: Array.isArray(s.bullets)
          ? s.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
          : [],
        metrics: Array.isArray(s.metrics)
          ? s.metrics.slice(0, 4).map((m, mi) => ({
              id: `dm_ai_${ts}_${idx}_${mi}`,
              label: String(m.label || 'Metric').slice(0, 40),
              value: String(m.value || '—').slice(0, 24),
              delta: String(m.delta || '').slice(0, 32),
            }))
          : [],
        tableData: s.tableData && Array.isArray(s.tableData.headers) && Array.isArray(s.tableData.rows)
          ? {
              headers: s.tableData.headers.slice(0, 6).map((h) => String(h).slice(0, 32)),
              rows: s.tableData.rows.slice(0, 8).map((r) =>
                Array.isArray(r) ? r.slice(0, 6).map((c) => String(c).slice(0, 48)) : []
              ),
            }
          : null,
        customSvg: cleanSvg || undefined,
        speakerNotes: typeof s.speakerNotes === 'string' ? s.speakerNotes.slice(0, 2000) : '',
        stepBuildEnabled: (s.layout || 'split') !== 'title',
      });
    });
    if (additions.length > 0) {
      const insertAt = activeSlideId
        ? Math.max(0, nextSlides.findIndex((sl) => sl.id === activeSlideId) + 1)
        : nextSlides.length;
      nextSlides.splice(insertAt, 0, ...additions);
    }
  }

  if (Array.isArray(patch.removeSlideIds) && nextSlides.length > 1) {
    for (const rid of patch.removeSlideIds) {
      if (nextSlides.length <= 1) break;
      const before = nextSlides.length;
      nextSlides = nextSlides.filter((sl) => sl.id !== rid);
      if (nextSlides.length < before) removedSlides += 1;
    }
  }

  return {
    nextState: { ...state, slides: nextSlides },
    summary: patch.summary || 'Applied AI edits to Deck',
    delta: { addedSlides, updatedSlides, removedSlides },
  };
}


