import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookmarkPlus,
  Check,
  CloudUpload,
  Copy,
  Film,
  Frame,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Link2,
  ListTree,
  Mic,
  MoreHorizontal,
  Music,
  Palette,
  Pencil,
  Plus,
  QrCode,
  Search,
  Shapes,
  Shuffle,
  Sparkles,
  Star,
  Table2,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  DECK_STARTER_MEDIA,
  DECK_THEME_PRESETS,
  createDeckCanvasElement,
  shuffleDeckPalette,
  type DeckCanvasElement,
  type DeckChartType,
  type DeckFontFamily,
  type DeckShapeType,
  type DeckSlide,
  type DeckSlideLayout,
  type DeckState,
} from '../../utils/deckEngine';
import {
  DECK_DIAGRAM_CATALOG,
  type DeckDiagramId,
  buildDeckDiagramElements,
} from '../../utils/deckDiagrams';
import { DeckDiagramThumbSvg } from './DeckDiagramThumbSvgs';
import { PillScrollStrip } from './controls/PillScrollStrip';
import { SectionHeader } from './controls/SectionHeader';
import { AssetCard } from './controls/AssetCard';
import { ColorSwatchChip } from './controls/ColorSwatchChip';
import {
  BUILT_IN_DECK_COMPONENTS,
  type ReusableDeckComponent,
  deleteCustomDeckComponent,
  duplicateCustomDeckComponent,
  instantiateDeckComponent,
  loadCustomDeckComponents,
  renameCustomDeckComponent,
  saveSelectionAsComponent,
} from '../../utils/deckComponents';
import {
  DECK_TEMPLATE_COLLECTIONS,
  type DeckTemplateCollection,
  adaptSlideToDeckStyle,
  buildDeckStateFromCollection,
} from '../../utils/deckTemplates';
import {
  DECK_BACKGROUND_PRESETS,
  DECK_PHOTO_FRAME_PRESETS,
  type DeckBackgroundPreset,
  type DeckMediaItem,
  type DeckMediaKind,
  searchLocalDeckMedia,
} from '../../utils/deckMediaCatalog';
import { authorizedFetch } from '../../services/clientAuth';
import {
  type NamedDeckBrandKit,
  applyBrandKitToDeckState,
  loadNamedBrandKits,
  saveNamedBrandKits,
} from '../../utils/deckBrandKits';
import type { SceneDocument } from '../../types/excalidraw';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { DECK_VECTOR_ICONS } from './DeckVectorIcons';
import { getDeckFontCss } from '../../utils/deckFonts';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Input,
  SkeletonCardGrid,
} from '../ui';

export type DeckAssetsTab = 'templates' | 'diagrams' | 'charts' | 'blocks' | 'brand';
export type DeckToolRailTab =
  | 'design'
  | 'elements'
  | 'text'
  | 'charts'
  | 'brand'
  | 'media'
  | 'uploads';

const FAVORITE_TEMPLATES_KEY = 'calque_deck_fav_templates_v1';
const RECENT_TEMPLATES_KEY = 'calque_deck_recent_templates_v1';

function loadStoredStringList(key: string): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function saveStoredStringList(key: string, items: string[]): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // ignore storage errors
  }
}

function setDragAssetPayload(
  e: React.DragEvent,
  payload: {
    kind: 'element' | 'elements' | 'template-slide' | 'media' | 'photo-frame';
    element?: Partial<DeckCanvasElement>;
    elements?: DeckCanvasElement[];
    src?: string;
    alt?: string;
    slide?: DeckSlide;
  }
) {
  try {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/x-calque-deck-asset', JSON.stringify(payload));
  } catch {
    // ignore drag data errors
  }
}

interface DeckAssetsDrawerProps {
  activeTab: DeckToolRailTab | null;
  onSelectTab: (tab: DeckToolRailTab | null) => void;
  deckState: DeckState;
  activeSlide: DeckSlide;
  selectedElements: DeckCanvasElement[];
  canvasWidth: number;
  canvasHeight: number;
  layersActive?: boolean;
  outlineActive?: boolean;
  onOpenLayers?: () => void;
  onToggleOutline?: () => void;
  onInsertElements: (elements: DeckCanvasElement[], label: string) => void;
  onInsertChart: (chartType: DeckChartType) => void;
  onInsertTable: () => void;
  onInsertPortal?: () => void;
  onInsertTextPreset: (preset: {
    text: string;
    width: number;
    height: number;
    fontSize: number;
    fontWeight: 400 | 500 | 600 | 700;
    fontFamily: DeckFontFamily;
  }) => void;
  onInsertShape: (shapeType: DeckShapeType) => void;
  onInsertIcon: (iconId: string, label: string) => void;
  onInsertQr: () => void;
  onInsertLink: () => void;
  onInsertVideo: () => void;
  onTriggerImageUpload: () => void;
  onOpenAudioRecorder: () => void;
  onInsertStarterMedia: (src: string, label: string) => void;
  onSwitchLayout: (layout: DeckSlideLayout) => void;
  onApplyThemePreset: (presetId: string) => void;
  onInsertSlideFromTemplate: (slide: DeckSlide, matchStyle: boolean) => void;
  onApplyDeckState: (next: DeckState, label: string) => void;
  onNotify: (msg: string) => void;
  onApplyBackground?: (preset: DeckBackgroundPreset, applyAll: boolean) => void;
  onApplyAllTemplateSlides?: (
    slides: DeckSlide[],
    matchStyle: boolean,
    collection: DeckTemplateCollection
  ) => void;
  onToggleFavoriteTemplate?: (templateId: string) => void;
  onInsertPhotoFrame?: (elements: DeckCanvasElement[], label: string) => void;
  onSelectMasterSlide?: (masterId: string) => void;
  onInsertMediaItem?: (item: DeckMediaItem) => void;
  allScenes?: SceneDocument[];
  currentSceneId?: string;
}

const CHART_CARDS: { id: DeckChartType; label: string }[] = [
  { id: 'bar', label: 'Column' },
  { id: 'stacked_bar', label: 'Stacked' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'pie', label: 'Pie' },
  { id: 'donut', label: 'Donut' },
  { id: 'scatter', label: 'Scatter' },
  { id: 'radar', label: 'Radar' },
  { id: 'funnel', label: 'Funnel' },
  { id: 'waterfall', label: 'Waterfall' },
];

