/**
 * Official Excalidraw v2 Schema Types & Excalidraw+ Suite Extensions
 * Reference: https://github.com/excalidraw/excalidraw/tree/master/packages/excalidraw
 */

export type ElementType =
  | 'selection'
  | 'hand'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'cylinder'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'highlighter'
  | 'text'
  | 'sticky'
  | 'table'
  | 'frame'
  | 'image'
  | 'comment'
  | 'laser'
  | 'eraser'
  | 'eyedropper';

export type ShapeVariant =
  | 'cylinder'
  | 'cloud'
  | 'parallelogram'
  | 'hexagon'
  | 'triangle'
  | 'star'
  | 'callout'
  | 'actor'
  | 'document'
  | 'browser'
  | 'phone'
  | 'wire-input'
  | 'wire-button'
  | 'wire-image'
  | 'tape'
  | 'checklist-card'
  | 'matrix-2x2'
  | 'swimlane'
  | 'sla-pill'
  | 'vpc-boundary'
  | 'erd-table'
  | 'speech-bubble'
  | 'curly-brace'
  | 'divider-line'
  | 'index-card'
  | 'storyboard-frame'
  | 'wire-card'
  | 'journey-card'
  | 'section-banner'
  | 'action-card'
  | 'legend-card'
  | 'wire-navbar'
  | 'wire-avatar'
  | 'status-badge'
  | 'c4-container';

export type SketchBrushStyle = 'fineliner' | 'calligraphy' | 'highlighter';
export type SketchPaletteId = 'ink-paper' | 'earth-terracotta' | 'chalk-dark';
export type SketchHeadingFont = 'editorial' | 'hand' | 'sans';

export type FillStyle = 'hachure' | 'cross-hatch' | 'solid' | 'zigzag' | 'gradient';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type RoughnessLevel = 0 | 1 | 2;
export type FontFamilyId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ArrowRouting = 'straight' | 'curved' | 'elbow';
export type ArrowheadType = 'arrow' | 'triangle' | 'diamond' | 'dot' | 'crowsfoot' | 'bar' | null;
export type CanvasGridStyle = 'none' | 'dots' | 'grid' | 'blueprint' | 'isometric';
export type ElementShadow = 'none' | 'subtle' | 'lifted';
export type ImageMaskMode = 'rect' | 'rounded' | 'circle' | 'frame';
export type PortSide = 'top' | 'right' | 'bottom' | 'left' | 'center';
export type ArchitectureIconKey =
  | 'web'
  | 'webapp'
  | 'mobile'
  | 'gateway'
  | 'service'
  | 'postgres'
  | 'database'
  | 'redis'
  | 'cache'
  | 'queue'
  | 'balancer'
  | 'loadbalancer'
  | 'lambda'
  | 'storage'
  | 'auth'
  | 'ai'
  | 'external'
  | 'user'
  | 'person'
  | 'cdn'
  | 'cloud'
  | 'browser'
  | 'analytics';

export interface Point {
  x: number;
  y: number;
}

export interface ArrowBinding {
  elementId: string;
  focus: number;
  gap: number;
  port?: PortSide;
}

export interface TableData {
  rows: string[][];
  headerRow?: boolean;
}

export interface ImageCropRect {
  left: number;   // 0..0.45
  top: number;    // 0..0.45
  right: number;  // 0..0.45
  bottom: number; // 0..0.45
}

export interface CanvasGuide {
  id: string;
  axis: 'x' | 'y';
  position: number;
}

export interface ScenePage {
  id: string;
  name: string;
  elements: ExcalidrawElement[];
  guides?: CanvasGuide[];
}

export interface HistoryCheckpoint {
  id: string;
  label: string;
  timestamp: string;
  elementCount: number;
  elements: ExcalidrawElement[];
  pinned?: boolean;
  createdAtMs?: number;
}

export type LocalSaveStatus = 'saved' | 'saving' | 'linked' | 'error';

