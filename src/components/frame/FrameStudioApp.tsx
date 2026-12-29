import { Instrument } from '../icons/Instrument';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './frame-workbench.css';
import {
  Image as ImageIcon,
  MessageSquare,
  Minus,
  MousePointerClick,
  PanelTop,
  Plus,
  SquareDashed,
  Star,
  Type as TypeIcon,
} from 'lucide-react';
import { StudioSymbol } from '../icons/StudioSymbol';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  DEVICE_PRESETS,
  DevicePresetId,
  FrameAiEditPatch,
  FrameAiPatchResult,
  FrameAlignAction,
  FrameArtboard,
  FrameLayoutMode,
  FrameNode,
  FrameNodeType,
  FramePrototypeVariable,
  FrameState,
  UI_COMPONENT_KIT,
  FrameStudioMode,
  GeminiFrameScreenInput,
  PrototypeComment,
  PrototypeEdge,
  alignArtboardNodes,
  applyFrameAiEditPatch,
  arrangeArtboardsGrid,
  auditArtboardAccessibility,
  bringNodeToFront,
  buildArtboardsFromGeminiPayload,
  captureArtboardBaseline,
  createFloraExhibitionFrameState,
  createInstanceFromMaster,
  createNodeFromKit,
  detachComponentInstance,
  distributeArtboardNodes,
  duplicateArtboardNode,
  duplicateArtboardResponsivePair,
  emitArtboardReactTailwind,
  emitArtboardSpecMarkdown,
  emitArtboardSvg,
  emitNodeHtmlCss,
  emitStandaloneHtmlPrototype,
  exportTokensToW3cJson,
  extractWorkspaceContextForFrame,
  findMatchingNodeRefs,
  generateAiUiFlow,
  getNextArtboardPrefixNumber,
  getNodeTailwindClasses,
  groupArtboardNodes,
  hydrateFrameState,
  moveLayerInStack,
  moveNodeBetweenArtboards,
  promoteNodeToMaster,
  propagateMasterToInstances,
  reflowArtboardToPreset,
  reorderArtboardNode,
  reorderNodeByDropPosition,
  resetInstanceOverrides,
  resizeArtboardWidthWithReflow,
  rotateArtboardOrientation,
  syncFrameToPreviewElements,
} from '../../utils/frameEngine';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { CrossAppBridgeId } from '../../utils/crossAppBridgeEngine';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconCopy,
  IconDownload,
  IconFrame,
  IconGridPattern,
  IconHand,
  IconLayers,
  IconMoreHorizontal,
  IconSearch,
  IconSelect,
  IconSidebarRight,
  IconMoon,
  IconPlay,
  IconPlus,
  IconRedo,
  IconSpark,
  IconSun,
  IconUndo,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { FrameContextMenuAction, FrameStageCanvas } from './FrameStageCanvas';
import { FrameInspectorPanel, exportNodeAssetSlice } from './FrameInspectorPanel';
import { FramePrototypePlayer } from './FramePrototypePlayer';
import { FrameTokensDrawer } from './FrameTokensDrawer';
import { FrameAccessibilityPanel } from './FrameAccessibilityPanel';
import { FrameLeftRail } from './FrameLeftRail';
import { FrameAiCommandBar, FrameVariantOption } from './FrameAiCommandBar';
import { FrameCommandPalette, FrameQuickAction } from './FrameCommandPalette';
import { FrameImportCodeModal } from './FrameImportCodeModal';
import { FrameTemplatesModal } from './FrameTemplatesModal';
import {
  addFramePage,
  applyNestedLayoutToArtboard,
  buildFrameAiContextPacket,
  emitFigmaReadyHtmlBundle,
  ensureFramePages,
  generateDesignMdFromState,
  getVisibleArtboardsForPage,
  instantiateFrameTemplate,
  reparentNodeInArtboard,
  unwrapContainer,
  wrapNodesInContainer,
} from '../../utils/frameStudioPro';
import { summarizeBoardForMcp } from '../../utils/mcpSuiteEngine';
import { StudioTopBar } from '../ui/StudioTopBar';
import { StudioFileNavigation } from '../ui/StudioFileNavigation';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { StudioBrandGraphButton } from '../studio/StudioBrandGraphButton';
import {
  Button,
  Dialog,
  EmptyState,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb, CalqueCheckbox, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { ErrorState } from '../ui/ErrorState';
import { playTactileSound } from '../../utils/tactileSound';

export interface FrameStudioAppProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onUpdateScene: (updated: SceneDocument) => void;
  onSwitchScene: (sceneId: string) => void;
  onCreateFrameBoard: () => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  currentUserName: string;
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  onPromoteBoard?: (bridgeId: CrossAppBridgeId) => void;
}

const MODE_TABS: { id: FrameStudioMode; label: string; shortcut: string }[] = [
  { id: 'design', label: 'Design', shortcut: '1' },
  { id: 'prototype', label: 'Prototype', shortcut: '2' },
  { id: 'inspect', label: 'Dev Inspect', shortcut: '3' },
];

