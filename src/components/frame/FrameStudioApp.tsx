import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  DEVICE_PRESETS,
  DevicePresetId,
  FrameAlignAction,
  FrameArtboard,
  FrameLayoutMode,
  FrameNode,
  FrameNodeType,
  FramePrototypeVariable,
  FrameState,
  FrameStudioMode,
  GeminiFrameScreenInput,
  PrototypeComment,
  PrototypeEdge,
  alignArtboardNodes,
  applyLayoutToArtboard,
  auditArtboardAccessibility,
  bringNodeToFront,
  buildArtboardsFromGeminiPayload,
  captureArtboardBaseline,
  createInstanceFromMaster,
  createNodeFromKit,
  detachComponentInstance,
  distributeArtboardNodes,
  duplicateArtboardNode,
  emitArtboardReactTailwind,
  emitArtboardSpecMarkdown,
  emitArtboardSvg,
  emitNodeHtmlCss,
  emitStandaloneHtmlPrototype,
  exportTokensToW3cJson,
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
  IconCheck,
  IconClose,
  IconCopy,
  IconDownload,
  IconGridPattern,
  IconMoon,
  IconPlay,
  IconPlus,
  IconSpark,
  IconSun,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { FrameContextMenuAction, FrameStageCanvas } from './FrameStageCanvas';
