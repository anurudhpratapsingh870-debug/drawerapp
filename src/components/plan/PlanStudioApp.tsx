import { StudioFullscreen } from '../ui/StudioFullscreen';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChartGantt, Columns2, Ellipsis, ListFilter,
  Redo2, Settings2, Star, Table2, Undo2, Workflow, Zap,
} from 'lucide-react';
import { LocalSaveStatus, SceneDocument, SubAppId } from '../../types/excalidraw';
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
  capacityAwareAutoResolve,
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
  promoteSubtaskToItem,
  rolloverActiveSprint,
  spawnNextRecurringItem,
  syncPlanToPreviewElements,
} from '../../utils/planEngine';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import { CrossAppBridgeId } from '../../utils/crossAppBridgeEngine';
import { injectPlanDemoStressTest } from '../../utils/aiSuiteCompiler';
import {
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
} from '../icons/VelumIcons';
import { StudioSymbol } from '../icons/StudioSymbol';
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
import { StudioPopover } from '../ui/StudioPopover';
import { StudioSyncIndicator } from '../ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from '../ui/LinkedSuiteSwitcher';
import {
  Button,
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
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/src/components/ui';
import { StudioBrandGraphButton } from '../studio/StudioBrandGraphButton';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb, CalqueCheckbox } from '../ui/VelumPrimitives';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { playTactileSound } from '../../utils/tactileSound';
import { StudioFileNavigation } from '../ui/StudioFileNavigation';
import './PlanStudio.css';

export interface PlanStudioAppProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onUpdateScene: (updated: SceneDocument) => void;
  onSwitchScene: (sceneId: string) => void;
  onCreatePlanBoard: () => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  onOpenCommandPalette?: () => void;
  onOpenWorkspaceSettings?: () => void;
  onOpenStudioWorkspace?: (studio: SubAppId) => void;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'loading' | 'saving' | 'synced' | 'offline';
  onPromoteBoard?: (bridgeId: CrossAppBridgeId) => void;
}

const VIEW_TABS = [
  { id: 'roadmap', label: 'Roadmap', shortcut: '1', icon: ChartGantt },
  { id: 'kanban', label: 'Kanban', shortcut: '2', icon: Columns2 },
  { id: 'dependencies', label: 'Dependencies', shortcut: '3', icon: Workflow },
  { id: 'table', label: 'Table', shortcut: '4', icon: Table2 },
] as const;

