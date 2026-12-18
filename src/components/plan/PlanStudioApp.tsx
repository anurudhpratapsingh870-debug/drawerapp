import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inbox, Layers, Sparkles } from 'lucide-react';
import { LocalSaveStatus, SceneDocument } from '../../types/excalidraw';
import {
  PLAN_PRIORITY_LABELS,
  PLAN_STATUS_LABELS,
  PLAN_STATUS_ORDER,
  PlanAutomationRule,
  PlanHealthUpdate,
  PlanItem,
  PlanItemTemplateKind,
  PlanPriority,
  PlanRelease,
  PlanSavedView,
  PlanState,
  PlanStatus,
  PlanSwimlaneGroup,
  PlanViewMode,
  analyzePlanDependencies,
  applyPlanAutomationRules,
  autoResolveConflicts,
  cascadeShiftDownstream,
  computePlanMetrics,
  computeTotalCustomerArr,
  createItemFromTemplate,
  evaluateItemSla,
  exportPlanToCsv,
  exportPlanToMarkdownDigest,
  formatWeekLabel,
  generateInitiativePlanItems,
  getNextPlanKey,
  hydratePlanState,
  parsePlanCsvToItems,
  rolloverActiveSprint,
  syncPlanToPreviewElements,
} from '../../utils/planEngine';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { CrossAppBridgeId } from '../../utils/crossAppBridgeEngine';
import { injectPlanDemoStressTest } from '../../utils/aiSuiteCompiler';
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
  IconSearch,
  IconSpark,
  IconSun,
  IconUpload,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import {
  PlanDependencyGridView,
  PlanKanbanView,
  PlanRoadmapView,
  PlanTableView,
} from './PlanViews';
import { PlanItemInspector } from './PlanItemInspector';
import { PlanPrioritizeView } from './PlanPrioritizeView';
import { PlanInsightsView } from './PlanInsightsView';
import { PlanOpsHubModal, PlanTriageDrawer } from './PlanOpsDrawers';

export interface PlanStudioAppProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onUpdateScene: (updated: SceneDocument) => void;
  onSwitchScene: (sceneId: string) => void;
  onCreatePlanBoard: () => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  onPromoteBoard?: (bridgeId: CrossAppBridgeId) => void;
}

