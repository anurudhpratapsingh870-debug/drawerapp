import type {
  ArchitectLayoutMode,
  CommentThread,
  ExcalidrawElement,
  LibraryComponent,
  LocalSaveStatus,
  SceneDocument,
  SceneVersionSnapshot,
  SubAppId,
  WorkspaceFolder,
} from '../types/excalidraw';
import type { CanvasTemplateFilterCategory } from '../utils/canvasTemplates';
import type { ProjectSpace } from '../utils/projectSpacesEngine';
import type { CustomStyleRecord } from '../utils/eraserAiPlatformEngine';
import type { AiContextRef } from '../utils/aiWorkspaceEngine';

/**
 * Shared headless prop contract implemented by SchemaEditor, SketchEditor,
 * WorkshopEditor, and the underlying canvas engine runtime.
 */
export interface CanvasEditorProps {
  scene: SceneDocument;
  onUpdateScene: (updated: SceneDocument) => void;
  onBackToWorkspace: () => void;
  onBackToMarketing: () => void;
  onSaveSelectionToLibrary: (name: string, elements: ExcalidrawElement[]) => void;
  onPublishShareLink?: (scene: SceneDocument, mode: 'view' | 'edit') => Promise<string | null>;
  onCreateCloudSnapshot?: (sceneId: string, snapshot: SceneVersionSnapshot) => Promise<void>;
  onSaveCloudComment?: (sceneId: string, comment: CommentThread, isCreate: boolean) => Promise<void>;
  onDeleteCloudComment?: (sceneId: string, commentId: string) => Promise<void>;
  currentUserName?: string;
  googleUser?: { displayName: string; email?: string | null } | null;
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  cloudSyncStatus?: 'guest' | 'saving' | 'synced';
  initialAIMode?: 'default' | 'ai-diagram' | 'wireframe-code' | 'mermaid' | 'present';
  appTheme?: 'light' | 'dark';
  onSetAppTheme?: (theme: 'light' | 'dark') => void;
  onOpenStyleStudio?: () => void;
  customLibraries?: LibraryComponent[];
  vaultSizeLabel?: string;
  onDownloadFullVaultBackup?: () => void;
  onImportFullVaultBackup?: (file: File) => void;
  initialFocusElementId?: string | null;
  allScenes?: SceneDocument[];
  onSwitchScene?: (sceneId: string, focusElementId?: string) => void;
  onImportLibraries?: (imported: LibraryComponent[]) => void;
  localSaveStatus?: LocalSaveStatus;
  folderContext?: string;
  folderName?: string;
  onUpdateFolderContext?: (context: string) => void;
  onOpenNewCanvasModal?: () => void;
  onOpenTemplateStudio?: (options?: {
    mode?: 'create' | 'insert';
    category?: CanvasTemplateFilterCategory;
    openSave?: boolean;
  }) => void;
  onOpenGeneratedScene?: (
    nextScene: SceneDocument,
    targetSubApp: SubAppId
  ) => void;
  initialArchLayoutMode?: ArchitectLayoutMode;
  workspaceFolders?: WorkspaceFolder[];
  workspaceProjects?: ProjectSpace[];
  activeStyle?: CustomStyleRecord | null;
  contextRefs?: AiContextRef[];
  onOpenAiSettings?: () => void;
  workspaceId?: string | null;
}