const MORE_VIEWS = [
  { id: 'prioritize', label: 'Prioritize', shortcut: '5' },
  { id: 'insights', label: 'Insights', shortcut: '6' },
] as const;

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
  onOpenCommandPalette,
  onOpenWorkspaceSettings,
  onOpenStudioWorkspace,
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
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [conflictsOpen, setConflictsOpen] = useState(false);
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
  const historyPastRef = useRef<PlanState[]>([]);
  const historyFutureRef = useRef<PlanState[]>([]);
  const planStateRef = useRef(planState);
  planStateRef.current = planState;

  const sceneIdRef = useRef(scene.id);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isEditingTitleRef = useRef(false);
  const cancelTitleEditRef = useRef(false);
  const inspectorTriggerRef = useRef<HTMLElement | null>(null);

  const closeItemInspector = useCallback(() => {
    setSelectedItemId(null);
    requestAnimationFrame(() => {
      if (inspectorTriggerRef.current?.isConnected) inspectorTriggerRef.current.focus();
      inspectorTriggerRef.current = null;
    });
  }, []);

  const selectItem = useCallback((id: string) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !active.closest('[data-testid="plan-item-inspector"]')) {
      inspectorTriggerRef.current = active;
    }
    setSelectedItemId(id);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="plan-item-inspector"] [aria-label="Close inspector"]')?.focus());
  }, []);

  // Re-hydrate when switching between Plan boards
  useEffect(() => {
    if (sceneIdRef.current !== scene.id) {
      sceneIdRef.current = scene.id;
      setPlanState(hydratePlanState(scene));
      setTitleDraft(scene.title);
      setSelectedItemId(null);
      setMultiSelectedIds(new Set());
      historyPastRef.current = [];
      historyFutureRef.current = [];
      setBoardMenuOpen(false);
      setHeaderMenuOpen(false);
      setViewMenuOpen(false);
      setConflictsOpen(false);
      setMoreOpsOpen(false);
    }
  }, [scene]);

  // Sync external title updates without clobbering active typing
  useEffect(() => {
    if (!isEditingTitleRef.current) {
      setTitleDraft(scene.title);
    }
  }, [scene.title]);

  useEffect(() => {
    document.title = `Calque Plan — ${scene.title}`;
  }, [scene.title]);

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
    (nextState: PlanState, overrideTitle?: string, opts?: { skipHistory?: boolean }) => {
      if (!opts?.skipHistory && nextState !== planStateRef.current) {
        historyPastRef.current = [...historyPastRef.current.slice(-39), planStateRef.current];
        historyFutureRef.current = [];
      }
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

  const handleUndo = useCallback(() => {
    const prev = historyPastRef.current.pop();
    if (!prev) return;
    historyFutureRef.current = [...historyFutureRef.current.slice(-39), planStateRef.current];
    commitPlanState(prev, undefined, { skipHistory: true });
    showToast('Undid last change');
  }, [commitPlanState, showToast]);

  const handleRedo = useCallback(() => {
    const next = historyFutureRef.current.pop();
    if (!next) return;
    historyPastRef.current = [...historyPastRef.current.slice(-39), planStateRef.current];
    commitPlanState(next, undefined, { skipHistory: true });
    showToast('Redid change');
  }, [commitPlanState, showToast]);

  const analysis = useMemo(() => analyzePlanDependencies(planState.items), [planState.items]);
  const metrics = useMemo(
    () => computePlanMetrics(planState.items, planState.wipLimits),
    [planState.items, planState.wipLimits]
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

  const scheduledItems = useMemo(
    () => planState.items.filter((item) => item.status !== 'triage'),
    [planState.items]
  );
  const triageItemsCount = planState.items.length - scheduledItems.length;
  const triageHasBreach = useMemo(
    () =>
      planState.items.some(
        (item) =>
          item.status === 'triage' &&
          evaluateItemSla(item, planState.slaPolicy).status === 'breached'
      ),
    [planState.items, planState.slaPolicy]
  );
  const filteredScheduledCount = useMemo(
    () => filteredItems.filter((item) => item.status !== 'triage').length,
    [filteredItems]
  );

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
      let spawnedRecurring: PlanItem | null = null;
      const targetItem = planState.items.find((i) => i.id === id);
      const nextItems = planState.items.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        const auto = applyPlanAutomationRules(merged, planState.rules);
        if (auto.triggeredRuleNames.length > 0) {
          triggeredNote = auto.triggeredRuleNames[0];
        }
        if (
          item.status !== 'shipped' &&
          auto.item.status === 'shipped' &&
          auto.item.recurrence &&
          auto.item.recurrence !== 'none'
        ) {
          spawnedRecurring = spawnNextRecurringItem(auto.item, planState.items);
        }
        return auto.item;
      });
      const finalItems = spawnedRecurring ? [...nextItems, spawnedRecurring] : nextItems;
      const maxEnd = finalItems.reduce(
        (max, it) => Math.max(max, it.startWeek + it.durationWeeks + 1),
        planState.totalWeeks
      );
      commitPlanState({
        ...planState,
        totalWeeks: Math.max(planState.totalWeeks, maxEnd),
        items: finalItems,
      });
      if (spawnedRecurring) {
        showToast(
          `Shipped ${targetItem?.key || 'item'} · Scheduled next ${(spawnedRecurring as PlanItem).key}`,
          () => commitPlanState(previousState, undefined, { skipHistory: true })
        );
      } else if (patch.status) {
        showToast(
          `${targetItem?.key || 'Item'} → ${PLAN_STATUS_LABELS[patch.status]}`,
          () => commitPlanState(previousState, undefined, { skipHistory: true })
        );
      } else if (patch.priority) {
        showToast(
          `${targetItem?.key || 'Item'} → ${patch.priority.toUpperCase()}`,
          () => commitPlanState(previousState, undefined, { skipHistory: true })
        );
      } else if (triggeredNote) {
        showToast(
          `Rule fired: ${triggeredNote}`,
          () => commitPlanState(previousState, undefined, { skipHistory: true })
        );
      }
    },
    [commitPlanState, planState, showToast]
  );

  const handlePromoteSubtask = useCallback(
    (parentId: string, subtaskId: string) => {
      const parent = planState.items.find((i) => i.id === parentId);
      if (!parent) return;
      const promoted = promoteSubtaskToItem(parent, subtaskId, planState.items);
      if (!promoted) return;
      const nextItems = planState.items.map((it) =>
        it.id === parentId ? promoted.updatedParent : it
      );
      nextItems.push(promoted.newItem);
      commitPlanState({ ...planState, items: nextItems });
      showToast(`Promoted subtask to ${promoted.newItem.key}`);
    },
    [commitPlanState, planState, showToast]
  );

  const handlePromoteTopScored = useCallback(
    (itemIds: string[]) => {
      if (itemIds.length === 0) return;
      const activeSprint =
        planState.sprints.find((s) => s.id === planState.activeSprintId) || planState.sprints[0];
      const startWeek = activeSprint ? activeSprint.startWeek : 0;
      const idSet = new Set(itemIds);
      const nextItems = planState.items.map((it) =>
        idSet.has(it.id) ? { ...it, status: 'planned' as PlanStatus, startWeek } : it
      );
      commitPlanState({ ...planState, items: nextItems });
      showToast(`Promoted ${itemIds.length} top-scored item${itemIds.length === 1 ? '' : 's'} into ${activeSprint?.name || 'active sprint'}`);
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
        selectItem(newItem.id);
      }
      showToast(`Created ${newItem.key}`);
    },
    [commitPlanState, planState, selectItem, showToast, squadFilter]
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
      if (e.defaultPrevented || navDrawerOpen) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return;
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
        else if (headerMenuOpen || viewMenuOpen) return;
        else if (conflictsOpen) setConflictsOpen(false);
        else if (moreOpsOpen) setMoreOpsOpen(false);
        else if (selectedItemId) closeItemInspector();
        else if (filtersOpen) {
          setFiltersOpen(false);
          document.querySelector<HTMLButtonElement>('[data-testid="plan-filters-toggle-btn"]')?.focus();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && !e.altKey && !isEditingField) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
          return;
        }
        if (e.key.toLowerCase() === 'y' && !e.shiftKey) {
          e.preventDefault();
          handleRedo();
          return;
        }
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
          showToast(`Set ${ids.length} ${ids.length === 1 ? 'item' : 'items'} → ${nextP.toUpperCase()}`);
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
          showToast(`Set ${ids.length} ${ids.length === 1 ? 'item' : 'items'} → ${PLAN_STATUS_LABELS[nextSt]}`);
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
    closeItemInspector,
    commitPlanState,
    conflictsOpen,
    exportModalOpen,
    filteredItems,
    filtersOpen,
    handleBulkUpdateItems,
    handleCreateItem,
    handleRedo,
    handleUndo,
    handleUpdateItem,
    headerMenuOpen,
    moreOpsOpen,
    multiSelectedIds,
    navDrawerOpen,
    opsHubOpen,
    planState,
    selectedItem,
    selectedItemId,
    showToast,
    triageOpen,
    viewMenuOpen,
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
      () => commitPlanState(previousState, undefined, { skipHistory: true })
    );
  }, [commitPlanState, planState, showToast]);

  const handleCapacityAwareResolve = useCallback(() => {
    const previousState = planState;
    const result = capacityAwareAutoResolve(planState.items, planState.squads, planState.sprints);
    if (result.shiftedCount === 0 && result.leveledCount === 0) {
      showToast('Dependencies and squad capacities are already balanced');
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
      `Aligned ${result.shiftedCount} conflict${result.shiftedCount === 1 ? '' : 's'} · Leveled ${result.leveledCount} overloaded item${result.leveledCount === 1 ? '' : 's'}`,
      () => commitPlanState(previousState, undefined, { skipHistory: true })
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
      `Closed sprint (${res.completedPoints} pts shipped) · Rolled ${res.rolledOverCount} ${res.rolledOverCount === 1 ? 'item' : 'items'} to ${res.nextSprintName}`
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
      const resp = await authorizedFetch('/api/ai/studio-assist', {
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
      setAiSourceLabel(data.model ? `Gemini (${data.model})` : 'Gemini');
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
      showToast(`Imported ${imported.length} ${imported.length === 1 ? 'item' : 'items'}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const currentExtraView = MORE_VIEWS.find((view) => view.id === planState.viewMode);
  const openPlanSearch = () => {
    if (onOpenCommandPalette) onOpenCommandPalette();
    else setFiltersOpen(true);
  };
  const openPlanExport = () => {
    setImportFeedback(null);
    setExportModalOpen(true);
  };
  const [groupsVisible, setGroupsVisible] = useState(true);

  return (
    <div data-testid="plan-studio-app" className="plan-studio">
      <div className="plan-workspace">
        <header className="plan-topbar" data-testid="plan-top-bar">
          <div className="plan-breadcrumb">
            <StudioFileNavigation current={scene} scenes={allScenes} onSwitchScene={onSwitchScene}
              onHome={onBackToWorkspace} open={navDrawerOpen} onOpenChange={setNavDrawerOpen}
              onCreate={onCreatePlanBoard} onInbox={() => setTriageOpen(true)}
              onSettings={onOpenWorkspaceSettings} onTheme={onToggleTheme} onStudio={onOpenStudioWorkspace} />
            <Button variant="ghost" size="icon" aria-label="Search workspace" title="Search workspace" onClick={openPlanSearch}>
              <IconSearch size={17} />
            </Button>
            <DropdownMenu open={boardMenuOpen} onOpenChange={setBoardMenuOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Switch Calque Plan board"
                  className="plan-board-picker"
                >
                  <StudioSymbol studio="plan" size={22} />
                  <span>Plan</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 p-1.5 text-[12px]">
                <DropdownMenuLabel className="px-2.5 py-1.5 normal-case tracking-normal font-medium">
                  Plan boards ({planBoards.length})
                </DropdownMenuLabel>
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {planBoards.map((board) => {
                    const active = board.id === scene.id;
                    return (
                      <DropdownMenuItem
                        key={board.id}
                        onSelect={() => {
                          setBoardMenuOpen(false);
                          if (!active) onSwitchScene(board.id);
                        }}
                        className={`justify-between px-2.5 py-1.5 text-[12px] ${
                          active
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                            : 'text-[var(--velum-ink)]'
                        }`}
                      >
                        <span className="truncate">{board.title}</span>
                        {active && <IconCheck size={13} />}
                      </DropdownMenuItem>
                    );
                  })}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    setBoardMenuOpen(false);
                    onCreatePlanBoard();
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <IconPlus size={14} />
                  <span>New Plan Board</span>
                </DropdownMenuItem>
                {onPromoteBoard && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="px-2.5 py-1 normal-case tracking-normal font-medium">
                      Promote to…
                    </DropdownMenuLabel>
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
                      <span>Map Concepts in Atlas</span>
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
                  Calque Plan Overview
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="plan-breadcrumb-slash" aria-hidden="true">/</span>
            <span className="plan-breadcrumb-title truncate">{scene.title}</span>
            <StudioSyncIndicator localSaveStatus={localSaveStatus} cloudSyncStatus={cloudSyncStatus} />
          </div>
          <div className="plan-header-actions">
            <StudioFullscreen />
            <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} className="plan-linked-suite" />
            <div className="plan-brand-graph">
              <StudioBrandGraphButton allScenes={allScenes} currentStudio="plan" onJumpToScene={onSwitchScene} compact />
            </div>
            <Button variant="ghost" size="icon" className="plan-history-action" disabled={historyPastRef.current.length === 0} onClick={handleUndo} aria-label="Undo" title="Undo (Ctrl+Z / ⌘Z)">
              <Undo2 size={18} strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" className="plan-history-action" disabled={historyFutureRef.current.length === 0} onClick={handleRedo} aria-label="Redo" title="Redo">
              <Redo2 size={18} strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <Button variant="secondary" size="sm" className="plan-export-trigger" onClick={openPlanExport} data-testid="plan-export-open-btn" aria-label="Export or import plan">
              <IconDownload size={16} />
              <span>Export</span>
            </Button>
            <DropdownMenu open={headerMenuOpen} onOpenChange={setHeaderMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="More board actions">
                  <Ellipsis size={20} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="sm:hidden" onSelect={handleUndo} disabled={historyPastRef.current.length === 0}>Undo</DropdownMenuItem>
                <DropdownMenuItem className="sm:hidden" onSelect={handleRedo} disabled={historyFutureRef.current.length === 0}>Redo</DropdownMenuItem>
                <DropdownMenuItem data-testid="plan-ai-open-btn" onSelect={handleOpenAiModal}>
                  <IconSpark size={15} />
                  AI Plan
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onToggleTheme}>
                  {appTheme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
                  {appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>New item from template</DropdownMenuLabel>
                {([
                  ['epic', 'Product Epic'],
                  ['bug', 'Bug Report'],
                  ['security', 'Security Audit'],
                  ['task', 'Standard Task'],
                ] satisfies [PlanItemTemplateKind, string][]).map(([template, label]) => (
                  <DropdownMenuItem key={template} onSelect={() => handleCreateItem({ template })}>
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="plan-main">
          <div className="plan-heading">
            <div className="plan-title-row">
              <h1 className="sr-only">{scene.title}</h1>
              <div className="plan-title-field">
                <span aria-hidden="true" className="plan-title-sizer truncate">{titleDraft || 'Untitled Plan'}</span>
                <input
                  aria-label="Plan board title"
                  value={titleDraft}
                  onFocus={() => { isEditingTitleRef.current = true; }}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onBlur={() => {
                    isEditingTitleRef.current = false;
                    if (cancelTitleEditRef.current) cancelTitleEditRef.current = false;
                    else handleCommitTitle();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur();
                    if (event.key === 'Escape') {
                      event.stopPropagation();
                      cancelTitleEditRef.current = true;
                      setTitleDraft(scene.title);
                      event.currentTarget.blur();
                    }
                  }}
                  className="plan-title-input truncate"
                />
              </div>
              <Button
                variant="ghost" size="icon" className="plan-favorite"
                aria-pressed={scene.isFavorite}
                aria-label={scene.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                title={scene.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                onClick={() => onUpdateScene({ ...scene, isFavorite: !scene.isFavorite })}
              >
                <Star size={21} strokeWidth={1.75} fill={scene.isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
              </Button>
            </div>
            <div className="plan-project-actions">
            <Button variant="ghost" size="sm" aria-expanded={groupsVisible} disabled={!planState.squads.length} onClick={()=>setGroupsVisible(!groupsVisible)} className="plan-groups-toggle">
              <IconChevronDown size={14}/> Groups
            </Button>
            <Button variant="primary" size="md" onClick={() => handleCreateItem()} data-testid="plan-new-item-btn">
              <IconPlus size={15} />
              New task
            </Button>
            </div>
          </div>
          {groupsVisible && planState.squads.length > 0 && <div className="plan-squad-strip" role="group" aria-label="Filter tasks by group">
            <Button size="sm" variant="ghost" aria-pressed={squadFilter==='all'} onClick={()=>{setSquadFilter('all');setActiveSavedViewId('')}}>All tasks <span>{scheduledItems.length}</span></Button>
            {planState.squads.map(squad=><Button key={squad.id} size="sm" variant="ghost" aria-pressed={squadFilter===squad.id}
              onClick={()=>{setSquadFilter(squadFilter===squad.id?'all':squad.id);setActiveSavedViewId('')}}>
              {squad.name}<span>{scheduledItems.filter(item=>item.squadId===squad.id).length}</span>
            </Button>)}
            {triageItemsCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="plan-squad-inbox-chip"
                data-has-warning={triageHasBreach || undefined}
                data-testid="plan-squad-strip-inbox"
                aria-label={`Open inbox (${triageItemsCount} ${triageItemsCount === 1 ? 'unscheduled item' : 'unscheduled items'})`}
                onClick={() => setTriageOpen(true)}
              >
                Inbox <span>{triageItemsCount}</span>
              </Button>
            )}
          </div>}
          {localSaveStatus === 'error' && (
            <div className="plan-save-error">
              <ErrorState
                compact
                title="Plan changes could not be saved"
                message="Check that browser storage is available, then retry saving this board."
                onRetry={() => onUpdateScene({ ...scene })}
                retryLabel="Retry save"
              />
            </div>
          )}
          <Tabs
            value={planState.viewMode}
            onValueChange={(value) => {
              playTactileSound('nav');
              handleSetView(value as PlanViewMode);
            }}
            activationMode="manual"
            className="plan-view-shell"
          >
            <div className="plan-view-bar">
              <div className="plan-view-links">
                <TabsList aria-label="Plan views" className="plan-view-tabs">
                  {VIEW_TABS.map(({ id, label, shortcut, icon: Icon }) => (
                    <TabsTrigger key={id} value={id} data-testid={`plan-view-tab-${id}`} title={`${label} (${shortcut})`}>
                      <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                      {label}
                    </TabsTrigger>
                  ))}
                  {currentExtraView && (
                    <TabsTrigger value={currentExtraView.id}>{currentExtraView.label}</TabsTrigger>
                  )}
                </TabsList>
                <DropdownMenu open={viewMenuOpen} onOpenChange={setViewMenuOpen}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="plan-more-views" aria-label="More Plan views">
                      More <IconChevronDown size={14} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {MORE_VIEWS.map(({ id, label, shortcut }) => (
                      <DropdownMenuItem key={id} onSelect={() => handleSetView(id)} data-testid={`plan-view-tab-${id}`}>
                        {label}<span className="ml-auto tabular-nums text-[var(--velum-ink-muted)]">{shortcut}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="plan-view-actions">
                {analysis.conflictEdges.length > 0 ? (
                  <StudioPopover
                    open={conflictsOpen}
                    onOpenChange={setConflictsOpen}
                    align="right"
                    widthClass="w-72"
                    ariaLabel="Dependency schedule conflicts"
                    trigger={
                      <button
                        type="button"
                        data-testid="plan-conflict-banner"
                        aria-expanded={conflictsOpen}
                        aria-label={`${analysis.conflictEdges.length} ${analysis.conflictEdges.length === 1 ? 'dependency conflict' : 'dependency conflicts'}`}
                        onClick={() => setConflictsOpen((v) => !v)}
                        className="plan-conflict-trigger"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-danger)] shrink-0" />
                        <span className="font-semibold tabular-nums">
                          {analysis.conflictEdges.length}
                          <span className="plan-conflict-word"> {analysis.conflictEdges.length === 1 ? 'conflict' : 'conflicts'}</span>
                        </span>
                        <IconChevronDown size={11} className="plan-conflict-chevron opacity-70" />
                      </button>
                    }
                  >
                    <div className="p-2 space-y-2.5 text-[12px]">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[var(--velum-ink)]">
                          {analysis.conflictEdges.length} Finish-to-Start Overlap{analysis.conflictEdges.length === 1 ? '' : 's'}
                        </div>
                        <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-snug">
                          Downstream items start before an upstream blocker completes. Shift conflicted timelines forward to align dependencies.
                        </p>
                      </div>
                      <div className="flex flex-col gap-1.5 pt-1 border-t border-[var(--velum-border)]">
                        <button
                          type="button"
                          onClick={() => {
                            setConflictsOpen(false);
                            handleCascadeShiftDownstream();
                          }}
                          data-testid="plan-cascade-shift-btn"
                          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] font-medium flex items-center justify-between cursor-pointer transition-colors"
                        >
                          <span>Cascade Shift</span>
                          <span className="text-[11px] font-medium tabular-nums text-[var(--velum-ink-muted)]">
                            +{cascadePreview?.maxShiftWeeks || 1}w
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConflictsOpen(false);
                            handleCapacityAwareResolve();
                          }}
                          data-testid="plan-capacity-resolve-btn"
                          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] font-medium cursor-pointer transition-colors"
                        >
                          Capacity-Aware Leveling
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConflictsOpen(false);
                            handleAutoResolveConflicts();
                          }}
                          data-testid="plan-auto-resolve-btn"
                          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-danger)]/35 bg-[var(--velum-danger-soft)] hover:bg-[var(--velum-danger)]/15 text-[var(--velum-danger)] text-[11.5px] font-semibold cursor-pointer transition-colors"
                        >
                          Auto-Resolve All Conflicts
                        </button>
                      </div>
                    </div>
                  </StudioPopover>
                ) : <span data-testid="plan-conflicts-clear" className="sr-only">No conflicts</span>}

                <Button
                  type="button" variant="ghost" size="icon"
                  data-testid="plan-filters-toggle-btn"
                  aria-label="Filters"
                  title="Filters"
                  aria-expanded={filtersOpen}
                  aria-controls={filtersOpen ? 'plan-filter-controls' : undefined}
                  onClick={() => setFiltersOpen((value) => !value)}
                >
                  <ListFilter size={18} strokeWidth={1.75} aria-hidden="true" />
                  {hasActiveFilters && <span className="plan-filter-count tabular-nums">{filteredScheduledCount}</span>}
                </Button>
                <DropdownMenu open={moreOpsOpen} onOpenChange={setMoreOpsOpen}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid="plan-more-ops-btn" aria-label="More plan operations" title="Plan operations">
                      <Settings2 size={18} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" aria-label="More plan operations">
                    <DropdownMenuLabel className="tabular-nums" data-testid="plan-metrics-strip">
                      {hasActiveFilters ? filteredMetrics.activeItems : metrics.activeItems} active · {filteredMetrics.totalPoints} pts · {filteredMetrics.completionPct}% shipped
                    </DropdownMenuLabel>
                    <DropdownMenuItem data-testid="plan-ops-hub-btn" onSelect={() => { setOpsHubTab('updates'); setOpsHubOpen(true); }}>
                      Updates, releases and rules
                    </DropdownMenuItem>
                    <DropdownMenuItem data-testid="plan-stress-test-btn" onSelect={() => {
                      commitPlanState(injectPlanDemoStressTest(planState));
                      showToast('Triggered dependency conflict & P0 SLA breach simulation');
                    }}>
                      Simulate Schedule Conflict
                    </DropdownMenuItem>
                    {analysis.conflictEdges.length > 0 && (
                      <DropdownMenuItem onSelect={handleAutoResolveConflicts}>Auto-resolve all conflicts</DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {filtersOpen && (
              <div
                id="plan-filter-controls"
                data-testid="plan-filters-drawer"
                className="plan-filter-controls shrink-0 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-3 sm:px-4 py-1.5 flex flex-wrap items-center gap-1.5 select-none"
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
                    className="h-7 w-32 sm:w-40 pl-7 pr-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                  />
                </label>

                <Select
                  ariaLabel="Filter by squad"
                  testId="plan-squad-filter"
                  compact
                  value={squadFilter}
                  onChange={(val) => {
                    setSquadFilter(val);
                    setActiveSavedViewId('');
                  }}
                  options={[
                    { value: 'all', label: 'All squads' },
                    ...planState.squads.map((sq) => ({ value: sq.id, label: sq.name })),
                  ]}
                />

                <Select
                  ariaLabel="Filter by priority"
                  testId="plan-priority-filter"
                  compact
                  value={priorityFilter}
                  onChange={(val) => {
                    setPriorityFilter(val as PlanPriority | 'all');
                    setActiveSavedViewId('');
                  }}
                  options={[
                    { value: 'all', label: 'All priorities' },
                    ...(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => ({
                      value: p,
                      label: PLAN_PRIORITY_LABELS[p],
                    })),
                  ]}
                />

                <Select
                  ariaLabel="Filter by assignee"
                  testId="plan-owner-filter"
                  compact
                  className="max-w-[140px]"
                  value={ownerFilter}
                  onChange={(val) => {
                    setOwnerFilter(val);
                    setActiveSavedViewId('');
                  }}
                  options={[
                    { value: 'all', label: 'All owners' },
                    ...ownerOptions.map((owner) => ({ value: owner, label: owner })),
                  ]}
                />

                {hasActiveFilters && (
                  <div className="flex items-center gap-1">
                    {(planState.viewMode === 'roadmap' || planState.viewMode === 'kanban') && (
                      <button
                        type="button"
                        data-testid="plan-filter-mode-toggle"
                        title="Toggle dimming vs. hiding non-matching items"
                        onClick={() => setFilterDisplayMode((m) => (m === 'dim' ? 'hide' : 'dim'))}
                        className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
                      >
                        {filterDisplayMode === 'dim' ? 'Dim unmatched' : 'Hide unmatched'}
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="plan-filter-clear"
                      onClick={handleClearAllFilters}
                      className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap transition-colors"
                    >
                      Clear ({filteredScheduledCount})
                    </button>
                  </div>
                )}

                <div className="plan-filter-views flex items-center gap-0.5 pl-1.5 border-l border-[var(--velum-border)]">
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
              <div className="flex-1 min-h-0 flex overflow-hidden relative">
                <TabsContent value={planState.viewMode} className="plan-view-content">
                {hasActiveFilters && filteredItems.length === 0 ? (
                  <div
                    data-testid="plan-filter-empty-state"
                    className="flex-1 flex items-center justify-center p-8"
                  >
                    <EmptyState
                      className="max-w-md"
                      icon={<IconSearch size={20} />}
                      title="No tasks match active filters"
                      description="Try adjusting or resetting your search term, priority, squad, or assignee filters."
                      actionSlot={
                        <button
                          type="button"
                          data-testid="plan-reset-filters-btn"
                          onClick={handleClearAllFilters}
                          className="calque-btn-secondary !h-8 !px-4"
                        >
                          Reset Filters ×
                        </button>
                      }
                    />
                  </div>
                ) : planState.items.length === 0 || (planState.viewMode === 'roadmap' && planState.items.every((item) => item.status === 'triage')) ? (
                  <div className="plan-empty-view">
                    <EmptyState
                      className="max-w-md"
                      icon={<ChartGantt size={20} strokeWidth={1.75} />}
                      title={planState.items.length ? 'No scheduled tasks yet' : 'No tasks yet'}
                      description={planState.items.length ? 'Review incoming tasks in the inbox to add them to the roadmap.' : 'Add a task to start planning this board.'}
                      actionSlot={planState.items.length
                        ? <Button variant="secondary" onClick={() => setTriageOpen(true)}>Open inbox</Button>
                        : <Button variant="secondary" onClick={() => handleCreateItem()}>Create first task</Button>}
                    />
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
                        onSelectItem={selectItem}
                        onUpdateItem={handleUpdateItem}
                        onUpdateState={commitPlanState}
                        onToggleCriticalPath={handleToggleCriticalPath}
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
                        onSelectItem={selectItem}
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
                        onSelectItem={selectItem}
                        onAutoResolve={handleAutoResolveConflicts}
                      />
                    )}

                    {planState.viewMode === 'table' && (
                      <PlanTableView
                        state={planState}
                        items={filteredItems}
                        analysis={analysis}
                        selectedItemId={selectedItemId}
                        onSelectItem={selectItem}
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
                        onSelectItem={selectItem}
                        onUpdateItem={handleUpdateItem}
                        onPromoteTopScored={handlePromoteTopScored}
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
                        onSelectItem={selectItem}
                      />
                    )}
                  </>
                )}
              </TabsContent>

              {/* FLOATING BULK TRIAGE / ACTIONS BAR */}
              {multiSelectedIds.size >= 2 && (
                <div
                  data-testid="plan-floating-bulk-bar"
                  className="plan-bulk-bar fixed bottom-6 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-[10px] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l3)] border border-[var(--velum-border-strong)] flex items-center gap-2.5 text-[12px] velum-animate-in"
                >
                  <span className="font-semibold tabular-nums">{multiSelectedIds.size} selected</span>
                  <div className="h-4 w-px bg-[var(--velum-border)]" />
                  <div className="flex items-center gap-1">
                    <span className="text-[var(--velum-ink-muted)] text-[11px]">Priority:</span>
                    {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          const ids = Array.from(multiSelectedIds);
                          handleBulkUpdateItems(ids, { priority: p });
                          showToast(`Updated ${ids.length} ${ids.length === 1 ? 'item' : 'items'} to ${p.toUpperCase()}`);
                        }}
                        className="px-2 py-0.5 rounded-[5px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] font-mono text-[11px] uppercase cursor-pointer"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <div className="h-4 w-px bg-[var(--velum-border)]" />
                  <div className="flex items-center gap-1">
                    <span className="text-[var(--velum-ink-muted)] text-[11px]">Status:</span>
                    {(['planned', 'in_progress', 'review', 'shipped'] as PlanStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          const ids = Array.from(multiSelectedIds);
                          handleBulkUpdateItems(ids, { status: st });
                          showToast(`Moved ${ids.length} ${ids.length === 1 ? 'item' : 'items'} to ${PLAN_STATUS_LABELS[st]}`);
                        }}
                        className="px-2 py-0.5 rounded-[5px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[11px] cursor-pointer"
                      >
                        {PLAN_STATUS_LABELS[st]}
                      </button>
                    ))}
                  </div>
                  <div className="h-4 w-px bg-[var(--velum-border)]" />
                  <button
                    type="button"
                    onClick={() => handleBulkDeleteItems(Array.from(multiSelectedIds))}
                    className="px-2.5 py-1 rounded-[6px] bg-[var(--velum-danger)] text-white font-medium text-[11px] cursor-pointer hover:opacity-90"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setMultiSelectedIds(new Set())}
                    className="p-1 hover:bg-[var(--velum-surface-muted)] rounded-[6px] cursor-pointer"
                    aria-label="Clear selection"
                  >
                    <IconClose size={13} />
                  </button>
                </div>
              )}

              {/* RIGHT INSPECTOR SLIDE-OVER DRAWER */}
              <PlanItemInspector
                item={selectedItem}
                state={planState}
                analysis={analysis}
                allScenes={allScenes}
                onClose={closeItemInspector}
                onUpdate={(patch) => selectedItem && handleUpdateItem(selectedItem.id, patch)}
                onUpdateAnyItem={handleUpdateItem}
                onPromoteSubtask={handlePromoteSubtask}
                onDelete={() => selectedItem && handleDeleteItem(selectedItem.id)}
                onOpenLinkedScene={(linkedId) => onSwitchScene(linkedId)}
              />

              {/* TRANSIENT ACTION TOAST WITH UNDO */}
              {toastMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="plan-toast"
                  className="plan-toast fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[10px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-medium shadow-[var(--shadow-l3)] flex items-center gap-3"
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
                      className="px-2 py-0.5 rounded-[5px] bg-white/15 hover:bg-white/25 text-[11px] font-semibold cursor-pointer"
                    >
                      Undo
                    </button>
                  )}
                </div>
              )}
              </div>
          </Tabs>
        </main>
      </div>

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
      <Dialog open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DialogContent
          hideCloseButton
          size="lg"
          aria-labelledby="plan-ai-modal-title"
          data-testid="plan-ai-modal"
          className="max-w-xl rounded-[10px] p-0 max-h-[86vh] oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <CalqueAiOrb stirring={aiLoading} size={22} />
              <div>
                <DialogTitle id="plan-ai-modal-title" className="text-[14.5px] font-semibold">
                  AI Co-Planner — Initiative Breakdown
                </DialogTitle>
                <DialogDescription className="text-[12px] text-[var(--velum-ink-muted)]">
                  Decompose an objective into dependency-linked epics, RICE scores, and subtasks.
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              aria-label="Close AI Co-Planner"
              className="w-7 h-7 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
            >
              <IconClose size={14} />
            </button>
          </div>

          <form onSubmit={handleGenerateAiPlan} className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="sm:col-span-3 block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                    Initiative objective
                  </span>
                  <input
                    type="text"
                    required
                    data-testid="plan-ai-goal-input"
                    value={aiGoalInput}
                    onChange={(e) => setAiGoalInput(e.target.value)}
                    placeholder="e.g. Zero-Downtime Postgres Sharding"
                    className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3 py-2 text-[13px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                    Start week
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={aiStartWeek}
                    onChange={(e) => setAiStartWeek(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3 py-2 text-[13px] font-mono"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--velum-ink-muted)]">
                  Starts {formatWeekLabel(aiStartWeek, planState.quarterStartIso)} · Auto-links Finish-to-Start blockers
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateLocalBlueprint}
                    className="calque-btn-secondary !h-8"
                  >
                    Offline Blueprint
                  </button>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    aria-busy={aiLoading}
                    data-testid="plan-ai-generate-btn"
                    className="calque-btn-primary !h-8 !px-3.5 disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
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

              {aiError && (
                <ErrorState
                  compact
                  title="AI Co-Planner failed"
                  message={`${aiError} You can retry or use Offline Blueprint above.`}
                  onRetry={() => void handleGenerateAiPlan()}
                  retrying={aiLoading}
                />
              )}

              {aiPreviewItems.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                    <span>Preview ({aiPreviewItems.length} linked work items)</span>
                    {aiSourceLabel && <span>{aiSourceLabel}</span>}
                  </div>
                  <div className="rounded-[8px] border border-[var(--velum-border)] divide-y divide-[var(--velum-border)]">
                    {aiPreviewItems.map((it) => {
                      const sq = planState.squads.find((s) => s.id === it.squadId);
                      return (
                        <div key={it.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12.5px]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-[var(--velum-ink-muted)]">{it.key}</span>
                              <span className="font-semibold truncate">{it.title}</span>
                            </div>
                            <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                              {sq?.name || 'Squad'} · {formatWeekLabel(it.startWeek, planState.quarterStartIso)} ({it.durationWeeks}w) · {it.points} pts · {PLAN_STATUS_LABELS[it.status]}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium capitalize text-[var(--velum-ink-muted)] shrink-0">
                            {it.kind}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--velum-border)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="calque-btn-secondary !h-8 !px-3.5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={aiPreviewItems.length === 0}
                  onClick={handleInsertAiItems}
                  data-testid="plan-ai-insert-btn"
                  className="calque-btn-primary !h-8 !px-3.5 disabled:opacity-40"
                >
                  Insert {aiPreviewItems.length} {aiPreviewItems.length === 1 ? 'Item' : 'Items'} into Plan
                </button>
              </div>
            </form>
        </DialogContent>
      </Dialog>

      {/* EXPORT / IMPORT / STAKEHOLDER ROADMAP MODAL */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent
          hideCloseButton
          size="md"
          aria-labelledby="plan-export-modal-title"
          data-testid="plan-export-modal"
          className="max-w-lg rounded-[10px] p-0 oc-floating-paper"
        >
          <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 shrink-0">
            <div>
              <DialogTitle id="plan-export-modal-title" className="text-[14.5px] font-semibold">
                Export, Import &amp; Stakeholder Roadmap
              </DialogTitle>
              <DialogDescription className="text-[12px] text-[var(--velum-ink-muted)]">
                Round-trip CSV schedules, share a stakeholder-safe roadmap brief, or download JSON.
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              aria-label="Close export modal"
              className="w-7 h-7 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
            >
              <IconClose size={14} />
            </button>
          </div>

          <div className="p-5 space-y-4 text-[13px] overflow-y-auto velum-thin-scroll">
              {/* CSV Export & Import */}
              <div className="rounded-[8px] border border-[var(--velum-border)] p-4 space-y-3">
                <div className="font-semibold">CSV Schedule Sync (includes RICE &amp; ARR)</div>
                <p className="text-[12px] text-[var(--velum-ink-muted)]">
                  Export all {planState.items.length} work items to spreadsheets or import rows directly into this roadmap.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    data-testid="plan-export-csv-btn"
                    className="calque-btn-primary !h-8"
                  >
                    <IconDownload size={13} />
                    <span>Download CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => csvFileInputRef.current?.click()}
                    data-testid="plan-import-csv-btn"
                    className="calque-btn-secondary !h-8"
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
                  <p className="text-[12px] font-mono text-[var(--velum-pine)]">
                    {importFeedback}
                  </p>
                )}
              </div>

              {/* Markdown Executive / Stakeholder Digest */}
              <div className="rounded-[8px] border border-[var(--velum-border)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold">Roadmap Digest (Markdown)</div>
                  <CalqueCheckbox
                    checked={stakeholderSafeExport}
                    onChange={(next) => {
                      playTactileSound('tick');
                      setStakeholderSafeExport(next);
                    }}
                    label="Stakeholder-safe (hide points & triage)"
                    className="text-[11.5px]"
                  />
                </div>
                <p className="text-[12px] text-[var(--velum-ink-muted)]">
                  {stakeholderSafeExport
                    ? 'Generates a clean executive milestone brief hiding internal story points, triage queue, and bug tickets.'
                    : 'Includes completion %, critical path duration, schedule conflicts, RICE scores, and customer ARR.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMarkdownDigest}
                    data-testid="plan-copy-digest-btn"
                    className="calque-btn-secondary !h-8"
                  >
                    {digestCopied ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{digestCopied ? 'Copied Digest' : 'Copy Markdown'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdownDigest}
                    className="calque-btn-secondary !h-8"
                  >
                    <IconDownload size={13} />
                    <span>Download .md</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="calque-btn-secondary !h-8"
                  >
                    Download JSON
                  </button>
                </div>
              </div>
            </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
