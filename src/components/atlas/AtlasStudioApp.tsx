import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  ATLAS_TEMPLATES,
  AtlasCloudProvider,
  AtlasEnvironment,
  AtlasNode,
  AtlasServiceTier,
  AtlasSkeletonTheme,
  AtlasSourceExcerpt,
  AtlasState,
  AtlasViewMode,
  addChildNode,
  addDecisionCriterion,
  addFloatingTopic,
  addRelationArc,
  addSiblingNode,
  applyAiExpandedNodes,
  buildAtlasFromExtractedDoc,
  buildKnowledgeGraph,
  createDefaultAtlasState,
  deleteAtlasNode,
  deleteRelationArc,
  dockFloatingNode,
  evaluateDecisionMatrix,
  evaluateNodeSlaBreach,
  expandBranchWithSuggestions,
  exportAtlasToBackstageYaml,
  exportAtlasToMarkdown,
  exportAtlasToObsidianCanvas,
  exportAtlasToOpml,
  exportAtlasToPrintHtml,
  exportAtlasToSvg,
  getMatchingFilterNodeIds,
  hydrateAtlasState,
  importBackstageYamlToAtlas,
  importObsidianCanvasToAtlas,
  indentNode,
  ingestTelemetrySnapshot,
  insertParentNode,
  outdentNode,
  parseMarkdownOutlineToAtlas,
  reorderSiblingNode,
  setExpandDepth,
  spawnChildInsightFromExcerpt,
  syncAtlasToPreviewElements,
  synthesizeSubtreeBrief,
  toggleCollapseNode,
  toggleSubtreeBoundary,
  updateAtlasNode,
  updateCriterionWeight,
  updateOptionScore,
} from '../../utils/atlasEngine';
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
  IconMoon,
  IconPlus,
  IconSpark,
  IconSun,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { AtlasSpatialCanvas } from './AtlasSpatialCanvas';
import { AtlasOutlineView } from './AtlasOutlineView';
import { AtlasDecisionMatrixView } from './AtlasDecisionMatrixView';
import { AtlasTreeMatrixView } from './AtlasTreeMatrixView';
import { AtlasTopologyCanvas } from './AtlasTopologyCanvas';
import { AtlasNodeSidecar } from './AtlasNodeSidecar';
import {
  FlashcardsStudyModal,
  KnowledgeGraphModal,
  PitchModeOverlay,
  ZenModeOverlay,
} from './AtlasExperienceOverlays';

export interface AtlasStudioAppProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onUpdateScene: (updated: SceneDocument) => void;
  onSwitchScene: (sceneId: string) => void;
  onCreateAtlasBoard: () => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  onPromoteBoard?: (bridgeId: CrossAppBridgeId) => void;
}

