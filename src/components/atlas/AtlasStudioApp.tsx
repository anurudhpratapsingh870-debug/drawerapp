import {
  Check,
  ChevronDown,
  Columns2,
  Download,
  Filter,
  GitBranch,
  LayoutGrid,
  ListTree,
  Map as MapIcon,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { StudioSymbol } from '../icons/StudioSymbol';
import { isCloudInfrastructureBoard } from './atlasUiUtils';
import './atlas-northstar.css';
import { StudioSidePanel } from '../ui/StudioSidePanel';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  ATLAS_TEMPLATES,
  AtlasAiPatchResult,
  AtlasCloudProvider,
  AtlasEnvironment,
  AtlasNode,
  AtlasQaResponse,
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
  applyAtlasAiEditPatch,
  buildAtlasFromExtractedDoc,
  buildAtlasRagIndex,
  buildKnowledgeGraph,
  computeTopologyCostRollup,
  createDefaultAtlasState,
  deleteAtlasNode,
  deleteAtlasNodePromoteChildren,
  deleteRelationArc,
  dockFloatingNode,
  evaluateDecisionMatrix,
  evaluateNodeSlaBreach,
  expandBranchWithSuggestions,
  extractWorkspaceContextForAtlas,
  exportAtlasToBackstageYaml,
  exportAtlasToMarkdown,
  exportAtlasToObsidianCanvas,
  exportAtlasToOpml,
  exportAtlasToPrintHtml,
  exportAtlasToSvg,
  getAtlasNodeAncestryPath,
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
  IconRedo,
  IconSearch,
  IconSpark,
  IconSun,
  IconUndo,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { AtlasSpatialCanvas } from './AtlasSpatialCanvas';
import { AtlasOutlineView } from './AtlasOutlineView';
import { AtlasDecisionMatrixView } from './AtlasDecisionMatrixView';
import { AtlasTreeMatrixView } from './AtlasTreeMatrixView';
import { AtlasTopologyCanvas } from './AtlasTopologyCanvas';
import { AtlasNodeSidecar } from './AtlasNodeSidecar';
import { AtlasCommandPalette } from './AtlasCommandPalette';
import { AtlasCommandItem, resolveInlineTitleCommit } from './atlasUiUtils';
import {
  FlashcardsStudyModal,
  KnowledgeGraphModal,
  PitchModeOverlay,
  ZenModeOverlay,
} from './AtlasExperienceOverlays';
import { StudioTopBar } from '../ui/StudioTopBar';
import { StudioFileNavigation } from '../ui/StudioFileNavigation';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from '../ui/LinkedSuiteSwitcher';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
} from '@/src/components/ui';
import { AtlasAiCommandBar } from './AtlasAiCommandBar';
import { StudioBrandGraphButton } from '../studio/StudioBrandGraphButton';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { ErrorState } from '../ui/ErrorState';
import { playTactileSound } from '../../utils/tactileSound';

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