export interface ExcalidrawElement {
  id: string;
  type: Exclude<
    ElementType,
    'selection' | 'hand' | 'cylinder' | 'comment' | 'laser' | 'eraser' | 'eyedropper' | 'highlighter'
  >;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: RoughnessLevel;
  bowing?: number;
  opacity: number;
  fillOpacity?: number;
  borderRadius?: number;
  roundness: boolean;
  seed: number;
  version: number;
  isDeleted: boolean;
  isHidden?: boolean;
  text?: string;
  subtitle?: string;
  iconKey?: ArchitectureIconKey;
  fontSize?: number;
  fontFamily?: FontFamilyId;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  textColor?: string;
  textAutoWidth?: boolean;
  textHighlightColor?: string;
  points?: Point[];
  pointPressures?: number[];
  isHighlighter?: boolean;
  brushStyle?: SketchBrushStyle;
  shapeVariant?: ShapeVariant;
  controlPoint?: Point | null;
  labelPosition?: number;
  animatedFlow?: boolean;
  gradientEndColor?: string;
  gradientAngle?: number;
  shadow?: ElementShadow;
  tableData?: TableData;
  imageMask?: ImageMaskMode;
  imageCrop?: ImageCropRect;
  aspectRatioLocked?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
  speakerNotes?: string;
  mindmapParentId?: string;
  startBinding?: ArrowBinding | null;
  endBinding?: ArrowBinding | null;
  startArrowhead?: ArrowheadType;
  endArrowhead?: ArrowheadType;
  arrowRouting?: ArrowRouting;
  groupIds?: string[];
  locked?: boolean;
  name?: string;
  frameName?: string;
  slideOrder?: number;
  imageDataUrl?: string;
  votes?: number;
  voteDots?: string[];
  reactions?: Record<string, number>;
  authorName?: string;
  ownerName?: string;
  stageEmotion?: string;
  stageTouchpoint?: string;
  stagePainPoint?: string;
  priority?: 'P0' | 'P1' | 'P2';
  checklistItems?: { id: string; text: string; checked: boolean }[];
  statusTag?: string;
  authorTag?: string;
  priorityLevel?: string;
  checkedMap?: Record<string, boolean>;
  richRuns?: Array<{ text: string; bold?: boolean; italic?: boolean }>;
  frameStyle?: string;
  calloutNumber?: number;
  leaderOffset?: Point;
  description?: string;
  roleLayer?: string;
  docsUrl?: string;
  healthStatus?: 'healthy' | 'degraded' | 'staging' | 'production';
  swimlanes?: string[];
  attachedToId?: string;
  attachOffset?: Point;
  slaMetric?: string;
  linkTarget?: {
    kind: 'page' | 'bookmark';
    targetId: string;
    label: string;
  };
  dslKey?: string;
}

export interface CommentMessage {
  id: string;
  author: string;
  avatarColor: string;
  text: string;
  timestamp: string;
}

export interface CommentThread {
  id: string;
  x: number;
  y: number;
  anchoredElementId?: string;
  anchoredLabel?: string;
  resolved: boolean;
  createdAt: string;
  messages: CommentMessage[];
}

export interface SceneVersionSnapshot {
  id: string;
  label: string;
  timestamp: string;
  author: string;
  elementCount: number;
  elements: ExcalidrawElement[];
  nativeElements?: unknown[];
}

export type SubAppId = 'sketch' | 'workshop' | 'architect';
export type ArchitectWorkspaceView = 'maps' | 'models' | 'proposals' | 'reviews';

export type ArchitectLayoutMode = 'doc' | 'split' | 'canvas';

