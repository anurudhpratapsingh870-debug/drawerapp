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
  | 'callout'
  | 'laser'
  | 'eraser'
  | 'eyedropper';

export type ShapeVariant =
  | 'sticky'
  | 'workshop-doc'
  | 'alignment-scale'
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
  | 'c4-container'
  | 'web-embed'
  | 'pentagon'
  | 'octagon'
  | 'chevron'
  | 'plus-cross'
  | 'callout-arrow'
  | 'folder'
  | 'multi-document'
  | 'predefined-process'
  | 'shield'
  | 'trapezoid'
  | 'manual-input'
  | 'internal-storage'
  | 'summing-junction'
  | 'tech-aws'
  | 'tech-azure'
  | 'tech-k8s'
  | 'tech-gcp'
  | 'code-block'
  | 'live-poll'
  | 'project-tracker'
  | 'media-card'
  | 'face-stamp'
  | 'washi-tape'
  | 'wire-modal'
  | 'kanban-column'
  | 'timeline-roadmap'
  | 'figure-container';

export type SketchBrushStyle = 'fineliner' | 'calligraphy' | 'highlighter' | 'marker' | 'washi';
export type SketchPaletteId = 'ink-paper' | 'earth-terracotta' | 'chalk-dark' | 'cobalt-architectural';
export type SketchHeadingFont = 'editorial' | 'hand' | 'sans';

export type FillStyle = 'hachure' | 'cross-hatch' | 'solid' | 'zigzag' | 'gradient';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type RoughnessLevel = 0 | 1 | 2;
export type FontFamilyId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ArrowRouting = 'straight' | 'curved' | 'elbow';
export type ArrowheadType =
  | 'arrow'
  | 'triangle'
  | 'diamond'
  | 'dot'
  | 'crowsfoot'
  | 'bar'
  | 'one-mandatory'
  | 'one-optional'
  | 'many-mandatory'
  | 'many-optional'
  | null;
export type CanvasGridStyle = 'none' | 'dots' | 'grid' | 'blueprint' | 'isometric';
export type ElementShadow = 'none' | 'subtle' | 'lifted';
export type ImageMaskMode = 'rect' | 'rounded' | 'circle' | 'squircle' | 'frame';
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
  | 'analytics'
  | 'k8s'
  | 'kafka'
  | 'docker'
  | 'monitor'
  | 'lock';

export interface Point {
  x: number;
  y: number;
}

export interface ArrowBinding {
  elementId: string;
  focus: number;
  gap: number;
  port?: PortSide;
  columnName?: string;
}

export interface TableCellStyle {
  bg?: string;
  color?: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  link?: string;
}

export interface TableMergedCell {
  r: number;
  c: number;
  rowSpan: number;
  colSpan: number;
}

export interface TableIndexDef {
  name: string;
  columns: string[];
  unique?: boolean;
}

export interface TableData {
  rows: string[][];
  headerRow?: boolean;
  colWidths?: number[];
  rowHeights?: number[];
  cellStyles?: Record<string, TableCellStyle>;
  mergedCells?: TableMergedCell[];
  sortCol?: number;
  sortDir?: 'asc' | 'desc';
  filterText?: string;
  filterColumn?: number;
  filterValue?: string;
  showSummary?: boolean;
  indexes?: TableIndexDef[];
}

export interface TimelineRoadmapBar {
  id: string;
  title: string;
  owner: string;
  startCol: number;
  spanCols: number;
  status: 'Planned' | 'In Progress' | 'Shipped';
  color: string;
}