const VIEW_TABS: { id: AtlasViewMode; label: string; shortLabel: string; shortcut: string }[] = [
  { id: 'mindmap', label: 'Map', shortLabel: 'Map', shortcut: '1' },
  { id: 'tree', label: 'Org', shortLabel: 'Org', shortcut: '2' },
  { id: 'fishbone', label: 'Fishbone', shortLabel: 'Fishbone', shortcut: '3' },
  { id: 'timeline', label: 'Timeline', shortLabel: 'Timeline', shortcut: '4' },
  { id: 'treematrix', label: 'Table', shortLabel: 'Table', shortcut: '5' },
  { id: 'outline', label: 'Outline', shortLabel: 'Outline', shortcut: '6' },
  { id: 'matrix', label: 'Matrix', shortLabel: 'Matrix', shortcut: '7' },
  { id: 'topology', label: 'Topology', shortLabel: 'Topo', shortcut: '8' },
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

export function AtlasStudioApp({
  scene,
  allScenes,
  onUpdateScene,
  onSwitchScene,
  onCreateAtlasBoard,
  onBackToWorkspace,
  onBackToMarketing,
  appTheme,
  onToggleTheme,
  localSaveStatus,
  cloudSyncStatus,
  onPromoteBoard,
}: AtlasStudioAppProps) {
  const [atlasState, setAtlasState] = useState<AtlasState>(() => hydrateAtlasState(scene));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Modals, Progressive Disclosure & Immersive Modes
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [moreViewsOpen, setMoreViewsOpen] = useState(false);
  const [filtersBarOpen, setFiltersBarOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [graphModalOpen, setGraphModalOpen] = useState(false);
  const [flashcardsOpen, setFlashcardsOpen] = useState(false);
  const [zenModeOpen, setZenModeOpen] = useState(false);
  const [pitchModeOpen, setPitchModeOpen] = useState(false);

  // AI & Import Form States
  const [aiTab, setAiTab] = useState<'branch' | 'extract' | 'brief'>('branch');
  const [aiBranchMode, setAiBranchMode] = useState<'sub_ideas' | 'red_team' | 'pros_cons' | 'synthesize'>('sub_ideas');
  const [aiDocDraft, setAiDocDraft] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummaryText, setAiSummaryText] = useState<string | null>(null);

  const [importTextDraft, setImportTextDraft] = useState('');
  const [telemetryModalOpen, setTelemetryModalOpen] = useState(false);
  const [telemetryDraft, setTelemetryDraft] = useState(
    '[\n  { "id": "an_svc_billing", "p99Ms": 310, "errorRate": 6.4, "status": "outage" },\n  { "id": "an_svc_risk", "p99Ms": 145, "errorRate": 1.8, "status": "degraded" }\n]'
  );
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [briefCopied, setBriefCopied] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [undoEntry, setUndoEntry] = useState<{
    state: AtlasState;
    selectedId: string | null;
    label: string;
  } | null>(null);
  const [focusMatchTick, setFocusMatchTick] = useState(0);
  const [isListeningVoice, setIsListeningVoice] = useState(false);

  const sceneIdRef = useRef(scene.id);
  const boardMenuRef = useRef<HTMLDivElement | null>(null);
  const moreViewsRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = hydrateAtlasState(scene);
      setAtlasState(hydrated);
      setTitleDraft(scene.title);
      setSelectedNodeId(null);
      setFiltersBarOpen(false);
    } else if (scene.title !== titleDraft) {
      setTitleDraft(scene.title);
    }
  }, [scene, titleDraft]);

  useEffect(() => {
    document.title = `Calque Atlas — ${scene.title}`;
  }, [scene.title]);

  useEffect(() => {
    if (!boardMenuOpen && !moreViewsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (boardMenuOpen && boardMenuRef.current && !boardMenuRef.current.contains(e.target as Node)) {
        setBoardMenuOpen(false);
      }
      if (moreViewsOpen && moreViewsRef.current && !moreViewsRef.current.contains(e.target as Node)) {
        setMoreViewsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [boardMenuOpen, moreViewsOpen]);

  const showToast = useCallback(
    (msg: string, undo?: { state: AtlasState; selectedId: string | null; label: string }) => {
      setToastMsg(msg);
      setUndoEntry(undo || null);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(
        () => {
          setToastMsg(null);
          setUndoEntry(null);
        },
        undo ? 5500 : 2600
      );
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const commitAtlasState = useCallback(
    (nextState: AtlasState, overrideTitle?: string) => {
      const nextTitle = overrideTitle !== undefined ? overrideTitle : scene.title;
      setAtlasState(nextState);
      const previewElements = syncAtlasToPreviewElements(nextTitle, nextState);
      onUpdateScene({
        ...scene,
        title: nextTitle,
        updatedAt: 'Just now',
        elements: previewElements,
        studioData: {
          ...(scene.studioData || {}),
          atlas: nextState,
        },
      });
    },
    [onUpdateScene, scene]
  );

  const matrix = useMemo(() => evaluateDecisionMatrix(atlasState), [atlasState]);

  const filterMatched = useMemo(() => getMatchingFilterNodeIds(atlasState), [atlasState]);

  const handleClearFilters = useCallback(() => {
    commitAtlasState({
      ...atlasState,
      searchQuery: '',
      tagFilter: null,
      cloudFilter: 'all',
      tierFilter: 'all',
    });
  }, [atlasState, commitAtlasState]);

  const healthCounts = useMemo(() => {
    let healthy = 0;
    let degraded = 0;
    let outage = 0;
    for (const n of atlasState.nodes) {
      if (n.floating) continue;
      if (n.healthStatus === 'outage') outage += 1;
      else if (n.healthStatus === 'degraded' || evaluateNodeSlaBreach(n)) degraded += 1;
      else healthy += 1;
    }
    return { healthy, degraded, outage };
  }, [atlasState.nodes]);

  const knowledgeGraph = useMemo(
    () => buildKnowledgeGraph(scene.id, scene.title, atlasState, allScenes),
    [allScenes, atlasState, scene.id, scene.title]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of atlasState.nodes) {
      for (const t of n.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [atlasState.nodes]);

  const atlasBoards = useMemo(
    () => allScenes.filter((s) => !s.isTrashed && resolveSceneSubApp(s) === 'atlas'),
    [allScenes]
  );

  const selectedNode = useMemo(
    () => (selectedNodeId ? atlasState.nodes.find((n) => n.id === selectedNodeId) || null : null),
    [atlasState.nodes, selectedNodeId]
  );

  const handleAddChild = useCallback(
    (parentId: string) => {
      const isTopo = atlasState.viewMode === 'topology';
      const { state: addedState, newNodeId } = addChildNode(
        atlasState,
        parentId,
        isTopo ? 'New Service' : 'New Branch Idea'
      );
      if (isTopo && newNodeId) {
        const parentNode = atlasState.nodes.find((n) => n.id === parentId);
        const activeEnv: AtlasEnvironment =
          atlasState.environmentFilter && atlasState.environmentFilter !== 'all'
            ? atlasState.environmentFilter
            : 'prod';
        const patched = updateAtlasNode(addedState, newNodeId, {
          serviceTier: 'Tier-2',
          cloudProvider: parentNode?.cloudProvider || 'aws',
          healthStatus: 'healthy',
          observedP99Ms: 35,
          targetP99Ms: 100,
          availabilityPct: 99.95,
          targetUptimePct: 99.9,
          environment: activeEnv,
          slaMetric: 'p99: 35ms / 100ms · 99.95%',
          vpcBoundary: parentNode?.vpcBoundary || 'Prod VPC · us-east-1',
          onCall: parentNode?.onCall || '@platform-oncall',
        });
        commitAtlasState(patched);
        setSelectedNodeId(newNodeId);
        showToast('Added new SRE service');
        return;
      }
      commitAtlasState(addedState);
      if (newNodeId) setSelectedNodeId(newNodeId);
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleAddSibling = useCallback(
    (nodeId: string) => {
      const { state: next, newNodeId } = addSiblingNode(atlasState, nodeId);
      commitAtlasState(next);
      if (newNodeId) setSelectedNodeId(newNodeId);
    },
    [atlasState, commitAtlasState]
  );

  const handleInsertParent = useCallback(
    (nodeId: string) => {
      const { state: next, newNodeId } = insertParentNode(atlasState, nodeId);
      if (!newNodeId) {
        showToast('Select a child branch to wrap under a parent');
        return;
      }
      commitAtlasState(next);
      setSelectedNodeId(newNodeId);
      showToast('Inserted parent wrapper node');
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleReorderSibling = useCallback(
    (nodeId: string, delta: -1 | 1) => {
      const next = reorderSiblingNode(atlasState, nodeId, delta);
      if (next !== atlasState) {
        commitAtlasState(next);
      }
    },
    [atlasState, commitAtlasState]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<AtlasNode>) => {
      const prevNode = atlasState.nodes.find((n) => n.id === nodeId);
      const next = updateAtlasNode(atlasState, nodeId, patch);
      commitAtlasState(next);
      if (
        prevNode?.vpcBoundary &&
        Object.prototype.hasOwnProperty.call(patch, 'vpcBoundary') &&
        !patch.vpcBoundary
      ) {
        showToast(`Detached "${prevNode.title}" from ${prevNode.vpcBoundary}`, {
          state: atlasState,
          selectedId: selectedNodeId,
          label: 'Undo',
        });
      }
    },
    [atlasState, commitAtlasState, selectedNodeId, showToast]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (nodeId === atlasState.rootId) return;
      const target = atlasState.nodes.find((n) => n.id === nodeId);
      const snapshot = atlasState;
      const prevSelected = selectedNodeId;
      const next = deleteAtlasNode(atlasState, nodeId);
      commitAtlasState(next);
      setSelectedNodeId(target?.parentId || atlasState.rootId);
      showToast(
        atlasState.viewMode === 'topology'
          ? `Deleted service "${target?.title || 'node'}"`
          : `Deleted "${target?.title || 'branch'}"`,
        { state: snapshot, selectedId: prevSelected, label: 'Undo' }
      );
    },
    [atlasState, commitAtlasState, selectedNodeId, showToast]
  );

  const handleToggleCollapse = useCallback(
    (nodeId: string) => {
      commitAtlasState(toggleCollapseNode(atlasState, nodeId));
    },
    [atlasState, commitAtlasState]
  );

  const handleLocalQuickExpand = useCallback(
    (nodeId: string) => {
      const { state: next, addedCount } = expandBranchWithSuggestions(atlasState, nodeId);
      if (addedCount === 0) {
        showToast('Branch already has balanced sub-topics');
        return;
      }
      commitAtlasState(next);
      showToast(`Added ${addedCount} balanced sub-branches`);
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleToggleFocusBranch = useCallback(
    (nodeId: string) => {
      const nextFocus = atlasState.focusBranchId === nodeId ? null : nodeId;
      commitAtlasState({ ...atlasState, focusBranchId: nextFocus });
      showToast(nextFocus ? 'Focus Branch active' : 'Cleared Focus Branch');
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleToggleBoundary = useCallback(
    (nodeId: string) => {
      commitAtlasState(toggleSubtreeBoundary(atlasState, nodeId));
      showToast('Updated subtree scope boundary');
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleAddRelationArc = useCallback(
    (fromId: string, toId: string, label: string) => {
      commitAtlasState(addRelationArc(atlasState, fromId, toId, label));
      showToast('Added cross-branch relationship arc');
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleSpawnExcerptInsight = useCallback(
    (parentId: string, excerpt: AtlasSourceExcerpt) => {
      const { state: next, newNodeId } = spawnChildInsightFromExcerpt(
        atlasState,
        parentId,
        excerpt
      );
      commitAtlasState(next);
      if (newNodeId) setSelectedNodeId(newNodeId);
      showToast('Spawned child insight from quote');
    },
    [atlasState, commitAtlasState, showToast]
  );

  const handleApplyTemplate = useCallback(
    (templateId: string, templateName: string) => {
      const next = createDefaultAtlasState(templateId);
      commitAtlasState(next, templateName);
      setSelectedNodeId(next.rootId);
      setBoardMenuOpen(false);
      showToast(`Loaded "${templateName}" template`);
    },
    [commitAtlasState, showToast]
  );

  // Real Gemini AI calls via /api/ai/studio-assist
  const handleRunGeminiBranchAssist = async () => {
    if (!selectedNode) return;
    setAiLoading(true);
    setAiError(null);
    setAiSummaryText(null);
    try {
      const siblings = atlasState.nodes
        .filter((n) => n.parentId === selectedNode.parentId && n.id !== selectedNode.id)
        .map((n) => n.title);
      const rootNode = atlasState.nodes.find((n) => n.id === atlasState.rootId);
      const res = await fetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'atlas-expand-branch',
          mode: aiBranchMode,
          nodeTitle: selectedNode.title,
          nodeNotes: selectedNode.notesMarkdown,
          siblings,
          rootTitle: rootNode?.title || scene.title,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.result) {
        setAiError(json.error || 'Gemini AI branch synthesis failed.');
        return;
      }
      const { state: next, addedCount } = applyAiExpandedNodes(
        atlasState,
        selectedNode.id,
        json.result
      );
      commitAtlasState(next);
      setAiSummaryText(json.result.summary || null);
      showToast(
        addedCount > 0
          ? `Added ${addedCount} AI sub-branches`
          : 'Applied AI analysis to branch'
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error calling Gemini AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunGeminiDocExtract = async () => {
    if (!aiDocDraft.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'atlas-extract-from-doc',
          docText: aiDocDraft.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.result) {
        setAiError(json.error || 'Document-to-Atlas extraction failed.');
        return;
      }
      const next = buildAtlasFromExtractedDoc(json.result, scene.title);
      commitAtlasState(next, json.result.rootTitle || scene.title);
      setSelectedNodeId(next.rootId);
      setAiModalOpen(false);
      setAiDocDraft('');
      showToast(`Extracted ${next.nodes.length} knowledge nodes from document`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error calling Gemini AI.');
    } finally {
      setAiLoading(false);
    }
  };

  // Optional Web Speech API Voice Branch Capture
  const handleVoiceCapture = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      showToast('Voice dictation requires a browser supporting Web Speech Recognition');
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListeningVoice(true);
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          const parentId = selectedNode?.id || atlasState.rootId;
          const { state: next, newNodeId } = addChildNode(atlasState, parentId, transcript);
          commitAtlasState(next);
          if (newNodeId) setSelectedNodeId(newNodeId);
          showToast(`Captured "${transcript}"`);
        }
      };
      rec.onerror = () => {
        setIsListeningVoice(false);
        showToast('Microphone unavailable or permission denied');
      };
      rec.onend = () => setIsListeningVoice(false);
      rec.start();
    } catch {
      setIsListeningVoice(false);
      showToast('Could not start microphone dictation');
    }
  };

  // Global keyboard shortcuts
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
        if (pitchModeOpen) setPitchModeOpen(false);
        else if (zenModeOpen) setZenModeOpen(false);
        else if (graphModalOpen) setGraphModalOpen(false);
        else if (flashcardsOpen) setFlashcardsOpen(false);
        else if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (boardMenuOpen) setBoardMenuOpen(false);
        else if (atlasState.focusBranchId) {
          commitAtlasState({ ...atlasState, focusBranchId: null });
        }
        return;
      }

      if (pitchModeOpen || editing || e.metaKey || e.ctrlKey) return;

      const activeId = selectedNodeId || atlasState.rootId;

      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        if (activeId) handleReorderSibling(activeId, e.key === 'ArrowUp' ? -1 : 1);
        return;
      }

      if (e.altKey) return;

      const byKey: Record<string, AtlasViewMode> = {
        '1': 'mindmap',
        '2': 'tree',
        '3': 'fishbone',
        '4': 'timeline',
        '5': 'treematrix',
        '6': 'outline',
        '7': 'matrix',
        '8': 'topology',
      };
      if (!zenModeOpen && byKey[e.key]) {
        e.preventDefault();
        commitAtlasState({ ...atlasState, viewMode: byKey[e.key] });
        return;
      }

      if (e.key === 'Enter' && e.shiftKey && activeId && atlasState.viewMode !== 'matrix') {
        e.preventDefault();
        handleInsertParent(activeId);
      } else if (e.key === 'Tab' && !e.shiftKey && activeId && atlasState.viewMode !== 'matrix') {
        e.preventDefault();
        handleAddChild(activeId);
      } else if (e.key === 'Enter' && activeId && atlasState.viewMode !== 'matrix') {
        e.preventDefault();
        handleAddSibling(activeId);
      } else if (e.key === ' ' && activeId && atlasState.viewMode !== 'matrix') {
        e.preventDefault();
        handleToggleCollapse(activeId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    aiModalOpen,
    atlasState,
    boardMenuOpen,
    commitAtlasState,
    exportModalOpen,
    flashcardsOpen,
    graphModalOpen,
    handleAddChild,
    handleAddSibling,
    handleInsertParent,
    handleReorderSibling,
    handleToggleCollapse,
    pitchModeOpen,
    selectedNodeId,
    zenModeOpen,
  ]);

  const handleCommitTitle = () => {
    const trimmed = titleDraft.trim() || 'Untitled Knowledge Atlas';
    setTitleDraft(trimmed);
    if (trimmed !== scene.title) {
      commitAtlasState(atlasState, trimmed);
    }
  };

  const handleSetViewMode = (viewMode: AtlasViewMode) => {
    commitAtlasState({ ...atlasState, viewMode });
  };

  const handleDepthPreset = (depth: 1 | 2 | 'all') => {
    commitAtlasState(setExpandDepth(atlasState, depth));
    showToast(depth === 'all' ? 'Expanded all branches' : `Showing depth level ${depth}`);
  };

  const handleImportOutlineOrCanvas = () => {
    const raw = importTextDraft.trim();
    if (!raw) return;
    if (raw.startsWith('{')) {
      const parsed = importObsidianCanvasToAtlas(raw, scene.title);
      commitAtlasState(parsed);
      setSelectedNodeId(parsed.rootId);
      showToast(`Imported ${parsed.nodes.length} nodes from Obsidian Canvas`);
    } else if (/apiVersion:\s*backstage\.io/i.test(raw) || /\bkind:\s*(Component|API|Resource)\b/i.test(raw)) {
      const parsed = importBackstageYamlToAtlas(raw, scene.title);
      commitAtlasState(parsed);
      setSelectedNodeId(parsed.rootId);
      showToast(`Imported ${parsed.nodes.length} Backstage catalog entities into SRE Topology`);
    } else {
      const parsed = parseMarkdownOutlineToAtlas(raw, scene.title);
      commitAtlasState(parsed);
      setSelectedNodeId(parsed.rootId);
      showToast(`Imported ${parsed.nodes.length} nodes from Markdown`);
    }
    setImportTextDraft('');
    setExportModalOpen(false);
  };

  const handleIngestTelemetry = () => {
    const res = ingestTelemetrySnapshot(atlasState, telemetryDraft);
    if (res.error) {
      setTelemetryError(res.error);
      return;
    }
    setTelemetryError(null);
    commitAtlasState({ ...res.state, viewMode: 'topology' });
    setTelemetryModalOpen(false);
    showToast(
      `Ingested telemetry for ${res.updatedCount} service${res.updatedCount === 1 ? '' : 's'} (${res.breachedCount} SLA breach${res.breachedCount === 1 ? '' : 'es'})`
    );
  };

  const executiveBrief = useMemo(
    () => synthesizeSubtreeBrief(scene.title, atlasState, selectedNode?.id || atlasState.rootId),
    [atlasState, scene.title, selectedNode?.id]
  );

  const syncLabel =
    cloudSyncStatus === 'saving' || localSaveStatus === 'saving'
      ? 'Saving…'
      : cloudSyncStatus === 'synced'
      ? 'Cloud synced'
      : 'Saved locally';

  const safeSlug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-atlas';

  return (
    <div
      data-testid="atlas-studio-app"
      className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* DEDICATED CALQUE ATLAS TOP NAVBAR (48px Unified Chrome) */}
      <header className="calque-header sm:px-4">
        {/* Zone 1: Back, Atlas Board Switcher + Templates & Editable Map Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToWorkspace}
            aria-label="Back to Workspace"
            className="calque-btn-secondary !px-2.5 shrink-0"
          >
            <IconArrowLeft size={14} />
            <span className="hidden 2xl:inline">Workspace</span>
          </button>

          <div className="relative" ref={boardMenuRef}>
            <button
              type="button"
              onClick={() => setBoardMenuOpen((v) => !v)}
              aria-expanded={boardMenuOpen}
              data-testid="atlas-board-menu-btn"
              className="h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <VelumStudioEmblem size={16} app="atlas" />
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em]">Atlas</span>
              <IconChevronDown size={12} className="opacity-60" />
            </button>

            {boardMenuOpen && (
              <div className="calque-inspector absolute left-0 top-10 w-72 p-2 z-50 max-h-[82vh] overflow-y-auto">
                <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Calque Atlas Maps ({atlasBoards.length})
                </div>
                <div className="max-h-40 overflow-y-auto space-y-0.5 my-1">
                  {atlasBoards.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onSwitchScene(b.id);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        b.id === scene.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="truncate">{b.title}</span>
                      {b.id === scene.id && <IconCheck size={12} />}
                    </button>
                  ))}
                </div>

                <div className="border-t border-[var(--velum-border)] pt-1.5 mt-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBoardMenuOpen(false);
                      onCreateAtlasBoard();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <IconPlus size={12} />
                    <span>New Blank Atlas</span>
                  </button>

                  <div className="px-2 pt-1.5 pb-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Load Starter Template
                  </div>
                  {ATLAS_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      data-testid={`atlas-template-${tpl.id}`}
                      onClick={() => handleApplyTemplate(tpl.id, tpl.name)}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[12px] cursor-pointer"
                    >
                      <div className="font-medium">{tpl.name}</div>
                      <div className="text-[10.5px] text-[var(--velum-ink-muted)] truncate">{tpl.description}</div>
                    </button>
                  ))}

                  {onPromoteBoard && (
                    <>
                      <div className="my-1 border-t border-[var(--velum-border)]" />
                      <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Promote To…
                      </div>
                      <button
                        type="button"
                        data-testid="studio-promote-atlas-to-plan"
                        onClick={() => {
                          setBoardMenuOpen(false);
                          onPromoteBoard('atlas-to-plan');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium flex items-center justify-between cursor-pointer"
                      >
                        <span>Promote to Plan Roadmap</span>
                        <IconArrowRight size={12} className="opacity-60" />
                      </button>
                      <button
                        type="button"
                        data-testid="studio-promote-incident-pack"
                        onClick={() => {
                          setBoardMenuOpen(false);
                          onPromoteBoard('atlas-incident-pack');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-[8px] hover:bg-[#fef2f2] dark:hover:bg-[#2a1215] text-[#b91c1c] dark:text-[#fca5a5] text-[12px] font-medium flex items-center justify-between cursor-pointer"
                      >
                        <span>Create Incident Deck + Tasks</span>
                        <IconArrowRight size={12} className="opacity-70" />
                      </button>
                      <button
                        type="button"
                        data-testid="studio-promote-board-to-deck"
                        onClick={() => {
                          setBoardMenuOpen(false);
                          onPromoteBoard('board-to-deck');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium flex items-center justify-between cursor-pointer"
                      >
                        <span>Present Live in Deck</span>
                        <IconArrowRight size={12} className="opacity-60" />
                      </button>
                    </>
                  )}
                  <div className="my-1 border-t border-[var(--velum-border)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setBoardMenuOpen(false);
                      onBackToMarketing();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink-secondary)] cursor-pointer"
                  >
                    Atlas Overview Page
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
            aria-label="Atlas map title"
            className="hidden sm:block min-w-[120px] w-40 2xl:w-56 h-8 px-2 rounded-[8px] bg-transparent hover:bg-[var(--velum-surface-muted)] focus:bg-[var(--velum-surface-muted)] text-[13px] font-semibold truncate border border-transparent focus:border-[var(--velum-accent)] focus:outline-none"
          />
        </div>

        {/* Zone 2: Progressive 3 Primary Views + More Views Switcher (Desktop) */}
        <div className="hidden lg:flex items-center gap-1.5 relative" ref={moreViewsRef}>
          <div
            role="tablist"
            aria-label="Calque Atlas Views"
            className="inline-flex calque-segment-track"
          >
            {VIEW_TABS.filter((t) =>
              t.id === 'topology' || t.id === 'mindmap' || t.id === 'matrix' || atlasState.viewMode === t.id
            ).map((tab) => {
              const active = atlasState.viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`atlas-view-tab-${tab.id}`}
                  data-active={active ? 'true' : 'false'}
                  onClick={() => handleSetViewMode(tab.id)}
                  className="calque-segment-btn"
                >
                  <span>{tab.label}</span>
                  <span className="hidden 2xl:inline font-mono text-[9.5px] opacity-55">
                    {tab.shortcut}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            data-testid="atlas-more-views-btn"
            aria-expanded={moreViewsOpen}
            onClick={() => setMoreViewsOpen((v) => !v)}
            className="calque-btn-secondary !h-7 !px-2 !text-[11.5px]"
          >
            <span>More</span>
            <IconChevronDown size={11} className="opacity-60" />
          </button>
          {moreViewsOpen && (
            <div
              role="menu"
              data-testid="atlas-more-views-menu"
              className="calque-inspector absolute right-0 top-10 w-44 p-1 z-50 text-[12px]"
            >
              {VIEW_TABS.filter((t) => t.id !== 'topology' && t.id !== 'mindmap' && t.id !== 'matrix').map((tab) => {
                const active = atlasState.viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`atlas-more-tab-${tab.id}`}
                    onClick={() => {
                      setMoreViewsOpen(false);
                      handleSetViewMode(tab.id);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-[7px] flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                        : 'hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[10px] opacity-60">{tab.shortcut}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Zone 3: Filters Toggle, Zen, Pitch, AI Studio, Export, + Branch & Theme */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden 2xl:inline font-mono text-[11px] text-[var(--velum-ink-muted)] mr-1">
            {syncLabel}
          </span>

          <button
            type="button"
            data-testid="atlas-filters-toggle"
            aria-pressed={filtersBarOpen || filterMatched !== null}
            onClick={() => setFiltersBarOpen((v) => !v)}
            className={`calque-btn-secondary ${
              filtersBarOpen || filterMatched !== null
                ? '!border-[#000000] dark:!border-[#ffffff] !bg-[var(--velum-surface-muted)]'
                : ''
            }`}
          >
            <span>Filters</span>
            {filterMatched !== null && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)]" />
            )}
          </button>

          <button
            type="button"
            data-testid="atlas-zen-open-btn"
            onClick={() => setZenModeOpen(true)}
            className="hidden md:inline-flex calque-btn-secondary"
          >
            Zen
          </button>

          <button
            type="button"
            data-testid="atlas-pitch-open-btn"
            onClick={() => setPitchModeOpen(true)}
            className="hidden sm:inline-flex calque-btn-secondary"
          >
            Pitch
          </button>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            data-testid="atlas-ai-open-btn"
            aria-label="AI Studio"
            title="AI Studio"
            className="calque-btn-secondary !bg-[var(--velum-surface-muted)]/70"
          >
            <IconSpark size={13} className="text-[var(--velum-accent)]" />
            <span className="hidden 2xl:inline">AI Studio</span>
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            data-testid="atlas-export-open-btn"
            aria-label="Export or Import Knowledge Atlas"
            className="calque-btn-secondary"
          >
            <IconDownload size={13} />
            <span className="hidden 2xl:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddChild(selectedNode?.id || atlasState.rootId)}
            data-testid="atlas-add-child-primary"
            className="calque-btn-primary"
          >
            <IconPlus size={12} />
            <span className="hidden sm:inline">
              {atlasState.viewMode === 'topology' ? 'Add Service' : 'Add Branch'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-8 h-8 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            {appTheme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
          </button>
        </div>
      </header>

      {/* COLLAPSIBLE SUB-BAR: ADAPTIVE MINDMAP DEPTH OR SRE TOPOLOGY CONTROLS + SEARCH */}
      {(filtersBarOpen ||
        filterMatched !== null ||
        (atlasState.tierFilter && atlasState.tierFilter !== 'all') ||
        (atlasState.cloudFilter && atlasState.cloudFilter !== 'all')) && (
      <div
        data-testid="atlas-subbar"
        className="shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto"
      >
        {/* Mobile/Tablet View Switcher */}
        <div className="flex lg:hidden items-center gap-1 shrink-0">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSetViewMode(tab.id)}
              className={`h-7 px-2 rounded-[8px] text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                atlasState.viewMode === tab.id
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'opacity-75'
              }`}
            >
              {tab.shortLabel}
            </button>
          ))}
        </div>

        {atlasState.viewMode === 'topology' ? (
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {/* Tier Filter */}
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e]">
              {(
                [
                  { id: 'all', label: 'All Tiers' },
                  { id: 'Tier-1', label: 'Tier-1' },
                  { id: 'Tier-2', label: 'Tier-2' },
                ] as Array<{ id: AtlasServiceTier | 'all'; label: string }>
              ).map((t) => {
                const active = (atlasState.tierFilter || 'all') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`atlas-subbar-tier-${t.id}`}
                    onClick={() => commitAtlasState({ ...atlasState, tierFilter: t.id })}
                    className={`h-6 px-2 rounded-[6px] font-mono text-[10.5px] font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Environment Switcher */}
            <div className="hidden md:inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e]">
              {(
                [
                  { id: 'prod', label: 'Prod' },
                  { id: 'staging', label: 'Staging' },
                  { id: 'dev', label: 'Dev' },
                ] as Array<{ id: AtlasEnvironment; label: string }>
              ).map((env) => {
                const active = (atlasState.environmentFilter || 'prod') === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    data-testid={`atlas-subbar-env-${env.id}`}
                    onClick={() => commitAtlasState({ ...atlasState, environmentFilter: env.id })}
                    className={`h-6 px-2 rounded-[6px] font-mono text-[10.5px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {env.label}
                  </button>
                );
              })}
            </div>

            {/* Live Health Counter Pill */}
            <div
              data-testid="atlas-health-counter"
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] font-mono text-[10.5px] tabular-nums whitespace-nowrap"
            >
              <span className="text-[#16a34a] font-semibold">{healthCounts.healthy} Healthy</span>
              <span className="opacity-40">·</span>
              <span className="text-[#d97706] font-semibold">{healthCounts.degraded} Degraded</span>
              <span className="opacity-40">·</span>
              <span className="text-[#dc2626] font-semibold">{healthCounts.outage} Outage</span>
            </div>

            <button
              type="button"
              data-testid="atlas-telemetry-open-btn"
              onClick={() => {
                setTelemetryError(null);
                setTelemetryModalOpen(true);
              }}
              className="h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              Telemetry
            </button>
          </div>
        ) : (
          /* Depth Controls & Knowledge Tools (Mind-Map / Outline Modes) */
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-60">
              Depth
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e]">
              {([1, 2, 'all'] as const).map((lvl) => (
                <button
                  key={String(lvl)}
                  type="button"
                  data-testid={`atlas-depth-${lvl}`}
                  onClick={() => handleDepthPreset(lvl)}
                  className="h-6 px-2 rounded-[6px] hover:bg-[#f7f7f5] dark:hover:bg-[#2a2a2e] font-mono text-[10.5px] font-semibold cursor-pointer"
                >
                  {lvl === 'all' ? 'All' : `L${lvl}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="atlas-focus-toggle-btn"
              onClick={() =>
                handleToggleFocusBranch(selectedNode?.id || atlasState.rootId)
              }
              aria-pressed={Boolean(atlasState.focusBranchId)}
              className={`h-7 px-2 rounded-[8px] border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                atlasState.focusBranchId
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                  : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f]'
              }`}
            >
              {atlasState.focusBranchId ? 'Focused' : 'Focus'}
            </button>

            <button
              type="button"
              data-testid="atlas-graph-open-btn"
              onClick={() => setGraphModalOpen(true)}
              className="h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              Graph ({knowledgeGraph.edges.length})
            </button>

            <button
              type="button"
              data-testid="atlas-flashcards-open-btn"
              onClick={() => setFlashcardsOpen(true)}
              className="h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              Flashcards
            </button>

            <button
              type="button"
              data-testid="atlas-voice-btn"
              onClick={handleVoiceCapture}
              className={`h-7 px-2.5 rounded-[8px] border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                isListeningVoice
                  ? 'bg-[#dc2626] text-[#ffffff] border-transparent'
                  : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f]'
              }`}
            >
              {isListeningVoice ? 'Listening…' : 'Dictate'}
            </button>
          </div>
        )}

        {/* Search & Tag Filter */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {filterMatched !== null ? (
            <div
              data-testid="atlas-filter-status"
              className={`hidden xl:inline-flex items-center gap-1.5 px-2 h-6 rounded-[6px] font-mono text-[10.5px] tabular-nums ${
                filterMatched.size === 0
                  ? 'bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca] dark:bg-[#3f1616] dark:text-[#fca5a5] dark:border-[#7f1d1d]'
                  : 'bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] dark:bg-[#1e293b] dark:text-[#93c5fd] dark:border-[#1d4ed8]'
              }`}
            >
              <span>
                {filterMatched.size === 0
                  ? '0 matches'
                  : `${filterMatched.size} match${filterMatched.size === 1 ? '' : 'es'}`}
              </span>
              {filterMatched.size > 0 && atlasState.viewMode === 'topology' && (
                <button
                  type="button"
                  data-testid="atlas-focus-match-btn"
                  onClick={() => {
                    const firstId = Array.from(filterMatched)[0];
                    if (firstId) {
                      setSelectedNodeId(firstId);
                      setFocusMatchTick((c) => c + 1);
                    }
                  }}
                  className="underline font-semibold cursor-pointer"
                >
                  Focus Match
                </button>
              )}
              <button
                type="button"
                data-testid="atlas-clear-filters-btn"
                onClick={handleClearFilters}
                className="underline font-semibold cursor-pointer"
              >
                Clear
              </button>
            </div>
          ) : atlasState.viewMode !== 'topology' ? (
            <span
              title={matrix.rows[0]?.title || undefined}
              className="font-mono text-[10.5px] opacity-65 hidden xl:inline-flex items-center gap-1 tabular-nums"
            >
              <span>{atlasState.nodes.length} nodes · Top:</span>
              <span className="truncate max-w-[140px]">{matrix.rows[0]?.title || '—'}</span>
            </span>
          ) : null}
          <input
            type="search"
            value={atlasState.searchQuery}
            onChange={(e) =>
              commitAtlasState({ ...atlasState, searchQuery: e.target.value })
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filterMatched && filterMatched.size > 0) {
                const firstId = Array.from(filterMatched)[0];
                if (firstId) {
                  setSelectedNodeId(firstId);
                  setFocusMatchTick((c) => c + 1);
                }
              }
            }}
            placeholder={
              atlasState.viewMode === 'topology'
                ? 'Find service, team, VPC...'
                : 'Filter nodes, tech, tags...'
            }
            data-testid="atlas-search-input"
            aria-label="Filter Atlas nodes and services"
            className="w-36 sm:w-44 h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] text-[12px]"
          />
          {allTags.length > 0 && (
            <select
              value={atlasState.tagFilter || ''}
              onChange={(e) =>
                commitAtlasState({
                  ...atlasState,
                  tagFilter: e.target.value || null,
                })
              }
              aria-label="Filter by tag"
              data-testid="atlas-tag-filter"
              className="hidden sm:block h-7 pl-2 pr-6 min-w-[92px] shrink-0 whitespace-nowrap rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] font-mono text-[11px]"
            >
              <option value="">All tags</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      )}

      {/* MAIN BODY */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative z-10">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden">
          {filterMatched &&
            filterMatched.size === 0 &&
            (atlasState.viewMode === 'outline' ||
              atlasState.viewMode === 'treematrix' ||
              atlasState.viewMode === 'matrix') && (
              <div
                data-testid="atlas-empty-filter-banner"
                className="shrink-0 px-4 py-2 bg-[#fef2f2] dark:bg-[#2a1215] border-b border-[#fecaca] dark:border-[#7f1d1d] text-[#991b1b] dark:text-[#fca5a5] flex items-center justify-between gap-3 text-[12px]"
              >
                <span>
                  No nodes match &ldquo;{atlasState.searchQuery || `#${atlasState.tagFilter}`}&rdquo;.
                </span>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="h-6 px-2.5 rounded-[6px] border border-[#fca5a5] dark:border-[#991b1b] bg-[#ffffff] dark:bg-[#1b1b1f] font-mono text-[10.5px] font-semibold cursor-pointer"
                >
                  Clear Filter
                </button>
              </div>
            )}

          {atlasState.viewMode === 'topology' ? (
            <AtlasTopologyCanvas
              state={atlasState}
              selectedNodeId={selectedNode?.id || null}
              focusMatchTick={focusMatchTick}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onUpdateAtlasState={(patch) => commitAtlasState({ ...atlasState, ...patch })}
              onAddService={handleAddChild}
              onLoadTopologyTemplate={() =>
                handleApplyTemplate('atlas-service-topology', 'Microservice Topology & SRE Catalog')
              }
              onClearFilters={handleClearFilters}
              onNotify={showToast}
              onCreateIncidentPack={
                onPromoteBoard ? () => onPromoteBoard('atlas-incident-pack') : undefined
              }
            />
          ) : atlasState.viewMode === 'outline' ? (
            <AtlasOutlineView
              state={atlasState}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onUpdateNode={handleUpdateNode}
              onAddChild={handleAddChild}
              onAddSibling={handleAddSibling}
              onToggleCollapse={handleToggleCollapse}
              onReorderSibling={handleReorderSibling}
              onIndentNode={(id) => commitAtlasState(indentNode(atlasState, id))}
              onOutdentNode={(id) => commitAtlasState(outdentNode(atlasState, id))}
            />
          ) : atlasState.viewMode === 'treematrix' ? (
            <AtlasTreeMatrixView
              state={atlasState}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onUpdateNode={handleUpdateNode}
              onAddChild={handleAddChild}
            />
          ) : atlasState.viewMode === 'matrix' ? (
            <AtlasDecisionMatrixView
              title={scene.title}
              state={atlasState}
              matrix={matrix}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onUpdateScore={(nodeId, critId, score) =>
                commitAtlasState(updateOptionScore(atlasState, nodeId, critId, score))
              }
              onUpdateWeight={(critId, weight) =>
                commitAtlasState(updateCriterionWeight(atlasState, critId, weight))
              }
              onAddCriterion={(name, weight) => {
                commitAtlasState(addDecisionCriterion(atlasState, name, weight));
                showToast(`Added criterion "${name}"`);
              }}
              onAddOption={() => handleAddChild(atlasState.rootId)}
              onNotify={showToast}
            />
          ) : (
            <AtlasSpatialCanvas
              state={atlasState}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onAddChild={handleAddChild}
              onToggleCollapse={handleToggleCollapse}
              onClearFilters={handleClearFilters}
              onAddFloatingTopic={() => {
                const { state: next, newNodeId } = addFloatingTopic(atlasState);
                commitAtlasState(next);
                if (newNodeId) setSelectedNodeId(newNodeId);
                showToast('Added Parking Lot idea');
              }}
              onDockFloatingNode={(floatingId, targetParentId) => {
                commitAtlasState(dockFloatingNode(atlasState, floatingId, targetParentId));
                showToast('Docked floating topic onto branch');
              }}
              onSetSkeletonTheme={(th: AtlasSkeletonTheme) =>
                commitAtlasState({ ...atlasState, skeletonTheme: th })
              }
              onDeleteRelation={(relId) => {
                commitAtlasState(deleteRelationArc(atlasState, relId));
                showToast('Removed relationship arc');
              }}
            />
          )}
        </div>

        {/* RIGHT RICH NODE NOTE SIDECAR (Desktop - opens only when a node is selected) */}
        {selectedNode && (
          <div className="hidden lg:flex">
            <AtlasNodeSidecar
              state={atlasState}
              node={selectedNode}
              allScenes={allScenes}
              currentSceneId={scene.id}
              incomingBacklinks={knowledgeGraph.backlinksByNodeId[selectedNode.id] || []}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onAddChild={handleAddChild}
              onExpandWithAi={handleLocalQuickExpand}
              onToggleFocusBranch={handleToggleFocusBranch}
              onToggleBoundary={handleToggleBoundary}
              onAddRelationArc={handleAddRelationArc}
              onSpawnExcerptInsight={handleSpawnExcerptInsight}
              onOpenBacklinkScene={onSwitchScene}
              onTraceDependencies={(nodeId) => {
                const nextTrace = atlasState.traceServiceId === nodeId ? null : nodeId;
                commitAtlasState({
                  ...atlasState,
                  viewMode: 'topology',
                  traceServiceId: nextTrace,
                  blastSourceId: null,
                });
                showToast(
                  nextTrace
                    ? 'Tracing upstream & downstream service dependencies'
                    : 'Cleared dependency trace'
                );
              }}
              onSimulateOutage={(nodeId) => {
                const nextBlast = atlasState.blastSourceId === nodeId ? null : nodeId;
                commitAtlasState({
                  ...atlasState,
                  viewMode: 'topology',
                  blastSourceId: nextBlast,
                  traceServiceId: null,
                });
                showToast(
                  nextBlast
                    ? 'Simulating downstream & caller blast radius'
                    : 'Cleared blast-radius simulation'
                );
              }}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>
        )}

        {/* BOTTOM-CENTER TOAST WITH OPTIONAL UNDO */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            data-testid="atlas-toast"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium shadow-lg whitespace-nowrap flex items-center gap-2.5"
          >
            <span>{toastMsg}</span>
            {undoEntry && (
              <button
                type="button"
                data-testid="atlas-undo-toast-btn"
                onClick={() => {
                  commitAtlasState(undoEntry.state);
                  if (undoEntry.selectedId) setSelectedNodeId(undoEntry.selectedId);
                  setUndoEntry(null);
                  setToastMsg(null);
                }}
                className="px-2 py-0.5 rounded-full bg-[#ffffff] text-[#000000] dark:bg-[#000000] dark:text-[#ffffff] font-semibold text-[11px] cursor-pointer"
              >
                {undoEntry.label}
              </button>
            )}
          </div>
        )}
      </main>

      {/* ZEN MODE & PITCH MODE FULLSCREEN OVERLAYS */}
      {zenModeOpen && (
        <ZenModeOverlay
          state={atlasState}
          selectedNodeId={selectedNode?.id || null}
          onSelectNode={(id) => setSelectedNodeId(id)}
          onAddChild={handleAddChild}
          onToggleCollapse={handleToggleCollapse}
          onAddFloatingTopic={() => {
            const { state: next, newNodeId } = addFloatingTopic(atlasState);
            commitAtlasState(next);
            if (newNodeId) setSelectedNodeId(newNodeId);
          }}
          onDockFloatingNode={(floatingId, targetParentId) =>
            commitAtlasState(dockFloatingNode(atlasState, floatingId, targetParentId))
          }
          onSetSkeletonTheme={(th) =>
            commitAtlasState({ ...atlasState, skeletonTheme: th })
          }
          onUpdateGoal={(goal) => commitAtlasState({ ...atlasState, sessionGoal: goal })}
          onExit={() => setZenModeOpen(false)}
        />
      )}

      {pitchModeOpen && (
        <PitchModeOverlay
          title={scene.title}
          state={atlasState}
          onExit={() => setPitchModeOpen(false)}
        />
      )}

      {graphModalOpen && (
        <KnowledgeGraphModal
          currentSceneId={scene.id}
          title={scene.title}
          state={atlasState}
          allScenes={allScenes}
          onSelectLocalNode={(nodeId) => setSelectedNodeId(nodeId)}
          onOpenExternalScene={onSwitchScene}
          onClose={() => setGraphModalOpen(false)}
        />
      )}

      {flashcardsOpen && (
        <FlashcardsStudyModal
          title={scene.title}
          state={atlasState}
          onClose={() => setFlashcardsOpen(false)}
          onNotify={showToast}
        />
      )}

      {/* AI KNOWLEDGE SYNTHESIZER, GEMINI EXPANDER & DOC EXTRACTOR MODAL */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="atlas-ai-title"
            data-testid="atlas-ai-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconSpark size={16} />
                <h2 id="atlas-ai-title" className="text-[15px] font-semibold">
                  AI Knowledge Studio
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                aria-label="Close AI modal"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>

            <div className="px-5 pt-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center gap-2">
              {(
                [
                  { id: 'branch', label: 'Expand Branch' },
                  { id: 'extract', label: 'Extract Doc → Atlas' },
                  { id: 'brief', label: 'Executive Brief' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setAiTab(t.id);
                    setAiError(null);
                  }}
                  className={`pb-2.5 px-2 text-[12.5px] font-semibold border-b-2 cursor-pointer ${
                    aiTab === t.id
                      ? 'border-[#000000] dark:border-[#ffffff] opacity-100'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-5 space-y-4 text-[13px]">
              {aiError && (
                <div className="p-3 rounded-[8px] border border-[#dc2626]/40 bg-[#fee2e2]/40 dark:bg-[#3f1616]/40 text-[#b91c1c] dark:text-[#fca5a5] text-[12px]">
                  {aiError}
                </div>
              )}

              {aiTab === 'branch' && (
                <>
                  <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">
                          AI Branch Co-Thinker · &ldquo;{selectedNode?.title || scene.title}&rdquo;
                        </div>
                        <div className="text-[12px] opacity-70">
                          Generate non-overlapping ideas, red-team failure modes, or strategic trade-offs.
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'sub_ideas', label: 'Sub-Ideas' },
                          { id: 'red_team', label: 'Red-Team' },
                          { id: 'pros_cons', label: 'Pros & Cons' },
                          { id: 'synthesize', label: 'Synthesize' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setAiBranchMode(m.id)}
                          className={`h-8 rounded-[8px] border text-[11.5px] font-medium cursor-pointer ${
                            aiBranchMode === m.id
                              ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                              : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="atlas-modal-expand-btn"
                        onClick={() => {
                          if (selectedNode) handleLocalQuickExpand(selectedNode.id);
                          setAiModalOpen(false);
                        }}
                        className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
                      >
                        Quick Local Expand
                      </button>

                      <button
                        type="button"
                        disabled={aiLoading}
                        data-testid="atlas-gemini-expand-btn"
                        onClick={handleRunGeminiBranchAssist}
                        className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <IconSpark size={12} />
                        <span>{aiLoading ? 'Generating…' : 'Generate with AI'}</span>
                      </button>
                    </div>
                  </div>

                  {aiSummaryText && (
                    <div className="p-3.5 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12.5px] leading-relaxed whitespace-pre-wrap">
                      {aiSummaryText}
                    </div>
                  )}
                </>
              )}

              {aiTab === 'extract' && (
                <div className="space-y-3">
                  <div className="text-[12px] opacity-75">
                    Paste a meeting transcript, PRD, or article text. Calque AI will synthesize themes, hierarchy, and verbatim evidence quotes into a structured Atlas.
                  </div>
                  <textarea
                    rows={7}
                    value={aiDocDraft}
                    onChange={(e) => setAiDocDraft(e.target.value)}
                    placeholder="Paste research doc, meeting transcript, or specification..."
                    data-testid="atlas-ai-doc-input"
                    className="w-full p-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12.5px]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={aiLoading || !aiDocDraft.trim()}
                      data-testid="atlas-ai-extract-btn"
                      onClick={handleRunGeminiDocExtract}
                      className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                    >
                      <IconSpark size={12} />
                      <span>{aiLoading ? 'Extracting Map…' : 'Convert Document to Atlas'}</span>
                    </button>
                  </div>
                </div>
              )}

              {aiTab === 'brief' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                      Live Executive Brief (Markdown)
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(executiveBrief);
                          setBriefCopied(true);
                          window.setTimeout(() => setBriefCopied(false), 1800);
                        } catch {
                          showToast('Copy unavailable in this browser context');
                        }
                      }}
                      className="h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      {briefCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                      <span>{briefCopied ? 'Copied' : 'Copy Brief'}</span>
                    </button>
                  </div>
                  <pre className="max-h-64 overflow-y-auto p-3.5 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[11.5px] whitespace-pre-wrap leading-relaxed">
                    {executiveBrief}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EXPORT / IMPORT OPEN FORMATS MODAL */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="atlas-export-title"
            data-testid="atlas-export-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <h2 id="atlas-export-title" className="text-[15px] font-semibold">
                Export &amp; Import Knowledge Atlas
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
            <div className="p-5 space-y-2.5 text-[13px] max-h-[80vh] overflow-y-auto">
              <button
                type="button"
                data-testid="atlas-export-md-btn"
                onClick={() => {
                  const md = exportAtlasToMarkdown(scene.title, atlasState);
                  triggerDownload(`${safeSlug}.md`, md, 'text/markdown;charset=utf-8');
                  showToast('Downloaded Markdown outline');
                }}
                className="w-full h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>Download Markdown Outline (.md)</span>
                <IconDownload size={14} />
              </button>

              <button
                type="button"
                data-testid="atlas-export-obsidian-btn"
                onClick={() => {
                  const canvasJson = exportAtlasToObsidianCanvas(scene.title, atlasState);
                  triggerDownload(`${safeSlug}.canvas`, canvasJson, 'application/json;charset=utf-8');
                  showToast('Downloaded Obsidian JSON Canvas (.canvas)');
                }}
                className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
              >
                <span>Download Obsidian Canvas (.canvas)</span>
                <IconDownload size={14} />
              </button>

              <button
                type="button"
                data-testid="atlas-export-opml-btn"
                onClick={() => {
                  const opml = exportAtlasToOpml(scene.title, atlasState);
                  triggerDownload(`${safeSlug}.opml`, opml, 'application/xml;charset=utf-8');
                  showToast('Downloaded OPML 2.0 (XMind / MindNode)');
                }}
                className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
              >
                <span>Download OPML 2.0 (.opml)</span>
                <IconDownload size={14} />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="atlas-export-svg-btn"
                  onClick={() => {
                    const svg = exportAtlasToSvg(scene.title, atlasState);
                    triggerDownload(`${safeSlug}.svg`, svg, 'image/svg+xml;charset=utf-8');
                    showToast('Downloaded SVG vector diagram');
                  }}
                  className="h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer text-[12px]"
                >
                  <span>Vector (.svg)</span>
                  <IconDownload size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const html = exportAtlasToPrintHtml(scene.title, atlasState);
                    triggerDownload(`${safeSlug}-poster.html`, html, 'text/html;charset=utf-8');
                    showToast('Downloaded Printable HTML Poster');
                  }}
                  className="h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer text-[12px]"
                >
                  <span>Print (.html)</span>
                  <IconDownload size={13} />
                </button>
              </div>

              <button
                type="button"
                data-testid="atlas-export-backstage-btn"
                onClick={() => {
                  const yaml = exportAtlasToBackstageYaml(scene.title, atlasState);
                  triggerDownload(`${safeSlug}-catalog-info.yaml`, yaml, 'text/yaml;charset=utf-8');
                  showToast('Downloaded Spotify Backstage catalog-info.yaml');
                }}
                className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
              >
                <span>Backstage Service Catalog (catalog-info.yaml)</span>
                <IconDownload size={14} />
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    `${safeSlug}.atlas.json`,
                    JSON.stringify({ title: scene.title, atlas: atlasState }, null, 2),
                    'application/json;charset=utf-8'
                  );
                  showToast('Downloaded Atlas JSON backup');
                }}
                className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
              >
                <span>Download JSON Backup</span>
                <IconDownload size={14} />
              </button>

              <div className="pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                    Import Backstage YAML, Obsidian .Canvas, or Markdown
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setImportTextDraft(
                        exportAtlasToBackstageYaml(scene.title, createDefaultAtlasState('atlas-service-topology'))
                      )
                    }
                    className="font-mono text-[10px] underline opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    Sample YAML
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={importTextDraft}
                  onChange={(e) => setImportTextDraft(e.target.value)}
                  data-testid="atlas-import-textarea"
                  placeholder="Paste Backstage catalog-info.yaml (apiVersion: backstage.io/v1alpha1), Obsidian .canvas JSON, or Markdown bullets..."
                  className="w-full p-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11.5px]"
                />
                <button
                  type="button"
                  data-testid="atlas-import-submit-btn"
                  onClick={handleImportOutlineOrCanvas}
                  disabled={!importTextDraft.trim()}
                  className="w-full h-9 rounded-[8px] border border-[#000000] dark:border-[#ffffff] font-semibold text-[12px] disabled:opacity-40 cursor-pointer"
                >
                  Import &amp; Replace Map
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TELEMETRY JSON SNAPSHOT INGESTOR MODAL */}
      {telemetryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setTelemetryModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="atlas-telemetry-title"
            data-testid="atlas-telemetry-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div>
                <h2 id="atlas-telemetry-title" className="text-[15px] font-semibold">
                  Ingest Live Telemetry Snapshot
                </h2>
                <p className="font-mono text-[11px] opacity-65">
                  Batch-update service p99 latency, error rate, and Outage Auras from JSON metrics
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTelemetryModalOpen(false)}
                aria-label="Close telemetry modal"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[13px]">
              {telemetryError && (
                <div className="p-2.5 rounded-[8px] border border-[#dc2626]/40 bg-[#fee2e2]/40 text-[#b91c1c] dark:text-[#fca5a5] text-[12px]">
                  {telemetryError}
                </div>
              )}
              <textarea
                rows={7}
                value={telemetryDraft}
                onChange={(e) => setTelemetryDraft(e.target.value)}
                data-testid="atlas-telemetry-input"
                aria-label="Telemetry JSON payload"
                className="w-full p-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11.5px]"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTelemetryDraft(
                      JSON.stringify(
                        atlasState.nodes.slice(0, 4).map((n, idx) => ({
                          id: n.id,
                          p99Ms: idx === 1 ? 310 : 28 + idx * 12,
                          errorRate: idx === 1 ? 6.4 : 0.02,
                          status: idx === 1 ? 'outage' : 'healthy',
                        })),
                        null,
                        2
                      )
                    )
                  }
                  className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px] font-medium cursor-pointer"
                >
                  Load Live Sample
                </button>
                <button
                  type="button"
                  data-testid="atlas-telemetry-ingest-btn"
                  onClick={handleIngestTelemetry}
                  className="h-8 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold cursor-pointer"
                >
                  Apply Telemetry Snapshot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