const VIEW_TABS: { id: PlanViewMode; label: string; shortLabel: string; shortcut: string }[] = [
  { id: 'roadmap', label: 'Roadmap', shortLabel: 'Roadmap', shortcut: '1' },
  { id: 'kanban', label: 'Kanban', shortLabel: 'Kanban', shortcut: '2' },
  { id: 'dependencies', label: 'Deps', shortLabel: 'Deps', shortcut: '3' },
  { id: 'table', label: 'Table', shortLabel: 'Table', shortcut: '4' },
  { id: 'prioritize', label: 'Prioritize', shortLabel: 'Prioritize', shortcut: '5' },
  { id: 'insights', label: 'Insights', shortLabel: 'Insights', shortcut: '6' },
];

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PlanStudioApp({
  scene,
  allScenes,
  onUpdateScene,
  onSwitchScene,
  onCreatePlanBoard,
  onBackToWorkspace,
  onBackToMarketing,
  appTheme,
  onToggleTheme,
  localSaveStatus,
  cloudSyncStatus,
  onPromoteBoard,
}: PlanStudioAppProps) {
  const [planState, setPlanState] = useState<PlanState>(() => hydratePlanState(scene));
  const [titleDraft, setTitleDraft] = useState(scene.title);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [squadFilter, setSquadFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<PlanPriority | 'all'>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [filterDisplayMode, setFilterDisplayMode] = useState<'dim' | 'hide'>('dim');
  const [activeSavedViewId, setActiveSavedViewId] = useState<string>('sv_all');
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [moreOpsOpen, setMoreOpsOpen] = useState(false);

  // Drawers & Modals
  const [triageOpen, setTriageOpen] = useState(false);
  const [opsHubOpen, setOpsHubOpen] = useState(false);
  const [opsHubTab, setOpsHubTab] = useState<'updates' | 'releases' | 'rules'>('updates');

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiGoalInput, setAiGoalInput] = useState('');
  const [aiStartWeek, setAiStartWeek] = useState<number>(2);
  const [aiPreviewItems, setAiPreviewItems] = useState<PlanItem[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSourceLabel, setAiSourceLabel] = useState<string | null>(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [stakeholderSafeExport, setStakeholderSafeExport] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [digestCopied, setDigestCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [multiSelectedIds, setMultiSelectedIds] = useState<Set<string>>(() => new Set());
  const undoActionRef = useRef<(() => void) | null>(null);

  const sceneIdRef = useRef(scene.id);
  const boardMenuRef = useRef<HTMLDivElement | null>(null);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Re-hydrate when switching between Plan boards
  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      setPlanState(hydratePlanState(scene));
      setTitleDraft(scene.title);
      setSelectedItemId(null);
      setMultiSelectedIds(new Set());
      setBoardMenuOpen(false);
      setTemplateMenuOpen(false);
    } else if (scene.title !== titleDraft) {
      setTitleDraft(scene.title);
    }
  }, [scene, titleDraft]);

  useEffect(() => {
    document.title = `Calque Plan — ${scene.title}`;
  }, [scene.title]);

  // Close menus on outside click
  useEffect(() => {
    if (!boardMenuOpen && !templateMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (boardMenuOpen && boardMenuRef.current && !boardMenuRef.current.contains(e.target as Node)) {
        setBoardMenuOpen(false);
      }
      if (templateMenuOpen && templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setTemplateMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [boardMenuOpen, templateMenuOpen]);

  const showToast = useCallback((msg: string, undoAction?: () => void) => {
    setToastMessage(msg);
    undoActionRef.current = undoAction || null;
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      undoActionRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const commitPlanState = useCallback(
    (nextState: PlanState, overrideTitle?: string) => {
      const nextTitle = overrideTitle !== undefined ? overrideTitle : scene.title;
      setPlanState(nextState);
      const previewElements = syncPlanToPreviewElements(nextTitle, nextState);
      onUpdateScene({
        ...scene,
        title: nextTitle,
        updatedAt: 'Just now',
        elements: previewElements,
        studioData: {
          ...(scene.studioData || {}),
          plan: nextState,
        },
      });
    },
    [onUpdateScene, scene]
  );

  const analysis = useMemo(() => analyzePlanDependencies(planState.items), [planState.items]);
  const metrics = useMemo(
    () => computePlanMetrics(planState.items, planState.wipLimits),
    [planState.items, planState.wipLimits]
  );

  const hasBreachedTriageSla = useMemo(
    () =>
      planState.items.some(
        (i) => i.status === 'triage' && evaluateItemSla(i, planState.slaPolicy).status === 'breached'
      ),
    [planState.items, planState.slaPolicy]
  );

  const activeSavedView = useMemo(
    () => (planState.savedViews || []).find((v) => v.id === activeSavedViewId) || null,
    [activeSavedViewId, planState.savedViews]
  );

  const ownerOptions = useMemo(
    () =>
      Array.from(
        new Set(planState.items.map((i) => i.owner).filter((o) => Boolean(o && o.trim())))
      ).sort((a, b) => a.localeCompare(b)),
    [planState.items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return planState.items.filter((item) => {
      if (squadFilter !== 'all' && item.squadId !== squadFilter) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      if (ownerFilter !== 'all' && item.owner !== ownerFilter) return false;
      if (activeSavedView?.onlyConflicts && !analysis.conflictItemIds.has(item.id)) return false;
      if (activeSavedView?.minArrUsd && computeTotalCustomerArr(item) < activeSavedView.minArrUsd) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.owner.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [activeSavedView, analysis.conflictItemIds, ownerFilter, planState.items, priorityFilter, searchQuery, squadFilter]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      squadFilter !== 'all' ||
      priorityFilter !== 'all' ||
      ownerFilter !== 'all' ||
      (activeSavedViewId && activeSavedViewId !== 'sv_all')
  );

  const matchedItemIds = useMemo(
    () => new Set(filteredItems.map((i) => i.id)),
    [filteredItems]
  );

  const activeFilterSummary = useMemo(() => {
    if (!hasActiveFilters) return null;
    const parts: string[] = [];
    if (squadFilter !== 'all') {
      const sq = planState.squads.find((s) => s.id === squadFilter);
      if (sq) parts.push(sq.name);
    }
    if (priorityFilter !== 'all') parts.push(priorityFilter.toUpperCase());
    if (ownerFilter !== 'all') parts.push(ownerFilter);
    if (searchQuery.trim()) parts.push(`"${searchQuery.trim()}"`);
    if (activeSavedView && activeSavedView.id !== 'sv_all') parts.push(activeSavedView.name);
    return parts.join(' · ') || 'Filtered';
  }, [activeSavedView, hasActiveFilters, ownerFilter, planState.squads, priorityFilter, searchQuery, squadFilter]);

  const filteredMetrics = useMemo(
    () => computePlanMetrics(hasActiveFilters ? filteredItems : planState.items, planState.wipLimits),
    [filteredItems, hasActiveFilters, planState.items, planState.wipLimits]
  );

  const cascadePreview = useMemo(() => {
    if (analysis.conflictEdges.length === 0) return null;
    return cascadeShiftDownstream(planState.items);
  }, [analysis.conflictEdges.length, planState.items]);

  const activeBoardItems = planState.items;

  const selectedItem = useMemo(
    () => planState.items.find((item) => item.id === selectedItemId) || null,
    [planState.items, selectedItemId]
  );

  const planBoards = useMemo(
    () => allScenes.filter((s) => !s.isTrashed && resolveSceneSubApp(s) === 'plan'),
    [allScenes]
  );

  const handleSetView = useCallback(
    (view: PlanViewMode) => {
      if (view === planState.viewMode) return;
      commitPlanState({ ...planState, viewMode: view });
    },
    [commitPlanState, planState]
  );

  const handleToggleCriticalPath = useCallback(() => {
    commitPlanState({
      ...planState,
      showCriticalPath: !planState.showCriticalPath,
    });
  }, [commitPlanState, planState]);

  const handleUpdateItem = useCallback(
    (id: string, patch: Partial<PlanItem>) => {
      const previousState = planState;
      let triggeredNote = '';
      const nextItems = planState.items.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        const auto = applyPlanAutomationRules(merged, planState.rules);
        if (auto.triggeredRuleNames.length > 0) {
          triggeredNote = auto.triggeredRuleNames[0];
        }
        return auto.item;
      });
      const maxEnd = nextItems.reduce(
        (max, it) => Math.max(max, it.startWeek + it.durationWeeks + 1),
        planState.totalWeeks
      );
      commitPlanState({
        ...planState,
        totalWeeks: Math.max(planState.totalWeeks, maxEnd),
        items: nextItems,
      });
      const targetItem = planState.items.find((i) => i.id === id);
      if (patch.status) {
        showToast(
          `${targetItem?.key || 'Item'} → ${PLAN_STATUS_LABELS[patch.status]}`,
          () => commitPlanState(previousState)
        );
      } else if (patch.priority) {
        showToast(
          `${targetItem?.key || 'Item'} → ${patch.priority.toUpperCase()}`,
          () => commitPlanState(previousState)
        );
      } else if (triggeredNote) {
        showToast(`Rule fired: ${triggeredNote}`, () => commitPlanState(previousState));
      }
    },
    [commitPlanState, planState, showToast]
  );

  const handleBulkUpdateItems = useCallback(
    (ids: string[], patch: Partial<PlanItem>) => {
      const previousState = planState;
      const idSet = new Set(ids);
      const nextItems = planState.items.map((item) =>
        idSet.has(item.id) ? applyPlanAutomationRules({ ...item, ...patch }, planState.rules).item : item
      );
      commitPlanState({ ...planState, items: nextItems });
      showToast(
        `Updated ${ids.length} item${ids.length === 1 ? '' : 's'}`,
        () => commitPlanState(previousState)
      );
    },
    [commitPlanState, planState, showToast]
  );

  const handleBulkDeleteItems = useCallback(
    (ids: string[]) => {
      const previousState = planState;
      const idSet = new Set(ids);
      const nextItems = planState.items
        .filter((it) => !idSet.has(it.id))
        .map((it) => ({
          ...it,
          dependencies: it.dependencies.filter((depId) => !idSet.has(depId)),
        }));
      if (selectedItemId && idSet.has(selectedItemId)) setSelectedItemId(null);
      commitPlanState({ ...planState, items: nextItems });
      showToast(
        `Removed ${ids.length} item${ids.length === 1 ? '' : 's'}`,
        () => commitPlanState(previousState)
      );
    },
    [commitPlanState, planState, selectedItemId, showToast]
  );

  const handleDeleteItem = useCallback(
    (id: string) => {
      const previousState = planState;
      const targetItem = planState.items.find((it) => it.id === id);
      const nextItems = planState.items
        .filter((it) => it.id !== id)
        .map((it) => ({
          ...it,
          dependencies: it.dependencies.filter((depId) => depId !== id),
        }));
      setSelectedItemId(null);
      commitPlanState({ ...planState, items: nextItems });
      showToast(
        `Work item ${targetItem?.key || ''} removed`,
        () => commitPlanState(previousState)
      );
    },
    [commitPlanState, planState, showToast]
  );

  const handleCreateItem = useCallback(
    (opts?: { squadId?: string; startWeek?: number; status?: PlanStatus; template?: PlanItemTemplateKind }) => {
      const template = opts?.template || 'task';
      const base = createItemFromTemplate(
        template,
        planState.squads,
        planState.items,
        opts?.status || 'planned'
      );
      const squadId =
        opts?.squadId ||
        (squadFilter !== 'all' ? squadFilter : base.squadId);
      const newItem: PlanItem = {
        ...base,
        squadId,
        startWeek: opts?.startWeek ?? base.startWeek,
      };
      commitPlanState({
        ...planState,
        items: [...planState.items, newItem],
      });
      if (newItem.status === 'triage') {
        setTriageOpen(true);
      } else {
        setSelectedItemId(newItem.id);
      }
      showToast(`Created ${newItem.key}`);
    },
    [commitPlanState, planState, showToast, squadFilter]
  );

  const handleClearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSquadFilter('all');
    setPriorityFilter('all');
    setOwnerFilter('all');
    setActiveSavedViewId('sv_all');
  }, []);

  // Power keyboard shortcuts: 1-6 views, C new item, T triage, U ops hub, J/K cursor, X select, P/S cycle, Escape closes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (multiSelectedIds.size > 0) {
          setMultiSelectedIds(new Set());
          return;
        }
        if (aiModalOpen) setAiModalOpen(false);
        else if (exportModalOpen) setExportModalOpen(false);
        else if (opsHubOpen) setOpsHubOpen(false);
        else if (triageOpen) setTriageOpen(false);
        else if (boardMenuOpen) setBoardMenuOpen(false);
        else if (templateMenuOpen) setTemplateMenuOpen(false);
        else if (selectedItemId) setSelectedItemId(null);
        return;
      }

      if (isEditingField || e.metaKey || e.ctrlKey || e.altKey) return;

      const viewByKey: Record<string, PlanViewMode> = {
        '1': 'roadmap',
        '2': 'kanban',
        '3': 'dependencies',
        '4': 'table',
        '5': 'prioritize',
        '6': 'insights',
      };
      const targetView = viewByKey[e.key];
      if (targetView && targetView !== planState.viewMode) {
        e.preventDefault();
        commitPlanState({ ...planState, viewMode: targetView });
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'j' || lower === 'k') {
        e.preventDefault();
        if (filteredItems.length === 0) return;
        const currentIdx = selectedItemId
          ? filteredItems.findIndex((it) => it.id === selectedItemId)
          : -1;
        let nextIdx = currentIdx;
        if (lower === 'j') {
          nextIdx = currentIdx < filteredItems.length - 1 ? currentIdx + 1 : 0;
        } else {
          nextIdx = currentIdx > 0 ? currentIdx - 1 : filteredItems.length - 1;
        }
        const nextItem = filteredItems[nextIdx];
        if (nextItem) {
          setSelectedItemId(nextItem.id);
        }
      } else if (lower === 'x') {
        e.preventDefault();
        const targetId = selectedItemId || (filteredItems[0] ? filteredItems[0].id : null);
        if (targetId) {
          setMultiSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(targetId)) next.delete(targetId);
            else next.add(targetId);
            return next;
          });
        }
      } else if (lower === 'c') {
        e.preventDefault();
        handleCreateItem();
      } else if (lower === 't') {
        e.preventDefault();
        setTriageOpen((v) => !v);
      } else if (lower === 'u') {
        e.preventDefault();
        setOpsHubTab('updates');
        setOpsHubOpen((v) => !v);
      } else if (lower === 'p') {
        e.preventDefault();
        const order: PlanPriority[] = ['p0', 'p1', 'p2', 'p3'];
        if (multiSelectedIds.size > 0) {
          const ids = Array.from(multiSelectedIds);
          const first = planState.items.find((it) => it.id === ids[0]);
          const nextP = order[((first ? order.indexOf(first.priority) : 0) + 1) % order.length];
          handleBulkUpdateItems(ids, { priority: nextP });
          showToast(`Set ${ids.length} items → ${nextP.toUpperCase()}`);
        } else if (selectedItem) {
          const nextP = order[(order.indexOf(selectedItem.priority) + 1) % order.length];
          handleUpdateItem(selectedItem.id, { priority: nextP });
          showToast(`${selectedItem.key} → ${nextP.toUpperCase()}`);
        }
      } else if (lower === 's') {
        e.preventDefault();
        if (multiSelectedIds.size > 0) {
          const ids = Array.from(multiSelectedIds);
          const first = planState.items.find((it) => it.id === ids[0]);
          const currentIdx = first ? PLAN_STATUS_ORDER.indexOf(first.status) : 0;
          const nextSt = PLAN_STATUS_ORDER[(currentIdx + 1) % PLAN_STATUS_ORDER.length];
          handleBulkUpdateItems(ids, { status: nextSt });
          showToast(`Set ${ids.length} items → ${PLAN_STATUS_LABELS[nextSt]}`);
        } else if (selectedItem) {
          const idx = PLAN_STATUS_ORDER.indexOf(selectedItem.status);
          const nextSt = PLAN_STATUS_ORDER[(idx + 1) % PLAN_STATUS_ORDER.length];
          handleUpdateItem(selectedItem.id, { status: nextSt });
          showToast(`${selectedItem.key} → ${PLAN_STATUS_LABELS[nextSt]}`);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    aiModalOpen,
    boardMenuOpen,
    commitPlanState,
    exportModalOpen,
    filteredItems,
    handleBulkUpdateItems,
    handleCreateItem,
    handleUpdateItem,
    multiSelectedIds,
    opsHubOpen,
    planState,
    selectedItem,
    selectedItemId,
    showToast,
    templateMenuOpen,
    triageOpen,
  ]);

  const handleUpdateWipLimit = useCallback(
    (status: PlanStatus, limit: number | null) => {
      commitPlanState({
        ...planState,
        wipLimits: {
          ...planState.wipLimits,
          [status]: limit,
        },
      });
    },
    [commitPlanState, planState]
  );

  const handleAutoResolveConflicts = useCallback(() => {
    const previousState = planState;
    const result = autoResolveConflicts(planState.items);
    if (result.shiftedCount === 0) {
      showToast('All dependencies are already aligned');
      return;
    }
    const maxEnd = result.items.reduce(
      (max, it) => Math.max(max, it.startWeek + it.durationWeeks + 1),
      planState.totalWeeks
    );
    commitPlanState({
      ...planState,
      totalWeeks: Math.max(planState.totalWeeks, maxEnd),
      items: result.items,
    });
    showToast(
      `Resolved ${result.shiftedCount} schedule conflict${result.shiftedCount === 1 ? '' : 's'}`,
      () => commitPlanState(previousState)
    );
  }, [commitPlanState, planState, showToast]);

  const handleCascadeShiftDownstream = useCallback(() => {
    const previousState = planState;
    const result = cascadeShiftDownstream(planState.items, selectedItemId || undefined);
    if (result.shiftedCount === 0) {
      showToast('Downstream dependencies already aligned');
      return;
    }
    const maxEnd = result.items.reduce(
      (max, it) => Math.max(max, it.startWeek + it.durationWeeks + 1),
      planState.totalWeeks
    );
    commitPlanState({
      ...planState,
      totalWeeks: Math.max(planState.totalWeeks, maxEnd),
      items: result.items,
    });
    showToast(
      `Cascade shifted ${result.shiftedCount} item${result.shiftedCount === 1 ? '' : 's'} (+${result.maxShiftWeeks}w)`,
      () => commitPlanState(previousState)
    );
  }, [commitPlanState, planState, selectedItemId, showToast]);

  const handleCommitTitle = useCallback(() => {
    const trimmed = titleDraft.trim() || 'Untitled Plan';
    setTitleDraft(trimmed);
    if (trimmed !== scene.title) {
      commitPlanState(planState, trimmed);
    }
  }, [commitPlanState, planState, scene.title, titleDraft]);

  // Saved Views
  const handleSelectSavedView = (view: PlanSavedView) => {
    setActiveSavedViewId(view.id);
    setSquadFilter(view.squadFilter);
    setPriorityFilter(view.priorityFilter);
  };

  const handleSaveCurrentFilterView = () => {
    const labelParts = [
      squadFilter !== 'all' ? planState.squads.find((s) => s.id === squadFilter)?.name : null,
      priorityFilter !== 'all' ? priorityFilter.toUpperCase() : null,
      searchQuery.trim() ? `"${searchQuery.trim().slice(0, 12)}"` : null,
    ].filter(Boolean);
    const name = labelParts.length > 0 ? labelParts.join(' · ') : `View ${(planState.savedViews?.length || 0) + 1}`;
    const newView: PlanSavedView = {
      id: `sv_${Date.now()}`,
      name,
      statusFilter: 'all',
      squadFilter,
      priorityFilter,
    };
    commitPlanState({
      ...planState,
      savedViews: [...(planState.savedViews || []), newView],
    });
    setActiveSavedViewId(newView.id);
    showToast(`Saved view "${name}"`);
  };

  // Triage actions
  const handleAcceptTriageItem = (id: string, patch?: Partial<PlanItem>) => {
    const activeSprint = planState.sprints.find((s) => s.id === planState.activeSprintId);
    handleUpdateItem(id, {
      status: 'planned',
      startWeek: activeSprint ? activeSprint.startWeek : 2,
      ...(patch || {}),
    });
    showToast('Accepted item into active sprint');
  };

  const handleMergeDuplicateTriage = (triageId: string, targetId: string) => {
    const triageItem = planState.items.find((i) => i.id === triageId);
    if (!triageItem) return;
    const nextItems = planState.items
      .filter((i) => i.id !== triageId)
      .map((i) => {
        if (i.id !== targetId) return i;
        return {
          ...i,
          description: `${i.description}\n\n[Merged from ${triageItem.key}]: ${triageItem.description}`,
          customerRequests: [
            ...(i.customerRequests || []),
            ...(triageItem.customerRequests || []),
          ],
        };
      });
    commitPlanState({ ...planState, items: nextItems });
    showToast(`Merged ${triageItem.key} into existing work item`);
  };

  const handleRolloverSprint = () => {
    const res = rolloverActiveSprint(planState);
    commitPlanState(res.state);
    showToast(
      `Closed sprint (${res.completedPoints} pts shipped) · Rolled ${res.rolledOverCount} items to ${res.nextSprintName}`
    );
  };

  // AI Co-Planner (Real Gemini Interactions API + explicit local blueprint option)
  const handleOpenAiModal = () => {
    setAiModalOpen(true);
    setAiError(null);
    if (!aiGoalInput.trim()) {
      setAiGoalInput('Multi-Region SSO & Billing Launch');
    }
  };

  const handleGenerateLocalBlueprint = () => {
    const goal = aiGoalInput.trim();
    if (!goal) return;
    setAiError(null);
    const generated = generateInitiativePlanItems(
      goal,
      planState.squads,
      planState.items,
      aiStartWeek
    );
    setAiPreviewItems(generated);
    setAiSourceLabel('Local deterministic blueprint');
  };

  const handleGenerateAiPlan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const goal = aiGoalInput.trim();
    if (!goal) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'plan-coplanner',
          prompt: goal,
          startWeek: aiStartWeek,
          squads: planState.squads.map((s) => ({ id: s.id, name: s.name })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok || !Array.isArray(data?.result?.items)) {
        throw new Error(data?.error || 'Gemini Co-Planner returned an unexpected response.');
      }

      const rawItems = data.result.items as Array<Record<string, unknown>>;
      const running = [...planState.items];
      const tempToRealId = new Map<string, string>();
      const baseTs = Date.now();
      const validSquadIds = new Set(planState.squads.map((s) => s.id));
      const fallbackSquadId = planState.squads[0]?.id || 'sq_platform';

      rawItems.forEach((raw, idx) => {
        const tempId = String(raw.tempId || `item_${idx}`);
        tempToRealId.set(tempId, `pln_ai_${baseTs}_${idx}`);
      });

      const mapped: PlanItem[] = rawItems.map((raw, idx) => {
        const key = getNextPlanKey(running);
        running.push({ key } as PlanItem);
        const tempId = String(raw.tempId || `item_${idx}`);
        const id = tempToRealId.get(tempId)!;
        const rawKind = String(raw.kind || 'task');
        const kind = rawKind === 'epic' || rawKind === 'milestone' ? rawKind : 'task';
        const rawP = String(raw.priority || 'p1');
        const priority: PlanPriority =
          rawP === 'p0' || rawP === 'p1' || rawP === 'p2' || rawP === 'p3' ? rawP : 'p1';
        const squadId = validSquadIds.has(String(raw.squadId))
          ? String(raw.squadId)
          : fallbackSquadId;
        const deps = Array.isArray(raw.dependsOnTempIds)
          ? raw.dependsOnTempIds
              .map((d) => tempToRealId.get(String(d)))
              .filter((d): d is string => Boolean(d) && d !== id)
          : [];
        const subtasks = Array.isArray(raw.subtasks)
          ? raw.subtasks.slice(0, 5).map((st, sIdx) => ({
              id: `st_${id}_${sIdx}`,
              title: String(st),
              done: false,
            }))
          : undefined;

        return {
          id,
          key,
          title: String(raw.title || `Work Item ${idx + 1}`).slice(0, 120),
          description: String(raw.description || ''),
          kind,
          status: 'planned',
          priority,
          squadId,
          owner: String(raw.owner || 'Unassigned'),
          startWeek: Math.max(0, aiStartWeek + Math.max(0, Math.round(Number(raw.startWeekOffset) || 0))),
          durationWeeks: Math.max(1, Math.min(8, Math.round(Number(raw.durationWeeks) || 2))),
          points: Math.max(1, Math.min(21, Math.round(Number(raw.points) || 5))),
          dependencies: deps,
          createdAtIso: new Date().toISOString(),
          rice: {
            reach: Math.max(50, Number(raw.reach) || 1000),
            impact: [0.25, 0.5, 1, 2, 3].includes(Number(raw.impact)) ? Number(raw.impact) : 2,
            confidence: [50, 80, 100].includes(Number(raw.confidence)) ? Number(raw.confidence) : 80,
            effort: Math.max(0.5, Number(raw.effort) || 2),
          },
          subtasks,
        };
      });

      setAiPreviewItems(mapped);
      setAiSourceLabel(`Gemini (${data.model || 'gemini-4-hydrogen'})`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Gemini Co-Planner.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleInsertAiItems = () => {
    if (aiPreviewItems.length === 0) return;
    const nextItems = [...planState.items, ...aiPreviewItems];
    const maxEnd = nextItems.reduce(
      (max, it) => Math.max(max, it.startWeek + it.durationWeeks + 1),
      planState.totalWeeks
    );
    commitPlanState({
      ...planState,
      totalWeeks: Math.max(planState.totalWeeks, maxEnd),
      items: nextItems,
    });
    setSelectedItemId(aiPreviewItems[0].id);
    setAiModalOpen(false);
    setAiPreviewItems([]);
    showToast(`Added ${aiPreviewItems.length} dependency-linked items`);
  };

  const handleExportCsv = () => {
    const csv = exportPlanToCsv(planState.items, planState.squads);
    const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'calque-plan';
    triggerTextDownload(`${slug}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('Exported CSV');
  };

  const handleExportJson = () => {
    const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'calque-plan';
    triggerTextDownload(
      `${slug}.plan.json`,
      JSON.stringify({ title: scene.title, exportedAt: new Date().toISOString(), plan: planState }, null, 2),
      'application/json;charset=utf-8'
    );
    showToast('Exported JSON backup');
  };

  const handleCopyMarkdownDigest = async () => {
    const md = exportPlanToMarkdownDigest(scene.title, planState, {
      stakeholderSafe: stakeholderSafeExport,
    });
    try {
      await navigator.clipboard.writeText(md);
      setDigestCopied(true);
      window.setTimeout(() => setDigestCopied(false), 2000);
      showToast(stakeholderSafeExport ? 'Copied stakeholder-safe roadmap' : 'Copied executive digest');
    } catch {
      const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'calque-plan';
      triggerTextDownload(`${slug}-digest.md`, md, 'text/markdown;charset=utf-8');
      showToast('Downloaded Markdown digest');
    }
  };

  const handleDownloadMarkdownDigest = () => {
    const md = exportPlanToMarkdownDigest(scene.title, planState, {
      stakeholderSafe: stakeholderSafeExport,
    });
    const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'calque-plan';
    triggerTextDownload(
      `${slug}-${stakeholderSafeExport ? 'stakeholder-roadmap' : 'digest'}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
    showToast('Downloaded Markdown digest');
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const imported = parsePlanCsvToItems(text, planState.squads, planState.items);
      if (imported.length === 0) {
        setImportFeedback('No valid work items found. Ensure the CSV has a Title header row.');
        return;
      }
      const nextItems = [...planState.items, ...imported];
      const maxEnd = nextItems.reduce(
        (max, it) => Math.max(max, it.startWeek + it.durationWeeks + 1),
        planState.totalWeeks
      );
      commitPlanState({
        ...planState,
        totalWeeks: Math.max(planState.totalWeeks, maxEnd),
        items: nextItems,
      });
      setImportFeedback(`Imported ${imported.length} work items from ${file.name}.`);
      showToast(`Imported ${imported.length} items`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const saveLabel =
    localSaveStatus === 'error'
      ? 'Save warning'
      : cloudSyncStatus === 'saving' || localSaveStatus === 'saving'
      ? 'Saving…'
      : cloudSyncStatus === 'synced'
      ? 'Synced'
      : localSaveStatus === 'saved'
      ? 'Saved locally'
      : 'Ready';

  return (
    <div
      data-testid="plan-studio-app"
      className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)]"
    >
      {/* DEDICATED CALQUE PLAN STUDIO TOP NAVBAR (48px Unified Chrome) */}
      <header className="calque-header sm:px-4">
        {/* Left: Back to Workspace, Plan Emblem, Editable Title & Board Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToWorkspace}
            data-testid="plan-back-workspace"
            aria-label="Back to Workspace"
            className="calque-btn-secondary !px-2.5"
          >
            <IconArrowLeft size={14} />
            <span className="hidden xl:inline">Workspace</span>
          </button>

          <div className="relative flex items-center gap-1.5 min-w-0" ref={boardMenuRef}>
            <button
              type="button"
              onClick={() => setBoardMenuOpen((v) => !v)}
              aria-expanded={boardMenuOpen}
              aria-label="Switch Calque Plan board"
              className="flex items-center gap-1.5 h-8 px-2 rounded-[8px] hover:bg-[var(--velum-surface-muted)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <VelumStudioEmblem app="plan" size={20} tileMode={appTheme === 'dark' ? 'dark' : 'light'} />
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold hidden sm:inline">
                Plan
              </span>
              <IconChevronDown size={12} className="opacity-60" />
            </button>

            {boardMenuOpen && (
              <div
                role="menu"
                className="calque-inspector absolute left-0 top-10 w-64 p-1.5 z-50"
              >
                <div className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Plan Boards ({planBoards.length})
                </div>
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {planBoards.map((board) => {
                    const active = board.id === scene.id;
                    return (
                      <button
                        key={board.id}
                        type="button"
                        onClick={() => {
                          setBoardMenuOpen(false);
                          if (!active) onSwitchScene(board.id);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                            : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                        }`}
                      >
                        <span className="truncate">{board.title}</span>
                        {active && <IconCheck size={13} />}
                      </button>
                    );
                  })}
                </div>
                <div className="my-1 border-t border-[var(--velum-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    setBoardMenuOpen(false);
                    onCreatePlanBoard();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-[12px] font-medium hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer"
                >
                  <IconPlus size={14} />
                  <span>New Plan Board</span>
                </button>
                {onPromoteBoard && (
                  <>
                    <div className="my-1 border-t border-[var(--velum-border)]" />
                    <div className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                      Promote To…
                    </div>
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
                    <button
                      type="button"
                      data-testid="studio-promote-board-to-atlas"
                      onClick={() => {
                        setBoardMenuOpen(false);
                        onPromoteBoard('board-to-atlas');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
                    >
                      <span>Map Concepts in Atlas</span>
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
                  Calque Plan Overview
                </button>
              </div>
            )}

            <input
              type="text"
              aria-label="Plan board title"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleCommitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.currentTarget as HTMLInputElement).blur();
                }
              }}
              className="w-28 sm:w-40 xl:w-48 min-w-0 bg-transparent px-2 h-8 rounded-[8px] text-[13px] font-semibold truncate border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface-muted)] focus:outline-none"
            />
          </div>
        </div>

        {/* Center: 6-Mode Synchronized View Switcher */}
        <nav
          aria-label="Plan views"
          className="hidden lg:inline-flex calque-segment-track"
        >
          {VIEW_TABS.map((tab) => {
            const active = planState.viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`plan-view-tab-${tab.id}`}
                data-active={active ? 'true' : 'false'}
                aria-pressed={active}
                onClick={() => handleSetView(tab.id)}
                className="calque-segment-btn"
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] opacity-55 hidden xl:inline">{tab.shortcut}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Primary Actions (AI Co-Planner, Export, New Item + Templates, Theme) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden 2xl:inline font-mono text-[10.5px] text-[var(--velum-ink-muted)] whitespace-nowrap">
            {saveLabel}
          </span>

          <button
            type="button"
            onClick={handleOpenAiModal}
            data-testid="plan-ai-open-btn"
            className="calque-btn-secondary !bg-[var(--velum-surface-muted)]/70"
          >
            <IconSpark size={14} className="text-[var(--velum-accent)]" />
            <span className="hidden sm:inline">AI Plan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setImportFeedback(null);
              setExportModalOpen(true);
            }}
            data-testid="plan-export-open-btn"
            aria-label="Export or import plan"
            className="calque-btn-secondary"
          >
            <IconDownload size={14} />
            <span className="hidden xl:inline">Export</span>
          </button>

          <div className="relative flex items-center" ref={templateMenuRef}>
            <button
              type="button"
              onClick={() => handleCreateItem()}
              data-testid="plan-new-item-btn"
              className="calque-btn-primary !rounded-r-none !pl-3 !pr-2"
            >
              <IconPlus size={14} />
              <span className="hidden sm:inline">New</span>
            </button>
            <button
              type="button"
              aria-label="New item from template"
              onClick={() => setTemplateMenuOpen((v) => !v)}
              className="h-8 px-1.5 rounded-r-[8px] border-l border-white/20 dark:border-black/20 bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <IconChevronDown size={12} />
            </button>
            {templateMenuOpen && (
              <div className="calque-inspector absolute right-0 top-10 w-48 p-1 z-50 text-[12px]">
                <div className="px-2.5 py-1 font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  Item Templates
                </div>
                {(
                  [
                    ['epic', 'Product Epic (3 subtasks)'],
                    ['bug', 'Bug Report (P0 · 4h SLA)'],
                    ['security', 'Security Audit'],
                    ['task', 'Standard Task'],
                  ] as [PlanItemTemplateKind, string][]
                ).map(([tpl, label]) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => {
                      setTemplateMenuOpen(false);
                      handleCreateItem({ template: tpl });
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-8 h-8 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            {appTheme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
          </button>
        </div>
      </header>

      {/* MOBILE / TABLET VIEW SWITCHER STRIP (< lg) */}
      <div className="lg:hidden shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
        {VIEW_TABS.map((tab) => {
          const active = planState.viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSetView(tab.id)}
              aria-pressed={active}
              className={`h-7 px-3 rounded-[8px] text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'text-[#000000]/75 dark:text-[#ffffff]/75'
              }`}
            >
              {tab.shortLabel}
            </button>
          );
        })}
      </div>

      {/* SLIM PROGRESSIVE UTILITY STRIP + COLLAPSIBLE FILTER DRAWER */}
      <div className="shrink-0 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-3 sm:px-4 py-1 flex items-center justify-between gap-2 select-none">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-testid="plan-filters-toggle-btn"
            aria-pressed={filtersOpen || hasActiveFilters}
            onClick={() => setFiltersOpen((v) => !v)}
            className={`h-6.5 px-2.5 rounded-[6px] border text-[11.5px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
              filtersOpen || hasActiveFilters
                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <IconSearch size={12} />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="font-mono text-[10px] px-1 rounded bg-[var(--velum-accent)] text-[var(--velum-on-accent)] tabular-nums">
                {filteredItems.length}
              </span>
            )}
          </button>

          {planState.viewMode === 'roadmap' && (
            <button
              type="button"
              onClick={handleToggleCriticalPath}
              data-testid="plan-critical-path-toggle"
              aria-pressed={planState.showCriticalPath}
              title="Toggle Critical Path analysis on timeline"
              className={`h-6.5 px-2.5 rounded-[6px] border text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                planState.showCriticalPath
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Critical Path
            </button>
          )}

          <div
            className="hidden xl:flex items-center gap-1.5 pl-1 font-mono opacity-70 whitespace-nowrap tabular-nums text-[11px] text-[var(--velum-ink-muted)]"
            data-testid="plan-metrics-strip"
          >
            {hasActiveFilters ? (
              <span className="text-[var(--velum-ink)] font-semibold">
                {filteredMetrics.activeItems}/{metrics.activeItems} active · {filteredMetrics.totalPoints} pts · {filteredMetrics.completionPct}% shipped
              </span>
            ) : (
              <span>
                {metrics.activeItems} active · {metrics.totalPoints} pts · {metrics.completionPct}% shipped
              </span>
            )}
          </div>
        </div>

        {/* Right: Triage Inbox, Updates, Conflict Banner & More Ops */}
        <div className="flex items-center gap-1.5 text-[11.5px] shrink-0 relative">
          <button
            type="button"
            data-testid="plan-triage-open-btn"
            title="Open Triage Inbox (Shortcut: T)"
            onClick={() => setTriageOpen(true)}
            className={`h-6.5 px-2.5 rounded-[6px] border text-[11.5px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
              hasBreachedTriageSla
                ? 'border-[#dc2626] bg-red-50 text-[#dc2626] dark:bg-red-950/30 dark:text-red-300 font-semibold'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>Triage</span>
            <span className="font-mono text-[10.5px] font-bold tabular-nums">
              ({metrics.triageCount})
            </span>
          </button>

          <button
            type="button"
            data-testid="plan-ops-hub-btn"
            title="Weekly Updates, Releases & Automation Rules (Shortcut: U)"
            onClick={() => {
              setOpsHubTab('updates');
              setOpsHubOpen(true);
            }}
            className="h-6.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[11.5px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Updates</span>
          </button>

          {analysis.conflictEdges.length > 0 ? (
            <div
              data-testid="plan-conflict-banner"
              className="flex items-center gap-1.5 px-2 py-0.5 h-6.5 rounded-[6px] border border-[#dc2626]/40 bg-[#f3c9b6]/45 dark:bg-[#7f1d1d]/30 text-[#991b1b] dark:text-[#fca5a5] font-mono shrink-0"
            >
              <span className="font-semibold text-[11px] whitespace-nowrap tabular-nums">
                {analysis.conflictEdges.length} conflicts
              </span>
              <button
                type="button"
                onClick={handleCascadeShiftDownstream}
                data-testid="plan-cascade-shift-btn"
                title="Shift downstream blockers forward (+weeks)"
                className="px-2 py-0.5 rounded-[4px] bg-[#dc2626] text-[#ffffff] text-[10.5px] font-semibold whitespace-nowrap cursor-pointer hover:bg-red-700 shrink-0"
              >
                Cascade Shift (+{cascadePreview?.maxShiftWeeks || 1}w)
              </button>
              <button
                type="button"
                onClick={handleAutoResolveConflicts}
                data-testid="plan-auto-resolve-btn"
                className="px-2 py-0.5 rounded-[4px] bg-[var(--velum-ink)] text-[var(--velum-canvas)] text-[10.5px] font-semibold whitespace-nowrap cursor-pointer hover:opacity-90 shrink-0"
              >
                Auto-Resolve
              </button>
            </div>
          ) : (
            <span
              data-testid="plan-conflicts-clear"
              className="hidden sm:inline text-[11px] font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0 px-1"
            >
              0 conflicts
            </span>
          )}

          <div className="relative">
            <button
              type="button"
              data-testid="plan-more-ops-btn"
              aria-expanded={moreOpsOpen}
              onClick={() => setMoreOpsOpen((v) => !v)}
              className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
            >
              <span>Ops</span>
              <IconChevronDown size={11} className="opacity-60" />
            </button>
            {moreOpsOpen && (
              <div
                role="menu"
                className="calque-inspector absolute right-0 top-8 w-56 p-1.5 z-50 text-[12px] space-y-0.5 shadow-lg"
              >
                <button
                  type="button"
                  data-testid="plan-stress-test-btn"
                  onClick={() => {
                    setMoreOpsOpen(false);
                    const stressed = injectPlanDemoStressTest(planState);
                    commitPlanState(stressed);
                    showToast('Triggered dependency conflict & P0 SLA breach simulation');
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Simulate Schedule Conflict
                </button>
                {analysis.conflictEdges.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpsOpen(false);
                      handleAutoResolveConflicts();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    Auto-Resolve All Conflicts
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {(filtersOpen || hasActiveFilters) && (
        <div
          data-testid="plan-filters-drawer"
          className="shrink-0 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]/95 backdrop-blur-xs px-3 sm:px-4 py-1.5 flex flex-wrap items-center gap-1.5 select-none"
        >
          <label className="relative flex items-center">
            <span className="sr-only">Search plan items</span>
            <IconSearch size={13} className="absolute left-2.5 opacity-55 pointer-events-none text-[var(--velum-ink-muted)]" />
            <input
              type="search"
              data-testid="plan-search-input"
              placeholder="Filter items…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-6.5 w-32 sm:w-40 pl-7 pr-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
            />
          </label>

          <select
            aria-label="Filter by squad"
            data-testid="plan-squad-filter"
            value={squadFilter}
            onChange={(e) => {
              setSquadFilter(e.target.value);
              setActiveSavedViewId('');
            }}
            className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] text-[var(--velum-ink)] cursor-pointer"
          >
            <option value="all">All squads</option>
            {planState.squads.map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            data-testid="plan-priority-filter"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as PlanPriority | 'all');
              setActiveSavedViewId('');
            }}
            className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] text-[var(--velum-ink)] cursor-pointer"
          >
            <option value="all">All priorities</option>
            {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
              <option key={p} value={p}>
                {PLAN_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            data-testid="plan-owner-filter"
            value={ownerFilter}
            onChange={(e) => {
              setOwnerFilter(e.target.value);
              setActiveSavedViewId('');
            }}
            className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] text-[var(--velum-ink)] cursor-pointer max-w-[130px]"
          >
            <option value="all">All owners</option>
            {ownerOptions.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <div className="flex items-center gap-1">
              {(planState.viewMode === 'roadmap' || planState.viewMode === 'kanban') && (
                <button
                  type="button"
                  data-testid="plan-filter-mode-toggle"
                  title="Toggle dimming vs. hiding non-matching items"
                  onClick={() => setFilterDisplayMode((m) => (m === 'dim' ? 'hide' : 'dim'))}
                  className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-mono text-[10.5px] uppercase cursor-pointer whitespace-nowrap transition-colors"
                >
                  {filterDisplayMode === 'dim' ? 'Dim Unmatched' : 'Hide Unmatched'}
                </button>
              )}
              <button
                type="button"
                data-testid="plan-filter-clear"
                onClick={handleClearAllFilters}
                className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap transition-colors"
              >
                Clear ({filteredItems.length})
              </button>
            </div>
          )}

          <div className="hidden xl:flex items-center gap-0.5 pl-1.5 border-l border-[var(--velum-border)]">
            {(planState.savedViews || []).slice(0, 4).map((sv) => {
              const active = activeSavedViewId === sv.id;
              return (
                <button
                  key={sv.id}
                  type="button"
                  onClick={() => handleSelectSavedView(sv)}
                  className={`h-6.5 px-2 rounded-[5px] text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--velum-ink)] text-[var(--velum-canvas)]'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {sv.name.replace(' ($50k+)', '')}
                </button>
              );
            })}
            {(squadFilter !== 'all' || priorityFilter !== 'all' || ownerFilter !== 'all' || searchQuery.trim()) && (
              <button
                type="button"
                onClick={handleSaveCurrentFilterView}
                className="h-6.5 px-2 rounded-[5px] border border-dashed border-[var(--velum-border-strong)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-ink)] cursor-pointer whitespace-nowrap"
              >
                + Save
              </button>
            )}
          </div>
        </div>
      )}

      {/* MAIN STUDIO WORKSPACE + RIGHT ITEM INSPECTOR */}
      <main className="flex-1 min-h-0 flex overflow-hidden relative z-10">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {hasActiveFilters && filteredItems.length === 0 ? (
            <div
              data-testid="plan-filter-empty-state"
              className="flex-1 flex flex-col items-center justify-center p-8 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-3 text-neutral-400">
                <IconSearch size={22} />
              </div>
              <h3 className="text-[14.5px] font-semibold mb-1">No tasks match active filters</h3>
              <p className="text-[12.5px] text-neutral-500 max-w-sm mb-4">
                Try adjusting or resetting your search term, priority, squad, or assignee filters.
              </p>
              <button
                type="button"
                data-testid="plan-reset-filters-btn"
                onClick={handleClearAllFilters}
                className="h-8 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium hover:opacity-90 cursor-pointer"
              >
                Reset Filters ×
              </button>
            </div>
          ) : (
            <>
              {planState.viewMode === 'roadmap' && (
                <PlanRoadmapView
                  state={planState}
                  items={hasActiveFilters && filterDisplayMode === 'dim' ? activeBoardItems : filteredItems}
                  analysis={analysis}
                  selectedItemId={selectedItemId}
                  matchedItemIds={hasActiveFilters ? matchedItemIds : null}
                  dimNonMatching={hasActiveFilters && filterDisplayMode === 'dim'}
                  onSelectItem={setSelectedItemId}
                  onUpdateItem={handleUpdateItem}
                  onQuickAdd={(squadId, startWeek) => handleCreateItem({ squadId, startWeek })}
                />
              )}

              {planState.viewMode === 'kanban' && (
                <PlanKanbanView
                  state={planState}
                  items={hasActiveFilters && filterDisplayMode === 'dim' ? activeBoardItems : filteredItems}
                  allBoardItems={activeBoardItems}
                  analysis={analysis}
                  selectedItemId={selectedItemId}
                  matchedItemIds={hasActiveFilters ? matchedItemIds : null}
                  dimNonMatching={hasActiveFilters && filterDisplayMode === 'dim'}
                  onSelectItem={setSelectedItemId}
                  onUpdateItem={handleUpdateItem}
                  onUpdateWipLimit={handleUpdateWipLimit}
                  onQuickAddInStatus={(status) => handleCreateItem({ status })}
                  onChangeSwimlane={(group: PlanSwimlaneGroup) =>
                    commitPlanState({ ...planState, kanbanSwimlane: group })
                  }
                />
              )}

              {planState.viewMode === 'dependencies' && (
                <PlanDependencyGridView
                  state={planState}
                  items={filteredItems}
                  analysis={analysis}
                  selectedItemId={selectedItemId}
                  onSelectItem={setSelectedItemId}
                  onAutoResolve={handleAutoResolveConflicts}
                />
              )}

              {planState.viewMode === 'table' && (
                <PlanTableView
                  state={planState}
                  items={filteredItems}
                  analysis={analysis}
                  selectedItemId={selectedItemId}
                  onSelectItem={setSelectedItemId}
                  onUpdateItem={handleUpdateItem}
                  onBulkUpdateItems={handleBulkUpdateItems}
                  onBulkDeleteItems={handleBulkDeleteItems}
                  onPromoteToDeck={onPromoteBoard ? () => onPromoteBoard('board-to-deck') : undefined}
                />
              )}

              {planState.viewMode === 'prioritize' && (
                <PlanPrioritizeView
                  items={filteredItems}
                  squads={planState.squads}
                  selectedItemId={selectedItemId}
                  onSelectItem={setSelectedItemId}
                  onUpdateItem={handleUpdateItem}
                />
              )}

              {planState.viewMode === 'insights' && (
                <PlanInsightsView
                  planState={hasActiveFilters ? { ...planState, items: filteredItems } : planState}
                  activeFilterSummary={activeFilterSummary}
                  onSelectSprint={(sprintId) =>
                    commitPlanState({ ...planState, activeSprintId: sprintId })
                  }
                  onRolloverSprint={handleRolloverSprint}
                  onPromoteToDeck={onPromoteBoard ? () => onPromoteBoard('board-to-deck') : undefined}
                />
              )}
            </>
          )}
        </div>

        {/* FLOATING BULK TRIAGE / ACTIONS BAR */}
        {multiSelectedIds.size >= 2 && (
          <div
            data-testid="plan-floating-bulk-bar"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-[16px] bg-[#111113] text-[#ffffff] shadow-[0_12px_32px_rgba(0,0,0,0.18)] border border-neutral-700 flex items-center gap-3 text-[12px] animate-in fade-in slide-in-from-bottom-2 duration-150"
          >
            <span className="font-semibold">{multiSelectedIds.size} items selected</span>
            <div className="h-4 w-px bg-neutral-700" />
            <div className="flex items-center gap-1.5">
              <span className="text-neutral-400 text-[11px]">Priority:</span>
              {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    const ids = Array.from(multiSelectedIds);
                    handleBulkUpdateItems(ids, { priority: p });
                    showToast(`Updated ${ids.length} items to ${p.toUpperCase()}`);
                  }}
                  className="px-2 py-0.5 rounded-[4px] bg-neutral-800 hover:bg-neutral-700 font-mono text-[10.5px] uppercase cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-neutral-700" />
            <div className="flex items-center gap-1.5">
              <span className="text-neutral-400 text-[11px]">Status:</span>
              {(['planned', 'in_progress', 'review', 'done'] as PlanStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    const ids = Array.from(multiSelectedIds);
                    handleBulkUpdateItems(ids, { status: st });
                    showToast(`Moved ${ids.length} items to ${PLAN_STATUS_LABELS[st]}`);
                  }}
                  className="px-2 py-0.5 rounded-[4px] bg-neutral-800 hover:bg-neutral-700 text-[10.5px] cursor-pointer"
                >
                  {PLAN_STATUS_LABELS[st]}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-neutral-700" />
            <button
              type="button"
              onClick={() => handleBulkDeleteItems(Array.from(multiSelectedIds))}
              className="px-2.5 py-1 rounded-[6px] bg-red-600 hover:bg-red-700 text-white font-medium text-[11px] cursor-pointer"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setMultiSelectedIds(new Set())}
              className="p-1 hover:bg-neutral-800 rounded-full cursor-pointer ml-1"
              aria-label="Clear selection"
            >
              <IconClose size={13} />
            </button>
          </div>
        )}

        {/* RIGHT INSPECTOR DRAWER */}
        {selectedItem && (
          <div className="fixed inset-y-14 right-0 z-30 w-full sm:static sm:inset-auto sm:w-auto flex">
            <PlanItemInspector
              item={selectedItem}
              state={planState}
              analysis={analysis}
              allScenes={allScenes}
              onClose={() => setSelectedItemId(null)}
              onUpdate={(patch) => handleUpdateItem(selectedItem.id, patch)}
              onUpdateAnyItem={handleUpdateItem}
              onDelete={() => handleDeleteItem(selectedItem.id)}
              onOpenLinkedScene={(linkedId) => onSwitchScene(linkedId)}
            />
          </div>
        )}

        {/* TRANSIENT ACTION TOAST WITH UNDO */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            data-testid="plan-toast"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-medium shadow-lg whitespace-nowrap flex items-center gap-3"
          >
            <span>{toastMessage}</span>
            {undoActionRef.current && (
              <button
                type="button"
                data-testid="plan-toast-undo-btn"
                onClick={() => {
                  undoActionRef.current?.();
                  undoActionRef.current = null;
                  setToastMessage(null);
                }}
                className="px-2 py-0.5 rounded-full bg-white/20 dark:bg-black/20 hover:bg-white/30 dark:hover:bg-black/30 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
              >
                Undo
              </button>
            )}
          </div>
        )}
      </main>

      {/* TRIAGE INBOX DRAWER */}
      <PlanTriageDrawer
        open={triageOpen}
        sceneId={scene.id}
        planState={planState}
        onClose={() => setTriageOpen(false)}
        onAcceptItem={handleAcceptTriageItem}
        onMergeDuplicate={handleMergeDuplicateTriage}
        onDeclineItem={handleDeleteItem}
        onAddTriageItem={(item) =>
          commitPlanState({ ...planState, items: [...planState.items, item] })
        }
        onNotify={showToast}
      />

      {/* WEEKLY UPDATES, RELEASES & AUTOMATION RULES HUB */}
      <PlanOpsHubModal
        open={opsHubOpen}
        initialTab={opsHubTab}
        projectTitle={scene.title}
        planState={planState}
        onClose={() => setOpsHubOpen(false)}
        onPublishUpdate={(upd: PlanHealthUpdate) =>
          commitPlanState({
            ...planState,
            updates: [upd, ...(planState.updates || [])],
          })
        }
        onSaveReleases={(releases: PlanRelease[]) =>
          commitPlanState({ ...planState, releases })
        }
        onSaveRules={(rules: PlanAutomationRule[]) =>
          commitPlanState({ ...planState, rules })
        }
        onNotify={showToast}
      />

      {/* AI CO-PLANNER MODAL (Real Gemini Interactions API + Offline Blueprint) */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-ai-modal-title"
            data-testid="plan-ai-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden flex flex-col max-h-[86vh]"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <IconSpark size={16} />
                <div>
                  <h2 id="plan-ai-modal-title" className="text-[15px] font-semibold">
                    AI Co-Planner — Initiative Breakdown
                  </h2>
                  <p className="text-[12px] opacity-65">
                    Decompose an objective into dependency-linked epics, RICE scores, and subtasks.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                aria-label="Close AI Co-Planner"
                className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
              >
                <IconClose size={15} />
              </button>
            </div>

            <form onSubmit={handleGenerateAiPlan} className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="sm:col-span-3 block space-y-1">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-65">
                    Initiative Objective
                  </span>
                  <input
                    type="text"
                    required
                    data-testid="plan-ai-goal-input"
                    value={aiGoalInput}
                    onChange={(e) => setAiGoalInput(e.target.value)}
                    placeholder="e.g. Zero-Downtime Postgres Sharding"
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-3 py-2 text-[13px] focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-65">
                    Start Week
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={aiStartWeek}
                    onChange={(e) => setAiStartWeek(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-3 py-2 text-[13px] font-mono"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] opacity-65">
                  Starts {formatWeekLabel(aiStartWeek)} · Auto-links Finish-to-Start blockers
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateLocalBlueprint}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer whitespace-nowrap"
                  >
                    Offline Blueprint
                  </button>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    data-testid="plan-ai-generate-btn"
                    className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiLoading ? 'Generating…' : 'Generate with AI'}
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="rounded-[8px] border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-[12px] text-red-700 dark:text-red-300">
                  {aiError} You can retry or click <strong>Offline Blueprint</strong> above.
                </div>
              )}

              {aiPreviewItems.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-65">
                    <span>Preview ({aiPreviewItems.length} Linked Work Items)</span>
                    {aiSourceLabel && <span>{aiSourceLabel}</span>}
                  </div>
                  <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                    {aiPreviewItems.map((it) => {
                      const sq = planState.squads.find((s) => s.id === it.squadId);
                      return (
                        <div key={it.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12.5px]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10.5px] opacity-65">{it.key}</span>
                              <span className="font-semibold truncate">{it.title}</span>
                            </div>
                            <div className="text-[11px] opacity-65 mt-0.5">
                              {sq?.name || 'Squad'} · {formatWeekLabel(it.startWeek)} ({it.durationWeeks}w) · {it.points} pts · {PLAN_STATUS_LABELS[it.status]}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] uppercase opacity-60 shrink-0">
                            {it.kind}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="h-9 px-4 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12.5px] font-medium hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={aiPreviewItems.length === 0}
                  onClick={handleInsertAiItems}
                  data-testid="plan-ai-insert-btn"
                  className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Insert {aiPreviewItems.length} Items into Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXPORT / IMPORT / STAKEHOLDER ROADMAP MODAL */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/45 flex items-center justify-center p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-export-modal-title"
            data-testid="plan-export-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-3">
              <div>
                <h2 id="plan-export-modal-title" className="text-[15px] font-semibold">
                  Export, Import &amp; Stakeholder Roadmap
                </h2>
                <p className="text-[12px] opacity-65">
                  Round-trip CSV schedules, share a stakeholder-safe roadmap brief, or download JSON.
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

            <div className="p-5 space-y-4 text-[13px]">
              {/* CSV Export & Import */}
              <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-4 space-y-3">
                <div className="font-semibold">CSV Schedule Sync (includes RICE &amp; ARR)</div>
                <p className="text-[12px] opacity-70">
                  Export all {planState.items.length} work items to spreadsheets or import rows directly into this roadmap.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    data-testid="plan-export-csv-btn"
                    className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <IconDownload size={13} />
                    <span>Download CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => csvFileInputRef.current?.click()}
                    data-testid="plan-import-csv-btn"
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <IconUpload size={13} />
                    <span>Import CSV</span>
                  </button>
                  <input
                    ref={csvFileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleImportCsvFile}
                    className="hidden"
                  />
                </div>
                {importFeedback && (
                  <p className="text-[12px] font-mono text-[#166534] dark:text-[#86efac]">
                    {importFeedback}
                  </p>
                )}
              </div>

              {/* Markdown Executive / Stakeholder Digest */}
              <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold">Roadmap Digest (Markdown)</div>
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stakeholderSafeExport}
                      onChange={(e) => setStakeholderSafeExport(e.target.checked)}
                      className="accent-black dark:accent-white"
                    />
                    <span>Stakeholder-safe (hide points &amp; triage)</span>
                  </label>
                </div>
                <p className="text-[12px] opacity-70">
                  {stakeholderSafeExport
                    ? 'Generates a clean executive milestone brief hiding internal story points, triage queue, and bug tickets.'
                    : 'Includes completion %, critical path duration, schedule conflicts, RICE scores, and customer ARR.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMarkdownDigest}
                    data-testid="plan-copy-digest-btn"
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {digestCopied ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{digestCopied ? 'Copied Digest' : 'Copy Markdown'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdownDigest}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <IconDownload size={13} />
                    <span>Download .md</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium cursor-pointer"
                  >
                    Download JSON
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
