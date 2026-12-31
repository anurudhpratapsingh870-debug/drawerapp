import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './deck-workbench.css';
import { zipSync } from 'fflate';
import { DeckPagePicker } from './DeckPagePicker';
import { selectDeckPages, type SlideScope } from '../../utils/deckPages';
import {
  Upload,
  FileText,
  Presentation,
  FileCode,
  Printer,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Film,
  Grid,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  MessageSquare,
  Search,
  Maximize2,
  Mic,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Plus,
  Clock,
  Keyboard,
  QrCode,
  Blocks,
  Shapes,
  Sparkles,
  Table2,
  Trash2,
  Type,
} from 'lucide-react';
import { StudioSymbol } from '../icons/StudioSymbol';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  DECK_FORMAT_PRESETS,
  DECK_LAYOUT_META,
  DECK_STARTER_MEDIA,
  DECK_STARTER_TEMPLATES,
  DECK_TEXT_PRESETS,
  DECK_THEME_PRESETS,
  type DeckApprovalState,
  type DeckAudioTrack,
  type DeckCanvasElement,
  type DeckEnterAnimation,
  type DeckMotionCurve,
  type DeckPinnedComment,
  type DeckRichTextSpan,
  type DeckShapeType,
  type DeckSlideTransition,
  insertDeckObject,
  adaptSlideInkToBackground,
  alignMultipleElementsOnSlide,
  applyMagicAnimateChoreography,
  applyThemePresetToSlide,
  convertSlideToFreeCanvas,
  copyElementStyle,
  createDeckCanvasElement,
  deleteElementsFromSlide,
  distributeElementsOnSlide,
  duplicateElementsOnSlide,
  findAndReplaceInDeck,
  findOpenCanvasPosition,
  getDeckCanvasSize,
  groupElementsOnSlide,
  mergeSelectedTableCells,
  moveElementToLayerTarget,
  reorderElementZ,
  resizeDeckStateMagic,
  tidyUpElementsOnSlide,
  ungroupElementsOnSlide,
  unmergeTableCell,
  applyStyleToTableCells,
  updateElementOnSlide,
  DeckAiPatchResult,
  DeckSlashCommandId,
  DeckSlide,
  DeckSlideLayout,
  DeckSlideStatus,
  DeckState,
  DeckStudioMode,
  TeamMasterSlide,
  addDeckSlide,
  applyAiDeckStorytellerResult,
  applyDeckAiEditPatch,
  applySlashCommand,
  attachPortalToSlide,
  auditDeckReadability,
  computeDeckSpeakingBudget,
  createDefaultDeckState,
  deleteDeckSlide,
  deleteTeamMasterSlide,
  duplicateDeckSlide,
  exportDeckToMarkdownHandout,
  exportDeckToPdfBytes,
  exportDeckToPptxBytes,
  exportDeckToStandaloneHtml,
  extractDeckWorkspaceMetrics,
  generateDeckFromWorkspaceScenes,
  getPresentableSlides,
  hydrateDeckState,
  importMarkdownToDeck,
  importPptxBytesToDeck,
  insertMasterSlideIntoDeck,
  loadTeamMasterSlides,
  moveDeckSlideToIndex,
  reorderDeckSlide,
  resetDeckSlidePollVotes,
  saveTeamMasterSlide,
  submitWordCloudEntry,
  syncDeckToPreviewElements,
  toggleSlideHidden,
  updateDeckSlide,
  voteDeckSlidePoll,
} from '../../utils/deckEngine';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import {
  IconArrowLeft,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconDownload,
  IconFlowPulse,
  IconImage,
  IconLink,
  IconMaximize,
  IconMoreHorizontal,
  IconSidebarRight,
  IconText,
  IconMoon,
  IconPlay,
  IconPlus,
  IconRedo,
  IconSpark,
  IconSun,
  IconUndo,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from '../ui/LinkedSuiteSwitcher';
import { StudioTopBar } from '../ui/StudioTopBar';
import { StudioFileNavigation } from '../ui/StudioFileNavigation';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  Input,
  Slider,
} from '@/src/components/ui';
import { DeckSlideStage } from './DeckSlideStage';
import { DeckCanvasStage } from './DeckCanvasStage';
import { DeckObjectInspector } from './DeckObjectInspector';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import { DeckMotionTimeline } from './DeckMotionTimeline';
import { DeckCanvaToolbar, type DeckAiRewriteMode } from './DeckCanvaToolbar';
import { DECK_VECTOR_ICONS } from './DeckVectorIcons';
import { exportDeckAsVisualPdfBlob, exportDeckAsWebmVideo, exportSlideAsImageBlob, exportSlideAsSvgString } from '../../utils/deckExporter';
import { DeckInspectorPanel } from './DeckInspectorPanel';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { DeckPresenterModal } from './DeckPresenterModal';
import {
  DeckAnalyticsAndRoomView,
  DeckBrandKitModal,
  DeckNarrationRecorder,
  DeckReadabilityModal,
  DeckSlashCommandModal,
} from './DeckModalsAndPanels';
import { DeckProjectTabs } from './DeckProjectTabs';
import { DeckOutlineView } from './DeckOutlineView';
import { DeckAssetsDrawer, type DeckToolRailTab } from './DeckAssetsDrawer';
import { DeckDocToDeckModal } from './DeckDocToDeckModal';
import { DeckBottomPagesStrip } from './DeckBottomPagesStrip';
import { DeckHistoryModal } from './DeckHistoryModal';
import { DeckExportModal } from './DeckExportModal';
import { DeckSharePermissionsModal } from './DeckSharePermissionsModal';
import { DeckCommentsDrawer } from './DeckCommentsDrawer';
import { DeckAiDirectorDrawer } from './DeckAiDirectorDrawer';
import { DeckPrimitivesGallery } from './DeckPrimitivesGallery';
import { shortcutLabel } from '../../utils/deckFormat';
import { DeckMagicDesignModal, type DeckMagicTab } from './DeckMagicDesignModal';
import { DeckQuickActionsPopover, type DeckQuickActionId } from './DeckQuickActionsPopover';
import { DeckChartDataModal } from './DeckChartDataModal';
import type { DeckRichTextEditorHandle } from './DeckRichTextEditor';
import { useDeckShortcuts } from './hooks/useDeckShortcuts';
import { useDeckCollab, useDeckRevisions } from './hooks/useDeckPersistence';
import { addNodeToDiagramGroup, buildDeckDiagramElements } from '../../utils/deckDiagrams';
import {
  type DeckBackgroundPreset,
  type DeckMediaItem,
  DECK_PHOTO_FRAME_PRESETS,
  buildPhotoFrameElements,
} from '../../utils/deckMediaCatalog';
import { applyStyleToRange } from '../../utils/deckRichText';
import { requestInlineRewrite } from '../../utils/deckAiDesign';
import { recordDeckSlideDwell, saveDeckRecoverySnapshot } from '../../utils/deckOfflineQueue';
import {
  type DeckTabsStorage,
  type DeckWorkspaceMode,
  closeOpenDeckTab,
  loadDeckPanelWidths,
  loadDeckTabs,
  reopenLastClosedDeckTab,
  reorderOpenDeckTabs,
  saveDeckPanelWidths,
  saveDeckTabs,
  upsertOpenDeckTab,
} from '../../utils/deckWorkspace';
import { DeckAiCommandBar } from './DeckAiCommandBar';
import { StudioBrandGraphButton } from '../studio/StudioBrandGraphButton';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb } from '../ui/VelumPrimitives';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

export interface DeckStudioAppProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onUpdateScene: (updated: SceneDocument) => void;
  onSwitchScene: (sceneId: string) => void;
  onCreateDeckBoard: () => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
}

const MODE_TABS: { id: DeckStudioMode; label: string; shortLabel: string; shortcut: string }[] = [
  { id: 'edit', label: 'Edit', shortLabel: 'Edit', shortcut: '1' },
  { id: 'grid', label: 'Slide Grid', shortLabel: 'Grid', shortcut: '2' },
  { id: 'notes', label: 'Notes', shortLabel: 'Notes', shortcut: '3' },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Stats', shortcut: '4' },
];