export interface ArchitectLayoutOverride {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArchitectFlowStep {
  id: string;
  title: string;
  detail: string;
  nodeIds: string[];
  edgeIds: string[];
}

export interface ArchitectFlowDefinition {
  id: string;
  name: string;
  pageId?: string;
  description?: string;
  steps: ArchitectFlowStep[];
}

export interface ArchitectCustomRule {
  id: string;
  title: string;
  category: 'Security' | 'Reliability' | 'Documentation' | 'Standards';
  severity: 'warn' | 'fail';
  kind:
    | 'require_owner'
    | 'require_sla'
    | 'require_boundary_for_datastores'
    | 'require_protocol_labels'
    | 'require_keyword'
    | 'forbid_keyword';
  targetValue?: string;
  enabled: boolean;
}

export interface ArchitectureReviewState {
  status: 'draft' | 'in_review' | 'approved' | 'changes_requested';
  reviewers: Array<{
    name: string;
    decision: 'pending' | 'approved' | 'changes_requested';
    updatedAt: string;
  }>;
  notes?: string;
}

export type WorkspaceTierMode = 'sketch' | 'workshop' | 'pro';
export type WorkspaceComplexityMode = WorkspaceTierMode | 'simple' | 'studio' | 'focus';
export type WorkshopStage = 'ideate' | 'cluster' | 'decide';
export type HarmonizePaletteId = 'cobalt' | 'terracotta' | 'botanical' | 'monochrome';

export interface DotVotingSession {
  active: boolean;
  budgetPerUser: number;
  votesUsed: number;
  blindMode: boolean;
  showWinners: boolean;
  winnerIds: string[];
}

export interface CameraBookmark {
  id: string;
  name: string;
  scrollX: number;
  scrollY: number;
  zoom: number;
}

export interface ExcalidrawAppState {
  viewBackgroundColor: string;
  zoom: number;
  scrollX: number;
  scrollY: number;
  gridSize: number | null;
  gridStyle?: CanvasGridStyle;
  theme: 'light' | 'dark';
  zenModeEnabled: boolean;
  zenFocusActive?: boolean;
  viewModeEnabled: boolean;
  roughBowing: number;
  hachureGap: number;
  showRulers?: boolean;
  snapToPort?: boolean;
  eraserMode?: 'object' | 'stroke';
  smartShapeAssist?: boolean;
  complexityMode?: WorkspaceComplexityMode;
  penOnlyMode?: boolean;
  workshopStage?: WorkshopStage;
  votingSession?: DotVotingSession;
  privateBrainstormActive?: boolean;
  sketchBrushStyle?: SketchBrushStyle;
  sketchPaletteId?: SketchPaletteId;
  sketchHeadingFont?: SketchHeadingFont;
}

export interface SceneDocument {
  id: string;
  title: string;
  appType?: SubAppId;
  folderId: string;
  tags: string[];
  updatedAt: string;
  isFavorite: boolean;
  isTrashed?: boolean;
  accessLevel?: 'edit' | 'view-only' | 'private';
  shareMode?: 'private' | 'view' | 'edit';
  shareId?: string;
  shareLinkToken?: string;
  author: string;
  collaboratorsCount: number;
  elements: ExcalidrawElement[];
  pages?: ScenePage[];
  activePageId?: string;
  guides?: CanvasGuide[];
  bookmarks?: CameraBookmark[];
  nativeElements?: unknown[];
  comments: CommentThread[];
  versions?: SceneVersionSnapshot[];
  proposalMarkdown?: string;
  architectureReview?: ArchitectureReviewState;
  architectDslCode?: string;
  architectDslOverrides?: Record<string, ArchitectLayoutOverride>;
  architectFlows?: ArchitectFlowDefinition[];
  architectCustomRules?: ArchitectCustomRule[];
  dismissedRuleIds?: string[];
  appState: ExcalidrawAppState;
}

export interface WorkspaceFolder {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  iconName: string;
}

export interface LibraryComponent {
  id: string;
  name: string;
  category: 'Architecture' | 'UI Wireframe' | 'Flowchart' | 'Personal' | 'Workspace' | 'Public';
  elements: ExcalidrawElement[];
}

export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Editor' | 'Viewer' | 'Accountant (Free Seat)';
  status: 'Active' | 'Invited';
  avatarColor: string;
  twoFactorEnabled: boolean;
}

export interface RemoteCollaborator {
  clientId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  laserPoint?: Point | null;
  selectedIds?: string[];
  lastSeen: number;
}

export type TargetCodeLanguage =
  | 'react-tailwind'
  | 'html-tailwind'
  | 'vue3-tailwind'
  | 'nextjs-app'
  | 'python-streamlit';

export type DiagramLayoutDirection = 'TD' | 'LR';

export type UILanguageCode = 'EN' | 'ES' | 'FR' | 'DE' | 'HI' | 'JA';
