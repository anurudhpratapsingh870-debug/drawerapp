/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import type { User } from 'firebase/auth';
import {
  ensureUserWorkspace,
  loadWorkspaceSnapshot,
  saveCloudScene,
  deleteCloudScene,
  saveCloudFolder,
  deleteCloudFolder,
  saveCloudLibrary,
  createCloudVersionSnapshot,
  saveCloudComment,
  deleteCloudComment,
  saveWorkspaceMember,
  deleteWorkspaceMember,
  updateWorkspacePolicies,
  publishPublicShare,
  fetchPublicShare,
  subscribeToSceneDetails,
  loadFirebaseModule,
  subscribeToAuthState,
  loadCloudWorkflowsAndMemory,
  saveCloudWorkflow,
  deleteCloudWorkflow,
  saveCloudMemoryEntry,
  deleteCloudMemoryEntry,
  loadUserPreferences,
  saveUserPreferences,
} from './services/lazyCloudWorkspace';
import {
  fetchGovernanceFromServer,
  fetchWorkspaceFromServer,
  inviteMemberOnServer,
  removeMemberOnServer,
  saveWorkspaceToServer,
  updateMemberRoleOnServer,
  GovernanceMutationResult,
} from './services/workspaceApi';
import {
  authorizedFetch,
  getActiveWorkspaceMemberId,
  registerFirebaseTokenGetter,
  setActiveWorkspaceMemberId,
} from './services/clientAuth';
import {
  SceneDocument,
  WorkspaceFolder,
  LibraryComponent,
  WorkspaceMember,
  UILanguageCode,
  ExcalidrawElement,
  SceneVersionSnapshot,
  CommentThread,
  LocalSaveStatus,
  SubAppId,
} from './types/excalidraw';
import {
  INITIAL_SCENES,
  INITIAL_FOLDERS,
  INITIAL_LIBRARIES,
  VelumTemplateId,
  createTemplateSceneElements,
} from './data/seedWorkspace';
import {
  SUB_APP_DEFINITIONS,
  resolveSceneSubApp,
  subAppToComplexityMode,
} from './utils/subAppEngine';
import { MODE_AESTHETIC_PRESETS } from './utils/workspaceModeEngine';
import { createExcalidrawElement } from './utils/excalidrawEngine';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  MarketingNavbar,
  MarketingFooter,
  ActiveAppView,
} from './components/MarketingChrome';
import { VelumSuiteLanding } from './components/landing/VelumSuiteLanding';
import {
  CATALOG_APP_SPECS,
  CatalogAppId,
  createCatalogStarterElements,
} from './data/catalogAppSpecs';
import {
  FileEditorRouteMode,
  SettingsRouteTab,
  WorkspaceProductLens,
  buildUrlForRoute,
  isAppWorkspaceView,
  productViewToSubApp,
  resolveRouteFromLocation,
  subAppToProductView,
} from './utils/suiteRouting';
import {
  type AiSessionRecord,
  loadAiSessions,
  saveAiSessions,
} from './utils/aiWorkspaceEngine';
import type {
  AiPresetRecord,
  CustomStyleRecord,
} from './utils/eraserAiPlatformEngine';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './components/pages/workspacePageTypes';
import type { CrossAppBridgeId } from './utils/crossAppBridgeEngine';
import { OfflineIndicator } from './components/PWAInstallControl';
import {
  applyThemeToDocument,
  readSavedThemePreference,
  readSystemPrefersDark,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
} from './utils/themePreference';
import { CalqueToastProvider, emitCalqueToast } from './components/ui/CalqueToast';
import { playTactileSound } from './utils/tactileSound';
import type {
  CanvasTemplateCategory,
  CanvasTemplateDefinition,
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  TemplateStartVariant,
} from './utils/canvasTemplates';
import { CanvasGridStyle } from './types/excalidraw';
import {
  loadFullVaultFromIndexedDB,
  saveSceneToVault,
  saveAllScenesToVault,
  deleteSceneFromVault,
  saveVaultMeta,
  loadRecentColors,
  serializeVaultBackup,
  parseVaultBackup,
  estimateVaultSizeBytes,
  formatStorageBytes,
  validateAndQuarantineScenes,
  exportAllCheckpointsFromVault,
  importCheckpointsToVault,
  sanitizeSceneElements,
} from './utils/offlineVault';
import {
  decodeBoardFromUrlHash,
  OFFLINE_URL_HASH_PREFIX,
} from './utils/canvasFlowEngine';
import { parseImportedFileToElements, searchScenesDeep } from './utils/usabilityEngine';
import { buildCuratedTechnicalPacks } from './utils/excalidrawLib';
import {
  BoardShareUpdate,
  WorkspacePlanTier,
  importUniversalWorkspaceFile,
  installCommunityLibraryPack,
  removeCommunityLibraryPack,
  routeTargetSceneForSubApp,
} from './utils/workspaceHubEngine';
import { INITIAL_PROJECT_SPACES, ProjectSpace } from './utils/projectSpacesEngine';
import { SEED_SUITE_NOTIFICATIONS, SuiteNotification } from './utils/notificationInboxEngine';
import {
  type AiSpeedProfile,
  loadAiSpeedProfile,
  normalizeAiSpeedProfile,
  saveAiSpeedProfile,
} from './utils/aiProviderLayer';
import {
  type ProjectMemoryEntry,
  loadProjectMemory,
  saveProjectMemory,
} from './utils/projectMemoryEngine';
import {
  type ReusableWorkflowSkill,
  loadCustomWorkflows,
  saveCustomWorkflows,
} from './utils/workflowSkillEngine';
import {
  mergeCustomWorkflows,
  mergeMemoryEntries,
  mergeWorkspacePreferences,
} from './utils/workspaceSyncMerge';
import {
  applyActiveBrandCssVars,
  loadUnifiedGraphState,
  subscribeUnifiedGraphState,
} from './utils/unifiedGraphEngine';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 3,
  delayMs = 800
): React.LazyExoticComponent<T> {
  return lazy(() => {
    return new Promise<{ default: T }>((resolve, reject) => {
      const attempt = (count: number) => {
        factory()
          .then(resolve)
          .catch((err: unknown) => {
            if (count > 0) {
              setTimeout(() => attempt(count - 1), delayMs);
            } else {
              const retryKey = 'velum_lazy_reload_ts';
              const lastReload = Number(sessionStorage.getItem(retryKey) || 0);
              const now = Date.now();
              if (typeof window !== 'undefined' && now - lastReload > 15000) {
                sessionStorage.setItem(retryKey, String(now));
                window.location.reload();
                return;
              }
              reject(err);
            }
          });
      };
      attempt(retries);
    });
  });
}

const WorkspaceDashboard = lazyWithRetry(() =>
  import('./components/WorkspaceDashboard').then((m) => ({ default: m.WorkspaceDashboard }))
);
const WhiteboardEditor = lazyWithRetry(() =>
  import('./components/WhiteboardEditor').then((m) => ({ default: m.WhiteboardEditor }))
);
const PlanStudioApp = lazyWithRetry(() =>
  import('./components/plan/PlanStudioApp').then((m) => ({ default: m.PlanStudioApp }))
);
const FrameStudioApp = lazyWithRetry(() =>
  import('./components/frame/FrameStudioApp').then((m) => ({ default: m.FrameStudioApp }))
);
const FlowStudioApp = lazyWithRetry(() =>
  import('./components/flow/FlowStudioApp').then((m) => ({ default: m.FlowStudioApp }))
);
const AtlasStudioApp = lazyWithRetry(() =>
  import('./components/atlas/AtlasStudioApp').then((m) => ({ default: m.AtlasStudioApp }))
);
const DeckStudioApp = lazyWithRetry(() =>
  import('./components/deck/DeckStudioApp').then((m) => ({ default: m.DeckStudioApp }))
);
const DeckLiveAudiencePage = lazyWithRetry(() =>
  import('./components/deck/DeckPublicRoutes').then((m) => ({ default: m.DeckLiveAudiencePage }))
);
const DeckReviewRoomPage = lazyWithRetry(() =>
  import('./components/deck/DeckPublicRoutes').then((m) => ({ default: m.DeckReviewRoomPage }))
);
const InteractiveEmbedViewer = lazyWithRetry(() =>
  import('./components/embed/InteractiveEmbedViewer').then((m) => ({ default: m.InteractiveEmbedViewer }))
);
const SketchProductLanding = lazyWithRetry(() =>
  import('./components/landing/SketchProductLanding').then((m) => ({ default: m.SketchProductLanding }))
);
const WorkshopProductLanding = lazyWithRetry(() =>
  import('./components/landing/WorkshopProductLanding').then((m) => ({ default: m.WorkshopProductLanding }))
);
const ArchitectProductLanding = lazyWithRetry(() =>
  import('./components/landing/ArchitectProductLanding').then((m) => ({ default: m.ArchitectProductLanding }))
);
const CatalogAppLandingView = lazyWithRetry(() =>
  import('./components/landing/CatalogAppLandingView').then((m) => ({ default: m.CatalogAppLandingView }))
);
const PricingMarketingView = lazyWithRetry(() =>
  import('./components/MarketingViews').then((m) => ({ default: m.PricingMarketingView }))
);
const RoadmapMarketingView = lazyWithRetry(() =>
  import('./components/MarketingViews').then((m) => ({ default: m.RoadmapMarketingView }))
);
const StudioStyleDrawer = lazyWithRetry(() =>
  import('./components/StudioStyleDrawer').then((m) => ({ default: m.StudioStyleDrawer }))
);
const ShortcutsModal = lazyWithRetry(() =>
  import('./components/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal }))
);
const NewCanvasTemplateModal = lazyWithRetry(() =>
  import('./components/NewCanvasTemplateModal').then((m) => ({ default: m.NewCanvasTemplateModal }))
);
const SuitePipelineModal = lazyWithRetry(() =>
  import('./components/SuitePipelineModal').then((m) => ({ default: m.SuitePipelineModal }))
);
const StudioAiCopilotModal = lazyWithRetry(() =>
  import('./components/StudioAiCopilotModal').then((m) => ({ default: m.StudioAiCopilotModal }))
);
const WorkspaceHomePage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceHomePage').then((m) => ({ default: m.WorkspaceHomePage }))
);
const WorkspaceFilesPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceFilesPage').then((m) => ({ default: m.WorkspaceFilesPage }))
);
const WorkspaceProjectsPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceProjectsPage').then((m) => ({ default: m.WorkspaceProjectsPage }))
);
const WorkspaceAiPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceAiPage').then((m) => ({ default: m.WorkspaceAiPage }))
);
const WorkspaceTemplatesPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceTemplatesPage').then((m) => ({ default: m.WorkspaceTemplatesPage }))
);
const WorkspaceLibraryPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceLibraryPage').then((m) => ({ default: m.WorkspaceLibraryPage }))
);
const WorkspaceStylesPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceStylesPage').then((m) => ({ default: m.WorkspaceStylesPage }))
);
const WorkspaceIntegrationsPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceIntegrationsPage').then((m) => ({ default: m.WorkspaceIntegrationsPage }))
);
const WorkspaceSettingsPage = lazyWithRetry(() =>
  import('./components/pages/WorkspaceSettingsPage').then((m) => ({ default: m.WorkspaceSettingsPage }))
);

const DEFAULT_WORKSPACE_STYLES: CustomStyleRecord[] = [
  {
    id: 'style_technical_editorial',
    name: 'Technical Editorial',
    description: 'Clean hairline strokes, calm alabaster containers, and crisp elbow routing.',
    isDefault: true,
    brief:
      'Use crisp 1.5px hairline borders, restrained semantic fills, clean sans-serif typography, dashed group containers, and orthogonal elbow connectors.',
    palette: [
      { name: 'Service', borderOrIcon: '#2563eb', shapeFill: '#eff6ff', groupFill: '#f8fafc' },
      { name: 'Data Store', borderOrIcon: '#059669', shapeFill: '#ecfdf5', groupFill: '#f0fdf4' },
      { name: 'Async / Queue', borderOrIcon: '#d97706', shapeFill: '#fffbeb', groupFill: '#fefce8' },
    ],
    defaults: {
      shape: {
        corners: 'rounded',
        borderStyle: 'solid',
        borderWidth: 1.5,
        align: 'center',
        iconSize: 'md',
        typeface: 'clean',
        fontSize: 'md',
      },
      group: {
        borderStyle: 'dashed',
        align: 'left',
        typeface: 'clean',
        fontSize: 'sm',
      },
      relationship: {
        connectorStyle: 'elbow',
        lineStyle: 'solid',
        lineWidth: 1.5,
        endArrowhead: 'arrow',
        typeface: 'clean',
      },
    },
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'style_blueprint_mono',
    name: 'Blueprint Mono',
    description: 'High-contrast engineering schematics suited for RFCs and dark presentations.',
    isDefault: false,
    brief:
      'Prefer monospace technical labels, sharp corner geometry, subtle slate borders, and explicit protocol annotations on every relationship arrow.',
    palette: [
      { name: 'Compute', borderOrIcon: '#4f46e5', shapeFill: '#eef2ff', groupFill: '#f8fafc' },
      { name: 'Edge / Security', borderOrIcon: '#dc2626', shapeFill: '#fef2f2', groupFill: '#fff5f5' },
      { name: 'Observability', borderOrIcon: '#0f766e', shapeFill: '#f0fdfa', groupFill: '#f4fbfa' },
    ],
    defaults: {
      shape: {
        corners: 'sharp',
        borderStyle: 'solid',
        borderWidth: 1.5,
        align: 'left',
        iconSize: 'sm',
        typeface: 'mono',
        fontSize: 'sm',
      },
      group: {
        borderStyle: 'solid',
        align: 'left',
        typeface: 'mono',
        fontSize: 'sm',
      },
      relationship: {
        connectorStyle: 'elbow',
        lineStyle: 'solid',
        lineWidth: 1.5,
        endArrowhead: 'triangle',
        typeface: 'mono',
      },
    },
    updatedAt: new Date().toISOString(),
  },
];

function StudioSuspenseFallback({ label }: { label: string }) {
  return (
    <div
      data-testid="studio-suspense-fallback"
      aria-label={`Loading ${label}`}
      className="min-h-screen w-full flex flex-col bg-[#fcfbf9] dark:bg-[#0f1013] text-[#242424] dark:text-[#f6f6f6]"
    >
      <div className="h-11 px-4 border-b border-[#ececec] dark:border-[#22252d] bg-[#ffffff] dark:bg-[#181a1f] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-5 h-5 rounded-[4px] oc-skel-bar" />
          <div className="w-28 h-3 rounded-[3px] oc-skel-bar" />
        </div>
        <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#666666] dark:text-[#989da8]">
          {label}
        </div>
        <div className="flex items-center gap-2">
          <div className="w-14 h-6 rounded-[6px] oc-skel-bar" />
          <div className="w-16 h-6 rounded-[6px] oc-skel-bar" />
        </div>
      </div>
      <div className="flex-1 flex min-h-0">
        <div className="hidden md:flex w-60 p-4 border-r border-[#ececec] dark:border-[#22252d] bg-[#fdfdfd] dark:bg-[#131418] flex-col gap-2.5 shrink-0">
          <div className="h-7 rounded-[5px] oc-skel-bar" />
          <div className="h-5 w-3/4 rounded-[3px] oc-skel-bar mt-2" />
          <div className="h-5 w-5/6 rounded-[3px] oc-skel-bar" />
          <div className="h-5 w-2/3 rounded-[3px] oc-skel-bar" />
        </div>
        <div className="flex-1 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 content-start">
          <div className="h-32 rounded-[10px] border border-[#ececec] dark:border-[#22252d] bg-[#ffffff] dark:bg-[#181a1f] oc-skel-bar" />
          <div className="h-32 rounded-[10px] border border-[#ececec] dark:border-[#22252d] bg-[#ffffff] dark:bg-[#181a1f] oc-skel-bar" />
          <div className="h-32 rounded-[10px] border border-[#ececec] dark:border-[#22252d] bg-[#ffffff] dark:bg-[#181a1f] oc-skel-bar" />
        </div>
      </div>
    </div>
  );
}

const LEGACY_STORAGE_KEY_SCENES = 'velum_studio_scenes_v5';
const LEGACY_STORAGE_KEY_FOLDERS = 'velum_studio_folders_v4';
const LEGACY_STORAGE_KEY_LIBS = 'velum_studio_libs_v4';
const LEGACY_STORAGE_KEY_MEMBERS = 'velum_studio_members_v2';
const STORAGE_KEY_LAST_SCENE = 'velum_last_active_scene_v1';
const STORAGE_KEY_LAST_VIEW = 'velum_last_view_v1';
const STORAGE_KEY_RETURNING = 'velum_returning_user_v1';
const STORAGE_KEY_PLAN = 'velum_workspace_plan_v1';
const STORAGE_KEY_LOCAL_MEMBERS = 'velum_local_members_v1';

/**
 * Ensures legacy single-board vaults (which previously only had scene_cloud_arch)
 * also include starter Sketch & Workshop boards when none exist for those studios.
 */
function ensureMultiStudioStarters(loadedScenes: SceneDocument[]): SceneDocument[] {
  const result = [...loadedScenes];
  const hasSketch = result.some((s) => resolveSceneSubApp(s) === 'sketch');
  const hasWorkshop = result.some((s) => resolveSceneSubApp(s) === 'workshop');
  const hasArchitect = result.some((s) => resolveSceneSubApp(s) === 'architect');

  if (!hasSketch) {
    const starter = INITIAL_SCENES.find((s) => resolveSceneSubApp(s) === 'sketch');
    if (starter && !result.some((s) => s.id === starter.id)) {
      result.push(starter);
    }
  }
  if (!hasWorkshop) {
    const starter = INITIAL_SCENES.find((s) => resolveSceneSubApp(s) === 'workshop');
    if (starter && !result.some((s) => s.id === starter.id)) {
      result.push(starter);
    }
  }
  if (!hasArchitect) {
    const starter = INITIAL_SCENES.find((s) => resolveSceneSubApp(s) === 'architect');
    if (starter && !result.some((s) => s.id === starter.id)) {
      result.push(starter);
    }
  }
  return result;
}