function normalizeInitialAtlasState(scene: SceneDocument): AtlasState {
  const hydrated = hydrateAtlasState(scene);
  if (
    hydrated.viewMode === 'topology' &&
    !isCloudInfrastructureBoard({ nodes: hydrated.nodes, title: scene.title })
  ) {
    return { ...hydrated, viewMode: 'mindmap' };
  }
  return hydrated;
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
  const [atlasState, setAtlasState] = useState<AtlasState>(() => normalizeInitialAtlasState(scene));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [splitView, setSplitView] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [headerMoreOpen, setHeaderMoreOpen] = useState(false);
  const [focusNotesTick, setFocusNotesTick] = useState(0);
  const [focusLinkTick, setFocusLinkTick] = useState(0);

  // Modals, Progressive Disclosure & Immersive Modes
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [moreViewsOpen, setMoreViewsOpen] = useState(false);
  const [filtersBarOpen, setFiltersBarOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [graphModalOpen, setGraphModalOpen] = useState(false);
  const [flashcardsOpen, setFlashcardsOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [zenModeOpen, setZenModeOpen] = useState(false);
  const [pitchModeOpen, setPitchModeOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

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

  // Multi-step Undo/Redo + Inline AI Copilot / RAG Q&A
  const [undoStack, setUndoStack] = useState<Array<{ state: AtlasState; title: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ state: AtlasState; title: string }>>([]);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [pendingAiPatch, setPendingAiPatch] = useState<AtlasAiPatchResult | null>(null);
  const [qaResult, setQaResult] = useState<AtlasQaResponse | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const aiCommandInputRef = useRef<HTMLInputElement | null>(null);

  const sceneIdRef = useRef(scene.id);
  const isEditingTitleRef = useRef(false);
  const skipBlurCommitRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = normalizeInitialAtlasState(scene);
      setAtlasState(hydrated);
      setSplitView(false);
      setTitleDraft(scene.title);
      isEditingTitleRef.current = false;
      setSelectedNodeId(null);
      setFiltersBarOpen(false);
      setUndoStack([]);
      setRedoStack([]);
      setPendingAiPatch(null);
      setQaResult(null);
      setCopilotError(null);
    }
  }, [scene]);

  useEffect(() => {
    if (!isEditingTitleRef.current) {
      setTitleDraft(scene.title);
    }
  }, [scene.title]);

  useEffect(() => {
    document.title = `Calque Atlas — ${scene.title}`;
  }, [scene.title]);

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
    (nextState: AtlasState, overrideTitle?: string, options?: { skipHistory?: boolean }) => {
      const nextTitle = overrideTitle !== undefined ? overrideTitle : scene.title;
      if (!options?.skipHistory) {
        setUndoStack((prev) => [...prev.slice(-39), { state: atlasState, title: scene.title }]);
        setRedoStack([]);
      }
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
    [atlasState, onUpdateScene, scene]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), { state: atlasState, title: scene.title }]);
    commitAtlasState(prev.state, prev.title, { skipHistory: true });
    setTitleDraft(prev.title);
    showToast('Undid last change');
  }, [atlasState, commitAtlasState, scene.title, showToast, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), { state: atlasState, title: scene.title }]);
    commitAtlasState(next.state, next.title, { skipHistory: true });
    setTitleDraft(next.title);
    showToast('Redid change');
  }, [atlasState, commitAtlasState, redoStack, scene.title, showToast]);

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

  const costRollup = useMemo(() => computeTopologyCostRollup(atlasState), [atlasState]);

  const focusBreadcrumbs = useMemo(
    () => (atlasState.focusBranchId ? getAtlasNodeAncestryPath(atlasState, atlasState.focusBranchId) : []),
    [atlasState]
  );

  const workspaceContext = useMemo(
    () => extractWorkspaceContextForAtlas(allScenes, scene.id),
    [allScenes, scene.id]
  );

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

  const handleDeleteNodePromoteChildren = useCallback(
    (nodeId: string) => {
      if (nodeId === atlasState.rootId) return;
      const target = atlasState.nodes.find((n) => n.id === nodeId);
      const next = deleteAtlasNodePromoteChildren(atlasState, nodeId);
      commitAtlasState(next);
      setSelectedNodeId(target?.parentId || atlasState.rootId);
      showToast(`Removed "${target?.title || 'node'}" & promoted its children`);
    },
    [atlasState, commitAtlasState, showToast]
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
      const res = await authorizedFetch('/api/ai/studio-assist', {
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
      const res = await authorizedFetch('/api/ai/studio-assist', {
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

  const handleCopilotSubmit = async (promptText: string, mode: 'edit' | 'qa') => {
    setCopilotLoading(true);
    setCopilotError(null);
    if (mode === 'qa') {
      setPendingAiPatch(null);
    } else {
      setQaResult(null);
    }
    try {
      const ragIndex = buildAtlasRagIndex(atlasState);
      const res = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'qa'
            ? { action: 'atlas-qa', question: promptText, ragIndex, workspaceContext }
            : {
                action: 'atlas-copilot-edit',
                prompt: promptText,
                ragIndex,
                workspaceContext,
                selectedNodeId: selectedNode?.id || '',
                rootId: atlasState.rootId,
              }
        ),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.result) {
        setCopilotError(json.error || 'Gemini Atlas Copilot request failed.');
        return;
      }
      if (mode === 'qa') {
        setQaResult(json.result as AtlasQaResponse);
      } else {
        const patchResult = applyAtlasAiEditPatch(
          atlasState,
          json.result,
          selectedNode?.id || atlasState.rootId
        );
        setPendingAiPatch(patchResult);
      }
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'Network error calling Gemini AI.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleApplyPendingPatch = () => {
    if (!pendingAiPatch) return;
    commitAtlasState(pendingAiPatch.nextState);
    showToast(pendingAiPatch.summary);
    setPendingAiPatch(null);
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

  // Capture-phase ⌘K / ⌘/ handler so Atlas owns its Quick Actions palette exclusively
  useEffect(() => {
    const onCaptureShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || e.key === '/')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onCaptureShortcut, true);
    return () => window.removeEventListener('keydown', onCaptureShortcut, true);
  }, []);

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
        if (e.defaultPrevented || target?.closest('[role=dialog], [role=menu]')) return;
        if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (pitchModeOpen) setPitchModeOpen(false);
        else if (zenModeOpen) setZenModeOpen(false);
        else if (graphModalOpen) setGraphModalOpen(false);
        else if (flashcardsOpen) setFlashcardsOpen(false);
        else if (telemetryModalOpen) setTelemetryModalOpen(false);
        else if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (boardMenuOpen) setBoardMenuOpen(false);
        else if (selectedNodeId) setSelectedNodeId(null);
        else if (outlineOpen) setOutlineOpen(false);
        else if (atlasState.focusBranchId) {
          commitAtlasState({ ...atlasState, focusBranchId: null });
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setComposerOpen(true);
        requestAnimationFrame(() => aiCommandInputRef.current?.focus());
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

      if (pitchModeOpen || editing || e.metaKey || e.ctrlKey || target?.closest('button, a, [role="menu"], [role="dialog"]')) return;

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
      } else if (e.key === 'Tab' && !e.shiftKey && selectedNodeId && target === document.body && activeId && atlasState.viewMode !== 'matrix') {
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
    commandPaletteOpen,
    commitAtlasState,
    exportModalOpen,
    flashcardsOpen,
    graphModalOpen,
    handleAddChild,
    handleAddSibling,
    handleInsertParent,
    handleRedo,
    handleReorderSibling,
    handleToggleCollapse,
    handleUndo,
    pitchModeOpen,
    outlineOpen,
    selectedNodeId,
    telemetryModalOpen,
    zenModeOpen,
  ]);

  const handleCommitTitle = () => {
    isEditingTitleRef.current = false;
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      setTitleDraft(scene.title);
      return;
    }
    const nextTitle = resolveInlineTitleCommit(titleDraft, scene.title);
    if (!titleDraft.trim()) {
      setTitleDraft(scene.title);
      return;
    }
    setTitleDraft(titleDraft.trim());
    if (nextTitle) {
      commitAtlasState(atlasState, nextTitle);
    }
  };

  const handleSetViewMode = (viewMode: AtlasViewMode) => {
    setSplitView(false);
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

  const branchToggle = (
    <button
      type="button"
      data-testid="atlas-branches-toggle"
      aria-expanded={outlineOpen}
      data-active={outlineOpen ? 'true' : 'false'}
      onClick={() => setOutlineOpen((v) => !v)}
      className="atlas-island-tab"
      title="Toggle branches tree"
    >
      <GitBranch size={14} aria-hidden="true" />
      <span className="hidden md:inline">Branches</span>
    </button>
  );

  const isSpatialMode =
    atlasState.viewMode === 'mindmap' ||
    atlasState.viewMode === 'tree' ||
    atlasState.viewMode === 'fishbone' ||
    atlasState.viewMode === 'timeline';

  const layoutLabel =
    VIEW_TABS.find((t) => t.id === atlasState.viewMode)?.shortLabel || 'Map';

  const islandsBar = (
    <div
      data-testid="atlas-islands-bar"
      className={`atlas-islands-bar flex items-center justify-between gap-2 ${
        splitView || atlasState.viewMode === 'treematrix' || atlasState.viewMode === 'matrix'
          ? 'shrink-0 px-3 py-2 bg-[var(--atlas-canvas-paper)] border-b border-[var(--velum-border)]'
          : 'absolute top-3 left-3 right-3 z-30 pointer-events-none'
      }`}
    >
      {/* Top-Left Floating Island: Map | Outline | Split | Branches */}
      <nav
        aria-label="Calque Atlas Views"
        className="atlas-island pointer-events-auto shrink-0"
      >
        <button
          type="button"
          data-testid="atlas-view-tab-mindmap"
          data-active={!splitView && isSpatialMode ? 'true' : 'false'}
          aria-pressed={!splitView && isSpatialMode}
          onClick={() => handleSetViewMode('mindmap')}
          className="atlas-island-tab"
        >
          <MapIcon size={14} aria-hidden="true" />
          <span>Map</span>
        </button>
        <button
          type="button"
          data-testid="atlas-view-tab-outline"
          data-active={!splitView && atlasState.viewMode === 'outline' ? 'true' : 'false'}
          aria-pressed={!splitView && atlasState.viewMode === 'outline'}
          onClick={() => handleSetViewMode('outline')}
          className="atlas-island-tab"
        >
          <ListTree size={14} aria-hidden="true" />
          <span>Outline</span>
        </button>
        <button
          type="button"
          data-testid="atlas-view-tab-split"
          data-active={splitView ? 'true' : 'false'}
          aria-pressed={splitView}
          onClick={() => setSplitView((v) => !v)}
          className="atlas-island-tab"
        >
          <Columns2 size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Split</span>
        </button>
        <span className="w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" aria-hidden="true" />
        {branchToggle}
      </nav>

      {/* Top-Right Floating Island: Theme | Layout | Search */}
      <div className="atlas-island pointer-events-auto shrink-0">
        <Popover open={themeMenuOpen} onOpenChange={setThemeMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="atlas-theme-btn"
              aria-expanded={themeMenuOpen}
              aria-label="Map theme"
              className="atlas-island-tab"
            >
              <Palette size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Theme</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-2 space-y-2 text-[12.5px]">
            <div className="px-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Branch style
            </div>
            <div className="grid grid-cols-3 gap-1">
              {([
                { id: 'monochrome', label: 'Calm' },
                { id: 'rainbow', label: 'Rainbow' },
                { id: 'print', label: 'Print' },
              ] as const).map((th) => {
                const active = (atlasState.skeletonTheme || 'monochrome') === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    data-testid={`atlas-skeleton-${th.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      commitAtlasState({ ...atlasState, skeletonTheme: th.id });
                      setThemeMenuOpen(false);
                    }}
                    className={`h-8 rounded-[7px] text-[12px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)] font-semibold'
                        : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {th.label}
                  </button>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[var(--velum-border)] flex items-center justify-between px-1">
              <span className="text-[12px] text-[var(--velum-ink-secondary)]">Appearance</span>
              <button
                type="button"
                onClick={onToggleTheme}
                className="h-7 px-2.5 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {appTheme === 'dark' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
                <span>{appTheme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu open={moreViewsOpen} onOpenChange={setMoreViewsOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-testid="atlas-more-views-btn"
              aria-label="Choose Atlas layout"
              aria-expanded={moreViewsOpen}
              className="atlas-island-tab"
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Layout · {layoutLabel}</span>
              <ChevronDown size={12} className="opacity-60" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            data-testid="atlas-more-views-menu"
            aria-label="Atlas layout views"
            className="w-48 p-1.5 text-[12.5px] space-y-0.5"
          >
            <DropdownMenuLabel className="px-2.5 py-1 normal-case tracking-normal font-medium">
              Layout
            </DropdownMenuLabel>
            {(['mindmap', 'tree', 'fishbone', 'timeline', 'matrix', 'treematrix', 'topology'] as AtlasViewMode[]).map(
              (vid) => {
                const tab = VIEW_TABS.find((t) => t.id === vid)!;
                const active = !splitView && atlasState.viewMode === tab.id;
                return (
                  <DropdownMenuItem
                    key={tab.id}
                    data-testid={`atlas-more-tab-${tab.id}`}
                    onSelect={() => {
                      setMoreViewsOpen(false);
                      handleSetViewMode(tab.id);
                    }}
                    className={`justify-between px-2.5 py-1.5 text-[12.5px] ${
                      active
                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                        : 'text-[var(--velum-ink)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {active && <Check size={12} aria-hidden="true" />}
                      <span>{tab.label === 'Map' ? 'Mindmap' : tab.label}</span>
                    </span>
                    <span className="font-mono text-[11px] opacity-55">{tab.shortcut}</span>
                  </DropdownMenuItem>
                );
              }
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          data-testid="atlas-quick-actions-btn"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Search & commands (⌘K)"
          title="Search & commands (⌘K)"
          className="atlas-island-tab"
        >
          <Search size={14} aria-hidden="true" />
          <span className="hidden md:inline">Search</span>
        </button>
      </div>
    </div>
  );

  const safeSlug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-atlas';
  const primaryViewOptions = useMemo(
    () =>
      VIEW_TABS.filter(
        (t) => t.id === 'outline' || t.id === 'mindmap' || t.id === 'matrix' || atlasState.viewMode === t.id
      ).map((tab) => ({
        id: tab.id,
        label: tab.label,
        shortLabel: tab.shortLabel,
        shortcut: tab.shortcut,
        testId: `atlas-view-tab-${tab.id}`,
      })),
    [atlasState.viewMode]
  );

  const quickActions: AtlasCommandItem[] = useMemo(
    () => [
      ...VIEW_TABS.map((tab) => ({
        id: `view-${tab.id}`,
        group: 'Views' as const,
        label: tab.label,
        description: `Switch to ${tab.label} view`,
        shortcut: tab.shortcut,
        keywords: tab.id === 'topology' ? 'sre service catalog vpc sla' : tab.id === 'treematrix' ? 'readiness table' : tab.id,
        onRun: () => commitAtlasState({ ...atlasState, viewMode: tab.id }),
      })),
      {
        id: 'add-child',
        group: 'Actions',
        label: atlasState.viewMode === 'topology' ? 'Add service node' : 'Add child branch',
        description: selectedNode ? `Under "${selectedNode.title}"` : 'Under root map node',
        shortcut: 'Tab',
        onRun: () => handleAddChild(selectedNode?.id || atlasState.rootId),
      },
      {
        id: 'add-parking',
        group: 'Actions',
        label: 'Add parking lot topic',
        description: 'Capture an unattached floating idea',
        onRun: () => {
          const { state: next, newNodeId } = addFloatingTopic(atlasState);
          commitAtlasState(next);
          if (newNodeId) setSelectedNodeId(newNodeId);
          showToast('Added Parking Lot idea');
        },
      },
      {
        id: 'depth-1',
        group: 'Actions',
        label: 'Collapse to depth level 1',
        onRun: () => commitAtlasState(setExpandDepth(atlasState, 1)),
      },
      {
        id: 'depth-2',
        group: 'Actions',
        label: 'Show depth level 2',
        onRun: () => commitAtlasState(setExpandDepth(atlasState, 2)),
      },
      {
        id: 'depth-all',
        group: 'Actions',
        label: 'Expand all branches',
        onRun: () => commitAtlasState(setExpandDepth(atlasState, 'all')),
      },
      {
        id: 'toggle-filters',
        group: 'Actions',
        label: filtersBarOpen ? 'Hide filters bar' : 'Show filters & depth bar',
        onRun: () => setFiltersBarOpen((v) => !v),
      },
      {
        id: 'toggle-focus',
        group: 'Actions',
        label: atlasState.focusBranchId ? 'Exit branch focus' : 'Focus selected branch',
        onRun: () => handleToggleFocusBranch(selectedNode?.id || atlasState.rootId),
      },
      {
        id: 'open-ai',
        group: 'Actions',
        label: 'Open AI Studio',
        description: 'Expand branches, extract doc, or view brief',
        keywords: 'gemini brief synthesize',
        onRun: () => setAiModalOpen(true),
      },
      {
        id: 'open-telemetry',
        group: 'Actions',
        label: 'Ingest telemetry snapshot',
        description: 'Update p99 latency and outage states from JSON',
        keywords: 'sre slo metrics',
        onRun: () => {
          setTelemetryError(null);
          setTelemetryModalOpen(true);
        },
      },
      {
        id: 'open-export',
        group: 'Actions',
        label: 'Export & import formats',
        description: 'Markdown, Obsidian Canvas, OPML, SVG, Backstage YAML',
        onRun: () => setExportModalOpen(true),
      },
      {
        id: 'mode-zen',
        group: 'Modes',
        label: 'Enter Zen mode',
        description: 'Distraction-free brainstorming canvas',
        onRun: () => setZenModeOpen(true),
      },
      {
        id: 'mode-pitch',
        group: 'Modes',
        label: 'Start Pitch mode',
        description: 'Step-by-step branch presentation',
        onRun: () => setPitchModeOpen(true),
      },
      {
        id: 'mode-graph',
        group: 'Modes',
        label: 'Open Knowledge Graph',
        description: `${knowledgeGraph.edges.length} cross-branch & backlink edges`,
        onRun: () => setGraphModalOpen(true),
      },
      {
        id: 'mode-flashcards',
        group: 'Modes',
        label: 'Study Flashcards',
        description: 'Review branches as active-recall cards',
        onRun: () => setFlashcardsOpen(true),
      },
      {
        id: 'toggle-theme',
        group: 'Modes',
        label: appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        onRun: onToggleTheme,
      },
      ...ATLAS_TEMPLATES.map((tpl) => ({
        id: `tpl-${tpl.id}`,
        group: 'Templates' as const,
        label: tpl.name,
        description: tpl.description,
        keywords: 'starter template load',
        onRun: () => handleApplyTemplate(tpl.id, tpl.name),
      })),
    ],
    [
      appTheme,
      atlasState,
      commitAtlasState,
      filtersBarOpen,
      handleAddChild,
      handleApplyTemplate,
      handleToggleFocusBranch,
      knowledgeGraph.edges.length,
      onToggleTheme,
      selectedNode,
      showToast,
    ]
  );

  return (
    <div
      data-testid="atlas-studio-app"
      className="atlas-studio-precision h-screen w-screen overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* DEDICATED CALQUE ATLAS TOP NAVBAR (48px Unified North-Star Chrome) */}
      <StudioTopBar
        testId="atlas-top-bar"
        left={
          <>
            <StudioFileNavigation current={scene} scenes={allScenes} onSwitchScene={onSwitchScene} onHome={onBackToWorkspace} />
            <button
              type="button"
              onClick={onBackToWorkspace}
              aria-label="Back to Workspace"
              title="Back to Workspace"
              className="calque-icon-btn shrink-0 hidden sm:inline-flex"
            >
              <IconArrowLeft size={14} />
            </button>
            <span className="studio-header-divider hidden sm:inline-block" aria-hidden="true" />

            <Popover open={boardMenuOpen} onOpenChange={setBoardMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-testid="atlas-board-menu-btn"
                  aria-label="Switch Calque Atlas map"
                  aria-haspopup="menu"
                  aria-expanded={boardMenuOpen}
                  className="h-8 px-1.5 sm:px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-w-0"
                >
                  <StudioSymbol studio="atlas" size={18} />
                  <span className="hidden sm:inline">Atlas</span>
                  <ChevronDown size={13} className="opacity-60 shrink-0" aria-hidden="true" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                role="menu"
                aria-label="Calque Atlas map switcher"
                data-testid="atlas-board-menu"
                className="w-72 p-1.5 text-[12.5px] space-y-0.5"
              >
                <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Atlas maps ({atlasBoards.length})
                </div>
                <div className="max-h-44 overflow-y-auto velum-thin-scroll space-y-0.5">
                  {atlasBoards.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        if (b.id !== scene.id) onSwitchScene(b.id);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] text-[12.5px] text-left cursor-pointer transition-colors ${
                        b.id === scene.id
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="truncate">{b.title}</span>
                      {b.id === scene.id && <Check size={13} className="shrink-0" aria-hidden="true" />}
                    </button>
                  ))}
                </div>

                <div className="my-1 border-t border-[var(--velum-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setBoardMenuOpen(false);
                    onCreateAtlasBoard();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>New Blank Atlas</span>
                </button>

                <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Starter templates
                </div>
                {ATLAS_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    role="menuitem"
                    data-testid={`atlas-template-${tpl.id}`}
                    onClick={() => handleApplyTemplate(tpl.id, tpl.name)}
                    className="w-full flex flex-col items-start gap-0.5 px-2.5 py-1.5 rounded-[8px] text-[12.5px] text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    <div className="font-medium truncate w-full">{tpl.name}</div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] truncate w-full">{tpl.description}</div>
                  </button>
                ))}

                {onPromoteBoard && (
                  <>
                    <div className="my-1 border-t border-[var(--velum-border)]" />
                    <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Promote to…
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="studio-promote-atlas-to-plan"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('atlas-to-plan');
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Promote to Plan Roadmap</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="studio-promote-incident-pack"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('atlas-incident-pack');
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-[var(--velum-danger)] hover:bg-[var(--velum-danger-soft)] cursor-pointer"
                    >
                      <span>Create Incident Deck + Tasks</span>
                      <IconArrowRight size={12} className="opacity-70" />
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="studio-promote-board-to-deck"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-deck');
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      <span>Present Live in Deck</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </button>
                  </>
                )}
                <div className="my-1 border-t border-[var(--velum-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setBoardMenuOpen(false);
                    onBackToMarketing();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Atlas Overview Page
                </button>
              </PopoverContent>
            </Popover>

            <h1 className="sr-only">Calque Atlas — {scene.title}</h1>
            <div className="suite-document-title inline-grid items-center min-w-0">
              <span
                aria-hidden="true"
                className="invisible whitespace-pre px-1.5 text-[14px] font-semibold col-start-1 row-start-1 truncate pointer-events-none"
              >
                {titleDraft || 'Untitled'}
              </span>
              <input
                type="text"
                data-testid="atlas-scene-title-input"
                value={titleDraft}
                onFocus={() => {
                  isEditingTitleRef.current = true;
                }}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleCommitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    (e.currentTarget as HTMLInputElement).blur();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    isEditingTitleRef.current = false;
                    skipBlurCommitRef.current = true;
                    setTitleDraft(scene.title);
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                }}
                aria-label="Atlas map title"
                className="col-start-1 row-start-1 w-full min-w-0 h-8 px-1.5 rounded-[7px] bg-transparent hover:bg-[var(--velum-surface-muted)]/70 focus:bg-[var(--velum-surface-muted)] text-[14px] font-semibold tracking-[-0.015em] truncate border border-transparent focus:border-[var(--velum-accent-brand)] focus:outline-none transition-colors"
              />
            </div>

            <StudioSyncIndicator
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </>
        }
        right={
          <>
            <div className="hidden lg:inline-flex items-center gap-0.5">
              <button
                type="button"
                data-testid="atlas-undo-btn"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo (⌘Z)"
                aria-label="Undo"
                className="calque-icon-btn disabled:opacity-35"
              >
                <IconUndo size={14} />
              </button>
              <button
                type="button"
                data-testid="atlas-redo-btn"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (⌘⇧Z)"
                aria-label="Redo"
                className="calque-icon-btn disabled:opacity-35"
              >
                <IconRedo size={14} />
              </button>
            </div>
            <div className="hidden 2xl:inline-flex">
              <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} />
            </div>
            <div className="hidden xl:inline-flex">
              <StudioBrandGraphButton
                allScenes={allScenes}
                currentStudio="atlas"
                onJumpToScene={onSwitchScene}
                compact
              />
            </div>

            <DropdownMenu open={headerMoreOpen} onOpenChange={setHeaderMoreOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="atlas-more-menu-btn"
                  aria-label="More Atlas tools"
                  aria-expanded={headerMoreOpen}
                  className={`calque-icon-btn ${
                    filtersBarOpen || filterMatched !== null
                      ? '!bg-[var(--velum-accent-brand-soft)] !text-[var(--velum-accent-brand)]'
                      : ''
                  }`}
                >
                  <MoreHorizontal size={16} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-1.5 text-[12.5px] space-y-0.5">
                <DropdownMenuItem
                  data-testid="atlas-filters-toggle"
                  onSelect={() => {
                    setHeaderMoreOpen(false);
                    setFiltersBarOpen((v) => !v);
                  }}
                >
                  <Filter size={13} aria-hidden="true" />
                  <span>{filtersBarOpen ? 'Hide filters & depth' : 'Filters & depth'}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="atlas-ai-open-btn"
                  onSelect={() => {
                    setHeaderMoreOpen(false);
                    setAiModalOpen(true);
                  }}
                >
                  <Sparkles size={13} className="text-[var(--velum-accent-brand)]" aria-hidden="true" />
                  <span>AI Knowledge Studio</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="atlas-export-open-btn"
                  onSelect={() => {
                    setHeaderMoreOpen(false);
                    setExportModalOpen(true);
                  }}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Export &amp; import</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-testid="atlas-zen-open-btn"
                  onSelect={() => {
                    setHeaderMoreOpen(false);
                    setZenModeOpen(true);
                  }}
                >
                  <span>Zen mode</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="atlas-pitch-open-btn"
                  onSelect={() => {
                    setHeaderMoreOpen(false);
                    setPitchModeOpen(true);
                  }}
                >
                  <span>Pitch presentation</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="sm:hidden" />
                <DropdownMenuItem
                  onSelect={() => {
                    setHeaderMoreOpen(false);
                    onToggleTheme();
                  }}
                  className="sm:hidden"
                >
                  {appTheme === 'dark' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
                  <span>{appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              onClick={() => handleAddChild(selectedNode?.id || atlasState.rootId)}
              data-testid="atlas-add-child-primary"
              aria-label={atlasState.viewMode === 'topology' ? 'Add service' : 'Add branch'}
              className="calque-btn-primary"
            >
              <Plus size={13} aria-hidden="true" />
              <span className="hidden sm:inline">
                {atlasState.viewMode === 'topology' ? 'Add service' : 'Add branch'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="calque-icon-btn hidden sm:inline-flex"
            >
              {appTheme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
            </button>
          </>
        }
      />

      {/* IN-FLOW ISLAND BAR FOR SPLIT, TABLE & MATRIX SO HEADERS NEVER SIT UNDER FLOATING PILLS */}
      {(splitView || atlasState.viewMode === 'treematrix' || atlasState.viewMode === 'matrix') && islandsBar}
      {(filtersBarOpen ||
        filterMatched !== null ||
        (atlasState.tierFilter && atlasState.tierFilter !== 'all') ||
        (atlasState.cloudFilter && atlasState.cloudFilter !== 'all')) && (
      <div
        data-testid="atlas-subbar"
        className="shrink-0 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto velum-thin-scroll"
      >
        {atlasState.viewMode === 'topology' ? (
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {/* Tier Filter */}
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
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
                    className={`h-[22px] px-2 rounded-[6px] text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-segment-active-ink)] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Environment Switcher */}
            <div className="hidden md:inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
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
                    className={`h-[22px] px-2 rounded-[6px] text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-segment-active-ink)] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {env.label}
                  </button>
                );
              })}
            </div>

            {/* Live Health Counter */}
            <div
              data-testid="atlas-health-counter"
              className="inline-flex items-center gap-2 h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] tabular-nums whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1 text-[var(--velum-pine)] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-pine)]" aria-hidden="true" />
                {healthCounts.healthy} Healthy
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--velum-brass)] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-brass)]" aria-hidden="true" />
                {healthCounts.degraded} Degraded
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--velum-danger)] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-danger)]" aria-hidden="true" />
                {healthCounts.outage} Outage
              </span>
            </div>

            {costRollup.totalMonthlyUsd > 0 && (
              <div
                data-testid="atlas-cost-rollup-chip"
                title={`Monthly cost across ${costRollup.serviceCount} services`}
                className="hidden xl:inline-flex items-center h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] font-semibold tabular-nums text-[var(--velum-ink)] whitespace-nowrap"
              >
                ${costRollup.totalMonthlyUsd.toLocaleString()}/mo
              </div>
            )}

            <button
              type="button"
              data-testid="atlas-telemetry-open-btn"
              onClick={() => {
                setTelemetryError(null);
                setTelemetryModalOpen(true);
              }}
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Telemetry
            </button>
          </div>
        ) : (
          /* Depth Controls & Knowledge Tools (Mind-Map / Outline Modes) */
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
              Depth
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              {([1, 2, 'all'] as const).map((lvl) => (
                <button
                  key={String(lvl)}
                  type="button"
                  data-testid={`atlas-depth-${lvl}`}
                  onClick={() => handleDepthPreset(lvl)}
                  className="h-[22px] px-2 rounded-[6px] hover:bg-[var(--velum-surface)] text-[11px] font-semibold tabular-nums cursor-pointer text-[var(--velum-ink)] transition-colors"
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
              className={`calque-btn-secondary !h-7 !text-[11px] ${
                atlasState.focusBranchId
                  ? '!bg-[var(--velum-ink)] !text-[var(--velum-surface)] !border-transparent'
                  : ''
              }`}
            >
              {atlasState.focusBranchId ? 'Focused' : 'Focus'}
            </button>

            <button
              type="button"
              data-testid="atlas-graph-open-btn"
              onClick={() => setGraphModalOpen(true)}
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Graph ({knowledgeGraph.edges.length})
            </button>

            <button
              type="button"
              data-testid="atlas-flashcards-open-btn"
              onClick={() => setFlashcardsOpen(true)}
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Flashcards
            </button>

            <button
              type="button"
              data-testid="atlas-voice-btn"
              onClick={handleVoiceCapture}
              className={`calque-btn-secondary !h-7 !text-[11px] ${
                isListeningVoice
                  ? '!bg-[var(--velum-danger)] !text-white !border-transparent'
                  : ''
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
              className={`hidden xl:inline-flex items-center gap-1.5 px-2 h-6 rounded-[6px] text-[11px] font-medium tabular-nums border ${
                filterMatched.size === 0
                  ? 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] border-[var(--velum-danger)]/35'
                  : 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)]/35'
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
              className="text-[11px] font-medium text-[var(--velum-ink-muted)] hidden xl:inline-flex items-center gap-1 tabular-nums"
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
            aria-label="Search atlas"
            className="w-36 sm:w-44 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
          />
          {allTags.length > 0 && (
            <div className="hidden sm:block shrink-0">
              <Select
                ariaLabel="Filter by tag"
                testId="atlas-tag-filter"
                compact
                className="min-w-[100px]"
                value={atlasState.tagFilter || ''}
                onChange={(val) =>
                  commitAtlasState({
                    ...atlasState,
                    tagFilter: val || null,
                  })
                }
                options={[
                  { value: '', label: 'All tags' },
                  ...allTags.map((tag) => ({ value: tag, label: `#${tag}` })),
                ]}
              />
            </div>
          )}
        </div>
      </div>
      )}

      {/* MAIN BODY */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative z-10">
        {outlineOpen && (
          <div className="atlas-navigator" data-open={outlineOpen}>
            <button type="button" className="atlas-nav-toggle" aria-label="Close branches" onClick={() => setOutlineOpen(false)}>
              <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="1.5" aria-hidden="true">
                <path d="M5 5v9q0 2 2 2h7M5 9h9"/><circle cx="5" cy="4" r="2.5" fill="var(--instrument-gold)"/><circle cx="15" cy="9" r="2" fill="var(--instrument-blue)"/><circle cx="15" cy="16" r="2" fill="var(--instrument-lilac)"/>
              </svg>
              Branches <span className="tabular-nums">{atlasState.nodes.length} nodes</span><span aria-hidden>×</span>
            </button>
            <AtlasOutlineView compact
              state={atlasState}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(id) => { setSelectedNodeId(id); if (window.innerWidth < 1024) setOutlineOpen(false); }}
              onUpdateNode={handleUpdateNode}
              onAddChild={handleAddChild}
              onAddSibling={handleAddSibling}
              onToggleCollapse={handleToggleCollapse}
              onReorderSibling={handleReorderSibling}
              onIndentNode={(id) => commitAtlasState(indentNode(atlasState, id))}
              onOutdentNode={(id) => commitAtlasState(outdentNode(atlasState, id))}
            />
          </div>
        )}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden">
          {!splitView && atlasState.viewMode !== 'treematrix' && atlasState.viewMode !== 'matrix' && islandsBar}
          {focusBreadcrumbs.length > 0 && (
            <div
              data-testid="atlas-focus-breadcrumbs"
              className="shrink-0 px-3 py-1.5 bg-[var(--velum-surface)] border-b border-[var(--velum-border)] flex items-center justify-between gap-2 text-[11.5px]"
            >
              <div className="flex items-center gap-1 min-w-0 overflow-x-auto velum-thin-scroll">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] mr-1 shrink-0">
                  Focus:
                </span>
                {focusBreadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.id}>
                    {idx > 0 && <span className="text-[var(--velum-ink-muted)]">/</span>}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNodeId(crumb.id);
                        commitAtlasState({
                          ...atlasState,
                          focusBranchId: crumb.id === atlasState.rootId ? null : crumb.id,
                        });
                      }}
                      className={`truncate max-w-[160px] cursor-pointer hover:text-[var(--velum-accent-brand)] ${
                        idx === focusBreadcrumbs.length - 1
                          ? 'font-semibold text-[var(--velum-ink)]'
                          : 'text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      {crumb.title}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <button
                type="button"
                data-testid="atlas-focus-exit-btn"
                onClick={() => commitAtlasState({ ...atlasState, focusBranchId: null })}
                className="calque-btn-secondary !h-6 !px-2 !text-[11px] shrink-0"
              >
                Exit Focus
              </button>
            </div>
          )}

          {filterMatched &&
            filterMatched.size === 0 &&
            (atlasState.viewMode === 'outline' ||
              atlasState.viewMode === 'treematrix' ||
              atlasState.viewMode === 'matrix') && (
              <div
                data-testid="atlas-empty-filter-banner"
                className="shrink-0 px-4 py-2 bg-[var(--velum-danger-soft)] border-b border-[var(--velum-danger)]/35 text-[var(--velum-danger)] flex items-center justify-between gap-3 text-[12px]"
              >
                <span>
                  No nodes match &ldquo;{atlasState.searchQuery || `#${atlasState.tagFilter}`}&rdquo;.
                </span>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="calque-btn-secondary !h-6 !px-2.5 !text-[11px]"
                >
                  Clear Filter
                </button>
              </div>
            )}

          {splitView ? (
            <div
              data-testid="atlas-split-view"
              className="atlas-split-pane flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden"
            >
              <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden md:border-r md:border-[var(--velum-border)] border-b md:border-b-0 border-[var(--velum-border)]">
                <AtlasSpatialCanvas
                  state={{ ...atlasState, viewMode: isSpatialMode ? atlasState.viewMode : 'mindmap' }}
                  selectedNodeId={selectedNode?.id || null}
                  onSelectNode={(id) => setSelectedNodeId(id)}
                  onUpdateNode={handleUpdateNode}
                  onAddChild={handleAddChild}
                  onAddBranch={() => handleAddChild(atlasState.rootId)}
                  onOpenNote={() => {
                    if (!selectedNodeId) setSelectedNodeId(atlasState.rootId);
                    setFocusNotesTick((t) => t + 1);
                  }}
                  onOpenLink={() => {
                    if (!selectedNodeId) setSelectedNodeId(atlasState.rootId);
                    setFocusLinkTick((t) => t + 1);
                  }}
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
                  hideBottomPill
                />
              </div>
              <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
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
              </div>
            </div>
          ) : atlasState.viewMode === 'topology' ? (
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
              onUpdateNode={handleUpdateNode}
              onAddChild={handleAddChild}
              onAddBranch={() => handleAddChild(atlasState.rootId)}
              onOpenNote={() => {
                if (!selectedNodeId) setSelectedNodeId(atlasState.rootId);
                setFocusNotesTick((t) => t + 1);
              }}
              onOpenLink={() => {
                if (!selectedNodeId) setSelectedNodeId(atlasState.rootId);
                setFocusLinkTick((t) => t + 1);
              }}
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
          <div className="suite-composer" data-expanded={composerOpen || Boolean(copilotError || pendingAiPatch || copilotLoading || qaResult)} onKeyDown={(e) => {
              if (e.key === "Escape" && composerOpen) {
                e.stopPropagation();
                setComposerOpen(false);
                e.currentTarget.querySelector("button")?.focus();
              }
            }}>
              <button type="button" className="suite-composer-toggle" aria-expanded={composerOpen} onClick={() => {
                setComposerOpen(!composerOpen);
                if (!composerOpen) requestAnimationFrame(() => aiCommandInputRef.current?.focus());
              }}><IconSpark size={15} />{composerOpen ? "Hide prompt" : "Ask AI"}<kbd>⌘ I</kbd></button>
              <AtlasAiCommandBar
            selectedNodeTitle={selectedNode?.title || null}
            viewMode={atlasState.viewMode}
            loading={copilotLoading}
            error={copilotError}
            pendingPatch={pendingAiPatch}
            qaResult={qaResult}
            onSubmitPrompt={handleCopilotSubmit}
            onQuickExpand={() => {
              if (selectedNode) handleLocalQuickExpand(selectedNode.id);
              else handleLocalQuickExpand(atlasState.rootId);
            }}
            onOpenBrief={() => {
              setAiTab('brief');
              setAiModalOpen(true);
            }}
            onApplyPendingPatch={handleApplyPendingPatch}
            onDiscardPendingPatch={() => setPendingAiPatch(null)}
            onDismissQa={() => setQaResult(null)}
            onSelectCitation={(nodeId) => {
              if (atlasState.nodes.some((n) => n.id === nodeId)) {
                setSelectedNodeId(nodeId);
                setFocusMatchTick((c) => c + 1);
              }
            }}
            onClearError={() => setCopilotError(null)}
            inputRef={aiCommandInputRef}
          />
            </div>
        </div>

        {/* RIGHT RICH NODE NOTE SIDECAR (Desktop - opens only when a node is selected) */}
        {selectedNode && (
          <StudioSidePanel label={'Node details'}>
            <AtlasNodeSidecar
              state={atlasState}
              node={selectedNode}
              allScenes={allScenes}
              currentSceneId={scene.id}
              incomingBacklinks={knowledgeGraph.backlinksByNodeId[selectedNode.id] || []}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onDeleteNodePromoteChildren={handleDeleteNodePromoteChildren}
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
              focusNotesTick={focusNotesTick}
              focusLinkTick={focusLinkTick}
            />
          </StudioSidePanel>
        )}

        {/* TOP-CENTER TOAST WITH OPTIONAL UNDO */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            data-testid="atlas-toast"
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[12px] font-medium shadow-[var(--shadow-l3)] whitespace-nowrap flex items-center gap-2.5 velum-animate-in"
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
                className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold text-[11px] cursor-pointer"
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
      <Dialog open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DialogContent
          hideCloseButton
          size="lg"
          aria-labelledby="atlas-ai-title"
          data-testid="atlas-ai-modal"
          className="max-w-xl rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CalqueAiOrb stirring={aiLoading} size={22} />
              <DialogTitle id="atlas-ai-title" className="text-[14.5px] font-semibold">
                AI Knowledge Studio
              </DialogTitle>
            </div>
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              aria-label="Close AI modal"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          </div>

            <div className="px-5 py-2.5 border-b border-[var(--velum-border)] flex items-center gap-2">
              <CalqueGlidingTabs<'branch' | 'extract' | 'brief'>
                ariaLabel="AI Knowledge Studio Tab"
                value={aiTab}
                onChange={(next) => {
                  playTactileSound('tick');
                  setAiTab(next);
                  setAiError(null);
                }}
                items={[
                  { id: 'branch', label: 'Expand Branch' },
                  { id: 'extract', label: 'Extract Doc → Atlas' },
                  { id: 'brief', label: 'Executive Brief' },
                ]}
              />
            </div>

            <div className="p-5 space-y-4 text-[13px]">
              {aiError && (
                <ErrorState
                  compact
                  title="AI Knowledge Studio error"
                  message={aiError}
                  onRetry={() => setAiError(null)}
                  retryLabel="Dismiss"
                />
              )}

              {aiTab === 'branch' && (
                <>
                  <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">
                          AI Branch Co-Thinker · &ldquo;{selectedNode?.title || scene.title}&rdquo;
                        </div>
                        <div className="text-[12px] text-[var(--velum-ink-muted)]">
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
                          className={`h-8 rounded-[7px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                            aiBranchMode === m.id
                              ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)] border-transparent font-semibold'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                        className="calque-btn-secondary"
                      >
                        Quick Local Expand
                      </button>

                      <button
                        type="button"
                        disabled={aiLoading}
                        aria-busy={aiLoading}
                        data-testid="atlas-gemini-expand-btn"
                        onClick={handleRunGeminiBranchAssist}
                        className="calque-btn-primary disabled:opacity-50"
                      >
                        <IconSpark size={12} />
                        {aiLoading ? (
                          <span className="inline-flex items-center gap-1.5">
                            Generating <CalqueAiDots />
                          </span>
                        ) : (
                          <span>Generate with AI</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {aiSummaryText && (
                    <div className="p-3.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12.5px] leading-relaxed whitespace-pre-wrap">
                      {aiSummaryText}
                    </div>
                  )}
                </>
              )}

              {aiTab === 'extract' && (
                <div className="space-y-3">
                  <div className="text-[12px] text-[var(--velum-ink-muted)]">
                    Paste a meeting transcript, PRD, or article text. Calque AI will synthesize themes, hierarchy, and verbatim evidence quotes into a structured Atlas.
                  </div>
                  <textarea
                    rows={7}
                    value={aiDocDraft}
                    onChange={(e) => setAiDocDraft(e.target.value)}
                    placeholder="Paste research doc, meeting transcript, or specification..."
                    data-testid="atlas-ai-doc-input"
                    className="w-full p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--velum-accent-brand)] velum-thin-scroll"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={aiLoading || !aiDocDraft.trim()}
                      data-testid="atlas-ai-extract-btn"
                      onClick={handleRunGeminiDocExtract}
                      className="calque-btn-primary !h-8 !px-3.5 disabled:opacity-45"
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
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                      Live executive brief (Markdown)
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
                      className="calque-btn-secondary !h-7 !text-[11.5px]"
                    >
                      {briefCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                      <span>{briefCopied ? 'Copied' : 'Copy Brief'}</span>
                    </button>
                  </div>
                  <pre className="max-h-64 overflow-y-auto velum-thin-scroll p-3.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] whitespace-pre-wrap leading-relaxed">
                    {executiveBrief}
                  </pre>
                </div>
              )}
            </div>
        </DialogContent>
      </Dialog>

      {/* EXPORT / IMPORT OPEN FORMATS MODAL */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="atlas-export-title"
          data-testid="atlas-export-modal"
          className="max-w-md rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <DialogTitle id="atlas-export-title" className="text-[14.5px] font-semibold">
              Export &amp; Import Knowledge Atlas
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
            <div className="p-5 space-y-2.5 text-[13px] max-h-[80vh] overflow-y-auto velum-thin-scroll">
              <button
                type="button"
                data-testid="atlas-export-md-btn"
                onClick={() => {
                  const md = exportAtlasToMarkdown(scene.title, atlasState);
                  triggerDownload(`${safeSlug}.md`, md, 'text/markdown;charset=utf-8');
                  showToast('Downloaded Markdown outline');
                }}
                className="calque-btn-primary w-full !h-9 !justify-between !px-3.5"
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
                className="calque-btn-secondary w-full !h-9 !justify-between !px-3.5"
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
                className="calque-btn-secondary w-full !h-9 !justify-between !px-3.5"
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
                  className="calque-btn-secondary !h-9 !justify-between !px-3 !text-[12px]"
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
                  className="calque-btn-secondary !h-9 !justify-between !px-3 !text-[12px]"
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
                className="calque-btn-secondary w-full !h-9 !justify-between !px-3.5"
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
                className="calque-btn-secondary w-full !h-9 !justify-between !px-3.5"
              >
                <span>Download JSON Backup</span>
                <IconDownload size={14} />
              </button>

              <div className="pt-3 border-t border-[var(--velum-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                    Import Backstage YAML, Obsidian .canvas, or Markdown
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setImportTextDraft(
                        exportAtlasToBackstageYaml(scene.title, createDefaultAtlasState('atlas-service-topology'))
                      )
                    }
                    className="font-mono text-[11px] underline text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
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
                  className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)] velum-thin-scroll"
                />
                <button
                  type="button"
                  data-testid="atlas-import-submit-btn"
                  onClick={handleImportOutlineOrCanvas}
                  disabled={!importTextDraft.trim()}
                  className="calque-btn-secondary w-full !h-9 !font-semibold disabled:opacity-40"
                >
                  Import &amp; Replace Map
                </button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      {/* TELEMETRY JSON SNAPSHOT INGESTOR MODAL */}
      <Dialog open={telemetryModalOpen} onOpenChange={setTelemetryModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="atlas-telemetry-title"
          data-testid="atlas-telemetry-modal"
          className="max-w-lg rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <div>
              <DialogTitle id="atlas-telemetry-title" className="text-[14.5px] font-semibold">
                Ingest Live Telemetry Snapshot
              </DialogTitle>
              <DialogDescription className="font-mono text-[11px] text-[var(--velum-ink-muted)]">
                Batch-update service p99 latency, error rate, and Outage Auras from JSON metrics
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => setTelemetryModalOpen(false)}
              aria-label="Close telemetry modal"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          </div>
            <div className="p-5 space-y-3 text-[13px]">
              {telemetryError && (
                <ErrorState
                  compact
                  title="Invalid telemetry payload"
                  message={telemetryError}
                  onRetry={handleIngestTelemetry}
                />
              )}
              <textarea
                rows={7}
                value={telemetryDraft}
                onChange={(e) => setTelemetryDraft(e.target.value)}
                data-testid="atlas-telemetry-input"
                aria-label="Telemetry JSON payload"
                className="w-full p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)] velum-thin-scroll"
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
                  className="calque-btn-secondary"
                >
                  Load Live Sample
                </button>
                <button
                  type="button"
                  data-testid="atlas-telemetry-ingest-btn"
                  onClick={handleIngestTelemetry}
                  className="calque-btn-primary"
                >
                  Apply Telemetry Snapshot
                </button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      <AtlasCommandPalette
        open={commandPaletteOpen}
        items={quickActions}
        onClose={() => setCommandPaletteOpen(false)}
      />
    </div>
  );
}
