import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  DECK_LAYOUT_META,
  DECK_STARTER_TEMPLATES,
  DeckSlashCommandId,
  DeckSlideLayout,
  DeckSlideStatus,
  DeckState,
  DeckStudioMode,
  TeamMasterSlide,
  addDeckSlide,
  applyAiDeckStorytellerResult,
  applySlashCommand,
  attachPortalToSlide,
  auditDeckReadability,
  createDefaultDeckState,
  deleteDeckSlide,
  deleteTeamMasterSlide,
  duplicateDeckSlide,
  exportDeckToMarkdownHandout,
  exportDeckToPdfBytes,
  exportDeckToPptxBytes,
  exportDeckToStandaloneHtml,
  generateDeckFromWorkspaceScenes,
  getPresentableSlides,
  hydrateDeckState,
  importMarkdownToDeck,
  importPptxBytesToDeck,
  insertMasterSlideIntoDeck,
  loadTeamMasterSlides,
  moveDeckSlideToIndex,
  reorderDeckSlide,
  saveTeamMasterSlide,
  submitWordCloudEntry,
  syncDeckToPreviewElements,
  toggleSlideHidden,
  updateDeckSlide,
  voteDeckSlidePoll,
} from '../../utils/deckEngine';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import {
  IconCheck,
  IconClose,
  IconDownload,
  IconMoon,
  IconPlay,
  IconPlus,
  IconSpark,
  IconSun,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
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

  const sceneIdRef = useRef(scene.id);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const deckStateRef = useRef(deckState);
  deckStateRef.current = deckState;
  const boardMenuRef = useRef<HTMLDivElement | null>(null);
  const addSlideMenuRef = useRef<HTMLDivElement | null>(null);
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
    } else if (scene.title !== titleDraft) {
      setTitleDraft(scene.title);
    }
  }, [scene, titleDraft]);

  useEffect(() => {
    document.title = `Calque Deck — ${scene.title}`;
  }, [scene.title]);

  useEffect(() => {
    if (!boardMenuOpen && !addSlideMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (boardMenuOpen && boardMenuRef.current && !boardMenuRef.current.contains(e.target as Node)) {
        setBoardMenuOpen(false);
      }
      if (addSlideMenuOpen && addSlideMenuRef.current && !addSlideMenuRef.current.contains(e.target as Node)) {
        setAddSlideMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [addSlideMenuOpen, boardMenuOpen]);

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
    (nextState: DeckState, overrideTitle?: string) => {
      const latestScene = sceneRef.current;
      const nextTitle = overrideTitle !== undefined ? overrideTitle : latestScene.title;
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

      const resp = await fetch('/api/ai/studio-assist', {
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

  const notesWordCount = activeSlide?.speakerNotes.trim()
    ? activeSlide.speakerNotes.trim().split(/\s+/).length
    : 0;
  const estSeconds = Math.max(10, Math.round((notesWordCount / 140) * 60));

  const syncLabel =
    cloudSyncStatus === 'saving' || localSaveStatus === 'saving'
      ? 'Saving…'
      : cloudSyncStatus === 'synced'
      ? 'Cloud synced'
      : 'Saved locally';

  return (
    <div
      data-testid="deck-studio-app"
      className="h-screen w-screen overflow-hidden flex flex-col bg-[#ffffff] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#f5f5f5]"
    >
      {/* DEDICATED CALQUE DECK TOP NAVBAR */}
      <header className="deck-no-print h-14 shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-3 flex items-center justify-between gap-2 relative z-40">
        {/* Zone 1: Back, Deck Board Switcher & Title */}
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <button
            type="button"
            onClick={onBackToWorkspace}
            className="h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            ← Workspace
          </button>

          <div className="relative shrink-0" ref={boardMenuRef}>
            <button
              type="button"
              onClick={() => setBoardMenuOpen((v) => !v)}
              aria-expanded={boardMenuOpen}
              className="h-8 px-2 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:bg-[#ecece9] dark:hover:bg-[#25252a] flex items-center gap-1.5 text-[11.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VelumStudioEmblem size={15} app="deck" />
              <span className="font-mono text-[10px] uppercase tracking-[0.06em]">Deck</span>
              <span className="opacity-50 text-[10px]">▾</span>
            </button>

            {boardMenuOpen && (
              <div className="absolute left-0 top-10 w-72 rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-xl p-2 z-50">
                <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] opacity-55">
                  Calque Decks ({deckBoards.length})
                </div>
                <div className="max-h-40 overflow-y-auto space-y-0.5 my-1">
                  {deckBoards.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onSwitchScene(b.id);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-[8px] text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                        b.id === scene.id
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                          : 'hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23]'
                      }`}
                    >
                      <span className="truncate">{b.title}</span>
                      {b.id === scene.id && <IconCheck size={12} />}
                    </button>
                  ))}
                </div>

                <div className="px-2 pt-2 pb-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10px] uppercase tracking-[0.06em] opacity-55">
                  Load Deck Starter Template
                </div>
                <div className="space-y-0.5 mb-1">
                  {DECK_STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        const next = createDefaultDeckState(tpl.id);
                        commitDeckState(next);
                        setActiveSlideId(next.slides[0]?.id || '');
                        showToast(`Loaded "${tpl.label}"`);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[7px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] cursor-pointer"
                    >
                      <div className="font-medium truncate">{tpl.label}</div>
                    </button>
                  ))}
                </div>

                <div className="border-t border-[#e6e6e6] dark:border-[#2a2a2e] pt-1.5 mt-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBoardMenuOpen(false);
                      onCreateDeckBoard();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-[7px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <IconPlus size={12} />
                    <span>New Presentation Deck</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardMenuOpen(false);
                      onBackToMarketing();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-[7px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] opacity-75 cursor-pointer"
                  >
                    Deck Overview Page
                  </button>
                </div>
              </div>
            )}
          </div>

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
            className="hidden sm:block flex-1 min-w-[140px] max-w-[300px] h-8 px-2 rounded-[7px] bg-transparent hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] focus:bg-[#f7f7f5] dark:focus:bg-[#1f1f23] text-[13px] font-semibold focus:outline-none"
          />
        </div>

        {/* Zone 2: 4-Mode Switcher (Desktop) */}
        <div
          role="tablist"
          aria-label="Calque Deck Modes"
          className="hidden lg:flex items-center gap-0.5 p-1 rounded-[10px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] shrink-0"
        >
          {MODE_TABS.map((tab) => {
            const active = deckState.mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`deck-mode-tab-${tab.id}`}
                onClick={() => commitDeckState({ ...deckState, mode: tab.id })}
                className={`h-7 px-2 rounded-[7px] text-[11.5px] font-medium whitespace-nowrap flex items-center gap-1 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] shadow-xs'
                    : 'bg-transparent text-[#52525b] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="hidden 2xl:inline font-mono text-[10px] opacity-60">{tab.shortcut}</span>
              </button>
            );
          })}
        </div>

        {/* Zone 3: Slash Insert, Portal, Brand/Masters, Audit, Record, AI, Export, Present */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden 2xl:inline font-mono text-[11px] opacity-55 mr-1">
            {syncLabel}
          </span>

          <button
            type="button"
            data-testid="deck-slash-open-btn"
            onClick={() => setSlashModalOpen(true)}
            className="hidden sm:inline-flex items-center h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            title="Quick insert slide (/)"
          >
            / Insert
          </button>

          <button
            type="button"
            data-testid="deck-insert-portal-btn"
            onClick={() => setPortalModalOpen(true)}
            className="hidden md:inline-flex items-center h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Portal
          </button>

          <button
            type="button"
            data-testid="deck-brand-open-btn"
            onClick={() => setBrandModalOpen(true)}
            className="hidden xl:inline-flex items-center h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Brand</span>
            <span className="hidden 2xl:inline">&nbsp;· Masters</span>
          </button>

          <button
            type="button"
            data-testid="deck-audit-open-btn"
            onClick={() => setAuditModalOpen(true)}
            className="hidden xl:inline-flex items-center gap-1 h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Audit</span>
            {readabilityIssues.length > 0 && (
              <span className="font-mono text-[10px] opacity-65 tabular-nums">
                ({readabilityIssues.length})
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="deck-record-btn"
            onClick={handleToggleWalkthroughRecord}
            className={`hidden 2xl:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] border text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              isRecording
                ? 'bg-[#dc2626] text-[#ffffff] border-[#dc2626]'
                : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff]'
            }`}
          >
            <span className="tabular-nums">
              {isRecording ? `Stop ${formatClock(recordSeconds)}` : 'Record'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            data-testid="deck-ai-open-btn"
            aria-label="AI Storyteller"
            title="AI Storyteller"
            className="h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <IconSpark size={12} />
            <span className="hidden xl:inline 2xl:hidden">AI</span>
            <span className="hidden 2xl:inline">Storyteller</span>
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            data-testid="deck-export-open-btn"
            aria-label="Export PPTX, HTML, PDF or Markdown"
            className="h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <IconDownload size={12} />
            <span className="hidden lg:inline">Export</span>
          </button>

          <button
            type="button"
            data-testid="deck-present-btn"
            onClick={() => setPresenterOpen(true)}
            className="h-8 px-2.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] hover:opacity-90 text-[11.5px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <IconPlay size={11} />
            <span>Present</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-8 h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {appTheme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
          </button>
        </div>
      </header>

      {/* MOBILE / TABLET MODE STRIP (< lg) */}
      <div className="deck-no-print lg:hidden shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          {MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => commitDeckState({ ...deckState, mode: tab.id })}
              className={`h-7 px-3 rounded-[7px] text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                deckState.mode === tab.id
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'bg-transparent text-[#52525b] dark:text-[#a1a1aa]'
              }`}
            >
              {tab.shortLabel}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSlashModalOpen(true)}
            className="h-7 px-2.5 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[11px] whitespace-nowrap cursor-pointer"
          >
            / Insert
          </button>
          <span className="font-mono text-[11px] opacity-65 whitespace-nowrap tabular-nums">
            {activeSlideIndex + 1} / {deckState.slides.length}
          </span>
        </div>
      </div>

      {/* MAIN BODY */}
      <main className="deck-no-print flex-1 min-h-0 flex overflow-hidden relative z-10">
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
            className="flex-1 overflow-y-auto bg-[#f7f7f5] dark:bg-[#0a0a0b] p-5 sm:p-8"
          >
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-60">
                    Slide Sorter Contact Sheet · {filteredGridSlides.length} / {deckState.slides.length} Slides · Drag cards to reorder
                  </div>
                  <h2 className="text-[18px] font-bold mt-0.5">{scene.title}</h2>
                </div>

                {/* Workflow Status Filter + Quick Add */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416]">
                    {(['all', 'draft', 'review', 'approved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        data-testid={`deck-grid-filter-${st}`}
                        onClick={() => setGridStatusFilter(st)}
                        className={`h-6 px-2.5 rounded-[6px] text-[11px] font-medium capitalize cursor-pointer ${
                          gridStatusFilter === st
                            ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                            : 'opacity-70'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  {DECK_LAYOUT_META.filter((l) =>
                    ['title', 'split', 'metrics', 'comparison'].includes(l.id)
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => handleAddSlide(l.id)}
                      className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium cursor-pointer"
                    >
                      + {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredGridSlides.map((slide) => {
                  const idx = deckState.slides.findIndex((s) => s.id === slide.id);
                  const isActive = slide.id === activeSlide?.id;
                  const isDropTarget = dragOverSlideId === slide.id && dragSlideId !== slide.id;
                  const statusColor =
                    slide.status === 'approved'
                      ? 'text-[#16a34a]'
                      : slide.status === 'review'
                      ? 'text-[#d97706]'
                      : 'opacity-65';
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
                      className={`rounded-[12px] border bg-[#ffffff] dark:bg-[#141416] p-3 space-y-2.5 cursor-grab active:cursor-grabbing transition-all ${
                        isDropTarget
                          ? 'border-[#2563eb] ring-2 ring-[#2563eb]'
                          : isActive
                          ? 'border-[#000000] dark:border-[#ffffff] ring-1 ring-[#000000] dark:ring-[#ffffff]'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff]'
                      } ${slide.hidden ? 'opacity-55' : ''}`}
                    >
                      <div
                        className={`aspect-[16/9] rounded-[8px] border p-3.5 flex flex-col justify-between overflow-hidden ${
                          slide.surface === 'ink'
                            ? 'bg-[#0a0a0b] text-[#ffffff] border-[#2a2a2e]'
                            : slide.surface === 'cream'
                            ? 'bg-[#f7f7f5] text-[#000000] border-[#e6e6e6]'
                            : 'bg-[#ffffff] text-[#000000] border-[#e6e6e6]'
                        }`}
                      >
                        <div className="font-mono text-[9px] uppercase tracking-[0.06em] opacity-60 flex justify-between">
                          <span className="truncate">{slide.layout}</span>
                          <span>#{idx + 1}</span>
                        </div>
                        <div className="text-[13px] font-bold leading-snug line-clamp-2">
                          {slide.title}
                        </div>
                        <div className="font-mono text-[9px] opacity-55 truncate">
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
                        <span className={`font-mono capitalize ${statusColor}`}>
                          {slide.status || 'draft'} · {slide.owner || 'Team'}
                          {slide.hidden ? ' · Hidden' : ''}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              commitDeckState(reorderDeckSlide(deckState, slide.id, 'up'))
                            }
                            className="h-6 px-1.5 rounded border border-[#d4d4d8] dark:border-[#3f3f46] dark:bg-[#1b1b1f] disabled:border-[#e4e4e7] dark:disabled:border-[#2e2e34] disabled:bg-[#f4f4f5] dark:disabled:bg-[#141416] disabled:text-[#71717a] dark:disabled:text-[#a1a1aa] disabled:opacity-80 disabled:cursor-not-allowed cursor-pointer"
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
                            className="h-6 px-1.5 rounded border border-[#d4d4d8] dark:border-[#3f3f46] dark:bg-[#1b1b1f] disabled:border-[#e4e4e7] dark:disabled:border-[#2e2e34] disabled:bg-[#f4f4f5] dark:disabled:bg-[#141416] disabled:text-[#71717a] dark:disabled:text-[#a1a1aa] disabled:opacity-80 disabled:cursor-not-allowed cursor-pointer"
                            title="Move later"
                          >
                            →
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateSlide(slide.id)}
                            className="h-6 px-2 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* LEFT VERTICAL SLIDE THUMBNAIL RAIL (Desktop & Tablet) */}
            <aside className="hidden md:flex w-[220px] shrink-0 border-r border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex-col overflow-hidden">
              <div className="px-3 py-2.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between relative" ref={addSlideMenuRef}>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                  Slides ({deckState.slides.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="deck-add-slide-btn"
                    onClick={() => handleAddSlide('split')}
                    className="text-[11.5px] font-medium underline cursor-pointer"
                  >
                    + Slide
                  </button>
                  <button
                    type="button"
                    data-testid="deck-add-slide-menu-btn"
                    aria-label="Choose slide layout template"
                    aria-expanded={addSlideMenuOpen}
                    onClick={() => setAddSlideMenuOpen((v) => !v)}
                    className="h-5 w-5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] text-[10px] flex items-center justify-center cursor-pointer"
                  >
                    ▾
                  </button>
                </div>

                {addSlideMenuOpen && (
                  <div
                    data-testid="deck-add-slide-menu"
                    className="absolute left-2 right-2 top-10 rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-xl p-1.5 z-40 space-y-0.5 max-h-72 overflow-y-auto"
                  >
                    {DECK_LAYOUT_META.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`deck-add-layout-${item.id}`}
                        onClick={() => {
                          setAddSlideMenuOpen(false);
                          handleAddSlide(item.id);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-[7px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] cursor-pointer"
                      >
                        <div className="font-semibold">{item.label}</div>
                      </button>
                    ))}
                  </div>
                )}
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
                className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-2"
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
                          className="h-1.5 -my-0.5 rounded-full bg-[#2563eb] shadow-xs transition-all"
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
                        className={`w-full text-left p-2 rounded-[10px] border transition-all cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'opacity-45 border-[#2563eb] border-dashed'
                            : isSelected
                            ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                            : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#737373]'
                        } ${slide.hidden ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-center justify-between font-mono text-[9.5px] opacity-60 mb-1">
                          <span>{String(idx + 1).padStart(2, '0')}</span>
                          <span className="uppercase">{slide.layout}</span>
                        </div>
                        <div
                          className={`rounded-[6px] border px-2 py-2 text-[11px] font-semibold leading-tight line-clamp-2 ${
                            slide.surface === 'ink'
                              ? 'bg-[#0a0a0b] text-[#ffffff] border-[#2a2a2e]'
                              : slide.surface === 'cream'
                              ? 'bg-[#f7f7f5] text-[#000000] border-[#e6e6e6]'
                              : 'bg-[#ffffff] text-[#000000] border-[#e6e6e6]'
                          }`}
                        >
                          {slide.title}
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
                      className="h-1.5 -my-0.5 rounded-full bg-[#2563eb] shadow-xs transition-all"
                    />
                  )}
              </div>
            </aside>

            {/* CENTER STAGE (EDIT OR SPEAKER NOTES MODE) */}
            {activeSlide && (
              <div className="flex-1 min-w-0 overflow-y-auto bg-[#f7f7f5] dark:bg-[#0a0a0b] p-4 sm:p-8 flex flex-col items-center gap-5">
                {/* Format Toggle (16:9 Fixed Slide vs Fluid Card Scroll) + Brand Kit quick info */}
                <div className="w-full max-w-4xl flex items-center justify-between gap-2 text-[11.5px]">
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                    {activeSlide.status || 'draft'} · {activeSlide.owner || 'Team'}
                    {deckState.brandKit.locked ? ' · Brand Locked' : ''}
                  </div>
                  <div className="flex items-center gap-1 p-0.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416]">
                    {(
                      [
                        ['slides', '16:9 Slide'],
                        ['fluid', 'Fluid Card'],
                      ] as const
                    ).map(([fmt, label]) => (
                      <button
                        key={fmt}
                        type="button"
                        data-testid={`deck-format-${fmt}`}
                        onClick={() => commitDeckState({ ...deckState, viewFormat: fmt })}
                        className={`h-6 px-2.5 rounded-[6px] text-[11px] font-medium cursor-pointer ${
                          deckState.viewFormat === fmt
                            ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                            : 'opacity-70'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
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
                      <div className="lg:col-span-2 rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-2.5">
                        <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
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
                          className="w-full p-3 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[13.5px] leading-relaxed"
                        />
                      </div>

                      <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                            Walkthrough Chapters ({deckState.walkthroughChapters.length})
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto">
                          {deckState.walkthroughChapters.length === 0 ? (
                            <p className="text-[12px] opacity-60">
                              Click Record in the top bar to log timestamped async walkthrough chapters.
                            </p>
                          ) : (
                            deckState.walkthroughChapters.map((ch) => (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => setActiveSlideId(ch.slideId)}
                                className="w-full text-left px-2.5 py-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] cursor-pointer"
                              >
                                <div className="flex items-center justify-between font-mono text-[10px] opacity-65">
                                  <span>{formatClock(ch.timestampSec)}</span>
                                  <span className="truncate ml-2">{ch.slideTitle}</span>
                                </div>
                                <div className="opacity-80 line-clamp-1 mt-0.5">{ch.note}</div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}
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
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium shadow-lg whitespace-nowrap"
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
      {portalModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setPortalModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-portal-modal-title"
            data-testid="deck-portal-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[14px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <h2 id="deck-portal-modal-title" className="text-[15px] font-semibold">
                Insert Live Calque Portal
              </h2>
              <button
                type="button"
                onClick={() => setPortalModalOpen(false)}
                aria-label="Close portal picker"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>
            <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto text-[13px]">
              {portalBoards.length === 0 ? (
                <p className="opacity-70">
                  Create a Trace, Huddle, Schema, Plan, Frame, Flow, or Atlas board first to embed it live.
                </p>
              ) : (
                portalBoards.map((board) => {
                  const appName = SUB_APP_DEFINITIONS[resolveSceneSubApp(board)].name;
                  return (
                    <div
                      key={board.id}
                      className="rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-60">
                          {appName} · {board.updatedAt}
                        </div>
                        <div className="font-semibold truncate">{board.title}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAttachPortal(board, false)}
                          className="h-7 px-2.5 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium cursor-pointer"
                        >
                          Embed Here
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAttachPortal(board, true)}
                          className="h-7 px-2.5 rounded-[7px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold cursor-pointer"
                        >
                          New Slide
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI STORYTELLER MODAL */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-ai-title"
            data-testid="deck-ai-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[14px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconSpark size={16} />
                <h2 id="deck-ai-title" className="text-[15px] font-semibold">
                  AI Workspace Storyteller
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                aria-label="Close AI storyteller"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-[13px] max-h-[75vh] overflow-y-auto">
              <label className="block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                  Executive Brief / PRD / Meeting Notes
                </span>
                <textarea
                  rows={3}
                  data-testid="deck-ai-brief-input"
                  value={aiBrief}
                  onChange={(e) => setAiBrief(e.target.value)}
                  placeholder="Describe the narrative, target audience, KPIs, or paste your PRD summary…"
                  className="w-full p-2.5 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12.5px]"
                />
              </label>

              {portalBoards.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                    Include Live Workspace Boards ({aiSelectedBoardIds.length || `auto ${Math.min(8, portalBoards.length)}`})
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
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
                          className={`h-7 px-2.5 rounded-[7px] border text-[11.5px] cursor-pointer ${
                            active
                              ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent font-semibold'
                              : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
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
                <div className="rounded-[8px] border border-[#dc2626] bg-[#fef2f2] text-[#991b1b] px-3 py-2 text-[12px]">
                  {aiError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="deck-ai-gemini-btn"
                  disabled={aiGenerating}
                  onClick={() => void handleRunGeminiStoryteller()}
                  className="h-10 rounded-[9px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold cursor-pointer disabled:opacity-45"
                >
                  {aiGenerating ? 'Synthesizing…' : 'Generate with Gemini AI'}
                </button>
                <button
                  type="button"
                  data-testid="deck-ai-compile-btn"
                  onClick={handleQuickWorkspaceDeck}
                  className="h-10 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] font-semibold cursor-pointer"
                >
                  Instant Board Compile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT & IMPORT MODAL (.PPTX, HTML, PDF, MARKDOWN) */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deck-export-title"
            data-testid="deck-export-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[14px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <h2 id="deck-export-title" className="text-[15px] font-semibold">
                Export &amp; Import Deck Formats
              </h2>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                aria-label="Close export modal"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-[13px] overflow-y-auto">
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
                className="w-full h-10 px-4 rounded-[9px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold flex items-center justify-between cursor-pointer"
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
                className="w-full h-10 px-4 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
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
                className="w-full h-10 px-4 rounded-[9px] border border-[#000000] dark:border-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-semibold flex items-center justify-between cursor-pointer"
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
                  className="h-9 px-3 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between text-[12px] cursor-pointer"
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
                  className="h-9 px-3 rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between text-[12px] cursor-pointer"
                >
                  <span>Markdown Handout (.md)</span>
                  <IconDownload size={13} />
                </button>
              </div>

              {/* PPTX & Markdown Import */}
              <div className="pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-65">
                  Import .PPTX or Markdown Slides
                </div>
                <label className="block rounded-[9px] border border-dashed border-[#d4d4d8] dark:border-[#3f3f46] p-3 text-center cursor-pointer hover:border-[#000000] dark:hover:border-[#ffffff]">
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
                  className="w-full p-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px]"
                />
                <button
                  type="button"
                  data-testid="deck-import-md-btn"
                  disabled={!mdImportDraft.trim()}
                  onClick={() => handleImportMarkdown(mdImportDraft)}
                  className="w-full h-9 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] font-semibold text-[12px] disabled:opacity-45 cursor-pointer"
                >
                  Import Markdown Outline into Deck
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