function AppShell() {
  const initialResolvedRoute = resolveRouteFromLocation(
    window.location.pathname,
    window.location.search,
    window.location.hash,
    OFFLINE_URL_HASH_PREFIX
  );

  const [activeView, setActiveView] = useState<ActiveAppView>(initialResolvedRoute.view);
  const [activeResourceId, setActiveResourceId] = useState<string>(
    initialResolvedRoute.resourceId || ''
  );
  const [editorRouteMode, setEditorRouteMode] = useState<FileEditorRouteMode>(
    initialResolvedRoute.editorMode || 'split'
  );
  const [settingsRouteTab, setSettingsRouteTab] = useState<SettingsRouteTab>(
    initialResolvedRoute.settingsTab || 'workspace'
  );
  const [aiSessions, setAiSessions] = useState<AiSessionRecord[]>(() => loadAiSessions());
  const [customStyles, setCustomStyles] = useState<CustomStyleRecord[]>(() => {
    try {
      const raw = localStorage.getItem('calque_workspace_styles_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as CustomStyleRecord[];
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_WORKSPACE_STYLES;
  });
  const [activeStyleId, setActiveStyleId] = useState<string>(() => {
    try {
      return localStorage.getItem('calque_active_style_id_v1') || DEFAULT_WORKSPACE_STYLES[0].id;
    } catch {
      return DEFAULT_WORKSPACE_STYLES[0].id;
    }
  });
  const [aiPresets] = useState<AiPresetRecord[]>([]);
  const [workspaceLens, setWorkspaceLens] = useState<WorkspaceProductLens>(
    initialResolvedRoute.workspaceLens
  );
  const activeSceneIdRef = useRef<string>('');

  const handleUpdateAiSessions = useCallback((next: AiSessionRecord[]) => {
    setAiSessions(next);
    saveAiSessions(next);
  }, []);

  const handleSaveStyle = useCallback((style: CustomStyleRecord) => {
    setCustomStyles((prev) => {
      const exists = prev.some((s) => s.id === style.id);
      const next = exists ? prev.map((s) => (s.id === style.id ? style : s)) : [style, ...prev];
      try {
        localStorage.setItem('calque_workspace_styles_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleApplyStyleToWorkspace = useCallback((style: CustomStyleRecord) => {
    setActiveStyleId(style.id);
    try {
      localStorage.setItem('calque_active_style_id_v1', style.id);
    } catch {
      // ignore storage errors
    }
    emitCalqueToast({ message: `Active workspace style set to ${style.name}`, tone: 'success' });
  }, []);

  const scrollToHashTarget = useCallback((hash?: string) => {
    if (!hash) return;
    const id = hash.replace(/^#/, '');
    if (!id) return;
    window.setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 90);
  }, []);

  const navigateToView = useCallback(
    (
      view: ActiveAppView,
      options?: {
        workspaceLens?: WorkspaceProductLens;
        subApp?: SubAppId;
        sceneId?: string;
        resourceId?: string;
        editorMode?: FileEditorRouteMode;
        settingsTab?: SettingsRouteTab;
        hash?: string;
        replace?: boolean;
      }
    ) => {
      const activeMatch = scenesRef.current.find((s) => s.id === activeSceneIdRef.current);
      const inferredSubApp: SubAppId =
        options?.subApp ??
        (activeMatch
          ? resolveSceneSubApp(activeMatch)
          : workspaceLens !== 'all'
          ? workspaceLens
          : 'sketch');

      const productLens = productViewToSubApp(view);
      const nextLens =
        options?.workspaceLens ??
        (productLens
          ? productLens
          : view === 'editor'
          ? inferredSubApp
          : view === 'workspace'
          ? workspaceLens
          : 'all');

      if (view === 'workspace' || view === 'editor' || options?.workspaceLens !== undefined) {
        setWorkspaceLens(nextLens);
      }
      if (options?.resourceId !== undefined) {
        setActiveResourceId(options.resourceId);
      } else if (view !== 'app-project-detail' && view !== 'app-folder-detail' && view !== 'app-file-editor') {
        setActiveResourceId('');
      }
      if (options?.editorMode) {
        setEditorRouteMode(options.editorMode);
      }
      if (options?.settingsTab) {
        setSettingsRouteTab(options.settingsTab);
      }
      setActiveView(view);

      try {
        const nextUrl = buildUrlForRoute(view, {
          workspaceLens: nextLens,
          subApp: view === 'editor' ? inferredSubApp : options?.subApp,
          sceneId:
            view === 'editor' || view === 'app-file-editor'
              ? options?.sceneId ?? options?.resourceId ?? (activeSceneIdRef.current || undefined)
              : undefined,
          resourceId: options?.resourceId,
          editorMode: options?.editorMode,
          settingsTab: options?.settingsTab,
          hash: options?.hash,
        });
        const currentUrl =
          window.location.pathname + window.location.search + window.location.hash;
        if (currentUrl !== nextUrl) {
          if (options?.replace) {
            window.history.replaceState(null, '', nextUrl);
          } else {
            window.history.pushState(null, '', nextUrl);
          }
        }
      } catch {
        // ignore restricted history environments
      }

      if (options?.hash) {
        scrollToHashTarget(options.hash);
      }
    },
    [scrollToHashTarget, workspaceLens]
  );

  useEffect(() => {
    try {
      if (initialResolvedRoute.isFallback) {
        window.history.replaceState(null, '', '/');
      } else if (initialResolvedRoute.hash) {
        const canonical = buildUrlForRoute(initialResolvedRoute.view, {
          workspaceLens: initialResolvedRoute.workspaceLens,
          subApp: initialResolvedRoute.subApp,
          hash: initialResolvedRoute.hash,
        });
        const currentUrl =
          window.location.pathname + window.location.search + window.location.hash;
        if (currentUrl !== canonical) {
          window.history.replaceState(null, '', canonical);
        }
        scrollToHashTarget(initialResolvedRoute.hash);
      }
    } catch {
      // ignore restricted history environments
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const resolved = resolveRouteFromLocation(
        window.location.pathname,
        window.location.search,
        window.location.hash,
        OFFLINE_URL_HASH_PREFIX
      );
      setActiveView(resolved.view);
      setActiveResourceId(resolved.resourceId || '');
      if (resolved.editorMode) setEditorRouteMode(resolved.editorMode);
      if (resolved.settingsTab) setSettingsRouteTab(resolved.settingsTab);
      setWorkspaceLens(resolved.workspaceLens);
      if (resolved.view === 'editor' || resolved.view === 'app-file-editor') {
        if (resolved.sceneId && scenesRef.current.some((s) => s.id === resolved.sceneId)) {
          setActiveSceneId(resolved.sceneId);
        } else if (resolved.subApp) {
          const targetId = routeTargetSceneForSubApp(scenesRef.current, resolved.subApp);
          if (targetId) {
            setActiveSceneId(targetId);
          }
        }
      } else if (resolved.hash) {
        scrollToHashTarget(resolved.hash);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [scrollToHashTarget]);

  const [lang, setLang] = useState<UILanguageCode>('EN');
  const [appTheme, setAppTheme] = useState<'light' | 'dark'>(() => {
    const resolved = resolveInitialTheme(readSavedThemePreference(), readSystemPrefersDark());
    return resolved.theme;
  });

  useEffect(() => {
    applyThemeToDocument(appTheme);
  }, [appTheme]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => {
      const domDark = document.documentElement.classList.contains('dark');
      setAppTheme((prev) => {
        const next = domDark ? 'dark' : 'light';
        return prev === next ? prev : next;
      });
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = (e: MediaQueryListEvent) => {
      const saved = readSavedThemePreference();
      if (saved !== 'dark' && saved !== 'light') {
        setAppTheme(e.matches ? 'dark' : 'light');
      }
    };
    mq.addEventListener('change', onSchemeChange);
    return () => mq.removeEventListener('change', onSchemeChange);
  }, []);

  const [aiSpeedProfile, setAiSpeedProfile] = useState<AiSpeedProfile>(() => loadAiSpeedProfile());
  const [memoryEntries, setMemoryEntries] = useState<ProjectMemoryEntry[]>(() => loadProjectMemory());
  const [customWorkflows, setCustomWorkflows] = useState<ReusableWorkflowSkill[]>(() =>
    loadCustomWorkflows()
  );

  const memoryEntriesRef = useRef(memoryEntries);
  memoryEntriesRef.current = memoryEntries;
  const customWorkflowsRef = useRef(customWorkflows);
  customWorkflowsRef.current = customWorkflows;
  const appThemeRef = useRef(appTheme);
  appThemeRef.current = appTheme;
  const aiSpeedProfileRef = useRef(aiSpeedProfile);
  aiSpeedProfileRef.current = aiSpeedProfile;

  useEffect(() => {
    saveProjectMemory(memoryEntries);
  }, [memoryEntries]);

  useEffect(() => {
    saveCustomWorkflows(customWorkflows);
  }, [customWorkflows]);

  useEffect(() => {
    saveAiSpeedProfile(aiSpeedProfile);
  }, [aiSpeedProfile]);

  useEffect(() => {
    const syncBrandVars = () => {
      const state = loadUnifiedGraphState();
      const kit = state.brandKits.find((k) => k.id === state.activeBrandKitId) || state.brandKits[0];
      if (kit) applyActiveBrandCssVars(kit);
    };
    syncBrandVars();
    return subscribeUnifiedGraphState((state) => {
      const kit = state.brandKits.find((k) => k.id === state.activeBrandKitId) || state.brandKits[0];
      if (kit) applyActiveBrandCssVars(kit);
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setAppTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      if (firebaseUserRef.current && workspaceIdRef.current) {
        const uid = firebaseUserRef.current.uid;
        queueMicrotask(() => {
          setCloudSyncStatus('saving');
          void saveUserPreferences(uid, {
            theme: next,
            aiSpeedProfile: aiSpeedProfileRef.current,
          })
            .then(() => setCloudSyncStatus('synced'))
            .catch(() => {});
        });
      }
      queueMicrotask(() => {
        emitCalqueToast({
          id: 'theme-switch',
          title: next === 'dark' ? 'Obsidian Dark surface active' : 'Paper Light surface active',
          tone: 'info',
          durationMs: 1800,
          silent: true,
        });
      });
      return next;
    });
  }, []);

  const handleChangeAiSpeedProfile = useCallback((nextRaw: AiSpeedProfile) => {
    const next = normalizeAiSpeedProfile(nextRaw);
    setAiSpeedProfile(next);
    saveAiSpeedProfile(next);
    if (firebaseUserRef.current && workspaceIdRef.current) {
      setCloudSyncStatus('saving');
      void saveUserPreferences(firebaseUserRef.current.uid, {
        theme: appThemeRef.current,
        aiSpeedProfile: next,
      })
        .then(() => setCloudSyncStatus('synced'))
        .catch(() => {});
    }
  }, []);

  const handleChangeMemoryEntries = useCallback(
    (updater: ProjectMemoryEntry[] | ((prev: ProjectMemoryEntry[]) => ProjectMemoryEntry[])) => {
      const prev = memoryEntriesRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setMemoryEntries(next);
      saveProjectMemory(next);

      const user = firebaseUserRef.current;
      const wsId = workspaceIdRef.current;
      if (!user || !wsId) return;

      const prevById = new Map(prev.map((m) => [m.id, m]));
      const nextById = new Map(next.map((m) => [m.id, m]));
      const writes: Promise<void>[] = [];

      for (const item of next) {
        const old = prevById.get(item.id);
        if (!old) {
          writes.push(saveCloudMemoryEntry(wsId, user.uid, item, true));
        } else if (
          old.updatedAt !== item.updatedAt ||
          old.enabled !== item.enabled ||
          old.title !== item.title ||
          old.content !== item.content
        ) {
          writes.push(saveCloudMemoryEntry(wsId, user.uid, item, false));
        }
      }
      for (const oldItem of prev) {
        if (!nextById.has(oldItem.id)) {
          writes.push(deleteCloudMemoryEntry(wsId, oldItem.id));
        }
      }

      if (writes.length > 0) {
        setCloudSyncStatus('saving');
        void Promise.all(writes)
          .then(() => setCloudSyncStatus('synced'))
          .catch(() => {});
      }
    },
    []
  );

  const handleChangeCustomWorkflows = useCallback(
    (updater: ReusableWorkflowSkill[] | ((prev: ReusableWorkflowSkill[]) => ReusableWorkflowSkill[])) => {
      const prev = customWorkflowsRef.current;
      const next = (typeof updater === 'function' ? updater(prev) : updater).filter(
        (w) => !w.isBuiltIn
      );
      setCustomWorkflows(next);
      saveCustomWorkflows(next);

      const user = firebaseUserRef.current;
      const wsId = workspaceIdRef.current;
      if (!user || !wsId) return;

      const prevById = new Map(prev.map((w) => [w.id, w]));
      const nextById = new Map(next.map((w) => [w.id, w]));
      const writes: Promise<void>[] = [];

      for (const wf of next) {
        const old = prevById.get(wf.id);
        if (!old) {
          writes.push(saveCloudWorkflow(wsId, user.uid, wf, true));
        } else if (
          old.updatedAt !== wf.updatedAt ||
          old.version !== wf.version ||
          old.history.length !== wf.history.length
        ) {
          writes.push(saveCloudWorkflow(wsId, user.uid, wf, false));
        }
      }
      for (const oldWf of prev) {
        if (!nextById.has(oldWf.id)) {
          writes.push(deleteCloudWorkflow(wsId, oldWf.id));
        }
      }

      if (writes.length > 0) {
        setCloudSyncStatus('saving');
        void Promise.all(writes)
          .then(() => setCloudSyncStatus('synced'))
          .catch(() => {});
      }
    },
    []
  );

  const [showGlobalShortcuts, setShowGlobalShortcuts] = useState(false);
  const [styleDrawerOpen, setStyleDrawerOpen] = useState(false);
  const [globalPaletteOpen, setGlobalPaletteOpen] = useState(false);
  const [globalPaletteQuery, setGlobalPaletteQuery] = useState('');
  const [suitePipelineOpen, setSuitePipelineOpen] = useState(false);
  const [studioCopilotOpen, setStudioCopilotOpen] = useState(false);

  useEffect(() => {
    const handleCloseTransient = () => {
      setStyleDrawerOpen(false);
    };
    const handleOpenSuitePipeline = () => {
      setGlobalPaletteOpen(false);
      setStudioCopilotOpen(false);
      setSuitePipelineOpen(true);
    };
    const handleOpenStudioCopilot = () => {
      setGlobalPaletteOpen(false);
      setSuitePipelineOpen(false);
      setStudioCopilotOpen(true);
    };
    window.addEventListener('velum-close-all-transient', handleCloseTransient);
    window.addEventListener('calque-open-suite-pipeline', handleOpenSuitePipeline);
    window.addEventListener('calque-open-studio-copilot', handleOpenStudioCopilot);
    return () => {
      window.removeEventListener('velum-close-all-transient', handleCloseTransient);
      window.removeEventListener('calque-open-suite-pipeline', handleOpenSuitePipeline);
      window.removeEventListener('calque-open-studio-copilot', handleOpenStudioCopilot);
    };
  }, []);

  const [quickStartModal, setQuickStartModal] = useState<{
    open: boolean;
    folderId?: string;
    initialCategory?: CanvasTemplateFilterCategory;
    mode?: 'create' | 'insert';
    openSaveComposer?: boolean;
  }>({ open: false });
  const [customTemplates, setCustomTemplates] = useState<CanvasTemplateDefinition[]>(() => {
    try {
      const raw = localStorage.getItem('velum_custom_templates_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as CanvasTemplateDefinition[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const canvasTemplatesModRef = useRef<typeof import('./utils/canvasTemplates') | null>(null);
  const ensureCanvasTemplatesMod = useCallback(async () => {
    if (canvasTemplatesModRef.current) return canvasTemplatesModRef.current;
    const mod = await import('./utils/canvasTemplates');
    canvasTemplatesModRef.current = mod;
    return mod;
  }, []);

  useEffect(() => {
    if (
      activeView === 'workspace' ||
      activeView === 'editor' ||
      isAppWorkspaceView(activeView) ||
      quickStartModal.open
    ) {
      void ensureCanvasTemplatesMod().then((mod) => {
        setCustomTemplates(mod.loadCustomTemplates());
      });
    }
  }, [activeView, quickStartModal.open, ensureCanvasTemplatesMod]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setStudioCopilotOpen((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        const liveScene =
          scenesRef.current.find((s) => s.id === activeSceneIdRef.current && !s.isTrashed) ||
          scenesRef.current.find((s) => !s.isTrashed) ||
          scenesRef.current[0];
        const currentSubApp = liveScene ? resolveSceneSubApp(liveScene) : null;
        const isStandaloneStudio =
          activeView === 'editor' &&
          (currentSubApp === 'plan' ||
            currentSubApp === 'frame' ||
            currentSubApp === 'flow' ||
            currentSubApp === 'atlas' ||
            currentSubApp === 'deck');
        if ((activeView !== 'editor' && activeView !== 'workspace') || isStandaloneStudio) {
          e.preventDefault();
          setGlobalPaletteOpen((v) => {
            playTactileSound(!v ? 'pop' : 'click');
            return !v;
          });
          return;
        }
      }

      if (e.key === 'Escape' && (globalPaletteOpen || studioCopilotOpen)) {
        if (studioCopilotOpen) {
          playTactileSound('click');
          setStudioCopilotOpen(false);
          return;
        }
        playTactileSound('click');
        setGlobalPaletteOpen(false);
        return;
      }

      if (isTyping) return;

      // Alt + 1..5 navigates smoothly between Overview, Workspace, Studio, Pricing, Releases
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        const navMap: Record<string, ActiveAppView> = {
          '1': 'home',
          '2': 'workspace',
          '3': 'editor',
          '4': 'pricing',
          '5': 'roadmap',
        };
        const nextView = navMap[e.key];
        if (nextView) {
          e.preventDefault();
          setEditorInitialMode('default');
          navigateToView(nextView);
          return;
        }
      }

      if (activeView === 'editor') return;

      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setShowGlobalShortcuts((v) => !v);
        return;
      }

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowGlobalShortcuts((v) => !v);
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleToggleTheme();
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [activeView, globalPaletteOpen, handleToggleTheme, navigateToView]);

  const [editorInitialMode, setEditorInitialMode] = useState<
    'default' | 'ai-diagram' | 'wireframe-code' | 'mermaid' | 'present'
  >('default');

  // Firebase Auth & Cloud Workspace state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const firebaseUserRef = useRef<User | null>(null);
  firebaseUserRef.current = firebaseUser;
  const workspaceIdRef = useRef<string | null>(null);
  workspaceIdRef.current = workspaceId;
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'guest' | 'saving' | 'synced'>('guest');

  const [scenes, setScenes] = useState<SceneDocument[]>(() => {
    try {
      const saved = localStorage.getItem(LEGACY_STORAGE_KEY_SCENES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const { validScenes } = validateAndQuarantineScenes(parsed);
          if (validScenes.length > 0) return validScenes;
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_SCENES;
  });

  const [folders, setFolders] = useState<WorkspaceFolder[]>(() => {
    try {
      const saved = localStorage.getItem(LEGACY_STORAGE_KEY_FOLDERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_FOLDERS;
  });

  const [libraries, setLibraries] = useState<LibraryComponent[]>(() => {
    try {
      const saved = localStorage.getItem(LEGACY_STORAGE_KEY_LIBS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [...INITIAL_LIBRARIES, ...buildCuratedTechnicalPacks()];
  });

  const [workspacePlan, setWorkspacePlan] = useState<WorkspacePlanTier>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PLAN);
      if (saved === 'free' || saved === 'plus' || saved === 'team') return saved;
    } catch {
      // ignore storage errors
    }
    return 'plus';
  });

  const handleChangeWorkspacePlan = useCallback((nextPlan: WorkspacePlanTier) => {
    setWorkspacePlan(nextPlan);
    try {
      localStorage.setItem(STORAGE_KEY_PLAN, nextPlan);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Members persist locally for guest/preview workspaces and sync to Firestore when signed in
  const [members, setMembers] = useState<WorkspaceMember[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOCAL_MEMBERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    if (firebaseUser) return;
    try {
      localStorage.setItem(STORAGE_KEY_LOCAL_MEMBERS, JSON.stringify(members));
    } catch {
      // ignore storage errors
    }
  }, [members, firebaseUser]);

  const [folderContexts, setFolderContexts] = useState<Record<string, string>>({});
  const [localSaveStatus, setLocalSaveStatus] = useState<LocalSaveStatus>('saved');
  const [quarantinedCount, setQuarantinedCount] = useState<number>(0);

  const [policies, setPolicies] = useState({
    ssoEnabled: false,
    domainCaptureEnabled: false,
    verifiedDomain: '',
    allowOpenSessions: true,
  });

  const [projectSpaces, setProjectSpaces] = useState<ProjectSpace[]>(() => {
    try {
      const saved = localStorage.getItem('calque_project_spaces_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_PROJECT_SPACES;
  });

  const [notifications, setNotifications] = useState<SuiteNotification[]>(() => {
    try {
      const saved = localStorage.getItem('calque_notifications_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return SEED_SUITE_NOTIFICATIONS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('calque_project_spaces_v1', JSON.stringify(projectSpaces));
    } catch {
      // ignore
    }
  }, [projectSpaces]);

  useEffect(() => {
    try {
      localStorage.setItem('calque_notifications_v1', JSON.stringify(notifications));
    } catch {
      // ignore
    }
  }, [notifications]);

  const [activeMemberId, setActiveMemberId] = useState<string>(() => getActiveWorkspaceMemberId());
  const handleSelectActiveMember = useCallback((memberId: string) => {
    setActiveWorkspaceMemberId(memberId);
    setActiveMemberId(memberId);
  }, []);

  const activeMemberRole: WorkspaceMember['role'] = (() => {
    if (!activeMemberId || activeMemberId === 'mem_local_owner') return 'Owner';
    const matched = members.find((m) => m.id === activeMemberId);
    return matched?.role || 'Owner';
  })();

  const [activeSceneId, setActiveSceneId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const sceneParam = params.get('scene');
    if (sceneParam && scenes.some((s) => s.id === sceneParam)) {
      return sceneParam;
    }
    const appParam = initialResolvedRoute.subApp || (params.get('app') as SubAppId | null);
    const preferredSubApp: SubAppId | undefined =
      appParam && appParam in SUB_APP_DEFINITIONS ? appParam : undefined;
    let lastId: string | null = null;
    try {
      lastId = localStorage.getItem(STORAGE_KEY_LAST_SCENE);
    } catch {
      // ignore storage errors
    }
    const resolvedId = routeTargetSceneForSubApp(scenes, preferredSubApp, lastId);
    return resolvedId || scenes[0]?.id || INITIAL_SCENES[0].id;
  });
  const [urlViewMode, setUrlViewMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'view';
  });
  const [sharedScene, setSharedScene] = useState<SceneDocument | null>(null);
  const [focusElementId, setFocusElementId] = useState<string | null>(null);
  const [globalDropActive, setGlobalDropActive] = useState(false);
  const heroSketchRef = useRef<{ elements: ExcalidrawElement[]; isModified: boolean }>({
    elements: [],
    isModified: false,
  });

  // Debounced cloud scene save tracker (skip no-op writes & throttle >= 1.2s)
  const saveTimerRef = useRef<number | null>(null);
  const lastSavedHashRef = useRef<Record<string, string>>({});

  const [shareGateState, setShareGateState] = useState<{
    shareId: string;
    status: 'locked' | 'expired';
    passcode: string;
    error: string | null;
    submitting: boolean;
  } | null>(null);

  const [urlSessionPending, setUrlSessionPending] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'open-session' || Boolean(params.get('share'));
  });

  const [urlSessionError, setUrlSessionError] = useState<{
    kind: 'open-session' | 'missing-scene';
    title: string;
    message: string;
    code?: string;
  } | null>(null);

  const [embedRemoteState, setEmbedRemoteState] = useState<{
    sceneId: string;
    loading: boolean;
    scene: SceneDocument | null;
    error: string | null;
  }>({
    sceneId: '',
    loading: false,
    scene: null,
    error: null,
  });

  // Resolve ?share=<shareId> or ?mode=open-session&token=... or explicit ?scene=<sceneId> on startup
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareParam = params.get('share');
    const modeParam = params.get('mode');
    const sceneParam = params.get('scene');
    const tokenParam = params.get('token');

    let cancelled = false;
    void (async () => {
      try {
        if (shareParam) {
          try {
            const statusResp = await fetch(`/api/share/status/${encodeURIComponent(shareParam)}`);
            if (statusResp.ok) {
              const st = (await statusResp.json()) as {
                hasPasscode?: boolean;
                expired?: boolean;
              };
              if (st.expired) {
                if (!cancelled) {
                  setShareGateState({
                    shareId: shareParam,
                    status: 'expired',
                    passcode: '',
                    error: 'This shared session link has expired.',
                    submitting: false,
                  });
                }
                return;
              }
              if (st.hasPasscode) {
                if (!cancelled) {
                  setShareGateState({
                    shareId: shareParam,
                    status: 'locked',
                    passcode: '',
                    error: null,
                    submitting: false,
                  });
                }
                return;
              }
            }
            const doc = await fetchPublicShare(shareParam);
            if (!cancelled && doc) {
              setSharedScene(doc);
              setActiveView('editor');
            }
          } catch (err) {
            console.error('Failed to resolve public share link:', err);
          }
          return;
        }

        if (modeParam === 'open-session') {
          try {
            const resp = await fetch(
              `/api/share/session?scene=${encodeURIComponent(sceneParam || '')}&mode=open-session&token=${encodeURIComponent(tokenParam || '')}`
            );
            const payload = (await resp.json().catch(() => ({}))) as {
              ok?: boolean;
              valid?: boolean;
              expired?: boolean;
              code?: string;
              error?: string;
              sceneId?: string;
              scene?: SceneDocument;
              sceneSnapshot?: SceneDocument;
            };
            if (cancelled) return;
            const isValid = Boolean(payload.valid ?? payload.ok);
            if (!resp.ok || !isValid) {
              const isMissingBoard = payload.code === 'BOARD_NOT_FOUND';
              setUrlSessionError({
                kind: isMissingBoard ? 'missing-scene' : 'open-session',
                code: payload.code,
                title: isMissingBoard
                  ? '404 · Board Not Found'
                  : payload.expired || payload.code === 'SESSION_EXPIRED' || resp.status === 410
                  ? '24h Guest Open Session Expired'
                  : 'Open Session Unavailable',
                message:
                  payload.error ||
                  'This guest Open Session link is invalid, expired, or was revoked by the board owner.',
              });
              return;
            }
            if (sceneParam && payload.sceneId && payload.sceneId !== sceneParam) {
              setUrlSessionError({
                kind: 'missing-scene',
                code: 'BOARD_NOT_FOUND',
                title: '404 · Board Not Found',
                message: `No board matching "${sceneParam}" exists in this workspace.`,
              });
              return;
            }
            const localMatch = sceneParam
              ? scenesRef.current.find((s) => s.id === sceneParam && !s.isTrashed)
              : undefined;
            const remoteDoc = payload.sceneSnapshot || payload.scene || null;
            const validRemoteDoc =
              remoteDoc &&
              !remoteDoc.isTrashed &&
              (!sceneParam || remoteDoc.id === sceneParam)
                ? remoteDoc
                : null;
            const targetDoc = localMatch || validRemoteDoc;
            if (!targetDoc) {
              setUrlSessionError({
                kind: 'missing-scene',
                code: 'BOARD_NOT_FOUND',
                title: '404 · Board Not Found',
                message: `No board matching "${sceneParam || 'unknown'}" exists in this workspace.`,
              });
              return;
            }
            setUrlSessionError(null);
            if (localMatch) {
              setActiveSceneId(localMatch.id);
            } else {
              setSharedScene(targetDoc);
            }
            setUrlViewMode(false);
            setActiveView('editor');
          } catch {
            if (!cancelled) {
              setUrlSessionError({
                kind: 'open-session',
                title: 'Unable to Verify Open Session',
                message: 'Could not validate this guest session token with the server.',
              });
            }
          }
        }
      } finally {
        if (!cancelled) {
          setUrlSessionPending(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmitSharePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareGateState || shareGateState.status !== 'locked') return;
    setShareGateState((prev) => (prev ? { ...prev, submitting: true, error: null } : null));
    try {
      const resp = await fetch('/api/share/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: shareGateState.shareId,
          passcode: shareGateState.passcode,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        expired?: boolean;
        error?: string;
      };
      if (!resp.ok || !payload.ok) {
        playTactileSound('error');
        setShareGateState((prev) =>
          prev
            ? {
                ...prev,
                status: payload.expired ? 'expired' : 'locked',
                submitting: false,
                error: payload.error || 'Incorrect share passcode.',
              }
            : null
        );
        return;
      }
      playTactileSound('success');
      const doc = await fetchPublicShare(shareGateState.shareId);
      setShareGateState(null);
      if (doc) {
        setSharedScene(doc);
        setActiveView('editor');
      }
    } catch {
      setShareGateState((prev) =>
        prev ? { ...prev, submitting: false, error: 'Unable to verify share passcode.' } : null
      );
    }
  };

  // Resolve zero-backend offline share URL (#velum-board=...) on startup and hashchange
  useEffect(() => {
    let cancelled = false;
    const loadFromHash = async () => {
      if (!window.location.hash.startsWith(OFFLINE_URL_HASH_PREFIX)) return;
      const decoded = await decodeBoardFromUrlHash(window.location.hash);
      if (cancelled || !decoded) return;
      const offlineScene: SceneDocument = {
        id: `offline_shared_${Date.now()}`,
        title: decoded.title || 'Offline Shared Board',
        folderId: folders[0]?.id || 'folder_arch',
        tags: ['Offline Share', 'Local'],
        updatedAt: 'Just now',
        isFavorite: false,
        author: 'Offline Share Link',
        collaboratorsCount: 1,
        elements: decoded.elements,
        comments: [],
        appState: {
          viewBackgroundColor: '#fbfbf9',
          zoom: 1,
          scrollX: 0,
          scrollY: 0,
          gridSize: 24,
          gridStyle: 'dots',
          theme: decoded.theme || appTheme,
          zenModeEnabled: false,
          viewModeEnabled: false,
          roughBowing: 1,
          hachureGap: 5,
        },
      };
      setSharedScene(offlineScene);
      setActiveView('editor');
    };

    void loadFromHash();
    const onHashChange = () => {
      void loadFromHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [appTheme, folders]);

  // Defer Firebase Auth initialization on anonymous marketing landing visits until
  // the user navigates into Workspace/Studio, clicks Sign In, or has a returning auth hint.
  const shouldInitFirebaseAuth =
    activeView === 'workspace' ||
    activeView === 'editor' ||
    isAppWorkspaceView(activeView) ||
    Boolean(firebaseUser) ||
    (typeof window !== 'undefined' &&
      ((() => {
        try {
          return localStorage.getItem('velum_auth_hint_v1') === '1';
        } catch {
          return false;
        }
      })() ||
        window.location.search.includes('share=')));
  const firebaseAuthInitRef = useRef(false);

  useEffect(() => {
    if (!shouldInitFirebaseAuth || firebaseAuthInitRef.current) return;
    firebaseAuthInitRef.current = true;
    let cancelled = false;
    let unsub: (() => void) | null = null;

    void (async () => {
      try {
        const fb = await loadFirebaseModule();
        registerFirebaseTokenGetter(async (forceRefresh) => {
          if (!fb.auth.currentUser) return null;
          return fb.auth.currentUser.getIdToken(forceRefresh);
        });
        if (cancelled) return;
        unsub = await subscribeToAuthState(async (user) => {
          setFirebaseUser(user);
          try {
            if (user) localStorage.setItem('velum_auth_hint_v1', '1');
            else localStorage.removeItem('velum_auth_hint_v1');
          } catch {
            // ignore storage errors
          }
          if (!user) {
            setWorkspaceId(null);
            setCloudSyncStatus('guest');
            return;
          }

          setCloudLoading(true);
          try {
            const wsId = await ensureUserWorkspace(
              user,
              INITIAL_FOLDERS,
              INITIAL_SCENES,
              INITIAL_LIBRARIES
            );
            setWorkspaceId(wsId);
            const [snap, wfMemSnap, cloudPrefs] = await Promise.all([
              loadWorkspaceSnapshot(wsId),
              loadCloudWorkflowsAndMemory(wsId).catch(() => ({
                workflows: [] as ReusableWorkflowSkill[],
                memoryEntries: [] as ProjectMemoryEntry[],
              })),
              loadUserPreferences(user.uid).catch(() => null),
            ]);
            if (snap.scenes.length > 0) {
              setScenes(snap.scenes);
              setActiveSceneId((prev) =>
                snap.scenes.some((s) => s.id === prev) ? prev : snap.scenes[0].id
              );
            }
            if (snap.folders.length > 0) setFolders(snap.folders);
            if (snap.libraries.length > 0) setLibraries(snap.libraries);
            if (snap.members.length > 0) setMembers(snap.members);
            setPolicies((prev) => ({ ...prev, ...snap.policies }));

            // Merge & bi-directionally hydrate Workflows + Memory + Preferences
            const mergedWorkflows = mergeCustomWorkflows(
              customWorkflowsRef.current,
              wfMemSnap.workflows
            );
            setCustomWorkflows(mergedWorkflows);
            saveCustomWorkflows(mergedWorkflows);

            const cloudWfIds = new Set(wfMemSnap.workflows.map((w) => w.id));
            for (const wf of mergedWorkflows) {
              if (!cloudWfIds.has(wf.id)) {
                void saveCloudWorkflow(wsId, user.uid, wf, true).catch(() => {});
              }
            }

            const mergedMemory = mergeMemoryEntries(
              memoryEntriesRef.current,
              wfMemSnap.memoryEntries
            );
            setMemoryEntries(mergedMemory);
            saveProjectMemory(mergedMemory);

            const cloudMemIds = new Set(wfMemSnap.memoryEntries.map((m) => m.id));
            for (const mem of mergedMemory) {
              if (!cloudMemIds.has(mem.id)) {
                void saveCloudMemoryEntry(wsId, user.uid, mem, true).catch(() => {});
              }
            }

            const mergedPrefs = mergeWorkspacePreferences(
              {
                theme: appThemeRef.current,
                aiSpeedProfile: aiSpeedProfileRef.current,
              },
              cloudPrefs
            );
            if (cloudPrefs) {
              if (mergedPrefs.theme !== appThemeRef.current) {
                setAppTheme(mergedPrefs.theme);
                try {
                  localStorage.setItem(THEME_STORAGE_KEY, mergedPrefs.theme);
                } catch {
                  // ignore storage errors
                }
              }
              if (mergedPrefs.aiSpeedProfile !== aiSpeedProfileRef.current) {
                setAiSpeedProfile(mergedPrefs.aiSpeedProfile);
                saveAiSpeedProfile(mergedPrefs.aiSpeedProfile);
              }
            } else {
              void saveUserPreferences(user.uid, {
                theme: appThemeRef.current,
                aiSpeedProfile: aiSpeedProfileRef.current,
              }).catch(() => {});
            }

            setCloudSyncStatus('synced');
          } catch (err) {
            console.error('Workspace cloud hydration failed:', err);
          } finally {
            setCloudLoading(false);
          }
        });
      } catch (err) {
        firebaseAuthInitRef.current = false;
        console.error('Deferred Firebase Auth init failed:', err);
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [shouldInitFirebaseAuth]);

  // Subscribe to active scene's cloud version snapshots & comment threads when signed in
  useEffect(() => {
    if (!firebaseUser || !workspaceId || !activeSceneId || sharedScene) return;
    const unsub = subscribeToSceneDetails(
      workspaceId,
      activeSceneId,
      (cloudVersions) => {
        setScenes((prev) =>
          prev.map((s) => (s.id === activeSceneId ? { ...s, versions: cloudVersions } : s))
        );
      },
      (cloudComments) => {
        setScenes((prev) =>
          prev.map((s) => (s.id === activeSceneId ? { ...s, comments: cloudComments } : s))
        );
      }
    );
    return () => unsub();
  }, [firebaseUser, workspaceId, activeSceneId, sharedScene]);

  // Record tiny returning-user routing preferences (<100 bytes in localStorage)
  useEffect(() => {
    try {
      if (activeView === 'editor' || activeView === 'workspace') {
        localStorage.setItem(STORAGE_KEY_RETURNING, '1');
        localStorage.setItem(STORAGE_KEY_LAST_VIEW, activeView);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeView]);

  useEffect(() => {
    if (!activeSceneId || sharedScene) return;
    try {
      localStorage.setItem(STORAGE_KEY_LAST_SCENE, activeSceneId);
    } catch {
      // ignore storage errors
    }
  }, [activeSceneId, sharedScene]);

  // Primary IndexedDB v2 vault hydration + automatic one-time migration out of 5MB localStorage
  const vaultHydratedRef = useRef(false);
  const pendingLocalWriteRef = useRef(false);
  const dirtySceneIdsRef = useRef<Set<string>>(new Set());
  const scenesRef = useRef(scenes);
  scenesRef.current = scenes;
  activeSceneIdRef.current = activeSceneId;
  const createSubAppSceneRef = useRef<((app: SubAppId) => void) | null>(null);
  const STORAGE_KEY_DIRTY_FLUSH = 'velum_dirty_flush_v1';

  const flushDirtyScenesSync = useCallback(() => {
    const dirtyIds = Array.from(dirtySceneIdsRef.current);
    if (dirtyIds.length === 0) return;
    try {
      const payload: Record<string, SceneDocument> = {};
      for (const id of dirtyIds) {
        const target = scenesRef.current.find((s) => s.id === id);
        if (target) payload[id] = target;
      }
      if (Object.keys(payload).length > 0) {
        localStorage.setItem(STORAGE_KEY_DIRTY_FLUSH, JSON.stringify(payload));
      }
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Load decorative canvas Google Fonts dynamically only when entering Workspace or any studio editor
  useEffect(() => {
    if (activeView !== 'editor' && activeView !== 'workspace' && !isAppWorkspaceView(activeView)) return;
    if (document.getElementById('calque-editor-fonts')) return;
    const link = document.createElement('link');
    link.id = 'calque-editor-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Caveat:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700&family=Dancing+Script:wght@600;700&family=Kalam:wght@400;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600;1,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Sacramento&display=swap';
    document.head.appendChild(link);
  }, [activeView]);

  const shouldHydrateWorkspace =
    activeView === 'workspace' ||
    activeView === 'editor' ||
    isAppWorkspaceView(activeView) ||
    Boolean(firebaseUser) ||
    (typeof window !== 'undefined' &&
      (window.location.search.includes('scene=') ||
        window.location.search.includes('share=') ||
        window.location.search.includes('mode=')));
  const workspaceHydratedRef = useRef(false);

  useEffect(() => {
    if (!shouldHydrateWorkspace) return;
    if (workspaceHydratedRef.current && !firebaseUser) return;
    workspaceHydratedRef.current = true;
    let cancelled = false;
    void Promise.all([
      loadFullVaultFromIndexedDB(),
      fetchWorkspaceFromServer(),
      firebaseUser ? fetchGovernanceFromServer() : Promise.resolve(null),
    ]).then(async ([loaded, serverState, govState]) => {
      if (cancelled) return;

      if (!firebaseUser && govState) {
        if (Array.isArray(govState.members)) {
          setMembers(govState.members);
        }
        if (govState.policies) {
          setPolicies((prev) => ({ ...prev, ...govState.policies }));
        }
      }

      const hasServerScenes =
        Boolean(serverState?.persisted) &&
        Array.isArray(serverState?.scenes) &&
        serverState!.scenes!.length > 0;

      const resolveHydratedTargetScene = (targetScenes: SceneDocument[]) => {
        const currentRoute = resolveRouteFromLocation(
          window.location.pathname,
          window.location.search,
          window.location.hash,
          OFFLINE_URL_HASH_PREFIX
        );
        const params = new URLSearchParams(window.location.search);
        const sceneParam = params.get('scene');
        const modeParam = params.get('mode');
        if (modeParam === 'open-session') {
          return;
        }
        if (sceneParam) {
          const exactMatch =
            targetScenes.find((s) => s.id === sceneParam && !s.isTrashed) ||
            scenesRef.current.find((s) => s.id === sceneParam && !s.isTrashed);
          if (exactMatch) {
            setActiveSceneId(exactMatch.id);
            setUrlSessionError(null);
            return;
          }
          // Verify with server in case it's stored separately or truly 404
          void fetch(`/api/share/session?scene=${encodeURIComponent(sceneParam)}`)
            .then(async (resp) => {
              const payload = (await resp.json().catch(() => ({}))) as {
                valid?: boolean;
                sceneSnapshot?: SceneDocument;
                error?: string;
              };
              if (cancelled) return;
              if (resp.ok && payload.valid && payload.sceneSnapshot) {
                setSharedScene(payload.sceneSnapshot);
                setUrlSessionError(null);
              } else {
                setUrlSessionError({
                  kind: 'missing-scene',
                  title: '404 · Board Not Found',
                  message:
                    payload.error ||
                    `The board "${sceneParam}" could not be found or was deleted.`,
                });
              }
            })
            .catch(() => {
              if (!cancelled) {
                setUrlSessionError({
                  kind: 'missing-scene',
                  title: '404 · Board Not Found',
                  message: `The board "${sceneParam}" could not be found.`,
                });
              }
            });
          return;
        }
        let lastId: string | null = null;
        try {
          lastId = localStorage.getItem(STORAGE_KEY_LAST_SCENE);
        } catch {
          // ignore storage errors
        }
        const targetId = routeTargetSceneForSubApp(
          targetScenes,
          currentRoute.subApp,
          currentRoute.subApp ? null : lastId
        );
        if (targetId) {
          setActiveSceneId(targetId);
        } else if (currentRoute.view === 'editor' && currentRoute.subApp) {
          createSubAppSceneRef.current?.(currentRoute.subApp);
        }
      };

      let dirtyOverrides: Record<string, SceneDocument> = {};
      try {
        const rawDirty = localStorage.getItem(STORAGE_KEY_DIRTY_FLUSH);
        if (rawDirty) {
          dirtyOverrides = JSON.parse(rawDirty) as Record<string, SceneDocument>;
        }
      } catch {
        dirtyOverrides = {};
      }

      const mergeDirtyOverrides = (base: SceneDocument[]): SceneDocument[] => {
        const map = new Map(base.map((s) => [s.id, s]));
        for (const id of Object.keys(dirtyOverrides)) {
          const ov = dirtyOverrides[id];
          if (ov && ov.id) map.set(ov.id, ov);
        }
        // Keep newly created in-session scenes (e.g., launched from a product landing page)
        const starterIds = new Set(INITIAL_SCENES.map((s) => s.id));
        for (const memScene of scenesRef.current) {
          if (memScene && memScene.id && !starterIds.has(memScene.id) && !map.has(memScene.id)) {
            map.set(memScene.id, memScene);
          }
        }
        return Array.from(map.values());
      };

      if (!firebaseUser && hasServerScenes) {
        const { validScenes } = validateAndQuarantineScenes(serverState!.scenes!);
        if (validScenes.length > 0) {
          const hydratedScenes = ensureMultiStudioStarters(mergeDirtyOverrides(validScenes));
          setScenes(hydratedScenes);
          if (Array.isArray(serverState!.folders) && serverState!.folders!.length > 0) {
            setFolders(serverState!.folders!);
          }
          if (Array.isArray(serverState!.libraries) && serverState!.libraries!.length > 0) {
            setLibraries(serverState!.libraries!);
          }
          if (serverState!.folderContexts) {
            setFolderContexts(serverState!.folderContexts);
          }
          if (Array.isArray(serverState!.projectSpaces) && serverState!.projectSpaces!.length > 0) {
            setProjectSpaces(serverState!.projectSpaces!);
          }
          if (Array.isArray(serverState!.notifications) && serverState!.notifications!.length > 0) {
            setNotifications(serverState!.notifications!);
          }
          await saveAllScenesToVault(hydratedScenes);
          if (Object.keys(dirtyOverrides).length > 0) {
            void saveWorkspaceToServer({
              scenes: hydratedScenes,
              folders: serverState!.folders || folders,
              libraries: serverState!.libraries || libraries,
              folderContexts: serverState!.folderContexts || folderContexts,
              projectSpaces: serverState!.projectSpaces || projectSpaces,
              notifications: serverState!.notifications || notifications,
            });
          }
          resolveHydratedTargetScene(hydratedScenes);
        }
      } else if (loaded && loaded.scenes.length > 0 && !firebaseUser) {
        const hydratedScenes = ensureMultiStudioStarters(mergeDirtyOverrides(loaded.scenes));
        setScenes(hydratedScenes);
        if (loaded.folders.length > 0) setFolders(loaded.folders);
        if (loaded.libraries.length > 0) setLibraries(loaded.libraries);
        if (loaded.folderContexts) setFolderContexts(loaded.folderContexts);
        if (loaded.quarantinedCount > 0) setQuarantinedCount(loaded.quarantinedCount);
        if (Object.keys(dirtyOverrides).length > 0) {
          await saveAllScenesToVault(hydratedScenes);
        }
        resolveHydratedTargetScene(hydratedScenes);
        // Seed server persistence with local vault so backend stays synced immediately
        void saveWorkspaceToServer({
          scenes: hydratedScenes,
          folders: loaded.folders.length > 0 ? loaded.folders : folders,
          libraries: loaded.libraries.length > 0 ? loaded.libraries : libraries,
          folderContexts: loaded.folderContexts || folderContexts,
          projectSpaces,
          notifications,
        });
      } else if (!firebaseUser) {
        const hydratedScenes = ensureMultiStudioStarters(mergeDirtyOverrides(scenesRef.current));
        setScenes(hydratedScenes);
        resolveHydratedTargetScene(hydratedScenes);
        await saveAllScenesToVault(hydratedScenes);
        await saveVaultMeta({
          folders,
          libraries,
          recentColors: loadRecentColors(),
          folderContexts,
          sceneOrder: hydratedScenes.map((s) => s.id),
        });
        void saveWorkspaceToServer({
          scenes: hydratedScenes,
          folders,
          libraries,
          folderContexts,
          projectSpaces,
          notifications,
        });
      }

      // Remove bulky legacy localStorage keys + consumed dirty flush cache
      try {
        localStorage.removeItem(STORAGE_KEY_DIRTY_FLUSH);
        localStorage.removeItem(LEGACY_STORAGE_KEY_SCENES);
        localStorage.removeItem(LEGACY_STORAGE_KEY_FOLDERS);
        localStorage.removeItem(LEGACY_STORAGE_KEY_LIBS);
        localStorage.removeItem(LEGACY_STORAGE_KEY_MEMBERS);
      } catch {
        // ignore storage errors
      }
      vaultHydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, shouldHydrateWorkspace]);

  // Fast per-scene debounced IndexedDB v2 + Express Backend persistence
  useEffect(() => {
    if (!vaultHydratedRef.current) return;
    pendingLocalWriteRef.current = true;
    setLocalSaveStatus('saving');
    const timer = window.setTimeout(async () => {
      const dirtyIds = Array.from(dirtySceneIdsRef.current);
      dirtySceneIdsRef.current.clear();
      let ok = true;
      if (dirtyIds.length > 0 && dirtyIds.length <= 4) {
        for (const id of dirtyIds) {
          const target = scenesRef.current.find((s) => s.id === id);
          if (target) {
            const res = await saveSceneToVault(target);
            if (!res.ok) ok = false;
          }
        }
      } else {
        ok = await saveAllScenesToVault(scenesRef.current);
      }
      await saveVaultMeta({
        folders,
        libraries,
        recentColors: loadRecentColors(),
        folderContexts,
        sceneOrder: scenesRef.current.map((s) => s.id),
      });
      // Sync workspace state to Express backend so every dashboard & board action persists server-side
      const serverRes = await saveWorkspaceToServer({
        scenes: scenesRef.current,
        folders,
        libraries,
        folderContexts,
        projectSpaces,
        notifications,
      });
      if (ok && serverRes.ok) {
        try {
          localStorage.removeItem(STORAGE_KEY_DIRTY_FLUSH);
        } catch {
          // ignore storage errors
        }
      } else if (!serverRes.ok && serverRes.error) {
        console.warn('Workspace server sync warning:', serverRes.error);
      }
      pendingLocalWriteRef.current = false;
      setLocalSaveStatus(ok && serverRes.status !== 507 ? 'saved' : 'error');
    }, 320);
    return () => window.clearTimeout(timer);
  }, [scenes, folders, libraries, folderContexts, projectSpaces, notifications]);

  // Fetch server embed status/snapshot whenever activeView === 'embed'
  useEffect(() => {
    if (activeView !== 'embed') return;
    const requestedId = initialResolvedRoute.sceneId || activeSceneId;
    if (!requestedId) {
      setEmbedRemoteState({
        sceneId: '',
        loading: false,
        scene: null,
        error: 'No embed board ID was provided.',
      });
      return;
    }
    let cancelled = false;
    setEmbedRemoteState((prev) => ({
      ...prev,
      sceneId: requestedId,
      loading: true,
      error: null,
    }));
    void fetch(`/api/embed/scene/${encodeURIComponent(requestedId)}`)
      .then(async (resp) => {
        const payload = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          scene?: SceneDocument;
          error?: string;
          workspaceUninitialized?: boolean;
        };
        if (cancelled) return;
        if (!resp.ok || !payload.scene) {
          setEmbedRemoteState({
            sceneId: requestedId,
            loading: false,
            scene: null,
            error:
              resp.status === 404 && payload.workspaceUninitialized
                ? null
                : payload.error || `Board "${requestedId}" was not found.`,
          });
          return;
        }
        setEmbedRemoteState({
          sceneId: requestedId,
          loading: false,
          scene: payload.scene,
          error: null,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setEmbedRemoteState({
            sceneId: requestedId,
            loading: false,
            scene: null,
            error: null,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeView, initialResolvedRoute.sceneId, activeSceneId]);

  // Track activeView in a ref so beforeunload only warns while actively inside the canvas editor
  const activeViewRef = useRef<ActiveAppView>(activeView);
  useEffect(() => {
    activeViewRef.current = activeView;
    const titleByView: Record<ActiveAppView, string> = {
      home: 'Calque — 8-App Visual Suite for Teams & Engineers',
      'product-sketch': 'Calque Trace — Hand-Drawn Visual Whiteboard',
      'product-workshop': 'Calque Huddle — Collaborative Team Whiteboard',
      'product-architect': 'Calque Schema — Technical Diagrams & Diagram-as-Code',
      'product-plan': 'Calque Plan — Roadmaps, Kanban & Dependencies',
      'product-frame': 'Calque Frame — UI Artboards & Clickable Prototypes',
      'product-flow': 'Calque Flow — BPMN 2.0 Swimlanes & Simulation',
      'product-atlas': 'Calque Atlas — Mind Maps, Trees & Decision Matrices',
      'product-deck': 'Calque Deck — Live Board Portals & Presentations',
      workspace:
        workspaceLens === 'all'
          ? 'Calque Workspace — Unified Studio Library'
          : `Calque Workspace — ${SUB_APP_DEFINITIONS[workspaceLens].name} Files`,
      pricing: 'Calque Pricing — Plans for Individuals & Teams',
      roadmap: 'Calque Releases & Roadmap',
      editor: 'Calque Studio — Spatial Canvas',
      'deck-live': 'Calque Deck — Live Audience Participation',
      'review-room': 'Calque Deck — Branded Review Room',
      embed: 'Calque — Interactive Embed',
      'app-home': 'Home — Calque Workspace',
      'app-files': 'Files — Calque Workspace',
      'app-projects': 'Projects — Calque Workspace',
      'app-project-detail': 'Project — Calque Workspace',
      'app-folder-detail': 'Folder — Calque Workspace',
      'app-file-editor': 'Editor — Calque Workspace',
      'app-ai': 'AI Workspace — Calque Workspace',
      'app-templates': 'Templates — Calque Workspace',
      'app-library': 'Reference Library — Calque Workspace',
      'app-styles': 'Visual Styles — Calque Workspace',
      'app-integrations': 'Integrations — Calque Workspace',
      'app-settings': 'Settings — Calque Workspace',
    };
    document.title = titleByView[activeView] || 'Calque — Spatial Canvas & AI Diagramming Studio';
  }, [activeView, workspaceLens]);

  // Flush pending dirty scenes synchronously before page unload/hide so fast reloads keep all edits
  useEffect(() => {
    const flushNow = () => {
      flushDirtyScenesSync();
      const dirtyIds = Array.from(dirtySceneIdsRef.current);
      for (const id of dirtyIds) {
        const target = scenesRef.current.find((s) => s.id === id);
        if (target) void saveSceneToVault(target);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flushDirtyScenesSync]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const baseActiveScene =
    sharedScene ||
    scenes.find((s) => s.id === activeSceneId && !s.isTrashed) ||
    scenes.find((s) => !s.isTrashed) ||
    scenes[0] ||
    INITIAL_SCENES[0];

  const activeScene: SceneDocument =
    !sharedScene && urlViewMode && !baseActiveScene.appState.viewModeEnabled
      ? {
          ...baseActiveScene,
          appState: {
            ...baseActiveScene.appState,
            viewModeEnabled: true,
          },
        }
      : baseActiveScene;

  // Preload active WhiteboardEditor shell chunk in parallel with WhiteboardEditor
  // to eliminate the two-step lazy waterfall on Sketch / Workshop / Architect routes (BUG-TRC-002).
  const activeRouteSubApp = resolveSceneSubApp(activeScene);
  useEffect(() => {
    if (activeView !== 'editor') return;
    if (activeRouteSubApp === 'sketch') {
      void import('./components/shells/SketchDesignShell');
    } else if (activeRouteSubApp === 'workshop') {
      void import('./components/shells/WorkshopBoardShell');
    } else if (activeRouteSubApp === 'architect') {
      void import('./components/shells/ArchitectWorkbenchShell');
    }
  }, [activeView, activeRouteSubApp]);

  const handleSignInGoogle = useCallback(async () => {
    try {
      const fb = await loadFirebaseModule();
      registerFirebaseTokenGetter(async (forceRefresh) => {
        if (!fb.auth.currentUser) return null;
        return fb.auth.currentUser.getIdToken(forceRefresh);
      });
      const user = await fb.signInWithGoogle();
      setFirebaseUser(user);
      try {
        localStorage.setItem('velum_auth_hint_v1', '1');
      } catch {
        // ignore
      }
    } catch (err) {
      console.error('Google Sign-In failed or cancelled:', err);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      const fb = await loadFirebaseModule();
      await fb.signOutUser();
      try {
        localStorage.removeItem('velum_auth_hint_v1');
      } catch {
        // ignore
      }
      setFirebaseUser(null);
      setWorkspaceId(null);
      setCloudSyncStatus('guest');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }, []);

  const scheduleCloudSceneSave = useCallback(
    (updated: SceneDocument) => {
      if (!firebaseUser || !workspaceId || sharedScene) return;

      setCloudSyncStatus('saving');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        const hash = JSON.stringify({
          title: updated.title,
          folderId: updated.folderId,
          isFavorite: updated.isFavorite,
          isTrashed: updated.isTrashed,
          elements: updated.elements,
          appState: updated.appState,
          studioData: updated.studioData,
        });
        if (lastSavedHashRef.current[updated.id] === hash) {
          setCloudSyncStatus('synced');
          return;
        }
        try {
          await saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
          lastSavedHashRef.current[updated.id] = hash;
          setCloudSyncStatus('synced');
        } catch (err) {
          console.error('Debounced cloud save error:', err);
        }
      }, 1400);
    },
    [firebaseUser, workspaceId, sharedScene]
  );

  const handleUpdateScene = useCallback(
    (updated: SceneDocument) => {
      if (sharedScene && updated.id === sharedScene.id) {
        setSharedScene(updated);
        return;
      }
      if (urlViewMode && !updated.appState.viewModeEnabled) {
        setUrlViewMode(false);
      }
      dirtySceneIdsRef.current.add(updated.id);
      setScenes((prev) => {
        const exists = prev.some((s) => s.id === updated.id);
        return exists ? prev.map((s) => (s.id === updated.id ? updated : s)) : [updated, ...prev];
      });
      scheduleCloudSceneSave(updated);
    },
    [sharedScene, urlViewMode, scheduleCloudSceneSave]
  );

  const handleCreateScene = (
    title: string,
    folderId: string,
    template: VelumTemplateId = 'architecture'
  ) => {
    const starterElements = createTemplateSceneElements(template);
    const tagMap: Record<VelumTemplateId, string> = {
      blank: 'Canvas',
      architecture: 'Architecture',
      wireframe: 'Wireframe',
      clinical: 'Healthcare',
      finance: 'Finance',
      education: 'Education',
      legal: 'Legal',
      floorplan: 'Floorplan',
      logistics: 'Supply Chain',
      journey: 'Journey',
      sprint: 'Sprint',
    };
    const appType: SubAppId =
      template === 'sprint' || template === 'journey'
        ? 'workshop'
        : template === 'blank' || template === 'wireframe' || template === 'floorplan'
        ? 'sketch'
        : 'architect';
    const complexityMode = subAppToComplexityMode(appType);
    const preset = MODE_AESTHETIC_PRESETS[complexityMode];
    const modeSpec = appTheme === 'dark' ? preset.dark : preset.light;

    const newScene: SceneDocument = {
      id: `scene_${Date.now()}`,
      appType,
      title,
      folderId,
      tags: [tagMap[template], SUB_APP_DEFINITIONS[appType].name],
      updatedAt: 'Just now',
      isFavorite: false,
      author: firebaseUser?.displayName || 'Guest Creator',
      collaboratorsCount: 1,
      elements: starterElements,
      comments: [],
      appState: {
        viewBackgroundColor: modeSpec.canvasBg,
        zoom: 1,
        scrollX: 0,
        scrollY: 0,
        gridSize: 20,
        gridStyle: modeSpec.gridStyle,
        theme: appTheme,
        zenModeEnabled: false,
        viewModeEnabled: false,
        complexityMode,
        snapToPort: appType === 'architect',
        sketchPaletteId: appType === 'sketch' ? (appTheme === 'dark' ? 'chalk-dark' : 'ink-paper') : undefined,
        roughBowing: appType === 'sketch' ? 1 : 0,
        hachureGap: 5,
      },
    };

    setSharedScene(null);
    setUrlViewMode(false);
    setFocusElementId(null);
    setScenes((prev) => [newScene, ...prev]);
    setActiveSceneId(newScene.id);
    setEditorInitialMode('default');
    navigateToView('editor', { subApp: appType, workspaceLens: appType, sceneId: newScene.id });

    if (firebaseUser && workspaceId) {
      void saveCloudScene(workspaceId, firebaseUser.uid, newScene, true);
    }
  };

  const handleCreateSubAppScene = useCallback(
    (
      app: SubAppId,
      initialMode: 'default' | 'ai-diagram' = 'default',
      options?: { templateId?: string; customTitle?: string }
    ) => {
      void (async () => {
        const def = SUB_APP_DEFINITIONS[app];
        const complexityMode = subAppToComplexityMode(app);
        const preset = MODE_AESTHETIC_PRESETS[complexityMode];
        const modeSpec = appTheme === 'dark' ? preset.dark : preset.light;
        const sceneTitle = options?.customTitle || def.defaultTitle;
        const isCatalogApp = app in CATALOG_APP_SPECS;

        let studioData: SceneDocument['studioData'] | undefined;
        let starterElements: ExcalidrawElement[] = [];

        if (app === 'plan') {
          const m = await import('./utils/planEngine');
          const initial = m.createDefaultPlanState(options?.templateId);
          studioData = { plan: initial };
          starterElements = m.syncPlanToPreviewElements(sceneTitle, initial);
        } else if (app === 'frame') {
          const m = await import('./utils/frameEngine');
          const initial = m.createDefaultFrameState(options?.templateId);
          studioData = { frame: initial };
          starterElements = m.syncFrameToPreviewElements(sceneTitle, initial);
        } else if (app === 'flow') {
          const m = await import('./utils/flowEngine');
          const initial = m.createDefaultFlowState(options?.templateId);
          studioData = { flow: initial };
          starterElements = m.syncFlowToPreviewElements(sceneTitle, initial);
        } else if (app === 'atlas') {
          const m = await import('./utils/atlasEngine');
          const initial = m.createDefaultAtlasState(options?.templateId);
          studioData = { atlas: initial };
          starterElements = m.syncAtlasToPreviewElements(sceneTitle, initial);
        } else if (app === 'deck') {
          const m = await import('./utils/deckEngine');
          const initial = m.createDefaultDeckState(options?.templateId);
          studioData = { deck: initial };
          starterElements = m.syncDeckToPreviewElements(sceneTitle, initial);
        } else if (isCatalogApp) {
          starterElements = createCatalogStarterElements(app as CatalogAppId, options?.templateId);
        }

        const newScene: SceneDocument = {
          id: `scene_${app}_${Date.now()}`,
          appType: app,
          title: sceneTitle,
          folderId:
            folders.find((f) =>
              app === 'architect' || app === 'flow'
                ? /arch/i.test(f.name)
                : app === 'workshop' || app === 'plan' || app === 'deck'
                ? /sprint|retro|workshop/i.test(f.name)
                : /product|wireframe|sketch/i.test(f.name)
            )?.id ||
            folders[0]?.id ||
            'folder_arch',
          tags: [def.name],
          updatedAt: 'Just now',
          isFavorite: false,
          author: firebaseUser?.displayName || 'Guest Creator',
          collaboratorsCount: 1,
          elements: starterElements,
          comments: [],
          ...(studioData ? { studioData } : {}),
          appState: {
            viewBackgroundColor: modeSpec.canvasBg,
            zoom: 1,
            scrollX: 0,
            scrollY: 0,
            gridSize: 20,
            gridStyle: modeSpec.gridStyle,
            theme: appTheme,
            zenModeEnabled: false,
            viewModeEnabled: false,
            complexityMode,
            snapToPort: app === 'architect' || app === 'flow',
            sketchPaletteId: app === 'sketch' ? (appTheme === 'dark' ? 'chalk-dark' : 'ink-paper') : undefined,
            roughBowing: app === 'sketch' ? 1 : 0,
            hachureGap: 5,
          },
        };

        scenesRef.current = [newScene, ...scenesRef.current.filter((s) => s.id !== newScene.id)];
        setSharedScene(null);
        setUrlViewMode(false);
        setUrlSessionError(null);
        setFocusElementId(null);
        setScenes((prev) => [newScene, ...prev]);
        setActiveSceneId(newScene.id);
        setEditorInitialMode(initialMode);
        navigateToView('editor', { subApp: app, workspaceLens: app, sceneId: newScene.id });

        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, newScene, true);
        }
      })();
    },
    [appTheme, firebaseUser, folders, navigateToView, workspaceId]
  );
  createSubAppSceneRef.current = handleCreateSubAppScene;

  const handleLaunchSubApp = useCallback(
    (app: SubAppId) => {
      const existing = scenes.find((s) => !s.isTrashed && resolveSceneSubApp(s) === app);
      if (!existing) {
        handleCreateSubAppScene(app);
        return;
      }
      setSharedScene(null);
      setUrlViewMode(false);
      setFocusElementId(null);
      setActiveSceneId(existing.id);
      setEditorInitialMode('default');
      navigateToView('editor', { subApp: app, workspaceLens: app, sceneId: existing.id });
    },
    [handleCreateSubAppScene, navigateToView, scenes]
  );

  const handleCommitLinkedSuite = useCallback(
    (createdScenes: SceneDocument[], openSceneId: string) => {
      if (createdScenes.length === 0) return;
      for (const s of createdScenes) {
        dirtySceneIdsRef.current.add(s.id);
      }
      setSharedScene(null);
      setUrlViewMode(false);
      setFocusElementId(null);
      setScenes((prev) => [...createdScenes, ...prev]);
      const targetScene =
        createdScenes.find((s) => s.id === openSceneId) || createdScenes[createdScenes.length - 1];
      const targetSub = resolveSceneSubApp(targetScene);
      setActiveSceneId(targetScene.id);
      setEditorInitialMode('default');
      navigateToView('editor', {
        subApp: targetSub,
        workspaceLens: targetSub,
        sceneId: targetScene.id,
      });
      if (firebaseUser && workspaceId) {
        for (const s of createdScenes) {
          void saveCloudScene(workspaceId, firebaseUser.uid, s, true);
        }
      }
    },
    [firebaseUser, navigateToView, workspaceId]
  );

  const handlePromoteScene = useCallback(
    (sourceScene: SceneDocument, bridgeId: CrossAppBridgeId) => {
      void (async () => {
        const { runCrossAppBridge } = await import('./utils/crossAppBridgeEngine');
        const result = runCrossAppBridge(bridgeId, sourceScene, scenes, appTheme);
        const nextScene = result.newScene;
        const secondaryScenes = result.secondaryScenes || [];
        dirtySceneIdsRef.current.add(nextScene.id);
        for (const sec of secondaryScenes) {
          dirtySceneIdsRef.current.add(sec.id);
        }
        setSharedScene(null);
        setUrlViewMode(false);
        setFocusElementId(null);
        setScenes((prev) => [nextScene, ...secondaryScenes, ...prev]);
        setActiveSceneId(nextScene.id);
        setEditorInitialMode('default');
        navigateToView('editor', {
          subApp: result.targetApp,
          workspaceLens: result.targetApp,
          sceneId: nextScene.id,
        });
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, nextScene, true);
          for (const sec of secondaryScenes) {
            void saveCloudScene(workspaceId, firebaseUser.uid, sec, true);
          }
        }
      })();
    },
    [appTheme, firebaseUser, navigateToView, scenes, workspaceId]
  );

  const handleCompileSelectedToDeck = useCallback(
    (sceneIds: string[]) => {
      const targetScenes = scenes.filter((s) => !s.isTrashed && sceneIds.includes(s.id));
      if (targetScenes.length === 0) return;
      void (async () => {
        const { compileBoardsToDeck } = await import('./utils/crossAppBridgeEngine');
        const folderName =
          folders.find((f) => f.id === targetScenes[0].folderId)?.name || 'Workspace Selection';
        const result = compileBoardsToDeck(targetScenes, folderName, appTheme);
        const nextScene = result.newScene;
        dirtySceneIdsRef.current.add(nextScene.id);
        setSharedScene(null);
        setUrlViewMode(false);
        setFocusElementId(null);
        setScenes((prev) => [nextScene, ...prev]);
        setActiveSceneId(nextScene.id);
        setEditorInitialMode('default');
        navigateToView('editor', {
          subApp: 'deck',
          workspaceLens: 'deck',
          sceneId: nextScene.id,
        });
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, nextScene, true);
        }
      })();
    },
    [appTheme, firebaseUser, folders, navigateToView, scenes, workspaceId]
  );

  const handleOpenNewCanvasModal = useCallback(
    (folderId?: string, initialCategory: CanvasTemplateFilterCategory = 'all') => {
      setQuickStartModal({
        open: true,
        folderId: folderId || activeScene?.folderId || folders[0]?.id || 'folder_arch',
        initialCategory,
        mode: 'create',
        openSaveComposer: false,
      });
    },
    [activeScene?.folderId, folders]
  );

  const handleOpenTemplateStudio = useCallback(
    (options?: {
      mode?: 'create' | 'insert';
      category?: CanvasTemplateFilterCategory;
      openSave?: boolean;
    }) => {
      setQuickStartModal({
        open: true,
        folderId: activeScene?.folderId || folders[0]?.id || 'folder_arch',
        initialCategory: options?.category || 'all',
        mode: options?.mode || 'insert',
        openSaveComposer: Boolean(options?.openSave),
      });
    },
    [activeScene?.folderId, folders]
  );

  const handleSaveCustomTemplate = useCallback(
    (input: {
      title: string;
      category: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
      subcategory: string;
      description: string;
      gridStyle: CanvasGridStyle;
      elements: ExcalidrawElement[];
    }): CanvasTemplateDefinition | null => {
      const mod = canvasTemplatesModRef.current;
      if (mod) {
        const nextList = mod.createAndSaveCustomTemplate(input);
        setCustomTemplates(nextList);
        return nextList[0] || null;
      }
      void ensureCanvasTemplatesMod().then((loaded) => {
        const nextList = loaded.createAndSaveCustomTemplate(input);
        setCustomTemplates(nextList);
      });
      return null;
    },
    [ensureCanvasTemplatesMod]
  );

  const handleDeleteCustomTemplate = useCallback(
    (templateId: string) => {
      void ensureCanvasTemplatesMod().then((mod) => {
        const nextList = mod.deleteStoredCustomTemplate(templateId);
        setCustomTemplates(nextList);
      });
    },
    [ensureCanvasTemplatesMod]
  );

  const handleCreateCanvasFromTemplate = useCallback(
    ({
      title,
      folderId,
      templateId,
      variant = 'populated',
    }: {
      title: string;
      folderId: string | null;
      templateId: CanvasTemplateId;
      variant?: TemplateStartVariant;
    }) => {
      void ensureCanvasTemplatesMod().then((mod) => {
        const instantiated = mod.instantiateCanvasTemplate(templateId, {
          customTemplates,
          variant,
        });
        const viewport = mod.computeInitialTemplateViewport(instantiated.elements);
        const cleanTitle = title.trim() || instantiated.defaultTitle;
        const appType: SubAppId =
          templateId.startsWith('workshop-') || instantiated.tags.some((t) => /retro|workshop|brainstorm|journey/i.test(t))
            ? 'workshop'
            : templateId.startsWith('arch-') ||
              templateId.startsWith('erd-') ||
              instantiated.tags.some((t) => /architecture|c4|erd|cloud|sql|kubernetes/i.test(t))
            ? 'architect'
            : 'sketch';
        const complexityMode = subAppToComplexityMode(appType);
        const preset = MODE_AESTHETIC_PRESETS[complexityMode];
        const modeSpec = appTheme === 'dark' ? preset.dark : preset.light;

        const newScene: SceneDocument = {
          id: `scene_${Date.now()}`,
          appType,
          title: cleanTitle,
          folderId: folderId || folders[0]?.id || 'folder_arch',
          tags: instantiated.tags,
          updatedAt: 'Just now',
          isFavorite: false,
          author: firebaseUser?.displayName || 'Guest Creator',
          collaboratorsCount: 1,
          elements: instantiated.elements,
          comments: [],
          appState: {
            viewBackgroundColor: modeSpec.canvasBg,
            zoom: viewport.zoom,
            scrollX: viewport.scrollX,
            scrollY: viewport.scrollY,
            gridSize: 20,
            gridStyle: instantiated.gridStyle || modeSpec.gridStyle,
            theme: appTheme,
            zenModeEnabled: false,
            viewModeEnabled: false,
            complexityMode,
            snapToPort: appType === 'architect',
            roughBowing: appType === 'sketch' ? 1 : 0,
            hachureGap: 5,
          },
        };

        setQuickStartModal((prev) => ({ ...prev, open: false }));
        setSharedScene(null);
        setUrlViewMode(false);
        setFocusElementId(null);
        setScenes((prev) => [newScene, ...prev]);
        setActiveSceneId(newScene.id);
        setEditorInitialMode('default');
        navigateToView('editor', { subApp: appType, workspaceLens: appType, sceneId: newScene.id });

        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, newScene, true);
        }
      });
    },
    [appTheme, customTemplates, ensureCanvasTemplatesMod, firebaseUser, folders, navigateToView, workspaceId]
  );

  const handleInsertTemplateIntoActive = useCallback(
    ({
      templateId,
      variant = 'populated',
    }: {
      templateId: CanvasTemplateId;
      variant?: TemplateStartVariant;
    }) => {
      void ensureCanvasTemplatesMod().then((mod) => {
        const pool = [...mod.CANVAS_TEMPLATES, ...customTemplates];
        const tpl = pool.find((t) => t.id === templateId);
        if (!tpl || tpl.id === 'blank') return;

        const { offsetX, offsetY } = mod.computeNonOverlappingInsertOrigin(
          activeScene.elements,
          tpl.previewElements
        );
        const instantiated = mod.instantiateCanvasTemplate(templateId, {
          customTemplates,
          variant,
          offset: { x: offsetX, y: offsetY },
        });

        const updated: SceneDocument = {
          ...activeScene,
          updatedAt: 'Just now',
          elements: [...activeScene.elements, ...instantiated.elements],
        };

        setQuickStartModal((prev) => ({ ...prev, open: false }));
        handleUpdateScene(updated);
        if (instantiated.elements[0]?.id) {
          setFocusElementId(instantiated.elements[0].id);
        }
      });
    },
    [activeScene, customTemplates, ensureCanvasTemplatesMod, handleUpdateScene]
  );

  const handleCreatePageFromTemplate = useCallback(
    ({
      templateId,
      title,
      variant = 'populated',
    }: {
      templateId: CanvasTemplateId;
      title: string;
      variant?: TemplateStartVariant;
    }) => {
      if (!activeScene) return;
      void ensureCanvasTemplatesMod().then((mod) => {
        const instantiated = mod.instantiateCanvasTemplate(templateId, {
          customTemplates,
          variant,
        });
        const existingPages =
          activeScene.pages && activeScene.pages.length > 0
            ? activeScene.pages.map((p) =>
                p.id === (activeScene.activePageId || activeScene.pages![0].id)
                  ? { ...p, elements: activeScene.elements }
                  : p
              )
            : [
                {
                  id: activeScene.activePageId || 'page_1',
                  name: 'Page 1',
                  elements: activeScene.elements,
                  guides: activeScene.guides,
                },
              ];
        const newPageId = `page_${Date.now()}`;
        const newPage = {
          id: newPageId,
          name: title.trim() || instantiated.defaultTitle || `Page ${existingPages.length + 1}`,
          elements: instantiated.elements,
        };
        const viewport = mod.computeInitialTemplateViewport(instantiated.elements);
        const updated: SceneDocument = {
          ...activeScene,
          updatedAt: 'Just now',
          activePageId: newPageId,
          pages: [...existingPages, newPage],
          elements: instantiated.elements,
          appState: {
            ...activeScene.appState,
            zoom: viewport.zoom,
            scrollX: viewport.scrollX,
            scrollY: viewport.scrollY,
          },
        };
        setQuickStartModal((prev) => ({ ...prev, open: false }));
        handleUpdateScene(updated);
      });
    },
    [activeScene, customTemplates, ensureCanvasTemplatesMod, handleUpdateScene]
  );

  const handleCreateFromMermaid = useCallback(
    ({
      title,
      folderId,
      elements,
    }: {
      title: string;
      folderId: string | null;
      elements: ExcalidrawElement[];
    }) => {
      void ensureCanvasTemplatesMod().then((mod) => {
        const cloned = mod.cloneElementsWithRemappedBindings(elements, 0, 0, 'mmd');
        const viewport = mod.computeInitialTemplateViewport(cloned);
        const newScene: SceneDocument = {
          id: `scene_${Date.now()}`,
          appType: 'architect',
          title: title.trim() || 'Mermaid Diagram',
          folderId: folderId || folders[0]?.id || 'folder_arch',
          tags: ['Mermaid', 'Architect'],
          updatedAt: 'Just now',
          isFavorite: false,
          author: firebaseUser?.displayName || 'Guest Creator',
          collaboratorsCount: 1,
          elements: cloned,
          comments: [],
          appState: {
            viewBackgroundColor: appTheme === 'dark' ? '#0B1221' : '#F8FAFC',
            zoom: viewport.zoom,
            scrollX: viewport.scrollX,
            scrollY: viewport.scrollY,
            gridSize: 20,
            gridStyle: appTheme === 'dark' ? 'blueprint' : 'grid',
            theme: appTheme,
            zenModeEnabled: false,
            viewModeEnabled: false,
            complexityMode: 'pro',
            snapToPort: true,
            roughBowing: 0,
            hachureGap: 5,
          },
        };

        setQuickStartModal((prev) => ({ ...prev, open: false }));
        setSharedScene(null);
        setUrlViewMode(false);
        setFocusElementId(null);
        setScenes((prev) => [newScene, ...prev]);
        setActiveSceneId(newScene.id);
        setEditorInitialMode('default');
        navigateToView('editor', { subApp: 'architect', workspaceLens: 'architect', sceneId: newScene.id });

        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, newScene, true);
        }
      });
    },
    [appTheme, ensureCanvasTemplatesMod, firebaseUser, folders, navigateToView, workspaceId]
  );

  const handleInsertFromMermaid = useCallback(
    (elements: ExcalidrawElement[]) => {
      if (elements.length === 0) return;
      void ensureCanvasTemplatesMod().then((mod) => {
        const { offsetX, offsetY } = mod.computeNonOverlappingInsertOrigin(
          activeScene.elements,
          elements
        );
        const cloned = mod.cloneElementsWithRemappedBindings(elements, offsetX, offsetY, 'mmd');
        const updated: SceneDocument = {
          ...activeScene,
          updatedAt: 'Just now',
          elements: [...activeScene.elements, ...cloned],
        };

        setQuickStartModal((prev) => ({ ...prev, open: false }));
        handleUpdateScene(updated);
        if (cloned[0]?.id) {
          setFocusElementId(cloned[0].id);
        }
      });
    },
    [activeScene, ensureCanvasTemplatesMod, handleUpdateScene]
  );

  const handleRenameScene = (sceneId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated = { ...s, title: clean, updatedAt: 'Just now' };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleDuplicateScene = (sceneId: string) => {
    const source = scenes.find((s) => s.id === sceneId);
    if (!source) return;
    const copy: SceneDocument = {
      ...source,
      id: `scene_${Date.now()}`,
      title: `${source.title} (Copy)`,
      updatedAt: 'Just now',
      isFavorite: false,
      isTrashed: false,
      shareId: '',
      shareMode: 'private',
      elements: source.elements.map((el, idx) => ({
        ...el,
        id: `${el.id}_dup_${idx}`,
      })),
    };
    setScenes((prev) => [copy, ...prev]);
    if (firebaseUser && workspaceId) {
      void saveCloudScene(workspaceId, firebaseUser.uid, copy, true);
    }
  };

  const handleMoveSceneToFolder = (sceneId: string, folderId: string) => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated = { ...s, folderId, updatedAt: 'Just now' };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleCreateFolder = (name: string, parentId: string | null) => {
    const newFolder: WorkspaceFolder = {
      id: `folder_${Date.now()}`,
      name,
      parentId,
      color: '#1d5bff',
      iconName: 'Folder',
    };
    setFolders((prev) => [...prev, newFolder]);
    if (firebaseUser && workspaceId) {
      void saveCloudFolder(workspaceId, firebaseUser.uid, newFolder, true);
    }
  };

  const handleRenameFolder = (folderId: string, name: string, color?: string) => {
    setFolders((prev) =>
      prev.map((f) => {
        if (f.id !== folderId) return f;
        const updated: WorkspaceFolder = {
          ...f,
          name: name.trim() || f.name,
          color: color || f.color,
        };
        if (firebaseUser && workspaceId) {
          void saveCloudFolder(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleDeleteFolder = (folderId: string) => {
    if (folders.length <= 1) return;
    const fallbackFolderId = folders.find((f) => f.id !== folderId)?.id || 'folder_arch';
    setFolders((prev) => prev.filter((f) => f.id !== folderId && f.parentId !== folderId));
    setScenes((prev) =>
      prev.map((s) => {
        if (s.folderId !== folderId) return s;
        const updated = { ...s, folderId: fallbackFolderId };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
    if (firebaseUser && workspaceId) {
      void deleteCloudFolder(workspaceId, folderId);
    }
  };

  const handleToggleFavorite = (sceneId: string) => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated = { ...s, isFavorite: !s.isFavorite };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleTrashScene = (sceneId: string, restore = false) => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated = { ...s, isTrashed: !restore, isArchived: restore ? false : s.isArchived };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleArchiveScene = (sceneId: string, restore = false) => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated = { ...s, isArchived: !restore, updatedAt: 'Just now' };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleEmptyTrash = () => {
    const trashedIds = scenes.filter((s) => s.isTrashed).map((s) => s.id);
    if (trashedIds.length === 0) return;
    setScenes((prev) => prev.filter((s) => !s.isTrashed));
    for (const id of trashedIds) {
      void deleteSceneFromVault(id);
      if (firebaseUser && workspaceId) {
        void deleteCloudScene(workspaceId, id);
      }
    }
  };

  const handleUpdateSceneShare = (sceneId: string, patch: BoardShareUpdate) => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated: SceneDocument = {
          ...s,
          shareMode: patch.shareMode,
          shareLinkToken: patch.shareLinkToken,
          allowEmbed: patch.allowEmbed,
          openSessionExpiresAt: patch.openSessionExpiresAt,
          sharePasswordHint: patch.sharePasswordHint,
          shareId: patch.shareMode === 'private' ? undefined : s.shareId,
          updatedAt: 'Just now',
        };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleUpdateSceneTags = (sceneId: string, tags: string[]) => {
    const cleaned = Array.from(
      new Set(tags.map((t) => t.trim()).filter(Boolean))
    ).slice(0, 8);
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const updated = { ...s, tags: cleaned, updatedAt: 'Just now' };
        if (firebaseUser && workspaceId) {
          void saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
        }
        return updated;
      })
    );
  };

  const handleImportBoardScene = (importedScene: SceneDocument, openImmediately = true) => {
    let targetScene = importedScene;
    if (scenesRef.current.some((s) => s.id === importedScene.id)) {
      targetScene = {
        ...importedScene,
        id: `${importedScene.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      };
    }
    targetScene = {
      ...targetScene,
      updatedAt: targetScene.updatedAt || 'Just now',
    };
    setScenes((prev) => [targetScene, ...prev]);
    void saveSceneToVault(targetScene);
    if (firebaseUser && workspaceId) {
      void saveCloudScene(workspaceId, firebaseUser.uid, targetScene, true);
    }
    if (openImmediately) {
      const sub = resolveSceneSubApp(targetScene);
      setSharedScene(null);
      setUrlViewMode(false);
      setFocusElementId(null);
      setActiveSceneId(targetScene.id);
      setEditorInitialMode('default');
      navigateToView('editor', { subApp: sub, workspaceLens: sub, sceneId: targetScene.id });
    }
  };

  const handleInstallCommunityPack = (packId: string) => {
    setLibraries((prev) => {
      const next = installCommunityLibraryPack(prev, packId);
      const installed = next.find((l) => l.id === packId);
      if (installed && firebaseUser && workspaceId) {
        void saveCloudLibrary(workspaceId, firebaseUser.uid, installed, true);
      }
      return next;
    });
  };

  const handleRemoveCommunityPack = (packId: string) => {
    setLibraries((prev) => removeCommunityLibraryPack(prev, packId));
  };

  const handleDeletePermanent = (sceneId: string) => {
    setScenes((prev) => prev.filter((s) => s.id !== sceneId));
    void deleteSceneFromVault(sceneId);
    if (firebaseUser && workspaceId) {
      void deleteCloudScene(workspaceId, sceneId);
    }
  };

  const handleImportLibraries = (imported: LibraryComponent[]) => {
    if (imported.length === 0) return;
    setLibraries((prev) => [...imported, ...prev]);
    if (firebaseUser && workspaceId) {
      for (const lib of imported) {
        void saveCloudLibrary(workspaceId, firebaseUser.uid, lib, true);
      }
    }
  };

  const handleUpdateFolderContext = (folderId: string, contextText: string) => {
    setFolderContexts((prev) => ({
      ...prev,
      [folderId]: contextText,
    }));
  };

  const handleSaveSelectionToLibrary = (name: string, elements: ExcalidrawElement[]) => {
    const newLib: LibraryComponent = {
      id: `lib_${Date.now()}`,
      name,
      category: 'Personal',
      elements: elements.map((el) => ({ ...el })),
    };
    setLibraries((prev) => [newLib, ...prev]);
    if (firebaseUser && workspaceId) {
      void saveCloudLibrary(workspaceId, firebaseUser.uid, newLib, true);
    }
  };

  const handleInsertLibraryToNewScene = (
    lib: LibraryComponent,
    target: 'active' | 'new' = 'active'
  ) => {
    const existingTarget =
      target === 'active'
        ? !activeScene.isTrashed
          ? activeScene
          : scenes.find((s) => !s.isTrashed)
        : undefined;

    const cloned = lib.elements.map((el, idx) =>
      createExcalidrawElement({
        ...el,
        id: `lib_inst_${Date.now()}_${idx}`,
        x: 240 + idx * 190,
        y: 220,
      })
    );

    setSharedScene(null);
    setUrlViewMode(false);
    setFocusElementId(cloned[0]?.id || null);

    if (existingTarget) {
      const updatedTarget: SceneDocument = {
        ...existingTarget,
        updatedAt: 'Just now',
        elements: [...existingTarget.elements, ...cloned],
      };
      setActiveSceneId(existingTarget.id);
      handleUpdateScene(updatedTarget);
    } else {
      const created: SceneDocument = {
        id: `scene_${Date.now()}`,
        title: `${lib.name} Canvas`,
        folderId: folders[0]?.id || 'folder_arch',
        tags: ['Library', 'Studio'],
        updatedAt: 'Just now',
        isFavorite: false,
        author: firebaseUser?.displayName || 'Guest Creator',
        collaboratorsCount: 1,
        elements: cloned,
        comments: [],
        appState: {
          viewBackgroundColor: '#fbfbf9',
          zoom: 1,
          scrollX: 0,
          scrollY: 0,
          gridSize: 24,
          gridStyle: 'dots',
          theme: appTheme,
          zenModeEnabled: false,
          viewModeEnabled: false,
          roughBowing: 1,
          hachureGap: 5,
        },
      };
      setScenes((prev) => [created, ...prev]);
      setActiveSceneId(created.id);
      if (firebaseUser && workspaceId) {
        void saveCloudScene(workspaceId, firebaseUser.uid, created, true);
      }
      setEditorInitialMode('default');
      navigateToView('editor', { subApp: 'sketch', workspaceLens: 'sketch', sceneId: created.id });
      return;
    }

    const targetSub = resolveSceneSubApp(existingTarget);
    setEditorInitialMode('default');
    navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: existingTarget.id });
  };

  const handleInviteMember = async (
    email: string,
    role: WorkspaceMember['role']
  ): Promise<GovernanceMutationResult> => {
    const res = await inviteMemberOnServer(email, role);
    if (!res.ok) {
      return res;
    }
    if (res.members && res.members.length > 0) {
      setMembers(res.members);
    } else if (res.member) {
      setMembers((prev) => [...prev, res.member!]);
    }
    if (firebaseUser && workspaceId && res.member) {
      void saveWorkspaceMember(workspaceId, res.member, true);
    }
    return res;
  };

  const handleUpdateMemberRole = async (
    memberId: string,
    role: WorkspaceMember['role']
  ): Promise<GovernanceMutationResult> => {
    const res = await updateMemberRoleOnServer(memberId, role);
    if (!res.ok) {
      return res;
    }
    if (res.members) {
      setMembers(res.members);
    } else {
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
    }
    const updatedMember = res.member || members.find((m) => m.id === memberId);
    if (firebaseUser && workspaceId && updatedMember) {
      void saveWorkspaceMember(workspaceId, { ...updatedMember, role }, false);
    }
    return res;
  };

  const handleRemoveMember = async (memberId: string): Promise<GovernanceMutationResult> => {
    const res = await removeMemberOnServer(memberId);
    if (!res.ok) {
      return res;
    }
    if (res.members) {
      setMembers(res.members);
    } else {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    }
    if (activeMemberId === memberId) {
      handleSelectActiveMember('mem_local_owner');
    }
    if (firebaseUser && workspaceId) {
      void deleteWorkspaceMember(workspaceId, memberId);
    }
    return res;
  };

  const handleUpdatePolicies = (patch: {
    ssoEnabled?: boolean;
    domainCaptureEnabled?: boolean;
    allowOpenSessions?: boolean;
    verifiedDomain?: string;
  }) => {
    void (async () => {
      try {
        const resp = await authorizedFetch('/api/workspace/policies', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        if (!resp.ok) return;
      } catch {
        // offline fallback
      }
      setPolicies((prev) => ({ ...prev, ...patch }));
      if (firebaseUser && workspaceId) {
        void updateWorkspacePolicies(workspaceId, patch);
      }
    })();
  };

  const handlePublishShareLink = async (
    scene: SceneDocument,
    mode: 'view' | 'edit'
  ): Promise<string | null> => {
    if (!firebaseUser || !workspaceId) {
      return `${window.location.origin}/?view=editor&scene=${encodeURIComponent(scene.id)}&mode=${mode}`;
    }
    const shareId = await publishPublicShare(workspaceId, firebaseUser.uid, scene, mode);
    const updated: SceneDocument = { ...scene, shareId, shareMode: mode };
    setScenes((prev) => prev.map((s) => (s.id === scene.id ? updated : s)));
    await saveCloudScene(workspaceId, firebaseUser.uid, updated, false);
    return `${window.location.origin}/?share=${shareId}`;
  };

  const handleCreateCloudSnapshot = async (
    sceneId: string,
    snapshot: SceneVersionSnapshot
  ): Promise<void> => {
    if (!firebaseUser || !workspaceId) return;
    await createCloudVersionSnapshot(
      workspaceId,
      sceneId,
      firebaseUser.uid,
      firebaseUser.displayName || 'User',
      snapshot
    );
  };

  const handleSaveCloudComment = async (
    sceneId: string,
    comment: CommentThread,
    isCreate: boolean
  ): Promise<void> => {
    if (!firebaseUser || !workspaceId) return;
    await saveCloudComment(workspaceId, sceneId, firebaseUser.uid, comment, isCreate);
  };

  const handleDeleteCloudComment = async (
    sceneId: string,
    commentId: string
  ): Promise<void> => {
    if (!firebaseUser || !workspaceId) return;
    await deleteCloudComment(workspaceId, sceneId, commentId);
  };

  const userInfo = firebaseUser
    ? {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || undefined,
      }
    : null;

  const vaultSizeLabel = formatStorageBytes(
    estimateVaultSizeBytes({
      scenes,
      folders,
      libraries,
      members,
      recentColors: loadRecentColors(),
    })
  );

  const handleDownloadFullVaultBackup = async () => {
    const checkpointsByScene = await exportAllCheckpointsFromVault();
    const json = serializeVaultBackup({
      scenes,
      folders,
      libraries,
      members,
      policies,
      projectSpaces,
      notifications,
      recentColors: loadRecentColors(),
      folderContexts,
      checkpointsByScene,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calque_offline_vault_${new Date().toISOString().slice(0, 10)}.calque.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFullVaultBackup = async (
    file: File
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const rawText = await file.text();
      const parsed = parseVaultBackup(rawText);
      if (!parsed) {
        return {
          ok: false,
          message: `Could not restore "${file.name}": invalid JSON or unrecognized Calque vault schema.`,
        };
      }
      const nextScenes = parsed.scenes.length > 0 ? parsed.scenes : scenes;
      const nextFolders = parsed.folders.length > 0 ? parsed.folders : folders;
      const nextLibraries = parsed.libraries.length > 0 ? parsed.libraries : libraries;
      const nextContexts = parsed.folderContexts || folderContexts;
      const nextSpaces = parsed.projectSpaces ?? projectSpaces;
      const nextNotifs = parsed.notifications ?? notifications;

      if (parsed.scenes.length > 0) {
        setScenes(parsed.scenes);
        setActiveSceneId(parsed.scenes[0].id);
        await saveAllScenesToVault(parsed.scenes);
      }
      if (parsed.folders.length > 0) setFolders(parsed.folders);
      if (parsed.libraries.length > 0) setLibraries(parsed.libraries);
      if (parsed.folderContexts) setFolderContexts(parsed.folderContexts);
      if (parsed.members) setMembers(parsed.members);
      if (parsed.policies) setPolicies((prev) => ({ ...prev, ...parsed.policies }));
      if (parsed.projectSpaces) setProjectSpaces(parsed.projectSpaces);
      if (parsed.notifications) setNotifications(parsed.notifications);
      if (parsed.checkpointsByScene) {
        await importCheckpointsToVault(parsed.checkpointsByScene);
      }

      await saveVaultMeta({
        folders: nextFolders,
        libraries: nextLibraries,
        recentColors: parsed.recentColors || loadRecentColors(),
        folderContexts: nextContexts,
        sceneOrder: nextScenes.map((s) => s.id),
      });

      await saveWorkspaceToServer({
        scenes: nextScenes,
        folders: nextFolders,
        libraries: nextLibraries,
        folderContexts: nextContexts,
        projectSpaces: nextSpaces,
        notifications: nextNotifs,
      });

      return {
        ok: true,
        message: `Restored ${parsed.scenes.length} board${parsed.scenes.length === 1 ? '' : 's'}, ${parsed.folders.length} folders, and workspace metadata from "${file.name}".`,
      };
    } catch {
      return {
        ok: false,
        message: `Failed to read backup archive "${file.name}".`,
      };
    }
  };

  const createSceneFromImportedElements = (
    title: string,
    elements: ExcalidrawElement[],
    extraTag = 'Imported'
  ) => {
    const created: SceneDocument = {
      id: `scene_${Date.now()}`,
      title: title || 'Imported Canvas',
      folderId: folders[0]?.id || 'folder_arch',
      tags: [extraTag, 'Studio'],
      updatedAt: 'Just now',
      isFavorite: false,
      author: firebaseUser?.displayName || 'Guest Creator',
      collaboratorsCount: 1,
      elements,
      comments: [],
      appState: {
        viewBackgroundColor: '#fbfbf9',
        zoom: 1,
        scrollX: 0,
        scrollY: 0,
        gridSize: 24,
        gridStyle: 'dots',
        theme: appTheme,
        zenModeEnabled: false,
        viewModeEnabled: false,
        roughBowing: 1,
        hachureGap: 5,
      },
    };
    setSharedScene(null);
    setUrlViewMode(false);
    setFocusElementId(elements[0]?.id || null);
    setScenes((prev) => [created, ...prev]);
    setActiveSceneId(created.id);
    setEditorInitialMode('default');
    navigateToView('editor', { subApp: 'sketch', workspaceLens: 'sketch', sceneId: created.id });
    if (firebaseUser && workspaceId) {
      void saveCloudScene(workspaceId, firebaseUser.uid, created, true);
    }
  };

  const handleGlobalFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    e.preventDefault();
    setGlobalDropActive(false);
    const file = e.dataTransfer.files[0];

    if (file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.svg')) {
      const reader = new FileReader();
      reader.onload = () => {
        const imgEl = createExcalidrawElement({
          type: 'image',
          x: 160,
          y: 120,
          width: 420,
          height: 300,
          imageDataUrl: String(reader.result || ''),
          strokeColor: 'transparent',
          backgroundColor: 'transparent',
          name: file.name,
        });
        createSceneFromImportedElements(file.name.replace(/\.[^/.]+$/, ''), [imgEl]);
      };
      reader.readAsDataURL(file);
      return;
    }

    const isArchive = /\.(rtb|lucid|jam|zip)$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rawPayload =
          isArchive && reader.result instanceof ArrayBuffer
            ? new Uint8Array(reader.result)
            : String(reader.result || '');
        const universal = importUniversalWorkspaceFile(
          rawPayload,
          file.name,
          folders[0]?.id || 'folder_arch',
          'sketch'
        );
        if (universal && universal.scene.elements.length > 0) {
          handleImportBoardScene(universal.scene, true);
          return;
        }
        if (!isArchive && typeof rawPayload === 'string') {
          const parsed = parseImportedFileToElements(
            file.name,
            rawPayload,
            { x: 360, y: 260 },
            appTheme
          );
          if (parsed.elements.length > 0) {
            createSceneFromImportedElements(parsed.title, parsed.elements);
          }
        }
      } catch (err) {
        console.error('Failed to import dropped file:', err);
      }
    };
    if (isArchive) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  if (activeView === 'deck-live') {
    return (
      <Suspense fallback={<StudioSuspenseFallback label="Live Presentation" />}>
        <DeckLiveAudiencePage
          sessionId={activeResourceId}
          allScenes={scenes}
          onBackHome={() => navigateToView('home')}
        />
      </Suspense>
    );
  }

  if (activeView === 'review-room') {
    return (
      <Suspense fallback={<StudioSuspenseFallback label="Review Room" />}>
        <DeckReviewRoomPage
          roomId={activeResourceId}
          allScenes={scenes}
          onOpenBoard={(id) => {
            const targetScene = scenes.find((s) => s.id === id);
            const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'deck';
            setActiveSceneId(id);
            navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
          }}
          onBackHome={() => navigateToView('home')}
        />
      </Suspense>
    );
  }

  if (activeView === 'embed') {
    const requestedEmbedId = initialResolvedRoute.sceneId || '';
    const localMatched = requestedEmbedId
      ? scenes.find((s) => s.id === requestedEmbedId && !s.isTrashed) || null
      : null;
    const remoteMatched =
      embedRemoteState.sceneId === requestedEmbedId ? embedRemoteState.scene : null;
    const embedScene =
      embedRemoteState.sceneId === requestedEmbedId && embedRemoteState.error
        ? null
        : remoteMatched || localMatched;
    const embedLoading =
      embedRemoteState.sceneId === requestedEmbedId && embedRemoteState.loading && !localMatched;

    return (
      <Suspense fallback={<StudioSuspenseFallback label="Calque Embed" />}>
        <InteractiveEmbedViewer
          scene={embedScene}
          requestedSceneId={requestedEmbedId}
          loading={embedLoading}
          errorMessage={
            embedRemoteState.sceneId === requestedEmbedId ? embedRemoteState.error : null
          }
          onBackToWorkspace={() => navigateToView('workspace')}
          onOpenFullEditor={() => {
            if (!embedScene) return;
            const sub = resolveSceneSubApp(embedScene);
            setActiveSceneId(embedScene.id);
            navigateToView('editor', { subApp: sub, workspaceLens: sub, sceneId: embedScene.id });
          }}
        />
      </Suspense>
    );
  }

  if (urlSessionPending && activeView === 'editor') {
    return <StudioSuspenseFallback label="Verifying Session" />;
  }

  if (urlSessionError) {
    return (
      <div
        data-testid="url-session-error-view"
        className="min-h-screen w-full flex items-center justify-center bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4"
        role="dialog"
        aria-modal="true"
        aria-label={urlSessionError.title}
      >
        <div className="w-full max-w-md rounded-[14px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-2xl p-6 space-y-4">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-rose-600 dark:text-rose-400">
            {urlSessionError.kind === 'open-session' ? 'Guest Open Session' : 'Board Link Error'}
          </div>
          <h2 className="font-display text-lg font-bold">{urlSessionError.title}</h2>
          <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
            {urlSessionError.message}
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              data-testid="url-session-error-return-btn"
              onClick={() => {
                setUrlSessionPending(false);
                setUrlSessionError(null);
                navigateToView('workspace', { replace: true });
              }}
              className="h-8 px-3.5 rounded-[6px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-xs font-semibold cursor-pointer"
            >
              Return to Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }

  const globalPaletteAndSuiteOverlays = (
    <>
      {globalPaletteOpen && (
        <div
          onClick={() => setGlobalPaletteOpen(false)}
          data-testid="global-command-palette"
          className="oc-command-overlay fixed inset-0 z-[125] bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-20 p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="oc-command-dialog oc-floating-paper w-full max-w-xl rounded-[14px] text-[var(--velum-ink)] overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--velum-border)]/80">
              <input
                autoFocus
                type="text"
                data-testid="global-command-palette-input"
                value={globalPaletteQuery}
                onChange={(e) => setGlobalPaletteQuery(e.target.value)}
                placeholder="Jump to studio, search boards, or launch AI Suite Pipeline..."
                className="flex-1 bg-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border-strong)] border-b-2 bg-[var(--velum-surface)] font-mono-tabular text-[10px] text-[var(--velum-ink-secondary)]">
                Esc
              </kbd>
            </div>
            <div className="max-h-96 overflow-y-auto velum-thin-scroll p-2.5 space-y-2 text-xs">
              <button
                type="button"
                data-testid="global-palette-ai-suite-btn"
                onClick={() => {
                  setGlobalPaletteOpen(false);
                  setSuitePipelineOpen(true);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[10px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-left cursor-pointer hover:opacity-90 transition-opacity"
              >
                <div className="min-w-0">
                  <div className="font-semibold">AI Suite Pipeline — Build Linked Schema · Flow · Plan · Deck</div>
                  <div className="text-[11px] opacity-75">
                    Compile 1 prompt or .prisma/.sql/OpenAPI schema into 4 live boards
                  </div>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider shrink-0">Run</span>
              </button>

              <button
                type="button"
                data-testid="global-palette-studio-ai-btn"
                onClick={() => {
                  setGlobalPaletteOpen(false);
                  setStudioCopilotOpen(true);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border border-[var(--velum-border)] hover:border-[#000000] dark:hover:border-[#ffffff] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-left cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold flex items-center gap-1.5">
                    <span>Studio AI Copilot</span>
                    <kbd className="px-1.5 py-0.2 rounded-[4px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] font-mono text-[9.5px]">⌘J</kbd>
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">
                    Active studio audits, BPMN/DDL healing, smart expansions, and cross-studio bridges
                  </div>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--velum-accent)] font-semibold shrink-0">Open</span>
              </button>

              {(!globalPaletteQuery.trim() ||
                'switch studio workspace trace huddle schema frame flow atlas plan deck'.includes(
                  globalPaletteQuery.trim().toLowerCase()
                )) && (
                <div className="space-y-1">
                  <div className="px-2 pt-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Switch Studio
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
                    {(Object.keys(SUB_APP_DEFINITIONS) as SubAppId[])
                      .filter((subId) => {
                        const q = globalPaletteQuery.trim().toLowerCase();
                        if (!q) return true;
                        const def = SUB_APP_DEFINITIONS[subId];
                        return (
                          def.name.toLowerCase().includes(q) ||
                          def.fullName.toLowerCase().includes(q) ||
                          subId.includes(q)
                        );
                      })
                      .map((subId) => {
                        const def = SUB_APP_DEFINITIONS[subId];
                        return (
                          <button
                            key={subId}
                            type="button"
                            data-testid={`global-palette-switch-${subId}`}
                            onClick={() => {
                              setGlobalPaletteOpen(false);
                              handleLaunchSubApp(subId);
                            }}
                            className="px-2.5 py-1.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[#000000] dark:hover:border-[#ffffff] text-left cursor-pointer transition-colors"
                          >
                            <div className="font-semibold text-[11.5px] truncate">{def.name}</div>
                            <div className="text-[10px] text-[var(--velum-ink-muted)] truncate">{def.shortTagline}</div>
                          </button>
                        );
                      })}
                    <button
                      type="button"
                      data-testid="global-palette-switch-workspace"
                      onClick={() => {
                        setGlobalPaletteOpen(false);
                        navigateToView('workspace');
                      }}
                      className="px-2.5 py-1.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[#000000] dark:hover:border-[#ffffff] text-left cursor-pointer transition-colors"
                    >
                      <div className="font-semibold text-[11.5px] truncate">Hub</div>
                      <div className="text-[10px] text-[var(--velum-ink-muted)] truncate">Workspace</div>
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <div className="px-2 pt-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Boards & Files
                </div>
                {searchScenesDeep(
                  scenes.filter((s) => !s.isTrashed),
                  globalPaletteQuery
                )
                  .slice(0, 8)
                  .map((hit) => (
                    <button
                      key={hit.scene.id}
                      type="button"
                      onClick={() => {
                        const sub = resolveSceneSubApp(hit.scene);
                        setGlobalPaletteOpen(false);
                        setActiveSceneId(hit.scene.id);
                        setFocusElementId(hit.matchedElementId || null);
                        navigateToView('editor', {
                          subApp: sub,
                          workspaceLens: sub,
                          sceneId: hit.scene.id,
                        });
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[9px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium truncate">{hit.scene.title}</div>
                        {hit.matchSource === 'element' && hit.matchSnippet && (
                          <div className="text-[11px] text-[var(--velum-accent)] truncate">
                            Match: &ldquo;{hit.matchSnippet}&rdquo;
                          </div>
                        )}
                      </div>
                      <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                        Open
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {suitePipelineOpen && (
        <Suspense fallback={null}>
          <SuitePipelineModal
            open={suitePipelineOpen}
            folderId={folders[0]?.id || 'folder_arch'}
            author={firebaseUser?.displayName || 'Workspace Lead'}
            theme={appTheme}
            onClose={() => setSuitePipelineOpen(false)}
            onCommitSuite={handleCommitLinkedSuite}
          />
        </Suspense>
      )}

      {studioCopilotOpen && (
        <Suspense fallback={null}>
          <StudioAiCopilotModal
            open={studioCopilotOpen}
            scene={activeScene}
            allScenes={scenes}
            onClose={() => setStudioCopilotOpen(false)}
            onApplyUpdatedScene={(updated) => {
              handleUpdateScene(updated);
            }}
            onSpawnAndOpenScene={(spawned, openImmediately) => {
              dirtySceneIdsRef.current.add(spawned.id);
              setScenes((prev) => [spawned, ...prev]);
              saveSceneToVault(spawned).catch(() => {});
              if (firebaseUser && workspaceId) {
                void saveCloudScene(workspaceId, firebaseUser.uid, spawned, true);
              }
              if (openImmediately) {
                const targetSub = resolveSceneSubApp(spawned);
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                setActiveSceneId(spawned.id);
                setEditorInitialMode('default');
                navigateToView('editor', {
                  subApp: targetSub,
                  workspaceLens: targetSub,
                  sceneId: spawned.id,
                });
              }
            }}
            onOpenSuitePipeline={() => {
              setStudioCopilotOpen(false);
              setSuitePipelineOpen(true);
            }}
          />
        </Suspense>
      )}
    </>
  );

  const activeWorkspaceStyle =
    customStyles.find((s) => s.id === activeStyleId) || customStyles[0] || null;

  const workspaceRouter: WorkspaceRouterContext = {
    activeView,
    activeResourceId,
    activeSceneId,
    editorMode: editorRouteMode,
    settingsTab: settingsRouteTab,
    navigate: (view, opts) => {
      navigateToView(view, opts);
      if (!opts?.hash) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
  };

  const workspaceData: WorkspaceSharedData = {
    scenes,
    folders,
    libraries,
    projectSpaces,
    members,
    folderContexts,
    customTemplates,
    aiSessions,
    presets: aiPresets,
    styles: customStyles,
    activeStyleId,
    theme: appTheme,
    user: userInfo
      ? {
          uid: firebaseUser?.uid,
          displayName: userInfo.displayName || 'Workspace Member',
          email: userInfo.email || '',
          photoURL: userInfo.photoURL,
        }
      : null,
    workspacePlan,
    policies,
    aiSpeedProfile,
    memoryEntries,
    localSaveStatus,
    cloudSyncStatus,
    vaultSizeLabel,
    activeMemberId,
    activeMemberRole,
  };

  const workspaceActions: WorkspaceSharedActions = {
    onToggleTheme: handleToggleTheme,
    onOpenCommandPalette: () => setGlobalPaletteOpen(true),
    onSignInGoogle: handleSignInGoogle,
    onSignOut: handleSignOut,
    onOpenFile: (fileId, mode = 'split') => {
      setSharedScene(null);
      setUrlViewMode(false);
      setFocusElementId(null);
      setActiveSceneId(fileId);
      setEditorInitialMode('default');
      setEditorRouteMode(mode);
      navigateToView('app-file-editor', {
        sceneId: fileId,
        resourceId: fileId,
        editorMode: mode,
      });
    },
    onCreateDocumentFile: (options) => {
      const targetFolder = options?.folderId || folders[0]?.id || 'folder_arch';
      const createdTitle = options?.title || 'Untitled Technical RFC';
      const complexityMode = subAppToComplexityMode('architect');
      const preset = MODE_AESTHETIC_PRESETS[complexityMode];
      const modeSpec = appTheme === 'dark' ? preset.dark : preset.light;
      const newScene: SceneDocument = {
        id: `scene_doc_${Date.now()}`,
        appType: 'architect',
        title: createdTitle,
        folderId: targetFolder,
        tags: ['Technical Doc', 'Architect'],
        updatedAt: new Date().toISOString(),
        isFavorite: false,
        author: firebaseUser?.displayName || 'Guest Creator',
        collaboratorsCount: 1,
        elements: [],
        proposalMarkdown: `# ${createdTitle}\n\n## Overview\nDescribe the system goals, constraints, and key architectural decisions here.\n\n## Architecture\nType \`/\` to insert diagrams, tables, callouts, or Figure embeds.\n`,
        comments: [],
        appState: {
          viewBackgroundColor: modeSpec.canvasBg,
          zoom: 1,
          scrollX: 0,
          scrollY: 0,
          gridSize: 20,
          gridStyle: modeSpec.gridStyle,
          theme: appTheme,
          zenModeEnabled: false,
          viewModeEnabled: false,
          complexityMode,
          snapToPort: true,
          roughBowing: 0,
          hachureGap: 5,
        },
      };
      setSharedScene(null);
      setUrlViewMode(false);
      setFocusElementId(null);
      setScenes((prev) => [newScene, ...prev]);
      if (options?.projectId) {
        setProjectSpaces((prev) =>
          prev.map((p) =>
            p.id === options.projectId
              ? { ...p, boardIds: Array.from(new Set([newScene.id, ...p.boardIds])) }
              : p
          )
        );
      }
      setActiveSceneId(newScene.id);
      setEditorInitialMode('default');
      setEditorRouteMode('split');
      navigateToView('app-file-editor', {
        sceneId: newScene.id,
        resourceId: newScene.id,
        editorMode: 'split',
      });
    },
    onCreateDiagramFile: (options) => {
      const targetFolder = options?.folderId || folders[0]?.id || 'folder_arch';
      const appType = options?.appType || 'architect';
      const title = options?.title || 'Untitled Architecture Diagram';
      const complexityMode = subAppToComplexityMode(appType);
      const preset = MODE_AESTHETIC_PRESETS[complexityMode];
      const modeSpec = appTheme === 'dark' ? preset.dark : preset.light;
      const newScene: SceneDocument = {
        id: `scene_diag_${Date.now()}`,
        appType,
        title,
        folderId: targetFolder,
        tags: ['Diagram', SUB_APP_DEFINITIONS[appType].name],
        updatedAt: new Date().toISOString(),
        isFavorite: false,
        author: firebaseUser?.displayName || 'Guest Creator',
        collaboratorsCount: 1,
        elements: createTemplateSceneElements(options?.template || 'architecture'),
        comments: [],
        appState: {
          viewBackgroundColor: modeSpec.canvasBg,
          zoom: 1,
          scrollX: 0,
          scrollY: 0,
          gridSize: 20,
          gridStyle: modeSpec.gridStyle,
          theme: appTheme,
          zenModeEnabled: false,
          viewModeEnabled: false,
          complexityMode,
          snapToPort: appType === 'architect',
          roughBowing: appType === 'sketch' ? 1 : 0,
          hachureGap: 5,
        },
      };
      setSharedScene(null);
      setUrlViewMode(false);
      setFocusElementId(null);
      setScenes((prev) => [newScene, ...prev]);
      if (options?.projectId) {
        setProjectSpaces((prev) =>
          prev.map((p) =>
            p.id === options.projectId
              ? { ...p, boardIds: Array.from(new Set([newScene.id, ...p.boardIds])) }
              : p
          )
        );
      }
      setActiveSceneId(newScene.id);
      setEditorInitialMode('default');
      setEditorRouteMode('canvas');
      navigateToView('app-file-editor', {
        sceneId: newScene.id,
        resourceId: newScene.id,
        editorMode: 'canvas',
      });
    },
    onCreateSubAppFile: (app, initialMode) => {
      handleCreateSubAppScene(app, initialMode);
    },
    onOpenNewCanvasModal: handleOpenNewCanvasModal,
    onUpdateScene: handleUpdateScene,
    onRenameScene: handleRenameScene,
    onDuplicateScene: handleDuplicateScene,
    onMoveSceneToFolder: handleMoveSceneToFolder,
    onToggleFavorite: handleToggleFavorite,
    onArchiveScene: handleArchiveScene,
    onTrashScene: handleTrashScene,
    onDeletePermanent: handleDeletePermanent,
    onEmptyTrash: handleEmptyTrash,
    onUpdateSceneShare: handleUpdateSceneShare,
    onUpdateSceneTags: handleUpdateSceneTags,
    onCreateFolder: handleCreateFolder,
    onRenameFolder: handleRenameFolder,
    onDeleteFolder: handleDeleteFolder,
    onUpdateFolderContext: handleUpdateFolderContext,
    onUpdateProjectSpaces: setProjectSpaces,
    onCreateCanvasFromTemplate: handleCreateCanvasFromTemplate,
    onSaveCustomTemplate: (input) =>
      handleSaveCustomTemplate({
        ...input,
        gridStyle: input.gridStyle ?? 'dots',
      }),
    onDeleteCustomTemplate: handleDeleteCustomTemplate,
    onInsertLibraryToScene: (lib, target = 'new') => {
      if (target === 'active' && activeScene) {
        handleUpdateScene({
          ...activeScene,
          elements: sanitizeSceneElements([...(activeScene.elements || []), ...(lib.elements || [])]),
          updatedAt: new Date().toISOString(),
        });
        workspaceActions.onOpenFile(activeScene.id, 'canvas');
        return;
      }
      handleInsertLibraryToNewScene(lib);
    },
    onImportLibraries: handleImportLibraries,
    onInstallCommunityPack: handleInstallCommunityPack,
    onRemoveCommunityPack: handleRemoveCommunityPack,
    onUpdateAiSessions: handleUpdateAiSessions,
    onSaveStyle: handleSaveStyle,
    onApplyStyleToWorkspace: handleApplyStyleToWorkspace,
    onChangeAiSpeedProfile: handleChangeAiSpeedProfile,
    onChangeMemoryEntries: handleChangeMemoryEntries,
    onChangeWorkspacePlan: handleChangeWorkspacePlan,
    onInviteMember: handleInviteMember,
    onUpdateMemberRole: handleUpdateMemberRole,
    onRemoveMember: handleRemoveMember,
    onUpdatePolicies: handleUpdatePolicies,
    onDownloadFullVaultBackup: handleDownloadFullVaultBackup,
    onImportFullVaultBackup: handleImportFullVaultBackup,
    onImportBoardScene: handleImportBoardScene,
  };

  if (isAppWorkspaceView(activeView) && activeView !== 'app-file-editor') {
    return (
      <>
        <Suspense fallback={<StudioSuspenseFallback label="Calque Workspace" />}>
          {activeView === 'app-home' && (
            <WorkspaceHomePage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {(activeView === 'app-files' || activeView === 'app-folder-detail') && (
            <WorkspaceFilesPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {(activeView === 'app-projects' || activeView === 'app-project-detail') && (
            <WorkspaceProjectsPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {activeView === 'app-ai' && (
            <WorkspaceAiPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {activeView === 'app-templates' && (
            <WorkspaceTemplatesPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {activeView === 'app-library' && (
            <WorkspaceLibraryPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {activeView === 'app-styles' && (
            <WorkspaceStylesPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {activeView === 'app-integrations' && (
            <WorkspaceIntegrationsPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
          {activeView === 'app-settings' && (
            <WorkspaceSettingsPage router={workspaceRouter} data={workspaceData} actions={workspaceActions} />
          )}
        </Suspense>
        {quickStartModal.open && (
          <Suspense fallback={null}>
            <NewCanvasTemplateModal
              open={quickStartModal.open}
              theme={appTheme}
              folders={folders}
              defaultFolderId={quickStartModal.folderId || folders[0]?.id || 'folder_arch'}
              initialCategory={quickStartModal.initialCategory}
              initialMode="create"
              canInsertIntoActive={false}
              activeSceneTitle={activeScene.title}
              activeSceneElements={activeScene.elements}
              activeSceneGridStyle={activeScene.appState.gridStyle}
              customTemplates={customTemplates}
              onSaveCustomTemplate={handleSaveCustomTemplate}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
              onClose={() => setQuickStartModal((prev) => ({ ...prev, open: false }))}
              onCreateCanvas={handleCreateCanvasFromTemplate}
              onInsertTemplate={handleInsertTemplateIntoActive}
              onCreatePageFromTemplate={handleCreatePageFromTemplate}
              onCreateFromMermaid={handleCreateFromMermaid}
              onInsertFromMermaid={handleInsertFromMermaid}
            />
          </Suspense>
        )}
        <OfflineIndicator />
        {globalPaletteAndSuiteOverlays}
      </>
    );
  }

  if (activeView === 'editor' || activeView === 'app-file-editor') {
    const activeSubApp = resolveSceneSubApp(activeScene);
    const mappedArchLayoutMode =
      activeView === 'app-file-editor'
        ? editorRouteMode === 'document'
          ? 'doc'
          : editorRouteMode === 'canvas'
          ? 'canvas'
          : 'split'
        : undefined;
    if (activeSubApp === 'plan') {
      return (
        <>
          <Suspense fallback={<StudioSuspenseFallback label="Calque Plan" />}>
            <PlanStudioApp
              key={activeScene.id}
              scene={activeScene}
              allScenes={scenes}
              onUpdateScene={handleUpdateScene}
              onSwitchScene={(id) => {
                const targetScene = scenes.find((s) => s.id === id);
                const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'plan';
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                setActiveSceneId(id);
                setEditorInitialMode('default');
                navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
              }}
              onCreatePlanBoard={() => handleCreateSubAppScene('plan')}
              onPromoteBoard={(bridgeId) => handlePromoteScene(activeScene, bridgeId)}
              onBackToWorkspace={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView('workspace', { workspaceLens: 'plan' });
              }}
              onBackToMarketing={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView(subAppToProductView('plan'));
              }}
              appTheme={appTheme}
              onToggleTheme={handleToggleTheme}
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </Suspense>
          {globalPaletteAndSuiteOverlays}
        </>
      );
    }

    if (activeSubApp === 'frame') {
      return (
        <>
          <Suspense fallback={<StudioSuspenseFallback label="Calque Frame" />}>
            <FrameStudioApp
              key={activeScene.id}
              scene={activeScene}
              allScenes={scenes}
              onUpdateScene={handleUpdateScene}
              onSwitchScene={(id) => {
                const targetScene = scenes.find((s) => s.id === id);
                const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'frame';
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                setActiveSceneId(id);
                setEditorInitialMode('default');
                navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
              }}
              onCreateFrameBoard={() => handleCreateSubAppScene('frame')}
              onPromoteBoard={(bridgeId) => handlePromoteScene(activeScene, bridgeId)}
              onBackToWorkspace={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView('workspace', { workspaceLens: 'frame' });
              }}
              onBackToMarketing={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView(subAppToProductView('frame'));
              }}
              appTheme={appTheme}
              onToggleTheme={handleToggleTheme}
              currentUserName={userInfo?.displayName || 'You'}
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </Suspense>
          {globalPaletteAndSuiteOverlays}
        </>
      );
    }

    if (activeSubApp === 'flow') {
      return (
        <>
          <Suspense fallback={<StudioSuspenseFallback label="Calque Flow" />}>
            <FlowStudioApp
              key={activeScene.id}
              scene={activeScene}
              allScenes={scenes}
              onUpdateScene={handleUpdateScene}
              onSwitchScene={(id) => {
                const targetScene = scenes.find((s) => s.id === id);
                const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'flow';
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                setActiveSceneId(id);
                setEditorInitialMode('default');
                navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
              }}
              onCreateFlowBoard={() => handleCreateSubAppScene('flow')}
              onPromoteBoard={(bridgeId) => handlePromoteScene(activeScene, bridgeId)}
              onBackToWorkspace={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView('workspace', { workspaceLens: 'flow' });
              }}
              onBackToMarketing={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView(subAppToProductView('flow'));
              }}
              appTheme={appTheme}
              onToggleTheme={handleToggleTheme}
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </Suspense>
          {globalPaletteAndSuiteOverlays}
        </>
      );
    }

    if (activeSubApp === 'atlas') {
      return (
        <>
          <Suspense fallback={<StudioSuspenseFallback label="Calque Atlas" />}>
            <AtlasStudioApp
              key={activeScene.id}
              scene={activeScene}
              allScenes={scenes}
              onUpdateScene={handleUpdateScene}
              onSwitchScene={(id) => {
                const targetScene = scenes.find((s) => s.id === id);
                const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'atlas';
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                setActiveSceneId(id);
                setEditorInitialMode('default');
                navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
              }}
              onCreateAtlasBoard={() => handleCreateSubAppScene('atlas')}
              onPromoteBoard={(bridgeId) => handlePromoteScene(activeScene, bridgeId)}
              onBackToWorkspace={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView('workspace', { workspaceLens: 'atlas' });
              }}
              onBackToMarketing={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView(subAppToProductView('atlas'));
              }}
              appTheme={appTheme}
              onToggleTheme={handleToggleTheme}
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </Suspense>
          {globalPaletteAndSuiteOverlays}
        </>
      );
    }

    if (activeSubApp === 'deck') {
      return (
        <>
          <Suspense fallback={<StudioSuspenseFallback label="Calque Deck" />}>
            <DeckStudioApp
              key={activeScene.id}
              scene={activeScene}
              allScenes={scenes}
              onUpdateScene={handleUpdateScene}
              onSwitchScene={(id) => {
                const targetScene = scenes.find((s) => s.id === id);
                const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'deck';
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                setActiveSceneId(id);
                setEditorInitialMode('default');
                navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
              }}
              onCreateDeckBoard={() => handleCreateSubAppScene('deck')}
              onBackToWorkspace={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView('workspace', { workspaceLens: 'deck' });
              }}
              onBackToMarketing={() => {
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(null);
                navigateToView(subAppToProductView('deck'));
              }}
              appTheme={appTheme}
              onToggleTheme={handleToggleTheme}
              localSaveStatus={localSaveStatus}
              cloudSyncStatus={cloudSyncStatus}
            />
          </Suspense>
          {globalPaletteAndSuiteOverlays}
        </>
      );
    }

    const activeFolderContext = folderContexts[activeScene.folderId] || '';
    const activeFolderName =
      folders.find((f) => f.id === activeScene.folderId)?.name || 'Workspace';

    return (
      <Suspense fallback={<StudioSuspenseFallback label={SUB_APP_DEFINITIONS[activeSubApp].name} />}>
        <WhiteboardEditor
          key={activeScene.id}
          scene={activeScene}
          allScenes={scenes}
          onSwitchScene={(id, focusElId) => {
            const targetScene = scenes.find((s) => s.id === id);
            const targetSub = targetScene ? resolveSceneSubApp(targetScene) : 'sketch';
            setSharedScene(null);
            setUrlViewMode(false);
            setFocusElementId(focusElId || null);
            setActiveSceneId(id);
            setEditorInitialMode('default');
            navigateToView('editor', { subApp: targetSub, workspaceLens: targetSub, sceneId: id });
          }}
          onUpdateScene={handleUpdateScene}
          onBackToWorkspace={() => {
            const activeSub = resolveSceneSubApp(activeScene);
            setSharedScene(null);
            setUrlViewMode(false);
            setFocusElementId(null);
            if (activeView === 'app-file-editor') {
              navigateToView('app-home');
            } else {
              navigateToView('workspace', { workspaceLens: activeSub });
            }
          }}
          onBackToMarketing={() => {
            const activeSub = resolveSceneSubApp(activeScene);
            setSharedScene(null);
            setUrlViewMode(false);
            setFocusElementId(null);
            navigateToView(subAppToProductView(activeSub));
          }}
          onSaveSelectionToLibrary={handleSaveSelectionToLibrary}
          onImportLibraries={handleImportLibraries}
          onPublishShareLink={handlePublishShareLink}
          onCreateCloudSnapshot={handleCreateCloudSnapshot}
          onSaveCloudComment={handleSaveCloudComment}
          onDeleteCloudComment={handleDeleteCloudComment}
          currentUserName={userInfo?.displayName || 'You'}
          cloudSyncStatus={cloudSyncStatus}
          localSaveStatus={localSaveStatus}
          initialAIMode={editorInitialMode}
          initialFocusElementId={focusElementId}
          appTheme={appTheme}
          onSetAppTheme={setAppTheme}
          onOpenStyleStudio={() => setStyleDrawerOpen((v) => !v)}
          customLibraries={libraries}
          folderContext={activeFolderContext}
          folderName={activeFolderName}
          onUpdateFolderContext={(text) => handleUpdateFolderContext(activeScene.folderId, text)}
          vaultSizeLabel={vaultSizeLabel}
          onDownloadFullVaultBackup={handleDownloadFullVaultBackup}
          onImportFullVaultBackup={handleImportFullVaultBackup}
          onOpenNewCanvasModal={() => handleOpenNewCanvasModal(activeScene.folderId, 'all')}
          onOpenTemplateStudio={handleOpenTemplateStudio}
          onOpenGeneratedScene={(nextScene, targetSubApp) => {
            dirtySceneIdsRef.current.add(nextScene.id);
            setSharedScene(null);
            setUrlViewMode(false);
            setFocusElementId(null);
            setScenes((prev) => [nextScene, ...prev]);
            setActiveSceneId(nextScene.id);
            setEditorInitialMode('default');
            navigateToView('editor', {
              subApp: targetSubApp,
              workspaceLens: targetSubApp,
              sceneId: nextScene.id,
            });
            if (firebaseUser && workspaceId) {
              void saveCloudScene(workspaceId, firebaseUser.uid, nextScene, true);
            }
          }}
          initialArchLayoutMode={mappedArchLayoutMode}
          workspaceFolders={folders}
          workspaceProjects={projectSpaces}
          activeStyle={activeWorkspaceStyle}
          onOpenAiSettings={() => navigateToView('app-settings', { settingsTab: 'ai' })}
        />
        <Suspense fallback={null}>
          <StudioStyleDrawer
            theme={appTheme}
            onToggleTheme={handleToggleTheme}
            isOpen={styleDrawerOpen}
            onOpenChange={setStyleDrawerOpen}
            hideTrigger
            onApplyBoardLook={(lookId) => {
              window.dispatchEvent(new CustomEvent('velum-apply-board-look', { detail: lookId }));
            }}
          />
        </Suspense>
        {quickStartModal.open && (
          <Suspense fallback={null}>
            <NewCanvasTemplateModal
              open={quickStartModal.open}
              theme={appTheme}
              folders={folders}
              defaultFolderId={quickStartModal.folderId || activeScene.folderId || folders[0]?.id || 'folder_arch'}
              initialCategory={quickStartModal.initialCategory}
              initialMode={quickStartModal.mode || 'insert'}
              initialOpenSaveComposer={quickStartModal.openSaveComposer}
              canInsertIntoActive
              activeSceneTitle={activeScene.title}
              activeSceneElements={activeScene.elements}
              activeSceneGridStyle={activeScene.appState.gridStyle}
              customTemplates={customTemplates}
              onSaveCustomTemplate={handleSaveCustomTemplate}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
              onClose={() => setQuickStartModal((prev) => ({ ...prev, open: false }))}
              onCreateCanvas={handleCreateCanvasFromTemplate}
              onInsertTemplate={handleInsertTemplateIntoActive}
              onCreatePageFromTemplate={handleCreatePageFromTemplate}
              onCreateFromMermaid={handleCreateFromMermaid}
              onInsertFromMermaid={handleInsertFromMermaid}
            />
          </Suspense>
        )}
        <OfflineIndicator />
        {globalPaletteAndSuiteOverlays}
      </Suspense>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types?.includes('Files')) {
          e.preventDefault();
          if (!globalDropActive) setGlobalDropActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setGlobalDropActive(false);
      }}
      onDrop={handleGlobalFileDrop}
      className="relative min-h-screen flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)] transition-colors duration-200"
    >
      {globalDropActive && (
        <div
          data-testid="global-file-drop-overlay"
          className="fixed inset-4 z-50 rounded-[18px] border-2 border-dashed border-[var(--velum-accent)] bg-[var(--velum-surface)]/92 backdrop-blur-md flex flex-col items-center justify-center gap-2 pointer-events-none shadow-[var(--velum-shadow-lg)]"
        >
          <div className="font-display text-lg font-bold text-[var(--velum-ink)]">
            Drop to open directly in Calque Studio
          </div>
          <div className="text-xs text-[var(--velum-ink-secondary)]">
            Supports .excalidraw, .mmd, .csv, .md, .svg, and images
          </div>
        </div>
      )}

      <MarketingNavbar
        activeView={activeView}
        activeSubApp={resolveSceneSubApp(activeScene)}
        onLaunchSubApp={handleLaunchSubApp}
        onNavigate={(view, opts) => {
          setEditorInitialMode('default');
          setSharedScene(null);
          navigateToView(view, opts);
          if (!opts?.hash) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onOpenAIStudio={() => {
          const archScene = scenes.find((s) => !s.isTrashed && resolveSceneSubApp(s) === 'architect');
          if (archScene) {
            setActiveSceneId(archScene.id);
          }
          setEditorInitialMode('ai-diagram');
          navigateToView('editor', { subApp: 'architect', workspaceLens: 'architect' });
        }}
        lang={lang}
        user={userInfo}
        onSignInGoogle={handleSignInGoogle}
        theme={appTheme}
        onToggleTheme={handleToggleTheme}
        onOpenShortcuts={() => setShowGlobalShortcuts(true)}
      />

      <div className="flex-1">
        {activeView === 'home' && (
          <VelumSuiteLanding
            scenes={scenes}
            onNavigate={(view, opts) => {
              navigateToView(view, opts);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLaunchSubApp={handleLaunchSubApp}
            onCreateSubAppScene={handleCreateSubAppScene}
          />
        )}

        {activeView === 'product-sketch' && (
          <Suspense fallback={<StudioSuspenseFallback label="Calque Trace" />}>
            <SketchProductLanding
              theme={appTheme}
              onNavigate={(view, opts) => {
                navigateToView(view, opts);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onHeroSketchChange={(els, dirty) => {
                heroSketchRef.current = { elements: els, isModified: dirty };
              }}
              onLaunchSketch={(mode = 'default') => {
                if (
                  mode === 'default' &&
                  heroSketchRef.current.isModified &&
                  heroSketchRef.current.elements.length > 0
                ) {
                  const cloned = heroSketchRef.current.elements.map((el, idx) =>
                    createExcalidrawElement({
                      ...el,
                      id: `hero_carry_${Date.now()}_${idx}`,
                    })
                  );
                  heroSketchRef.current.isModified = false;
                  createSceneFromImportedElements('Sketch Playground Board', cloned, 'Sketch');
                  return;
                }
                if (mode === 'wireframe-code') {
                  const wfScene = scenes.find((s) => s.id === 'scene_saas_wireframe');
                  if (wfScene) setActiveSceneId(wfScene.id);
                  setFocusElementId(null);
                  setEditorInitialMode(mode);
                  navigateToView('editor', { subApp: 'sketch', workspaceLens: 'sketch' });
                  return;
                }
                if (mode === 'ai-diagram') {
                  handleCreateSubAppScene('sketch', 'ai-diagram');
                  return;
                }
                handleLaunchSubApp('sketch');
              }}
              onLaunchSketchTemplate={(template, title) => {
                handleCreateScene(title, folders[0]?.id || 'folder_arch', template);
              }}
            />
          </Suspense>
        )}

        {activeView === 'product-workshop' && (
          <Suspense fallback={<StudioSuspenseFallback label="Calque Huddle" />}>
            <WorkshopProductLanding
              onNavigate={(view, opts) => {
                navigateToView(view, opts);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onLaunchWorkshop={() => handleLaunchSubApp('workshop')}
              onLaunchWorkshopTemplate={(template, title) => {
                if (template === 'blank') {
                  handleCreateSubAppScene('workshop');
                } else {
                  handleCreateScene(title, folders[0]?.id || 'folder_arch', template);
                }
              }}
            />
          </Suspense>
        )}

        {activeView === 'product-architect' && (
          <Suspense fallback={<StudioSuspenseFallback label="Calque Schema" />}>
            <ArchitectProductLanding
              onNavigate={(view, opts) => {
                navigateToView(view, opts);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onLaunchArchitect={(mode = 'default') => {
                if (mode === 'mermaid' || mode === 'ai-diagram') {
                  const archScene = scenes.find(
                    (s) => !s.isTrashed && resolveSceneSubApp(s) === 'architect'
                  );
                  if (archScene) setActiveSceneId(archScene.id);
                  setFocusElementId(null);
                  setEditorInitialMode(mode);
                  navigateToView('editor', { subApp: 'architect', workspaceLens: 'architect' });
                  return;
                }
                handleLaunchSubApp('architect');
              }}
              onLaunchArchitectTemplate={(template, title) => {
                handleCreateScene(title, folders[0]?.id || 'folder_arch', template);
              }}
            />
          </Suspense>
        )}

        {(activeView === 'product-plan' ||
          activeView === 'product-frame' ||
          activeView === 'product-flow' ||
          activeView === 'product-atlas' ||
          activeView === 'product-deck') && (
          <Suspense fallback={<StudioSuspenseFallback label="Calque Suite" />}>
            <CatalogAppLandingView
              app={productViewToSubApp(activeView) as CatalogAppId}
              onNavigate={(view, opts) => {
                navigateToView(view, opts);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onLaunchApp={(appId) => handleLaunchSubApp(appId)}
              onLaunchTemplate={(appId, templateId, title) => {
                handleCreateSubAppScene(appId, 'default', { templateId, customTitle: title });
              }}
            />
          </Suspense>
        )}

        {activeView === 'pricing' && (
          <Suspense fallback={<StudioSuspenseFallback label="Pricing" />}>
            <PricingMarketingView
              onNavigate={(view) => {
                navigateToView(view);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenEditor={() => handleLaunchSubApp('sketch')}
            />
          </Suspense>
        )}

        {activeView === 'roadmap' && (
          <Suspense fallback={<StudioSuspenseFallback label="Releases" />}>
            <RoadmapMarketingView />
          </Suspense>
        )}

        {activeView === 'workspace' && (
          <Suspense fallback={<StudioSuspenseFallback label="Calque Workspace" />}>
            <WorkspaceDashboard
              scenes={scenes}
              folders={folders}
              libraries={libraries}
              members={members}
              policies={policies}
              folderContexts={folderContexts}
              quarantinedCount={quarantinedCount}
              activeSceneId={activeSceneId}
              theme={appTheme}
              user={userInfo}
              cloudLoading={cloudLoading}
              initialAppFilter={workspaceLens}
              onChangeAppFilter={(nextLens) => {
                setWorkspaceLens(nextLens);
                try {
                  const nextUrl = buildUrlForRoute('workspace', { workspaceLens: nextLens });
                  window.history.replaceState(null, '', nextUrl);
                } catch {
                  // ignore
                }
              }}
              onOpenProductLanding={(app) => {
                navigateToView(subAppToProductView(app));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onOpenScene={(id, focusElId) => {
                const target = scenes.find((s) => s.id === id);
                const sub = target ? resolveSceneSubApp(target) : 'sketch';
                setSharedScene(null);
                setUrlViewMode(false);
                setFocusElementId(focusElId || null);
                setActiveSceneId(id);
                setEditorInitialMode('default');
                navigateToView('editor', { subApp: sub, workspaceLens: sub, sceneId: id });
              }}
              onLaunchSubApp={handleLaunchSubApp}
              onCreateSubAppScene={handleCreateSubAppScene}
              onCreateScene={handleCreateScene}
              onOpenNewCanvasModal={handleOpenNewCanvasModal}
              customTemplates={customTemplates}
              onCreateCanvasFromTemplate={handleCreateCanvasFromTemplate}
              onCreateFromMermaid={handleCreateFromMermaid}
              onSaveCustomTemplate={handleSaveCustomTemplate}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
              onRenameScene={handleRenameScene}
              onDuplicateScene={handleDuplicateScene}
              onMoveSceneToFolder={handleMoveSceneToFolder}
              onCreateFolder={handleCreateFolder}
              onRenameFolder={handleRenameFolder}
              onDeleteFolder={handleDeleteFolder}
              onToggleFavorite={handleToggleFavorite}
              onTrashScene={handleTrashScene}
              onArchiveScene={handleArchiveScene}
              onEmptyTrash={handleEmptyTrash}
              onDeletePermanent={handleDeletePermanent}
              onUpdateSceneShare={handleUpdateSceneShare}
              onUpdateSceneTags={handleUpdateSceneTags}
              onImportBoardScene={handleImportBoardScene}
              onInsertLibraryToNewScene={handleInsertLibraryToNewScene}
              onImportLibraries={handleImportLibraries}
              onInstallCommunityPack={handleInstallCommunityPack}
              onRemoveCommunityPack={handleRemoveCommunityPack}
              onUpdateFolderContext={handleUpdateFolderContext}
              onDownloadFullVaultBackup={handleDownloadFullVaultBackup}
              onImportFullVaultBackup={handleImportFullVaultBackup}
              workspacePlan={workspacePlan}
              onChangeWorkspacePlan={handleChangeWorkspacePlan}
              onInviteMember={handleInviteMember}
              onUpdateMemberRole={handleUpdateMemberRole}
              onRemoveMember={handleRemoveMember}
              activeMemberId={activeMemberId}
              activeMemberRole={activeMemberRole}
              onSelectActiveMember={handleSelectActiveMember}
              projectSpaces={projectSpaces}
              onUpdateProjectSpaces={setProjectSpaces}
              notifications={notifications}
              onUpdateNotifications={setNotifications}
              onUpdatePolicies={handleUpdatePolicies}
              onPromoteScene={handlePromoteScene}
              onCompileSelectedToDeck={handleCompileSelectedToDeck}
              onCommitScenes={(createdScenes, openSceneId, openImmediately = false) => {
                if (createdScenes.length === 0) return;
                if (openImmediately) {
                  handleCommitLinkedSuite(createdScenes, openSceneId);
                  return;
                }
                for (const s of createdScenes) {
                  dirtySceneIdsRef.current.add(s.id);
                  saveSceneToVault(s).catch(() => {});
                }
                setScenes((prev) => [...createdScenes, ...prev]);
                if (firebaseUser && workspaceId) {
                  for (const s of createdScenes) {
                    void saveCloudScene(workspaceId, firebaseUser.uid, s, true);
                  }
                }
              }}
              onApplyUpdatedScene={(updated) => {
                handleUpdateScene(updated);
              }}
              aiSpeedProfile={aiSpeedProfile}
              onChangeAiSpeedProfile={handleChangeAiSpeedProfile}
              cloudSyncEnabled={Boolean(firebaseUser && workspaceId)}
              syncStatusLabel={
                firebaseUser && workspaceId
                  ? cloudSyncStatus === 'saving'
                    ? 'Syncing…'
                    : 'Cloud Synced'
                  : 'Local Only'
              }
              memoryEntries={memoryEntries}
              onChangeMemoryEntries={handleChangeMemoryEntries}
              customWorkflows={customWorkflows}
              onChangeCustomWorkflows={handleChangeCustomWorkflows}
            />
          </Suspense>
        )}
      </div>

      {activeView !== 'workspace' && (
        <MarketingFooter
          onNavigate={(view, opts) => {
            navigateToView(view, opts);
            if (!opts?.hash) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          lang={lang}
          onChangeLang={setLang}
        />
      )}

      <Suspense fallback={null}>
        <StudioStyleDrawer
          theme={appTheme}
          onToggleTheme={handleToggleTheme}
          isOpen={styleDrawerOpen}
          onOpenChange={setStyleDrawerOpen}
          hideTrigger
        />
      </Suspense>
      {showGlobalShortcuts && (
        <Suspense fallback={null}>
          <ShortcutsModal
            isOpen={showGlobalShortcuts}
            onClose={() => setShowGlobalShortcuts(false)}
          />
        </Suspense>
      )}
      {quickStartModal.open && (
        <Suspense fallback={null}>
          <NewCanvasTemplateModal
            open={quickStartModal.open}
            theme={appTheme}
            folders={folders}
            defaultFolderId={quickStartModal.folderId || folders[0]?.id || 'folder_arch'}
            initialCategory={quickStartModal.initialCategory}
            initialMode="create"
            canInsertIntoActive={false}
            activeSceneTitle={activeScene.title}
            activeSceneElements={activeScene.elements}
            activeSceneGridStyle={activeScene.appState.gridStyle}
            customTemplates={customTemplates}
            onSaveCustomTemplate={handleSaveCustomTemplate}
            onDeleteCustomTemplate={handleDeleteCustomTemplate}
            onClose={() => setQuickStartModal((prev) => ({ ...prev, open: false }))}
            onCreateCanvas={handleCreateCanvasFromTemplate}
            onCreateFromMermaid={handleCreateFromMermaid}
          />
        </Suspense>
      )}
      <OfflineIndicator />

      {globalPaletteAndSuiteOverlays}

      {shareGateState && (
        <div
          className="oc-command-overlay fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Protected Share Link"
        >
          <div className="oc-command-dialog oc-floating-paper w-full max-w-md rounded-[16px] text-[var(--velum-ink)] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              {shareGateState.status === 'expired'
                ? 'Shared Link Expired'
                : 'Passcode Protected Board'}
            </h2>
            {shareGateState.status === 'expired' ? (
              <p className="text-xs text-[var(--velum-ink-secondary)]">
                {shareGateState.error || 'This shared session link is no longer active.'}
              </p>
            ) : (
              <form onSubmit={handleSubmitSharePasscode} className="space-y-3">
                <p className="text-xs text-[var(--velum-ink-secondary)]">
                  Enter the board passcode provided by the workspace owner to unlock this shared session.
                </p>
                <input
                  type="password"
                  autoFocus
                  value={shareGateState.passcode}
                  onChange={(e) =>
                    setShareGateState((prev) =>
                      prev ? { ...prev, passcode: e.target.value, error: null } : null
                    )
                  }
                  placeholder="Enter board passcode"
                  aria-label="Share passcode"
                  className={`w-full h-9 px-3 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs outline-none focus:border-[var(--velum-accent)] ${
                    shareGateState.error ? 'oc-input-shake border-[var(--velum-danger)]' : ''
                  }`}
                />
                {shareGateState.error && (
                  <p className="text-xs text-[var(--velum-danger)] font-medium">
                    {shareGateState.error}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShareGateState(null);
                      navigateToView('workspace');
                    }}
                    className="h-8 px-3 rounded-[8px] border border-[var(--velum-border-strong)] text-xs font-medium cursor-pointer"
                  >
                    Back to Workspace
                  </button>
                  <button
                    type="submit"
                    disabled={shareGateState.submitting || !shareGateState.passcode.trim()}
                    className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {shareGateState.submitting ? 'Verifying…' : 'Unlock Board'}
                  </button>
                </div>
              </form>
            )}
            {shareGateState.status === 'expired' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShareGateState(null);
                    navigateToView('workspace');
                  }}
                  className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  Return to Workspace
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CalqueToastProvider>
        <AppShell />
      </CalqueToastProvider>
    </ErrorBoundary>
  );
}
