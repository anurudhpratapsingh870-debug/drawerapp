import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  BPMN_NODE_PALETTE,
  BpmnNodeType,
  FlowEdge,
  FlowHeatmapMode,
  FlowNode,
  FlowOptimizationSuggestion,
  FlowState,
  FlowStudioMode,
  GeminiBpmnPayload,
  LANE_COLORS,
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
import { FlowSwimlaneCanvas } from './FlowSwimlaneCanvas';
import { FlowRightPanel } from './FlowRightPanel';
import { FlowSopView } from './FlowSopView';
import { FlowDmnView } from './FlowDmnView';
import { FlowRaciComplianceView } from './FlowRaciComplianceView';
import { FlowGovernanceDrawer } from './FlowGovernanceDrawer';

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
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => hydrateFlowState(scene).nodes[0]?.id || null
  );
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
  const [leftRailOpen, setLeftRailOpen] = useState(true);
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
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [ioTab, setIoTab] = useState<'export' | 'import'>('export');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sceneIdRef = useRef(scene.id);
  const boardMenuRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const aiPhotoRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      const hydrated = hydrateFlowState(scene);
      setFlowState(hydrated);
      setTitleDraft(scene.title);
      setSelectedNodeId(hydrated.nodes[0]?.id || null);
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
        else if (connectingSourceId) setConnectingSourceId(null);
        else if (boardMenuOpen) setBoardMenuOpen(false);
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
    aiModalOpen,
    boardMenuOpen,
    commitFlowState,
    connectingSourceId,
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

  const handleGeminiOptimize = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/ai/studio-assist', {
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
      const resp = await fetch('/api/ai/studio-assist', {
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

  const saveLabel =
    cloudSyncStatus === 'saving' || localSaveStatus === 'saving'
      ? 'Saving…'
      : cloudSyncStatus === 'synced'
      ? 'Synced'
      : localSaveStatus === 'saved'
      ? 'Saved locally'
      : 'Ready';

  const activeHeatmap = flowState.heatmapMode || 'off';
  const approvalStage = flowState.approvalState?.stage || 'draft';

  return (
    <div
      data-testid="flow-studio-app"
      className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* DEDICATED CALQUE FLOW STUDIO TOP NAVBAR (48px Unified Chrome) */}
      <header className="calque-header sm:px-4">
        {/* Left: Workspace Back, Flow Board Switcher & Editable Title */}
        <div className="flex items-center gap-1.5 min-w-0 shrink">
          <button
            type="button"
            onClick={onBackToWorkspace}
            data-testid="flow-back-workspace"
            aria-label="Back to Workspace"
            className="calque-btn-secondary !px-2.5 shrink-0"
          >
            <IconArrowLeft size={14} />
            <span className="hidden 2xl:inline">Workspace</span>
          </button>

          <div className="relative flex items-center gap-1 min-w-0" ref={boardMenuRef}>
            <button
              type="button"
              onClick={() => setBoardMenuOpen((v) => !v)}
              aria-expanded={boardMenuOpen}
              aria-label="Switch Calque Flow process"
              className="flex items-center gap-1.5 h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <VelumStudioEmblem
                app="flow"
                size={20}
                tileMode={appTheme === 'dark' ? 'dark' : 'light'}
              />
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold hidden sm:inline">
                Flow
              </span>
              <IconChevronDown size={12} className="opacity-60" />
            </button>

            {boardMenuOpen && (
              <div
                role="menu"
                className="calque-inspector absolute left-0 top-10 w-64 p-1.5 z-50"
              >
                <div className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Flow Processes ({flowBoards.length})
                </div>
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {flowBoards.map((board) => (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        if (board.id !== scene.id) onSwitchScene(board.id);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        board.id === scene.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                          : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <span className="truncate">{board.title}</span>
                      {board.id === scene.id && <IconCheck size={13} />}
                    </button>
                  ))}
                </div>
                <div className="my-1 border-t border-[var(--velum-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setBoardMenuOpen(false);
                    onCreateFlowBoard();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] font-medium hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer"
                >
                  <IconPlus size={14} />
                  <span>New Process Flow</span>
                </button>
                {onPromoteBoard && (
                  <>
                    <div className="my-1 border-t border-[var(--velum-border)]" />
                    <div className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Promote To…
                    </div>
                    <button
                      type="button"
                      data-testid="studio-promote-flow-to-schema"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('flow-to-schema');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
                    >
                      <span>Graduate to Schema</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </button>
                    <button
                      type="button"
                      data-testid="studio-promote-flow-to-atlas-sre"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('flow-to-atlas-sre');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
                    >
                      <span>Seed Atlas SRE Services</span>
                      <IconArrowRight size={12} className="opacity-60" />
                    </button>
                    <button
                      type="button"
                      data-testid="studio-promote-board-to-deck"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-deck');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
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
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Calque Flow Overview
                </button>
              </div>
            )}

            <input
              type="text"
              aria-label="Process title"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleCommitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
              }}
              className="hidden sm:block w-28 xl:w-36 2xl:w-56 min-w-0 bg-transparent px-2 h-8 rounded-[8px] text-[13px] font-semibold truncate border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface-muted)] focus:outline-none"
            />
          </div>
        </div>

        {/* Center: 6-Mode Switcher (Model · Lint · Simulate · DMN · RACI · SOP) */}
        <nav
          aria-label="Calque Flow Modes"
          className="hidden lg:inline-flex calque-segment-track"
        >
          {MODE_TABS.map((tab) => {
            const active = flowState.mode === tab.id;
            const showLintBadge = tab.id === 'lint' && lint.issues.length > 0;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`flow-mode-tab-${tab.id}`}
                data-active={active ? 'true' : 'false'}
                aria-pressed={active}
                onClick={() => handleSetMode(tab.id)}
                className="calque-segment-btn"
              >
                <span>{tab.label}</span>
                {showLintBadge ? (
                  <span className="font-mono text-[10px] font-bold text-[#dc2626] tabular-nums">
                    {lint.issues.length}
                  </span>
                ) : (
                  <span className="font-mono text-[9.5px] opacity-50">{tab.shortcut}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Approvals, AI Flow, Import/Export, Simulate (Primary CTA), More Menu (Undo/Redo/Heatmap/Stress), Theme */}
        <div className="flex items-center gap-1.5 shrink-0 relative">
          <span className="hidden 2xl:inline font-mono text-[10.5px] text-[var(--velum-ink-muted)] whitespace-nowrap">
            {saveLabel}
          </span>

          <button
            type="button"
            data-testid="flow-governance-toggle"
            onClick={() => setGovernanceOpen((v) => !v)}
            aria-pressed={governanceOpen}
            className={`hidden sm:inline-flex calque-btn-secondary ${
              governanceOpen
                ? '!border-[var(--velum-accent)] !bg-[var(--velum-accent-soft)] !text-[var(--velum-accent-ink)]'
                : ''
            }`}
          >
            <span className="hidden md:inline">Approvals</span>
            <span className="md:hidden">Gov</span>
            {approvalStage === 'published' && (
              <span className="font-mono text-[10px] opacity-65 uppercase">PUB</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setAiError(null);
              setAiModalOpen(true);
            }}
            data-testid="flow-ai-open-btn"
            className="calque-btn-secondary !bg-[var(--velum-surface-muted)]/70"
          >
            <IconSpark size={13} className="text-[var(--velum-accent)]" />
            <span className="hidden md:inline">AI Flow</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIoTab('export');
              setExportModalOpen(true);
            }}
            data-testid="flow-export-open-btn"
            aria-label="Import or Export BPMN, DMN, RACI, SOP"
            className="calque-btn-secondary"
          >
            <IconDownload size={13} />
            <span className="hidden 2xl:inline">Import / Export</span>
          </button>

          <button
            type="button"
            onClick={handleRunSimulation}
            data-testid="flow-run-sim-btn"
            className="calque-btn-primary"
          >
            <IconPlay size={13} />
            <span className="hidden sm:inline">Simulate</span>
          </button>

          <div className="relative">
            <button
              type="button"
              data-testid="flow-more-menu-btn"
              aria-expanded={moreMenuOpen}
              onClick={() => setMoreMenuOpen((v) => !v)}
              className={`calque-btn-secondary !px-2 ${
                activeHeatmap !== 'off'
                  ? '!border-[var(--velum-accent)] !bg-[var(--velum-accent-soft)] !text-[var(--velum-accent-ink)]'
                  : ''
              }`}
            >
              <span>{activeHeatmap !== 'off' ? `Heat: ${activeHeatmap.toUpperCase()}` : 'More'}</span>
              <IconChevronDown size={11} className="opacity-60" />
            </button>
            {moreMenuOpen && (
              <div
                role="menu"
                data-testid="flow-more-menu"
                className="calque-inspector absolute right-0 top-10 w-60 p-1.5 z-50 text-[12px] space-y-0.5"
              >
                <div className="flex items-center gap-1 px-1 pb-1 border-b border-[var(--velum-border)]">
                  <button
                    type="button"
                    data-testid="flow-undo-btn"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleUndo();
                    }}
                    disabled={undoStack.length === 0}
                    className="flex-1 h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconUndo size={13} />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-redo-btn"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleRedo();
                    }}
                    disabled={redoStack.length === 0}
                    className="flex-1 h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <IconRedo size={13} />
                    <span>Redo</span>
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="flow-heatmap-toggle"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    handleCycleHeatmap();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
                >
                  <span>Cycle Heatmap Overlay</span>
                  <span className="font-mono text-[10px] opacity-65 uppercase">{activeHeatmap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setLeftRailOpen((v) => !v);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  {leftRailOpen ? 'Hide BPMN Palette Rail' : 'Show BPMN Palette Rail'}
                </button>
                <button
                  type="button"
                  data-testid="flow-stress-test-btn"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    const stressed = injectFlowDemoStressTest(flowState);
                    commitFlowState(stressed);
                    showToast('Injected SLA bottleneck & imbalanced gateway for simulation');
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Simulate Bottleneck &amp; Lint Errors
                </button>
              </div>
            )}
          </div>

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

      {/* MOBILE / TABLET MODE SWITCHER STRIP (< lg) */}
      <div className="lg:hidden shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] px-3 py-1.5 flex items-center justify-between gap-3 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          {MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSetMode(tab.id)}
              aria-pressed={flowState.mode === tab.id}
              className={`h-7 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap cursor-pointer ${
                flowState.mode === tab.id
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'opacity-75'
              }`}
            >
              {tab.shortLabel}
            </button>
          ))}
        </div>
        <span className="hidden sm:inline font-mono text-[10.5px] opacity-65 whitespace-nowrap tabular-nums shrink-0">
          P90 {monteCarlo.p90Minutes}m · {lint.healthScore}/100
        </span>
      </div>

      {/* MAIN BODY */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative z-10">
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
            <aside className="hidden md:flex w-[228px] shrink-0 border-r border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex-col overflow-hidden">
              <div className="p-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                    Actor Lanes ({flowState.lanes.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="flow-add-lane-btn"
                      onClick={handleAddLane}
                      className="text-[11px] font-medium underline cursor-pointer"
                    >
                      + Lane
                    </button>
                    <button
                      type="button"
                      data-testid="flow-collapse-rail-btn"
                      onClick={() => setLeftRailOpen(false)}
                      title="Collapse palette rail"
                      className="text-[11px] font-mono opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      Hide
                    </button>
                  </div>
                </div>
                <div className="space-y-1 max-h-56 overflow-y-auto">
                  {flowState.lanes.map((lane) => (
                    <button
                      key={lane.id}
                      type="button"
                      onClick={() => setActiveLaneId(lane.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] flex items-center gap-2 cursor-pointer ${
                        activeLaneId === lane.id
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                          : 'hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/20"
                        style={{ backgroundColor: lane.color }}
                      />
                      <span className="truncate">{lane.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                  BPMN 2.0 Palette ({BPMN_NODE_PALETTE.length})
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
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] bg-[#f7f7f5]/60 dark:bg-[#1b1b1f]/70 text-[12px] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="font-medium truncate">{item.name}</span>
                      <span className="font-mono text-[9.5px] opacity-60 shrink-0">
                        {item.shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
            ) : (
              <div className="hidden md:flex flex-col items-center py-2.5 w-11 shrink-0 border-r border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416]">
                <button
                  type="button"
                  data-testid="flow-expand-rail-btn"
                  onClick={() => setLeftRailOpen(true)}
                  title="Expand BPMN Palette Rail"
                  aria-label="Expand BPMN Palette Rail"
                  className="w-8 h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] flex items-center justify-center hover:border-[#000000] dark:hover:border-[#ffffff] cursor-pointer"
                >
                  <IconPlus size={13} />
                </button>
              </div>
            )}

            {/* CENTER BPMN SWIMLANE CANVAS + FLOATING BPMN DOCK */}
            <div className="relative flex-1 min-w-0 h-full overflow-hidden flex flex-col">
              <FlowSwimlaneCanvas
                state={flowState}
                lint={lint}
                simulation={simulation}
                monteCarlo={monteCarlo}
                activeSimStepIdx={activeSimStepIdx}
                selectedNodeId={selectedNodeId}
                connectingSourceId={connectingSourceId}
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
                onCompleteConnect={handleCompleteConnect}
                onCancelConnect={() => setConnectingSourceId(null)}
                onDrillSubProcess={(targetId) => onSwitchScene(targetId)}
              />

              {/* FIGMA-STYLE FLOATING BPMN QUICK DOCK */}
              {flowState.mode === 'model' && (
                <div
                  data-testid="flow-floating-dock"
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 p-1 rounded-[10px] bg-[var(--velum-surface)]/90 backdrop-blur-md border border-[var(--velum-border)] shadow-lg pointer-events-auto select-none"
                >
                  <button
                    type="button"
                    data-testid="flow-dock-start-btn"
                    title="Add Start Event"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'start')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink)] transition-colors"
                  >
                    <span className="w-3 h-3 rounded-full border-2 border-emerald-500 shrink-0" />
                    <span>Start</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-task-btn"
                    title="Add User Task"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'user_task')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink)] transition-colors"
                  >
                    <span className="w-3.5 h-2.5 rounded-[2px] border border-[var(--velum-ink)] shrink-0" />
                    <span>Task</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-service-btn"
                    title="Add Service Task"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'service_task')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink)] transition-colors"
                  >
                    <span className="w-3.5 h-2.5 rounded-[2px] border border-blue-500 bg-blue-500/10 shrink-0" />
                    <span>Service</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-gateway-btn"
                    title="Add XOR Gateway"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'xor_gateway')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink)] transition-colors"
                  >
                    <span className="w-2.5 h-2.5 rotate-45 border border-amber-500 shrink-0" />
                    <span>Gateway</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-end-btn"
                    title="Add End Event"
                    onClick={() => handleAddNodeInLane(activeLaneId || flowState.lanes[0]?.id, 'end')}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink)] transition-colors"
                  >
                    <span className="w-3 h-3 rounded-full border-[2px] border-red-500 shrink-0" />
                    <span>End</span>
                  </button>
                  <div className="w-[1px] h-4 bg-[var(--velum-border)] mx-0.5" />
                  <button
                    type="button"
                    data-testid="flow-dock-arrange-btn"
                    title="Auto-Arrange Diagram"
                    onClick={handleAutoArrangeFlow}
                    className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                  >
                    Arrange
                  </button>
                  <button
                    type="button"
                    data-testid="flow-dock-toggle-rail-btn"
                    title={leftRailOpen ? 'Collapse Left Palette Rail' : 'Expand Left Palette Rail'}
                    onClick={() => setLeftRailOpen((v) => !v)}
                    className={`h-7 px-2 rounded-[6px] text-[11px] font-medium cursor-pointer transition-colors ${
                      leftRailOpen
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {leftRailOpen ? 'Rail ✕' : 'Palette ☰'}
                  </button>
                </div>
              )}
            </div>

            {/* RIGHT CONTEXT PANEL (Desktop) */}
            <div className="hidden lg:flex">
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
                onShowToast={showToast}
              />
            </div>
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
            className="fixed bottom-11 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium shadow-lg whitespace-nowrap flex items-center gap-3"
          >
            <span>{toastMsg}</span>
            {preAutoFixSnapshot && toastMsg.startsWith('Resolved ') && (
              <button
                type="button"
                data-testid="flow-toast-undo-autofix"
                onClick={handleUndoAutoFix}
                className="underline font-mono text-[11px] font-bold cursor-pointer"
              >
                Undo Auto-Fix
              </button>
            )}
          </div>
        )}
      </main>

      {/* BOTTOM PROCESS COMPLEXITY & TELEMETRY STATUS BAR */}
      <footer
        data-testid="flow-complexity-bar"
        className="h-8 shrink-0 border-t border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] px-4 flex items-center justify-between gap-4 font-mono text-[10.5px] tabular-nums overflow-x-auto"
      >
        <div className="flex items-center gap-4 whitespace-nowrap">
          <span>
            Cyclomatic: <strong>{complexity.cyclomaticComplexity}</strong>
          </span>
          <span>
            Hand-offs: <strong>{complexity.handoffCount}</strong>
          </span>
          <span>
            Steps: <strong>{complexity.stepCount}</strong> · Flows:{' '}
            <strong>{complexity.edgeCount}</strong> · Lanes:{' '}
            <strong>{complexity.laneCount}</strong>
          </span>
          <span className="hidden sm:inline">
            Automated: <strong>{complexity.automatedPct}%</strong>
          </span>
        </div>
        <div className="flex items-center gap-4 whitespace-nowrap">
          <span
            className={
              lint.healthScore === 100
                ? 'text-[#166534] dark:text-[#86efac]'
                : 'text-[#b45309] dark:text-[#fcd34d]'
            }
          >
            Health: <strong>{lint.healthScore}/100</strong>
          </span>
          <span>
            P90: <strong>{monteCarlo.p90Minutes}m</strong>
          </span>
        </div>
      </footer>

      {/* AI PROCESS GENERATOR & OPTIMIZER MODAL */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="flow-ai-title"
            data-testid="flow-ai-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconSpark size={16} />
                <h2 id="flow-ai-title" className="text-[15px] font-semibold">
                  AI Process Architect &amp; Optimizer
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                aria-label="Close AI Optimizer"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>

            <div className="px-5 pt-3 flex gap-1 border-b border-[#e6e6e6] dark:border-[#2a2a2e] pb-3">
              <button
                type="button"
                data-testid="flow-ai-tab-optimize"
                onClick={() => {
                  setAiError(null);
                  setAiTab('optimize');
                }}
                className={`flex-1 h-8 rounded-[8px] text-[12px] font-medium cursor-pointer ${
                  aiTab === 'optimize'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                }`}
              >
                Optimize Current Flow
              </button>
              <button
                type="button"
                data-testid="flow-ai-tab-generate"
                onClick={() => {
                  setAiError(null);
                  setAiTab('generate');
                }}
                className={`flex-1 h-8 rounded-[8px] text-[12px] font-medium cursor-pointer ${
                  aiTab === 'generate'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                }`}
              >
                Text / Photo → BPMN
              </button>
            </div>

            <div className="p-5 space-y-3 text-[13px] max-h-[70vh] overflow-y-auto">
              {aiError && (
                <div className="rounded-[8px] border border-[#dc2626]/40 bg-[#f3c9b6]/35 dark:bg-[#7f1d1d]/25 px-3 py-2 text-[12px] text-[#991b1b] dark:text-[#fca5a5]">
                  {aiError}
                </div>
              )}

              {aiTab === 'optimize' ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] uppercase opacity-65">
                      Bottleneck &amp; Automation Analysis
                    </span>
                    <button
                      type="button"
                      onClick={handleGeminiOptimize}
                      disabled={aiLoading}
                      className="h-7 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      {aiLoading ? 'Analyzing…' : 'Deep AI Scan'}
                    </button>
                  </div>

                  {(geminiOptimizations || localOptimizations).length === 0 ? (
                    <p className="opacity-70">
                      No major manual bottlenecks detected—your process is already lean!
                    </p>
                  ) : (
                    (geminiOptimizations || localOptimizations).map((opt) => (
                      <div
                        key={opt.id}
                        className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold">{opt.title}</div>
                          <div className="font-mono text-[11px] text-[#166534] dark:text-[#86efac] mt-0.5">
                            {opt.impactLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`flow-opt-apply-${opt.id}`}
                          onClick={() => handleApplyOptimization(opt)}
                          className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold shrink-0 cursor-pointer"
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
                    <span className="font-mono text-[10.5px] uppercase opacity-65">
                      Process Prompt, SOP Text, or Step List
                    </span>
                    <textarea
                      rows={3}
                      data-testid="flow-ai-prompt-input"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="e.g. Vendor security intake with Legal, Security AppSec review, XOR risk routing, and automated NetSuite PO trigger..."
                      className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-3 py-2 text-[12.5px]"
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
                      className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium cursor-pointer"
                    >
                      {aiImageDataUrl ? 'Whiteboard Photo Attached ✓' : '+ Upload Whiteboard Photo'}
                    </button>
                    {aiImageDataUrl && (
                      <button
                        type="button"
                        onClick={() => setAiImageDataUrl(null)}
                        className="text-[11.5px] text-[#dc2626] underline cursor-pointer"
                      >
                        Clear Photo
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="w-full h-9 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? 'Synthesizing BPMN Graph…' : 'Generate Multi-Lane BPMN Flow'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IMPORT / EXPORT MODAL */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="flow-export-title"
            data-testid="flow-export-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <h2 id="flow-export-title" className="text-[15px] font-semibold">
                Import &amp; Export Process Standards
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

            <div className="px-5 pt-3 flex gap-1 border-b border-[#e6e6e6] dark:border-[#2a2a2e] pb-3">
              <button
                type="button"
                onClick={() => setIoTab('export')}
                className={`flex-1 h-8 rounded-[8px] text-[12px] font-medium cursor-pointer ${
                  ioTab === 'export'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                }`}
              >
                Export Bundle
              </button>
              <button
                type="button"
                data-testid="flow-io-tab-import"
                onClick={() => setIoTab('import')}
                className={`flex-1 h-8 rounded-[8px] text-[12px] font-medium cursor-pointer ${
                  ioTab === 'import'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                }`}
              >
                Import .bpmn / Draw.io
              </button>
            </div>

            {ioTab === 'export' ? (
              <div className="p-5 space-y-2.5 text-[13px] max-h-[70vh] overflow-y-auto">
                <button
                  type="button"
                  onClick={handleDownloadBpmnXml}
                  data-testid="flow-export-bpmn-btn"
                  className="w-full h-10 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold flex items-center justify-between cursor-pointer"
                >
                  <span>BPMN 2.0 XML (.bpmn)</span>
                  <IconDownload size={14} />
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    data-testid="flow-export-svg-btn"
                    className="h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer text-[12px]"
                  >
                    <span>Vector SVG (.svg)</span>
                    <IconDownload size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    data-testid="flow-export-png-btn"
                    className="h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer text-[12px]"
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
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>DMN 1.3 Decision Tables (.dmn)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerDownload(`${slug}-raci.csv`, exportRaciCsv(flowState), 'text/csv;charset=utf-8');
                    showToast('Downloaded RACI Matrix CSV');
                  }}
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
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
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>Risk &amp; Compliance Audit (.csv)</span>
                  <IconDownload size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSopMarkdown}
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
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
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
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
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] font-medium flex items-center justify-between cursor-pointer"
                >
                  <span>Flow JSON Backup</span>
                  <IconDownload size={14} />
                </button>
              </div>
            ) : (
              <div className="p-5 space-y-4 text-[13px]">
                <p className="text-[12px] opacity-75 leading-relaxed">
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
                  className="w-full h-10 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold cursor-pointer"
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
                  className="w-full h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium cursor-pointer"
                >
                  Test Round-Trip BPMN 2.0 XML Import
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
