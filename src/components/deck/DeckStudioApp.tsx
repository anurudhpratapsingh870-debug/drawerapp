import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  DECK_LAYOUT_META,
  DECK_STARTER_TEMPLATES,
  DeckAiPatchResult,
  DeckSlashCommandId,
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
  IconMoon,
  IconPlay,
  IconPlus,
  IconRedo,
  IconSpark,
  IconSun,
  IconUndo,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { StudioPopover } from '../ui/StudioPopover';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from '../ui/LinkedSuiteSwitcher';
import { StudioTopBar } from '../ui/StudioTopBar';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui';
import { DeckSlideStage } from './DeckSlideStage';
import { DeckInspectorPanel } from './DeckInspectorPanel';
import { DeckPresenterModal } from './DeckPresenterModal';
import {
  DeckAnalyticsAndRoomView,
  DeckBrandKitModal,
  DeckNarrationRecorder,
  DeckReadabilityModal,
  DeckSlashCommandModal,
} from './DeckModalsAndPanels';
import { DeckAiCommandBar } from './DeckAiCommandBar';
import { StudioBrandGraphButton } from '../studio/StudioBrandGraphButton';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb } from '../ui/VelumPrimitives';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';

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
  const [deckState, setDeckState] = useState<DeckState>(() => hydrateDeckState(scene));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [activeSlideId, setActiveSlideId] = useState<string>(
    () => hydrateDeckState(scene).slides[0]?.id || ''
  );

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
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // AI Storyteller & Markdown Import State
  const [aiBrief, setAiBrief] = useState('');
  const [aiSelectedBoardIds, setAiSelectedBoardIds] = useState<string[]>([]);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [mdImportDraft, setMdImportDraft] = useState('');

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
  const dragSlideIdRef = useRef<string | null>(null);
  const dropInsertIdxRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = hydrateDeckState(scene);
      setDeckState(hydrated);
      setTitleDraft(scene.title);
      setActiveSlideId(hydrated.slides[0]?.id || '');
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
    document.title = `Calque Deck — ${scene.title}`;
  }, [scene.title]);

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
        setUndoStack((prev) => [...prev.slice(-39), { state: deckStateRef.current, title: latestScene.title }]);
        setRedoStack([]);
      }
      deckStateRef.current = nextState;
      setDeckState(nextState);
      const previewElements = syncDeckToPreviewElements(nextTitle, nextState);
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

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), { state: deckStateRef.current, title: sceneRef.current.title }]);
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
    setUndoStack((s) => [...s.slice(-39), { state: deckStateRef.current, title: sceneRef.current.title }]);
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
      if (presenterOpen) return;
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
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        aiCommandInputRef.current?.focus();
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
        !exportModalOpen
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
    try {
      const buf = await file.arrayBuffer();
      const imported = importPptxBytesToDeck(new Uint8Array(buf), file.name);
      commitDeckState(imported, imported.reviewRoom.title || scene.title);
      setActiveSlideId(imported.slides[0]?.id || '');
      setExportModalOpen(false);
      showToast(`Imported ${imported.slides.length} slides from ${file.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to parse .pptx file');
    }
  };

  const handleImportMarkdown = (text: string) => {
    if (!text.trim()) return;
    const imported = importMarkdownToDeck(text);
    commitDeckState(imported);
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

  const notesWordCount = activeSlide?.speakerNotes.trim()
    ? activeSlide.speakerNotes.trim().split(/\s+/).length
    : 0;
  const estSeconds = Math.max(15, Math.round((notesWordCount / 130) * 60));

  const syncLabel =
    cloudSyncStatus === 'saving' || localSaveStatus === 'saving'
      ? 'Saving…'
      : cloudSyncStatus === 'synced'
      ? 'Cloud synced'
      : 'Saved locally';

  return (
    <div
      data-testid="deck-studio-app"
      className="deck-studio-precision h-screen w-screen overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* DEDICATED CALQUE DECK TOP BAR (46px Unified Chrome) */}
      <StudioTopBar
        testId="deck-top-bar"
        className="deck-no-print"
        left={
          <>
            <button
              type="button"
              onClick={onBackToWorkspace}
              aria-label="Back to Workspace"
              title="Back to Workspace"
              className="calque-icon-btn shrink-0"
            >
              <IconArrowLeft size={14} />
            </button>
            <span className="studio-header-divider" aria-hidden="true" />

            <DropdownMenu open={boardMenuOpen} onOpenChange={setBoardMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="deck-board-menu-btn"
                  aria-label="Switch Calque Deck"
                  className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-w-0"
                >
                  <VelumStudioEmblem size={18} app="deck" tileMode={appTheme === 'dark' ? 'dark' : 'light'} />
                  <span className="hidden sm:inline text-[12px] font-semibold tracking-[-0.01em] truncate">Deck</span>
                  <IconChevronDown size={12} className="opacity-60 shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                data-testid="deck-board-menu"
                aria-label="Deck Switcher and Starter Templates"
                className="w-72 p-1.5 text-[12px]"
              >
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

            <div className="hidden sm:inline-grid items-center min-w-0 max-w-[240px]">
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
            <StudioSyncIndicator
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </>
        }
        center={
          <StudioSegmentedControl
            ariaLabel="Calque Deck Modes"
            value={deckState.mode}
            onChange={(mode) => commitDeckState({ ...deckState, mode })}
            options={MODE_TABS.map((tab) => ({
              id: tab.id,
              label: tab.label,
              shortcut: tab.shortcut,
              testId: `deck-mode-tab-${tab.id}`,
            }))}
          />
        }
        right={
          <>
            <div className="hidden 2xl:inline-flex">
              <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} />
            </div>
            <span className="studio-header-divider hidden 2xl:inline-block" aria-hidden="true" />
            <div className="hidden sm:inline-flex items-center gap-0.5">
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
            <div className="hidden sm:inline-flex">
              <StudioBrandGraphButton
                allScenes={allScenes}
                currentStudio="deck"
                onJumpToScene={onSwitchScene}
                compact
              />
            </div>

            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              data-testid="deck-ai-open-btn"
              aria-label="AI Storyteller"
              title="AI Storyteller"
              className="calque-btn-secondary"
            >
              <IconSpark size={12} className="text-[var(--velum-accent-brand)]" />
              <span className="hidden xl:inline">AI</span>
            </button>

            <DropdownMenu open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="deck-more-menu-btn"
                  aria-label="Deck Tools"
                  className={`calque-btn-secondary ${
                    isRecording ? '!border-[var(--velum-danger)] !text-[var(--velum-danger)]' : ''
                  }`}
                >
                  <span>{isRecording ? `Rec ${formatClock(recordSeconds)}` : 'More'}</span>
                  <IconChevronDown size={11} className="opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                data-testid="deck-more-menu"
                aria-label="Deck Tools"
                className="w-52 p-1.5 text-[12px] space-y-0.5"
              >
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
                <DropdownMenuItem
                  data-testid="deck-more-export-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setExportModalOpen(true);
                  }}
                  className="px-2.5 py-2 text-[12px]"
                >
                  Export Deck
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
                      ? 'bg-[var(--velum-danger)] text-white font-semibold focus:bg-[var(--velum-danger)] focus:text-white'
                      : ''
                  }`}
                >
                  {isRecording ? `Stop Recording (${formatClock(recordSeconds)})` : 'Record Walkthrough'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              data-testid="deck-present-btn"
              aria-label="Present"
              onClick={() => setPresenterOpen(true)}
              className="calque-btn-primary"
            >
              <IconPlay size={11} />
              <span className="hidden sm:inline">Present</span>
            </button>

            <span className="studio-header-divider" aria-hidden="true" />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="calque-icon-btn"
            >
              {appTheme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
            </button>
          </>
        }
      />

      {/* MOBILE / TABLET MODE STRIP (< lg) */}
      <div className="deck-no-print lg:hidden shrink-0 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <StudioSegmentedControl
          ariaLabel="Mobile Deck Modes"
          size="sm"
          value={deckState.mode}
          onChange={(mode) => commitDeckState({ ...deckState, mode })}
          options={MODE_TABS.map((tab) => ({
            id: tab.id,
            label: tab.shortLabel,
          }))}
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSlashModalOpen(true)}
            className="calque-btn-secondary !h-7 !px-2.5 tabular-nums !text-[11px]"
          >
            / Insert
          </button>
          <span className="text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap tabular-nums">
            {activeSlideIndex + 1} / {deckState.slides.length}
          </span>
        </div>
      </div>

      {/* MAIN BODY */}
      <main className="deck-no-print flex-1 min-h-0 flex overflow-hidden relative z-10">
        <h1 className="sr-only">Calque Deck — {scene.title}</h1>
        {deckState.mode === 'analytics' ? (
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
                      <div
                        className={`aspect-[16/9] rounded-[8px] border p-3.5 flex flex-col justify-between overflow-hidden ${
                          slide.surface === 'ink'
                            ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)] border-[var(--velum-border-strong)]'
                            : slide.surface === 'cream'
                            ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border-[var(--velum-border)]'
                            : 'bg-[var(--velum-surface)] text-[var(--velum-ink)] border-[var(--velum-border)]'
                        }`}
                      >
                        <div className="text-[11px] uppercase tracking-[0.06em] opacity-60 flex justify-between tabular-nums">
                          <span className="truncate">{slide.layout}</span>
                          <span>#{idx + 1}</span>
                        </div>
                        <div className="text-[13px] font-bold leading-snug line-clamp-2">
                          {slide.title}
                        </div>
                        <div className="tabular-nums text-[11px] opacity-55 truncate">
                          {slide.portal
                            ? 'Live Calque Portal'
                            : slide.chartData
                            ? `Chart (${slide.chartData.chartType})`
                            : slide.poll?.enabled
                            ? 'Interactive Poll'
                            : slide.subtitle}
                        </div>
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
            {/* LEFT VERTICAL SLIDE THUMBNAIL RAIL (Desktop & Tablet) */}
            <aside className="hidden md:flex w-[220px] shrink-0 border-r border-[var(--velum-border)] bg-[var(--velum-surface)] flex-col overflow-hidden">
              <div className="px-3 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between">
                <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Slides ({deckState.slides.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="deck-add-slide-btn"
                    onClick={() => handleAddSlide('split')}
                    className="text-[11.5px] font-medium text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                  >
                    + Slide
                  </button>
                  <StudioPopover
                    open={addSlideMenuOpen}
                    onOpenChange={setAddSlideMenuOpen}
                    align="right"
                    widthClass="w-52 p-1.5"
                    testId="deck-add-slide-menu"
                    ariaLabel="Slide Layout Templates"
                    trigger={
                      <button
                        type="button"
                        data-testid="deck-add-slide-menu-btn"
                        aria-label="Choose slide layout template"
                        aria-expanded={addSlideMenuOpen}
                        onClick={() => setAddSlideMenuOpen((v) => !v)}
                        className="h-5 w-5 rounded-[5px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        ▾
                      </button>
                    }
                  >
                    <div className="space-y-0.5 max-h-72 overflow-y-auto velum-thin-scroll">
                      {DECK_LAYOUT_META.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`deck-add-layout-${item.id}`}
                          onClick={() => {
                            setAddSlideMenuOpen(false);
                            handleAddSlide(item.id);
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] cursor-pointer transition-colors"
                        >
                          <div className="font-semibold">{item.label}</div>
                        </button>
                      ))}
                    </div>
                  </StudioPopover>
                </div>
              </div>

              <div
                ref={thumbListRef}
                data-testid="deck-thumb-rail-list"
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  const listEl = thumbListRef.current;
                  if (!listEl) return;
                  const items = Array.from(
                    listEl.querySelectorAll<HTMLElement>('[data-deck-thumb-idx]')
                  );
                  let nextIdx = deckState.slides.length;
                  for (let i = 0; i < items.length; i += 1) {
                    const rect = items[i].getBoundingClientRect();
                    if (e.clientY < rect.top + rect.height / 2) {
                      nextIdx = i;
                      break;
                    }
                  }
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
                  let rawTarget = dropInsertIdxRef.current ?? dropInsertIdx;
                  if (rawTarget === null && thumbListRef.current) {
                    const items = Array.from(
                      thumbListRef.current.querySelectorAll<HTMLElement>('[data-deck-thumb-idx]')
                    );
                    rawTarget = deckState.slides.length;
                    for (let i = 0; i < items.length; i += 1) {
                      const rect = items[i].getBoundingClientRect();
                      if (e.clientY < rect.top + rect.height / 2) {
                        rawTarget = i;
                        break;
                      }
                    }
                  }
                  if (sourceId && srcIdx !== -1 && rawTarget !== null) {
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
                className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 flex flex-col gap-2"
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
                  return (
                    <React.Fragment key={slide.id}>
                      {showBarBefore && (
                        <div
                          data-testid="deck-thumb-drop-indicator"
                          className="h-1.5 -my-0.5 rounded-full bg-[var(--velum-accent-brand)] transition-all"
                        />
                      )}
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
                        className={`w-full text-left p-2 rounded-[8px] border transition-all cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'opacity-45 border-[var(--velum-accent-brand)] border-dashed'
                            : isSelected
                            ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]'
                            : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                        } ${slide.hidden ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] mb-1">
                          <span className="tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                          <span className="capitalize">{slide.layout}</span>
                        </div>
                        <div
                          className={`rounded-[7px] border px-2.5 py-2 text-[11px] font-semibold leading-[1.3] overflow-hidden ${
                            slide.surface === 'ink'
                              ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)] border-[var(--velum-border-strong)]'
                              : slide.surface === 'cream'
                              ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border-[var(--velum-border)]'
                              : 'bg-[var(--velum-surface)] text-[var(--velum-ink)] border-[var(--velum-border)]'
                          }`}
                        >
                          <div className="line-clamp-2 overflow-hidden">{slide.title}</div>
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })}
                {dragSlideId !== null &&
                  dropInsertIdx === deckState.slides.length &&
                  deckState.slides.findIndex((s) => s.id === dragSlideId) !==
                    deckState.slides.length - 1 && (
                    <div
                      data-testid="deck-thumb-drop-indicator"
                      className="h-1.5 -my-0.5 rounded-full bg-[var(--velum-accent-brand)] shadow-xs transition-all"
                    />
                  )}
              </div>
            </aside>

            {/* CENTER STAGE (EDIT OR SPEAKER NOTES MODE) */}
            {activeSlide && (
              <div className="relative flex-1 min-w-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-w-0 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas-bg)] p-4 sm:p-6 pb-6 flex flex-col items-center gap-4">
                {/* Format Toggle (16:9 Fixed Slide vs Fluid Card Scroll) + Brand Kit quick info */}
                <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-[6px] font-medium capitalize"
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
                    <span className="tabular-nums uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      {activeSlide.owner || 'Team'}
                      {deckState.brandKit.locked ? ' · Brand Locked' : ''}
                    </span>
                    <span
                      data-testid="deck-speaking-budget"
                      className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-surface)] border border-[var(--velum-border)] tabular-nums text-[var(--velum-ink-secondary)]"
                    >
                      ~{speakingBudget.formattedTotal} deck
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
                  <StudioSegmentedControl
                    ariaLabel="Slide View Format"
                    size="sm"
                    value={deckState.viewFormat}
                    onChange={(fmt) => commitDeckState({ ...deckState, viewFormat: fmt })}
                    options={[
                      { id: 'slides', label: '16:9 Slide', testId: 'deck-format-slides' },
                      { id: 'fluid', label: 'Fluid Card', testId: 'deck-format-fluid' },
                    ]}
                  />
                </div>

                <div className="w-full max-w-4xl">
                  <DeckSlideStage
                    slide={activeSlide}
                    slideNumber={activeSlideIndex + 1}
                    totalSlides={deckState.slides.length}
                    allScenes={allScenes}
                    brandKit={deckState.brandKit}
                    viewFormat={deckState.viewFormat}
                    onVotePoll={(optId) =>
                      commitDeckState(voteDeckSlidePoll(deckState, activeSlide.id, optId))
                    }
                    onSubmitWord={(word) => {
                      commitDeckState(submitWordCloudEntry(deckState, activeSlide.id, word));
                      showToast(`Added "${word}" to word cloud`);
                    }}
                    onOpenPortalScene={onSwitchScene}
                    onRequestPickPortal={() => setPortalModalOpen(true)}
                    onUpdateSlide={(patch) =>
                      commitDeckState(updateDeckSlide(deckState, activeSlide.id, patch))
                    }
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
                            {notesWordCount} words · ~{estSeconds}s
                          </span>
                        </div>
                        <textarea
                          rows={6}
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
              <div className="shrink-0 border-t border-[var(--velum-border)] bg-[var(--velum-bg)]/95 px-3 sm:px-4 py-2 flex justify-center">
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
              </div>
            )}

            {/* RIGHT SLIDE INSPECTOR (Edit mode on Desktop) */}
            {deckState.mode === 'edit' && activeSlide && (
              <div className="hidden lg:flex">
                <DeckInspectorPanel
                  slide={activeSlide}
                  allScenes={allScenes}
                  currentSceneId={scene.id}
                  canDelete={deckState.slides.length > 1}
                  onUpdateSlide={(patch) =>
                    commitDeckState(updateDeckSlide(deckState, activeSlide.id, patch))
                  }
                  onDeleteSlide={() => handleDeleteSlide(activeSlide.id)}
                  onToggleHidden={() =>
                    commitDeckState(toggleSlideHidden(deckState, activeSlide.id))
                  }
                  onSaveAsMaster={(sl) => {
                    const updated = saveTeamMasterSlide(sl);
                    setMasters(updated);
                    showToast(`Saved "${sl.title}" to Team Master Slides`);
                  }}
                  onNotify={showToast}
                />
              </div>
            )}
          </>
        )}

        {/* BOTTOM-CENTER TOAST */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-bg)] text-[12px] font-medium shadow-[var(--shadow-l3)] whitespace-nowrap velum-animate-in"
          >
            {toastMsg}
          </div>
        )}
      </main>

      {/* FULL-SCREEN LIVE PRESENTER VIEW */}
      {presenterOpen && (
        <DeckPresenterModal
          deckId={scene.id}
          title={scene.title}
          slides={deckState.slides}
          brandKit={deckState.brandKit}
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
          className="max-w-lg rounded-[10px] p-0 max-h-[85vh] oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <DialogTitle id="deck-export-title" className="text-[14px] font-semibold">
              Export &amp; Import Deck Formats
            </DialogTitle>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              aria-label="Close export modal"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          </div>

            <div className="p-5 space-y-2.5 text-[13px] overflow-y-auto velum-thin-scroll">
              <button
                type="button"
                data-testid="deck-export-pptx-btn"
                onClick={() => {
                  const bytes = exportDeckToPptxBytes(scene.title, deckState, allScenes);
                  const copy = new Uint8Array(bytes.byteLength);
                  copy.set(bytes);
                  triggerDownload(
                    `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}.pptx`,
                    copy.buffer,
                    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                  );
                  showToast('Downloaded real PowerPoint (.pptx) deck');
                }}
                className="calque-btn-primary w-full !h-10 !px-4 justify-between"
              >
                <span>Download PowerPoint Deck (.pptx)</span>
                <IconDownload size={14} />
              </button>

              <button
                type="button"
                data-testid="deck-export-html-btn"
                onClick={() => {
                  const html = exportDeckToStandaloneHtml(scene.title, deckState, allScenes);
                  triggerDownload(
                    `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}.html`,
                    html,
                    'text/html;charset=utf-8'
                  );
                  showToast('Downloaded standalone interactive HTML deck');
                }}
                className="calque-btn-secondary w-full !h-10 !px-4 justify-between"
              >
                <span>Download Interactive HTML Deck (.html)</span>
                <IconDownload size={14} />
              </button>

              <button
                type="button"
                data-testid="deck-export-pdf-btn"
                onClick={() => {
                  const bytes = exportDeckToPdfBytes(scene.title, deckState, allScenes);
                  const copy = new Uint8Array(bytes.byteLength);
                  copy.set(bytes);
                  triggerDownload(
                    `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}.pdf`,
                    copy.buffer,
                    'application/pdf'
                  );
                  showToast('Downloaded multi-page 16:9 Vector PDF (.pdf)');
                }}
                className="calque-btn-secondary w-full !h-10 !px-4 justify-between font-semibold"
              >
                <span>Download 16:9 Multi-Page PDF (.pdf)</span>
                <IconDownload size={14} />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="deck-print-pdf-btn"
                  onClick={() => {
                    setExportModalOpen(false);
                    window.setTimeout(() => window.print(), 120);
                  }}
                  className="calque-btn-secondary !h-9 !px-3 justify-between !text-[12px]"
                >
                  <span>Print 16:9 Pages</span>
                  <IconDownload size={13} />
                </button>

                <button
                  type="button"
                  data-testid="deck-export-md-btn"
                  onClick={() => {
                    const md = exportDeckToMarkdownHandout(scene.title, deckState);
                    triggerDownload(
                      `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-deck'}-handout.md`,
                      md,
                      'text/markdown;charset=utf-8'
                    );
                    showToast('Downloaded Markdown Handout');
                  }}
                  className="calque-btn-secondary !h-9 !px-3 justify-between !text-[12px]"
                >
                  <span>Markdown Handout (.md)</span>
                  <IconDownload size={13} />
                </button>
              </div>

              {/* PPTX & Markdown Import */}
              <div className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
                <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Import .PPTX or Markdown Slides
                </div>
                <label className="block rounded-[8px] border border-dashed border-[var(--velum-border-strong)] p-3 text-center cursor-pointer hover:border-[var(--velum-accent-brand)] transition-colors">
                  <span className="text-[12px] font-medium">
                    Choose PowerPoint (.pptx) File to Import…
                  </span>
                  <input
                    type="file"
                    accept=".pptx"
                    data-testid="deck-import-pptx-input"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportPptxFile(f);
                    }}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={3}
                  data-testid="deck-import-md-input"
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
                  className="calque-btn-secondary w-full !h-9 justify-center font-semibold disabled:opacity-45"
                >
                  Import Markdown Outline into Deck
                </button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      {/* DEDICATED 16:9 MULTI-PAGE PRINT CONTAINER (@media print) */}
      <div data-testid="deck-print-container" className="deck-print-only">
        {getPresentableSlides(deckState.slides).map((slide, idx, arr) => (
          <div key={`print_${slide.id}`} className="deck-print-page">
            <DeckSlideStage
              slide={slide}
              slideNumber={idx + 1}
              totalSlides={arr.length}
              allScenes={allScenes}
              brandKit={deckState.brandKit}
              viewFormat="slides"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
