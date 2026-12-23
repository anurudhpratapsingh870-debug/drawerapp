import React, { useState, useEffect } from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  CanvasGridStyle,
  ExcalidrawElement,
  SceneDocument,
  SubAppId,
  WorkspaceFolder,
  LibraryComponent,
  WorkspaceMember,
} from '../types/excalidraw';
import {
  SUB_APP_DEFINITIONS,
  SUB_APP_ORDER,
  resolveSceneSubApp,
} from '../utils/subAppEngine';
import { VelumTemplateId } from '../data/seedWorkspace';
import {
  CANVAS_TEMPLATES,
  CanvasTemplateCategory,
  CanvasTemplateDefinition,
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  TemplateStartVariant,
} from '../utils/canvasTemplates';
import { TemplateStudioView } from './TemplateStudioView';
import { SceneThumbnailSVG } from './SceneThumbnailSVG';
import { VelumSelect } from './VelumSelect';
import { OutcomeCommandPanel } from './workspace/OutcomeCommandPanel';
import type { AiSpeedProfile } from '../utils/aiProviderLayer';
import type { ProjectMemoryEntry } from '../utils/projectMemoryEngine';
import type { ReusableWorkflowSkill } from '../utils/workflowSkillEngine';
import { StudioBrandGraphButton } from './studio/StudioBrandGraphButton';
import {
  IconFolder,
  IconFolderPlus,
  IconFolderMove,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
  IconRotateCcw,
  IconGridView,
  IconListView,
  IconLibrary,
  IconChevronRight,
  IconChevronDown,
  IconUsers,
  IconTerminal,
  IconShield,
  IconKey,
  IconCopy,
  IconCheck,
  IconUserPlus,
  IconSignIn,
  IconSignOut,
  IconCloud,
  IconClose,
  IconArrowRight,
  IconPen,
  IconFlowGraph,
  IconLink,
  IconShare,
  IconDownload,
  IconUpload,
  IconBookmark,
  IconHistory,
  IconSpark,
  VelumLoader,
  VelumStudioEmblem,
} from './icons/VelumIcons';
import {
  EmptyWorkspaceIllustration,
  EmptyTrashIllustration,
  EmptySearchIllustration,
  EmptySharedIllustration,
} from './illustrations/VelumIllustrations';
import {
  VelumButton,
  VelumDraftingPlate,
  CalqueCheckbox,
  CalqueGlidingTabs,
  CalqueSkeleton,
} from './ui/VelumPrimitives';
import { emitCalqueToast } from './ui/CalqueToast';
import { playTactileSound } from '../utils/tactileSound';

import {
  searchScenesDeep,
  sortWorkspaceScenes,
  WorkspaceSortMode,
  DeepSceneSearchHit,
} from '../utils/usabilityEngine';
import { LocalVaultPanel } from './LocalVaultPanel';
import {
  parseExcalidrawLibJSON,
  serializeToExcalidrawLibJSON,
} from '../utils/excalidrawLib';
import {
  BoardShareUpdate,
  COMMUNITY_LIBRARY_CATALOG,
  WorkspacePlanTier,
  buildEmbedIframeCode,
  buildShareableUrl,
  computeWorkspaceInsights,
  extractWorkspaceTags,
  filterWorkspaceBoards,
  getOpenSessionRemainingLabel,
  importUniversalWorkspaceFile,
  isCommunityPackInstalled,
  revokeBoardShareConfig,
  serializeSelectedScenesBundle,
} from '../utils/workspaceHubEngine';
import { WorkspaceShareModal } from './workspace/WorkspaceShareModal';
import { WorkspaceTeamPlanView } from './workspace/WorkspaceTeamPlanView';
import { CrossAppPromoteModal } from './workspace/CrossAppPromoteModal';
import { CrossAppBridgeId } from '../utils/crossAppBridgeEngine';
import { IconBell } from './icons/VelumIcons';
import {
  INITIAL_PROJECT_SPACES,
  ProjectSpace,
  computeSpaceHealthMetrics,
  createProjectSpace,
  toggleBoardInSpace,
  filterScenesBySpace,
  formatSpaceRiskLabel,
} from '../utils/projectSpacesEngine';
import {
  SEED_SUITE_NOTIFICATIONS,
  SuiteNotification,
  extractNotificationsFromScenes,
  getUnreadNotificationCount,
  mergeSuiteNotifications,
} from '../utils/notificationInboxEngine';
import { GovernanceMutationResult } from '../services/workspaceApi';
import { EraserbotGitSyncModal } from './modals/EraserbotGitSyncModal';
import { CloudScannerModal } from './modals/CloudScannerModal';
import { NotificationInboxDrawer } from './workspace/NotificationInboxDrawer';
import { StudioSegmentedControl } from './ui/StudioSegmentedControl';
function formatCompactTime(val?: string): string {
  if (!val) return 'Just now';
  const parsed = Date.parse(val);
  if (!Number.isNaN(parsed) && /^\d{4}-\d{2}-\d{2}T/.test(val)) {
    const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 2592000) return `${Math.floor(diffSec / 86400)}d ago`;
    return new Date(parsed).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  return val
    .replace(/(\d+)\s*mins?\s*ago/i, '$1m ago')
    .replace(/(\d+)\s*hours?\s*ago/i, '$1h ago')
    .replace(/(\d+)\s*days?\s*ago/i, '$1d ago')
    .replace(/(\d+)\s*seconds?\s*ago/i, '$1s ago');
}

interface WorkspaceUserInfo {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

const FOLDER_COLOR_PALETTE = ['#1b43c6', '#0e7750', '#b86a12', '#6d28d9', '#d63b22'];

interface WorkspaceDashboardProps {
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  members: WorkspaceMember[];
  policies: {
    ssoEnabled: boolean;
    domainCaptureEnabled: boolean;
    verifiedDomain: string;
    allowOpenSessions?: boolean;
  };
  folderContexts?: Record<string, string>;
  quarantinedCount?: number;
  activeSceneId: string;
  theme: 'light' | 'dark';
  user: WorkspaceUserInfo | null;
  cloudLoading?: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenScene: (sceneId: string, focusElementId?: string) => void;
  onLaunchSubApp?: (app: SubAppId) => void;
  onCreateSubAppScene?: (app: SubAppId) => void;
  initialAppFilter?: 'all' | SubAppId;
  onChangeAppFilter?: (filter: 'all' | SubAppId) => void;
  onOpenProductLanding?: (app: SubAppId) => void;
  onCreateScene: (title: string, folderId: string, template?: VelumTemplateId) => void;
  onOpenNewCanvasModal?: (folderId?: string, initialCategory?: CanvasTemplateFilterCategory) => void;
  customTemplates: CanvasTemplateDefinition[];
  onCreateCanvasFromTemplate: (options: {
    templateId: CanvasTemplateId;
    title: string;
    folderId: string | null;
    variant: TemplateStartVariant;
  }) => void;
  onCreateFromMermaid: (options: {
    title: string;
    folderId: string | null;
    elements: ExcalidrawElement[];
  }) => void;
  onSaveCustomTemplate: (input: {
    title: string;
    category: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
    subcategory: string;
    description: string;
    gridStyle: CanvasGridStyle;
    elements: ExcalidrawElement[];
  }) => CanvasTemplateDefinition | null;
  onDeleteCustomTemplate: (templateId: string) => void;
  onRenameScene: (sceneId: string, title: string) => void;
  onDuplicateScene: (sceneId: string) => void;
  onMoveSceneToFolder: (sceneId: string, folderId: string) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, name: string, color?: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleFavorite: (sceneId: string) => void;
  onTrashScene: (sceneId: string, restore?: boolean) => void;
  onArchiveScene?: (sceneId: string, restore?: boolean) => void;
  onEmptyTrash?: () => void;
  onDeletePermanent: (sceneId: string) => void;
  onUpdateSceneShare?: (sceneId: string, patch: BoardShareUpdate) => void;
  onUpdateSceneTags?: (sceneId: string, tags: string[]) => void;
  onImportBoardScene?: (scene: SceneDocument, openImmediately?: boolean) => void;
  onInsertLibraryToNewScene: (lib: LibraryComponent, target?: 'active' | 'new') => void;
  onImportLibraries?: (imported: LibraryComponent[]) => void;
  onInstallCommunityPack?: (packId: string) => void;
  onRemoveCommunityPack?: (packId: string) => void;
  onUpdateFolderContext?: (folderId: string, contextText: string) => void;
  onDownloadFullVaultBackup?: () => void;
  onImportFullVaultBackup?: (
    file: File
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string } | void;
  workspacePlan?: WorkspacePlanTier;
  onChangeWorkspacePlan?: (plan: WorkspacePlanTier) => void;
  onInviteMember: (
    email: string,
    role: WorkspaceMember['role']
  ) => Promise<GovernanceMutationResult> | GovernanceMutationResult | void;
  onUpdateMemberRole: (
    memberId: string,
    role: WorkspaceMember['role']
  ) => Promise<GovernanceMutationResult> | GovernanceMutationResult | void;
  onRemoveMember?: (
    memberId: string
  ) => Promise<GovernanceMutationResult> | GovernanceMutationResult | void;
  activeMemberId?: string;
  activeMemberRole?: WorkspaceMember['role'];
  onSelectActiveMember?: (memberId: string) => void;
  projectSpaces?: ProjectSpace[];
  onUpdateProjectSpaces?: (nextSpaces: ProjectSpace[]) => void;
  notifications?: SuiteNotification[];
  onUpdateNotifications?: (nextNotifications: SuiteNotification[]) => void;
  onUpdatePolicies: (patch: {
    ssoEnabled?: boolean;
    domainCaptureEnabled?: boolean;
    allowOpenSessions?: boolean;
    verifiedDomain?: string;
  }) => void;
  onPromoteScene?: (scene: SceneDocument, bridgeId: CrossAppBridgeId) => void;
  onCompileSelectedToDeck?: (sceneIds: string[]) => void;
  onCommitScenes?: (scenes: SceneDocument[], openSceneId: string, openImmediately?: boolean) => void;
  onApplyUpdatedScene?: (updated: SceneDocument) => void;
  aiSpeedProfile?: AiSpeedProfile;
  onChangeAiSpeedProfile?: (profile: AiSpeedProfile) => void;
  cloudSyncEnabled?: boolean;
  syncStatusLabel?: string;
  memoryEntries?: ProjectMemoryEntry[];
  onChangeMemoryEntries?: (
    updater: ProjectMemoryEntry[] | ((prev: ProjectMemoryEntry[]) => ProjectMemoryEntry[])
  ) => void;
  customWorkflows?: ReusableWorkflowSkill[];
  onChangeCustomWorkflows?: (
    updater: ReusableWorkflowSkill[] | ((prev: ReusableWorkflowSkill[]) => ReusableWorkflowSkill[])
  ) => void;
}

const TEMPLATE_OPTIONS: { id: VelumTemplateId; label: string; sector: string; description: string }[] = [
  { id: 'architecture', label: 'System Architecture', sector: 'Engineering', description: 'Edge, gateway, sync cluster & store' },
  { id: 'wireframe', label: 'Product Interface Blueprint', sector: 'Product & UI', description: 'Navigation, KPI row & interface layout' },
  { id: 'journey', label: 'User & System Flow', sector: 'Product & Systems', description: '4-stage spatial flow & decision notes' },
  { id: 'sprint', label: 'Architecture Review & Decisions', sector: 'Technical Planning', description: 'Now, Next & Review columns with votes' },
  { id: 'blank', label: 'Blank Vellum Sheet', sector: 'Universal', description: 'Clean infinite drafting canvas' },
];

export function WorkspaceDashboard({
  scenes,
  folders,
  libraries,
  members,
  policies,
  folderContexts = {},
  quarantinedCount = 0,
  activeSceneId,
  theme,
  user,
  cloudLoading = false,
  onSignInGoogle,
  onSignOut,
  onOpenScene,
  onLaunchSubApp,
  onCreateSubAppScene,
  initialAppFilter = 'all',
  onChangeAppFilter,
  onOpenProductLanding,
  onCreateScene,
  onOpenNewCanvasModal,
  customTemplates,
  onCreateCanvasFromTemplate,
  onCreateFromMermaid,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onRenameScene,
  onDuplicateScene,
  onMoveSceneToFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleFavorite,
  onTrashScene,
  onArchiveScene,
  onEmptyTrash,
  onDeletePermanent,
  onUpdateSceneShare,
  onUpdateSceneTags,
  onImportBoardScene,
  onInsertLibraryToNewScene,
  onImportLibraries,
  onInstallCommunityPack,
  onRemoveCommunityPack,
  onUpdateFolderContext,
  onDownloadFullVaultBackup,
  onImportFullVaultBackup,
  workspacePlan = 'plus',
  onChangeWorkspacePlan,
  onInviteMember,
  onUpdateMemberRole,
  onRemoveMember,
  activeMemberId,
  activeMemberRole = 'Owner',
  onSelectActiveMember,
  projectSpaces: controlledSpaces,
  onUpdateProjectSpaces,
  notifications: controlledNotifications,
  onUpdateNotifications,
  onUpdatePolicies,
  onPromoteScene,
  onCompileSelectedToDeck,
  onCommitScenes,
  onApplyUpdatedScene,
  aiSpeedProfile,
  onChangeAiSpeedProfile,
  cloudSyncEnabled = false,
  syncStatusLabel,
  memoryEntries,
  onChangeMemoryEntries,
  customWorkflows,
  onChangeCustomWorkflows,
}: WorkspaceDashboardProps) {
  const canEditWorkspace = activeMemberRole !== 'Viewer';
  const [selectedNav, setSelectedNav] = useState<
    | 'all'
    | 'favorites'
    | 'shared'
    | 'templates'
    | 'libraries'
    | 'archived'
    | 'vault'
    | 'teams'
    | 'trash'
    | string
  >('all');
  const [appFilter, setAppFilter] = useState<'all' | SubAppId>(initialAppFilter);
  const [selectedTagFilter, setSelectedTagFilter] = useState<string | null>(null);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [studioLauncherOpen, setStudioLauncherOpen] = useState(false);
  const [showTagFilters, setShowTagFilters] = useState(false);
  const [shareModalSceneId, setShareModalSceneId] = useState<string | null>(null);
  const [promoteModalSceneId, setPromoteModalSceneId] = useState<string | null>(null);
  const [tagEditorSceneId, setTagEditorSceneId] = useState<string | null>(null);
  const [tagInputDraft, setTagInputDraft] = useState('');
  const [libraryTab, setLibraryTab] = useState<'installed' | 'community'>('installed');
  const [communitySearch, setCommunitySearch] = useState('');
  const [communityStudioFilter, setCommunityStudioFilter] = useState<'all' | 'sketch' | 'workshop'>('all');
  const [workspaceNotice, setWorkspaceNotice] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const noticeTimerRef = React.useRef<number | null>(null);
  const showWorkspaceNotice = (
    text: string,
    options?: { actionLabel?: string; onAction?: () => void; durationMs?: number; tone?: 'info' | 'success' | 'warning' }
  ) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setWorkspaceNotice({
      text,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
    });
    playTactileSound(options?.tone === 'warning' ? 'error' : 'success');
    emitCalqueToast({
      message: text,
      tone: options?.tone ?? 'success',
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
      durationMs: options?.durationMs,
    });
    noticeTimerRef.current = window.setTimeout(() => {
      setWorkspaceNotice(null);
    }, options?.durationMs ?? 4500);
  };
  const [copiedShareSceneId, setCopiedShareSceneId] = useState<string | null>(null);