function triggerDownload(filename: string, content: string, mime: string) {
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

export function FrameStudioApp({
  scene,
  allScenes,
  onUpdateScene,
  onSwitchScene,
  onCreateFrameBoard,
  onBackToWorkspace,
  onBackToMarketing,
  appTheme,
  onToggleTheme,
  currentUserName,
  localSaveStatus,
  cloudSyncStatus,
  onPromoteBoard,
}: FrameStudioAppProps) {
  const [frameState, setFrameState] = useState<FrameState>(() => hydrateFrameState(scene));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [selectedArtboardId, setSelectedArtboardId] = useState<string | null>(
    () => hydrateFrameState(scene).artboards[0]?.id || null
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [canvasBackgroundSelected, setCanvasBackgroundSelected] = useState(false);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [stageScrollTarget, setStageScrollTarget] = useState<{
    artboardId: string;
    nonce: number;
  } | null>(null);
  const [highlightedNodeKeys, setHighlightedNodeKeys] = useState<Set<string>>(new Set());
  const [wiringSource, setWiringSource] = useState<{ artboardId: string; nodeId: string } | null>(
    null
  );

  // Panels & Modals
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [tokensDrawerOpen, setTokensDrawerOpen] = useState(false);
  const [a11yDrawerOpen, setA11yDrawerOpen] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('Subscription Checkout & Receipt');
  const [aiPreset, setAiPreset] = useState<DevicePresetId>('mobile');
  const [aiSketchDataUrl, setAiSketchDataUrl] = useState<string | null>(null);
  const [aiSketchName, setAiSketchName] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiIncludeStateMatrix, setAiIncludeStateMatrix] = useState(true);
  const [aiCopyLoading, setAiCopyLoading] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [pendingAiPatch, setPendingAiPatch] = useState<FrameAiPatchResult | null>(null);
  const [pendingVariants, setPendingVariants] = useState<FrameVariantOption[] | null>(null);
  const [regenNodeLoading, setRegenNodeLoading] = useState(false);
  const [extractingRefId, setExtractingRefId] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [importCodeModalOpen, setImportCodeModalOpen] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [stageTool, setStageTool] = useState<'select' | 'hand'>('select');
  const [showAssistant, setShowAssistant] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [artboardThemeMode, setArtboardThemeMode] = useState<'auto' | 'light' | 'dark'>('auto');
  const [undoStack, setUndoStack] = useState<Array<{ state: FrameState; title: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ state: FrameState; title: string }>>([]);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [copiedBundle, setCopiedBundle] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sceneIdRef = useRef(scene.id);
  const isEditingTitleRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const aiCommandInputRef = useRef<HTMLInputElement | null>(null);
  const refFileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileLayersTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileInspectorTriggerRef = useRef<HTMLButtonElement>(null);
  const assistantTriggerRef = useRef<HTMLButtonElement>(null);
  const assistantOpen = showAssistant || copilotLoading || Boolean(copilotError || pendingAiPatch || pendingVariants);

  const openAssistant = () => {
    setShowAssistant(true);
    window.requestAnimationFrame(() => aiCommandInputRef.current?.focus());
  };

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = hydrateFrameState(scene);
      setFrameState(hydrated);
      setTitleDraft(scene.title);
      setSelectedArtboardId(hydrated.artboards[0]?.id || null);
      setSelectedNodeId(null);
      setSelectedNodeIds([]);
      setCanvasBackgroundSelected(false);
      setHighlightedNodeKeys(new Set());
      setWiringSource(null);
      setUndoStack([]);
      setRedoStack([]);
      setPendingAiPatch(null);
      setPendingVariants(null);
      setCopilotError(null);
    }
  }, [scene]);

  useEffect(() => {
    if (!isEditingTitleRef.current) {
      setTitleDraft(scene.title);
    }
  }, [scene.title]);

  useEffect(() => {
    document.title = `Calque Frame — ${scene.title}`;
  }, [scene.title]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const applySceneSnapshot = useCallback(
    (nextState: FrameState, nextTitle: string) => {
      setFrameState(nextState);
      const previewElements = syncFrameToPreviewElements(nextTitle, nextState);
      onUpdateScene({
        ...scene,
        title: nextTitle,
        updatedAt: 'Just now',
        elements: previewElements,
        studioData: {
          ...(scene.studioData || {}),
          frame: nextState,
        },
      });
    },
    [onUpdateScene, scene]
  );

  const commitFrameState = useCallback(
    (nextState: FrameState, overrideTitle?: string, options?: { skipHistory?: boolean }) => {
      const nextTitle = overrideTitle !== undefined ? overrideTitle : scene.title;
      if (!options?.skipHistory) {
        setUndoStack((prev) => [...prev.slice(-39), { state: frameState, title: scene.title }]);
        setRedoStack([]);
      }
      applySceneSnapshot(nextState, nextTitle);
    },
    [applySceneSnapshot, frameState, scene.title]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), { state: frameState, title: scene.title }]);
    applySceneSnapshot(prev.state, prev.title);
    showToast('Undid last change');
  }, [applySceneSnapshot, frameState, scene.title, showToast, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), { state: frameState, title: scene.title }]);
    applySceneSnapshot(next.state, next.title);
    showToast('Redid change');
  }, [applySceneSnapshot, frameState, redoStack, scene.title, showToast]);

  const workspaceContext = useMemo(
    () => extractWorkspaceContextForFrame(allScenes),
    [allScenes]
  );

  const effectiveStageState = useMemo<FrameState>(() => {
    const base = frameState.tokens;
    const explicitMode = base.activeMode || base.previewMode || 'light';
    if (artboardThemeMode === 'light') {
      return {
        ...frameState,
        tokens: { ...base, activeMode: 'light', previewMode: 'light' },
      };
    }
    if (artboardThemeMode === 'dark') {
      return {
        ...frameState,
        tokens: { ...base, activeMode: 'dark', previewMode: 'dark' },
      };
    }
    if (appTheme === 'dark' && explicitMode === 'light') {
      return {
        ...frameState,
        tokens: { ...base, activeMode: 'dark', previewMode: 'dark' },
      };
    }
    return frameState;
  }, [appTheme, artboardThemeMode, frameState]);

  const effectiveArtboardIsDark =
    (effectiveStageState.tokens.activeMode || effectiveStageState.tokens.previewMode || 'light') === 'dark';

  const handleToggleArtboardTheme = useCallback(() => {
    setArtboardThemeMode((prev) => {
      if (prev === 'auto') return effectiveArtboardIsDark ? 'light' : 'dark';
      return prev === 'dark' ? 'light' : 'dark';
    });
  }, [effectiveArtboardIsDark]);

  const triggerScrollToArtboard = useCallback((artboardId: string) => {
    setStageScrollTarget({ artboardId, nonce: Date.now() });
  }, []);

  const selectedArtboard = useMemo(
    () =>
      frameState.artboards.find((a) => a.id === selectedArtboardId) ||
      frameState.artboards[0] ||
      null,
    [frameState.artboards, selectedArtboardId]
  );

  const selectedNode = useMemo(
    () =>
      selectedArtboard && selectedNodeId
        ? selectedArtboard.nodes.find((n) => n.id === selectedNodeId) || null
        : null,
    [selectedArtboard, selectedNodeId]
  );

  const handleSelectArtboard = useCallback(
    (abId: string, shouldScroll = false) => {
      setSelectedArtboardId(abId);
      setSelectedNodeId(null);
      setSelectedNodeIds([]);
      setCanvasBackgroundSelected(false);
      setSelectedEdgeId(null);
      setHighlightedNodeKeys(new Set());
      if (shouldScroll) triggerScrollToArtboard(abId);
    },
    [triggerScrollToArtboard]
  );

  const handleSelectNode = useCallback(
    (abId: string, nodeId: string, additive = false) => {
      if (additive && abId === selectedArtboard?.id) {
        const base =
          selectedNodeIds.length > 0
            ? selectedNodeIds
            : selectedNodeId
            ? [selectedNodeId]
            : [];
        const exists = base.includes(nodeId);
        const nextIds = exists ? base.filter((id) => id !== nodeId) : [...base, nodeId];
        setSelectedNodeIds(nextIds);
        setSelectedNodeId(nextIds[nextIds.length - 1] || null);
        setCanvasBackgroundSelected(false);
        setSelectedEdgeId(null);
        return;
      }
      setSelectedArtboardId(abId);
      setSelectedNodeId(nodeId);
      setSelectedNodeIds([nodeId]);
      setCanvasBackgroundSelected(false);
      setSelectedEdgeId(null);
      setHighlightedNodeKeys(new Set());
    },
    [selectedArtboard?.id, selectedNodeId, selectedNodeIds]
  );

  const handleSelectCanvasBackground = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    setCanvasBackgroundSelected(true);
    setHighlightedNodeKeys(new Set());
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl+Enter Play, Cmd+D/G/Alt+K, Delete, Shift+2/R/A, Arrow nudge, 1-3, T/A/G, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.defaultPrevented) return;

      if (e.key === 'Escape') {
        if (playerOpen) setPlayerOpen(false);
        else if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (tokensDrawerOpen) setTokensDrawerOpen(false);
        else if (a11yDrawerOpen) setA11yDrawerOpen(false);
        else if (wiringSource) setWiringSource(null);
        else if (mobileInspectorOpen && mobileInspectorTriggerRef.current?.offsetWidth) {
          setMobileInspectorOpen(false);
          mobileInspectorTriggerRef.current.focus();
        } else if (mobileRailOpen && mobileLayersTriggerRef.current?.offsetWidth) {
          setMobileRailOpen(false);
          mobileLayersTriggerRef.current.focus();
        } else if (showAssistant && [assistantTriggerRef.current, aiCommandInputRef.current].includes(document.activeElement as HTMLInputElement)) {
          setShowAssistant(false);
          assistantTriggerRef.current?.focus();
        }
        else if (selectedNodeId || selectedNodeIds.length > 0) {
          setSelectedNodeId(null);
          setSelectedNodeIds([]);
        } else {
          setCanvasBackgroundSelected(true);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !editing) {
        e.preventDefault();
        setPlayerOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        openAssistant();
        return;
      }

      if (!editing && !playerOpen && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (!editing && !playerOpen && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && !editing && !playerOpen && selectedArtboard) {
        const lower = e.key.toLowerCase();
        if (lower === 'd' && selectedNodeId) {
          e.preventDefault();
          const dup = duplicateArtboardNode(selectedArtboard, selectedNodeId);
          if (dup) {
            commitFrameState({
              ...frameState,
              artboards: frameState.artboards.map((ab) =>
                ab.id === selectedArtboard.id ? dup.artboard : ab
              ),
            });
            setSelectedNodeId(dup.duplicatedNode.id);
            setSelectedNodeIds([dup.duplicatedNode.id]);
            showToast('Duplicated element');
          }
          return;
        }
        if (lower === 'k' && e.altKey && selectedNodeId) {
          e.preventDefault();
          const res = promoteNodeToMaster(frameState, selectedArtboard.id, selectedNodeId);
          if (res) {
            commitFrameState(res.state);
            showToast(`Created Master Component: ${res.master.name}`);
          }
          return;
        }
        if (lower === 'g') {
          const ids =
            selectedNodeIds.length > 0
              ? selectedNodeIds
              : selectedNodeId
              ? [selectedNodeId]
              : [];
          if (ids.length >= 1) {
            e.preventDefault();
            const grouped = groupArtboardNodes(selectedArtboard, ids);
            commitFrameState({
              ...frameState,
              artboards: frameState.artboards.map((ab) =>
                ab.id === selectedArtboard.id ? grouped : ab
              ),
            });
            showToast('Grouped selection');
            return;
          }
        }
      }

      if (editing || e.metaKey || e.ctrlKey || e.altKey || playerOpen) return;

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !aiModalOpen &&
        !exportModalOpen &&
        selectedArtboard &&
        (selectedNodeIds.length > 0 || selectedNodeId)
      ) {
        e.preventDefault();
        const toDelete = new Set(
          selectedNodeIds.length > 0 ? selectedNodeIds : selectedNodeId ? [selectedNodeId] : []
        );
        const nextArtboards = frameState.artboards.map((ab) => {
          if (ab.id !== selectedArtboard.id) return ab;
          const trimmed = { ...ab, nodes: ab.nodes.filter((n) => !toDelete.has(n.id)) };
          return applyNestedLayoutToArtboard(trimmed);
        });
        const nextEdges = frameState.edges.filter(
          (ed) => !(ed.sourceArtboardId === selectedArtboard.id && toDelete.has(ed.sourceNodeId))
        );
        setSelectedNodeId(null);
        setSelectedNodeIds([]);
        setSelectedEdgeId(null);
        commitFrameState({ ...frameState, artboards: nextArtboards, edges: nextEdges });
        showToast(toDelete.size > 1 ? `Deleted ${toDelete.size} elements` : 'Element deleted');
        return;
      }

      // Pixel nudge with Arrow keys (1px or 10px with Shift)
      if (
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight') &&
        !aiModalOpen &&
        !exportModalOpen &&
        selectedArtboard &&
        (selectedNodeIds.length > 0 || selectedNodeId)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const activeIds = new Set(
          selectedNodeIds.length > 0 ? selectedNodeIds : selectedNodeId ? [selectedNodeId] : []
        );
        const nextArtboards = frameState.artboards.map((ab) => {
          if (ab.id !== selectedArtboard.id) return ab;
          return {
            ...ab,
            nodes: ab.nodes.map((n) => {
              if (!activeIds.has(n.id) || n.locked) return n;
              return {
                ...n,
                x: Math.max(0, Math.min(ab.width - n.width, n.x + dx)),
                y: Math.max(0, Math.min(ab.height - n.height, n.y + dy)),
              };
            }),
          };
        });
        commitFrameState({ ...frameState, artboards: nextArtboards });
        return;
      }

      // Shift+R Rulers, Shift+2 Zoom to selection, Shift+A Auto-Layout
      if (e.shiftKey && (e.key === 'R' || e.key === 'r')) {
        e.preventDefault();
        const nextRulers = !(frameState.showRulers ?? false);
        commitFrameState({ ...frameState, showRulers: nextRulers });
        showToast(nextRulers ? 'Viewport rulers enabled' : 'Viewport rulers hidden');
        return;
      }
      if (e.shiftKey && (e.key === '@' || e.code === 'Digit2') && selectedArtboard) {
        e.preventDefault();
        const nextZoom = selectedNode ? 1.15 : 1;
        commitFrameState({ ...frameState, zoom: nextZoom });
        triggerScrollToArtboard(selectedArtboard.id);
        showToast('Zoomed to selection');
        return;
      }
      if (e.shiftKey && (e.key === 'A' || e.key === 'a') && selectedArtboard) {
        e.preventDefault();
        const nextArtboards = frameState.artboards.map((ab) =>
          ab.id === selectedArtboard.id
            ? applyNestedLayoutToArtboard({ ...ab, layoutMode: 'auto-vertical' })
            : ab
        );
        commitFrameState({ ...frameState, artboards: nextArtboards });
        showToast('Wrapped screen in vertical auto-layout');
        return;
      }

      const byKey: Record<string, FrameStudioMode> = {
        '1': 'design',
        '2': 'prototype',
        '3': 'inspect',
      };
      const nextMode = byKey[e.key];
      if (nextMode && nextMode !== frameState.mode) {
        e.preventDefault();
        commitFrameState({ ...frameState, mode: nextMode });
        return;
      }
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setA11yDrawerOpen(false);
        setTokensDrawerOpen((v) => !v);
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setTokensDrawerOpen(false);
        setA11yDrawerOpen((v) => !v);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        commitFrameState({ ...frameState, showLayoutGrid: !frameState.showLayoutGrid });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    a11yDrawerOpen,
    aiModalOpen,
    canvasBackgroundSelected,
    commitFrameState,
    exportModalOpen,
    frameState,
    mobileInspectorOpen,
    mobileRailOpen,
    playerOpen,
    showAssistant,
    selectedArtboard,
    selectedNode,
    selectedNodeId,
    selectedNodeIds,
    showToast,
    tokensDrawerOpen,
    triggerScrollToArtboard,
    wiringSource,
  ]);

  const frameBoards = useMemo(
    () => allScenes.filter((s) => !s.isTrashed && resolveSceneSubApp(s) === 'frame'),
    [allScenes]
  );

  const activeA11ySummary = useMemo(
    () => (selectedArtboard ? auditArtboardAccessibility(selectedArtboard, frameState.tokens) : null),
    [frameState.tokens, selectedArtboard]
  );

  const handleSetMode = (mode: FrameStudioMode) => {
    setWiringSource(null);
    commitFrameState({ ...frameState, mode });
  };

  const handleCommitTitle = () => {
    const trimmed = titleDraft.trim() || 'Untitled Frame';
    setTitleDraft(trimmed);
    if (trimmed !== scene.title) {
      commitFrameState(frameState, trimmed);
    }
  };

  const handleAddArtboard = (preset: DevicePresetId) => {
    const spec = DEVICE_PRESETS[preset];
    const maxRight = frameState.artboards.reduce((m, a) => Math.max(m, a.x + a.width), 0);
    const num = String(getNextArtboardPrefixNumber(frameState.artboards)).padStart(2, '0');
    const newAb: FrameArtboard = {
      id: `ab_${Date.now().toString(36)}`,
      name: `${num} · ${preset === 'mobile' ? 'Mobile' : preset === 'tablet' ? 'Tablet' : 'Desktop'} Screen`,
      preset,
      x: maxRight + 64,
      y: 40,
      width: spec.width,
      height: spec.height,
      layoutMode: 'free',
      gap: 16,
      padding: 24,
      devStatus: 'draft',
      nodes: [
        {
          id: `fn_nav_${Date.now().toString(36)}`,
          type: 'navbar',
          label: 'New Screen',
          sublabel: spec.shortLabel,
          x: 24,
          y: 24,
          width: spec.width - 48,
          height: 48,
          variant: 'surface',
          radius: frameState.tokens.radiusScale,
          padding: 12,
          fontSize: 13,
          fontWeight: 'semibold',
        },
      ],
    };
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, newAb],
    });
    setSelectedArtboardId(newAb.id);
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setCanvasBackgroundSelected(false);
    showToast(`Added ${spec.shortLabel} artboard`);
  };

  const handleInsertComponent = (kitType: FrameNodeType) => {
    if (!selectedArtboard) return;
    const newNode = createNodeFromKit(kitType, selectedArtboard, frameState.gridSize);
    const nextArtboards = frameState.artboards.map((ab) => {
      if (ab.id !== selectedArtboard.id) return ab;
      const updated = { ...ab, nodes: [...ab.nodes, newNode] };
      return applyNestedLayoutToArtboard(updated);
    });
    commitFrameState({ ...frameState, artboards: nextArtboards });
    setSelectedNodeId(newNode.id);
    setSelectedNodeIds([newNode.id]);
    setCanvasBackgroundSelected(false);
    showToast(`Inserted ${newNode.type}`);
  };

  const handleUpdateArtboard = (artboardId: string, patch: Partial<FrameArtboard>) => {
    const nextArtboards = frameState.artboards.map((ab) => {
      if (ab.id !== artboardId) return ab;
      const merged = { ...ab, ...patch };
      return merged.layoutMode !== 'free' && (patch.gap !== undefined || patch.padding !== undefined)
        ? applyNestedLayoutToArtboard(merged)
        : merged;
    });
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleApplyLayoutMode = (
    artboardId: string,
    mode: FrameLayoutMode,
    gridColumns?: 1 | 2 | 3 | 4
  ) => {
    const nextArtboards = frameState.artboards.map((ab) => {
      if (ab.id !== artboardId) return ab;
      const updated: FrameArtboard = {
        ...ab,
        layoutMode: mode,
        gridColumns: gridColumns || ab.gridColumns || 2,
      };
      return mode === 'free' ? applyNestedLayoutToArtboard(updated) : applyNestedLayoutToArtboard(updated);
    });
    commitFrameState({ ...frameState, artboards: nextArtboards });
    showToast(`Layout switched to ${mode}`);
  };

  const handleCaptureBaseline = (artboardId: string) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? captureArtboardBaseline(ab) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
    showToast('Captured Ready-for-Dev baseline snapshot');
  };

  const handleReflowArtboard = (artboardId: string, targetPreset: DevicePresetId) => {
    const src = frameState.artboards.find((a) => a.id === artboardId);
    if (!src) return;
    const reflowed = reflowArtboardToPreset(src, targetPreset, frameState.artboards);
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, reflowed],
    });
    setSelectedArtboardId(reflowed.id);
    setSelectedNodeId(null);
    showToast(`Created ${targetPreset} responsive reflow`);
  };

  const handleSetStartScreen = (artboardId: string) => {
    const nextArtboards = frameState.artboards.map((ab) => ({
      ...ab,
      isStartScreen: ab.id === artboardId,
    }));
    commitFrameState({ ...frameState, artboards: nextArtboards });
    showToast('Updated flow start screen');
  };

  const handleDeleteArtboard = (artboardId: string) => {
    if (frameState.artboards.length <= 1) return;
    const nextArtboards = frameState.artboards.filter((a) => a.id !== artboardId);
    const nextEdges = frameState.edges.filter(
      (e) => e.sourceArtboardId !== artboardId && e.targetArtboardId !== artboardId
    );
    if (!nextArtboards.some((a) => a.isStartScreen)) {
      nextArtboards[0] = { ...nextArtboards[0], isStartScreen: true };
    }
    commitFrameState({ ...frameState, artboards: nextArtboards, edges: nextEdges });
    setSelectedArtboardId(nextArtboards[0]?.id || null);
    setSelectedNodeId(null);
    showToast('Artboard removed');
  };

  const handleUpdateNode = (artboardId: string, nodeId: string, patch: Partial<FrameNode>) => {
    const nextArtboards = frameState.artboards.map((ab) => {
      if (ab.id !== artboardId) return ab;
      const updated = {
        ...ab,
        nodes: ab.nodes.map((n) => {
          if (n.id !== nodeId) return n;
          const nextOverrides = new Set(n.instanceOverrides || []);
          if (n.masterId && !n.isMaster) {
            const overrideKeys = [
              'label',
              'sublabel',
              'stateVariant',
              'variant',
              'sizeVariant',
              'fill',
              'textColor',
              'strokeColor',
              'strokeWidth',
              'radius',
              'cornerRadii',
              'padding',
              'fontSize',
              'fontWeight',
              'fontFamily',
              'lineHeight',
              'letterSpacing',
              'shadow',
              'customShadow',
            ] as const;
            for (const key of overrideKeys) {
              if (patch[key] !== undefined) nextOverrides.add(key);
            }
          }
          return {
            ...n,
            ...patch,
            ...(n.masterId && !n.isMaster && nextOverrides.size > 0
              ? { instanceOverrides: Array.from(nextOverrides) }
              : {}),
          };
        }),
      };
      return patch.height !== undefined ||
        patch.width !== undefined ||
        patch.hidden !== undefined ||
        patch.sizingH !== undefined ||
        patch.sizingV !== undefined
        ? applyNestedLayoutToArtboard(updated)
        : updated;
    });
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleDeleteNode = (artboardId: string, nodeId: string) => {
    const nextArtboards = frameState.artboards.map((ab) => {
      if (ab.id !== artboardId) return ab;
      const trimmed = { ...ab, nodes: ab.nodes.filter((n) => n.id !== nodeId) };
      return applyNestedLayoutToArtboard(trimmed);
    });
    const nextEdges = frameState.edges.filter(
      (e) => !(e.sourceArtboardId === artboardId && e.sourceNodeId === nodeId)
    );
    setSelectedNodeId(null);
    setSelectedNodeIds((prev) => prev.filter((id) => id !== nodeId));
    setSelectedEdgeId(null);
    commitFrameState({ ...frameState, artboards: nextArtboards, edges: nextEdges });
    showToast('Element deleted');
  };

  const handleReorderNode = (artboardId: string, nodeId: string, direction: 'up' | 'down') => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? reorderArtboardNode(ab, nodeId, direction) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleMoveLayerStack = (
    artboardId: string,
    sourceNodeId: string,
    targetNodeId: string
  ) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? moveLayerInStack(ab, sourceNodeId, targetNodeId) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleAlignNodes = (
    artboardId: string,
    nodeIds: string[],
    align: FrameAlignAction
  ) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? alignArtboardNodes(ab, nodeIds, align) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
    showToast(`Aligned ${align}`);
  };

  const handleDistributeNodes = (
    artboardId: string,
    nodeIds: string[],
    mode: 'horizontal' | 'vertical' | 'tidy'
  ) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? distributeArtboardNodes(ab, nodeIds, mode) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
    showToast(mode === 'tidy' ? 'Tidied selection' : `Distributed ${mode}`);
  };

  const handleReorderDragNode = (
    artboardId: string,
    nodeId: string,
    centerX: number,
    centerY: number
  ) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? reorderNodeByDropPosition(ab, nodeId, centerX, centerY) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleMoveNodeBetweenArtboards = (
    sourceArtboardId: string,
    targetArtboardId: string,
    nodeId: string,
    dropX: number,
    dropY: number
  ) => {
    const nextState = moveNodeBetweenArtboards(
      frameState,
      sourceArtboardId,
      targetArtboardId,
      nodeId,
      dropX,
      dropY
    );
    commitFrameState(nextState);
    setSelectedArtboardId(targetArtboardId);
    setSelectedNodeId(nodeId);
    setSelectedNodeIds([nodeId]);
    showToast('Moved element to target artboard');
  };

  const handleResizeArtboardWidth = (artboardId: string, nextWidth: number) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? resizeArtboardWidthWithReflow(ab, nextWidth) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleRotateArtboard = (artboardId: string) => {
    const nextArtboards = frameState.artboards.map((ab) =>
      ab.id === artboardId ? rotateArtboardOrientation(ab) : ab
    );
    commitFrameState({ ...frameState, artboards: nextArtboards });
    showToast('Toggled artboard orientation');
  };

  const handleDuplicateNode = (artboardId: string, nodeId: string) => {
    const targetAb = frameState.artboards.find((a) => a.id === artboardId);
    if (!targetAb) return;
    const dup = duplicateArtboardNode(targetAb, nodeId);
    if (!dup) return;
    commitFrameState({
      ...frameState,
      artboards: frameState.artboards.map((ab) => (ab.id === artboardId ? dup.artboard : ab)),
    });
    setSelectedNodeId(dup.duplicatedNode.id);
    setSelectedNodeIds([dup.duplicatedNode.id]);
    showToast('Duplicated element');
  };

  const handlePromoteMaster = (artboardId: string, nodeId: string) => {
    const res = promoteNodeToMaster(frameState, artboardId, nodeId);
    if (!res) return;
    commitFrameState(res.state);
    showToast(`Created Master Component: ${res.master.name}`);
  };

  const handleInsertMasterInstance = (masterId: string) => {
    if (!selectedArtboard) return;
    const res = createInstanceFromMaster(frameState, masterId, selectedArtboard.id);
    if (!res) return;
    commitFrameState(res.state);
    setSelectedNodeId(res.node.id);
    setSelectedNodeIds([res.node.id]);
    showToast('Inserted linked component instance');
  };

  const handlePropagateMaster = (masterId: string, sourceNode?: FrameNode) => {
    const res = propagateMasterToInstances(frameState, masterId, sourceNode);
    commitFrameState(res.state);
    showToast(`Synced Master to ${res.updatedCount} instance${res.updatedCount === 1 ? '' : 's'}`);
  };

  const handleResetInstanceOverrides = (artboardId: string, nodeId: string) => {
    commitFrameState(resetInstanceOverrides(frameState, artboardId, nodeId));
    showToast('Reset instance overrides to Master');
  };

  const handleDetachInstance = (artboardId: string, nodeId: string) => {
    commitFrameState(detachComponentInstance(frameState, artboardId, nodeId));
    showToast('Detached component instance');
  };

  const handleSelectMatchingNodes = (templateNode: FrameNode) => {
    const refs = findMatchingNodeRefs(frameState, templateNode);
    setHighlightedNodeKeys(new Set(refs.map((r) => `${r.artboardId}:${r.nodeId}`)));
    showToast(`Highlighted ${refs.length} matching element${refs.length === 1 ? '' : 's'}`);
  };

  const handleAddGuide = (axis: 'x' | 'y', pos: number) => {
    const nextGuide = { id: `gd_${Date.now().toString(36)}`, axis, pos };
    commitFrameState({
      ...frameState,
      guides: [...(frameState.guides || []), nextGuide],
    });
    showToast(`Added ${axis.toUpperCase()} guide at ${pos}px`);
  };

  const handleRemoveGuide = (guideId: string) => {
    commitFrameState({
      ...frameState,
      guides: (frameState.guides || []).filter((g) => g.id !== guideId),
    });
  };

  const handleContextAction = async (
    action: FrameContextMenuAction,
    artboardId: string,
    nodeId?: string
  ) => {
    const ab = frameState.artboards.find((a) => a.id === artboardId);
    if (!ab) return;
    const targetNode = nodeId ? ab.nodes.find((n) => n.id === nodeId) : undefined;
    if (action === 'auto-layout') {
      handleApplyLayoutMode(artboardId, 'auto-vertical');
      return;
    }
    if (action === 'group') {
      const ids =
        selectedNodeIds.length > 0
          ? selectedNodeIds
          : nodeId
          ? [nodeId]
          : [];
      if (ids.length > 0) {
        const grouped = groupArtboardNodes(ab, ids);
        commitFrameState({
          ...frameState,
          artboards: frameState.artboards.map((item) => (item.id === artboardId ? grouped : item)),
        });
        showToast('Grouped selection');
      }
      return;
    }
    if (!nodeId || !targetNode) return;
    if (action === 'duplicate') handleDuplicateNode(artboardId, nodeId);
    else if (action === 'master') handlePromoteMaster(artboardId, nodeId);
    else if (action === 'bring-front') {
      commitFrameState({
        ...frameState,
        artboards: frameState.artboards.map((item) =>
          item.id === artboardId ? bringNodeToFront(item, nodeId) : item
        ),
      });
      showToast('Brought layer to front');
    } else if (action === 'copy-tailwind') {
      const tw = getNodeTailwindClasses(targetNode, frameState.tokens);
      try {
        await navigator.clipboard.writeText(tw);
      } catch {
        // Clipboard unavailable in headless/restricted context
      }
      showToast('Copied Tailwind classes');
    } else if (action === 'copy-css') {
      const css = emitNodeHtmlCss(targetNode, frameState.tokens);
      try {
        await navigator.clipboard.writeText(css);
      } catch {
        // Clipboard unavailable in headless/restricted context
      }
      showToast('Copied CSS snippet');
    } else if (action === 'delete') {
      handleDeleteNode(artboardId, nodeId);
    }
  };

  const handleUpsertEdge = (edgeInput: Omit<PrototypeEdge, 'id'>, existingEdgeId?: string) => {
    const existing = existingEdgeId
      ? frameState.edges.find((e) => e.id === existingEdgeId)
      : undefined;
    const newId = existing ? existing.id : `pe_${Date.now().toString(36)}`;
    const nextEdges = existing
      ? frameState.edges.map((e) => (e.id === existing.id ? { ...existing, ...edgeInput } : e))
      : [
          ...frameState.edges,
          {
            ...edgeInput,
            id: newId,
          },
        ];
    commitFrameState({ ...frameState, edges: nextEdges });
    setSelectedEdgeId(newId);
    showToast('Prototype transition saved');
  };

  const handleDeleteEdge = (edgeId: string) => {
    commitFrameState({
      ...frameState,
      edges: frameState.edges.filter((e) => e.id !== edgeId),
    });
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
    showToast('Transition removed');
  };

  const handleAddPrototypeVariable = (v: Omit<FramePrototypeVariable, 'id'>) => {
    const nextVar: FramePrototypeVariable = {
      ...v,
      id: `pv_${Date.now().toString(36)}`,
    };
    commitFrameState({
      ...frameState,
      prototypeVariables: [...(frameState.prototypeVariables || []), nextVar],
    });
    showToast(`Added variable ${v.name}`);
  };

  const handleDeletePrototypeVariable = (varId: string) => {
    commitFrameState({
      ...frameState,
      prototypeVariables: (frameState.prototypeVariables || []).filter((v) => v.id !== varId),
    });
  };

  const handleCompleteWiring = (
    targetArtboardId: string,
    overrideSource?: { artboardId: string; nodeId: string }
  ) => {
    const src = overrideSource || wiringSource;
    if (!src) return;
    const matchingExisting = frameState.edges.find(
      (e) =>
        e.sourceArtboardId === src.artboardId &&
        e.sourceNodeId === src.nodeId &&
        e.targetArtboardId === targetArtboardId &&
        e.trigger === 'click'
    );
    handleUpsertEdge(
      {
        sourceArtboardId: src.artboardId,
        sourceNodeId: src.nodeId,
        targetArtboardId,
        trigger: 'click',
        transition: src.artboardId === targetArtboardId ? 'smart-morph' : 'slide-left',
        actionType: 'navigate',
      },
      matchingExisting?.id
    );
    setWiringSource(null);
  };

  const handleAddComment = (comment: Omit<PrototypeComment, 'id'>) => {
    const nextComment: PrototypeComment = {
      ...comment,
      id: `fc_${Date.now().toString(36)}`,
    };
    commitFrameState({
      ...frameState,
      comments: [...frameState.comments, nextComment],
    });
    showToast('Review comment pinned');
  };

  const handleResolveComment = (commentId: string) => {
    commitFrameState({
      ...frameState,
      comments: frameState.comments.map((c) =>
        c.id === commentId ? { ...c, resolved: true } : c
      ),
    });
  };

  const handleSketchFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAiSketchDataUrl(reader.result);
        setAiSketchName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateAiFlowGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() && !aiSketchDataUrl) {
      setAiError('Enter a screen prompt or attach a wireframe image.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const designSystemContext = buildFrameAiContextPacket(scene.title, frameState);
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-generate-flow',
          prompt: aiPrompt.trim(),
          preset: aiPreset,
          includeStateMatrix: aiIncludeStateMatrix,
          workspaceContext,
          designSystemContext,
          imageDataUrl: aiSketchDataUrl || undefined,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        result?: { screens?: GeminiFrameScreenInput[]; summary?: string };
      };
      if (!resp.ok || !data.ok || !Array.isArray(data.result?.screens) || data.result.screens.length === 0) {
        setAiError(data.error || 'Gemini Frame generator unavailable. Use Local Blueprint below.');
        return;
      }
      const built = buildArtboardsFromGeminiPayload(
        data.result.screens,
        frameState.artboards,
        aiPreset
      );
      commitFrameState({
        ...frameState,
        artboards: [...frameState.artboards, ...built.artboards],
        edges: [...frameState.edges, ...built.edges],
      });
      setSelectedArtboardId(built.artboards[0]?.id || null);
      setSelectedNodeId(null);
      setAiModalOpen(false);
      setAiSketchDataUrl(null);
      setAiSketchName(null);
      showToast(`Generated ${built.artboards.length} screens with Gemini`);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Network error reaching Gemini. Use Local Blueprint below.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateLocalFlow = () => {
    const generated = generateAiUiFlow(
      aiPrompt.trim() || 'Product Flow',
      frameState.artboards,
      aiPreset
    );
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, ...generated.artboards],
      edges: [...frameState.edges, ...generated.edges],
    });
    setSelectedArtboardId(generated.artboards[0].id);
    setSelectedNodeId(null);
    setAiModalOpen(false);
    setAiError(null);
    showToast(`Generated ${generated.artboards.length} local blueprint screens`);
  };

  const handleRunAiCopyPolish = async (artboardId: string, mode: 'realistic' | 'stress-de') => {
    const ab = frameState.artboards.find((a) => a.id === artboardId);
    if (!ab) return;
    setAiCopyLoading(true);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-copy-polish',
          mode,
          nodes: ab.nodes.map((n) => ({ id: n.id, type: n.type, label: n.label, sublabel: n.sublabel })),
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        result?: { updates?: { id: string; label: string; sublabel?: string }[] };
      };
      if (!resp.ok || !data.ok || !Array.isArray(data.result?.updates)) {
        showToast(data.error || 'Gemini UX copy rewrite unavailable');
        return;
      }
      const updateMap = new Map(data.result.updates.map((u) => [u.id, u]));
      const nextArtboards = frameState.artboards.map((a) =>
        a.id !== artboardId
          ? a
          : {
              ...a,
              nodes: a.nodes.map((n) => {
                const patch = updateMap.get(n.id);
                return patch ? { ...n, label: patch.label, sublabel: patch.sublabel ?? n.sublabel } : n;
              }),
            }
      );
      commitFrameState({ ...frameState, artboards: nextArtboards });
      showToast(mode === 'stress-de' ? 'Applied German length stress-test' : 'Polished screen UX copy');
    } catch {
      showToast('Could not reach Gemini UX copy service');
    } finally {
      setAiCopyLoading(false);
    }
  };

  const handleCopilotEdit = async (prompt: string) => {
    if (!prompt.trim() || copilotLoading) return;
    setCopilotLoading(true);
    setCopilotError(null);
    try {
      const designSystemContext = buildFrameAiContextPacket(scene.title, frameState);
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-copilot-edit',
          prompt: prompt.trim(),
          targetArtboardId: selectedArtboard?.id || '',
          selectedNodeId: selectedNodeId || '',
          workspaceContext,
          designSystemContext,
          artboards: frameState.artboards.slice(0, 8).map((ab) => ({
            id: ab.id,
            name: ab.name,
            preset: ab.preset,
            nodes: ab.nodes.slice(0, 20).map((n) => ({
              id: n.id,
              type: n.type,
              label: n.label,
              sublabel: n.sublabel,
              variant: n.variant,
            })),
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'AI Frame copilot returned an error.');
      }
      const patched = applyFrameAiEditPatch(
        frameState,
        data.result as FrameAiEditPatch,
        selectedArtboard?.id
      );
      setPendingAiPatch(patched);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'AI Frame copilot edit failed.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleApplyPendingPatch = () => {
    if (!pendingAiPatch) return;
    commitFrameState(pendingAiPatch.state);
    const msg = pendingAiPatch.summary;
    setPendingAiPatch(null);
    showToast(`Applied AI patch: ${msg}`);
  };

  const handleCreateResponsivePair = () => {
    if (!selectedArtboard) return;
    const paired = duplicateArtboardResponsivePair(selectedArtboard, frameState.artboards);
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, paired],
    });
    setSelectedArtboardId(paired.id);
    setSelectedNodeId(null);
    triggerScrollToArtboard(paired.id);
    showToast(`Created responsive pair: ${paired.name}`);
  };

  const handleTidyArtboards = () => {
    if (frameState.artboards.length === 0) return;
    commitFrameState({
      ...frameState,
      artboards: arrangeArtboardsGrid(frameState.artboards),
    });
    showToast(`Tidied ${frameState.artboards.length} artboards into flow grid`);
  };

  const handleCopyArtboardCode = async () => {
    if (!selectedArtboard) return;
    const code = emitArtboardReactTailwind(selectedArtboard, frameState.tokens);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedBundle(true);
      window.setTimeout(() => setCopiedBundle(false), 1800);
      showToast('Copied React + Tailwind code');
    } catch {
      triggerDownload(`${selectedArtboard.id}.tsx`, code, 'text/plain;charset=utf-8');
    }
  };

  const { pages: framePages, activePageId: currentActivePageId } = useMemo(
    () => ensureFramePages(frameState),
    [frameState]
  );
  const visibleArtboards = useMemo(
    () => getVisibleArtboardsForPage(frameState),
    [frameState]
  );

  // Cmd/Ctrl+K or Cmd/Ctrl+/ opens Quick Actions Palette exclusively inside Frame
  useEffect(() => {
    const onPaletteKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || e.key === '/')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onPaletteKey, true);
    return () => window.removeEventListener('keydown', onPaletteKey, true);
  }, []);

  // Add image as Reference Pinboard card
  const addReferenceFromDataUrl = useCallback(
    (imageDataUrl: string, label: string) => {
      const refId = `ref_${Date.now().toString(36)}`;
      const minX = visibleArtboards.reduce((m, a) => Math.min(m, a.x), 64);
      const nextRef = {
        id: refId,
        label: label || 'Visual Reference',
        imageDataUrl,
        x: Math.max(24, minX - 300),
        y: 64 + (frameState.references?.length || 0) * 240,
        width: 248,
        height: 184,
        createdAt: new Date().toISOString(),
      };
      commitFrameState({
        ...frameState,
        references: [...(frameState.references || []), nextRef],
      });
      showToast('Pinned reference image to canvas');
    },
    [commitFrameState, frameState, showToast, visibleArtboards]
  );

  // Cmd+V clipboard image paste -> Reference Card
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (!file) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              addReferenceFromDataUrl(reader.result, 'Pasted Reference');
            }
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addReferenceFromDataUrl]);

  const handleExtractReference = async (refId: string) => {
    const refCard = (frameState.references || []).find((r) => r.id === refId);
    if (!refCard || extractingRefId) return;
    setExtractingRefId(refId);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-extract-reference',
          imageDataUrl: refCard.imageDataUrl,
          prompt: refCard.label,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.result?.modes) {
        throw new Error(data.error || 'Reference extraction failed.');
      }
      const nextTokens = {
        ...frameState.tokens,
        modes: data.result.modes,
        ...(data.result.radiusScale ? { radiusScale: data.result.radiusScale } : {}),
        ...(data.result.density === 'compact' ? { density: 'compact' as const } : { density: 'cozy' as const }),
      };
      const nextState: FrameState = {
        ...frameState,
        tokens: nextTokens,
        designMd: {
          ...frameState.designMd,
          markdown: frameState.designMd?.markdown || '',
          fontDisplay: data.result.fontDisplay || frameState.designMd?.fontDisplay,
          fontBody: data.result.fontBody || frameState.designMd?.fontBody,
          principles: Array.isArray(data.result.principles) ? data.result.principles : frameState.designMd?.principles,
          lastSyncedAt: new Date().toISOString(),
        },
      };
      nextState.designMd = {
        ...nextState.designMd,
        markdown: generateDesignMdFromState(scene.title, nextState),
      };
      commitFrameState(nextState);
      showToast(data.result.summary || 'Extracted DESIGN.md tokens from reference');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not extract tokens from reference');
    } finally {
      setExtractingRefId(null);
    }
  };

  const handleRemoveReference = (refId: string) => {
    commitFrameState({
      ...frameState,
      references: (frameState.references || []).filter((r) => r.id !== refId),
    });
  };

  const handleExploreVariants = async () => {
    if (!selectedArtboard || copilotLoading) return;
    setCopilotLoading(true);
    setCopilotError(null);
    setPendingVariants(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-explore-variants',
          designSystemContext: buildFrameAiContextPacket(scene.title, frameState),
          artboard: {
            name: selectedArtboard.name,
            preset: selectedArtboard.preset,
            nodes: selectedArtboard.nodes.slice(0, 16).map((n) => ({
              type: n.type,
              label: n.label,
              sublabel: n.sublabel,
              variant: n.variant,
            })),
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !Array.isArray(data.result?.variants)) {
        throw new Error(data.error || 'Variant exploration unavailable.');
      }
      setPendingVariants(data.result.variants);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'Variant exploration failed.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleKeepVariant = (variant: FrameVariantOption) => {
    const preset = selectedArtboard?.preset || 'mobile';
    const built = buildArtboardsFromGeminiPayload(
      [{ name: `${selectedArtboard?.name || 'Screen'} — ${variant.name}`, nodes: variant.nodes as GeminiFrameScreenInput['nodes'] }],
      frameState.artboards,
      preset
    );
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, ...built.artboards],
    });
    if (built.artboards[0]) {
      setSelectedArtboardId(built.artboards[0].id);
      triggerScrollToArtboard(built.artboards[0].id);
    }
    setPendingVariants((prev) => (prev ? prev.filter((v) => v !== variant) : null));
    showToast(`Added variant: ${variant.name}`);
  };

  const handleKeepAllVariants = () => {
    if (!pendingVariants || pendingVariants.length === 0) return;
    const preset = selectedArtboard?.preset || 'mobile';
    const built = buildArtboardsFromGeminiPayload(
      pendingVariants.map((v) => ({
        name: `${selectedArtboard?.name || 'Screen'} — ${v.name}`,
        nodes: v.nodes as GeminiFrameScreenInput['nodes'],
      })),
      frameState.artboards,
      preset
    );
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, ...built.artboards],
    });
    setPendingVariants(null);
    showToast(`Added ${built.artboards.length} design variants side-by-side`);
  };

  const handleRegenNode = async (artboardId: string, node: FrameNode) => {
    if (regenNodeLoading) return;
    setRegenNodeLoading(true);
    setCopilotError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-regen-node',
          designSystemContext: buildFrameAiContextPacket(scene.title, frameState),
          node: {
            type: node.type,
            label: node.label,
            sublabel: node.sublabel,
            variant: node.variant,
            items: node.items,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !Array.isArray(data.result?.alternatives) || data.result.alternatives.length === 0) {
        throw new Error(data.error || 'Could not regenerate component.');
      }
      const alt = data.result.alternatives[0];
      const nextArtboards = frameState.artboards.map((ab) =>
        ab.id !== artboardId
          ? ab
          : {
              ...ab,
              nodes: ab.nodes.map((n) =>
                n.id !== node.id
                  ? n
                  : {
                      ...n,
                      type: alt.type || n.type,
                      label: alt.label || n.label,
                      sublabel: alt.sublabel ?? n.sublabel,
                      variant: alt.variant || n.variant,
                      customHtml: alt.customHtml ?? n.customHtml,
                      items: alt.items ?? n.items,
                    }
              ),
            }
      );
      commitFrameState({ ...frameState, artboards: nextArtboards });
      showToast(`Applied AI redo: ${alt.title || alt.label}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI redo failed');
    } finally {
      setRegenNodeLoading(false);
    }
  };

  const handleWrapInContainer = (artboardId: string, nodeIds: string[]) => {
    const ab = frameState.artboards.find((a) => a.id === artboardId);
    if (!ab) return;
    const res = wrapNodesInContainer(ab, nodeIds, 'auto-vertical');
    if (!res) return;
    commitFrameState({
      ...frameState,
      artboards: frameState.artboards.map((a) => (a.id === artboardId ? res.artboard : a)),
    });
    setSelectedNodeId(res.container.id);
    setSelectedNodeIds([res.container.id]);
    showToast('Wrapped selection in nested Auto-Layout frame');
  };

  const handleUnwrapContainer = (artboardId: string, containerId: string) => {
    const ab = frameState.artboards.find((a) => a.id === artboardId);
    if (!ab) return;
    const nextAb = unwrapContainer(ab, containerId);
    commitFrameState({
      ...frameState,
      artboards: frameState.artboards.map((a) => (a.id === artboardId ? nextAb : a)),
    });
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    showToast('Unwrapped Auto-Layout container');
  };

  const handleReparentLayer = (artboardId: string, sourceNodeId: string, targetParentId: string | null) => {
    const ab = frameState.artboards.find((a) => a.id === artboardId);
    if (!ab) return;
    const nextAb = reparentNodeInArtboard(ab, sourceNodeId, targetParentId);
    commitFrameState({
      ...frameState,
      artboards: frameState.artboards.map((a) => (a.id === artboardId ? nextAb : a)),
    });
    showToast(targetParentId ? 'Nested layer inside frame' : 'Moved layer to root');
  };

  const handleInsertTemplate = (templateId: string, presetOverride?: DevicePresetId) => {
    const ab = instantiateFrameTemplate(templateId, frameState, presetOverride);
    if (!ab) return;
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, ab],
      pages: framePages.map((p) =>
        p.id === currentActivePageId ? { ...p, artboardIds: [...p.artboardIds, ab.id] } : p
      ),
      activePageId: currentActivePageId,
    });
    setSelectedArtboardId(ab.id);
    setSelectedNodeId(null);
    triggerScrollToArtboard(ab.id);
    showToast(`Inserted template: ${ab.name}`);
  };

  const handleImportCode = ({
    nodes,
    target,
    layoutHint,
    screenName,
  }: {
    nodes: FrameNode[];
    target: 'current' | 'new';
    layoutHint: FrameLayoutMode;
    screenName: string;
  }) => {
    if (target === 'current' && selectedArtboard) {
      const updated = applyNestedLayoutToArtboard({
        ...selectedArtboard,
        nodes: [...selectedArtboard.nodes, ...nodes],
      });
      commitFrameState({
        ...frameState,
        artboards: frameState.artboards.map((a) => (a.id === selectedArtboard.id ? updated : a)),
      });
      showToast(`Inserted ${nodes.length} parsed layers`);
      return;
    }
    const preset: DevicePresetId = selectedArtboard?.preset || 'mobile';
    const spec = DEVICE_PRESETS[preset];
    const maxRight = frameState.artboards.reduce((m, a) => Math.max(m, a.x + a.width), 0);
    const newAb = applyNestedLayoutToArtboard({
      id: `ab_imp_${Date.now().toString(36)}`,
      name: screenName,
      preset,
      x: frameState.artboards.length > 0 ? maxRight + 88 : 64,
      y: 48,
      width: spec.width,
      height: spec.height,
      minHeight: spec.height,
      layoutMode: layoutHint,
      gap: 12,
      padding: 24,
      devStatus: 'draft',
      nodes,
    });
    commitFrameState({
      ...frameState,
      artboards: [...frameState.artboards, newAb],
      pages: framePages.map((p) =>
        p.id === currentActivePageId ? { ...p, artboardIds: [...p.artboardIds, newAb.id] } : p
      ),
      activePageId: currentActivePageId,
    });
    setSelectedArtboardId(newAb.id);
    triggerScrollToArtboard(newAb.id);
    showToast(`Imported ${nodes.length} layers into ${screenName}`);
  };

  const quickActions = useMemo<FrameQuickAction[]>(
    () => [
      { id: 'ai-variants', label: 'Generate 3 parallel design variants', category: 'AI & Generation', icon: 'ai', keywords: 'explore options stitch', onRun: () => void handleExploreVariants() },
      { id: 'ai-modal', label: 'Open AI UI & Sketch generator', category: 'AI & Generation', icon: 'ai', onRun: () => setAiModalOpen(true) },
      { id: 'open-templates', label: 'Browse SaaS UI template library', category: 'Templates & Import', icon: 'template', keywords: 'dashboard auth pricing', onRun: () => setTemplatesModalOpen(true) },
      { id: 'import-code', label: 'Import HTML / Tailwind into layers', category: 'Templates & Import', icon: 'code', keywords: 'paste tailwind html convert', onRun: () => setImportCodeModalOpen(true) },
      { id: 'add-ref', label: 'Upload visual reference card', category: 'Templates & Import', icon: 'ref', keywords: 'pinboard screenshot style', onRun: () => refFileInputRef.current?.click() },
      { id: 'open-designmd', label: 'Open Tokens & DESIGN.md spec', category: 'System & Export', icon: 'doc', keywords: 'variables stitch tokens', onRun: () => { setA11yDrawerOpen(false); setTokensDrawerOpen(true); } },
      { id: 'export-figma-html', label: 'Export Figma-ready HTML bundle', category: 'System & Export', icon: 'export', keywords: 'figma html.to.design', onRun: () => { triggerDownload(`${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'frame'}.figma.html`, emitFigmaReadyHtmlBundle(scene.title, frameState), 'text/html;charset=utf-8'); showToast('Downloaded Figma-ready HTML'); } },
      { id: 'export-mcp', label: 'Copy MCP AI context JSON', category: 'System & Export', icon: 'copy', keywords: 'mcp cursor claude context', onRun: () => { void navigator.clipboard.writeText(JSON.stringify(summarizeBoardForMcp({ ...scene, title: scene.title, appType: 'frame', studioData: { ...scene.studioData, frame: frameState } } as unknown as Record<string, unknown>), null, 2)); showToast('Copied MCP context JSON'); } },
      { id: 'export-modal', label: 'Open full Export bundle modal', category: 'System & Export', icon: 'export', onRun: () => setExportModalOpen(true) },
      { id: 'wrap-container', label: 'Wrap selection in Auto-Layout frame', category: 'Design & Layout', icon: 'layers', shortcut: '⇧A', onRun: () => { if (selectedArtboard && selectedNodeId) handleWrapInContainer(selectedArtboard.id, selectedNodeIds.length > 1 ? selectedNodeIds : [selectedNodeId]); } },
      { id: 'tidy-stage', label: 'Tidy artboards into flow grid', category: 'Design & Layout', icon: 'layers', onRun: handleTidyArtboards },
      { id: 'play-proto', label: 'Play interactive prototype', category: 'Design & Layout', icon: 'play', onRun: () => setPlayerOpen(true) },
      { id: 'a11y-audit', label: 'Open WCAG Accessibility audit', category: 'System & Export', icon: 'a11y', onRun: () => { setTokensDrawerOpen(false); setA11yDrawerOpen(true); } },
      { id: 'add-page', label: 'Add new page to file', category: 'Pages', icon: 'plus', onRun: () => commitFrameState(addFramePage(frameState, `Page ${framePages.length + 1}`)) },
      { id: 'toggle-theme', label: appTheme === 'dark' ? 'Switch studio to light theme' : 'Switch studio to dark theme', category: 'System & Export', icon: appTheme === 'dark' ? 'light' : 'dark', onRun: onToggleTheme },
    ],
    [appTheme, framePages.length, frameState, onToggleTheme, scene, selectedArtboard, selectedNodeId, selectedNodeIds]
  );

  const a11yAlertCount =
    (activeA11ySummary?.failCount || 0) + (activeA11ySummary?.warnCount || 0);

  return (
    <div
      data-testid="frame-studio-app"
      className="frame-studio-precision frame-workbench h-dvh w-full overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* CALM 48px CALQUE FRAME TOP BAR */}
      <StudioTopBar
        testId="frame-top-bar"
        className="frame-workbench-header"
        left={
          <>
            <StudioFileNavigation current={scene} scenes={allScenes} onSwitchScene={onSwitchScene} onHome={onBackToWorkspace} />
            <Button
              className="frame-desktop-panel-toggle"
              size="icon"
              variant="ghost"
              aria-label={layersOpen ? 'Hide pages and layers' : 'Show pages and layers'}
              aria-expanded={layersOpen}
              aria-controls="frame-layer-panel"
              title={layersOpen ? 'Hide pages and layers' : 'Show pages and layers'}
              onClick={() => setLayersOpen(!layersOpen)}
            >
              <IconLayers size={15} />
            </Button>
            <span className="studio-header-divider hidden sm:inline-block" aria-hidden="true" />

            <DropdownMenu open={boardMenuOpen} onOpenChange={setBoardMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Switch Calque Frame file"
                  className="flex items-center gap-1.5 h-[28px] px-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <StudioSymbol studio="frame" size={18} />
                  <span className="text-[12.5px] font-semibold tracking-[-0.01em] hidden sm:inline">
                    Frame
                  </span>
                  <IconChevronDown size={12} className="opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 p-1.5 text-[12px]">
                <DropdownMenuLabel className="px-2.5 py-1.5 normal-case tracking-normal font-medium">
                  Frame files ({frameBoards.length})
                </DropdownMenuLabel>
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {frameBoards.map((board) => (
                    <DropdownMenuItem
                      key={board.id}
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        if (board.id !== scene.id) onSwitchScene(board.id);
                      }}
                      className={`justify-between px-2.5 py-1.5 text-[12px] ${
                        board.id === scene.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="truncate">{board.title}</span>
                      {board.id === scene.id && <IconCheck size={13} />}
                    </DropdownMenuItem>
                  ))}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-testid="frame-load-flora-btn"
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    const flora = createFloraExhibitionFrameState();
                    commitFrameState(flora, 'Exhibition website');
                    setTitleDraft('Exhibition website');
                    setSelectedArtboardId(flora.artboards[0].id);
                    setSelectedNodeId('fl_poppy');
                    setSelectedNodeIds(['fl_poppy']);
                    showToast('Loaded Flora exhibition showcase');
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <IconSpark size={14} />
                  <span>Load Flora exhibition showcase</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    onCreateFrameBoard();
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <IconPlus size={14} />
                  <span>New Frame File</span>
                </DropdownMenuItem>
                {onPromoteBoard && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="px-2.5 py-1 normal-case tracking-normal font-medium">
                      Promote to…
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      data-testid="studio-promote-frame-to-trace"
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('frame-to-trace');
                      }}
                      className="justify-between px-2.5 py-1.5 text-[12px] font-medium"
                    >
                      <span>Promote to Sketch &amp; Annotate</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      data-testid="studio-promote-frame-to-plan"
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('frame-to-plan');
                      }}
                      className="justify-between px-2.5 py-1.5 text-[12px] font-medium"
                    >
                      <span>Create Frontend Tasks</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      data-testid="studio-promote-board-to-deck"
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-deck');
                      }}
                      className="justify-between px-2.5 py-1.5 text-[12px] font-medium"
                    >
                      <span>Present Live in Deck</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      data-testid="studio-promote-board-to-atlas"
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-atlas');
                      }}
                      className="justify-between px-2.5 py-1.5 text-[12px] font-medium"
                    >
                      <span>Map Screens in Atlas</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    onBackToMarketing();
                  }}
                  className="px-2.5 py-1.5 text-[12px] text-[var(--velum-ink-secondary)]"
                >
                  Calque Frame Overview
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <h1 className="sr-only">Calque Frame — {scene.title}</h1>
            <div className="inline-grid items-center min-w-0 max-w-[240px]">
              <span
                aria-hidden="true"
                className="invisible whitespace-pre px-1.5 text-[13px] font-semibold col-start-1 row-start-1 truncate pointer-events-none"
              >
                {titleDraft || 'Untitled'}
              </span>
              <input
                type="text"
                aria-label="Frame file title"
                value={titleDraft}
                onFocus={() => {
                  isEditingTitleRef.current = true;
                }}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  isEditingTitleRef.current = false;
                  handleCommitTitle();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    (e.currentTarget as HTMLInputElement).blur();
                  } else if (e.key === 'Escape') {
                    isEditingTitleRef.current = false;
                    setTitleDraft(scene.title);
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                }}
                className="col-start-1 row-start-1 w-full min-w-0 bg-transparent px-1.5 h-[28px] rounded-[6px] text-[13px] font-semibold text-[var(--velum-ink)] truncate border border-transparent hover:bg-[var(--velum-surface-muted)]/70 focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface-muted)] focus:outline-none transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onUpdateScene({
                  ...scene,
                  isFavorite: !scene.isFavorite,
                });
                showToast(scene.isFavorite ? 'Removed from starred' : 'Starred file');
              }}
              aria-label={scene.isFavorite ? 'Unstar file' : 'Star file'}
              aria-pressed={scene.isFavorite}
              title={scene.isFavorite ? 'Unstar file' : 'Star file'}
              className={`hidden sm:inline-flex calque-icon-btn shrink-0 ${
                scene.isFavorite ? '!text-[var(--velum-brass)]' : ''
              }`}
            >
              <Star size={14} strokeWidth={1.75} fill={scene.isFavorite ? 'currentColor' : 'none'} />
            </button>

            <StudioSyncIndicator
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </>
        }
        center={
          <StudioSegmentedControl
            ariaLabel="Calque Frame Modes"
            value={frameState.mode}
            onChange={handleSetMode}
            options={MODE_TABS.map((tab) => ({
              id: tab.id,
              label: tab.label,
              shortcut: tab.shortcut,
              testId: `frame-mode-tab-${tab.id}`,
            }))}
          />
        }
        right={
          <>
            <div className="hidden lg:inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                data-testid="frame-undo-btn"
                title="Undo (⌘Z)"
                aria-label="Undo"
                className="calque-icon-btn disabled:opacity-35"
              >
                <IconUndo size={13} />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                data-testid="frame-redo-btn"
                title="Redo (⌘⇧Z)"
                aria-label="Redo"
                className="calque-icon-btn disabled:opacity-35"
              >
                <IconRedo size={13} />
              </button>
            </div>

            <Button
              className="hidden sm:inline-flex"
              size="icon"
              variant="ghost"
              aria-label="Search Frame commands"
              title="Search Frame commands (Ctrl or Command + K)"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <IconSearch size={15} />
            </Button>
            <Button
              className="hidden md:inline-flex"
              size="icon"
              variant="ghost"
              aria-label="Comments and prototype preview"
              title="Comments and prototype preview"
              onClick={() => setPlayerOpen(true)}
            >
              <MessageSquare size={15} strokeWidth={1.75} />
            </Button>
            <Button
              className="frame-desktop-panel-toggle"
              size="icon"
              variant="ghost"
              aria-label={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
              aria-expanded={inspectorOpen}
              aria-controls="frame-inspector"
              title={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
              onClick={() => setInspectorOpen(!inspectorOpen)}
            >
              <IconSidebarRight size={15} />
            </Button>

            <div>
              <DropdownMenu open={mobileToolsOpen} onOpenChange={setMobileToolsOpen}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    data-testid="frame-mobile-tools-btn"
                    aria-label="Frame Tools"
                    className="calque-icon-btn"
                  >
                    <IconMoreHorizontal size={17} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  data-testid="frame-mobile-tools-popover"
                  aria-label="Frame Tools"
                  className="w-56 p-1.5 text-[12px] space-y-0.5"
                >
                  <DropdownMenuItem
                    disabled={undoStack.length === 0}
                    onSelect={() => {
                      setMobileToolsOpen(false);
                      handleUndo();
                    }}
                    className="px-2.5 py-1.5 text-[12px]"
                  >
                    <IconUndo size={13} />
                    <span>Undo</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={redoStack.length === 0}
                    onSelect={() => {
                      setMobileToolsOpen(false);
                      handleRedo();
                    }}
                    className="px-2.5 py-1.5 text-[12px]"
                  >
                    <IconRedo size={13} />
                    <span>Redo</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    data-testid="frame-artboard-theme-toggle"
                    onSelect={() => {
                      setMobileToolsOpen(false);
                      handleToggleArtboardTheme();
                    }}
                    className="justify-between px-2.5 py-1.5 text-[12px]"
                  >
                    <span>Screen Preview</span>
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                      {effectiveArtboardIsDark ? 'Dark' : 'Light'}
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    data-testid="frame-tokens-toggle"
                    onSelect={() => {
                      setMobileToolsOpen(false);
                      setA11yDrawerOpen(false);
                      setTokensDrawerOpen((v) => !v);
                    }}
                    className="justify-between px-2.5 py-1.5 text-[12px]"
                  >
                    <span>Design Tokens</span>
                    {tokensDrawerOpen && (
                      <span className="text-[11px] font-medium text-[var(--velum-accent-brand)]">Open</span>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    data-testid="frame-a11y-toggle"
                    onSelect={() => {
                      setMobileToolsOpen(false);
                      setTokensDrawerOpen(false);
                      setA11yDrawerOpen((v) => !v);
                    }}
                    className="justify-between px-2.5 py-1.5 text-[12px]"
                  >
                    <span>Accessibility Audit</span>
                    {a11yAlertCount > 0 && (
                      <span className="text-[11px] font-semibold text-[var(--velum-danger)] tabular-nums">
                        {a11yAlertCount}
                      </span>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    data-testid="frame-ai-open-btn"
                    onSelect={() => {
                      setAiError(null);
                      setAiModalOpen(true);
                    }}
                  >
                    <IconSpark size={15} />
                    Generate UI
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => { setMobileToolsOpen(false); onBackToWorkspace(); }}>
                    <IconArrowLeft size={14} />
                    Back to workspace
                  </DropdownMenuItem>
                  <DropdownMenuItem className="sm:hidden" onSelect={() => setCommandPaletteOpen(true)}>
                    <IconSearch size={15} />
                    Search commands
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={onToggleTheme}>
                    {appTheme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
                    {appTheme === 'dark' ? 'Light theme' : 'Dark theme'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    data-testid="frame-export-open-btn"
                    onSelect={() => {
                      setMobileToolsOpen(false);
                      setExportModalOpen(true);
                    }}
                    className="px-2.5 py-1.5 text-[12px]"
                  >
                    <IconDownload size={13} />
                    <span>Export HTML / SVG / React</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <button
              type="button"
              onClick={() => setPlayerOpen(true)}
              data-testid="frame-play-prototype-btn"
              aria-label="Play prototype"
              className="calque-btn-secondary !h-8 !px-3 inline-flex items-center gap-1.5"
            >
              <IconPlay size={11} />
              <span className="hidden sm:inline">Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              data-testid="frame-share-btn"
              aria-label="Share and export frame"
              className="calque-btn-primary !h-8 !px-3.5"
            >
              <span>Share</span>
            </button>

          </>
        }
      />

      <div className="frame-mobile-tools">
        <Button
          ref={mobileLayersTriggerRef}
          size="icon"
          variant="ghost"
          data-testid="frame-mobile-rail-toggle"
          aria-label={mobileRailOpen ? 'Hide pages and layers' : 'Show pages and layers'}
          aria-expanded={mobileRailOpen}
          aria-controls="frame-layer-panel"
          onClick={() => {
            setMobileRailOpen(!mobileRailOpen);
            setMobileInspectorOpen(false);
          }}
        >
          <IconLayers size={17} />
        </Button>
        <StudioSegmentedControl
          size="sm"
          ariaLabel="Calque Frame Modes"
          value={frameState.mode}
          onChange={handleSetMode}
          options={MODE_TABS.map((tab) => ({ id: tab.id, label: tab.label }))}
        />
        <Button
          ref={mobileInspectorTriggerRef}
          size="icon"
          variant="ghost"
          aria-label={mobileInspectorOpen ? 'Hide inspector' : 'Show inspector'}
          aria-expanded={mobileInspectorOpen}
          aria-controls="frame-inspector"
          onClick={() => {
            setMobileInspectorOpen(!mobileInspectorOpen);
            setMobileRailOpen(false);
          }}
        >
          <IconSidebarRight size={17} />
        </Button>
      </div>

      <main className="frame-workbench-main">
        <FrameLeftRail
          state={frameState}
          pages={framePages}
          activePageId={currentActivePageId}
          visibleArtboards={visibleArtboards}
          selectedArtboard={selectedArtboard}
          selectedNodeId={selectedNodeId}
          selectedNodeIds={selectedNodeIds}
          mobileOpen={mobileRailOpen}
          desktopOpen={layersOpen}
          onSwitchPage={(pid) => commitFrameState({ ...frameState, activePageId: pid })}
          onAddPage={() => {
            const next = addFramePage(frameState, `Page ${framePages.length + 1}`);
            commitFrameState(next);
            showToast(`Added page: Page ${framePages.length + 1}`);
          }}
          onAddArtboard={handleAddArtboard}
          onSelectArtboard={(abId) => {
            handleSelectArtboard(abId, true);
            if (mobileRailOpen && mobileLayersTriggerRef.current?.offsetWidth) {
              setMobileRailOpen(false);
              mobileLayersTriggerRef.current.focus();
            }
          }}
          onSelectNode={handleSelectNode}
          onInsertComponent={handleInsertComponent}
          onReorderNode={handleReorderNode}
          onMoveLayerStack={handleMoveLayerStack}
          onReparentLayer={handleReparentLayer}
          onDuplicateNode={handleDuplicateNode}
          onUpdateNode={handleUpdateNode}
          onInsertMasterInstance={handleInsertMasterInstance}
          onPropagateMaster={(masterId) => handlePropagateMaster(masterId)}
          onOpenTemplates={() => setTemplatesModalOpen(true)}
          onOpenImportCode={() => setImportCodeModalOpen(true)}
          onCloseMobile={() => {
            setMobileRailOpen(false);
            mobileLayersTriggerRef.current?.focus();
          }}
        />

        {/* Hidden Reference Image Upload Input */}
        <input
          ref={refFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label="Upload visual reference"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                addReferenceFromDataUrl(reader.result, file.name.replace(/\.[^.]+$/, ''));
              }
            };
            reader.readAsDataURL(file);
            e.target.value = '';
          }}
        />

        {/* CENTER INTERACTIVE ARTBOARD STAGE + FLOATING AI COMMAND BAR */}
        <div className="frame-workbench-stage">
          <FrameStageCanvas
            state={effectiveStageState}
            tool={stageTool}
            visibleArtboards={visibleArtboards}
            selectedArtboardId={selectedArtboard?.id || null}
            selectedNodeId={selectedNodeId}
            selectedNodeIds={selectedNodeIds}
            selectedEdgeId={selectedEdgeId}
            highlightedNodeKeys={highlightedNodeKeys}
            wiringSource={wiringSource}
            stageScrollTarget={stageScrollTarget}
            extractingRefId={extractingRefId}
            onSelectArtboard={(abId) => handleSelectArtboard(abId, false)}
            onSelectNode={handleSelectNode}
            onSelectCanvasBackground={handleSelectCanvasBackground}
            onSelectEdge={(edgeId, srcAbId, srcNodeId) => {
              setSelectedArtboardId(srcAbId);
              setSelectedNodeId(srcNodeId);
              setSelectedNodeIds([srcNodeId]);
              setCanvasBackgroundSelected(false);
              setSelectedEdgeId(edgeId);
              triggerScrollToArtboard(srcAbId);
            }}
            onUpdateNode={handleUpdateNode}
            onReorderDragNode={handleReorderDragNode}
            onMoveNodeBetweenArtboards={handleMoveNodeBetweenArtboards}
            onResizeArtboardWidth={handleResizeArtboardWidth}
            onStartWiring={(abId, nodeId) => setWiringSource({ artboardId: abId, nodeId })}
            onCompleteWiring={handleCompleteWiring}
            onCancelWiring={() => setWiringSource(null)}
            onContextAction={handleContextAction}
            onAddGuide={handleAddGuide}
            onRemoveGuide={handleRemoveGuide}
            onExtractReference={(id) => void handleExtractReference(id)}
            onRemoveReference={handleRemoveReference}
          />

          {visibleArtboards.length === 0 && (
            <div className="frame-canvas-empty">
              <EmptyState
                title="No artboards on this page"
                description="Add an artboard to start designing."
                actionLabel="Add artboard"
                onAction={() => handleAddArtboard('mobile')}
              />
            </div>
          )}

          <div hidden={!assistantOpen}>
          <FrameAiCommandBar
            selectedArtboardName={selectedArtboard?.name || null}
            selectedNodeLabel={selectedNode?.label || null}
            loading={copilotLoading}
            error={copilotError}
            pendingPatch={pendingAiPatch}
            pendingVariants={pendingVariants}
            onSubmitPrompt={handleCopilotEdit}
            onPolishCopy={(mode) => {
              if (selectedArtboard) void handleRunAiCopyPolish(selectedArtboard.id, mode);
            }}
            onCreateResponsivePair={handleCreateResponsivePair}
            onTidyArtboards={handleTidyArtboards}
            onExploreVariants={() => void handleExploreVariants()}
            onOpenTemplates={() => setTemplatesModalOpen(true)}
            onOpenImportCode={() => setImportCodeModalOpen(true)}
            onTriggerPasteRef={() => refFileInputRef.current?.click()}
            onKeepVariant={handleKeepVariant}
            onKeepAllVariants={handleKeepAllVariants}
            onDiscardVariants={() => setPendingVariants(null)}
            onApplyPendingPatch={handleApplyPendingPatch}
            onDiscardPendingPatch={() => setPendingAiPatch(null)}
            onClearError={() => setCopilotError(null)}
            inputRef={aiCommandInputRef}
          />
          </div>
          <div className="frame-tool-dock" role="group" aria-label="Canvas tools">
            <Button variant="ghost" size="icon" aria-label="Select" title="Select" aria-pressed={stageTool === 'select'} onClick={() => setStageTool('select')}>
              <Instrument name="selection" fallback={<IconSelect size={17} />} />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Pan canvas" title="Pan canvas" aria-pressed={stageTool === 'hand'} onClick={() => setStageTool('hand')}>
              <IconHand size={17} />
            </Button>
            <span className="studio-header-divider" aria-hidden="true" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Add artboard" title="Add artboard">
                  <Instrument name="frame" fallback={<IconFrame size={17} />} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" aria-label="Artboard sizes">
                {(['mobile', 'tablet', 'desktop'] as const).map((preset) => (
                  <DropdownMenuItem key={preset} onSelect={() => {
                    handleAddArtboard(preset);
                    setStageTool('select');
                  }}>
                    {DEVICE_PRESETS[preset].shortLabel}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="frame-quick-insert">
              {([
                ['container', 'Insert container', SquareDashed],
                ['card', 'Insert card', PanelTop],
                ['metric', 'Insert headline / KPI', TypeIcon],
                ['hero', 'Insert hero image block', ImageIcon],
                ['button', 'Insert button', MousePointerClick],
              ] as const).map(([type, label, Glyph]) => (
                <Button key={type} variant="ghost" size="icon" aria-label={label} title={label} disabled={!selectedArtboard}
                  onClick={() => {
                    handleInsertComponent(type);
                    setStageTool('select');
                  }}>
                  <Glyph size={17} strokeWidth={1.75} />
                </Button>
              ))}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Insert component" title="Insert component" disabled={!selectedArtboard}>
                  <IconPlus size={18} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" className="max-h-64 overflow-y-auto velum-thin-scroll" aria-label="UI kit components">
                {UI_COMPONENT_KIT.map((item) => (
                  <DropdownMenuItem key={item.type} onSelect={() => {
                    handleInsertComponent(item.type);
                    setStageTool('select');
                  }}>
                    {item.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle layout grid"
              title="Toggle layout grid (G)"
              aria-pressed={frameState.showLayoutGrid}
              className="frame-dock-grid"
              onClick={() => commitFrameState({ ...frameState, showLayoutGrid: !frameState.showLayoutGrid })}
            >
              <IconGridPattern size={16} />
            </Button>
            <Button
              ref={assistantTriggerRef}
              variant="ghost"
              size="icon"
              aria-label={assistantOpen ? 'Hide Frame assistant' : 'Open Frame assistant'}
              aria-expanded={assistantOpen}
              title="Frame assistant"
              disabled={assistantOpen && !showAssistant}
              onClick={() => showAssistant ? setShowAssistant(false) : openAssistant()}
            >
              <IconSpark size={15} />
            </Button>
          </div>

          {/* Separate floating bottom-right zoom pill */}
          <div className="frame-zoom-pill" role="group" aria-label="Canvas zoom controls">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom out"
              disabled={frameState.zoom <= 0.25}
              onClick={() => {
                const next = Math.max(0.25, Number((frameState.zoom - 0.25).toFixed(2)));
                commitFrameState({ ...frameState, zoom: next });
              }}
            >
              <Minus size={13} strokeWidth={1.75} />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="tabular-nums !px-2 !min-w-[48px]" aria-label={`Zoom ${Math.round(frameState.zoom * 100)} percent`}>
                  {Math.round(frameState.zoom * 100)}%
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" aria-label="Canvas zoom">
                {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((zoom) => (
                  <DropdownMenuItem key={zoom} className="tabular-nums" onSelect={() => {
                    commitFrameState({ ...frameState, zoom });
                    if (selectedArtboard) triggerScrollToArtboard(selectedArtboard.id);
                  }}>
                    {Math.round(zoom * 100)}%
                    {zoom === frameState.zoom && <IconCheck size={14} />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom in"
              disabled={frameState.zoom >= 2}
              onClick={() => {
                const next = Math.min(2, Number((frameState.zoom + 0.25).toFixed(2)));
                commitFrameState({ ...frameState, zoom: next });
              }}
            >
              <Plus size={13} strokeWidth={1.75} />
            </Button>
          </div>

          {/* CANVAS-SCOPED TOAST (Always below mobile mode tabs!) */}
          {toastMsg && (
            <div
              role="status"
              aria-live="polite"
              data-testid="frame-toast"
              className="frame-toast-banner px-3.5 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[12px] font-medium shadow-[var(--shadow-l3)] whitespace-nowrap"
            >
              {toastMsg}
            </div>
          )}
        </div>

        {/* RIGHT CONTEXT INSPECTOR */}
        <div
          id="frame-inspector"
          className="frame-inspector-shell"
          data-mode={frameState.mode}
          data-desktop-open={inspectorOpen}
          data-mobile-open={mobileInspectorOpen}
        >
          <FrameInspectorPanel
            state={frameState}
            artboard={selectedArtboard}
            node={selectedNode}
            selectedNodeIds={selectedNodeIds}
            canvasBackgroundSelected={canvasBackgroundSelected}
            selectedEdgeId={selectedEdgeId}
            onUpdateArtboard={handleUpdateArtboard}
            onRotateArtboard={handleRotateArtboard}
            onResizeArtboardWidth={handleResizeArtboardWidth}
            onApplyLayoutMode={handleApplyLayoutMode}
            onCaptureBaseline={handleCaptureBaseline}
            onReflowArtboard={handleReflowArtboard}
            onSetStartScreen={handleSetStartScreen}
            onDeleteArtboard={handleDeleteArtboard}
            onUpdateNode={handleUpdateNode}
            onDeleteNode={handleDeleteNode}
            onPromoteMaster={handlePromoteMaster}
            onPropagateMaster={handlePropagateMaster}
            onResetInstanceOverrides={handleResetInstanceOverrides}
            onDetachInstance={handleDetachInstance}
            onSelectMatchingNodes={handleSelectMatchingNodes}
            onAlignNodes={handleAlignNodes}
            onDistributeNodes={handleDistributeNodes}
            onUpsertEdge={handleUpsertEdge}
            onDeleteEdge={handleDeleteEdge}
            onSelectEdge={(edgeId, srcAbId, srcNodeId) => {
              setSelectedEdgeId(edgeId);
              if (srcAbId) {
                setSelectedArtboardId(srcAbId);
                triggerScrollToArtboard(srcAbId);
              }
              if (srcNodeId) {
                setSelectedNodeId(srcNodeId);
                setSelectedNodeIds([srcNodeId]);
                setCanvasBackgroundSelected(false);
              }
            }}
            onAddPrototypeVariable={handleAddPrototypeVariable}
            onDeletePrototypeVariable={handleDeletePrototypeVariable}
            onSelectArtboard={(abId) => handleSelectArtboard(abId, true)}
            onRunAiCopyPolish={handleRunAiCopyPolish}
            aiCopyLoading={aiCopyLoading}
            onWrapInContainer={handleWrapInContainer}
            onUnwrapContainer={handleUnwrapContainer}
            onRegenNode={(abId, n) => void handleRegenNode(abId, n)}
            regenNodeLoading={regenNodeLoading}
            onChangeMode={handleSetMode}
            onCloseMobile={() => {
              setMobileInspectorOpen(false);
              mobileInspectorTriggerRef.current?.focus();
            }}
          />
        </div>

        {/* SLIDE-OVER MULTI-MODE DESIGN TOKENS & DESIGN.MD DRAWER */}
        {tokensDrawerOpen && (
          <FrameTokensDrawer
            title={scene.title}
            state={frameState}
            onUpdateState={(next) => commitFrameState(next)}
            onClose={() => setTokensDrawerOpen(false)}
            onShowToast={showToast}
          />
        )}

        {/* SLIDE-OVER WCAG 2.2 ACCESSIBILITY & VISION SIMULATOR DRAWER */}
        {a11yDrawerOpen && (
          <FrameAccessibilityPanel
            state={frameState}
            artboard={selectedArtboard}
            onUpdateState={(next) => commitFrameState(next)}
            onSelectNode={(abId, nodeId) => handleSelectNode(abId, nodeId)}
            onPromoteBoard={onPromoteBoard}
            onClose={() => setA11yDrawerOpen(false)}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* FULL-SCREEN INTERACTIVE PROTOTYPE PLAYER */}
      {playerOpen && (
        <FramePrototypePlayer
          state={effectiveStageState}
          initialArtboardId={selectedArtboard?.id}
          currentUserName={currentUserName}
          onAddComment={handleAddComment}
          onResolveComment={handleResolveComment}
          onClose={() => setPlayerOpen(false)}
        />
      )}

      {/* AI UI FLOW & SKETCH-TO-FRAME GENERATOR MODAL */}
      <Dialog open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="frame-ai-title"
          data-testid="frame-ai-modal"
          className="max-w-md rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CalqueAiOrb stirring={aiLoading} size={22} />
              <DialogTitle id="frame-ai-title" className="text-[14.5px] font-semibold">
                AI UI &amp; Sketch-to-Frame Generator
              </DialogTitle>
            </div>
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              aria-label="Close AI UI modal"
              className="calque-icon-btn !w-7 !h-7"
            >
              <IconClose size={14} />
            </button>
          </div>
          <form onSubmit={handleGenerateAiFlowGemini} className="p-5 space-y-4 overflow-y-auto velum-thin-scroll">
              <label className="block space-y-1">
                <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">
                  Describe the Multi-Screen Flow
                </span>
                <input
                  type="text"
                  data-testid="frame-ai-prompt-input"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Two-Factor Auth Setup & Recovery Flow"
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3 py-2 text-[13px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                />
              </label>

              {/* Optional Wireframe Sketch / Screenshot Upload */}
              <div className="space-y-1">
                <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">
                  Optional Sketch / Screenshot Reference
                </span>
                <div className="flex items-center gap-2">
                  <label className="flex-1 h-9 px-3 rounded-[6px] border border-dashed border-[var(--velum-border)] bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] cursor-pointer hover:border-[var(--velum-border-strong)]">
                    <span className="truncate text-[var(--velum-ink-muted)]">
                      {aiSketchName || 'Upload wireframe PNG/JPG…'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleSketchFileChange}
                      className="sr-only"
                    />
                  </label>
                  {aiSketchName && (
                    <button
                      type="button"
                      onClick={() => {
                        setAiSketchDataUrl(null);
                        setAiSketchName(null);
                      }}
                      className="calque-btn-secondary !h-9"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">Device Preset</span>
                <CalqueGlidingTabs<DevicePresetId>
                  ariaLabel="Device Preset"
                  value={aiPreset}
                  onChange={(next) => {
                    playTactileSound('tick');
                    setAiPreset(next);
                  }}
                  className="w-full grid grid-cols-3"
                  buttonClassName="capitalize"
                  items={(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => ({
                    id: preset,
                    label: preset,
                  }))}
                />
              </div>

              <CalqueCheckbox
                testId="frame-ai-state-matrix-toggle"
                checked={aiIncludeStateMatrix}
                onChange={(next) => {
                  playTactileSound('tick');
                  setAiIncludeStateMatrix(next);
                }}
                label="Include State Matrix (Loading Skeleton + Empty/Error screens)"
                className="text-[12px]"
              />

              {aiError && (
                <ErrorState
                  compact
                  title="AI UI generation failed"
                  message={aiError}
                  onRetry={() => setAiError(null)}
                  retryLabel="Dismiss"
                />
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="frame-ai-local-fallback-btn"
                  onClick={() => {
                    playTactileSound('pop');
                    handleGenerateLocalFlow();
                  }}
                  className="calque-btn-secondary !h-8"
                >
                  Local Blueprint
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiModalOpen(false)}
                    className="calque-btn-secondary !h-8"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    aria-busy={aiLoading}
                    data-testid="frame-ai-generate-submit"
                    className="calque-btn-primary !h-8 !px-3.5 disabled:opacity-50"
                  >
                    {aiLoading ? (
                      <span className="inline-flex items-center gap-2">
                        Generating <CalqueAiDots />
                      </span>
                    ) : (
                      'Generate with AI'
                    )}
                  </button>
                </div>
              </div>
            </form>
        </DialogContent>
      </Dialog>

      {/* EXPORT BUNDLE MODAL */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="frame-export-title"
          data-testid="frame-export-modal"
          className="max-w-lg rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <div>
              <DialogTitle id="frame-export-title" className="text-[14.5px] font-semibold">
                Export Prototype, Code &amp; Design Tokens
              </DialogTitle>
              <DialogDescription className="text-[12px] text-[var(--velum-ink-muted)]">
                Active screen: {selectedArtboard?.name || 'Screen'} (
                {DEVICE_PRESETS[selectedArtboard?.preset || 'mobile'].shortLabel})
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              aria-label="Close export modal"
              className="calque-icon-btn !w-7 !h-7"
            >
              <IconClose size={14} />
            </button>
          </div>
          <div className="p-5 space-y-3 text-[12.5px] overflow-y-auto velum-thin-scroll">
              {/* Standalone Clickable HTML Prototype */}
              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">Standalone Clickable Prototype (.html)</div>
                  <div className="text-[11.5px] text-[var(--velum-ink-muted)]">
                    Self-contained offline interactive HTML file with transitions &amp; back stack.
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="frame-export-html-btn"
                  onClick={() => {
                    triggerDownload(
                      `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-prototype'}.html`,
                      emitStandaloneHtmlPrototype(scene.title, frameState),
                      'text/html;charset=utf-8'
                    );
                    showToast('Downloaded clickable HTML prototype');
                  }}
                  className="calque-btn-primary shrink-0"
                >
                  Download HTML
                </button>
              </div>

              {/* React + Tailwind Component */}
              <div className="rounded-[8px] border border-[var(--velum-border)] p-3.5 space-y-2.5">
                <div className="font-semibold">React + Tailwind Component &amp; Vector Assets</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyArtboardCode}
                    className="calque-btn-secondary"
                  >
                    {copiedBundle ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{copiedBundle ? 'Copied TSX' : 'Copy TSX'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedArtboard) return;
                      triggerDownload(
                        `${selectedArtboard.id}.tsx`,
                        emitArtboardReactTailwind(selectedArtboard, frameState.tokens),
                        'text/plain;charset=utf-8'
                      );
                      showToast('Downloaded .tsx file');
                    }}
                    className="calque-btn-secondary"
                  >
                    .tsx
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedArtboard) return;
                      triggerDownload(
                        `${selectedArtboard.id}.svg`,
                        emitArtboardSvg(selectedArtboard, frameState.tokens),
                        'image/svg+xml;charset=utf-8'
                      );
                      showToast('Downloaded vector .svg');
                    }}
                    className="calque-btn-secondary"
                  >
                    Artboard .svg
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedArtboard) return;
                      triggerDownload(
                        `${selectedArtboard.id}-spec.md`,
                        emitArtboardSpecMarkdown(selectedArtboard, frameState.tokens),
                        'text/markdown;charset=utf-8'
                      );
                      showToast('Downloaded Dev Spec .md');
                    }}
                    className="calque-btn-secondary"
                  >
                    Dev Spec .md
                  </button>
                </div>

                {selectedNode && (
                  <div className="pt-2 border-t border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] truncate">
                      Selected Slice: {selectedNode.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(['1x-svg', '2x-png', '3x-webp'] as const).map((slice) => (
                        <button
                          key={slice}
                          type="button"
                          onClick={() => {
                            exportNodeAssetSlice(selectedNode, frameState.tokens, slice);
                            showToast(`Exported ${slice.toUpperCase()} slice`);
                          }}
                          className="calque-btn-secondary !h-7 !px-2 font-mono !text-[11px]"
                        >
                          {slice === '1x-svg' ? '@1x SVG' : slice === '2x-png' ? '@2x PNG' : '@3x WebP'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* W3C Tokens, DESIGN.md, Figma-Ready HTML & MCP JSON */}
              <div className="rounded-[8px] border border-[var(--velum-border)] p-3.5 space-y-2">
                <div className="font-semibold">AI-Ready Specs, Figma &amp; Design Tokens</div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="frame-export-designmd-btn"
                    onClick={() => {
                      triggerDownload(
                        'DESIGN.md',
                        generateDesignMdFromState(scene.title, frameState),
                        'text/markdown;charset=utf-8'
                      );
                      showToast('Downloaded DESIGN.md');
                    }}
                    className="calque-btn-secondary"
                  >
                    DESIGN.md
                  </button>
                  <button
                    type="button"
                    data-testid="frame-export-figma-html-btn"
                    onClick={() => {
                      triggerDownload(
                        `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-frame'}.figma.html`,
                        emitFigmaReadyHtmlBundle(scene.title, frameState),
                        'text/html;charset=utf-8'
                      );
                      showToast('Downloaded Figma-ready HTML');
                    }}
                    className="calque-btn-secondary"
                  >
                    Figma HTML
                  </button>
                  <button
                    type="button"
                    data-testid="frame-export-mcp-btn"
                    onClick={async () => {
                      const json = JSON.stringify(
                        summarizeBoardForMcp({
                          ...scene,
                          title: scene.title,
                          appType: 'frame',
                          studioData: { ...scene.studioData, frame: frameState },
                        } as unknown as Record<string, unknown>),
                        null,
                        2
                      );
                      try {
                        await navigator.clipboard.writeText(json);
                        showToast('Copied MCP context JSON');
                      } catch {
                        triggerDownload(
                          `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-frame'}.mcp.json`,
                          json,
                          'application/json;charset=utf-8'
                        );
                        showToast('Clipboard unavailable — downloaded MCP context JSON');
                      }
                    }}
                    className="calque-btn-secondary"
                  >
                    MCP JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerDownload(
                        `calque-tokens.tokens.json`,
                        exportTokensToW3cJson(frameState.tokens),
                        'application/json;charset=utf-8'
                      );
                      showToast('Downloaded W3C .tokens.json');
                    }}
                    className="calque-btn-secondary"
                  >
                    W3C Tokens
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerDownload(
                        `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-frame'}.frame.json`,
                        JSON.stringify({ title: scene.title, frame: frameState }, null, 2),
                        'application/json;charset=utf-8'
                      );
                      showToast('Downloaded Frame JSON');
                    }}
                    className="calque-btn-secondary"
                  >
                    Frame JSON
                  </button>
                </div>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      <FrameCommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        actions={quickActions}
      />
      <FrameTemplatesModal
        open={templatesModalOpen}
        onClose={() => setTemplatesModalOpen(false)}
        tokens={frameState.tokens}
        onInsert={handleInsertTemplate}
      />
      <FrameImportCodeModal
        open={importCodeModalOpen}
        onClose={() => setImportCodeModalOpen(false)}
        tokens={frameState.tokens}
        activeArtboardName={selectedArtboard?.name}
        activeArtboardWidth={selectedArtboard?.width}
        onImport={handleImportCode}
      />
    </div>
  );
}
