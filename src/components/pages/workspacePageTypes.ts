import type {
  AiPresetRecord,
  CustomStyleRecord,
} from '../../utils/eraserAiPlatformEngine';
import type {
  CanvasTemplateDefinition,
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  TemplateStartVariant,
} from '../../utils/canvasTemplates';
import type { AiSpeedProfile } from '../../utils/aiProviderLayer';
import type { AiSessionRecord } from '../../utils/aiWorkspaceEngine';
import type { ProjectMemoryEntry } from '../../utils/projectMemoryEngine';
import type { ProjectSpace } from '../../utils/projectSpacesEngine';
import type { GovernanceMutationResult } from '../../services/workspaceApi';
import type { BoardShareUpdate, WorkspacePlanTier } from '../../utils/workspaceHubEngine';
import type {
  ExcalidrawElement,
  LibraryComponent,
  LocalSaveStatus,
  SceneDocument,
  SubAppId,
  WorkspaceFolder,
  WorkspaceMember,
} from '../../types/excalidraw';
import type {
  FileEditorRouteMode,
  SettingsRouteTab,
  SuiteAppView,
  WorkspaceProductLens,
} from '../../utils/suiteRouting';
import type { VelumTemplateId } from '../../data/seedWorkspace';

export interface WorkspaceRouteNavigateOptions {
  workspaceLens?: WorkspaceProductLens;
  subApp?: SubAppId;
  sceneId?: string;
  resourceId?: string;
  editorMode?: FileEditorRouteMode;
  settingsTab?: SettingsRouteTab;
  hash?: string;
  replace?: boolean;
}

export interface WorkspaceRouterContext {
  activeView: SuiteAppView;
  activeResourceId: string;
  activeSceneId: string;
  editorMode: FileEditorRouteMode;
  settingsTab: SettingsRouteTab;
  navigate: (view: SuiteAppView, opts?: WorkspaceRouteNavigateOptions) => void;
}

export interface WorkspaceSharedData {
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  projectSpaces: ProjectSpace[];
  members: WorkspaceMember[];
  folderContexts: Record<string, string>;
  customTemplates: CanvasTemplateDefinition[];
  aiSessions: AiSessionRecord[];
  presets: AiPresetRecord[];
  styles: CustomStyleRecord[];
  activeStyleId: string;
  theme: 'light' | 'dark';
  user: { uid?: string; displayName: string; email: string; photoURL?: string } | null;
  workspacePlan: WorkspacePlanTier;
  policies: {
    ssoEnabled: boolean;
    domainCaptureEnabled: boolean;
    allowOpenSessions: boolean;
    verifiedDomain: string;
  };
  aiSpeedProfile: AiSpeedProfile;
  memoryEntries: ProjectMemoryEntry[];
  localSaveStatus: LocalSaveStatus;
  cloudSyncStatus: 'guest' | 'saving' | 'synced';
  vaultSizeLabel: string;
  activeMemberId: string;
  activeMemberRole: WorkspaceMember['role'];
  isWorkspaceHydrating?: boolean;
  workspaceLoadError?: string | null;
  pendingMutationId?: string | null;
}

export interface WorkspaceSharedActions {
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenFile: (fileId: string, mode?: FileEditorRouteMode) => void;
  onCreateDocumentFile: (options?: { folderId?: string; projectId?: string; title?: string }) => void;
  onCreateDiagramFile: (options?: {
    folderId?: string;
    projectId?: string;
    title?: string;
    template?: VelumTemplateId;
    appType?: SubAppId;
  }) => void;
  onCreateSubAppFile: (app: SubAppId, initialMode?: 'default' | 'ai-diagram') => void;
  onOpenNewCanvasModal: (folderId?: string, initialCategory?: CanvasTemplateFilterCategory) => void;
  onUpdateScene: (updated: SceneDocument) => void;
  onRenameScene: (sceneId: string, title: string) => void;
  onDuplicateScene: (sceneId: string) => void;
  onMoveSceneToFolder: (sceneId: string, folderId: string) => void;
  onToggleFavorite: (sceneId: string) => void;
  onArchiveScene: (sceneId: string, restore?: boolean) => void;
  onTrashScene: (sceneId: string, restore?: boolean) => void;
  onDeletePermanent: (sceneId: string) => void;
  onEmptyTrash: () => void;
  onUpdateSceneShare: (sceneId: string, patch: BoardShareUpdate) => void;
  onUpdateSceneTags: (sceneId: string, tags: string[]) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (folderId: string, name: string, color?: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onUpdateFolderContext: (folderId: string, contextText: string) => void;
  onUpdateProjectSpaces: (next: ProjectSpace[]) => void;
  onCreateCanvasFromTemplate: (input: {
    title: string;
    folderId: string | null;
    templateId: CanvasTemplateId;
    variant?: TemplateStartVariant;
  }) => void;
  onSaveCustomTemplate: (input: {
    title: string;
    category: Exclude<CanvasTemplateDefinition['category'], 'blank' | 'custom'>;
    subcategory: string;
    description: string;
    gridStyle: SceneDocument['appState']['gridStyle'];
    elements: ExcalidrawElement[];
  }) => CanvasTemplateDefinition | null;
  onDeleteCustomTemplate: (templateId: string) => void;
  onInsertLibraryToScene: (lib: LibraryComponent, target?: 'active' | 'new') => void;
  onImportLibraries: (libs: LibraryComponent[]) => void;
  onInstallCommunityPack: (packId: string) => void;
  onRemoveCommunityPack: (packId: string) => void;
  onUpdateAiSessions: (next: AiSessionRecord[]) => void;
  onSaveStyle: (style: CustomStyleRecord) => void;
  onApplyStyleToWorkspace: (style: CustomStyleRecord) => void;
  onChangeAiSpeedProfile: (next: AiSpeedProfile) => void;
  onChangeMemoryEntries: (next: ProjectMemoryEntry[]) => void;
  onChangeWorkspacePlan: (plan: WorkspacePlanTier) => void;
  onInviteMember: (email: string, role: WorkspaceMember['role']) => Promise<GovernanceMutationResult>;
  onUpdateMemberRole: (memberId: string, role: WorkspaceMember['role']) => Promise<GovernanceMutationResult>;
  onRemoveMember: (memberId: string) => Promise<GovernanceMutationResult>;
  onUpdatePolicies: (patch: Partial<WorkspaceSharedData['policies']>) => void;
  onDownloadFullVaultBackup: () => Promise<void>;
  onImportFullVaultBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  onImportBoardScene: (scene: SceneDocument, openImmediately?: boolean) => void;
  onRetryWorkspaceLoad?: () => void;
}