export interface TimelineRoadmapData {
  title: string;
  scale: 'Quarters' | 'Weeks';
  periods: string[];
  bars: TimelineRoadmapBar[];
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
  isDivider?: boolean;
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
  link?: string | null;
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
  isLocked?: boolean;
  facilitatorLocked?: boolean;
  author?: string;
  name?: string;
  frameId?: string | null;
  frameName?: string;
  slideOrder?: number;
  imageDataUrl?: string;
  votes?: number;
  voteDots?: string[];
  reactions?: Record<string, number>;
  authorName?: string;
  hideAuthor?: boolean;
  sectionCollapsed?: boolean;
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
  c4Title?: string;
  c4Technology?: string;
  c4Description?: string;
  roleLayer?: string;
  docsUrl?: string;
  healthStatus?: 'healthy' | 'degraded' | 'staging' | 'production';
  swimlanes?: string[];
  attachedToId?: string;
  attachOffset?: Point;
  slaMetric?: string;
  tags?: string[];
  adrIds?: string[];
  linkTarget?: {
    kind: 'page' | 'bookmark';
    targetId: string;
    label: string;
  };
  dslKey?: string;
  embedUrl?: string;
  embedSrc?: string;
  embedTitle?: string;
  embedProvider?: 'youtube' | 'vimeo' | 'figma' | 'loom' | 'codepen' | 'web';
  embedInteractive?: boolean;
  washiPattern?: 'diagonal' | 'dots' | 'grid' | 'stars' | 'botanical';
  washiSeed?: number;
  codeLanguage?: 'typescript' | 'javascript' | 'python' | 'sql' | 'json' | 'bash' | 'html';
  pollData?: {
    question: string;
    options: Array<{ id: string; label: string; votes: number; voterIds?: string[] }>;
    allowMultiple?: boolean;
    closed?: boolean;
  };
  trackerData?: {
    title: string;
    items: Array<{
      id: string;
      task: string;
      owner: string;
      status: 'Todo' | 'In Progress' | 'Done';
      due: string;
    }>;
  };
  mindmapCollapsed?: boolean;
  mindmapColor?: string;
  mediaUrl?: string;
  mediaKind?: 'audio' | 'video' | 'gif' | 'link';
  stampAvatarInitials?: string;
  stampAvatarColor?: string;
  dataMetrics?: Record<string, string | number>;
  kanbanWipLimit?: number;
  estimationPoints?: string;
  riceScore?: number;
  timelineData?: TimelineRoadmapData;
  headingLevel?: 1 | 2 | 3;
  alignmentVotes?: Record<string, number>;
  alignmentUserVotes?: Record<string, number>;
  // Creative Suite Pro Extensions (Vector, Masks, Blend, Grading, Brand Tokens, Portals, Motion)
  vectorPath?: VectorPathData;
  blendMode?: BlendModeId;
  gradientConfig?: GradientConfig;
  layerEffects?: LayerAdjustmentConfig;
  clipMaskId?: string;
  isMaskLayer?: boolean;
  maskMode?: 'clip' | 'alpha';
  layerColorTag?: 'none' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'violet';
  textEffects?: TextEffectsConfig;
  brandTokenBindings?: {
    fillToken?: 'primary' | 'secondary' | 'surface' | 'surfaceAlt' | 'accent';
    strokeToken?: 'primary' | 'secondary' | 'ink' | 'border' | 'accent';
    textToken?: 'ink' | 'muted' | 'onPrimary' | 'accent';
    fontToken?: 'heading' | 'body' | 'mono';
  };
  variableBindings?: {
    textTemplate?: string;
  };
  portalRef?: {
    sourceSceneId: string;
    sourceApp: SubAppId;
    title: string;
    lastSyncedAt?: string;
    zoomPct?: number;
    liveSummary?: string;
  };
  motionTrack?: MotionTrackConfig;
}

export type BlendModeId =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'soft-light'
  | 'hard-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type BezierNodeType = 'corner' | 'mirrored' | 'asymmetric' | 'auto';

export interface BezierAnchorNode {
  id: string;
  x: number; // normalized 0..1 relative to element bounds
  y: number; // normalized 0..1 relative to element bounds
  handleIn?: Point; // relative offset in normalized 0..1 space
  handleOut?: Point;
  nodeType: BezierNodeType;
}

export interface VectorPathData {
  nodes: BezierAnchorNode[];
  closed: boolean;
  booleanOp?: 'union' | 'subtract' | 'intersect' | 'exclude';
  strokeProfile?: 'uniform' | 'taper-start' | 'taper-end' | 'taper-both' | 'calligraphy';
}

export interface GradientStop {
  offset: number; // 0..1
  color: string;
  opacity?: number;
}

export interface GradientConfig {
  kind: 'linear' | 'radial' | 'conic';
  angle: number;
  stops: GradientStop[];
}

export type LutPresetId = 'none' | 'editorial' | 'kodak-warm' | 'noir' | 'cyber-teal' | 'studio-crisp';

