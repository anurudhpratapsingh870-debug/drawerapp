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
  type DeckCanvasElement,
  type DeckShapeType,
  insertDeckObject,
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
  getDeckCanvasSize,
  groupElementsOnSlide,
  moveElementToLayerTarget,
  reorderElementZ,
  resizeDeckStateMagic,
  ungroupElementsOnSlide,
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
import { DeckCanvaToolbar } from './DeckCanvaToolbar';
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
import { DeckAssetsDrawer } from './DeckAssetsDrawer';
import { DeckDocToDeckModal } from './DeckDocToDeckModal';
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
  const [slideZoomPct, setSlideZoomPct] = useState(72);
  const [autoFitZoom, setAutoFitZoom] = useState(true);
  const stageScrollerRef = useRef<HTMLDivElement | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [activeDeckTool, setActiveDeckTool] = useState<'select' | 'text' | 'shape' | 'image' | 'chart' | 'table' | 'audio' | 'link'>('select');
  const [selectedElIds, setSelectedElIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [clipboardEl, setClipboardEl] = useState<DeckCanvasElement | null>(null);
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
  const [snapshotLabel, setSnapshotLabel] = useState('');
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
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches
  );
  const [focusEditing, setFocusEditing] = useState(false);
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
  const [assetsOpen, setAssetsOpen] = useState(false);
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
  const [undoStack, setUndoStack] = useState<Array<{ state: DeckState; title: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ state: DeckState; title: string }>>([]);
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
    } else if (scene.title !== titleDraft) {
      setTitleDraft(scene.title);
    }
  }, [scene, titleDraft]);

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

  const commitDeckState = useCallback(
    (nextState: DeckState, overrideTitle?: string, options?: { skipHistory?: boolean }) => {
      const latestScene = sceneRef.current;
      const nextTitle = overrideTitle !== undefined ? overrideTitle : latestScene.title;
      if (!options?.skipHistory) {
        const checkpoint = { state: deckStateRef.current, title: latestScene.title };
        setUndoStack((prev) => [...prev.slice(-39), checkpoint]);
        setRedoStack([]);
      }
      deckStateRef.current = nextState;
      setDeckState(nextState);
      const previewElements = syncDeckToPreviewElements(nextTitle, nextState);
      try {
        window.localStorage.setItem(
          `calque_deck_draft_${latestScene.id}`,
          JSON.stringify({ savedAt: Date.now(), state: { ...nextState, snapshots: [] } })
        );
      } catch {
        // ignore quota errors
      }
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

  const rememberCanvasEdit = useCallback(() => {
    const checkpoint = { state: deckStateRef.current, title: sceneRef.current.title };
    setUndoStack(prev => [...prev.slice(-39), checkpoint]);
    setRedoStack([]);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    const current = { state: deckStateRef.current, title: sceneRef.current.title };
    setRedoStack(r => [...r.slice(-39), current]);
    commitDeckState(prev.state, prev.title, { skipHistory: true });
    setTitleDraft(prev.title);
    if (!prev.state.slides.some((sl) => sl.id === activeSlideId)) {
      setActiveSlideId(prev.state.slides[0]?.id || '');
    }
    showToast('Undid last change');
  }, [activeSlideId, commitDeckState, showToast, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    const current = { state: deckStateRef.current, title: sceneRef.current.title };
    setUndoStack(s => [...s.slice(-39), current]);
    commitDeckState(next.state, next.title, { skipHistory: true });
    setTitleDraft(next.title);
    if (!next.state.slides.some((sl) => sl.id === activeSlideId)) {
      setActiveSlideId(next.state.slides[0]?.id || '');
    }
    showToast('Redid change');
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

  const handleSaveSnapshot = useCallback(() => {
    const label = snapshotLabel.trim() || `Snapshot ${(deckStateRef.current.snapshots?.length || 0) + 1}`;
    const snap = {
      id: `snap_${Date.now().toString(36)}`,
      label,
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      slides: structuredClone(deckStateRef.current.slides),
    };
    const nextSnaps = [snap, ...(deckStateRef.current.snapshots || [])].slice(0, 12);
    commitDeckState({ ...deckStateRef.current, snapshots: nextSnaps }, undefined, { skipHistory: true });
    setSnapshotLabel('');
    showToast(`Saved "${label}"`);
  }, [commitDeckState, showToast, snapshotLabel]);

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (deckStateRef.current.mode !== 'edit' || e.defaultPrevented || presenterOpen) return;
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)) return;
      if (tgt?.closest('[role="dialog"], [role="menu"], [role="listbox"], [role="tablist"], [role="slider"]')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod && !e.altKey && !e.repeat && e.key.toLowerCase() === 't') {
        e.preventDefault();
        const { width, height } = getDeckCanvasSize(deckStateRef.current);
        const boxWidth = Math.min(520, width * 0.8);
        handleInsertCanvasElement(createDeckCanvasElement('text', {
          x: (width - boxWidth) / 2, y: (height - 100) / 2, width: boxWidth,
        }), true);
        return;
      }
      if (!mod && !e.altKey && e.key.toLowerCase() === 'v') {
        setActiveDeckTool('select');
        return;
      }
      if (e.key === 'Escape') { setSelectedElIds([]); setEditingTextId(null); return; }
      if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); setFindModalOpen(true); return; }
      if (!mod && e.key === '?') { e.preventDefault(); setShortcutsModalOpen(true); return; }
      if (e.shiftKey && !mod && e.key.toLowerCase() === 'r') { e.preventDefault(); setShowGuides((v) => !v); showToast('Toggled rulers & guides'); return; }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const allIds = (deckStateRef.current.slides.find((s) => s.id === activeSlideId)?.elements || []).filter((x) => !x.hidden).map((x) => x.id);
        setSelectedElIds(allIds);
        return;
      }
      if (mod && e.key.toLowerCase() === 'g' && selectedElIds.length > 0) {
        e.preventDefault();
        if (e.shiftKey) {
          handleUpdateSlideByFn((sl) => ungroupElementsOnSlide(sl, selectedElIds));
          showToast('Ungrouped elements');
        } else if (selectedElIds.length >= 2) {
          handleUpdateSlideByFn((sl) => groupElementsOnSlide(sl, selectedElIds).slide);
          showToast('Grouped elements');
        }
        return;
      }
      if (mod && e.key === ']' && selectedElement) { e.preventDefault(); handleUpdateSlideByFn((sl) => reorderElementZ(sl, selectedElement.id, e.shiftKey ? 'front' : 'forward')); return; }
      if (mod && e.key === '[' && selectedElement) { e.preventDefault(); handleUpdateSlideByFn((sl) => reorderElementZ(sl, selectedElement.id, e.shiftKey ? 'back' : 'backward')); return; }
      if (mod && selectedElement?.kind === 'text' && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        const k = e.key.toLowerCase();
        if (k === 'b') handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, selectedElement.id, { fontWeight: (selectedElement.fontWeight || 400) >= 600 ? 400 : 700 }));
        if (k === 'i') handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, selectedElement.id, { italic: !selectedElement.italic }));
        if (k === 'u') handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, selectedElement.id, { underline: !selectedElement.underline }));
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'c' && selectedElement) { e.preventDefault(); handleCopyStyle(selectedElement); return; }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'v' && selectedElement && copiedStyle) { e.preventDefault(); handlePasteStyle(selectedElement.id); return; }
      if (mod && e.key.toLowerCase() === 'c' && selectedElement) { setClipboardEl(structuredClone(selectedElement)); showToast('Copied element'); return; }
      if (mod && e.key.toLowerCase() === 'v' && clipboardEl) { e.preventDefault(); handleInsertCanvasElement(createDeckCanvasElement(clipboardEl.kind, { ...structuredClone(clipboardEl), id: undefined, x: clipboardEl.x + 28, y: clipboardEl.y + 28 })); return; }
      if (mod && e.key.toLowerCase() === 'd' && selectedElIds.length > 0) { e.preventDefault(); let ids: string[] = []; handleUpdateSlideByFn((sl) => { const r = duplicateElementsOnSlide(sl, selectedElIds); ids = r.newIds; return r.slide; }); if (ids.length) setSelectedElIds(ids); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElIds.length > 0) { e.preventDefault(); handleUpdateSlideByFn((sl) => deleteElementsFromSlide(sl, selectedElIds)); setSelectedElIds([]); showToast('Removed element'); return; }
      if (selectedElIds.length && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        handleUpdateSlideByFn(slide => ({
          ...slide,
          elements: slide.elements?.map(el => selectedElIds.includes(el.id) && !el.locked
            ? { ...el, x: el.x + dx, y: el.y + dy }
            : el),
        }), e.repeat);
      }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [presenterOpen, activeSlideId, clipboardEl, copiedStyle, handleCopyStyle, handleInsertCanvasElement, handlePasteStyle, handleUpdateSlideByFn, selectedElIds, selectedElement, showToast]);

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

  // Keyboard shortcuts (1-4 switch mode, / quick-insert, Escape closes modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (presenterOpen || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const editing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (addSlideMenuOpen) setAddSlideMenuOpen(false);
        else if (slashModalOpen) setSlashModalOpen(false);
        else if (brandModalOpen) setBrandModalOpen(false);
        else if (auditModalOpen) setAuditModalOpen(false);
        else if (portalModalOpen) setPortalModalOpen(false);
        else if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (boardMenuOpen) setBoardMenuOpen(false);
        else if (moreMenuOpen) setMoreMenuOpen(false);
        else if (showAssistant && aiCommandInputRef.current === document.activeElement) {
          setShowAssistant(false);
          assistantTriggerRef.current?.focus();
        } else if (inspectorOpen && inspectorTriggerRef.current?.offsetWidth) {
          setInspectorOpen(false);
          inspectorTriggerRef.current.focus();
        } else if (focusEditing && focusTriggerRef.current?.offsetWidth) {
          setFocusEditing(false);
          focusTriggerRef.current.focus();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        openAssistant();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && !editing && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !editing && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !editing && e.key.toLowerCase() === 'd' && activeSlideId) {
        e.preventDefault();
        handleDuplicateSlide(activeSlideId);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPresenterOpen(true);
        return;
      }

      if (editing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        setSlashModalOpen(true);
        return;
      }
      if (
        (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') &&
        (deckState.mode === 'edit' || deckState.mode === 'notes' || deckState.mode === 'grid') &&
        !slashModalOpen &&
        !brandModalOpen &&
        !auditModalOpen &&
        !portalModalOpen &&
        !aiModalOpen &&
        !exportModalOpen &&
        !target?.closest('[role="tablist"], [role="menu"], [role="listbox"], [data-testid="deck-inspector-panel"]')
      ) {
        e.preventDefault();
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = Math.max(0, Math.min(deckState.slides.length - 1, activeSlideIndex + delta));
        if (deckState.slides[nextIdx]) {
          setActiveSlideId(deckState.slides[nextIdx].id);
        }
        return;
      }
      const byKey: Record<string, DeckStudioMode> = {
        '1': 'edit',
        '2': 'grid',
        '3': 'notes',
        '4': 'analytics',
      };
      if (byKey[e.key]) {
        e.preventDefault();
        commitDeckState({ ...deckState, mode: byKey[e.key] });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSlideIndex,
    addSlideMenuOpen,
    focusEditing,
    inspectorOpen,
    moreMenuOpen,
    showAssistant,
    aiModalOpen,
    auditModalOpen,
    boardMenuOpen,
    brandModalOpen,
    commitDeckState,
    deckState,
    exportModalOpen,
    handleRedo,
    handleUndo,
    activeSlideId,
    portalModalOpen,
    presenterOpen,
    slashModalOpen,
  ]);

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
            />
  );

  const notesWordCount = activeSlide?.speakerNotes.trim()
    ? activeSlide.speakerNotes.trim().split(/\s+/).length
    : 0;
  const estSeconds = Math.max(15, Math.round((notesWordCount / 130) * 60));

  const applyWorkspaceMode = useCallback(
    (nextMode: DeckWorkspaceMode) => {
      setOutlineOpen(false);
      if (nextMode === 'focus') setAssetsOpen(false);
      if (nextMode === 'design') {
        setFocusEditing(false);
        setTimelineOpen(false);
        setIsMotionPlaying(false);
        setIsMotionScrubbing(false);
        commitDeckState({ ...deckStateRef.current, mode: 'edit' }, undefined, { skipHistory: true });
      } else if (nextMode === 'motion') {
        setFocusEditing(false);
        setTimelineOpen(true);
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
            <div className="hidden lg:inline-flex items-center gap-0.5">
              <button
                type="button"
                data-testid="deck-undo-btn"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo (⌘Z)"
                aria-label="Undo"
                className="calque-icon-btn disabled:opacity-35"
              >
                <IconUndo size={13} />
              </button>
              <button
                type="button"
                data-testid="deck-redo-btn"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (⌘⇧Z)"
                aria-label="Redo"
                className="calque-icon-btn disabled:opacity-35"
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
                    setAssetsOpen((v) => !v);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  {assetsOpen ? 'Hide Creative Library' : 'Open Creative Library'}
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

            {!compactHeader && presentControl}
            <button
              type="button"
              ref={shareTrigger} data-testid="deck-share-btn"
              aria-label="Share deck"
              onClick={() => { returnToShare.current = true; setFileTab('export'); setExportModalOpen(true); }}
              className="calque-btn-primary !h-8 !px-3.5"
            >
              <span>Share</span>
            </button>

          </>
        }
      />

      {/* Internal Multiple Project Tabs */}
      {!focusEditing && (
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
            <aside className="deck-filmstrip" aria-label="Slides" data-compact={compactSlides}>
              <div className="deck-filmstrip-heading">
                <h2>Slides <span className="tabular-nums">{deckState.slides.length}</span></h2>
                <Button variant="ghost" size="icon" className="deck-density" aria-pressed={compactSlides}
                  aria-label="Compact thumbnails" title={compactSlides?'Enlarge thumbnails':'Compact thumbnails'} onClick={()=>setCompactSlides(!compactSlides)}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
                    {compactSlides?<rect x="1" y="3" width="14" height="10" rx="2"/>:<><rect x="2" y="1" width="12" height="6" rx="1"/><rect x="2" y="9" width="12" height="6" rx="1"/></>}
                  </svg>
                </Button>
                <Button variant="ghost" size="icon" data-testid="deck-add-slide-btn" aria-label="Add slide" title="Add slide" onClick={() => handleAddSlide('split')}>
                  <IconPlus size={16} />
                </Button>
              </div>

              <div
                ref={thumbListRef}
                data-testid="deck-thumb-rail-list"
                onKeyDown={(event) => {
                  if (event.altKey || event.ctrlKey || event.metaKey) return;
                  const item = (event.target as HTMLElement).closest<HTMLElement>('[data-deck-thumb-idx]');
                  if (!item) return;
                  const current = Number(item.dataset.deckThumbIdx);
                  const last = deckState.slides.length - 1;
                  const targets: Record<string, number> = {
                    ArrowLeft: current - 1,
                    ArrowUp: current - 1,
                    ArrowRight: current + 1,
                    ArrowDown: current + 1,
                    Home: 0,
                    End: last,
                  };
                  const target = targets[event.key];
                  if (target === undefined) return;
                  event.preventDefault();
                  const index = Math.min(last, Math.max(0, target));
                  handleSelectSlide(deckState.slides[index].id);
                  event.currentTarget.querySelector<HTMLElement>(`[data-deck-thumb-idx="${index}"]`)?.focus();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  const nextIdx = getInsertIndex(e);
                  dropInsertIdxRef.current = nextIdx;
                  if (dropInsertIdx !== nextIdx) {
                    setDropInsertIdx(nextIdx);
                  }
                }}
                onDragLeave={(e) => {
                  if (
                    thumbListRef.current &&
                    (!e.relatedTarget || !thumbListRef.current.contains(e.relatedTarget as Node))
                  ) {
                    dropInsertIdxRef.current = null;
                    setDropInsertIdx(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId =
                    dragSlideIdRef.current ||
                    dragSlideId ||
                    e.dataTransfer.getData('text/plain');
                  const srcIdx = deckState.slides.findIndex((s) => s.id === sourceId);
                  const rawTarget = dropInsertIdxRef.current ?? getInsertIndex(e);
                  if (sourceId && srcIdx !== -1) {
                    const finalIdx =
                      rawTarget > srcIdx
                        ? Math.min(deckState.slides.length - 1, rawTarget - 1)
                        : Math.max(0, rawTarget);
                    if (finalIdx !== srcIdx) {
                      commitDeckState(moveDeckSlideToIndex(deckState, sourceId, finalIdx));
                      showToast('Reordered slide');
                    }
                  }
                  dragSlideIdRef.current = null;
                  dropInsertIdxRef.current = null;
                  setDragSlideId(null);
                  setDropInsertIdx(null);
                }}
                className="deck-filmstrip-list velum-thin-scroll"
              >
                {deckState.slides.map((slide, idx) => {
                  const isSelected = slide.id === activeSlide?.id;
                  const isDragging = dragSlideId === slide.id;
                  const srcIdx = dragSlideId
                    ? deckState.slides.findIndex((s) => s.id === dragSlideId)
                    : -1;
                  const showBarBefore =
                    dragSlideId !== null &&
                    dropInsertIdx === idx &&
                    srcIdx !== idx &&
                    srcIdx !== idx - 1;
                  const prevSection = idx > 0 ? deckState.slides[idx - 1].sectionTitle : undefined;
                  const startsSection = Boolean(slide.sectionTitle && slide.sectionTitle !== prevSection);
                  const isSectionCollapsed = Boolean(slide.sectionTitle && collapsedSections[slide.sectionTitle]);
                  return (
                    <React.Fragment key={slide.id}>
                      {startsSection && slide.sectionTitle && (
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedSections((prev) => ({
                              ...prev,
                              [slide.sectionTitle!]: !prev[slide.sectionTitle!],
                            }))
                          }
                          className="w-full px-1.5 py-1 mt-1 first:mt-0 rounded-[5px] text-left flex items-center justify-between gap-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                        >
                          <span className="truncate">{slide.sectionTitle}</span>
                          <span className="shrink-0">{isSectionCollapsed ? '▸' : '▾'}</span>
                        </button>
                      )}
                      {showBarBefore && (
                        <div
                          data-testid="deck-thumb-drop-indicator"
                          className="deck-filmstrip-drop"
                        />
                      )}
                      {!isSectionCollapsed && (
                      <div className="group/thumb relative">
                        <button
                          type="button"
                          draggable
                          data-deck-thumb-idx={idx}
                          onDragStart={(e) => {
                            dragSlideIdRef.current = slide.id;
                            setDragSlideId(slide.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', slide.id);
                          }}
                          onDragEnd={() => {
                            dragSlideIdRef.current = null;
                            dropInsertIdxRef.current = null;
                            setDragSlideId(null);
                            setDropInsertIdx(null);
                          }}
                          data-testid={`deck-thumb-${slide.id}`}
                          onClick={() => handleSelectSlide(slide.id)}
                          aria-label={`Slide ${idx + 1}: ${slide.title || 'Untitled slide'}${slide.hidden ? ', hidden' : ''}`}
                          aria-current={isSelected}
                          data-dragging={isDragging}
                          data-slide-hidden={Boolean(slide.hidden)}
                          className="deck-filmstrip-slide w-full"
                        >
                          <span className="deck-filmstrip-number" aria-hidden="true">{idx + 1}</span>
                          <DeckScaledSlideThumb slide={slide} allScenes={allScenes} canvasWidth={canvasW} canvasHeight={canvasH} />
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Page ${idx + 1} options`}
                              onClick={(e) => e.stopPropagation()}
                              className="opacity-0 group-hover/thumb:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 absolute top-1.5 right-1.5 h-6 w-6 rounded-[6px] bg-[var(--velum-surface)]/95 border border-[var(--velum-border-strong)] shadow-xs flex items-center justify-center text-[var(--velum-ink)] cursor-pointer transition-opacity"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-44">
                            <DropdownMenuItem onSelect={() => { setActiveSlideId(slide.id); handleAddSlide('split'); }}>
                              <IconPlus size={13} />
                              <span>Add page after</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => handleDuplicateSlide(slide.id)}>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Duplicate page</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => commitDeckState(toggleSlideHidden(deckState, slide.id))}>
                              {slide.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              <span>{slide.hidden ? 'Show page' : 'Hide page'}</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={deckState.slides.length <= 1}
                              variant="destructive"
                              onSelect={() => handleDeleteSlide(slide.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete page</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      )}
                    </React.Fragment>
                  );
                })}
                {dragSlideId !== null &&
                  dropInsertIdx === deckState.slides.length &&
                  deckState.slides.findIndex((s) => s.id === dragSlideId) !==
                    deckState.slides.length - 1 && (
                    <div
                      data-testid="deck-thumb-drop-indicator"
                      className="deck-filmstrip-drop"
                    />
                  )}
                <button
                  type="button"
                  data-testid="deck-filmstrip-add-page-btn"
                  onClick={() => handleAddSlide('split')}
                  className="hidden md:flex items-center justify-center gap-1.5 h-9 mt-1 ml-5 rounded-[7px] border border-dashed border-[var(--velum-border-strong)] text-[12px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add page</span>
                </button>
              </div>
            </aside>
            {!focusEditing && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize slides panel"
                onPointerDown={(e) => startPanelResize('left', e)}
                className="hidden lg:block w-[4px] -mx-[2px] z-20 cursor-col-resize hover:bg-[var(--velum-accent-brand)]/40 active:bg-[var(--velum-accent-brand)]/60 transition-colors shrink-0"
              />
            )}
            {activeSlide && deckState.mode === 'edit' && !focusEditing && (
              <DeckAssetsDrawer
                open={assetsOpen}
                deckState={deckState}
                activeSlide={activeSlide}
                selectedElements={(activeSlide.elements || []).filter((e) => selectedElIds.includes(e.id))}
                canvasWidth={canvasW}
                canvasHeight={canvasH}
                onClose={() => setAssetsOpen(false)}
                onInsertElements={(els, label) => {
                  handleUpdateSlideByFn((sl) => ({ ...sl, elements: [...(sl.elements || []), ...els] }));
                  setSelectedElIds(els.map((e) => e.id));
                  showToast(label);
                }}
                onInsertChart={(chartType) => {
                  const base = createDeckCanvasElement('chart', {
                    x: Math.round(canvasW * 0.14),
                    y: Math.round(canvasH * 0.2),
                    width: Math.min(820, Math.round(canvasW * 0.72)),
                    height: Math.min(400, Math.round(canvasH * 0.56)),
                  });
                  if (base.chartData) base.chartData.chartType = chartType;
                  handleInsertCanvasElement(base);
                  showToast(`Added ${chartType.replace('_', ' ')} chart`);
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
                onNotify={showToast}
              />
            )}

            {!activeSlide && (
              <EmptyState title="No slides yet" description="Add a slide to start your presentation." actionLabel="Add slide" onAction={() => handleAddSlide('title')} />
            )}
            {activeSlide && (
              <section className="deck-editor" aria-label="Selected slide">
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
                  canvasWidth={canvasW}
                  canvasHeight={canvasH}
                  formatId={deckState.formatId}
                  activeFormatLabel={activeFormatLabel}
                  hasCopiedStyle={Boolean(copiedStyle)}
                  documentColors={documentColors}
                  onUpdateSlide={(patch) => commitDeckState(updateDeckSlide(deckState, activeSlide.id, patch))}
                  onUpdateElement={(id, patch) => handleUpdateSlideByFn((sl) => updateElementOnSlide(sl, id, patch), true)}
                  onSwitchLayout={(layout) => {
                    if ((activeSlide.elements?.length || 0) > 0 && !window.confirm('Replace custom canvas elements on this page with the new layout template? (You can Undo with ⌘Z)')) return;
                    commitDeckState(updateDeckSlide(deckState, activeSlide.id, { layout, elements: undefined }));
                    showToast('Switched slide layout (⌘Z to undo)');
                  }}
                  onMagicResize={handleMagicResize}
                  onMagicAnimate={handleMagicAnimate}
                  onAddPage={() => handleAddSlide('split')}
                  onOpenInspectorTab={(t) => {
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
                />
              )}

              {/* Centered floating top toolbar — real direct-manipulation tools */}
              {deckState.mode === 'edit' && (
                <div className="deck-floating-toolbar-wrap">
                  <input ref={canvasImageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleUploadCanvasImage(f, 640, 360); }} />
                  <div className="deck-floating-toolbar" role="toolbar" aria-label="Slide tools">
                    <button type="button" aria-pressed={activeDeckTool === 'select'} onClick={() => setActiveDeckTool('select')} title="Select (V)" aria-label="Select"><MousePointer2 size={18} strokeWidth={1.75} aria-hidden="true" /><span>Select</span></button>
                    <DropdownMenu open={textMenuOpen} onOpenChange={setTextMenuOpen}>
                      <DropdownMenuTrigger asChild><button type="button" data-testid="deck-tool-text" title="Add text (T)" aria-label="Add text"><Type size={18} strokeWidth={1.75} aria-hidden="true" /><span>Text</span></button></DropdownMenuTrigger>
                      <DropdownMenuContent align="center" className="w-60 p-1.5 space-y-0.5">
                        <DropdownMenuLabel className="px-2 pt-1 pb-1 normal-case font-semibold text-[12px] text-[var(--velum-ink)]">Text presets</DropdownMenuLabel>
                        {DECK_TEXT_PRESETS.map((preset) => (
                          <DropdownMenuItem
                            key={preset.id}
                            onSelect={() => {
                              setTextMenuOpen(false);
                              handleInsertCanvasElement(createDeckCanvasElement('text', {
                                ...preset.element,
                                x: Math.round((canvasW - (preset.element.width || 500)) / 2),
                                y: Math.round(canvasH * 0.34),
                              }), true);
                            }}
                            className="py-2 px-2.5"
                          >
                            <span
                              style={{
                                fontFamily: preset.element.fontFamily === 'Instrument Serif' ? "'Instrument Serif', Georgia, serif" : "'DM Sans', sans-serif",
                                fontWeight: preset.element.fontWeight || 400,
                                fontStyle: preset.element.italic ? 'italic' : 'normal',
                                fontSize: preset.id === 'display' ? '18px' : preset.id === 'heading' ? '15px' : preset.id === 'kicker' ? '11px' : '13px',
                                letterSpacing: preset.id === 'kicker' ? '0.06em' : undefined,
                              }}
                            >
                              {preset.label}
                            </span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <DropdownMenu open={shapeMenuOpen} onOpenChange={setShapeMenuOpen}>
                      <DropdownMenuTrigger asChild><button type="button" data-testid="deck-tool-shape" title="Insert shapes" aria-label="Insert shapes"><Shapes size={18} strokeWidth={1.75} aria-hidden="true" /><span>Shapes</span></button></DropdownMenuTrigger>
                      <DropdownMenuContent align="center" className="w-64 p-2">
                        <DropdownMenuLabel className="px-1.5 pt-0.5 pb-1.5 normal-case font-semibold text-[12px] text-[var(--velum-ink)]">Shapes &amp; Frames</DropdownMenuLabel>
                        <div className="grid grid-cols-4 gap-1">
                          {SHAPE_GALLERY.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              title={item.label}
                              aria-label={`Insert ${item.label}`}
                              onClick={() => {
                                setShapeMenuOpen(false);
                                const st = item.id;
                                const isLine = st === 'line' || st === 'arrow' || st === 'divider';
                                const isSq = st === 'circle' || st === 'diamond' || st === 'star' || st === 'badge';
                                handleInsertCanvasElement(createDeckCanvasElement('shape', {
                                  shapeType: st,
                                  x: Math.round(canvasW * 0.36),
                                  y: Math.round(canvasH * 0.32),
                                  width: isLine ? Math.min(360, canvasW * 0.5) : isSq ? 180 : 240,
                                  height: isLine ? 32 : isSq ? 180 : st === 'arch' ? 240 : 140,
                                  strokeWidth: isLine ? (st === 'divider' ? 2 : 4) : 0,
                                  borderRadius: st === 'rect' ? 0 : st === 'pill' ? 999 : 16,
                                }));
                              }}
                              className="h-14 rounded-[8px] flex flex-col items-center justify-center gap-1 text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                            >
                              {item.icon}
                              <span className="text-[10px] leading-none truncate max-w-full px-0.5">{item.label}</span>
                            </button>
                          ))}
                        </div>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <DropdownMenu open={imageMenuOpen} onOpenChange={setImageMenuOpen}>
                      <DropdownMenuTrigger asChild><button type="button" data-testid="deck-tool-image" title="Insert image" aria-label="Insert image"><ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" /><span>Image</span></button></DropdownMenuTrigger>
                      <DropdownMenuContent align="center" className="w-56">
                        <DropdownMenuItem onSelect={() => { setImageMenuOpen(false); canvasImageInputRef.current?.click(); }}>Upload image…</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => { setImageMenuOpen(false); handleInsertCanvasElement(createDeckCanvasElement('video', { x: Math.round(canvasW * 0.2), y: Math.round(canvasH * 0.22), width: Math.min(640, Math.round(canvasW * 0.6)), height: Math.min(360, Math.round(canvasH * 0.5)) })); showToast('Added video clip frame'); }}>Insert video clip…</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="normal-case font-medium">Starter studies</DropdownMenuLabel>
                        {DECK_STARTER_MEDIA.map((m) => (
                          <DropdownMenuItem key={m.id} onSelect={() => { setImageMenuOpen(false); handleInsertCanvasElement(createDeckCanvasElement('image', { src: m.src, alt: m.label, x: Math.round(canvasW * 0.48), y: Math.round(canvasH * 0.16), width: Math.min(480, Math.round(canvasW * 0.42)), height: Math.min(480, Math.round(canvasH * 0.64)), objectFit: 'contain' })); showToast('Added ' + m.label); }}>
                            <span className="inline-flex items-center gap-2"><img src={m.src} alt="" className="w-6 h-6 rounded-[4px] object-contain" style={{ backgroundColor: m.bg }} /><span>{m.label}</span></span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <DropdownMenu open={iconMenuOpen} onOpenChange={setIconMenuOpen}>
                      <DropdownMenuTrigger asChild><button type="button" data-testid="deck-tool-icons" title="Insert vector icons" aria-label="Insert vector icons"><Blocks size={18} strokeWidth={1.75} aria-hidden="true" /><span>Icons</span></button></DropdownMenuTrigger>
                      <DropdownMenuContent align="center" className="w-64 p-2">
                        <DropdownMenuLabel className="px-1.5 pt-0.5 pb-1.5 normal-case font-semibold text-[12px] text-[var(--velum-ink)]">Vector icons</DropdownMenuLabel>
                        <div className="grid grid-cols-6 gap-1 max-h-56 overflow-y-auto velum-thin-scroll">
                          {DECK_VECTOR_ICONS.map((def) => {
                            const IconComp = def.Component;
                            return (
                              <button
                                key={def.id}
                                type="button"
                                title={def.label}
                                aria-label={`Insert ${def.label} icon`}
                                onClick={() => {
                                  setIconMenuOpen(false);
                                  handleInsertCanvasElement(createDeckCanvasElement('icon', {
                                    iconName: def.id,
                                    name: def.label,
                                    x: Math.round(canvasW / 2 - 52),
                                    y: Math.round(canvasH / 2 - 52),
                                  }));
                                  showToast(`Added ${def.label} icon`);
                                }}
                                className="h-9 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                              >
                                <IconComp size={16} strokeWidth={1.75} />
                              </button>
                            );
                          })}
                        </div>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <button type="button" data-testid="deck-tool-qr" onClick={() => { handleInsertCanvasElement(createDeckCanvasElement('qr', { x: Math.round(canvasW * 0.72), y: Math.round(canvasH * 0.62) })); showToast('Added editable QR code'); }} title="Insert QR code" aria-label="Insert QR code"><QrCode size={18} strokeWidth={1.75} aria-hidden="true" /><span>QR code</span></button>
                    <button type="button" data-testid="deck-tool-chart" onClick={() => { handleInsertCanvasElement(createDeckCanvasElement('chart')); showToast('Added editable chart'); }} title="Insert chart on slide" aria-label="Insert chart"><BarChart3 size={18} strokeWidth={1.75} aria-hidden="true" /><span>Chart</span></button>
                    <button type="button" data-testid="deck-tool-table" onClick={() => { handleInsertCanvasElement(createDeckCanvasElement('table')); showToast('Added editable table'); }} title="Insert table on slide" aria-label="Insert table"><Table2 size={18} strokeWidth={1.75} aria-hidden="true" /><span>Table</span></button>
                    <button type="button" data-testid="deck-tool-audio" onClick={() => setAudioModalOpen(true)} title="Attach slide audio" aria-label="Attach slide audio"><Mic size={18} strokeWidth={1.75} aria-hidden="true" /><span>Audio</span></button>
                    <button type="button" data-testid="deck-tool-link" onClick={() => { if (selectedElement) { setInspectorOpen(true); showToast('Use Link in the right inspector'); } else { handleInsertCanvasElement(createDeckCanvasElement('link')); showToast('Added clickable link button'); } }} title="Add link or slide jump" aria-label="Add link"><Link2 size={18} strokeWidth={1.75} aria-hidden="true" /><span>Link</span></button>
                    <button type="button" data-testid="deck-tool-library" aria-pressed={assetsOpen} onClick={() => setAssetsOpen((v) => !v)} title="Templates, diagrams, charts, blocks & brand kits" aria-label="Creative library" className={assetsOpen ? 'is-active' : ''}><Blocks size={18} strokeWidth={1.75} aria-hidden="true" /><span>Library</span></button>
                  </div>
                </div>
              )}

              <div ref={stageScrollerRef} className="deck-stage-scroller velum-thin-scroll" data-format={deckState.viewFormat}>
                {/* Format Toggle + Quick Magic Resize Switcher */}
                <div className="deck-stage-toolbar">
                  <div className="flex items-center gap-2 text-[11px] min-w-0">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-[6px] font-medium capitalize shrink-0"
                      style={
                        activeSlide.status === 'approved'
                          ? { backgroundColor: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }
                          : activeSlide.status === 'review'
                            ? { backgroundColor: 'var(--studio-trace-soft)', color: 'var(--studio-trace)' }
                            : { backgroundColor: 'var(--velum-surface-muted)', color: 'var(--velum-ink-secondary)' }
                      }
                    >
                      {activeSlide.status || 'draft'}
                    </span>
                    {(activeSlide.owner || deckState.brandKit.locked) && (
                      <span className="deck-stage-owner">
                        {[activeSlide.owner, deckState.brandKit.locked && 'Brand locked'].filter(Boolean).join(' · ')}
                      </span>
                    )}
                    <span
                      data-testid="deck-speaking-budget"
                      className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-surface)] border border-[var(--velum-border)] tabular-nums text-[var(--velum-ink-secondary)] shrink-0"
                    >
                      Est. {speakingBudget.formattedTotal}
                    </span>
                    {(activeSlide.poll || (activeSlide.wordCloudEntries && activeSlide.wordCloudEntries.length > 0)) && (
                      <button
                        type="button"
                        data-testid="deck-reset-poll-btn"
                        onClick={() => {
                          commitDeckState(resetDeckSlidePollVotes(deckState, activeSlide.id));
                          showToast('Reset live poll & word cloud responses');
                        }}
                        className="ml-1 underline hover:text-[var(--velum-ink)] cursor-pointer normal-case"
                      >
                        Reset responses
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          data-testid="deck-stage-format-btn"
                          className="lg:!hidden h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--velum-ink)] tabular-nums cursor-pointer transition-colors"
                        >
                          <span>{activeFormatLabel}</span>
                          <span className="text-[var(--velum-ink-muted)] hidden sm:inline">{canvasW}×{canvasH}</span>
                          <ChevronDown className="w-3 h-3 text-[var(--velum-ink-muted)]" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-64">
                        <DropdownMenuLabel className="normal-case font-semibold">Magic Resize</DropdownMenuLabel>
                        {DECK_FORMAT_PRESETS.map((p) => (
                          <DropdownMenuItem
                            key={p.id}
                            onSelect={() => handleMagicResize(p.width, p.height, p.id)}
                            className="justify-between"
                          >
                            <span className="truncate">{p.label}</span>
                            <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">{p.width}×{p.height}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <StudioSegmentedControl
                      ariaLabel="Slide View Format"
                      size="sm"
                      value={deckState.viewFormat}
                      onChange={(fmt) => commitDeckState({ ...deckState, viewFormat: fmt })}
                      options={[
                        { id: 'slides', label: 'Canvas', testId: 'deck-format-slides' },
                        { id: 'fluid', label: 'Fluid', testId: 'deck-format-fluid' },
                      ]}
                    />
                  </div>
                </div>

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

                  {/* Unified Canva-grade Bottom Command Bar */}
                  <div className="deck-bottom-bar" role="toolbar" aria-label="Canvas footer controls">
                    {/* Left: Notes, Guides, Timeline */}
                    <div className="deck-bottom-bar-group min-w-0">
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
                        className={`h-7 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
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
                    if ((activeSlide.elements?.length || 0) > 0 && !window.confirm('Replace custom canvas elements on this page with the new layout template? (You can Undo with ⌘Z)')) return;
                    commitDeckState(updateDeckSlide(deckState, activeSlide.id, { layout, elements: undefined }));
                    showToast('Switched slide layout (⌘Z to undo)');
                  }}
                  onOpenAudioRecorder={() => setAudioModalOpen(true)}
                  onCloseMobile={() => { setInspectorOpen(false); inspectorTriggerRef.current?.focus(); }}
                  onNotify={showToast}
                />
              </div>
            )}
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

      {/* EXPORT & IMPORT MODAL (.PPTX, HTML, PDF, MARKDOWN) */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="deck-export-title"
          data-testid="deck-export-modal"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (returnToShare.current ? shareTrigger : fileTrigger).current?.focus();
            returnToShare.current = false;
          }}
          className="max-w-lg rounded-[10px] p-0 max-h-[85vh] oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <DialogTitle id="deck-export-title" className="text-[14px] font-semibold">
              Presentation files
            </DialogTitle>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              aria-label="Close presentation files"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          </div>

          <div className="shrink-0 px-5 pt-4">
            <StudioSegmentedControl ariaLabel="File action" value={fileTab} onChange={setFileTab}
              options={[{ id: 'import', label: 'Import' }, { id: 'export', label: 'Export' }]} />
          </div>
          <div key={fileTab} className="p-5 space-y-2 text-[13px] overflow-y-auto velum-thin-scroll">
            {fileTab === 'export' ? <>
              <DeckPagePicker action="Export" scope={exportScope} range={exportRange} total={deckState.slides.length}
                count={exportPages.slides.length} error={exportPages.error}
                onScope={scope => { setExportScope(scope); setExportIssue(null); }}
                onRange={range => { setExportRange(range); setExportIssue(null); }} />
              {exportScope === 'all' && deckState.slides.some(sl => sl.hidden) && <p>All skips hidden pages. Choose a range to include them.</p>}
              {exportIssue && <ErrorState compact title="Download failed" message={exportIssue.message} onRetry={exportIssue.retry} />}
              {exportBusyLabel && <p role="status" className="tabular-nums">{exportBusyLabel}</p>}
              <fieldset className="min-w-0 space-y-2 disabled:opacity-60" disabled={Boolean(exportPages.error) || exporting} aria-busy={exporting}>
              <div className="pb-2.5 mb-1 border-b border-[var(--velum-border)] space-y-2">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] tabular-nums">
                  <span>{exportPages.slides.length > 1 ? "Images (ZIP) and video" : "Images and video"}</span>
                  <span>{canvasW}×{canvasH}</span>
                </div>
                <label className="inline-flex items-center gap-2 text-[12px] text-[var(--velum-ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparentPng}
                    onChange={(e) => setTransparentPng(e.target.checked)}
                    className="accent-[var(--velum-accent-brand)]"
                  />
                  <span>Transparent background (PNG)</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    data-testid="deck-export-png-1x"
                    disabled={Boolean(exportBusyLabel)}
                    onClick={() => void handleExportImages('png', 1)}
                    className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px] disabled:opacity-50"
                  >
                    PNG 1×
                  </button>
                  <button
                    type="button"
                    data-testid="deck-export-png-2x"
                    disabled={Boolean(exportBusyLabel)}
                    onClick={() => void handleExportImages('png', 2)}
                    className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px] disabled:opacity-50"
                  >
                    PNG 2×
                  </button>
                  <button
                    type="button"
                    data-testid="deck-export-jpg-2x"
                    disabled={Boolean(exportBusyLabel)}
                    onClick={() => void handleExportImages('jpeg', 2)}
                    className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px] disabled:opacity-50"
                  >
                    JPG 2×
                  </button>
                  <button
                    type="button"
                    data-testid="deck-export-svg-btn"
                    onClick={() => void handleExportImages('svg')}
                    className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px]"
                  >
                    SVG
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="deck-export-webm-btn"
                  disabled={videoExportPct !== null}
                  onClick={() => void handleExportWebm()}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-9 !px-3.5 justify-between font-medium disabled:opacity-65"
                >
                  <span>
                    {videoExportPct !== null
                      ? `Rendering video… ${videoExportPct}%`
                      : 'Animated video (.webm)'}
                  </span>
                  <Film size={14} />
                </button>
                {videoExportPct !== null && (
                  <div className="h-1.5 w-full rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--velum-accent-brand)] transition-all duration-150"
                      style={{ width: `${videoExportPct}%` }}
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="deck-export-pptx-btn"
                onClick={() => {
                  const bytes = exportDeckToPptxBytes(scene.title, exportState, allScenes);
                  const copy = new Uint8Array(bytes.byteLength);
                  copy.set(bytes);
                  triggerDownload(
                    `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}.pptx`,
                    copy.buffer,
                    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                  );
                  showToast('Downloaded PowerPoint presentation');
                }}
                className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between"
              >
                <span className="flex items-center gap-2"><Presentation size={16} className="text-[var(--velum-ink-secondary)]" />PowerPoint (.pptx)</span>
                <IconDownload size={14} />
              </button>

              <p className="text-xs text-[var(--velum-ink-secondary)]">PowerPoint keeps basic text and shapes editable. Effects, animations and linked media may differ.</p>
              <button
                type="button"
                data-testid="deck-export-html-btn"
                onClick={() => {
                  const html = exportDeckToStandaloneHtml(scene.title, exportState, allScenes);
                  triggerDownload(
                    `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}.html`,
                    html,
                    'text/html;charset=utf-8'
                  );
                  showToast('Downloaded standalone interactive HTML deck');
                }}
                className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between"
              >
                <span className="flex items-center gap-2"><FileCode size={16} className="text-[var(--velum-ink-secondary)]" />Interactive HTML</span>
                <IconDownload size={14} />
              </button>

              <button
                type="button"
                data-testid="deck-export-pdf-btn"
                disabled={visualPdfPct !== null}
                onClick={() => void handleExportVisualPdf()}
                className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between font-semibold disabled:opacity-60"
              >
                <span>
                  {visualPdfPct !== null
                    ? `Rendering PDF pages… ${visualPdfPct}%`
                    : `PDF (${activeFormatLabel})`}
                </span>
                <IconDownload size={14} />
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="deck-print-pdf-btn"
                  onClick={() => {
                    setExportModalOpen(false);
                    setPrintPages(exportPages.slides);
                    window.setTimeout(() => {
                      window.print();
                      setPrintPages(null);
                    }, 120);
                  }}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-9 !px-3 justify-between !text-[13px]"
                >
                  <span className="flex items-center gap-2"><Printer size={16} className="text-[var(--velum-ink-secondary)]" />Print slides</span>
                  <IconDownload size={13} />
                </button>

                <button
                  type="button"
                  data-testid="deck-export-md-btn"
                  onClick={() => {
                    const md = exportDeckToMarkdownHandout(scene.title, exportState);
                    triggerDownload(
                      `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}-handout.md`,
                      md,
                      'text/markdown;charset=utf-8'
                    );
                    showToast('Downloaded Markdown Handout');
                  }}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-9 !px-3 justify-between !text-[13px]"
                >
                  <span className="flex items-center gap-2"><FileText size={16} className="text-[var(--velum-ink-secondary)]" />Markdown handout</span>
                  <IconDownload size={13} />
                </button>
              </div>
              </fieldset>
            </> : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 font-semibold">
                  <Presentation size={18} className="text-[var(--velum-accent-brand)]" /> PowerPoint
                </div>
                <div aria-busy={pptx?.phase === 'loading'} className="min-w-0">
                  <input
                    ref={pptxInput}
                    aria-label="PowerPoint file"
                    type="file"
                    accept=".pptx"
                    data-testid="deck-import-pptx-input"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleImportPptxFile(f);
                    }}
                    className="hidden"
                  />
                  {!pptx && (
                    <EmptyState compact title="Import PowerPoint"
                      description="Choose a .pptx file to review before adding slides."
                      actionSlot={<Button variant="primary" className="min-h-11 sm:min-h-9" onClick={() => pptxInput.current?.click()}>Choose file</Button>}
                    />
                  )}
                  {pptx?.phase === 'loading' && (
                    <div role="status" className="space-y-2">
                      <span className="sr-only">Reading PowerPoint slides…</span>
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-11 w-full" />
                      <Skeleton className="h-11 w-full" />
                    </div>
                  )}
                  {pptx?.phase === 'error' && (
                    <div tabIndex={-1} ref={focusImportError} aria-label="PowerPoint import failed">
                      <ErrorState compact title="Couldn’t import PowerPoint" message={pptx.message}
                        onRetry={() => pptxInput.current?.click()} />
                    </div>
                  )}
                  {pptx?.phase === 'ready' && (
                    <div className="min-w-0 space-y-2">
                      <div role="status" className="flex min-w-0 items-center gap-2 font-medium">
                        <span className="min-w-0 truncate" title={pptx.name}>{pptx.name}</span>
                        <span className="shrink-0 tabular-nums">{pptx.deck.slides.length} {pptx.deck.slides.length === 1 ? 'slide' : 'slides'}</span>
                      </div>
                      {pptx.deck.slides.length > 1 && <DeckPagePicker action="Import" scope={importScope} range={importRange}
                        total={pptx.deck.slides.length} count={importPages.slides.length} error={importPages.error}
                        onScope={setImportScope} onRange={setImportRange} />}
                      <div className="flex gap-2 overflow-x-auto py-2" aria-label="Imported slides">
                        {importPages.slides.slice(0, 6).map(slide => (
                          <div key={slide.id} className="w-36 shrink-0 aspect-video overflow-hidden rounded-md border border-[var(--velum-border)]">
                            <DeckScaledSlideThumb slide={slide} canvasWidth={pptx.deck.canvasWidth} canvasHeight={pptx.deck.canvasHeight} />
                          </div>
                        ))}
                      </div>
                      <p className="text-[var(--velum-ink-secondary)]">
                        Supported text, shapes and images stay editable. Fonts, charts and animations may change or be missing.
                      </p>
                      <label className="flex min-h-11 cursor-pointer items-center gap-2">
                        <input autoFocus type="checkbox" checked={replaceDeck} onChange={(event) => setReplaceDeck(event.target.checked)}
                          className="size-4 shrink-0 accent-[var(--velum-accent-brand)] focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]" />
                        Replace the entire deck, including slides, title, brand and settings
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button variant="primary" className="min-h-11 sm:min-h-9" disabled={Boolean(importPages.error)} onClick={applyPptxImport}>
                          {replaceDeck ? 'Replace deck' : 'Append slides'}
                        </Button>
                        <Button variant="secondary" className="min-h-11 sm:min-h-9" onClick={() => pptxInput.current?.click()}>
                          Choose another file
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <label htmlFor="deck-markdown" className="flex items-center gap-2 pt-4 border-t border-[var(--velum-border)] font-semibold">
                  <FileText size={18} className="text-[var(--velum-ink-secondary)]" /> Markdown outline
                </label>
                <textarea id="deck-markdown"
                  rows={3}
                  data-testid="deck-import-md-input"
                  aria-label="Markdown slides"
                  value={mdImportDraft}
                  onChange={(e) => setMdImportDraft(e.target.value)}
                  placeholder={'Paste Markdown slides separated by ---\n# Slide Title\n- Point A\n- Point B'}
                  className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] tabular-nums text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="deck-import-md-btn"
                  disabled={!mdImportDraft.trim()}
                  onClick={() => handleImportMarkdown(mdImportDraft)}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-9 justify-center font-semibold disabled:opacity-45"
                >
                  Append Markdown slides
                </button>
              </div>
            )}
            </div>
        </DialogContent>
      </Dialog>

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

      {/* VERSION HISTORY SNAPSHOTS */}
      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent size="md" className="max-w-md rounded-[12px] p-0 oc-floating-paper">
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between">
            <DialogTitle className="text-[14px] font-semibold">Version history</DialogTitle>
          </div>
          <div className="p-5 space-y-4 text-[13px]">
            <div className="flex gap-2">
              <input
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                placeholder="Label (e.g. Before client edits)"
                className="flex-1 h-9 px-3 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[12.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              />
              <button type="button" onClick={handleSaveSnapshot} className="calque-btn-primary !h-9 !px-3 shrink-0">Save</button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto velum-thin-scroll">
              {!(deckState.snapshots && deckState.snapshots.length) ? (
                <p className="text-[12px] text-[var(--velum-ink-muted)] py-4 text-center">No saved snapshots yet. Save one before major edits.</p>
              ) : (
                deckState.snapshots.map((snap) => (
                  <div key={snap.id} className="rounded-[8px] border border-[var(--velum-border)] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium truncate">{snap.label}</div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">{snap.savedAt} · {snap.slides.length} pages</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        commitDeckState({ ...deckState, slides: structuredClone(snap.slides) });
                        setActiveSlideId(snap.slides[0]?.id || '');
                        setHistoryModalOpen(false);
                        showToast(`Restored "${snap.label}"`);
                      }}
                      className="calque-btn-secondary !h-7 !px-2.5 !text-[11.5px] shrink-0"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* KEYBOARD SHORTCUTS CHEAT-SHEET */}
      <Dialog open={shortcutsModalOpen} onOpenChange={setShortcutsModalOpen}>
        <DialogContent size="md" className="max-w-md rounded-[12px] p-0 oc-floating-paper">
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between">
            <DialogTitle className="text-[14px] font-semibold">Keyboard shortcuts</DialogTitle>
          </div>
          <div className="p-5 grid grid-cols-1 gap-2 text-[12.5px]">
            {[
              ['Select all on page', '⌘A / Ctrl+A'],
              ['Group / Ungroup', '⌘G / ⌘⇧G'],
              ['Copy / Paste / Duplicate', '⌘C / ⌘V / ⌘D'],
              ['Copy / Paste style', '⌘⇧C / ⌘⇧V'],
              ['Bold / Italic / Underline', '⌘B / ⌘I / ⌘U'],
              ['Bring forward / Send back', '⌘] / ⌘['],
              ['Bring to front / Send to back', '⌘⇧] / ⌘⇧['],
              ['Nudge / Big nudge', 'Arrows / Shift+Arrows'],
              ['Rulers & composition guides', '⇧R'],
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