  // Phase I Enterprise & Spaces State (uses parent persisted state when provided, localStorage fallback otherwise)
  const [localProjectSpaces, setLocalProjectSpaces] = useState<ProjectSpace[]>(() => {
    try {
      const saved = localStorage.getItem('calque_project_spaces_v1');
      return saved ? JSON.parse(saved) : INITIAL_PROJECT_SPACES;
    } catch {
      return INITIAL_PROJECT_SPACES;
    }
  });
  const projectSpaces = controlledSpaces ?? localProjectSpaces;
  const setProjectSpaces = (
    updater: ProjectSpace[] | ((prev: ProjectSpace[]) => ProjectSpace[])
  ) => {
    const next = typeof updater === 'function' ? updater(projectSpaces) : updater;
    if (onUpdateProjectSpaces) {
      onUpdateProjectSpaces(next);
    } else {
      setLocalProjectSpaces(next);
    }
  };

  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(
    projectSpaces[0]?.id || 'space_core_infra'
  );
  const [isCreateSpaceOpen, setIsCreateSpaceOpen] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [newSpaceDesc, setNewSpaceDesc] = useState('');
  const [newSpaceLead, setNewSpaceLead] = useState('');
  const [newSpaceSla, setNewSpaceSla] = useState('');

  const [localNotifications, setLocalNotifications] = useState<SuiteNotification[]>(() => {
    try {
      const saved = localStorage.getItem('calque_notifications_v1');
      return saved ? JSON.parse(saved) : SEED_SUITE_NOTIFICATIONS;
    } catch {
      return SEED_SUITE_NOTIFICATIONS;
    }
  });
  const baseNotifications = controlledNotifications ?? localNotifications;
  const notifications = React.useMemo(
    () =>
      mergeSuiteNotifications(
        baseNotifications,
        extractNotificationsFromScenes(scenes, user?.displayName || 'You')
      ),
    [baseNotifications, scenes, user?.displayName]
  );
  const setNotifications = (
    updater: SuiteNotification[] | ((prev: SuiteNotification[]) => SuiteNotification[])
  ) => {
    const next = typeof updater === 'function' ? updater(notifications) : updater;
    if (onUpdateNotifications) {
      onUpdateNotifications(next);
    } else {
      setLocalNotifications(next);
    }
  };
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [eraserbotScene, setEraserbotScene] = useState<SceneDocument | null>(null);
  const [cloudScannerScene, setCloudScannerScene] = useState<SceneDocument | null>(null);

  useEffect(() => {
    if (controlledSpaces) return;
    try {
      localStorage.setItem('calque_project_spaces_v1', JSON.stringify(localProjectSpaces));
    } catch {
      // ignore
    }
  }, [controlledSpaces, localProjectSpaces]);

  useEffect(() => {
    if (controlledNotifications) return;
    try {
      localStorage.setItem('calque_notifications_v1', JSON.stringify(localNotifications));
    } catch {
      // ignore
    }
  }, [controlledNotifications, localNotifications]);

  useEffect(() => {
    setAppFilter(initialAppFilter);
  }, [initialAppFilter]);

  const handleSelectAppFilter = (next: 'all' | SubAppId) => {
    setAppFilter(next);
    onChangeAppFilter?.(next);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<WorkspaceSortMode>('recent');
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParent, setNewFolderParent] = useState<string>('');
  const [folderError, setFolderError] = useState('');