import { FrameInspectorPanel, exportNodeAssetSlice } from './FrameInspectorPanel';
import { FramePrototypePlayer } from './FramePrototypePlayer';
import { FrameTokensDrawer } from './FrameTokensDrawer';
import { FrameAccessibilityPanel } from './FrameAccessibilityPanel';
import { FrameLeftRail } from './FrameLeftRail';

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
  const [aiCopyLoading, setAiCopyLoading] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [copiedBundle, setCopiedBundle] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sceneIdRef = useRef(scene.id);
  const boardMenuRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
    } else if (scene.title !== titleDraft) {
      setTitleDraft(scene.title);
    }
  }, [scene, titleDraft]);

  useEffect(() => {
    document.title = `Calque Frame — ${scene.title}`;
  }, [scene.title]);

  useEffect(() => {
    if (!boardMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (boardMenuRef.current && !boardMenuRef.current.contains(e.target as Node)) {
        setBoardMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [boardMenuOpen]);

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

  const commitFrameState = useCallback(
    (nextState: FrameState, overrideTitle?: string) => {
      const nextTitle = overrideTitle !== undefined ? overrideTitle : scene.title;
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

      if (e.key === 'Escape') {
        if (playerOpen) setPlayerOpen(false);
        else if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (tokensDrawerOpen) setTokensDrawerOpen(false);
        else if (a11yDrawerOpen) setA11yDrawerOpen(false);
        else if (wiringSource) setWiringSource(null);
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
          return trimmed.layoutMode !== 'free' ? applyLayoutToArtboard(trimmed) : trimmed;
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
            ? applyLayoutToArtboard({ ...ab, layoutMode: 'auto-vertical' })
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
    playerOpen,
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
      return updated.layoutMode !== 'free' ? applyLayoutToArtboard(updated) : updated;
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
        ? applyLayoutToArtboard(merged)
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
      return mode === 'free' ? updated : applyLayoutToArtboard(updated);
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
            if (patch.label !== undefined) nextOverrides.add('label');
            if (patch.sublabel !== undefined) nextOverrides.add('sublabel');
            if (patch.stateVariant !== undefined) nextOverrides.add('stateVariant');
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
      return updated.layoutMode !== 'free' &&
        (patch.height !== undefined || patch.hidden !== undefined)
        ? applyLayoutToArtboard(updated)
        : updated;
    });
    commitFrameState({ ...frameState, artboards: nextArtboards });
  };

  const handleDeleteNode = (artboardId: string, nodeId: string) => {
    const nextArtboards = frameState.artboards.map((ab) => {
      if (ab.id !== artboardId) return ab;
      const trimmed = { ...ab, nodes: ab.nodes.filter((n) => n.id !== nodeId) };
      return trimmed.layoutMode !== 'free' ? applyLayoutToArtboard(trimmed) : trimmed;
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
      const resp = await fetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-generate-flow',
          prompt: aiPrompt.trim(),
          preset: aiPreset,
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
      const resp = await fetch('/api/ai/studio-assist', {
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

  const saveLabel =
    cloudSyncStatus === 'saving' || localSaveStatus === 'saving'
      ? 'Saving…'
      : cloudSyncStatus === 'synced'
      ? 'Synced'
      : localSaveStatus === 'saved'
      ? 'Saved locally'
      : 'Ready';

  const a11yAlertCount =
    (activeA11ySummary?.failCount || 0) + (activeA11ySummary?.warnCount || 0);

  return (
    <div
      data-testid="frame-studio-app"
      className="h-screen w-screen overflow-hidden flex flex-col bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff]"
    >
      {/* DEDICATED CALQUE FRAME STUDIO TOP NAVBAR */}
      <header className="h-14 shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-3 sm:px-4 flex items-center justify-between gap-2 relative z-40">
        {/* Left: Workspace Back, Frame Board Switcher & Editable Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToWorkspace}
            data-testid="frame-back-workspace"
            aria-label="Back to Workspace"
            className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span aria-hidden="true">←</span>
            <span className="hidden md:inline">Workspace</span>
          </button>

          <div className="relative flex items-center gap-1.5 min-w-0" ref={boardMenuRef}>
            <button
              type="button"
              onClick={() => setBoardMenuOpen((v) => !v)}
              aria-expanded={boardMenuOpen}
              aria-label="Switch Calque Frame file"
              className="flex items-center gap-2 h-8 px-2 rounded-[8px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VelumStudioEmblem
                app="frame"
                size={20}
                tileMode={appTheme === 'dark' ? 'dark' : 'light'}
              />
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold hidden sm:inline">
                Frame
              </span>
              <span className="text-[10px] opacity-60" aria-hidden="true">
                ▾
              </span>
            </button>

            {boardMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 top-10 w-64 rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-xl p-1.5 z-50"
              >
                <div className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] opacity-55">
                  Frame Files ({frameBoards.length})
                </div>
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {frameBoards.map((board) => (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        if (board.id !== scene.id) onSwitchScene(board.id);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-[8px] text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                        board.id === scene.id
                          ? 'bg-[#f7f7f5] dark:bg-[#1f1f23] font-semibold'
                          : 'hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f]'
                      }`}
                    >
                      <span className="truncate">{board.title}</span>
                      {board.id === scene.id && <IconCheck size={13} />}
                    </button>
                  ))}
                </div>
                <div className="my-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]" />
                <button
                  type="button"
                  onClick={() => {
                    setBoardMenuOpen(false);
                    onCreateFrameBoard();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center gap-2 cursor-pointer"
                >
                  <IconPlus size={14} />
                  <span>New Frame File</span>
                </button>
                {onPromoteBoard && (
                  <>
                    <div className="my-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]" />
                    <div className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] opacity-55">
                      Promote To…
                    </div>
                    <button
                      type="button"
                      data-testid="studio-promote-frame-to-trace"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('frame-to-trace');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-between cursor-pointer"
                    >
                      <span>Promote to Sketch &amp; Annotate</span>
                      <span className="opacity-55">→</span>
                    </button>
                    <button
                      type="button"
                      data-testid="studio-promote-frame-to-plan"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('frame-to-plan');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-between cursor-pointer"
                    >
                      <span>Create Frontend Tasks</span>
                      <span className="opacity-55">→</span>
                    </button>
                    <button
                      type="button"
                      data-testid="studio-promote-board-to-deck"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-deck');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-between cursor-pointer"
                    >
                      <span>Present Live in Deck</span>
                      <span className="opacity-55">→</span>
                    </button>
                    <button
                      type="button"
                      data-testid="studio-promote-board-to-atlas"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-atlas');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-between cursor-pointer"
                    >
                      <span>Map Screens in Atlas</span>
                      <span className="opacity-55">→</span>
                    </button>
                  </>
                )}
                <div className="my-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]" />
                <button
                  type="button"
                  onClick={() => {
                    setBoardMenuOpen(false);
                    onBackToMarketing();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] opacity-75 hover:opacity-100 hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer"
                >
                  Calque Frame Overview
                </button>
              </div>
            )}

            <input
              type="text"
              aria-label="Frame file title"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleCommitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
              }}
              className="w-24 sm:w-40 lg:w-44 min-w-0 bg-transparent px-2 py-1 rounded-[6px] text-[13.5px] font-semibold truncate border border-transparent hover:border-[#e6e6e6] dark:hover:border-[#2a2a2e] focus:border-[#000000] dark:focus:border-[#ffffff] focus:bg-[#f7f7f5] dark:focus:bg-[#1b1b1f] focus:outline-none"
            />
          </div>
        </div>

        {/* Center: 3-Mode Switcher (Design · Prototype · Dev Inspect) */}
        <nav
          aria-label="Calque Frame Modes"
          className="hidden lg:flex items-center p-1 rounded-[10px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] shrink-0"
        >
          {MODE_TABS.map((tab) => {
            const active = frameState.mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`frame-mode-tab-${tab.id}`}
                aria-pressed={active}
                onClick={() => handleSetMode(tab.id)}
                className={`h-7 px-3 rounded-[7px] text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'text-[#000000]/70 dark:text-[#ffffff]/70 hover:text-[#000000] dark:hover:text-[#ffffff]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] opacity-55">{tab.shortcut}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Tokens, A11y, AI UI, Export, Play Prototype (Primary CTA), Theme */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden 2xl:inline font-mono text-[10.5px] opacity-55 whitespace-nowrap">
            {saveLabel}
          </span>

          <button
            type="button"
            onClick={() => {
              setA11yDrawerOpen(false);
              setTokensDrawerOpen((v) => !v);
            }}
            data-testid="frame-tokens-toggle"
            aria-pressed={tokensDrawerOpen}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              tokensDrawerOpen
                ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1f1f23]'
                : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23]'
            }`}
          >
            <IconGridPattern size={13} />
            <span className="hidden sm:inline">Tokens</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTokensDrawerOpen(false);
              setA11yDrawerOpen((v) => !v);
            }}
            data-testid="frame-a11y-toggle"
            aria-pressed={a11yDrawerOpen}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              a11yDrawerOpen
                ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1f1f23]'
                : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23]'
            }`}
          >
            <span>A11y</span>
            {a11yAlertCount > 0 && (
              <span className="font-mono text-[10px] font-semibold text-[#dc2626] tabular-nums">
                {a11yAlertCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setAiError(null);
              setAiModalOpen(true);
            }}
            data-testid="frame-ai-open-btn"
            className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <IconSpark size={13} />
            <span className="hidden md:inline">AI UI</span>
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            data-testid="frame-export-open-btn"
            aria-label="Export HTML, SVG, React, or Tokens"
            className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <IconDownload size={13} />
            <span className="hidden xl:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => setPlayerOpen(true)}
            data-testid="frame-play-prototype-btn"
            className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] hover:opacity-90 text-[12px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <IconPlay size={13} />
            <span className="hidden sm:inline">Play</span>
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

      {/* MOBILE / TABLET MODE SWITCHER STRIP (< lg) */}
      <div className="lg:hidden shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] px-3.5 py-1.5 flex items-center justify-between gap-3 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          {MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSetMode(tab.id)}
              aria-pressed={frameState.mode === tab.id}
              className={`h-7 px-3 rounded-[7px] text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                frameState.mode === tab.id
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'opacity-75'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] opacity-65 whitespace-nowrap tabular-nums pr-0.5 shrink-0">
          {frameState.artboards.length} screens · {frameState.edges.length} flows
        </span>
      </div>

      {/* MAIN STUDIO BODY: LEFT RAIL + CENTER STAGE + RIGHT INSPECTOR */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative z-10">
        <FrameLeftRail
          state={frameState}
          selectedArtboard={selectedArtboard}
          selectedNodeId={selectedNodeId}
          selectedNodeIds={selectedNodeIds}
          onAddArtboard={handleAddArtboard}
          onSelectArtboard={(abId) => handleSelectArtboard(abId, true)}
          onSelectNode={handleSelectNode}
          onInsertComponent={handleInsertComponent}
          onReorderNode={handleReorderNode}
          onMoveLayerStack={handleMoveLayerStack}
          onDuplicateNode={handleDuplicateNode}
          onUpdateNode={handleUpdateNode}
          onInsertMasterInstance={handleInsertMasterInstance}
          onPropagateMaster={(masterId) => handlePropagateMaster(masterId)}
        />

        {/* CENTER INTERACTIVE ARTBOARD STAGE */}
        <FrameStageCanvas
          state={frameState}
          selectedArtboardId={selectedArtboard?.id || null}
          selectedNodeId={selectedNodeId}
          selectedNodeIds={selectedNodeIds}
          selectedEdgeId={selectedEdgeId}
          highlightedNodeKeys={highlightedNodeKeys}
          wiringSource={wiringSource}
          stageScrollTarget={stageScrollTarget}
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
        />

        {/* RIGHT CONTEXT INSPECTOR (Desktop) */}
        <div className="hidden lg:flex">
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
          />
        </div>

        {/* SLIDE-OVER MULTI-MODE DESIGN TOKENS DRAWER */}
        {tokensDrawerOpen && (
          <FrameTokensDrawer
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

        {/* FLOATING BOTTOM-CENTER TOAST */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            data-testid="frame-toast"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2 rounded-full bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium shadow-lg whitespace-nowrap"
          >
            {toastMsg}
          </div>
        )}
      </main>

      {/* FULL-SCREEN INTERACTIVE PROTOTYPE PLAYER */}
      {playerOpen && (
        <FramePrototypePlayer
          state={frameState}
          initialArtboardId={selectedArtboard?.id}
          currentUserName={currentUserName}
          onAddComment={handleAddComment}
          onResolveComment={handleResolveComment}
          onClose={() => setPlayerOpen(false)}
        />
      )}

      {/* AI UI FLOW & SKETCH-TO-FRAME GENERATOR MODAL */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="frame-ai-title"
            data-testid="frame-ai-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[14px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconSpark size={16} />
                <h2 id="frame-ai-title" className="text-[15px] font-semibold">
                  AI UI &amp; Sketch-to-Frame Generator
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                aria-label="Close AI UI modal"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>
            <form onSubmit={handleGenerateAiFlowGemini} className="p-5 space-y-4">
              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] uppercase opacity-65">
                  Describe the Multi-Screen Flow
                </span>
                <input
                  type="text"
                  data-testid="frame-ai-prompt-input"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Two-Factor Auth Setup & Recovery Flow"
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-3 py-2 text-[13px]"
                />
              </label>

              {/* Optional Wireframe Sketch / Screenshot Upload */}
              <div className="space-y-1">
                <span className="font-mono text-[10.5px] uppercase opacity-65">
                  Optional Sketch / Screenshot Reference
                </span>
                <div className="flex items-center gap-2">
                  <label className="flex-1 h-9 px-3 rounded-[8px] border border-dashed border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] flex items-center justify-between text-[12px] cursor-pointer">
                    <span className="truncate opacity-75">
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
                      className="h-9 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-mono text-[10.5px] uppercase opacity-65">Device Preset</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAiPreset(preset)}
                      className={`h-8 rounded-[8px] border text-[12px] font-medium capitalize cursor-pointer ${
                        aiPreset === preset
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {aiError && (
                <div className="rounded-[8px] border border-[#dc2626]/40 bg-[#dc2626]/5 px-3 py-2 text-[11.5px] text-[#dc2626]">
                  {aiError}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="frame-ai-local-fallback-btn"
                  onClick={handleGenerateLocalFlow}
                  className="h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
                >
                  Local Blueprint
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiModalOpen(false)}
                    className="h-9 px-3.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12.5px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    data-testid="frame-ai-generate-submit"
                    className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {aiLoading ? 'Generating…' : 'Generate with AI'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXPORT BUNDLE MODAL */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="frame-export-title"
            data-testid="frame-export-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[14px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div>
                <h2 id="frame-export-title" className="text-[15px] font-semibold">
                  Export Prototype, Code &amp; Design Tokens
                </h2>
                <p className="text-[12px] opacity-65">
                  Active screen: {selectedArtboard?.name || 'Screen'} (
                  {DEVICE_PRESETS[selectedArtboard?.preset || 'mobile'].shortLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                aria-label="Close export modal"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[12.5px]">
              {/* Standalone Clickable HTML Prototype */}
              <div className="rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">Standalone Clickable Prototype (.html)</div>
                  <div className="text-[11.5px] opacity-65">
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
                  className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold shrink-0 cursor-pointer"
                >
                  Download HTML
                </button>
              </div>

              {/* React + Tailwind Component */}
              <div className="rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 space-y-2.5">
                <div className="font-semibold">React + Tailwind Component &amp; Vector Assets</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyArtboardCode}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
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
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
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
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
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
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
                  >
                    Dev Spec .md
                  </button>
                </div>

                {selectedNode && (
                  <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] opacity-70 truncate">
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
                          className="h-7 px-2.5 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10.5px] hover:border-[#000000] dark:hover:border-[#ffffff] cursor-pointer"
                        >
                          {slice === '1x-svg' ? '@1x SVG' : slice === '2x-png' ? '@2x PNG' : '@3x WebP'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* W3C Tokens & Open JSON */}
              <div className="rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold">W3C Design Tokens &amp; Open JSON</div>
                <div className="flex items-center gap-2">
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
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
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
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
                  >
                    Frame JSON
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