function triggerDownload(filename: string, content: BlobPart, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SHAPE_GALLERY: { id: DeckShapeType; label: string; icon: React.ReactNode }[] = [
  { id: 'rect', label: 'Square', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><rect x="4" y="6" width="20" height="16" fill="currentColor" /></svg> },
  { id: 'rounded', label: 'Rounded', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><rect x="4" y="6" width="20" height="16" rx="4" fill="currentColor" /></svg> },
  { id: 'circle', label: 'Circle', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><circle cx="14" cy="14" r="9" fill="currentColor" /></svg> },
  { id: 'triangle', label: 'Triangle', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><polygon points="14,4 25,23 3,23" fill="currentColor" /></svg> },
  { id: 'diamond', label: 'Diamond', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><polygon points="14,3 25,14 14,25 3,14" fill="currentColor" /></svg> },
  { id: 'star', label: 'Star', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><polygon points="14,3 17,10 25,11 19,16 21,24 14,20 7,24 9,16 3,11 11,10" fill="currentColor" /></svg> },
  { id: 'arch', label: 'Arch', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><path d="M5,24 V13 A9,9 0 0 1 23,13 V24 Z" fill="currentColor" /></svg> },
  { id: 'badge', label: 'Badge', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><polygon points="14,2 17,6 22,5 23,10 27,14 23,18 22,23 17,22 14,26 11,22 6,23 5,18 1,14 5,10 6,5 11,6" fill="currentColor" /></svg> },
  { id: 'bubble', label: 'Bubble', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><path d="M4,6 H24 Q26,6 26,8 V18 Q26,20 24,20 H11 L6,25 L7,20 H4 Q2,20 2,18 V8 Q2,6 4,6 Z" fill="currentColor" /></svg> },
  { id: 'pill', label: 'Pill', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><rect x="3" y="9" width="22" height="10" rx="5" fill="currentColor" /></svg> },
  { id: 'line', label: 'Line', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><line x1="4" y1="14" x2="24" y2="14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg> },
  { id: 'arrow', label: 'Arrow', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><line x1="4" y1="14" x2="20" y2="14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /><polygon points="25,14 18,9 18,19" fill="currentColor" /></svg> },
  { id: 'divider', label: 'Divider', icon: <svg viewBox="0 0 28 28" className="w-6 h-6"><line x1="4" y1="14" x2="24" y2="14" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" /></svg> },
];

function DeckSlidePreview({ slide, allScenes = [] }: { slide: DeckSlide; allScenes?: SceneDocument[] }) {
  return <DeckScaledSlideThumb slide={slide} allScenes={allScenes} />;
}

function _LegacyDeckSlidePreviewUnused({ slide }: { slide: DeckSlide }) {
  return (
    <span className="deck-slide-preview" data-surface={slide.surface} data-layout={slide.layout} aria-hidden="true">
      <span className="deck-slide-preview-copy">
        {slide.kicker && <span className="deck-slide-preview-kicker">{slide.kicker}</span>}
        <strong>{slide.title || 'Untitled slide'}</strong>
        {slide.subtitle && <span className="deck-slide-preview-subtitle">{slide.subtitle}</span>}
      </span>
      {slide.layout === 'code-quote' && slide.mediaUrl && <img src={slide.mediaUrl} alt="" loading="lazy" />}
      {(slide.layout === 'metrics' || slide.layout === 'chart') && slide.metrics.length > 0 && (
        <span className="deck-slide-preview-metrics">
          {slide.metrics.slice(0, 3).map((metric) => <span key={metric.id}>{metric.value}</span>)}
        </span>
      )}
    </span>
  );
}

export function DeckStudioApp({
  scene,
  allScenes,
  onUpdateScene,
  onSwitchScene,
  onCreateDeckBoard,
  onBackToWorkspace,
  onBackToMarketing,
  appTheme,
  onToggleTheme,
  localSaveStatus,
  cloudSyncStatus,
}: DeckStudioAppProps) {
  const [deckState, setDeckState] = useState<DeckState>(() => ({
    ...hydrateDeckState(scene),
    mode: 'edit',
  }));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [activeSlideId, setActiveSlideId] = useState<string>(
    () => hydrateDeckState(scene).slides[0]?.id || ''
  );
  const slideEnteredAtRef = useRef<number>(Date.now());
  useEffect(() => {
    const enteredAt = Date.now();
    slideEnteredAtRef.current = enteredAt;
    const currentSlideId = activeSlideId;
    const currentSceneId = scene.id;
    return () => {
      const elapsedSec = (Date.now() - enteredAt) / 1000;
      if (currentSlideId && elapsedSec >= 0.5) {
        recordDeckSlideDwell(currentSceneId, currentSlideId, elapsedSec);
      }
    };
  }, [scene.id, activeSlideId]);
  const [slideZoomPct, setSlideZoomPct] = useState(72);
  const [autoFitZoom, setAutoFitZoom] = useState(true);
  const stageScrollerRef = useRef<HTMLDivElement | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [activeDeckTool, setActiveDeckTool] = useState<'select' | 'text' | 'shape' | 'image' | 'chart' | 'table' | 'audio' | 'link'>('select');
  const [selectedElIds, setSelectedElIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [clipboardEls, setClipboardEls] = useState<DeckCanvasElement[]>([]);
  const [cropElementId, setCropElementId] = useState<string | null>(null);
  const [selectedTableCells, setSelectedTableCells] = useState<{ elementId: string; cells: string[] } | null>(null);
  const [drawingMotionCurveForId, setDrawingMotionCurveForId] = useState<string | null>(null);
  const [guidesLocked, setGuidesLocked] = useState(false);
  const [quickActionsState, setQuickActionsState] = useState<{
    open: boolean;
    anchor: { clientX: number; clientY: number } | null;
    canvasPos: { x: number; y: number } | null;
  }>({ open: false, anchor: null, canvasPos: null });
  const [chartDataModalElId, setChartDataModalElId] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [aiDirectorOpen, setAiDirectorOpen] = useState(false);
  const [commentPinMode, setCommentPinMode] = useState(false);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [magicModalOpen, setMagicModalOpen] = useState(false);
  const [magicModalTab, setMagicModalTab] = useState<DeckMagicTab>('design');
  const richTextEditorRef = useRef<DeckRichTextEditorHandle | null>(null);
  const [previewTransitionKey, setPreviewTransitionKey] = useState(0);
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [textMenuOpen, setTextMenuOpen] = useState(false);
  const [iconMenuOpen, setIconMenuOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [imageMenuOpen, setImageMenuOpen] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [showBleed, setShowBleed] = useState(false);
  const [findModalOpen, setFindModalOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const {
    serverRevisions,
    revisionsError,
    revisionsLoading,
    loadServerRevisions,
    saveServerRevision,
  } = useDeckRevisions(scene.id, historyModalOpen);
  const [requestedInspectorTab, setRequestedInspectorTab] = useState<{ tab: 'design' | 'layers' | 'animate'; nonce: number } | null>(null);
  const [visualPdfPct, setVisualPdfPct] = useState<number | null>(null);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isMotionPlaying, setIsMotionPlaying] = useState(false);
  const [isMotionScrubbing, setIsMotionScrubbing] = useState(false);
  const [gridOverviewOpen, setGridOverviewOpen] = useState(false);
  const [copiedStyle, setCopiedStyle] = useState<Partial<DeckCanvasElement> | null>(null);
  const [videoExportPct, setVideoExportPct] = useState<number | null>(null);
  const [exportBusyLabel, setExportBusyLabel] = useState<string | null>(null);
  const canvasImageInputRef = useRef<HTMLInputElement | null>(null);

  // Walkthrough chapter & narration Play-All
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isPlayingAll, setIsPlayingAll] = useState(false);

  // Grid filter & drag reorder
  const [gridStatusFilter, setGridStatusFilter] = useState<'all' | DeckSlideStatus>('all');
  const [dragSlideId, setDragSlideId] = useState<string | null>(null);
  const [dragOverSlideId, setDragOverSlideId] = useState<string | null>(null);
  const [dropInsertIdx, setDropInsertIdx] = useState<number | null>(null);
  const [addSlideMenuOpen, setAddSlideMenuOpen] = useState(false);
  const [compactHeader, setCompactHeader] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
  );
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 639px)');
    const update = () => setCompactHeader(phone.matches);
    phone.addEventListener('change', update);
    return () => phone.removeEventListener('change', update);
  }, []);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [focusEditing, setFocusEditing] = useState(false);
  const [pagesStripOpen, setPagesStripOpen] = useState(true);
  const [galleryOpen, setGalleryOpen] = useState(
    () => typeof window !== 'undefined' && window.location.search.includes('deck-gallery=1')
  );
  const bottomBarRef = useRef<HTMLDivElement | null>(null);
  const [bottomBarWidth, setBottomBarWidth] = useState(1200);
  useEffect(() => {
    const el = bottomBarRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (typeof w === 'number' && w > 0) setBottomBarWidth(w);
    });
    ro.observe(el);
    setBottomBarWidth(el.getBoundingClientRect().width || 1200);
    return () => ro.disconnect();
  }, [deckState.mode, focusEditing]);
  const [compactSlides,setCompactSlides] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const [tabsState, setTabsState] = useState<DeckTabsStorage>(() =>
    upsertOpenDeckTab(loadDeckTabs(), {
      sceneId: scene.id,
      title: scene.title,
      activeSlideId: hydrateDeckState(scene).slides[0]?.id || '',
    })
  );
  const [panelWidths, setPanelWidths] = useState(() => loadDeckPanelWidths());
  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>([]);
  const [bulkSectionDraft, setBulkSectionDraft] = useState('');
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [toolRailTab, setToolRailTab] = useState<DeckToolRailTab | null>(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches ? 'design' : null
  );
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [transparentPng, setTransparentPng] = useState(false);
  const [draftRecovery, setDraftRecovery] = useState<{ savedAt: number; state: DeckState } | null>(() => {
    try {
      const raw = window.localStorage.getItem(`calque_deck_draft_${scene.id}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { savedAt: number; state: DeckState };
      if (parsed?.state?.slides?.length && Date.now() - parsed.savedAt < 7 * 24 * 60 * 60 * 1000) {
        return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const activeWorkspaceMode: DeckWorkspaceMode = focusEditing
    ? 'focus'
    : deckState.mode === 'grid'
      ? 'organize'
      : timelineOpen
        ? 'motion'
        : 'design';

  const startPanelResize = useCallback(
    (side: 'left' | 'right', startEvent: React.PointerEvent) => {
      startEvent.preventDefault();
      const startX = startEvent.clientX;
      const startW = panelWidths[side];
      const onMove = (ev: PointerEvent) => {
        const delta = side === 'left' ? ev.clientX - startX : startX - ev.clientX;
        const clamped =
          side === 'left'
            ? Math.max(152, Math.min(320, startW + delta))
            : Math.max(248, Math.min(420, startW + delta));
        setPanelWidths((prev) => ({ ...prev, [side]: clamped }));
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        setPanelWidths((latest) => {
          saveDeckPanelWidths(latest);
          return latest;
        });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [panelWidths]
  );

  // Team Master Slides
  const [masters, setMasters] = useState<TeamMasterSlide[]>(() => loadTeamMasterSlides());

  // Modals & Drawers
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [presenterOpen, setPresenterOpen] = useState(false);
  const [portalModalOpen, setPortalModalOpen] = useState(false);
  const [slashModalOpen, setSlashModalOpen] = useState(false);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  useEffect(() => {
    const compact = window.matchMedia('(max-width: 1023px)');
    const closeOnCompact = () => {
      if (compact.matches) setInspectorOpen(false);
    };
    compact.addEventListener('change', closeOnCompact);
    return () => compact.removeEventListener('change', closeOnCompact);
  }, []);

  const fileTrigger = useRef<HTMLButtonElement>(null);
  const returnToShare = useRef(false);
  const shareTrigger = useRef<HTMLButtonElement>(null);
  const [fileTab, setFileTab] = useState<'import' | 'export'>('export');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // AI Storyteller & Markdown Import State
  const [aiBrief, setAiBrief] = useState('');
  const [aiSelectedBoardIds, setAiSelectedBoardIds] = useState<string[]>([]);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [mdImportDraft, setMdImportDraft] = useState('');
  const pptxInput = useRef<HTMLInputElement>(null);
  const focusImportError = useCallback((node: HTMLDivElement | null) => node?.focus(), []);
  const pptxRequest = useRef(0);
  const [pptx, setPptx] = useState<
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'ready'; name: string; deck: DeckState }
    | null
  >(null);
  const [exportScope, setExportScope] = useState<SlideScope>('all');
  const [exportRange, setExportRange] = useState('');
  const [importScope, setImportScope] = useState<SlideScope>('all');
  const [importRange, setImportRange] = useState('');
  const [printPages, setPrintPages] = useState<DeckSlide[] | null>(null);
  const [exportIssue, setExportIssue] = useState<{ message: string; retry: () => void } | null>(null);
  const [replaceDeck, setReplaceDeck] = useState(false);

  useEffect(() => {
    setExportScope('all');
    setExportRange('');
    setExportIssue(null);
    setPptx(null);
    setReplaceDeck(false);
    return () => { pptxRequest.current += 1; };
  }, [exportModalOpen, scene.id]);

  // Multi-step Undo/Redo + Inline AI Copilot Bar
  const [undoStack, setUndoStack] = useState<Array<{ state: DeckState; title: string; label?: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ state: DeckState; title: string; label?: string }>>([]);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [pendingAiPatch, setPendingAiPatch] = useState<DeckAiPatchResult | null>(null);
  const aiCommandInputRef = useRef<HTMLInputElement | null>(null);

  const sceneIdRef = useRef(scene.id);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const deckStateRef = useRef(deckState);
  deckStateRef.current = deckState;
  const thumbListRef = useRef<HTMLDivElement | null>(null);
  const inspectorTriggerRef = useRef<HTMLButtonElement>(null);
  const assistantTriggerRef = useRef<HTMLButtonElement>(null);
  const focusTriggerRef = useRef<HTMLButtonElement>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const assistantOpen = showAssistant || copilotLoading || Boolean(copilotError || pendingAiPatch);

  const openInspector = (selector: string) => {
    setInspectorOpen(true);
    window.requestAnimationFrame(() => inspectorRef.current?.querySelector<HTMLElement>(selector)?.focus());
  };

  const openAssistant = () => {
    setShowAssistant(true);
    window.requestAnimationFrame(() => aiCommandInputRef.current?.focus());
  };

  const getInsertIndex = (event: React.DragEvent<HTMLDivElement>) => {
    const list = event.currentTarget;
    const horizontal = getComputedStyle(list).flexDirection === 'row';
    const thumbnails = Array.from(list.querySelectorAll<HTMLElement>('[data-deck-thumb-idx]'));
    const target = thumbnails.findIndex((thumbnail) => {
      const rect = thumbnail.getBoundingClientRect();
      return horizontal ? event.clientX < rect.left + rect.width / 2 : event.clientY < rect.top + rect.height / 2;
    });
    return target < 0 ? deckState.slides.length : target;
  };
  const dragSlideIdRef = useRef<string | null>(null);
  const dropInsertIdxRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = hydrateDeckState(scene);
      const savedTab = loadDeckTabs().open.find((t) => t.sceneId === scene.id);
      const restoredSlideId =
        savedTab?.activeSlideId && hydrated.slides.some((s) => s.id === savedTab.activeSlideId)
          ? savedTab.activeSlideId
          : hydrated.slides[0]?.id || '';
      const restoredMode = savedTab?.workspaceMode || 'design';
      setDeckState({ ...hydrated, mode: restoredMode === 'organize' ? 'grid' : 'edit' });
      setFocusEditing(restoredMode === 'focus');
      setTimelineOpen(restoredMode === 'motion');
      if (savedTab?.zoomPct) {
        setAutoFitZoom(false);
        setSlideZoomPct(savedTab.zoomPct);
      }
      setSelectedSlideIds([]);
      setTitleDraft(scene.title);
      setActiveSlideId(restoredSlideId);
      setIsRecording(false);
      setRecordSeconds(0);
      setIsPlayingAll(false);
      setUndoStack([]);
      setRedoStack([]);
      setPendingAiPatch(null);
      setCopilotError(null);
    }
  }, [scene]);

  // Sync titleDraft only when the persisted scene.title changes externally — never on user typing
  useEffect(() => {
    setTitleDraft(scene.title);
  }, [scene.id, scene.title]);

  useEffect(() => {
    setTabsState((prev) => {
      const next = upsertOpenDeckTab(prev, {
        sceneId: scene.id,
        title: scene.title,
        activeSlideId,
        zoomPct: slideZoomPct,
        workspaceMode: activeWorkspaceMode,
      });
      saveDeckTabs(next);
      return next;
    });
  }, [activeSlideId, activeWorkspaceMode, scene.id, scene.title, slideZoomPct]);

  useEffect(() => {
    document.title = `Calque Deck — ${scene.title}`;
  }, [scene.title]);

  useEffect(() => {
    if (localSaveStatus !== 'saving') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [localSaveStatus]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const lastUndoTsRef = useRef<number>(0);
  const commitDeckState = useCallback(
    (nextState: DeckState, overrideTitle?: string, options?: { skipHistory?: boolean; fromRemote?: boolean; coalesce?: boolean; actionLabel?: string }) => {
      const latestScene = sceneRef.current;
      const nextTitle = overrideTitle !== undefined ? overrideTitle : latestScene.title;
      if (!options?.skipHistory) {
        const now = Date.now();
        const shouldCoalesce = options?.coalesce !== false && now - lastUndoTsRef.current < 450;
        if (!shouldCoalesce) {
          const checkpoint = {
            state: deckStateRef.current,
            title: latestScene.title,
            label: options?.actionLabel || (nextState.slides.length !== deckStateRef.current.slides.length ? 'page change' : 'edit'),
          };
          setUndoStack((prev) => [...prev.slice(-39), checkpoint]);
        }
        lastUndoTsRef.current = now;
        setRedoStack([]);
      }
      deckStateRef.current = nextState;
      setDeckState(nextState);
      if (!options?.fromRemote) {
        pushCollabStateRef.current?.(nextState);
      }
      const previewElements = syncDeckToPreviewElements(nextTitle, nextState);
      try {
        window.localStorage.setItem(
          `calque_deck_draft_${latestScene.id}`,
          JSON.stringify({ savedAt: Date.now(), state: { ...nextState, snapshots: [] } })
        );
      } catch {
        // ignore quota errors
      }
      saveDeckRecoverySnapshot(latestScene.id, nextTitle, { ...nextState, snapshots: [] });
      onUpdateScene({
        ...latestScene,
        title: nextTitle,
        updatedAt: 'Just now',
        elements: previewElements,
        studioData: {
          ...(latestScene.studioData || {}),
          deck: nextState,
        },
      });
    },
    [onUpdateScene]
  );
  const pushCollabStateRef = useRef<((next: DeckState) => void) | null>(null);
  const { collaborators, pushLocalState, syncConflict, dismissConflict } = useDeckCollab({
    sceneId: scene.id,
    userName: 'Designer',
    deckStateRef,
    onApplyRemoteState: (remoteState) => {
      commitDeckState(remoteState, undefined, { skipHistory: true, fromRemote: true });
    },
  });
  pushCollabStateRef.current = pushLocalState;

  const rememberCanvasEdit = useCallback((label = 'canvas change') => {
    const checkpoint = { state: deckStateRef.current, title: sceneRef.current.title, label };
    setUndoStack(prev => [...prev.slice(-39), checkpoint]);
    setRedoStack([]);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    const current = { state: deckStateRef.current, title: sceneRef.current.title, label: prev.label };
    setRedoStack(r => [...r.slice(-39), current]);
    commitDeckState(prev.state, prev.title, { skipHistory: true });
    setTitleDraft(prev.title);
    if (!prev.state.slides.some((sl) => sl.id === activeSlideId)) {
      setActiveSlideId(prev.state.slides[0]?.id || '');
    }
    showToast(prev.label ? `Undid ${prev.label}` : 'Undid last change');
  }, [activeSlideId, commitDeckState, showToast, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    const current = { state: deckStateRef.current, title: sceneRef.current.title, label: next.label };
    setUndoStack(s => [...s.slice(-39), current]);
    commitDeckState(next.state, next.title, { skipHistory: true });
    setTitleDraft(next.title);
    if (!next.state.slides.some((sl) => sl.id === activeSlideId)) {
      setActiveSlideId(next.state.slides[0]?.id || '');
    }
    showToast(next.label ? `Redid ${next.label}` : 'Redid change');
  }, [activeSlideId, commitDeckState, redoStack, showToast]);

  const deckBoards = useMemo(
    () => allScenes.filter((s) => !s.isTrashed && resolveSceneSubApp(s) === 'deck'),
    [allScenes]
  );

  const portalBoards = useMemo(
    () => allScenes.filter((s) => !s.isTrashed && s.id !== scene.id),
    [allScenes, scene.id]
  );

  const activeSlideIndex = useMemo(() => {
    const idx = deckState.slides.findIndex((s) => s.id === activeSlideId);
    return idx >= 0 ? idx : 0;
  }, [activeSlideId, deckState.slides]);

  const activeSlide = deckState.slides[activeSlideIndex] || deckState.slides[0];
  const exportPages = useMemo(() => selectDeckPages(deckState.slides, exportScope, exportRange, activeSlideIndex),
    [deckState.slides, exportScope, exportRange, activeSlideIndex]);
  const exportState = useMemo(() => ({ ...deckState, slides: exportPages.slides, snapshots: [] }), [deckState, exportPages]);
  const importPages = useMemo(() => selectDeckPages(pptx?.phase === 'ready' ? pptx.deck.slides : [], importScope, importRange, 0, true),
    [pptx, importScope, importRange]);
  const exporting = Boolean(exportBusyLabel) || videoExportPct !== null || visualPdfPct !== null;
  const { width: canvasW, height: canvasH } = useMemo(() => getDeckCanvasSize(deckState), [deckState]);
  const documentColors = useMemo(() => {
    const out: string[] = [];
    const sl = deckState.slides[activeSlideIndex];
    if (sl?.backgroundColor) out.push(sl.backgroundColor);
    for (const el of sl?.elements || []) {
      if (el.color) out.push(el.color);
      if (el.fill) out.push(el.fill);
      if (el.bgFill) out.push(el.bgFill);
      if (el.gradient) out.push(el.gradient.from, el.gradient.to);
    }
    return out;
  }, [deckState.slides, activeSlideIndex]);

  const activeFormatLabel = useMemo(() => {
    const preset = DECK_FORMAT_PRESETS.find((f) => f.id === deckState.formatId);
    return preset ? preset.shortLabel : `${canvasW}×${canvasH}`;
  }, [deckState.formatId, canvasW, canvasH]);
  const selectedElement = useMemo(() => {
    if (!activeSlide || selectedElIds.length === 0) return null;
    return (activeSlide.elements || []).find((el) => el.id === selectedElIds[0]) || null;
  }, [activeSlide, selectedElIds]);

  useEffect(() => {
    setSelectedElIds([]);
    setEditingTextId(null);
    setPlayheadSec(0);
    setIsMotionPlaying(false);
  }, [activeSlideId]);

  useEffect(() => {
    if (!autoFitZoom || deckState.mode !== 'edit') return;
    const node = stageScrollerRef.current;
    if (!node) return;
    const calcFit = () => {
      const availW = Math.max(240, node.clientWidth - 72);
      const availH = Math.max(180, node.clientHeight - 84);
      const next = Math.max(25, Math.min(115, Math.floor(Math.min(availW / Math.max(1, canvasW), availH / Math.max(1, canvasH)) * 100)));
      setSlideZoomPct(next);
    };
    calcFit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(calcFit);
    ro.observe(node);
    return () => ro.disconnect();
  }, [autoFitZoom, canvasW, canvasH, deckState.mode, inspectorOpen, timelineOpen, focusEditing]);

  // Smooth real-time motion timeline playback
  useEffect(() => {
    if (!isMotionPlaying || !activeSlide) return;
    const dur = Math.max(1, activeSlide.sceneDurationSec || 5);
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      setPlayheadSec((prev) => {
        const next = prev + dt;
        return next >= dur ? 0 : next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isMotionPlaying, activeSlide]);

  const handleUpdateSlideByFn = useCallback((fn: (slide: DeckSlide) => DeckSlide, skipHistory = false) => {
    const curr = deckStateRef.current;
    const target = curr.slides.find((sl) => sl.id === activeSlideId) || curr.slides[0];
    if (!target) return;
    const nextSlide = fn(target);
    commitDeckState({ ...curr, slides: curr.slides.map((sl) => (sl.id === target.id ? nextSlide : sl)) }, undefined, { skipHistory });
  }, [activeSlideId, commitDeckState]);

  const handleInsertCanvasElement = useCallback((el: DeckCanvasElement, startEditing = false) => {
    const { brandKit } = deckStateRef.current;
    handleUpdateSlideByFn((sl) => insertDeckObject(sl, el, brandKit.headingFont === 'editorial' ? 'Instrument Serif' : 'DM Sans'));
    setSelectedElIds([el.id]);
    setActiveDeckTool('select');
    setInspectorOpen(window.matchMedia('(min-width: 1024px)').matches);
    if (startEditing) window.setTimeout(() => setEditingTextId(el.id), 20);
  }, [handleUpdateSlideByFn]);

  const handleUploadCanvasImage = useCallback((file: File, x = 360, y = 120) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || ''); if (!dataUrl) return;
      const uploaded = await uploadBlobToServer({ dataUrl, mimeType: file.type || 'image/png', fileName: file.name });
      handleInsertCanvasElement(createDeckCanvasElement('image', { src: uploaded?.url || dataUrl, alt: file.name, x: Math.max(20, x - 200), y: Math.max(20, y - 160), width: 420, height: 340, objectFit: 'contain' }));
      showToast('Added image to slide');
    };
    reader.readAsDataURL(file);
  }, [handleInsertCanvasElement, showToast]);

  const handleMagicResize = useCallback((w: number, h: number, formatId?: string) => {
    const next = resizeDeckStateMagic(deckStateRef.current, w, h, formatId);
    commitDeckState(next);
    const label = DECK_FORMAT_PRESETS.find((f) => f.id === formatId)?.shortLabel || `${w}×${h}`;
    showToast(`Magic Resized to ${label}`);
  }, [commitDeckState, showToast]);

  const handleCopyStyle = useCallback((el: DeckCanvasElement) => {
    setCopiedStyle(copyElementStyle(el));
    showToast('Copied element style');
  }, [showToast]);

  const handlePasteStyle = useCallback((id: string) => {
    if (!copiedStyle) return;
    handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, structuredClone(copiedStyle)));
    showToast('Applied copied style');
  }, [copiedStyle, handleUpdateSlideByFn, showToast]);

  const handleMagicAnimate = useCallback(() => {
    handleUpdateSlideByFn((sl) => applyMagicAnimateChoreography(sl));
    setTimelineOpen(true);
    setPlayheadSec(0);
    setIsMotionPlaying(true);
    showToast('Applied Magic Animate choreography');
  }, [handleUpdateSlideByFn, showToast]);

  const handleContextAction = useCallback((
    action: 'duplicate' | 'copy-style' | 'paste-style' | 'forward' | 'backward' | 'lock' | 'delete',
    elId: string
  ) => {
    const el = (deckStateRef.current.slides.find((s) => s.id === activeSlideId)?.elements || []).find((x) => x.id === elId);
    if (!el) return;
    if (action === 'duplicate') {
      let ids: string[] = [];
      handleUpdateSlideByFn((sl) => { const r = duplicateElementsOnSlide(sl, [elId]); ids = r.newIds; return r.slide; });
      if (ids.length) setSelectedElIds(ids);
    } else if (action === 'copy-style') {
      handleCopyStyle(el);
    } else if (action === 'paste-style') {
      handlePasteStyle(elId);
    } else if (action === 'forward') {
      handleUpdateSlideByFn((sl) => reorderElementZ(sl, elId, 'forward'));
    } else if (action === 'backward') {
      handleUpdateSlideByFn((sl) => reorderElementZ(sl, elId, 'backward'));
    } else if (action === 'lock') {
      handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, elId, { locked: !el.locked }));
    } else if (action === 'delete') {
      handleUpdateSlideByFn((sl) => deleteElementsFromSlide(sl, [elId]));
      setSelectedElIds((prev) => prev.filter((id) => id !== elId));
      showToast('Removed element');
    }
  }, [activeSlideId, handleCopyStyle, handlePasteStyle, handleUpdateSlideByFn, showToast]);

  const handleExportImages = async (format: 'png' | 'jpeg' | 'svg', scale = 1) => {
    if (!exportPages.slides.length) return;
    setExportIssue(null);
    const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'deck';
    const files: Record<string, Uint8Array> = {};
    const count = exportPages.slides.length;
    const renderState =
      format === 'png' && transparentPng
        ? { ...exportState, slides: exportState.slides.map((sl) => ({ ...sl, backgroundVisible: false })) }
        : exportState;
    try {
      for (const [index, slide] of exportPages.slides.entries()) {
        setExportBusyLabel('Rendering page ' + (index + 1) + ' of ' + count);
        const renderSlide = format === 'png' && transparentPng ? { ...slide, backgroundVisible: false } : slide;
        const blob = format === 'svg'
          ? new Blob([exportSlideAsSvgString(renderState, renderSlide)], { type: 'image/svg+xml' })
          : await exportSlideAsImageBlob(renderState, renderSlide, format, scale);
        const name = slug + '-p' + exportPages.numbers[index] + (format === 'svg' ? '.svg' : '-' + scale + 'x.' + (format === 'jpeg' ? 'jpg' : 'png'));
        if (count === 1) triggerDownload(name, blob, blob.type);
        else files[name] = new Uint8Array(await blob.arrayBuffer());
      }
      if (count > 1) triggerDownload(slug + '-pages.zip', new Uint8Array(zipSync(files, { level: 0 })), 'application/zip');
      showToast(count === 1 ? 'Downloaded image' : 'Downloaded ' + count + ' images as a ZIP file');
    } catch (error) {
      setExportIssue({ message: error instanceof Error ? error.message : 'Image rendering failed.', retry: () => void handleExportImages(format, scale) });
    } finally {
      setExportBusyLabel(null);
    }
  };

  const handleExportVisualPdf = async () => {
    setExportIssue(null);
    setVisualPdfPct(0);
    try {
      const blob = await exportDeckAsVisualPdfBlob(exportState, (pct) => setVisualPdfPct(pct), 1.5);
      const slug = sceneRef.current.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-design';
      triggerDownload(`${slug}.pdf`, blob, 'application/pdf');
      showToast('Exported visual multi-page PDF');
    } catch (err) {
      setExportIssue({ message: err instanceof Error ? err.message : 'Rendering failed.', retry: () => void handleExportVisualPdf() });
    } finally {
      window.setTimeout(() => setVisualPdfPct(null), 500);
    }
  };

  const handleSaveSnapshot = useCallback(
    (rawLabel?: string) => {
      const label = (rawLabel || '').trim() || `Snapshot ${(deckStateRef.current.snapshots?.length || 0) + 1}`;
      const snap = {
        id: `snap_${Date.now().toString(36)}`,
        label,
        savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        slides: structuredClone(deckStateRef.current.slides),
      };
      const nextSnaps = [snap, ...(deckStateRef.current.snapshots || [])].slice(0, 12);
      commitDeckState({ ...deckStateRef.current, snapshots: nextSnaps }, undefined, { skipHistory: true });
      void saveServerRevision(sceneRef.current.id, label, snap.slides);
      showToast(`Saved "${label}"`);
    },
    [commitDeckState, saveServerRevision, showToast]
  );

  const handleExportWebm = async () => {
    setExportIssue(null);
    setVideoExportPct(0);
    try {
      const blob = await exportDeckAsWebmVideo(exportState, (pct) => setVideoExportPct(pct), 30);
      const slug = sceneRef.current.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-video';
      triggerDownload(`${slug}.webm`, blob, blob.type || 'video/webm');
      showToast('Exported animated video (.webm)');
    } catch (err) {
      setExportIssue({ message: err instanceof Error ? err.message : 'Rendering failed.', retry: () => void handleExportWebm() });
    } finally {
      window.setTimeout(() => setVideoExportPct(null), 600);
    }
  };

  // Unified keyboard shortcuts moved into hooks/useDeckShortcuts.ts (mounted below handlers)

  useEffect(() => {
    thumbListRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeSlide?.id, deckState.mode, focusEditing]);
  const readabilityIssues = useMemo(() => auditDeckReadability(deckState), [deckState]);

  // Play-All Narrated Slides Loop in Notes view
  useEffect(() => {
    if (!isPlayingAll || deckState.slides.length <= 1) return;
    const durMs = Math.max(3, Math.min(20, activeSlide?.narration?.durationSec || 4)) * 1000;
    const tid = window.setTimeout(() => {
      if (activeSlideIndex < deckState.slides.length - 1) {
        setActiveSlideId(deckState.slides[activeSlideIndex + 1].id);
      } else {
        setIsPlayingAll(false);
        showToast('Finished Play-All deck walkthrough');
      }
    }, durMs);
    return () => window.clearTimeout(tid);
  }, [activeSlide?.narration?.durationSec, activeSlideIndex, deckState.slides, isPlayingAll, showToast]);

  const handleSelectSlide = useCallback(
    (slideId: string) => {
      setActiveSlideId(slideId);
      if (isRecording) {
        const target = deckState.slides.find((s) => s.id === slideId);
        if (target) {
          const chapter = {
            id: `wc_${Date.now().toString(36)}`,
            slideId: target.id,
            slideTitle: target.title,
            timestampSec: recordSeconds,
            note: target.speakerNotes.slice(0, 120) || `Walkthrough chapter for ${target.title}`,
          };
          commitDeckState({
            ...deckState,
            walkthroughChapters: [...deckState.walkthroughChapters, chapter],
          });
        }
      }
    },
    [commitDeckState, deckState, isRecording, recordSeconds]
  );

  // Phase A-D helper handlers
  const handleAddSlideAfter = useCallback(
    (afterId?: string) => {
      const targetId = afterId || activeSlide?.id;
      const cur = deckStateRef.current;
      const refSlide = cur.slides.find((s) => s.id === targetId) || cur.slides[cur.slides.length - 1];
      const isCleanDeck = Boolean(refSlide && !refSlide.kicker && (refSlide.bullets?.length || 0) === 0);
      const { state: added, newSlideId } = addDeckSlide(cur, 'split', targetId);
      const next = isCleanDeck
        ? updateDeckSlide(added, newSlideId, {
            kicker: '',
            title: '',
            subtitle: '',
            bullets: [],
            elements: [],
            backgroundColor: refSlide?.backgroundColor || '#ffffff',
            backgroundGradient: refSlide?.backgroundGradient ?? null,
            surface: refSlide?.surface || 'paper',
          })
        : added;
      commitDeckState(next);
      setActiveSlideId(newSlideId);
    },
    [activeSlide?.id, commitDeckState]
  );

  const handleInsertMultipleElements = useCallback(
    (els: DeckCanvasElement[], label: string) => {
      handleUpdateSlideByFn((sl) => ({ ...sl, elements: [...(sl.elements || []), ...els] }));
      setSelectedElIds(els.map((e) => e.id));
      showToast(label);
    },
    [handleUpdateSlideByFn, showToast]
  );

  const handleTidyUp = useCallback(
    (ids: string[]) => {
      const targetIds = ids.length >= 2 ? ids : selectedElIds;
      if (targetIds.length < 2) return;
      handleUpdateSlideByFn((sl) => tidyUpElementsOnSlide(sl, targetIds, canvasW, canvasH));
      showToast('Tidied up alignment & spacing');
    },
    [canvasW, canvasH, handleUpdateSlideByFn, selectedElIds, showToast]
  );

  const handleUpdateSlideTransition = useCallback(
    (slideId: string, transition: DeckSlideTransition, durationSec: number, applyAll: boolean) => {
      const curr = deckStateRef.current;
      const nextSlides = curr.slides.map((sl) =>
        applyAll || sl.id === slideId
          ? { ...sl, transition, transitionDurationSec: durationSec }
          : sl
      );
      commitDeckState({ ...curr, slides: nextSlides });
      if (applyAll) showToast(`Applied ${transition} to all pages`);
      else if (transition === 'match-move') showToast('Enabled Match & Move transition');
    },
    [commitDeckState, showToast]
  );

  const handleQuickAction = useCallback(
    (actionId: DeckQuickActionId, canvasPos?: { x: number; y: number } | null) => {
      const sl = deckStateRef.current.slides.find((s) => s.id === activeSlideId);
      const els = sl?.elements || [];
      const cx = canvasPos?.x ?? Math.round(canvasW * 0.35);
      const cy = canvasPos?.y ?? Math.round(canvasH * 0.3);
      const posFor = (w: number, h: number) =>
        canvasPos
          ? { x: Math.max(20, Math.min(canvasW - w - 20, Math.round(cx - w / 2))), y: Math.max(20, Math.min(canvasH - h - 20, Math.round(cy - h / 2))) }
          : findOpenCanvasPosition(els, w, h, canvasW, canvasH, { x: cx, y: cy });

      if (actionId === 'text') {
        const p = posFor(480, 96);
        handleInsertCanvasElement(createDeckCanvasElement('text', { ...p, width: 480 }), true);
      } else if (actionId === 'rect') {
        const p = posFor(220, 140);
        handleInsertCanvasElement(createDeckCanvasElement('shape', { shapeType: 'rounded', ...p, width: 220, height: 140, borderRadius: 12 }));
      } else if (actionId === 'circle') {
        const p = posFor(180, 180);
        handleInsertCanvasElement(createDeckCanvasElement('shape', { shapeType: 'circle', ...p, width: 180, height: 180 }));
      } else if (actionId === 'line') {
        const p = posFor(320, 28);
        handleInsertCanvasElement(createDeckCanvasElement('shape', { shapeType: 'line', ...p, width: 320, height: 28, strokeWidth: 4 }));
      } else if (actionId === 'arrow') {
        const p = posFor(280, 36);
        handleInsertCanvasElement(createDeckCanvasElement('shape', { shapeType: 'arrow', ...p, width: 280, height: 36, strokeWidth: 4 }));
      } else if (actionId === 'pie-chart' || actionId === 'bar-chart') {
        const p = posFor(640, 340);
        const chart = createDeckCanvasElement('chart', { ...p, width: 640, height: 340 });
        if (chart.chartData) chart.chartData.chartType = actionId === 'pie-chart' ? 'pie' : 'bar';
        handleInsertCanvasElement(chart);
      } else if (actionId === 'table') {
        const p = posFor(680, 260);
        handleInsertCanvasElement(createDeckCanvasElement('table', { ...p, width: 680, height: 260 }));
      } else if (actionId === 'swot-diagram') {
        handleInsertMultipleElements(buildDeckDiagramElements('swot', canvasW, canvasH), 'Inserted SWOT Analysis');
      } else if (actionId === 'flowchart-diagram') {
        handleInsertMultipleElements(buildDeckDiagramElements('process', canvasW, canvasH), 'Inserted Process Flow');
      } else if (actionId === 'photo-frame') {
        const frame = DECK_PHOTO_FRAME_PRESETS[0];
        if (frame) {
          handleInsertMultipleElements(buildPhotoFrameElements(frame.frameShape, Math.round(canvasW * 0.35), Math.round(canvasH * 0.25)), `Inserted ${frame.label}`);
        }
      } else if (actionId === 'add-page') {
        handleAddSlideAfter(activeSlideId);
      } else if (actionId === 'tidy-up') {
        handleTidyUp(selectedElIds);
      } else if (actionId === 'magic-design') {
        setMagicModalTab('design');
        setMagicModalOpen(true);
      }
    },
    [activeSlideId, canvasW, canvasH, handleAddSlideAfter, handleInsertCanvasElement, handleInsertMultipleElements, handleTidyUp, selectedElIds]
  );

  const handleMergeTableCells = useCallback(
    (elId: string, explicitKeys?: string[]) => {
      const keys =
        explicitKeys && explicitKeys.length >= 2
          ? explicitKeys
          : selectedTableCells?.elementId === elId
            ? selectedTableCells.cells
            : [];
      if (keys.length >= 2) {
        handleUpdateSlideByFn((sl) => {
          const target = (sl.elements || []).find((e) => e.id === elId);
          if (!target || target.kind !== 'table') return sl;
          const patch = mergeSelectedTableCells(target, keys);
          return updateElementOnSlide(sl, elId, patch);
        });
        showToast(`Merged ${keys.length} table cells`);
        return;
      }
      handleUpdateSlideByFn((sl) => {
        const target = (sl.elements || []).find((e) => e.id === elId);
        if (!target || target.kind !== 'table' || !target.tableData) return sl;
        return updateElementOnSlide(sl, elId, {
          tableMergeHeader: !target.tableMergeHeader,
        });
      });
      showToast('Toggled merged header row');
    },
    [handleUpdateSlideByFn, selectedTableCells, showToast]
  );

  const handlePropagateMasterComponent = useCallback(
    (el: DeckCanvasElement) => {
      const matchKey = el.matchMoveKey || el.name;
      if (!matchKey) return;
      const curr = deckStateRef.current;
      let count = 0;
      const nextSlides = curr.slides.map((sl) => {
        let changed = false;
        const nextEls = (sl.elements || []).map((item) => {
          if (item.id === el.id) return item;
          if (
            (el.matchMoveKey && item.matchMoveKey === el.matchMoveKey) ||
            (!el.matchMoveKey && item.name === matchKey && item.kind === el.kind)
          ) {
            changed = true;
            count += 1;
            return {
              ...item,
              fill: el.fill,
              color: el.color,
              stroke: el.stroke,
              fontFamily: el.fontFamily,
              fontWeight: el.fontWeight,
              borderRadius: el.borderRadius,
              textEffects: el.textEffects,
            };
          }
          return item;
        });
        return changed ? { ...sl, elements: nextEls } : sl;
      });
      if (count > 0) {
        commitDeckState({ ...curr, slides: nextSlides });
        showToast(`Propagated styling to ${count} matching ${count === 1 ? 'instance' : 'instances'}`);
      } else {
        showToast('No other matching instances found across deck');
      }
    },
    [commitDeckState, showToast]
  );

  const handleAddComment = useCallback(
    (payload: { slideId: string; xPct: number; yPct: number; text: string; assignee?: string; mentions?: string[] }) => {
      const nextComment: DeckPinnedComment = {
        id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        slideId: payload.slideId,
        xPct: payload.xPct,
        yPct: payload.yPct,
        author: 'Designer',
        text: payload.text,
        assignee: payload.assignee,
        mentions: payload.mentions,
        resolved: false,
        createdAt: new Date().toISOString(),
        replies: [],
      };
      const curr = deckStateRef.current;
      commitDeckState({ ...curr, comments: [...(curr.comments || []), nextComment] });
      setActiveCommentId(nextComment.id);
      setCommentPinMode(false);
      showToast('Added comment');
    },
    [commitDeckState, showToast]
  );

  const handleReplyComment = useCallback(
    (commentId: string, text: string) => {
      const curr = deckStateRef.current;
      const nextComments = (curr.comments || []).map((c) =>
        c.id === commentId
          ? {
              ...c,
              replies: [
                ...(c.replies || []),
                {
                  id: `rpl_${Date.now().toString(36)}`,
                  author: 'Designer',
                  text,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : c
      );
      commitDeckState({ ...curr, comments: nextComments });
    },
    [commitDeckState]
  );

  const handleToggleResolveComment = useCallback(
    (commentId: string) => {
      const curr = deckStateRef.current;
      const nextComments = (curr.comments || []).map((c) =>
        c.id === commentId ? { ...c, resolved: !c.resolved } : c
      );
      commitDeckState({ ...curr, comments: nextComments });
    },
    [commitDeckState]
  );

  const handleDeleteComment = useCallback(
    (commentId: string) => {
      const curr = deckStateRef.current;
      commitDeckState({ ...curr, comments: (curr.comments || []).filter((c) => c.id !== commentId) });
      if (activeCommentId === commentId) setActiveCommentId(null);
      showToast('Deleted comment');
    },
    [activeCommentId, commitDeckState, showToast]
  );

  const handleChangeApproval = useCallback(
    (status: DeckApprovalState['status'], note?: string) => {
      const curr = deckStateRef.current;
      const nowIso = new Date().toISOString();
      const prevLog = curr.approval?.log || [];
      const approval: DeckApprovalState = {
        status,
        reviewer: 'Designer',
        updatedAt: nowIso,
        log: [...prevLog, { status, actor: 'Designer', note, ts: nowIso }].slice(-30),
      };
      commitDeckState({ ...curr, approval });
      showToast(`Review status: ${status.replace('_', ' ')}`);
    },
    [commitDeckState, showToast]
  );

  const handleEscapeTopmost = useCallback(() => {
    if (quickActionsState.open) {
      setQuickActionsState((p) => ({ ...p, open: false }));
      return true;
    }
    if (drawingMotionCurveForId) {
      setDrawingMotionCurveForId(null);
      return true;
    }
    if (cropElementId) {
      setCropElementId(null);
      return true;
    }
    if (commentPinMode) {
      setCommentPinMode(false);
      return true;
    }
    if (commentsOpen) {
      setCommentsOpen(false);
      return true;
    }
    if (aiDirectorOpen) {
      setAiDirectorOpen(false);
      return true;
    }
    if (magicModalOpen) {
      setMagicModalOpen(false);
      return true;
    }
    if (shareModalOpen) {
      setShareModalOpen(false);
      return true;
    }
    if (chartDataModalElId) {
      setChartDataModalElId(null);
      return true;
    }
    if (addSlideMenuOpen) { setAddSlideMenuOpen(false); return true; }
    if (slashModalOpen) { setSlashModalOpen(false); return true; }
    if (brandModalOpen) { setBrandModalOpen(false); return true; }
    if (auditModalOpen) { setAuditModalOpen(false); return true; }
    if (portalModalOpen) { setPortalModalOpen(false); return true; }
    if (aiModalOpen) { setAiModalOpen(false); return true; }
    if (exportModalOpen) { setExportModalOpen(false); return true; }
    if (historyModalOpen) { setHistoryModalOpen(false); return true; }
    if (boardMenuOpen) { setBoardMenuOpen(false); return true; }
    if (moreMenuOpen) { setMoreMenuOpen(false); return true; }
    if (showAssistant && aiCommandInputRef.current === document.activeElement) {
      setShowAssistant(false);
      assistantTriggerRef.current?.focus();
      return true;
    }
    if (inspectorOpen && inspectorTriggerRef.current?.offsetWidth) {
      setInspectorOpen(false);
      inspectorTriggerRef.current.focus();
      return true;
    }
    if (focusEditing && focusTriggerRef.current?.offsetWidth) {
      setFocusEditing(false);
      focusTriggerRef.current.focus();
      return true;
    }
    return false;
  }, [
    quickActionsState.open,
    drawingMotionCurveForId,
    cropElementId,
    commentPinMode,
    commentsOpen,
    aiDirectorOpen,
    magicModalOpen,
    shareModalOpen,
    chartDataModalElId,
    addSlideMenuOpen,
    slashModalOpen,
    brandModalOpen,
    auditModalOpen,
    portalModalOpen,
    aiModalOpen,
    exportModalOpen,
    historyModalOpen,
    boardMenuOpen,
    moreMenuOpen,
    showAssistant,
    inspectorOpen,
    focusEditing,
  ]);

  const anyModalOpen =
    presenterOpen ||
    slashModalOpen ||
    brandModalOpen ||
    auditModalOpen ||
    portalModalOpen ||
    aiModalOpen ||
    exportModalOpen ||
    historyModalOpen ||
    shareModalOpen ||
    magicModalOpen ||
    Boolean(chartDataModalElId) ||
    findModalOpen ||
    shortcutsModalOpen ||
    audioModalOpen ||
    gridOverviewOpen ||
    docModalOpen ||
    sectionDialogOpen;

  useDeckShortcuts({
    enabled: !presenterOpen,
    deckStateRef,
    activeSlideId,
    activeSlideIndex,
    selectedElIds,
    selectedElement,
    clipboardEls,
    setClipboardEls,
    copiedStyle,
    onSetSelectedElIds: setSelectedElIds,
    onSetEditingTextId: setEditingTextId,
    onSetActiveDeckTool: setActiveDeckTool,
    onSetActiveSlideId: setActiveSlideId,
    onCommitDeckState: commitDeckState,
    onUpdateSlideByFn: handleUpdateSlideByFn,
    onInsertCanvasElement: handleInsertCanvasElement,
    onInsertMultipleElements: handleInsertMultipleElements,
    onDuplicateSlide: (sid) => {
      const { state: next, newSlideId } = duplicateDeckSlide(deckStateRef.current, sid);
      commitDeckState(next);
      setActiveSlideId(newSlideId);
      showToast('Duplicated slide');
    },
    onCopyStyle: handleCopyStyle,
    onPasteStyle: handlePasteStyle,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onOpenAssistant: openAssistant,
    onOpenAiDirector: () =>
      setAiDirectorOpen((v) => {
        const next = !v;
        if (next && typeof window !== 'undefined' && window.innerWidth < 1680) {
          setInspectorOpen(false);
          setToolRailTab(null);
        }
        return next;
      }),
    onOpenFindModal: () => setFindModalOpen(true),
    onOpenShortcutsModal: () => setShortcutsModalOpen(true),
    onOpenQuickActionsAtCenter: () => {
      const rect = stageScrollerRef.current?.getBoundingClientRect();
      setQuickActionsState({
        open: true,
        anchor: rect
          ? { clientX: Math.round(rect.left + rect.width / 2 - 150), clientY: Math.round(rect.top + 96) }
          : { clientX: 480, clientY: 160 },
        canvasPos: null,
      });
    },
    onOpenLayersPanel: () => {
      if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
      setInspectorOpen(true);
      setRequestedInspectorTab({ tab: 'layers', nonce: Date.now() });
    },
    onToggleGuides: () => {
      setShowGuides((v) => !v);
      showToast('Toggled rulers & guides');
    },
    onToggleGuidesLocked: () => {
      setGuidesLocked((v) => {
        const next = !v;
        showToast(next ? 'Locked ruler guides' : 'Unlocked ruler guides');
        return next;
      });
    },
    onToggleDesignMode: () => {
      setInspectorOpen((open) => {
        const next = !open;
        showToast(next ? 'Design Mode (Shift+D)' : 'Slides Mode (Shift+D)');
        return next;
      });
    },
    onOpenPresenter: () => setPresenterOpen(true),
    onEscapeTopmost: handleEscapeTopmost,
    onNotify: showToast,
    anyModalOpen,
  });

  const handleCommitTitle = () => {
    const trimmed = titleDraft.trim() || 'Untitled Deck';
    setTitleDraft(trimmed);
    if (trimmed !== scene.title) {
      commitDeckState(deckState, trimmed);
    }
  };

  const handleAddSlide = (layout: DeckSlideLayout = 'split') => {
    const { state: next, newSlideId } = addDeckSlide(deckState, layout, activeSlide?.id);
    commitDeckState(next);
    setActiveSlideId(newSlideId);
    showToast('Added new slide');
  };

  const handleSelectSlashCommand = (cmd: DeckSlashCommandId) => {
    const { state: next, newSlideId } = applySlashCommand(deckState, cmd, activeSlide?.id);
    commitDeckState(next);
    setActiveSlideId(newSlideId);
    setSlashModalOpen(false);
    showToast(`Inserted ${cmd} slide`);
  };

  const handleDuplicateSlide = (slideId: string) => {
    const { state: next, newSlideId } = duplicateDeckSlide(deckState, slideId);
    commitDeckState(next);
    setActiveSlideId(newSlideId);
    showToast('Duplicated slide');
  };

  const handleDeleteSlide = (slideId: string) => {
    if (deckState.slides.length <= 1) return;
    const next = deleteDeckSlide(deckState, slideId);
    commitDeckState(next);
    if (activeSlideId === slideId) {
      setActiveSlideId(next.slides[0]?.id || '');
    }
    showToast('Deleted slide');
  };

  const handleToggleWalkthroughRecord = () => {
    if (isRecording) {
      setIsRecording(false);
      showToast(`Saved walkthrough (${formatClock(recordSeconds)})`);
      return;
    }
    setRecordSeconds(0);
    setIsRecording(true);
    if (activeSlide) {
      const startChapter = {
        id: `wc_${Date.now().toString(36)}`,
        slideId: activeSlide.id,
        slideTitle: activeSlide.title,
        timestampSec: 0,
        note: activeSlide.speakerNotes.slice(0, 120) || 'Walkthrough start',
      };
      commitDeckState({
        ...deckState,
        walkthroughChapters: [startChapter],
      });
    }
    showToast('Recording walkthrough chapters — switch slides to log timestamps');
  };

  const handleAttachPortal = (board: SceneDocument, asNewSlide: boolean) => {
    const appName = SUB_APP_DEFINITIONS[resolveSceneSubApp(board)].name;
    let working = deckState;
    let targetSlideId = activeSlide?.id || deckState.slides[0].id;
    if (asNewSlide) {
      const added = addDeckSlide(working, 'portal', targetSlideId);
      working = added.state;
      targetSlideId = added.newSlideId;
      working = updateDeckSlide(working, targetSlideId, {
        title: board.title,
        kicker: `Live ${appName} Portal`,
        subtitle: `Synced directly from ${appName} · Updated ${board.updatedAt}`,
      });
    }
    const linked = attachPortalToSlide(
      working,
      targetSlideId,
      board.id,
      `${appName} — ${board.title}`
    );
    commitDeckState(linked);
    setActiveSlideId(targetSlideId);
    setPortalModalOpen(false);
    showToast(`Linked live ${appName} portal`);
  };

  const handleQuickWorkspaceDeck = () => {
    const generated = generateDeckFromWorkspaceScenes(
      scene.title,
      allScenes,
      scene.id,
      aiSelectedBoardIds
    );
    commitDeckState(generated);
    setActiveSlideId(generated.slides[0]?.id || '');
    setAiModalOpen(false);
    showToast(`Compiled ${generated.slides.length}-slide deck from live workspace`);
  };

  const handleRunGeminiStoryteller = async () => {
    setAiGenerating(true);
    setAiError(null);
    try {
      const selectedBoards = (aiSelectedBoardIds.length > 0
        ? portalBoards.filter((b) => aiSelectedBoardIds.includes(b.id))
        : portalBoards.slice(0, 3)
      ).map((b) => ({
        id: b.id,
        title: b.title,
        appName: SUB_APP_DEFINITIONS[resolveSceneSubApp(b)].name,
        stats: `${(b.elements || []).length} canvas elements · updated ${b.updatedAt}`,
      }));

      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deck-storyteller',
          deckTitle: scene.title,
          brief: aiBrief.trim(),
          boards: selectedBoards,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        result?: {
          deckTitle?: string;
          slides: {
            layout: DeckSlideLayout;
            surface?: 'paper' | 'cream' | 'ink';
            kicker?: string;
            title: string;
            subtitle?: string;
            bullets?: string[];
            metrics?: { label: string; value: string; delta: string }[];
            portalSceneId?: string;
            chartCsv?: string;
            speakerNotes?: string;
          }[];
        };
      };
      if (!resp.ok || !payload.ok || !payload.result) {
        setAiError(payload.error || 'Gemini Storyteller could not generate slides.');
        return;
      }
      const next = applyAiDeckStorytellerResult(deckState, payload.result);
      commitDeckState(next, payload.result.deckTitle || scene.title);
      setActiveSlideId(next.slides[0]?.id || '');
      setAiModalOpen(false);
      showToast(`Generated ${next.slides.length}-slide deck with Gemini`);
    } catch {
      setAiError('Network error while contacting Gemini Storyteller.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleImportPptxFile = async (file: File) => {
    const request = ++pptxRequest.current;
    setReplaceDeck(false);
    setImportScope('all');
    setImportRange('');
    setPptx({ phase: 'loading' });
    try {
      const buf = await file.arrayBuffer();
      if (request !== pptxRequest.current) return;
      const deck = importPptxBytesToDeck(new Uint8Array(buf), file.name);
      setPptx({ phase: 'ready', name: file.name, deck });
    } catch (err) {
      if (request !== pptxRequest.current) return;
      const cause = err instanceof Error ? err.message : 'The file could not be read.';
      setPptx({ phase: 'error', message: `${cause} Try another .pptx file.` });
    }
  };

  const applyPptxImport = () => {
    if (pptx?.phase !== 'ready') return;
    if (importPages.error) return;
    const { name } = pptx;
    const deck = { ...pptx.deck, slides: importPages.slides };
    if (replaceDeck) {
      commitDeckState(deck, deck.reviewRoom.title || scene.title);
    } else {
      const current = deckStateRef.current;
      const { width, height } = getDeckCanvasSize(current);
      const source = getDeckCanvasSize(deck);
      const incoming = source.width === width && source.height === height
        ? deck
        : resizeDeckStateMagic(deck, width, height);
      commitDeckState({ ...current, slides: [...current.slides, ...incoming.slides] });
    }
    setActiveSlideId(deck.slides[0].id);
    setExportModalOpen(false);
    showToast(`Imported ${deck.slides.length} ${deck.slides.length === 1 ? 'slide' : 'slides'} from ${name}`);
  };

  const handleImportMarkdown = (text: string) => {
    if (!text.trim()) return;
    const imported = importMarkdownToDeck(text);
    const current = deckStateRef.current;
    commitDeckState({ ...current, slides: [...current.slides, ...imported.slides] });
    setActiveSlideId(imported.slides[0]?.id || '');
    setMdImportDraft('');
    setExportModalOpen(false);
    showToast(`Imported ${imported.slides.length} slides from Markdown`);
  };

  const filteredGridSlides = useMemo(() => {
    if (gridStatusFilter === 'all') return deckState.slides;
    return deckState.slides.filter((s) => (s.status || 'draft') === gridStatusFilter);
  }, [deckState.slides, gridStatusFilter]);

  const handleCopilotSubmit = async (promptText: string) => {
    setCopilotLoading(true);
    setCopilotError(null);
    try {
      const deckSummary = deckState.slides
        .map(
          (s, i) =>
            `${i + 1}. [${s.id}] (${s.layout}/${s.surface}) "${s.title}" — ${s.subtitle} | bullets=${s.bullets.slice(0, 3).join('; ')}`
        )
        .join('\n');
      const workspaceMetrics = extractDeckWorkspaceMetrics(allScenes, scene.id);
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deck-copilot-edit',
          prompt: promptText,
          deckSummary,
          workspaceMetrics,
          activeSlideId: activeSlide?.id || '',
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok || !json.result) {
        setCopilotError(json.error || 'Gemini Deck Copilot failed.');
        return;
      }
      setPendingAiPatch(applyDeckAiEditPatch(deckState, json.result, activeSlide?.id));
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'Network error calling Gemini AI.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleAutoCondenseDense = async () => {
    const denseIds = new Set(
      readabilityIssues
        .filter((i) => i.severity === 'warning' || /word|bullet|title|dense|length/i.test(i.message))
        .map((i) => i.slideId)
    );
    const targets = deckState.slides.filter(
      (s) => denseIds.has(s.id) || s.bullets.length > 4 || s.title.length > 62
    );
    if (targets.length === 0) {
      showToast('All slides already pass readability conciseness checks');
      return;
    }
    setCopilotLoading(true);
    setCopilotError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deck-auto-condense',
          slides: targets.map((s) => ({
            id: s.id,
            title: s.title,
            subtitle: s.subtitle,
            bullets: s.bullets,
          })),
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok || !json.result) {
        setCopilotError(json.error || 'Batch condense failed.');
        return;
      }
      setPendingAiPatch(applyDeckAiEditPatch(deckState, json.result, activeSlide?.id));
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'Network error calling Gemini AI.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleApplyPendingPatch = () => {
    if (!pendingAiPatch) return;
    commitDeckState(pendingAiPatch.nextState);
    if (!pendingAiPatch.nextState.slides.some((s) => s.id === activeSlideId)) {
      setActiveSlideId(pendingAiPatch.nextState.slides[0]?.id || '');
    }
    showToast(pendingAiPatch.summary);
    setPendingAiPatch(null);
  };

  const speakingBudget = useMemo(
    () => computeDeckSpeakingBudget(deckState.slides, 130),
    [deckState.slides]
  );

  const presentControl = (
    <button
              type="button"
              data-testid="deck-present-btn"
              aria-label="Present"
              onClick={() => setPresenterOpen(true)}
              className="calque-btn-secondary !h-8 !px-3 inline-flex items-center gap-1.5"
            >
              <IconPlay size={14} />
              <span className="hidden sm:inline">Present</span>
            </button>
  );
  const syncIndicator = (
    <StudioSyncIndicator
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
              showLabel={!compactHeader}
            />
  );

  const notesWordCount = activeSlide?.speakerNotes.trim()
    ? activeSlide.speakerNotes.trim().split(/\s+/).length
    : 0;
  const estSeconds = Math.max(15, Math.round((notesWordCount / 130) * 60));

  const applyWorkspaceMode = useCallback(
    (nextMode: DeckWorkspaceMode) => {
      setOutlineOpen(false);
      if (nextMode === 'focus') setToolRailTab(null);
      if (nextMode === 'design') {
        setFocusEditing(false);
        setTimelineOpen(false);
        setIsMotionPlaying(false);
        setIsMotionScrubbing(false);
        commitDeckState({ ...deckStateRef.current, mode: 'edit' }, undefined, { skipHistory: true });
      } else if (nextMode === 'motion') {
        setFocusEditing(false);
        setTimelineOpen(true);
        if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
        setInspectorOpen(true);
        setRequestedInspectorTab({ tab: 'animate', nonce: Date.now() });
        commitDeckState({ ...deckStateRef.current, mode: 'edit' }, undefined, { skipHistory: true });
      } else if (nextMode === 'organize') {
        setFocusEditing(false);
        setTimelineOpen(false);
        setIsMotionPlaying(false);
        setIsMotionScrubbing(false);
        commitDeckState({ ...deckStateRef.current, mode: 'grid' }, undefined, { skipHistory: true });
      } else {
        setTimelineOpen(false);
        setIsMotionPlaying(false);
        setIsMotionScrubbing(false);
        setInspectorOpen(false);
        setFocusEditing(true);
        commitDeckState({ ...deckStateRef.current, mode: 'edit' }, undefined, { skipHistory: true });
      }
    },
    [commitDeckState]
  );

  const toggleSlideBulkSelect = useCallback((slideId: string) => {
    setSelectedSlideIds((prev) =>
      prev.includes(slideId) ? prev.filter((id) => id !== slideId) : [...prev, slideId]
    );
  }, []);

  const handleBulkHideSlides = useCallback(
    (hidden: boolean) => {
      if (!selectedSlideIds.length) return;
      const idSet = new Set(selectedSlideIds);
      commitDeckState({
        ...deckStateRef.current,
        slides: deckStateRef.current.slides.map((s) => (idSet.has(s.id) ? { ...s, hidden } : s)),
      });
      showToast(`${hidden ? 'Hidden' : 'Shown'} ${selectedSlideIds.length} slides`);
      setSelectedSlideIds([]);
    },
    [commitDeckState, selectedSlideIds, showToast]
  );

  const handleBulkDuplicateSlides = useCallback(() => {
    if (!selectedSlideIds.length) return;
    const idSet = new Set(selectedSlideIds);
    const nextSlides: DeckSlide[] = [];
    for (const sl of deckStateRef.current.slides) {
      nextSlides.push(sl);
      if (idSet.has(sl.id)) {
        nextSlides.push({
          ...structuredClone(sl),
          id: `sl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          title: sl.title ? `${sl.title} (copy)` : 'Untitled copy',
        });
      }
    }
    commitDeckState({ ...deckStateRef.current, slides: nextSlides });
    showToast(`Duplicated ${selectedSlideIds.length} slides`);
    setSelectedSlideIds([]);
  }, [commitDeckState, selectedSlideIds, showToast]);

  const handleBulkDeleteSlides = useCallback(() => {
    if (!selectedSlideIds.length) return;
    const idSet = new Set(selectedSlideIds);
    const remaining = deckStateRef.current.slides.filter((s) => !idSet.has(s.id));
    if (remaining.length === 0) {
      showToast('Keep at least 1 slide in your deck');
      return;
    }
    commitDeckState({ ...deckStateRef.current, slides: remaining });
    if (idSet.has(activeSlideId)) setActiveSlideId(remaining[0].id);
    showToast(`Deleted ${selectedSlideIds.length} slides (⌘Z to undo)`);
    setSelectedSlideIds([]);
  }, [activeSlideId, commitDeckState, selectedSlideIds, showToast]);

  const handleBulkApplySection = useCallback(
    (sectionTitle: string) => {
      if (!selectedSlideIds.length) return;
      const idSet = new Set(selectedSlideIds);
      commitDeckState({
        ...deckStateRef.current,
        slides: deckStateRef.current.slides.map((s) =>
          idSet.has(s.id) ? { ...s, sectionTitle: sectionTitle.trim() || undefined } : s
        ),
      });
      showToast(sectionTitle.trim() ? `Assigned section "${sectionTitle.trim()}"` : 'Cleared section label');
      setSelectedSlideIds([]);
      setSectionDialogOpen(false);
      setBulkSectionDraft('');
    },
    [commitDeckState, selectedSlideIds, showToast]
  );

  if (galleryOpen) {
    return (
      <DeckPrimitivesGallery
        onClose={() => {
          setGalleryOpen(false);
          if (typeof window !== 'undefined') {
            const u = new URL(window.location.href);
            u.searchParams.delete('deck-gallery');
            window.history.replaceState({}, '', u.toString());
          }
        }}
      />
    );
  }

  return (
    <div
      data-testid="deck-studio-app"
      style={
        {
          '--deck-strip-width': `${panelWidths.left}px`,
          '--deck-inspector-width': `${panelWidths.right}px`,
        } as React.CSSProperties
      }
      className="deck-studio-precision deck-workbench h-dvh w-full overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* CALM 48px CALQUE DECK TOP BAR */}
      <StudioTopBar
        testId="deck-top-bar"
        className="deck-no-print deck-workbench-header"
        left={
          <>
            <StudioFileNavigation current={scene} scenes={allScenes} onSwitchScene={onSwitchScene} onHome={onBackToWorkspace} />
            <span className="studio-header-divider hidden sm:inline-block" aria-hidden="true" />

            <DropdownMenu open={boardMenuOpen} onOpenChange={setBoardMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="deck-board-menu-btn"
                  aria-label="Switch Calque Deck"
                  className="h-7 px-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-w-0"
                >
                  <StudioSymbol studio="deck" size={18} />
                  <span className="hidden sm:inline text-[12.5px] font-semibold tracking-[-0.01em] truncate">Deck</span>
                  <IconChevronDown size={12} className="opacity-60 shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                data-testid="deck-board-menu"
                aria-label="Deck Switcher and Starter Templates"
                className="w-72 p-1.5 text-[12px]"
              >
                <DropdownMenuItem onSelect={() => { setBoardMenuOpen(false); onBackToWorkspace(); }} className="px-2.5 py-1.5 text-[12.5px] font-medium">
                  <IconArrowLeft size={13} />
                  <span>All decks (Hub)</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2.5 py-1.5 normal-case tracking-normal font-medium">
                  Calque decks ({deckBoards.length})
                </DropdownMenuLabel>
                <div className="max-h-40 overflow-y-auto velum-thin-scroll space-y-0.5 my-1">
                  {deckBoards.map((b) => (
                    <DropdownMenuItem
                      key={b.id}
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onSwitchScene(b.id);
                      }}
                      className={`justify-between px-2.5 py-1.5 text-[12px] ${
                        b.id === scene.id
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="truncate">{b.title}</span>
                      {b.id === scene.id && <IconCheck size={12} />}
                    </DropdownMenuItem>
                  ))}
                </div>

                <DropdownMenuSeparator />
                <DropdownMenuLabel className="px-2.5 py-1.5 normal-case tracking-normal font-medium">
                  Starter templates
                </DropdownMenuLabel>
                <div className="space-y-0.5 mb-1">
                  {DECK_STARTER_TEMPLATES.map((tpl) => (
                    <DropdownMenuItem
                      key={tpl.id}
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        const next = createDefaultDeckState(tpl.id);
                        commitDeckState(next);
                        setActiveSlideId(next.slides[0]?.id || '');
                        showToast(`Loaded "${tpl.label}"`);
                      }}
                      className="px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="font-medium truncate">{tpl.label}</span>
                    </DropdownMenuItem>
                  ))}
                </div>

                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    onCreateDeckBoard();
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <IconPlus size={12} />
                  <span>New Presentation Deck</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    onBackToMarketing();
                  }}
                  className="px-2.5 py-1.5 text-[12px] text-[var(--velum-ink-secondary)]"
                >
                  Deck Overview Page
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="inline-grid items-center min-w-0 max-w-[280px]">
              <span
                aria-hidden="true"
                className="invisible whitespace-pre px-1.5 text-[13px] font-semibold col-start-1 row-start-1 truncate pointer-events-none"
              >
                {titleDraft || 'Untitled'}
              </span>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleCommitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                }}
                aria-label="Deck title"
                title={titleDraft}
                className="col-start-1 row-start-1 w-full min-w-0 h-7 px-1.5 rounded-[6px] bg-transparent hover:bg-[var(--velum-surface-muted)]/70 focus:bg-[var(--velum-surface-muted)] text-[13px] font-semibold border border-transparent focus:border-[var(--velum-accent-brand)] focus:outline-none transition-colors truncate"
              />
            </div>
            {!compactHeader && syncIndicator}
          </>
        }
        center={
          <div className="hidden lg:inline-flex">
            <StudioSegmentedControl
              ariaLabel="Deck workspace mode"
              size="sm"
              value={activeWorkspaceMode}
              onChange={applyWorkspaceMode}
              options={[
                { id: 'design', label: 'Design', testId: 'deck-ws-mode-design' },
                { id: 'motion', label: 'Motion', testId: 'deck-ws-mode-motion' },
                { id: 'organize', label: 'Organize', testId: 'deck-ws-mode-organize' },
                { id: 'focus', label: 'Focus', testId: 'deck-ws-mode-focus' },
              ]}
            />
          </div>
        }
        right={
          <>
            <div className="inline-flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                data-testid="deck-undo-btn"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title={`Undo${undoStack.length ? ` ${undoStack[undoStack.length - 1]?.label || 'last change'}` : ''} (${shortcutLabel({ mod: true, key: 'z' })})`}
                aria-label="Undo"
                className="calque-icon-btn !w-7 !h-7 sm:!w-8 sm:!h-8 disabled:opacity-35"
              >
                <IconUndo size={13} />
              </button>
              <button
                type="button"
                data-testid="deck-redo-btn"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title={`Redo${redoStack.length ? ` ${redoStack[redoStack.length - 1]?.label || 'change'}` : ''} (${shortcutLabel({ mod: true, shift: true, key: 'z' })})`}
                aria-label="Redo"
                className="calque-icon-btn !w-7 !h-7 sm:!w-8 sm:!h-8 disabled:opacity-35"
              >
                <IconRedo size={13} />
              </button>
            </div>
            {deckState.mode === 'edit' && activeSlide && (
              <Button
                ref={inspectorTriggerRef}
                variant="ghost"
                size="icon"
                aria-label={inspectorOpen ? 'Hide slide inspector' : 'Show slide inspector'}
                aria-expanded={inspectorOpen}
                aria-controls="deck-slide-inspector"
                title="Slide inspector"
                onClick={() => setInspectorOpen(!inspectorOpen)}
              >
                <IconSidebarRight size={15} />
              </Button>
            )}

            <DropdownMenu open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  ref={fileTrigger} data-testid="deck-more-menu-btn"
                  aria-label="Deck Tools"
                  className={`calque-icon-btn ${
                    isRecording ? '!border-[var(--velum-danger)] !text-[var(--velum-danger)]' : ''
                  }`}
                >
                  {isRecording ? <span className="tabular-nums text-[11px]">Rec {formatClock(recordSeconds)}</span> : <IconMoreHorizontal size={17} />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                data-testid="deck-more-menu"
                aria-label="Deck Tools"
                className="w-52 p-1.5 text-[12px] space-y-0.5"
              >
                <DropdownMenuItem
                  data-testid="deck-more-present-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setPresenterOpen(true);
                  }}
                  className="lg:hidden px-2.5 py-2 text-[12px] font-medium"
                >
                  <IconPlay size={14} />
                  <span>Present</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="lg:hidden" />
                <DropdownMenuItem onSelect={() => { setMoreMenuOpen(false); commitDeckState({ ...deckState, mode: deckState.mode === 'grid' ? 'edit' : 'grid' }); }} className="px-2.5 py-2 text-[12px]">
                  {deckState.mode === 'grid' ? 'Back to Slide Editor' : 'Slide Sorter Grid (G)'}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { setMoreMenuOpen(false); setOutlineOpen(false); commitDeckState({ ...deckState, mode: deckState.mode === 'notes' ? 'edit' : 'notes' }); }} className="px-2.5 py-2 text-[12px]">
                  {deckState.mode === 'notes' ? 'Back to Slide Editor' : 'Full Notes & Audio'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-doc-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setDocModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  Document to Deck…
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-assets-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setFocusEditing(false);
                    setOutlineOpen(false);
                    setToolRailTab((v) => (v ? null : 'elements'));
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  {toolRailTab ? 'Hide Tool Drawer' : 'Open Elements Library'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-outline-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setFocusEditing(false);
                    setOutlineOpen((v) => !v);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  {outlineOpen ? 'Close Deck Outline' : 'Deck Outline Editor'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-testid="deck-more-timeline-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setTimelineOpen((v) => !v);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  {timelineOpen ? 'Hide Motion Timeline' : 'Open Motion Timeline'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-slash-open-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setSlashModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  Insert Slide (/)
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-insert-portal-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setPortalModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  + Insert Live Portal
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="deck-ai-open-btn" onSelect={() => setAiModalOpen(true)}>
                  <IconSpark size={15} />
                  AI Storyteller
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-ai-director-open-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    if (typeof window !== 'undefined' && window.innerWidth < 1680) {
                      setInspectorOpen(false);
                    }
                    setAiDirectorOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  AI Director · Bulk (⌥J)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    commitDeckState({ ...deckState, mode: 'analytics' });
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  Stats &amp; Review Rooms
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-brand-open-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setBrandModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  Brand Kit · Masters
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-audit-open-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setAuditModalOpen(true);
                  }}
                  className="justify-between px-2.5 py-2 text-[12px]"
                >
                  <span>Readability Audit</span>
                  {readabilityIssues.length > 0 && (
                    <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                      ({readabilityIssues.length})
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-record-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    handleToggleWalkthroughRecord();
                  }}
                  className={`px-2.5 py-2 text-[12px] ${
                    isRecording
                      ? 'bg-[var(--velum-danger)] text-[var(--velum-on-accent-brand)] font-semibold focus:bg-[var(--velum-danger)] focus:text-[var(--velum-on-accent-brand)]'
                      : ''
                  }`}
                >
                  {isRecording ? `Stop Recording (${formatClock(recordSeconds)})` : 'Record Walkthrough'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => { setMoreMenuOpen(false); onBackToWorkspace(); }}>
                  <IconArrowLeft size={14} />
                  Back to workspace
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onToggleTheme}>
                  {appTheme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
                  {appTheme === 'dark' ? 'Light theme' : 'Dark theme'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-find-btn"
                  onSelect={() => { setMoreMenuOpen(false); setFindModalOpen(true); }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Find &amp; replace (⌘F)</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-history-btn"
                  onSelect={() => { setMoreMenuOpen(false); setHistoryModalOpen(true); }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Version history</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-shortcuts-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setShortcutsModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Keyboard shortcuts (?)</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => {
                  setMoreMenuOpen(false);
                  setFileTab('import');
                  setExportModalOpen(true);
                }}>
                  <Upload size={16} /> Import slides
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="deck-more-export-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setFileTab('export');
                    setExportModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  <IconDownload size={16} /> Export deck
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {!compactHeader && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="deck-magic-open-btn"
                  aria-label="Magic Studio"
                  title="Magic Design, Magic Switch & Design Critic"
                  onClick={() => {
                    setMagicModalTab('design');
                    setMagicModalOpen(true);
                  }}
                  className="!h-7 !px-2 gap-1 text-[12px]"
                >
                  <Sparkles size={14} className="text-[var(--velum-accent-brand)]" />
                  <span className="hidden xl:inline">Magic</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="deck-comments-toggle-btn"
                  aria-label="Comments and approvals"
                  aria-expanded={commentsOpen}
                  title="Comments & approval workflow"
                  onClick={() => setCommentsOpen((v) => !v)}
                  className={`!h-7 !px-2 gap-1 text-[12px] ${commentsOpen ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : ''}`}
                >
                  <MessageSquare size={14} />
                  {(deckState.comments?.filter((c) => !c.resolved).length || 0) > 0 && (
                    <span className="tabular-nums text-[11px] font-semibold">
                      {deckState.comments?.filter((c) => !c.resolved).length}
                    </span>
                  )}
                </Button>
              </>
            )}
            {!compactHeader && presentControl}
            <button
              type="button"
              ref={shareTrigger} data-testid="deck-share-btn"
              aria-label="Share deck"
              onClick={() => { returnToShare.current = true; setShareModalOpen(true); }}
              className="calque-btn-primary !h-8 !px-3.5"
            >
              <span>Share</span>
            </button>

          </>
        }
      />

      {/* Internal Multiple Project Tabs — only shown when 2+ decks are open */}
      {!focusEditing && tabsState.open.length > 1 && (
        <DeckProjectTabs
          openTabs={tabsState.open}
          closedTabs={tabsState.closed}
          activeSceneId={scene.id}
          availableDecks={deckBoards}
          onSwitchTab={onSwitchScene}
          onCloseTab={(id) => {
            const res = closeOpenDeckTab(tabsState, id);
            setTabsState(res.tabs);
            saveDeckTabs(res.tabs);
            if (id === scene.id) {
              if (res.nextActiveSceneId) onSwitchScene(res.nextActiveSceneId);
              else onBackToWorkspace();
            }
          }}
          onReorderTabs={(from, to) => {
            const next = reorderOpenDeckTabs(tabsState, from, to);
            setTabsState(next);
            saveDeckTabs(next);
          }}
          onReopenClosed={() => {
            const res = reopenLastClosedDeckTab(tabsState);
            setTabsState(res.tabs);
            saveDeckTabs(res.tabs);
            if (res.reopened) onSwitchScene(res.reopened.sceneId);
          }}
          onCreateNewDeck={onCreateDeckBoard}
          onOpenHub={onBackToWorkspace}
        />
      )}

      {/* Mobile mode strip (only < 1024px) */}
      <div className="deck-mobile-mode-strip deck-no-print">
        <StudioSegmentedControl
          ariaLabel="Calque Deck Modes"
          size="sm"
          value={deckState.mode}
          onChange={(mode) => commitDeckState({ ...deckState, mode })}
          options={MODE_TABS.map((tab) => ({
            id: tab.id,
            label: tab.shortLabel,
            testId: `deck-mobile-mode-tab-${tab.id}`,
          }))}
        />
        {compactHeader && <>{syncIndicator}{presentControl}</>}
        <DropdownMenu open={addSlideMenuOpen} onOpenChange={setAddSlideMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" data-testid="deck-add-slide-menu-btn" aria-label="Choose slide layout template" title="Add slide">
              <IconPlus size={15} />
              <span>Slide</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" data-testid="deck-add-slide-menu" aria-label="Slide layouts">
            {DECK_LAYOUT_META.map((item) => (
              <DropdownMenuItem key={item.id} data-testid={`deck-add-layout-${item.id}`} onSelect={() => handleAddSlide(item.id)}>
                {item.label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setSlashModalOpen(true)}>Quick insert (/)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <main className="deck-no-print deck-workbench-main" data-mode={deckState.mode} data-focus-editing={focusEditing}>
        <h1 className="sr-only">Calque Deck — {scene.title}</h1>
        {outlineOpen ? (
          <DeckOutlineView
            title={scene.title}
            slides={deckState.slides}
            activeSlideId={activeSlide?.id || ''}
            onSelectAndOpen={(sid) => {
              setActiveSlideId(sid);
              setOutlineOpen(false);
              commitDeckState({ ...deckState, mode: 'edit' }, undefined, { skipHistory: true });
            }}
            onUpdateSlide={(sid, patch) => {
              const target = deckState.slides.find((s) => s.id === sid);
              if (target && target.elements && target.elements.length > 0 && (patch.title !== undefined || patch.subtitle !== undefined)) {
                const syncedEls = target.elements.map((el) => {
                  if (patch.title !== undefined && el.kind === 'text' && (el.role === 'display' || el.role === 'heading')) {
                    return { ...el, text: patch.title };
                  }
                  if (patch.subtitle !== undefined && el.kind === 'text' && el.role === 'body' && (el.y > 160 && el.y < 460)) {
                    return { ...el, text: patch.subtitle };
                  }
                  return el;
                });
                commitDeckState(updateDeckSlide(deckState, sid, { ...patch, elements: syncedEls }));
              } else {
                commitDeckState(updateDeckSlide(deckState, sid, patch));
              }
            }}
            onAddSlideAfter={(sid) => {
              setActiveSlideId(sid);
              handleAddSlide('split');
            }}
          />
        ) : deckState.mode === 'analytics' ? (
          <DeckAnalyticsAndRoomView
            scene={scene}
            deckState={deckState}
            allScenes={allScenes}
            onUpdateReviewRoom={(cfg) =>
              commitDeckState({ ...deckState, reviewRoom: cfg })
            }
            onNotify={showToast}
          />
        ) : deckState.mode === 'grid' ? (
          <div
            data-testid="deck-slide-grid"
            className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas-bg)] p-5 sm:p-8"
          >
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Slide Sorter Contact Sheet · {filteredGridSlides.length} / {deckState.slides.length} Slides · Drag cards to reorder
                  </div>
                  <h2 className="text-[18px] font-bold mt-0.5">{scene.title}</h2>
                </div>

                {/* Workflow Status Filter + Quick Add */}
                <div className="flex flex-wrap items-center gap-2">
                  <StudioSegmentedControl
                    ariaLabel="Filter slides by status"
                    size="sm"
                    value={gridStatusFilter}
                    onChange={(st) => setGridStatusFilter(st)}
                    options={(['all', 'draft', 'review', 'approved'] as const).map((st) => ({
                      id: st,
                      label: st.charAt(0).toUpperCase() + st.slice(1),
                      testId: `deck-grid-filter-${st}`,
                    }))}
                  />
                  {DECK_LAYOUT_META.filter((l) =>
                    ['title', 'split', 'metrics', 'comparison'].includes(l.id)
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => handleAddSlide(l.id)}
                      className="calque-btn-secondary !h-7 !px-2.5"
                    >
                      + {l.label}
                    </button>
                  ))}
                </div>
              </div>

              {selectedSlideIds.length > 0 && (
                <div
                  data-testid="deck-organize-bulk-bar"
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)]"
                >
                  <span className="text-[12.5px] font-medium tabular-nums">
                    {selectedSlideIds.length} slides selected
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button variant="secondary" size="xs" onClick={handleBulkDuplicateSlides}>
                      Duplicate
                    </Button>
                    <Button variant="secondary" size="xs" onClick={() => handleBulkHideSlides(true)}>
                      Hide
                    </Button>
                    <Button variant="secondary" size="xs" onClick={() => handleBulkHideSlides(false)}>
                      Show
                    </Button>
                    <Button variant="secondary" size="xs" onClick={() => setSectionDialogOpen(true)}>
                      Set section
                    </Button>
                    <Button variant="danger" size="xs" onClick={handleBulkDeleteSlides}>
                      Delete
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => setSelectedSlideIds([])}>
                      Clear
                    </Button>
                  </div>
                </div>
              )}

              {filteredGridSlides.length === 0 ? (
                <EmptyState
                  title="No slides match this status filter"
                  description="Reset the workflow status filter or add a new slide to this deck."
                  actionLabel="Show All Slides"
                  onAction={() => setGridStatusFilter('all')}
                />
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredGridSlides.map((slide) => {
                  const idx = deckState.slides.findIndex((s) => s.id === slide.id);
                  const isActive = slide.id === activeSlide?.id;
                  const isDropTarget = dragOverSlideId === slide.id && dragSlideId !== slide.id;
                  const statusStyle =
                    slide.status === 'approved'
                      ? { bg: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }
                      : slide.status === 'review'
                      ? { bg: 'var(--studio-trace-soft)', color: 'var(--studio-trace)' }
                      : { bg: 'var(--velum-surface-muted)', color: 'var(--velum-ink-secondary)' };
                  return (
                    <div
                      key={slide.id}
                      draggable
                      onDragStart={(e) => {
                        setDragSlideId(slide.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', slide.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverSlideId !== slide.id) setDragOverSlideId(slide.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverSlideId === slide.id) setDragOverSlideId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceId = dragSlideId || e.dataTransfer.getData('text/plain');
                        if (sourceId && sourceId !== slide.id) {
                          commitDeckState(moveDeckSlideToIndex(deckState, sourceId, idx));
                          showToast('Reordered slide');
                        }
                        setDragSlideId(null);
                        setDragOverSlideId(null);
                      }}
                      onDragEnd={() => {
                        setDragSlideId(null);
                        setDragOverSlideId(null);
                      }}
                      data-testid={`deck-grid-card-${slide.id}`}
                      onClick={() => {
                        handleSelectSlide(slide.id);
                        commitDeckState({ ...deckState, mode: 'edit' });
                      }}
                      className={`rounded-[10px] border bg-[var(--velum-surface)] p-3 space-y-2.5 cursor-grab active:cursor-grabbing transition-all ${
                        isDropTarget
                          ? 'border-[var(--velum-accent-brand)] ring-2 ring-[var(--velum-selection-halo)]'
                          : isActive
                          ? 'border-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-selection-halo)]'
                          : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                      } ${slide.hidden ? 'opacity-55' : ''}`}
                    >
                      <div className="rounded-[8px] overflow-hidden border border-[var(--velum-border)] relative">
                        <DeckScaledSlideThumb slide={slide} allScenes={allScenes} canvasWidth={canvasW} canvasHeight={canvasH} />
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-[5px] bg-black/65 text-white text-[10.5px] font-medium tabular-nums">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          aria-label={selectedSlideIds.includes(slide.id) ? `Deselect slide ${idx + 1}` : `Select slide ${idx + 1}`}
                          aria-pressed={selectedSlideIds.includes(slide.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSlideBulkSelect(slide.id);
                          }}
                          className={`absolute top-1.5 right-1.5 h-6 w-6 rounded-[5px] border flex items-center justify-center text-[11px] font-bold cursor-pointer transition-colors ${
                            selectedSlideIds.includes(slide.id)
                              ? 'bg-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                              : 'bg-white/90 border-black/25 text-black hover:bg-white'
                          }`}
                        >
                          {selectedSlideIds.includes(slide.id) ? '✓' : ''}
                        </button>
                        {slide.sectionTitle && (
                          <span className="absolute bottom-1.5 left-1.5 max-w-[85%] truncate px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-ink)]/80 text-[var(--velum-surface)] text-[10px] font-medium">
                            {slide.sectionTitle}
                          </span>
                        )}
                      </div>

                      <div
                        className="flex items-center justify-between gap-2 text-[11px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-medium capitalize shrink-0"
                            style={{ backgroundColor: statusStyle.bg, color: statusStyle.color }}
                          >
                            {slide.status || 'draft'}
                          </span>
                          <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate">
                            {slide.owner || 'Team'}
                            {slide.hidden ? ' · Hidden' : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              commitDeckState(reorderDeckSlide(deckState, slide.id, 'up'))
                            }
                            className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="Move earlier"
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            disabled={idx === deckState.slides.length - 1}
                            onClick={() =>
                              commitDeckState(reorderDeckSlide(deckState, slide.id, 'down'))
                            }
                            className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="Move later"
                          >
                            →
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateSlide(slide.id)}
                            className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] cursor-pointer transition-colors"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {activeSlide && !focusEditing && (
              <DeckAssetsDrawer
                activeTab={deckState.mode === 'edit' ? toolRailTab : null}
                onSelectTab={(nextTab) => {
                  setToolRailTab(nextTab);
                  if (nextTab && typeof window !== 'undefined' && window.innerWidth < 1600) {
                    setInspectorOpen(false);
                  }
                  if (nextTab && deckState.mode !== 'edit') {
                    commitDeckState({ ...deckState, mode: 'edit' }, undefined, { skipHistory: true });
                  }
                }}
                deckState={deckState}
                activeSlide={activeSlide}
                selectedElements={(activeSlide.elements || []).filter((e) => selectedElIds.includes(e.id))}
                canvasWidth={canvasW}
                canvasHeight={canvasH}
                layersActive={inspectorOpen && requestedInspectorTab?.tab === 'layers'}
                outlineActive={outlineOpen}
                onOpenLayers={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
                  setInspectorOpen(true);
                  setRequestedInspectorTab({ tab: 'layers', nonce: Date.now() });
                }}
                onToggleOutline={() => {
                  setFocusEditing(false);
                  setOutlineOpen((v) => !v);
                }}
                onInsertElements={(els, label) => {
                  handleUpdateSlideByFn((sl) => ({ ...sl, elements: [...(sl.elements || []), ...els] }));
                  setSelectedElIds(els.map((e) => e.id));
                  showToast(label);
                }}
                onInsertChart={(chartType) => {
                  const w = Math.min(580, Math.round(canvasW * 0.50));
                  const h = Math.min(350, Math.round(canvasH * 0.50));
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], w, h, canvasW, canvasH, { x: Math.round(canvasW * 0.45), y: Math.round(canvasH * 0.24) });
                  const base = createDeckCanvasElement('chart', {
                    x: pos.x,
                    y: pos.y,
                    width: w,
                    height: h,
                  });
                  if (base.chartData) base.chartData.chartType = chartType;
                  handleInsertCanvasElement(base);
                  showToast(`Added ${chartType.replace('_', ' ')} chart`);
                }}
                onInsertTable={() => {
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], 680, 260, canvasW, canvasH);
                  handleInsertCanvasElement(createDeckCanvasElement('table', { x: pos.x, y: pos.y, width: 680, height: 260 }));
                  showToast('Added editable table');
                }}
                onInsertPortal={() => setPortalModalOpen(true)}
                onInsertTextPreset={(preset) => {
                  const smartW = Math.min(preset.width, Math.max(320, canvasW - 140));
                  const pos = findOpenCanvasPosition(
                    activeSlide.elements || [],
                    smartW,
                    preset.height,
                    canvasW,
                    canvasH,
                    {
                      x: Math.round((canvasW - smartW) / 2),
                      y: 48,
                    }
                  );
                  handleInsertCanvasElement(
                    createDeckCanvasElement('text', {
                      text: preset.text,
                      fontSize: preset.fontSize,
                      fontWeight: preset.fontWeight,
                      fontFamily: preset.fontFamily,
                      width: smartW,
                      height: preset.height,
                      x: pos.x,
                      y: pos.y,
                    }),
                    true
                  );
                }}
                onInsertShape={(st) => {
                  const isLine = st === 'line' || st === 'arrow' || st === 'divider';
                  const isSq = st === 'circle' || st === 'diamond' || st === 'star' || st === 'badge';
                  const w = isLine ? Math.min(360, canvasW * 0.5) : isSq ? 180 : 240;
                  const h = isLine ? 32 : isSq ? 180 : st === 'arch' ? 240 : 140;
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], w, h, canvasW, canvasH, { x: Math.round(canvasW * 0.36), y: Math.round(canvasH * 0.32) });
                  handleInsertCanvasElement(
                    createDeckCanvasElement('shape', {
                      shapeType: st,
                      x: pos.x,
                      y: pos.y,
                      width: w,
                      height: h,
                      strokeWidth: isLine ? (st === 'divider' ? 2 : 4) : 0,
                      borderRadius: st === 'rect' ? 0 : st === 'pill' ? 999 : 16,
                    })
                  );
                }}
                onInsertIcon={(iconId, label) => {
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], 104, 104, canvasW, canvasH, { x: Math.round(canvasW / 2 - 52), y: Math.round(canvasH / 2 - 52) });
                  handleInsertCanvasElement(
                    createDeckCanvasElement('icon', {
                      iconName: iconId,
                      name: label,
                      x: pos.x,
                      y: pos.y,
                    })
                  );
                  showToast(`Added ${label} icon`);
                }}
                onInsertQr={() => {
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], 180, 180, canvasW, canvasH, { x: Math.round(canvasW * 0.72), y: Math.round(canvasH * 0.62) });
                  handleInsertCanvasElement(
                    createDeckCanvasElement('qr', { x: pos.x, y: pos.y })
                  );
                  showToast('Added editable QR code');
                }}
                onInsertLink={() => {
                  if (selectedElement) {
                    setInspectorOpen(true);
                    showToast('Use Link in the right inspector');
                  } else {
                    const pos = findOpenCanvasPosition(activeSlide.elements || [], 220, 56, canvasW, canvasH);
                    handleInsertCanvasElement(createDeckCanvasElement('link', { x: pos.x, y: pos.y }));
                    showToast('Added clickable link button');
                  }
                }}
                onInsertVideo={() => {
                  const w = Math.min(640, Math.round(canvasW * 0.6));
                  const h = Math.min(360, Math.round(canvasH * 0.5));
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], w, h, canvasW, canvasH, { x: Math.round(canvasW * 0.2), y: Math.round(canvasH * 0.22) });
                  handleInsertCanvasElement(
                    createDeckCanvasElement('video', {
                      x: pos.x,
                      y: pos.y,
                      width: w,
                      height: h,
                    })
                  );
                  showToast('Added video clip frame');
                }}
                onTriggerImageUpload={() => canvasImageInputRef.current?.click()}
                onOpenAudioRecorder={() => setAudioModalOpen(true)}
                onInsertStarterMedia={(src, label) => {
                  const w = Math.min(380, Math.round(canvasW * 0.34));
                  const h = Math.min(280, Math.round(canvasH * 0.44));
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], w, h, canvasW, canvasH, { x: Math.round(canvasW * 0.58), y: Math.round(canvasH * 0.26) });
                  handleInsertCanvasElement(
                    createDeckCanvasElement('image', {
                      src,
                      alt: label,
                      x: pos.x,
                      y: pos.y,
                      width: w,
                      height: h,
                      objectFit: 'contain',
                    })
                  );
                  showToast('Added ' + label);
                }}
                onSwitchLayout={(layout) => {
                  commitDeckState(updateDeckSlide(deckState, activeSlide.id, { layout, elements: undefined }));
                  showToast('Switched slide layout — press ⌘Z to undo');
                }}
                onApplyThemePreset={(presetId) => {
                  const preset = DECK_THEME_PRESETS.find((t) => t.id === presetId);
                  if (!preset) return;
                  handleUpdateSlideByFn((sl) => applyThemePresetToSlide(sl, preset));
                  showToast(`Applied ${preset.name} theme`);
                }}
                onInsertSlideFromTemplate={(newSlide, matched) => {
                  const idx = deckState.slides.findIndex((s) => s.id === activeSlide.id);
                  const nextSlides = [...deckState.slides];
                  nextSlides.splice(Math.max(0, idx + 1), 0, newSlide);
                  commitDeckState({ ...deckState, slides: nextSlides });
                  setActiveSlideId(newSlide.id);
                  showToast(matched ? 'Inserted slide matching deck style' : 'Inserted template slide');
                }}
                onApplyDeckState={(next, label) => {
                  commitDeckState(next);
                  showToast(label);
                }}
                onApplyBackground={(preset: DeckBackgroundPreset, applyAll: boolean) => {
                  const patch: Partial<DeckSlide> = {
                    backgroundColor: preset.backgroundColor,
                    backgroundGradient: preset.backgroundGradient ?? null,
                    backgroundTexture: preset.backgroundTexture,
                    surface: preset.surface,
                    backgroundVisible: true,
                  };
                  if (applyAll) {
                    commitDeckState({
                      ...deckStateRef.current,
                      slides: deckStateRef.current.slides.map((sl) => ({
                        ...sl,
                        ...patch,
                        elements: adaptSlideInkToBackground(sl.elements, preset.backgroundColor),
                      })),
                    });
                    showToast(`Applied "${preset.label}" background to all pages`);
                  } else {
                    const adaptedEls = adaptSlideInkToBackground(activeSlide.elements, preset.backgroundColor);
                    commitDeckState(updateDeckSlide(deckStateRef.current, activeSlide.id, { ...patch, elements: adaptedEls }));
                    showToast(`Applied "${preset.label}" background`);
                  }
                }}
                onApplyAllTemplateSlides={(newSlides, matched, collection) => {
                  commitDeckState({ ...deckStateRef.current, slides: newSlides });
                  if (newSlides[0]) setActiveSlideId(newSlides[0].id);
                  showToast(
                    matched
                      ? `Applied "${collection.label}" (${newSlides.length} pages) matching style`
                      : `Applied "${collection.label}" (${newSlides.length} pages)`
                  );
                }}
                onToggleFavoriteTemplate={(templateId) => {
                  const curr = deckStateRef.current.starredTemplateIds || [];
                  const next = curr.includes(templateId)
                    ? curr.filter((id) => id !== templateId)
                    : [...curr, templateId];
                  commitDeckState({ ...deckStateRef.current, starredTemplateIds: next }, undefined, { skipHistory: true });
                }}
                onInsertPhotoFrame={(els, label) => {
                  handleInsertMultipleElements(els, `Inserted ${label}`);
                }}
                onSelectMasterSlide={(masterId) => {
                  commitDeckState(updateDeckSlide(deckStateRef.current, activeSlide.id, { masterSlideId: masterId || undefined }));
                  showToast(masterId ? 'Applied master slide layout' : 'Cleared master slide layout');
                }}
                onInsertMediaItem={(item: DeckMediaItem) => {
                  if (item.kind === 'audio') {
                    const track: DeckAudioTrack = {
                      src: item.src,
                      title: item.title,
                      volume: 0.75,
                      fadeInSec: 1,
                      fadeOutSec: 1.5,
                    };
                    commitDeckState({ ...deckStateRef.current, audioTrack: track });
                    setTimelineOpen(true);
                    showToast(`Added "${item.title}" background music`);
                    return;
                  }
                  if (item.kind === 'video') {
                    const w = Math.min(640, Math.round(canvasW * 0.56));
                    const h = Math.round((w * 9) / 16);
                    const pos = findOpenCanvasPosition(activeSlide.elements || [], w, h, canvasW, canvasH);
                    handleInsertCanvasElement(
                      createDeckCanvasElement('video', {
                        src: item.src,
                        name: item.title,
                        ...pos,
                        width: w,
                        height: h,
                      })
                    );
                    showToast(`Added video "${item.title}"`);
                    return;
                  }
                  if (item.kind === 'icon') {
                    const pos = findOpenCanvasPosition(activeSlide.elements || [], 120, 120, canvasW, canvasH);
                    handleInsertCanvasElement(
                      createDeckCanvasElement('image', {
                        src: item.src,
                        alt: item.title,
                        name: item.title,
                        ...pos,
                        width: 120,
                        height: 120,
                        objectFit: 'contain',
                      })
                    );
                    showToast(`Added ${item.title}`);
                    return;
                  }
                  const w = Math.min(400, Math.round(canvasW * 0.34));
                  const h = Math.round((w * 3) / 4);
                  const pos = findOpenCanvasPosition(activeSlide.elements || [], w, h, canvasW, canvasH, { x: Math.round(canvasW * 0.58), y: Math.round(canvasH * 0.25) });
                  handleInsertCanvasElement(
                    createDeckCanvasElement('image', {
                      src: item.src,
                      alt: item.title,
                      name: item.title,
                      ...pos,
                      width: w,
                      height: h,
                      objectFit: 'cover',
                    })
                  );
                  showToast(`Added "${item.title}"`);
                }}
                allScenes={allScenes}
                currentSceneId={scene.id}
                onNotify={showToast}
              />
            )}

            {!activeSlide && (
              <EmptyState title="No slides yet" description="Add a slide to start your presentation." actionLabel="Add slide" onAction={() => handleAddSlide('title')} />
            )}
            {activeSlide && (
              <section className="deck-editor" aria-label="Selected slide">
              <input ref={canvasImageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleUploadCanvasImage(f, 640, 360); }} />
              {syncConflict && (
                <div
                  role="alert"
                  data-testid="deck-sync-conflict-banner"
                  className="px-3 py-1.5 border-b border-[var(--velum-warning)]/40 bg-[var(--velum-warning)]/12 text-[12px] flex items-center justify-between gap-2 shrink-0"
                >
                  <span className="truncate text-[var(--velum-ink)]">
                    Synced remote edits while preserving {syncConflict.preservedSlideIds.length} offline local{' '}
                    {syncConflict.preservedSlideIds.length === 1 ? 'slide' : 'slides'}.
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        dismissConflict();
                        showToast('Kept merged local and remote slides');
                      }}
                    >
                      Keep merged
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        const filtered = syncConflict.remoteState.slides.filter(
                          (sl) => !syncConflict.preservedSlideIds.includes(sl.id)
                        );
                        if (filtered.length > 0) {
                          commitDeckState({ ...syncConflict.remoteState, slides: filtered });
                        }
                        dismissConflict();
                        showToast('Discarded offline duplicate slides');
                      }}
                    >
                      Accept remote
                    </Button>
                  </div>
                </div>
              )}
              {draftRecovery && draftRecovery.state.slides.length !== deckState.slides.length && (
                <div
                  role="status"
                  className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-accent-brand-soft)] text-[12px] flex items-center justify-between gap-2 shrink-0"
                >
                  <span className="truncate text-[var(--velum-ink)]">
                    Unsaved local draft found ({draftRecovery.state.slides.length} {draftRecovery.state.slides.length === 1 ? 'slide' : 'slides'}).
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        commitDeckState(draftRecovery.state);
                        setDraftRecovery(null);
                        try { window.localStorage.removeItem(`calque_deck_draft_${scene.id}`); } catch {}
                        showToast('Recovered local draft');
                      }}
                    >
                      Recover
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setDraftRecovery(null);
                        try { window.localStorage.removeItem(`calque_deck_draft_${scene.id}`); } catch {}
                      }}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              )}
              {/* Canva-style instant contextual formatting strip */}
              {deckState.mode === 'edit' && !focusEditing && (
                <DeckCanvaToolbar
                  slide={activeSlide}
                  selectedElement={selectedElement}
                  selectedIds={selectedElIds}
                  canvasWidth={canvasW}
                  canvasHeight={canvasH}
                  formatId={deckState.formatId}
                  activeFormatLabel={activeFormatLabel}
                  hasCopiedStyle={Boolean(copiedStyle)}
                  documentColors={documentColors}
                  onUpdateSlide={(patch) => commitDeckState(updateDeckSlide(deckState, activeSlide.id, patch))}
                  onUpdateElement={(id, patch) => handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, patch), true)}
                  onSwitchLayout={(layout) => {
                    commitDeckState(updateDeckSlide(deckState, activeSlide.id, { layout, elements: undefined }));
                    showToast('Switched slide layout — press ⌘Z to undo');
                  }}
                  onMagicResize={handleMagicResize}
                  onMagicAnimate={handleMagicAnimate}
                  onAddPage={() => handleAddSlide('split')}
                  onOpenInspectorTab={(t) => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
                    setInspectorOpen(true);
                    setRequestedInspectorTab({ tab: t, nonce: Date.now() });
                  }}
                  onCopyStyle={handleCopyStyle}
                  onPasteStyle={handlePasteStyle}
                  onDuplicateElement={(id) => {
                    let ids: string[] = [];
                    handleUpdateSlideByFn((sl) => { const r = duplicateElementsOnSlide(sl, [id]); ids = r.newIds; return r.slide; });
                    if (ids.length) setSelectedElIds(ids);
                  }}
                  onDeleteElement={(id) => {
                    handleUpdateSlideByFn((sl) => deleteElementsFromSlide(sl, [id]));
                    setSelectedElIds([]);
                    showToast('Removed element');
                  }}
                  onReorderElement={(id, dir) => handleUpdateSlideByFn((sl) => reorderElementZ(sl, id, dir))}
                  onTriggerReplaceImage={() => canvasImageInputRef.current?.click()}
                  onStartCropImage={(id) => setCropElementId((prev) => (prev === id ? null : id))}
                  onFormatRichSpan={(id, patch: Partial<DeckRichTextSpan>) => {
                    if (editingTextId === id && richTextEditorRef.current?.applyFormatPatch(patch)) {
                      return;
                    }
                    handleUpdateSlideByFn((sl) => {
                      const el = (sl.elements || []).find((x) => x.id === id);
                      if (!el) return sl;
                      const len = (el.text || '').length;
                      const nextSpans = applyStyleToRange(el.richSpans || [], 0, len, patch);
                      return updateElementOnSlide(sl, id, {
                        richSpans: nextSpans,
                        ...(patch.bold !== undefined ? { fontWeight: patch.bold ? 700 : 400 } : {}),
                        ...(patch.italic !== undefined ? { italic: patch.italic } : {}),
                        ...(patch.underline !== undefined ? { underline: patch.underline } : {}),
                        ...(patch.color ? { color: patch.color } : {}),
                      });
                    });
                  }}
                  onOpenAiRewrite={(id, mode: DeckAiRewriteMode) => {
                    const el = (activeSlide.elements || []).find((x) => x.id === id);
                    if (!el || !el.text?.trim()) return;
                    showToast(`Rewriting (${mode})…`);
                    void requestInlineRewrite(mode, el.text).then((res) => {
                      handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, { text: res.text }));
                      showToast(res.source === 'ai' ? `Rewrote text (${res.model || 'AI'})` : 'Rewrote text (local deterministic)');
                    });
                  }}
                  onEditPhotoPanel={(id) => {
                    setSelectedElIds([id]);
                    if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
                    setInspectorOpen(true);
                    setRequestedInspectorTab({ tab: 'design', nonce: Date.now() });
                  }}
                  onRemoveBg={(id) => {
                    handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, { maskShape: 'rounded', shadow: true }));
                    showToast('Applied clean subject framing (full AI BG removal needs provider key)');
                  }}
                  onMergeTableCells={handleMergeTableCells}
                  onOpenChartDataModal={(id) => setChartDataModalElId(id)}
                  onTidyUp={handleTidyUp}
                  onGroupSelected={(ids) => {
                    handleUpdateSlideByFn((sl) => groupElementsOnSlide(sl, ids).slide);
                    showToast('Grouped elements');
                  }}
                  onUngroupSelected={(ids) => {
                    handleUpdateSlideByFn((sl) => ungroupElementsOnSlide(sl, ids));
                    showToast('Ungrouped elements');
                  }}
                  onAlignSelected={(ids, align) => {
                    handleUpdateSlideByFn((sl) => alignMultipleElementsOnSlide(sl, ids, align, canvasW, canvasH));
                  }}
                  onOpenPositionPanel={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
                    setInspectorOpen(true);
                    setRequestedInspectorTab({ tab: 'design', nonce: Date.now() });
                  }}
                  onOpenAnimatePanel={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1600) setToolRailTab(null);
                    setInspectorOpen(true);
                    setRequestedInspectorTab({ tab: 'animate', nonce: Date.now() });
                  }}
                />
              )}

              <div ref={stageScrollerRef} className="deck-stage-scroller velum-thin-scroll" data-format={deckState.viewFormat}>
                {(activeSlide.poll || (activeSlide.wordCloudEntries && activeSlide.wordCloudEntries.length > 0)) && (
                  <div className="deck-stage-toolbar">
                    <div className="flex items-center gap-2 text-[11px] min-w-0">
                      <button
                        type="button"
                        data-testid="deck-reset-poll-btn"
                        onClick={() => {
                          commitDeckState(resetDeckSlidePollVotes(deckState, activeSlide.id));
                          showToast('Reset live poll & word cloud responses');
                        }}
                        className="px-2.5 py-1 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        Reset live responses
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-center w-full">
                  <DeckCanvasStage
                    slide={activeSlide}
                    slideNumber={activeSlideIndex + 1}
                    totalSlides={deckState.slides.length}
                    allScenes={allScenes}
                    brandKit={deckState.brandKit}
                    viewFormat={deckState.viewFormat}
                    canvasWidth={canvasW}
                    canvasHeight={canvasH}
                    scale={slideZoomPct / 100}
                    selectedIds={selectedElIds}
                    editingTextId={editingTextId}
                    previewTransitionKey={previewTransitionKey}
                    motionPlayheadSec={isMotionPlaying || isMotionScrubbing ? playheadSec : null}
                    showGuides={showGuides}
                    showBleed={showBleed}
                    showPageNumbers={Boolean(deckState.showPageNumbers)}
                    showFooterBar={Boolean(deckState.showFooterBar)}
                    hasCopiedStyle={Boolean(copiedStyle)}
                    onContextAction={handleContextAction}
                    onSelectIds={setSelectedElIds}
                    onStartEditText={setEditingTextId}
                    onUpdateElement={(id, patch) => handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, patch), true)}
                    onBatchUpdateElements={(patches) => handleUpdateSlideByFn((sl) => ({ ...sl, elements: (sl.elements || []).map((el) => patches[el.id] ? { ...el, ...patches[el.id] } : el) }), true)}
                    onGroupSelected={() => { handleUpdateSlideByFn((sl) => groupElementsOnSlide(sl, selectedElIds).slide); showToast('Grouped elements'); }}
                    onUngroupSelected={() => { handleUpdateSlideByFn((sl) => ungroupElementsOnSlide(sl, selectedElIds)); showToast('Ungrouped elements'); }}
                    onDistributeSelected={(axis) => { handleUpdateSlideByFn((sl) => distributeElementsOnSlide(sl, selectedElIds, axis)); showToast(`Distributed evenly (${axis})`); }}
                    onAltDragDuplicate={(elId) => {
                      let clonedEl: DeckCanvasElement | null = null;
                      handleUpdateSlideByFn((sl) => {
                        const r = duplicateElementsOnSlide(sl, [elId]);
                        const found = r.slide.elements?.find((x) => x.id === r.newIds[0]) || null;
                        if (found) {
                          const orig = sl.elements?.find((x) => x.id === elId);
                          const inPlace = orig ? { ...found, x: orig.x, y: orig.y } : found;
                          clonedEl = inPlace;
                          return {
                            ...r.slide,
                            elements: r.slide.elements?.map((x) => (x.id === inPlace.id ? inPlace : x)),
                          };
                        }
                        return r.slide;
                      });
                      return clonedEl;
                    }}
                    onCommitElementHistory={rememberCanvasEdit}
                    onUpdateSlide={(patch) => commitDeckState(updateDeckSlide(deckState, activeSlide.id, patch))}
                    onConvertLegacyToCanvas={() => { handleUpdateSlideByFn((sl) => convertSlideToFreeCanvas(sl, deckState.brandKit.headingFont === 'editorial' ? 'Instrument Serif' : 'DM Sans')); showToast('Converted slide to free-form editable canvas'); }}
                    onDropImageFile={(file, x, y) => handleUploadCanvasImage(file, x, y)}
                    onNavigateSlide={(num) => { const idx = Math.max(0, Math.min(deckState.slides.length - 1, num - 1)); setActiveSlideId(deckState.slides[idx].id); }}
                    onOpenPortalScene={onSwitchScene}
                    onRequestPickPortal={() => setPortalModalOpen(true)}
                    onVotePoll={(optId) => commitDeckState(voteDeckSlidePoll(deckState, activeSlide.id, optId))}
                    onSubmitWord={(word) => { commitDeckState(submitWordCloudEntry(deckState, activeSlide.id, word)); showToast(`Added "${word}" to word cloud`); }}
                    masterSlides={deckState.masterSlides}
                    stageScrollerRef={stageScrollerRef}
                    onZoomScaleChange={(nextScale) => {
                      setAutoFitZoom(false);
                      setSlideZoomPct(Math.max(25, Math.min(200, Math.round(nextScale * 100))));
                    }}
                    cropElementId={cropElementId}
                    onCropElementIdChange={setCropElementId}
                    richTextEditorRef={richTextEditorRef}
                    onCommitRichText={(id, text, richSpans) => {
                      handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, { text, richSpans }));
                    }}
                    selectedTableCells={selectedTableCells}
                    onSelectTableCells={setSelectedTableCells}
                    onInsertDroppedElements={(els, label) => handleInsertMultipleElements(els, label || 'Dropped onto slide')}
                    onInsertDroppedTemplateSlide={(newSlide) => {
                      const idx = deckStateRef.current.slides.findIndex((s) => s.id === activeSlide.id);
                      const nextSlides = [...deckStateRef.current.slides];
                      nextSlides.splice(Math.max(0, idx + 1), 0, newSlide);
                      commitDeckState({ ...deckStateRef.current, slides: nextSlides });
                      setActiveSlideId(newSlide.id);
                      showToast('Added template slide');
                    }}
                    drawingMotionCurveForId={drawingMotionCurveForId}
                    onFinishMotionCurveDraw={(elementId, curve: DeckMotionCurve) => {
                      handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, elementId, { motionCurve: curve }));
                      setDrawingMotionCurveForId(null);
                      showToast('Saved custom motion path');
                    }}
                    onCancelMotionCurveDraw={() => setDrawingMotionCurveForId(null)}
                    previousSlide={activeSlideIndex > 0 ? deckState.slides[activeSlideIndex - 1] : undefined}
                    matchMoveActive={activeSlide.transition === 'match-move' && isMotionPlaying}
                    matchMoveProgress={Math.min(1, playheadSec / Math.max(0.2, activeSlide.transitionDurationSec || 0.8))}
                    comments={deckState.comments || []}
                    commentPinMode={commentPinMode}
                    activeCommentId={activeCommentId}
                    onAddCommentPin={(xPct, yPct) => {
                      setCommentsOpen(true);
                      handleAddComment({ slideId: activeSlide.id, xPct, yPct, text: 'Pinned note' });
                    }}
                    onSelectCommentPin={(cmtId) => {
                      setActiveCommentId(cmtId);
                      setCommentsOpen(true);
                    }}
                    collaborators={collaborators}
                    onOpenQuickActions={(clientX, clientY, canvasX, canvasY) => {
                      setQuickActionsState({
                        open: true,
                        anchor: { clientX, clientY },
                        canvasPos: { x: canvasX, y: canvasY },
                      });
                    }}
                  />
                </div>

                {/* SPEAKER NOTES TELEPROMPTER, NARRATION RECORDER & CHAPTERS */}
                {deckState.mode === 'notes' && (
                  <>
                    <DeckNarrationRecorder
                      slide={activeSlide}
                      isPlayingAll={isPlayingAll}
                      onSaveNarration={(narration) =>
                        commitDeckState(
                          updateDeckSlide(deckState, activeSlide.id, { narration })
                        )
                      }
                      onClearNarration={() =>
                        commitDeckState(
                          updateDeckSlide(deckState, activeSlide.id, { narration: null })
                        )
                      }
                      onTogglePlayAll={() => setIsPlayingAll((v) => !v)}
                      onNotify={showToast}
                    />

                    <div
                      data-testid="deck-speaker-notes-view"
                      className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-4"
                    >
                      <div className="lg:col-span-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-2.5">
                        <div className="flex items-center justify-between tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          <span>Speaker Notes · Slide {activeSlideIndex + 1}</span>
                          <span className="tabular-nums">
                            {notesWordCount} words · Est. {estSeconds}s
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          aria-label="Speaker notes"
                          value={activeSlide.speakerNotes}
                          onChange={(e) =>
                            commitDeckState(
                              updateDeckSlide(deckState, activeSlide.id, {
                                speakerNotes: e.target.value,
                              })
                            )
                          }
                          placeholder="Write clear speaking cues, transitions, and anticipated Q&A..."
                          className="w-full p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[13.5px] leading-relaxed focus:border-[var(--velum-accent-brand)] focus:outline-none"
                        />
                      </div>

                      <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                            Walkthrough Chapters ({deckState.walkthroughChapters.length})
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto velum-thin-scroll">
                          {deckState.walkthroughChapters.length === 0 ? (
                            <p className="text-[12px] text-[var(--velum-ink-muted)]">
                              Click Record in the top bar to log timestamped async walkthrough chapters.
                            </p>
                          ) : (
                            deckState.walkthroughChapters.map((ch) => (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => setActiveSlideId(ch.slideId)}
                                className="w-full text-left px-2.5 py-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[12px] cursor-pointer transition-colors"
                              >
                                <div className="flex items-center justify-between tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                                  <span>{formatClock(ch.timestampSec)}</span>
                                  <span className="truncate ml-2">{ch.slideTitle}</span>
                                </div>
                                <div className="text-[var(--velum-ink-secondary)] line-clamp-1 mt-0.5">{ch.note}</div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
              {deckState.mode === 'edit' && (
                <>
                  {/* Expandable Presenter Notes panel (only takes space when opened) */}
                  {notesOpen && (
                    <div
                      id="deck-quick-notes-panel"
                      data-testid="deck-notes-panel"
                      className="deck-notes-drawer-body shrink-0 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
                          Speaker notes · Slide {activeSlideIndex + 1}
                        </span>
                        <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                          {notesWordCount > 0 ? `${notesWordCount} words · Est. ${estSeconds}s` : 'Empty'}
                        </span>
                      </div>
                      <textarea
                        key={activeSlide.id}
                        id="deck-quick-notes"
                        rows={2}
                        aria-label="Presenter notes"
                        value={activeSlide.speakerNotes}
                        placeholder="Add speaking cues and timing notes…"
                        onChange={(e) => commitDeckState(updateDeckSlide(deckState, activeSlide.id, { speakerNotes: e.target.value }))}
                      />
                    </div>
                  )}

                  {/* Canva Horizontal Bottom Pages Filmstrip with inline + and transition pills */}
                  {!timelineOpen && !focusEditing && pagesStripOpen && (
                    <DeckBottomPagesStrip
                      slides={deckState.slides}
                      activeSlideId={activeSlide?.id || ''}
                      selectedSlideIds={selectedSlideIds}
                      allScenes={allScenes}
                      canvasWidth={canvasW}
                      canvasHeight={canvasH}
                      thumbListRef={thumbListRef}
                      onSelectSlide={handleSelectSlide}
                      onSetSelectedSlideIds={setSelectedSlideIds}
                      onToggleSlideBulkSelect={toggleSlideBulkSelect}
                      onBulkDuplicateSlides={handleBulkDuplicateSlides}
                      onBulkDeleteSlides={handleBulkDeleteSlides}
                      onAddSlideAfter={handleAddSlideAfter}
                      onDuplicateSlide={handleDuplicateSlide}
                      onDeleteSlide={handleDeleteSlide}
                      onToggleSlideHidden={(sid) => commitDeckState(toggleSlideHidden(deckState, sid))}
                      onReorderSlide={(sourceId, finalIdx) => {
                        commitDeckState(moveDeckSlideToIndex(deckState, sourceId, finalIdx));
                        showToast('Reordered slide');
                      }}
                      onUpdateSlideTransition={handleUpdateSlideTransition}
                    />
                  )}

                  {/* Unified Canva-grade Bottom Command Bar */}
                  <div ref={bottomBarRef} className="deck-bottom-bar" role="toolbar" aria-label="Canvas footer controls">
                    {/* Left: Pages toggle, Notes, Guides, Timeline */}
                    <div className="deck-bottom-bar-group min-w-0">
                      <button
                        type="button"
                        data-testid="deck-pages-toggle"
                        aria-pressed={pagesStripOpen && !timelineOpen}
                        onClick={() => { setTimelineOpen(false); setPagesStripOpen((v) => !v); }}
                        className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          pagesStripOpen && !timelineOpen
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <LayoutGrid size={13} strokeWidth={1.75} />
                        <span>Pages</span>
                      </button>
                      <button
                        type="button"
                        data-testid="deck-notes-toggle"
                        aria-expanded={notesOpen}
                        aria-controls="deck-quick-notes-panel"
                        onClick={() => setNotesOpen((v) => !v)}
                        className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          notesOpen
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <FileText size={13} strokeWidth={1.75} />
                        <span>Notes</span>
                        {notesWordCount > 0 && (
                          <span className="hidden md:inline text-[10.5px] tabular-nums opacity-75">
                            {notesWordCount}w
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        data-testid="deck-tool-guides"
                        aria-pressed={showGuides}
                        title="Toggle rulers & composition guides (⇧R)"
                        aria-label="Toggle guides"
                        onClick={() => setShowGuides((v) => !v)}
                        className={`${bottomBarWidth < 680 ? 'hidden' : 'inline-flex'} h-7 px-2 rounded-[6px] items-center gap-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          showGuides
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <Grid size={13} strokeWidth={1.75} />
                        <span className="hidden lg:inline">Guides</span>
                      </button>
                      <button
                        type="button"
                        data-testid="deck-tool-timeline"
                        aria-pressed={timelineOpen}
                        title="Open pages & motion timeline"
                        aria-label="Motion timeline"
                        onClick={() => {
                          setTimelineOpen((v) => {
                            if (v) {
                              setIsMotionPlaying(false);
                              setIsMotionScrubbing(false);
                            }
                            return !v;
                          });
                        }}
                        className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          timelineOpen
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                            : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <Film size={13} strokeWidth={1.75} />
                        <span className="hidden sm:inline">Timeline</span>
                      </button>
                    </div>

                    {/* Center: Pagination stepper & total runtime */}
                    <div className="deck-bottom-bar-group shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="!w-7 !h-7"
                        aria-label="Previous slide"
                        disabled={activeSlideIndex <= 0}
                        onClick={() => {
                          setIsMotionScrubbing(false);
                          setActiveSlideId(deckState.slides[activeSlideIndex - 1].id);
                        }}
                      >
                        <ChevronLeft size={14} strokeWidth={1.75} />
                      </Button>
                      <span className="tabular-nums min-w-[44px] text-center font-medium text-[var(--velum-ink)]">
                        {activeSlideIndex + 1} / {deckState.slides.length}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="!w-7 !h-7"
                        aria-label="Next slide"
                        disabled={activeSlideIndex >= deckState.slides.length - 1}
                        onClick={() => {
                          setIsMotionScrubbing(false);
                          setActiveSlideId(deckState.slides[activeSlideIndex + 1].id);
                        }}
                      >
                        <ChevronRight size={14} strokeWidth={1.75} />
                      </Button>
                      <span className="hidden xl:inline-flex items-center gap-1 pl-2 ml-1 border-l border-[var(--velum-border)] text-[11.5px] tabular-nums text-[var(--velum-ink-muted)]">
                        <Clock size={12} strokeWidth={1.75} />
                        {deckState.slides.reduce((sum, s) => sum + Math.max(1, s.sceneDurationSec || 5), 0).toFixed(1)}s
                      </span>
                    </div>

                    {/* Right: Canva zoom slider, presets, grid view, expand, shortcuts */}
                    <div className="deck-bottom-bar-group shrink-0">
                      <div className="hidden md:flex items-center gap-1.5 w-[108px] px-1">
                        <Slider
                          aria-label="Slide zoom"
                          min={25}
                          max={150}
                          step={1}
                          value={[slideZoomPct]}
                          onValueChange={([v]) => {
                            if (typeof v === 'number') {
                              setAutoFitZoom(false);
                              setSlideZoomPct(v);
                            }
                          }}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="!w-7 !h-7 md:!hidden"
                        aria-label="Zoom slide out"
                        disabled={slideZoomPct <= 25}
                        onClick={() => { setAutoFitZoom(false); setSlideZoomPct((z) => Math.max(25, z - 10)); }}
                      >
                        <Minus size={13} strokeWidth={1.75} />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label="Zoom presets"
                            className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] tabular-nums min-w-[44px] text-center font-medium text-[12px] text-[var(--velum-ink)] cursor-pointer"
                          >
                            {slideZoomPct}%
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36">
                          <DropdownMenuItem onSelect={() => setAutoFitZoom(true)}>
                            <span>Fit to screen</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {[50, 75, 100, 125].map((pct) => (
                            <DropdownMenuItem key={pct} onSelect={() => { setAutoFitZoom(false); setSlideZoomPct(pct); }}>
                              <span className="tabular-nums">{pct}%</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="!w-7 !h-7 md:!hidden"
                        aria-label="Zoom slide in"
                        disabled={slideZoomPct >= 150}
                        onClick={() => { setAutoFitZoom(false); setSlideZoomPct((z) => Math.min(150, z + 10)); }}
                      >
                        <Plus size={13} strokeWidth={1.75} />
                      </Button>
                      <span className="hidden sm:inline-block w-px h-4 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
                      {bottomBarWidth >= 600 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          data-testid="deck-grid-view-btn"
                          className="!w-7 !h-7"
                          aria-label="Grid view"
                          title="Grid view (all pages)"
                          onClick={() => setGridOverviewOpen(true)}
                        >
                          <LayoutGrid size={13.5} strokeWidth={1.75} />
                        </Button>
                      )}
                      {bottomBarWidth >= 640 && (
                        <Button
                          ref={focusTriggerRef}
                          variant="ghost"
                          size="icon"
                          className="!w-7 !h-7"
                          aria-label={focusEditing ? 'Exit expand view' : 'Expand slide'}
                          title={focusEditing ? 'Exit expand view' : 'Expand slide'}
                          aria-pressed={focusEditing}
                          onClick={() => {
                            if (!focusEditing) setInspectorOpen(false);
                            setFocusEditing(!focusEditing);
                          }}
                        >
                          <Maximize2 size={13} strokeWidth={1.75} />
                        </Button>
                      )}
                      {bottomBarWidth >= 780 ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="hidden sm:inline-flex !w-7 !h-7"
                          aria-label="Keyboard shortcuts"
                          title="Keyboard shortcuts (?)"
                          onClick={() => setShortcutsModalOpen(true)}
                        >
                          <Keyboard size={13.5} strokeWidth={1.75} />
                        </Button>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              data-testid="deck-status-overflow-btn"
                              className="!w-7 !h-7 shrink-0"
                              aria-label="More view controls"
                              title="More view controls"
                            >
                              <MoreHorizontal size={14} strokeWidth={1.75} />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" side="top" className="w-48">
                            {bottomBarWidth < 680 && (
                              <DropdownMenuItem onSelect={() => setShowGuides((v) => !v)}>
                                <Grid size={13.5} />
                                <span>{showGuides ? 'Hide guides' : 'Show guides'}</span>
                              </DropdownMenuItem>
                            )}
                            {bottomBarWidth < 600 && (
                              <DropdownMenuItem onSelect={() => setGridOverviewOpen(true)}>
                                <LayoutGrid size={13.5} />
                                <span>Grid view</span>
                              </DropdownMenuItem>
                            )}
                            {bottomBarWidth < 640 && (
                              <DropdownMenuItem
                                onSelect={() => {
                                  if (!focusEditing) setInspectorOpen(false);
                                  setFocusEditing(!focusEditing);
                                }}
                              >
                                <Maximize2 size={13} />
                                <span>{focusEditing ? 'Exit expand view' : 'Expand slide'}</span>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onSelect={() => setShortcutsModalOpen(true)}>
                              <Keyboard size={13.5} />
                              <span>Keyboard shortcuts (?)</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>

                  <DeckMotionTimeline
                    open={timelineOpen}
                    slide={activeSlide}
                    allSlides={deckState.slides}
                    allScenes={allScenes}
                    canvasWidth={canvasW}
                    canvasHeight={canvasH}
                    activeSlideId={activeSlide.id}
                    audioTrack={deckState.audioTrack || null}
                    canUndo={undoStack.length > 0}
                    canRedo={redoStack.length > 0}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onChangeTransition={(sid, tr) =>
                      handleUpdateSlideTransition(
                        sid,
                        tr,
                        deckStateRef.current.slides.find((s) => s.id === sid)?.transitionDurationSec ?? 0.5,
                        false
                      )
                    }
                    onUpdateAudioTrack={(track) => {
                      commitDeckState({ ...deckStateRef.current, audioTrack: track });
                      showToast(track ? `Updated audio: ${track.title}` : 'Removed background audio');
                    }}
                    onSnapSlidesToBeats={(nextSlides) => {
                      commitDeckState({ ...deckStateRef.current, slides: nextSlides });
                      showToast('Snapped slide durations to audio beats');
                    }}
                    onUpdateMotionCurve={(id, curve) =>
                      handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, { motionCurve: curve }))
                    }
                    onSelectScene={(sid) => {
                      setActiveSlideId(sid);
                      setIsMotionScrubbing(false);
                      setPlayheadSec(0);
                    }}
                    onAddScene={() => handleAddSlide('split')}
                    playheadSec={playheadSec}
                    isPlaying={isMotionPlaying}
                    selectedElementId={selectedElIds[0] || null}
                    onClose={() => {
                      setIsMotionPlaying(false);
                      setIsMotionScrubbing(false);
                      setTimelineOpen(false);
                    }}
                    onTogglePlay={() => {
                      setIsMotionScrubbing(false);
                      setIsMotionPlaying((p) => !p);
                    }}
                    onScrub={(t) => {
                      setIsMotionPlaying(false);
                      setIsMotionScrubbing(true);
                      setPlayheadSec(t);
                    }}
                    onResetPlayhead={() => {
                      setPlayheadSec(0);
                      setIsMotionPlaying(false);
                      setIsMotionScrubbing(false);
                    }}
                    onChangeSceneDuration={(dur) => commitDeckState(updateDeckSlide(deckState, activeSlide.id, { sceneDurationSec: dur }))}
                    onMagicAnimate={handleMagicAnimate}
                    onSelectElement={(id) => setSelectedElIds([id])}
                    onSplitElementAtPlayhead={(id, t) => {
                      handleUpdateSlideByFn((sl) => {
                        const target = sl.elements?.find((x) => x.id === id);
                        if (!target) return sl;
                        const st = target.animation?.startSec ?? 0;
                        const en = target.animation?.endSec ?? Math.max(1, sl.sceneDurationSec || 5);
                        if (t <= st + 0.3 || t >= en - 0.3) return sl;
                        const part2Id = `${target.kind}_${Date.now().toString(36)}_b`;
                        const part1 = {
                          ...target,
                          animation: {
                            enter: target.animation?.enter || 'fade',
                            emphasis: target.animation?.emphasis || 'none',
                            exit: target.animation?.exit || 'none',
                            order: target.animation?.order ?? 1,
                            durationMs: target.animation?.durationMs ?? 520,
                            delayMs: target.animation?.delayMs ?? 0,
                            startSec: st,
                            endSec: Number(t.toFixed(2)),
                          },
                        };
                        const part2 = {
                          ...structuredClone(target),
                          id: part2Id,
                          name: `${target.name || target.kind} (Part 2)`,
                          zIndex: (target.zIndex ?? 1) + 1,
                          animation: {
                            enter: target.animation?.enter || 'fade',
                            emphasis: target.animation?.emphasis || 'none',
                            exit: target.animation?.exit || 'none',
                            order: (target.animation?.order ?? 1) + 1,
                            durationMs: target.animation?.durationMs ?? 520,
                            delayMs: 0,
                            startSec: Number(t.toFixed(2)),
                            endSec: en,
                          },
                        };
                        setSelectedElIds([part2Id]);
                        return {
                          ...sl,
                          elements: (sl.elements || []).flatMap((x) => (x.id === id ? [part1, part2] : [x])),
                        };
                      });
                      showToast(`Split clip at ${t.toFixed(1)}s`);
                    }}
                    onUpdateMotionPath={(id, motionPath) => handleUpdateSlideByFn(sl => updateElementOnSlide(sl, id, { motionPath }))}
                    onUpdateElementTiming={(id, startSec, endSec) =>
                      handleUpdateSlideByFn((sl) => {
                        const targetEl = sl.elements?.find((x) => x.id === id);
                        if (!targetEl) return sl;
                        return updateElementOnSlide(sl, id, {
                          animation: {
                            enter: targetEl.animation?.enter || 'fade',
                            emphasis: targetEl.animation?.emphasis || 'none',
                            exit: targetEl.animation?.exit || 'none',
                            order: targetEl.animation?.order ?? 1,
                            durationMs: targetEl.animation?.durationMs ?? 520,
                            delayMs: targetEl.animation?.delayMs ?? 0,
                            startSec,
                            endSec,
                          },
                        });
                      }, true)
                    }
                  />
                </>
              )}
              <Button
                ref={assistantTriggerRef}
                variant="secondary"
                size="icon"
                className="deck-assistant-trigger"
                aria-label={assistantOpen ? 'Hide Deck assistant' : 'Open Deck assistant'}
                aria-expanded={assistantOpen}
                title="Deck assistant"
                disabled={assistantOpen && !showAssistant}
                onClick={() => showAssistant ? setShowAssistant(false) : openAssistant()}
              >
                <IconSpark size={16} />
              </Button>
              <div className="deck-assistant-popover velum-thin-scroll" hidden={!assistantOpen}>
                <DeckAiCommandBar
                  activeSlideTitle={activeSlide.title}
                  flaggedCount={readabilityIssues.length}
                  loading={copilotLoading}
                  error={copilotError}
                  pendingPatch={pendingAiPatch}
                  onSubmitPrompt={handleCopilotSubmit}
                  onAutoCondense={handleAutoCondenseDense}
                  onApplyPendingPatch={handleApplyPendingPatch}
                  onDiscardPendingPatch={() => setPendingAiPatch(null)}
                  onClearError={() => setCopilotError(null)}
                  inputRef={aiCommandInputRef}
                />
              </div>
              </section>
            )}

            {/* Slide inspector */}
            {deckState.mode === 'edit' && activeSlide && inspectorOpen && !focusEditing && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize inspector panel"
                onPointerDown={(e) => startPanelResize('right', e)}
                className="hidden lg:block w-[4px] -mx-[2px] z-20 cursor-col-resize hover:bg-[var(--velum-accent-brand)]/40 active:bg-[var(--velum-accent-brand)]/60 transition-colors shrink-0"
              />
            )}
            {deckState.mode === 'edit' && activeSlide && (
              <div ref={inspectorRef} id="deck-slide-inspector" className="deck-inspector-shell" hidden={!inspectorOpen || focusEditing}>
                <DeckObjectInspector
                  slide={activeSlide}
                  allSlides={deckState.slides}
                  allScenes={allScenes}
                  selectedElement={selectedElement}
                  canvasWidth={canvasW}
                  canvasHeight={canvasH}
                  formatId={deckState.formatId}
                  showPageNumbers={Boolean(deckState.showPageNumbers)}
                  showFooterBar={Boolean(deckState.showFooterBar)}
                  showBleed={showBleed}
                  requestedTab={requestedInspectorTab}
                  onTogglePageNumbers={(next) => commitDeckState({ ...deckState, showPageNumbers: next })}
                  onToggleFooterBar={(next) => commitDeckState({ ...deckState, showFooterBar: next })}
                  onToggleBleed={setShowBleed}
                  hasCopiedStyle={Boolean(copiedStyle)}
                  onMagicResize={handleMagicResize}
                  onCopyStyle={handleCopyStyle}
                  onPasteStyle={handlePasteStyle}
                  onSelectElement={(id) => setSelectedElIds([id])}
                  onOpenTimeline={() => setTimelineOpen(true)}
                  onMagicAnimate={handleMagicAnimate}
                  onUpdateSlide={(patch) => commitDeckState(updateDeckSlide(deckState, activeSlide.id, patch))}
                  onApplyThemePreset={(presetId, applyAll) => { const preset = DECK_THEME_PRESETS.find((t) => t.id === presetId); if (!preset) return; if (applyAll) { commitDeckState({ ...deckState, slides: deckState.slides.map((sl) => applyThemePresetToSlide(sl, preset)) }); showToast(`Applied ${preset.name} theme to all slides`); } else { handleUpdateSlideByFn((sl) => applyThemePresetToSlide(sl, preset)); showToast(`Applied ${preset.name} theme`); } }}
                  onUpdateElement={(id, patch) => handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, patch), true)}
                  onDeleteElement={(id) => { handleUpdateSlideByFn((sl) => deleteElementsFromSlide(sl, [id])); setSelectedElIds([]); showToast('Removed element'); }}
                  onDuplicateElement={(id) => { let ids: string[] = []; handleUpdateSlideByFn((sl) => { const r = duplicateElementsOnSlide(sl, [id]); ids = r.newIds; return r.slide; }); if (ids.length) setSelectedElIds(ids); }}
                  onReorderElement={(id, dir) => handleUpdateSlideByFn((sl) => reorderElementZ(sl, id, dir))}
                  onMoveLayerToTarget={(draggedId, targetId) => handleUpdateSlideByFn((sl) => moveElementToLayerTarget(sl, draggedId, targetId))}
                  onCommitHistory={rememberCanvasEdit}
                  onAlignElement={(_id, align) => handleUpdateSlideByFn((sl) => alignMultipleElementsOnSlide(sl, selectedElIds.length ? selectedElIds : [_id], align, canvasW, canvasH))}
                  onPreviewTransition={() => setPreviewTransitionKey((k) => k + 1)}
                  onSwitchLayout={(layout) => {
                    commitDeckState(updateDeckSlide(deckState, activeSlide.id, { layout, elements: undefined }));
                    showToast('Switched slide layout — press ⌘Z to undo');
                  }}
                  onOpenAudioRecorder={() => setAudioModalOpen(true)}
                  onCloseMobile={() => { setInspectorOpen(false); inspectorTriggerRef.current?.focus(); }}
                  onNotify={showToast}
                  onPreviewAnimation={(enter: DeckEnterAnimation) => {
                    if (!selectedElement) return;
                    setPreviewTransitionKey((k) => k + 1);
                    setPlayheadSec(0);
                    setIsMotionPlaying(true);
                    window.setTimeout(() => setIsMotionPlaying(false), 900);
                    showToast(`Previewing ${enter}`);
                  }}
                  onStartDrawMotionCurve={(id) => {
                    setDrawingMotionCurveForId(id);
                    showToast('Drag on the slide to draw a motion path (Esc to cancel)');
                  }}
                  onPropagateComponent={handlePropagateMasterComponent}
                  onOpenChartDataModal={(id) => setChartDataModalElId(id)}
                  onAddDiagramNode={(groupId) => {
                    let addedId: string | null = null;
                    let diagKind: string | null = null;
                    handleUpdateSlideByFn((sl) => {
                      const res = addNodeToDiagramGroup(sl.elements || [], groupId, canvasW, canvasH);
                      addedId = res.addedId;
                      diagKind = res.kind;
                      return { ...sl, elements: res.elements };
                    });
                    if (addedId) {
                      setSelectedElIds([addedId]);
                      showToast(`Added node & auto-spaced ${diagKind || 'diagram'}`);
                    }
                  }}
                  selectedTableCells={
                    selectedElement && selectedTableCells?.elementId === selectedElement.id
                      ? selectedTableCells.cells
                      : []
                  }
                  onMergeTableCells={(elId, keys) => handleMergeTableCells(elId, keys)}
                  onUnmergeTableCell={(elId, cellKey) => {
                    handleUpdateSlideByFn((sl) => {
                      const target = (sl.elements || []).find((e) => e.id === elId);
                      if (!target) return sl;
                      return updateElementOnSlide(sl, elId, unmergeTableCell(target, cellKey));
                    });
                    showToast('Unmerged table cell');
                  }}
                  onStyleTableCells={(elId, keys, patch) => {
                    handleUpdateSlideByFn((sl) => {
                      const target = (sl.elements || []).find((e) => e.id === elId);
                      if (!target) return sl;
                      return updateElementOnSlide(sl, elId, applyStyleToTableCells(target, keys, patch));
                    });
                  }}
                />
              </div>
            )}
            <DeckAiDirectorDrawer
              open={aiDirectorOpen}
              onClose={() => setAiDirectorOpen(false)}
              deckState={deckState}
              activeSlideId={activeSlide?.id || ''}
              canvasWidth={canvasW}
              canvasHeight={canvasH}
              onApplyState={(next, label) => {
                commitDeckState(next, undefined, { actionLabel: label });
              }}
              onSelectElementIds={(ids) => {
                setSelectedElIds(ids);
                if (ids.length > 0 && !inspectorOpen) setInspectorOpen(true);
              }}
              onNotify={showToast}
            />
          </>
        )}

        {/* CANVAS-SCOPED TOAST (Never covers top tabs!) */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="deck-toast-banner px-3.5 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-bg)] text-[12px] font-medium shadow-[var(--shadow-l3)] whitespace-nowrap velum-animate-in"
          >
            {toastMsg}
          </div>
        )}
      </main>

      {/* FULL-SCREEN FOCUS EXIT BAR */}
      {focusEditing && activeSlide && (
        <div
          data-testid="deck-focus-floating-bar"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 h-9 px-2.5 rounded-full border border-[var(--velum-border-strong)] bg-[var(--velum-surface-elevated)] backdrop-blur-md shadow-[var(--shadow-l2)] flex items-center gap-2 text-[12px]"
        >
          <button
            type="button"
            aria-label="Previous slide"
            disabled={activeSlideIndex <= 0}
            onClick={() => setActiveSlideId(deckState.slides[activeSlideIndex - 1].id)}
            className="h-7 w-7 rounded-full hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="tabular-nums min-w-[44px] text-center font-medium">
            {activeSlideIndex + 1} / {deckState.slides.length}
          </span>
          <button
            type="button"
            aria-label="Next slide"
            disabled={activeSlideIndex >= deckState.slides.length - 1}
            onClick={() => setActiveSlideId(deckState.slides[activeSlideIndex + 1].id)}
            className="h-7 w-7 rounded-full hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight size={14} />
          </button>
          <span className="w-px h-4 bg-[var(--velum-border)]" aria-hidden="true" />
          <Button variant="ghost" size="xs" onClick={() => setFocusEditing(false)}>
            Exit focus
          </Button>
        </div>
      )}

      <DeckDocToDeckModal
        open={docModalOpen}
        onOpenChange={setDocModalOpen}
        onGenerateSlides={(newSlides, mode) => {
          const nextSlides =
            mode === 'replace'
              ? newSlides
              : [...deckStateRef.current.slides, ...newSlides];
          commitDeckState({ ...deckStateRef.current, slides: nextSlides });
          if (newSlides[0]) setActiveSlideId(newSlides[0].id);
          showToast(
            mode === 'replace'
              ? `Replaced deck with ${newSlides.length} slides (⌘Z to undo)`
              : `Added ${newSlides.length} slides from document`
          );
        }}
      />

      {/* Bulk Set Section Dialog */}
      <Dialog open={sectionDialogOpen} onOpenChange={setSectionDialogOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Assign section</DialogTitle>
            <DialogDescription>
              Group {selectedSlideIds.length} selected slides under a chapter or section heading.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleBulkApplySection(bulkSectionDraft);
            }}
          >
            <DialogBody>
              <Field label="Section name" hint="Leave blank to clear the section label.">
                <Input
                  autoFocus
                  value={bulkSectionDraft}
                  placeholder="e.g., Executive Summary, Roadmap"
                  onChange={(e) => setBulkSectionDraft(e.target.value)}
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" size="sm" onClick={() => setSectionDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Apply section
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* FULL-SCREEN LIVE PRESENTER VIEW */}
      {presenterOpen && (
        <DeckPresenterModal
          deckId={scene.id}
          title={scene.title}
          slides={deckState.slides}
          brandKit={deckState.brandKit}
          masterSlides={deckState.masterSlides}
          audioTrack={deckState.audioTrack || null}
          canvasWidth={canvasW}
          canvasHeight={canvasH}
          initialSlideId={activeSlide?.id}
          allScenes={allScenes}
          onVotePoll={(sId, optId) =>
            commitDeckState(voteDeckSlidePoll(deckStateRef.current, sId, optId))
          }
          onSubmitWord={(sId, word) =>
            commitDeckState(submitWordCloudEntry(deckStateRef.current, sId, word))
          }
          onSyncLiveSlides={(liveSlides) => {
            const currentSlides = deckStateRef.current.slides;
            const liveById = new Map(liveSlides.map((s) => [s.id, s]));
            let changed = false;
            const merged = currentSlides.map((orig) => {
              const incoming = liveById.get(orig.id);
              if (!incoming) return orig;
              const nextPoll = incoming.poll !== undefined ? incoming.poll : orig.poll;
              const nextWords = incoming.wordCloudEntries !== undefined ? incoming.wordCloudEntries : orig.wordCloudEntries;
              if (
                JSON.stringify(nextPoll) !== JSON.stringify(orig.poll) ||
                JSON.stringify(nextWords) !== JSON.stringify(orig.wordCloudEntries)
              ) {
                changed = true;
                return {
                  ...orig,
                  poll: nextPoll,
                  wordCloudEntries: nextWords,
                };
              }
              return orig;
            });
            if (changed) {
              commitDeckState({ ...deckStateRef.current, slides: merged });
            }
          }}
          onOpenPortalScene={onSwitchScene}
          onClose={() => setPresenterOpen(false)}
        />
      )}

      {/* SLASH QUICK-INSERT PALETTE */}
      {slashModalOpen && (
        <DeckSlashCommandModal
          onSelectCommand={handleSelectSlashCommand}
          onClose={() => setSlashModalOpen(false)}
        />
      )}

      {/* BRAND KIT & TEAM MASTERS */}
      {brandModalOpen && (
        <DeckBrandKitModal
          brandKit={deckState.brandKit}
          masters={masters}
          onUpdateBrandKit={(bk) => commitDeckState({ ...deckState, brandKit: bk })}
          onInsertMaster={(m) => {
            const { state: next, newSlideId } = insertMasterSlideIntoDeck(
              deckState,
              m,
              activeSlide?.id
            );
            commitDeckState(next);
            setActiveSlideId(newSlideId);
            setBrandModalOpen(false);
            showToast(`Inserted Team Master: ${m.name}`);
          }}
          onDeleteMaster={(id) => {
            setMasters(deleteTeamMasterSlide(id));
            showToast('Removed master slide');
          }}
          onClose={() => setBrandModalOpen(false)}
        />
      )}

      {/* READABILITY AUDIT MODAL */}
      {auditModalOpen && (
        <DeckReadabilityModal
          issues={readabilityIssues}
          onSelectSlide={(id) => {
            setActiveSlideId(id);
            commitDeckState({ ...deckState, mode: 'edit' });
          }}
          onClose={() => setAuditModalOpen(false)}
        />
      )}

      {/* INSERT LIVE CALQUE PORTAL MODAL */}
      <Dialog open={portalModalOpen} onOpenChange={setPortalModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="deck-portal-modal-title"
          data-testid="deck-portal-modal"
          className="max-w-lg rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <DialogTitle id="deck-portal-modal-title" className="text-[14px] font-semibold">
              Insert Live Calque Portal
            </DialogTitle>
            <button
              type="button"
              onClick={() => setPortalModalOpen(false)}
              aria-label="Close portal picker"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          </div>
          <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto velum-thin-scroll text-[13px]">
              {portalBoards.length === 0 ? (
                <EmptyState
                  compact
                  title="No workspace boards to embed yet"
                  description="Create a Trace, Huddle, Schema, Plan, Frame, Flow, or Atlas board first to embed a live interactive portal."
                  actionLabel="Back to Workspace"
                  onAction={() => {
                    setPortalModalOpen(false);
                    onBackToWorkspace();
                  }}
                />
              ) : (
                portalBoards.map((board) => {
                  const appName = SUB_APP_DEFINITIONS[resolveSceneSubApp(board)].name;
                  return (
                    <div
                      key={board.id}
                      className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          {appName} · {board.updatedAt}
                        </div>
                        <div className="font-semibold truncate">{board.title}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAttachPortal(board, false)}
                          className="calque-btn-secondary !h-7 !px-2.5 !text-[11.5px]"
                        >
                          Embed Here
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAttachPortal(board, true)}
                          className="calque-btn-primary !h-7 !px-2.5 !text-[11.5px]"
                        >
                          New Slide
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
        </DialogContent>
      </Dialog>

      {/* AI STORYTELLER MODAL */}
      <Dialog open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="deck-ai-title"
          data-testid="deck-ai-modal"
          className="max-w-lg rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CalqueAiOrb stirring={aiGenerating} size={22} />
              <DialogTitle id="deck-ai-title" className="text-[14px] font-semibold">
                AI Workspace Storyteller
              </DialogTitle>
            </div>
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              aria-label="Close AI storyteller"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          </div>
          <div className="p-5 space-y-4 text-[13px] max-h-[75vh] overflow-y-auto velum-thin-scroll">
              <label className="block space-y-1.5">
                <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Executive Brief / PRD / Meeting Notes
                </span>
                <textarea
                  rows={3}
                  data-testid="deck-ai-brief-input"
                  value={aiBrief}
                  onChange={(e) => setAiBrief(e.target.value)}
                  placeholder="Describe the narrative, target audience, KPIs, or paste your PRD summary…"
                  className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>

              {portalBoards.length > 0 && (
                <div className="space-y-1.5">
                  <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Include Live Workspace Boards ({aiSelectedBoardIds.length || `auto ${Math.min(8, portalBoards.length)}`})
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto velum-thin-scroll pr-1">
                    {portalBoards.map((b) => {
                      const active = aiSelectedBoardIds.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          data-testid={`deck-ai-board-${b.id}`}
                          onClick={() =>
                            setAiSelectedBoardIds((prev) =>
                              active ? prev.filter((id) => id !== b.id) : [...prev, b.id]
                            )
                          }
                          className={`h-7 px-2.5 rounded-[7px] border text-[11.5px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent font-semibold'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          {SUB_APP_DEFINITIONS[resolveSceneSubApp(b)].name}: {b.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {aiError && (
                <ErrorState
                  compact
                  title="AI Storyteller failed"
                  message={aiError}
                  onRetry={() => void handleRunGeminiStoryteller()}
                  retrying={aiGenerating}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="deck-ai-gemini-btn"
                  disabled={aiGenerating}
                  aria-busy={aiGenerating}
                  onClick={() => void handleRunGeminiStoryteller()}
                  className="calque-btn-primary !h-9 justify-center disabled:opacity-45"
                >
                  {aiGenerating ? (
                    <span className="inline-flex items-center gap-2">
                      Synthesizing <CalqueAiDots />
                    </span>
                  ) : (
                    'Generate with Gemini AI'
                  )}
                </button>
                <button
                  type="button"
                  data-testid="deck-ai-compile-btn"
                  onClick={handleQuickWorkspaceDeck}
                  className="calque-btn-secondary !h-9 justify-center"
                >
                  Instant Board Compile
                </button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      {/* EXPORT & IMPORT MODAL (.PPTX, .XLSX, HTML, PDF, GIF, WEBM, MARKDOWN) */}
      <DeckExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        fileTab={fileTab}
        onFileTabChange={setFileTab}
        sceneTitle={scene.title}
        deckState={deckState}
        exportState={exportState}
        exportPages={exportPages}
        importPages={importPages}
        exportScope={exportScope}
        exportRange={exportRange}
        importScope={importScope}
        importRange={importRange}
        onExportScope={setExportScope}
        onExportRange={setExportRange}
        onImportScope={setImportScope}
        onImportRange={setImportRange}
        canvasWidth={canvasW}
        canvasHeight={canvasH}
        activeFormatLabel={activeFormatLabel}
        allScenes={allScenes}
        transparentPng={transparentPng}
        onTransparentPngChange={setTransparentPng}
        exportBusyLabel={exportBusyLabel}
        exportIssue={exportIssue}
        onClearExportIssue={() => setExportIssue(null)}
        videoExportPct={videoExportPct}
        visualPdfPct={visualPdfPct}
        onExportImages={handleExportImages}
        onExportWebm={handleExportWebm}
        onExportVisualPdf={handleExportVisualPdf}
        onPrintPages={(pages) => {
          setPrintPages(pages);
          window.setTimeout(() => {
            window.print();
            setPrintPages(null);
          }, 120);
        }}
        pptx={pptx}
        replaceDeck={replaceDeck}
        onReplaceDeckChange={setReplaceDeck}
        onImportPptxFile={handleImportPptxFile}
        onApplyPptxImport={applyPptxImport}
        mdImportDraft={mdImportDraft}
        onMdImportDraftChange={setMdImportDraft}
        onImportMarkdown={handleImportMarkdown}
        onInsertXlsxElement={(el, label) => {
          handleInsertCanvasElement(el);
          showToast(label);
        }}
        onInsertDocxSlides={(newSlides, label) => {
          commitDeckState({
            ...deckStateRef.current,
            slides: [...deckStateRef.current.slides, ...newSlides],
          });
          if (newSlides[0]) setActiveSlideId(newSlides[0].id);
          showToast(label);
        }}
        onInsertSvgElements={(els, label) => {
          handleInsertMultipleElements(els, label);
        }}
        onNotify={showToast}
        onCloseFocusReturn={() => {
          (returnToShare.current ? shareTrigger : fileTrigger).current?.focus();
          returnToShare.current = false;
        }}
      />

      {/* INLINE SLIDE AUDIO DIALOG (Stays inside Edit mode) */}
      <Dialog open={audioModalOpen} onOpenChange={setAudioModalOpen}>
        <DialogContent size="md">
          <DialogTitle className="sr-only">Slide audio narration</DialogTitle>
          {activeSlide && (
            <div className="p-4">
              <DeckNarrationRecorder
                slide={activeSlide}
                isPlayingAll={isPlayingAll}
                onSaveNarration={(narration) => { commitDeckState(updateDeckSlide(deckState, activeSlide.id, { narration })); showToast('Saved slide narration'); }}
                onClearNarration={() => { commitDeckState(updateDeckSlide(deckState, activeSlide.id, { narration: null })); showToast('Removed audio'); }}
                onTogglePlayAll={() => setIsPlayingAll((v) => !v)}
                onNotify={showToast}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* FIND & REPLACE ACROSS ALL SLIDES */}
      <Dialog open={findModalOpen} onOpenChange={setFindModalOpen}>
        <DialogContent size="md" className="max-w-md rounded-[12px] p-0 oc-floating-paper">
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between">
            <DialogTitle className="text-[14px] font-semibold">Find &amp; replace</DialogTitle>
          </div>
          <div className="p-5 space-y-3 text-[13px]">
            <label className="block space-y-1">
              <span className="text-[12px] text-[var(--velum-ink-muted)]">Find text across all pages</span>
              <input
                type="text"
                autoFocus
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="Search phrase…"
                className="w-full h-9 px-3 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[13px] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] text-[var(--velum-ink-muted)]">Replace with</span>
              <input
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="Replacement text…"
                className="w-full h-9 px-3 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[13px] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFindModalOpen(false)} className="calque-btn-secondary !h-8 !px-3">Close</button>
              <button
                type="button"
                disabled={!findQuery.trim()}
                onClick={() => {
                  const res = findAndReplaceInDeck(deckState, findQuery, replaceQuery);
                  if (res.count === 0) {
                    showToast('No matching text found');
                  } else {
                    commitDeckState(res.state);
                    showToast(`Replaced ${res.count} occurrence${res.count === 1 ? '' : 's'}`);
                    setFindModalOpen(false);
                  }
                }}
                className="calque-btn-primary !h-8 !px-3.5 disabled:opacity-45"
              >
                Replace all
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* VERSION HISTORY SNAPSHOTS WITH MINI-SLIDE COVERS */}
      <DeckHistoryModal
        open={historyModalOpen}
        onOpenChange={setHistoryModalOpen}
        currentSlides={deckState.slides}
        localSnapshots={deckState.snapshots}
        serverRevisions={serverRevisions}
        revisionsLoading={revisionsLoading}
        revisionsError={revisionsError}
        allScenes={allScenes}
        canvasWidth={canvasW}
        canvasHeight={canvasH}
        onRetryLoad={() => void loadServerRevisions(scene.id)}
        onSaveSnapshot={handleSaveSnapshot}
        onRestoreSlides={(slides, label) => {
          commitDeckState({ ...deckState, slides });
          setActiveSlideId(slides[0]?.id || '');
          showToast(`Restored "${label}"`);
        }}
      />

      {/* PHASE A-D OVERLAYS: QUICK ACTIONS, CHART DATA, SHARE PERMISSIONS, COMMENTS, MAGIC STUDIO */}
      <DeckQuickActionsPopover
        open={quickActionsState.open}
        anchorPosition={quickActionsState.anchor}
        canvasPosition={quickActionsState.canvasPos}
        onSelectAction={handleQuickAction}
        onClose={() => setQuickActionsState((p) => ({ ...p, open: false }))}
      />

      {(() => {
        const chartEl = chartDataModalElId
          ? (activeSlide?.elements || []).find((el) => el.id === chartDataModalElId && el.kind === 'chart')
          : null;
        if (!chartEl?.chartData) return null;
        return (
          <DeckChartDataModal
            open={Boolean(chartEl)}
            onOpenChange={(open) => {
              if (!open) setChartDataModalElId(null);
            }}
            chartData={chartEl.chartData}
            allScenes={allScenes}
            onApply={(nextChartData) => {
              handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, chartEl.id, { chartData: nextChartData }));
              showToast('Updated chart data');
            }}
          />
        );
      })()}

      <DeckSharePermissionsModal
        open={shareModalOpen}
        onOpenChange={setShareModalOpen}
        sceneId={scene.id}
        deckTitle={scene.title}
        deckState={deckState}
        onOpenExportModal={() => {
          setFileTab('export');
          setExportModalOpen(true);
        }}
        onNotify={showToast}
      />

      <DeckCommentsDrawer
        open={commentsOpen}
        onClose={() => {
          setCommentsOpen(false);
          setCommentPinMode(false);
        }}
        slides={deckState.slides}
        activeSlideId={activeSlide?.id || ''}
        comments={deckState.comments || []}
        commentPinMode={commentPinMode}
        activeCommentId={activeCommentId}
        currentUserName="Designer"
        approval={deckState.approval}
        onTogglePinMode={() => setCommentPinMode((v) => !v)}
        onSelectComment={(cmt) => {
          setActiveCommentId(cmt.id);
          if (cmt.slideId && cmt.slideId !== activeSlide?.id) {
            setActiveSlideId(cmt.slideId);
          }
        }}
        onAddComment={handleAddComment}
        onReplyComment={handleReplyComment}
        onToggleResolve={handleToggleResolveComment}
        onDeleteComment={handleDeleteComment}
        onChangeApproval={handleChangeApproval}
      />

      {activeSlide && (
        <DeckMagicDesignModal
          open={magicModalOpen}
          onOpenChange={setMagicModalOpen}
          initialTab={magicModalTab}
          activeSlide={activeSlide}
          deckState={deckState}
          allScenes={allScenes}
          canvasWidth={canvasW}
          canvasHeight={canvasH}
          onApplySlideVariant={(nextSlide, label) => {
            commitDeckState(updateDeckSlide(deckStateRef.current, activeSlide.id, nextSlide));
            showToast(`Applied "${label}" redesign`);
          }}
          onApplyCriticFixes={(fixedElements) => {
            commitDeckState(updateDeckSlide(deckStateRef.current, activeSlide.id, { elements: fixedElements }));
            showToast('Applied Design Critic auto-fixes');
          }}
          onApplySwitchSlides={(nextSlides, target) => {
            const patch: Partial<DeckState> =
              target === 'reel-9x16'
                ? { slides: nextSlides, formatId: 'story-9-16', canvasWidth: 720, canvasHeight: 1280 }
                : { slides: nextSlides };
            commitDeckState({ ...deckStateRef.current, ...patch });
            if (nextSlides[0]) setActiveSlideId(nextSlides[0].id);
            showToast(target === 'reel-9x16' ? 'Converted deck to 9:16 Reel' : 'Applied translated deck');
          }}
          onNotify={showToast}
        />
      )}

      {/* KEYBOARD SHORTCUTS CHEAT-SHEET */}
      <Dialog open={shortcutsModalOpen} onOpenChange={setShortcutsModalOpen}>
        <DialogContent size="md" className="max-w-md rounded-[12px] p-0 oc-floating-paper">
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between">
            <DialogTitle className="text-[14px] font-semibold">Keyboard shortcuts</DialogTitle>
          </div>
          <div className="p-5 grid grid-cols-1 gap-2 text-[12.5px]">
            {[
              ['Quick actions menu', '/'],
              ['Insert Text / Rect / Circle / Line', 'T / R / C / L'],
              ['Open Layers panel', 'Alt+1 / Opt+1'],
              ['Select all on page', '⌘A / Ctrl+A'],
              ['Group / Ungroup', '⌘G / ⌘⇧G'],
              ['Cut / Copy / Paste / Duplicate', '⌘X / ⌘C / ⌘V / ⌘D'],
              ['Copy / Paste style', '⌘⇧C / ⌘⇧V'],
              ['Bold / Italic / Underline', '⌘B / ⌘I / ⌘U'],
              ['Bring forward / Send back', '⌘] / ⌘['],
              ['Bring to front / Send to back', '⌘⇧] / ⌘⇧['],
              ['Nudge (1px) / Big nudge (10px)', 'Arrows / Shift+Arrows'],
              ['Rulers & guides / Lock guides', '⇧R / Alt+⌘;'],
              ['Pan canvas / Zoom at cursor', 'Space+Drag / Ctrl+Wheel'],
              ['Undo / Redo', '⌘Z / ⌘⇧Z'],
              ['Free drag (ignore snap)', 'Hold Alt'],
              ['Present / Exit', '⌘P / Esc'],
            ].map(([label, key]) => (
              <div key={label} className="flex items-center justify-between gap-3 py-1 border-b border-[var(--velum-border)]/60 last:border-b-0">
                <span className="text-[var(--velum-ink-secondary)]">{label}</span>
                <kbd className="px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] font-mono text-[11px] text-[var(--velum-ink)] whitespace-nowrap">{key}</kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Canva-style Slide Grid Overview Dialog */}
      <Dialog open={gridOverviewOpen} onOpenChange={setGridOverviewOpen}>
        <DialogContent className="max-w-4xl max-h-[84vh] p-0 overflow-hidden bg-[var(--velum-surface)] border-[var(--velum-border-strong)]">
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
            <div>
              <DialogTitle className="text-[15px] font-semibold">All pages ({deckState.slides.length})</DialogTitle>
              <p className="text-[12px] text-[var(--velum-ink-muted)]">Click any page to jump straight to it.</p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                handleAddSlide('split');
                setGridOverviewOpen(false);
              }}
            >
              + Add page
            </Button>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 overflow-y-auto max-h-[68vh] velum-thin-scroll">
            {deckState.slides.map((sl, idx) => {
              const isCurr = sl.id === activeSlide?.id;
              return (
                <button
                  key={sl.id}
                  type="button"
                  onClick={() => {
                    setActiveSlideId(sl.id);
                    setIsMotionScrubbing(false);
                    setGridOverviewOpen(false);
                  }}
                  className={`group rounded-[10px] border p-1.5 text-left transition-all cursor-pointer ${
                    isCurr
                      ? 'border-[var(--velum-accent-brand)] ring-2 ring-[var(--velum-accent-brand-soft)] bg-[var(--velum-accent-brand-soft)]/25'
                      : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                  }`}
                >
                  <div className="rounded-[6px] overflow-hidden border border-[var(--velum-border)]/70">
                    <DeckScaledSlideThumb
                      slide={sl}
                      allScenes={allScenes}
                      canvasWidth={canvasW}
                      canvasHeight={canvasH}
                    />
                  </div>
                  <div className="mt-1.5 px-1 flex items-center justify-between gap-1 text-[11.5px]">
                    <span className="font-medium text-[var(--velum-ink)] truncate">
                      {idx + 1}. {sl.title || 'Untitled'}
                    </span>
                    <span className="tabular-nums text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                      {(sl.sceneDurationSec || 5).toFixed(0)}s
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* DEDICATED 16:9 MULTI-PAGE PRINT CONTAINER (@media print) */}
      <div data-testid="deck-print-container" className="deck-print-only">
        {(printPages ?? getPresentableSlides(deckState.slides)).map((slide, idx, arr) => (
            <div className="deck-print-page" key={`print_${slide.id}`}>
              {(slide.elements?.length || 0) > 0 ? (
                <DeckScaledSlideThumb slide={slide} allScenes={allScenes} canvasWidth={canvasW} canvasHeight={canvasH} />
              ) : (
                <DeckSlideStage
                  slide={slide}
                  slideNumber={idx + 1}
                  totalSlides={arr.length}
                  allScenes={allScenes}
                  brandKit={deckState.brandKit}
                  viewFormat="slides"
                />
              )}
            </div>
        ))}
      </div>
    </div>
  );
}