export interface LayerAdjustmentConfig {
  blurPx?: number;
  backdropBlurPx?: number;
  brightness?: number; // 0..200 (100 default)
  contrast?: number; // 0..200 (100 default)
  saturate?: number; // 0..200 (100 default)
  hueRotate?: number; // -180..180
  sepia?: number; // 0..100
  grayscale?: number; // 0..100
  lutPreset?: LutPresetId;
  innerShadow?: {
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
  customDropShadow?: {
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
}

export interface TextEffectsConfig {
  letterSpacing?: number; // em * 100 or px
  lineHeight?: number; // multiplier e.g. 1.25
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  outlineWidth?: number;
  outlineColor?: string;
  glowColor?: string;
  warpKind?: 'none' | 'arc' | 'wave' | 'rise';
  autoFitScale?: boolean;
}

export type CanvaMotionPresetId =
  | 'none'
  | 'rise'
  | 'pop'
  | 'pan'
  | 'pulse'
  | 'ken-burns'
  | 'typewriter'
  | 'float';

export interface MotionKeyframe {
  id: string;
  timeMs: number;
  xOffset?: number;
  yOffset?: number;
  scale?: number;
  opacity?: number; // 0..100
  rotationDeg?: number;
  blurPx?: number;
}

export interface MotionTrackConfig {
  preset: CanvaMotionPresetId;
  durationMs: number;
  delayMs: number;
  easing: 'ease-out' | 'cubic-spring' | 'linear' | 'ease-in-out';
  loop?: boolean;
  keyframes?: MotionKeyframe[];
}

export interface CommentMessage {
  id: string;
  author: string;
  avatarColor: string;
  text: string;
  timestamp: string;
  reactions?: Record<string, string[]>;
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
  reactions?: Record<string, string[]>;
}

export interface RoomChatMessage {
  id: string;
  clientId?: string;
  author: string;
  authorColor: string;
  uniqueId?: string;
  text: string;
  createdAt: number;
  editedAt?: number;
  reactions?: Record<string, string[]>;
  attachment?: {
    name: string;
    url: string;
    kind: 'image' | 'link';
  };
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

export type SubAppId =
  | 'sketch'
  | 'workshop'
  | 'architect'
  | 'plan'
  | 'frame'
  | 'flow'
  | 'atlas'
  | 'deck';
export type ArchitectWorkspaceView = 'maps' | 'models' | 'rules' | 'proposals' | 'reviews' | 'approvals';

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

export interface ArchitectAdrItem {
  id: string; // e.g. 'ADR-001'
  code?: string;
  title: string;
  status: 'Proposed' | 'Accepted' | 'Superseded';
  date?: string;
  updatedAt?: string;
  context: string;
  decision: string;
  consequences?: string;
  linkedElementIds: string[];
}

export type WorkspaceTierMode = 'sketch' | 'workshop' | 'pro';
export type WorkspaceComplexityMode = WorkspaceTierMode | 'simple' | 'studio' | 'focus';
export type WorkshopStage = 'ideate' | 'cluster' | 'decide';
export type HarmonizePaletteId = 'cobalt' | 'terracotta' | 'botanical' | 'monochrome';

export interface DotVotingSession {
  active: boolean;
  prompt?: string;
  budgetPerUser: number;
  votesUsed: number;
  blindMode: boolean;
  showWinners: boolean;
  winnerIds: string[];
  myVotesByElement?: Record<string, number>;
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
  hideStickyAuthors?: boolean;
  workshopStage?: WorkshopStage;
  votingSession?: DotVotingSession;
  privateBrainstormActive?: boolean;
  sketchBrushStyle?: SketchBrushStyle;
  sketchPaletteId?: SketchPaletteId;
  sketchHeadingFont?: SketchHeadingFont;
  inkSmoothing?: number;
}

export interface BreakoutRoomConfig {
  id: string;
  pageId: string;
  name: string;
  members: string[];
  prompt: string;
}

export interface BreakoutAnnouncement {
  id: string;
  text: string;
  from: string;
  sentAt: number;
}

export interface BreakoutSessionState {
  active: boolean;
  mainPageId: string;
  title: string;
  rooms: BreakoutRoomConfig[];
  durationSeconds: number;
  startedAt: number;
  lastAnnouncement?: BreakoutAnnouncement | null;
}

export interface HuddleCaptionEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: string;
  createdAt: number;
}

export interface TalktrackChapter {
  id: string;
  label: string;
  timeSec: number;
  scrollX: number;
  scrollY: number;
  zoom: number;
  pageId?: string;
}

export interface TalktrackRecording {
  id: string;
  title: string;
  author: string;
  createdAt: string;
  durationSec: number;
  audioDataUrl?: string;
  chapters: TalktrackChapter[];
}

export interface MentionNotificationItem {
  id: string;
  kind: 'comment-mention' | 'comment-reply' | 'board-mention';
  targetId: string;
  title: string;
  preview: string;
  author: string;
  timestamp: string;
  read: boolean;
}

export interface SceneDocument {
  id: string;
  title: string;
  appType?: SubAppId;
  folderId: string;
  tags: string[];
  updatedAt: string;
  isFavorite: boolean;
  isArchived?: boolean;
  isTrashed?: boolean;
  accessLevel?: 'edit' | 'view-only' | 'private';
  shareMode?: 'private' | 'view' | 'edit' | 'open-session';
  shareId?: string;
  shareLinkToken?: string;
  openSessionExpiresAt?: number;
  allowEmbed?: boolean;
  sharePasswordHint?: string;
  author: string;
  collaboratorsCount: number;
  elements: ExcalidrawElement[];
  pages?: ScenePage[];
  activePageId?: string;
  guides?: CanvasGuide[];
  bookmarks?: CameraBookmark[];
  nativeElements?: unknown[];
  comments: CommentThread[];
  roomChatMessages?: RoomChatMessage[];
  versions?: SceneVersionSnapshot[];
  proposalMarkdown?: string;
  architectureReview?: ArchitectureReviewState;
  architectDslCode?: string;
  architectDslOverrides?: Record<string, ArchitectLayoutOverride>;
  architectFlows?: ArchitectFlowDefinition[];
  architectCustomRules?: ArchitectCustomRule[];
  dismissedRuleIds?: string[];
  adrs?: ArchitectAdrItem[];
  c4Level?: 'L1' | 'L2' | 'L3';
  breakoutSession?: BreakoutSessionState;
  talktracks?: TalktrackRecording[];
  studioData?: Record<string, unknown>;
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
  uniqueId?: string;
  name: string;
  color: string;
  x: number;
  y: number;
  slideId?: string;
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
