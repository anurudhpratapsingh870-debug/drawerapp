import { ToolFold } from '../ui/ToolFold';
import { StudioSidePanel } from '../ui/StudioSidePanel';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Diamond,
  FileText,
  Hand,
  LayoutGrid,
  MessageSquare,
  MoreHorizontal,
  MousePointer2,
  PanelLeft,
  PanelLeftClose,
  Play,
  Plus,
  ShieldCheck,
  Square,
  Table2,
  Type,
  Users,
} from 'lucide-react';
import { StudioSymbol } from '../icons/StudioSymbol';
import './flow-northstar.css';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  BPMN_NODE_PALETTE,
  BpmnNodeType,
  FlowAiEditPatch,
  FlowAiPatchResult,
  FlowEdge,
  FlowHeatmapMode,
  FlowNode,
  FlowOptimizationSuggestion,
  FlowState,
  FlowStudioMode,
  GeminiBpmnPayload,
  LANE_COLORS,
  applyAllFlowOptimizations,
  applyFlowAiEditPatch,
  applyFlowOptimization,
  autoFixFlowLintIssues,
  buildFlowStateFromGeminiPayload,
  compileSopMarkdown,
  computeFlowComplexityMetrics,
  computeSugiyamaAutoArrange,
  deleteFlowLane,
  exportComplianceAuditCsv,
  exportDmnTablesToXml,
  exportFlowToBpmnXml,
  exportFlowToStepFunctionsAsl,
  exportFlowToSvg,
  exportRaciCsv,
  exportSopToPrintHtml,
  hydrateFlowState,
  importBpmnXmlToFlowState,
  importDrawioXmlToFlowState,
  isCrossPoolEdge,
  isGatewayType,
  lintFlowProcess,
  moveFlowLane,
  previewFlowOptimizationImpact,
  runMonteCarloSimulation,
  simulateFlowRun,
  suggestFlowOptimizations,
  syncFlowToPreviewElements,
} from '../../utils/flowEngine';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { CrossAppBridgeId } from '../../utils/crossAppBridgeEngine';
import { injectFlowDemoStressTest } from '../../utils/aiSuiteCompiler';
import {
  IconArrowLeft,
  IconArrowRight,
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
import { BpmnGlyphIcon, FlowSwimlaneCanvas } from './FlowSwimlaneCanvas';
import { FlowRightPanel } from './FlowRightPanel';
import { FlowSopView } from './FlowSopView';
import { FlowDmnView } from './FlowDmnView';
import { FlowRaciComplianceView } from './FlowRaciComplianceView';
import { FlowGovernanceDrawer } from './FlowGovernanceDrawer';
import { FlowAiCommandBar } from './FlowAiCommandBar';
import { StudioTopBar } from '../ui/StudioTopBar';
import { StudioFileNavigation } from '../ui/StudioFileNavigation';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from '../ui/LinkedSuiteSwitcher';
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
import { StudioBrandGraphButton } from '../studio/StudioBrandGraphButton';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { playTactileSound } from '../../utils/tactileSound';

export interface FlowStudioAppProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onUpdateScene: (updated: SceneDocument) => void;
  onSwitchScene: (sceneId: string) => void;
  onCreateFlowBoard: () => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  onPromoteBoard?: (bridgeId: CrossAppBridgeId) => void;
}

const MODE_TABS: { id: FlowStudioMode; label: string; shortLabel: string; shortcut: string }[] = [
  { id: 'model', label: 'Model', shortLabel: 'Model', shortcut: '1' },
  { id: 'lint', label: 'Lint', shortLabel: 'Lint', shortcut: '2' },
  { id: 'simulate', label: 'Simulate', shortLabel: 'Sim', shortcut: '3' },
  { id: 'dmn', label: 'DMN', shortLabel: 'DMN', shortcut: '4' },
  { id: 'raci', label: 'RACI', shortLabel: 'RACI', shortcut: '5' },
  { id: 'sop', label: 'SOP', shortLabel: 'SOP', shortcut: '6' },
];

const HEATMAP_ORDER: FlowHeatmapMode[] = ['off', 'latency', 'cost', 'sla'];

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