  const [selectedSceneIds, setSelectedSceneIds] = useState<Set<string>>(() => new Set());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [draggedSceneIds, setDraggedSceneIds] = useState<string[]>([]);
  const [dropTargetNavId, setDropTargetNavId] = useState<string | null>(null);
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editingSceneTitle, setEditingSceneTitle] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkTagDraft, setBulkTagDraft] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'comments' | 'shared'>('all');

  const [libNotice, setLibNotice] = useState('');
  const [editingContextOpen, setEditingContextOpen] = useState(false);
  const [contextDraft, setContextDraft] = useState('');

  const [showWorkspacePalette, setShowWorkspacePalette] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [moveMenuSceneId, setMoveMenuSceneId] = useState<string | null>(null);
  const [cardMenuSceneId, setCardMenuSceneId] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('calque-open-studio-copilot'));
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowWorkspacePalette((v) => {
          playTactileSound(!v ? 'pop' : 'click');
          return !v;
        });
      } else if (e.key === 'Escape') {
        setShowWorkspacePalette(false);
        setShowNewFolderForm(false);
        setMoveMenuSceneId(null);
        setCardMenuSceneId(null);
        setBulkMoveOpen(false);
        setEditingSceneId(null);
        setEditingFolderId(null);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-move-folder-menu]')) {
        setMoveMenuSceneId(null);
        setCardMenuSceneId(null);
        setBulkMoveOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  const navFilteredScenes = filterWorkspaceBoards(scenes, folders, {
    section: selectedNav,
    appFilter,
    tagFilter: selectedTagFilter,
  });

  const workspaceTags = extractWorkspaceTags(scenes);
  const workspaceInsights = computeWorkspaceInsights(scenes);

  const statusFilteredScenes = navFilteredScenes.filter((scene) => {
    if (selectedNav === 'trash' || selectedNav === 'archived') {
      return true;
    }
    if (statusFilter === 'comments') {
      return (scene.comments || []).some((c) => !c.resolved);
    }
    if (statusFilter === 'shared') {
      return (
        Boolean(scene.shareId) ||
        Boolean(scene.shareLinkToken) ||
        (Boolean(scene.shareMode) && scene.shareMode !== 'private')
      );
    }
    return true;
  });

  const deepSearchHits: DeepSceneSearchHit[] =
    selectedNav === 'trash'
      ? statusFilteredScenes
          .filter(
            (s) =>
              !searchQuery.trim() ||
              (s.title || '').toLowerCase().includes(searchQuery.trim().toLowerCase())
          )
          .map((scene) => ({ scene, matchSource: 'title' as const }))
      : searchScenesDeep(statusFilteredScenes, searchQuery);
  const hitBySceneId = new Map<string, DeepSceneSearchHit>();
  deepSearchHits.forEach((h) => hitBySceneId.set(h.scene.id, h));
  const filteredScenes = sortWorkspaceScenes(
    deepSearchHits.map((h) => h.scene),
    sortMode
  );

  const activeSceneDoc = scenes.find((s) => s.id === activeSceneId && !s.isTrashed && !s.isArchived);
  const activeSceneTitle = activeSceneDoc?.title || 'Active Board';
  const shareModalScene = shareModalSceneId
    ? scenes.find((s) => s.id === shareModalSceneId) || null
    : null;

  const resolveCurrentFolderId = (): string => {
    const reserved = new Set([
      'all',
      'favorites',
      'shared',
      'templates',
      'libraries',
      'archived',
      'vault',
      'teams',
      'spaces',
      'trash',
    ]);
    if (!reserved.has(selectedNav)) {
      return selectedNav;
    }
    return folders[0]?.id || 'folder_arch';
  };

  const handleInstantBlankScene = () => {
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    onCreateScene(`Untitled Sheet · ${stamp}`, resolveCurrentFolderId(), 'blank');
  };

  const triggerNewCanvasModal = (initialCategory: CanvasTemplateFilterCategory = 'all') => {
    if (onOpenNewCanvasModal) {
      onOpenNewCanvasModal(resolveCurrentFolderId(), initialCategory);
    } else {
      handleInstantBlankScene();
    }
  };

  const toggleSceneSelection = (sceneId: string) => {
    setSelectedSceneIds((prev) => {
      const next = new Set(prev);
      if (next.has(sceneId)) next.delete(sceneId);
      else next.add(sceneId);
      return next;
    });
  };

  const handleSceneDragStart = (e: React.DragEvent, sceneId: string) => {
    if (editingSceneId === sceneId) {
      e.preventDefault();
      return;
    }
    const ids =
      selectedSceneIds.has(sceneId) && selectedSceneIds.size > 0
        ? Array.from(selectedSceneIds)
        : [sceneId];
    setDraggedSceneIds(ids);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('application/velum-scenes', JSON.stringify(ids));
      e.dataTransfer.setData('text/plain', ids.join(','));
    } catch {
      // ignore synthetic drag data errors
    }
  };

  const extractDroppedSceneIds = (e: React.DragEvent): string[] => {
    try {
      const raw = e.dataTransfer.getData('application/velum-scenes');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore parse fallback
    }
    return draggedSceneIds;
  };

  const handleDropOnTarget = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    setDropTargetNavId(null);
    const ids = extractDroppedSceneIds(e);
    setDraggedSceneIds([]);
    if (ids.length === 0) return;

    if (targetId === 'favorites') {
      ids.forEach((id) => {
        const sc = scenes.find((s) => s.id === id);
        if (sc && !sc.isFavorite) onToggleFavorite(id);
      });
    } else if (targetId === 'archived') {
      ids.forEach((id) => onArchiveScene?.(id, false));
      setSelectedSceneIds(new Set());
    } else if (targetId === 'trash') {
      ids.forEach((id) => onTrashScene(id, false));
      setSelectedSceneIds(new Set());
    } else if (folders.some((f) => f.id === targetId)) {
      ids.forEach((id) => onMoveSceneToFolder(id, targetId));
    }
  };

  const commitInlineSceneRename = (sceneId: string) => {
    const trimmed = editingSceneTitle.trim();
    if (trimmed) {
      onRenameScene(sceneId, trimmed);
    }
    setEditingSceneId(null);
  };

  const commitInlineFolderRename = (folderId: string) => {
    const trimmed = editingFolderName.trim();
    if (trimmed) {
      onRenameFolder(folderId, trimmed);
    }
    setEditingFolderId(null);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      playTactileSound('error');
      setFolderError('Collection name is required.');
      return;
    }
    playTactileSound('success');
    onCreateFolder(newFolderName.trim(), newFolderParent || null);
    emitCalqueToast({
      message: `Created collection "${newFolderName.trim()}".`,
      tone: 'success',
    });
    setNewFolderName('');
    setNewFolderParent('');
    setFolderError('');
    setShowNewFolderForm(false);
  };

  const handleExportSceneJSON = (scene: SceneDocument) => {
    const payload = {
      type: 'excalidraw',
      version: 2,
      source: 'velum-studio',
      title: scene.title,
      appType: resolveSceneSubApp(scene),
      elements: scene.elements.filter((el) => !el.isDeleted),
      appState: {
        viewBackgroundColor: scene.appState.viewBackgroundColor,
        gridSize: scene.appState.gridSize,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'velum_board'}.excalidraw`;
    a.click();
    URL.revokeObjectURL(url);
    showWorkspaceNotice(`Exported "${scene.title}" as .excalidraw JSON.`, { durationMs: 2600 });
  };

  const handleImportBoardFile = (file: File) => {
    const isArchive = /\.(rtb|lucid|jam|zip)$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const preferredApp: SubAppId = appFilter === 'all' ? 'sketch' : appFilter;
      const payload =
        isArchive && reader.result instanceof ArrayBuffer
          ? new Uint8Array(reader.result)
          : String(reader.result || '');
      const imported = importUniversalWorkspaceFile(
        payload,
        file.name,
        resolveCurrentFolderId(),
        preferredApp
      );
      if (imported && onImportBoardScene) {
        onImportBoardScene(imported.scene, false);
        showWorkspaceNotice(
          `Imported "${imported.scene.title}" (${imported.formatLabel} · ${imported.scene.elements.length} elements) into your workspace.`,
          {
            actionLabel: 'Open Board',
            onAction: () => onOpenScene(imported.scene.id),
          }
        );
      } else {
        showWorkspaceNotice(
          `Could not parse "${file.name}". Supported: .excalidraw, .drawio, .rtb (Miro), .lucid, .jam, .csv, .sql, .prisma, .tf, OpenAPI, .mmd.`
        );
      }
    };
    if (isArchive) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleBulkApplyTag = () => {
    const clean = bulkTagDraft.trim().replace(/^#/, '');
    if (!clean || !onUpdateSceneTags || selectedSceneIds.size === 0) return;
    let updatedCount = 0;
    selectedSceneIds.forEach((id) => {
      const target = scenes.find((s) => s.id === id);
      if (!target) return;
      const existing = target.tags || [];
      if (!existing.some((t) => t.toLowerCase() === clean.toLowerCase())) {
        onUpdateSceneTags(id, [...existing, clean]);
        updatedCount += 1;
      }
    });
    setBulkTagDraft('');
    setBulkTagOpen(false);
    setSelectedSceneIds(new Set());
    showWorkspaceNotice(`Tagged ${updatedCount} board${updatedCount === 1 ? '' : 's'} with #${clean}.`, {
      durationMs: 2800,
    });
  };

  const handleBulkExportBundle = () => {
    if (selectedSceneIds.size === 0) return;
    const json = serializeSelectedScenesBundle(scenes, selectedSceneIds);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calque-selected-${selectedSceneIds.size}-boards.calque.json`;
    a.click();
    URL.revokeObjectURL(url);
    showWorkspaceNotice(
      `Exported ${selectedSceneIds.size} selected board${selectedSceneIds.size === 1 ? '' : 's'} as .calque.json bundle.`,
      { durationMs: 2800 }
    );
  };

  const handleCopyBoardLink = async (scene: SceneDocument, kind: 'url' | 'embed' = 'url') => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://calque.studio';
    const text = kind === 'embed' ? buildEmbedIframeCode(scene, origin) : buildShareableUrl(scene, origin);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback
    }
    playTactileSound('copy');
    emitCalqueToast({
      message: kind === 'embed' ? `Copied embed snippet for "${scene.title}".` : `Copied share link for "${scene.title}".`,
      tone: 'success',
    });
    setCopiedShareSceneId(`${scene.id}:${kind}`);
    window.setTimeout(() => setCopiedShareSceneId(null), 1800);
  };

  const topFolders = folders.filter((f) => !f.parentId);
  const activeSelectedFolder = folders.find((f) => f.id === selectedNav) || null;
  const activeHomeCount = scenes.filter((s) => !s.isTrashed && !s.isArchived).length;
  const sharedLinksCount = scenes.filter(
    (s) =>
      !s.isTrashed &&
      !s.isArchived &&
      (Boolean(s.shareId) || Boolean(s.shareLinkToken) || (s.shareMode && s.shareMode !== 'private'))
  ).length;
  const archivedCount = scenes.filter((s) => !s.isTrashed && Boolean(s.isArchived)).length;
  const trashedCount = scenes.filter((s) => Boolean(s.isTrashed)).length;

  const currentFolderName =
    activeSelectedFolder?.name ||
    (selectedNav === 'favorites'
      ? 'Starred Boards'
      : selectedNav === 'shared'
      ? 'Shared & Open Links'
      : selectedNav === 'archived'
      ? 'Archived Boards'
      : selectedNav === 'templates'
      ? 'Template Studio'
      : selectedNav === 'libraries'
      ? 'Libraries & Kits'
      : selectedNav === 'vault'
      ? 'Backups & Local Vault'
      : selectedNav === 'teams'
      ? 'Team & Plan'
      : selectedNav === 'spaces'
      ? 'Project Spaces'
      : selectedNav === 'trash'
      ? 'Trash'
      : 'All Studio Boards');

  return (
    <div data-testid="workspace-dashboard" className="min-h-[calc(100dvh-52px)] bg-[var(--velum-bg)] text-[var(--velum-ink)] flex flex-col md:flex-row transition-colors">
      {/* Mobile Compact Sidebar Toggle Bar */}
      <div className="md:hidden bg-[var(--velum-surface)] border-b border-[var(--velum-border)] px-4 py-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-expanded={mobileNavOpen}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--velum-ink)] cursor-pointer min-w-0 min-h-[36px]"
        >
          <span className="h-7 px-2.5 inline-flex items-center rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold shrink-0">
            {mobileNavOpen ? 'Hide menu' : 'Sections'}
          </span>
          <span className="truncate text-[var(--velum-ink-secondary)]">{currentFolderName}</span>
        </button>
        <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] shrink-0">
          {selectedNav === 'templates'
            ? `${CANVAS_TEMPLATES.length + customTemplates.length} templates`
            : `${filteredScenes.length} ${filteredScenes.length === 1 ? 'board' : 'boards'}`}
        </span>
      </div>

      {/* Left Studio Sidebar (Notion 248px Hierarchy) */}
      <aside
        className={`${
          mobileNavOpen ? 'flex' : 'hidden'
        } md:flex md:sticky md:top-[52px] md:h-[calc(100dvh-52px)] md:overflow-y-auto velum-thin-scroll w-full md:w-[248px] bg-[var(--velum-surface)] border-b md:border-b-0 md:border-r border-[var(--velum-border)] p-3.5 flex-col justify-between shrink-0`}
      >
        <div className="space-y-4">
          {/* Workspace Identity */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-xs font-semibold flex items-center justify-center shrink-0">
                {user ? user.displayName.slice(0, 1).toUpperCase() : 'C'}
              </div>
              <div className="min-w-0">
                <div className="font-display text-[13px] font-semibold text-[var(--velum-ink)] truncate leading-tight">
                  {user ? `${user.displayName.split(' ')[0]}'s Space` : 'Calque Space'}
                </div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                  {user ? 'Cloud synced' : 'Auto-saved'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={!canEditWorkspace}
              onClick={() => triggerNewCanvasModal('all')}
              className="oc-btn-push t-raise w-8 h-8 rounded-[8px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="New canvas"
              title={canEditWorkspace ? 'Create new board' : 'Viewer role cannot create boards'}
            >
              <IconPlus size={15} />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Workspace Sections" className="space-y-0.5 text-[13px] font-medium">
            {[
              {
                id: 'all',
                label: 'Home',
                icon: <IconGridView size={15} />,
                count: String(activeHomeCount),
                acceptsDrop: false,
              },
              {
                id: 'favorites',
                label: 'Starred',
                icon: <IconStar size={15} />,
                count: String(scenes.filter((s) => !s.isTrashed && !s.isArchived && s.isFavorite).length),
                acceptsDrop: true,
              },
              {
                id: 'shared',
                label: 'Shared & Links',
                icon: <IconLink size={15} />,
                count: String(sharedLinksCount),
                acceptsDrop: false,
              },
              {
                id: 'templates',
                label: 'Templates',
                icon: <IconFlowGraph size={15} />,
                count: String(CANVAS_TEMPLATES.length + customTemplates.length),
                acceptsDrop: false,
              },
              {
                id: 'libraries',
                label: 'Libraries & Kits',
                icon: <IconLibrary size={15} />,
                count: String(libraries.length),
                acceptsDrop: false,
              },
              {
                id: 'archived',
                label: 'Archive',
                icon: <IconBookmark size={15} />,
                count: String(archivedCount),
                acceptsDrop: true,
              },
              {
                id: 'vault',
                label: 'Backups',
                icon: <IconShield size={15} />,
                count: '',
                acceptsDrop: false,
              },
              {
                id: 'teams',
                label: 'Team & Plan',
                icon: <IconUsers size={15} />,
                count: workspacePlan === 'free' ? 'Solo' : workspacePlan === 'plus' ? 'Plus' : 'Team',
                acceptsDrop: false,
              },
              {
                id: 'spaces',
                label: 'Project Spaces',
                icon: <IconFolder size={15} />,
                count: String(projectSpaces.length),
                acceptsDrop: false,
              },
              {
                id: 'trash',
                label: 'Trash',
                icon: <IconTrash size={15} />,
                count: String(trashedCount),
                acceptsDrop: true,
              },
            ].map((item) => {
              const isDropTarget = item.acceptsDrop && dropTargetNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`workspace-nav-${item.id}`}
                  onClick={() => {
                    setSelectedNav(item.id);
                    setMobileNavOpen(false);
                  }}
                  onDragOver={(e) => {
                    if (!item.acceptsDrop) return;
                    e.preventDefault();
                    if (dropTargetNavId !== item.id) setDropTargetNavId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dropTargetNavId === item.id) setDropTargetNavId(null);
                  }}
                  onDrop={(e) => item.acceptsDrop && handleDropOnTarget(e, item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] transition-all cursor-pointer ${
                    isDropTarget
                      ? 'bg-[var(--velum-accent-soft)] ring-2 ring-[var(--velum-accent)] text-[var(--velum-accent)] font-semibold'
                      : selectedNav === item.id
                      ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={selectedNav === item.id ? 'text-[var(--velum-ink)]' : 'text-[var(--velum-ink-muted)]'}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.count && (
                    <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Collections & Nested Sub-folders */}
          <div className="pt-3 border-t border-[var(--velum-border)]">
            <div className="flex items-center justify-between px-1 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[var(--velum-ink-muted)]">
                Collections
              </span>
              <button
                type="button"
                onClick={() => setShowNewFolderForm((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
              >
                <IconFolderPlus size={14} />
                New
              </button>
            </div>

            {showNewFolderForm && (
              <form
                onSubmit={handleCreateFolderSubmit}
                className="mb-3 p-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] space-y-2"
              >
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => {
                    setNewFolderName(e.target.value);
                    if (folderError) setFolderError('');
                  }}
                  placeholder="Collection name..."
                  className={`w-full px-2.5 py-1.5 text-xs rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] focus:outline-none focus:border-[var(--velum-accent)] ${
                    folderError ? 'oc-input-shake border-[var(--velum-danger)]' : ''
                  }`}
                />
                <VelumSelect
                  compact
                  ariaLabel="Parent collection"
                  value={newFolderParent}
                  onChange={setNewFolderParent}
                  options={[
                    { value: '', label: 'Top-level collection' },
                    ...topFolders.map((f) => ({
                      value: f.id,
                      label: `Inside: ${f.name}`,
                    })),
                  ]}
                />
                {folderError && <p className="text-[11px] text-[var(--velum-danger)]">{folderError}</p>}
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNewFolderForm(false)}
                    className="px-2 py-1 text-[11px] text-[var(--velum-ink-muted)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <VelumButton type="submit" variant="primary" size="xs">
                    Create
                  </VelumButton>
                </div>
              </form>
            )}

            <div className="space-y-0.5 text-xs">
              {topFolders.map((folder) => {
                const subFolders = folders.filter((sf) => sf.parentId === folder.id);
                const count = scenes.filter(
                  (s) =>
                    !s.isTrashed &&
                    (s.folderId === folder.id || subFolders.some((sf) => sf.id === s.folderId))
                ).length;
                const isDropFolder = dropTargetNavId === folder.id;

                return (
                  <div key={folder.id}>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetNavId !== folder.id) setDropTargetNavId(folder.id);
                      }}
                      onDragLeave={() => {
                        if (dropTargetNavId === folder.id) setDropTargetNavId(null);
                      }}
                      onDrop={(e) => handleDropOnTarget(e, folder.id)}
                      className={`group/folder flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-[8px] transition-all ${
                        isDropFolder
                          ? 'bg-[var(--velum-accent-soft)] ring-2 ring-[var(--velum-accent)] text-[var(--velum-accent)] font-semibold'
                          : selectedNav === folder.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {editingFolderId === folder.id ? (
                        <input
                          autoFocus
                          type="text"
                          value={editingFolderName}
                          onChange={(e) => setEditingFolderName(e.target.value)}
                          onBlur={() => commitInlineFolderRename(folder.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlineFolderRename(folder.id);
                            if (e.key === 'Escape') setEditingFolderId(null);
                          }}
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-accent)] text-xs text-[var(--velum-ink)] focus:outline-none"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setSelectedNav(folder.id)}
                            onDoubleClick={() => {
                              setEditingFolderId(folder.id);
                              setEditingFolderName(folder.name);
                            }}
                            className="flex items-center gap-2 truncate flex-1 text-left cursor-pointer"
                          >
                            <IconFolder
                              size={15}
                              filled={selectedNav === folder.id}
                              style={{ color: folder.color }}
                            />
                            <span className="truncate">{folder.name}</span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="hidden group-hover/folder:flex items-center gap-0.5">
                              <button
                                type="button"
                                title="Cycle collection color"
                                aria-label={`Cycle color for ${folder.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const idx = FOLDER_COLOR_PALETTE.indexOf(folder.color);
                                  const nextColor = FOLDER_COLOR_PALETTE[(idx + 1) % FOLDER_COLOR_PALETTE.length];
                                  onRenameFolder(folder.id, folder.name, nextColor);
                                }}
                                className="w-4 h-4 rounded-full border border-[var(--velum-border-strong)] cursor-pointer hover:scale-110 transition-transform"
                                style={{ backgroundColor: folder.color }}
                              />
                              <button
                                type="button"
                                title="Rename collection"
                                aria-label={`Rename ${folder.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingFolderId(folder.id);
                                  setEditingFolderName(folder.name);
                                }}
                                className="w-5 h-5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] cursor-pointer"
                              >
                                <IconPen size={11} />
                              </button>
                              {folders.length > 1 && (
                                <button
                                  type="button"
                                  title="Delete collection"
                                  aria-label={`Delete ${folder.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (selectedNav === folder.id) setSelectedNav('all');
                                    onDeleteFolder(folder.id);
                                  }}
                                  className="w-5 h-5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                                >
                                  <IconClose size={11} />
                                </button>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                              {count}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {subFolders.map((sf) => {
                      const sfCount = scenes.filter((s) => !s.isTrashed && s.folderId === sf.id).length;
                      const isSubDrop = dropTargetNavId === sf.id;
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => setSelectedNav(sf.id)}
                          onDoubleClick={() => {
                            setEditingFolderId(sf.id);
                            setEditingFolderName(sf.name);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dropTargetNavId !== sf.id) setDropTargetNavId(sf.id);
                          }}
                          onDragLeave={() => {
                            if (dropTargetNavId === sf.id) setDropTargetNavId(null);
                          }}
                          onDrop={(e) => handleDropOnTarget(e, sf.id)}
                          className={`w-full flex items-center justify-between pl-6 pr-2.5 py-1.5 rounded-[8px] text-[11px] transition-all cursor-pointer ${
                            isSubDrop
                              ? 'bg-[var(--velum-accent-soft)] ring-2 ring-[var(--velum-accent)] text-[var(--velum-accent)] font-semibold'
                              : selectedNav === sf.id
                              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <IconChevronRight size={12} className="opacity-50" />
                            <IconFolder size={13} style={{ color: sf.color }} />
                            <span className="truncate">{sf.name}</span>
                          </span>
                          <span className="font-mono-tabular">{sfCount}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Cloud Auth Panel */}
        <div className="mt-8 pt-4 border-t border-[var(--velum-border)]">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-[var(--velum-border-strong)]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-xs font-bold flex items-center justify-center">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{user.displayName}</div>
                  <div className="text-[11px] text-[var(--velum-pine)] flex items-center gap-1">
                    <IconCloud size={12} /> Cloud Synced
                  </div>
                </div>
              </div>
              <VelumButton variant="secondary" size="sm" onClick={() => void onSignOut()} className="w-full">
                <IconSignOut size={14} />
                Sign out
              </VelumButton>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-[var(--velum-ink-muted)] leading-relaxed">
                Sign in with Google to sync scenes, collections, version snapshots, and shared links across devices.
              </p>
              <VelumButton variant="secondary" size="sm" onClick={() => void onSignInGoogle()} className="w-full">
                <IconSignIn size={14} />
                Sign in with Google
              </VelumButton>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={
          selectedNav === 'templates'
            ? 'flex-1 min-w-0 h-[calc(100dvh-120px)] md:h-[calc(100dvh-64px)] overflow-hidden bg-[var(--velum-surface)] flex flex-col'
            : 'flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full min-w-0'
        }
      >
        {/* Persistent Enterprise Utility Strip visible on ALL Workspace Tabs */}
        <div
          data-testid="workspace-persistent-toolbar"
          className={`flex flex-wrap items-center justify-between gap-2 ${
            selectedNav === 'templates'
              ? 'px-4 py-2.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] shrink-0'
              : 'mb-3.5 pb-2.5 border-b border-[var(--velum-border)]/70'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[13px] text-[var(--velum-ink-muted)] min-w-0">
            <span className="font-medium shrink-0">Calque Hub</span>
            <IconChevronRight size={13} className="text-[var(--velum-ink-muted)]/60 shrink-0" />
            <span className="font-semibold text-[var(--velum-ink)] truncate">{currentFolderName}</span>
          </div>

          <div className="flex items-center gap-2 min-w-0 max-w-full">
            <button
              type="button"
              data-testid="workspace-global-search-btn"
              onClick={() => setShowWorkspacePalette(true)}
              className="calque-btn-secondary !bg-[var(--velum-surface-muted)] !border-transparent hover:!bg-[var(--velum-surface-hover)]"
              title="Open global command & deep board search (⌘K)"
            >
              <IconSearch size={13} className="text-[var(--velum-ink-muted)]" />
              <span className="hidden sm:inline text-[var(--velum-ink-secondary)]">Search</span>
              <kbd className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface)] text-[var(--velum-ink-muted)] font-mono text-[11px]">
                ⌘K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                data-testid="workspace-tools-menu-btn"
                aria-expanded={toolsMenuOpen}
                aria-haspopup="menu"
                onClick={() => setToolsMenuOpen((v) => !v)}
                className="calque-btn-secondary"
                title="AI Suite, Copilot, Cloud Infra & CI Tools"
              >
                <IconSpark size={13} className="text-[var(--velum-accent-brand)]" />
                <span>AI &amp; Tools</span>
                <IconChevronDown size={12} className={`transition-transform duration-150 ${toolsMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {toolsMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setToolsMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="menu"
                    data-testid="workspace-tools-menu"
                    className="absolute right-0 top-10 w-[268px] rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l3)] p-1.5 z-50 space-y-0.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="workspace-ai-suite-btn"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        window.dispatchEvent(new CustomEvent('calque-open-suite-pipeline'));
                      }}
                      className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] text-left hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                    >
                      <IconSpark size={14} className="mt-0.5 text-[var(--velum-accent-brand)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">AI Suite Pipeline</div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">1 prompt into 4 linked studios</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="workspace-ai-copilot-btn"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        window.dispatchEvent(new CustomEvent('calque-open-studio-copilot'));
                      }}
                      className="w-full flex items-start justify-between gap-2 px-2.5 py-2 rounded-[8px] text-left hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <IconSpark size={14} className="mt-0.5 text-[var(--velum-accent-brand)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">Studio Copilot</div>
                          <div className="text-[11px] text-[var(--velum-ink-muted)]">Audits, fixes &amp; expansions</div>
                        </div>
                      </div>
                      <kbd className="mt-0.5 px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] font-mono text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                        ⌘J
                      </kbd>
                    </button>
                    <div className="my-1 border-t border-[var(--velum-border)]" />
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="workspace-cloud-scanner-btn"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        const target = scenes.find((s) => s.id === activeSceneId && !s.isTrashed) || scenes.find((s) => !s.isTrashed) || scenes[0];
                        if (target) setCloudScannerScene(target);
                      }}
                      className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] text-left hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                    >
                      <IconCloud size={14} className="mt-0.5 text-[var(--velum-ink-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">Cloud Infra Scanner</div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">AWS, GCP, Azure &amp; Cisco maps</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="workspace-eraserbot-btn"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        const target = scenes.find((s) => s.id === activeSceneId && !s.isTrashed) || scenes.find((s) => !s.isTrashed) || scenes[0];
                        if (target) setEraserbotScene(target);
                      }}
                      className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] text-left hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                    >
                      <IconTerminal size={14} className="mt-0.5 text-[var(--velum-ink-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">Eraserbot CI Sync</div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">Git diagram &amp; PR automation</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            {(() => {
              const unreadCount = getUnreadNotificationCount(notifications);
              return (
                <button
                  type="button"
                  data-testid="workspace-inbox-bell-btn"
                  onClick={() => setIsNotificationOpen(true)}
                  className="relative w-8 h-8 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label={unreadCount > 0 ? `${unreadCount} unread — Activity Inbox` : 'Activity Inbox'}
                  title="Activity Inbox & Notifications"
                >
                  <IconBell size={15} />
                  {unreadCount > 0 && (
                    <span
                      aria-hidden="true"
                      data-testid="workspace-inbox-unread-badge"
                      className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-mono text-[11px] font-bold flex items-center justify-center shadow-[var(--shadow-l1)]"
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })()}
          </div>
        </div>

        {workspaceNotice && (
          <div
            data-testid="workspace-notice-banner"
            className="mb-4 px-4 py-2.5 rounded-[10px] border border-[var(--velum-pine)]/35 bg-[var(--velum-pine)]/15 text-xs font-medium text-[var(--velum-ink)] flex items-center justify-between gap-3 shrink-0"
          >
            <span>{workspaceNotice.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {workspaceNotice.actionLabel && workspaceNotice.onAction && (
                <button
                  type="button"
                  data-testid="workspace-notice-action-btn"
                  onClick={() => {
                    const action = workspaceNotice.onAction;
                    setWorkspaceNotice(null);
                    action?.();
                  }}
                  className="calque-btn-primary !h-7 !px-2.5 !text-[11px]"
                >
                  {workspaceNotice.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => setWorkspaceNotice(null)}
                className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {selectedNav === 'templates' ? (
          <div className="flex-1 min-h-0 overflow-hidden">
            <TemplateStudioView
              surface="embedded"
              theme={theme}
              folders={folders}
              defaultFolderId={folders[0]?.id || null}
              initialCategory="all"
              initialMode="create"
              canInsertIntoActive={false}
              activeSceneTitle={activeSceneDoc?.title}
              activeSceneElements={activeSceneDoc?.elements}
              activeSceneGridStyle={activeSceneDoc?.appState?.gridStyle}
              customTemplates={customTemplates}
              onSaveCustomTemplate={onSaveCustomTemplate}
              onDeleteCustomTemplate={onDeleteCustomTemplate}
              onCreateCanvas={onCreateCanvasFromTemplate}
              onCreateFromMermaid={onCreateFromMermaid}
            />
          </div>
        ) : selectedNav === 'libraries' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--velum-border)]">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-[-0.025em]">
                  Libraries &amp; Kits
                </h1>
                <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
                  Install curated Excalidraw &amp; FigJam community packs or manage your personal .excalidrawlib libraries.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="h-8 px-3 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-xs font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  <IconUpload size={13} />
                  Import .excalidrawlib
                  <input
                    type="file"
                    accept=".excalidrawlib,.json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const imported = parseExcalidrawLibJSON(String(reader.result || ''));
                        if (imported.length > 0 && onImportLibraries) {
                          onImportLibraries(imported);
                          setLibNotice(`Imported ${imported.length} reusable component kit${imported.length === 1 ? '' : 's'} from ${file.name}.`);
                        } else {
                          setLibNotice(`No valid library items found in ${file.name}.`);
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                <VelumButton
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    const json = serializeToExcalidrawLibJSON(libraries);
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `calque_kits_${new Date().toISOString().slice(0, 10)}.excalidrawlib`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setLibNotice(`Exported ${libraries.length} kits as standard .excalidrawlib v2 file.`);
                  }}
                >
                  <IconDownload size={13} />
                  Export .excalidrawlib
                </VelumButton>
              </div>
            </div>

            {/* Segmented Switch: Installed Kits vs Public Community Catalog */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StudioSegmentedControl
                ariaLabel="Library catalog views"
                value={libraryTab}
                onChange={(val) => setLibraryTab(val as 'installed' | 'community')}
                options={[
                  {
                    id: 'installed',
                    label: `Installed Kits (${libraries.length})`,
                    testId: 'library-tab-installed',
                  },
                  {
                    id: 'community',
                    label: `Community Catalog (${COMMUNITY_LIBRARY_CATALOG.length})`,
                    testId: 'library-tab-community',
                  },
                ]}
              />

              {libraryTab === 'community' && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <IconSearch
                      size={13}
                      className="text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={communitySearch}
                      onChange={(e) => setCommunitySearch(e.target.value)}
                      placeholder="Filter public packs..."
                      aria-label="Search community library packs"
                      className="h-8 pl-8 pr-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] w-48"
                    />
                  </div>
                  <StudioSegmentedControl
                    ariaLabel="Filter community packs by studio"
                    size="sm"
                    value={communityStudioFilter}
                    onChange={(fit) => setCommunityStudioFilter(fit as 'all' | 'sketch' | 'workshop')}
                    options={[
                      { id: 'all', label: 'All' },
                      { id: 'sketch', label: 'Sketch' },
                      { id: 'workshop', label: 'Workshop' },
                    ]}
                  />
                </div>
              )}
            </div>

            {libNotice && (
              <div className="px-4 py-2.5 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-pine)] flex items-center justify-between gap-2">
                <span>{libNotice}</span>
                <button
                  type="button"
                  onClick={() => setLibNotice('')}
                  className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {libraryTab === 'installed' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {libraries.map((lib) => (
                  <div
                    key={lib.id}
                    className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden flex flex-col"
                  >
                    <div className="h-40 border-b border-[var(--velum-border)] p-2 velum-paper-vellum">
                      <SceneThumbnailSVG elements={lib.elements} backgroundColor="transparent" theme={theme} />
                    </div>
                    <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--velum-accent)] mb-0.5">
                          {lib.category} · {lib.elements.length} {lib.elements.length === 1 ? 'shape' : 'shapes'}
                        </div>
                        <h3 className="text-sm font-semibold truncate">{lib.name}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <VelumButton
                          variant="secondary"
                          size="xs"
                          className="flex-1 min-w-0"
                          onClick={() => onInsertLibraryToNewScene(lib, 'active')}
                        >
                          <span className="truncate">Into {activeSceneTitle}</span>
                          <IconArrowRight size={12} className="shrink-0" />
                        </VelumButton>
                        <VelumButton
                          variant="secondary"
                          size="xs"
                          className="shrink-0"
                          onClick={() => onInsertLibraryToNewScene(lib, 'new')}
                        >
                          New board
                        </VelumButton>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {COMMUNITY_LIBRARY_CATALOG.filter((pack) => {
                  if (
                    communityStudioFilter !== 'all' &&
                    pack.studioFit !== 'all' &&
                    pack.studioFit !== communityStudioFilter
                  ) {
                    return false;
                  }
                  const q = communitySearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    pack.name.toLowerCase().includes(q) ||
                    pack.description.toLowerCase().includes(q) ||
                    pack.author.toLowerCase().includes(q)
                  );
                }).map((pack) => {
                  const installed = isCommunityPackInstalled(libraries, pack.id);
                  return (
                    <div
                      key={pack.id}
                      data-testid={`community-pack-${pack.id}`}
                      className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden flex flex-col"
                    >
                      <div className="h-40 border-b border-[var(--velum-border)] p-2 velum-paper-vellum">
                        <SceneThumbnailSVG
                          elements={pack.elements}
                          backgroundColor="transparent"
                          theme={theme}
                        />
                      </div>
                      <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                        <div className="min-w-0">
                          <div className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] mb-1">
                            {pack.author} · {pack.downloadsLabel}
                          </div>
                          <h3 className="text-sm font-semibold text-[var(--velum-ink)] truncate">
                            {pack.name}
                          </h3>
                          <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-1 line-clamp-2">
                            {pack.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-[var(--velum-border)]">
                          {installed ? (
                            <VelumButton
                              variant="secondary"
                              size="xs"
                              className="flex-1"
                              onClick={() => {
                                playTactileSound('click');
                                onRemoveCommunityPack?.(pack.id);
                                const msg = `Removed "${pack.name}" from your installed kits.`;
                                setLibNotice(msg);
                                emitCalqueToast({ message: msg, tone: 'info' });
                              }}
                            >
                              <IconCheck size={12} className="text-[var(--velum-pine)]" />
                              Installed · Remove
                            </VelumButton>
                          ) : (
                            <VelumButton
                              variant="secondary"
                              size="xs"
                              className="flex-1"
                              onClick={() => {
                                playTactileSound('success');
                                onInstallCommunityPack?.(pack.id);
                                const msg = `Installed "${pack.name}" into your workspace library.`;
                                setLibNotice(msg);
                                emitCalqueToast({ message: msg, tone: 'success' });
                              }}
                            >
                              <IconPlus size={12} />
                              Install to Library
                            </VelumButton>
                          )}
                          <VelumButton
                            variant="secondary"
                            size="xs"
                            onClick={() =>
                              onInsertLibraryToNewScene(
                                {
                                  id: pack.id,
                                  name: pack.name,
                                  category: pack.category,
                                  elements: pack.elements,
                                },
                                'new'
                              )
                            }
                          >
                            Try
                          </VelumButton>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : selectedNav === 'vault' ? (
          <LocalVaultPanel
            scenes={scenes}
            quarantinedCount={quarantinedCount}
            onOpenScene={(id) => onOpenScene(id)}
            onDownloadFullVaultBackup={() => onDownloadFullVaultBackup?.()}
            onImportFullVaultBackup={(file) => onImportFullVaultBackup?.(file)}
          />
        ) : selectedNav === 'teams' ? (
          <WorkspaceTeamPlanView
            workspacePlan={workspacePlan}
            onChangeWorkspacePlan={(nextPlan) => onChangeWorkspacePlan?.(nextPlan)}
            members={members}
            policies={policies}
            user={user}
            totalBoardsCount={activeHomeCount}
            sharedBoardsCount={sharedLinksCount}
            onSignInGoogle={onSignInGoogle}
            onInviteMember={onInviteMember}
            onUpdateMemberRole={onUpdateMemberRole}
            onRemoveMember={onRemoveMember}
            onUpdatePolicies={onUpdatePolicies}
            scenes={scenes}
            activeMemberId={activeMemberId}
            activeMemberRole={activeMemberRole}
            onSelectActiveMember={onSelectActiveMember}
          />
        ) : selectedNav === 'spaces' ? (
          <div className="space-y-6 max-w-[1180px] mx-auto animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--velum-border)]">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--velum-ink)]">
                  Project Spaces
                </h1>
                <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
                  Cross-studio engineering spaces with architecture health metrics, SLA monitoring, and board grouping.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateSpaceOpen(true)}
                className="calque-btn-primary"
              >
                <IconPlus size={14} />
                <span>New Project Space</span>
              </button>
            </div>

            {/* Create Space Modal / Inline Panel */}
            {isCreateSpaceOpen && (
              <div className="p-4 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--velum-ink)]">Create New Project Space</h3>
                  <button
                    type="button"
                    onClick={() => setIsCreateSpaceOpen(false)}
                    className="text-xs text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-[var(--velum-ink-secondary)] mb-1">Space Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Identity & Auth Cluster"
                      value={newSpaceName}
                      onChange={(e) => setNewSpaceName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--velum-ink-secondary)] mb-1">Tech Lead</label>
                    <input
                      type="text"
                      placeholder="lead@example.com"
                      value={newSpaceLead}
                      onChange={(e) => setNewSpaceLead(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-[var(--velum-ink-secondary)] mb-1">Description</label>
                    <input
                      type="text"
                      placeholder="High-level description of this project scope and architecture boundary"
                      value={newSpaceDesc}
                      onChange={(e) => setNewSpaceDesc(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--velum-ink-secondary)] mb-1">Target Quarter</label>
                    <input
                      type="text"
                      placeholder="Q4 2026"
                      value={newSpaceSla}
                      onChange={(e) => setNewSpaceSla(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={!newSpaceName.trim()}
                    onClick={() => {
                      const created = createProjectSpace({
                        name: newSpaceName.trim(),
                        description: newSpaceDesc.trim() || 'Custom engineered project space',
                        owner: newSpaceLead.trim() || 'Alex (Principal Architect)',
                        targetQuarter: newSpaceSla.trim() || 'Q4 2026',
                        boardIds: activeSceneId ? [activeSceneId] : [],
                      });
                      setProjectSpaces((prev) => [created, ...prev]);
                      setSelectedSpaceId(created.id);
                      setIsCreateSpaceOpen(false);
                      setNewSpaceName('');
                      setNewSpaceDesc('');
                      setNewSpaceLead('');
                      setNewSpaceSla('');
                    }}
                    className="calque-btn-primary disabled:opacity-50"
                  >
                    Save Space
                  </button>
                </div>
              </div>
            )}

            {/* Spaces Selector & Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projectSpaces.map((space) => {
                const metrics = computeSpaceHealthMetrics(space, scenes);
                const spaceBoards = filterScenesBySpace(scenes, space);
                const activeSpaceCheck = projectSpaces.find((s) => s.id === selectedSpaceId) || projectSpaces[0];
                const isSelected = activeSpaceCheck?.id === space.id;
                const healthBadgeCls =
                  metrics.riskLevel === 'healthy'
                    ? 'bg-[var(--velum-pine)]/15 text-[var(--velum-pine)]'
                    : metrics.riskLevel === 'moderate'
                    ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
                    : 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]';
                const riskTextCls =
                  metrics.riskLevel === 'healthy'
                    ? 'text-[var(--velum-pine)]'
                    : metrics.riskLevel === 'moderate'
                    ? 'text-[var(--velum-brass)]'
                    : 'text-[var(--velum-danger)]';

                return (
                  <div
                    key={space.id}
                    data-testid={`project-space-card-${space.id}`}
                    onClick={() => setSelectedSpaceId(space.id)}
                    className={`p-4 rounded-[10px] border transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                      isSelected
                        ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-surface-muted)] ring-1 ring-[var(--velum-accent-brand)]/25'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-semibold text-sm text-[var(--velum-ink)] min-w-0 flex items-center gap-1.5">
                          <span className="shrink-0">{space.icon}</span>
                          <span className="truncate">{space.name}</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-[4px] font-mono text-[11px] font-bold whitespace-nowrap shrink-0 ${healthBadgeCls}`}
                        >
                          {metrics.overallHealthScore}% Health
                        </span>
                      </div>
                      <p className="text-xs text-[var(--velum-ink-secondary)] mt-1 line-clamp-2">
                        {space.description}
                      </p>

                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-[var(--velum-border)] text-xs font-mono">
                        <div>
                          <span className="text-[11px] text-[var(--velum-ink-muted)] uppercase block">Target</span>
                          <span className="font-semibold text-[var(--velum-ink)]">{space.targetQuarter || 'Active'}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-[var(--velum-ink-muted)] uppercase block">Boards</span>
                          <span className="font-semibold text-[var(--velum-ink)]">{spaceBoards.length}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-[var(--velum-ink-muted)] uppercase block">Risk Level</span>
                          <span className={`font-semibold whitespace-nowrap ${riskTextCls}`}>
                            {formatSpaceRiskLabel(metrics.riskLevel)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] text-[var(--velum-ink-muted)] uppercase block">Owner</span>
                          <span className="font-semibold text-[var(--velum-ink)] truncate block">{space.owner}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1 mt-3 pt-2">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] text-[11px] font-mono text-[var(--velum-ink-muted)]">
                        {space.status.toUpperCase()}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] text-[11px] font-mono text-[var(--velum-ink-muted)]">
                        {metrics.totalElements} elements
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Space Boards Area */}
            {(() => {
              const activeSpace = projectSpaces.find((s) => s.id === selectedSpaceId) || projectSpaces[0];
              if (!activeSpace) return null;
              const spaceBoards = filterScenesBySpace(scenes, activeSpace);
              const linkableBoards = scenes.filter(
                (s) => !s.isTrashed && !s.isArchived && !activeSpace.boardIds.includes(s.id)
              );

              return (
                <div className="mt-6 pt-5 border-t border-[var(--velum-border)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--velum-ink)]">
                        Boards in {activeSpace.name} ({spaceBoards.length})
                      </h2>
                      <p className="text-xs text-[var(--velum-ink-muted)]">
                        Architectural scenes assigned to this project space
                      </p>
                    </div>
                  </div>

                  {spaceBoards.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-[var(--velum-border)] rounded-[10px] text-xs text-[var(--velum-ink-muted)]">
                      No boards linked to this project space yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {spaceBoards.map((b) => (
                        <div
                          key={b.id}
                          className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-3 hover:border-[var(--velum-border-strong)] transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-xs text-[var(--velum-ink)] truncate block">
                              {b.title}
                            </span>
                            <span className="text-[11px] text-[var(--velum-ink-muted)] font-mono">
                              {resolveSceneSubApp(b).toUpperCase()} • {b.elements.filter((e) => !e.isDeleted).length} nodes
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenScene(b.id)}
                              className="calque-btn-secondary !h-7 !text-xs"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = toggleBoardInSpace(activeSpace, b.id);
                                setProjectSpaces((prev) =>
                                  prev.map((s) => (s.id === updated.id ? updated : s))
                                );
                              }}
                              className="calque-icon-btn !w-7 !h-7 hover:!text-[var(--velum-danger)]"
                              title="Remove board from space"
                            >
                              <IconClose size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Link any available board to this Space */}
                  <div className="pt-2">
                    <div className="text-xs font-medium text-[var(--velum-ink-secondary)] mb-1.5">
                      Link another board to {activeSpace.name} ({linkableBoards.length} available):
                    </div>
                    {linkableBoards.length === 0 ? (
                      <p className="text-xs text-[var(--velum-ink-muted)]">
                        All active workspace boards are already linked to this space.
                      </p>
                    ) : (
                      <div className="max-h-44 overflow-y-auto velum-thin-scroll flex flex-wrap gap-2 pr-1">
                        {linkableBoards.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              const updated = toggleBoardInSpace(activeSpace, s.id);
                              setProjectSpaces((prev) =>
                                prev.map((sp) => (sp.id === updated.id ? updated : sp))
                              );
                            }}
                            className="px-2.5 py-1 rounded-md border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink)] flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <IconPlus size={12} />
                            <span className="max-w-[220px] truncate">{s.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* WORKSPACE BOARDS VIEW */
          <div className="space-y-2.5 sm:space-y-3.5 max-w-[1180px] mx-auto">
            {/* Clean Header & Primary Actions */}
            <div className="flex flex-wrap items-end justify-between gap-2.5 sm:gap-3 pb-2 sm:pb-2.5 border-b border-[var(--velum-border)]">
              <div className="min-w-0">
                {selectedNav === 'all' ? (
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-[-0.025em] text-[var(--velum-ink)] leading-tight">
                      {user?.displayName
                        ? `${user.displayName.split(' ')[0]}'s Workspace`
                        : 'Calque Workspace'}
                    </h1>
                    <p className="text-xs text-[var(--velum-ink-secondary)] tabular-nums">
                      {activeHomeCount} boards · {sharedLinksCount} shared · {libraries.length} kits
                    </p>
                  </div>
                ) : (
                  <>
                    <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
                      {currentFolderName}
                    </h1>
                    <p className="text-xs text-[var(--velum-ink-secondary)] mt-0.5">
                      {selectedNav === 'shared'
                        ? 'Manage read-only links, live edit rooms, embeds, and 24-hour guest Open Sessions.'
                        : selectedNav === 'archived'
                        ? 'Archived boards stay out of your main view without losing history.'
                        : `${filteredScenes.length} ${filteredScenes.length === 1 ? 'board' : 'boards'}`}
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedNav === 'trash' && trashedCount > 0 && onEmptyTrash && (
                  <VelumButton variant="danger" size="sm" disabled={!canEditWorkspace} onClick={onEmptyTrash}>
                    <IconTrash size={14} />
                    Empty Trash ({trashedCount})
                  </VelumButton>
                )}
                {selectedNav === 'all' && (
                  <div className="relative">
                    <button
                      type="button"
                      data-testid="overview-subapp-launcher-toggle"
                      aria-expanded={studioLauncherOpen}
                      aria-haspopup="menu"
                      onClick={() => {
                        playTactileSound('pop');
                        setStudioLauncherOpen((v) => !v);
                      }}
                      className="calque-btn-secondary t-raise"
                      title="Open or create a board in any of the 8 Calque studios"
                    >
                      <span>Studios</span>
                      <IconChevronDown
                        size={12}
                        className={`transition-transform duration-150 ${studioLauncherOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {studioLauncherOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setStudioLauncherOpen(false)}
                          aria-hidden="true"
                        />
                        <section
                          aria-label="Studio Quick Launch"
                          data-testid="overview-subapp-launcher"
                          data-side="bottom"
                          className="oc-floating-paper oc-popover-panel absolute right-0 top-10 z-50 w-[330px] sm:w-[440px] max-w-[calc(100vw-2rem)] rounded-[12px] p-2.5"
                        >
                          <div className="flex items-center justify-between px-1 pb-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                            <span>Jump to Studio</span>
                            <span>8 Suites</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {SUB_APP_ORDER.map((appId) => {
                              const def = SUB_APP_DEFINITIONS[appId];
                              const boardCount = scenes.filter(
                                (s) => !s.isTrashed && !s.isArchived && resolveSceneSubApp(s) === appId
                              ).length;

                              return (
                                <div
                                  key={appId}
                                  data-testid={`overview-app-card-${appId}`}
                                  title={def.shortTagline}
                                  className="group relative rounded-[9px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] transition-[border-color] duration-150 flex items-center justify-between gap-1 px-2 py-1.5"
                                >
                                  <button
                                    type="button"
                                    data-testid={`overview-launch-${appId}`}
                                    onClick={() => {
                                      setStudioLauncherOpen(false);
                                      if (onLaunchSubApp) {
                                        onLaunchSubApp(appId);
                                      } else {
                                        const first = scenes.find(
                                          (s) => !s.isTrashed && !s.isArchived && resolveSceneSubApp(s) === appId
                                        );
                                        if (first) onOpenScene(first.id);
                                      }
                                    }}
                                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none min-h-[34px]"
                                  >
                                    <div
                                      style={{ backgroundColor: def.blockBg }}
                                      className="w-7 h-7 rounded-[7px] text-[#101828] flex items-center justify-center shrink-0"
                                    >
                                      <VelumStudioEmblem app={appId} size={15} />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-[12.5px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)] truncate leading-tight">
                                        {def.name}
                                      </div>
                                      <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] tabular-nums leading-tight">
                                        {boardCount} {boardCount === 1 ? 'board' : 'boards'}
                                      </div>
                                    </div>
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`overview-new-${appId}`}
                                    aria-label={`New ${def.name} board`}
                                    title={`Create new ${def.name} board`}
                                    onClick={() => {
                                      setStudioLauncherOpen(false);
                                      if (onCreateSubAppScene) {
                                        onCreateSubAppScene(appId);
                                      } else {
                                        onCreateScene(
                                          def.defaultTitle,
                                          folders[0]?.id || 'folder_arch',
                                          appId === 'architect'
                                            ? 'architecture'
                                            : appId === 'workshop'
                                            ? 'sprint'
                                            : 'blank'
                                        );
                                      }
                                    }}
                                    className="w-7 h-7 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                  >
                                    <IconPlus size={13} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      </>
                    )}
                  </div>
                )}
                {selectedNav !== 'trash' && onImportBoardScene && (
                  <label
                    title={
                      canEditWorkspace
                        ? 'Import .excalidraw, .drawio (compressed/XML), Miro .rtb, Lucid .lucid, Jamboard .jam, CSV, OpenAPI, Terraform, SQL, Prisma, or Mermaid'
                        : 'Viewer role cannot import boards'
                    }
                    className={`calque-btn-secondary ${
                      canEditWorkspace
                        ? 'cursor-pointer'
                        : 'opacity-40 cursor-not-allowed'
                    }`}
                  >
                    <IconUpload size={14} />
                    <span className="hidden sm:inline">Import File</span>
                    <input
                      type="file"
                      data-testid="workspace-universal-import-input"
                      disabled={!canEditWorkspace}
                      accept=".excalidraw,.json,.drawio,.xml,.rtb,.lucid,.jam,.csv,.sql,.prisma,.mmd,.mermaid,.tf,.hcl,.yaml,.yml,.dsl"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file && canEditWorkspace) handleImportBoardFile(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
                {selectedNav !== 'trash' && (
                  <StudioBrandGraphButton
                    allScenes={scenes}
                    currentStudio="workspace"
                    onJumpToScene={(id) => onOpenScene(id)}
                    compact
                  />
                )}
                {selectedNav !== 'trash' && (
                  <button
                    type="button"
                    data-testid="instant-new-scene-btn"
                    disabled={!canEditWorkspace}
                    title={canEditWorkspace ? 'Create a new board' : 'Viewer role cannot create boards'}
                    onClick={() => {
                      if (!canEditWorkspace) return;
                      playTactileSound('pop');
                      triggerNewCanvasModal('all');
                    }}
                    className="calque-btn-primary oc-btn-push t-raise disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <IconPlus size={14} />
                    <span>New Board</span>
                  </button>
                )}
              </div>
            </div>

            {/* Outcome-First AI Workspace Entry */}
            {selectedNav === 'all' && onCommitScenes && onApplyUpdatedScene && (
              <OutcomeCommandPanel
                scenes={scenes}
                folderId={folders[0]?.id || 'folder_arch'}
                author={user?.displayName || 'Workspace Lead'}
                folderContexts={folderContexts}
                canEditWorkspace={canEditWorkspace}
                aiSpeedProfile={aiSpeedProfile}
                onChangeAiSpeedProfile={onChangeAiSpeedProfile}
                cloudSyncEnabled={cloudSyncEnabled}
                syncStatusLabel={syncStatusLabel}
                memoryEntries={memoryEntries}
                onChangeMemoryEntries={onChangeMemoryEntries}
                customWorkflows={customWorkflows}
                onChangeCustomWorkflows={onChangeCustomWorkflows}
                onCommitScenes={onCommitScenes}
                onApplyUpdatedScene={onApplyUpdatedScene}
                onOpenScene={(id) => onOpenScene(id)}
              />
            )}

            {/* Folder-Level Shared Notes Card */}
            {activeSelectedFolder && onUpdateFolderContext && (
              <div
                data-testid="folder-project-context-card"
                className="p-4 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--velum-ink)]">
                      Collection Notes · {activeSelectedFolder.name}
                    </div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                      Shared conventions and legend notes synced across every board in this collection.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!editingContextOpen) {
                        setContextDraft(folderContexts[activeSelectedFolder.id] || '');
                        setEditingContextOpen(true);
                      } else {
                        setEditingContextOpen(false);
                      }
                    }}
                    className="text-xs font-semibold text-[var(--velum-accent)] hover:underline shrink-0 cursor-pointer"
                  >
                    {editingContextOpen ? 'Close' : folderContexts[activeSelectedFolder.id] ? 'Edit' : 'Add notes'}
                  </button>
                </div>

                {editingContextOpen ? (
                  <div className="space-y-2">
                    <textarea
                      aria-label="Folder project context"
                      rows={3}
                      value={contextDraft}
                      onChange={(e) => setContextDraft(e.target.value)}
                      placeholder="e.g., AuthService uses JWT; primary DB is PostgreSQL; Blue = Sync API, Orange = Async Queue."
                      className="w-full p-2.5 text-xs rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingContextOpen(false)}
                        className="px-2.5 py-1 text-xs text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <VelumButton
                        variant="primary"
                        size="xs"
                        onClick={() => {
                          onUpdateFolderContext(activeSelectedFolder.id, contextDraft.trim());
                          setEditingContextOpen(false);
                        }}
                      >
                        Save Notes
                      </VelumButton>
                    </div>
                  </div>
                ) : folderContexts[activeSelectedFolder.id] ? (
                  <div className="text-xs text-[var(--velum-ink-secondary)] whitespace-pre-wrap leading-relaxed pt-1 border-t border-[var(--velum-border)]">
                    {folderContexts[activeSelectedFolder.id]}
                  </div>
                ) : null}
              </div>
            )}

            {/* Unified Clean Search & App Filter Strip (hidden on empty Trash) */}
            {!(selectedNav === 'trash' && trashedCount === 0) && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                  <div className="relative flex-1 min-w-[220px] max-w-[300px]">
                    <IconSearch
                      size={14}
                      className="text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      aria-label="Full-text scene search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search boards..."
                      className="w-full h-9 pl-9 pr-3.5 text-[13px] rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Clean Segmented Filters across all 8 Studios */}
                  <CalqueGlidingTabs
                    ariaLabel="Filter boards by sub-app"
                    size="sm"
                    value={appFilter}
                    onChange={(next) => handleSelectAppFilter(next as 'all' | SubAppId)}
                    className="overflow-x-auto no-scrollbar max-w-full flex-nowrap !p-1"
                    buttonClassName="px-2.5 h-7 text-[12px]"
                    items={[
                      { id: 'all', label: 'All', testId: 'overview-filter-all' },
                      ...SUB_APP_ORDER.map((id) => ({
                        id,
                        label: SUB_APP_DEFINITIONS[id].name,
                        testId: `overview-filter-${id}`,
                      })),
                    ]}
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedNav !== 'trash' && selectedNav !== 'archived' && (
                    <button
                      type="button"
                      data-testid="workspace-tags-toggle-btn"
                      aria-expanded={showTagFilters}
                      onClick={() => {
                        playTactileSound('click');
                        setShowTagFilters((v) => !v);
                      }}
                      className={`t-raise h-8 px-2.5 rounded-[7px] border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        showTagFilters || selectedTagFilter || statusFilter !== 'all'
                          ? 'border-[var(--velum-accent-brand)]/40 bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span>Filters</span>
                      {(selectedTagFilter ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0) > 0 && (
                        <span className="tabular-nums font-semibold">
                          {(selectedTagFilter ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)}
                        </span>
                      )}
                      <IconChevronDown size={12} className={`transition-transform duration-150 ${showTagFilters ? 'rotate-180' : ''}`} />
                    </button>
                  )}

                  <VelumSelect
                    ariaLabel="Sort scenes"
                    value={sortMode}
                    onChange={(v) => setSortMode(v as WorkspaceSortMode)}
                    className="w-32"
                    options={[
                      { value: 'recent', label: 'Recent' },
                      { value: 'title', label: 'Title A–Z' },
                      { value: 'objects', label: 'Most items' },
                    ]}
                  />

                  <CalqueGlidingTabs
                    ariaLabel="Board view layout"
                    size="sm"
                    value={viewLayout}
                    onChange={(v) => setViewLayout(v as 'grid' | 'list')}
                    className="!p-0.5 !rounded-[8px]"
                    buttonClassName="!px-0 w-7 h-7"
                    items={[
                      { id: 'grid', label: <IconGridView size={14} />, ariaLabel: 'Grid layout' },
                      { id: 'list', label: <IconListView size={14} />, ariaLabel: 'List layout' },
                    ]}
                  />
                </div>
              </div>

              {/* Progressive Disclosure Status & Tag Filter Strip */}
              {selectedNav !== 'trash' && selectedNav !== 'archived' && (showTagFilters || selectedTagFilter || statusFilter !== 'all') && (
                <div
                  aria-label="Filter boards by status and tag"
                  className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-xs"
                >
                  <button
                    type="button"
                    data-testid="workspace-filter-comments"
                    aria-pressed={statusFilter === 'comments'}
                    onClick={() =>
                      setStatusFilter((prev) => (prev === 'comments' ? 'all' : 'comments'))
                    }
                    className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                      statusFilter === 'comments'
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    Open Comments{' '}
                    <span className="tabular-nums opacity-70">
                      {workspaceInsights.openCommentsCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="workspace-filter-shared"
                    aria-pressed={statusFilter === 'shared'}
                    onClick={() =>
                      setStatusFilter((prev) => (prev === 'shared' ? 'all' : 'shared'))
                    }
                    className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                      statusFilter === 'shared'
                        ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                    }`}
                  >
                    Shared Live{' '}
                    <span className="tabular-nums opacity-70">
                      {workspaceInsights.sharedLiveBoards}
                    </span>
                  </button>
                  {workspaceTags.length > 0 && (
                    <>
                      <span className="w-px h-4 bg-[var(--velum-border)] mx-1" aria-hidden="true" />
                      {workspaceTags.slice(0, 12).map(({ tag, count }) => {
                        const active = selectedTagFilter?.toLowerCase() === tag.toLowerCase();
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setSelectedTagFilter(active ? null : tag)}
                            className={`h-6.5 px-2 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                                : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                            }`}
                          >
                            #{tag} <span className="tabular-nums opacity-60">{count}</span>
                          </button>
                        );
                      })}
                    </>
                  )}
                  {(selectedTagFilter || statusFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTagFilter(null);
                        setStatusFilter('all');
                      }}
                      className="ml-auto h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>
            )}

            {selectedSceneIds.size > 0 && (
              <div
                data-testid="workspace-bulk-bar"
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[10px] bg-[var(--velum-accent-brand-soft)] border border-[var(--velum-accent-brand)]/30 text-xs"
              >
                <div className="font-semibold text-[var(--velum-accent-brand)] font-mono-tabular">
                  {selectedSceneIds.size} selected
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="relative" data-move-folder-menu="true">
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      onClick={() => setBulkMoveOpen((v) => !v)}
                    >
                      <IconFolderMove size={13} /> Move to
                    </VelumButton>
                    {bulkMoveOpen && (
                      <div
                        role="menu"
                        data-side="bottom"
                        className="oc-floating-paper oc-popover-panel absolute right-0 top-9 z-50 w-48 max-h-52 overflow-y-auto velum-thin-scroll rounded-[10px] p-1.5 space-y-0.5 text-left"
                      >
                        {folders.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              playTactileSound('success');
                              selectedSceneIds.forEach((id) => onMoveSceneToFolder(id, f.id));
                              setBulkMoveOpen(false);
                              setSelectedSceneIds(new Set());
                            }}
                            className="w-full px-2.5 py-1.5 rounded-[8px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] text-left truncate cursor-pointer"
                          >
                            {f.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {onUpdateSceneTags && (
                    <div className="relative">
                      <VelumButton
                        variant="secondary"
                        size="xs"
                        data-testid="bulk-tag-btn"
                        onClick={() => setBulkTagOpen((v) => !v)}
                      >
                        # Tag
                      </VelumButton>
                      {bulkTagOpen && (
                        <div
                          data-testid="bulk-tag-popover"
                          data-side="bottom"
                          className="oc-floating-paper oc-popover-panel absolute right-0 top-9 z-50 w-56 rounded-[10px] p-2.5 space-y-2 text-left"
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                            Add Tag to {selectedSceneIds.size} Boards
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              data-testid="bulk-tag-input"
                              aria-label="Bulk tag name"
                              value={bulkTagDraft}
                              onChange={(e) => setBulkTagDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleBulkApplyTag();
                                if (e.key === 'Escape') setBulkTagOpen(false);
                              }}
                              placeholder="e.g. Q4-Launch"
                              className="flex-1 h-7.5 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                            />
                            <button
                              type="button"
                              data-testid="bulk-tag-apply-btn"
                              onClick={handleBulkApplyTag}
                              className="calque-btn-primary !h-7.5 !px-3 !text-[11px]"
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {onCompileSelectedToDeck && (
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      data-testid="bulk-compile-deck-btn"
                      onClick={() => {
                        const ids = Array.from(selectedSceneIds);
                        setSelectedSceneIds(new Set());
                        onCompileSelectedToDeck(ids);
                      }}
                    >
                      <IconFlowGraph size={13} /> Compile Deck
                    </VelumButton>
                  )}
                  <VelumButton
                    variant="secondary"
                    size="xs"
                    data-testid="bulk-export-bundle-btn"
                    onClick={handleBulkExportBundle}
                  >
                    <IconDownload size={13} /> Export Bundle
                  </VelumButton>
                  <VelumButton
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      selectedSceneIds.forEach((id) => onToggleFavorite(id));
                      setSelectedSceneIds(new Set());
                    }}
                  >
                    <IconStar size={13} /> Star
                  </VelumButton>
                  <VelumButton
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      selectedSceneIds.forEach((id) => onDuplicateScene(id));
                      setSelectedSceneIds(new Set());
                    }}
                  >
                    <IconCopy size={13} /> Duplicate
                  </VelumButton>
                  {selectedNav !== 'trash' && onArchiveScene && (
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        selectedSceneIds.forEach((id) =>
                          onArchiveScene(id, selectedNav === 'archived')
                        );
                        setSelectedSceneIds(new Set());
                      }}
                    >
                      <IconBookmark size={13} /> {selectedNav === 'archived' ? 'Unarchive' : 'Archive'}
                    </VelumButton>
                  )}
                  {selectedNav === 'trash' ? (
                    <VelumButton
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        selectedSceneIds.forEach((id) => onTrashScene(id, true));
                        setSelectedSceneIds(new Set());
                      }}
                    >
                      <IconRotateCcw size={13} /> Restore
                    </VelumButton>
                  ) : (
                    <VelumButton
                      variant="danger"
                      size="xs"
                      onClick={() => {
                        selectedSceneIds.forEach((id) => onTrashScene(id, false));
                        setSelectedSceneIds(new Set());
                      }}
                    >
                      <IconTrash size={13} /> Move to Trash
                    </VelumButton>
                  )}
                  <VelumButton
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedSceneIds(new Set())}
                  >
                    Clear
                  </VelumButton>
                </div>
              </div>
            )}

            {cloudLoading ? (
              <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-8 space-y-6">
                <div className="flex flex-col items-center justify-center gap-3">
                  <VelumLoader size={80} />
                  <p className="text-xs font-medium text-[var(--velum-ink-muted)]">
                    Syncing your Calque workspace...
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="rounded-[10px] border border-[var(--velum-border)] p-4 space-y-2.5">
                      <CalqueSkeleton className="h-24 w-full" />
                      <CalqueSkeleton className="h-4 w-3/4" />
                      <CalqueSkeleton className="h-3 w-1/2" />
                    </div>
                  ))}
                </div>
              </div>
            ) : filteredScenes.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-12 text-center flex flex-col items-center space-y-3">
                {selectedNav === 'trash' ? (
                  <EmptyTrashIllustration />
                ) : selectedNav === 'shared' ? (
                  <EmptySharedIllustration />
                ) : searchQuery.trim() || selectedTagFilter ? (
                  <EmptySearchIllustration />
                ) : (
                  <EmptyWorkspaceIllustration />
                )}
                <p className="font-display text-base font-bold">
                  {selectedNav === 'trash'
                    ? 'Trash is clear'
                    : selectedNav === 'shared'
                    ? 'No shared or open-session links yet'
                    : selectedNav === 'archived'
                    ? 'No archived boards'
                    : searchQuery.trim() || selectedTagFilter
                    ? 'No boards match your filters'
                    : 'Create your first board'}
                </p>
                <p className="text-xs text-[var(--velum-ink-muted)] max-w-sm">
                  {selectedNav === 'trash'
                    ? 'Trashed boards stay here until you restore or remove them permanently.'
                    : selectedNav === 'shared'
                    ? 'Click the Share button on any board to create a Read-Only link, Live Edit room, iframe embed, or 24h Open Session.'
                    : selectedNav === 'archived'
                    ? 'Archive completed boards to keep Home uncluttered while preserving full history.'
                    : searchQuery.trim() || selectedTagFilter
                    ? 'Try a different keyword or clear the active filters.'
                    : 'Start from a clean blank canvas or pick a template from Trace, Huddle, or Schema.'}
                </p>
                  {(searchQuery.trim() ||
                  selectedTagFilter ||
                  appFilter !== 'all' ||
                  statusFilter !== 'all') && (
                  <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                    <VelumButton
                      variant="primary"
                      size="md"
                      data-testid="workspace-empty-reset-btn"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedTagFilter(null);
                        setStatusFilter('all');
                        handleSelectAppFilter('all');
                      }}
                    >
                      Clear search &amp; filters
                    </VelumButton>
                    {canEditWorkspace &&
                      selectedNav !== 'trash' &&
                      selectedNav !== 'archived' &&
                      selectedNav !== 'shared' && (
                        <VelumButton
                          variant="secondary"
                          size="md"
                          onClick={() => triggerNewCanvasModal('all')}
                        >
                          <IconPlus size={15} />
                          New Board
                        </VelumButton>
                      )}
                  </div>
                )}
                {selectedNav !== 'trash' &&
                  selectedNav !== 'archived' &&
                  selectedNav !== 'shared' &&
                  !(
                    searchQuery.trim() ||
                    selectedTagFilter ||
                    appFilter !== 'all' ||
                    statusFilter !== 'all'
                  ) && (
                    <div className="pt-1 flex items-center gap-2">
                      <VelumButton
                        variant="primary"
                        size="md"
                        disabled={!canEditWorkspace}
                        onClick={() => canEditWorkspace && triggerNewCanvasModal('all')}
                      >
                        <IconPlus size={15} />
                        New Board
                      </VelumButton>
                      <VelumButton
                        variant="secondary"
                        size="md"
                        disabled={!canEditWorkspace}
                        onClick={() => canEditWorkspace && handleInstantBlankScene()}
                      >
                        Blank Canvas
                      </VelumButton>
                    </div>
                  )}
                {selectedNav === 'shared' &&
                  !(
                    searchQuery.trim() ||
                    selectedTagFilter ||
                    appFilter !== 'all' ||
                    statusFilter !== 'all'
                  ) && (
                    <VelumButton variant="secondary" size="sm" onClick={() => setSelectedNav('all')}>
                      Browse All Boards
                    </VelumButton>
                  )}
              </div>
            ) : viewLayout === 'grid' ? (
              <>
                <h2 className="sr-only">
                  {selectedNav === 'all' ? 'Workspace Boards' : currentFolderName}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredScenes.map((scene) => {
                  const folderName = folders.find((f) => f.id === scene.folderId)?.name || 'Workspace';
                  const activeCount = scene.elements.filter((e) => !e.isDeleted).length;
                  const sceneApp = resolveSceneSubApp(scene);
                  const sceneAppLabel = SUB_APP_DEFINITIONS[sceneApp].name;
                  const appDotColor =
                    sceneApp === 'sketch'
                      ? '#dceeb1'
                      : sceneApp === 'workshop'
                      ? '#f4ecd6'
                      : '#f3c9b6';
                  const isActive = scene.id === activeSceneId;
                  const isSelected = selectedSceneIds.has(scene.id);
                  const searchHit = hitBySceneId.get(scene.id);
                  const focusElId =
                    searchHit?.matchSource === 'element' ? searchHit.matchedElementId : undefined;

                  return (
                    <div
                      key={scene.id}
                      draggable={editingSceneId !== scene.id}
                      onDragStart={(e) => handleSceneDragStart(e, scene.id)}
                      onPointerMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        if (rect.width > 0 && rect.height > 0) {
                          e.currentTarget.style.setProperty('--oc-gx', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
                          e.currentTarget.style.setProperty('--oc-gy', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
                        }
                      }}
                      className={`oc-card-glare group rounded-[12px] bg-[var(--velum-surface)] border transition-[border-color,transform] duration-150 overflow-hidden flex flex-col ${
                        isSelected
                          ? 'border-2 border-[var(--velum-accent-brand)]'
                          : isActive
                          ? 'border-[var(--velum-border-strong)]'
                          : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                      }`}
                    >
                      <div
                        onClick={() => {
                          playTactileSound('pop');
                          onOpenScene(scene.id, focusElId);
                        }}
                        className="relative h-44 border-b border-[var(--velum-border)] cursor-pointer overflow-hidden bg-[var(--velum-surface-muted)]"
                      >
                        <SceneThumbnailSVG
                          elements={scene.elements}
                          backgroundColor="transparent"
                          theme={theme}
                        />
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute top-3 left-3 transition-opacity ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                          }`}
                        >
                          <CalqueCheckbox
                            checked={isSelected}
                            onChange={() => toggleSceneSelection(scene.id)}
                            ariaLabel={`Select ${scene.title}`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(scene.id);
                          }}
                          aria-label={`Star ${scene.title}`}
                          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] flex items-center justify-center hover:border-[var(--velum-border-strong)] transition-colors cursor-pointer"
                        >
                          <IconStar
                            size={14}
                            filled={scene.isFavorite}
                            className={scene.isFavorite ? 'text-[var(--velum-brass)]' : 'text-[var(--velum-ink-muted)]'}
                          />
                        </button>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--velum-ink-muted)]">
                            <span
                              style={{ backgroundColor: appDotColor }}
                              className="w-2 h-2 rounded-full shrink-0"
                            />
                            <span className="font-semibold text-[var(--velum-ink-secondary)]">{sceneAppLabel}</span>
                            <span>·</span>
                            <span className="truncate max-w-[110px]">{folderName}</span>
                            <span>·</span>
                            <span className="font-mono-tabular shrink-0">{formatCompactTime(scene.updatedAt)}</span>
                          </div>
                          {editingSceneId === scene.id ? (
                            <input
                              autoFocus
                              type="text"
                              aria-label="Edit scene title"
                              value={editingSceneTitle}
                              onChange={(e) => setEditingSceneTitle(e.target.value)}
                              onBlur={() => commitInlineSceneRename(scene.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitInlineSceneRename(scene.id);
                                if (e.key === 'Escape') setEditingSceneId(null);
                              }}
                              className="w-full mt-1.5 px-2.5 py-1 text-sm font-semibold rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-accent)] text-[var(--velum-ink)] focus:outline-none"
                            />
                          ) : (
                            <h3
                              onDoubleClick={() => {
                                setEditingSceneId(scene.id);
                                setEditingSceneTitle(scene.title);
                              }}
                              onClick={() => onOpenScene(scene.id, focusElId)}
                              title="Click to open · Double-click to rename"
                              className="font-display text-[15px] font-bold text-[var(--velum-ink)] mt-1.5 leading-snug cursor-pointer hover:text-[var(--velum-accent)] transition-colors line-clamp-1"
                            >
                              {scene.title}
                            </h3>
                          )}
                          {searchHit?.matchSource === 'element' && searchHit.matchSnippet ? (
                            <div className="text-[11px] text-[var(--velum-accent)] font-medium mt-1 truncate">
                              Matched: &ldquo;{searchHit.matchSnippet}&rdquo;
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--velum-ink-muted)] mt-1">
                              <span className="font-mono-tabular">
                                {activeCount} {activeCount === 1 ? 'object' : 'objects'}
                              </span>
                              {scene.shareMode && scene.shareMode !== 'private' && (
                                <>
                                  <span>·</span>
                                  <span className="font-semibold text-[var(--velum-pine)]">
                                    {scene.shareMode === 'open-session'
                                      ? `Open Session (${getOpenSessionRemainingLabel(scene.openSessionExpiresAt) || '24h'})`
                                      : scene.shareMode === 'edit'
                                      ? 'Live Link'
                                      : 'Read-Only'}
                                  </span>
                                </>
                              )}
                            </div>
                          )}

                          {/* Board Tags & Quick Tag Editor */}
                          {selectedNav !== 'trash' && (
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {(scene.tags || []).slice(0, 3).map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTagFilter(tag);
                                  }}
                                  className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer"
                                >
                                  #{tag}
                                </button>
                              ))}
                              {onUpdateSceneTags &&
                                (tagEditorSceneId === scene.id ? (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      const next = tagInputDraft.trim();
                                      if (next) {
                                        onUpdateSceneTags(scene.id, [...(scene.tags || []), next]);
                                      }
                                      setTagInputDraft('');
                                      setTagEditorSceneId(null);
                                    }}
                                    className="inline-flex items-center gap-1"
                                  >
                                    <input
                                      autoFocus
                                      type="text"
                                      value={tagInputDraft}
                                      onChange={(e) => setTagInputDraft(e.target.value)}
                                      onBlur={() => setTagEditorSceneId(null)}
                                      placeholder="tag..."
                                      aria-label={`Add tag to ${scene.title}`}
                                      className="w-20 h-5 px-1.5 rounded-[4px] border border-[var(--velum-accent)] bg-[var(--velum-bg)] text-[11px] outline-none"
                                    />
                                  </form>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setTagEditorSceneId(scene.id);
                                      setTagInputDraft('');
                                    }}
                                    aria-label={`Add tag to ${scene.title}`}
                                    className="px-2 py-0.5 rounded-[6px] text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-accent)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                                  >
                                    + tag
                                  </button>
                                ))}
                            </div>
                          )}

                          {/* Shared Links Quick Actions Strip */}
                          {selectedNav === 'shared' && onUpdateSceneShare && (
                            <div className="mt-2.5 pt-2 border-t border-[var(--velum-border)] flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleCopyBoardLink(scene, 'url')}
                                className="h-6.5 px-2 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedShareSceneId === `${scene.id}:url` ? (
                                  <IconCheck size={11} />
                                ) : (
                                  <IconCopy size={11} />
                                )}
                                {copiedShareSceneId === `${scene.id}:url` ? 'Copied' : 'Copy Link'}
                              </button>
                              {scene.allowEmbed !== false && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyBoardLink(scene, 'embed')}
                                  className="h-6.5 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[11px] font-medium cursor-pointer"
                                >
                                  {copiedShareSceneId === `${scene.id}:embed`
                                    ? 'Embed Copied'
                                    : 'Copy Embed'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSceneShare(scene.id, revokeBoardShareConfig())
                                }
                                className="h-6.5 px-2 rounded-[6px] text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 text-[11px] font-semibold ml-auto cursor-pointer"
                              >
                                Revoke
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--velum-border)]">
                          {selectedNav === 'trash' ? (
                            <div className="flex items-center gap-2 w-full">
                              <VelumButton
                                variant="secondary"
                                size="xs"
                                disabled={!canEditWorkspace}
                                onClick={() => onTrashScene(scene.id, true)}
                                className="flex-1"
                              >
                                <IconRotateCcw size={13} /> Restore
                              </VelumButton>
                              <VelumButton
                                variant="danger"
                                size="xs"
                                disabled={!canEditWorkspace}
                                onClick={() => onDeletePermanent(scene.id)}
                              >
                                Delete
                              </VelumButton>
                            </div>
                          ) : selectedNav === 'archived' && onArchiveScene ? (
                            <div className="flex items-center gap-2 w-full">
                              <VelumButton
                                variant="secondary"
                                size="xs"
                                disabled={!canEditWorkspace}
                                onClick={() => onArchiveScene(scene.id, true)}
                                className="flex-1"
                              >
                                <IconRotateCcw size={13} /> Unarchive
                              </VelumButton>
                              <VelumButton
                                variant="danger"
                                size="xs"
                                disabled={!canEditWorkspace}
                                onClick={() => onTrashScene(scene.id, false)}
                              >
                                Trash
                              </VelumButton>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                data-testid={`scene-open-btn-${scene.id}`}
                                onClick={() => onOpenScene(scene.id, focusElId)}
                                className="calque-btn-secondary !h-7 whitespace-nowrap shrink-0"
                              >
                                <span>Open</span>
                                <IconArrowRight size={12} />
                              </button>
                              <div className="flex items-center gap-1" data-move-folder-menu="true">
                                {onUpdateSceneShare && scene.shareMode && scene.shareMode !== 'private' && (
                                  <button
                                    type="button"
                                    title="Shared board — click to manage link"
                                    aria-label={`Share ${scene.title}`}
                                    data-testid={`scene-share-btn-${scene.id}`}
                                    onClick={() => setShareModalSceneId(scene.id)}
                                    className="w-7 h-7 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 rounded-full flex items-center justify-center transition-colors cursor-pointer text-[var(--velum-pine)] bg-[var(--velum-pine)]/10"
                                  >
                                    <IconShare size={13} />
                                  </button>
                                )}
                                <div className="relative">
                                  <button
                                    type="button"
                                    title="More board actions"
                                    aria-label={`More actions for ${scene.title}`}
                                    aria-haspopup="menu"
                                    aria-expanded={cardMenuSceneId === scene.id}
                                    data-testid={`scene-more-btn-${scene.id}`}
                                    onClick={() => {
                                      setCardMenuSceneId((cur) => (cur === scene.id ? null : scene.id));
                                      setMoveMenuSceneId(null);
                                    }}
                                    className={`w-7 h-7 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                                      cardMenuSceneId === scene.id
                                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-ink)]'
                                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                                    }`}
                                  >
                                    <MoreHorizontal size={15} />
                                  </button>
                                  {cardMenuSceneId === scene.id && (
                                    <div
                                      role="menu"
                                      data-side="top"
                                      aria-label={`Actions for ${scene.title}`}
                                      className="oc-floating-paper oc-popover-panel absolute right-0 bottom-9 z-50 w-52 max-h-80 overflow-y-auto velum-thin-scroll rounded-[10px] p-1.5 space-y-0.5 text-left"
                                    >
                                      {onPromoteScene && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-testid={`scene-promote-btn-${scene.id}`}
                                          onClick={() => {
                                            setCardMenuSceneId(null);
                                            setPromoteModalSceneId(scene.id);
                                          }}
                                          className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer"
                                        >
                                          <IconFlowGraph size={13} className="text-[var(--velum-ink-muted)]" />
                                          <span>Promote to studio</span>
                                        </button>
                                      )}
                                      {onUpdateSceneShare && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-testid={`scene-share-menu-btn-${scene.id}`}
                                          onClick={() => {
                                            setCardMenuSceneId(null);
                                            setShareModalSceneId(scene.id);
                                          }}
                                          className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer"
                                        >
                                          <IconShare size={13} className="text-[var(--velum-ink-muted)]" />
                                          <span>Share &amp; embed</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setCardMenuSceneId(null);
                                          handleExportSceneJSON(scene);
                                        }}
                                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer"
                                      >
                                        <IconDownload size={13} className="text-[var(--velum-ink-muted)]" />
                                        <span>Export JSON</span>
                                      </button>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        disabled={!canEditWorkspace}
                                        onClick={() => {
                                          setCardMenuSceneId(null);
                                          if (canEditWorkspace) onDuplicateScene(scene.id);
                                        }}
                                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                      >
                                        <IconCopy size={13} className="text-[var(--velum-ink-muted)]" />
                                        <span>Duplicate board</span>
                                      </button>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        aria-expanded={moveMenuSceneId === scene.id}
                                        onClick={() =>
                                          setMoveMenuSceneId((cur) => (cur === scene.id ? null : scene.id))
                                        }
                                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-2 cursor-pointer"
                                      >
                                        <span className="flex items-center gap-2">
                                          <IconFolderMove size={13} className="text-[var(--velum-ink-muted)]" />
                                          <span>Move to collection</span>
                                        </span>
                                        <IconChevronRight
                                          size={12}
                                          className={`text-[var(--velum-ink-muted)] transition-transform ${
                                            moveMenuSceneId === scene.id ? 'rotate-90' : ''
                                          }`}
                                        />
                                      </button>
                                      {moveMenuSceneId === scene.id && (
                                        <div className="ml-2 pl-2 border-l border-[var(--velum-border)] space-y-0.5 py-0.5">
                                          {folders.map((f) => {
                                            const isCurrent = f.id === scene.folderId;
                                            return (
                                              <button
                                                key={f.id}
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                  onMoveSceneToFolder(scene.id, f.id);
                                                  setMoveMenuSceneId(null);
                                                  setCardMenuSceneId(null);
                                                }}
                                                className={`w-full px-2 py-1.5 rounded-[6px] text-[11.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                                  isCurrent
                                                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                                                    : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                                                }`}
                                              >
                                                <span className="truncate">{f.name}</span>
                                                {isCurrent && <IconCheck size={12} className="shrink-0" />}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                      {onArchiveScene && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          data-testid={`scene-archive-btn-${scene.id}`}
                                          disabled={!canEditWorkspace}
                                          onClick={() => {
                                            setCardMenuSceneId(null);
                                            if (canEditWorkspace) onArchiveScene(scene.id, false);
                                          }}
                                          className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                          <IconBookmark size={13} className="text-[var(--velum-ink-muted)]" />
                                          <span>Archive board</span>
                                        </button>
                                      )}
                                      <div className="my-1 border-t border-[var(--velum-border)]" />
                                      <button
                                        type="button"
                                        role="menuitem"
                                        disabled={!canEditWorkspace}
                                        onClick={() => {
                                          setCardMenuSceneId(null);
                                          if (canEditWorkspace) onTrashScene(scene.id, false);
                                        }}
                                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-[7px] text-[12px] text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                      >
                                        <IconTrash size={13} />
                                        <span>Move to trash</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              </>
            ) : (
              /* LIST VIEW */
              <div className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] overflow-hidden divide-y divide-[var(--velum-border)]">
                {filteredScenes.map((scene) => {
                  const folderName = folders.find((f) => f.id === scene.folderId)?.name || 'Workspace';
                  const activeCount = scene.elements.filter((e) => !e.isDeleted).length;
                  const sceneApp = resolveSceneSubApp(scene);
                  const sceneAppLabel = SUB_APP_DEFINITIONS[sceneApp].name;
                  const isSelected = selectedSceneIds.has(scene.id);
                  const searchHit = hitBySceneId.get(scene.id);
                  const focusElId =
                    searchHit?.matchSource === 'element' ? searchHit.matchedElementId : undefined;
                  return (
                    <div
                      key={scene.id}
                      draggable={editingSceneId !== scene.id}
                      onDragStart={(e) => handleSceneDragStart(e, scene.id)}
                      className="p-3.5 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-muted)]/60 transition-colors"
                    >
                      <CalqueCheckbox
                        checked={isSelected}
                        onChange={() => toggleSceneSelection(scene.id)}
                        ariaLabel={`Select ${scene.title}`}
                      />

                      <div
                        onClick={() => onOpenScene(scene.id, focusElId)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="w-24 h-14 rounded-[8px] border border-[var(--velum-border)] overflow-hidden shrink-0">
                          <SceneThumbnailSVG
                            elements={scene.elements}
                            backgroundColor={scene.appState.viewBackgroundColor}
                            theme={theme}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          {editingSceneId === scene.id ? (
                            <input
                              autoFocus
                              type="text"
                              aria-label="Edit scene title"
                              value={editingSceneTitle}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditingSceneTitle(e.target.value)}
                              onBlur={() => commitInlineSceneRename(scene.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitInlineSceneRename(scene.id);
                                if (e.key === 'Escape') setEditingSceneId(null);
                              }}
                              className="w-full max-w-sm px-2 py-0.5 text-sm font-semibold rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-accent)] text-[var(--velum-ink)] focus:outline-none"
                            />
                          ) : (
                            <div
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingSceneId(scene.id);
                                setEditingSceneTitle(scene.title);
                              }}
                              className="text-sm font-semibold truncate hover:text-[var(--velum-accent)]"
                            >
                              {scene.title}
                            </div>
                          )}
                          <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular mt-0.5 truncate">
                            {sceneAppLabel} · {folderName} · {activeCount} items · Updated {formatCompactTime(scene.updatedAt)}
                            {searchHit?.matchSource === 'element' && searchHit.matchSnippet
                              ? ` · Match: "${searchHit.matchSnippet}"`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onPromoteScene && (
                          <button
                            type="button"
                            title="Promote / Convert to another Calque studio"
                            aria-label={`Promote ${scene.title}`}
                            onClick={() => setPromoteModalSceneId(scene.id)}
                            className="w-7 h-7 rounded-full text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
                          >
                            <IconFlowGraph size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(scene.id)}
                          aria-label={`Star ${scene.title}`}
                          className="w-7 h-7 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
                        >
                          <IconStar
                            size={14}
                            filled={scene.isFavorite}
                            className={scene.isFavorite ? 'text-[var(--velum-brass)]' : 'text-[var(--velum-ink-muted)]'}
                          />
                        </button>
                        <VelumButton variant="secondary" size="xs" onClick={() => onOpenScene(scene.id, focusElId)}>
                          Open {sceneAppLabel}
                        </VelumButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* GLOBAL WORKSPACE COMMAND PALETTE (⌘K) */}
      {showWorkspacePalette && (() => {
        const pq = paletteQuery.trim().toLowerCase();
        const showAiSuite =
          !pq ||
          'ai suite pipeline 1 prompt 4 linked studios generate schema flow plan live deck'.includes(pq);
        const showCopilot =
          !pq ||
          'studio ai copilot audit active board auto-heal bpmn ddl conflicts bridge'.includes(pq);
        const deepHits = searchScenesDeep(
          scenes.filter((s) => !s.isTrashed),
          paletteQuery
        ).slice(0, 6);
        const studioMatches = onLaunchSubApp
          ? SUB_APP_ORDER.filter((appId) => {
              const def = SUB_APP_DEFINITIONS[appId];
              return (
                !pq ||
                def.name.toLowerCase().includes(pq) ||
                def.shortTagline.toLowerCase().includes(pq)
              );
            })
          : [];
        const blueprintMatches = TEMPLATE_OPTIONS.filter(
          (t) =>
            !pq ||
            t.label.toLowerCase().includes(pq) ||
            t.sector.toLowerCase().includes(pq)
        );
        const hasAnyPaletteMatches =
          showAiSuite ||
          showCopilot ||
          deepHits.length > 0 ||
          studioMatches.length > 0 ||
          blueprintMatches.length > 0;

        return (
          <div
            onClick={() => setShowWorkspacePalette(false)}
            className="oc-command-overlay fixed inset-0 z-50 bg-[var(--overlay-scrim)] flex items-start justify-center pt-16 sm:pt-20 p-3 sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Workspace command palette"
              data-testid="workspace-command-palette"
              onClick={(e) => e.stopPropagation()}
              className="oc-command-dialog oc-floating-paper w-full max-w-lg rounded-[14px] overflow-hidden"
            >
              <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--velum-border)]">
                <IconSearch size={15} className="text-[var(--velum-ink-muted)]" />
                <input
                  autoFocus
                  type="text"
                  data-testid="workspace-palette-input"
                  value={paletteQuery}
                  onChange={(e) => setPaletteQuery(e.target.value)}
                  placeholder="Jump to scene, launch a blueprint, or switch section..."
                  className="flex-1 bg-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus-visible:outline-none"
                />
                {paletteQuery && (
                  <button
                    type="button"
                    aria-label="Clear command search"
                    onClick={() => setPaletteQuery('')}
                    className="p-1 rounded-[5px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    <IconClose size={13} />
                  </button>
                )}
                <kbd className="px-1.5 py-0.5 rounded-[6px] border border-[var(--velum-border-strong)] border-b-2 bg-[var(--velum-surface)] font-mono-tabular text-[11px] text-[var(--velum-ink-secondary)]">
                  Esc
                </kbd>
              </div>
              <div className="max-h-80 overflow-y-auto velum-thin-scroll p-2 space-y-1 text-xs">
                {!hasAnyPaletteMatches ? (
                  <div
                    data-testid="workspace-palette-empty"
                    className="py-10 px-4 text-center space-y-2.5"
                  >
                    <p className="text-[13px] font-semibold text-[var(--velum-ink)]">
                      No results for &ldquo;{paletteQuery.trim()}&rdquo;
                    </p>
                    <p className="text-[11.5px] text-[var(--velum-ink-muted)]">
                      No boards, canvas text, studios, or templates matched your query.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPaletteQuery('')}
                      className="calque-btn-secondary !h-7 !px-3"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <>
                    {showAiSuite && (
                      <button
                        type="button"
                        data-testid="workspace-palette-ai-suite-btn"
                        onClick={() => {
                          setShowWorkspacePalette(false);
                          window.dispatchEvent(new CustomEvent('calque-open-suite-pipeline'));
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-left cursor-pointer hover:opacity-90 transition-opacity mb-1.5"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold">AI Suite Pipeline — 1 Prompt → 4 Linked Studios</div>
                          <div className="text-[11px] opacity-80">Generate Schema, Flow, Plan &amp; Live Deck</div>
                        </div>
                        <span className="font-mono text-[11px] uppercase shrink-0">Run</span>
                      </button>
                    )}
                    {showCopilot && (
                      <button
                        type="button"
                        data-testid="workspace-palette-ai-copilot-btn"
                        onClick={() => {
                          setShowWorkspacePalette(false);
                          window.dispatchEvent(new CustomEvent('calque-open-studio-copilot'));
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-left cursor-pointer transition-colors mb-1.5"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold flex items-center gap-1.5">
                            <span>Studio AI Copilot</span>
                            <kbd className="px-1.5 py-0.2 rounded-[4px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] font-mono text-[11px]">⌘J</kbd>
                          </div>
                          <div className="text-[11px] text-[var(--velum-ink-muted)]">
                            Audit active board, auto-heal BPMN/DDL/conflicts, and bridge architectures
                          </div>
                        </div>
                        <span className="font-mono text-[11px] uppercase font-semibold text-[var(--velum-accent)] shrink-0">Open</span>
                      </button>
                    )}
                    {deepHits.length > 0 && (
                      <>
                        <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--velum-ink-muted)]">
                          Studio scenes &amp; deep object search
                        </div>
                        {deepHits.map((hit) => (
                          <button
                            key={hit.scene.id}
                            type="button"
                            onClick={() => {
                              setShowWorkspacePalette(false);
                              onOpenScene(hit.scene.id, hit.matchedElementId);
                            }}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-medium truncate">{hit.scene.title}</div>
                              {hit.matchSource === 'element' && hit.matchSnippet && (
                                <div className="text-[11px] text-[var(--velum-accent)] truncate">
                                  Match: &ldquo;{hit.matchSnippet}&rdquo;
                                </div>
                              )}
                              {hit.matchSource === 'tag' && hit.matchSnippet && (
                                <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                                  Tag: {hit.matchSnippet}
                                </div>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                              {hit.matchedElementId ? 'Jump to node' : 'Open'}
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    {studioMatches.length > 0 && (
                      <>
                        <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-[var(--velum-ink-muted)]">
                          Launch Calque studio (8 apps)
                        </div>
                        <div className="grid grid-cols-2 gap-1 px-1 pb-1">
                          {studioMatches.map((appId) => {
                            const def = SUB_APP_DEFINITIONS[appId];
                            return (
                              <button
                                key={appId}
                                type="button"
                                onClick={() => {
                                  setShowWorkspacePalette(false);
                                  onLaunchSubApp?.(appId);
                                }}
                                className="flex items-center gap-2 px-2.5 py-2 rounded-[8px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                              >
                                <VelumStudioEmblem app={appId} size={15} />
                                <span className="font-medium truncate">{def.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                    {blueprintMatches.length > 0 && (
                      <>
                        <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-[var(--velum-ink-muted)]">
                          Launch blueprint
                        </div>
                        {blueprintMatches.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              setShowWorkspacePalette(false);
                              onCreateScene(tpl.label, folders[0]?.id || 'folder_arch', tpl.id);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                          >
                            <span className="font-medium truncate">{tpl.label}</span>
                            <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                              {tpl.sector}
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {onUpdateSceneShare && (
        <WorkspaceShareModal
          scene={shareModalScene}
          allowOpenSessions={policies.allowOpenSessions !== false}
          onClose={() => setShareModalSceneId(null)}
          onUpdateShare={onUpdateSceneShare}
        />
      )}

      {onPromoteScene && (
        <CrossAppPromoteModal
          scene={promoteModalSceneId ? scenes.find((s) => s.id === promoteModalSceneId) || null : null}
          onClose={() => setPromoteModalSceneId(null)}
          onRunBridge={onPromoteScene}
        />
      )}

      {eraserbotScene && (
        <EraserbotGitSyncModal
          scene={eraserbotScene}
          scenes={scenes.filter((s) => !s.isTrashed)}
          onClose={() => setEraserbotScene(null)}
          onSyncSuccess={(notification) => {
            setNotifications((prev) => [notification, ...prev]);
            showWorkspaceNotice(`Synced ${notification.boardTitle} via Eraserbot PR.`);
          }}
        />
      )}

      {cloudScannerScene && (
        <CloudScannerModal
          scene={cloudScannerScene}
          onClose={() => setCloudScannerScene(null)}
          onImportElements={(importedElements, meta) => {
            const uniqueId = `scene_cloud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const providerLabel = meta?.providerLabel || 'Cloud';
            const minX =
              importedElements.length > 0
                ? Math.min(...importedElements.map((el) => el.x))
                : 0;
            const minY =
              importedElements.length > 0
                ? Math.min(...importedElements.map((el) => el.y))
                : 0;
            const normalizedElements = importedElements.map((el) => ({
              ...el,
              x: el.x - minX + 100,
              y: el.y - minY + 100,
            }));
            const importedBoard: SceneDocument = {
              id: uniqueId,
              appType: 'architect',
              title: `${providerLabel} Topology (${meta?.region || 'prod'})`,
              folderId: resolveCurrentFolderId(),
              tags: ['Cloud Infra', providerLabel],
              updatedAt: 'Just now',
              isFavorite: false,
              isArchived: false,
              isTrashed: false,
              author: user?.displayName || 'Cloud Scanner',
              collaboratorsCount: 1,
              elements: normalizedElements,
              comments: [],
              appState: {
                ...cloudScannerScene.appState,
                viewBackgroundColor: theme === 'dark' ? '#0d0e12' : '#fbfbf9',
                zoom: 1,
                scrollX: 0,
                scrollY: 0,
              },
            };
            onImportBoardScene?.(importedBoard, false);
            showWorkspaceNotice(
              `Imported ${normalizedElements.length} ${providerLabel} resources as "${importedBoard.title}".`,
              {
                actionLabel: 'Open Board',
                onAction: () => onOpenScene(importedBoard.id),
              }
            );
          }}
        />
      )}

      <NotificationInboxDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        notifications={notifications}
        onUpdateNotifications={setNotifications}
        onOpenScene={(sceneId) => onOpenScene(sceneId)}
      />
    </div>
  );
}