const SHAPE_TILES: { id: DeckShapeType; label: string; svg: React.ReactNode }[] = [
  { id: 'rect', label: 'Box', svg: <rect x="4" y="6" width="16" height="12" fill="currentColor" opacity="0.82" /> },
  { id: 'rounded', label: 'Card', svg: <rect x="4" y="6" width="16" height="12" rx="3" fill="currentColor" opacity="0.82" /> },
  { id: 'circle', label: 'Circle', svg: <circle cx="12" cy="12" r="7" fill="currentColor" opacity="0.82" /> },
  { id: 'triangle', label: 'Triangle', svg: <polygon points="12,4 20,19 4,19" fill="currentColor" opacity="0.82" /> },
  { id: 'diamond', label: 'Diamond', svg: <polygon points="12,3 20,12 12,21 4,12" fill="currentColor" opacity="0.82" /> },
  { id: 'star', label: 'Star', svg: <polygon points="12,3 14.8,8.8 21,9.7 16.5,14 17.6,20.2 12,17.2 6.4,20.2 7.5,14 3,9.7 9.2,8.8" fill="currentColor" opacity="0.82" /> },
  { id: 'pill', label: 'Pill', svg: <rect x="3" y="8" width="18" height="8" rx="4" fill="currentColor" opacity="0.82" /> },
  { id: 'arch', label: 'Arch', svg: <path d="M6 20V11a6 6 0 0 1 12 0v9z" fill="currentColor" opacity="0.82" /> },
  { id: 'bubble', label: 'Callout', svg: <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 3v-3H6a2 2 0 0 1-2-2z" fill="currentColor" opacity="0.82" /> },
  { id: 'badge', label: 'Badge', svg: <polygon points="12,2 15,6 20,6 19,11 22,15 17,17 15,22 12,19 9,22 7,17 2,15 5,11 4,6 9,6" fill="currentColor" opacity="0.82" /> },
  { id: 'line', label: 'Line', svg: <line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" shapeRendering="geometricPrecision" /> },
  { id: 'arrow', label: 'Arrow', svg: <path d="M4 12h15m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.65" fill="none" strokeLinecap="round" strokeLinejoin="round" shapeRendering="geometricPrecision" /> },
];

const FONT_PAIRINGS: {
  id: string;
  label: string;
  heading: string;
  body: string;
  hFont: DeckFontFamily;
  bFont: DeckFontFamily;
  hCss: string;
}[] = [
  { id: 'editorial', label: 'Editorial Serif', heading: 'Form & Clarity', body: 'Instrument Serif + DM Sans', hFont: 'Instrument Serif', bFont: 'DM Sans', hCss: "'Instrument Serif', Georgia, serif" },
  { id: 'swiss', label: 'Modern Product', heading: 'Ship with focus', body: 'IBM Plex Sans · Clean UI', hFont: 'IBM Plex Sans', bFont: 'DM Sans', hCss: "'IBM Plex Sans', sans-serif" },
  { id: 'technical', label: 'Systems Spec', heading: 'Q4 Architecture', body: 'JetBrains Mono + DM Sans', hFont: 'JetBrains Mono', bFont: 'DM Sans', hCss: "'JetBrains Mono', monospace" },
];

function ChartMiniPreview({ type }: { type: DeckChartType }) {
  return (
    <svg viewBox="0 0 80 46" className="w-full h-11" aria-hidden="true">
      {type === 'bar' && (
        <>
          <rect x="8" y="22" width="12" height="20" rx="2" fill="currentColor" opacity="0.35" />
          <rect x="25" y="10" width="12" height="32" rx="2" fill="var(--velum-accent-brand)" />
          <rect x="42" y="18" width="12" height="24" rx="2" fill="currentColor" opacity="0.55" />
          <rect x="59" y="6" width="12" height="36" rx="2" fill="var(--velum-accent-brand)" opacity="0.7" />
        </>
      )}
      {type === 'stacked_bar' && (
        <>
          <rect x="10" y="26" width="13" height="16" rx="1.5" fill="currentColor" opacity="0.4" />
          <rect x="10" y="16" width="13" height="9" rx="1.5" fill="var(--velum-accent-brand)" />
          <rect x="33" y="22" width="13" height="20" rx="1.5" fill="currentColor" opacity="0.4" />
          <rect x="33" y="8" width="13" height="13" rx="1.5" fill="var(--velum-accent-brand)" />
          <rect x="56" y="28" width="13" height="14" rx="1.5" fill="currentColor" opacity="0.4" />
          <rect x="56" y="14" width="13" height="13" rx="1.5" fill="var(--velum-accent-brand)" />
        </>
      )}
      {type === 'line' && (
        <polyline points="8,36 24,26 40,30 56,14 72,8" fill="none" stroke="var(--velum-accent-brand)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {type === 'area' && (
        <>
          <polygon points="8,42 8,32 24,22 40,26 56,12 72,8 72,42" fill="var(--velum-accent-brand)" opacity="0.18" />
          <polyline points="8,32 24,22 40,26 56,12 72,8" fill="none" stroke="var(--velum-accent-brand)" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {type === 'pie' && (
        <g transform="translate(40,23)">
          <circle r="17" fill="currentColor" opacity="0.18" />
          <path d="M0,0 L0,-17 A17,17 0 0,1 16,6 Z" fill="var(--velum-accent-brand)" />
          <path d="M0,0 L16,6 A17,17 0 0,1 -10,14 Z" fill="currentColor" opacity="0.5" />
        </g>
      )}
      {type === 'donut' && (
        <g transform="translate(40,23)">
          <circle r="14" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="7" />
          <circle r="14" fill="none" stroke="var(--velum-accent-brand)" strokeWidth="7" strokeDasharray="46 90" strokeLinecap="round" transform="rotate(-90)" />
        </g>
      )}
      {type === 'scatter' && (
        <>
          <circle cx="16" cy="34" r="3" fill="currentColor" opacity="0.4" />
          <circle cx="28" cy="24" r="4" fill="var(--velum-accent-brand)" opacity="0.75" />
          <circle cx="38" cy="28" r="3" fill="currentColor" opacity="0.5" />
          <circle cx="52" cy="14" r="4.5" fill="var(--velum-accent-brand)" />
          <circle cx="64" cy="18" r="3" fill="currentColor" opacity="0.55" />
        </>
      )}
      {type === 'radar' && (
        <g transform="translate(40,23)">
          <polygon points="0,-16 15,-5 9,14 -9,14 -15,-5" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
          <polygon points="0,-13 11,-3 6,9 -8,10 -12,-4" fill="var(--velum-accent-brand)" fillOpacity="0.28" stroke="var(--velum-accent-brand)" strokeWidth="1.5" />
        </g>
      )}
      {type === 'funnel' && (
        <>
          <rect x="10" y="6" width="60" height="7" rx="2" fill="var(--velum-accent-brand)" />
          <rect x="18" y="16" width="44" height="7" rx="2" fill="var(--velum-accent-brand)" opacity="0.72" />
          <rect x="26" y="26" width="28" height="7" rx="2" fill="var(--velum-accent-brand)" opacity="0.48" />
          <rect x="33" y="36" width="14" height="6" rx="2" fill="currentColor" opacity="0.4" />
        </>
      )}
      {type === 'waterfall' && (
        <>
          <rect x="8" y="22" width="12" height="20" rx="1.5" fill="currentColor" opacity="0.45" />
          <rect x="24" y="14" width="12" height="10" rx="1.5" fill="var(--velum-accent-brand)" />
          <rect x="40" y="18" width="12" height="8" rx="1.5" fill="var(--velum-danger)" opacity="0.75" />
          <rect x="56" y="8" width="12" height="34" rx="1.5" fill="currentColor" opacity="0.75" />
        </>
      )}
    </svg>
  );
}

function DiagramMiniPreview({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 80 44" className="w-full h-10" aria-hidden="true">
      {id === 'swot' && (
        <>
          <rect x="6" y="4" width="32" height="16" rx="3" fill="var(--velum-accent-brand)" opacity="0.18" />
          <rect x="42" y="4" width="32" height="16" rx="3" fill="currentColor" opacity="0.12" />
          <rect x="6" y="24" width="32" height="16" rx="3" fill="currentColor" opacity="0.12" />
          <rect x="42" y="24" width="32" height="16" rx="3" fill="var(--velum-danger)" opacity="0.16" />
        </>
      )}
      {id === 'bmc' && (
        <>
          <rect x="4" y="4" width="13" height="26" rx="2" fill="currentColor" opacity="0.12" />
          <rect x="19" y="4" width="13" height="12" rx="2" fill="currentColor" opacity="0.12" />
          <rect x="19" y="18" width="13" height="12" rx="2" fill="currentColor" opacity="0.12" />
          <rect x="34" y="4" width="13" height="26" rx="2" fill="var(--velum-accent-brand)" opacity="0.24" />
          <rect x="49" y="4" width="13" height="26" rx="2" fill="currentColor" opacity="0.12" />
          <rect x="64" y="4" width="12" height="26" rx="2" fill="currentColor" opacity="0.12" />
          <rect x="4" y="32" width="35" height="8" rx="2" fill="currentColor" opacity="0.12" />
          <rect x="41" y="32" width="35" height="8" rx="2" fill="var(--velum-accent-brand)" opacity="0.16" />
        </>
      )}
      {id === 'org-chart' && (
        <>
          <rect x="29" y="4" width="22" height="10" rx="2" fill="var(--velum-accent-brand)" opacity="0.6" />
          <path d="M40 14v8M16 22h48M16 22v6M40 22v6M64 22v6" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
          <rect x="6" y="28" width="20" height="10" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="30" y="28" width="20" height="10" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="54" y="28" width="20" height="10" rx="2" fill="currentColor" opacity="0.18" />
        </>
      )}
      {id === 'venn' && (
        <>
          <circle cx="31" cy="22" r="15" fill="var(--velum-accent-brand)" opacity="0.26" />
          <circle cx="49" cy="22" r="15" fill="currentColor" opacity="0.18" />
        </>
      )}
      {id === 'pyramid' && (
        <>
          <polygon points="40,5 50,17 30,17" fill="var(--velum-accent-brand)" opacity="0.7" />
          <polygon points="28,19 52,19 60,29 20,29" fill="var(--velum-accent-brand)" opacity="0.4" />
          <polygon points="18,31 62,31 70,40 10,40" fill="currentColor" opacity="0.18" />
        </>
      )}
      {(id === 'roadmap' || id === 'process') && (
        <>
          <line x1="8" y1="22" x2="72" y2="22" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
          {[14, 31, 49, 66].map((cx, i) => (
            <circle key={cx} cx={cx} cy="22" r={i === 1 ? 6 : 5} fill={i < 2 ? 'var(--velum-accent-brand)' : 'currentColor'} opacity={i < 2 ? 0.85 : 0.25} />
          ))}
        </>
      )}
      {id === 'pricing-matrix' && (
        <>
          {[6, 30, 54].map((x) =>
            [6, 20, 32].map((y, ri) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="20" height={ri === 0 ? 10 : 8} rx="2" fill={ri === 0 ? 'var(--velum-accent-brand)' : 'currentColor'} opacity={ri === 0 ? 0.35 : 0.14} />
            ))
          )}
        </>
      )}
      {id === 'decision-tree' && (
        <>
          <polygon points="40,4 54,15 40,26 26,15" fill="var(--velum-accent-brand)" opacity="0.35" />
          <path d="M26 15H16v14M54 15h10v14" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" fill="none" />
          <rect x="6" y="29" width="20" height="10" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="54" y="29" width="20" height="10" rx="2" fill="var(--velum-accent-brand)" opacity="0.2" />
        </>
      )}
    </svg>
  );
}

const RAIL_ITEMS: {
  id: DeckToolRailTab;
  label: string;
  icon: React.ReactNode;
  testId: string;
}[] = [
  { id: 'design', label: 'Design', icon: <LayoutTemplate className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-design' },
  { id: 'elements', label: 'Elements', icon: <Shapes className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-elements' },
  { id: 'text', label: 'Text', icon: <Type className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-text' },
  { id: 'charts', label: 'Charts', icon: <BarChart3 className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-charts' },
  { id: 'media', label: 'Media', icon: <ImageIcon className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-media' },
  { id: 'brand', label: 'Brand', icon: <Palette className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-brand' },
  { id: 'uploads', label: 'Uploads', icon: <CloudUpload className="w-[18px] h-[18px]" strokeWidth={1.5} />, testId: 'deck-rail-uploads' },
];

export function DeckAssetsDrawer({
  activeTab,
  onSelectTab,
  deckState,
  activeSlide,
  selectedElements,
  canvasWidth,
  canvasHeight,
  layersActive,
  outlineActive,
  onOpenLayers,
  onToggleOutline,
  onInsertElements,
  onInsertChart,
  onInsertTable,
  onInsertPortal,
  onInsertTextPreset,
  onInsertShape,
  onInsertIcon,
  onInsertQr,
  onInsertLink,
  onInsertVideo,
  onTriggerImageUpload,
  onOpenAudioRecorder,
  onInsertStarterMedia,
  onSwitchLayout,
  onApplyThemePreset,
  onInsertSlideFromTemplate,
  onApplyDeckState,
  onNotify,
  onApplyBackground,
  onApplyAllTemplateSlides,
  onToggleFavoriteTemplate,
  onInsertPhotoFrame,
  onSelectMasterSlide,
  onInsertMediaItem,
  allScenes = [],
  currentSceneId,
}: DeckAssetsDrawerProps) {
  const [query, setQuery] = useState('');
  const [matchStyle, setMatchStyle] = useState(true);
  const [designSub, setDesignSub] = useState<'templates' | 'backgrounds' | 'masters' | 'boards'>('templates');
  const [templateCat, setTemplateCat] = useState<string>('All');
  const [bgCat, setBgCat] = useState<string>('All');
  const [elemSub, setElemSub] = useState<'all' | 'shapes' | 'frames' | 'diagrams' | 'icons' | 'blocks'>('all');
  const [customBlocks, setCustomBlocks] = useState<ReusableDeckComponent[]>(() => loadCustomDeckComponents());
  const [newBlockName, setNewBlockName] = useState('');
  const [brandKits, setBrandKits] = useState<NamedDeckBrandKit[]>(() => loadNamedBrandKits());
  const [newKitName, setNewKitName] = useState('');
  const [newKitAccent, setNewKitAccent] = useState('#3b4be0');
  const [mobileSheetSnap, setMobileSheetSnap] = useState<'compact' | 'half' | 'tall'>('half');
  const [expandedTplId, setExpandedTplId] = useState<string | null>(null);
  const [localFavorites, setLocalFavorites] = useState<string[]>(() => loadStoredStringList(FAVORITE_TEMPLATES_KEY));
  const [recentTemplateIds, setRecentTemplateIds] = useState<string[]>(() => loadStoredStringList(RECENT_TEMPLATES_KEY));

  // Hover auto-cycling multi-slide template preview
  const [hoveredTplId, setHoveredTplId] = useState<string | null>(null);
  const [hoverSlideIdx, setHoverSlideIdx] = useState(0);

  // Stock Media Search state (5 UI states)
  const [mediaKind, setMediaKind] = useState<DeckMediaKind>('photo');
  const [mediaItems, setMediaItems] = useState<DeckMediaItem[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaSource, setMediaSource] = useState<string>('local-fallback');
  const [pendingMediaId, setPendingMediaId] = useState<string | null>(null);
  const [strictLocalFilter, setStrictLocalFilter] = useState(false);
  const mediaReqSeq = useRef(0);

  const favoriteIds = useMemo(
    () => Array.from(new Set([...(deckState.starredTemplateIds || []), ...localFavorites])),
    [deckState.starredTemplateIds, localFavorites]
  );

  useEffect(() => {
    if (!hoveredTplId) {
      setHoverSlideIdx(0);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const col = DECK_TEMPLATE_COLLECTIONS.find((c) => c.id === hoveredTplId);
    if (!col || col.slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHoverSlideIdx((prev) => (prev + 1) % col.slides.length);
    }, 900);
    return () => window.clearInterval(timer);
  }, [hoveredTplId]);

  const fetchMedia = useCallback(async (kind: DeckMediaKind, searchQ: string) => {
    const seq = ++mediaReqSeq.current;
    setMediaLoading(true);
    setMediaError(null);
    setStrictLocalFilter(false);
    try {
      const resp = await authorizedFetch(
        `/api/deck-media/search?type=${encodeURIComponent(kind)}&q=${encodeURIComponent(searchQ)}&page=1`
      );
      if (seq !== mediaReqSeq.current) return;
      if (!resp.ok) {
        throw new Error(`Stock media endpoint returned HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        ok?: boolean;
        source?: string;
        items?: DeckMediaItem[];
      };
      if (seq !== mediaReqSeq.current) return;
      const items = Array.isArray(data.items) ? data.items : [];
      setMediaItems(items);
      setMediaSource(data.source || 'local-fallback');
    } catch (err) {
      if (seq !== mediaReqSeq.current) return;
      const msg = err instanceof Error ? err.message : 'Unable to reach media search.';
      setMediaError(msg);
      const fallback = searchLocalDeckMedia(kind, searchQ, 1, 18);
      setMediaItems(fallback);
      setMediaSource('local-fallback');
    } finally {
      if (seq === mediaReqSeq.current) {
        setMediaLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'media') return;
    const timer = window.setTimeout(() => {
      void fetchMedia(mediaKind, query.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeTab, mediaKind, query, fetchMedia]);

  const q = query.trim().toLowerCase();
  const baseZ = (activeSlide.elements?.length || 0) + 2;

  const templateCategories = useMemo(() => {
    const cats = new Set<string>(['All', 'Favorites']);
    for (const col of DECK_TEMPLATE_COLLECTIONS) {
      cats.add(col.category);
    }
    return Array.from(cats);
  }, []);

  const filteredTemplates = useMemo(
    () =>
      DECK_TEMPLATE_COLLECTIONS.filter((t) => {
        if (templateCat === 'Favorites' && !favoriteIds.includes(t.id)) return false;
        if (templateCat !== 'All' && templateCat !== 'Favorites' && t.category !== templateCat) {
          return false;
        }
        if (!q) return true;
        return (
          t.label.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.tags || []).some((tag) => tag.toLowerCase().includes(q))
        );
      }),
    [q, templateCat, favoriteIds]
  );

  const recentTemplates = useMemo(
    () =>
      recentTemplateIds
        .map((id) => DECK_TEMPLATE_COLLECTIONS.find((c) => c.id === id))
        .filter((c): c is DeckTemplateCollection => Boolean(c))
        .slice(0, 4),
    [recentTemplateIds]
  );

  const filteredBackgrounds = useMemo(
    () =>
      DECK_BACKGROUND_PRESETS.filter((bg) => {
        if (bgCat !== 'All' && bg.category !== bgCat) return false;
        if (!q) return true;
        return bg.label.toLowerCase().includes(q) || bg.category.toLowerCase().includes(q);
      }),
    [q, bgCat]
  );

  const filteredDiagrams = useMemo(
    () =>
      DECK_DIAGRAM_CATALOG.filter(
        (d) =>
          !q ||
          d.label.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredIcons = useMemo(
    () =>
      DECK_VECTOR_ICONS.filter(
        (i) => !q || i.label.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)
      ),
    [q]
  );

  const allBlocks = useMemo(
    () =>
      [...customBlocks, ...BUILT_IN_DECK_COMPONENTS].filter(
        (b) => !q || b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
      ),
    [customBlocks, q]
  );

  const visibleMediaItems = useMemo(() => {
    if (!strictLocalFilter || !q) return mediaItems;
    return mediaItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [mediaItems, strictLocalFilter, q]);

  const recordRecentTemplate = (id: string) => {
    const next = [id, ...recentTemplateIds.filter((x) => x !== id)].slice(0, 8);
    setRecentTemplateIds(next);
    saveStoredStringList(RECENT_TEMPLATES_KEY, next);
  };

  const handleToggleFavorite = (templateId: string) => {
    if (onToggleFavoriteTemplate) {
      onToggleFavoriteTemplate(templateId);
    }
    const exists = localFavorites.includes(templateId);
    const next = exists
      ? localFavorites.filter((id) => id !== templateId)
      : [templateId, ...localFavorites];
    setLocalFavorites(next);
    saveStoredStringList(FAVORITE_TEMPLATES_KEY, next);
    onNotify(exists ? 'Removed from favorites' : 'Saved template to favorites');
  };

  const handleApplyBackgroundPreset = (preset: DeckBackgroundPreset, applyAll: boolean) => {
    if (onApplyBackground) {
      onApplyBackground(preset, applyAll);
      return;
    }
    const patch: Partial<DeckSlide> = {
      backgroundColor: preset.backgroundColor,
      backgroundGradient: preset.backgroundGradient ?? null,
      backgroundTexture: preset.backgroundTexture,
      surface: preset.surface,
    };
    const nextSlides = deckState.slides.map((sl) =>
      applyAll || sl.id === activeSlide.id ? { ...sl, ...patch } : sl
    );
    onApplyDeckState(
      { ...deckState, slides: nextSlides },
      applyAll ? `Applied "${preset.label}" to all pages` : `Applied "${preset.label}" background`
    );
  };

  const handleApplyCollectionAllPages = (col: DeckTemplateCollection) => {
    recordRecentTemplate(col.id);
    const clonedSlides = col.slides.map((sl, idx) =>
      matchStyle
        ? adaptSlideToDeckStyle(sl, deckState)
        : ({
            ...JSON.parse(JSON.stringify(sl)),
            id: `sl_${Date.now().toString(36)}_${idx}`,
          } as DeckSlide)
    );
    if (onApplyAllTemplateSlides) {
      onApplyAllTemplateSlides(clonedSlides, matchStyle, col);
      return;
    }
    const nextDeck = buildDeckStateFromCollection(col);
    onApplyDeckState(
      {
        ...nextDeck,
        slides: clonedSlides,
      },
      `Applied all ${clonedSlides.length} pages from "${col.label}"`
    );
  };

  const handleSaveSelectedAsBlock = () => {
    if (!selectedElements.length) {
      onNotify('Select one or more canvas objects first');
      return;
    }
    const name = newBlockName.trim() || `Saved Block ${customBlocks.length + 1}`;
    const next = saveSelectionAsComponent(name, selectedElements, 'Custom');
    setCustomBlocks(next);
    setNewBlockName('');
    onNotify(`Saved "${name}" to Blocks`);
  };

  const handleCreateBrandKit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newKitName.trim();
    if (!name) return;
    const entry: NamedDeckBrandKit = {
      id: `bk_${Date.now().toString(36)}`,
      name,
      logoLabel: name.toUpperCase().slice(0, 10),
      footerText: `${name} · Presentation`,
      accentColor: newKitAccent,
      secondaryColor: '#181a1f',
      palette: [newKitAccent, '#181a1f', '#f3f3ef', '#15803d', '#b45309'],
      headingFont: deckState.brandKit.headingFont,
      bodyFont: 'DM Sans',
      locked: false,
    };
    const next = [entry, ...brandKits];
    setBrandKits(next);
    saveNamedBrandKits(next);
    setNewKitName('');
    onNotify(`Created brand kit "${name}"`);
  };

  const handleInsertMedia = (item: DeckMediaItem) => {
    setPendingMediaId(item.id);
    try {
      if (onInsertMediaItem) {
        onInsertMediaItem(item);
        return;
      }
      if (item.kind === 'audio') {
        onApplyDeckState(
          {
            ...deckState,
            audioTrack: {
              src: item.src,
              title: item.title,
              volume: 80,
              fadeInSec: 1,
              fadeOutSec: 1.5,
              beatTimesSec: item.audioPreset?.beatTimesSec,
            },
          },
          `Attached audio track "${item.title}"`
        );
        return;
      }
      if (item.kind === 'video') {
        onInsertElements(
          [
            createDeckCanvasElement('video', {
              src: item.src,
              name: item.title,
              videoPoster: item.thumbUrl,
              x: Math.round(canvasWidth * 0.2),
              y: Math.round(canvasHeight * 0.22),
              width: Math.min(640, Math.round(canvasWidth * 0.6)),
              height: Math.min(360, Math.round(canvasHeight * 0.5)),
              zIndex: baseZ,
            }),
          ],
          `Inserted video "${item.title}"`
        );
        return;
      }
      if (item.kind === 'icon' && item.iconName && DECK_VECTOR_ICONS.some((d) => d.id === item.iconName)) {
        onInsertIcon(item.iconName, item.title);
        return;
      }
      onInsertStarterMedia(item.src, item.title);
    } finally {
      window.setTimeout(() => setPendingMediaId(null), 180);
    }
  };

  const toggleTab = (id: DeckToolRailTab) => {
    setQuery('');
    onSelectTab(activeTab === id ? null : id);
  };

  const drawerHeading = RAIL_ITEMS.find((i) => i.id === activeTab)?.label || '';
  const masterSlides = deckState.masterSlides || [];

  return (
    <>
      {/* Desktop Canva-style Left Icon Rail (68px) */}
      <nav
        aria-label="Deck tools"
        data-testid="deck-left-rail"
        className="hidden md:flex flex-col items-center w-[68px] shrink-0 py-2 gap-1 bg-[var(--velum-surface)] border-r border-[var(--velum-border)] z-20 select-none"
      >
        {RAIL_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              aria-pressed={isActive}
              title={item.label}
              onClick={() => toggleTab(item.id)}
              className={`w-[58px] py-2 rounded-[8px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {item.icon}
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}

        <div className="mt-auto pt-2 border-t border-[var(--velum-border)] w-10 flex flex-col items-center gap-1">
          {onOpenLayers && (
            <button
              type="button"
              data-testid="deck-rail-layers"
              aria-pressed={Boolean(layersActive)}
              title="Layers & properties"
              onClick={onOpenLayers}
              className={`w-[58px] py-2 rounded-[8px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                layersActive
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <Layers className="w-[18px] h-[18px]" strokeWidth={1.5} />
              <span className="leading-none">Layers</span>
            </button>
          )}
          {onToggleOutline && (
            <button
              type="button"
              data-testid="deck-rail-outline"
              aria-pressed={Boolean(outlineActive)}
              title="Outline view"
              onClick={onToggleOutline}
              className={`w-[58px] py-2 rounded-[8px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                outlineActive
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <ListTree className="w-[18px] h-[18px]" strokeWidth={1.5} />
              <span className="leading-none">Outline</span>
            </button>
          )}
        </div>
      </nav>

      {/* Expandable Tool Drawer (304px desktop, non-modal 3-snap bottom sheet mobile) */}
      {activeTab && (
        <>
          <aside
            data-testid="deck-assets-drawer"
            data-sheet-snap={mobileSheetSnap}
            aria-label={`${drawerHeading} panel`}
            className={`fixed md:static inset-x-0 bottom-[58px] md:inset-auto ${
              mobileSheetSnap === 'compact'
                ? 'h-[30vh]'
                : mobileSheetSnap === 'tall'
                  ? 'h-[68vh]'
                  : 'h-[46vh]'
            } md:h-full w-full md:w-[304px] shrink-0 rounded-t-[16px] md:rounded-none border-t md:border-t-0 md:border-r border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-col overflow-hidden z-[80] md:z-20 shadow-[var(--shadow-l3)] md:shadow-none transition-[height] duration-[var(--t-med,180ms)] ease-[var(--ease-out,ease-out)]`}
          >
            {/* Mobile non-modal grab bar (cycles compact -> half -> tall) */}
            <div className="md:hidden pt-1.5 pb-0.5 flex justify-center shrink-0">
              <button
                type="button"
                data-testid="deck-mobile-sheet-snap-btn"
                aria-label={`Resize ${drawerHeading} sheet (${mobileSheetSnap})`}
                title="Tap to cycle sheet height"
                onClick={() =>
                  setMobileSheetSnap((prev) =>
                    prev === 'compact' ? 'half' : prev === 'half' ? 'tall' : 'compact'
                  )
                }
                className="w-16 h-5 flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-text)]"
              >
                <span className="w-9 h-1 rounded-full bg-[var(--velum-border-strong)]" aria-hidden="true" />
              </button>
            </div>

            {/* Header */}
            <div className="h-12 px-4 flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">{drawerHeading}</h2>
              <button
                type="button"
                aria-label={`Close ${drawerHeading} panel`}
                onClick={() => onSelectTab(null)}
                className="h-7 w-7 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search bar on searchable tabs */}
            {(activeTab === 'design' ||
              activeTab === 'elements' ||
              activeTab === 'charts' ||
              activeTab === 'media') && (
              <div className="px-4 pb-3 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    aria-label={`Search ${drawerHeading.toLowerCase()}`}
                    placeholder={
                      activeTab === 'design'
                        ? 'Search templates & backgrounds'
                        : activeTab === 'elements'
                          ? 'Search shapes, frames, diagrams'
                          : activeTab === 'media'
                            ? `Search ${mediaKind}s (e.g. startup, aurora)`
                            : 'Search charts & tables'
                    }
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 rounded-[9px] bg-[var(--velum-surface-muted)] text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] border border-transparent focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 pb-5 space-y-5">
              {/* ---------- DESIGN (Templates, Backgrounds, Masters, Layouts, Themes) ---------- */}
              {activeTab === 'design' && (
                <>
                  <div
                    className="grid grid-cols-4 gap-1 pb-0.5"
                    role="tablist"
                    aria-label="Design library sections"
                  >
                    {(
                      [
                        { id: 'templates', label: 'Templates' },
                        { id: 'backgrounds', label: 'Bg' },
                        { id: 'masters', label: 'Masters' },
                        { id: 'boards', label: 'Boards' },
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        role="tab"
                        aria-selected={designSub === sub.id}
                        data-testid={`deck-design-subtab-${sub.id}`}
                        title={sub.id === 'backgrounds' ? 'Backgrounds' : sub.label}
                        onClick={() => setDesignSub(sub.id)}
                        className={`h-7 px-1 rounded-full text-[11px] font-medium whitespace-nowrap text-center cursor-pointer transition-colors ${
                          designSub === sub.id
                            ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)]'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  {designSub === 'templates' && (
                    <>
                      {!q && (
                        <>
                          <div className="space-y-2">
                            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Slide layout</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {[
                                { id: 'title' as DeckSlideLayout, short: 'Title' },
                                { id: 'split' as DeckSlideLayout, short: 'Split' },
                                { id: 'metrics' as DeckSlideLayout, short: 'Metrics' },
                                { id: 'chart' as DeckSlideLayout, short: 'Chart' },
                                { id: 'portal' as DeckSlideLayout, short: 'Portal' },
                                { id: 'comparison' as DeckSlideLayout, short: 'Compare' },
                              ].map((item) => {
                                const active = activeSlide.layout === item.id && !(activeSlide.elements?.length);
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => onSwitchLayout(item.id)}
                                    className={`h-10 px-1.5 rounded-[8px] text-[11.5px] font-medium cursor-pointer transition-colors flex items-center justify-center ${
                                      active
                                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-accent-brand)]'
                                        : 'bg-[var(--velum-surface-muted)]/70 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)]'
                                    }`}
                                  >
                                    <span>{item.short}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Theme palette</span>
                              <button
                                type="button"
                                data-testid="deck-shuffle-palette-btn"
                                onClick={() => {
                                  const res = shuffleDeckPalette(deckState);
                                  onApplyDeckState(res.state, `Shuffled to ${res.preset.name} theme`);
                                }}
                                className="inline-flex items-center gap-1 h-6 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-accent-brand-soft)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] cursor-pointer transition-colors"
                              >
                                <Shuffle className="w-3 h-3" />
                                <span>Shuffle</span>
                              </button>
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {DECK_THEME_PRESETS.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  data-testid={`deck-theme-preset-${t.id}`}
                                  title={`Apply ${t.name} theme`}
                                  aria-label={`Apply ${t.name} theme`}
                                  onClick={() => onApplyThemePreset(t.id)}
                                  className="h-7 rounded-[6px] border border-black/10 cursor-pointer hover:scale-105 transition-transform"
                                  style={{ backgroundColor: t.swatch }}
                                />
                              ))}
                            </div>
                          </div>

                          {recentTemplates.length > 0 && templateCat === 'All' && (
                            <div className="space-y-2">
                              <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Recently used</span>
                              <div className="grid grid-cols-2 gap-1.5">
                                {recentTemplates.map((col) => (
                                  <button
                                    key={`recent-${col.id}`}
                                    type="button"
                                    onClick={() => setExpandedTplId(col.id)}
                                    className="rounded-[8px] overflow-hidden ring-1 ring-[var(--velum-border)] hover:ring-[var(--velum-accent-brand)] text-left cursor-pointer"
                                  >
                                    <DeckScaledSlideThumb slide={col.slides[0]} canvasWidth={1280} canvasHeight={720} />
                                    <div className="px-1.5 py-1 text-[11px] font-medium text-[var(--velum-ink)] truncate bg-[var(--velum-surface-muted)]/50">
                                      {col.label}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                            Templates{' '}
                            <span className="font-normal text-[var(--velum-ink-muted)] tabular-nums">
                              {filteredTemplates.length}
                            </span>
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={matchStyle}
                            onClick={() => setMatchStyle((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
                          >
                            <span>Match style</span>
                            <span
                              className={`w-7 h-4 rounded-full p-0.5 transition-colors flex ${
                                matchStyle
                                  ? 'bg-[var(--velum-accent-brand)] justify-end'
                                  : 'bg-[var(--velum-border-strong)] justify-start'
                              }`}
                            >
                              <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                            </span>
                          </button>
                        </div>

                        {/* Category filter pills with smooth edge fade mask */}
                        <PillScrollStrip ariaLabel="Template categories">
                          {templateCategories.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setTemplateCat(cat)}
                              className={`deck-tactile-btn h-6 px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                                templateCat === cat
                                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                                  : 'bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </PillScrollStrip>

                        {filteredTemplates.length === 0 ? (
                          <EmptyState
                            compact
                            title="No matching templates"
                            description="Try clearing the search query or switching template category."
                            actionLabel="Reset filter"
                            onAction={() => {
                              setQuery('');
                              setTemplateCat('All');
                            }}
                          />
                        ) : (
                          <div className="space-y-3">
                            {filteredTemplates.map((col) => {
                              const isOpen = expandedTplId === col.id;
                              const isFav = favoriteIds.includes(col.id);
                              const previewIdx = hoveredTplId === col.id ? hoverSlideIdx % col.slides.length : 0;
                              const previewSlide = col.slides[previewIdx] || col.slides[0];
                              return (
                                <div key={col.id} className="space-y-1.5">
                                  <div
                                    onMouseEnter={() => {
                                      setHoveredTplId(col.id);
                                      setHoverSlideIdx(0);
                                    }}
                                    onMouseLeave={() => setHoveredTplId(null)}
                                    className="relative group"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setExpandedTplId(isOpen ? null : col.id)}
                                      className="w-full text-left cursor-pointer space-y-1.5"
                                    >
                                      <div className="relative rounded-[9px] overflow-hidden bg-[var(--velum-surface-muted)] ring-1 ring-[var(--velum-border)] group-hover:ring-[var(--velum-accent-brand)] transition-shadow">
                                        <DeckScaledSlideThumb
                                          slide={previewSlide}
                                          canvasWidth={col.canvasWidth || 1280}
                                          canvasHeight={col.canvasHeight || 720}
                                        />
                                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[6px] bg-black/65 text-white text-[11px] font-medium tabular-nums">
                                          {hoveredTplId === col.id
                                            ? `${previewIdx + 1}/${col.slides.length}`
                                            : `${col.slides.length} slides`}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between gap-2 px-0.5">
                                        <span className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate group-hover:text-[var(--velum-accent-brand)] transition-colors">
                                          {col.label}
                                        </span>
                                        <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                                          {isOpen ? 'Hide' : col.category}
                                        </span>
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={isFav ? `Unstar ${col.label}` : `Star ${col.label}`}
                                      aria-pressed={isFav}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleFavorite(col.id);
                                      }}
                                      className={`absolute top-1.5 right-1.5 h-6 w-6 rounded-full flex items-center justify-center cursor-pointer transition-opacity ${
                                        isFav
                                          ? 'bg-[var(--velum-surface)] text-[var(--velum-brass)] opacity-100 shadow-xs'
                                          : 'bg-black/45 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                                      }`}
                                    >
                                      <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                                    </button>
                                  </div>

                                  {isOpen && (
                                    <div className="space-y-2 pt-1">
                                      <div className="flex items-center gap-1.5">
                                        <Button
                                          variant="secondary"
                                          size="xs"
                                          data-testid={`deck-tpl-apply-all-${col.id}`}
                                          onClick={() => handleApplyCollectionAllPages(col)}
                                          className="flex-1 justify-center"
                                        >
                                          Apply all {col.slides.length} pages
                                        </Button>
                                      </div>
                                      <div className="grid grid-cols-2 gap-1.5">
                                        {col.slides.map((sl, idx) => (
                                          <button
                                            key={sl.id}
                                            type="button"
                                            draggable
                                            onDragStart={(e) =>
                                              setDragAssetPayload(e, {
                                                kind: 'template-slide',
                                                slide: sl,
                                              })
                                            }
                                            title={`Insert single page ${idx + 1}: ${sl.title}`}
                                            onClick={() => {
                                              recordRecentTemplate(col.id);
                                              const toInsert = matchStyle
                                                ? adaptSlideToDeckStyle(sl, deckState)
                                                : ({
                                                    ...JSON.parse(JSON.stringify(sl)),
                                                    id: `sl_${Date.now().toString(36)}_${idx}`,
                                                  } as DeckSlide);
                                              onInsertSlideFromTemplate(toInsert, matchStyle);
                                            }}
                                            className="rounded-[7px] overflow-hidden ring-1 ring-[var(--velum-border)] hover:ring-[var(--velum-accent-brand)] cursor-pointer transition-shadow text-left"
                                          >
                                            <DeckScaledSlideThumb
                                              slide={sl}
                                              canvasWidth={col.canvasWidth || 1280}
                                              canvasHeight={col.canvasHeight || 720}
                                            />
                                            <div className="px-1.5 py-1 text-[11px] text-[var(--velum-ink-muted)] truncate bg-[var(--velum-surface-muted)]/50">
                                              + {idx + 1}. {sl.title}
                                            </div>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {designSub === 'backgrounds' && (
                    <div className="space-y-3" data-testid="deck-backgrounds-library">
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar deck-scroll-pills pb-0.5">
                        {['All', 'Editorial', 'Mesh', 'Grain', 'Geometric', 'Stage'].map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setBgCat(cat)}
                            className={`h-6 px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              bgCat === cat
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                                : 'bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>

                      {filteredBackgrounds.length === 0 ? (
                        <EmptyState
                          compact
                          title="No backgrounds match"
                          description="Reset the background filter to view all curated textures."
                          actionLabel="Reset filter"
                          onAction={() => {
                            setQuery('');
                            setBgCat('All');
                          }}
                        />
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {filteredBackgrounds.map((bg) => (
                            <div
                              key={bg.id}
                              className="rounded-[8px] bg-[var(--velum-surface-muted)]/60 overflow-hidden space-y-1.5 p-1.5"
                            >
                              <button
                                type="button"
                                data-testid={`deck-bg-preset-${bg.id}`}
                                onClick={() => handleApplyBackgroundPreset(bg, false)}
                                className="w-full aspect-[16/10] rounded-[6px] cursor-pointer relative overflow-hidden"
                                style={{ background: bg.previewCss }}
                                title={`Apply ${bg.label} to current slide`}
                              >
                                <span
                                  className="absolute bottom-1 left-1.5 text-[11px] font-medium"
                                  style={{ color: bg.inkColor }}
                                >
                                  {bg.backgroundTexture}
                                </span>
                              </button>
                              <div className="text-[11px] font-medium text-[var(--velum-ink)] truncate px-0.5">
                                {bg.label}
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleApplyBackgroundPreset(bg, false)}
                                  className="h-6 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer"
                                >
                                  Apply
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApplyBackgroundPreset(bg, true)}
                                  className="h-6 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-brand-soft)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] cursor-pointer"
                                >
                                  All pages
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {designSub === 'masters' && (
                    <div className="space-y-3" data-testid="deck-master-slides-section">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                          Master slides ({masterSlides.length})
                        </span>
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => {
                            const masterId = `mst_${Date.now().toString(36)}`;
                            const newMaster: DeckSlide = {
                              ...JSON.parse(JSON.stringify(activeSlide)),
                              id: masterId,
                              isMaster: true,
                              title: activeSlide.title || `Master ${masterSlides.length + 1}`,
                            };
                            const nextSlides = deckState.slides.map((s) =>
                              s.id === activeSlide.id ? { ...s, masterSlideId: masterId } : s
                            );
                            onApplyDeckState(
                              {
                                ...deckState,
                                masterSlides: [...masterSlides, newMaster],
                                slides: nextSlides,
                              },
                              'Saved active slide as Master Layout'
                            );
                          }}
                        >
                          <Plus className="w-3 h-3" />
                          <span>Save as master</span>
                        </Button>
                      </div>

                      {masterSlides.length === 0 ? (
                        <EmptyState
                          compact
                          title="No master slides yet"
                          description="Save the current slide as a reusable master layout to keep headers, footers, and backdrops synced across pages."
                          actionLabel="Create master from slide"
                          onAction={() => {
                            const masterId = `mst_${Date.now().toString(36)}`;
                            const newMaster: DeckSlide = {
                              ...JSON.parse(JSON.stringify(activeSlide)),
                              id: masterId,
                              isMaster: true,
                              title: activeSlide.title || 'Master Layout 1',
                            };
                            onApplyDeckState(
                              {
                                ...deckState,
                                masterSlides: [newMaster],
                                slides: deckState.slides.map((s) =>
                                  s.id === activeSlide.id ? { ...s, masterSlideId: masterId } : s
                                ),
                              },
                              'Created Master Layout 1'
                            );
                          }}
                        />
                      ) : (
                        <div className="space-y-2">
                          {masterSlides.map((mst) => {
                            const isBound = activeSlide.masterSlideId === mst.id;
                            return (
                              <div
                                key={mst.id}
                                className={`rounded-[9px] border p-2 space-y-1.5 ${
                                  isBound
                                    ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]/40'
                                    : 'border-[var(--velum-border)] bg-[var(--velum-surface)]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onSelectMasterSlide) {
                                      onSelectMasterSlide(mst.id);
                                      return;
                                    }
                                    onApplyDeckState(
                                      {
                                        ...deckState,
                                        slides: deckState.slides.map((s) =>
                                          s.id === activeSlide.id
                                            ? { ...s, masterSlideId: isBound ? undefined : mst.id }
                                            : s
                                        ),
                                      },
                                      isBound
                                        ? 'Detached master layout'
                                        : `Linked slide to "${mst.title}"`
                                    );
                                  }}
                                  className="w-full text-left cursor-pointer space-y-1"
                                >
                                  <div className="rounded-[6px] overflow-hidden border border-[var(--velum-border)]">
                                    <DeckScaledSlideThumb
                                      slide={mst}
                                      canvasWidth={canvasWidth}
                                      canvasHeight={canvasHeight}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                                    <span className="font-medium text-[var(--velum-ink)] truncate">
                                      {mst.title || 'Master Layout'}
                                    </span>
                                    {isBound && (
                                      <Badge variant="accent">Linked</Badge>
                                    )}
                                  </div>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  {designSub === 'boards' && (
                    <div className="space-y-2.5" data-testid="deck-cross-boards-section">
                      <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-snug">
                        Pull slides from another Deck or embed a live portal from any Calque studio.
                      </p>
                      {allScenes.filter((s) => !s.isTrashed && s.id !== currentSceneId).length === 0 ? (
                        <EmptyState
                          compact
                          title="No other boards yet"
                          description="Create a Deck, Plan, Atlas, or Flow board to pull slides or live portals here."
                        />
                      ) : (
                        <div className="space-y-2">
                          {allScenes
                            .filter((s) => !s.isTrashed && s.id !== currentSceneId)
                            .slice(0, 18)
                            .map((other) => {
                              const app = resolveSceneSubApp(other);
                              const otherDeck = other.studioData?.deck as DeckState | undefined;
                              const otherSlides = Array.isArray(otherDeck?.slides) ? otherDeck!.slides : [];
                              return (
                                <div
                                  key={other.id}
                                  className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="text-[12px] font-semibold text-[var(--velum-ink)] truncate">
                                        {other.title || 'Untitled board'}
                                      </div>
                                      <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                                        {app}
                                        {otherSlides.length > 0 ? ` · ${otherSlides.length} slides` : ''}
                                      </div>
                                    </div>
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      onClick={() => {
                                        onInsertElements(
                                          [
                                            createDeckCanvasElement('portal', {
                                              portalSceneId: other.id,
                                              name: `Portal: ${other.title}`,
                                              x: Math.round(canvasWidth * 0.14),
                                              y: Math.round(canvasHeight * 0.2),
                                              width: Math.min(720, Math.round(canvasWidth * 0.62)),
                                              height: Math.min(360, Math.round(canvasHeight * 0.5)),
                                            }),
                                          ],
                                          `Embedded live ${app} portal`
                                        );
                                      }}
                                    >
                                      Portal
                                    </Button>
                                  </div>
                                  {otherSlides.length > 0 && (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {otherSlides.slice(0, 4).map((osl) => (
                                        <button
                                          key={osl.id}
                                          type="button"
                                          onClick={() => {
                                            onInsertSlideFromTemplate(
                                              adaptSlideToDeckStyle(osl, deckState),
                                              matchStyle
                                            );
                                          }}
                                          title={`Insert "${osl.title || 'Slide'}" into this deck`}
                                          className="rounded-[6px] overflow-hidden border border-[var(--velum-border)] hover:border-[var(--velum-accent-brand)] cursor-pointer transition-colors"
                                        >
                                          <DeckScaledSlideThumb
                                            slide={osl}
                                            allScenes={allScenes}
                                            canvasWidth={canvasWidth}
                                            canvasHeight={canvasHeight}
                                          />
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ---------- ELEMENTS (Shapes, Photo Frames, Diagrams, Icons, Blocks, QR, Link) ---------- */}
              {activeTab === 'elements' && (
                <>
                  <PillScrollStrip ariaLabel="Element categories">
                    <div
                      className="flex items-center gap-1"
                      role="tablist"
                      aria-label="Element categories"
                    >
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'shapes', label: 'Shapes' },
                      { id: 'frames', label: 'Frames' },
                      { id: 'diagrams', label: 'Diagrams' },
                      { id: 'icons', label: 'Icons' },
                      { id: 'blocks', label: 'Blocks' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={elemSub === s.id}
                        data-testid={
                          s.id === 'diagrams'
                            ? 'deck-assets-tab-diagrams'
                            : s.id === 'blocks'
                              ? 'deck-assets-tab-blocks'
                              : s.id === 'frames'
                                ? 'deck-assets-tab-frames'
                                : undefined
                        }
                        onClick={() => setElemSub(s.id as typeof elemSub)}
                        className={`snap-start h-7 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          elemSub === s.id
                            ? 'bg-[var(--accent-soft,var(--velum-accent-brand-soft))] text-[var(--accent-text,var(--velum-accent-brand))] font-semibold'
                            : 'bg-[var(--bg-subtle,var(--velum-surface-muted))] text-[var(--text-2,var(--velum-ink-secondary))] hover:bg-[var(--bg-field,var(--velum-surface-hover))]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  </PillScrollStrip>

                  {(elemSub === 'all' || elemSub === 'shapes') && (
                    <div className="space-y-2">
                      <SectionHeader icon={<Shapes className="w-3.5 h-3.5" />} title="Shapes & lines" />
                      <div className="grid grid-cols-4 gap-1.5">
                        {SHAPE_TILES.filter((s) => !q || s.label.toLowerCase().includes(q)).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              const isLine = s.id === 'line' || s.id === 'arrow' || s.id === 'divider';
                              const isSq = s.id === 'circle' || s.id === 'diamond' || s.id === 'star' || s.id === 'badge';
                              setDragAssetPayload(e, {
                                kind: 'element',
                                element: createDeckCanvasElement('shape', {
                                  shapeType: s.id,
                                  width: isLine ? Math.min(360, canvasWidth * 0.5) : isSq ? 180 : 240,
                                  height: isLine ? 32 : isSq ? 180 : s.id === 'arch' ? 240 : 140,
                                  strokeWidth: isLine ? 4 : 0,
                                  borderRadius: s.id === 'rect' ? 0 : s.id === 'pill' ? 999 : 16,
                                }),
                              });
                            }}
                            title={`Insert ${s.label} (or drag to slide)`}
                            aria-label={`Insert ${s.label}`}
                            onClick={() => onInsertShape(s.id)}
                            className="h-14 rounded-[8px] bg-[var(--velum-surface-muted)]/65 hover:bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                              {s.svg}
                            </svg>
                            <span className="text-[11px] leading-none">{s.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(elemSub === 'all' || elemSub === 'frames') && (
                    <div className="space-y-2" data-testid="deck-photo-frames-section">
                      <span className="text-[12px] font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1.5">
                        <Frame className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                        <span>Photo frames &amp; grids</span>
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {DECK_PHOTO_FRAME_PRESETS.filter(
                          (f) =>
                            !q ||
                            f.label.toLowerCase().includes(q) ||
                            f.description.toLowerCase().includes(q)
                        ).map((frame) => (
                          <button
                            key={frame.id}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              setDragAssetPayload(e, {
                                kind: 'photo-frame',
                                elements: frame.createElements(0, 0),
                              })
                            }
                            onClick={() => {
                              const els = frame.createElements();
                              if (onInsertPhotoFrame) {
                                onInsertPhotoFrame(els, `Inserted ${frame.label}`);
                              } else {
                                onInsertElements(els, `Inserted ${frame.label}`);
                              }
                            }}
                            className="p-2 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)]/70 text-left cursor-pointer transition-colors space-y-1.5"
                          >
                            <div className="h-14 rounded-[6px] bg-[var(--velum-surface)] flex items-center justify-center overflow-hidden p-1.5">
                              <img
                                src={frame.defaultSrc}
                                alt=""
                                className="h-full w-auto object-cover"
                                style={{
                                  borderRadius:
                                    frame.frameShape === 'circle'
                                      ? '9999px'
                                      : frame.frameShape === 'arch'
                                        ? '999px 999px 4px 4px'
                                        : frame.frameShape === 'pill'
                                          ? '999px'
                                          : '6px',
                                  clipPath:
                                    frame.frameShape === 'diamond'
                                      ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                                      : undefined,
                                }}
                              />
                            </div>
                            <div className="text-[11.5px] font-medium text-[var(--velum-ink)] truncate px-0.5">
                              {frame.label}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(elemSub === 'all' || elemSub === 'diagrams') && (
                    <div className="space-y-2">
                      <SectionHeader icon={<ListTree className="w-3.5 h-3.5" />} title="Smart diagrams" count={filteredDiagrams.length} />
                      <div className="grid grid-cols-2 gap-2">
                        {filteredDiagrams.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              setDragAssetPayload(e, {
                                kind: 'elements',
                                elements: buildDeckDiagramElements(
                                  d.id as DeckDiagramId,
                                  canvasWidth,
                                  canvasHeight,
                                  baseZ
                                ),
                              })
                            }
                            data-testid={`deck-insert-diagram-${d.id}`}
                            onClick={() =>
                              onInsertElements(
                                buildDeckDiagramElements(
                                  d.id as DeckDiagramId,
                                  canvasWidth,
                                  canvasHeight,
                                  baseZ
                                ),
                                `Inserted ${d.label}`
                              )
                            }
                            className="deck-tactile-btn p-2 rounded-[8px] bg-[var(--bg-subtle,var(--velum-surface-muted))]/65 hover:bg-[var(--bg-field,var(--velum-surface-hover))] text-left cursor-pointer space-y-1.5 border border-[var(--line,var(--velum-border))] hover:border-[var(--line-control,var(--velum-border-strong))]"
                          >
                            <div className="rounded-[6px] overflow-hidden">
                              <DeckDiagramThumbSvg id={d.id as DeckDiagramId} />
                            </div>
                            <div className="text-[11px] leading-tight font-medium text-[var(--velum-ink)] line-clamp-2 px-0.5 min-h-[28px]">
                              {d.label}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {elemSub === 'all' && !q && (
                    <div className="space-y-2">
                      <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Interactive</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            setDragAssetPayload(e, {
                              kind: 'element',
                              element: createDeckCanvasElement('qr'),
                            })
                          }
                          data-testid="deck-tool-qr"
                          onClick={onInsertQr}
                          className="h-11 px-3 rounded-[9px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink)] hover:text-[var(--velum-accent-brand)] inline-flex items-center gap-2 text-[12px] font-medium cursor-pointer transition-colors"
                        >
                          <QrCode className="w-4 h-4 shrink-0" />
                          <span>QR code</span>
                        </button>
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            setDragAssetPayload(e, {
                              kind: 'element',
                              element: createDeckCanvasElement('link'),
                            })
                          }
                          data-testid="deck-tool-link"
                          onClick={onInsertLink}
                          className="h-11 px-3 rounded-[9px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink)] hover:text-[var(--velum-accent-brand)] inline-flex items-center gap-2 text-[12px] font-medium cursor-pointer transition-colors"
                        >
                          <Link2 className="w-4 h-4 shrink-0" />
                          <span>Link button</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {(elemSub === 'all' || elemSub === 'blocks') && (
                    <div className="space-y-2">
                      <SectionHeader icon={<Layers className="w-3.5 h-3.5" />} title="Reusable blocks" count={allBlocks.length} />
                      {elemSub === 'blocks' && (
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={newBlockName}
                            placeholder="Save selection as…"
                            onChange={(e) => setNewBlockName(e.target.value)}
                            className="h-8 min-h-[32px] text-[12px] bg-[var(--velum-surface-muted)] border-transparent"
                          />
                          <Button variant="secondary" size="xs" onClick={handleSaveSelectedAsBlock}>
                            <BookmarkPlus className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </Button>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        {allBlocks.map((b) => {
                          const maxX = Math.max(120, ...b.elements.map((el) => el.x + el.width));
                          const maxY = Math.max(80, ...b.elements.map((el) => el.y + el.height));
                          return (
                            <AssetCard
                              key={b.id}
                              testId={`deck-insert-block-${b.id}`}
                              draggable
                              title={b.name}
                              meta={`${b.category} · ${b.elements.length} layers`}
                              onDragStart={(e) =>
                                setDragAssetPayload(e, {
                                  kind: 'elements',
                                  elements: instantiateDeckComponent(b, 0, 0, baseZ),
                                })
                              }
                              onClick={() =>
                                onInsertElements(
                                  instantiateDeckComponent(b, 180, 140, baseZ),
                                  `Inserted ${b.name}`
                                )
                              }
                              thumbnail={
                                <svg
                                  viewBox={`0 0 ${maxX} ${maxY}`}
                                  className="w-full h-full"
                                  preserveAspectRatio="xMidYMid meet"
                                  aria-hidden="true"
                                >
                                  {b.elements.map((el, idx) => (
                                    <rect
                                      key={el.id || idx}
                                      x={Math.max(0, el.x)}
                                      y={Math.max(0, el.y)}
                                      width={Math.max(6, el.width)}
                                      height={Math.max(6, el.height)}
                                      rx={Math.min(18, el.borderRadius || (el.kind === 'text' ? 6 : 10))}
                                      fill={
                                        el.kind === 'text'
                                          ? el.color || '#475569'
                                          : el.fill || '#dbeafe'
                                      }
                                      fillOpacity={el.kind === 'text' ? 0.55 : 0.9}
                                      stroke={el.stroke || '#cbd5e1'}
                                      strokeWidth={el.strokeWidth ? Math.max(2, el.strokeWidth) : 2}
                                    />
                                  ))}
                                </svg>
                              }
                              menu={
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label={`Options for ${b.name}`}
                                      onClick={(e) => e.stopPropagation()}
                                      className="h-6 w-6 rounded-[5px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] shadow-xs flex items-center justify-center text-[var(--text-2,var(--velum-ink-secondary))] hover:text-[var(--text-1,var(--velum-ink))] cursor-pointer"
                                    >
                                      <MoreHorizontal className="w-3.5 h-3.5" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-40">
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setCustomBlocks(duplicateCustomDeckComponent(b));
                                        onNotify(`Duplicated "${b.name}"`);
                                      }}
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Duplicate</span>
                                    </DropdownMenuItem>
                                    {!b.builtIn && (
                                      <>
                                        <DropdownMenuItem
                                          onSelect={() => {
                                            const nextName = window.prompt('Rename block', b.name);
                                            if (nextName?.trim()) {
                                              setCustomBlocks(renameCustomDeckComponent(b.id, nextName));
                                              onNotify(`Renamed to "${nextName.trim()}"`);
                                            }
                                          }}
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                          <span>Rename</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          variant="destructive"
                                          onSelect={() => setCustomBlocks(deleteCustomDeckComponent(b.id))}
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          <span>Delete</span>
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              }
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(elemSub === 'all' || elemSub === 'icons') && (
                    <div className="space-y-2">
                      <SectionHeader icon={<Sparkles className="w-3.5 h-3.5" />} title="Vector icons" count={filteredIcons.length} />
                      <div className="grid grid-cols-6 gap-1">
                        {filteredIcons.slice(0, elemSub === 'icons' ? 999 : 24).map((def) => {
                          const IconComp = def.Component;
                          return (
                            <button
                              key={def.id}
                              type="button"
                              draggable
                              onDragStart={(e) =>
                                setDragAssetPayload(e, {
                                  kind: 'element',
                                  element: createDeckCanvasElement('icon', {
                                    iconName: def.id,
                                    name: def.label,
                                  }),
                                })
                              }
                              title={`${def.label} (click or drag)`}
                              aria-label={`Insert ${def.label} icon`}
                              onClick={() => onInsertIcon(def.id, def.label)}
                              className="h-9 rounded-[8px] bg-[var(--velum-surface-muted)]/55 hover:bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <IconComp size={16} strokeWidth={1.5} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ---------- TEXT (Canva Hierarchy & Font Pairings) ---------- */}
              {activeTab === 'text' && (
                <>
                  <Button
                    variant="secondary"
                    size="md"
                    data-testid="deck-tool-text"
                    className="w-full justify-center"
                    draggable
                    onDragStart={(e) =>
                      setDragAssetPayload(e, {
                        kind: 'element',
                        element: createDeckCanvasElement('text', {
                          text: 'Add your text here',
                          width: 520,
                          height: 68,
                          fontSize: 28,
                          fontWeight: 500,
                          fontFamily: 'DM Sans',
                        }),
                      })
                    }
                    onClick={() =>
                      onInsertTextPreset({
                        text: 'Add your text here',
                        width: 520,
                        height: 68,
                        fontSize: 28,
                        fontWeight: 500,
                        fontFamily: 'DM Sans',
                      })
                    }
                  >
                    <Type className="w-4 h-4" />
                    <span>Add a text box</span>
                  </Button>

                  <div className="space-y-2">
                    <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Default text styles</span>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) =>
                        setDragAssetPayload(e, {
                          kind: 'element',
                          element: createDeckCanvasElement('text', {
                            text: 'Add a heading',
                            width: 420,
                            height: 76,
                            fontSize: 64,
                            fontWeight: 400,
                            fontFamily: 'Instrument Serif',
                          }),
                        })
                      }
                      onClick={() =>
                        onInsertTextPreset({
                          text: 'Add a heading',
                          width: 420,
                          height: 76,
                          fontSize: 64,
                          fontWeight: 400,
                          fontFamily: 'Instrument Serif',
                        })
                      }
                      className="w-full px-3.5 py-3 rounded-[10px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)] text-left text-[26px] font-normal leading-none tracking-[-0.02em] text-[var(--velum-ink)] cursor-pointer transition-colors"
                      style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                    >
                      Add a heading
                    </button>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) =>
                        setDragAssetPayload(e, {
                          kind: 'element',
                          element: createDeckCanvasElement('text', {
                            text: 'Add a subheading',
                            width: 640,
                            height: 64,
                            fontSize: 32,
                            fontWeight: 600,
                            fontFamily: 'DM Sans',
                          }),
                        })
                      }
                      onClick={() =>
                        onInsertTextPreset({
                          text: 'Add a subheading',
                          width: 640,
                          height: 64,
                          fontSize: 32,
                          fontWeight: 600,
                          fontFamily: 'DM Sans',
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)] text-left text-[17px] font-semibold text-[var(--velum-ink)] cursor-pointer transition-colors"
                    >
                      Add a subheading
                    </button>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) =>
                        setDragAssetPayload(e, {
                          kind: 'element',
                          element: createDeckCanvasElement('text', {
                            text: 'Add a little bit of body text',
                            width: 560,
                            height: 76,
                            fontSize: 20,
                            fontWeight: 400,
                            fontFamily: 'DM Sans',
                          }),
                        })
                      }
                      onClick={() =>
                        onInsertTextPreset({
                          text: 'Add a little bit of body text',
                          width: 560,
                          height: 76,
                          fontSize: 20,
                          fontWeight: 400,
                          fontFamily: 'DM Sans',
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)] text-left text-[13px] font-normal text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                    >
                      Add a little bit of body text
                    </button>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Font pairings</span>
                    {FONT_PAIRINGS.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        draggable
                        onDragStart={(e) =>
                          setDragAssetPayload(e, {
                            kind: 'element',
                            element: createDeckCanvasElement('text', {
                              text: fp.heading,
                              width: 680,
                              height: 112,
                              fontSize: 56,
                              fontWeight: fp.hFont === 'Instrument Serif' ? 400 : 700,
                              fontFamily: fp.hFont,
                            }),
                          })
                        }
                        onClick={() =>
                          onInsertTextPreset({
                            text: fp.heading,
                            width: 680,
                            height: 112,
                            fontSize: 56,
                            fontWeight: fp.hFont === 'Instrument Serif' ? 400 : 700,
                            fontFamily: fp.hFont,
                          })
                        }
                        className="w-full p-3.5 rounded-[10px] bg-[var(--velum-surface-muted)]/55 hover:bg-[var(--velum-accent-brand-soft)]/70 text-left cursor-pointer transition-colors space-y-0.5"
                      >
                        <div className="text-[22px] leading-tight text-[var(--velum-ink)]" style={{ fontFamily: fp.hCss }}>
                          {fp.heading}
                        </div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">{fp.body}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* ---------- CHARTS & TABLES ---------- */}
              {activeTab === 'charts' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) =>
                        setDragAssetPayload(e, {
                          kind: 'element',
                          element: createDeckCanvasElement('table'),
                        })
                      }
                      data-testid="deck-tool-table"
                      onClick={onInsertTable}
                      className="h-11 px-3 rounded-[10px] bg-[var(--velum-ink)] text-[var(--velum-surface)] hover:opacity-90 inline-flex items-center justify-center gap-2 text-[12.5px] font-medium cursor-pointer transition-opacity"
                    >
                      <Table2 className="w-4 h-4 shrink-0" />
                      <span>Add table</span>
                    </button>
                    {onInsertPortal && (
                      <button
                        type="button"
                        onClick={onInsertPortal}
                        className="h-11 px-3 rounded-[10px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] hover:opacity-90 inline-flex items-center justify-center gap-2 text-[12.5px] font-medium cursor-pointer transition-opacity"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>Live portal</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Charts</span>
                    <div className="grid grid-cols-2 gap-2">
                      {CHART_CARDS.filter((c) => !q || c.label.toLowerCase().includes(q)).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            const el = createDeckCanvasElement('chart');
                            if (el.chartData) el.chartData.chartType = c.id;
                            setDragAssetPayload(e, { kind: 'element', element: el });
                          }}
                          data-testid={`deck-insert-chart-${c.id}`}
                          onClick={() => onInsertChart(c.id)}
                          className="p-2.5 rounded-[10px] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-brand-soft)]/70 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent-brand)] text-left cursor-pointer transition-colors space-y-1.5"
                        >
                          <div className="rounded-[7px] bg-[var(--velum-surface)] p-1.5">
                            <ChartMiniPreview type={c.id} />
                          </div>
                          <div className="text-[11.5px] font-medium text-[var(--velum-ink)] truncate px-0.5">
                            {c.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ---------- STOCK MEDIA SEARCH (All 5 UI States) ---------- */}
              {activeTab === 'media' && (
                <div className="space-y-3" data-testid="deck-stock-media-panel">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar deck-scroll-pills pb-0.5" role="tablist" aria-label="Media type">
                    {(
                      [
                        { id: 'photo', label: 'Photos' },
                        { id: 'video', label: 'Videos' },
                        { id: 'icon', label: 'Icons' },
                        { id: 'audio', label: 'Audio' },
                      ] as const
                    ).map((mk) => (
                      <button
                        key={mk.id}
                        type="button"
                        role="tab"
                        aria-selected={mediaKind === mk.id}
                        data-testid={`deck-media-kind-${mk.id}`}
                        onClick={() => setMediaKind(mk.id)}
                        className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          mediaKind === mk.id
                            ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-hover)]'
                        }`}
                      >
                        {mk.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--velum-ink-muted)]">
                    <span className="truncate font-medium text-[var(--velum-ink-secondary)]">
                      {mediaSource === 'local-fallback' || mediaSource === 'local'
                        ? 'Curated studio library'
                        : mediaSource === 'unsplash'
                          ? 'Unsplash library'
                          : mediaSource === 'pexels'
                            ? 'Pexels library'
                            : mediaSource}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStrictLocalFilter((v) => !v)}
                      className="text-[11px] text-[var(--velum-accent-brand)] hover:underline cursor-pointer shrink-0"
                    >
                      {strictLocalFilter ? 'Exact match' : 'All curated'}
                    </button>
                  </div>

                  {/* State 4: Recoverable Error State */}
                  {mediaError && (
                    <ErrorState
                      compact
                      title="Stock media search unavailable"
                      message={mediaError}
                      onRetry={() => void fetchMedia(mediaKind, query.trim())}
                      retrying={mediaLoading}
                    />
                  )}

                  {/* State 2: Matched Skeleton Loading */}
                  {mediaLoading ? (
                    <div data-testid="deck-media-skeleton" aria-busy="true">
                      <SkeletonCardGrid count={4} columnsClass="grid-cols-2" />
                    </div>
                  ) : visibleMediaItems.length === 0 ? (
                    /* State 3: Helpful Empty State + 1-click Reset filter */
                    <EmptyState
                      compact
                      title={`No ${mediaKind}s found`}
                      description={`Nothing matched "${query}". Reset filters to browse curated ${mediaKind}s.`}
                      actionLabel="Reset filter"
                      onAction={() => {
                        setQuery('');
                        setStrictLocalFilter(false);
                        void fetchMedia(mediaKind, '');
                      }}
                    />
                  ) : mediaKind === 'audio' ? (
                    /* State 1 & 5: Populated Audio + Pending Feedback */
                    <div className="space-y-2">
                      {visibleMediaItems.map((item) => {
                        const isPending = pendingMediaId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-busy={isPending}
                            onClick={() => handleInsertMedia(item)}
                            className="w-full rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 hover:bg-[var(--velum-accent-brand-soft)]/70 p-2.5 text-left cursor-pointer transition-colors space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-ink)] min-w-0">
                                <Music className="w-3.5 h-3.5 text-[var(--velum-accent-brand)] shrink-0" />
                                <span className="truncate">{item.title}</span>
                              </span>
                              <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)] shrink-0">
                                {isPending ? 'Adding…' : `${item.durationSec ?? 20}s`}
                              </span>
                            </div>
                            {item.audioPreset?.waveform && (
                              <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                                {item.audioPreset.waveform.map((amp, idx) => (
                                  <span
                                    key={idx}
                                    className="flex-1 rounded-full bg-[var(--velum-accent-brand)]/65"
                                    style={{ height: `${Math.max(20, Math.round(amp * 100))}%` }}
                                  />
                                ))}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    /* State 1 & 5: Populated Photo/Video/Icon Grid + Pending Feedback */
                    <div className="grid grid-cols-2 gap-2">
                      {visibleMediaItems.map((item) => {
                        const isPending = pendingMediaId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            draggable
                            aria-busy={isPending}
                            onDragStart={(e) =>
                              setDragAssetPayload(e, {
                                kind: 'media',
                                src: item.src,
                                alt: item.title,
                                element:
                                  item.kind === 'video'
                                    ? createDeckCanvasElement('video', {
                                        src: item.src,
                                        name: item.title,
                                        videoPoster: item.thumbUrl,
                                      })
                                    : createDeckCanvasElement('image', {
                                        src: item.src,
                                        alt: item.title,
                                        objectFit: item.kind === 'icon' ? 'contain' : 'cover',
                                      }),
                              })
                            }
                            onClick={() => handleInsertMedia(item)}
                            className="group rounded-[9px] overflow-hidden ring-1 ring-[var(--velum-border)] hover:ring-[var(--velum-accent-brand)] cursor-pointer transition-shadow text-left bg-[var(--velum-surface)]"
                          >
                            <div className="relative aspect-[4/3] w-full bg-[var(--velum-surface-muted)] overflow-hidden flex items-center justify-center">
                              <img
                                src={item.thumbUrl}
                                alt={item.title}
                                className={`w-full h-full ${
                                  item.kind === 'icon' ? 'object-contain p-3' : 'object-cover'
                                } group-hover:scale-105 transition-transform`}
                              />
                              {item.kind === 'video' && item.durationSec !== undefined && (
                                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-[6px] bg-black/70 text-white text-[11px] tabular-nums">
                                  {item.durationSec}s
                                </span>
                              )}
                              {isPending && (
                                <span className="absolute inset-0 bg-black/45 text-white text-[11px] font-medium flex items-center justify-center">
                                  Inserting…
                                </span>
                              )}
                            </div>
                            <div className="px-2 py-1 text-[11px] font-medium text-[var(--velum-ink-secondary)] truncate">
                              {item.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- BRAND KITS ---------- */}
              {activeTab === 'brand' && (
                <div className="space-y-3">
                  <form onSubmit={handleCreateBrandKit} className="space-y-2 pb-3 border-b border-[var(--velum-border)]">
                    <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Create brand kit</span>
                    <div className="flex items-center gap-1.5">
                      <div className="w-8 shrink-0">
                        <ColorSwatchChip
                          color={newKitAccent}
                          showHex={false}
                          ariaLabel="Brand kit accent color"
                          onChange={(hex) => { if (hex !== 'transparent') setNewKitAccent(hex); }}
                        />
                      </div>
                      <Input
                        value={newKitName}
                        placeholder="Client or company name"
                        onChange={(e) => setNewKitName(e.target.value)}
                        className="h-8 min-h-[32px] text-[12px] bg-[var(--velum-surface-muted)] border-transparent"
                      />
                      <span
                        title={newKitName.trim() ? 'Create kit' : 'Enter a kit name first'}
                        className="inline-flex shrink-0"
                      >
                        <Button
                          type="submit"
                          variant="secondary"
                          size="xs"
                          disabled={!newKitName.trim()}
                          aria-label="Create kit"
                          className="h-8 px-2.5 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span className="sr-only">Create kit</span>
                        </Button>
                      </span>
                    </div>
                  </form>
                  <div className="space-y-2.5">
                    {brandKits.map((kit) => {
                      const isActiveKit =
                        (deckState.brandKit?.accentColor || '').toLowerCase() === kit.accentColor.toLowerCase();
                      const headCss = getDeckFontCss(
                        kit.headingFont === 'editorial'
                          ? 'Instrument Serif'
                          : kit.headingFont === 'mono'
                            ? 'JetBrains Mono'
                            : 'DM Sans'
                      );
                      const bodyCss = getDeckFontCss(
                        kit.bodyFont === 'IBM Plex Sans' ? 'IBM Plex Sans' : 'DM Sans'
                      );
                      return (
                        <div
                          key={kit.id}
                          data-testid={`deck-brand-kit-card-${kit.id}`}
                          className={`rounded-[10px] p-3 space-y-2.5 transition-colors border ${
                            isActiveKit
                              ? 'bg-[var(--velum-accent-brand-soft)]/45 border-[var(--velum-accent-brand)]/45'
                              : 'bg-transparent border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]/55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {kit.logoDataUrl ? (
                                <img src={kit.logoDataUrl} alt="" className="w-9 h-9 rounded-[8px] object-contain bg-white p-0.5 shrink-0" style={{ boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))' }} />
                              ) : (
                                <div
                                  className="w-9 h-9 rounded-[8px] bg-white flex items-center justify-center shrink-0 text-[16px] leading-none font-medium"
                                  style={{
                                    color: kit.accentColor,
                                    fontFamily: headCss,
                                    boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))',
                                  }}
                                  aria-hidden="true"
                                >
                                  Aa
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">{kit.name}</div>
                                <div className="text-[11px] text-[var(--velum-ink-muted)] truncate" style={{ fontFamily: bodyCss }}>
                                  {kit.bodyFont} · {kit.headingFont}
                                </div>
                              </div>
                            </div>
                            {isActiveKit && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft,var(--velum-accent-brand-soft))] text-[var(--accent-text,var(--velum-accent-brand))] text-[11px] font-semibold shrink-0">
                                <Check className="w-3 h-3" strokeWidth={2.2} aria-hidden="true" />
                                Applied
                              </span>
                            )}
                          </div>
                          <div className="flex h-5 rounded-[6px] overflow-hidden gap-[1.5px]">
                            {kit.palette.map((hex, i) => (
                              <button
                                key={`${kit.id}-${i}`}
                                type="button"
                                aria-label={`Copy color ${hex}`}
                                title={`Click to copy ${hex.toUpperCase()}`}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  void navigator.clipboard?.writeText(hex).catch(() => {});
                                  onNotify(`Copied ${hex.toUpperCase()}`);
                                }}
                                className="flex-1 h-full hover:opacity-85 transition-opacity cursor-pointer"
                                style={{ backgroundColor: hex, boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))' }}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="flex-1 inline-flex"
                              title={isActiveKit ? 'Already applied to this deck' : `Apply ${kit.name} to deck`}
                            >
                              <Button
                                variant="secondary"
                                size="xs"
                                disabled={isActiveKit}
                                className="deck-tactile-btn w-full justify-center bg-transparent hover:bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-none rounded-[6px]"
                                onClick={() => onApplyDeckState(applyBrandKitToDeckState(deckState, kit), `Applied "${kit.name}" brand kit`)}
                              >
                                {isActiveKit ? 'Applied' : 'Apply to deck'}
                              </Button>
                            </span>
                            <label className="deck-tactile-btn h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-transparent hover:bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center cursor-pointer whitespace-nowrap" title="Add brand logo">
                              Add logo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(ev) => {
                                  const file = ev.target.files?.[0];
                                  ev.target.value = '';
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    const url = String(reader.result || '');
                                    const updated = brandKits.map((bk) => (bk.id === kit.id ? { ...bk, logoDataUrl: url } : bk));
                                    setBrandKits(updated);
                                    saveNamedBrandKits(updated);
                                    onNotify(`Updated logo for "${kit.name}"`);
                                  };
                                  reader.readAsDataURL(file);
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ---------- UPLOADS (Images, Video Clips, Audio Narration, Starter Media) ---------- */}
              {activeTab === 'uploads' && (
                <>
                  <div className="space-y-2">
                    <Button
                      variant="secondary"
                      size="md"
                      data-testid="deck-tool-image"
                      className="w-full justify-center"
                      onClick={onTriggerImageUpload}
                    >
                      <Upload className="w-4 h-4" />
                      <span>Upload image</span>
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) =>
                          setDragAssetPayload(e, {
                            kind: 'element',
                            element: createDeckCanvasElement('video'),
                          })
                        }
                        data-testid="deck-tool-video"
                        onClick={onInsertVideo}
                        className="h-10 px-2.5 rounded-[9px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors"
                      >
                        <Film className="w-3.5 h-3.5 shrink-0" />
                        <span>Video clip</span>
                      </button>
                      <button
                        type="button"
                        data-testid="deck-tool-audio"
                        onClick={onOpenAudioRecorder}
                        className="h-10 px-2.5 rounded-[9px] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors"
                      >
                        <Mic className="w-3.5 h-3.5 shrink-0" />
                        <span>Audio</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Editorial studies</span>
                    <div className="grid grid-cols-2 gap-2">
                      {DECK_STARTER_MEDIA.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            setDragAssetPayload(e, {
                              kind: 'media',
                              src: m.src,
                              alt: m.label,
                              element: createDeckCanvasElement('image', {
                                src: m.src,
                                alt: m.label,
                                objectFit: 'contain',
                              }),
                            })
                          }
                          title={`Insert ${m.label} (or drag to slide)`}
                          onClick={() => onInsertStarterMedia(m.src, m.label)}
                          className="group rounded-[9px] overflow-hidden ring-1 ring-[var(--velum-border)] hover:ring-[var(--velum-accent-brand)] cursor-pointer transition-shadow text-left"
                        >
                          <div className="aspect-[4/3] w-full flex items-center justify-center p-2" style={{ backgroundColor: m.bg }}>
                            <img src={m.src} alt={m.label} className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
                          </div>
                          <div className="px-2 py-1 text-[11px] font-medium text-[var(--velum-ink-secondary)] truncate bg-[var(--velum-surface)]">
                            {m.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>
        </>
      )}

      {/* Mobile Bottom Tool Dock (replaces stacked top bars!) */}
      <nav
        aria-label="Mobile deck tools"
        data-testid="deck-mobile-tool-dock"
        className="md:hidden fixed bottom-0 inset-x-0 h-[58px] px-2 bg-[var(--velum-surface)] border-t border-[var(--velum-border)] flex items-center gap-1 overflow-x-auto no-scrollbar z-30"
      >
        {RAIL_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={`mob-${item.id}`}
              type="button"
              aria-pressed={isActive}
              onClick={() => toggleTab(item.id)}
              className={`min-w-[60px] h-11 px-2 rounded-[8px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                  : 'text-[var(--velum-ink-muted)]'
              }`}
            >
              {item.icon}
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
        {onOpenLayers && (
          <button
            type="button"
            aria-pressed={Boolean(layersActive)}
            onClick={onOpenLayers}
            className={`min-w-[60px] h-11 px-2 rounded-[8px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
              layersActive ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : 'text-[var(--velum-ink-muted)]'
            }`}
          >
            <Layers className="w-[18px] h-[18px]" strokeWidth={1.5} />
            <span className="leading-none">Layers</span>
          </button>
        )}
      </nav>
    </>
  );
}