export function FlowStudioApp({
  scene,
  allScenes,
  onUpdateScene,
  onSwitchScene,
  onCreateFlowBoard,
  onBackToWorkspace,
  onBackToMarketing,
  appTheme,
  onToggleTheme,
  localSaveStatus,
  cloudSyncStatus,
  onPromoteBoard,
}: FlowStudioAppProps) {
  const [flowState, setFlowState] = useState<FlowState>(() => hydrateFlowState(scene));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeLaneId, setActiveLaneId] = useState<string>(
    () => hydrateFlowState(scene).lanes[0]?.id || 'ln_customer'
  );
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(null);

  // Simulation playback state
  const [gatewayChoices, setGatewayChoices] = useState<Record<string, string>>({});
  const [activeSimStepIdx, setActiveSimStepIdx] = useState(0);
  const [isSimPlaying, setIsSimPlaying] = useState(false);
  const [simSpeedMs, setSimSpeedMs] = useState<number>(950);
  const [simRunTrigger, setSimRunTrigger] = useState(0);

  // Undo / Redo + Auto-Fix snapshot state
  const [undoStack, setUndoStack] = useState<Array<{ state: FlowState; title: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ state: FlowState; title: string }>>([]);
  const [preAutoFixSnapshot, setPreAutoFixSnapshot] = useState<{
    state: FlowState;
    title: string;
  } | null>(null);
  const lastHistoryMetaRef = useRef<{ key?: string; ts: number }>({ ts: 0 });

  // Modals, Drawers & AI State
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [procedureMenuOpen, setProcedureMenuOpen] = useState(false);
  const [dockMoreOpen, setDockMoreOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<'select' | 'hand' | 'arrow'>('select');
  const [leftRailOpen, setLeftRailOpen] = useState(false);
  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTab, setAiTab] = useState<'optimize' | 'generate'>('optimize');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiImageDataUrl, setAiImageDataUrl] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [geminiOptimizations, setGeminiOptimizations] = useState<FlowOptimizationSuggestion[] | null>(
    null
  );
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [pendingAiPatch, setPendingAiPatch] = useState<FlowAiPatchResult | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [ioTab, setIoTab] = useState<'export' | 'import'>('export');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sceneIdRef = useRef(scene.id);
  const toastTimerRef = useRef<number | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const aiPhotoRef = useRef<HTMLInputElement | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const aiCommandInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = hydrateFlowState(scene);
      setFlowState(hydrated);
      setTitleDraft(scene.title);
      setSelectedNodeId(null);
      setActiveLaneId(hydrated.lanes[0]?.id || '');
      setConnectingSourceId(null);
      setIsSimPlaying(false);
      setActiveSimStepIdx(0);
      setGeminiOptimizations(null);
      setUndoStack([]);
      setRedoStack([]);
      setPreAutoFixSnapshot(null);
    } else if (scene.title !== titleDraft) {
      setTitleDraft(scene.title);
    }
  }, [scene, titleDraft]);

  useEffect(() => {
    document.title = `Calque Flow — ${scene.title}`;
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
    (nextState: FlowState, nextTitle: string) => {
      setFlowState(nextState);
      setTitleDraft(nextTitle);
      const previewElements = syncFlowToPreviewElements(nextTitle, nextState);
      onUpdateScene({
        ...scene,
        title: nextTitle,
        updatedAt: 'Just now',
        elements: previewElements,
        studioData: {
          ...(scene.studioData || {}),
          flow: nextState,
        },
      });
    },
    [onUpdateScene, scene]
  );

  const commitFlowState = useCallback(
    (
      nextState: FlowState,
      overrideTitle?: string,
      options?: { skipHistory?: boolean; historyKey?: string }
    ) => {
      const nextTitle = overrideTitle !== undefined ? overrideTitle : scene.title;
      if (!options?.skipHistory) {
        const now = Date.now();
        const isCoalesced =
          Boolean(options?.historyKey) &&
          lastHistoryMetaRef.current.key === options?.historyKey &&
          now - lastHistoryMetaRef.current.ts < 650;
        lastHistoryMetaRef.current = { key: options?.historyKey, ts: now };
        if (!isCoalesced) {
          setUndoStack((prev) => [...prev.slice(-39), { state: flowState, title: scene.title }]);
          setRedoStack([]);
        }
      }
      applySceneSnapshot(nextState, nextTitle);
    },
    [applySceneSnapshot, flowState, scene.title]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const target = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((r) => [...r.slice(-39), { state: flowState, title: scene.title }]);
    applySceneSnapshot(target.state, target.title);
    showToast('Undid last change');
  }, [applySceneSnapshot, flowState, scene.title, showToast, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const target = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((u) => [...u.slice(-39), { state: flowState, title: scene.title }]);
    applySceneSnapshot(target.state, target.title);
    showToast('Redid change');
  }, [applySceneSnapshot, flowState, redoStack, scene.title, showToast]);

  const lint = useMemo(() => lintFlowProcess(flowState), [flowState]);
  const complexity = useMemo(() => computeFlowComplexityMetrics(flowState), [flowState]);
  const simulation = useMemo(
    () => simulateFlowRun(flowState, gatewayChoices),
    [flowState, gatewayChoices]
  );
  const monteCarlo = useMemo(() => runMonteCarloSimulation(flowState), [flowState]);
  const localOptimizations = useMemo(() => suggestFlowOptimizations(flowState), [flowState]);
  const activeOptimizations = geminiOptimizations || localOptimizations;
  const optimizationRoiPreview = useMemo(
    () => previewFlowOptimizationImpact(flowState, activeOptimizations),
    [flowState, activeOptimizations]
  );

  // Automatic interval stepping while playing simulation
  useEffect(() => {
    if (!isSimPlaying || flowState.mode !== 'simulate') return;
    if (activeSimStepIdx >= simulation.steps.length - 1) {
      setIsSimPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveSimStepIdx((prev) => Math.min(simulation.steps.length - 1, prev + 1));
    }, simSpeedMs);
    return () => window.clearTimeout(timer);
  }, [activeSimStepIdx, flowState.mode, isSimPlaying, simSpeedMs, simulation.steps.length]);

  // Keyboard shortcuts: Cmd+Z / Cmd+Shift+Z Undo/Redo, 1-6 switch modes, Escape cancels modals/drawers/connect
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
        if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (governanceOpen) setGovernanceOpen(false);
        else if (connectingSourceId) {
          setConnectingSourceId(null);
          setActiveTool('select');
        }
        else if (activeTool !== 'select') setActiveTool('select');
        else if (boardMenuOpen) setBoardMenuOpen(false);
        else if (!editing && !document.querySelector('[role="dialog"], [role="menu"]')) {
          if (selectedNodeId) setSelectedNodeId(null);
          else setLeftRailOpen(false);
        }
        return;
      }

      if (!editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (!editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        if (flowState.mode !== 'model') {
          commitFlowState({ ...flowState, mode: 'model' }, undefined, { skipHistory: true });
        }
        setComposerOpen(true);
        requestAnimationFrame(() => aiCommandInputRef.current?.focus());
        return;
      }

      if (editing || e.metaKey || e.ctrlKey || e.altKey) return;
      const byKey: Record<string, FlowStudioMode> = {
        '1': 'model',
        '2': 'lint',
        '3': 'simulate',
        '4': 'dmn',
        '5': 'raci',
        '6': 'sop',
      };
      const targetMode = byKey[e.key];
      if (targetMode && targetMode !== flowState.mode) {
        e.preventDefault();
        setIsSimPlaying(false);
        setConnectingSourceId(null);
        commitFlowState({ ...flowState, mode: targetMode }, undefined, { skipHistory: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTool,
    aiModalOpen,
    boardMenuOpen,
    commitFlowState,
    connectingSourceId,
    selectedNodeId,
    exportModalOpen,
    flowState,
    governanceOpen,
    handleRedo,
    handleUndo,
  ]);

  const flowBoards = useMemo(
    () => allScenes.filter((s) => !s.isTrashed && resolveSceneSubApp(s) === 'flow'),
    [allScenes]
  );

  const selectedNode = useMemo(
    () => flowState.nodes.find((n) => n.id === selectedNodeId) || null,
    [flowState.nodes, selectedNodeId]
  );

  const handleSetMode = (mode: FlowStudioMode) => {
    setConnectingSourceId(null);
    if (mode !== 'simulate') setIsSimPlaying(false);
    commitFlowState({ ...flowState, mode }, undefined, { skipHistory: true });
  };

  const handleRunSimulation = () => {
    setConnectingSourceId(null);
    setActiveSimStepIdx(0);
    setSimRunTrigger((c) => c + 1);
    setIsSimPlaying(true);
    commitFlowState({ ...flowState, mode: 'simulate' }, undefined, { skipHistory: true });
  };

  const handleCycleHeatmap = () => {
    const cur = flowState.heatmapMode || 'off';
    const next = HEATMAP_ORDER[(HEATMAP_ORDER.indexOf(cur) + 1) % HEATMAP_ORDER.length];
    commitFlowState({ ...flowState, heatmapMode: next }, undefined, { skipHistory: true });
    showToast(next === 'off' ? 'Heatmap overlay hidden' : `Heatmap overlay: ${next.toUpperCase()}`);
  };

  const handleCommitTitle = () => {
    const trimmed = titleDraft.trim() || 'Untitled Process';
    setTitleDraft(trimmed);
    if (trimmed !== scene.title) {
      commitFlowState(flowState, trimmed);
    }
  };

  const handleAddLane = () => {
    const idx = flowState.lanes.length;
    const poolId = flowState.pools?.[0]?.id || 'pool_main';
    const newLane = {
      id: `ln_${Date.now().toString(36)}`,
      poolId,
      name: `Actor Lane ${idx + 1}`,
      role: 'Operations Owner',
      color: LANE_COLORS[idx % LANE_COLORS.length],
      staffCount: 2,
      hourlyRate: 85,
    };
    commitFlowState({ ...flowState, lanes: [...flowState.lanes, newLane] });
    setActiveLaneId(newLane.id);
    showToast(`Added ${newLane.name}`);
  };

  const handleAddPool = () => {
    const existingPools = flowState.pools?.length
      ? flowState.pools
      : [{ id: 'pool_main', name: 'Enterprise Process Pool' }];
    const poolNum = existingPools.length + 1;
    const newPoolId = `pool_${Date.now().toString(36)}`;
    const newPool = { id: newPoolId, name: `Partner Pool ${poolNum}` };
    const newLane = {
      id: `ln_${Date.now().toString(36)}_p`,
      poolId: newPoolId,
      name: `Partner Service ${poolNum}`,
      role: 'External System',
      color: LANE_COLORS[flowState.lanes.length % LANE_COLORS.length],
      staffCount: 2,
      hourlyRate: 90,
    };
    commitFlowState({
      ...flowState,
      pools: [...existingPools, newPool],
      lanes: [...flowState.lanes, newLane],
    });
    setActiveLaneId(newLane.id);
    showToast(`Added ${newPool.name}`);
  };

  const handleRenamePool = (poolId: string, name: string) => {
    const existingPools = flowState.pools?.length
      ? flowState.pools
      : [{ id: 'pool_main', name: 'Enterprise Process Pool' }];
    commitFlowState(
      {
        ...flowState,
        pools: existingPools.map((p) => (p.id === poolId ? { ...p, name } : p)),
      },
      undefined,
      { historyKey: `rename-pool-${poolId}` }
    );
  };

  const handleRenameLane = (laneId: string, name: string) => {
    commitFlowState({
      ...flowState,
      lanes: flowState.lanes.map((l) => (l.id === laneId ? { ...l, name } : l)),
    });
  };

  const handleMoveLane = (laneId: string, direction: -1 | 1) => {
    const nextState = moveFlowLane(flowState, laneId, direction);
    if (nextState !== flowState) {
      commitFlowState(nextState);
    }
  };

  const handleDeleteLane = (laneId: string) => {
    if (flowState.lanes.length <= 1) {
      showToast('At least one swimlane is required');
      return;
    }
    const nextState = deleteFlowLane(flowState, laneId);
    commitFlowState(nextState);
    if (activeLaneId === laneId) {
      setActiveLaneId(nextState.lanes[0]?.id || '');
    }
    showToast('Swimlane removed (steps reassigned)');
  };

  const handleAddNodeInLane = (laneId: string, type: BpmnNodeType = 'user_task') => {
    const palette = BPMN_NODE_PALETTE.find((p) => p.type === type) || BPMN_NODE_PALETTE[1];
    const maxLaneX = flowState.nodes
      .filter((n) => n.laneId === laneId)
      .reduce((m, n) => Math.max(m, n.x), 80);
    const newNode: FlowNode = {
      id: `fn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      laneId,
      type,
      label: palette.name,
      description: '',
      x: maxLaneX + 210,
      durationMinutes: palette.defaultDuration,
      minDurationMinutes: Math.max(0, Math.round(palette.defaultDuration * 0.65)),
      maxDurationMinutes: Math.max(palette.defaultDuration, Math.round(palette.defaultDuration * 1.6)),
      costAmount: palette.defaultCost,
      automated: palette.automated,
    };
    commitFlowState({ ...flowState, nodes: [...flowState.nodes, newNode] });
    setSelectedNodeId(newNode.id);
    setActiveLaneId(laneId);
    showToast(`Added ${palette.name}`);
  };

  const handleAppendNodeFrom = (sourceNodeId: string, type: BpmnNodeType) => {
    const srcNode = flowState.nodes.find((n) => n.id === sourceNodeId);
    if (!srcNode) return;
    const palette = BPMN_NODE_PALETTE.find((p) => p.type === type) || BPMN_NODE_PALETTE[1];
    const newNodeId = `fn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const newNode: FlowNode = {
      id: newNodeId,
      laneId: srcNode.laneId,
      type,
      label: palette.name,
      description: '',
      x: Math.round(srcNode.x + 220),
      durationMinutes: palette.defaultDuration,
      minDurationMinutes: Math.max(0, Math.round(palette.defaultDuration * 0.65)),
      maxDurationMinutes: Math.max(palette.defaultDuration, Math.round(palette.defaultDuration * 1.6)),
      costAmount: palette.defaultCost,
      automated: palette.automated,
    };
    const isBranchingGateway = isGatewayType(srcNode.type) && srcNode.type !== 'and_gateway';
    const existingOut = flowState.edges.filter((e) => e.sourceId === sourceNodeId);
    const newEdge: FlowEdge = {
      id: `fe_${Date.now().toString(36)}`,
      sourceId: sourceNodeId,
      targetId: newNodeId,
      probabilityPct: 100,
      ...(isBranchingGateway && existingOut.length === 0 ? { isFallback: true } : {}),
    };
    let nextEdges = [...flowState.edges, newEdge];
    if (isBranchingGateway) {
      const allOut = nextEdges.filter((e) => e.sourceId === sourceNodeId);
      const equalShare = Math.floor(100 / allOut.length);
      const remainder = 100 - equalShare * allOut.length;
      const shareById = new Map<string, number>();
      allOut.forEach((e, idx) => shareById.set(e.id, equalShare + (idx === 0 ? remainder : 0)));
      nextEdges = nextEdges.map((e) =>
        shareById.has(e.id) ? { ...e, probabilityPct: shareById.get(e.id)! } : e
      );
    }
    commitFlowState({
      ...flowState,
      nodes: [...flowState.nodes, newNode],
      edges: nextEdges,
    });
    setSelectedNodeId(newNodeId);
    showToast(`Appended ${palette.name}`);
  };

  const handleUpdateNode = (nodeId: string, patch: Partial<FlowNode>) => {
    const historyKey =
      'x' in patch && Object.keys(patch).length <= 3 ? `drag-${nodeId}` : undefined;
    const targetNode = flowState.nodes.find((n) => n.id === nodeId);
    const nextHostX = patch.x ?? targetNode?.x;
    const nextHostLane = patch.laneId ?? targetNode?.laneId;

    commitFlowState(
      {
        ...flowState,
        nodes: flowState.nodes.map((n) => {
          if (n.id === nodeId) return { ...n, ...patch };
          // Move docked boundary events in lockstep with their host task
          if (n.attachedToNodeId === nodeId && (patch.x !== undefined || patch.laneId !== undefined)) {
            const pct = n.attachedOffsetPct ?? 0.78;
            return {
              ...n,
              ...(nextHostLane ? { laneId: nextHostLane } : {}),
              ...(nextHostX !== undefined ? { x: Math.round(nextHostX + 186 * pct - 17) } : {}),
            };
          }
          return n;
        }),
      },
      undefined,
      historyKey ? { historyKey } : undefined
    );
  };

  const handleDeleteNode = (nodeId: string) => {
    commitFlowState({
      ...flowState,
      nodes: flowState.nodes
        .filter((n) => n.id !== nodeId)
        .map((n) =>
          n.attachedToNodeId === nodeId
            ? { ...n, attachedToNodeId: undefined, attachedOffsetPct: undefined }
            : n
        ),
      edges: flowState.edges.filter((e) => e.sourceId !== nodeId && e.targetId !== nodeId),
    });
    setSelectedNodeId(null);
    showToast('Step removed');
  };

  const handleAutoArrangeFlow = () => {
    const arranged = computeSugiyamaAutoArrange(
      flowState.lanes,
      flowState.nodes,
      flowState.edges
    );
    commitFlowState({ ...flowState, nodes: arranged });
    showToast('Auto-arranged BPMN process layout');
  };

  const handleCompleteConnect = (targetNodeId: string) => {
    if (!connectingSourceId || connectingSourceId === targetNodeId) {
      setConnectingSourceId(null);
      return;
    }
    const alreadyExists = flowState.edges.some(
      (e) => e.sourceId === connectingSourceId && e.targetId === targetNodeId
    );
    if (!alreadyExists) {
      const srcNode = flowState.nodes.find((n) => n.id === connectingSourceId);
      const existingOut = flowState.edges.filter((e) => e.sourceId === connectingSourceId);
      const isBranchingGateway =
        srcNode && isGatewayType(srcNode.type) && srcNode.type !== 'and_gateway';
      const isMsgFlow = isCrossPoolEdge(flowState, {
        sourceId: connectingSourceId,
        targetId: targetNodeId,
      });

      const newEdge: FlowEdge = {
        id: `fe_${Date.now().toString(36)}`,
        sourceId: connectingSourceId,
        targetId: targetNodeId,
        probabilityPct: 100,
        ...(isMsgFlow ? { edgeKind: 'message' as const, conditionLabel: 'Message Flow' } : {}),
        ...(isBranchingGateway && existingOut.length === 0 ? { isFallback: true } : {}),
      };

      let nextEdges = [...flowState.edges, newEdge];
      if (isBranchingGateway) {
        const allOut = nextEdges.filter((e) => e.sourceId === connectingSourceId);
        const equalShare = Math.floor(100 / allOut.length);
        const remainder = 100 - equalShare * allOut.length;
        const shareById = new Map<string, number>();
        allOut.forEach((e, idx) => {
          shareById.set(e.id, equalShare + (idx === 0 ? remainder : 0));
        });
        const hasFallback = allOut.some((e) => e.isFallback);
        nextEdges = nextEdges.map((e) =>
          shareById.has(e.id)
            ? {
                ...e,
                probabilityPct: shareById.get(e.id)!,
                ...(!hasFallback && e.id === allOut[0].id ? { isFallback: true } : {}),
              }
            : e
        );
      }

      commitFlowState({ ...flowState, edges: nextEdges });
      showToast(isMsgFlow ? 'Cross-pool Message Flow connected' : 'Sequence flow connected');
    }
    setConnectingSourceId(null);
  };

  const handleUpdateEdge = (edgeId: string, patch: Partial<FlowEdge>) => {
    commitFlowState({
      ...flowState,
      edges: flowState.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
    });
  };

  const handleDeleteEdge = (edgeId: string) => {
    commitFlowState({
      ...flowState,
      edges: flowState.edges.filter((e) => e.id !== edgeId),
    });
    showToast('Connection removed');
  };

  const handleAutoFixLint = () => {
    const res = autoFixFlowLintIssues(flowState);
    if (res.fixedCount === 0) {
      showToast('No auto-fixable lint warnings');
      return;
    }
    setPreAutoFixSnapshot({ state: flowState, title: scene.title });
    commitFlowState(res.state);
    showToast(`Resolved ${res.fixedCount} lint finding${res.fixedCount === 1 ? '' : 's'}`);
  };

  const handleUndoAutoFix = () => {
    if (!preAutoFixSnapshot) return;
    setUndoStack((u) => [...u.slice(-39), { state: flowState, title: scene.title }]);
    applySceneSnapshot(preAutoFixSnapshot.state, preAutoFixSnapshot.title);
    setPreAutoFixSnapshot(null);
    showToast('Reverted Auto-Fix changes');
  };

  const handleValidateSyntax = () => {
    const freshLint = lintFlowProcess(flowState);
    if (freshLint.issues.length === 0) {
      showToast('Syntax valid: 0 BPMN errors or warnings');
    } else {
      showToast(
        `Syntax check: ${freshLint.errorCount} error(s), ${freshLint.warningCount} warning(s)`
      );
    }
  };

  const handleApplyOptimization = (suggestion: FlowOptimizationSuggestion) => {
    const nextState = applyFlowOptimization(flowState, suggestion);
    commitFlowState(nextState);
    showToast(`Applied: ${suggestion.impactLabel}`);
  };

  const handleApplyAllOptimizations = (suggestions: FlowOptimizationSuggestion[]) => {
    if (suggestions.length === 0) return;
    const nextState = applyAllFlowOptimizations(flowState, suggestions);
    commitFlowState(nextState);
    setGeminiOptimizations(null);
    showToast(`Applied ${suggestions.length} AI optimization${suggestions.length === 1 ? '' : 's'}`);
  };

  const handleCopilotEdit = async (prompt: string) => {
    if (!prompt.trim() || copilotLoading) return;
    setCopilotLoading(true);
    setCopilotError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'flow-copilot-edit',
          prompt: prompt.trim(),
          flowState,
          selectedNodeId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'AI copilot returned an error.');
      }
      const patched = applyFlowAiEditPatch(flowState, data.result as FlowAiEditPatch);
      setPendingAiPatch(patched);
      if (flowState.mode !== 'model') {
        commitFlowState({ ...flowState, mode: 'model' }, undefined, { skipHistory: true });
      }
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'AI copilot edit failed.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleAutopilotEnrich = async () => {
    if (copilotLoading) return;
    setCopilotLoading(true);
    setCopilotError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'flow-autopilot-fill',
          title: scene.title,
          nodes: flowState.nodes,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'AI autopilot enrichment failed.');
      }
      const patched = applyFlowAiEditPatch(flowState, {
        summary: data.result?.summary || 'Enriched SOP instructions, SLAs, compliance & AI modes',
        updateNodes: Array.isArray(data.result?.updateNodes) ? data.result.updateNodes : [],
      });
      setPendingAiPatch(patched);
      if (flowState.mode !== 'model') {
        commitFlowState({ ...flowState, mode: 'model' }, undefined, { skipHistory: true });
      }
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'AI autopilot enrichment failed.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleApplyPendingPatch = () => {
    if (!pendingAiPatch) return;
    commitFlowState(pendingAiPatch.state);
    const msg = pendingAiPatch.summary;
    setPendingAiPatch(null);
    showToast(`Applied AI patch: ${msg}`);
  };

  const handleGeminiOptimize = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'flow-ai-optimize',
          nodes: flowState.nodes,
          edges: flowState.edges,
          p90Minutes: monteCarlo.p90Minutes,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'AI optimizer returned an error.');
      }
      const list = Array.isArray(data.result?.suggestions) ? data.result.suggestions : [];
      setGeminiOptimizations(list);
      showToast(`AI found ${list.length} optimization suggestions`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI optimizer failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleGeminiGenerateBpmn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() && !aiImageDataUrl) {
      setAiError('Describe a process, paste SOP text, or upload a whiteboard photo.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'flow-generate-bpmn',
          prompt: aiPrompt.trim(),
          imageDataUrl: aiImageDataUrl,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'AI process generation failed.');
      }
      const built = buildFlowStateFromGeminiPayload(data.result as GeminiBpmnPayload);
      commitFlowState(built.state, built.title);
      setSelectedNodeId(built.state.nodes[0]?.id || null);
      setAiModalOpen(false);
      setAiPrompt('');
      setAiImageDataUrl(null);
      showToast(`Generated "${built.title}" (${built.state.nodes.length} steps)`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAiImageDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImportProcessFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.bpmn') || text.includes('<bpmn:') || text.includes('<definitions')) {
        const res = importBpmnXmlToFlowState(text);
        commitFlowState(res.state, res.title);
        setSelectedNodeId(res.state.nodes[0]?.id || null);
        setExportModalOpen(false);
        showToast(`Imported BPMN 2.0 (${res.state.nodes.length} steps)`);
      } else if (lower.endsWith('.drawio') || text.includes('<mxGraphModel')) {
        const res = importDrawioXmlToFlowState(text);
        commitFlowState(res.state, res.title);
        setSelectedNodeId(res.state.nodes[0]?.id || null);
        setExportModalOpen(false);
        showToast(`Imported Draw.io (${res.state.nodes.length} steps)`);
      } else {
        const parsed = JSON.parse(text);
        const importedFlow = parsed.flow || parsed;
        if (Array.isArray(importedFlow?.lanes) && Array.isArray(importedFlow?.nodes)) {
          const next = hydrateFlowState({ studioData: { flow: importedFlow } });
          commitFlowState(next, parsed.title || scene.title);
          setExportModalOpen(false);
          showToast('Imported Flow JSON');
        } else {
          showToast('Unsupported file structure');
        }
      }
    } catch {
      showToast('Failed to parse process file');
    }
    e.target.value = '';
  };

  const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-flow';

  const handleDownloadSopMarkdown = () => {
    const md = compileSopMarkdown(scene.title, flowState);
    triggerDownload(`${slug}-sop.md`, md, 'text/markdown;charset=utf-8');
    showToast('Downloaded SOP Markdown');
  };

  const handleDownloadBpmnXml = () => {
    const xml = exportFlowToBpmnXml(scene.title, flowState);
    triggerDownload(`${slug}.bpmn`, xml, 'application/xml;charset=utf-8');
    showToast('Downloaded BPMN 2.0 XML');
  };

  const handleDownloadSvg = () => {
    const svg = exportFlowToSvg(scene.title, flowState);
    triggerDownload(`${slug}.svg`, svg, 'image/svg+xml;charset=utf-8');
    showToast('Downloaded crisp vector SVG diagram');
  };

  const handleDownloadPng = () => {
    const svg = exportFlowToSvg(scene.title, flowState);
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#fafaf8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `${slug}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
            showToast('Downloaded 2x PNG diagram');
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const activeHeatmap = flowState.heatmapMode || 'off';
  const approvalStage = flowState.approvalState?.stage || 'draft';
  const modeOptions = useMemo(
    () =>
      MODE_TABS.map((tab) => ({
        id: tab.id,
        label: tab.label,
        shortLabel: tab.shortLabel,
        shortcut: tab.shortcut,
        badge: tab.id === 'lint' && lint.issues.length > 0 ? lint.issues.length : undefined,
        badgeTone: (tab.id === 'lint' && lint.issues.length > 0 ? 'danger' : 'neutral') as
          | 'danger'
          | 'neutral',
        testId: `flow-mode-tab-${tab.id}`,
      })),
    [lint.issues.length]
  );

  const isProcedureMode = flowState.mode === 'sop' || flowState.mode === 'dmn' || flowState.mode === 'raci';
  const procedureLabel =
    flowState.mode === 'sop'
      ? 'SOP'
      : flowState.mode === 'dmn'
      ? 'DMN'
      : flowState.mode === 'raci'
      ? 'RACI'
      : null;

  const islandsBar = (
    <div
      data-testid="flow-islands-bar"
      className={`flow-islands-bar flex items-center justify-between gap-2 ${
        isProcedureMode
          ? 'shrink-0 px-3 py-2 bg-[var(--flow-canvas-paper)] border-b border-[var(--velum-border)]'
          : 'absolute top-3 left-3 right-3 z-30 pointer-events-none'
      }`}
    >
      {/* Top-Left Floating Island: Process | Procedure ▾ | Simulation */}
      <nav
        aria-label="Calque Flow Modes"
        className="flow-island pointer-events-auto shrink-0"
      >
        <button
          type="button"
          data-testid="flow-mode-tab-model"
          data-active={flowState.mode === 'model' ? 'true' : 'false'}
          aria-pressed={flowState.mode === 'model'}
          onClick={() => handleSetMode('model')}
          className="flow-island-tab"
        >
          <span>Process</span>
        </button>

        <DropdownMenu open={procedureMenuOpen} onOpenChange={setProcedureMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-testid="flow-mode-tab-procedure"
              data-active={isProcedureMode ? 'true' : 'false'}
              aria-expanded={procedureMenuOpen}
              className="flow-island-tab"
            >
              <span>Procedure{procedureLabel ? ` · ${procedureLabel}` : ''}</span>
              <ChevronDown size={13} className="opacity-60" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            data-testid="flow-procedure-menu"
            className="w-56 p-1.5 text-[12.5px] space-y-0.5"
          >
            <DropdownMenuLabel className="px-2.5 py-1 normal-case tracking-normal font-medium">
              Procedure &amp; governance
            </DropdownMenuLabel>
            <DropdownMenuItem
              data-testid="flow-mode-tab-sop"
              onSelect={() => {
                setProcedureMenuOpen(false);
                handleSetMode('sop');
              }}
              className={`justify-between px-2.5 py-2 text-[12.5px] ${
                flowState.mode === 'sop'
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                  : ''
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <FileText size={14} className="opacity-75" aria-hidden="true" />
                <span>SOP Runbook</span>
              </span>
              <span className="text-[11px] opacity-55 tabular-nums">6</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="flow-mode-tab-dmn"
              onSelect={() => {
                setProcedureMenuOpen(false);
                handleSetMode('dmn');
              }}
              className={`justify-between px-2.5 py-2 text-[12.5px] ${
                flowState.mode === 'dmn'
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                  : ''
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Table2 size={14} className="opacity-75" aria-hidden="true" />
                <span>DMN Decision Tables</span>
              </span>
              <span className="text-[11px] opacity-55 tabular-nums">4</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="flow-mode-tab-raci"
              onSelect={() => {
                setProcedureMenuOpen(false);
                handleSetMode('raci');
              }}
              className={`justify-between px-2.5 py-2 text-[12.5px] ${
                flowState.mode === 'raci'
                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                  : ''
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Users size={14} className="opacity-75" aria-hidden="true" />
                <span>RACI &amp; Compliance</span>
              </span>
              <span className="text-[11px] opacity-55 tabular-nums">5</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          data-testid="flow-mode-tab-simulate"
          data-active={flowState.mode === 'simulate' ? 'true' : 'false'}
          aria-pressed={flowState.mode === 'simulate'}
          onClick={() => handleSetMode('simulate')}
          className="flow-island-tab"
        >
          <span className="hidden sm:inline">Simulation</span>
          <span className="sm:hidden">Sim</span>
        </button>
      </nav>

      {/* Top-Right Floating Island: Check flow | Run simulation */}
      <div className="flow-island pointer-events-auto shrink-0">
        <button
          type="button"
          data-testid="flow-mode-tab-lint"
          data-active={flowState.mode === 'lint' ? 'true' : 'false'}
          aria-pressed={flowState.mode === 'lint'}
          onClick={() => handleSetMode(flowState.mode === 'lint' ? 'model' : 'lint')}
          className="flow-island-tab"
        >
          <CheckCircle2
            size={14}
            className={lint.issues.length > 0 ? 'text-[var(--velum-brass)]' : 'text-[var(--velum-pine)]'}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Check flow</span>
          <span className="sm:hidden">Check</span>
          {lint.issues.length > 0 && (
            <span className="px-1.5 py-px rounded-full bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] text-[11px] font-semibold tabular-nums leading-tight">
              {lint.issues.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={handleRunSimulation}
          data-testid="flow-run-sim-btn"
          title="Run simulation"
          aria-label="Run simulation"
          className={isProcedureMode ? 'flow-island-tab' : 'flow-island-primary'}
        >
          <Play size={13} aria-hidden="true" />
          <span className="hidden sm:inline">Run simulation</span>
          <span className="sm:hidden">Run</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-testid="flow-studio-app"
      className="flow-studio-precision h-screen w-screen overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* DEDICATED CALQUE FLOW STUDIO TOP NAVBAR (48px Unified North-Star Chrome) */}
      <StudioTopBar
        testId="flow-top-bar"
        left={
          <>
            <StudioFileNavigation current={scene} scenes={allScenes} onSwitchScene={onSwitchScene} onHome={onBackToWorkspace} />
            <button
              type="button"
              onClick={onBackToWorkspace}
              data-testid="flow-back-workspace"
              aria-label="Back to Workspace"
              title="Back to Workspace"
              className="calque-icon-btn shrink-0 hidden sm:inline-flex"
            >
              <IconArrowLeft size={14} />
            </button>
            <span className="studio-header-divider hidden sm:inline-block" aria-hidden="true" />

            <DropdownMenu open={boardMenuOpen} onOpenChange={setBoardMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="flow-board-menu-btn"
                  aria-label="Switch Calque Flow process"
                  aria-expanded={boardMenuOpen}
                  className="flex items-center gap-1.5 h-8 px-1.5 sm:px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <StudioSymbol studio="flow" size={18} />
                  <span className="text-[13px] font-semibold tracking-[-0.01em] hidden sm:inline">
                    Flow
                  </span>
                  <ChevronDown size={13} className="opacity-60" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 p-1.5 text-[12px]">
                <DropdownMenuLabel className="px-2.5 py-1.5 normal-case tracking-normal font-medium">
                  Flow processes ({flowBoards.length})
                </DropdownMenuLabel>
                <div className="max-h-56 overflow-y-auto velum-thin-scroll space-y-0.5">
                  {flowBoards.map((board) => (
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
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    onCreateFlowBoard();
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <IconPlus size={14} />
                  <span>New Process Flow</span>
                </DropdownMenuItem>
                {onPromoteBoard && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="px-2.5 py-1 normal-case tracking-normal font-medium">
                      Promote to…
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      data-testid="studio-promote-flow-to-schema"
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('flow-to-schema');
                      }}
                      className="justify-between px-2.5 py-1.5 text-[12px] font-medium"
                    >
                      <span>Graduate to Schema</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      data-testid="studio-promote-flow-to-atlas-sre"
                      onSelect={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('flow-to-atlas-sre');
                      }}
                      className="justify-between px-2.5 py-1.5 text-[12px] font-medium"
                    >
                      <span>Seed Atlas SRE Services</span>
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
                  Calque Flow Overview
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="suite-document-title inline-grid items-center min-w-0">
              <span
                aria-hidden="true"
                className="invisible whitespace-pre px-1.5 text-[14px] font-semibold col-start-1 row-start-1 truncate pointer-events-none"
              >
                {titleDraft || 'Untitled'}
              </span>
              <input
                type="text"
                aria-label="Process title"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleCommitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                }}
                className="col-start-1 row-start-1 w-full min-w-0 bg-transparent px-1.5 h-8 rounded-[7px] text-[14px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)] truncate border border-transparent hover:bg-[var(--velum-surface-muted)]/70 focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface-muted)] focus:outline-none transition-colors"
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
            <div className="hidden 2xl:inline-flex">
              <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} />
            </div>
            <div className="hidden xl:inline-flex">
              <StudioBrandGraphButton
                allScenes={allScenes}
                currentStudio="flow"
                onJumpToScene={onSwitchScene}
                compact
              />
            </div>
            <div className="hidden lg:inline-flex items-center gap-0.5">
              <button
                type="button"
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
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (⌘⇧Z)"
                aria-label="Redo"
                className="calque-icon-btn disabled:opacity-35"
              >
                <IconRedo size={14} />
              </button>
            </div>

            <DropdownMenu open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-testid="flow-more-menu-btn"
                  aria-label="More flow tools"
                  aria-expanded={moreMenuOpen}
                  className={`calque-icon-btn ${
                    activeHeatmap !== 'off' || governanceOpen
                      ? '!bg-[var(--velum-accent-brand-soft)] !text-[var(--velum-accent-brand)]'
                      : ''
                  }`}
                >
                  <MoreHorizontal size={16} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                data-testid="flow-more-menu"
                aria-label="More flow tools"
                className="w-64 p-1.5 text-[12.5px] space-y-0.5"
              >
                <DropdownMenuItem
                  data-testid="flow-ai-open-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setAiError(null);
                    setAiModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  <IconSpark size={13} className="text-[var(--velum-accent-brand)]" />
                  <span>AI Flow Optimizer</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="flow-governance-toggle"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setGovernanceOpen((v) => !v);
                  }}
                  className="justify-between px-2.5 py-1.5 text-[12.5px]"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck size={14} className="opacity-70" aria-hidden="true" />
                    <span>Approvals &amp; Governance</span>
                  </span>
                  {approvalStage === 'published' && (
                    <span className="text-[11px] font-semibold opacity-70 uppercase tracking-[0.04em]">
                      Pub
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="flow-export-open-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setIoTab('export');
                    setExportModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  <IconDownload size={13} />
                  <span>Import / Export BPMN &amp; SOP</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-testid="flow-undo-btn"
                  disabled={undoStack.length === 0}
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    handleUndo();
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  <IconUndo size={13} />
                  <span>Undo</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="flow-redo-btn"
                  disabled={redoStack.length === 0}
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    handleRedo();
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  <IconRedo size={13} />
                  <span>Redo</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  data-testid="flow-heatmap-toggle"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    handleCycleHeatmap();
                  }}
                  className="justify-between px-2.5 py-1.5 text-[12.5px]"
                >
                  <span>Cycle heatmap overlay</span>
                  <span className="text-[11px] opacity-65 tabular-nums">
                    {activeHeatmap === 'off' ? 'Off' : activeHeatmap}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    handleAutoArrangeFlow();
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  <LayoutGrid size={13} className="opacity-70" aria-hidden="true" />
                  <span>Auto-arrange swimlanes</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    setLeftRailOpen((v) => !v);
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  {leftRailOpen ? 'Hide BPMN Palette Rail' : 'Show BPMN Palette Rail'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  data-testid="flow-stress-test-btn"
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    const stressed = injectFlowDemoStressTest(flowState);
                    commitFlowState(stressed);
                    showToast('Injected SLA bottleneck & imbalanced gateway for simulation');
                  }}
                  className="px-2.5 py-1.5 text-[12.5px]"
                >
                  Simulate Bottleneck &amp; Lint Errors
                </DropdownMenuItem>
                <DropdownMenuSeparator className="sm:hidden" />
                <DropdownMenuItem
                  onSelect={() => {
                    setMoreMenuOpen(false);
                    onToggleTheme();
                  }}
                  className="sm:hidden px-2.5 py-1.5 text-[12.5px]"
                >
                  {appTheme === 'dark' ? <IconSun size={13} /> : <IconMoon size={13} />}
                  <span>{appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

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

      {/* DOCUMENT VIEWS KEEP ISLAND BAR IN FLOW ABOVE HEADING */}
      {isProcedureMode && islandsBar}

      {/* MAIN BODY */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative z-10">
        <h1 className="sr-only">Calque Flow — {scene.title}</h1>
        {flowState.mode === 'sop' ? (
          <FlowSopView
            title={scene.title}
            state={flowState}
            lint={lint}
            simulation={simulation}
            onUpdateState={(next) => commitFlowState(next)}
            onDownloadMarkdown={handleDownloadSopMarkdown}
            onShowToast={showToast}
          />
        ) : flowState.mode === 'dmn' ? (
          <FlowDmnView
            title={scene.title}
            state={flowState}
            onUpdateState={(next) => commitFlowState(next)}
            onShowToast={showToast}
          />
        ) : flowState.mode === 'raci' ? (
          <FlowRaciComplianceView
            title={scene.title}
            state={flowState}
            onUpdateState={(next) => commitFlowState(next)}
            onShowToast={showToast}
          />
        ) : (
          <>
            {/* LEFT BPMN 2.0 PALETTE & SWIMLANES RAIL (Desktop - Collapsible) */}
            {leftRailOpen ? (
            <aside aria-label="Process palette" className="flow-palette flex w-[200px] 2xl:w-[228px] shrink-0 border-r border-[var(--velum-border)] bg-[var(--velum-surface)] flex-col overflow-hidden">
              <div className="p-3 border-b border-[var(--velum-border)] space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
                    Actor lanes ({flowState.lanes.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="flow-add-lane-btn"
                      onClick={handleAddLane}
                      className="h-6 px-1.5 rounded-[5px] text-[11px] font-medium text-[var(--velum-accent-ink)] hover:bg-[var(--velum-accent-soft)] cursor-pointer transition-colors"
                    >
                      + Lane
                    </button>
                    <button
                      type="button"
                      data-testid="flow-collapse-rail-btn"
                      onClick={() => setLeftRailOpen(false)}
                      title="Collapse palette rail"
                      aria-label="Collapse palette rail"
                      className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                    >
                      <PanelLeftClose size={13.5} />
                    </button>
                  </div>
                </div>
                <div className="space-y-1 max-h-56 overflow-y-auto velum-thin-scroll">
                  {flowState.lanes.map((lane) => (
                    <button
                      key={lane.id}
                      type="button"
                      onClick={() => setActiveLaneId(lane.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12px] flex items-center gap-2 cursor-pointer transition-colors ${
                        activeLaneId === lane.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-[var(--velum-border-strong)]"
                        style={{ backgroundColor: lane.color }}
                      />
                      <span className="truncate">{lane.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-2">
                <div className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
                  BPMN 2.0 palette ({BPMN_NODE_PALETTE.length})
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {BPMN_NODE_PALETTE.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      data-testid={`flow-palette-${item.type}`}
                      onClick={() =>
                        handleAddNodeInLane(
                          activeLaneId || flowState.lanes[0]?.id,
                          item.type
                        )
                      }
                      className="w-full text-left px-2.5 py-1.5 rounded-[7px] border border-transparent hover:border-[var(--velum-border)] bg-transparent hover:bg-[var(--velum-surface-muted)] text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="font-medium truncate">{item.name}</span>
                      <span className="text-[10.5px] font-medium text-[var(--velum-ink-muted)] shrink-0">
                        {item.shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
            ) : null}

            {/* CENTER BPMN SWIMLANE CANVAS + 2 CALM FLOATING ISLANDS + FLOATING DOCK */}
            <div className="flow-workbench relative flex-1 min-w-0 h-full overflow-hidden flex flex-col">
              {!isProcedureMode && islandsBar}
              <FlowSwimlaneCanvas
                state={flowState}
                lint={lint}
                simulation={simulation}
                monteCarlo={monteCarlo}
                activeSimStepIdx={activeSimStepIdx}
                selectedNodeId={selectedNodeId}
                connectingSourceId={connectingSourceId}
                activeTool={activeTool}
                onSelectTool={(tool) => {
                  setActiveTool(tool);
                  if (tool !== 'arrow') setConnectingSourceId(null);
                  else if (selectedNodeId) setConnectingSourceId(selectedNodeId);
                }}
                onSelectNode={(id) => {
                  setSelectedNodeId(id);
                  const found = flowState.nodes.find((n) => n.id === id);
                  if (found) setActiveLaneId(found.laneId);
                }}
                onUpdateNode={handleUpdateNode}
                onAppendNodeFrom={handleAppendNodeFrom}
                onAddNodeInLane={handleAddNodeInLane}
                onAddPool={handleAddPool}
                onRenamePool={handleRenamePool}
                onRenameLane={handleRenameLane}
                onMoveLane={handleMoveLane}
                onDeleteLane={handleDeleteLane}
                onAutoArrangeFlow={handleAutoArrangeFlow}
                onStartConnect={(srcId) => setConnectingSourceId(srcId)}
                onCompleteConnect={(targetId) => {
                  handleCompleteConnect(targetId);
                  setActiveTool('select');
                }}
                onCancelConnect={() => {
                  setConnectingSourceId(null);
                  setActiveTool('select');
                }}
                onDrillSubProcess={(targetId) => onSwitchScene(targetId)}
              />

              {/* FLOATING AI COPILOT & AUTOPILOT COMMAND BAR */}
              {flowState.mode === 'model' && (
                <div className="suite-composer" data-expanded={composerOpen || Boolean(copilotError || pendingAiPatch || copilotLoading)} onKeyDown={(e) => {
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
              <FlowAiCommandBar
                  selectedNodeLabel={selectedNode?.label || null}
                  loading={copilotLoading}
                  error={copilotError}
                  pendingPatch={pendingAiPatch}
                  onSubmitPrompt={handleCopilotEdit}
                  onRunAutopilotEnrich={handleAutopilotEnrich}
                  onOpenOptimizeRoi={() => {
                    setAiTab('optimize');
                    setAiError(null);
                    setAiModalOpen(true);
                  }}
                  onApplyPendingPatch={handleApplyPendingPatch}
                  onDiscardPendingPatch={() => setPendingAiPatch(null)}
                  onClearError={() => setCopilotError(null)}
                  inputRef={aiCommandInputRef}
                />
            </div>
              )}

              {/* NORTH-STAR FLOATING MONOCHROME TOOL DOCK */}
              {flowState.mode === 'model' && (
                <div
                  data-testid="flow-floating-dock"
                  role="toolbar"
                  aria-label="Flow canvas tools"
                  className="flow-dock-scroll absolute bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-24px)] flex items-center gap-0.5 p-1 pointer-events-auto select-none"
                >
                  <ToolFold label="Flow tools" />
                  <button
                    type="button"
                    data-testid="flow-dock-select-btn"
                    data-active={activeTool === 'select' ? 'true' : 'false'}
                    aria-pressed={activeTool === 'select'}
                    title="Select & move (V)"
                    onClick={() => {
                      setActiveTool('select');
                      setConnectingSourceId(null);
                    }}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink)]"
                  >
                    <MousePointer2 size={14} aria-hidden="true" />
                    <span className="hidden sm:inline">Select</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-hand-btn"
                    data-active={activeTool === 'hand' ? 'true' : 'false'}
                    aria-pressed={activeTool === 'hand'}
                    title="Pan canvas (H)"
                    onClick={() => {
                      setActiveTool('hand');
                      setConnectingSourceId(null);
                    }}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <Hand size={14} aria-hidden="true" />
                    <span className="hidden md:inline">Hand</span>
                  </button>
                  <div className="w-[1px] h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />
                  <button
                    type="button"
                    data-testid="flow-dock-start-btn"
                    title="Add Start Event"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'start')}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <CircleDot size={14} className="text-[var(--velum-pine)]" aria-hidden="true" />
                    <span>Start</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-end-btn"
                    title="Add End Event"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'end')}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <CircleDot size={14} strokeWidth={2.25} className="text-[var(--velum-danger)]" aria-hidden="true" />
                    <span>End</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-task-btn"
                    title="Add Task rectangle"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'user_task')}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <Square size={14} aria-hidden="true" />
                    <span>Rect</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-gateway-btn"
                    title="Add Decision diamond"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'xor_gateway')}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <Diamond size={14} aria-hidden="true" />
                    <span>Diamond</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-arrow-btn"
                    data-active={activeTool === 'arrow' || Boolean(connectingSourceId) ? 'true' : 'false'}
                    aria-pressed={activeTool === 'arrow' || Boolean(connectingSourceId)}
                    title="Connect steps with sequence arrow"
                    onClick={() => {
                      if (activeTool === 'arrow' || connectingSourceId) {
                        setActiveTool('select');
                        setConnectingSourceId(null);
                      } else {
                        setActiveTool('arrow');
                        if (selectedNodeId) setConnectingSourceId(selectedNodeId);
                        else showToast('Click a source step to draw an arrow');
                      }
                    }}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <ArrowUpRight size={14} aria-hidden="true" />
                    <span className="hidden md:inline">Arrow</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-text-btn"
                    title="Add process note card"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'task')}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <Type size={14} aria-hidden="true" />
                    <span className="hidden lg:inline">Text</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-comment-btn"
                    title="Open step notes & review comments"
                    onClick={() => {
                      if (selectedNodeId) {
                        showToast('Edit step notes & governance details in the right panel');
                      } else if (flowState.nodes[0]) {
                        setSelectedNodeId(flowState.nodes[0].id);
                        showToast('Opened step notes & review comments');
                      } else {
                        setGovernanceOpen(true);
                      }
                    }}
                    className="px-2.5 inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    <MessageSquare size={14} aria-hidden="true" />
                    <span className="hidden lg:inline">Comment</span>
                  </button>
                  <div className="w-[1px] h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />
                  <DropdownMenu open={dockMoreOpen} onOpenChange={setDockMoreOpen}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        data-testid="flow-dock-more-btn"
                        aria-label="More flow tools"
                        aria-expanded={dockMoreOpen}
                        className="px-2.5 inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>More</span>
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" side="top" className="w-52 p-1.5 text-[12.5px] space-y-0.5">
                      <DropdownMenuItem
                        data-testid="flow-dock-service-btn"
                        onSelect={() => {
                          setDockMoreOpen(false);
                          handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'service_task');
                        }}
                      >
                        <BpmnGlyphIcon type="service_task" size={14} />
                        <span>Add System Task</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        data-testid="flow-dock-arrange-btn"
                        onSelect={() => {
                          setDockMoreOpen(false);
                          handleAutoArrangeFlow();
                        }}
                      >
                        <LayoutGrid size={14} aria-hidden="true" />
                        <span>Auto-Arrange Flow</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        data-testid="flow-dock-toggle-rail-btn"
                        onSelect={() => {
                          setDockMoreOpen(false);
                          setLeftRailOpen((v) => !v);
                        }}
                      >
                        {leftRailOpen ? <PanelLeftClose size={14} aria-hidden="true" /> : <PanelLeft size={14} aria-hidden="true" />}
                        <span>{leftRailOpen ? 'Hide Palette Rail' : 'Show Palette Rail'}</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => {
                          setDockMoreOpen(false);
                          handleAddLane();
                        }}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>Add Actor Lane</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          setDockMoreOpen(false);
                          handleAddPool();
                        }}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>Add Process Pool</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </div>

            {/* RIGHT CONTEXT PANEL (Desktop — progressive disclosure in model mode) */}
            {(flowState.mode !== 'model' || selectedNode !== null) && (
              <StudioSidePanel label={flowState.mode === 'lint' ? 'Issues' : flowState.mode === 'simulate' ? 'Simulation' : 'Step details'}>
                <FlowRightPanel
                  state={flowState}
                  lint={lint}
                  simulation={simulation}
                  monteCarlo={monteCarlo}
                  flowBoards={flowBoards}
                  activeSimStepIdx={activeSimStepIdx}
                  isSimPlaying={isSimPlaying}
                  simSpeedMs={simSpeedMs}
                  onChangeSimSpeed={setSimSpeedMs}
                  simRunTrigger={simRunTrigger}
                  gatewayChoices={gatewayChoices}
                  selectedNode={selectedNode}
                  onSelectNode={(id) => setSelectedNodeId(id)}
                  onClose={flowState.mode === 'model' ? () => setSelectedNodeId(null) : undefined}
                  onUpdateState={(next) => commitFlowState(next)}
                  onUpdateNode={handleUpdateNode}
                  onDeleteNode={handleDeleteNode}
                  onUpdateEdge={handleUpdateEdge}
                  onDeleteEdge={handleDeleteEdge}
                  onAutoFixLint={handleAutoFixLint}
                  canUndoAutoFix={Boolean(preAutoFixSnapshot)}
                  onUndoAutoFix={handleUndoAutoFix}
                  onValidateSyntax={handleValidateSyntax}
                  onSimTogglePlay={() => {
                    if (activeSimStepIdx >= simulation.steps.length - 1) {
                      setActiveSimStepIdx(0);
                    }
                    setIsSimPlaying((v) => !v);
                  }}
                  onSimStep={(delta) => {
                    setIsSimPlaying(false);
                    setActiveSimStepIdx((prev) =>
                      Math.max(0, Math.min(simulation.steps.length - 1, prev + delta))
                    );
                  }}
                  onSimReset={() => {
                    setIsSimPlaying(false);
                    setActiveSimStepIdx(0);
                  }}
                  onSetGatewayChoice={(gwId, edgeId) => {
                    setGatewayChoices((prev) => ({ ...prev, [gwId]: edgeId }));
                    setActiveSimStepIdx(0);
                    setIsSimPlaying(false);
                  }}
                  onCaptureMonteCarloBaseline={() => {
                    commitFlowState({
                      ...flowState,
                      monteCarloBaseline: {
                        label: 'As-Is Baseline',
                        capturedAt: new Date().toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                        summary: monteCarlo,
                      },
                    });
                    showToast('Captured As-Is Monte Carlo baseline');
                  }}
                  onClearMonteCarloBaseline={() =>
                    commitFlowState({ ...flowState, monteCarloBaseline: null })
                  }
                  onOpenDmnTab={() => handleSetMode('dmn')}
                  onDrillSubProcess={(targetId) => onSwitchScene(targetId)}
                  aiStepLoading={copilotLoading}
                  onRunStepAiAction={(prompt) => handleCopilotEdit(prompt)}
                  onShowToast={showToast}
                />
          </StudioSidePanel>
            )}
          </>
        )}

        {/* GOVERNANCE, GLOSSARY & PROCESS MINING SLIDE-OVER DRAWER */}
        {governanceOpen && (
          <FlowGovernanceDrawer
            state={flowState}
            onUpdateState={(next) => commitFlowState(next)}
            onClose={() => setGovernanceOpen(false)}
            onShowToast={showToast}
          />
        )}

        {/* BOTTOM-CENTER TOAST (WITH 1-CLICK UNDO AUTO-FIX WHEN AVAILABLE) */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            data-testid="flow-toast"
            className="fixed bottom-11 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[12px] font-medium shadow-[var(--shadow-l3)] whitespace-nowrap flex items-center gap-3 velum-animate-in"
          >
            <span>{toastMsg}</span>
            {preAutoFixSnapshot && toastMsg.startsWith('Resolved ') && (
              <button
                type="button"
                data-testid="flow-toast-undo-autofix"
                onClick={handleUndoAutoFix}
                className="underline text-[11.5px] font-semibold cursor-pointer"
              >
                Undo Auto-Fix
              </button>
            )}
          </div>
        )}
      </main>

      {/* BOTTOM PROCESS COMPLEXITY & STATUS BAR */}
      <footer
        data-testid="flow-complexity-bar"
        className="h-7 shrink-0 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 flex items-center justify-between gap-4 text-[11px] font-medium text-[var(--velum-ink-muted)] tabular-nums overflow-x-auto velum-thin-scroll"
      >
        <div className="flex items-center gap-3 sm:gap-4 whitespace-nowrap">
          <span className="hidden sm:inline">
            Cyclomatic: <strong className="text-[var(--velum-ink)]">{complexity.cyclomaticComplexity}</strong>
          </span>
          <span className="hidden sm:inline">
            Hand-offs: <strong className="text-[var(--velum-ink)]">{complexity.handoffCount}</strong>
          </span>
          <span>
            Steps: <strong className="text-[var(--velum-ink)]">{complexity.stepCount}</strong>
            <span className="hidden sm:inline">
              {' '}· Flows:{' '}
              <strong className="text-[var(--velum-ink)]">{complexity.edgeCount}</strong> · Lanes:{' '}
              <strong className="text-[var(--velum-ink)]">{complexity.laneCount}</strong>
            </span>
          </span>
          <span className="hidden sm:inline">
            All-step auto: <strong className="text-[var(--velum-ink)]">{complexity.automatedPct}%</strong>
          </span>
        </div>
        <div className="flex items-center gap-4 whitespace-nowrap">
          <span
            className={
              lint.healthScore === 100
                ? 'text-[var(--velum-pine)]'
                : 'text-[var(--velum-brass)]'
            }
          >
            Health: <strong>{lint.healthScore}/100</strong>
          </span>
          <span>
            P90: <strong className="text-[var(--velum-ink)]">{monteCarlo.p90Minutes}m</strong>
          </span>
        </div>
      </footer>

      {/* AI PROCESS GENERATOR & OPTIMIZER MODAL */}
      <Dialog open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="flow-ai-title"
          data-testid="flow-ai-modal"
          className="max-w-lg rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CalqueAiOrb stirring={aiLoading} size={22} />
              <DialogTitle id="flow-ai-title" className="text-[14.5px] font-semibold">
                AI Process Architect &amp; Optimizer
              </DialogTitle>
            </div>
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              aria-label="Close AI Optimizer"
              className="calque-icon-btn"
            >
              <IconClose size={15} />
            </button>
          </div>

            <div className="px-5 pt-3 border-b border-[var(--velum-border)] pb-3">
              <CalqueGlidingTabs<'optimize' | 'generate'>
                ariaLabel="AI Process Mode"
                value={aiTab}
                onChange={(next) => {
                  playTactileSound('tick');
                  setAiError(null);
                  setAiTab(next);
                }}
                className="w-full grid grid-cols-2"
                items={[
                  { id: 'optimize', testId: 'flow-ai-tab-optimize', label: 'Optimize Current Flow' },
                  { id: 'generate', testId: 'flow-ai-tab-generate', label: 'Text / Photo → BPMN' },
                ]}
              />
            </div>

            <div className="p-5 space-y-3 text-[13px] max-h-[70vh] overflow-y-auto velum-thin-scroll">
              {aiError && (
                <ErrorState
                  compact
                  title="AI Process request failed"
                  message={aiError}
                  onRetry={() => (aiTab === 'optimize' ? void handleGeminiOptimize() : setAiError(null))}
                  retryLabel={aiTab === 'optimize' ? 'Retry' : 'Dismiss'}
                  retrying={aiLoading}
                />
              )}

              {aiTab === 'optimize' ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                      Bottleneck &amp; automation analysis
                    </span>
                    <div className="flex items-center gap-1.5">
                      {activeOptimizations.length > 0 && (
                        <button
                          type="button"
                          data-testid="flow-opt-apply-all"
                          onClick={() => handleApplyAllOptimizations(activeOptimizations)}
                          className="calque-btn-primary !h-7 !text-[11.5px]"
                        >
                          Apply All ({activeOptimizations.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleGeminiOptimize}
                        disabled={aiLoading}
                        className="calque-btn-secondary !h-7 !text-[11.5px] disabled:opacity-50"
                      >
                        {aiLoading ? 'Analyzing…' : 'Deep AI Scan'}
                      </button>
                    </div>
                  </div>

                  {activeOptimizations.length > 0 && (
                    <div
                      data-testid="flow-opt-roi-preview"
                      className="rounded-[8px] border border-[var(--velum-pine)]/30 bg-[var(--velum-pine)]/5 px-3.5 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums"
                    >
                      <div>
                        <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] font-sans">P90 latency</div>
                        <div className="font-semibold">
                          {optimizationRoiPreview.beforeP90Minutes}m →{' '}
                          <span className="text-[var(--velum-pine)]">
                            {optimizationRoiPreview.afterP90Minutes}m
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] font-sans">Avg cost</div>
                        <div className="font-semibold">
                          ${optimizationRoiPreview.beforeAvgCost} →{' '}
                          <span className="text-[var(--velum-pine)]">
                            ${optimizationRoiPreview.afterAvgCost}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] font-sans">SLA pass</div>
                        <div className="font-semibold">
                          {optimizationRoiPreview.beforeSlaPassPct}% →{' '}
                          <span className="text-[var(--velum-pine)]">
                            {optimizationRoiPreview.afterSlaPassPct}%
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] font-sans">Automated</div>
                        <div className="font-semibold">
                          {optimizationRoiPreview.beforeAutomatedPct}% →{' '}
                          <span className="text-[var(--velum-pine)]">
                            {optimizationRoiPreview.afterAutomatedPct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeOptimizations.length === 0 ? (
                    <EmptyState
                      compact
                      title="Process flow is already lean"
                      description="No major manual bottlenecks or missing automation opportunities were detected."
                      actionLabel="Run Deep AI Scan"
                      onAction={() => void handleGeminiOptimize()}
                    />
                  ) : (
                    activeOptimizations.map((opt) => (
                      <div
                        key={opt.id}
                        className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold">{opt.title}</div>
                          <div className="font-mono text-[11px] text-[var(--velum-pine)] mt-0.5">
                            {opt.impactLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`flow-opt-apply-${opt.id}`}
                          onClick={() => handleApplyOptimization(opt)}
                          className="calque-btn-primary shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                    ))
                  )}
                </>
              ) : (
                <form onSubmit={handleGeminiGenerateBpmn} className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Process prompt, SOP text, or step list
                    </span>
                    <textarea
                      rows={3}
                      data-testid="flow-ai-prompt-input"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="e.g. Vendor security intake with Legal, Security AppSec review, XOR risk routing, and automated NetSuite PO trigger..."
                      className="w-full rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3 py-2 text-[12.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-2">
                    <input
                      ref={aiPhotoRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAiPhotoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => aiPhotoRef.current?.click()}
                      className="calque-btn-secondary"
                    >
                      {aiImageDataUrl ? 'Whiteboard Photo Attached ✓' : '+ Upload Whiteboard Photo'}
                    </button>
                    {aiImageDataUrl && (
                      <button
                        type="button"
                        onClick={() => setAiImageDataUrl(null)}
                        className="text-[11.5px] text-[var(--velum-danger)] underline cursor-pointer"
                      >
                        Clear Photo
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={aiLoading}
                    aria-busy={aiLoading}
                    className="calque-btn-primary w-full !h-9 justify-center disabled:opacity-50"
                  >
                    {aiLoading ? (
                      <span className="inline-flex items-center gap-2">
                        Synthesizing BPMN Graph <CalqueAiDots />
                      </span>
                    ) : (
                      'Generate Multi-Lane BPMN Flow'
                    )}
                  </button>
                </form>
              )}
            </div>
        </DialogContent>
      </Dialog>

      {/* IMPORT / EXPORT MODAL */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="flow-export-title"
          data-testid="flow-export-modal"
          className="max-w-md rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
            <DialogTitle id="flow-export-title" className="text-[14.5px] font-semibold">
              Import &amp; Export Process Standards
            </DialogTitle>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              aria-label="Close export modal"
              className="calque-icon-btn"
            >
              <IconClose size={15} />
            </button>
          </div>

            <div className="px-5 pt-3 border-b border-[var(--velum-border)] pb-3">
              <CalqueGlidingTabs<'export' | 'import'>
                ariaLabel="Process Export or Import"
                value={ioTab}
                onChange={(next) => {
                  playTactileSound('tick');
                  setIoTab(next);
                }}
                className="w-full grid grid-cols-2"
                items={[
                  { id: 'export', label: 'Export Bundle' },
                  { id: 'import', testId: 'flow-io-tab-import', label: 'Import .bpmn / Draw.io' },
                ]}
              />
            </div>

            {ioTab === 'export' ? (
              <div className="p-5 space-y-2 text-[13px] max-h-[70vh] overflow-y-auto velum-thin-scroll">
                <button
                  type="button"
                  onClick={handleDownloadBpmnXml}
                  data-testid="flow-export-bpmn-btn"
                  className="calque-btn-primary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>BPMN 2.0 XML (.bpmn)</span>
                  <IconDownload size={14} />
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    data-testid="flow-export-svg-btn"
                    className="calque-btn-secondary w-full !h-9 !px-3 justify-between"
                  >
                    <span>Vector SVG (.svg)</span>
                    <IconDownload size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    data-testid="flow-export-png-btn"
                    className="calque-btn-secondary w-full !h-9 !px-3 justify-between"
                  >
                    <span>2× PNG (.png)</span>
                    <IconDownload size={13} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerDownload(
                      `${slug}.dmn`,
                      exportDmnTablesToXml(scene.title, flowState.dmnTables || []),
                      'application/xml;charset=utf-8'
                    );
                    showToast('Downloaded DMN 1.3 XML');
                  }}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>DMN 1.3 Decision Tables (.dmn)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  data-testid="flow-export-asl-btn"
                  onClick={() => {
                    triggerDownload(
                      `${slug}.asl.json`,
                      exportFlowToStepFunctionsAsl(scene.title, flowState),
                      'application/json;charset=utf-8'
                    );
                    showToast('Downloaded AWS Step Functions ASL');
                  }}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>AWS Step Functions ASL (.asl.json)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerDownload(`${slug}-raci.csv`, exportRaciCsv(flowState), 'text/csv;charset=utf-8');
                    showToast('Downloaded RACI Matrix CSV');
                  }}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>RACI Matrix (.csv)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerDownload(
                      `${slug}-compliance.csv`,
                      exportComplianceAuditCsv(flowState),
                      'text/csv;charset=utf-8'
                    );
                    showToast('Downloaded Compliance Audit CSV');
                  }}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>Risk &amp; Compliance Audit (.csv)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSopMarkdown}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>SOP Runbook (.md)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerDownload(
                      `${slug}-sop.html`,
                      exportSopToPrintHtml(scene.title, flowState),
                      'text/html;charset=utf-8'
                    );
                    showToast('Downloaded Print-Ready SOP HTML');
                  }}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>Print-Ready SOP Handout (.html)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerDownload(
                      `${slug}.flow.json`,
                      JSON.stringify({ title: scene.title, flow: flowState }, null, 2),
                      'application/json;charset=utf-8'
                    );
                    showToast('Downloaded Flow JSON');
                  }}
                  className="calque-btn-secondary w-full !h-9 !px-3.5 justify-between"
                >
                  <span>Flow JSON Backup</span>
                  <IconDownload size={14} />
                </button>
              </div>
            ) : (
              <div className="p-5 space-y-4 text-[13px]">
                <p className="text-[12px] text-[var(--velum-ink-secondary)] leading-relaxed">
                  Import standard <strong>BPMN 2.0 XML (.bpmn)</strong> from Camunda, Signavio, or Bizagi, <strong>Draw.io (.drawio / .xml)</strong> swimlane diagrams, or Calque <strong>.flow.json</strong> backups.
                </p>
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".bpmn,.xml,.drawio,.json"
                  onChange={handleImportProcessFile}
                  className="hidden"
                />
                <button
                  type="button"
                  data-testid="flow-import-file-btn"
                  onClick={() => importFileRef.current?.click()}
                  className="calque-btn-primary w-full !h-9 justify-center"
                >
                  Choose .bpmn / .drawio / .json File
                </button>
                <button
                  type="button"
                  data-testid="flow-import-sample-bpmn-btn"
                  onClick={() => {
                    const xml = exportFlowToBpmnXml(scene.title, flowState);
                    const res = importBpmnXmlToFlowState(xml);
                    commitFlowState(
                      {
                        ...res.state,
                        dmnTables:
                          flowState.dmnTables && flowState.dmnTables.length > 0
                            ? flowState.dmnTables
                            : res.state.dmnTables,
                        systemGlossary: flowState.systemGlossary || res.state.systemGlossary,
                      },
                      res.title
                    );
                    setExportModalOpen(false);
                    showToast(`Parsed BPMN 2.0 XML (${res.state.nodes.length} steps)`);
                  }}
                  className="calque-btn-secondary w-full !h-9 justify-center"
                >
                  Test Round-Trip BPMN 2.0 XML Import
                </button>
              </div>
            )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
