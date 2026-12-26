import React, { useState, useRef, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import rough from 'roughjs';
import {
  SceneDocument,
  ExcalidrawElement,
  ElementType,
  FillStyle,
  StrokeStyle,
  RoughnessLevel,
  FontFamilyId,
  ArrowRouting,
  ArrowheadType,
  CanvasGridStyle,
  Point,
  CommentThread,
  SceneVersionSnapshot,
  RemoteCollaborator,
  LibraryComponent,
  ShapeVariant,
  ElementShadow,
  ImageMaskMode,
  CanvasGuide,
  ScenePage,
  HistoryCheckpoint,
  WorkspaceComplexityMode,
  HarmonizePaletteId,
  CameraBookmark,
  LocalSaveStatus,
  WorkspaceTierMode,
  WorkshopStage,
  DotVotingSession,
  SketchBrushStyle,
  SketchPaletteId,
  SketchHeadingFont,
  ArchitectWorkspaceView,
  ArchitectureReviewState,
  ArchitectAdrItem,
  ArchitectCustomRule,
  ArchitectFlowDefinition,
  ArchitectLayoutMode,
  BreakoutAnnouncement,
  BreakoutSessionState,
  HuddleCaptionEntry,
  TalktrackChapter,
  TalktrackRecording,
  SubAppId,
  WorkspaceFolder,
} from '../types/excalidraw';
import type { ProjectSpace } from '../utils/projectSpacesEngine';
import type { CustomStyleRecord } from '../utils/eraserAiPlatformEngine';
import type { AiContextRef } from '../utils/aiWorkspaceEngine';
import {
  createExcalidrawElement,
  extractSceneFromCalqueSVG,
  getNormalizedBounds,
  hitTestElement,
  serializeToExcalidrawJSON,
  parseExcalidrawJSON,
  exportElementsToSVGString,
  exportFramesToPresentationDeck,
  layoutElementsInPattern,
  parseTableOrListToElements,
  computeSceneAnalytics,
  exportSceneToMarkdownSpec,
  createExecutiveStampElement,
  resolveCanvasFontFamily,
  AutoLayoutPattern,
  ExecutiveStampId,
} from '../utils/excalidrawEngine';
import {
  SKETCH_TOOL_DEFAULTS,
  computeExcalidrawCornerRadius,
  buildAdaptiveRoundedRectPath,
  buildRoundedElbowPath,
  buildSquircleSvgPath,
} from '../utils/sketchDefaults';
import { StudioSyncIndicator } from './ui/StudioSyncIndicator';
import { LinkedSuiteSwitcher } from './ui/LinkedSuiteSwitcher';
import { STUDIO_PAPER_PRESETS } from '../data/seedWorkspace';
import {
  ResizeHandle,
  ConnectorEndpointHandle,
  BoundsRect,
  SnapGuide,
  getSelectionBounds,
  getHandlePositions,
  hitTestSelectionHandle,
  getConnectorEndpointHandles,
  hitTestConnectorEndpoint,
  getRotatedResizeCursor,
  applyResizeToElement,
  applyResizeToSelectionGroup,
  computeRotationAngle,
  getMarqueeSelectedIds,
  computeSmartSnapGuides,
  findNearestBindableShape,
  recomputeBoundArrows,
  alignSelectedElements,
  distributeSelectedElements,
  tidyElementsInGrid,
  adaptColorForTheme,
  computeWrappedTextHeight,
  rotatePoint,
} from '../utils/excalidrawGeometry';
import { GeometryInspectorSection } from './GeometryInspectorSection';
import { CollabRoomClient } from '../services/collabClient';
import { authorizedFetch } from '../services/clientAuth';
import { uploadBlobToServer } from '../services/workspaceApi';
import { CanvasSpatialIndex } from '../utils/spatialIndex';
import {
  serializeCanvasClipboard,
  materializePastedElements,
} from '../utils/canvasClipboardSerializer';
import {
  computeEqualGapSnaps,
  type EqualGapIndicator,
} from '../utils/canvasEqualGapEngine';
import {
  buildSceneGraph,
  findEnclosingFrameId,
  reparentElements,
} from '../utils/canvasSceneGraph';
import { drawSnapAndEqualGapOverlay } from '../utils/canvasSnapOverlay';
import {
  createHistoryState,
  pushHistorySnapshot,
  undoHistory,
  redoHistory,
  type HistoryState,
} from '../utils/canvasHistoryManager';
import type { AIStudioTabId, ScopedAISubMode } from './AIStudioDrawer';
import { AuditFinding, applyAuditSuggestedFix } from '../utils/aiCanvasBuilders';
import { importAnyDeveloperFile } from '../utils/interoperabilityImporters';
import type { StudioCommandAction } from './UnifiedCommandPalette';
import { CanvasMinimapOverlay } from './CanvasMinimapOverlay';
import { ColorStudioPopover } from './ColorStudioPopover';
import { SelectionQuickBar } from './SelectionQuickBar';
import { CanvasRulersOverlay } from './CanvasRulersOverlay';
import type { SmartExportConfig } from './SmartExportModal';
import type { LibraryDragPayload } from './editor/ShapeLibrarySidebar';
import { RichCanvasTextEditor } from './editor/RichCanvasTextEditor';
import { FloatingTextToolbar } from './editor/FloatingTextToolbar';
import { CalqueCheckbox, CalqueGlidingTabs } from './ui/VelumPrimitives';
import { StudioSegmentedControl } from './ui/StudioSegmentedControl';
import { StudioPopover } from './ui/StudioPopover';
import { playTactileSound } from '../utils/tactileSound';
const AIStudioDrawer = lazy(() => import('./AIStudioDrawer').then((m) => ({ default: m.AIStudioDrawer })));
const UnifiedCommandPalette = lazy(() => import('./UnifiedCommandPalette').then((m) => ({ default: m.UnifiedCommandPalette })));
const ShortcutsModal = lazy(() => import('./ShortcutsModal').then((m) => ({ default: m.ShortcutsModal })));
const FindReplacePanel = lazy(() => import('./FindReplacePanel').then((m) => ({ default: m.FindReplacePanel })));
const SmartExportModal = lazy(() => import('./SmartExportModal').then((m) => ({ default: m.SmartExportModal })));
const ErdTableEditorModal = lazy(() => import('./editor/ErdTableEditorModal').then((m) => ({ default: m.ErdTableEditorModal })));
const SketchWebEmbedModal = lazy(() => import('./editor/SketchWebEmbedModal').then((m) => ({ default: m.SketchWebEmbedModal })));
const TraceReferenceModal = lazy(() => import('./sketch/TraceReferenceModal').then((m) => ({ default: m.TraceReferenceModal })));
const IssueSyncModal = lazy(() => import('./modals/IssueSyncModal').then((m) => ({ default: m.IssueSyncModal })));
const PresentationRemoteModal = lazy(() => import('./modals/PresentationRemoteModal').then((m) => ({ default: m.PresentationRemoteModal })));
const WireframeCodeExportModal = lazy(() => import('./modals/WireframeCodeExportModal').then((m) => ({ default: m.WireframeCodeExportModal })));
const BrandKitAndGraphDrawer = lazy(() => import('./studio/BrandKitAndGraphDrawer').then((m) => ({ default: m.BrandKitAndGraphDrawer })));
const CreativeCoDirectorModal = lazy(() => import('./studio/CreativeCoDirectorModal').then((m) => ({ default: m.CreativeCoDirectorModal })));
const MotionTimelineBar = lazy(() => import('./studio/MotionTimelineBar').then((m) => ({ default: m.MotionTimelineBar })));
const MagicResizeModal = lazy(() => import('./studio/MagicResizeModal').then((m) => ({ default: m.MagicResizeModal })));
import {
  bezierPathToSvgD,
  buildVariableStrokePolygon,
  compileLayerFilterString,
  elementToVectorPathData,
  getCanvasCompositeOp,
  performPathfinderBooleanOnElements,
  sampleMotionTransformAtTime,
} from '../utils/creativeVectorEngine';
import {
  applyBrandKitToElements,
  computeWorkspaceLiveVariables,
  loadUnifiedGraphState,
  propagateMasterSymbolToElements,
  resolveVariableTemplate,
  saveUnifiedGraphState,
  type BrandKitConfig,
  type MasterSymbolEntry,
  type UnifiedGraphState,
} from '../utils/unifiedGraphEngine';
import { compileWireframeElementsToReactTailwind, CompiledReactComponent } from '../utils/wireframeCodeCompiler';
import { SketchWebEmbedOverlay } from './editor/SketchWebEmbedOverlay';
import { CanvasAriaMirror } from './editor/CanvasAriaMirror';
import { formatSelectionLiveAnnouncement } from '../utils/canvasAriaEngine';
import { buildMultiPagePrintHtml, PrintTilingConfig } from '../utils/printTilingEngine';
import {
  ParsedWebEmbed,
  SketchFramePreset,
  autoWrapBoardIntoSlideFrame,
  buildRealPdfBytes,
  buildMultiPageProjectPdfBytes,
  buildRealPptxBytes,
  createPresetFrameElement,
  createWebEmbedElement,
  reorderSlideFrames,
} from '../utils/sketchPlusEngine';
import type { ArchitectRightTab } from './shells/ArchitectWorkbenchShell';
const SketchDesignShell = lazy(() =>
  import('./shells/SketchDesignShell').then((m) => ({ default: m.SketchDesignShell }))
);
const WorkshopBoardShell = lazy(() =>
  import('./shells/WorkshopBoardShell').then((m) => ({ default: m.WorkshopBoardShell }))
);
const ArchitectWorkbenchShell = lazy(() =>
  import('./shells/ArchitectWorkbenchShell').then((m) => ({ default: m.ArchitectWorkbenchShell }))
);
const ArchitectModelsView = lazy(() =>
  import('./architect/ArchitectModelsView').then((m) => ({ default: m.ArchitectModelsView }))
);
const ArchitectProposalsView = lazy(() =>
  import('./architect/ArchitectProposalsView').then((m) => ({ default: m.ArchitectProposalsView }))
);
const ArchitectReviewsView = lazy(() =>
  import('./architect/ArchitectReviewsView').then((m) => ({ default: m.ArchitectReviewsView }))
);
const SchemaGovernanceWorkspace = lazy(() =>
  import('./architect/governance/SchemaGovernanceWorkspace').then((m) => ({
    default: m.SchemaGovernanceWorkspace,
  }))
);
import { SchemaLogoMark } from './architect/eraser/SchemaIllustrations';
import {
  DEFAULT_ARCHITECT_DSL,
  compileArchitectDslToElements,
  extractManualOverridesFromElements,
  hierarchicalAutoArrangeElements,
  serializeElementsToArchitectDsl,
} from '../utils/architectDslEngine';
import {
  ArchitectMapFilterState,
  EMPTY_MAP_FILTERS,
  autoGenerateFlowsFromElements,
  computeBlastRadius,
  computeMapFilterVisibility,
  hasActiveMapFilters,
} from '../utils/architectMapEngine';
import {
  DEFAULT_ARCHITECT_TEAM_RULES,
  autoFixArchitectureIssues,
  evaluateAllVerificationRules,
} from '../utils/architectGovernanceEngine';
import {
  SelectionAiActionKind,
  SelectionAiTransformSpec,
  applySelectionAiTransform,
  buildSelectionSummaryContext,
} from '../utils/selectionAiEngine';
import { resolveSceneSubApp, subAppToComplexityMode } from '../utils/subAppEngine';
import { drawArchitectureIconBadge } from '../utils/architectureCardCanvas';
import {
  EditableTextSlot,
  computeErdTableMetrics,
  drawC4HealthStatusTag,
  drawElementReactionPills,
  drawErdTableCard,
  drawSignatureShapeVariant,
  drawSmartStickyExtras,
  drawWorkshopVoteOverlay,
} from '../utils/signatureCanvasRenderer';
import {
  drawAlignmentScaleVariant,
  drawWorkshopWidgetVariant,
  hitTestAlignmentParticipantToken,
  hitTestAlignmentScaleScore,
  resolveAlignmentScoreFromX,
} from '../utils/workshopCanvasRenderer';
import { promoteBoardToAtlas, sendTopVotedToPlan } from '../utils/crossAppBridgeEngine';
import { useCanvasViewportCuller } from '../hooks/useCanvasViewportCuller';
import {
  WorkshopAiAssistAction,
  WorkshopAiPreviewProposal,
  WorkshopAiTargetLang,
  castPollVote,
  computeTableColumnWidths,
  createWorkshopTableElement,
  cycleTrackerItemStatus,
  exportTableDataToCsv,
  generateWorkshopAiAssistPreview,
  getMindMapDescendantIds,
  mergeTableCellRange,
  parseCsvToTableData,
  rebalanceMindMapTree,
  setTableCellStyle,
  sortTableDataByColumn,
  toggleMindMapCollapse,
} from '../utils/workshopProEngine';
import {
  BreakoutGroup,
  StopwatchLap,
  buildBreakoutGroupCanvasElements,
  canModifyElementLock,
  convertStickiesToTableElement,
  convertTableToStickyElements,
  createStopwatchLap,
  formatClockMMSS,
  isElementMaskedByCollapsedSection,
} from '../utils/workshopPhase1Engine';
import {
  RiceItemInput,
  addCardToKanbanColumn,
  addTimelineBar,
  applyPokerEstimateToElements,
  applyRiceScoreToElement,
  computeTableColumnSummaries,
  createRicePrioritizationTable,
  cycleTimelineBarStatus,
  getKanbanColumnsStatus,
  getVisibleTableRowIndices,
  hitTestTableColumnDivider,
  hitTestTimelineWidget,
  isKanbanColumnElement,
  parseSpreadsheetClipboardToTableData,
  resizeTableColumnWidths,
  setKanbanColumnWipLimit,
  shiftTimelineBar,
  snapDraggedCardsToKanbanColumns,
  toggleTimelineScale,
} from '../utils/workshopPhase2Engine';
import {
  COMMENT_REACTION_EMOJIS,
  buildBreakoutRoomBoards,
  collectBreakoutRoomElementsToMain,
  createBreakoutAnnouncement,
  extractWorkshopNotifications,
  formatHuddleTranscriptExport,
  toggleCommentThreadReaction,
} from '../utils/workshopPhase3Engine';
import { WorkshopRandomizerPopover } from './workshop/WorkshopRandomizerPopover';
const WorkshopEstimationModal = lazy(() => import('./workshop/WorkshopEstimationModal').then((m) => ({ default: m.WorkshopEstimationModal })));
const TalktrackModal = lazy(() => import('./workshop/TalktrackModal').then((m) => ({ default: m.TalktrackModal })));
import { WorkshopBreakoutOverlays } from './workshop/WorkshopBreakoutOverlays';
import { WorkshopCommentsDrawer } from './workshop/WorkshopCommentsDrawer';
import { WorkshopAiAssistModal } from './workshop/WorkshopAiAssistModal';
import { CanvasLayersPanel } from './editor/CanvasLayersPanel';
import { CanvasContextMenu } from './editor/CanvasContextMenu';
import { SceneHistoryDrawer } from './editor/SceneHistoryDrawer';
import { CanvasShareReviewModal } from './editor/CanvasShareReviewModal';
import { TableCsvModal } from './editor/TableCsvModal';
import type { RaisedHandPeer, RemoteRtcSignal, RemoteTimerState } from '../services/collabClient';
import {
  InlineFormatKind,
  RichBlockKind,
  RichTextRun,
  computeCaretOffsetFromPoint,
  computeRichTextContentSize,
  computeStickySmartFontSize,
  getBlockHeadingScale,
  getEffectiveFontSize,
  getShapeSafeTextBox,
  isDefaultPlaceholderText,
  resolveFontStack,
  toggleBlockPrefixForSelection,
  toggleHeadingPrefixInText,
  toggleInlineMarkerInText,
} from '../utils/richTextEngine';
import {
  drawRichTextElementOnCanvas,
  hitTestRichTextCheckboxOnCanvas,
  hitTestRichTextLinkOnCanvas,
  resolveDefaultTextAlign,
  resolveDefaultVerticalAlign,
} from '../utils/canvasRichTextRenderer';
import {
  DEFAULT_VOTING_SESSION,
  DOT_VOTE_COLORS,
  MODE_AESTHETIC_PRESETS,
  SKETCH_CURATED_PALETTES,
  SKETCH_WIREFRAME_CATALOG,
  WORKSHOP_REACTION_STAMPS,
  WORKSHOP_STICKY_PALETTE,
  WorkshopClusterCriterion,
  WorkshopSectionColorSpec,
  WorkshopStickyColorSpec,
  adaptElementsToDarkTheme,
  addReactionStampToElement,
  applyDotVoteToElement,
  buildVotingLeaderboard,
  createArchitectureLegendElement,
  createCalloutPinElement,
  createChecklistCardElement,
  createDividerLineElement,
  createHandDrawnBracketElement,
  createIndexCardElement,
  createPrioritizationMatrix2x2,
  createSiblingStickyElement,
  createSmartStickyElement,
  createSpeechBubbleElement,
  createStoryboardFrameElement,
  createThoughtCloudElement,
  createWireframeKitElement,
  cycleChecklistPriority,
  cycleStickyColor,
  findHostForAttachedPill,
  getHiddenSectionChildIds,
  rankWorkshopElementsByVotes,
  resolveSketchPaletteForTheme,
  sortOrClusterStickiesIntoSections,
  summarizeWorkshopStickiesLocally,
  syncAttachedPills,
  toggleChecklistCardItem,
  wrapSelectionInSection,
} from '../utils/workspaceModeEngine';
import {
  BASIC_FLOWCHART_SHAPES,
  C4_CLOUD_CATALOG,
  CONNECTOR_CATALOG_ITEMS,
  ScratchpadItem,
  createArchitectureCardElement,
  createBasicLibraryElement,
  createConnectorPresetElement,
  loadScratchpadItems,
  saveScratchpadItems,
} from '../utils/studioPalette';
import { PWAInstallButton } from './PWAInstallControl';
import { CanvasSlashMenu } from './CanvasSlashMenu';
import {
  CanvasDirectOverlays,
  RadialMenuState,
  MicroNudgeState,
} from './CanvasDirectOverlays';
import {
  StudioFlowControls,
  BoardPolishPrefs,
  DEFAULT_BOARD_POLISH_PREFS,
} from './StudioFlowControls';
import {
  SpawnDirection,
  computeDirectionalSpawn,
  applyUniformSpacing,
  computeOffCanvasCompass,
  untangleConnectedGraph,
  harmonizeBoardElements,
  swapTwoElements,
  findDragSwapCandidate,
  buildDragSwapPreview,
  commitDragSwap,
  classifyClipboardText,
  ClassifiedClipboard,
  buildElementsFromSmartPaste,
  SmartPasteMode,
  encodeBoardToUrlHash,
} from '../utils/canvasFlowEngine';
import {
  looksLikeFlowSyntax,
  parseTypeToFlowSyntax,
  parseSlashCommand,
  buildSlashCommandElements,
  SlashCommandId,
  findArrowSplitCandidate,
  spliceElementIntoArrow,
  SelectionFilterKind,
  filterSelectionByCategory,
  SPRING_LOAD_TOOL_KEYS,
  evaluateHoldKeyRelease,
  parseImportedFileToElements,
} from '../utils/usabilityEngine';
import {
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  cleanDanglingBindings,
  cloneElementsWithRemappedBindings,
  computeNonOverlappingInsertOrigin,
  expandSelectionWithFrameChildren,
  instantiateCanvasTemplate,
} from '../utils/canvasTemplates';
import {
  MagneticPort,
  STENCIL_SHAPE_CATALOG,
  findNearestMagneticPort,
  getElementPorts,
  computeConnectorGeometry,
  reconcileNewArrowBinding,
  controlPointFromCurveMidpoint,
  computePointOnConnector,
  projectPointToConnectorT,
  getSpecializedShapeSVGPath,
  sliceFreedrawElementByEraser,
  spawnMindmapBranch,
  createTableElement,
  hitTestTableCell,
  getTableCellRect,
  mutateTableData,
  flipElements,
  computeDistanceRedlines,
  replaceTextInElements,
  stepInertialVelocity,
  interpolateViewport,
  createHistoryCheckpoint,
  selectSimilarElements,
  matchSelectedElementSizes,
  applyUniformGapSpacing,
} from '../utils/canvasProEngine';
import {
  exportElementsToDrawioXml,
  exportElementsToMermaid,
} from '../utils/interopExportEngine';
import {
  EnhancedRecognizedShape,
  beautifySketchSelection,
  computeChiselInkOutline,
  recognizeHandDrawnShapeEnhanced,
  stabilizeStrokePoints,
} from '../utils/traceEngine';
import {
  WORKSHOP_PLAYBOOK_PHASES,
  FacilitationPhasePreset,
  exportVotingResultsToCsv,
  exportWorkshopFacilitationMarkdown,
} from '../utils/workshopFacilitationEngine';
import { computeNextTableCellLocation, TableNavDirection } from '../utils/tableKeyboardEngine';
import { offsetElementsToPreventStacking } from '../utils/widgetPlacementEngine';
import { canvasAudio } from '../utils/canvasAudioEngine';
import {
  CursorChatBubble,
  canUserUnlockElement,
  classifyStickyIn2x2Quadrant,
  compute2x2QuadrantCounts,
  createCursorChatBubble,
  isElementInBoxCenterOrOverlap,
  isStickyElement,
  isStickyHiddenByPrivateBrainstorm,
  pruneExpiredCursorChats,
} from '../utils/huddleEngine';
import {
  shouldTriggerHighFive,
  generateHighFiveBurst,
  formatCursorChatBubble,
} from '../utils/highFiveEngine';
import {
  getElbowSegmentHandles,
  hitTestElbowSegmentHandle,
  findPolylineCrossings,
  buildJumpArcPolylineSVGPath,
} from '../utils/connectorRoutingEngine';
import {
  morphElementShape,
  isPolygonClosure,
  closePolygonPoints,
  isElementInLassoPolygon,
} from '../utils/shapeMorphingEngine';
import {
  loadRecentColors,
  recordRecentColor,
  loadSceneCheckpointsFromVault,
  saveSceneCheckpointsToVault,
  pruneCheckpoints,
  sanitizeSceneElements,
} from '../utils/offlineVault';
import {
  openLocalDiagramFile,
  saveSceneToLinkedFile,
  saveSceneAsNewLocalFile,
  FileSystemFileHandleLike,
} from '../utils/localFileSync';
import {
  createSpringViewportState,
  setSpringViewportTarget,
  setSpringZoomAroundPoint,
  snapSpringViewportImmediate,
  stepSpringViewport,
  SpringViewportState,
} from '../utils/springViewport';
import { computeSceneDiff, SceneDiffResult } from '../utils/sceneDiff';
import {
  looksLikeSQLDDL,
  parseSQLDDLToElements,
  looksLikeStructuredJSON,
  parseJSONToDiagramElements,
} from '../utils/structuredParsers';
import {
  nudgeElements,
  constrainDragAxis,
  snapLineEndpointAngle,
  computeFitBoundsViewport,
  cycleNextElementId,
} from '../utils/shortcuts';
import {
  MIN_CANVAS_ZOOM,
  MAX_CANVAS_ZOOM,
  ZOOM_PRESET_LEVELS,
  clampCanvasZoom,
  computeZoomAroundPoint,
  computeAdaptiveGridStep,
  clampPopoverPosition,
} from '../utils/viewportZoom';
import {
  BoardLookId,
  STORAGE_KEY_QUICK_TIPS_DISMISSED,
  WorkspacePersonalizationPrefs,
  applyAutoBeautifyBoard,
  applyBoardLookToScene,
  applyWorkspacePersonalizationToDOM,
  computeTwoFingerPinchViewport,
  getNextKeyboardFocusElementId,
  loadWorkspacePersonalization,
  shouldUseReducedMotion,
} from '../utils/personalizationEngine';
import { RoughDrawableCache, buildRoughDrawableKey } from '../utils/roughDrawableCache';
import { computeCanvasHdDpr } from '../utils/workspaceStoreLogic';
import { MobileStudioChrome } from './MobileStudioChrome';
import { VelumNibSwatch } from './ui/VelumPrimitives';
import {
  VelumBrandMark,
  VelumPencilLoader,
  createUiversePencilSvgDataUrl,
  IconSelect,
  IconHand,
  IconRect,
  IconDiamond,
  IconEllipse,
  IconArrow,
  IconLine,
  IconPen,
  IconText,
  IconSticky,
  IconFrame,
  IconImage,
  IconComment,
  IconLaser,
  IconEraser,
  IconSpark,
  IconPlay,
  IconDownload,
  IconUpload,
  IconUndo,
  IconRedo,
  IconZoomIn,
  IconZoomOut,
  IconGridPattern,
  IconSun,
  IconMoon,
  IconShare,
  IconFolder,
  IconPlus,
  IconTrash,
  IconCopy,
  IconCheck,
  IconClose,
  IconChevronLeft,
  IconChevronRight,
  IconBookmarkPlus,
  IconSearch,
  IconLock,
  IconUnlock,
  IconMenu,
  IconHistory,
  IconRotateCcw,
  IconEye,
  IconMaximize,
  IconCode,
  IconLayers,
  IconAlignLeft,
  IconAlignCenterH,
  IconAlignRight,
  IconAlignTop,
  IconAlignMiddleV,
  IconAlignBottom,
  IconDistributeH,
  IconTidyGrid,
  IconGroup,
  IconCloud,
  IconUsers,
  IconHelp,
  IconHighlighter,
  IconEyedropper,
  IconFlipHorizontal,
  IconFlipVertical,
  IconFlowGraph,
  IconLibrary,
  IconSidebarRight,
  IconChevronDown,
  IconMoreHorizontal,
} from './icons/VelumIcons';

interface WhiteboardEditorProps {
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

const STROKE_COLORS = [
  '#121417',
  '#1b43c6',
  '#0c7792',
  '#0e7750',
  '#b86a12',
  '#d63b22',
  '#6b21a8',
  '#9a3412',
  '#0f766e',
  '#4338ca',
  '#be123c',
  '#374151',
];
const BG_COLORS = ['transparent', '#e3eaff', '#d8f1e6', '#fbeed7', '#eceae2', '#fde5e1'];
const CANVAS_BG_SWATCHES = ['#fbf9f5', '#ffffff', '#f3f1ea', '#eef2fb', '#faf5ec'];
const GRID_CYCLE: CanvasGridStyle[] = ['grid', 'blueprint', 'dots', 'isometric', 'none'];

type InteractionMode =
  | { type: 'idle' }
  | { type: 'panning'; startScreen: Point; startScroll: Point }
  | { type: 'drawing'; elementId: string; startWorld: Point }
  | {
      type: 'dragging';
      startWorld: Point;
      startScreen: Point;
      initialPositions: Map<string, { x: number; y: number; points?: Point[] }>;
    }
  | {
      type: 'resizing';
      handle: Exclude<ResizeHandle, 'rotate'>;
      startWorld: Point;
      initialBounds: BoundsRect;
      initialElements: Map<string, ExcalidrawElement>;
    }
  | {
      type: 'dragging-endpoint';
      elementId: string;
      endpoint: ConnectorEndpointHandle;
      startWorld: Point;
      initialElement: ExcalidrawElement;
    }
  | {
      type: 'rotating';
      center: Point;
      initialAngles: Map<string, number>;
      startAngle: number;
    }
  | { type: 'marquee'; startWorld: Point; currentWorld: Point }
  | { type: 'lasso'; points: Point[] }
  | { type: 'laser' }
  | { type: 'bending'; elementId: string }
  | { type: 'dragging-label'; elementId: string }
  | { type: 'dragging-callout-pin'; elementId: string }
  | { type: 'erasing-stroke' }
  | { type: 'drawing-multipoint'; elementId: string; confirmedCount: number }
  | {
      type: 'resizing-table-col';
      elementId: string;
      dividerIdx: number;
      startX: number;
      initialTableData: NonNullable<ExcalidrawElement['tableData']>;
    }
  | {
      type: 'cropping-image';
      elementId: string;
      handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
      startWorld: Point;
      initialCrop: { left: number; top: number; right: number; bottom: number };
      elementBounds: BoundsRect;
    }
  | {
      type: 'dragging-alignment-token';
      elementId: string;
      voterKey: string;
      initialScore?: number;
      lastScore: number;
      hasDragged: boolean;
    }
  | {
      type: 'dragging-bezier-node';
      elementId: string;
      nodeId: string;
    };

interface ContextMenuState {
  x: number;
  y: number;
  worldPoint: Point;
}

export function WhiteboardEditor({
  scene: propScene,
  onUpdateScene: onUpdateSceneProp,
  onBackToWorkspace,
  onBackToMarketing,
  onSaveSelectionToLibrary,
  onPublishShareLink,
  onCreateCloudSnapshot,
  onSaveCloudComment,
  onDeleteCloudComment,
  currentUserName = 'Guest Creator',
  cloudSyncStatus = 'guest',
  initialAIMode = 'default',
  appTheme,
  onSetAppTheme,
  onOpenStyleStudio,
  customLibraries = [],
  onImportLibraries,
  vaultSizeLabel = 'Local Vault',
  onDownloadFullVaultBackup,
  onImportFullVaultBackup,
  initialFocusElementId = null,
  allScenes = [],
  onSwitchScene,
  localSaveStatus = 'saved',
  folderContext = '',
  folderName,
  onOpenNewCanvasModal,
  onOpenTemplateStudio,
  onOpenGeneratedScene,
  initialArchLayoutMode,
  workspaceFolders,
  workspaceProjects,
  activeStyle,
  contextRefs,
  onOpenAiSettings,
  workspaceId,
}: WhiteboardEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canvasContainerEl, setCanvasContainerEl] = useState<HTMLDivElement | null>(null);
  const handleContainerRef = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setCanvasContainerEl(el);
  }, []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const collabRef = useRef<CollabRoomClient | null>(null);
  const isRemoteSyncRef = useRef(false);

  // Ephemeral 60Hz interaction buffer so drag/pan/zoom/typing never blocks parent state or localStorage
  const [liveSceneOverride, setLiveSceneOverride] = useState<{
    sceneId: string;
    elements?: ExcalidrawElement[];
    appState?: SceneDocument['appState'];
  } | null>(null);
  const liveSceneOverrideRef = useRef(liveSceneOverride);
  liveSceneOverrideRef.current = liveSceneOverride;
  const wheelFlushTimerRef = useRef<number | null>(null);
  const lastCopyTokenRef = useRef<string>('');
  const externalFocusDirtyRef = useRef<boolean>(false);

  const scene: SceneDocument = useMemo(() => {
    if (!liveSceneOverride || liveSceneOverride.sceneId !== propScene.id) {
      return propScene;
    }
    return {
      ...propScene,
      elements: liveSceneOverride.elements ?? propScene.elements,
      appState: liveSceneOverride.appState ?? propScene.appState,
    };
  }, [propScene, liveSceneOverride]);

  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const onUpdateScenePropRef = useRef(onUpdateSceneProp);
  onUpdateScenePropRef.current = onUpdateSceneProp;

  const commitSceneUpdate = useCallback((updated: SceneDocument) => {
    if (wheelFlushTimerRef.current) {
      window.clearTimeout(wheelFlushTimerRef.current);
      wheelFlushTimerRef.current = null;
    }
    liveSceneOverrideRef.current = null;
    setLiveSceneOverride(null);
    sceneRef.current = updated;
    onUpdateScenePropRef.current(updated);
  }, []);

  const onUpdateScene = commitSceneUpdate;
  const onUpdateSceneRef = useRef(commitSceneUpdate);
  onUpdateSceneRef.current = commitSceneUpdate;

  const applyLiveScenePatch = useCallback(
    (patch: { elements?: ExcalidrawElement[]; appState?: SceneDocument['appState'] }) => {
      const base = sceneRef.current;
      const nextScene: SceneDocument = {
        ...base,
        elements: patch.elements ?? base.elements,
        appState: patch.appState ?? base.appState,
      };
      sceneRef.current = nextScene;
      setLiveSceneOverride((prev) => {
        const sameScene = prev && prev.sceneId === base.id;
        const nextOverride = {
          sceneId: base.id,
          elements: patch.elements ?? (sameScene ? prev.elements : undefined),
          appState: patch.appState ?? (sameScene ? prev.appState : undefined),
        };
        liveSceneOverrideRef.current = nextOverride;
        return nextOverride;
      });
    },
    []
  );

  const flushLiveSceneToParent = useCallback(() => {
    if (wheelFlushTimerRef.current) {
      window.clearTimeout(wheelFlushTimerRef.current);
      wheelFlushTimerRef.current = null;
    }
    const live = liveSceneOverrideRef.current;
    if (!live) return;
    const current = sceneRef.current;
    liveSceneOverrideRef.current = null;
    setLiveSceneOverride(null);
    if (live.sceneId !== current.id) return;
    onUpdateScenePropRef.current({
      ...current,
      elements: live.elements ?? current.elements,
      appState: live.appState ?? current.appState,
    });
  }, []);

  useEffect(() => {
    return () => {
      flushLiveSceneToParent();
    };
  }, [flushLiveSceneToParent]);

  const preTransformElementsRef = useRef<ExcalidrawElement[] | null>(null);
  const didTransformMoveRef = useRef(false);
  const dragActivatedRef = useRef(false);
  const editingJustStartedRef = useRef(false);
  const committingTextRef = useRef(false);
  const didAutoFitCompactRef = useRef(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const [tool, setTool] = useState<ElementType>('selection');
  const toolRef = useRef<ElementType>('selection');
  toolRef.current = tool;
  const [toolLocked, setToolLocked] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hoveredHandle, setHoveredHandle] = useState<ResizeHandle | ConnectorEndpointHandle | null>(null);
  const [hoveredBindTargetId, setHoveredBindTargetId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [equalGapOverlay, setEqualGapOverlay] = useState<{
    indicators: EqualGapIndicator[];
    midlineSnapX: number | null;
    midlineSnapY: number | null;
    midlineFrameBounds: BoundsRect | null;
  }>({
    indicators: [],
    midlineSnapX: null,
    midlineSnapY: null,
    midlineFrameBounds: null,
  });
  const [interaction, setInteraction] = useState<InteractionMode>({ type: 'idle' });
  const [draftElement, setDraftElement] = useState<ExcalidrawElement | null>(null);
  const draftElementRef = useRef<ExcalidrawElement | null>(null);
  draftElementRef.current = draftElement;
  const freedrawDwellTimerRef = useRef<number | null>(null);
  const freedrawDwellSnappedRef = useRef<boolean>(false);
  const restoredViewportSceneIdRef = useRef<string | null>(null);
  const [rotationReadout, setRotationReadout] = useState<number | null>(null);

  // Active style parameters (Velum Studio palette defaults)
  const [strokeColor, setStrokeColor] = useState('#14171a');
  const [backgroundColor, setBackgroundColor] = useState('#dbe7ff');
  const [fillStyle, setFillStyle] = useState<FillStyle>('gradient');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [strokeStyle, setStrokeStyle] = useState<StrokeStyle>('solid');
  const [roughness, setRoughness] = useState<RoughnessLevel>(1);
  const [roundness, setRoundness] = useState(true);
  const [fontFamily, setFontFamily] = useState<FontFamilyId>(2);
  const [fontSize, setFontSize] = useState(16);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center');
  const [arrowRouting, setArrowRouting] = useState<ArrowRouting>('straight');
  const [startArrowhead, setStartArrowhead] = useState<ArrowheadType>(null);
  const [endArrowhead, setEndArrowhead] = useState<ArrowheadType>('arrow');
  const [opacity, setOpacity] = useState(100);
  const [bowing, setBowing] = useState(scene.appState.roughBowing || 1);

  // Clipboard & copied style buffer
  const [clipboardElements, setClipboardElements] = useState<ExcalidrawElement[]>([]);
  const [copiedStyle, setCopiedStyle] = useState<Partial<ExcalidrawElement> | null>(null);

  // History stack (coalesced, depth 80) + Persistent Visual Undo/Redo Timeline checkpoints & Milestones
  const [historyState, setHistoryState] = useState<HistoryState<ExcalidrawElement[]>>(() =>
    createHistoryState<ExcalidrawElement[]>(80)
  );
  const recordUndoSnapshot = useCallback(
    (snapshot: ExcalidrawElement[], label = 'Canvas Edit', coalesceKey?: string) => {
      setHistoryState((prev) =>
        pushHistorySnapshot(prev, snapshot, label, { coalesceKey, coalesceWindowMs: 450 })
      );
    },
    []
  );
  const [historyCheckpoints, setHistoryCheckpoints] = useState<HistoryCheckpoint[]>(() => [
    createHistoryCheckpoint('Initial Board', scene.elements),
  ]);
  const [activeHistoryIndex, setActiveHistoryIndex] = useState(0);
  const historyHydratedSceneRef = useRef<string | null>(null);

  // Local file handle link (File System Access API) + Ghost Preview + Visual Diff
  const [linkedFile, setLinkedFile] = useState<{
    handle: FileSystemFileHandleLike | null;
    fileName: string;
    lastModified: number;
  } | null>(null);
  const [ghostPreview, setGhostPreview] = useState<{
    elements: ExcalidrawElement[];
    summary: string;
  } | null>(null);
  const [diffCheckpointId, setDiffCheckpointId] = useState<string | null>(null);

  // Critically damped spring-physics viewport navigation refs
  const springViewportRef = useRef<SpringViewportState>(
    createSpringViewportState({
      zoom: scene.appState.zoom,
      scrollX: scene.appState.scrollX,
      scrollY: scene.appState.scrollY,
    })
  );
  const springRafRef = useRef<number | null>(null);
  const springLastTimeRef = useRef<number>(0);

  // Offline Pro Studio states (Color Studio, Stencils, Find/Replace, Rulers, Smart Ink, Tables)
  const [recentColors, setRecentColors] = useState<string[]>(() => loadRecentColors());
  const [colorStudioMode, setColorStudioMode] = useState<'stroke' | 'fill' | null>(null);
  const [showStencilDrawer, setShowStencilDrawer] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [showRulers, setShowRulers] = useState<boolean>(Boolean(scene.appState.showRulers));
  const [eraserMode, setEraserMode] = useState<'object' | 'stroke'>(scene.appState.eraserMode || 'stroke');
  const [smartShapeAssist, setSmartShapeAssist] = useState<boolean>(Boolean(scene.appState.smartShapeAssist));
  const [eraserTrail, setEraserTrail] = useState<Point[]>([]);
  const [eraserHoverPt, setEraserHoverPt] = useState<Point | null>(null);
  const [pendingEraseIds, setPendingEraseIds] = useState<string[]>([]);
  const pendingEraseIdsRef = useRef<Set<string>>(new Set());
  const eraserPointsRef = useRef<Point[]>([]);
  const sketchModeInitSceneRef = useRef<string | null>(null);
  const justFinishedMultipointAtRef = useRef<number>(0);
  const [sketchFillSoftWash, setSketchFillSoftWash] = useState<boolean>(false);
  const [sketchWashiPattern, setSketchWashiPattern] = useState<'diagonal' | 'grid' | 'botanical'>('diagonal');
  const [croppingImageId, setCroppingImageId] = useState<string | null>(null);
  const [eyedropperLoupe, setEyedropperLoupe] = useState<{
    screenX: number;
    screenY: number;
    hex: string;
  } | null>(null);
  const flowAnimPhaseRef = useRef(0);
  const recentStampPopRef = useRef<Map<string, number>>(new Map());
  const renderStudioCanvasRef = useRef<() => void>(() => {});
  const [hoveredPort, setHoveredPort] = useState<MagneticPort | null>(null);
  const [altPressed, setAltPressed] = useState(false);
  const [altHoveredElementId, setAltHoveredElementId] = useState<string | null>(null);
  const [recognizedShape, setRecognizedShape] = useState<{
    sourceId: string;
    result: EnhancedRecognizedShape;
  } | null>(null);
  const [editingTableCell, setEditingTableCell] = useState<{
    elementId: string;
    row: number;
    col: number;
    rect: { x: number; y: number; width: number; height: number };
    value: string;
  } | null>(null);
  const [editingErdTableId, setEditingErdTableId] = useState<string | null>(null);
  const panVelocityRef = useRef<{ vx: number; vy: number; lastX: number; lastY: number; lastT: number }>({
    vx: 0,
    vy: 0,
    lastX: 0,
    lastY: 0,
    lastT: 0,
  });
  const inertiaRafRef = useRef<number | null>(null);
  const presentAnimRafRef = useRef<number | null>(null);

  // Inline text editing
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingTextSlot, setEditingTextSlot] = useState<EditableTextSlot>('main');
  const [linkPromptSignal, setLinkPromptSignal] = useState(0);
  const [activeLinkPreview, setActiveLinkPreview] = useState<{
    url: string;
    label: string;
    screenX: number;
    screenY: number;
  } | null>(null);
  const preEditSnapshotRef = useRef<{
    elementId: string;
    elements: ExcalidrawElement[];
    isNewEmptyText: boolean;
  } | null>(null);
  const selectionSnapshotRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });

  // Context menu
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  // Floating drawers & modals
  const [showMainMenu, setShowMainMenu] = useState(false);
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [showAIDrawer, setShowAIDrawer] = useState(
    initialAIMode === 'ai-diagram' || initialAIMode === 'wireframe-code' || initialAIMode === 'mermaid'
  );
  const [aiTab, setAiTab] = useState<AIStudioTabId>(
    initialAIMode === 'wireframe-code'
      ? 'wireframe'
      : initialAIMode === 'ai-diagram'
      ? 'diagram'
      : 'mermaid'
  );
  const [aiSubMode, setAiSubMode] = useState<ScopedAISubMode>('generate');
  const [auditFindings, setAuditFindings] = useState<AuditFinding[]>([]);
  const [activeAuditFindingId, setActiveAuditFindingId] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const [activeShapeKind, setActiveShapeKind] = useState<'rectangle' | 'ellipse' | 'diamond' | 'cylinder'>('rectangle');
  const [hoveredElementId, setHoveredElementId] = useState<string | null>(null);
  const [mobileInspectorCollapsed, setMobileInspectorCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640
  );
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [shareAccess, setShareAccess] = useState<'view' | 'edit'>(
    scene.shareMode === 'edit' ? 'edit' : 'view'
  );
  const [shareUrl, setShareUrl] = useState<string>('');
  const [shareBusy, setShareBusy] = useState(false);

  // Studio Sidebars & Scratchpad
  const [showInspectorDrawer, setShowInspectorDrawer] = useState(false);
  const [scratchpadItems, setScratchpadItems] = useState<ScratchpadItem[]>(() =>
    loadScratchpadItems()
  );

  // Presentation mode
  const [isPresenting, setIsPresenting] = useState(initialAIMode === 'present');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [spotlightEnabled, setSpotlightEnabled] = useState(false);
  const [showSlideOverview, setShowSlideOverview] = useState(false);
  const [showSpeakerNotes, setShowSpeakerNotes] = useState(false);

  // Layer 2: Sketch Web Embed & Trace Reference Modal state
  const [showWebEmbedModal, setShowWebEmbedModal] = useState(false);
  const [showTraceRefModal, setShowTraceRefModal] = useState(false);
  const [editingEmbedElement, setEditingEmbedElement] = useState<ExcalidrawElement | null>(null);
  const [showIssueSyncModal, setShowIssueSyncModal] = useState<boolean>(false);
  const [showPresentationRemoteModal, setShowPresentationRemoteModal] = useState<boolean>(false);
  const [compiledWireframeCode, setCompiledWireframeCode] = useState<CompiledReactComponent | null>(null);
  const [wireframeExportElements, setWireframeExportElements] = useState<ExcalidrawElement[]>([]);

  // Comments
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [newCommentReply, setNewCommentReply] = useState('');

  // Laser trail
  const [laserTrail, setLaserTrail] = useState<Point[]>([]);

  // Real-time WebSocket peers
  const [remotePeers, setRemotePeers] = useState<RemoteCollaborator[]>([]);
  const [wsConnected, setWsConnected] = useState(false);

  // Focus & Workshop Countdown Timer + Stopwatch + Spatial Radar Minimap + Table/List Generator
  const [workshopTimerPresetMin, setWorkshopTimerPresetMin] = useState(5);
  const [timerSeconds, setTimerSeconds] = useState(5 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [workshopClockMode, setWorkshopClockMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchLaps, setStopwatchLaps] = useState<StopwatchLap[]>([]);
  const [facilitatorMode, setFacilitatorMode] = useState<boolean>(true);
  const [showTimerPopover, setShowTimerPopover] = useState(false);
  const [showFacilitateMenu, setShowFacilitateMenu] = useState(false);
  const [showMinimap, setShowMinimap] = useState<boolean>(false);
  const [showThemeGridPopover, setShowThemeGridPopover] = useState<boolean>(false);
  const [showCommentsDrawer, setShowCommentsDrawer] = useState<boolean>(false);
  const [commentsFilter, setCommentsFilter] = useState<'all' | 'open' | 'resolved' | 'inbox'>('all');
  const [drawerReplyDrafts, setDrawerReplyDrafts] = useState<Record<string, string>>({});
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [customerReviewMode, setCustomerReviewMode] = useState<boolean>(false);
  const [rightSplitWidth, setRightSplitWidth] = useState<number>(420);
  // Dedicated 3-Shell Layout State (Sketch 3-col, Workshop open board, Architect split workbench)
  const [sketchLeftOpen, setSketchLeftOpen] = useState<boolean>(true);
  const [sketchRightOpen, setSketchRightOpen] = useState<boolean>(false);
  const [archLeftOpen, setArchLeftOpen] = useState<boolean>(false);
  const [archRightOpen, setArchRightOpen] = useState<boolean>(false);
  const [archRightTab, setArchRightTab] = useState<ArchitectRightTab>('dsl');
  const [selectionAiLoading, setSelectionAiLoading] = useState<SelectionAiActionKind | null>(null);
  const [architectView, setArchitectView] = useState<ArchitectWorkspaceView>('maps');
  const [archMapExplorerOpen, setArchMapExplorerOpen] = useState(false);
  const [archLayoutMode, setArchLayoutMode] = useState<ArchitectLayoutMode>(
    initialArchLayoutMode || 'canvas'
  );
  useEffect(() => {
    if (initialArchLayoutMode) {
      setArchLayoutMode(initialArchLayoutMode);
    }
  }, [initialArchLayoutMode, scene.id]);
  const [showArchMoreMenu, setShowArchMoreMenu] = useState<boolean>(false);
  const [archMapPresentMode, setArchMapPresentMode] = useState<boolean>(false);
  const [showArchFilters, setShowArchFilters] = useState<boolean>(false);
  const [archMapFilters, setArchMapFilters] = useState<ArchitectMapFilterState>(EMPTY_MAP_FILTERS);
  const [showArchFlowPlayer, setShowArchFlowPlayer] = useState<boolean>(false);
  const [activeFlowId, setActiveFlowId] = useState<string | null>(null);
  const [activeFlowStepIndex, setActiveFlowStepIndex] = useState<number>(0);
  const [isFlowAutoPlaying, setIsFlowAutoPlaying] = useState<boolean>(false);
  const [showArchVerifyDrawer, setShowArchVerifyDrawer] = useState<boolean>(false);
  const [showArchAdrDrawer, setShowArchAdrDrawer] = useState<boolean>(false);
  const [archBlastRadiusFocusId, setArchBlastRadiusFocusId] = useState<string | null>(null);
  const [driftHighlightIds, setDriftHighlightIds] = useState<string[]>([]);
  const [archInspectedRecordId, setArchInspectedRecordId] = useState<string | null>(null);
  const [archDrillTrail, setArchDrillTrail] = useState<string[]>([]);
  const [archC4DrillStack, setArchC4DrillStack] = useState<
    Array<{ id: string; name: string; prevLevel: 'L1' | 'L2' | 'L3' }>
  >([]);
  const [hoveredErdCell, setHoveredErdCell] = useState<{ tableId: string; columnName: string } | null>(null);
  const bootFitMetaRef = useRef<{ sceneId: string; cw: number; ch: number; at: number } | null>(null);
  const [workshopStickyFlyoutTick, setWorkshopStickyFlyoutTick] = useState<number>(0);
  const [workshopBulkStickyTick, setWorkshopBulkStickyTick] = useState<number>(0);
  const [workshopStickersFlyoutTick, setWorkshopStickersFlyoutTick] = useState<number>(0);
  const [workshopHeaderPopover, setWorkshopHeaderPopover] = useState<'timer' | 'voting' | 'playbook' | 'randomizer' | 'room-compact' | null>(null);
  const [activePlaybookPhaseId, setActivePlaybookPhaseId] = useState<string | null>(null);
  const [showVotingResultsModal, setShowVotingResultsModal] = useState<boolean>(false);
  const [timerChimeEnabled, setTimerChimeEnabled] = useState<boolean>(true);
  const [emoteBursts, setEmoteBursts] = useState<
    Array<{ id: string; emoji: string; leftPct: number; driftPx: number }>
  >([]);
  const [cursorChatOpen, setCursorChatOpen] = useState<boolean>(false);
  const [cursorChatText, setCursorChatText] = useState<string>('');
  const [cursorChatPos, setCursorChatPos] = useState<{ x: number; y: number }>({ x: 360, y: 240 });
  const [localCursorChatBubbles, setLocalCursorChatBubbles] = useState<CursorChatBubble[]>([]);
  const [cursorChatNow, setCursorChatNow] = useState<number>(() => Date.now());
  const cursorChatSlashOpenAtRef = useRef<number>(0);
  const [confettiBursts, setConfettiBursts] = useState<
    Array<{ id: string; leftPct: number; delayMs: number; color: string; dx: number; rot: number }>
  >([]);
  const [lofiActive, setLofiActive] = useState<boolean>(false);
  const [focusSoundMode, setFocusSoundMode] = useState<'off' | 'lofi' | 'rain' | 'chimes'>('off');
  const [focusSoundVolume, setFocusSoundVolume] = useState<number>(0.7);
  const [remoteCursorChats, setRemoteCursorChats] = useState<Record<string, { text: string; expiresAt: number }>>({});
  const highFiveHistoryRef = useRef<Record<string, number>>({});
  const [creativeProMode, setCreativeProMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('calque_creative_pro_mode') === '1';
    } catch {
      return false;
    }
  });
  const [unifiedGraph, setUnifiedGraph] = useState<UnifiedGraphState>(() => loadUnifiedGraphState());
  const [showBrandGraphDrawer, setShowBrandGraphDrawer] = useState(false);
  const [showCoDirectorModal, setShowCoDirectorModal] = useState(false);
  const [showMotionTimeline, setShowMotionTimeline] = useState(false);
  const [showMagicResizeModal, setShowMagicResizeModal] = useState(false);
  const [showCreativeStudioMenu, setShowCreativeStudioMenu] = useState(false);
  const [motionPlaying, setMotionPlaying] = useState(false);
  const [motionPlayheadMs, setMotionPlayheadMs] = useState(0);
  const [editingBezierId, setEditingBezierId] = useState<string | null>(null);
  const aiUndoSnapshotRef = useRef<ExcalidrawElement[] | null>(null);
  const [canUndoAi, setCanUndoAi] = useState(false);

  const updateUnifiedGraph = useCallback(
    (updater: (prev: UnifiedGraphState) => UnifiedGraphState) => {
      setUnifiedGraph((prev) => {
        const next = updater(prev);
        saveUnifiedGraphState(next);
        return next;
      });
    },
    []
  );

  const activeBrandKit = useMemo(
    () =>
      unifiedGraph.brandKits.find((k) => k.id === unifiedGraph.activeBrandKitId) ||
      unifiedGraph.brandKits[0],
    [unifiedGraph.brandKits, unifiedGraph.activeBrandKitId]
  );

  const liveGraphVariables = useMemo(
    () =>
      computeWorkspaceLiveVariables(
        allScenes && allScenes.length > 0 ? allScenes : [propScene],
        activeBrandKit,
        unifiedGraph.customVariables
      ),
    [allScenes, propScene, activeBrandKit, unifiedGraph.customVariables]
  );

  useEffect(() => {
    try {
      localStorage.setItem('calque_creative_pro_mode', creativeProMode ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }, [creativeProMode]);

  useEffect(() => {
    if (!motionPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      setMotionPlayheadMs((prev) => (prev + dt) % 5000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [motionPlaying]);

  useEffect(() => {
    if (localCursorChatBubbles.length === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setCursorChatNow(now);
      setLocalCursorChatBubbles((prev) => {
        const next = pruneExpiredCursorChats(prev, now);
        return next.length === prev.length ? prev : next;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [localCursorChatBubbles.length]);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => {
      setStopwatchSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  useEffect(() => {
    return () => {
      canvasAudio.stopLoFi();
    };
  }, []);
  const [workshopSummaryCard, setWorkshopSummaryCard] = useState<{
    title: string;
    stickyCount: number;
    topThemes: Array<{ label: string; count: number }>;
    topVoted: string[];
    actionSuggestions: string[];
    summaryText: string;
  } | null>(null);
  const [spotlightPeerId, setSpotlightPeerId] = useState<string | null>(null);
  const [spotlightFollowerCount, setSpotlightFollowerCount] = useState<number>(0);
  const [spotlightLeaderName, setSpotlightLeaderName] = useState<string>('');
  const [followSpotlight, setFollowSpotlight] = useState<boolean>(true);
  const [raisedHands, setRaisedHands] = useState<RaisedHandPeer[]>([]);
  const [showAudioHuddlePopover, setShowAudioHuddlePopover] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [localMediaActive, setLocalMediaActive] = useState<boolean>(false);
  const [screenSharing, setScreenSharing] = useState<boolean>(false);
  const [rtcMediaStatus, setRtcMediaStatus] = useState<string>('Ready to join live WebRTC room');
  const [rtcPeerCount, setRtcPeerCount] = useState<number>(0);
  const [rtcTurnConfigured, setRtcTurnConfigured] = useState<boolean>(false);
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(false);
  const [huddleCaptions, setHuddleCaptions] = useState<HuddleCaptionEntry[]>([]);
  const [captionDraft, setCaptionDraft] = useState<string>('');
  const [showTalktrackModal, setShowTalktrackModal] = useState<boolean>(false);
  const [broadcastText, setBroadcastText] = useState<string>('');
  const [activeBreakoutAnnouncement, setActiveBreakoutAnnouncement] = useState<BreakoutAnnouncement | null>(null);
  const rtcConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const rtcIceServersRef = useRef<RTCIceServer[]>([{ urls: 'stun:stun.l.google.com:19302' }]);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const localAudioStreamRef = useRef<MediaStream | null>(null);
  const localScreenStreamRef = useRef<MediaStream | null>(null);

  const [showWorkshopAiModal, setShowWorkshopAiModal] = useState<boolean>(false);
  const [workshopAiAction, setWorkshopAiAction] = useState<WorkshopAiAssistAction>('extract-actions');
  const [workshopAiPrompt, setWorkshopAiPrompt] = useState<string>('');
  const [workshopAiTargetLang, setWorkshopAiTargetLang] = useState<WorkshopAiTargetLang>('ES');
  const [workshopAiProposal, setWorkshopAiProposal] = useState<WorkshopAiPreviewProposal | null>(null);
  const [workshopAiBusy, setWorkshopAiBusy] = useState<boolean>(false);
  const [workshopAiProviderLabel, setWorkshopAiProviderLabel] = useState<string>('Gemini Workshop Assist');
  const [workshopAiWarning, setWorkshopAiWarning] = useState<string | null>(null);
  const [estimationModalState, setEstimationModalState] = useState<{
    open: boolean;
    tab: 'poker' | 'rice';
  }>({ open: false, tab: 'poker' });
  const [hoveredTableDivider, setHoveredTableDivider] = useState<boolean>(false);

  const [personalizationPrefs, setPersonalizationPrefs] = useState<WorkspacePersonalizationPrefs>(() =>
    loadWorkspacePersonalization()
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [showQuickTips, setShowQuickTips] = useState<boolean>(false);
  const roughCacheRef = useRef<RoughDrawableCache>(new RoughDrawableCache(1800));
  const roughGenRef = useRef(rough.generator());
  const mobileAutoFitDoneRef = useRef<string | null>(null);
  const pinchGestureRef = useRef<{
    startTouches: { x1: number; y1: number; x2: number; y2: number };
    startViewport: { zoom: number; scrollX: number; scrollY: number };
  } | null>(null);
  const [showTableModal, setShowTableModal] = useState(false);
  const [tableModalMode, setTableModalMode] = useState<'spatial' | 'csv-table'>('spatial');
  const [tableInputText, setTableInputText] = useState(
    'Phase | Owner | Deliverable | Target SLA\nDiscovery | Dr. Vance | Clinical Triage Spec | Day 3\nArchitecture | M. Chen | ISO 20022 Clearing | Day 7\nVerification | S. Okonjo | Audit Sign-Off | Day 10'
  );

  // Sub-App Resolution (Sketch / Workshop / Architect — strictly determined by opened board)
  const workspaceMode: WorkspaceTierMode = subAppToComplexityMode(resolveSceneSubApp(scene));
  const complexityMode: WorkspaceComplexityMode = workspaceMode;

  // Mutual Exclusivity and Auto-Dismissal Manager for All Non-Permanent Toolbars, Popovers & Drawers
  const closeAllTransientPopovers = useCallback(() => {
    setShowMainMenu(false);
    setShowThemeGridPopover(false);
    setShowShapeMenu(false);
    setShowZoomMenu(false);
    setSlashMenuOpenPos(null);
    setContextMenu(null);
    setShowLayersPanel(false);
    setShowHistoryDrawer(false);
    setShowCommentsDrawer(false);
    setShowFindReplace(false);
    setShowTimerPopover(false);
    setShowFacilitateMenu(false);
    setShowAudioHuddlePopover(false);
    setWorkshopHeaderPopover(null);
    setWorkshopSummaryCard(null);
    setShowVotingResultsModal(false);
    setColorStudioMode(null);
    setActiveLinkPreview(null);
    setActiveCommentId(null);
    setSketchRightOpen(false);
    setShowCreativeStudioMenu(false);
    window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
  }, []);

  const toggleStencilDrawer = useCallback((forcedState?: boolean) => {
    if (workspaceMode === 'sketch') {
      setSketchLeftOpen((prev) => (typeof forcedState === 'boolean' ? forcedState : !prev));
      return;
    }
    if (workspaceMode === 'pro') {
      setArchLeftOpen((prev) => (typeof forcedState === 'boolean' ? forcedState : !prev));
      return;
    }
    setShowStencilDrawer((prev) => (typeof forcedState === 'boolean' ? forcedState : !prev));
  }, [workspaceMode]);

  const toggleLayersPanel = useCallback((forcedState?: boolean) => {
    setShowLayersPanel((prev) => {
      const next = typeof forcedState === 'boolean' ? forcedState : !prev;
      if (next) {
        setShowStencilDrawer(false);
        setShowHistoryDrawer(false);
        setShowAIDrawer(false);
        setShowInspectorDrawer(false);
        setShowMainMenu(false);
        setShowFindReplace(false);
        setShowShapeMenu(false);
        setShowZoomMenu(false);
        setColorStudioMode(null);
        window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
      }
      return next;
    });
  }, []);

  const toggleHistoryDrawer = useCallback((forcedState?: boolean) => {
    setShowHistoryDrawer((prev) => {
      const next = typeof forcedState === 'boolean' ? forcedState : !prev;
      if (next) {
        setShowStencilDrawer(false);
        setShowLayersPanel(false);
        setShowAIDrawer(false);
        setShowInspectorDrawer(false);
        setShowMainMenu(false);
        setShowFindReplace(false);
        setShowShapeMenu(false);
        setShowZoomMenu(false);
        setColorStudioMode(null);
        window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
      }
      return next;
    });
  }, []);

  const toggleAIDrawer = useCallback((tab?: AIStudioTabId) => {
    if (workspaceMode === 'pro') {
      if (tab) setAiTab(tab);
      setArchRightTab('studio');
      setArchRightOpen((prev) => (tab ? true : !prev));
      return;
    }
    setShowAIDrawer((prev) => {
      const next = tab ? (prev && aiTab === tab ? false : true) : !prev;
      if (next) {
        if (tab) setAiTab(tab);
        setShowLayersPanel(false);
        setShowHistoryDrawer(false);
        setShowCommentsDrawer(false);
        setShowInspectorDrawer(false);
        setShowMainMenu(false);
        setShowThemeGridPopover(false);
        setShowFindReplace(false);
        setShowShapeMenu(false);
        setShowZoomMenu(false);
        setShowFacilitateMenu(false);
        setColorStudioMode(null);
        window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
      }
      return next;
    });
  }, [aiTab, workspaceMode]);

  const toggleInspectorDrawer = useCallback((forcedState?: boolean) => {
    if (workspaceMode === 'sketch') {
      setSketchRightOpen((prev) => (typeof forcedState === 'boolean' ? forcedState : !prev));
      return;
    }
    if (workspaceMode === 'pro') {
      setArchRightTab('inspector');
      setArchRightOpen((prev) => (typeof forcedState === 'boolean' ? forcedState : !prev));
      return;
    }
    setShowInspectorDrawer((prev) => {
      const next = typeof forcedState === 'boolean' ? forcedState : !prev;
      if (next) {
        setShowLayersPanel(false);
        setShowHistoryDrawer(false);
        setShowCommentsDrawer(false);
        setShowAIDrawer(false);
        setShowMainMenu(false);
        setShowThemeGridPopover(false);
        setShowFindReplace(false);
        setShowShapeMenu(false);
        setShowZoomMenu(false);
        setShowFacilitateMenu(false);
        setColorStudioMode(null);
        window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
      }
      return next;
    });
  }, [workspaceMode]);

  const toggleMainMenu = useCallback((forcedState?: boolean) => {
    setShowMainMenu((prev) => {
      const next = typeof forcedState === 'boolean' ? forcedState : !prev;
      if (next) {
        setShowThemeGridPopover(false);
        setShowLayersPanel(false);
        setShowHistoryDrawer(false);
        setShowCommentsDrawer(false);
        setShowFindReplace(false);
        setShowShapeMenu(false);
        setShowZoomMenu(false);
        setShowFacilitateMenu(false);
        setColorStudioMode(null);
        window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
      }
      return next;
    });
  }, []);

  const toggleCommentsDrawer = useCallback((forcedState?: boolean) => {
    setShowCommentsDrawer((prev) => {
      const next = typeof forcedState === 'boolean' ? forcedState : !prev;
      if (next) {
        setShowMainMenu(false);
        setShowThemeGridPopover(false);
        setShowLayersPanel(false);
        setShowHistoryDrawer(false);
        setShowAIDrawer(false);
        setShowInspectorDrawer(false);
        setShowFindReplace(false);
        setShowShapeMenu(false);
        setShowZoomMenu(false);
        setShowFacilitateMenu(false);
        setColorStudioMode(null);
        window.dispatchEvent(new CustomEvent('velum-close-all-transient'));
      }
      return next;
    });
  }, []);
  const zenFocusActive = Boolean(scene.appState.zenFocusActive);
  const sketchBrushStyle: SketchBrushStyle =
    tool === 'highlighter' ? 'highlighter' : scene.appState.sketchBrushStyle || 'fineliner';
  const inkSmoothing = scene.appState.inkSmoothing ?? 45;
  const sketchPaletteId: SketchPaletteId =
    scene.appState.sketchPaletteId || (appTheme === 'dark' ? 'chalk-dark' : 'ink-paper');
  const sketchHeadingFont: SketchHeadingFont = scene.appState.sketchHeadingFont || 'editorial';
  const workshopStage: WorkshopStage = scene.appState.workshopStage || 'ideate';
  const votingSession: DotVotingSession = scene.appState.votingSession || DEFAULT_VOTING_SESSION;
  const privateBrainstormActive = Boolean(scene.appState.privateBrainstormActive);
  const [armedStamp, setArmedStamp] = useState<string | null>(null);
  const [pointerNearEdge, setPointerNearEdge] = useState(false);

  useEffect(() => {
    if (tool !== 'eraser' && eraserHoverPt) {
      setEraserHoverPt(null);
    }
    if (tool !== 'eyedropper' && eyedropperLoupe) {
      setEyedropperLoupe(null);
    }
    if (tool !== 'selection' && croppingImageId) {
      setCroppingImageId(null);
    }
  }, [tool, eraserHoverPt, eyedropperLoupe, croppingImageId]);

  useEffect(() => {
    const onEnterCrop = (ev: Event) => {
      const detail = (ev as CustomEvent<{ elementId?: string }>).detail;
      if (!detail?.elementId) return;
      setTool('selection');
      setSelectedIds([detail.elementId]);
      setCroppingImageId(detail.elementId);
    };
    window.addEventListener('velum-enter-image-crop', onEnterCrop);
    return () => window.removeEventListener('velum-enter-image-crop', onEnterCrop);
  }, []);
  const penOnlyMode = Boolean(scene.appState.penOnlyMode);
  const [polishPrefs, setPolishPrefs] = useState<BoardPolishPrefs>(() => {
    try {
      const raw = localStorage.getItem('velum_polish_prefs_v2');
      if (raw) {
        return { ...DEFAULT_BOARD_POLISH_PREFS, ...JSON.parse(raw) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_BOARD_POLISH_PREFS;
  });
  const updatePolishPrefs = useCallback((patch: Partial<BoardPolishPrefs>) => {
    setPolishPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('velum_polish_prefs_v2', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const [formatPainterStyle, setFormatPainterStyle] = useState<Partial<ExcalidrawElement> | null>(null);
  const [formatPainterHoverId, setFormatPainterHoverId] = useState<string | null>(null);
  const [dragSwapTargetId, setDragSwapTargetId] = useState<string | null>(null);
  const [splitCandidateArrowId, setSplitCandidateArrowId] = useState<string | null>(null);
  const [slashMenuOpenPos, setSlashMenuOpenPos] = useState<{
    screenX: number;
    screenY: number;
    worldPt: Point;
  } | null>(null);
  const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);
  const holdKeyRef = useRef<{
    key: string;
    toolBefore: ElementType;
    heldTool: ElementType;
    pressedAt: number;
    usedPointer: boolean;
  } | null>(null);
  const [previewPaletteId, setPreviewPaletteId] = useState<HarmonizePaletteId | null>(null);
  const [previewConnectorPatch, setPreviewConnectorPatch] = useState<{
    arrowRouting?: ArrowRouting;
    startArrowhead?: ArrowheadType;
    endArrowhead?: ArrowheadType;
  } | null>(null);
  const [smartPaste, setSmartPaste] = useState<ClassifiedClipboard | null>(null);
  const [radialMenu, setRadialMenu] = useState<RadialMenuState | null>(null);
  const [ghostStartersDismissed, setGhostStartersDismissed] = useState(false);
  const [activeNudge, setActiveNudge] = useState<MicroNudgeState | null>(null);
  const [offlineShareUrl, setOfflineShareUrl] = useState('');
  const [offlineShareSize, setOfflineShareSize] = useState('');
  const [offlineShareBusy, setOfflineShareBusy] = useState(false);

  const touchTapRef = useRef<{
    maxTouches: number;
    startTime: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  // Toast & Screen-Reader Live Announcement feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<{ label: string; onAction: () => void } | null>(null);
  const handleUndoRef = useRef<() => void>(() => {});
  const startInlineTextEditingRef = useRef<
    (
      elId: string,
      initialValue: string,
      slot?: EditableTextSlot,
      options?: {
        clickWorldPt?: Point;
        isNewEmptyText?: boolean;
        snapshotElements?: ExcalidrawElement[];
      }
    ) => void
  >(() => {});
  const layoutAnimRafRef = useRef<number | null>(null);
  const triggerToast = useCallback(
    (msg: string, action?: { label: string; onAction: () => void }) => {
      setToastMsg(msg);
      setToastAction(action || null);
      setLiveAnnouncement(msg);
      window.setTimeout(() => {
        setToastMsg((curr) => {
          if (curr === msg) {
            setToastAction(null);
            return null;
          }
          return curr;
        });
      }, action ? 4200 : 2600);
    },
    []
  );

  useEffect(() => {
    const visible = scene.elements.filter((e) => !e.isDeleted);
    const selSet = new Set(selectedIds);
    const selEls = visible.filter((e) => selSet.has(e.id));
    if (selEls.length > 0) {
      setLiveAnnouncement(formatSelectionLiveAnnouncement(selEls, visible.length));
    }
  }, [selectedIds, scene.elements]);

  // Sync live workspace personalization (toolbar position, density, high-contrast, handedness, hidden tools, feel)
  useEffect(() => {
    applyWorkspacePersonalizationToDOM(personalizationPrefs);
    const onPersonalizationChange = (e: Event) => {
      const custom = e as CustomEvent<WorkspacePersonalizationPrefs>;
      if (custom.detail) {
        setPersonalizationPrefs(custom.detail);
        setRoughness(custom.detail.defaultFeel === 'crisp' ? 0 : 1);
      }
    };
    window.addEventListener('velum-personalization-change', onPersonalizationChange);
    return () => {
      window.removeEventListener('velum-personalization-change', onPersonalizationChange);
    };
  }, []);

  // Auto-collapse minimap, inspector, and Architect left sidebar when viewport narrows
  useEffect(() => {
    if (viewportSize.width < 768 && showMinimap) {
      setShowMinimap(false);
    }
    if (viewportSize.width < 1024 && archLeftOpen) {
      setArchLeftOpen(false);
    }
    if (viewportSize.width < 640 && !mobileInspectorCollapsed) {
      setMobileInspectorCollapsed(true);
    }
  }, [viewportSize.width, showMinimap, archLeftOpen, mobileInspectorCollapsed]);

  const triggerOneTimeNudge = useCallback((id: string, message: string, shortcut?: string) => {
    try {
      const raw = localStorage.getItem('velum_seen_nudges_v1');
      const seen: Record<string, boolean> = raw ? JSON.parse(raw) : {};
      if (seen[id]) return;
      seen[id] = true;
      localStorage.setItem('velum_seen_nudges_v1', JSON.stringify(seen));
    } catch {
      // ignore storage failure
    }
    setActiveNudge({ id, message, shortcut });
    window.setTimeout(() => {
      setActiveNudge((curr) => (curr?.id === id ? null : curr));
    }, 6500);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          triggerToast('Focus & Sprint Timer completed');
          if (timerChimeEnabled) {
            canvasAudio.play('bell');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerChimeEnabled, timerRunning, triggerToast]);

  const effectiveTheme: 'light' | 'dark' = appTheme || scene.appState.theme || 'light';
  const activeGridStyle: CanvasGridStyle =
    scene.appState.gridStyle ||
    (workspaceMode === 'pro'
      ? effectiveTheme === 'dark'
        ? 'blueprint'
        : 'grid'
      : 'dots');
  const snapToPort = scene.appState.snapToPort ?? true;

  // Sync Tailwind dark class with effective theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
  }, [effectiveTheme]);

  // Keep canvas synchronized with center-viewport / shell / split-pane resizes & Doc/Split/Canvas switches
  useEffect(() => {
    const container = canvasContainerEl || containerRef.current;
    if (!container) return;
    const syncSize = () => {
      const nextW = container.clientWidth || window.innerWidth;
      const nextH = container.clientHeight || window.innerHeight;
      setViewportSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
      );
      renderStudioCanvasRef.current();
      window.requestAnimationFrame(() => renderStudioCanvasRef.current());
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    window.addEventListener('resize', syncSize);
    let dprMql: MediaQueryList | null = null;
    const attachDprWatcher = () => {
      try {
        if (dprMql) dprMql.removeEventListener('change', onDprChange);
        dprMql = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
        dprMql.addEventListener('change', onDprChange);
      } catch {
        // ignore unsupported dppx media queries
      }
    };
    const onDprChange = () => {
      syncSize();
      attachDprWatcher();
    };
    attachDprWatcher();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
      if (dprMql) dprMql.removeEventListener('change', onDprChange);
    };
  }, [
    canvasContainerEl,
    effectiveTheme,
    workspaceMode,
    isPresenting,
    customerReviewMode,
    scene.appState.zenModeEnabled,
    archLayoutMode,
    architectView,
    archRightOpen,
  ]);

  const triggerEmoteBurstLocalRef = useRef<(emoji: string) => void>(() => {});
  const handleIncomingRtcSignalRef = useRef<(signal: RemoteRtcSignal) => void>(() => {});

  // Connect real WebSocket collaboration room + same-browser BroadcastChannel fallback
  useEffect(() => {
    const applySummonNavigation = (payload: {
      fromName: string;
      x: number;
      y: number;
      zoom: number;
      pageId?: string;
    }) => {
      const latest = sceneRef.current;
      const targetZoom = Math.max(0.25, Math.min(3, Number(payload.zoom) || latest.appState.zoom || 1));
      const cw = containerRef.current?.clientWidth || window.innerWidth || 1200;
      const ch = containerRef.current?.clientHeight || window.innerHeight || 760;
      const targetScrollX = Math.round(cw / 2 - payload.x * targetZoom);
      const targetScrollY = Math.round(ch / 2 - payload.y * targetZoom);
      const targetPage =
        payload.pageId && latest.pages?.find((p) => p.id === payload.pageId && !p.isDivider);

      onUpdateSceneRef.current({
        ...latest,
        ...(targetPage
          ? {
              activePageId: targetPage.id,
              elements: targetPage.elements,
              guides: targetPage.guides || [],
            }
          : {}),
        appState: {
          ...latest.appState,
          zoom: targetZoom,
          scrollX: targetScrollX,
          scrollY: targetScrollY,
        },
      });
      setToastMsg(`${payload.fromName} summoned everyone here`);
    };

    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(`velum_workshop_sync_${scene.id}`)
        : null;
    broadcastChannelRef.current = channel;
    if (channel) {
      channel.onmessage = (ev) => {
        const msg = ev.data as Record<string, unknown> | null;
        if (!msg || typeof msg.type !== 'string') return;
        if (msg.type === 'comment:sync' && Array.isArray(msg.comments)) {
          onUpdateSceneRef.current({
            ...sceneRef.current,
            comments: msg.comments as CommentThread[],
          });
        } else if (msg.type === 'breakout:state') {
          const nextPages = Array.isArray(msg.breakoutPages) ? (msg.breakoutPages as ScenePage[]) : undefined;
          onUpdateSceneRef.current({
            ...sceneRef.current,
            breakoutSession: (msg.breakoutState as BreakoutSessionState | undefined) || undefined,
            ...(nextPages ? { pages: nextPages } : {}),
          });
        } else if (msg.type === 'breakout:broadcast' && msg.announcement) {
          setActiveBreakoutAnnouncement(msg.announcement as BreakoutAnnouncement);
        } else if (msg.type === 'rtc:caption' && msg.caption) {
          const cap = msg.caption as HuddleCaptionEntry;
          setHuddleCaptions((prev) =>
            prev.some((c) => c.id === cap.id) ? prev : [...prev.slice(-79), cap]
          );
        } else if (msg.type === 'facilitation:summon') {
          applySummonNavigation({
            fromName: String(msg.fromName || 'Facilitator'),
            x: Number(msg.x) || 0,
            y: Number(msg.y) || 0,
            zoom: Number(msg.zoom) || 1,
            pageId: typeof msg.pageId === 'string' ? msg.pageId : undefined,
          });
        }
      };
    }

    const client = new CollabRoomClient(scene.id, currentUserName, {
      onPeersChange: (peers) => setRemotePeers(peers),
      onConnectionChange: (connected) => setWsConnected(connected),
      onRemoteElements: (remoteEls) => {
        isRemoteSyncRef.current = true;
        onUpdateSceneRef.current({
          ...sceneRef.current,
          elements: remoteEls,
          updatedAt: 'Just now',
        });
        window.setTimeout(() => {
          isRemoteSyncRef.current = false;
        }, 100);
      },
      onRemoteComments: (remoteComments) => {
        onUpdateSceneRef.current({
          ...sceneRef.current,
          comments: remoteComments,
        });
      },
      onTimerState: (remoteTimer: RemoteTimerState) => {
        setTimerRunning(Boolean(remoteTimer.running));
        if (Number.isFinite(remoteTimer.secondsRemaining)) {
          setTimerSeconds(Math.max(0, Math.round(remoteTimer.secondsRemaining)));
        }
      },
      onSpotlightChange: (peerId, meta) => {
        setSpotlightPeerId(peerId || null);
        if (typeof meta?.followerCount === 'number') {
          setSpotlightFollowerCount(meta.followerCount);
        } else if (!peerId) {
          setSpotlightFollowerCount(0);
        }
        if (meta?.leaderName) {
          setSpotlightLeaderName(meta.leaderName);
        } else if (!peerId) {
          setSpotlightLeaderName('');
        }
        if (meta?.takenOver && meta.leaderName) {
          setToastMsg(`${meta.leaderName} took the lead in Spotlight`);
        }
      },
      onFollowerCountChange: (count) => {
        setSpotlightFollowerCount(count);
      },
      onSummon: (payload) => {
        if (payload.fromClientId !== client.getClientId()) {
          applySummonNavigation(payload);
        }
      },
      onBreakoutState: (breakoutState, breakoutPages) => {
        const latest = sceneRef.current;
        onUpdateSceneRef.current({
          ...latest,
          breakoutSession: breakoutState || undefined,
          ...(Array.isArray(breakoutPages) && breakoutPages.length > 0
            ? { pages: breakoutPages }
            : {}),
        });
      },
      onBreakoutBroadcast: (announcement) => {
        setActiveBreakoutAnnouncement(announcement);
      },
      onHuddleCaption: (entry) => {
        setHuddleCaptions((prev) =>
          prev.some((c) => c.id === entry.id) ? prev : [...prev.slice(-79), entry]
        );
      },
      onRaisedHandsChange: (hands) => {
        setRaisedHands(hands);
      },
      onEmote: ({ clientId: senderId, emoji }) => {
        if (senderId !== client.getClientId()) {
          triggerEmoteBurstLocalRef.current(emoji);
        }
      },
      onCursorChat: ({ clientId: senderId, name, text }) => {
        if (senderId !== client.getClientId()) {
          setToastMsg(`${name}: "${text}"`);
          const formatted = formatCursorChatBubble(text);
          setRemoteCursorChats((prev) => ({
            ...prev,
            [senderId]: { text: formatted, expiresAt: Date.now() + 6500 },
          }));
        }
      },
      onRtcSignal: (signal) => {
        handleIncomingRtcSignalRef.current(signal);
      },
    });
    collabRef.current = client;
    return () => {
      rtcConnectionsRef.current.forEach((pc) => pc.close());
      rtcConnectionsRef.current.clear();
      localAudioStreamRef.current?.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current?.getTracks().forEach((t) => t.stop());
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      channel?.close();
      broadcastChannelRef.current = null;
      client.disconnect();
      collabRef.current = null;
    };
  }, [scene.id, currentUserName]);

  // Fade laser trail cleanly
  useEffect(() => {
    if (laserTrail.length === 0) return;
    const timer = window.setInterval(() => {
      setLaserTrail((prev) => prev.slice(2));
    }, 55);
    return () => window.clearInterval(timer);
  }, [laserTrail.length]);

  // Fade eraser trail cleanly
  useEffect(() => {
    if (eraserTrail.length === 0) return;
    const timer = window.setInterval(() => {
      setEraserTrail((prev) => prev.slice(2));
    }, 45);
    return () => window.clearInterval(timer);
  }, [eraserTrail.length]);

  // Animate dashed data-flow arrows directly on canvas without React re-renders
  const hasAnimatedFlow = useMemo(
    () => scene.elements.some((el) => !el.isDeleted && el.animatedFlow),
    [scene.elements]
  );
  useEffect(() => {
    if (!hasAnimatedFlow) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (!document.hidden && now - last >= 64) {
        const dt = (now - last) / 1000;
        last = now;
        flowAnimPhaseRef.current = (flowAnimPhaseRef.current + dt * 36) % 64;
        renderStudioCanvasRef.current();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasAnimatedFlow]);

  // Cleanup inertial pan & presentation transition RAFs on unmount
  useEffect(() => {
    return () => {
      if (inertiaRafRef.current) window.cancelAnimationFrame(inertiaRafRef.current);
      if (presentAnimRafRef.current) window.cancelAnimationFrame(presentAnimRafRef.current);
    };
  }, []);

  // Multi-page board tabs normalized from scene.pages
  const boardPages: ScenePage[] = useMemo(() => {
    if (scene.pages && scene.pages.length > 0) return scene.pages;
    return [
      {
        id: scene.activePageId || 'page_1',
        name: 'Board 1',
        elements: scene.elements,
        guides: scene.guides || [],
      },
    ];
  }, [scene.pages, scene.activePageId, scene.elements, scene.guides]);

  const activePageId = scene.activePageId || boardPages[0].id;
  const activeGuides: CanvasGuide[] = useMemo(() => {
    const activePage = boardPages.find((p) => p.id === activePageId);
    return activePage?.guides || scene.guides || [];
  }, [boardPages, activePageId, scene.guides]);

  // Hydrate persistent local revision checkpoints & milestones from IndexedDB
  useEffect(() => {
    let active = true;
    historyHydratedSceneRef.current = null;
    setDiffCheckpointId(null);
    setGhostPreview(null);
    setArchitectView('maps');
    loadSceneCheckpointsFromVault(scene.id).then((stored) => {
      if (!active) return;
      if (stored && stored.length > 0) {
        setHistoryCheckpoints(stored);
        setActiveHistoryIndex(stored.length - 1);
      } else {
        const initial = [createHistoryCheckpoint('Initial Board', sceneRef.current.elements)];
        setHistoryCheckpoints(initial);
        setActiveHistoryIndex(0);
      }
      historyHydratedSceneRef.current = scene.id;
    });
    return () => {
      active = false;
    };
  }, [scene.id]);

  // Persist checkpoints & pinned milestones back to IndexedDB whenever updated
  useEffect(() => {
    if (historyHydratedSceneRef.current !== scene.id) return;
    if (historyCheckpoints.length === 0) return;
    void saveSceneCheckpointsToVault(scene.id, historyCheckpoints);
  }, [historyCheckpoints, scene.id]);

  const activeDiff: SceneDiffResult | null = useMemo(() => {
    if (!diffCheckpointId) return null;
    const baseline = historyCheckpoints.find((c) => c.id === diffCheckpointId);
    if (!baseline) return null;
    return computeSceneDiff(baseline.elements, scene.elements.filter((e) => !e.isDeleted));
  }, [diffCheckpointId, historyCheckpoints, scene.elements]);

  const activeDiffCheckpoint = useMemo(
    () => (diffCheckpointId ? historyCheckpoints.find((c) => c.id === diffCheckpointId) || null : null),
    [diffCheckpointId, historyCheckpoints]
  );

  const commitElements = useCallback(
    (nextElements: ExcalidrawElement[], pushHistory = true, historyLabel = 'Canvas Edit') => {
      const safeElements = sanitizeSceneElements(nextElements);
      if (pushHistory) {
        recordUndoSnapshot(scene.elements, historyLabel);
        setHistoryCheckpoints((prev) => {
          const pinnedTail = prev.slice(activeHistoryIndex + 1).filter((c) => c.pinned);
          const base = prev.slice(0, activeHistoryIndex + 1);
          const next = pruneCheckpoints(
            [...base, ...pinnedTail, { ...createHistoryCheckpoint(historyLabel, safeElements), createdAtMs: Date.now() }],
            30
          );
          setActiveHistoryIndex(next.length - 1);
          return next;
        });
      }
      const nextPages = scene.pages
        ? scene.pages.map((p) => (p.id === activePageId ? { ...p, elements: safeElements } : p))
        : undefined;
      onUpdateScene({
        ...scene,
        elements: safeElements,
        pages: nextPages,
        updatedAt: 'Just now',
      });
      if (!isRemoteSyncRef.current) {
        collabRef.current?.sendElements(safeElements);
      }
    },
    [onUpdateScene, scene, activeHistoryIndex, activePageId, recordUndoSnapshot]
  );

  const commitElementsAndAppState = useCallback(
    (
      nextElements: ExcalidrawElement[],
      appStatePatch: Partial<SceneDocument['appState']>,
      historyLabel = 'Canvas Edit'
    ) => {
      const safeElements = sanitizeSceneElements(nextElements);
      recordUndoSnapshot(scene.elements, historyLabel);
      setHistoryCheckpoints((prev) => {
        const pinnedTail = prev.slice(activeHistoryIndex + 1).filter((c) => c.pinned);
        const base = prev.slice(0, activeHistoryIndex + 1);
        const next = pruneCheckpoints(
          [...base, ...pinnedTail, { ...createHistoryCheckpoint(historyLabel, safeElements), createdAtMs: Date.now() }],
          30
        );
        setActiveHistoryIndex(next.length - 1);
        return next;
      });
      const nextPages = scene.pages
        ? scene.pages.map((p) => (p.id === activePageId ? { ...p, elements: safeElements } : p))
        : undefined;
      onUpdateScene({
        ...scene,
        elements: safeElements,
        pages: nextPages,
        appState: { ...scene.appState, ...appStatePatch },
        updatedAt: 'Just now',
      });
      if (!isRemoteSyncRef.current) {
        collabRef.current?.sendElements(safeElements);
      }
    },
    [onUpdateScene, scene, activeHistoryIndex, activePageId, recordUndoSnapshot]
  );

  const handleRestoreHistoryCheckpoint = useCallback(
    (idx: number) => {
      const chk = historyCheckpoints[idx];
      if (!chk) return;
      setActiveHistoryIndex(idx);
      const restored = chk.elements.map((e) => ({ ...e }));
      onUpdateScene({
        ...scene,
        elements: restored,
        pages: scene.pages
          ? scene.pages.map((p) => (p.id === activePageId ? { ...p, elements: restored } : p))
          : undefined,
        updatedAt: 'Just now',
      });
      triggerToast(`Restored checkpoint: ${chk.label}`);
    },
    [historyCheckpoints, onUpdateScene, scene, activePageId, triggerToast]
  );

  const handleSaveNamedMilestone = useCallback(
    (label: string) => {
      const cleanLabel = label.trim() || `Milestone ${historyCheckpoints.filter((c) => c.pinned).length + 1}`;
      const milestone: HistoryCheckpoint = {
        ...createHistoryCheckpoint(cleanLabel, sceneRef.current.elements),
        pinned: true,
        createdAtMs: Date.now(),
      };
      setHistoryCheckpoints((prev) => {
        const next = pruneCheckpoints([...prev, milestone], 30);
        setActiveHistoryIndex(next.length - 1);
        return next;
      });
      triggerToast(`Pinned milestone "${cleanLabel}" to Local Vault`);
    },
    [historyCheckpoints, triggerToast]
  );

  const handleRestoreCheckpointAsPage = useCallback(
    (idx: number) => {
      const chk = historyCheckpoints[idx];
      if (!chk) return;
      const syncedPages = boardPages.map((p) =>
        p.id === activePageId ? { ...p, elements: sceneRef.current.elements, guides: activeGuides } : p
      );
      const clonedEls = chk.elements.map((e) => ({ ...e }));
      const newPage: ScenePage = {
        id: `page_${Date.now().toString(36)}`,
        name: `${chk.label.slice(0, 18)} (Restored)`,
        elements: clonedEls,
        guides: [],
      };
      setSelectedIds([]);
      onUpdateScene({
        ...sceneRef.current,
        pages: [...syncedPages, newPage],
        activePageId: newPage.id,
        elements: clonedEls,
        guides: [],
        updatedAt: 'Just now',
      });
      triggerToast(`Restored "${chk.label}" into new page tab`);
    },
    [historyCheckpoints, boardPages, activePageId, activeGuides, onUpdateScene, triggerToast]
  );

  const handleCompareCheckpointDiff = useCallback(
    (idx: number | null) => {
      if (idx === null) {
        setDiffCheckpointId(null);
        return;
      }
      const chk = historyCheckpoints[idx];
      if (!chk) return;
      setDiffCheckpointId((prev) => (prev === chk.id ? null : chk.id));
    },
    [historyCheckpoints]
  );

  const clearTransientCanvasState = useCallback(() => {
    setSelectedIds([]);
    setEditingElementId(null);
    setEditingTableCell(null);
    setInteraction({ type: 'idle' });
    setDraftElement(null);
    setRecognizedShape(null);
    setCroppingImageId(null);
    setHoveredPort(null);
    setHoveredBindTargetId(null);
    setHoveredHandle(null);
    setHoveredElementId(null);
    setDragSwapTargetId(null);
    setEraserHoverPt(null);
    setEyedropperLoupe(null);
    setSnapGuides([]);
    setEqualGapOverlay({ indicators: [], midlineSnapX: null, midlineSnapY: null, midlineFrameBounds: null });
  }, []);

  useEffect(() => {
    clearTransientCanvasState();
  }, [scene.id, activePageId, clearTransientCanvasState]);

  const handleSelectPage = useCallback(
    (nextPageId: string) => {
      if (nextPageId === activePageId) return;
      const syncedPages = boardPages.map((p) =>
        p.id === activePageId ? { ...p, elements: scene.elements, guides: activeGuides } : p
      );
      const target = syncedPages.find((p) => p.id === nextPageId);
      if (!target) return;
      clearTransientCanvasState();
      onUpdateScene({
        ...scene,
        pages: syncedPages,
        activePageId: nextPageId,
        elements: target.elements,
        guides: target.guides || [],
      });
    },
    [activePageId, boardPages, scene, activeGuides, onUpdateScene, clearTransientCanvasState]
  );

  const handleAddPage = useCallback(() => {
    const syncedPages = boardPages.map((p) =>
      p.id === activePageId ? { ...p, elements: scene.elements, guides: activeGuides } : p
    );
    const newPage: ScenePage = {
      id: `page_${Date.now()}`,
      name: `Board ${syncedPages.length + 1}`,
      elements: [],
      guides: [],
    };
    clearTransientCanvasState();
    onUpdateScene({
      ...scene,
      pages: [...syncedPages, newPage],
      activePageId: newPage.id,
      elements: [],
      guides: [],
      updatedAt: 'Just now',
    });
    triggerToast(`Created ${newPage.name}`);
  }, [boardPages, activePageId, scene, activeGuides, onUpdateScene, triggerToast, clearTransientCanvasState]);

  const handleRenamePage = useCallback(
    (pageId: string, name: string) => {
      const nextPages = boardPages.map((p) => (p.id === pageId ? { ...p, name } : p));
      const nextAppState = pageId === activePageId ? { ...scene.appState, name } : scene.appState;
      onUpdateScene({ ...scene, pages: nextPages, appState: nextAppState });
      triggerToast(`Renamed page to "${name}"`);
    },
    [boardPages, scene, activePageId, onUpdateScene, triggerToast]
  );

  const handleDeletePage = useCallback(
    (pageId: string) => {
      if (boardPages.length <= 1) return;
      const remaining = boardPages.filter((p) => p.id !== pageId);
      const nextActive = remaining[0];
      clearTransientCanvasState();
      onUpdateScene({
        ...scene,
        pages: remaining,
        activePageId: nextActive.id,
        elements: nextActive.elements,
        guides: nextActive.guides || [],
      });
      triggerToast('Removed board page');
    },
    [boardPages, scene, onUpdateScene, triggerToast, clearTransientCanvasState]
  );

  const handleDuplicatePage = useCallback(
    (pageId: string) => {
      const syncedPages = boardPages.map((p) =>
        p.id === activePageId ? { ...p, elements: scene.elements, guides: activeGuides } : p
      );
      const source = syncedPages.find((p) => p.id === pageId);
      if (!source) return;
      const clonedEls = source.elements.map((el, idx) => ({
        ...el,
        id: `${el.id}_dup_${Date.now()}_${idx}`,
      }));
      const newPage: ScenePage = {
        id: `page_${Date.now()}`,
        name: `${source.name} Copy`,
        elements: clonedEls,
        guides: [...(source.guides || [])],
      };
      clearTransientCanvasState();
      onUpdateScene({
        ...scene,
        pages: [...syncedPages, newPage],
        activePageId: newPage.id,
        elements: clonedEls,
        guides: newPage.guides,
        updatedAt: 'Just now',
      });
      triggerToast(`Duplicated "${source.name}"`);
    },
    [boardPages, activePageId, scene, activeGuides, onUpdateScene, triggerToast, clearTransientCanvasState]
  );

  const handleReorderPage = useCallback(
    (pageId: string, direction: 'up' | 'down') => {
      const idx = boardPages.findIndex((p) => p.id === pageId);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= boardPages.length) return;
      const next = [...boardPages];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      onUpdateScene({ ...scene, pages: next, updatedAt: 'Just now' });
    },
    [boardPages, scene, onUpdateScene]
  );

  const handleAddPageDivider = useCallback(() => {
    const divider: ScenePage = {
      id: `divider_${Date.now()}`,
      name: 'Section Break',
      isDivider: true,
      elements: [],
      guides: [],
    };
    onUpdateScene({
      ...scene,
      pages: [...boardPages, divider],
      updatedAt: 'Just now',
    });
    triggerToast('Added page divider');
  }, [boardPages, scene, onUpdateScene, triggerToast]);

  const handleCopyPageLink = useCallback(
    async (pageId: string) => {
      const url = new URL(window.location.href);
      url.searchParams.set('page', pageId);
      url.searchParams.delete('section');
      try {
        await navigator.clipboard.writeText(url.toString());
        triggerToast('Copied direct link to page');
      } catch {
        triggerToast(`Deep link ready: ?page=${pageId}`);
      }
    },
    [triggerToast]
  );

  const handleCopySectionLink = useCallback(
    async (sectionId: string) => {
      const url = new URL(window.location.href);
      url.searchParams.set('page', activePageId);
      url.searchParams.set('section', sectionId);
      try {
        await navigator.clipboard.writeText(url.toString());
        triggerToast('Copied direct link to section');
      } catch {
        triggerToast(`Section deep link ready: ?section=${sectionId}`);
      }
    },
    [activePageId, triggerToast]
  );

  const handleAddGuide = useCallback(
    (axis: 'x' | 'y', position: number) => {
      const nextGuides: CanvasGuide[] = [
        ...activeGuides,
        { id: `guide_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, axis, position },
      ];
      onUpdateScene({
        ...scene,
        guides: nextGuides,
        pages: scene.pages
          ? scene.pages.map((p) => (p.id === activePageId ? { ...p, guides: nextGuides } : p))
          : undefined,
      });
      triggerToast(`Added ${axis === 'x' ? 'vertical' : 'horizontal'} guide at ${position}px`);
    },
    [activeGuides, scene, activePageId, onUpdateScene, triggerToast]
  );

  const handleRemoveGuide = useCallback(
    (guideId: string) => {
      const nextGuides = activeGuides.filter((g) => g.id !== guideId);
      onUpdateScene({
        ...scene,
        guides: nextGuides,
        pages: scene.pages
          ? scene.pages.map((p) => (p.id === activePageId ? { ...p, guides: nextGuides } : p))
          : undefined,
      });
    },
    [activeGuides, scene, activePageId, onUpdateScene]
  );

  const handleMoveGuide = useCallback(
    (guideId: string, position: number) => {
      const nextGuides = activeGuides.map((g) => (g.id === guideId ? { ...g, position } : g));
      onUpdateScene({
        ...scene,
        guides: nextGuides,
        pages: scene.pages
          ? scene.pages.map((p) => (p.id === activePageId ? { ...p, guides: nextGuides } : p))
          : undefined,
      });
    },
    [activeGuides, scene, activePageId, onUpdateScene]
  );

  const handleFlipSelected = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (selectedIds.length === 0) return;
      const next = flipElements(scene.elements, selectedIds, axis);
      commitElements(next, true, `Flip ${axis}`);
      triggerToast(`Flipped ${axis}`);
    },
    [selectedIds, scene.elements, commitElements, triggerToast]
  );

  const handleSpawnMindmapForId = useCallback(
    (anchorId: string, relation: 'child' | 'sibling') => {
      const anchor = sceneRef.current.elements.find((e) => !e.isDeleted && e.id === anchorId);
      if (!anchor || anchor.type === 'arrow' || anchor.type === 'line' || anchor.type === 'frame' || anchor.type === 'freedraw' || anchor.type === 'image' || anchor.locked) return;
      const activeMode = subAppToComplexityMode(resolveSceneSubApp(sceneRef.current));
      const activeTheme: 'light' | 'dark' =
        appTheme === 'dark' || sceneRef.current.appState.theme === 'dark' ? 'dark' : 'light';
      const { node, arrow } = spawnMindmapBranch(sceneRef.current.elements, anchor, relation, {
        workspaceMode: activeMode,
        theme: activeTheme,
      });
      const rawNext = [...sceneRef.current.elements, arrow, node];
      const nextEls = activeMode === 'workshop' ? rebalanceMindMapTree(rawNext, node.id) : rawNext;
      commitElements(nextEls, true, `Mindmap ${relation}`);
      setSelectedIds([node.id]);
      if (activeMode === 'workshop') {
        window.requestAnimationFrame(() => startInlineTextEditingRef.current(node.id, ''));
      }
      triggerToast(`Added ${relation} branch`);
    },
    [appTheme, commitElements, triggerToast]
  );

  const handleSpawnMindmap = useCallback(
    (relation: 'child' | 'sibling') => {
      if (selectedIds.length !== 1) return;
      handleSpawnMindmapForId(selectedIds[0], relation);
    },
    [handleSpawnMindmapForId, selectedIds]
  );

  const handleToggleSketchZenFocus = useCallback(() => {
    const nextZen = !sceneRef.current.appState.zenFocusActive;
    if (nextZen) {
      setShowStencilDrawer(false);
      setShowInspectorDrawer(false);
      setShowLayersPanel(false);
      setShowMainMenu(false);
    }
    onUpdateScene({
      ...sceneRef.current,
      appState: {
        ...sceneRef.current.appState,
        zenFocusActive: nextZen,
      },
    });
    triggerToast(
      nextZen
        ? 'Zen Focus ON — sidebars hidden (press Z, Alt+Z, or Esc to restore)'
        : 'Zen Focus OFF'
    );
  }, [onUpdateScene, triggerToast]);

  const handleSelectSketchBrushStyle = useCallback(
    (nextBrush: SketchBrushStyle) => {
      if (nextBrush === 'highlighter') {
        setTool('highlighter');
      } else {
        setTool('freedraw');
      }
      onUpdateScene({
        ...sceneRef.current,
        appState: {
          ...sceneRef.current.appState,
          sketchBrushStyle: nextBrush,
        },
      });
      triggerToast(
        nextBrush === 'fineliner'
          ? 'Brush: Fineliner Pen'
          : nextBrush === 'marker'
          ? 'Brush: Bold Marker'
          : nextBrush === 'calligraphy'
          ? 'Brush: Calligraphy Nib'
          : nextBrush === 'washi'
          ? 'Washi Tape'
          : 'Brush: Highlighter Marker'
      );
    },
    [onUpdateScene, triggerToast]
  );

  const handleApplySketchPalette = useCallback(
    (paletteId: SketchPaletteId) => {
      const basePalette = SKETCH_CURATED_PALETTES.find((p) => p.id === paletteId);
      if (!basePalette) return;
      const palette = resolveSketchPaletteForTheme(basePalette, effectiveTheme);
      const defaultFill = palette.fillSwatches[1]?.hex || palette.fillSwatches[0]?.hex || 'transparent';
      setStrokeColor(palette.defaultInk);
      setBackgroundColor(defaultFill);
      onSetAppTheme?.(palette.targetTheme);
      const fillChoices = palette.fillSwatches.filter((f) => f.hex !== 'transparent');
      const strokeChoices = palette.strokeSwatches;
      let shapeIdx = 0;
      const harmonizedElements = sceneRef.current.elements.map((el) => {
        if (el.isDeleted || el.locked || el.type === 'image') return el;
        if (el.type === 'text') {
          return { ...el, strokeColor: palette.defaultInk, textColor: palette.defaultInk, version: el.version + 1 };
        }
        if (el.type === 'freedraw') {
          return el.isHighlighter
            ? el
            : { ...el, strokeColor: palette.defaultInk, version: el.version + 1 };
        }
        if (el.type === 'arrow' || el.type === 'line') {
          return { ...el, strokeColor: palette.defaultInk, version: el.version + 1 };
        }
        const nextStroke = strokeChoices[shapeIdx % strokeChoices.length]?.hex || palette.defaultInk;
        const nextFill =
          el.backgroundColor === 'transparent'
            ? 'transparent'
            : fillChoices[shapeIdx % Math.max(1, fillChoices.length)]?.hex || defaultFill;
        shapeIdx += 1;
        return {
          ...el,
          strokeColor: nextStroke,
          backgroundColor: nextFill,
          textColor: palette.defaultInk,
          version: el.version + 1,
        };
      });
      commitElementsAndAppState(
        harmonizedElements,
        {
          sketchPaletteId: palette.id,
          viewBackgroundColor: palette.canvasBg,
          theme: palette.targetTheme,
          gridStyle: sceneRef.current.appState.gridStyle || 'dots',
        },
        `Apply ${palette.label} Palette`
      );
      triggerToast(`Applied "${palette.label}" palette`);
    },
    [commitElementsAndAppState, effectiveTheme, onSetAppTheme, triggerToast]
  );

  const handleApplySketchTemplate = useCallback(
    (templateId: CanvasTemplateId) => {
      const preview = instantiateCanvasTemplate(templateId);
      const currentVisible = sceneRef.current.elements.filter((el) => !el.isDeleted && !el.isHidden);
      const shouldReplace = currentVisible.length === 0;
      const offset = shouldReplace
        ? { offsetX: 0, offsetY: 0 }
        : computeNonOverlappingInsertOrigin(currentVisible, preview.elements);
      const inst = instantiateCanvasTemplate(templateId, {
        offset: { x: offset.offsetX, y: offset.offsetY },
      });
      const readyElements = effectiveTheme === 'dark' ? adaptElementsToDarkTheme(inst.elements, true) : inst.elements;
      const nextElements = shouldReplace
        ? readyElements
        : [...sceneRef.current.elements, ...readyElements];
      commitElements(nextElements, true, `Insert ${inst.defaultTitle}`);
      setSelectedIds(readyElements.map((el) => el.id));
      setTool('selection');
      const targetBounds = getSelectionBounds(readyElements, readyElements.map((e) => e.id));
      if (targetBounds) {
        const cw = containerRef.current?.clientWidth || viewportSize.width;
        const ch = containerRef.current?.clientHeight || viewportSize.height;
        const fitVp = computeFitBoundsViewport(targetBounds, cw, ch, 56);
        springViewportRef.current = snapSpringViewportImmediate(fitVp);
        onUpdateScene({
          ...sceneRef.current,
          elements: nextElements,
          appState: {
            ...sceneRef.current.appState,
            ...fitVp,
          },
        });
      }
      triggerToast(`Loaded "${inst.defaultTitle}"`);
    },
    [commitElements, effectiveTheme, onUpdateScene, triggerToast, viewportSize.height, viewportSize.width]
  );

  const handleBeautifySketch = useCallback(() => {
    const res = beautifySketchSelection(
      sceneRef.current.elements,
      selectedIds.length > 0 ? selectedIds : undefined
    );
    if (res.convertedCount === 0 && res.smoothedCount === 0) {
      triggerToast('No freehand strokes found to clean up');
      return;
    }
    commitElements(res.elements, true, 'Clean Up Sketch');
    setRecognizedShape(null);
    triggerToast(
      `Cleaned sketch: ${res.convertedCount} shape${res.convertedCount === 1 ? '' : 's'}, ${res.smoothedCount} stabilized stroke${res.smoothedCount === 1 ? '' : 's'}`
    );
  }, [commitElements, selectedIds, triggerToast]);

  const handleInsertLibraryKit = useCallback(
    (kit: LibraryComponent) => {
      if (!kit.elements.length) return;
      const xs = kit.elements.map((e) => e.x);
      const ys = kit.elements.map((e) => e.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...kit.elements.map((e) => e.x + e.width));
      const maxY = Math.max(...kit.elements.map((e) => e.y + e.height));
      const st = sceneRef.current.appState;
      const cw = containerRef.current?.clientWidth || viewportSize.width;
      const ch = containerRef.current?.clientHeight || viewportSize.height;
      const centerX = (cw / 2 - st.scrollX) / st.zoom;
      const centerY = (ch / 2 - st.scrollY) / st.zoom;
      const dx = Math.round(centerX - (maxX - minX) / 2 - minX);
      const dy = Math.round(centerY - (maxY - minY) / 2 - minY);
      const idMap = new Map<string, string>();
      const stamp = Date.now().toString(36);
      kit.elements.forEach((e, idx) => idMap.set(e.id, `kit_${stamp}_${idx}`));
      const cloned = kit.elements.map((e) => ({
        ...e,
        id: idMap.get(e.id) || e.id,
        x: e.x + dx,
        y: e.y + dy,
        startBinding: e.startBinding
          ? { ...e.startBinding, elementId: idMap.get(e.startBinding.elementId) || e.startBinding.elementId }
          : null,
        endBinding: e.endBinding
          ? { ...e.endBinding, elementId: idMap.get(e.endBinding.elementId) || e.endBinding.elementId }
          : null,
      }));
      const staggered = offsetElementsToPreventStacking(cloned, sceneRef.current.elements);
      commitElements([...sceneRef.current.elements, ...staggered], true, `Insert ${kit.name}`);
      setSelectedIds(staggered.map((e) => e.id));
      setTool('selection');
      triggerToast(`Inserted kit: ${kit.name}`);
    },
    [commitElements, triggerToast, viewportSize.height, viewportSize.width]
  );

  // Non-destructive 1-click "Load Sample Board" per mode — creates a fresh page tab so user work is never lost
  const handleLoadModeSamplePage = useCallback(
    (targetMode: WorkspaceTierMode) => {
      const spec: { templateId: CanvasTemplateId; pageName: string } =
        targetMode === 'sketch'
          ? { templateId: 'sketch-mobile-storyboard', pageName: 'Sketch Showcase' }
          : targetMode === 'workshop'
          ? { templateId: 'workshop-sprint-retro', pageName: 'Workshop Sprint Retro' }
          : { templateId: 'arch-microservices', pageName: 'Production VPC Mesh' };

      const inst = instantiateCanvasTemplate(spec.templateId);
      const readyElements = effectiveTheme === 'dark' ? adaptElementsToDarkTheme(inst.elements, true) : inst.elements;
      const syncedPages = boardPages.map((p) =>
        p.id === activePageId ? { ...p, elements: sceneRef.current.elements, guides: activeGuides } : p
      );
      const newPage: ScenePage = {
        id: `page_${targetMode}_${Date.now()}`,
        name: spec.pageName,
        elements: readyElements,
        guides: [],
      };
      const bounds = getSelectionBounds(readyElements, readyElements.map((e) => e.id));
      const cw = containerRef.current?.clientWidth || viewportSize.width;
      const ch = containerRef.current?.clientHeight || viewportSize.height;
      const fitVp = bounds ? computeFitBoundsViewport(bounds, cw, ch, 56) : { zoom: 1, scrollX: 80, scrollY: 40 };
      springViewportRef.current = snapSpringViewportImmediate(fitVp);
      setSelectedIds([]);
      setEditingElementId(null);
      setEditingTableCell(null);
      onUpdateScene({
        ...sceneRef.current,
        pages: [...syncedPages, newPage],
        activePageId: newPage.id,
        elements: readyElements,
        guides: [],
        appState: {
          ...sceneRef.current.appState,
          ...fitVp,
        },
        updatedAt: 'Just now',
      });
      triggerToast(`Loaded "${spec.pageName}" on a new page tab`);
    },
    [activeGuides, activePageId, boardPages, effectiveTheme, onUpdateScene, triggerToast, viewportSize.height, viewportSize.width]
  );

  // Workshop Facilitation Action Handlers (Timer, Dot-Voting, Private Brainstorm, Sticky Color Cycle, Auto-Cluster)
  const handleSelectWorkshopTimerPreset = useCallback((minutes: number) => {
    setWorkshopTimerPresetMin(minutes);
    setTimerRunning(false);
    setTimerSeconds(minutes * 60);
    collabRef.current?.sendTimerState({ running: false, secondsRemaining: minutes * 60 });
  }, []);

  const handleToggleWorkshopTimer = useCallback(() => {
    setTimerRunning((prev) => {
      const nextRunning = !prev;
      const nextSeconds = !prev && timerSeconds <= 0 ? workshopTimerPresetMin * 60 : timerSeconds;
      if (!prev && timerSeconds <= 0) {
        setTimerSeconds(nextSeconds);
      }
      collabRef.current?.sendTimerState({ running: nextRunning, secondsRemaining: nextSeconds });
      return nextRunning;
    });
  }, [timerSeconds, workshopTimerPresetMin]);

  const handleResetWorkshopTimer = useCallback(() => {
    setTimerRunning(false);
    const nextSeconds = workshopTimerPresetMin * 60;
    setTimerSeconds(nextSeconds);
    collabRef.current?.sendTimerState({ running: false, secondsRemaining: nextSeconds });
  }, [workshopTimerPresetMin]);

  const handleAddOneMinuteTimer = useCallback(() => {
    setTimerSeconds((prev) => {
      const nextSeconds = prev + 60;
      collabRef.current?.sendTimerState({ running: timerRunning, secondsRemaining: nextSeconds });
      return nextSeconds;
    });
    triggerToast('Added +1:00 to countdown timer');
  }, [timerRunning, triggerToast]);

  const updateAppState = useCallback(
    (patch: Partial<SceneDocument['appState']>) => {
      onUpdateScene({
        ...scene,
        appState: { ...scene.appState, ...patch },
      });
    },
    [onUpdateScene, scene]
  );

  const handleToggleWorkshopVoting = useCallback(() => {
    const nextActive = !votingSession.active;
    setArmedStamp(null);
    updateAppState({
      votingSession: { ...votingSession, active: nextActive },
    });
    triggerToast(
      nextActive
        ? `Dot-Voting ON — click cards to vote (${Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed)} left)`
        : 'Dot-Voting turned OFF'
    );
  }, [triggerToast, updateAppState, votingSession]);

  const handleChangeWorkshopVoteBudget = useCallback(
    (budget: number) => {
      updateAppState({
        votingSession: { ...votingSession, budgetPerUser: budget },
      });
      triggerToast(`Votes per person set to ${budget}`);
    },
    [triggerToast, updateAppState, votingSession]
  );

  const triggerVotingConfetti = useCallback(() => {
    const colors = ['#F59E0B', '#4F46E5', '#10B981', '#EC4899', '#38BDF8', '#F43F5E'];
    const now = Date.now();
    const pieces = Array.from({ length: 28 }, (_, idx) => ({
      id: `conf_${now}_${idx}`,
      leftPct: 12 + Math.round((idx / 27) * 76 + (Math.random() - 0.5) * 6),
      delayMs: (idx % 6) * 45,
      color: colors[idx % colors.length],
      dx: Math.round((Math.random() - 0.5) * 140),
      rot: Math.round((Math.random() - 0.5) * 320),
    }));
    setConfettiBursts(pieces);
    canvasAudio.play('clap');
    window.setTimeout(() => {
      const idSet = new Set(pieces.map((p) => p.id));
      setConfettiBursts((prev) => prev.filter((p) => !idSet.has(p.id)));
    }, 2300);
  }, []);

  const showStickyAuthors = !scene.appState.hideStickyAuthors;

  const handleToggleShowStickyAuthors = useCallback(() => {
    const nextHide = !sceneRef.current.appState.hideStickyAuthors;
    updateAppState({ hideStickyAuthors: nextHide });
    triggerToast(nextHide ? 'Sticky authors hidden' : 'Sticky authors shown');
  }, [triggerToast, updateAppState]);

  const animateElementsLayoutTransition = useCallback(
    (
      prevElements: ExcalidrawElement[],
      targetElements: ExcalidrawElement[],
      commitLabel: string,
      toastMessage: string
    ) => {
      if (layoutAnimRafRef.current) {
        window.cancelAnimationFrame(layoutAnimRafRef.current);
        layoutAnimRafRef.current = null;
      }
      const prevMap = new Map(prevElements.map((e) => [e.id, e]));
      const movedPairs = targetElements.filter((t) => {
        const p = prevMap.get(t.id);
        return p && (Math.abs(p.x - t.x) > 1 || Math.abs(p.y - t.y) > 1);
      });
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (movedPairs.length === 0 || reducedMotion) {
        commitElements(targetElements, true, commitLabel);
        triggerToast(toastMessage, {
          label: 'Undo',
          onAction: () => handleUndoRef.current(),
        });
        return;
      }
      const durationMs = 220;
      const startTime = performance.now();
      const step = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - rawT, 3);
        if (rawT < 1) {
          const interpolated = targetElements.map((t) => {
            const p = prevMap.get(t.id);
            if (!p) return t;
            return {
              ...t,
              x: p.x + (t.x - p.x) * eased,
              y: p.y + (t.y - p.y) * eased,
            };
          });
          applyLiveScenePatch({ elements: interpolated });
          layoutAnimRafRef.current = window.requestAnimationFrame(step);
        } else {
          layoutAnimRafRef.current = null;
          setLiveSceneOverride(null);
          commitElements(targetElements, true, commitLabel);
          triggerToast(toastMessage, {
            label: 'Undo',
            onAction: () => handleUndoRef.current(),
          });
        }
      };
      layoutAnimRafRef.current = window.requestAnimationFrame(step);
    },
    [applyLiveScenePatch, commitElements, triggerToast]
  );

  const handleCastDotVote = useCallback(
    (elId: string, delta: 1 | -1) => {
      const currEls = sceneRef.current.elements;
      const target = currEls.find((el) => el.id === elId && !el.isDeleted);
      if (!target || target.locked || target.shapeVariant === 'matrix-2x2') return;
      const session = sceneRef.current.appState.votingSession || DEFAULT_VOTING_SESSION;
      if (!session.active) return;
      const myMap = { ...(session.myVotesByElement || {}) };
      const myCurrentOnCard = myMap[elId] || 0;
      const totalVotesOnCard = target.voteDots?.length ?? target.votes ?? 0;

      if (delta < 0) {
        const canRemove = session.blindMode ? myCurrentOnCard > 0 : totalVotesOnCard > 0;
        if (!canRemove) return;
        const updated = applyDotVoteToElement(target, -1);
        if (myCurrentOnCard > 1) {
          myMap[elId] = myCurrentOnCard - 1;
        } else {
          delete myMap[elId];
        }
        const nextVotesUsed = Math.max(0, session.votesUsed - 1);
        commitElementsAndAppState(
          currEls.map((el) => (el.id === elId ? updated : el)),
          {
            votingSession: {
              ...session,
              votesUsed: nextVotesUsed,
              myVotesByElement: myMap,
            },
          },
          'Remove Dot Vote'
        );
        return;
      }

      if (session.votesUsed >= session.budgetPerUser) {
        triggerToast(
          `Vote budget reached (${session.budgetPerUser} dots) — Alt+Click to remove`
        );
        return;
      }
      const dotCol = DOT_VOTE_COLORS[session.votesUsed % DOT_VOTE_COLORS.length];
      const updated = applyDotVoteToElement(target, 1, dotCol);
      myMap[elId] = myCurrentOnCard + 1;
      const nextVotesUsed = session.votesUsed + 1;
      commitElementsAndAppState(
        currEls.map((el) => (el.id === elId ? updated : el)),
        {
          votingSession: {
            ...session,
            votesUsed: nextVotesUsed,
            myVotesByElement: myMap,
          },
        },
        'Add Dot Vote'
      );
      canvasAudio.play('pop');
    },
    [commitElementsAndAppState, triggerToast]
  );

  const handleEndVotingAndShowResults = useCallback(() => {
    if (workspaceMode === 'workshop' && votingSession.blindMode && !facilitatorMode) {
      triggerToast('Only the Facilitator can end and reveal Blind Voting results');
      return;
    }
    const ranked = rankWorkshopElementsByVotes(sceneRef.current.elements);
    updateAppState({
      votingSession: {
        ...votingSession,
        active: false,
        blindMode: false,
        showWinners: ranked.winnerIds.length > 0,
        winnerIds: ranked.winnerIds,
      },
    });
    setWorkshopHeaderPopover(null);
    setShowVotingResultsModal(true);
    if (ranked.winnerIds.length > 0) {
      triggerVotingConfetti();
    }
    triggerToast(
      ranked.winnerIds.length > 0
        ? `Voting ended — ${ranked.winnerIds.length} top choice${ranked.winnerIds.length > 1 ? 's' : ''} ranked`
        : 'Voting session ended'
    );
  }, [facilitatorMode, triggerToast, triggerVotingConfetti, updateAppState, votingSession, workspaceMode]);

  const handleHighlightTopVoted = useCallback(() => {
    if (workspaceMode === 'workshop' && votingSession.blindMode && !facilitatorMode) {
      triggerToast('Only the Facilitator can reveal and highlight Blind Voting winners');
      return;
    }
    const ranked = rankWorkshopElementsByVotes(sceneRef.current.elements);
    if (ranked.winnerIds.length === 0) {
      triggerToast('Cast at least 1 vote before highlighting winners');
      return;
    }
    commitElementsAndAppState(
      ranked.elements,
      {
        votingSession: {
          ...votingSession,
          blindMode: false,
          showWinners: true,
          winnerIds: ranked.winnerIds,
        },
      },
      'Group & Highlight Top Voted'
    );
    triggerVotingConfetti();
    triggerToast(`Grouped & highlighted ${ranked.winnerIds.length} top voted card${ranked.winnerIds.length > 1 ? 's' : ''}`);
  }, [commitElementsAndAppState, facilitatorMode, triggerToast, triggerVotingConfetti, votingSession, workspaceMode]);

  const handleResetWorkshopVotes = useCallback(() => {
    const cleared = sceneRef.current.elements.map((el) =>
      el.votes || el.voteDots?.length
        ? { ...el, votes: 0, voteDots: [], version: el.version + 1 }
        : el
    );
    commitElementsAndAppState(
      cleared,
      {
        votingSession: {
          ...DEFAULT_VOTING_SESSION,
          active: votingSession.active,
          blindMode: votingSession.blindMode,
          budgetPerUser: votingSession.budgetPerUser,
          prompt: votingSession.prompt,
          myVotesByElement: {},
        },
      },
      'Reset Votes'
    );
    setShowVotingResultsModal(false);
    triggerToast('Reset all dot votes', {
      label: 'Undo',
      onAction: () => handleUndoRef.current(),
    });
  }, [commitElementsAndAppState, triggerToast, votingSession]);

  const handleSendTopVotedToPlan = useCallback(() => {
    if (votingSession.blindMode && !facilitatorMode) {
      triggerToast('Wait for Facilitator to reveal votes before promoting to Plan');
      return;
    }
    const candidates = sceneRef.current.elements.filter(
      (el) => !el.isDeleted && (el.type === 'sticky' || el.type === 'rectangle' || isStickyElement(el))
    );
    const res = sendTopVotedToPlan(sceneRef.current, candidates, effectiveTheme);
    setShowVotingResultsModal(false);
    if (onOpenGeneratedScene) {
      onOpenGeneratedScene(res.newScene, 'plan');
      triggerToast(res.summary);
    } else {
      triggerToast('Generated Calque Plan board');
    }
  }, [effectiveTheme, facilitatorMode, onOpenGeneratedScene, triggerToast, votingSession.blindMode]);

  const handleAutoFixArchitectIssues = useCallback(() => {
    const activeEls = sceneRef.current.elements.filter((e) => !e.isDeleted);
    const fixRes = autoFixArchitectureIssues(
      activeEls,
      effectiveTheme,
      sceneRef.current.architectCustomRules,
      sceneRef.current.dismissedRuleIds
    );
    if (fixRes.fixedCount === 0) {
      triggerToast('All automated architecture verification checks already pass');
      return;
    }
    const deletedEls = sceneRef.current.elements.filter((e) => e.isDeleted);
    commitElements([...fixRes.nextElements, ...deletedEls], true, 'Auto-Fix Architecture Verification');
    triggerToast(
      `Auto-fixed ${fixRes.fixedCount} architecture issue${fixRes.fixedCount === 1 ? '' : 's'}: ${fixRes.appliedFixes[0] || 'Updated diagram'}`
    );
  }, [commitElements, effectiveTheme, triggerToast]);

  const handleRunSelectionAiAction = useCallback(
    async (action: SelectionAiActionKind) => {
      const currentScene = sceneRef.current;
      const activeIds = new Set(selectedIds);
      const activeSelected = currentScene.elements.filter(
        (el) => !el.isDeleted && activeIds.has(el.id)
      );
      if (activeSelected.length === 0) {
        triggerToast('Select one or more canvas elements first');
        return;
      }

      const activePool = currentScene.elements.filter((el) => !el.isDeleted);
      const { compactContext } = buildSelectionSummaryContext(
        activeSelected,
        activePool,
        workspaceMode
      );

      setSelectionAiLoading(action);
      let aiSpec: SelectionAiTransformSpec | null = null;
      let aiPowered = false;

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 6500);
      try {
        const resp = await authorizedFetch('/api/ai/selection-action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            action,
            workspaceMode,
            context: compactContext,
          }),
        });
        if (resp.status === 403) {
          const blocked = await resp.json().catch(() => null);
          triggerToast(
            blocked?.error || 'AI transform blocked by workspace security policy'
          );
          return;
        }
        if (resp.ok) {
          const data = await resp.json().catch(() => null);
          if (data?.ok && data?.transform) {
            aiSpec = data.transform as SelectionAiTransformSpec;
            aiPowered = Boolean(data.aiPowered);
          }
        }
      } catch {
        // Fall through cleanly to deterministic studio kernel transform
      } finally {
        window.clearTimeout(timeoutId);
        setSelectionAiLoading(null);
      }

      const latestScene = sceneRef.current;
      const latestPool = latestScene.elements.filter((el) => !el.isDeleted);
      const latestSelected = latestPool.filter((el) => activeIds.has(el.id));
      const res = applySelectionAiTransform({
        selectedElements: latestSelected.length > 0 ? latestSelected : activeSelected,
        allElements: latestPool,
        action,
        aiSpec,
        workspaceMode,
        theme: effectiveTheme,
      });

      if (action === 'promote-plan' && onOpenGeneratedScene) {
        const candidates = (latestSelected.length > 0 ? latestSelected : activeSelected).filter(
          (el) => el.type !== 'arrow' && el.type !== 'line'
        );
        const bridgeRes = sendTopVotedToPlan(
          latestScene,
          candidates.length > 0 ? candidates : activeSelected,
          effectiveTheme
        );
        const nextPlanScene = { ...bridgeRes.newScene };
        const basePlanState = nextPlanScene.studioData?.planState as
          | { squads?: Array<{ id: string }>; items?: unknown[]; [key: string]: unknown }
          | undefined;
        if (basePlanState) {
          const squads = Array.isArray(basePlanState.squads) ? basePlanState.squads : [];
          const refinedItems =
            res.promotedTasks.length > 0
              ? res.promotedTasks.map((task, idx) => {
                  const squad = squads[idx % Math.max(1, squads.length)];
                  return {
                    id: `pi_sel_${Date.now()}_${idx + 1}`,
                    key: `CAL-${201 + idx}`,
                    title: task.title,
                    description: task.description,
                    kind: idx === 0 ? ('epic' as const) : ('task' as const),
                    status: idx < 2 ? ('planned' as const) : ('backlog' as const),
                    priority: task.priority,
                    squadId: squad?.id || 'sq_core',
                    owner: idx % 2 === 0 ? 'Maya Lin' : 'Devon Park',
                    reporter: latestScene.author || 'Founder',
                    startWeek: Math.min(8, Math.floor(idx / 2) * 2),
                    durationWeeks: idx === 0 ? 3 : 2,
                    points: task.priority === 'p0' ? 8 : task.priority === 'p1' ? 5 : 3,
                    dependencies: [],
                    linkedBoardId: latestScene.id,
                  };
                })
              : basePlanState.items;
          nextPlanScene.studioData = {
            ...nextPlanScene.studioData,
            ...(latestScene.studioData?.suiteLinks
              ? { suiteLinks: latestScene.studioData.suiteLinks }
              : {}),
            planState: {
              ...basePlanState,
              items: refinedItems,
            },
          };
        }
        onOpenGeneratedScene(nextPlanScene, 'plan');
        triggerToast(`${aiPowered ? 'AI' : 'Local transform'} · ${res.summary}`);
        return;
      }

      const deletedEls = latestScene.elements.filter((el) => el.isDeleted);
      commitElements(
        [...res.nextElements, ...deletedEls],
        true,
        `Selection AI: ${action}`
      );
      if (res.createdIds.length > 0) {
        setSelectedIds(res.createdIds);
      }
      triggerToast(`${aiPowered ? 'AI' : 'Local transform'} · ${res.summary}`);
    },
    [commitElements, effectiveTheme, onOpenGeneratedScene, selectedIds, triggerToast, workspaceMode]
  );

  const handleTogglePrivateBrainstorm = useCallback(() => {
    if (workspaceMode === 'workshop' && privateBrainstormActive && !facilitatorMode) {
      triggerToast('Only the Facilitator can reveal Blind Brainstorm cards');
      return;
    }
    const next = !privateBrainstormActive;
    updateAppState({ privateBrainstormActive: next });
    triggerToast(
      next
        ? 'Blind Brainstorm ON — teammates’ sticky notes are masked until reveal'
        : 'All sticky notes revealed'
    );
  }, [facilitatorMode, privateBrainstormActive, triggerToast, updateAppState, workspaceMode]);

  const handleRevealAllBrainstorm = useCallback(() => {
    if (workspaceMode === 'workshop' && !facilitatorMode) {
      triggerToast('Only the Facilitator can reveal Blind Brainstorm cards');
      return;
    }
    updateAppState({ privateBrainstormActive: false });
    triggerToast('Revealed all brainstorm stickies');
  }, [facilitatorMode, triggerToast, updateAppState, workspaceMode]);

  const handleClusterStickiesBy = useCallback(
    (criterion: WorkshopClusterCriterion) => {
      const prevEls = sceneRef.current.elements;
      const res = sortOrClusterStickiesIntoSections(
        prevEls,
        selectedIds,
        criterion,
        appTheme || sceneRef.current.appState.theme || 'light'
      );
      if (res.movedCount === 0) {
        triggerToast('Add sticky notes to cluster');
        return;
      }
      const labelMap: Record<WorkshopClusterCriterion, string> = {
        color: 'Color',
        votes: 'Votes',
        author: 'Author',
        sentiment: 'Theme',
        tag: 'Tag',
      };
      animateElementsLayoutTransition(
        prevEls,
        res.elements,
        `Cluster Stickies by ${labelMap[criterion]}`,
        `Organized ${res.movedCount} stickies into ${res.clusterCount} ${labelMap[criterion].toLowerCase()} section${res.clusterCount > 1 ? 's' : ''}`
      );
    },
    [animateElementsLayoutTransition, appTheme, selectedIds, triggerToast]
  );

  const handleAutoClusterStickies = useCallback(() => {
    handleClusterStickiesBy('color');
  }, [handleClusterStickiesBy]);

  const handleToggleSectionCollapsed = useCallback(
    (sectionId: string) => {
      let nextCollapsed = false;
      const next = sceneRef.current.elements.map((el) => {
        if (el.id !== sectionId || el.type !== 'frame') return el;
        nextCollapsed = !el.sectionCollapsed;
        return { ...el, sectionCollapsed: nextCollapsed, version: el.version + 1 };
      });
      commitElements(next, true, nextCollapsed ? 'Hide Section Contents' : 'Reveal Section Contents');
      triggerToast(nextCollapsed ? 'Section contents hidden' : 'Section contents revealed');
    },
    [commitElements, triggerToast]
  );

  const handleToggleStickySize = useCallback(() => {
    const idSet = new Set(selectedIds);
    let toggled = 0;
    const next = sceneRef.current.elements.map((el) => {
      if (!idSet.has(el.id) || el.type !== 'sticky' || el.locked) return el;
      toggled++;
      const isWide = Math.abs(el.width) > 220;
      return {
        ...el,
        width: isWide ? 180 : 280,
        height: isWide ? 168 : 172,
        version: el.version + 1,
      };
    });
    if (toggled > 0) {
      commitElements(next, true, 'Toggle Sticky Size');
    }
  }, [commitElements, selectedIds]);

  const handleToggleStickyAuthor = useCallback(() => {
    const idSet = new Set(selectedIds);
    let changed = 0;
    const next = sceneRef.current.elements.map((el) => {
      if (!idSet.has(el.id) || el.type !== 'sticky' || el.locked) return el;
      changed++;
      const nextHide = !el.hideAuthor;
      return {
        ...el,
        hideAuthor: nextHide,
        authorName: el.authorName || currentUserName || 'Facilitator',
        version: el.version + 1,
      };
    });
    if (changed > 0) {
      commitElements(next, true, 'Toggle Sticky Author');
    }
  }, [commitElements, currentUserName, selectedIds]);

  const handleSelectStickyPalette = useCallback(
    (spec: WorkshopStickyColorSpec) => {
      const idSet = new Set(selectedIds);
      const isDarkMode = (appTheme || sceneRef.current.appState.theme || 'light') === 'dark';
      const next = sceneRef.current.elements.map((el) => {
        if (!idSet.has(el.id) || el.type !== 'sticky' || el.locked) return el;
        return {
          ...el,
          backgroundColor: isDarkMode ? spec.darkBg : spec.lightBg,
          strokeColor: isDarkMode ? spec.darkStroke : spec.lightStroke,
          textColor: isDarkMode ? spec.darkText : spec.lightText,
          version: el.version + 1,
        };
      });
      commitElements(next, true, `Sticky Color → ${spec.label}`);
    },
    [appTheme, commitElements, selectedIds]
  );

  const handleSelectSectionPalette = useCallback(
    (spec: WorkshopSectionColorSpec) => {
      const idSet = new Set(selectedIds);
      const isDarkMode = (appTheme || sceneRef.current.appState.theme || 'light') === 'dark';
      const next = sceneRef.current.elements.map((el) => {
        if (!idSet.has(el.id) || el.type !== 'frame' || el.locked) return el;
        return {
          ...el,
          backgroundColor: isDarkMode ? spec.darkBg : spec.lightBg,
          strokeColor: isDarkMode ? spec.darkBorder : spec.lightBorder,
          textColor: isDarkMode ? spec.darkText : spec.lightText,
          version: el.version + 1,
        };
      });
      commitElements(next, true, `Section Theme → ${spec.label}`);
    },
    [appTheme, commitElements, selectedIds]
  );

  const handleSummarizeWorkshop = useCallback(() => {
    const summary = summarizeWorkshopStickiesLocally(sceneRef.current.elements, selectedIds);
    if (summary.stickyCount === 0) {
      triggerToast('Add sticky notes before summarizing');
      return;
    }
    setWorkshopSummaryCard(summary);
    triggerToast(`Synthesized ${summary.stickyCount} stickies`);
  }, [selectedIds, triggerToast]);

  const handleTriggerEmoteBurst = useCallback((emoji: string, fromRemote = false) => {
    const now = Date.now();
    const particles = Array.from({ length: 7 }, (_, idx) => ({
      id: `emote_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      emoji,
      leftPct: 36 + Math.round(Math.random() * 28),
      driftPx: Math.round((Math.random() - 0.5) * 84),
    }));
    setEmoteBursts((prev) => [...prev.slice(-28), ...particles]);
    if (!fromRemote) {
      collabRef.current?.sendEmote(emoji);
    }
    window.setTimeout(() => {
      const ids = new Set(particles.map((p) => p.id));
      setEmoteBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1900);
  }, []);
  triggerEmoteBurstLocalRef.current = (emoji: string) => handleTriggerEmoteBurst(emoji, true);

  const handleTriggerLocalHighFive = useCallback(() => {
    const burst = generateHighFiveBurst(`hf_${Date.now()}`, 50);
    setEmoteBursts((prev) => [...prev.slice(-24), ...burst]);
    canvasAudio.play('clap');
    collabRef.current?.sendEmote('🙏');
    triggerToast('High Five! Keep collaborating');
    window.setTimeout(() => {
      const ids = new Set(burst.map((p) => p.id));
      setEmoteBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1900);
  }, [triggerToast]);

  const handleCycleSelectedStickyColor = useCallback(() => {
    const idSet = new Set(selectedIds);
    let cycled = 0;
    const next = sceneRef.current.elements.map((el) => {
      if (idSet.has(el.id) && el.type === 'sticky') {
        cycled++;
        return cycleStickyColor(el, effectiveTheme);
      }
      return el;
    });
    if (cycled > 0) {
      commitElements(next, true, 'Cycle Sticky Color');
    }
  }, [commitElements, effectiveTheme, selectedIds]);

  const handleConvertRecognizedShape = useCallback(() => {
    if (!recognizedShape) return;
    const next = scene.elements.map((el) =>
      el.id === recognizedShape.sourceId
        ? { ...recognizedShape.result.element, id: el.id }
        : el
    );
    commitElements(next, true, `Clean → ${recognizedShape.result.label}`);
    setSelectedIds([recognizedShape.sourceId]);
    setRecognizedShape(null);
    triggerToast(`Converted sketch into crisp ${recognizedShape.result.label}`);
  }, [recognizedShape, scene.elements, commitElements, triggerToast]);

  const handleUndo = useCallback(() => {
    const result = undoHistory(historyState, scene.elements);
    if (!result.snapshot) return;
    setHistoryState(result.state);
    onUpdateScene({ ...scene, elements: result.snapshot, updatedAt: 'Just now' });
    collabRef.current?.sendElements(result.snapshot);
  }, [historyState, onUpdateScene, scene]);
  handleUndoRef.current = handleUndo;

  const handleRedo = useCallback(() => {
    const result = redoHistory(historyState, scene.elements);
    if (!result.snapshot) return;
    setHistoryState(result.state);
    onUpdateScene({ ...scene, elements: result.snapshot, updatedAt: 'Just now' });
    collabRef.current?.sendElements(result.snapshot);
  }, [historyState, onUpdateScene, scene]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - scene.appState.scrollX) / scene.appState.zoom,
        y: (sy - scene.appState.scrollY) / scene.appState.zoom,
      };
    },
    [scene.appState.scrollX, scene.appState.scrollY, scene.appState.zoom]
  );

  const worldToScreen = useCallback(
    (worldPt: Point): Point => ({
      x: worldPt.x * scene.appState.zoom + scene.appState.scrollX,
      y: worldPt.y * scene.appState.zoom + scene.appState.scrollY,
    }),
    [scene.appState.scrollX, scene.appState.scrollY, scene.appState.zoom]
  );

  const canvasCenterWorld = useMemo<Point>(
    () => ({
      x: (viewportSize.width / 2 - scene.appState.scrollX) / scene.appState.zoom,
      y: (viewportSize.height / 2 - scene.appState.scrollY) / scene.appState.zoom,
    }),
    [viewportSize.width, viewportSize.height, scene.appState.scrollX, scene.appState.scrollY, scene.appState.zoom]
  );

  const allPageElements = useMemo(
    () => sanitizeSceneElements(scene.elements).filter((e) => !e.isDeleted),
    [scene.elements]
  );

  const hiddenSectionIds = useMemo(
    () => getHiddenSectionChildIds(sanitizeSceneElements(scene.elements)),
    [scene.elements]
  );

  const visibleElements = useMemo(
    () => sanitizeSceneElements(scene.elements).filter((e) => !e.isDeleted && !e.isHidden && !hiddenSectionIds.has(e.id)),
    [scene.elements, hiddenSectionIds]
  );

  const spatialIndex = useMemo(() => {
    const idx = new CanvasSpatialIndex();
    idx.rebuild(visibleElements);
    return idx;
  }, [visibleElements]);

  const { inViewportElements } = useCanvasViewportCuller({
    elements: visibleElements,
    scrollX: scene.appState.scrollX,
    scrollY: scene.appState.scrollY,
    zoom: scene.appState.zoom,
    viewportWidth: viewportSize.width,
    viewportHeight: viewportSize.height,
    selectedElementIds: selectedIds,
    spatialIndex,
  });

  const handleToggleElementHidden = useCallback(
    (elementId: string) => {
      const next = sceneRef.current.elements.map((item) =>
        item.id === elementId ? { ...item, isHidden: !item.isHidden, version: item.version + 1 } : item
      );
      commitElements(next, true, 'Toggle Layer Visibility');
      setSelectedIds((prev) => prev.filter((id) => id !== elementId));
    },
    [commitElements]
  );

  const handleToggleElementLockedById = useCallback(
    (elementId: string) => {
      const target = sceneRef.current.elements.find((item) => item.id === elementId);
      if (!target) return;
      if (
        workspaceMode === 'workshop' &&
        !canUserUnlockElement(target, {
          id: 'local',
          name: currentUserName || 'Participant',
          isFacilitator: facilitatorMode,
          isOwner: facilitatorMode,
        })
      ) {
        triggerToast('Protected by Facilitator Lock — switch to Facilitator Mode to unlock.');
        return;
      }
      const next = sceneRef.current.elements.map((item) =>
        item.id === elementId
          ? {
              ...item,
              locked: !item.locked,
              facilitatorLocked: item.locked ? false : item.facilitatorLocked,
              version: item.version + 1,
            }
          : item
      );
      commitElements(next, true, 'Toggle Layer Lock');
    },
    [commitElements, currentUserName, facilitatorMode, triggerToast, workspaceMode]
  );

  const handleDeleteElementById = useCallback(
    (elementId: string) => {
      const target = sceneRef.current.elements.find((item) => item.id === elementId);
      if (target && (target.locked || target.facilitatorLocked)) {
        triggerToast(
          target.facilitatorLocked
            ? 'Protected by Facilitator Lock — cannot delete'
            : 'Unlock element before deleting'
        );
        return;
      }
      const next = sceneRef.current.elements.map((item) =>
        item.id === elementId ? { ...item, isDeleted: true, version: item.version + 1 } : item
      );
      commitElements(next, true, 'Delete Layer');
      setSelectedIds((prev) => prev.filter((id) => id !== elementId));
    },
    [commitElements, triggerToast]
  );

  const frames = useMemo(
    () =>
      visibleElements
        .filter((e) => e.type === 'frame')
        .sort((a, b) => (a.slideOrder || 0) - (b.slideOrder || 0)),
    [visibleElements]
  );

  const selectedElements = useMemo(
    () => visibleElements.filter((e) => selectedIds.includes(e.id)),
    [visibleElements, selectedIds]
  );

  // Stage 1 Architect Derived State: DSL, Live Filters, Playable Flows, Verification & Drill-Down
  const archDslCode = scene.architectDslCode ?? DEFAULT_ARCHITECT_DSL;
  const archDslOverrides = scene.architectDslOverrides ?? {};
  const archFlows = scene.architectFlows ?? [];
  const activeArchFlow: ArchitectFlowDefinition | null = useMemo(
    () => archFlows.find((f) => f.id === activeFlowId) || archFlows[0] || null,
    [archFlows, activeFlowId]
  );
  const activeArchFlowStep = useMemo(() => {
    if (!showArchFlowPlayer || !activeArchFlow) return null;
    return activeArchFlow.steps[activeFlowStepIndex] || null;
  }, [showArchFlowPlayer, activeArchFlow, activeFlowStepIndex]);

  const archFilterResult = useMemo(
    () => computeMapFilterVisibility(allPageElements, archMapFilters),
    [allPageElements, archMapFilters]
  );

  const archBlastRadius = useMemo(
    () =>
      archBlastRadiusFocusId
        ? computeBlastRadius(allPageElements, archBlastRadiusFocusId)
        : null,
    [allPageElements, archBlastRadiusFocusId]
  );

  const archVerifyOpenIssueCount = useMemo(() => {
    if (workspaceMode !== 'pro') return 0;
    const findings = evaluateAllVerificationRules(
      allPageElements,
      scene.architectCustomRules ?? DEFAULT_ARCHITECT_TEAM_RULES,
      scene.dismissedRuleIds ?? []
    );
    return findings.filter((f) => !f.dismissed && f.status !== 'pass').length;
  }, [workspaceMode, allPageElements, scene.architectCustomRules, scene.dismissedRuleIds]);

  const archInspectedRecordElement = useMemo(
    () =>
      archInspectedRecordId
        ? allPageElements.find((e) => e.id === archInspectedRecordId) || null
        : null,
    [archInspectedRecordId, allPageElements]
  );

  const archDrillBreadcrumbs = useMemo(() => {
    const trail = archDrillTrail.length > 0 ? archDrillTrail : [activePageId];
    const pageCrumbs = trail
      .map((pid) => {
        const p = boardPages.find((page) => page.id === pid);
        return p ? { id: p.id, name: p.name } : null;
      })
      .filter((x): x is { id: string; name: string } => Boolean(x));
    const c4Crumbs = archC4DrillStack.map((step) => ({
      id: `c4:${step.id}`,
      name: step.name,
    }));
    return [...pageCrumbs, ...c4Crumbs];
  }, [archDrillTrail, archC4DrillStack, activePageId, boardPages]);

  const archHoveredErdLineage = useMemo(() => {
    if (!hoveredErdCell || workspaceMode !== 'pro') return null;
    const hoveredTable = allPageElements.find((e) => e.id === hoveredErdCell.tableId);
    if (!hoveredTable) return null;
    const hoveredColLower = hoveredErdCell.columnName.trim().toLowerCase();
    const highlightedColsByTable = new Map<string, Set<string>>();
    highlightedColsByTable.set(hoveredTable.id, new Set([hoveredColLower]));
    const connectedArrowIds = new Set<string>();
    const connectedTableIds = new Set<string>([hoveredTable.id]);

    for (const el of allPageElements) {
      if (el.isDeleted || (el.type !== 'arrow' && el.type !== 'line')) continue;
      const sb = el.startBinding;
      const eb = el.endBinding;
      if (!sb || !eb) continue;
      const matchesStart =
        sb.elementId === hoveredTable.id &&
        (!sb.columnName || sb.columnName.trim().toLowerCase() === hoveredColLower);
      const matchesEnd =
        eb.elementId === hoveredTable.id &&
        (!eb.columnName || eb.columnName.trim().toLowerCase() === hoveredColLower);
      if (!matchesStart && !matchesEnd) continue;

      connectedArrowIds.add(el.id);
      connectedTableIds.add(sb.elementId);
      connectedTableIds.add(eb.elementId);
      if (matchesStart) {
        const targetCol = eb.columnName?.trim().toLowerCase();
        if (targetCol) {
          if (!highlightedColsByTable.has(eb.elementId)) highlightedColsByTable.set(eb.elementId, new Set());
          highlightedColsByTable.get(eb.elementId)!.add(targetCol);
        }
      }
      if (matchesEnd) {
        const sourceCol = sb.columnName?.trim().toLowerCase();
        if (sourceCol) {
          if (!highlightedColsByTable.has(sb.elementId)) highlightedColsByTable.set(sb.elementId, new Set());
          highlightedColsByTable.get(sb.elementId)!.add(sourceCol);
        }
      }
    }

    return {
      hoveredTableId: hoveredTable.id,
      hoveredColLower,
      highlightedColsByTable,
      connectedArrowIds,
      connectedTableIds,
    };
  }, [hoveredErdCell, allPageElements, workspaceMode]);

  const handleStepUpArchDrill = useCallback(() => {
    if (archC4DrillStack.length > 0) {
      const last = archC4DrillStack[archC4DrillStack.length - 1];
      setArchC4DrillStack((prev) => prev.slice(0, -1));
      onUpdateScene({
        ...sceneRef.current,
        c4Level: last.prevLevel,
        updatedAt: 'Just now',
      });
      triggerToast(`Stepped up to C4 ${last.prevLevel}`);
      return;
    }
    if (archDrillTrail.length > 1) {
      const nextTrail = archDrillTrail.slice(0, -1);
      const targetPageId = nextTrail[nextTrail.length - 1];
      setArchDrillTrail(nextTrail);
      setArchInspectedRecordId(null);
      handleSelectPage(targetPageId);
      return;
    }
    if ((sceneRef.current.c4Level || 'L2') !== 'L2') {
      const nextLvl = sceneRef.current.c4Level === 'L3' ? 'L2' : 'L2';
      onUpdateScene({
        ...sceneRef.current,
        c4Level: nextLvl,
        updatedAt: 'Just now',
      });
      triggerToast(`Stepped to C4 ${nextLvl}`);
    }
  }, [archC4DrillStack, archDrillTrail, handleSelectPage, onUpdateScene, triggerToast]);

  const handleSyncSchemaToAtlas = useCallback(() => {
    const res = promoteBoardToAtlas(sceneRef.current, effectiveTheme);
    if (onOpenGeneratedScene) {
      onOpenGeneratedScene(res.newScene, 'atlas');
    } else {
      onUpdateScene(res.newScene);
    }
    triggerToast(res.summary);
  }, [effectiveTheme, onOpenGeneratedScene, onUpdateScene, triggerToast]);

  useEffect(() => {
    if (!isFlowAutoPlaying || !showArchFlowPlayer || !activeArchFlow || activeArchFlow.steps.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveFlowStepIndex((prev) => (prev + 1) % activeArchFlow.steps.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [isFlowAutoPlaying, showArchFlowPlayer, activeArchFlow]);

  // Follow spotlighted collaborator camera when enabled
  useEffect(() => {
    if (!spotlightPeerId || !followSpotlight) return;
    const myId = collabRef.current?.getClientId();
    if (spotlightPeerId === myId) return;
    const peer = remotePeers.find((p) => p.clientId === spotlightPeerId);
    if (!peer || (peer.x === 0 && peer.y === 0)) return;
    const cw = containerRef.current?.clientWidth || viewportSize.width;
    const ch = containerRef.current?.clientHeight || viewportSize.height;
    const z = sceneRef.current.appState.zoom;
    updateAppState({
      scrollX: Math.round(cw / 2 - peer.x * z),
      scrollY: Math.round(ch / 2 - peer.y * z),
    });
  }, [spotlightPeerId, followSpotlight, remotePeers, viewportSize.width, viewportSize.height, updateAppState]);

  // Apply ?page= and ?section= deep-link focus on mount
  const didDeepLinkRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || didDeepLinkRef.current === scene.id) return;
    const params = new URLSearchParams(window.location.search);
    const pageParam = params.get('page');
    const sectionParam = params.get('section');
    if (!pageParam && !sectionParam) return;
    didDeepLinkRef.current = scene.id;
    if (pageParam && pageParam !== activePageId && boardPages.some((p) => p.id === pageParam && !p.isDivider)) {
      handleSelectPage(pageParam);
    }
    if (sectionParam) {
      const targetSec = sceneRef.current.elements.find((e) => !e.isDeleted && e.id === sectionParam);
      if (targetSec) {
        setSelectedIds([targetSec.id]);
        const b = getNormalizedBounds(targetSec);
        const cw = canvasRef.current?.clientWidth || window.innerWidth || 1200;
        const ch = canvasRef.current?.clientHeight || window.innerHeight || 760;
        const z = sceneRef.current.appState.zoom || 1;
        updateAppState({
          scrollX: Math.round(cw / 2 - b.centerX * z),
          scrollY: Math.round(ch / 2 - b.centerY * z),
        });
        triggerToast(`Focused section "${targetSec.frameName || 'Section'}"`);
      }
    }
  }, [scene.id, activePageId, boardPages, handleSelectPage, updateAppState, triggerToast]);

  // Real-time WebRTC Audio & Screen Share Signaling + Media Manager
  useEffect(() => {
    if (!spotlightPeerId) return;
    const myId = collabRef.current?.getClientId();
    if (spotlightPeerId === myId) return;
    collabRef.current?.sendFollowState(followSpotlight);
  }, [spotlightPeerId, followSpotlight]);

  const fetchRtcIceConfig = useCallback(async () => {
    try {
      const resp = await fetch('/api/rtc/ice-servers');
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        iceServers?: RTCIceServer[];
        turnConfigured?: boolean;
      };
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        rtcIceServersRef.current = data.iceServers;
      }
      setRtcTurnConfigured(Boolean(data.turnConfigured));
    } catch {
      // fall back to default public STUN server
    }
  }, []);

  useEffect(() => {
    if (showAudioHuddlePopover) {
      void fetchRtcIceConfig();
    }
  }, [showAudioHuddlePopover, fetchRtcIceConfig]);

  const closeAllRtcPeers = useCallback(() => {
    rtcConnectionsRef.current.forEach((pc) => pc.close());
    rtcConnectionsRef.current.clear();
    setRtcPeerCount(0);
  }, []);

  const createRtcPeerConnection = useCallback(
    (peerId: string): RTCPeerConnection | null => {
      if (typeof RTCPeerConnection === 'undefined') return null;
      const existing = rtcConnectionsRef.current.get(peerId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({
        iceServers: rtcIceServersRef.current,
      });
      localAudioStreamRef.current?.getTracks().forEach((track) => {
        pc.addTrack(track, localAudioStreamRef.current!);
      });
      localScreenStreamRef.current?.getTracks().forEach((track) => {
        pc.addTrack(track, localScreenStreamRef.current!);
      });
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          collabRef.current?.sendRtcSignal({
            type: 'rtc:ice',
            targetClientId: peerId,
            candidate: ev.candidate.toJSON(),
          });
        }
      };
      pc.ontrack = (ev) => {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.srcObject = ev.streams[0] || new MediaStream([ev.track]);
      };
      rtcConnectionsRef.current.set(peerId, pc);
      setRtcPeerCount(rtcConnectionsRef.current.size);
      return pc;
    },
    []
  );

  handleIncomingRtcSignalRef.current = (signal: RemoteRtcSignal) => {
    const myId = collabRef.current?.getClientId();
    if (signal.targetClientId && signal.targetClientId !== myId) return;
    if (signal.type === 'rtc:offer' && signal.sdp) {
      const pc = createRtcPeerConnection(signal.fromClientId);
      if (!pc) return;
      void (async () => {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp!));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          collabRef.current?.sendRtcSignal({
            type: 'rtc:answer',
            targetClientId: signal.fromClientId,
            sdp: pc.localDescription?.toJSON() || answer,
          });
        } catch (err) {
          setRtcMediaStatus(
            `WebRTC offer warning: ${err instanceof Error ? err.message : 'negotiation failed'}`
          );
        }
      })();
    } else if (signal.type === 'rtc:answer' && signal.sdp) {
      const pc = rtcConnectionsRef.current.get(signal.fromClientId);
      if (pc) {
        void pc.setRemoteDescription(new RTCSessionDescription(signal.sdp)).catch((err) => {
          setRtcMediaStatus(
            `WebRTC answer warning: ${err instanceof Error ? err.message : 'state mismatch'}`
          );
        });
      }
    } else if (signal.type === 'rtc:ice' && signal.candidate) {
      const pc = rtcConnectionsRef.current.get(signal.fromClientId);
      if (pc) {
        void pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch((err) => {
          console.warn('[rtc] ICE candidate warning:', err);
        });
      }
    } else if (signal.type === 'rtc:media-state') {
      setRtcMediaStatus(
        `${signal.fromName || 'Teammate'} ${signal.screenSharing ? 'is sharing screen' : signal.audioMuted ? 'muted mic' : 'joined audio huddle'}`
      );
    }
  };

  const handleToggleHuddleAudio = useCallback(async () => {
    if (localMediaActive && localAudioStreamRef.current) {
      const nextMuted = !audioMuted;
      localAudioStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
      setAudioMuted(nextMuted);
      collabRef.current?.sendRtcSignal({
        type: 'rtc:media-state',
        audioMuted: nextMuted,
        screenSharing,
      });
      setRtcMediaStatus(nextMuted ? 'Mic muted in live huddle' : 'Live microphone active');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setRtcMediaStatus('Microphone media API unavailable in this browser context');
      triggerToast('Microphone unavailable in this browser context');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localAudioStreamRef.current = stream;
      setLocalMediaActive(true);
      setAudioMuted(false);
      setRtcMediaStatus(`Live audio connected (${remotePeers.length + 1} in room)`);
      collabRef.current?.sendRtcSignal({
        type: 'rtc:media-state',
        audioMuted: false,
        screenSharing,
      });
      for (const peer of remotePeers) {
        const pc = createRtcPeerConnection(peer.clientId);
        if (pc) {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          collabRef.current?.sendRtcSignal({
            type: 'rtc:offer',
            targetClientId: peer.clientId,
            sdp: pc.localDescription?.toJSON() || offer,
          });
        }
      }
      triggerToast('Joined live WebRTC audio huddle');
    } catch (err) {
      const isNotFound = err instanceof Error && (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError');
      const isDenied = err instanceof Error && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      const msg = isNotFound ? 'No microphone hardware detected' : isDenied ? 'Microphone permission declined' : 'Audio input unavailable';
      setRtcMediaStatus(`Audio fallback: ${msg}`);
      if (!isNotFound) {
        triggerToast(`Huddle audio: ${msg}`);
      }
    }
  }, [localMediaActive, audioMuted, screenSharing, remotePeers, createRtcPeerConnection, triggerToast]);

  const handleToggleHuddleScreen = useCallback(async () => {
    if (screenSharing && localScreenStreamRef.current) {
      localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current = null;
      setScreenSharing(false);
      setRtcMediaStatus('Stopped screen sharing');
      collabRef.current?.sendRtcSignal({
        type: 'rtc:media-state',
        audioMuted,
        screenSharing: false,
      });
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setRtcMediaStatus('Screen sharing API unavailable in this browser');
      triggerToast('Screen sharing unavailable in this browser');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      localScreenStreamRef.current = stream;
      setScreenSharing(true);
      setRtcMediaStatus('Screen share stream active');
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        localScreenStreamRef.current = null;
        setScreenSharing(false);
      });
      collabRef.current?.sendRtcSignal({
        type: 'rtc:media-state',
        audioMuted,
        screenSharing: true,
      });
      triggerToast('Started screen sharing in room');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Screen share permission denied';
      setRtcMediaStatus(`Screen share fallback: ${msg}`);
      triggerToast(`Screen share unavailable: ${msg}`);
    }
  }, [screenSharing, audioMuted, triggerToast]);

  const handleLeaveAudioHuddle = useCallback(() => {
    localAudioStreamRef.current?.getTracks().forEach((t) => t.stop());
    localScreenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localAudioStreamRef.current = null;
    localScreenStreamRef.current = null;
    closeAllRtcPeers();
    setLocalMediaActive(false);
    setScreenSharing(false);
    setAudioMuted(false);
    setRtcMediaStatus('Left live WebRTC huddle');
    setShowAudioHuddlePopover(false);
  }, [closeAllRtcPeers]);

  const handleToggleSpotlight = useCallback(() => {
    const myId = collabRef.current?.getClientId() || 'local_facilitator';
    const nextSpotlight = spotlightPeerId === myId ? null : myId;
    setSpotlightPeerId(nextSpotlight);
    setSpotlightLeaderName(nextSpotlight ? currentUserName || 'Facilitator' : '');
    if (!nextSpotlight) {
      setSpotlightFollowerCount(0);
    }
    collabRef.current?.sendSpotlight(Boolean(nextSpotlight));
    triggerToast(nextSpotlight ? 'Spotlight ON — participants follow your viewport' : 'Spotlight turned OFF');
  }, [spotlightPeerId, currentUserName, triggerToast]);

  const handleSummonAll = useCallback(() => {
    const center = canvasCenterWorld;
    collabRef.current?.sendSummonAll(center.x, center.y, sceneRef.current.appState.zoom, activePageId);
    try {
      broadcastChannelRef.current?.postMessage({
        type: 'facilitation:summon',
        fromName: currentUserName || 'Facilitator',
        x: center.x,
        y: center.y,
        zoom: sceneRef.current.appState.zoom,
        pageId: activePageId,
      });
    } catch {
      // ignore broadcast fallback errors
    }
    triggerToast('Summoned all participants to your viewport');
  }, [canvasCenterWorld, activePageId, currentUserName, triggerToast]);

  const handleTakeLead = useCallback(() => {
    const myId = collabRef.current?.getClientId() || 'local_facilitator';
    setSpotlightPeerId(myId);
    setSpotlightLeaderName(currentUserName || 'You');
    collabRef.current?.sendTakeLead();
    triggerToast('You took the lead in Spotlight');
  }, [currentUserName, triggerToast]);

  const pushCaptionEntry = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const entry: HuddleCaptionEntry = {
        id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        speaker: currentUserName || 'Facilitator',
        text: clean.slice(0, 240),
        timestamp,
        createdAt: Date.now(),
      };
      setHuddleCaptions((prev) => [...prev.slice(-79), entry]);
      collabRef.current?.sendHuddleCaption(entry);
      try {
        broadcastChannelRef.current?.postMessage({ type: 'rtc:caption', caption: entry });
      } catch {
        // ignore
      }
    },
    [currentUserName]
  );

  const handleToggleCaptions = useCallback(() => {
    if (captionsEnabled) {
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      setCaptionsEnabled(false);
      setRtcMediaStatus('Live captions paused');
      return;
    }
    setCaptionsEnabled(true);
    const SpeechRecognitionCtor =
      typeof window !== 'undefined'
        ? (
            window as unknown as {
              SpeechRecognition?: new () => {
                continuous: boolean;
                interimResults: boolean;
                lang: string;
                onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
                onerror: (() => void) | null;
                onend: (() => void) | null;
                start: () => void;
                stop: () => void;
              };
              webkitSpeechRecognition?: new () => {
                continuous: boolean;
                interimResults: boolean;
                lang: string;
                onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
                onerror: (() => void) | null;
                onend: (() => void) | null;
                start: () => void;
                stop: () => void;
              };
            }
          ).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          } }).webkitSpeechRecognition
        : undefined;

    if (SpeechRecognitionCtor) {
      try {
        const rec = new SpeechRecognitionCtor();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = 'en-US';
        rec.onresult = (ev) => {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (res && (res.isFinal === undefined || res.isFinal)) {
              const transcript = res[0]?.transcript || '';
              if (transcript.trim()) pushCaptionEntry(transcript);
            }
          }
        };
        rec.onerror = () => {
          setRtcMediaStatus('Live captions active (type notes or connect mic)');
        };
        rec.start();
        speechRecRef.current = rec;
        setRtcMediaStatus('Live speech-to-text captions active');
        return;
      } catch {
        // gracefully fall back to manual live caption log
      }
    }
    setRtcMediaStatus('Live captions active — type quick notes below');
  }, [captionsEnabled, pushCaptionEntry]);

  const handleSubmitManualCaption = useCallback(() => {
    if (!captionDraft.trim()) return;
    if (!captionsEnabled) setCaptionsEnabled(true);
    pushCaptionEntry(captionDraft);
    setCaptionDraft('');
  }, [captionDraft, captionsEnabled, pushCaptionEntry]);

  const handleAddTranscriptSticky = useCallback(() => {
    const formatted = formatHuddleTranscriptExport(scene.title, huddleCaptions);
    const sticky = {
      ...createSmartStickyElement(canvasCenterWorld, effectiveTheme, {
        text: formatted.slice(0, 650),
        authorName: 'Huddle Transcript',
        colorId: 'sky',
      }),
      width: 310,
      height: 230,
      x: Math.round(canvasCenterWorld.x - 155),
      y: Math.round(canvasCenterWorld.y - 115),
    };
    commitElements([...sceneRef.current.elements, sticky], true, 'Add Huddle Transcript Sticky');
    setSelectedIds([sticky.id]);
    triggerToast('Added Huddle transcript card to board');
  }, [scene.title, huddleCaptions, canvasCenterWorld, effectiveTheme, commitElements, triggerToast]);

  const handleDownloadTranscriptTxt = useCallback(() => {
    const content = formatHuddleTranscriptExport(scene.title, huddleCaptions);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(scene.title || 'workshop').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-transcript.txt`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast('Downloaded Huddle transcript (.txt)');
  }, [scene.title, huddleCaptions, triggerToast]);

  const handleLaunchBreakoutRooms = useCallback(
    (groups: BreakoutGroup[], promptTitle: string, durationMin: number) => {
      if (groups.length === 0) return;
      const syncedCurrentPages = boardPages.map((p) =>
        p.id === activePageId ? { ...p, elements: sceneRef.current.elements, guides: activeGuides } : p
      );
      const { pages: roomPages, session } = buildBreakoutRoomBoards(
        groups,
        activePageId,
        promptTitle,
        canvasCenterWorld,
        effectiveTheme,
        durationMin * 60
      );
      const nextPages = [...syncedCurrentPages, ...roomPages];
      const firstRoomPage = roomPages[0];
      const cw = containerRef.current?.clientWidth || viewportSize.width || 1440;
      const ch = containerRef.current?.clientHeight || viewportSize.height || 856;
      const roomZoom = 0.92;
      const nextScrollX = Math.round(cw / 2 - canvasCenterWorld.x * roomZoom + 24);
      const nextScrollY = Math.round(ch / 2 - canvasCenterWorld.y * roomZoom + 28);
      setSelectedIds([]);
      setTimerSeconds(durationMin * 60);
      setTimerRunning(true);
      onUpdateScene({
        ...sceneRef.current,
        pages: nextPages,
        activePageId: firstRoomPage.id,
        elements: firstRoomPage.elements,
        guides: firstRoomPage.guides || [],
        appState: {
          ...sceneRef.current.appState,
          zoom: roomZoom,
          scrollX: nextScrollX,
          scrollY: nextScrollY,
        },
        breakoutSession: session,
        updatedAt: 'Just now',
      });
      collabRef.current?.sendTimerState({
        running: true,
        secondsRemaining: durationMin * 60,
        updatedBy: currentUserName,
      });
      collabRef.current?.sendBreakoutState(session, nextPages);
      try {
        broadcastChannelRef.current?.postMessage({
          type: 'breakout:state',
          breakoutState: session,
          breakoutPages: nextPages,
        });
      } catch {
        // ignore
      }
      triggerToast(`Launched ${roomPages.length} breakout rooms (${durationMin}m timer started)`);
    },
    [
      boardPages,
      activePageId,
      activeGuides,
      canvasCenterWorld,
      viewportSize.width,
      viewportSize.height,
      effectiveTheme,
      currentUserName,
      onUpdateScene,
      triggerToast,
    ]
  );

  const handleBroadcastBreakoutMessage = useCallback(
    (rawText?: string) => {
      const msgText = (rawText ?? broadcastText).trim();
      if (!msgText) return;
      const announcement = createBreakoutAnnouncement(msgText, currentUserName || 'Facilitator');
      setActiveBreakoutAnnouncement(announcement);
      if (sceneRef.current.breakoutSession) {
        const nextSession: BreakoutSessionState = {
          ...sceneRef.current.breakoutSession,
          lastAnnouncement: announcement,
        };
        onUpdateScene({
          ...sceneRef.current,
          breakoutSession: nextSession,
        });
      }
      collabRef.current?.sendBreakoutBroadcast(announcement);
      try {
        broadcastChannelRef.current?.postMessage({
          type: 'breakout:broadcast',
          announcement,
        });
      } catch {
        // ignore
      }
      if (!rawText) setBroadcastText('');
      triggerToast(`Broadcast sent: "${announcement.text}"`);
    },
    [broadcastText, currentUserName, onUpdateScene, triggerToast]
  );

  const handleRecallBreakoutRooms = useCallback(() => {
    const activeSession = sceneRef.current.breakoutSession;
    if (!activeSession) return;
    const syncedPages = boardPages.map((p) =>
      p.id === activePageId ? { ...p, elements: sceneRef.current.elements, guides: activeGuides } : p
    );
    const mainPage =
      syncedPages.find((p) => p.id === activeSession.mainPageId) || syncedPages[0];
    const collected = collectBreakoutRoomElementsToMain(
      mainPage.elements,
      syncedPages,
      activeSession,
      { x: 180, y: 180 },
      effectiveTheme
    );
    const updatedPages = syncedPages.map((p) =>
      p.id === mainPage.id ? { ...p, elements: collected.nextMainElements } : p
    );
    const collectedFrames = collected.nextMainElements.filter(
      (el) => !el.isDeleted && el.type === 'frame'
    );
    const lastFrame = collectedFrames[collectedFrames.length - 1];
    const cw = containerRef.current?.clientWidth || viewportSize.width || 1440;
    const ch = containerRef.current?.clientHeight || viewportSize.height || 856;
    let nextZoom = sceneRef.current.appState.zoom;
    let nextScrollX = sceneRef.current.appState.scrollX;
    let nextScrollY = sceneRef.current.appState.scrollY;
    if (lastFrame) {
      const targetBounds = getNormalizedBounds(lastFrame);
      nextZoom = 0.85;
      nextScrollX = Math.round(cw / 2 - targetBounds.centerX * nextZoom);
      nextScrollY = Math.round(ch / 2 - targetBounds.centerY * nextZoom);
    }
    setTimerRunning(false);
    setSelectedIds([]);
    onUpdateScene({
      ...sceneRef.current,
      pages: updatedPages,
      activePageId: mainPage.id,
      elements: collected.nextMainElements,
      guides: mainPage.guides || [],
      appState: {
        ...sceneRef.current.appState,
        zoom: nextZoom,
        scrollX: nextScrollX,
        scrollY: nextScrollY,
      },
      breakoutSession: collected.updatedSession,
      updatedAt: 'Just now',
    });
    collabRef.current?.sendTimerState({
      running: false,
      secondsRemaining: timerSeconds,
      updatedBy: currentUserName,
    });
    collabRef.current?.sendBreakoutState(collected.updatedSession, updatedPages);
    try {
      broadcastChannelRef.current?.postMessage({
        type: 'breakout:state',
        breakoutState: collected.updatedSession,
        breakoutPages: updatedPages,
      });
    } catch {
      // ignore
    }
    triggerToast(
      `Recalled everyone to ${mainPage.name} · Collected ${collected.collectedCount} breakout cards`
    );
  }, [
    boardPages,
    activePageId,
    activeGuides,
    effectiveTheme,
    timerSeconds,
    currentUserName,
    viewportSize.width,
    viewportSize.height,
    onUpdateScene,
    triggerToast,
  ]);

  const handleSaveTalktrack = useCallback(
    (recording: TalktrackRecording) => {
      const existing = sceneRef.current.talktracks || [];
      onUpdateScene({
        ...sceneRef.current,
        talktracks: [recording, ...existing],
        updatedAt: 'Just now',
      });
      triggerToast(`Saved Talktrack "${recording.title}"`);
    },
    [onUpdateScene, triggerToast]
  );

  const handleDeleteTalktrack = useCallback(
    (talktrackId: string) => {
      const existing = sceneRef.current.talktracks || [];
      onUpdateScene({
        ...sceneRef.current,
        talktracks: existing.filter((t) => t.id !== talktrackId),
        updatedAt: 'Just now',
      });
      triggerToast('Deleted Talktrack walkthrough');
    },
    [onUpdateScene, triggerToast]
  );

  const handleNavigateTalktrackChapter = useCallback(
    (chapter: TalktrackChapter) => {
      const latest = sceneRef.current;
      const targetPage =
        chapter.pageId &&
        chapter.pageId !== activePageId &&
        latest.pages?.find((p) => p.id === chapter.pageId && !p.isDivider);
      if (targetPage) {
        const syncedPages = boardPages.map((p) =>
          p.id === activePageId ? { ...p, elements: latest.elements, guides: activeGuides } : p
        );
        onUpdateScene({
          ...latest,
          pages: syncedPages,
          activePageId: targetPage.id,
          elements: targetPage.elements,
          guides: targetPage.guides || [],
          appState: {
            ...latest.appState,
            scrollX: chapter.scrollX,
            scrollY: chapter.scrollY,
            zoom: chapter.zoom,
          },
        });
      } else {
        updateAppState({
          scrollX: chapter.scrollX,
          scrollY: chapter.scrollY,
          zoom: chapter.zoom,
        });
      }
    },
    [activePageId, boardPages, activeGuides, onUpdateScene, updateAppState]
  );

  const handleToggleRaiseHand = useCallback(() => {
    const myId = collabRef.current?.getClientId();
    const alreadyRaised = Boolean(myId && raisedHands.some((h) => h.clientId === myId));
    const nextRaised = !alreadyRaised;
    if (myId) {
      setRaisedHands((prev) =>
        nextRaised
          ? [...prev.filter((h) => h.clientId !== myId), { clientId: myId, name: currentUserName || 'You', raisedAt: Date.now() }]
          : prev.filter((h) => h.clientId !== myId)
      );
    }
    collabRef.current?.sendRaiseHand(nextRaised);
    triggerToast(nextRaised ? 'Raised hand in facilitator queue' : 'Lowered hand');
  }, [raisedHands, currentUserName, triggerToast]);

  const handleToggleMindMapCollapse = useCallback(
    (nodeId: string) => {
      const res = toggleMindMapCollapse(sceneRef.current.elements, nodeId);
      if (res.affectedCount === 0) {
        triggerToast('Add child branches before collapsing');
        return;
      }
      const rebalanced = rebalanceMindMapTree(res.elements, nodeId);
      commitElements(rebalanced, true, res.collapsed ? 'Collapse Mind Map Branch' : 'Expand Mind Map Branch');
      triggerToast(res.collapsed ? `Collapsed ${res.affectedCount} child nodes` : 'Expanded Mind Map branch');
    },
    [commitElements, triggerToast]
  );

  const handleRebalanceMindMap = useCallback(
    (nodeId: string) => {
      const rebalanced = rebalanceMindMapTree(sceneRef.current.elements, nodeId);
      commitElements(rebalanced, true, 'Rebalance Mind Map');
      triggerToast('Rebalanced Mind Map layout');
    },
    [commitElements, triggerToast]
  );

  const handleRichTableAction = useCallback(
    (action: 'sortAsc' | 'sortDesc' | 'exportCsv' | 'importCsv' | 'mergeHeader' | 'highlightCell' | 'boldHeader') => {
      if (selectedIds.length !== 1) return;
      const target = sceneRef.current.elements.find((e) => e.id === selectedIds[0] && e.type === 'table');
      if (!target || !target.tableData) return;

      if (action === 'exportCsv') {
        const csv = exportTableDataToCsv(target.tableData);
        triggerDownload(`${(scene.title || 'velum-table').replace(/\s+/g, '_').toLowerCase()}.csv`, csv, 'text/csv');
        triggerToast('Exported table as CSV');
        return;
      }
      if (action === 'importCsv') {
        setTableModalMode('csv-table');
        setTableInputText(exportTableDataToCsv(target.tableData));
        setShowTableModal(true);
        return;
      }

      let nextData = target.tableData;
      let label = 'Update Table';
      if (action === 'sortAsc') {
        nextData = sortTableDataByColumn(target.tableData, 0, 'asc');
        label = 'Sort Table A → Z';
      } else if (action === 'sortDesc') {
        nextData = sortTableDataByColumn(target.tableData, 0, 'desc');
        label = 'Sort Table Z → A';
      } else if (action === 'highlightCell') {
        const rowIdx = Math.min(1, target.tableData.rows.length - 1);
        nextData = setTableCellStyle(target.tableData, rowIdx, 0, {
          bg: effectiveTheme === 'dark' ? '#3F2305' : '#FEF3C7',
          bold: true,
        });
        label = 'Highlight Table Cell';
      } else if (action === 'mergeHeader') {
        nextData = mergeTableCellRange(target.tableData, 0, 0, 0, Math.min(1, (target.tableData.rows[0]?.length || 2) - 1));
        label = 'Merge Top Cells';
      } else if (action === 'boldHeader') {
        nextData = setTableCellStyle(target.tableData, 0, 0, { bold: true });
        label = 'Bold Header Cell';
      }

      const updated = sceneRef.current.elements.map((el) =>
        el.id === target.id ? { ...el, tableData: nextData, version: el.version + 1 } : el
      );
      commitElements(updated, true, label);
      triggerToast(label);
    },
    [selectedIds, scene.title, effectiveTheme, commitElements, triggerToast]
  );

  const handleUpdateTableFilter = useCallback(
    (
      elementId: string,
      patch: { filterText?: string; filterColumn?: number; filterValue?: string; showSummary?: boolean }
    ) => {
      const next = sceneRef.current.elements.map((el) => {
        if (el.id !== elementId || el.type !== 'table' || !el.tableData) return el;
        return {
          ...el,
          tableData: {
            ...el.tableData,
            ...patch,
          },
          version: el.version + 1,
        };
      });
      commitElements(next, true, 'Update Table Filter');
    },
    [commitElements]
  );

  const handleAddKanbanCard = useCallback(
    (columnId: string) => {
      const next = addCardToKanbanColumn(
        sceneRef.current.elements,
        columnId,
        'New action card',
        effectiveTheme,
        currentUserName
      );
      commitElements(next, true, 'Add Kanban Card');
      const statuses = getKanbanColumnsStatus(next);
      const colStatus = statuses.find((s) => s.columnId === columnId);
      if (colStatus?.overWip && colStatus.wipLimit) {
        triggerToast(`WIP limit exceeded in ${colStatus.title} (${colStatus.cardCount}/${colStatus.wipLimit})`);
      } else {
        triggerToast(`Added card to ${colStatus?.title || 'Kanban column'}`);
      }
    },
    [commitElements, currentUserName, effectiveTheme, triggerToast]
  );

  const handleSetKanbanWipLimit = useCallback(
    (columnId: string, limit: number | undefined) => {
      const next = setKanbanColumnWipLimit(sceneRef.current.elements, columnId, limit);
      commitElements(next, true, limit ? `Set WIP Limit ${limit}` : 'Clear WIP Limit');
      triggerToast(limit ? `WIP limit set to ${limit}` : 'WIP limit cleared');
    },
    [commitElements, triggerToast]
  );

  const handleTimelineAction = useCallback(
    (timelineId: string, action: 'add-milestone' | 'toggle-scale') => {
      const next =
        action === 'toggle-scale'
          ? toggleTimelineScale(sceneRef.current.elements, timelineId)
          : addTimelineBar(sceneRef.current.elements, timelineId, 'Milestone Release', currentUserName || 'Team', 1, 2);
      commitElements(next, true, action === 'toggle-scale' ? 'Toggle Roadmap Scale' : 'Add Roadmap Milestone');
      triggerToast(action === 'toggle-scale' ? 'Switched roadmap scale' : 'Added roadmap milestone');
    },
    [commitElements, currentUserName, triggerToast]
  );

  const handleApplyPokerEstimate = useCallback(
    (points: string) => {
      const targetIds = selectedElements
        .filter(
          (e) =>
            e.type === 'sticky' ||
            (e.type === 'rectangle' &&
              e.shapeVariant !== 'timeline-roadmap' &&
              e.shapeVariant !== 'live-poll' &&
              e.shapeVariant !== 'project-tracker')
        )
        .map((e) => e.id);
      if (targetIds.length > 0) {
        const next = applyPokerEstimateToElements(sceneRef.current.elements, targetIds, points);
        commitElements(next, true, `Estimate ${points} pts`);
        triggerToast(`Applied ${points} pts estimate to ${targetIds.length} card${targetIds.length > 1 ? 's' : ''}`);
      } else {
        const sticky = createSmartStickyElement(canvasCenterWorld, effectiveTheme, {
          colorId: 'butter',
          text: `Estimated story (${points} pts)`,
          authorName: currentUserName,
        });
        sticky.estimationPoints = points;
        const [staggered] = offsetElementsToPreventStacking([sticky], sceneRef.current.elements);
        commitElements([...sceneRef.current.elements, staggered], true, `Create ${points} pt Card`);
        setSelectedIds([staggered.id]);
        triggerToast(`Created ${points} pts sticky note`);
      }
    },
    [canvasCenterWorld, commitElements, currentUserName, effectiveTheme, selectedElements, triggerToast]
  );

  const handleInsertRiceTable = useCallback(
    (items: RiceItemInput[]) => {
      const tbl = createRicePrioritizationTable(canvasCenterWorld, items, effectiveTheme);
      const [staggered] = offsetElementsToPreventStacking([tbl], sceneRef.current.elements);
      commitElements([...sceneRef.current.elements, staggered], true, 'Insert RICE Table');
      setSelectedIds([staggered.id]);
      setTool('selection');
      triggerToast('Inserted ranked RICE prioritization table');
    },
    [canvasCenterWorld, commitElements, effectiveTheme, triggerToast]
  );

  const handleApplyRiceScoreToSelection = useCallback(
    (riceScore: number) => {
      const targetIds = selectedElements
        .filter(
          (e) =>
            e.type === 'sticky' ||
            (e.type === 'rectangle' &&
              e.shapeVariant !== 'timeline-roadmap' &&
              e.shapeVariant !== 'live-poll' &&
              e.shapeVariant !== 'project-tracker')
        )
        .map((e) => e.id);
      if (targetIds.length === 0) return;
      const next = applyRiceScoreToElement(sceneRef.current.elements, targetIds, riceScore);
      commitElements(next, true, `Tag RICE ${riceScore}`);
      triggerToast(`Tagged ${targetIds.length} card${targetIds.length > 1 ? 's' : ''} with RICE ${riceScore}`);
    },
    [commitElements, selectedElements, triggerToast]
  );

  const handleRequestWorkshopAiPreview = useCallback(
    async (actionOverride?: WorkshopAiAssistAction, langOverride?: WorkshopAiTargetLang) => {
      const activeAction = actionOverride || workshopAiAction;
      const activeLang = langOverride || workshopAiTargetLang;
      if (actionOverride) setWorkshopAiAction(actionOverride);
      if (langOverride) setWorkshopAiTargetLang(langOverride);
      setWorkshopAiBusy(true);
      setWorkshopAiWarning(null);
      try {
        const res = await authorizedFetch('/api/ai/assist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: activeAction,
            elements: visibleElements.slice(0, 120),
            selectedIds,
            viewportCenter: canvasCenterWorld,
            theme: effectiveTheme,
            prompt: workshopAiPrompt,
            promptText: workshopAiPrompt,
            targetLang: activeLang,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const resolvedProposal: WorkshopAiPreviewProposal | null =
            data.proposal || (data.action ? (data as WorkshopAiPreviewProposal) : null);
          if (resolvedProposal) {
            setWorkshopAiProposal(resolvedProposal);
            setWorkshopAiProviderLabel(
              data.provider || resolvedProposal.providerLabel || 'Workspace AI Assist'
            );
            setWorkshopAiWarning(typeof data.warning === 'string' ? data.warning : null);
            setWorkshopAiBusy(false);
            return;
          }
        } else {
          const errBody = await res.json().catch(() => ({}));
          if (errBody?.error) {
            setWorkshopAiWarning(String(errBody.error));
          }
        }
      } catch {
        setWorkshopAiWarning('Network unreachable; showing offline local preview.');
      }
      const localProposal = generateWorkshopAiAssistPreview({
        action: activeAction,
        elements: visibleElements,
        selectedIds,
        viewportCenter: canvasCenterWorld,
        theme: effectiveTheme,
        promptText: workshopAiPrompt,
        targetLang: activeLang,
      });
      setWorkshopAiProposal(localProposal);
      setWorkshopAiProviderLabel('Offline Preview (Local)');
      setWorkshopAiBusy(false);
    },
    [workshopAiAction, visibleElements, selectedIds, canvasCenterWorld, effectiveTheme, workshopAiPrompt, workshopAiTargetLang]
  );

  const handleApplyWorkshopAiProposal = useCallback(() => {
    if (!workshopAiProposal) return;
    if (workshopAiProposal.mode === 'append-elements' && workshopAiProposal.proposedElements?.length) {
      const nextEls = [...sceneRef.current.elements, ...workshopAiProposal.proposedElements];
      commitElements(nextEls, true, `AI Assist: ${workshopAiProposal.title}`);
      setSelectedIds(workshopAiProposal.proposedElements.map((e) => e.id));
      triggerToast(`Applied "${workshopAiProposal.title}"`);
    } else if (workshopAiProposal.mode === 'patch-selected-text' && workshopAiProposal.patchedTexts?.length) {
      const patchMap = new Map(workshopAiProposal.patchedTexts.map((p) => [p.id, p.after]));
      const nextEls = sceneRef.current.elements.map((el) =>
        patchMap.has(el.id) ? { ...el, text: patchMap.get(el.id), version: el.version + 1 } : el
      );
      commitElements(nextEls, true, `AI Assist: ${workshopAiProposal.title}`);
      triggerToast(`Updated ${patchMap.size} selected item${patchMap.size > 1 ? 's' : ''}`);
    }
    setShowWorkshopAiModal(false);
    setWorkshopAiProposal(null);
  }, [workshopAiProposal, commitElements, triggerToast]);

  const handleConvertStickiesToTable = useCallback(() => {
    const result = convertStickiesToTableElement(
      visibleElements,
      selectedIds,
      canvasCenterWorld,
      effectiveTheme
    );
    if (!result) {
      triggerToast('Add or select sticky notes first to convert into a table.');
      return;
    }
    const [staggered] = offsetElementsToPreventStacking([result.table], sceneRef.current.elements);
    commitElements([...sceneRef.current.elements, staggered], true, `Stickies → Table (${result.convertedCount})`);
    setSelectedIds([staggered.id]);
    setTool('selection');
    triggerToast(
      `Converted ${result.convertedCount} sticky note${result.convertedCount === 1 ? '' : 's'} into an editable table`,
      { label: 'Undo', onAction: () => handleUndoRef.current() }
    );
  }, [visibleElements, selectedIds, canvasCenterWorld, effectiveTheme, commitElements, triggerToast]);

  const handleConvertTableToStickies = useCallback(() => {
    const targetTable =
      selectedElements.find((e) => e.type === 'table') ||
      visibleElements.find((e) => e.type === 'table');
    if (!targetTable) {
      triggerToast('Select or add a Rich Table first to convert rows into stickies.');
      return;
    }
    const stickies = convertTableToStickyElements(targetTable, effectiveTheme, currentUserName);
    if (stickies.length === 0) {
      triggerToast('Table has no data rows to convert.');
      return;
    }
    const staggered = offsetElementsToPreventStacking(stickies, sceneRef.current.elements);
    commitElements([...sceneRef.current.elements, ...staggered], true, `Table → ${staggered.length} Stickies`);
    setSelectedIds(staggered.map((s) => s.id));
    setTool('selection');
    triggerToast(
      `Created ${staggered.length} color-coded sticky notes from table rows`,
      { label: 'Undo', onAction: () => handleUndoRef.current() }
    );
  }, [selectedElements, visibleElements, effectiveTheme, currentUserName, commitElements, triggerToast]);

  const handleFocusWorkshopElement = useCallback(
    (targetEl: ExcalidrawElement) => {
      const cw = containerRef.current?.clientWidth || viewportSize.width;
      const ch = containerRef.current?.clientHeight || viewportSize.height;
      const b = getNormalizedBounds(targetEl);
      const z = Math.max(0.85, Math.min(1.25, sceneRef.current.appState.zoom));
      setSelectedIds([targetEl.id]);
      updateAppState({
        zoom: z,
        scrollX: Math.round(cw / 2 - b.centerX * z),
        scrollY: Math.round(ch / 2 - b.centerY * z),
      });
      triggerToast(`Spotlighted "${(targetEl.text || targetEl.frameName || 'Card').split('\n')[0].slice(0, 32)}"`);
    },
    [viewportSize.width, viewportSize.height, updateAppState, triggerToast]
  );

  const handleSpawnBreakoutGroups = useCallback(
    (groups: BreakoutGroup[], promptTitle: string) => {
      if (groups.length === 0) return;
      const created = buildBreakoutGroupCanvasElements(
        groups,
        canvasCenterWorld,
        effectiveTheme,
        promptTitle
      );
      const staggered = offsetElementsToPreventStacking(created, sceneRef.current.elements);
      commitElements([...sceneRef.current.elements, ...staggered], true, `Spawn ${groups.length} Breakout Groups`);
      setSelectedIds(staggered.filter((e) => e.type === 'frame').map((e) => e.id));
      setTool('selection');
      triggerToast(`Spawned ${groups.length} breakout group sections on board`);
    },
    [canvasCenterWorld, effectiveTheme, commitElements, triggerToast]
  );

  const handleCaptureStopwatchLap = useCallback(() => {
    setStopwatchLaps((prev) => [createStopwatchLap(stopwatchSeconds, prev), ...prev]);
  }, [stopwatchSeconds]);

  const handleResetStopwatch = useCallback(() => {
    setStopwatchRunning(false);
    setStopwatchSeconds(0);
    setStopwatchLaps([]);
  }, []);

  // Restore per-board viewport memory OR center on Workspace deep-search match
  const didApplyInitialFocusRef = useRef<string | null>(null);
  useEffect(() => {
    const cw = containerRef.current?.clientWidth || viewportSize.width;
    const ch = containerRef.current?.clientHeight || viewportSize.height;

    if (initialFocusElementId && didApplyInitialFocusRef.current !== `${scene.id}:${initialFocusElementId}`) {
      const targetEl = visibleElements.find((e) => e.id === initialFocusElementId);
      if (targetEl) {
        didApplyInitialFocusRef.current = `${scene.id}:${initialFocusElementId}`;
        didAutoFitCompactRef.current = true;
        const b = getNormalizedBounds(targetEl);
        const z = Math.max(0.85, Math.min(1.35, scene.appState.zoom));
        setSelectedIds([targetEl.id]);
        updateAppState({
          zoom: z,
          scrollX: Math.round(cw / 2 - b.centerX * z),
          scrollY: Math.round(ch / 2 - b.centerY * z),
        });
        triggerToast('Jumped to matched element');
        return;
      }
    }

    if (restoredViewportSceneIdRef.current === scene.id && didAutoFitCompactRef.current) return;
    restoredViewportSceneIdRef.current = scene.id;
    didAutoFitCompactRef.current = true;

    try {
      const rawMem = localStorage.getItem('velum_viewport_mem_v1');
      if (rawMem) {
        const mem = JSON.parse(rawMem) as Record<string, { scrollX: number; scrollY: number; zoom: number }>;
        const saved = mem[scene.id];
        if (saved && Number.isFinite(saved.zoom) && Number.isFinite(saved.scrollX) && Number.isFinite(saved.scrollY)) {
          if (
            Math.abs(saved.zoom - scene.appState.zoom) > 0.001 ||
            Math.abs(saved.scrollX - scene.appState.scrollX) > 1 ||
            Math.abs(saved.scrollY - scene.appState.scrollY) > 1
          ) {
            updateAppState(saved);
          }
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    if (cw < 960 && Math.abs(scene.appState.zoom - 1) < 0.01 && visibleElements.length > 0) {
      const bounds = getSelectionBounds(
        visibleElements,
        visibleElements.map((el) => el.id)
      );
      if (bounds) {
        updateAppState(computeFitBoundsViewport(bounds, cw, ch));
      }
    }
  }, [initialFocusElementId, scene.id, scene.appState.zoom, triggerToast, updateAppState, viewportSize.height, viewportSize.width, visibleElements]);

  // Persist per-board viewport camera position cleanly (short debounce + instant unload flush)
  const flushViewportMem = useCallback(() => {
    try {
      const raw = localStorage.getItem('velum_viewport_mem_v1');
      const mem = raw ? (JSON.parse(raw) as Record<string, { scrollX: number; scrollY: number; zoom: number }>) : {};
      mem[sceneRef.current.id] = {
        scrollX: Math.round(sceneRef.current.appState.scrollX),
        scrollY: Math.round(sceneRef.current.appState.scrollY),
        zoom: sceneRef.current.appState.zoom,
      };
      localStorage.setItem('velum_viewport_mem_v1', JSON.stringify(mem));
    } catch {
      // ignore quota errors
    }
  }, []);

  useEffect(() => {
    const tid = window.setTimeout(() => {
      flushViewportMem();
    }, 90);
    return () => window.clearTimeout(tid);
  }, [flushViewportMem, scene.id, scene.appState.scrollX, scene.appState.scrollY, scene.appState.zoom]);

  useEffect(() => {
    const onHide = () => flushViewportMem();
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushViewportMem();
    };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [flushViewportMem]);

  // Smoothly follow clicked remote collaborator cursor
  useEffect(() => {
    if (!followingPeerId) return;
    const peer = remotePeers.find((p) => p.clientId === followingPeerId);
    if (!peer || (peer.x === 0 && peer.y === 0)) return;
    const cw = containerRef.current?.clientWidth || viewportSize.width;
    const ch = containerRef.current?.clientHeight || viewportSize.height;
    const z = sceneRef.current.appState.zoom;
    const targetX = Math.round(cw / 2 - peer.x * z);
    const targetY = Math.round(ch / 2 - peer.y * z);
    if (
      Math.abs(targetX - sceneRef.current.appState.scrollX) > 24 ||
      Math.abs(targetY - sceneRef.current.appState.scrollY) > 24
    ) {
      onUpdateSceneRef.current({
        ...sceneRef.current,
        appState: {
          ...sceneRef.current.appState,
          scrollX: targetX,
          scrollY: targetY,
        },
      });
    }
  }, [followingPeerId, remotePeers, viewportSize.height, viewportSize.width]);

  // Initialize canonical Excalidraw tool defaults when entering a Sketch scene
  useEffect(() => {
    if (workspaceMode === 'sketch' && sketchModeInitSceneRef.current !== scene.id) {
      sketchModeInitSceneRef.current = scene.id;
      setStrokeColor(SKETCH_TOOL_DEFAULTS.strokeColor);
      setBackgroundColor(SKETCH_TOOL_DEFAULTS.backgroundColor);
      setFillStyle(SKETCH_TOOL_DEFAULTS.fillStyle);
      setStrokeWidth(SKETCH_TOOL_DEFAULTS.strokeWidth);
      setStrokeStyle(SKETCH_TOOL_DEFAULTS.strokeStyle);
      setRoughness(SKETCH_TOOL_DEFAULTS.roughness);
      setRoundness(SKETCH_TOOL_DEFAULTS.roundness);
      setOpacity(SKETCH_TOOL_DEFAULTS.opacity);
      setFontFamily(SKETCH_TOOL_DEFAULTS.fontFamily);
      setFontSize(SKETCH_TOOL_DEFAULTS.fontSize);
      setTextAlign(SKETCH_TOOL_DEFAULTS.textAlign);
      setArrowRouting('straight');
      setStartArrowhead(null);
      setEndArrowhead('arrow');
      setSketchFillSoftWash(false);
    } else if (workspaceMode !== 'sketch') {
      sketchModeInitSceneRef.current = null;
    }
  }, [scene.id, workspaceMode]);

  // Sync inspector controls when a single element is selected
  useEffect(() => {
    if (selectedElements.length === 1) {
      const el = selectedElements[0];
      setStrokeColor(el.strokeColor);
      setBackgroundColor(el.backgroundColor);
      setFillStyle(el.fillStyle);
      setStrokeWidth(el.strokeWidth);
      setStrokeStyle(el.strokeStyle);
      setRoughness(el.roughness);
      setRoundness(el.roundness);
      setOpacity(el.opacity);
      if (el.fontFamily) setFontFamily(el.fontFamily);
      if (el.fontSize) setFontSize(el.fontSize);
      if (el.textAlign) setTextAlign(el.textAlign);
      if (el.type === 'arrow' || el.type === 'line') {
        if (el.arrowRouting) setArrowRouting(el.arrowRouting);
        setStartArrowhead(el.startArrowhead ?? null);
        setEndArrowhead(el.endArrowhead ?? (el.type === 'arrow' ? 'arrow' : null));
      }
    }
    if (workspaceMode === 'sketch') {
      setSketchRightOpen(selectedIds.length > 0);
    }
  }, [selectedIds.join(',')]);

  const measureRichRunWithCanvas = useCallback(
    (el: Pick<ExcalidrawElement, 'fontFamily' | 'fontWeight' | 'fontStyle' | 'fontSize' | 'type' | 'text' | 'width' | 'height'>) => {
      const ctx = canvasRef.current?.getContext('2d');
      const fSize =
        el.type === 'sticky'
          ? computeStickySmartFontSize(el.text || '', Math.abs(el.width), Math.abs(el.height))
          : getEffectiveFontSize(el);
      const fStack = resolveFontStack(el.fontFamily);
      const baseBold = el.fontWeight === 'bold';
      const baseItalic = el.fontStyle === 'italic';
      return (txt: string, run: RichTextRun, blockKind?: RichBlockKind) => {
        const hScale = blockKind ? getBlockHeadingScale(blockKind) : 1;
        const effSize = fSize * hScale;
        if (!ctx) return txt.length * Math.max(5.5, effSize * 0.56);
        const w = baseBold || run.bold || hScale > 1 ? '700' : '500';
        const st = baseItalic || run.italic ? 'italic ' : '';
        const fam = run.code ? '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace' : fStack;
        const sz = run.code ? Math.max(10, Math.round(effSize * 0.9 * 10) / 10) : effSize;
        ctx.font = `${st}${w} ${sz}px ${fam}`;
        return ctx.measureText(txt).width + (run.code && txt.length > 0 ? 8 : 0);
      };
    },
    []
  );

  const handleLiveInlineTextChange = useCallback(
    (nextVal: string) => {
      setEditingText(nextVal);
      if (!editingElementId) return;
      const target = sceneRef.current.elements.find((e) => e.id === editingElementId);
      if (!target) return;

      if (editingTextSlot === 'subtitle') {
        applyLiveScenePatch({
          elements: sceneRef.current.elements.map((el) =>
            el.id === target.id ? { ...el, subtitle: nextVal } : el
          ),
        });
        return;
      }
      if (editingTextSlot === 'description') {
        applyLiveScenePatch({
          elements: sceneRef.current.elements.map((el) =>
            el.id === target.id ? { ...el, description: nextVal } : el
          ),
        });
        return;
      }

      if (
        target.type === 'text' ||
        target.type === 'rectangle' ||
        target.type === 'diamond' ||
        target.type === 'ellipse' ||
        target.type === 'sticky'
      ) {
        const size = computeRichTextContentSize(
          nextVal,
          { ...target, text: nextVal },
          measureRichRunWithCanvas({ ...target, text: nextVal })
        );
        const nextW = target.type === 'text' && target.textAutoWidth ? size.width : target.width;
        const nextH =
          target.type === 'text'
            ? size.height
            : Math.max(Math.abs(target.height), size.height);
        const changedGeom =
          Math.abs(nextW - target.width) > 0.5 || Math.abs(nextH - target.height) > 0.5;
        const updatedEls = sceneRef.current.elements.map((el) =>
          el.id === target.id
            ? { ...el, text: nextVal, width: nextW, height: nextH }
            : el
        );
        applyLiveScenePatch({
          elements: changedGeom
            ? recomputeBoundArrows(updatedEls, new Set([target.id]))
            : updatedEls,
        });
      }
    },
    [applyLiveScenePatch, editingElementId, editingTextSlot, measureRichRunWithCanvas]
  );

  const applyPropertyToSelected = useCallback(
    (patch: Partial<ExcalidrawElement>) => {
      if (selectedIds.length === 0) return;

      // Sync default tool properties when font/align changes
      if (patch.fontFamily) setFontFamily(patch.fontFamily);
      if (patch.fontSize) setFontSize(patch.fontSize);
      if (patch.textAlign) setTextAlign(patch.textAlign);

      const changedIds = new Set<string>();
      const sourceEls = editingElementId ? sceneRef.current.elements : scene.elements;
      const next = sourceEls.map((el) => {
        if (!selectedIds.includes(el.id) || el.locked) return el;
        changedIds.add(el.id);
        const merged: ExcalidrawElement = { ...el, ...patch, version: el.version + 1 };
        const txt = el.id === editingElementId && editingTextSlot === 'main' ? editingText : merged.text || '';
        if (
          (merged.type === 'text' ||
            merged.type === 'rectangle' ||
            merged.type === 'diamond' ||
            merged.type === 'ellipse' ||
            merged.type === 'sticky') &&
          (patch.fontSize !== undefined ||
            patch.fontFamily !== undefined ||
            patch.fontWeight !== undefined)
        ) {
          const sized = computeRichTextContentSize(
            txt,
            { ...merged, text: txt },
            measureRichRunWithCanvas({ ...merged, text: txt })
          );
          if (merged.type === 'text' && merged.textAutoWidth) {
            merged.width = sized.width;
          }
          merged.height =
            merged.type === 'text' ? sized.height : Math.max(Math.abs(merged.height), sized.height);
        }
        return merged;
      });
      const affectsGeometry =
        patch.x !== undefined ||
        patch.y !== undefined ||
        patch.width !== undefined ||
        patch.height !== undefined ||
        patch.angle !== undefined ||
        patch.fontSize !== undefined ||
        patch.fontFamily !== undefined;
      const finalEls = affectsGeometry ? recomputeBoundArrows(next, changedIds) : next;

      // While editing inline, apply live without pushing premature undo or clearing edit state
      if (editingElementId) {
        applyLiveScenePatch({ elements: finalEls });
        return;
      }
      const patchedConnectorInPro =
        workspaceMode === 'pro' &&
        sourceEls.some((el) => selectedIds.includes(el.id) && (el.type === 'arrow' || el.type === 'line')) &&
        (patch.startArrowhead !== undefined ||
          patch.endArrowhead !== undefined ||
          patch.arrowRouting !== undefined ||
          patch.text !== undefined);
      if (patchedConnectorInPro) {
        const nextDsl = serializeElementsToArchitectDsl(finalEls, scene.title);
        const nextPages = scene.pages
          ? scene.pages.map((p) => (p.id === activePageId ? { ...p, elements: finalEls } : p))
          : undefined;
        recordUndoSnapshot(scene.elements, 'Update Connector');
        onUpdateScene({
          ...scene,
          elements: finalEls,
          pages: nextPages,
          architectDslCode: nextDsl,
          updatedAt: 'Just now',
        });
        return;
      }
      commitElements(finalEls, true, affectsGeometry ? 'Update Geometry' : 'Update Style');
    },
    [
      activePageId,
      applyLiveScenePatch,
      commitElements,
      editingElementId,
      editingText,
      editingTextSlot,
      measureRichRunWithCanvas,
      onUpdateScene,
      scene,
      selectedIds,
      workspaceMode,
    ]
  );

  const handleToggleCreativeProMode = useCallback(() => {
    setCreativeProMode((prev) => {
      const next = !prev;
      triggerToast(
        next
          ? 'Pro Creative Mode ON — Vectors, Blend Modes, LUTs, Masks & Motion unlocked'
          : 'Easy Mode ON — Clean Canva-style workspace active'
      );
      return next;
    });
  }, []);

  const handleBooleanOp = useCallback(
    (op: 'union' | 'subtract' | 'intersect' | 'exclude') => {
      const currentSelected = sceneRef.current.elements.filter((el) => selectedIds.includes(el.id));
      if (currentSelected.length < 2) {
        triggerToast('Select at least 2 shapes to run Pathfinder Boolean');
        return;
      }
      const [first, second] = currentSelected;
      const merged = performPathfinderBooleanOnElements(first, second, op);
      const removeIds = new Set([first.id, second.id]);
      const nextEls = [
        ...sceneRef.current.elements.filter((el) => !removeIds.has(el.id)),
        merged,
      ];
      commitElements(nextEls, true, `Pathfinder ${op}`);
      setSelectedIds([merged.id]);
      setEditingBezierId(merged.id);
      triggerToast(`Applied Pathfinder ${op}`);
    },
    [commitElements, selectedIds]
  );

  const handleToggleEditBezierNodes = useCallback(() => {
    const primary = sceneRef.current.elements.find((el) => el.id === selectedIds[0]);
    if (!primary) {
      triggerToast('Select a shape to edit Bezier anchor nodes');
      return;
    }
    if (editingBezierId === primary.id) {
      setEditingBezierId(null);
      return;
    }
    if (!primary.vectorPath) {
      const vectorPath = elementToVectorPathData(primary);
      const nextEls = sceneRef.current.elements.map((el) =>
        el.id === primary.id
          ? { ...el, vectorPath, version: el.version + 1 }
          : el
      );
      commitElements(nextEls, true, 'Convert to Bezier Vector Path');
    }
    setEditingBezierId(primary.id);
    setTool('selection');
    triggerToast('Node Editing active — drag any vector anchor handle on canvas');
  }, [commitElements, editingBezierId, selectedIds]);

  const handleApplyBrandKitToBoard = useCallback(
    (kit: BrandKitConfig, onlyBound: boolean) => {
      const updated = applyBrandKitToElements(sceneRef.current.elements, kit, onlyBound);
      commitElements(updated, true, `Apply Brand Kit: ${kit.name}`);
      triggerToast(`Applied "${kit.name}" brand kit`);
    },
    [commitElements]
  );

  const handlePropagateSymbol = useCallback(
    (symbol: MasterSymbolEntry) => {
      const { elements: nextEls, updatedCount } = propagateMasterSymbolToElements(
        sceneRef.current.elements,
        symbol
      );
      if (updatedCount > 0) {
        commitElements(nextEls, true, `Propagate Symbol: ${symbol.name}`);
        triggerToast(`Synced ${updatedCount} instance${updatedCount === 1 ? '' : 's'} of "${symbol.name}"`);
      } else {
        triggerToast(`No linked instances of "${symbol.name}" on this board`);
      }
    },
    [commitElements]
  );

  const handleBindVariableToSelection = useCallback(
    (template: string) => {
      if (selectedIds.length === 0) {
        triggerToast('Select an element on canvas to bind this live variable');
        return;
      }
      applyPropertyToSelected({
        variableBindings: { textTemplate: template },
        text: template,
      });
      triggerToast(`Bound live variable ${template}`);
    },
    [applyPropertyToSelected, selectedIds.length]
  );

  const handleApplyDirectorEdits = useCallback(
    (
      patches: Array<{
        elementId: string;
        text?: string;
        backgroundColor?: string;
        strokeColor?: string;
        textColor?: string;
        blendMode?: ExcalidrawElement['blendMode'];
        motionPreset?: NonNullable<ExcalidrawElement['motionTrack']>['preset'];
        borderRadius?: number;
        opacity?: number;
      }> = [],
      created: ExcalidrawElement[] = [],
      label = 'AI Co-Director Edit'
    ) => {
      const prevSnapshot = sceneRef.current.elements;
      aiUndoSnapshotRef.current = prevSnapshot;
      setCanUndoAi(true);
      const patchMap = new Map(patches.map((p) => [p.elementId, p]));
      const patchedEls = prevSnapshot.map((el) => {
        const p = patchMap.get(el.id);
        if (!p) return el;
        return {
          ...el,
          text: p.text !== undefined ? p.text : el.text,
          backgroundColor: p.backgroundColor !== undefined ? p.backgroundColor : el.backgroundColor,
          strokeColor: p.strokeColor !== undefined ? p.strokeColor : el.strokeColor,
          textColor: p.textColor !== undefined ? p.textColor : el.textColor,
          blendMode: p.blendMode !== undefined ? p.blendMode : el.blendMode,
          borderRadius: p.borderRadius !== undefined ? p.borderRadius : el.borderRadius,
          opacity: p.opacity !== undefined ? p.opacity : el.opacity,
          motionTrack: p.motionPreset
            ? {
                ...(el.motionTrack || { durationMs: 700, delayMs: 0, easing: 'ease-out' as const }),
                preset: p.motionPreset,
              }
            : el.motionTrack,
          version: el.version + 1,
        };
      });
      const staggered = created.length > 0 ? offsetElementsToPreventStacking(created, patchedEls) : [];
      const finalEls = [...patchedEls, ...staggered];
      commitElements(finalEls, true, label);
      if (staggered.length > 0) {
        setSelectedIds(staggered.map((e) => e.id));
      }
      triggerToast(label);
    },
    [commitElements]
  );

  const handleInsertGeneratedAsset = useCallback(
    (el: ExcalidrawElement, label: string) => {
      const prevSnapshot = sceneRef.current.elements;
      aiUndoSnapshotRef.current = prevSnapshot;
      setCanUndoAi(true);
      const [staggered] = offsetElementsToPreventStacking([el], prevSnapshot);
      commitElements([...prevSnapshot, staggered], true, label);
      setSelectedIds([staggered.id]);
      setTool('selection');
      triggerToast(label);
    },
    [commitElements]
  );

  const handleUndoLastAi = useCallback(() => {
    if (!aiUndoSnapshotRef.current) return;
    const restored = aiUndoSnapshotRef.current;
    aiUndoSnapshotRef.current = null;
    setCanUndoAi(false);
    commitElements(restored, true, 'Undo AI Co-Director');
    triggerToast('Reverted last AI Co-Director change');
  }, [commitElements]);

  const handleAutoFixContrastAndBrand = useCallback(() => {
    const prevSnapshot = sceneRef.current.elements;
    aiUndoSnapshotRef.current = prevSnapshot;
    setCanUndoAi(true);
    const updated = applyBrandKitToElements(prevSnapshot, activeBrandKit, false);
    commitElements(updated, true, `Auto-Fix Contrast & Brand (${activeBrandKit.name})`);
    triggerToast(`Aligned contrast and palette to "${activeBrandKit.name}"`);
  }, [activeBrandKit, commitElements]);

  const handlePatchMotionTrack = useCallback(
    (track: NonNullable<ExcalidrawElement['motionTrack']>) => {
      if (selectedIds.length === 0) {
        triggerToast('Select an element to assign keyframes or motion');
        return;
      }
      applyPropertyToSelected({ motionTrack: track });
    },
    [applyPropertyToSelected, selectedIds.length]
  );

  const handleToggleLayerMask = useCallback(
    (elementId: string) => {
      const next = sceneRef.current.elements.map((el) =>
        el.id === elementId
          ? {
              ...el,
              isMaskLayer: !el.isMaskLayer,
              maskMode: !el.isMaskLayer ? ('alpha' as const) : undefined,
              version: el.version + 1,
            }
          : el
      );
      commitElements(next, true, 'Toggle Clipping Mask');
    },
    [commitElements]
  );

  const handleSetLayerColorTag = useCallback(
    (elementId: string, tag: ExcalidrawElement['layerColorTag']) => {
      const next = sceneRef.current.elements.map((el) =>
        el.id === elementId ? { ...el, layerColorTag: tag, version: el.version + 1 } : el
      );
      commitElements(next, true, 'Tag Layer Color');
    },
    [commitElements]
  );

  const handleApplyInlineFormat = useCallback(
    (kind: InlineFormatKind, linkUrl?: string) => {
      if (editingElementId) {
        const ta = textAreaRef.current;
        const start = ta?.selectionStart ?? selectionSnapshotRef.current.start ?? editingText.length;
        const end = ta?.selectionEnd ?? selectionSnapshotRef.current.end ?? start;
        const hasRange = start !== end;

        // If collapsed selection for Bold/Italic on element without existing markers, toggle element style cleanly
        if (!hasRange && (kind === 'bold' || kind === 'italic') && !editingText.includes('**') && !editingText.includes('*')) {
          const targetEl = sceneRef.current.elements.find((e) => e.id === editingElementId);
          if (targetEl) {
            applyPropertyToSelected(
              kind === 'bold'
                ? { fontWeight: targetEl.fontWeight === 'bold' ? 'normal' : 'bold' }
                : { fontStyle: targetEl.fontStyle === 'italic' ? 'normal' : 'italic' }
            );
            window.requestAnimationFrame(() => textAreaRef.current?.focus());
            return;
          }
        }

        const res = toggleInlineMarkerInText(editingText, start, end, kind, linkUrl);
        handleLiveInlineTextChange(res.nextText);
        selectionSnapshotRef.current = { start: res.nextStart, end: res.nextEnd };
        window.requestAnimationFrame(() => {
          const cur = textAreaRef.current;
          if (cur) {
            cur.focus();
            cur.setSelectionRange(res.nextStart, res.nextEnd);
          }
        });
        return;
      }

      if (selectedElements.length === 1 && !selectedElements[0].locked) {
        const el = selectedElements[0];
        if (kind === 'bold') {
          applyPropertyToSelected({ fontWeight: el.fontWeight === 'bold' ? 'normal' : 'bold' });
          return;
        }
        if (kind === 'italic') {
          applyPropertyToSelected({ fontStyle: el.fontStyle === 'italic' ? 'normal' : 'italic' });
          return;
        }
        const curText = el.text || '';
        const res = toggleInlineMarkerInText(curText, 0, curText.length, kind, linkUrl);
        applyPropertyToSelected({ text: res.nextText });
      }
    },
    [
      applyPropertyToSelected,
      editingElementId,
      editingText,
      handleLiveInlineTextChange,
      selectedElements,
    ]
  );

  const handleToggleListPrefix = useCallback(
    (kind: 'bullet' | 'numbered' | 'checkbox') => {
      if (editingElementId) {
        const ta = textAreaRef.current;
        const start = ta?.selectionStart ?? selectionSnapshotRef.current.start ?? editingText.length;
        const end = ta?.selectionEnd ?? selectionSnapshotRef.current.end ?? start;
        const res = toggleBlockPrefixForSelection(editingText, start, end, kind);
        handleLiveInlineTextChange(res.nextText);
        selectionSnapshotRef.current = { start: res.nextStart, end: res.nextEnd };
        window.requestAnimationFrame(() => {
          const cur = textAreaRef.current;
          if (cur) {
            cur.focus();
            cur.setSelectionRange(res.nextStart, res.nextEnd);
          }
        });
        return;
      }

      if (selectedElements.length === 1 && !selectedElements[0].locked) {
        const el = selectedElements[0];
        const curText = el.text || '';
        const res = toggleBlockPrefixForSelection(curText, 0, curText.length, kind);
        applyPropertyToSelected({ text: res.nextText });
      }
    },
    [
      applyPropertyToSelected,
      editingElementId,
      editingText,
      handleLiveInlineTextChange,
      selectedElements,
    ]
  );

  const handleToggleHeading = useCallback(
    (level: 0 | 1 | 2 | 3) => {
      if (editingElementId) {
        const ta = textAreaRef.current;
        const start = ta?.selectionStart ?? selectionSnapshotRef.current.start ?? editingText.length;
        const end = ta?.selectionEnd ?? selectionSnapshotRef.current.end ?? start;
        const res = toggleHeadingPrefixInText(editingText, start, end, level);
        handleLiveInlineTextChange(res.nextText);
        selectionSnapshotRef.current = { start: res.nextStart, end: res.nextEnd };
        window.requestAnimationFrame(() => {
          const cur = textAreaRef.current;
          if (cur) {
            cur.focus();
            cur.setSelectionRange(res.nextStart, res.nextEnd);
          }
        });
        return;
      }

      if (selectedElements.length === 1 && !selectedElements[0].locked) {
        const el = selectedElements[0];
        const curText = el.text || '';
        const res = toggleHeadingPrefixInText(curText, 0, curText.length, level);
        applyPropertyToSelected({ text: res.nextText });
      }
    },
    [
      applyPropertyToSelected,
      editingElementId,
      editingText,
      handleLiveInlineTextChange,
      selectedElements,
    ]
  );

  const handleCommitSingleGeometry = useCallback(
    (nextEl: ExcalidrawElement) => {
      const changedIds = new Set([nextEl.id]);
      const next = scene.elements.map((el) => (el.id === nextEl.id ? nextEl : el));
      commitElements(recomputeBoundArrows(next, changedIds), true, 'Update Geometry');
    },
    [commitElements, scene.elements]
  );

  const handleCommitGroupMove = useCallback(
    (dx: number, dy: number) => {
      const changedIds = new Set<string>();
      const next = scene.elements.map((el) => {
        if (!selectedIds.includes(el.id) || el.locked) return el;
        changedIds.add(el.id);
        return { ...el, x: el.x + dx, y: el.y + dy, version: el.version + 1 };
      });
      commitElements(recomputeBoundArrows(next, changedIds), true, 'Move Group');
    },
    [commitElements, scene.elements, selectedIds]
  );

  const handleCommitGroupResize = useCallback(
    (targetWidth: number, targetHeight: number) => {
      const bounds = getSelectionBounds(scene.elements, selectedIds);
      if (!bounds) return;
      const initialMap = new Map<string, ExcalidrawElement>();
      scene.elements
        .filter((el) => selectedIds.includes(el.id) && !el.locked)
        .forEach((el) => initialMap.set(el.id, { ...el }));
      if (initialMap.size === 0) return;
      const changedIds = new Set(initialMap.keys());
      const resized = applyResizeToSelectionGroup(
        scene.elements,
        initialMap,
        bounds,
        'se',
        targetWidth - bounds.width,
        targetHeight - bounds.height,
        false
      );
      commitElements(recomputeBoundArrows(resized, changedIds), true, 'Resize Group');
    },
    [commitElements, scene.elements, selectedIds]
  );

  const handleCommitGroupRotate = useCallback(
    (angleRad: number) => {
      const changedIds = new Set<string>();
      const next = scene.elements.map((el) => {
        if (!selectedIds.includes(el.id) || el.locked) return el;
        changedIds.add(el.id);
        return { ...el, angle: angleRad, version: el.version + 1 };
      });
      commitElements(recomputeBoundArrows(next, changedIds), true, 'Rotate Group');
    },
    [commitElements, scene.elements, selectedIds]
  );

  const handlePickColor = useCallback(
    (mode: 'stroke' | 'fill', color: string) => {
      setRecentColors((prev) => recordRecentColor(color, prev));
      if (mode === 'stroke') {
        setStrokeColor(color);
        applyPropertyToSelected({ strokeColor: color });
      } else {
        setBackgroundColor(color);
        applyPropertyToSelected({ backgroundColor: color });
      }
    },
    [applyPropertyToSelected]
  );

  const handleInsertShapeVariant = useCallback(
    (variant: ShapeVariant) => {
      const def = STENCIL_SHAPE_CATALOG.find((s) => s.variant === variant);
      if (!def) return;
      const center = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
      const el = createExcalidrawElement({
        type: 'rectangle',
        shapeVariant: variant,
        x: Math.round(center.x - def.width / 2),
        y: Math.round(center.y - def.height / 2),
        width: def.width,
        height: def.height,
        strokeColor: def.stroke,
        backgroundColor: def.fill,
        fillStyle: 'solid',
        strokeWidth: 2,
        roughness: 0,
        text: def.defaultText,
        fontFamily: 2,
        fontSize: 14,
      });
      commitElements([...scene.elements, el], true, `Insert ${def.label}`);
      setSelectedIds([el.id]);
      triggerToast(`Placed ${def.label} on canvas`);
    },
    [screenToWorld, viewportSize, scene.elements, commitElements, triggerToast]
  );

  const handleInsertNativeTable = useCallback(() => {
    const center = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
    const tbl = createTableElement(center.x - 204, center.y - 66, 3, 3);
    commitElements([...scene.elements, tbl], true, 'Insert Table');
    setSelectedIds([tbl.id]);
    triggerToast('Inserted editable 3×3 table (double-click any cell to edit)');
  }, [screenToWorld, viewportSize, scene.elements, commitElements, triggerToast]);

  const handleInsertChecklistSticky = useCallback(() => {
    const center = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
    const sticky = createExcalidrawElement({
      type: 'sticky',
      x: Math.round(center.x - 105),
      y: Math.round(center.y - 95),
      width: 216,
      height: 184,
      backgroundColor: '#fff3bf',
      strokeColor: '#14171a',
      fillStyle: 'solid',
      textAlign: 'left',
      fontFamily: 2,
      fontSize: 14,
      text: '**Sprint Checklist**\n[ ] Finalize system flow\n[ ] Review database schema\n[x] Offline vault enabled',
    });
    commitElements([...scene.elements, sticky], true, 'Insert Checklist Note');
    setSelectedIds([sticky.id]);
    triggerToast('Inserted interactive checklist sticky note');
  }, [screenToWorld, viewportSize, scene.elements, commitElements, triggerToast]);

  const handleTableAction = useCallback(
    (action: 'addRow' | 'addCol' | 'removeRow' | 'removeCol') => {
      if (selectedIds.length !== 1) return;
      const next = scene.elements.map((el) => {
        if (el.id !== selectedIds[0] || el.type !== 'table' || !el.tableData) return el;
        const mutated = mutateTableData(el.tableData, { kind: action });
        const rowDelta = mutated.rows.length - el.tableData.rows.length;
        const colDelta = (mutated.rows[0]?.length || 1) - (el.tableData.rows[0]?.length || 1);
        return {
          ...el,
          tableData: mutated,
          width: Math.max(180, el.width + colDelta * 136),
          height: Math.max(88, el.height + rowDelta * 44),
          version: el.version + 1,
        };
      });
      commitElements(next, true, `Table ${action}`);
    },
    [selectedIds, scene.elements, commitElements]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const lockedCount = scene.elements.filter(
      (el) => selectedIds.includes(el.id) && (el.locked || el.facilitatorLocked)
    ).length;
    const surviving = scene.elements.filter(
      (el) => !selectedIds.includes(el.id) || el.locked || el.facilitatorLocked
    );
    const next = cleanDanglingBindings(surviving);
    setSelectedIds([]);
    commitElements(next);
    if (lockedCount > 0) {
      triggerToast('Locked / Facilitator-locked items are protected from deletion');
    } else {
      canvasAudio.play('crumple');
    }
  }, [commitElements, scene.elements, selectedIds, triggerToast]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const clones = cloneElementsWithRemappedBindings(selectedElements, 28, 28, 'dup');
    commitElements([...scene.elements, ...clones]);
    setSelectedIds(clones.map((c) => c.id));
    canvasAudio.play('snap');
    triggerToast(`Duplicated ${clones.length} element${clones.length > 1 ? 's' : ''}`);
  }, [commitElements, scene.elements, selectedElements, selectedIds.length, triggerToast]);

  const handleCopySelected = useCallback(() => {
    if (selectedElements.length === 0) return;
    setClipboardElements(serializeCanvasClipboard(selectedElements).elements);
    lastCopyTokenRef.current = selectedElements
      .map((el) => (el.text && el.text.trim() ? el.text.trim() : el.id))
      .join('\n');
    externalFocusDirtyRef.current = false;
    triggerToast(`Copied ${selectedElements.length} element${selectedElements.length > 1 ? 's' : ''}`);
  }, [selectedElements, triggerToast]);

  const handleCutSelected = useCallback(() => {
    if (selectedElements.length === 0) return;
    setClipboardElements(serializeCanvasClipboard(selectedElements).elements);
    lastCopyTokenRef.current = selectedElements
      .map((el) => (el.text && el.text.trim() ? el.text.trim() : el.id))
      .join('\n');
    externalFocusDirtyRef.current = false;
    handleDeleteSelected();
    triggerToast('Cut to clipboard');
  }, [handleDeleteSelected, selectedElements, triggerToast]);

  const handlePasteClipboard = useCallback(
    (atPoint?: Point) => {
      if (clipboardElements.length === 0) return;
      const refBounds = getSelectionBounds(
        clipboardElements,
        clipboardElements.map((e) => e.id)
      );
      const offsetX = atPoint && refBounds ? atPoint.x - refBounds.centerX : 32;
      const offsetY = atPoint && refBounds ? atPoint.y - refBounds.centerY : 32;

      const pasted = materializePastedElements(clipboardElements, {
        offsetX,
        offsetY,
        dropExternalBindings: true,
        unlockPasted: true,
        idFactory: (prefix = 'paste') =>
          `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      }).map((el) => createExcalidrawElement(el));
      commitElements([...scene.elements, ...pasted]);
      setSelectedIds(pasted.map((p) => p.id));
      triggerToast(`Pasted ${pasted.length} element${pasted.length > 1 ? 's' : ''}`);
    },
    [clipboardElements, commitElements, scene.elements, triggerToast]
  );

  const handleCopyStyles = useCallback(() => {
    if (selectedElements.length === 0) return;
    const src = selectedElements[0];
    setCopiedStyle({
      strokeColor: src.strokeColor,
      backgroundColor: src.backgroundColor,
      fillStyle: src.fillStyle,
      strokeWidth: src.strokeWidth,
      strokeStyle: src.strokeStyle,
      roughness: src.roughness,
      roundness: src.roundness,
      opacity: src.opacity,
      fontFamily: src.fontFamily,
      fontSize: src.fontSize,
      textAlign: src.textAlign,
    });
    triggerToast('Copied styles');
  }, [selectedElements, triggerToast]);

  const handlePasteStyles = useCallback(() => {
    if (!copiedStyle || selectedIds.length === 0) return;
    applyPropertyToSelected(copiedStyle);
    triggerToast('Applied copied styles');
  }, [applyPropertyToSelected, copiedStyle, selectedIds.length, triggerToast]);

  const handleGroupToggle = useCallback(() => {
    if (selectedIds.length === 0) return;
    const anyGrouped = selectedElements.some((el) => el.groupIds && el.groupIds.length > 0);
    if (anyGrouped) {
      const next = scene.elements.map((el) =>
        selectedIds.includes(el.id) ? { ...el, groupIds: [] } : el
      );
      commitElements(next);
      triggerToast('Ungrouped selection');
    } else if (selectedIds.length >= 2) {
      const newGroupId = `grp_${Date.now().toString(36)}`;
      const next = scene.elements.map((el) =>
        selectedIds.includes(el.id)
          ? { ...el, groupIds: [...(el.groupIds || []), newGroupId] }
          : el
      );
      commitElements(next);
      triggerToast(`Grouped ${selectedIds.length} elements`);
    }
  }, [commitElements, scene.elements, selectedElements, selectedIds, triggerToast]);

  const handleToggleLockSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const blocked = selectedElements.filter((el) => !canModifyElementLock(el, facilitatorMode));
    if (blocked.length > 0) {
      triggerToast('Protected by Facilitator Lock — switch to Facilitator Mode to unlock.');
      return;
    }
    const allLocked = selectedElements.every((el) => el.locked);
    const next = scene.elements.map((el) =>
      selectedIds.includes(el.id)
        ? {
            ...el,
            locked: !allLocked,
            facilitatorLocked: allLocked ? false : el.facilitatorLocked,
          }
        : el
    );
    commitElements(next);
    triggerToast(allLocked ? 'Unlocked selection' : 'Locked selection');
  }, [commitElements, facilitatorMode, scene.elements, selectedElements, selectedIds, triggerToast]);

  const handleToggleFacilitatorLockSelected = useCallback(() => {
    if (selectedIds.length === 0 || !facilitatorMode) return;
    const allFacLocked = selectedElements.every((el) => el.facilitatorLocked);
    const next = scene.elements.map((el) =>
      selectedIds.includes(el.id)
        ? {
            ...el,
            facilitatorLocked: !allFacLocked,
            locked: !allFacLocked,
            version: el.version + 1,
          }
        : el
    );
    commitElements(next, true, allFacLocked ? 'Remove Facilitator Lock' : 'Apply Facilitator Lock');
    triggerToast(
      allFacLocked
        ? 'Removed Facilitator Lock'
        : 'Facilitator Lock active — participants cannot unlock or move'
    );
  }, [commitElements, facilitatorMode, scene.elements, selectedElements, selectedIds, triggerToast]);

  const handleReorderLayer = useCallback(
    (direction: 'front' | 'back' | 'forward' | 'backward') => {
      if (selectedIds.length === 0) return;
      const selectedSet = new Set(selectedIds);
      const list = [...scene.elements];
      if (direction === 'front') {
        const rest = list.filter((e) => !selectedSet.has(e.id));
        const picked = list.filter((e) => selectedSet.has(e.id));
        commitElements([...rest, ...picked]);
      } else if (direction === 'back') {
        const rest = list.filter((e) => !selectedSet.has(e.id));
        const picked = list.filter((e) => selectedSet.has(e.id));
        commitElements([...picked, ...rest]);
      } else if (direction === 'forward') {
        for (let i = list.length - 2; i >= 0; i--) {
          if (selectedSet.has(list[i].id) && !selectedSet.has(list[i + 1].id)) {
            [list[i], list[i + 1]] = [list[i + 1], list[i]];
          }
        }
        commitElements(list);
      } else {
        for (let i = 1; i < list.length; i++) {
          if (selectedSet.has(list[i].id) && !selectedSet.has(list[i - 1].id)) {
            [list[i], list[i - 1]] = [list[i - 1], list[i]];
          }
        }
        commitElements(list);
      }
    },
    [commitElements, scene.elements, selectedIds]
  );

  const handleAlign = useCallback(
    (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
      if (selectedIds.length < 2) return;
      const aligned = alignSelectedElements(scene.elements, selectedIds, alignment);
      commitElements(aligned);
      triggerToast(`Aligned ${alignment}`);
    },
    [commitElements, scene.elements, selectedIds, triggerToast]
  );

  const handleDistribute = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (selectedIds.length < 3) {
        triggerToast('Select at least 3 elements to distribute evenly');
        return;
      }
      const next = distributeSelectedElements(scene.elements, selectedIds, axis);
      commitElements(next);
      triggerToast(`Distributed ${axis === 'horizontal' ? 'horizontally' : 'vertically'}`);
    },
    [commitElements, scene.elements, selectedIds, triggerToast]
  );

  const handleTidyGrid = useCallback(() => {
    if (selectedIds.length < 2) return;
    const next = tidyElementsInGrid(scene.elements, selectedIds, 32);
    commitElements(next);
    triggerToast(`Tidied ${selectedIds.length} elements into clean grid`);
  }, [commitElements, scene.elements, selectedIds, triggerToast]);

  const handleSelectSimilar = useCallback(
    (criterion: 'type' | 'color' | 'fill') => {
      if (selectedIds.length === 0) {
        triggerToast('Select an element first to find similar shapes');
        return;
      }
      const matched = selectSimilarElements(allPageElements, selectedIds[0], criterion);
      if (matched.length > 0) {
        setSelectedIds(matched);
        const label =
          criterion === 'type' ? 'same type' : criterion === 'color' ? 'same color' : 'same fill';
        triggerToast(`Selected ${matched.length} element${matched.length === 1 ? '' : 's'} with ${label}`);
      }
    },
    [allPageElements, selectedIds, triggerToast]
  );

  const handleMatchSize = useCallback(
    (axis: 'width' | 'height' | 'both') => {
      if (selectedIds.length < 2) {
        triggerToast('Select at least 2 elements to match size');
        return;
      }
      const next = matchSelectedElementSizes(scene.elements, selectedIds, axis);
      commitElements(next, true, `Match ${axis}`);
      const axisLabel = axis === 'both' ? 'width & height' : axis;
      triggerToast(`Matched ${axisLabel} across ${selectedIds.length} elements`);
    },
    [commitElements, scene.elements, selectedIds, triggerToast]
  );

  const handleUniformSpacing = useCallback(
    (axis: 'horizontal' | 'vertical', gapPx = 24) => {
      if (selectedIds.length < 2) {
        triggerToast('Select at least 2 elements to apply uniform spacing');
        return;
      }
      const next = applyUniformGapSpacing(scene.elements, selectedIds, axis, gapPx);
      commitElements(next, true, `Uniform ${gapPx}px ${axis} gap`);
      triggerToast(`Applied uniform ${gapPx}px ${axis} spacing`);
    },
    [commitElements, scene.elements, selectedIds, triggerToast]
  );

  const handleCycleGridStyle = useCallback(() => {
    const idx = GRID_CYCLE.indexOf(activeGridStyle);
    const next = GRID_CYCLE[(idx + 1) % GRID_CYCLE.length];
    updateAppState({
      gridStyle: next,
      gridSize: next === 'none' ? null : 24,
    });
    const labels: Record<CanvasGridStyle, string> = {
      grid: 'Square Engineering Grid',
      blueprint: 'Midnight Blueprint Grid',
      dots: 'Drafting Dots Grid',
      isometric: 'Isometric 30° Grid',
      none: 'No Grid',
    };
    triggerToast(labels[next]);
  }, [activeGridStyle, triggerToast, updateAppState]);

  const handleToggleEditorTheme = useCallback(() => {
    const next: 'light' | 'dark' = effectiveTheme === 'dark' ? 'light' : 'dark';
    const preset = MODE_AESTHETIC_PRESETS[workspaceMode];
    const nextSpec = next === 'dark' ? preset.dark : preset.light;
    const nextGrid: CanvasGridStyle =
      workspaceMode === 'pro'
        ? next === 'dark'
          ? activeGridStyle === 'grid' || activeGridStyle === 'blueprint'
            ? 'blueprint'
            : activeGridStyle
          : activeGridStyle === 'blueprint' || activeGridStyle === 'grid'
          ? 'grid'
          : activeGridStyle
        : activeGridStyle;
    updateAppState({
      theme: next,
      viewBackgroundColor: nextSpec.canvasBg,
      gridStyle: nextGrid,
    });
    onSetAppTheme?.(next);
  }, [activeGridStyle, effectiveTheme, onSetAppTheme, updateAppState, workspaceMode]);

  const handleGenerateDiagramLegend = useCallback(() => {
    const centerWorld = screenToWorld(viewportSize.width - 210, 180);
    const legendEl = createArchitectureLegendElement(visibleElements, centerWorld, effectiveTheme);
    commitElements([...scene.elements, legendEl], true, 'Generate Diagram Legend');
    setSelectedIds([legendEl.id]);
    setTool('selection');
    triggerToast('Inserted color-coded Diagram Legend');
  }, [commitElements, effectiveTheme, scene.elements, screenToWorld, triggerToast, viewportSize.width, visibleElements]);

  const handleWrapInFrame = useCallback(() => {
    const b = getSelectionBounds(scene.elements, selectedIds);
    if (!b) return;
    const frameEl = createExcalidrawElement({
      type: 'frame',
      x: b.minX - 36,
      y: b.minY - 48,
      width: b.width + 72,
      height: b.height + 84,
      backgroundColor: 'transparent',
      strokeColor: '#868e96',
      frameName: `Slide ${frames.length + 1}`,
      slideOrder: frames.length + 1,
    });
    commitElements([frameEl, ...scene.elements]);
    setSelectedIds([frameEl.id]);
    triggerToast(`Wrapped in ${frameEl.frameName}`);
  }, [commitElements, frames.length, scene.elements, selectedIds, triggerToast]);

  const handleImageFile = useCallback(
    (file: File, dropWorldPoint?: Point) => {
      if (file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml') {
        const svgReader = new FileReader();
        svgReader.onload = () => {
          const svgText = String(svgReader.result || '');
          const recovered = extractSceneFromCalqueSVG(svgText);
          if (recovered && recovered.elements.length > 0) {
            const adapted =
              effectiveTheme === 'dark' ? adaptElementsToDarkTheme(recovered.elements, true) : recovered.elements;
            commitElements([...sceneRef.current.elements, ...adapted], true, `Restore SVG (${file.name})`);
            setSelectedIds(adapted.map((el) => el.id));
            triggerToast(`Restored ${adapted.length} editable objects from SVG metadata`);
            return;
          }
          const img = new Image();
          const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
          img.onload = () => {
            const maxW = 360;
            const scale = img.width > maxW ? maxW / img.width : 1;
            const w = Math.max(80, Math.round((img.width || 240) * scale));
            const h = Math.max(60, Math.round((img.height || 180) * scale));
            imageCacheRef.current.set(svgDataUrl, img);
            const pos = dropWorldPoint || canvasCenterWorld;
            const imageEl = createExcalidrawElement({
              type: 'image',
              x: pos.x - w / 2,
              y: pos.y - h / 2,
              width: w,
              height: h,
              naturalWidth: img.naturalWidth || w,
              naturalHeight: img.naturalHeight || h,
              aspectRatioLocked: true,
              backgroundColor: 'transparent',
              strokeColor: 'transparent',
              imageDataUrl: svgDataUrl,
            });
            commitElements([...sceneRef.current.elements, imageEl], true, 'Insert SVG Image');
            setSelectedIds([imageEl.id]);
            setTool('selection');
            triggerToast(`Inserted SVG (${file.name})`);
          };
          img.src = svgDataUrl;
        };
        svgReader.readAsText(file);
        return;
      }
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          const maxW = 360;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(80, Math.round(img.width * scale));
          const h = Math.max(60, Math.round(img.height * scale));
          imageCacheRef.current.set(dataUrl, img);
          const pos = dropWorldPoint || {
            x: (320 - scene.appState.scrollX) / scene.appState.zoom,
            y: (180 - scene.appState.scrollY) / scene.appState.zoom,
          };
          const imageEl = createExcalidrawElement({
            type: 'image',
            x: pos.x - w / 2,
            y: pos.y - h / 2,
            width: w,
            height: h,
            naturalWidth: img.naturalWidth || w,
            naturalHeight: img.naturalHeight || h,
            aspectRatioLocked: true,
            backgroundColor: 'transparent',
            strokeColor: 'transparent',
            imageDataUrl: dataUrl,
          });
          commitElements([...scene.elements, imageEl]);
          setSelectedIds([imageEl.id]);
          setTool('selection');
          triggerToast(`Inserted image (${file.name})`);

          // Upload binary image to content-addressed server blob store so board snapshots stay lightweight
          void uploadBlobToServer({
            dataUrl,
            mimeType: file.type || 'image/png',
            fileName: file.name,
          }).then((blob) => {
            if (!blob?.url) return;
            imageCacheRef.current.set(blob.url, img);
            const currentEls = sceneRef.current.elements;
            if (!currentEls.some((el) => el.id === imageEl.id && !el.isDeleted)) return;
            const next = currentEls.map((el) =>
              el.id === imageEl.id ? { ...el, imageDataUrl: blob.url, version: el.version + 1 } : el
            );
            applyLiveScenePatch({ elements: next });
            flushLiveSceneToParent();
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [
      applyLiveScenePatch,
      commitElements,
      flushLiveSceneToParent,
      scene.appState.scrollX,
      scene.appState.scrollY,
      scene.appState.zoom,
      scene.elements,
      triggerToast,
    ]
  );

  const startInlineTextEditing = useCallback(
    (
      elId: string,
      initialValue: string,
      slot: EditableTextSlot = 'main',
      options?: {
        clickWorldPt?: Point;
        isNewEmptyText?: boolean;
        snapshotElements?: ExcalidrawElement[];
      }
    ) => {
      editingJustStartedRef.current = true;
      committingTextRef.current = false;
      setActiveLinkPreview(null);
      preEditSnapshotRef.current = {
        elementId: elId,
        elements: options?.snapshotElements || sceneRef.current.elements,
        isNewEmptyText: Boolean(options?.isNewEmptyText),
      };
      setEditingTextSlot(slot);
      setEditingElementId(elId);
      setEditingText(initialValue);

      window.requestAnimationFrame(() => {
        const ta = textAreaRef.current;
        if (ta) {
          ta.focus();
          let selStart = initialValue.length;
          let selEnd = initialValue.length;

          if (isDefaultPlaceholderText(initialValue)) {
            selStart = 0;
            selEnd = initialValue.length;
          } else if (options?.clickWorldPt && slot === 'main' && initialValue.length > 0) {
            const el = sceneRef.current.elements.find((item) => item.id === elId);
            if (el && el.type !== 'frame' && el.type !== 'arrow' && el.type !== 'line') {
              const eb = getNormalizedBounds(el);
              const unrotatedPt =
                (el.angle || 0) !== 0
                  ? rotatePoint(options.clickWorldPt, { x: eb.centerX, y: eb.centerY }, -(el.angle || 0))
                  : options.clickWorldPt;
              const safeBox = getShapeSafeTextBox(el);
              const fSize =
                el.type === 'sticky'
                  ? computeStickySmartFontSize(initialValue, eb.width, eb.height)
                  : getEffectiveFontSize(el);
              const ctx = canvasRef.current?.getContext('2d');
              const fStack = resolveFontStack(el.fontFamily);
              const w = el.fontWeight === 'bold' ? '700' : '500';
              const st = el.fontStyle === 'italic' ? 'italic ' : '';
              const caretIdx = computeCaretOffsetFromPoint({
                rawText: initialValue,
                safeBox,
                fontSize: fSize,
                textAlign: resolveDefaultTextAlign(el),
                verticalAlign: resolveDefaultVerticalAlign(el),
                worldPt: unrotatedPt,
                autoWidth: el.type === 'text' && el.textAutoWidth === true,
                measureTextWidth: ctx
                  ? (s: string) => {
                      ctx.font = `${st}${w} ${fSize}px ${fStack}`;
                      return ctx.measureText(s).width;
                    }
                  : undefined,
              });
              selStart = caretIdx;
              selEnd = caretIdx;
            }
          }

          ta.setSelectionRange(selStart, selEnd);
          selectionSnapshotRef.current = { start: selStart, end: selEnd };
        }
        window.setTimeout(() => {
          editingJustStartedRef.current = false;
        }, 160);
      });
    },
    []
  );
  startInlineTextEditingRef.current = startInlineTextEditing;

  const handleTriggerSiblingSticky = useCallback(
    (sourceId: string) => {
      const source = sceneRef.current.elements.find((el) => el.id === sourceId);
      if (!source || !isStickyElement(source)) return;
      const sibling = createSiblingStickyElement(
        source,
        sceneRef.current.elements,
        appTheme || sceneRef.current.appState.theme || 'light'
      );
      sibling.authorName = source.authorName || currentUserName || 'Facilitator';
      const nextEls = [...sceneRef.current.elements, sibling];
      commitElements(nextEls, true, 'Add Sibling Sticky');
      setSelectedIds([sibling.id]);
      window.requestAnimationFrame(() => {
        startInlineTextEditing(sibling.id, '', 'main');
      });
    },
    [appTheme, commitElements, currentUserName, startInlineTextEditing]
  );

  const handleWrapSelectionInSection = useCallback(() => {
    const res = wrapSelectionInSection(
      sceneRef.current.elements,
      selectedIds,
      appTheme || sceneRef.current.appState.theme || 'light',
      'Section'
    );
    if (!res) {
      triggerToast('Select cards to wrap inside a section');
      return;
    }
    commitElements(res.elements, true, 'Create Section');
    setSelectedIds([res.section.id]);
    window.requestAnimationFrame(() => {
      startInlineTextEditing(res.section.id, res.section.frameName || 'Section', 'main');
    });
  }, [appTheme, commitElements, selectedIds, startInlineTextEditing, triggerToast]);

  const handleInsertStickyPaletteItem = useCallback(
    (colorId: typeof WORKSHOP_STICKY_PALETTE[number]['id']) => {
      const spec = WORKSHOP_STICKY_PALETTE.find((s) => s.id === colorId) || WORKSHOP_STICKY_PALETTE[0];
      const themeNow = appTheme || sceneRef.current.appState.theme || 'light';
      const offsetCount = sceneRef.current.elements.filter((e) => !e.isDeleted && e.type === 'sticky').length % 5;
      const sticky = createSmartStickyElement(
        {
          x: Math.round(canvasCenterWorld.x + offsetCount * 16),
          y: Math.round(canvasCenterWorld.y + offsetCount * 14),
        },
        themeNow,
        {
          text: '',
          authorName: currentUserName || 'Facilitator',
          colorId: spec.id,
        }
      );
      commitElements([...sceneRef.current.elements, sticky], true, `Drop ${spec.label} Sticky`);
      setSelectedIds([sticky.id]);
      setTool('selection');
      window.requestAnimationFrame(() => {
        startInlineTextEditing(sticky.id, '', 'main');
      });
    },
    [appTheme, canvasCenterWorld.x, canvasCenterWorld.y, commitElements, currentUserName, startInlineTextEditing]
  );

  const cancelSpringViewport = useCallback(() => {
    if (springRafRef.current) {
      window.cancelAnimationFrame(springRafRef.current);
      springRafRef.current = null;
    }
    const curr = sceneRef.current.appState;
    springViewportRef.current = snapSpringViewportImmediate({
      zoom: curr.zoom,
      scrollX: curr.scrollX,
      scrollY: curr.scrollY,
    });
  }, []);

  const ensureSpringLoopRunning = useCallback(() => {
    if (shouldUseReducedMotion()) {
      if (springRafRef.current !== null) {
        window.cancelAnimationFrame(springRafRef.current);
        springRafRef.current = null;
      }
      const target = springViewportRef.current.target;
      springViewportRef.current = snapSpringViewportImmediate(target);
      const curr = sceneRef.current.appState;
      applyLiveScenePatch({
        appState: {
          ...curr,
          zoom: target.zoom,
          scrollX: target.scrollX,
          scrollY: target.scrollY,
        },
      });
      flushLiveSceneToParent();
      return;
    }
    if (springRafRef.current !== null) return;
    springLastTimeRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0.001, Math.min(0.05, (now - springLastTimeRef.current) / 1000));
      springLastTimeRef.current = now;
      const next = stepSpringViewport(springViewportRef.current, dt);
      springViewportRef.current = next;
      const curr = sceneRef.current.appState;
      applyLiveScenePatch({
        appState: {
          ...curr,
          zoom: next.current.zoom,
          scrollX: next.current.scrollX,
          scrollY: next.current.scrollY,
        },
      });
      if (next.active) {
        springRafRef.current = window.requestAnimationFrame(tick);
      } else {
        springRafRef.current = null;
        flushLiveSceneToParent();
      }
    };
    springRafRef.current = window.requestAnimationFrame(tick);
  }, [applyLiveScenePatch, flushLiveSceneToParent]);

  useEffect(() => {
    return () => {
      if (springRafRef.current) window.cancelAnimationFrame(springRafRef.current);
    };
  }, []);

  const handleZoomStep = useCallback(
    (factor: number) => {
      const curr = sceneRef.current.appState;
      const baseZoom = springViewportRef.current.active ? springViewportRef.current.target.zoom : curr.zoom;
      const nextZoom = clampCanvasZoom(baseZoom * factor);
      const cx = (containerRef.current?.clientWidth || viewportSize.width) / 2;
      const cy = (containerRef.current?.clientHeight || viewportSize.height) / 2;
      if (!springViewportRef.current.active) {
        springViewportRef.current = createSpringViewportState({
          zoom: curr.zoom,
          scrollX: curr.scrollX,
          scrollY: curr.scrollY,
        });
      }
      springViewportRef.current = setSpringZoomAroundPoint(springViewportRef.current, nextZoom, cx, cy);
      ensureSpringLoopRunning();
    },
    [ensureSpringLoopRunning, viewportSize.height, viewportSize.width]
  );

  const handleSetZoomPreset = useCallback(
    (targetZoom: number) => {
      const curr = sceneRef.current.appState;
      const cx = (containerRef.current?.clientWidth || viewportSize.width) / 2;
      const cy = (containerRef.current?.clientHeight || viewportSize.height) / 2;
      if (!springViewportRef.current.active) {
        springViewportRef.current = createSpringViewportState({
          zoom: curr.zoom,
          scrollX: curr.scrollX,
          scrollY: curr.scrollY,
        });
      }
      springViewportRef.current = setSpringZoomAroundPoint(springViewportRef.current, targetZoom, cx, cy);
      ensureSpringLoopRunning();
      setShowZoomMenu(false);
    },
    [ensureSpringLoopRunning, viewportSize.height, viewportSize.width]
  );

  const handleZoomToFit = useCallback(
    (mode: 'all' | 'selection') => {
      const ids =
        mode === 'selection' && selectedIds.length > 0
          ? selectedIds
          : visibleElements.map((el) => el.id);
      const bounds = getSelectionBounds(visibleElements, ids);
      const cw = containerRef.current?.clientWidth || viewportSize.width;
      const ch = containerRef.current?.clientHeight || viewportSize.height;
      const nextVp = computeFitBoundsViewport(bounds, cw, ch);
      const curr = sceneRef.current.appState;
      if (!springViewportRef.current.active) {
        springViewportRef.current = createSpringViewportState({
          zoom: curr.zoom,
          scrollX: curr.scrollX,
          scrollY: curr.scrollY,
        });
      }
      springViewportRef.current = setSpringViewportTarget(springViewportRef.current, nextVp);
      ensureSpringLoopRunning();
      triggerToast(
        mode === 'selection' && selectedIds.length > 0
          ? `Fit selection (${Math.round(nextVp.zoom * 100)}%)`
          : `Fit entire canvas (${Math.round(nextVp.zoom * 100)}%)`
      );
    },
    [ensureSpringLoopRunning, selectedIds, triggerToast, viewportSize.height, viewportSize.width, visibleElements]
  );

  const fitElementsViewport = useCallback(
    (els: ExcalidrawElement[]) => {
      if (els.length === 0) return;
      const bounds = getSelectionBounds(
        els,
        els.map((e) => e.id)
      );
      if (!bounds) return;
      const cw = containerRef.current?.clientWidth || viewportSize.width;
      const ch = containerRef.current?.clientHeight || viewportSize.height;
      const nextVp = computeFitBoundsViewport(bounds, cw, ch);
      const curr = sceneRef.current.appState;
      if (!springViewportRef.current.active) {
        springViewportRef.current = createSpringViewportState({
          zoom: curr.zoom,
          scrollX: curr.scrollX,
          scrollY: curr.scrollY,
        });
      }
      springViewportRef.current = setSpringViewportTarget(springViewportRef.current, nextVp);
      ensureSpringLoopRunning();
    },
    [ensureSpringLoopRunning, viewportSize.height, viewportSize.width]
  );

  const handleNudgeSelection = useCallback(
    (dx: number, dy: number) => {
      if (selectedIds.length === 0) return;
      const next = nudgeElements(scene.elements, selectedIds, dx, dy);
      commitElements(next);
    },
    [commitElements, scene.elements, selectedIds]
  );

  // Global keyboard shortcuts & clipboard image paste
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        editingElementId !== null ||
        target?.isContentEditable ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('calque-open-studio-copilot'));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (editingElementId !== null) {
          selectionSnapshotRef.current = {
            start: textAreaRef.current?.selectionStart ?? selectionSnapshotRef.current.start,
            end: textAreaRef.current?.selectionEnd ?? selectionSnapshotRef.current.end,
          };
          setLinkPromptSignal((n) => n + 1);
        } else {
          setShowCommandPalette((v) => !v);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowFindReplace((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
        return;
      }

      if (e.key === 'Alt') {
        setAltPressed(true);
      }

      if (isTyping) return;

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        updateAppState({ zenModeEnabled: !scene.appState.zenModeEnabled });
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setShowMinimap((v) => !v);
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (workspaceMode === 'workshop' && selectedIds.length > 0) {
          handleToggleLockSelected();
        } else {
          setShowLayersPanel((v) => !v);
        }
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsPresenting((v) => {
          if (!v) setActiveSlideIndex(0);
          return !v;
        });
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'h' && selectedIds.length >= 2) {
        e.preventDefault();
        handleAlign('center');
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'v' && selectedIds.length >= 2) {
        e.preventDefault();
        handleAlign('middle');
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleToggleEditorTheme();
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        handleCycleGridStyle();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveLocalFile();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void handleOpenLocalFile();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        if (e.shiftKey) {
          e.preventDefault();
          void handleQuickCopyPNG();
        } else if (e.altKey) {
          e.preventDefault();
          handleCopyStyles();
        } else if (selectedIds.length > 0) {
          e.preventDefault();
          handleCopySelected();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'x') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleCutSelected();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        if (e.altKey) {
          e.preventDefault();
          handlePasteStyles();
        } else if (clipboardElements.length > 0 && !externalFocusDirtyRef.current && !e.shiftKey) {
          e.preventDefault();
          handlePasteClipboard();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        handleGroupToggle();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleToggleLockSelected();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleTidyGrid();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(visibleElements.filter((el) => !el.locked).map((el) => el.id));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key === '0' || e.code === 'Digit0')) {
        e.preventDefault();
        animateViewportTo(160, 32, 1);
        triggerToast('Zoom reset to 100%');
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && (e.code === 'Digit1' || e.key === '!')) {
        e.preventDefault();
        handleZoomToFit('all');
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && (e.code === 'Digit2' || e.key === '@')) {
        e.preventDefault();
        handleZoomToFit('selection');
        return;
      }

      if (e.key === '+' || e.key === '=' || ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+'))) {
        e.preventDefault();
        handleZoomStep(1.15);
        return;
      }

      if (e.key === '-' || ((e.metaKey || e.ctrlKey) && e.key === '-')) {
        e.preventDefault();
        handleZoomStep(1 / 1.15);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (interaction.type === 'erasing-stroke') {
          e.preventDefault();
          pendingEraseIdsRef.current.clear();
          setPendingEraseIds([]);
          eraserPointsRef.current = [];
          setEraserTrail([]);
          preTransformElementsRef.current = null;
          didTransformMoveRef.current = false;
          setInteraction({ type: 'idle' });
          return;
        }
        if (interaction.type === 'drawing-multipoint' && draftElement) {
          e.preventDefault();
          const pts = (draftElement.points || []).slice(0, Math.max(1, interaction.confirmedCount));
          if (pts.length >= 2) {
            const lastPt = pts[pts.length - 1];
            const finalized = {
              ...draftElement,
              points: pts,
              width: lastPt.x,
              height: lastPt.y,
            };
            commitElements([...sceneRef.current.elements, finalized], true, `Add ${finalized.type}`);
            setSelectedIds([finalized.id]);
          }
          setDraftElement(null);
          setHoveredBindTargetId(null);
          setHoveredPort(null);
          setInteraction({ type: 'idle' });
          if (!toolLocked) setTool('selection');
          return;
        }
        const anyTransientOpen =
          showLayersPanel ||
          showHistoryDrawer ||
          showCommentsDrawer ||
          showMainMenu ||
          showThemeGridPopover ||
          showShareModal ||
          showExportModal ||
          showShapeMenu ||
          showZoomMenu ||
          showFindReplace ||
          showTimerPopover ||
          workshopHeaderPopover !== null ||
          showFacilitateMenu ||
          showVotingResultsModal ||
          workshopSummaryCard !== null ||
          activeCommentId !== null ||
          colorStudioMode !== null ||
          slashMenuOpenPos !== null ||
          contextMenu !== null ||
          showCreativeStudioMenu;

        if (anyTransientOpen) {
          e.preventDefault();
          closeAllTransientPopovers();
          setShowShareModal(false);
          setShowExportModal(false);
          return;
        }

        if (croppingImageId) {
          e.preventDefault();
          setCroppingImageId(null);
          return;
        }

        if (armedStamp) {
          e.preventDefault();
          setArmedStamp(null);
          return;
        }

        if (selectedIds.length > 0) {
          e.preventDefault();
          setSelectedIds([]);
          return;
        }
        if (
          workspaceMode === 'pro' &&
          (archC4DrillStack.length > 0 || archDrillTrail.length > 1 || (scene.c4Level && scene.c4Level !== 'L2'))
        ) {
          e.preventDefault();
          handleStepUpArchDrill();
          return;
        }
        if (zenFocusActive || scene.appState.zenModeEnabled) {
          e.preventDefault();
          updateAppState({ zenFocusActive: false, zenModeEnabled: false });
          triggerToast('Zen Focus OFF');
          return;
        }
        setShowCommandPalette(false);
        setShowShortcutsModal(false);
        setIsPresenting(false);
        return;
      }

      if (isPresenting) {
        const lowerPres = e.key.toLowerCase();
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          setActiveSlideIndex((i) => Math.min(Math.max(0, frames.length - 1), i + 1));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActiveSlideIndex((i) => Math.max(0, i - 1));
        } else if (lowerPres === 'r') {
          e.preventDefault();
          const currentFrame = frames[activeSlideIndex];
          if (currentFrame) focusOnFrame(currentFrame);
        } else if (lowerPres === 'k') {
          e.preventDefault();
          setTool((t) => (t === 'laser' ? 'hand' : 'laser'));
        } else if (lowerPres === 's') {
          e.preventDefault();
          setSpotlightEnabled((v) => !v);
        } else if (lowerPres === 'g') {
          e.preventDefault();
          setShowSlideOverview((v) => !v);
        }
        return;
      }

      // Keyboard precision nudging & selection traversal
      if (
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        selectedIds.length > 0 &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        handleNudgeSelection(dx, dy);
        return;
      }

      if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (
          workspaceMode === 'sketch' &&
          !e.shiftKey &&
          selectedElements.length === 1 &&
          selectedElements[0] &&
          !selectedElements[0].locked &&
          selectedElements[0].type !== 'arrow' &&
          selectedElements[0].type !== 'line' &&
          selectedElements[0].type !== 'frame' &&
          selectedElements[0].type !== 'freedraw' &&
          !selectedElements[0].mindmapParentId
        ) {
          handleDirectionalSpawn(selectedElements[0].id, 'right');
          return;
        }
        if (
          workspaceMode === 'workshop' &&
          selectedElements.length === 1 &&
          (selectedElements[0].mindmapParentId ||
            getMindMapDescendantIds(sceneRef.current.elements, selectedElements[0].id).size > 0)
        ) {
          handleSpawnMindmap('child');
          return;
        }
        if (
          workspaceMode === 'workshop' &&
          !e.shiftKey &&
          selectedElements.length === 1 &&
          !selectedElements[0].locked &&
          isStickyElement(selectedElements[0])
        ) {
          handleDirectionalSpawn(selectedElements[0].id, 'right');
          return;
        }
        const hasMorphable = selectedElements.some(
          (el) =>
            (el.type === 'rectangle' || el.type === 'ellipse' || el.type === 'diamond' || el.type === 'sticky') &&
            !el.mindmapParentId
        );
        if (hasMorphable && selectedIds.length > 0) {
          const morphed = sceneRef.current.elements.map((el) => {
            if (!selectedIds.includes(el.id) || el.locked) return el;
            return morphElementShape(el, e.shiftKey);
          });
          commitElements(morphed, true, 'Morph Shape');
          canvasAudio.play('pop');
          triggerToast(`Morphed shape${selectedIds.length > 1 ? 's' : ''}`);
          return;
        }
        const currentFocus = selectedIds.length === 1 ? selectedIds[0] : null;
        const nextEl = getNextKeyboardFocusElementId(visibleElements, currentFocus, e.shiftKey);
        if (nextEl) {
          setSelectedIds([nextEl.id]);
          const label = nextEl.text?.trim() || nextEl.frameName?.trim() || nextEl.type;
          setLiveAnnouncement(`Selected ${nextEl.type}: ${label}. Press Enter to edit or Arrow keys to move.`);
        }
        return;
      }

      if (e.key === 'Enter' && interaction.type === 'drawing-multipoint' && draftElement) {
        e.preventDefault();
        const pts = (draftElement.points || []).slice(0, Math.max(1, interaction.confirmedCount));
        if (pts.length >= 2) {
          const lastPt = pts[pts.length - 1];
          const finalized = {
            ...draftElement,
            points: pts,
            width: lastPt.x,
            height: lastPt.y,
          };
          commitElements([...sceneRef.current.elements, finalized], true, `Add ${finalized.type}`);
          setSelectedIds([finalized.id]);
        }
        setDraftElement(null);
        setHoveredBindTargetId(null);
        setHoveredPort(null);
        setInteraction({ type: 'idle' });
        if (!toolLocked) setTool('selection');
        return;
      }

      if (e.key === 'Enter' && selectedElements.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        const hit = selectedElements[0];
        if (hit && hit.type !== 'freedraw' && hit.type !== 'image' && !hit.locked) {
          e.preventDefault();
          startInlineTextEditing(hit.id, hit.type === 'frame' ? hit.frameName || '' : hit.text || '', 'main');
          return;
        }
      }

      if (e.code === 'Space' && !e.repeat && !isPresenting) {
        e.preventDefault();
        setSpacePanning(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const json = serializeToExcalidrawJSON(sceneRef.current.elements, sceneRef.current.appState);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${sceneRef.current.title.replace(/\s+/g, '_').toLowerCase()}.excalidraw`;
        a.click();
        URL.revokeObjectURL(url);
        triggerToast('Downloaded .excalidraw (v2 JSON)');
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setShowExportModal(true);
        return;
      }

      if (e.key === ']' && selectedIds.length > 0) {
        e.preventDefault();
        handleReorderLayer(e.altKey ? 'forward' : 'front');
        return;
      }

      if (e.key === '[' && selectedIds.length > 0) {
        e.preventDefault();
        handleReorderLayer(e.altKey ? 'backward' : 'back');
        return;
      }

      if (e.key === "'" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        handleCycleGridStyle();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        const currMode = subAppToComplexityMode(resolveSceneSubApp(sceneRef.current));
        if (currMode === 'sketch') {
          setSketchLeftOpen((prev) => !prev);
        } else if (currMode === 'pro') {
          setArchLeftOpen((prev) => !prev);
        }
        return;
      }

      const lower = e.key.toLowerCase();

      if (lower === 'z' && !e.metaKey && !e.ctrlKey) {
        const isSketchNow = subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'sketch';
        if (e.altKey && !e.shiftKey) {
          e.preventDefault();
          handleToggleSketchZenFocus();
          return;
        }
        if (!e.altKey) {
          e.preventDefault();
          if (!e.shiftKey && isSketchNow) {
            handleToggleSketchZenFocus();
            return;
          }
          if (selectedIds.length > 0) {
            handleZoomToFit('selection');
            triggerToast('Zoomed to selection');
          }
          return;
        }
      }

      if (lower === 'q' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setToolLocked((prev) => {
          const next = !prev;
          triggerToast(next ? 'Tool Lock ON (Keep drawing active)' : 'Tool Lock OFF (Auto-return to Select)');
          return next;
        });
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'h' && selectedIds.length > 0) {
        e.preventDefault();
        handleFlipSelected('horizontal');
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'v' && selectedIds.length > 0) {
        e.preventDefault();
        handleFlipSelected('vertical');
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setShowRulers((v) => !v);
        return;
      }

      if (e.altKey && e.key === 'Tab' && selectedIds.length === 1) {
        e.preventDefault();
        handleSpawnMindmap('child');
        return;
      }

      if (e.altKey && e.key === 'Enter' && selectedIds.length === 1) {
        e.preventDefault();
        handleSpawnMindmap('sibling');
        return;
      }

      if (e.shiftKey && e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && selectedElements.length === 1) {
        const hit = selectedElements[0];
        if (
          workspaceMode === 'workshop' &&
          hit &&
          (hit.mindmapParentId || getMindMapDescendantIds(sceneRef.current.elements, hit.id).size > 0)
        ) {
          e.preventDefault();
          handleSpawnMindmap('sibling');
          return;
        }
        if (hit && hit.type !== 'arrow' && hit.type !== 'line' && hit.type !== 'frame' && !hit.locked) {
          e.preventDefault();
          handleDirectionalSpawn(hit.id, 'bottom');
          return;
        }
      }

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        if (subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'workshop') {
          cursorChatSlashOpenAtRef.current = performance.now();
          setCursorChatText('');
          setCursorChatOpen((open) => !open);
          return;
        }
        const sx = Math.round(viewportSize.width / 2 - 160);
        const sy = Math.round(viewportSize.height * 0.34);
        setSlashMenuOpenPos({
          screenX: sx,
          screenY: sy,
          worldPt: screenToWorld(viewportSize.width / 2, viewportSize.height / 2),
        });
        return;
      }

      if (e.altKey || e.metaKey || e.ctrlKey) return;

      if (
        e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key.toLowerCase() === 's' &&
        subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'workshop'
      ) {
        e.preventDefault();
        setWorkshopBulkStickyTick((t) => t + 1);
        return;
      }

      if (
        e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'f' &&
        subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'workshop'
      ) {
        e.preventDefault();
        if (selectedIds.length > 0) {
          handleWrapSelectionInSection();
        } else {
          setTool('frame');
          triggerToast('Drag on canvas to create a Section');
        }
        return;
      }

      if (
        e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        lower === 'c' &&
        subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'sketch'
      ) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('velum-toggle-sketch-comments'));
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'sketch') {
          window.dispatchEvent(new CustomEvent('velum-toggle-sketch-library'));
        } else {
          toggleStencilDrawer();
        }
        return;
      }

      if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        toggleInspectorDrawer();
        return;
      }

      if (!e.shiftKey && lower === 'z' && subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'sketch') {
        e.preventDefault();
        handleToggleSketchZenFocus();
        return;
      }

      const keyMap: Record<string, ElementType> = {
        '1': 'selection',
        v: 'selection',
        h: 'hand',
        '2': 'rectangle',
        r: 'rectangle',
        '3': 'diamond',
        d: 'diamond',
        '4': 'ellipse',
        o: 'ellipse',
        c: 'cylinder',
        '5': 'arrow',
        a: 'arrow',
        '6': 'line',
        l: 'line',
        '7': 'freedraw',
        p: 'freedraw',
        m: 'highlighter',
        '8': 'text',
        t: 'text',
        n: 'sticky',
        s: 'sticky',
        f: 'frame',
        k: 'laser',
        '0': 'eraser',
        e: 'eraser',
        i: 'eyedropper',
      };
      if (lower === '9') {
        e.preventDefault();
        imageInputRef.current?.click();
      } else if (lower === 'h' && !e.repeat && subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'workshop') {
        e.preventDefault();
        handleTriggerLocalHighFive();
      } else if (lower === 'n' && subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'workshop') {
        e.preventDefault();
        setTool('sticky');
        setWorkshopStickyFlyoutTick((n) => n + 1);
      } else if (lower === 'e' && subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'workshop') {
        e.preventDefault();
        setWorkshopStickersFlyoutTick((n) => n + 1);
      } else if (keyMap[lower]) {
        const isSketchNow = subAppToComplexityMode(resolveSceneSubApp(sceneRef.current)) === 'sketch';
        const nextTool: ElementType = isSketchNow && lower === 'c' ? 'callout' : keyMap[lower];
        if (isSketchNow && lower === 'a' && !e.repeat && toolRef.current === 'arrow') {
          const order: ArrowRouting[] = ['straight', 'curved', 'elbow'];
          const nextRouting = order[(order.indexOf(arrowRouting) + 1) % order.length];
          setArrowRouting(nextRouting);
          if (selectedIds.length > 0) {
            const hasConn = selectedElements.some((el) => el.type === 'arrow' || el.type === 'line');
            if (hasConn) {
              applyPropertyToSelected({ arrowRouting: nextRouting });
            }
          }
          triggerToast(
            nextRouting === 'curved'
              ? 'Curved arrow'
              : nextRouting === 'elbow'
              ? 'Elbow arrow'
              : 'Straight arrow'
          );
          return;
        }
        if (
          nextTool === 'rectangle' ||
          nextTool === 'ellipse' ||
          nextTool === 'diamond' ||
          nextTool === 'cylinder'
        ) {
          setActiveShapeKind(nextTool);
        }
        if (SPRING_LOAD_TOOL_KEYS[lower] && !e.repeat && toolRef.current !== nextTool) {
          holdKeyRef.current = {
            key: lower,
            toolBefore: toolRef.current,
            heldTool: nextTool,
            pressedAt: performance.now(),
            usedPointer: false,
          };
        }
        if (isSketchNow && nextTool !== 'selection' && nextTool !== 'hand') {
          setSelectedIds([]);
        }
        setTool(nextTool);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePanning(false);
      }
      if (e.key === 'Alt') {
        setAltPressed(false);
        setAltHoveredElementId(null);
      }
      const lowerUp = e.key.toLowerCase();
      if (holdKeyRef.current && holdKeyRef.current.key === lowerUp) {
        const info = holdKeyRef.current;
        holdKeyRef.current = null;
        const result = evaluateHoldKeyRelease({
          toolBeforeKey: info.toolBefore,
          heldTool: info.heldTool,
          currentActiveTool: toolRef.current,
          pressedAtMs: info.pressedAt,
          releasedAtMs: performance.now(),
          usedPointerDuringHold: info.usedPointer,
        });
        if (result.shouldRevert) {
          setTool(result.nextTool);
        }
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable ||
        editingElementId !== null;
      if (isTyping) return;

      const items = e.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              externalFocusDirtyRef.current = false;
              handleImageFile(file);
              return;
            }
          }
        }
      }

      const plainText = e.clipboardData?.getData('text/plain') || '';
      if (plainText.trim()) {
        if (!externalFocusDirtyRef.current && clipboardElements.length > 0 && plainText === lastCopyTokenRef.current) {
          e.preventDefault();
          handlePasteClipboard();
          return;
        }
        externalFocusDirtyRef.current = false;
        const centerWorld = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
        if (looksLikeSQLDDL(plainText)) {
          e.preventDefault();
          const rawSqlEls = parseSQLDDLToElements(plainText, centerWorld, effectiveTheme);
          if (rawSqlEls.length > 0) {
            const sqlEls = offsetElementsToPreventStacking(rawSqlEls, sceneRef.current.elements);
            commitElements([...sceneRef.current.elements, ...sqlEls], true, 'Paste SQL ERD');
            setSelectedIds(sqlEls.map((el) => el.id));
            setGhostStartersDismissed(true);
            triggerToast(`Parsed SQL DDL into ${sqlEls.length} native table & relation elements`);
            return;
          }
        }
        if (looksLikeStructuredJSON(plainText)) {
          e.preventDefault();
          const jsonEls = parseJSONToDiagramElements(plainText, centerWorld, effectiveTheme);
          if (jsonEls.length > 0) {
            commitElements([...sceneRef.current.elements, ...jsonEls], true, 'Paste JSON Schema');
            setSelectedIds(jsonEls.map((el) => el.id));
            setGhostStartersDismissed(true);
            triggerToast(`Parsed JSON into ${jsonEls.length} connected diagram nodes`);
            return;
          }
        }
        const parsedSheet =
          workspaceMode !== 'workshop' && plainText.includes('\t')
            ? parseSpreadsheetClipboardToTableData(plainText)
            : null;
        if (parsedSheet) {
          e.preventDefault();
          const pastedTable = createWorkshopTableElement(centerWorld, parsedSheet.rows, effectiveTheme);
          const [staggeredTbl] = offsetElementsToPreventStacking([pastedTable], sceneRef.current.elements);
          commitElements([...sceneRef.current.elements, staggeredTbl], true, 'Paste Spreadsheet Table');
          setSelectedIds([staggeredTbl.id]);
          setGhostStartersDismissed(true);
          triggerToast(
            `Pasted ${parsedSheet.rows.length}×${parsedSheet.rows[0]?.length || 0} spreadsheet table`
          );
          return;
        }
        const classified = classifyClipboardText(plainText);
        e.preventDefault();
        if (classified.kind !== 'plain') {
          setSmartPaste(classified);
          triggerToast(`Detected ${classified.summary} — pick a canvas format`);
        } else {
          const created = buildElementsFromSmartPaste(plainText, 'text', centerWorld, effectiveTheme);
          if (created.length > 0) {
            commitElements([...sceneRef.current.elements, ...created], true, 'Paste Text');
            setSelectedIds(created.map((c) => c.id));
            setGhostStartersDismissed(true);
            triggerToast('Pasted text onto canvas');
          }
        }
        return;
      }

      if (clipboardElements.length > 0) {
        e.preventDefault();
        handlePasteClipboard();
      }
    };

    const onWindowBlur = () => {
      externalFocusDirtyRef.current = true;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('paste', onPaste);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    clipboardElements.length,
    commitElements,
    editingElementId,
    effectiveTheme,
    frames.length,
    handleAlign,
    handleCopySelected,
    handleCopyStyles,
    handleCutSelected,
    handleCycleGridStyle,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleGroupToggle,
    handleImageFile,
    handleNudgeSelection,
    handlePasteClipboard,
    handlePasteStyles,
    handleRedo,
    handleReorderLayer,
    handleSpawnMindmap,
    handleTidyGrid,
    handleToggleEditorTheme,
    handleToggleLockSelected,
    handleToggleSketchZenFocus,
    handleUndo,
    handleZoomStep,
    handleZoomToFit,
    isPresenting,
    scene.appState.zenModeEnabled,
    screenToWorld,
    selectedElements,
    selectedIds,
    showMainMenu,
    showThemeGridPopover,
    startInlineTextEditing,
    triggerToast,
    updateAppState,
    viewportSize.height,
    viewportSize.width,
    workshopHeaderPopover,
    closeAllTransientPopovers,
  ]);

  // Auto-dismiss all non-permanent floating drawers/menus when clicking in any neutral area outside
  useEffect(() => {
    const handleGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Ignore clicks inside drawers/panels/modals/buttons that toggle them
      if (
        target.closest('[data-testid="shape-library-sidebar"]') ||
        target.closest('[data-testid="ai-studio-drawer"]') ||
        target.closest('[data-testid="studio-inspector-sidebar"]') ||
        target.closest('[aria-label="Layers and Outline"]') ||
        target.closest('[aria-label="Version history"]') ||
        target.closest('[data-testid="studio-customizer-drawer"]') ||
        target.closest('[data-testid="find-replace-panel"]') ||
        target.closest('[data-testid="color-studio-popover"]') ||
        target.closest('[data-testid="selection-quick-bar"]') ||
        target.closest('[data-testid="shape-tool-menu"]') ||
        target.closest('[data-testid="toggle-shape-library-btn"]') ||
        target.closest('[data-testid="toggle-inspector-btn"]') ||
        target.closest('[data-testid="studio-app-menu-btn"]') ||
        target.closest('[data-testid="studio-main-menu-popover"]') ||
        target.closest('[aria-label="Mobile Studio Menu"]') ||
        target.closest('[data-testid="brand-kit-graph-drawer"]') ||
        target.closest('[data-testid="creative-studio-strip"]') ||
        target.closest('[data-testid="creative-studio-strip-toggle"]') ||
        target.closest('[data-testid="top-theme-grid-btn"]') ||
        target.closest('[data-testid="theme-grid-popover"]') ||
        target.closest('[data-testid="workshop-header-collab-cluster"]') ||
        target.closest('[data-testid="workshop-voting-results-panel"]') ||
        target.closest('[data-testid="workshop-summary-card-panel"]') ||
        target.closest('[data-testid="editor-open-mermaid-btn"]') ||
        target.closest('[role="dialog"]') ||
        target.closest('button[aria-label="Open Personal Workspace & Style Studio"]')
      ) {
        return;
      }

      if (
        showMainMenu ||
        showThemeGridPopover ||
        showShapeMenu ||
        showZoomMenu ||
        showStencilDrawer ||
        showLayersPanel ||
        showHistoryDrawer ||
        showAIDrawer ||
        showInspectorDrawer ||
        showFindReplace ||
        showTimerPopover ||
        workshopHeaderPopover !== null ||
        showVotingResultsModal ||
        workshopSummaryCard !== null ||
        colorStudioMode !== null ||
        showCreativeStudioMenu
      ) {
        closeAllTransientPopovers();
      }
    };

    window.addEventListener('pointerdown', handleGlobalPointerDown, { capture: true });
    return () => window.removeEventListener('pointerdown', handleGlobalPointerDown, { capture: true });
  }, [
    showMainMenu,
    showThemeGridPopover,
    showShapeMenu,
    showZoomMenu,
    showStencilDrawer,
    showLayersPanel,
    showHistoryDrawer,
    showAIDrawer,
    showInspectorDrawer,
    showFindReplace,
    showTimerPopover,
    workshopHeaderPopover,
    showVotingResultsModal,
    workshopSummaryCard,
    colorStudioMode,
    showCreativeStudioMenu,
    closeAllTransientPopovers,
  ]);

  // Smooth eased presentation camera transition between frames
  const focusOnFrame = useCallback(
    (frame: ExcalidrawElement) => {
      const container = containerRef.current;
      if (!container) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const b = getNormalizedBounds(frame);
      const pad = 72;
      const targetZoom = Math.min((cw - pad * 2) / b.width, (ch - pad * 2) / b.height, 1.5);
      const target = {
        zoom: targetZoom,
        scrollX: cw / 2 - b.centerX * targetZoom,
        scrollY: ch / 2 - b.centerY * targetZoom,
      };
      const start = {
        zoom: sceneRef.current.appState.zoom,
        scrollX: sceneRef.current.appState.scrollX,
        scrollY: sceneRef.current.appState.scrollY,
      };
      if (presentAnimRafRef.current) window.cancelAnimationFrame(presentAnimRafRef.current);
      const t0 = performance.now();
      const duration = 420;
      const step = (now: number) => {
        const progress = Math.min(1, (now - t0) / duration);
        const vp = interpolateViewport(start, target, progress);
        onUpdateSceneRef.current({
          ...sceneRef.current,
          appState: { ...sceneRef.current.appState, ...vp },
        });
        if (progress < 1) {
          presentAnimRafRef.current = window.requestAnimationFrame(step);
        } else {
          presentAnimRafRef.current = null;
        }
      };
      presentAnimRafRef.current = window.requestAnimationFrame(step);
    },
    []
  );

  // Critically damped spring-physics camera glide (Compass, Bookmarks, Fit, Reset, Search)
  const animateViewportTo = useCallback(
    (targetScrollX: number, targetScrollY: number, targetZoom?: number) => {
      const curr = sceneRef.current.appState;
      if (presentAnimRafRef.current) {
        window.cancelAnimationFrame(presentAnimRafRef.current);
        presentAnimRafRef.current = null;
      }
      if (!springViewportRef.current.active) {
        springViewportRef.current = createSpringViewportState({
          zoom: curr.zoom,
          scrollX: curr.scrollX,
          scrollY: curr.scrollY,
        });
      }
      springViewportRef.current = setSpringViewportTarget(springViewportRef.current, {
        zoom: targetZoom ?? curr.zoom,
        scrollX: targetScrollX,
        scrollY: targetScrollY,
      });
      ensureSpringLoopRunning();
    },
    [ensureSpringLoopRunning]
  );

  // Pillar 1: 4-way Directional Spawn ("Zero-Tool-Switch Diagramming")
  const handleDirectionalSpawn = useCallback(
    (sourceId: string, direction: SpawnDirection) => {
      const source = sceneRef.current.elements.find((e) => e.id === sourceId && !e.isDeleted);
      if (!source) return;
      const { node, arrow } = computeDirectionalSpawn(source, direction, sceneRef.current.elements);
      const activeMode = subAppToComplexityMode(resolveSceneSubApp(sceneRef.current));
      const styledArrow: ExcalidrawElement =
        activeMode === 'sketch' ? { ...arrow, arrowRouting: 'elbow' } : arrow;
      let nextEls = [...sceneRef.current.elements, node, styledArrow];
      if (polishPrefs.autoTidyLive) {
        nextEls = untangleConnectedGraph(nextEls, null, {
          direction: polishPrefs.untangleDirection,
          density: polishPrefs.untangleDensity,
          connectorStyle: polishPrefs.untangleConnectorStyle,
        });
      }
      commitElements(nextEls, true, `Branch ${direction}`);
      setSelectedIds([node.id]);
      startInlineTextEditing(node.id, '');
      triggerOneTimeNudge(
        'directional_spawn',
        'Tip: Double-click empty canvas anytime for instant text, or press Tab / Shift+Enter to branch.',
        'Tab'
      );
    },
    [
      commitElements,
      polishPrefs.autoTidyLive,
      polishPrefs.untangleConnectorStyle,
      polishPrefs.untangleDensity,
      polishPrefs.untangleDirection,
      startInlineTextEditing,
      triggerOneTimeNudge,
    ]
  );

  // Pillar 2: Direct Corner Radius Live Drag + Commit
  const handleCornerRadiusLive = useCallback((elementId: string, radius: number) => {
    const next = sceneRef.current.elements.map((el) =>
      el.id === elementId ? { ...el, borderRadius: radius, version: el.version + 1 } : el
    );
    onUpdateSceneRef.current({ ...sceneRef.current, elements: next });
  }, []);

  const handleCornerRadiusCommit = useCallback(
    (elementId: string, radius: number) => {
      const next = sceneRef.current.elements.map((el) =>
        el.id === elementId ? { ...el, borderRadius: radius, version: el.version + 1 } : el
      );
      commitElements(next, true, `Corner Radius ${radius}px`);
    },
    [commitElements]
  );

  // Pillar 2: Live Equal-Spacing Bars Drag + Commit
  const handleUniformSpacingLive = useCallback(
    (orderedIds: string[], axis: 'horizontal' | 'vertical', gapPx: number) => {
      const next = applyUniformSpacing(sceneRef.current.elements, orderedIds, axis, gapPx);
      onUpdateSceneRef.current({ ...sceneRef.current, elements: next });
    },
    []
  );

  const handleUniformSpacingCommit = useCallback(
    (orderedIds: string[], axis: 'horizontal' | 'vertical', gapPx: number) => {
      const next = applyUniformSpacing(sceneRef.current.elements, orderedIds, axis, gapPx);
      commitElements(next, true, `Space ${gapPx}px`);
    },
    [commitElements]
  );

  // Pillar 3: Camera Bookmarks (Board Chapters)
  const handleAddBookmark = useCallback(
    (name: string) => {
      const bm: CameraBookmark = {
        id: `bm_${Date.now()}`,
        name,
        scrollX: Math.round(sceneRef.current.appState.scrollX),
        scrollY: Math.round(sceneRef.current.appState.scrollY),
        zoom: sceneRef.current.appState.zoom,
      };
      const existing = sceneRef.current.bookmarks || [];
      onUpdateSceneRef.current({ ...sceneRef.current, bookmarks: [...existing, bm] });
      triggerToast(`Pinned view "${name}"`);
    },
    [triggerToast]
  );

  const handleJumpBookmark = useCallback(
    (bm: CameraBookmark) => {
      animateViewportTo(bm.scrollX, bm.scrollY, bm.zoom);
      triggerToast(`Jumped to "${bm.name}"`);
    },
    [animateViewportTo, triggerToast]
  );

  const handleDeleteBookmark = useCallback((bookmarkId: string) => {
    const existing = sceneRef.current.bookmarks || [];
    onUpdateSceneRef.current({
      ...sceneRef.current,
      bookmarks: existing.filter((b) => b.id !== bookmarkId),
    });
  }, []);

  // Pillar 4: Untangle & Tidy + Harmonize Palette + Format Painter + Swap
  const handleUntangleBoard = useCallback(
    (direction: 'LR' | 'TB', selectedOnly = false) => {
      const scope = selectedOnly && selectedIds.length >= 2 ? selectedIds : null;
      const next = untangleConnectedGraph(sceneRef.current.elements, scope, {
        direction,
        density: polishPrefs.untangleDensity,
        connectorStyle: polishPrefs.untangleConnectorStyle,
      });
      commitElements(next, true, `Untangle (${direction})`);
      triggerToast(
        scope ? `Untangled ${scope.length} selected items` : `Untangled board (${direction})`
      );
    },
    [
      commitElements,
      polishPrefs.untangleConnectorStyle,
      polishPrefs.untangleDensity,
      selectedIds,
      triggerToast,
    ]
  );

  const handleApplyHarmonizePalette = useCallback(
    (paletteId: HarmonizePaletteId) => {
      const next = harmonizeBoardElements(sceneRef.current.elements, paletteId, effectiveTheme);
      commitElements(next, true, `Harmonize Palette (${paletteId})`);
      triggerToast('Harmonized board palette');
    },
    [commitElements, effectiveTheme, triggerToast]
  );

  // Phase 4: 1-Click "Board Looks" (Complete Visual Theme Kits)
  const handleApplyBoardLook = useCallback(
    (lookId: BoardLookId) => {
      const curr = sceneRef.current;
      const { elements: styledEls, appStatePatch, kit } = applyBoardLookToScene(
        curr.elements,
        curr.appState,
        lookId
      );
      commitElements(styledEls, true, `Board Look (${kit.label})`);
      updateAppState(appStatePatch);
      setRoughness(kit.roughness);
      setFontFamily(kit.fontFamily);
      onSetAppTheme?.(kit.theme);
      triggerToast(`Applied "${kit.label}" look (⌘Z to undo)`);
    },
    [commitElements, onSetAppTheme, triggerToast, updateAppState]
  );

  // Phase 4: 1-Click "Make It Clean" (Auto-Beautify Board)
  const handleAutoBeautify = useCallback(() => {
    const cw = containerRef.current?.clientWidth || viewportSize.width;
    const ch = containerRef.current?.clientHeight || viewportSize.height;
    const { elements: beautified, targetViewport } = applyAutoBeautifyBoard(
      sceneRef.current.elements,
      cw,
      ch,
      effectiveTheme,
      { direction: polishPrefs.untangleDirection }
    );
    commitElements(beautified, true, 'Make It Clean (Auto-Beautify)');
    if (targetViewport) {
      animateViewportTo(targetViewport.scrollX, targetViewport.scrollY, targetViewport.zoom);
    }
    triggerToast('Board cleaned, harmonized & centered (⌘Z to undo)');
  }, [
    animateViewportTo,
    commitElements,
    effectiveTheme,
    polishPrefs.untangleDirection,
    triggerToast,
    viewportSize.height,
    viewportSize.width,
  ]);

  // Listen for 1-Click Board Look requests triggered from StudioStyleDrawer
  useEffect(() => {
    const onLookRequest = (e: Event) => {
      const custom = e as CustomEvent<BoardLookId>;
      if (custom.detail) handleApplyBoardLook(custom.detail);
    };
    window.addEventListener('velum-apply-board-look', onLookRequest);
    return () => window.removeEventListener('velum-apply-board-look', onLookRequest);
  }, [handleApplyBoardLook]);

  // Auto-fit diagram bounds once mounted & on layout/page transitions so canvas frames cleanly
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canvasContainerEl || visibleElements.length === 0) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw < 240 || ch < 200) return;
    const fitKey = `${scene.id}:${workspaceMode === 'pro' ? archLayoutMode : workspaceMode}:${activePageId || 'main'}`;
    const prevMeta = bootFitMetaRef.current;
    const settledLayoutResize =
      prevMeta &&
      prevMeta.sceneId === fitKey &&
      Date.now() - prevMeta.at < 1200 &&
      (Math.abs(prevMeta.cw - cw) > 24 || Math.abs(prevMeta.ch - ch) > 24);
    if (mobileAutoFitDoneRef.current === fitKey && !settledLayoutResize) return;
    mobileAutoFitDoneRef.current = fitKey;
    bootFitMetaRef.current = { sceneId: fitKey, cw, ch, at: Date.now() };
    const bounds = getSelectionBounds(
      visibleElements,
      visibleElements.map((el) => el.id)
    );
    if (!bounds) return;
    const fitVp = computeFitBoundsViewport(bounds, cw, ch, cw < 768 ? 40 : 56, 1.0);
    springViewportRef.current = snapSpringViewportImmediate(fitVp);
    updateAppState(fitVp);
  }, [activePageId, archLayoutMode, canvasContainerEl, scene.id, updateAppState, viewportSize.height, viewportSize.width, visibleElements, workspaceMode]);

  const handleToggleFormatPainter = useCallback(() => {
    if (formatPainterStyle) {
      setFormatPainterStyle(null);
      return;
    }
    const src = selectedElements[0];
    if (!src) return;
    setFormatPainterStyle({
      strokeColor: src.strokeColor,
      backgroundColor: src.backgroundColor,
      fillStyle: src.fillStyle,
      strokeWidth: src.strokeWidth,
      strokeStyle: src.strokeStyle,
      roughness: src.roughness,
      opacity: src.opacity,
      fillOpacity: src.fillOpacity,
      borderRadius: src.borderRadius,
      shadow: src.shadow,
      gradientEndColor: src.gradientEndColor,
      gradientAngle: src.gradientAngle,
      fontFamily: src.fontFamily,
      fontSize: src.fontSize,
    });
    triggerToast('Format painter armed — click any shape to stamp style');
  }, [formatPainterStyle, selectedElements, triggerToast]);

  const handleSwapSelectedPair = useCallback(() => {
    if (selectedIds.length !== 2) return;
    const next = swapTwoElements(sceneRef.current.elements, selectedIds[0], selectedIds[1]);
    commitElements(next, true, 'Swap Positions');
    triggerToast('Swapped positions');
  }, [commitElements, selectedIds, triggerToast]);

  // Pillar 5: Smart Paste Builder
  const handleApplySmartPaste = useCallback(
    (mode: SmartPasteMode) => {
      if (!smartPaste) return;
      const centerWorld = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
      const created = buildElementsFromSmartPaste(smartPaste.raw, mode, centerWorld, effectiveTheme);
      if (created.length > 0) {
        commitElements([...sceneRef.current.elements, ...created], true, `Smart Paste (${mode})`);
        setSelectedIds(created.map((e) => e.id));
        setGhostStartersDismissed(true);
        triggerToast(`Inserted ${mode} (${created.length} item${created.length > 1 ? 's' : ''})`);
      }
      setSmartPaste(null);
    },
    [commitElements, effectiveTheme, screenToWorld, smartPaste, triggerToast, viewportSize.height, viewportSize.width]
  );

  // Pillar 6: Ghost Starter Cards on Blank Canvas
  const handlePickGhostStarter = useCallback(
    (kind: 'flowchart' | 'mindmap' | 'brainstorm' | 'blank') => {
      setGhostStartersDismissed(true);
      if (kind === 'blank') return;
      const centerWorld = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
      let created: ExcalidrawElement[] = [];
      if (kind === 'flowchart') {
        created = buildElementsFromSmartPaste(
          'Discover Idea\nDesign Prototype\nShip & Iterate',
          'flowchart',
          centerWorld,
          effectiveTheme
        );
      } else if (kind === 'mindmap') {
        created = buildElementsFromSmartPaste(
          'Core Vision\nUser Experience\nArchitecture\nLaunch Plan',
          'mindmap',
          centerWorld,
          effectiveTheme
        );
      } else {
        const notes = ['Key Goal', 'Open Question', 'Quick Win'];
        const colors =
          effectiveTheme === 'dark'
            ? [
                { s: '#f59e0b', f: '#332512' },
                { s: '#34d399', f: '#102b23' },
                { s: '#6e91ff', f: '#172240' },
              ]
            : [
                { s: '#c26b13', f: '#fff4df' },
                { s: '#0d7a52', f: '#e6f7f0' },
                { s: '#254edb', f: '#ebf0ff' },
              ];
        created = notes.map((text, idx) =>
          createExcalidrawElement({
            type: 'sticky',
            x: Math.round(centerWorld.x - 320 + idx * 230),
            y: Math.round(centerWorld.y - 80),
            width: 196,
            height: 156,
            strokeColor: colors[idx].s,
            backgroundColor: colors[idx].f,
            fillStyle: 'solid',
            shadow: 'subtle',
            fontSize: 16,
            text,
          })
        );
      }
      if (created.length > 0) {
        commitElements([...sceneRef.current.elements, ...created], true, `Starter (${kind})`);
        setSelectedIds([created[0].id]);
      }
    },
    [commitElements, effectiveTheme, screenToWorld, viewportSize.height, viewportSize.width]
  );

  // Pillar 7: Radial Quick Menu Actions
  const handleRadialAction = useCallback(
    (
      action: 'branch' | 'color' | 'formatCopy' | 'duplicate' | 'untangle' | 'delete',
      elementId: string
    ) => {
      if (!selectedIds.includes(elementId)) {
        setSelectedIds([elementId]);
      }
      if (action === 'branch') {
        handleDirectionalSpawn(elementId, 'right');
      } else if (action === 'color') {
        setColorStudioMode('fill');
      } else if (action === 'formatCopy') {
        const src = sceneRef.current.elements.find((e) => e.id === elementId);
        if (src) {
          setFormatPainterStyle({
            strokeColor: src.strokeColor,
            backgroundColor: src.backgroundColor,
            fillStyle: src.fillStyle,
            strokeWidth: src.strokeWidth,
            strokeStyle: src.strokeStyle,
            roughness: src.roughness,
            borderRadius: src.borderRadius,
            shadow: src.shadow,
          });
          triggerToast('Style copied — click any shape to paint');
        }
      } else if (action === 'duplicate') {
        handleDuplicateSelected();
      } else if (action === 'untangle') {
        handleUntangleBoard('LR', false);
      } else if (action === 'delete') {
        handleDeleteSelected();
      }
    },
    [
      handleDeleteSelected,
      handleDirectionalSpawn,
      handleDuplicateSelected,
      handleUntangleBoard,
      selectedIds,
      triggerToast,
    ]
  );

  // Pillar 8: Zero-Backend Offline Shareable URL Generator (#velum-board=...)
  const handleGenerateOfflineShareLink = useCallback(async () => {
    setOfflineShareBusy(true);
    try {
      const hash = await encodeBoardToUrlHash(sceneRef.current);
      const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
      setOfflineShareUrl(fullUrl);
      const kb = (hash.length / 1024).toFixed(1);
      setOfflineShareSize(`${kb} KB URL`);
      try {
        await navigator.clipboard.writeText(fullUrl);
        triggerToast(`Copied zero-cloud offline link (${kb} KB)`);
      } catch {
        triggerToast(`Generated offline link (${kb} KB)`);
      }
    } finally {
      setOfflineShareBusy(false);
    }
  }, [triggerToast]);

  useEffect(() => {
    if (isPresenting && frames[activeSlideIndex]) {
      focusOnFrame(frames[activeSlideIndex]);
    }
  }, [activeSlideIndex, isPresenting]);

  // Helper: Draw rich arrowheads cleanly (arrow, triangle, diamond, dot, crowsfoot, bar)
  const drawArrowhead = (
    ctx: CanvasRenderingContext2D,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    headType: ExcalidrawElement['endArrowhead'],
    color: string,
    strokeW: number
  ) => {
    if (!headType) return;
    if (Math.hypot(toX - fromX, toY - fromY) < 0.01) return;
    const angle = Math.atan2(toY - fromY, toX - fromX);
    const len = 12 + strokeW * 1.5;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = strokeW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (headType === 'dot') {
      ctx.beginPath();
      ctx.arc(toX, toY, 4 + strokeW * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (headType === 'bar') {
      ctx.beginPath();
      ctx.moveTo(toX + Math.cos(angle + Math.PI / 2) * 8, toY + Math.sin(angle + Math.PI / 2) * 8);
      ctx.lineTo(toX - Math.cos(angle + Math.PI / 2) * 8, toY - Math.sin(angle + Math.PI / 2) * 8);
      ctx.stroke();
    } else if (headType === 'diamond') {
      const backX = toX - len * 1.2 * Math.cos(angle);
      const backY = toY - len * 1.2 * Math.sin(angle);
      const midX = toX - len * 0.6 * Math.cos(angle);
      const midY = toY - len * 0.6 * Math.sin(angle);
      const perpX = Math.cos(angle - Math.PI / 2) * len * 0.36;
      const perpY = Math.sin(angle - Math.PI / 2) * len * 0.36;
      ctx.beginPath();
      ctx.moveTo(toX, toY);
      ctx.lineTo(midX + perpX, midY + perpY);
      ctx.lineTo(backX, backY);
      ctx.lineTo(midX - perpX, midY - perpY);
      ctx.closePath();
      ctx.fill();
    } else if (headType === 'crowsfoot') {
      const baseX = toX - len * 0.9 * Math.cos(angle);
      const baseY = toY - len * 0.9 * Math.sin(angle);
      const w1x = toX + Math.cos(angle - Math.PI / 2) * len * 0.45;
      const w1y = toY + Math.sin(angle - Math.PI / 2) * len * 0.45;
      const w2x = toX + Math.cos(angle + Math.PI / 2) * len * 0.45;
      const w2y = toY + Math.sin(angle + Math.PI / 2) * len * 0.45;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(w1x, w1y);
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(w2x, w2y);
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
    } else if (headType === 'one-mandatory') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const px = Math.cos(angle - Math.PI / 2) * 7.5;
      const py = Math.sin(angle - Math.PI / 2) * 7.5;
      const b1x = toX - 5 * cos;
      const b1y = toY - 5 * sin;
      const b2x = toX - 10.5 * cos;
      const b2y = toY - 10.5 * sin;
      ctx.beginPath();
      ctx.moveTo(b1x - px, b1y - py);
      ctx.lineTo(b1x + px, b1y + py);
      ctx.moveTo(b2x - px, b2y - py);
      ctx.lineTo(b2x + px, b2y + py);
      ctx.stroke();
    } else if (headType === 'one-optional') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const px = Math.cos(angle - Math.PI / 2) * 7.5;
      const py = Math.sin(angle - Math.PI / 2) * 7.5;
      const bx = toX - 5 * cos;
      const by = toY - 5 * sin;
      const cx = toX - 13 * cos;
      const cy = toY - 13 * sin;
      ctx.beginPath();
      ctx.moveTo(bx - px, by - py);
      ctx.lineTo(bx + px, by + py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = effectiveTheme === 'dark' ? '#0f172a' : '#ffffff';
      ctx.fill();
      ctx.stroke();
    } else if (headType === 'many-mandatory') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const baseX = toX - len * 0.85 * cos;
      const baseY = toY - len * 0.85 * sin;
      const px = Math.cos(angle - Math.PI / 2);
      const py = Math.sin(angle - Math.PI / 2);
      const w1x = toX + px * len * 0.44;
      const w1y = toY + py * len * 0.44;
      const w2x = toX - px * len * 0.44;
      const w2y = toY - py * len * 0.44;
      const barX = toX - (len * 0.85 + 5) * cos;
      const barY = toY - (len * 0.85 + 5) * sin;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(w1x, w1y);
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(w2x, w2y);
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(toX, toY);
      ctx.moveTo(barX - px * 7.5, barY - py * 7.5);
      ctx.lineTo(barX + px * 7.5, barY + py * 7.5);
      ctx.stroke();
    } else if (headType === 'many-optional') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const baseX = toX - len * 0.85 * cos;
      const baseY = toY - len * 0.85 * sin;
      const px = Math.cos(angle - Math.PI / 2);
      const py = Math.sin(angle - Math.PI / 2);
      const w1x = toX + px * len * 0.44;
      const w1y = toY + py * len * 0.44;
      const w2x = toX - px * len * 0.44;
      const w2y = toY - py * len * 0.44;
      const cx = toX - (len * 0.85 + 6.5) * cos;
      const cy = toY - (len * 0.85 + 6.5) * sin;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(w1x, w1y);
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(w2x, w2y);
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = effectiveTheme === 'dark' ? '#0f172a' : '#ffffff';
      ctx.fill();
      ctx.stroke();
    } else if (headType === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(toX, toY);
      ctx.lineTo(toX - len * Math.cos(angle - Math.PI / 6), toY - len * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(toX - len * Math.cos(angle + Math.PI / 6), toY - len * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(toX - len * Math.cos(angle - Math.PI / 6), toY - len * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(toX, toY);
      ctx.lineTo(toX - len * Math.cos(angle + Math.PI / 6), toY - len * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    }
    ctx.restore();
  };

  // Main high-DPI Rough.js canvas renderer
  const renderStudioCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = computeCanvasHdDpr(window.devicePixelRatio);
    const canvasRect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, canvasRect.width || container.clientWidth || viewportSize.width);
    const cssH = Math.max(1, canvasRect.height || container.clientHeight || viewportSize.height);
    const width = Math.max(1, Math.round(cssW));
    const height = Math.max(1, Math.round(cssH));
    const targetBackingW = Math.max(1, Math.round(cssW * dpr));
    const targetBackingH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== targetBackingW || canvas.height !== targetBackingH) {
      canvas.width = targetBackingW;
      canvas.height = targetBackingH;
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const theme = effectiveTheme;
    const isSketchCanvas = workspaceMode === 'sketch';
    const isWorkshopCanvas = workspaceMode === 'workshop';
    const isArchitectCanvas = !isSketchCanvas && !isWorkshopCanvas;
    const accentHex = isSketchCanvas
      ? theme === 'dark'
        ? '#818CF8'
        : '#4F46E5'
      : isWorkshopCanvas
      ? theme === 'dark'
        ? '#FF703D'
        : '#FF5A1F'
      : theme === 'dark'
      ? '#3898EC'
      : '#2866DF';
    const resolvedSnapToken =
      typeof window !== 'undefined' && containerRef.current
        ? getComputedStyle(containerRef.current).getPropertyValue('--velum-snap-guide').trim()
        : '';
    const snapPinkHex = resolvedSnapToken || (theme === 'dark' ? '#F472B6' : '#FF3D8B');
    const brassHex = theme === 'dark' ? '#FBBF24' : '#F59E0B';
    ctx.save();
    ctx.setTransform(targetBackingW / cssW, 0, 0, targetBackingH / cssH, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Crisp Luminous Canvas Surfaces: Sketch (#FAFBFC), Workshop (#FCFDFE), Architect (#F8FAFD), Dark (#0E1118)
    const rawBg = scene.appState.viewBackgroundColor;
    const isDarkBgHex =
      rawBg === '#0E1014' ||
      rawBg === '#0E1118' ||
      rawBg === '#0D1117' ||
      rawBg === '#161514' ||
      rawBg === '#12131A' ||
      rawBg === '#0B1221' ||
      rawBg === '#0D1017' ||
      rawBg === '#111827' ||
      rawBg === '#1E1D1B';
    const isNeutralDefaultBg =
      !rawBg ||
      rawBg === '#FFFFFF' ||
      rawBg === '#FAF7F2' ||
      rawBg === '#F7F8FA' ||
      rawBg === '#F8FAFC' ||
      rawBg === '#F8FAFD' ||
      rawBg === '#F5F6F8' ||
      rawBg === '#FAFBFC' ||
      rawBg === '#FAFAFB' ||
      rawBg === '#FCFDFE' ||
      rawBg === '#F3F4F6' ||
      rawBg === '#fbfbf9';
    const canvasSurfaceBg = isSketchCanvas
      ? theme === 'dark'
        ? isDarkBgHex
          ? rawBg
          : '#111216'
        : isNeutralDefaultBg || isDarkBgHex
        ? '#FAFBFC'
        : rawBg
      : isWorkshopCanvas
      ? theme === 'dark'
        ? '#121319'
        : isNeutralDefaultBg || isDarkBgHex
        ? '#FCFDFE'
        : rawBg
      : theme === 'dark'
      ? rawBg === '#111827'
        ? '#111827'
        : '#0E1118'
      : isNeutralDefaultBg || isDarkBgHex
      ? '#F8FAFD'
      : rawBg;
    if (isArchitectCanvas) {
      // Leave Schema Studio canvas transparent so SchemaCanvasBackground (dots/line/graph/paper/image) renders crisply behind elements
      ctx.clearRect(0, 0, width, height);
    } else {
      ctx.fillStyle = canvasSurfaceBg;
      ctx.fillRect(0, 0, width, height);
    }

    // Adaptive Multi-Resolution Architectural Grid (fades cleanly during Presentation Mode; Schema Studio uses SchemaCanvasBackground)
    if (!isArchitectCanvas && activeGridStyle !== 'none' && !isPresenting) {
      const lod = computeAdaptiveGridStep(scene.appState.gridSize || 20, scene.appState.zoom);
      const gs = lod.minorStepPx;
      const majorGs = lod.majorStepPx;
      const offX = ((scene.appState.scrollX % gs) + gs) % gs;
      const offY = ((scene.appState.scrollY % gs) + gs) % gs;

      if (activeGridStyle === 'dots') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (isSketchCanvas ? 0.72 : 0.85) * lod.minorAlphaScale);
        ctx.fillStyle = isSketchCanvas
          ? theme === 'dark'
            ? 'rgba(243, 244, 246, 0.16)'
            : 'rgba(17, 24, 39, 0.16)'
          : isWorkshopCanvas
          ? theme === 'dark'
            ? 'rgba(148, 163, 184, 0.16)'
            : 'rgba(148, 163, 184, 0.28)'
          : theme === 'dark'
          ? 'rgba(59, 130, 246, 0.20)'
          : '#CBD5E1';
        const dotR = isSketchCanvas
          ? scene.appState.zoom >= 2
            ? 1.15
            : 0.9
          : scene.appState.zoom >= 2
          ? 1.35
          : 1.0;
        for (let x = offX; x < width; x += gs) {
          for (let y = offY; y < height; y += gs) {
            if (isSketchCanvas) {
              ctx.beginPath();
              ctx.arc(x, y, dotR, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillRect(x - dotR, y - dotR, dotR * 2, dotR * 2);
            }
          }
        }
        ctx.restore();
      } else if (activeGridStyle === 'blueprint') {
        const snapHair = (v: number) => (Math.round(v * dpr) + 0.5) / dpr;
        ctx.save();
        ctx.globalAlpha = Math.min(1, 0.92 * lod.minorAlphaScale);
        ctx.strokeStyle =
          theme === 'dark' ? 'rgba(59, 130, 246, 0.10)' : 'rgba(37, 99, 235, 0.08)';
        ctx.lineWidth = 1 / dpr;
        ctx.beginPath();
        for (let x = offX; x < width; x += gs) {
          const sx = snapHair(x);
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, height);
        }
        for (let y = offY; y < height; y += gs) {
          const sy = snapHair(y);
          ctx.moveTo(0, sy);
          ctx.lineTo(width, sy);
        }
        ctx.stroke();

        const mOffX = ((scene.appState.scrollX % majorGs) + majorGs) % majorGs;
        const mOffY = ((scene.appState.scrollY % majorGs) + majorGs) % majorGs;
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle =
          theme === 'dark' ? 'rgba(59, 130, 246, 0.20)' : 'rgba(37, 99, 235, 0.16)';
        ctx.beginPath();
        for (let x = mOffX; x < width; x += majorGs) {
          const sx = snapHair(x);
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, height);
        }
        for (let y = mOffY; y < height; y += majorGs) {
          const sy = snapHair(y);
          ctx.moveTo(0, sy);
          ctx.lineTo(width, sy);
        }
        ctx.stroke();
        ctx.restore();
      } else if (activeGridStyle === 'grid') {
        const snapHair = (v: number) => (Math.round(v * dpr) + 0.5) / dpr;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (isWorkshopCanvas ? 0.65 : 0.9) * lod.minorAlphaScale);
        ctx.strokeStyle = isWorkshopCanvas
          ? theme === 'dark'
            ? 'rgba(148, 163, 184, 0.06)'
            : 'rgba(15, 23, 42, 0.04)'
          : theme === 'dark'
          ? 'rgba(148, 163, 184, 0.06)'
          : 'rgba(15, 23, 42, 0.04)';
        ctx.lineWidth = 1 / dpr;
        ctx.beginPath();
        for (let x = offX; x < width; x += gs) {
          const sx = snapHair(x);
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, height);
        }
        for (let y = offY; y < height; y += gs) {
          const sy = snapHair(y);
          ctx.moveTo(0, sy);
          ctx.lineTo(width, sy);
        }
        ctx.stroke();

        const mOffX = ((scene.appState.scrollX % majorGs) + majorGs) % majorGs;
        const mOffY = ((scene.appState.scrollY % majorGs) + majorGs) % majorGs;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle =
          theme === 'dark' ? 'rgba(148, 163, 184, 0.11)' : 'rgba(15, 23, 42, 0.075)';
        ctx.beginPath();
        for (let x = mOffX; x < width; x += majorGs) {
          const sx = snapHair(x);
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, height);
        }
        for (let y = mOffY; y < height; y += majorGs) {
          const sy = snapHair(y);
          ctx.moveTo(0, sy);
          ctx.lineTo(width, sy);
        }
        ctx.stroke();
        ctx.restore();
      } else if (activeGridStyle === 'isometric') {
        const isoStep = Math.max(20, gs * 1.45);
        const slope = Math.tan(Math.PI / 6); // 30deg
        ctx.strokeStyle =
          theme === 'dark' ? 'rgba(241,243,246,0.065)' : 'rgba(20,23,26,0.065)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const diagSpan = width + height / slope;
        const isoOff = ((scene.appState.scrollX + scene.appState.scrollY) % isoStep + isoStep) % isoStep;
        for (let x = -height / slope + isoOff; x < diagSpan; x += isoStep) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x + height / slope, height);
          ctx.moveTo(x, height);
          ctx.lineTo(x + height / slope, 0);
        }
        ctx.stroke();
      }
    }

    const snappedScrollX = Math.round(scene.appState.scrollX * dpr) / dpr;
    const snappedScrollY = Math.round(scene.appState.scrollY * dpr) / dpr;
    ctx.translate(snappedScrollX, snappedScrollY);
    ctx.scale(scene.appState.zoom, scene.appState.zoom);

    const rc = rough.canvas(canvas);
    let baseList = draftElement ? [...visibleElements, draftElement] : visibleElements;
    if (pendingEraseIds.length > 0) {
      const eraseSet = new Set(pendingEraseIds);
      baseList = baseList.map((item) =>
        eraseSet.has(item.id) ? { ...item, opacity: Math.min(item.opacity ?? 100, 22) } : item
      );
    }
    if (
      interaction.type === 'dragging' &&
      dragSwapTargetId &&
      interaction.initialPositions.size === 1 &&
      polishPrefs.swapMode === 'realtime'
    ) {
      const draggedEntry = Array.from(interaction.initialPositions.entries())[0];
      if (draggedEntry) {
        baseList = buildDragSwapPreview(baseList, draggedEntry[0], dragSwapTargetId, {
          x: draggedEntry[1].x,
          y: draggedEntry[1].y,
        });
      }
    }
    if (previewPaletteId) {
      baseList = harmonizeBoardElements(baseList, previewPaletteId, theme);
    }
    if (previewConnectorPatch && selectedIds.length > 0) {
      const selSet = new Set(selectedIds);
      baseList = baseList.map((item) =>
        selSet.has(item.id) && (item.type === 'arrow' || item.type === 'line')
          ? { ...item, ...previewConnectorPatch }
          : item
      );
    }
    if (workspaceMode === 'pro' && architectView === 'maps') {
      const hasFilters = hasActiveMapFilters(archMapFilters);
      const hasFlowStep = Boolean(showArchFlowPlayer && activeArchFlowStep);
      const c4Level = scene.c4Level || 'L2';
      if (hasFilters || hasFlowStep || archBlastRadius || archHoveredErdLineage || c4Level === 'L1') {
        const flowNodeSet = new Set(activeArchFlowStep?.nodeIds || []);
        const flowEdgeSet = new Set(activeArchFlowStep?.edgeIds || []);
        baseList = baseList.map((item) => {
          let isDimmed = false;
          if (hasFilters && archFilterResult.dimmedElementIds.has(item.id)) {
            isDimmed = true;
          }
          if (c4Level === 'L1') {
            const isL1Detail =
              item.shapeVariant === 'erd-table' ||
              item.shapeVariant === 'sla-pill' ||
              item.shapeVariant === 'status-badge' ||
              item.shapeVariant === 'legend-card';
            if (isL1Detail) isDimmed = true;
          }
          if (archHoveredErdLineage) {
            if (archHoveredErdLineage.connectedArrowIds.has(item.id)) {
              return {
                ...item,
                opacity: 100,
                strokeColor: accentHex,
                strokeWidth: Math.max(item.strokeWidth || 2, 3),
              };
            }
            if (archHoveredErdLineage.connectedTableIds.has(item.id)) {
              return { ...item, opacity: 100 };
            }
            if (item.shapeVariant === 'erd-table' || item.type === 'arrow' || item.type === 'line') {
              isDimmed = true;
            }
          }
          if (archBlastRadius) {
            const isFocus = item.id === archBlastRadius.focusElementId;
            const isUpstream = archBlastRadius.upstreamNodeIds.has(item.id);
            const isDownstream = archBlastRadius.downstreamNodeIds.has(item.id);
            const isImpactEdge =
              archBlastRadius.upstreamEdgeIds.has(item.id) ||
              archBlastRadius.downstreamEdgeIds.has(item.id);
            const isZone =
              item.shapeVariant === 'vpc-boundary' ||
              item.shapeVariant === 'swimlane' ||
              item.type === 'frame';
            if (isImpactEdge) {
              return {
                ...item,
                opacity: 100,
                animatedFlow: true,
                strokeWidth: Math.max(item.strokeWidth || 2, 3),
              };
            }
            if (isFocus || isUpstream || isDownstream) {
              return {
                ...item,
                opacity: 100,
                shadow: 'lifted',
              };
            }
            if (!isZone) {
              isDimmed = true;
            }
          }
          if (hasFlowStep) {
            const isActiveFlowNode = flowNodeSet.has(item.id);
            const isActiveFlowEdge = flowEdgeSet.has(item.id);
            const isZone = item.shapeVariant === 'vpc-boundary' || item.shapeVariant === 'swimlane' || item.type === 'frame';
            if (isActiveFlowEdge) {
              return {
                ...item,
                opacity: 100,
                animatedFlow: true,
                strokeWidth: Math.max(item.strokeWidth || 2, 3),
              };
            }
            if (isActiveFlowNode) {
              return {
                ...item,
                opacity: 100,
                shadow: 'lifted',
              };
            }
            if (!isZone) {
              isDimmed = true;
            }
          }
          return isDimmed ? { ...item, opacity: Math.min(item.opacity ?? 100, 22) } : item;
        });
      }
    }
    const renderList = baseList;
    const collapsedSections = renderList.filter((e) => e.type === 'frame' && e.sectionCollapsed);
    const matrixQuadrantCountsById = new Map<string, number>();
    const voteRankById = new Map<string, number>();
    if (workspaceMode === 'workshop') {
      const matrixCells = renderList.filter((item) => !item.isDeleted && item.shapeVariant === 'matrix-2x2');
      if (matrixCells.length > 0) {
        const cardItems = renderList.filter(
          (item) =>
            !item.isDeleted &&
            (isStickyElement(item) ||
              (item.type === 'rectangle' &&
                !item.shapeVariant &&
                item.shapeVariant !== 'matrix-2x2'))
        );
        const computedCounts = compute2x2QuadrantCounts(matrixCells, cardItems);
        computedCounts.forEach((cnt, cellId) => {
          matrixQuadrantCountsById.set(cellId, cnt);
        });
      }
      if (scene.appState.votingSession?.showWinners && !scene.appState.votingSession?.blindMode) {
        const votedItems = renderList
          .filter(
            (item) =>
              !item.isDeleted &&
              !item.locked &&
              (isStickyElement(item) || item.type === 'rectangle') &&
              (item.voteDots?.length ?? item.votes ?? 0) > 0
          )
          .sort(
            (a, b) =>
              (b.voteDots?.length ?? b.votes ?? 0) - (a.voteDots?.length ?? a.votes ?? 0)
          );
        let curRank = 0;
        let prevVotes = -1;
        votedItems.forEach((item, idx) => {
          const v = item.voteDots?.length ?? item.votes ?? 0;
          if (v !== prevVotes) {
            curRank = idx + 1;
            prevVotes = v;
          }
          if (curRank <= 3) {
            voteRankById.set(item.id, curRank);
          }
        });
      }
    }
    const cullZoom = Math.max(scene.appState.zoom, 0.1);
    const cullPad = 220 / cullZoom;
    const viewMinX = -scene.appState.scrollX / cullZoom - cullPad;
    const viewMinY = -scene.appState.scrollY / cullZoom - cullPad;
    const viewMaxX = (width - scene.appState.scrollX) / cullZoom + cullPad;
    const viewMaxY = (height - scene.appState.scrollY) / cullZoom + cullPad;

    // Defer connector label pills until all arrow strokes finish so crossing lines never slash through labels
    const deferredConnectorLabels: Array<() => void> = [];

    for (let renderIdx = 0; renderIdx < renderList.length; renderIdx++) {
      const el = renderList[renderIdx];
      if (collapsedSections.length > 0 && isElementMaskedByCollapsedSection(el, collapsedSections)) {
        continue;
      }
      const b = getNormalizedBounds(el);
      if (b.maxX < viewMinX || b.minX > viewMaxX || b.maxY < viewMinY || b.minY > viewMaxY) {
        continue;
      }
      let signatureVariantHandled = false;
      const matchedStickyPalette =
        el.type === 'sticky'
          ? WORKSHOP_STICKY_PALETTE.find(
              (p) =>
                p.lightBg.toUpperCase() === (el.backgroundColor || '').toUpperCase() ||
                p.darkBg.toUpperCase() === (el.backgroundColor || '').toUpperCase()
            )
          : undefined;
      const isArchitectDarkCard =
        workspaceMode === 'pro' &&
        theme === 'dark' &&
        !matchedStickyPalette &&
        el.type !== 'arrow' &&
        el.type !== 'line' &&
        el.type !== 'freedraw' &&
        el.type !== 'text' &&
        el.type !== 'frame';
      const stroke = matchedStickyPalette
        ? theme === 'dark'
          ? matchedStickyPalette.darkStroke
          : matchedStickyPalette.lightStroke
        : adaptColorForTheme(el.strokeColor, theme, 'stroke');
      const adaptedFill =
        el.backgroundColor === 'transparent'
          ? undefined
          : matchedStickyPalette
          ? theme === 'dark'
            ? matchedStickyPalette.darkBg
            : matchedStickyPalette.lightBg
          : adaptColorForTheme(el.backgroundColor, theme, 'fill');
      const fill =
        isArchitectDarkCard && adaptedFill && el.backgroundColor !== 'transparent'
          ? el.shapeVariant === 'vpc-boundary' || el.shapeVariant === 'swimlane'
            ? 'rgba(15, 23, 42, 0.42)'
            : adaptedFill
          : adaptedFill;
      const resolvedVarText = el.variableBindings?.textTemplate
        ? resolveVariableTemplate(el.variableBindings.textTemplate, liveGraphVariables)
        : el.text;
      const renderEl = matchedStickyPalette
        ? {
            ...el,
            text: resolvedVarText,
            textColor: theme === 'dark' ? matchedStickyPalette.darkText : matchedStickyPalette.lightText,
          }
        : isArchitectDarkCard && (!el.textColor || el.textColor === '#0F172A' || el.textColor === '#1E293B' || el.textColor === '#111827')
        ? {
            ...el,
            text: resolvedVarText,
            textColor: '#F3F4F6',
          }
        : el.variableBindings?.textTemplate
        ? { ...el, text: resolvedVarText }
        : el;
      const motionSample =
        motionPlaying || motionPlayheadMs > 0
          ? sampleMotionTransformAtTime(el.motionTrack, motionPlayheadMs)
          : null;
      const isGradientFill = Boolean((fill && el.fillStyle === 'gradient') || el.gradientConfig);
      const motionAlpha = motionSample ? Math.max(0, Math.min(1, motionSample.opacityPct / 100)) : 1;
      const elemOpacity = Math.max(0.05, (el.opacity ?? 100) / 100) * motionAlpha;
      const fillAlpha = Math.max(0, Math.min(1, (el.fillOpacity ?? 100) / 100)) * elemOpacity;
      const cornerRad =
        el.borderRadius !== undefined
          ? workspaceMode === 'pro' && el.iconKey && el.borderRadius === 10
            ? 6
            : el.borderRadius
          : computeExcalidrawCornerRadius(b.width, b.height, el.borderRadius, el.roundness);

      ctx.save();
      ctx.globalAlpha = elemOpacity;
      if (el.blendMode && el.blendMode !== 'normal') {
        ctx.globalCompositeOperation = getCanvasCompositeOp(el.blendMode);
      }
      const effectFilter = compileLayerFilterString(el.layerEffects);
      const motionBlur = motionSample && motionSample.blurPx > 0 ? `blur(${motionSample.blurPx.toFixed(1)}px)` : '';
      const combinedFilter = [effectFilter !== 'none' ? effectFilter : '', motionBlur].filter(Boolean).join(' ');
      if (combinedFilter) {
        ctx.filter = combinedFilter;
      }

      const prevMaskCand = renderIdx > 0 ? renderList[renderIdx - 1] : null;
      const maskEl = el.clipMaskId
        ? renderList.find((cand) => cand.id === el.clipMaskId)
        : prevMaskCand?.isMaskLayer && !el.isMaskLayer
        ? prevMaskCand
        : undefined;
      if (maskEl) {
        const mb = getNormalizedBounds(maskEl);
        ctx.beginPath();
        if (maskEl.vectorPath && maskEl.vectorPath.nodes.length >= 2) {
          const clipD = bezierPathToSvgD(maskEl.vectorPath, {
            x: mb.minX,
            y: mb.minY,
            width: mb.width,
            height: mb.height,
          });
          ctx.clip(new Path2D(clipD));
        } else if (maskEl.type === 'ellipse') {
          ctx.ellipse(mb.centerX, mb.centerY, mb.width / 2, mb.height / 2, 0, 0, Math.PI * 2);
          ctx.clip();
        } else {
          ctx.roundRect(mb.minX, mb.minY, mb.width, mb.height, maskEl.borderRadius ?? 12);
          ctx.clip();
        }
      }

      if (motionSample) {
        ctx.translate(b.centerX + motionSample.offsetX, b.centerY + motionSample.offsetY);
        if (motionSample.scale !== 1) ctx.scale(motionSample.scale, motionSample.scale);
        if (motionSample.rotationDeg !== 0) ctx.rotate((motionSample.rotationDeg * Math.PI) / 180);
        ctx.translate(-b.centerX, -b.centerY);
      }

      if (el.angle && el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw') {
        ctx.translate(b.centerX, b.centerY);
        ctx.rotate(el.angle);
        ctx.translate(-b.centerX, -b.centerY);
      }

      if (el.shadow === 'subtle' || (workspaceMode === 'pro' && el.iconKey && el.type === 'rectangle' && !el.shadow)) {
        ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.34)' : 'rgba(15,23,42,0.06)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
      } else if (el.shadow === 'lifted') {
        ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.46)' : 'rgba(15,23,42,0.10)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
      }

      const isPartialFillAlpha = el.fillOpacity !== undefined && el.fillOpacity < 95;
      const roughOpts = {
        seed: el.seed,
        roughness: el.roughness,
        bowing: el.bowing ?? bowing,
        stroke,
        strokeWidth: el.strokeWidth,
        fill: isGradientFill || isPartialFillAlpha ? undefined : fill,
        fillStyle: el.fillStyle === 'gradient' ? 'solid' : el.fillStyle,
        fillWeight: Math.max(0.5, el.strokeWidth / 2),
        hachureGap: Math.max(4, (scene.appState.hachureGap || 5) + el.strokeWidth * 0.5),
        strokeLineDash:
          el.strokeStyle === 'dashed'
            ? [10, 6]
            : el.strokeStyle === 'dotted'
            ? [3, 6]
            : undefined,
      };

      const makeGradientFill = () => {
        const cx = Number.isFinite(b.centerX) ? b.centerX : 0;
        const cy = Number.isFinite(b.centerY) ? b.centerY : 0;
        const bw = Number.isFinite(b.width) ? Math.max(1, b.width) : 100;
        const bh = Number.isFinite(b.height) ? Math.max(1, b.height) : 100;
        if (el.gradientConfig && el.gradientConfig.stops.length >= 2) {
          const cfg = el.gradientConfig;
          const safeAngle = Number.isFinite(cfg.angle) ? (cfg.angle as number) : 135;
          let grad: CanvasGradient;
          if (cfg.kind === 'radial') {
            grad = ctx.createRadialGradient(
              cx,
              cy,
              4,
              cx,
              cy,
              Math.max(bw, bh) * 0.65
            );
          } else if (cfg.kind === 'conic' && typeof ctx.createConicGradient === 'function') {
            grad = ctx.createConicGradient((safeAngle * Math.PI) / 180, cx, cy);
          } else {
            const angRad = (safeAngle * Math.PI) / 180;
            const dx = Math.cos(angRad) * (bw / 2);
            const dy = Math.sin(angRad) * (bh / 2);
            grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
          }
          for (const st of cfg.stops) {
            const offset = Number.isFinite(st.offset) ? Math.max(0, Math.min(1, st.offset)) : 0;
            grad.addColorStop(offset, st.color);
          }
          return grad;
        }
        const safeGradAngle = Number.isFinite(el.gradientAngle) ? (el.gradientAngle as number) : 135;
        const angRad = (safeGradAngle * Math.PI) / 180;
        const dx = Math.cos(angRad) * (bw / 2);
        const dy = Math.sin(angRad) * (bh / 2);
        const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        const endCol = el.gradientEndColor
          ? adaptColorForTheme(el.gradientEndColor, theme, 'fill')
          : theme === 'dark'
          ? '#171c26'
          : '#ffffff';
        grad.addColorStop(0, fill || (theme === 'dark' ? '#192a4d' : '#dbe7ff'));
        grad.addColorStop(1, endCol);
        return grad;
      };

      if (el.type === 'frame') {
        ctx.save();
        if (el.frameStyle === 'section' || workspaceMode === 'workshop') {
          const radius = el.borderRadius ?? 18;
          const secBg =
            fill && fill !== 'transparent'
              ? fill
              : theme === 'dark'
              ? 'rgba(22, 26, 35, 0.72)'
              : 'rgba(248, 250, 252, 0.85)';
          const secStroke =
            stroke && stroke !== 'transparent'
              ? stroke
              : theme === 'dark'
              ? '#3B4559'
              : '#CBD5E1';
          const titleCol =
            el.textColor
              ? adaptColorForTheme(el.textColor, theme, 'stroke')
              : theme === 'dark'
              ? '#E2E8F0'
              : '#1E293B';

          ctx.fillStyle = secBg;
          ctx.beginPath();
          ctx.roundRect(b.minX, b.minY, b.width, b.height, radius);
          ctx.fill();
          ctx.strokeStyle = secStroke;
          ctx.lineWidth = el.strokeWidth || 1.5;
          ctx.stroke();

          // Top-left FigJam-style Section Header Pill Tab (plus Kanban WIP Limit Badge)
          const secTitle = el.frameName || 'Untitled Section';
          const isKanbanCol = isKanbanColumnElement(el);
          let kanbanCount = 0;
          if (isKanbanCol) {
            for (const cand of visibleElements) {
              if (cand.type === 'sticky' || (cand.type === 'rectangle' && cand.shapeVariant !== 'timeline-roadmap' && cand.shapeVariant !== 'live-poll' && cand.shapeVariant !== 'project-tracker')) {
                const cb = getNormalizedBounds(cand);
                if (cb.centerX >= b.minX && cb.centerX <= b.maxX && cb.centerY >= b.minY && cb.centerY <= b.maxY) {
                  kanbanCount += 1;
                }
              }
            }
          }
          const wipLimit = isKanbanCol && typeof el.kanbanWipLimit === 'number' && el.kanbanWipLimit > 0 ? el.kanbanWipLimit : undefined;
          const overWip = wipLimit !== undefined && kanbanCount > wipLimit;
          const kanbanTag = isKanbanCol
            ? wipLimit !== undefined
              ? `${kanbanCount}/${wipLimit} WIP${overWip ? ' !' : ''}`
              : `${kanbanCount}`
            : null;
          const badgeLabel = [
            secTitle,
            kanbanTag,
            el.sectionCollapsed ? 'Hidden' : null,
            el.facilitatorLocked ? 'Facilitator Locked' : null,
          ]
            .filter(Boolean)
            .join(' · ');
          ctx.font = '700 13px "IBM Plex Sans", "Plus Jakarta Sans", "DM Sans", sans-serif';
          const pillW = Math.min(b.width - 28, Math.max(88, ctx.measureText(badgeLabel).width + 26));
          const pillX = b.minX + 12;
          const pillY = b.minY + 10;
          ctx.fillStyle = overWip
            ? theme === 'dark'
              ? 'rgba(127, 29, 29, 0.85)'
              : '#FEF2F2'
            : theme === 'dark'
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(255,255,255,0.92)';
          ctx.strokeStyle = overWip ? (theme === 'dark' ? '#F87171' : '#DC2626') : secStroke;
          ctx.lineWidth = overWip ? 1.5 : 1;
          ctx.beginPath();
          ctx.roundRect(pillX, pillY, pillW, 28, 9);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = overWip ? (theme === 'dark' ? '#FCA5A5' : '#B91C1C') : titleCol;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeLabel, pillX + 12, pillY + 14.5, Math.max(30, pillW - 22));

          // Frosted privacy curtain when collapsed
          if (el.sectionCollapsed) {
            ctx.fillStyle = theme === 'dark' ? 'rgba(15, 23, 42, 0.65)' : 'rgba(241, 245, 249, 0.78)';
            ctx.beginPath();
            ctx.roundRect(b.minX + 12, b.minY + 46, Math.max(40, b.width - 24), Math.max(36, b.height - 58), 12);
            ctx.fill();
            ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#475569';
            ctx.font = '600 12.5px "IBM Plex Sans", "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(
              'Section hidden · Select section & click Reveal',
              b.centerX,
              b.minY + 46 + Math.max(36, b.height - 58) / 2,
              Math.max(40, b.width - 40)
            );
          }
        } else {
          ctx.strokeStyle = theme === 'dark' ? '#363d4f' : '#c8c6bc';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([7, 5]);
          ctx.strokeRect(b.minX, b.minY, b.width, b.height);
          ctx.setLineDash([]);
          ctx.fillStyle = theme === 'dark' ? '#9ba3b4' : '#535f75';
          ctx.font = '600 13px "IBM Plex Sans", "Plus Jakarta Sans", sans-serif';
          ctx.fillText(el.frameName || 'Slide Frame', b.minX + 2, b.minY - 10);
        }
        ctx.restore();
      } else if (el.type === 'image' && el.imageDataUrl) {
        let img = imageCacheRef.current.get(el.imageDataUrl);
        if (!img) {
          img = new Image();
          img.onload = () => {
            renderStudioCanvasRef.current?.();
          };
          img.src = el.imageDataUrl;
          imageCacheRef.current.set(el.imageDataUrl, img);
        }
        ctx.save();
        const maskMode = el.imageMask || 'rect';
        if (maskMode === 'circle') {
          ctx.beginPath();
          ctx.ellipse(b.centerX, b.centerY, b.width / 2, b.height / 2, 0, 0, Math.PI * 2);
          ctx.clip();
        } else if (maskMode === 'squircle') {
          const squirclePath = new Path2D(buildSquircleSvgPath(b.minX, b.minY, b.width, b.height));
          ctx.clip(squirclePath);
        } else if (maskMode === 'rounded' || maskMode === 'frame') {
          ctx.beginPath();
          ctx.roundRect(b.minX, b.minY, b.width, b.height, el.borderRadius ?? 18);
          ctx.clip();
        }
        if (img.complete && img.naturalWidth > 0) {
          const crop = el.imageCrop || { left: 0, top: 0, right: 0, bottom: 0 };
          const sx = img.naturalWidth * crop.left;
          const sy = img.naturalHeight * crop.top;
          const sw = Math.max(8, img.naturalWidth * (1 - crop.left - crop.right));
          const sh = Math.max(8, img.naturalHeight * (1 - crop.top - crop.bottom));
          ctx.drawImage(img, sx, sy, sw, sh, b.minX, b.minY, b.width, b.height);
        } else {
          ctx.fillStyle = theme === 'dark' ? '#171a21' : '#efefea';
          ctx.fillRect(b.minX, b.minY, b.width, b.height);
        }
        ctx.restore();
        if (maskMode === 'frame') {
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(2, el.strokeWidth);
          ctx.beginPath();
          ctx.roundRect(b.minX, b.minY, b.width, b.height, el.borderRadius ?? 18);
          ctx.stroke();
          ctx.restore();
        }
      } else if (el.type === 'table' && el.tableData) {
        const erdHandled = drawErdTableCard({
          ctx,
          el,
          b,
          theme,
          stroke,
          fill: fill || '',
          accentHex,
          elemOpacity,
          fontName: resolveCanvasFontFamily(el.fontFamily ?? 2),
          editingElementId,
          hoveredErdColumn:
            hoveredErdCell && hoveredErdCell.tableId === el.id ? hoveredErdCell.columnName : null,
          highlightedErdColumns: archHoveredErdLineage?.highlightedColsByTable.get(el.id) || null,
        });
        if (!erdHandled) {
          const rows = el.tableData.rows;
          const visibleRowIndices = getVisibleTableRowIndices(el.tableData);
          const hasFilterActive = Boolean(
            (el.tableData.filterText && el.tableData.filterText.trim()) ||
              (el.tableData.filterValue && el.tableData.filterValue.trim())
          );
          const hasSummary = Boolean(el.tableData.showSummary);
          const showEmptyFilterRow =
            hasFilterActive && visibleRowIndices.length <= (el.tableData.headerRow !== false ? 1 : 0);
          const renderedCount = Math.max(
            1,
            visibleRowIndices.length + (showEmptyFilterRow ? 1 : 0) + (hasSummary ? 1 : 0)
          );
          const cCount = Math.max(1, rows[0]?.length || 1);
          const colWidths = computeTableColumnWidths(el.tableData, b.width);
          const cellH = b.height / renderedCount;
          const mergedCovered = new Set<string>();
          if (!hasFilterActive) {
            for (const m of el.tableData.mergedCells || []) {
              for (let mr = m.r; mr < m.r + m.rowSpan; mr++) {
                for (let mc = m.c; mc < m.c + m.colSpan; mc++) {
                  if (mr !== m.r || mc !== m.c) mergedCovered.add(`${mr}:${mc}`);
                }
              }
            }
          }
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(b.minX, b.minY, b.width, b.height, Math.min(12, cornerRad));
          ctx.clip();
          visibleRowIndices.forEach((rIdx, vIdx) => {
            const row = rows[rIdx] || [];
            let accX = b.minX;
            row.forEach((val, cIdx) => {
              const cw = colWidths[cIdx] || b.width / cCount;
              const cx = accX;
              accX += cw;
              if (mergedCovered.has(`${rIdx}:${cIdx}`)) return;
              const mergeAnchor = !hasFilterActive
                ? el.tableData?.mergedCells?.find((m) => m.r === rIdx && m.c === cIdx)
                : undefined;
              const spanW = mergeAnchor
                ? colWidths.slice(cIdx, cIdx + mergeAnchor.colSpan).reduce((s, w) => s + w, 0)
                : cw;
              const spanH = mergeAnchor ? cellH * mergeAnchor.rowSpan : cellH;
              const cy = b.minY + vIdx * cellH;
              const isHeader = rIdx === 0 && el.tableData?.headerRow;
              const style = el.tableData?.cellStyles?.[`${rIdx}:${cIdx}`];
              ctx.fillStyle = style?.bg
                ? style.bg
                : isHeader
                ? theme === 'dark'
                  ? '#1e273d'
                  : '#eef2ff'
                : vIdx % 2 === 1
                ? theme === 'dark'
                  ? '#151820'
                  : '#ffffff'
                : theme === 'dark'
                ? '#1a1e28'
                : '#fafaf7';
              ctx.fillRect(cx, cy, spanW, spanH);
              ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(20,23,26,0.16)';
              ctx.lineWidth = 1;
              ctx.strokeRect(cx, cy, spanW, spanH);
              ctx.fillStyle = style?.color || stroke;
              const weight = style?.bold || isHeader ? '700' : '500';
              ctx.font = `${weight} ${el.fontSize || 13}px ${resolveCanvasFontFamily(el.fontFamily ?? 2)}`;
              ctx.textAlign = style?.align || 'center';
              ctx.textBaseline = 'middle';
              const display = val.length > 26 ? `${val.slice(0, 25)}…` : val;
              const tx =
                ctx.textAlign === 'left'
                  ? cx + 8
                  : ctx.textAlign === 'right'
                  ? cx + spanW - 8
                  : cx + spanW / 2;
              ctx.fillText(display, tx, cy + spanH / 2, Math.max(16, spanW - 12));
            });
          });
          if (showEmptyFilterRow) {
            const emptyY = b.minY + visibleRowIndices.length * cellH;
            ctx.fillStyle = theme === 'dark' ? '#151820' : '#ffffff';
            ctx.fillRect(b.minX, emptyY, b.width, cellH);
            ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#64748B';
            ctx.font = `500 12px ${resolveCanvasFontFamily(el.fontFamily ?? 2)}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('No matching rows', b.centerX, emptyY + cellH / 2, Math.max(40, b.width - 20));
          }
          if (hasSummary) {
            const sumY = b.minY + (renderedCount - 1) * cellH;
            const summaries = computeTableColumnSummaries(el.tableData, visibleRowIndices);
            let accX = b.minX;
            summaries.forEach((sm, cIdx) => {
              const cw = colWidths[cIdx] || b.width / cCount;
              ctx.fillStyle = theme === 'dark' ? '#172033' : '#F1F5F9';
              ctx.fillRect(accX, sumY, cw, cellH);
              ctx.strokeStyle = theme === 'dark' ? 'rgba(99,102,241,0.28)' : 'rgba(79,70,229,0.2)';
              ctx.lineWidth = 1;
              ctx.strokeRect(accX, sumY, cw, cellH);
              ctx.fillStyle = theme === 'dark' ? '#A5B4FC' : '#4338CA';
              ctx.font = `700 11.5px "JetBrains Mono", ${resolveCanvasFontFamily(el.fontFamily ?? 2)}`;
              ctx.textAlign = cIdx === 0 ? 'left' : 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(
                sm.label,
                cIdx === 0 ? accX + 8 : accX + cw / 2,
                sumY + cellH / 2,
                Math.max(16, cw - 12)
              );
              accX += cw;
            });
          }
          ctx.restore();
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1.5, el.strokeWidth);
          ctx.beginPath();
          ctx.roundRect(b.minX, b.minY, b.width, b.height, Math.min(12, cornerRad));
          ctx.stroke();
          if (
            selectedIds.length === 1 &&
            selectedIds[0] === el.id &&
            !el.locked &&
            cCount > 1 &&
            !editingTableCell
          ) {
            let accX = b.minX;
            for (let c = 0; c < cCount - 1; c++) {
              accX += colWidths[c] || b.width / cCount;
              ctx.fillStyle = accentHex;
              ctx.beginPath();
              ctx.roundRect(accX - 2, b.minY + 6, 4, Math.min(18, b.height - 12), 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      } else if (
        el.shapeVariant &&
        el.shapeVariant !== 'sticky' &&
        (el.type === 'rectangle' || el.type === 'ellipse' || el.type === 'diamond')
      ) {
        signatureVariantHandled =
          drawWorkshopWidgetVariant({
            ctx,
            el,
            b,
            theme,
            stroke,
            fill: fill || '',
            accentHex,
            fontName: resolveCanvasFontFamily(el.fontFamily ?? 2),
            editingElementId,
          }) ||
          drawSignatureShapeVariant({
            ctx,
            el,
            b,
            theme,
            stroke,
            fill: fill || '',
            accentHex,
            elemOpacity,
            fontName: resolveCanvasFontFamily(el.fontFamily ?? 2),
            editingElementId,
            editingTextSlot,
            matrixQuadrantCount:
              el.shapeVariant === 'matrix-2x2' ? matrixQuadrantCountsById.get(el.id) ?? 0 : undefined,
          });
        if (!signatureVariantHandled) {
          const spec = getSpecializedShapeSVGPath(el.shapeVariant, b.minX, b.minY, b.width, b.height);
          const mainPath2D = new Path2D(spec.mainPath);
          ctx.save();
          if (fill) {
            ctx.globalAlpha = fillAlpha;
            ctx.fillStyle = isGradientFill ? makeGradientFill() : fill;
            ctx.fill(mainPath2D);
            ctx.globalAlpha = elemOpacity;
          }
          ctx.strokeStyle = stroke;
          ctx.lineWidth = el.strokeWidth;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          if (el.strokeStyle === 'dashed') ctx.setLineDash([10, 6]);
          else if (el.strokeStyle === 'dotted') ctx.setLineDash([3, 6]);
          ctx.stroke(mainPath2D);
          for (const dp of spec.detailPaths) {
            ctx.stroke(new Path2D(dp));
          }
          ctx.restore();
        }
      } else if (
        el.vectorPath &&
        el.vectorPath.nodes.length >= 2 &&
        el.type !== 'arrow' &&
        el.type !== 'line' &&
        el.type !== 'freedraw'
      ) {
        const svgD = bezierPathToSvgD(el.vectorPath, {
          x: b.minX,
          y: b.minY,
          width: b.width,
          height: b.height,
        });
        const vecPath2D = new Path2D(svgD);
        ctx.save();
        if (fill || isGradientFill) {
          ctx.globalAlpha = fillAlpha;
          ctx.fillStyle = isGradientFill ? makeGradientFill() : fill || '#ffffff';
          ctx.fill(vecPath2D);
          ctx.globalAlpha = elemOpacity;
        }
        if (el.vectorPath.strokeProfile && el.vectorPath.strokeProfile !== 'uniform') {
          const sampledPts = el.vectorPath.nodes.map((n) => ({
            x: b.minX + n.x * b.width,
            y: b.minY + n.y * b.height,
          }));
          if (el.vectorPath.closed && sampledPts.length > 2) {
            sampledPts.push(sampledPts[0]);
          }
          const poly = buildVariableStrokePolygon(
            sampledPts,
            Math.max(1.5, el.strokeWidth),
            el.vectorPath.strokeProfile
          );
          if (poly.length >= 4) {
            ctx.fillStyle = stroke;
            ctx.beginPath();
            ctx.moveTo(poly[0].x, poly[0].y);
            for (let pi = 1; pi < poly.length; pi++) ctx.lineTo(poly[pi].x, poly[pi].y);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = el.strokeWidth;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          if (el.strokeStyle === 'dashed') ctx.setLineDash([10, 6]);
          else if (el.strokeStyle === 'dotted') ctx.setLineDash([3, 6]);
          ctx.stroke(vecPath2D);
        }
        ctx.restore();
      } else if (el.type === 'rectangle' || el.type === 'sticky') {
        if (el.type === 'sticky' || el.shapeVariant === 'sticky') {
          ctx.save();
          if (workspaceMode === 'workshop') {
            const rad = el.borderRadius !== undefined && el.borderRadius <= 8 ? el.borderRadius : 6;
            ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.38)' : 'rgba(15,23,42,0.08)';
            ctx.shadowBlur = 8;
            ctx.shadowOffsetY = 3;
            ctx.fillStyle = fill || (theme === 'dark' ? '#3B2F16' : '#FFE066');
            ctx.beginPath();
            ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.09)';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else {
            ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.34)' : 'rgba(20,23,26,0.08)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 3;
            const stickyKey = buildRoughDrawableKey([
              'sticky',
              el.id,
              el.seed,
              Math.round(b.minX),
              Math.round(b.minY),
              Math.round(b.width),
              Math.round(b.height),
              stroke,
              fill,
              el.strokeWidth,
            ]);
            const stickyDrawable = roughCacheRef.current.getOrCreate(stickyKey, () =>
              roughGenRef.current.rectangle(b.minX, b.minY, b.width, b.height, {
                ...roughOpts,
                fill,
                fillStyle: 'solid',
                roughness: 0.65,
              })
            );
            rc.draw(stickyDrawable);
          }
          ctx.restore();
        } else {
          if (fill && (isGradientFill || isPartialFillAlpha)) {
            ctx.save();
            ctx.globalAlpha = fillAlpha;
            ctx.fillStyle = isGradientFill ? makeGradientFill() : fill;
            ctx.beginPath();
            ctx.roundRect(b.minX, b.minY, b.width, b.height, cornerRad);
            ctx.fill();
            ctx.restore();
          }
          if (el.roughness === 0) {
            ctx.save();
            if (fill && !isGradientFill && !isPartialFillAlpha) {
              ctx.fillStyle = fill;
              ctx.beginPath();
              ctx.roundRect(b.minX, b.minY, b.width, b.height, cornerRad);
              ctx.fill();
            }
            ctx.strokeStyle = stroke;
            ctx.lineWidth = el.strokeWidth;
            if (el.strokeStyle === 'dashed') ctx.setLineDash([10, 6]);
            else if (el.strokeStyle === 'dotted') ctx.setLineDash([3, 6]);
            ctx.beginPath();
            ctx.roundRect(b.minX, b.minY, b.width, b.height, cornerRad);
            ctx.stroke();
            ctx.restore();
          } else if (cornerRad > 0.5) {
            const roundRectKey = buildRoughDrawableKey([
              'rect-round',
              el.id,
              el.seed,
              Math.round(b.minX),
              Math.round(b.minY),
              Math.round(b.width),
              Math.round(b.height),
              Math.round(cornerRad),
              stroke,
              roughOpts.fill,
              roughOpts.fillStyle,
              el.strokeWidth,
              el.strokeStyle,
              el.roughness,
              roughOpts.bowing,
              roughOpts.hachureGap,
            ]);
            const roundRectDrawable = roughCacheRef.current.getOrCreate(roundRectKey, () => {
              const pathStr = buildAdaptiveRoundedRectPath(b.minX, b.minY, b.width, b.height, cornerRad);
              if (pathStr && !/NaN|Infinity/i.test(pathStr) && b.width > 0 && b.height > 0) {
                return roughGenRef.current.path(pathStr, roughOpts);
              }
              return roughGenRef.current.rectangle(b.minX, b.minY, b.width, b.height, roughOpts);
            });
            rc.draw(roundRectDrawable);
          } else {
            const rectKey = buildRoughDrawableKey([
              'rect',
              el.id,
              el.seed,
              Math.round(b.minX),
              Math.round(b.minY),
              Math.round(b.width),
              Math.round(b.height),
              stroke,
              roughOpts.fill,
              roughOpts.fillStyle,
              el.strokeWidth,
              el.strokeStyle,
              el.roughness,
              roughOpts.bowing,
              roughOpts.hachureGap,
            ]);
            const rectDrawable = roughCacheRef.current.getOrCreate(rectKey, () =>
              roughGenRef.current.rectangle(b.minX, b.minY, b.width, b.height, roughOpts)
            );
            rc.draw(rectDrawable);
          }
        }
      } else if (el.type === 'ellipse') {
        if (fill && (isGradientFill || el.fillOpacity !== undefined)) {
          ctx.save();
          ctx.globalAlpha = fillAlpha;
          ctx.fillStyle = isGradientFill ? makeGradientFill() : fill;
          ctx.beginPath();
          ctx.ellipse(b.centerX, b.centerY, b.width / 2, b.height / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        const ellKey = buildRoughDrawableKey([
          'ellipse',
          el.id,
          el.seed,
          Math.round(b.centerX),
          Math.round(b.centerY),
          Math.round(b.width),
          Math.round(b.height),
          stroke,
          roughOpts.fill,
          roughOpts.fillStyle,
          el.strokeWidth,
          el.strokeStyle,
          el.roughness,
          roughOpts.bowing,
        ]);
        const ellDrawable = roughCacheRef.current.getOrCreate(ellKey, () =>
          roughGenRef.current.ellipse(b.centerX, b.centerY, b.width, b.height, roughOpts)
        );
        rc.draw(ellDrawable);
      } else if (el.type === 'diamond') {
        if (fill && (isGradientFill || el.fillOpacity !== undefined)) {
          ctx.save();
          ctx.globalAlpha = fillAlpha;
          ctx.fillStyle = isGradientFill ? makeGradientFill() : fill;
          ctx.beginPath();
          ctx.moveTo(b.centerX, b.minY);
          ctx.lineTo(b.maxX, b.centerY);
          ctx.lineTo(b.centerX, b.maxY);
          ctx.lineTo(b.minX, b.centerY);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        const diaKey = buildRoughDrawableKey([
          'diamond',
          el.id,
          el.seed,
          Math.round(b.minX),
          Math.round(b.minY),
          Math.round(b.width),
          Math.round(b.height),
          stroke,
          roughOpts.fill,
          roughOpts.fillStyle,
          el.strokeWidth,
          el.strokeStyle,
          el.roughness,
          roughOpts.bowing,
        ]);
        const diaDrawable = roughCacheRef.current.getOrCreate(diaKey, () =>
          roughGenRef.current.polygon(
            [
              [b.centerX, b.minY],
              [b.maxX, b.centerY],
              [b.centerX, b.maxY],
              [b.minX, b.centerY],
            ],
            roughOpts
          )
        );
        rc.draw(diaDrawable);
      } else if (el.shapeVariant === 'alignment-scale' && el.type === 'line') {
        drawAlignmentScaleVariant({
          ctx,
          el,
          b,
          theme,
          stroke,
          accentHex,
          fontName: resolveCanvasFontFamily(el.fontFamily ?? 2),
          currentUserKey: collabRef.current?.getClientId() || currentUserName || 'local_user',
        });
      } else if (el.type === 'arrow' || el.type === 'line') {
        const geom = computeConnectorGeometry(el, visibleElements);
        const routing = el.arrowRouting || 'straight';
        const hasMultiPoints =
          routing !== 'elbow' && routing !== 'curved' && Boolean(el.points && el.points.length > 2);
        const multiWorldPts = hasMultiPoints
          ? (el.points || []).map((p) => ({ x: el.x + p.x, y: el.y + p.y }))
          : null;

        let tipFromX = geom.start.x;
        let tipFromY = geom.start.y;
        let startFromX = geom.end.x;
        let startFromY = geom.end.y;

        if (el.animatedFlow || el.roughness === 0) {
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = el.strokeWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (el.animatedFlow) {
            ctx.setLineDash([10, 6]);
            ctx.lineDashOffset = -flowAnimPhaseRef.current;
          } else if (el.strokeStyle === 'dashed') {
            ctx.setLineDash([10, 6]);
          } else if (el.strokeStyle === 'dotted') {
            ctx.setLineDash([3, 6]);
          }
          if (routing === 'curved') {
            ctx.beginPath();
            ctx.moveTo(geom.start.x, geom.start.y);
            ctx.quadraticCurveTo(geom.control.x, geom.control.y, geom.end.x, geom.end.y);
            ctx.stroke();
            tipFromX = geom.control.x;
            tipFromY = geom.control.y;
            startFromX = geom.control.x;
            startFromY = geom.control.y;
          } else if (routing === 'elbow') {
            const otherConnPolylines: Point[][] = [];
            for (const other of visibleElements) {
              if (other.id !== el.id && (other.type === 'arrow' || other.type === 'line') && !other.isDeleted) {
                const otherGeom = computeConnectorGeometry(other);
                if (other.arrowRouting === 'elbow' && otherGeom.elbowPoints.length >= 2) {
                  otherConnPolylines.push(otherGeom.elbowPoints);
                } else if (otherGeom.start && otherGeom.end) {
                  otherConnPolylines.push([otherGeom.start, otherGeom.end]);
                }
              }
            }
            const crossings = findPolylineCrossings(geom.elbowPoints, otherConnPolylines);
            if (crossings.length > 0) {
              const jumpPathD = buildJumpArcPolylineSVGPath(geom.elbowPoints, crossings, 7);
              ctx.stroke(new Path2D(jumpPathD));
            } else if (el.roundness !== false && geom.elbowPoints.length > 2) {
              ctx.stroke(new Path2D(buildRoundedElbowPath(geom.elbowPoints, 16)));
            } else {
              ctx.beginPath();
              ctx.moveTo(geom.elbowPoints[0].x, geom.elbowPoints[0].y);
              for (let i = 1; i < geom.elbowPoints.length; i++) {
                ctx.lineTo(geom.elbowPoints[i].x, geom.elbowPoints[i].y);
              }
              ctx.stroke();
            }
            const endPt = geom.elbowPoints[geom.elbowPoints.length - 1];
            const startPt = geom.elbowPoints[0];
            for (let pi = geom.elbowPoints.length - 2; pi >= 0; pi--) {
              const cand = geom.elbowPoints[pi];
              if (Math.hypot(endPt.x - cand.x, endPt.y - cand.y) > 0.5) {
                tipFromX = cand.x;
                tipFromY = cand.y;
                break;
              }
            }
            for (let si = 1; si < geom.elbowPoints.length; si++) {
              const cand = geom.elbowPoints[si];
              if (Math.hypot(cand.x - startPt.x, cand.y - startPt.y) > 0.5) {
                startFromX = cand.x;
                startFromY = cand.y;
                break;
              }
            }
          } else if (multiWorldPts && multiWorldPts.length > 2) {
            ctx.beginPath();
            ctx.moveTo(multiWorldPts[0].x, multiWorldPts[0].y);
            for (let i = 1; i < multiWorldPts.length; i++) {
              ctx.lineTo(multiWorldPts[i].x, multiWorldPts[i].y);
            }
            ctx.stroke();
            const prev = multiWorldPts[multiWorldPts.length - 2];
            tipFromX = prev.x;
            tipFromY = prev.y;
            startFromX = multiWorldPts[1].x;
            startFromY = multiWorldPts[1].y;
          } else {
            ctx.beginPath();
            ctx.moveTo(geom.start.x, geom.start.y);
            ctx.lineTo(geom.end.x, geom.end.y);
            ctx.stroke();
          }
          ctx.restore();
        } else if (routing === 'elbow') {
          const connectorRoughOpts = { ...roughOpts, fill: undefined };
          const elbowKey = buildRoughDrawableKey([
            'elbow',
            el.id,
            el.seed,
            el.roundness !== false ? 'round' : 'sharp',
            geom.elbowPoints.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';'),
            stroke,
            el.strokeWidth,
            el.strokeStyle,
            el.roughness,
          ]);
          const elbowDrawable = roughCacheRef.current.getOrCreate(elbowKey, () => {
            const safePts = geom.elbowPoints.map((p) => [
              Number.isFinite(p?.x) ? p.x : 0,
              Number.isFinite(p?.y) ? p.y : 0,
            ] as [number, number]);
            if (el.roundness !== false && geom.elbowPoints.length > 2) {
              const elbowPath = buildRoundedElbowPath(geom.elbowPoints, 16);
              if (elbowPath && !/NaN|Infinity/i.test(elbowPath)) {
                return roughGenRef.current.path(elbowPath, connectorRoughOpts);
              }
            }
            return roughGenRef.current.linearPath(safePts, connectorRoughOpts);
          });
          rc.draw(elbowDrawable);
          const endPt = geom.elbowPoints[geom.elbowPoints.length - 1];
          const startPt = geom.elbowPoints[0];
          for (let pi = geom.elbowPoints.length - 2; pi >= 0; pi--) {
            const cand = geom.elbowPoints[pi];
            if (Math.hypot(endPt.x - cand.x, endPt.y - cand.y) > 0.5) {
              tipFromX = cand.x;
              tipFromY = cand.y;
              break;
            }
          }
          for (let si = 1; si < geom.elbowPoints.length; si++) {
            const cand = geom.elbowPoints[si];
            if (Math.hypot(cand.x - startPt.x, cand.y - startPt.y) > 0.5) {
              startFromX = cand.x;
              startFromY = cand.y;
              break;
            }
          }
        } else if (routing === 'curved') {
          const connectorRoughOpts = { ...roughOpts, fill: undefined };
          const curveKey = buildRoughDrawableKey([
            'curve',
            el.id,
            el.seed,
            Math.round(geom.start.x),
            Math.round(geom.start.y),
            Math.round(geom.midOnCurve.x),
            Math.round(geom.midOnCurve.y),
            Math.round(geom.end.x),
            Math.round(geom.end.y),
            stroke,
            el.strokeWidth,
            el.strokeStyle,
            el.roughness,
          ]);
          const curveDrawable = roughCacheRef.current.getOrCreate(curveKey, () =>
            roughGenRef.current.curve(
              [
                [geom.start.x, geom.start.y],
                [geom.midOnCurve.x, geom.midOnCurve.y],
                [geom.end.x, geom.end.y],
              ],
              connectorRoughOpts
            )
          );
          rc.draw(curveDrawable);
          tipFromX = geom.control.x;
          tipFromY = geom.control.y;
          startFromX = geom.control.x;
          startFromY = geom.control.y;
        } else if (multiWorldPts && multiWorldPts.length > 2) {
          const connectorRoughOpts = { ...roughOpts, fill: undefined };
          const multiKey = buildRoughDrawableKey([
            'polyline',
            el.id,
            el.seed,
            multiWorldPts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';'),
            stroke,
            el.strokeWidth,
            el.strokeStyle,
            el.roughness,
          ]);
          const multiDrawable = roughCacheRef.current.getOrCreate(multiKey, () =>
            roughGenRef.current.linearPath(
              multiWorldPts.map((p) => [p.x, p.y] as [number, number]),
              connectorRoughOpts
            )
          );
          rc.draw(multiDrawable);
          const prev = multiWorldPts[multiWorldPts.length - 2];
          tipFromX = prev.x;
          tipFromY = prev.y;
          startFromX = multiWorldPts[1].x;
          startFromY = multiWorldPts[1].y;
        } else {
          const connectorRoughOpts = { ...roughOpts, fill: undefined };
          const lineKey = buildRoughDrawableKey([
            'line',
            el.id,
            el.seed,
            Math.round(geom.start.x),
            Math.round(geom.start.y),
            Math.round(geom.end.x),
            Math.round(geom.end.y),
            stroke,
            el.strokeWidth,
            el.strokeStyle,
            el.roughness,
          ]);
          const lineDrawable = roughCacheRef.current.getOrCreate(lineKey, () =>
            roughGenRef.current.line(
              geom.start.x,
              geom.start.y,
              geom.end.x,
              geom.end.y,
              connectorRoughOpts
            )
          );
          rc.draw(lineDrawable);
        }

        if (el.type === 'arrow') {
          drawArrowhead(
            ctx,
            tipFromX,
            tipFromY,
            geom.end.x,
            geom.end.y,
            el.endArrowhead ?? 'arrow',
            stroke,
            el.strokeWidth
          );
          if (el.startArrowhead) {
            drawArrowhead(
              ctx,
              startFromX,
              startFromY,
              geom.start.x,
              geom.start.y,
              el.startArrowhead,
              stroke,
              el.strokeWidth
            );
          }
        }
      } else if (el.type === 'freedraw' && el.points && el.points.length > 1) {
        ctx.save();
        const activeBrush: SketchBrushStyle = el.isHighlighter || el.brushStyle === 'highlighter'
          ? 'highlighter'
          : el.brushStyle === 'marker'
          ? 'marker'
          : el.brushStyle === 'fineliner'
          ? 'fineliner'
          : el.brushStyle === 'washi'
          ? 'washi'
          : 'calligraphy';

        if (activeBrush === 'washi') {
          const pat = el.washiPattern || 'diagonal';
          const bandW = Math.max(18, el.strokeWidth * 6);
          ctx.globalAlpha = elemOpacity * 0.56;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = bandW;
          ctx.lineCap = 'butt';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
          for (let i = 1; i < el.points.length; i++) {
            ctx.lineTo(el.x + el.points[i].x, el.y + el.points[i].y);
          }
          ctx.stroke();

          if (pat === 'grid') {
            ctx.globalAlpha = elemOpacity * 0.48;
            ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.72)';
            ctx.lineWidth = bandW * 0.48;
            ctx.setLineDash([2, 7]);
            ctx.stroke();
            ctx.globalAlpha = elemOpacity * 0.45;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.4;
            ctx.setLineDash([8, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (pat === 'botanical') {
            ctx.globalAlpha = elemOpacity * 0.65;
            ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.8)';
            let acc = 0;
            for (let i = 1; i < el.points.length; i++) {
              const a = el.points[i - 1];
              const p = el.points[i];
              acc += Math.hypot(p.x - a.x, p.y - a.y);
              if (acc >= 16) {
                acc = 0;
                const ang = Math.atan2(p.y - a.y, p.x - a.x) + (i % 2 === 0 ? 0.6 : -0.6);
                ctx.save();
                ctx.translate(el.x + p.x, el.y + p.y);
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.ellipse(0, 0, 4.2, 1.9, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }
          } else {
            ctx.globalAlpha = elemOpacity * 0.44;
            ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.68)';
            ctx.lineWidth = Math.max(8, el.strokeWidth * 2.5);
            ctx.setLineDash([4, 8]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (activeBrush === 'highlighter') {
          ctx.globalAlpha = elemOpacity * 0.36;
          if (theme === 'light') ctx.globalCompositeOperation = 'multiply';
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(16, el.strokeWidth * 5);
          ctx.lineCap = 'butt';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
          for (let i = 1; i < el.points.length; i++) {
            ctx.lineTo(el.x + el.points[i].x, el.y + el.points[i].y);
          }
          ctx.stroke();
        } else if (activeBrush === 'marker' || activeBrush === 'fineliner') {
          ctx.globalAlpha = activeBrush === 'marker' ? elemOpacity * 0.88 : elemOpacity;
          const outline = computeChiselInkOutline(
            el.points,
            el.strokeWidth,
            el.pointPressures,
            activeBrush
          );
          if (outline.length >= 4) {
            ctx.fillStyle = stroke;
            ctx.beginPath();
            ctx.moveTo(el.x + outline[0].x, el.y + outline[0].y);
            for (let i = 1; i < outline.length; i++) {
              ctx.lineTo(el.x + outline[i].x, el.y + outline[i].y);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.strokeStyle = stroke;
            ctx.lineWidth =
              activeBrush === 'marker' ? Math.max(6, el.strokeWidth * 2.4) : Math.max(1, el.strokeWidth);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
            for (let i = 1; i < el.points.length; i++) {
              ctx.lineTo(el.x + el.points[i].x, el.y + el.points[i].y);
            }
            ctx.stroke();
          }
        } else {
          const outline = computeChiselInkOutline(
            el.points,
            el.strokeWidth * 1.15,
            el.pointPressures,
            'calligraphy'
          );
          if (outline.length >= 4) {
            ctx.fillStyle = stroke;
            ctx.beginPath();
            ctx.moveTo(el.x + outline[0].x, el.y + outline[0].y);
            for (let i = 1; i < outline.length; i++) {
              ctx.lineTo(el.x + outline[i].x, el.y + outline[i].y);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = Math.max(1, el.strokeWidth * 1.1);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
            for (let i = 1; i < el.points.length; i++) {
              ctx.lineTo(el.x + el.points[i].x, el.y + el.points[i].y);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Render element label text (C4 cards slot-aware + unified rich-text Canvas 2D engine)
      const isEditingThisEl = editingElementId === el.id;
      const isC4ArchitectureCard =
        !signatureVariantHandled &&
        (el.iconKey || el.subtitle) &&
        el.type === 'rectangle' &&
        b.width >= 110;

      if (isC4ArchitectureCard && el.type !== 'table') {
        const fontName = resolveFontStack(el.fontFamily);
        const fSize = getEffectiveFontSize(el);
        const isBoldFillCard =
          el.textColor?.toLowerCase() === '#ffffff' &&
          Boolean(el.backgroundColor && el.backgroundColor !== 'transparent' && el.backgroundColor.toLowerCase() !== '#ffffff');
        const primaryTitleCol = isBoldFillCard
          ? '#FFFFFF'
          : el.textColor
          ? adaptColorForTheme(el.textColor, theme, 'stroke')
          : theme === 'dark'
          ? '#F8FAFC'
          : '#0F172A';
        const mutedMetaCol = isBoldFillCard
          ? 'rgba(255,255,255,0.82)'
          : theme === 'dark'
          ? '#94A3B8'
          : '#475569';
        const isCylinder = el.shapeVariant === 'cylinder';
        const contentTop = isCylinder ? b.minY + Math.min(20, b.height * 0.24) : b.minY;
        const contentHeight = b.maxY - contentTop;
        const contentCenterY = contentTop + contentHeight / 2;

        let textStartX = b.minX + 14;
        if (el.iconKey) {
          const badgeSize = 32;
          const badgeCx = b.minX + 14 + badgeSize / 2;
          drawArchitectureIconBadge(
            ctx,
            el.iconKey,
            badgeCx,
            contentCenterY,
            badgeSize,
            stroke,
            isBoldFillCard ? 'on-bold' : theme === 'dark' ? 'tinted-dark' : 'tinted-light'
          );
          textStartX = b.minX + 14 + badgeSize + 12;
        }

        const maxTextW = Math.max(40, b.maxX - textStartX - 12);
        const titleWeight = el.fontWeight === 'normal' ? '600' : '700';
        const titleStyle = el.fontStyle === 'italic' ? 'italic ' : '';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const hasDesc = Boolean(el.description);

        if (!(isEditingThisEl && editingTextSlot === 'main') && renderEl.text) {
          ctx.font = `${titleStyle}${titleWeight} ${Math.min(14, Math.max(12.5, fSize))}px "IBM Plex Sans", "Plus Jakarta Sans", ${fontName}`;
          ctx.fillStyle = primaryTitleCol;
          const titleY = hasDesc ? contentCenterY - 15 : el.subtitle ? contentCenterY - 8.5 : contentCenterY;
          ctx.fillText(renderEl.text.split('\n')[0], textStartX, titleY, maxTextW);
        }

        if (!(isEditingThisEl && editingTextSlot === 'subtitle') && el.subtitle) {
          ctx.font = `500 ${Math.max(10.5, Math.min(11.5, fSize - 2.5))}px "JetBrains Mono", ui-monospace, monospace`;
          ctx.fillStyle = mutedMetaCol;
          ctx.fillText(el.subtitle, textStartX, hasDesc ? contentCenterY + 2 : contentCenterY + 9.5, maxTextW);
        }
        if (!(isEditingThisEl && editingTextSlot === 'description') && el.description) {
          ctx.font = `400 11px ${fontName}`;
          ctx.fillStyle = mutedMetaCol;
          ctx.globalAlpha = elemOpacity * 0.9;
          ctx.fillText(el.description.split('\n')[0], textStartX, contentCenterY + 18, maxTextW);
          ctx.globalAlpha = elemOpacity;
        }
        drawC4HealthStatusTag(ctx, el, b, theme);
      } else if (!signatureVariantHandled && el.text && !isEditingThisEl && el.type !== 'table' && el.type !== 'frame') {
        const shouldMaskPrivateSticky =
          workspaceMode === 'workshop' &&
          isStickyHiddenByPrivateBrainstorm(el, privateBrainstormActive, currentUserName);
        if (shouldMaskPrivateSticky) {
          // Strong Blind Mode privacy mask: draw obscured placeholder shimmer lines instead of readable text
          ctx.save();
          ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.11)';
          const barW = Math.max(40, b.width - 40);
          const cy = b.centerY;
          ctx.beginPath();
          ctx.roundRect(b.minX + 20, cy - 22, barW, 9, 4.5);
          ctx.roundRect(b.minX + 20, cy - 6, barW * 0.78, 9, 4.5);
          ctx.roundRect(b.minX + 20, cy + 10, barW * 0.56, 9, 4.5);
          ctx.fill();
          ctx.restore();
        } else if (el.type === 'arrow' || el.type === 'line') {
          const labelArgs = {
            ctx,
            el: renderEl,
            b,
            theme,
            stroke,
            accentHex,
            elemOpacity,
            canvasSurfaceBg,
            obstacles: visibleElements,
          };
          deferredConnectorLabels.push(() => {
            ctx.save();
            ctx.globalAlpha = labelArgs.elemOpacity;
            drawRichTextElementOnCanvas(labelArgs);
            ctx.restore();
          });
        } else {
          drawRichTextElementOnCanvas({
            ctx,
            el: renderEl,
            b,
            theme,
            stroke,
            accentHex,
            elemOpacity,
            canvasSurfaceBg,
            obstacles: visibleElements,
          });
        }
      }

      const popStartedAt = recentStampPopRef.current.get(el.id);
      let stampPopScale = 1;
      if (popStartedAt !== undefined) {
        const elapsed = performance.now() - popStartedAt;
        if (elapsed >= 340) {
          recentStampPopRef.current.delete(el.id);
        } else {
          const t = elapsed / 340;
          stampPopScale = 1 + Math.sin(t * Math.PI) * 0.24;
        }
      }

      // Render Smart Sticky Note extras & strictly Workshop-gated Dot-Voting "+1 Vote" overlay
      if (isStickyElement(el)) {
        const isHiddenSticky =
          workspaceMode === 'workshop' &&
          isStickyHiddenByPrivateBrainstorm(el, privateBrainstormActive, currentUserName);
        drawSmartStickyExtras(
          ctx,
          el,
          b,
          theme,
          accentHex,
          scene.appState.votingSession,
          workspaceMode === 'workshop',
          isHiddenSticky,
          voteRankById.get(el.id),
          stampPopScale,
          showStickyAuthors
        );
      } else if (workspaceMode === 'workshop') {
        drawWorkshopVoteOverlay(
          ctx,
          el,
          b,
          theme,
          accentHex,
          scene.appState.votingSession,
          true,
          voteRankById.get(el.id)
        );
        drawElementReactionPills(ctx, el, b, theme, stampPopScale);
      }

      // Draw Mind Map Collapse/Expand Pill on parent nodes in Workshop mode
      if (workspaceMode === 'workshop') {
        const childDescCount = getMindMapDescendantIds(scene.elements, el.id).size;
        if (childDescCount > 0) {
          const pillX = b.maxX + 10;
          const pillY = b.centerY;
          const isCollapsed = Boolean(el.mindmapCollapsed);
          const badgeLabel = isCollapsed ? `+${childDescCount}` : '−';
          const pillW = badgeLabel.length > 2 ? 26 : 18;
          ctx.save();
          ctx.fillStyle = isCollapsed
            ? '#7C3AED'
            : theme === 'dark'
              ? '#1E293B'
              : '#FFFFFF';
          ctx.strokeStyle = isCollapsed ? '#6D28D9' : '#94A3B8';
          ctx.lineWidth = 1.25 / Math.max(scene.appState.zoom, 0.25);
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(pillX - pillW / 2, pillY - 9, pillW, 18, 9);
          } else {
            ctx.rect(pillX - pillW / 2, pillY - 9, pillW, 18);
          }
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isCollapsed ? '#FFFFFF' : theme === 'dark' ? '#E2E8F0' : '#334155';
          ctx.font = '700 10.5px "IBM Plex Sans", "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeLabel, pillX, pillY + 0.5);
          ctx.restore();
        }
      }

      // Architect Studio Badges (Linked ADRs, #tags, Blast Radius Rings, Drift Highlights)
      if (workspaceMode === 'pro' && architectView === 'maps' && el.type !== 'arrow' && el.type !== 'line') {
        const zoomSafe = Math.max(scene.appState.zoom, 0.25);
        if (el.adrIds && el.adrIds.length > 0) {
          const adrLabel = el.adrIds.length > 1 ? `${el.adrIds[0]}+${el.adrIds.length - 1}` : el.adrIds[0];
          const pillW = Math.max(48, adrLabel.length * 6.5 + 12);
          const pillX = b.maxX - pillW - 6;
          const pillY = b.minY - 8;
          ctx.save();
          ctx.fillStyle = theme === 'dark' ? '#1E3A8A' : '#1D4ED8';
          ctx.strokeStyle = theme === 'dark' ? '#60A5FA' : '#FFFFFF';
          ctx.lineWidth = 1.2 / zoomSafe;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(pillX, pillY, pillW, 16, 6);
          } else {
            ctx.rect(pillX, pillY, pillW, 16);
          }
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(adrLabel, pillX + pillW / 2, pillY + 8.5);
          ctx.restore();
        }
        if (el.tags && el.tags.length > 0 && b.height >= 64 && el.shapeVariant !== 'erd-table') {
          const tagLabel = `#${el.tags[0]}${el.tags.length > 1 ? ` +${el.tags.length - 1}` : ''}`;
          const tagW = Math.min(b.width - 16, Math.max(40, tagLabel.length * 6 + 10));
          const tagX = b.maxX - tagW - 8;
          const tagY = b.maxY - 20;
          ctx.save();
          ctx.fillStyle = theme === 'dark' ? 'rgba(14,165,233,0.22)' : 'rgba(2,132,199,0.12)';
          ctx.strokeStyle = theme === 'dark' ? 'rgba(56,189,248,0.55)' : 'rgba(2,132,199,0.35)';
          ctx.lineWidth = 1 / zoomSafe;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(tagX, tagY, tagW, 15, 5);
          } else {
            ctx.rect(tagX, tagY, tagW, 15);
          }
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = theme === 'dark' ? '#7DD3FC' : '#0369A1';
          ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tagLabel, tagX + tagW / 2, tagY + 8);
          ctx.restore();
        }
        if (archBlastRadius) {
          const isFocus = el.id === archBlastRadius.focusElementId;
          const isUp = archBlastRadius.upstreamNodeIds.has(el.id);
          const isDown = archBlastRadius.downstreamNodeIds.has(el.id);
          if (isFocus || isUp || isDown) {
            ctx.save();
            ctx.strokeStyle = isFocus ? accentHex : isUp ? '#0EA5E9' : '#F59E0B';
            ctx.lineWidth = (isFocus ? 3 : 2.2) / zoomSafe;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(b.minX - 5, b.minY - 5, b.width + 10, b.height + 10, 12);
            } else {
              ctx.rect(b.minX - 5, b.minY - 5, b.width + 10, b.height + 10);
            }
            ctx.stroke();
            ctx.restore();
          }
        }
        if (driftHighlightIds.includes(el.id)) {
          ctx.save();
          ctx.strokeStyle = '#F43F5E';
          ctx.lineWidth = 2.4 / zoomSafe;
          ctx.setLineDash([5 / zoomSafe, 3 / zoomSafe]);
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(b.minX - 6, b.minY - 6, b.width + 12, b.height + 12, 12);
          } else {
            ctx.rect(b.minX - 6, b.minY - 6, b.width + 12, b.height + 12);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      if (el.portalRef && el.type !== 'arrow' && el.type !== 'line') {
        const zSafe = Math.max(scene.appState.zoom, 0.25);
        ctx.save();
        ctx.fillStyle = theme === 'dark' ? '#1E3A8A' : '#EEF2FF';
        ctx.strokeStyle = theme === 'dark' ? '#60A5FA' : '#6366F1';
        ctx.lineWidth = 1 / zSafe;
        const pW = 62;
        const pX = b.maxX - pW - 8;
        const pY = b.minY + 6;
        ctx.beginPath();
        ctx.roundRect(pX, pY, pW, 15, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = theme === 'dark' ? '#DBEAFE' : '#4338CA';
        ctx.font = '700 8.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PORTAL', pX + pW / 2, pY + 7.8);
        ctx.restore();
      }

      // Highlight bind target shape while drawing an arrow
      if (hoveredBindTargetId === el.id) {
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 3 / scene.appState.zoom;
        ctx.globalAlpha = 0.45;
        ctx.strokeRect(b.minX - 6, b.minY - 6, b.width + 12, b.height + 12);
        ctx.restore();
      }

      ctx.restore();
    }

    // Paint all connector label pills cleanly above every arrow stroke
    for (const drawLabel of deferredConnectorLabels) {
      drawLabel();
    }

    // Surgical Selection Chrome: crisp 1.5px Royal Blue outline + 4 white corner handles + rotation lollipop handle
    if (selectedIds.length > 0 && !scene.appState.viewModeEnabled && !customerReviewMode && !editingElementId) {
      const selBounds = getSelectionBounds(visibleElements, selectedIds);
      if (selBounds) {
        const singleAngle = selectedElements.length === 1 ? selectedElements[0].angle || 0 : 0;
        const zoomSafe = Math.max(scene.appState.zoom, 0.25);
        const pad = 6 / zoomSafe;
        const hSize = 8 / zoomSafe;
        const selectionBlue = theme === 'dark' ? '#3B82F6' : '#2563EB';
        const cornerPoints = [
          { x: selBounds.minX - pad, y: selBounds.minY - pad },
          { x: selBounds.maxX + pad, y: selBounds.minY - pad },
          { x: selBounds.maxX + pad, y: selBounds.maxY + pad },
          { x: selBounds.minX - pad, y: selBounds.maxY + pad },
        ];
        const handles = getHandlePositions(selBounds, scene.appState.zoom);

        ctx.save();
        if (singleAngle !== 0) {
          ctx.translate(selBounds.centerX, selBounds.centerY);
          ctx.rotate(singleAngle);
          ctx.translate(-selBounds.centerX, -selBounds.centerY);
        }

        ctx.strokeStyle = selectionBlue;
        ctx.lineWidth = 1.5 / scene.appState.zoom;
        ctx.strokeRect(
          selBounds.minX - pad,
          selBounds.minY - pad,
          selBounds.width + pad * 2,
          selBounds.height + pad * 2
        );

        // 4 clean white 8x8 corner handles
        ctx.fillStyle = '#FFFFFF';
        for (const hp of cornerPoints) {
          ctx.beginPath();
          ctx.roundRect(hp.x - hSize / 2, hp.y - hSize / 2, hSize, hSize, 2 / scene.appState.zoom);
          ctx.fill();
          ctx.stroke();
        }

        // Top rotation handle stem + circle aligned with hitTestSelectionHandle
        if (!(selectedElements.length === 1 && selectedElements[0]?.locked)) {
          const rotPt = handles.rotate;
          const rotR = 4.8 / zoomSafe;
          ctx.beginPath();
          ctx.moveTo(selBounds.centerX, selBounds.minY - pad);
          ctx.lineTo(rotPt.x, rotPt.y + rotR);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(rotPt.x, rotPt.y, hoveredHandle === 'rotate' ? rotR * 1.22 : rotR, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }

      // Direct circular start/end endpoint handles for single selected unlocked connector
      if (
        selectedElements.length === 1 &&
        selectedElements[0] &&
        !selectedElements[0].locked &&
        (selectedElements[0].type === 'arrow' || selectedElements[0].type === 'line')
      ) {
        const ep = getConnectorEndpointHandles(selectedElements[0]);
        const r = 5.5 / Math.max(scene.appState.zoom, 0.35);
        ctx.save();
        for (const [key, pt, bound] of [
          ['start', ep.start, selectedElements[0].startBinding] as const,
          ['end', ep.end, selectedElements[0].endBinding] as const,
        ]) {
          const isHovered = hoveredHandle === key;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isHovered ? r * 1.25 : r, 0, Math.PI * 2);
          ctx.fillStyle = theme === 'dark' ? '#171a21' : '#ffffff';
          ctx.strokeStyle = isHovered ? brassHex : accentHex;
          ctx.lineWidth = 2 / Math.max(scene.appState.zoom, 0.35);
          ctx.fill();
          ctx.stroke();
          if (bound) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r * 0.42, 0, Math.PI * 2);
            ctx.fillStyle = accentHex;
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Direct Bezier Anchor Node Handles when editing vector nodes
      if (
        editingBezierId &&
        selectedElements.length === 1 &&
        selectedElements[0].id === editingBezierId &&
        selectedElements[0].vectorPath &&
        selectedElements[0].vectorPath.nodes.length >= 2
      ) {
        const vecEl = selectedElements[0];
        const vb = getNormalizedBounds(vecEl);
        const zSafe = Math.max(scene.appState.zoom, 0.35);
        const nr = 5 / zSafe;
        ctx.save();
        for (const node of vecEl.vectorPath!.nodes) {
          const nx = vb.minX + node.x * vb.width;
          const ny = vb.minY + node.y * vb.height;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#6366f1';
          ctx.lineWidth = 2 / zSafe;
          ctx.beginPath();
          if (node.nodeType === 'mirrored' || node.nodeType === 'asymmetric' || node.nodeType === 'auto') {
            ctx.arc(nx, ny, nr, 0, Math.PI * 2);
          } else {
            ctx.rect(nx - nr, ny - nr, nr * 2, nr * 2);
          }
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Rubber-band marquee rectangle
    if (interaction.type === 'marquee') {
      const mx = Math.min(interaction.startWorld.x, interaction.currentWorld.x);
      const my = Math.min(interaction.startWorld.y, interaction.currentWorld.y);
      const mw = Math.abs(interaction.currentWorld.x - interaction.startWorld.x);
      const mh = Math.abs(interaction.currentWorld.y - interaction.startWorld.y);
      ctx.save();
      ctx.fillStyle = theme === 'dark' ? 'rgba(77, 130, 255, 0.14)' : 'rgba(29, 91, 255, 0.09)';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 1.2 / scene.appState.zoom;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
      ctx.restore();
    }

    // Freeform lasso selection loop
    if (interaction.type === 'lasso' && interaction.points.length >= 2) {
      ctx.save();
      ctx.fillStyle = theme === 'dark' ? 'rgba(77, 130, 255, 0.12)' : 'rgba(29, 91, 255, 0.08)';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 1.3 / scene.appState.zoom;
      ctx.setLineDash([4 / scene.appState.zoom, 3 / scene.appState.zoom]);
      ctx.beginPath();
      ctx.moveTo(interaction.points[0].x, interaction.points[0].y);
      for (let i = 1; i < interaction.points.length; i++) {
        ctx.lineTo(interaction.points[i].x, interaction.points[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Smart alignment snap guides, frame midline guides & equal-gap spacing pills
    drawSnapAndEqualGapOverlay({
      ctx,
      zoom: scene.appState.zoom,
      accentHex: snapPinkHex,
      snapGuides,
      equalGapIndicators: equalGapOverlay.indicators,
      midlineSnapX: equalGapOverlay.midlineSnapX,
      midlineSnapY: equalGapOverlay.midlineSnapY,
      midlineFrameBounds: equalGapOverlay.midlineFrameBounds,
    });

    // Hover-only magnetic connector ports offset +10px cleanly outside the node edge
    const portHostId =
      hoveredPort?.elementId ||
      hoveredBindTargetId ||
      (!customerReviewMode && hoveredElementId ? hoveredElementId : null);
    if (portHostId && !scene.appState.viewModeEnabled) {
      const bindEl = visibleElements.find((e) => e.id === portHostId);
      if (bindEl && bindEl.type !== 'arrow' && bindEl.type !== 'line' && bindEl.type !== 'freedraw' && bindEl.type !== 'frame') {
        const offsetPx = 10 / Math.max(scene.appState.zoom, 0.35);
        ctx.save();
        for (const port of getElementPorts(bindEl)) {
          const isSnapped =
            hoveredPort &&
            hoveredPort.elementId === bindEl.id &&
            hoveredPort.side === port.side;
          const dx = port.side === 'left' ? -offsetPx : port.side === 'right' ? offsetPx : 0;
          const dy = port.side === 'top' ? -offsetPx : port.side === 'bottom' ? offsetPx : 0;

          if (isSnapped) {
            ctx.beginPath();
            ctx.arc(
              port.point.x + dx,
              port.point.y + dy,
              9.5 / scene.appState.zoom,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = 'rgba(59, 130, 246, 0.28)';
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(
            port.point.x + dx,
            port.point.y + dy,
            (isSnapped ? 5.8 : 3.8) / scene.appState.zoom,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = isSnapped ? accentHex : '#ffffff';
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 1.6 / scene.appState.zoom;
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Quick-Spawn '+' handles around single selected shape + Arrow Bend Handle diamond + Elbow segment handles
    if (selectedElements.length === 1 && !scene.appState.viewModeEnabled && interaction.type === 'idle') {
      const sel = selectedElements[0];
      if ((sel.type === 'arrow' || sel.type === 'line') && !sel.locked) {
        const geom = computeConnectorGeometry(sel, visibleElements);
        const r = 6 / Math.max(scene.appState.zoom, 0.35);
        ctx.save();
        ctx.translate(geom.midOnCurve.x, geom.midOnCurve.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2 / scene.appState.zoom;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.strokeRect(-r, -r, r * 2, r * 2);
        ctx.restore();

        if (sel.arrowRouting === 'elbow') {
          const handles = getElbowSegmentHandles(geom.elbowPoints);
          for (const h of handles) {
            ctx.save();
            ctx.translate(h.midpoint.x, h.midpoint.y);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = accentHex;
            ctx.lineWidth = 1.8 / scene.appState.zoom;
            const hw = h.orientation === 'horizontal' ? 8 / scene.appState.zoom : 4.5 / scene.appState.zoom;
            const hh = h.orientation === 'horizontal' ? 4.5 / scene.appState.zoom : 8 / scene.appState.zoom;
            ctx.beginPath();
            ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 2 / scene.appState.zoom);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      } else if (sel.shapeVariant === 'callout' && !sel.locked) {
        const b = getNormalizedBounds(sel);
        const offset = sel.leaderOffset || { x: -48, y: 24 };
        const pinCx = b.minX + offset.x;
        const pinCy = b.minY + offset.y;
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2 / scene.appState.zoom;
        ctx.setLineDash([3 / scene.appState.zoom, 3 / scene.appState.zoom]);
        ctx.beginPath();
        ctx.arc(pinCx, pinCy, 19, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Live W × H dimensions badge during resize, endpoint drag, or drawing
    if (
      interaction.type === 'resizing' ||
      interaction.type === 'dragging-endpoint' ||
      (interaction.type === 'drawing' && draftElement)
    ) {
      const activeBounds =
        interaction.type === 'drawing' && draftElement
          ? getNormalizedBounds(draftElement)
          : getSelectionBounds(visibleElements, selectedIds);
      if (activeBounds && activeBounds.width > 4 && activeBounds.height > 4) {
        const label = `${Math.round(activeBounds.width)} × ${Math.round(activeBounds.height)}`;
        ctx.save();
        const fontSizePx = 11 / scene.appState.zoom;
        ctx.font = `600 ${fontSizePx}px "IBM Plex Mono", monospace`;
        const tw = ctx.measureText(label).width + 12 / scene.appState.zoom;
        const th = 20 / scene.appState.zoom;
        const bx = activeBounds.centerX - tw / 2;
        const by = activeBounds.maxY + 14 / scene.appState.zoom;
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, th, 4 / scene.appState.zoom);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, activeBounds.centerX, by + th / 2);
        ctx.restore();
      }
    }

    // Alt-Hover Distance Redlines (Figma-style exact pixel spacing readout)
    if (altPressed && selectedElements.length === 1 && altHoveredElementId) {
      const targetEl = visibleElements.find((e) => e.id === altHoveredElementId);
      if (targetEl && targetEl.id !== selectedElements[0].id) {
        const redlines = computeDistanceRedlines(selectedElements[0], targetEl);
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.2 / scene.appState.zoom;
        ctx.setLineDash([4 / scene.appState.zoom, 3 / scene.appState.zoom]);
        for (const rl of redlines) {
          ctx.beginPath();
          ctx.moveTo(rl.from.x, rl.from.y);
          ctx.lineTo(rl.to.x, rl.to.y);
          ctx.stroke();

          const mx = (rl.from.x + rl.to.x) / 2;
          const my = (rl.from.y + rl.to.y) / 2;
          const pillTxt = `${rl.distancePx}px`;
          ctx.setLineDash([]);
          const fPx = 10 / scene.appState.zoom;
          ctx.font = `700 ${fPx}px "IBM Plex Mono", monospace`;
          const pw = ctx.measureText(pillTxt).width + 10 / scene.appState.zoom;
          const ph = 16 / scene.appState.zoom;
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.roundRect(mx - pw / 2, my - ph / 2, pw, ph, 3 / scene.appState.zoom);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pillTxt, mx, my);
          ctx.setLineDash([4 / scene.appState.zoom, 3 / scene.appState.zoom]);
        }
        ctx.restore();
      }
    }

    // Stroke eraser live fade trail
    if (eraserTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = theme === 'dark' ? 'rgba(240, 113, 87, 0.55)' : 'rgba(217, 78, 52, 0.42)';
      ctx.lineWidth = 16 / scene.appState.zoom;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(eraserTrail[0].x, eraserTrail[0].y);
      for (let i = 1; i < eraserTrail.length; i++) {
        ctx.lineTo(eraserTrail[i].x, eraserTrail[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Subtle circular hover cursor preview for Eraser tool before erasing strokes
    if (tool === 'eraser' && eraserHoverPt && !isPresenting) {
      const r = 14 / scene.appState.zoom;
      ctx.save();
      ctx.fillStyle = theme === 'dark' ? 'rgba(240, 113, 87, 0.14)' : 'rgba(217, 78, 52, 0.10)';
      ctx.strokeStyle = theme === 'dark' ? 'rgba(240, 113, 87, 0.85)' : 'rgba(217, 78, 52, 0.78)';
      ctx.lineWidth = 1.5 / scene.appState.zoom;
      ctx.beginPath();
      ctx.arc(eraserHoverPt.x, eraserHoverPt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme === 'dark' ? 'rgba(245, 242, 235, 0.7)' : 'rgba(31, 41, 55, 0.55)';
      ctx.beginPath();
      ctx.arc(eraserHoverPt.x, eraserHoverPt.y, 1.5 / scene.appState.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Laser pointer trail
    if (laserTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#d13b3b';
      ctx.lineWidth = 4 / scene.appState.zoom;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#d13b3b';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(laserTrail[0].x, laserTrail[0].y);
      for (let i = 1; i < laserTrail.length; i++) {
        ctx.lineTo(laserTrail[i].x, laserTrail[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Pillar 4: Real-Time & On-Drop Drag-to-Swap Visual Feedback
    if (
      interaction.type === 'dragging' &&
      dragSwapTargetId &&
      interaction.initialPositions.size === 1 &&
      polishPrefs.swapMode !== 'off'
    ) {
      const draggedEntry = Array.from(interaction.initialPositions.entries())[0];
      const draggedEl = draggedEntry ? visibleElements.find((el) => el.id === draggedEntry[0]) : null;
      const targetEl = visibleElements.find((el) => el.id === dragSwapTargetId);
      if (draggedEntry && draggedEl && targetEl) {
        const tb = getNormalizedBounds(targetEl);
        const origW = Math.abs(draggedEl.width);
        const origH = Math.abs(draggedEl.height);
        ctx.save();
        // Dashed vacated slot outline at dragged card's original position
        ctx.strokeStyle = accentHex;
        ctx.fillStyle = theme === 'dark' ? 'rgba(77,130,255,0.08)' : 'rgba(29,91,255,0.06)';
        ctx.lineWidth = 1.6 / scene.appState.zoom;
        ctx.setLineDash([6 / scene.appState.zoom, 4 / scene.appState.zoom]);
        ctx.beginPath();
        ctx.roundRect(
          draggedEntry[1].x,
          draggedEntry[1].y,
          origW,
          origH,
          (draggedEl.borderRadius ?? 10)
        );
        ctx.fill();
        ctx.stroke();

        // Target card swap landing ring
        ctx.beginPath();
        ctx.roundRect(
          tb.minX - 5 / scene.appState.zoom,
          tb.minY - 5 / scene.appState.zoom,
          tb.width + 10 / scene.appState.zoom,
          tb.height + 10 / scene.appState.zoom,
          12 / scene.appState.zoom
        );
        ctx.stroke();

        // Compact "Swap" badge floating above target
        ctx.setLineDash([]);
        const label = polishPrefs.swapMode === 'realtime' ? 'Release to swap' : 'Drop to swap';
        const fPx = 11 / scene.appState.zoom;
        ctx.font = `600 ${fPx}px "IBM Plex Sans", "Plus Jakarta Sans", sans-serif`;
        const pw = ctx.measureText(label).width + 16 / scene.appState.zoom;
        const ph = 22 / scene.appState.zoom;
        const bx = tb.centerX - pw / 2;
        const by = tb.minY - ph - 10 / scene.appState.zoom;
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.roundRect(bx, by, pw, ph, ph / 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tb.centerX, by + ph / 2);
        ctx.restore();
      }
    }

    // Pillar 4: Format Painter Live Hover Highlight Ring
    if (formatPainterStyle && formatPainterHoverId) {
      const hoverEl = visibleElements.find((e) => e.id === formatPainterHoverId);
      if (hoverEl) {
        const hb = getNormalizedBounds(hoverEl);
        const pad = 5 / scene.appState.zoom;
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.fillStyle = theme === 'dark' ? 'rgba(77,130,255,0.12)' : 'rgba(29,91,255,0.08)';
        ctx.lineWidth = 2 / scene.appState.zoom;
        ctx.setLineDash([5 / scene.appState.zoom, 4 / scene.appState.zoom]);
        ctx.beginPath();
        ctx.roundRect(
          hb.minX - pad,
          hb.minY - pad,
          hb.width + pad * 2,
          hb.height + pad * 2,
          10 / scene.appState.zoom
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Drop-to-Split Arrow Hover Halo
    if (interaction.type === 'dragging' && splitCandidateArrowId && !dragSwapTargetId) {
      const targetArrow = visibleElements.find((e) => e.id === splitCandidateArrowId);
      if (targetArrow && targetArrow.points && targetArrow.points.length >= 2) {
        const g = computeConnectorGeometry(targetArrow, visibleElements);
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = Math.max(8, targetArrow.strokeWidth * 3) / scene.appState.zoom;
        ctx.globalAlpha = 0.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(g.start.x, g.start.y);
        if (targetArrow.arrowRouting === 'curved') {
          ctx.quadraticCurveTo(g.control.x, g.control.y, g.end.x, g.end.y);
        } else {
          ctx.lineTo(g.end.x, g.end.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Phase 3 (P2.1): Non-Destructive Ghost Preview Overlay
    if (ghostPreview && ghostPreview.elements.length > 0) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      for (const gel of ghostPreview.elements) {
        const gb = getNormalizedBounds(gel);
        ctx.save();
        ctx.strokeStyle = accentHex;
        ctx.fillStyle = theme === 'dark' ? 'rgba(77,130,255,0.16)' : 'rgba(29,91,255,0.1)';
        ctx.lineWidth = 1.6 / scene.appState.zoom;
        ctx.setLineDash([6 / scene.appState.zoom, 4 / scene.appState.zoom]);
        if (gel.type === 'arrow' || gel.type === 'line') {
          if (gel.points && gel.points.length >= 2) {
            ctx.beginPath();
            ctx.moveTo(gel.x + gel.points[0].x, gel.y + gel.points[0].y);
            for (let pi = 1; pi < gel.points.length; pi++) {
              ctx.lineTo(gel.x + gel.points[pi].x, gel.y + gel.points[pi].y);
            }
            ctx.stroke();
          }
        } else {
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(gb.minX, gb.minY, Math.max(12, gb.width), Math.max(12, gb.height), 8 / scene.appState.zoom);
          } else {
            ctx.rect(gb.minX, gb.minY, Math.max(12, gb.width), Math.max(12, gb.height));
          }
          ctx.fill();
          ctx.stroke();
          if (gel.type === 'frame' && (gel.frameName || gel.text)) {
            ctx.setLineDash([]);
            ctx.fillStyle = theme === 'dark' ? '#9ba3b4' : '#535f75';
            ctx.font = '600 12px "IBM Plex Sans", sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'bottom';
            ctx.fillText((gel.frameName || gel.text || '').split('\n')[0].slice(0, 32), gb.minX + 2, gb.minY - 6);
          } else if (gel.text || gel.frameName) {
            ctx.setLineDash([]);
            ctx.fillStyle = theme === 'dark' ? '#e8ecf3' : '#14171a';
            ctx.font = `600 ${Math.max(11, gel.fontSize || 14)}px "IBM Plex Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const firstLine = (gel.text || gel.frameName || '').split('\n')[0].slice(0, 32);
            ctx.fillText(firstLine, gb.centerX, gb.centerY);
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // Phase 3 (P2.3): Visual Diff Overlay between Saved Checkpoints
    if (activeDiff) {
      const pad = 5 / scene.appState.zoom;
      ctx.save();
      // Added elements: green halo (stroke glow for connectors, crisp rounded halo for shapes)
      for (const el of activeDiff.added) {
        if ((el.type === 'arrow' || el.type === 'line') && el.points && el.points.length >= 2) {
          ctx.strokeStyle = 'rgba(22,128,82,0.42)';
          ctx.lineWidth = Math.max(7, el.strokeWidth * 3) / scene.appState.zoom;
          ctx.lineCap = 'round';
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
          for (let pi = 1; pi < el.points.length; pi++) {
            ctx.lineTo(el.x + el.points[pi].x, el.y + el.points[pi].y);
          }
          ctx.stroke();
          continue;
        }
        const b = getNormalizedBounds(el);
        ctx.strokeStyle = '#168052';
        ctx.fillStyle = theme === 'dark' ? 'rgba(22,128,82,0.18)' : 'rgba(22,128,82,0.11)';
        ctx.lineWidth = 2 / scene.appState.zoom;
        ctx.setLineDash([]);
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(b.minX - pad, b.minY - pad, b.width + pad * 2, b.height + pad * 2, 7 / scene.appState.zoom);
        } else {
          ctx.rect(b.minX - pad, b.minY - pad, b.width + pad * 2, b.height + pad * 2);
        }
        ctx.fill();
        ctx.stroke();
      }
      // Modified elements: amber dashed outline
      for (const mod of activeDiff.modified) {
        const b = getNormalizedBounds(mod.current);
        ctx.strokeStyle = '#c97a16';
        ctx.fillStyle = theme === 'dark' ? 'rgba(201,122,22,0.16)' : 'rgba(201,122,22,0.09)';
        ctx.lineWidth = 2 / scene.appState.zoom;
        ctx.setLineDash([6 / scene.appState.zoom, 4 / scene.appState.zoom]);
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(b.minX - pad, b.minY - pad, b.width + pad * 2, b.height + pad * 2, 7 / scene.appState.zoom);
        } else {
          ctx.rect(b.minX - pad, b.minY - pad, b.width + pad * 2, b.height + pad * 2);
        }
        ctx.fill();
        ctx.stroke();
      }
      // Removed elements: red dashed ghost silhouettes
      for (const rem of activeDiff.removed) {
        const b = getNormalizedBounds(rem);
        ctx.strokeStyle = '#d13b3b';
        ctx.fillStyle = theme === 'dark' ? 'rgba(209,59,59,0.14)' : 'rgba(209,59,59,0.08)';
        ctx.lineWidth = 1.8 / scene.appState.zoom;
        ctx.setLineDash([5 / scene.appState.zoom, 4 / scene.appState.zoom]);
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(b.minX, b.minY, Math.max(12, b.width), Math.max(12, b.height), 6 / scene.appState.zoom);
        } else {
          ctx.rect(b.minX, b.minY, Math.max(12, b.width), Math.max(12, b.height));
        }
        ctx.fill();
        ctx.stroke();
        if (rem.text) {
          ctx.setLineDash([]);
          ctx.fillStyle = '#d13b3b';
          ctx.font = `600 12px "IBM Plex Sans", "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`- ${rem.text.split('\n')[0].slice(0, 26)}`, b.centerX, b.centerY);
        }
      }
      ctx.restore();
    }

    // Presentation Spotlight Dim Mask around active Frame
    if (isPresenting && spotlightEnabled && frames[activeSlideIndex]) {
      const fb = getNormalizedBounds(frames[activeSlideIndex]);
      ctx.save();
      ctx.setTransform(targetBackingW / cssW, 0, 0, targetBackingH / cssH, 0, 0);
      const sx = fb.minX * scene.appState.zoom + scene.appState.scrollX;
      const sy = fb.minY * scene.appState.zoom + scene.appState.scrollY;
      const sw = fb.width * scene.appState.zoom;
      const sh = fb.height * scene.appState.zoom;
      ctx.fillStyle = theme === 'dark' ? 'rgba(5, 8, 16, 0.72)' : 'rgba(15, 23, 42, 0.52)';
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      if (ctx.roundRect) {
        ctx.roundRect(sx - 8, sy - 8, sw + 16, sh + 16, 16);
      } else {
        ctx.rect(sx - 8, sy - 8, sw + 16, sh + 16);
      }
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Direct On-Canvas Image Crop & Mask Handles
    if (croppingImageId && !isPresenting) {
      const cropEl = visibleElements.find((el) => el.id === croppingImageId && el.type === 'image');
      if (cropEl) {
        const b = getNormalizedBounds(cropEl);
        const z = Math.max(scene.appState.zoom, 0.35);
        const crop = cropEl.imageCrop || { left: 0, top: 0, right: 0, bottom: 0 };
        const visW = Math.max(0.1, 1 - crop.left - crop.right);
        const visH = Math.max(0.1, 1 - crop.top - crop.bottom);
        const fullW = b.width / visW;
        const fullH = b.height / visH;
        const fullX = b.minX - crop.left * fullW;
        const fullY = b.minY - crop.top * fullH;

        ctx.save();
        ctx.fillStyle = theme === 'dark' ? 'rgba(5, 8, 16, 0.56)' : 'rgba(15, 23, 42, 0.36)';
        ctx.beginPath();
        ctx.rect(fullX, fullY, fullW, fullH);
        ctx.rect(b.minX, b.minY, b.width, b.height);
        ctx.fill('evenodd');

        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = 2 / z;
        ctx.setLineDash([6 / z, 4 / z]);
        ctx.strokeRect(b.minX, b.minY, b.width, b.height);
        ctx.setLineDash([]);

        const handles: Array<{ x: number; y: number }> = [
          { x: b.minX, y: b.minY },
          { x: b.centerX, y: b.minY },
          { x: b.maxX, y: b.minY },
          { x: b.maxX, y: b.centerY },
          { x: b.maxX, y: b.maxY },
          { x: b.centerX, y: b.maxY },
          { x: b.minX, y: b.maxY },
          { x: b.minX, y: b.centerY },
        ];
        const hs = 8 / z;
        for (const pt of handles) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = 2 / z;
          ctx.beginPath();
          ctx.rect(pt.x - hs / 2, pt.y - hs / 2, hs, hs);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }, [
    activeDiff,
    activeGridStyle,
    activeSlideIndex,
    altHoveredElementId,
    altPressed,
    bowing,
    croppingImageId,
    draftElement,
    dragSwapTargetId,
    splitCandidateArrowId,
    editingElementId,
    effectiveTheme,
    eraserHoverPt,
    eraserTrail,
    formatPainterHoverId,
    formatPainterStyle,
    frames,
    ghostPreview,
    hoveredBindTargetId,
    hoveredPort,
    interaction,
    isPresenting,
    laserTrail,
    polishPrefs.swapMode,
    previewConnectorPatch,
    previewPaletteId,
    scene.appState,
    selectedElements,
    selectedIds,
    snapGuides,
    equalGapOverlay,
    spotlightEnabled,
    tool,
    viewportSize,
    visibleElements,
    workspaceMode,
    architectView,
    archMapFilters,
    archFilterResult,
    archBlastRadius,
    driftHighlightIds,
    scene.c4Level,
    showArchFlowPlayer,
    activeArchFlowStep,
    pendingEraseIds,
    motionPlayheadMs,
    motionPlaying,
    editingBezierId,
    liveGraphVariables,
  ]);

  renderStudioCanvasRef.current = renderStudioCanvas;

  useEffect(() => {
    renderStudioCanvas();
  }, [renderStudioCanvas]);

  // Trigger a clean canvas redraw once self-hosted Excalidraw @font-face subsets finish loading
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    let cancelled = false;
    const redraw = () => {
      if (!cancelled) renderStudioCanvasRef.current();
    };
    void document.fonts.ready.then(redraw);
    document.fonts.addEventListener?.('loadingdone', redraw);
    return () => {
      cancelled = true;
      document.fonts.removeEventListener?.('loadingdone', redraw);
    };
  }, []);

  const commitTableCellEdit = useCallback(() => {
    if (!editingTableCell) return;
    const { elementId, row, col, value } = editingTableCell;
    const next = sceneRef.current.elements.map((el) => {
      if (el.id !== elementId || el.type !== 'table' || !el.tableData) return el;
      const mutated = mutateTableData(el.tableData, { kind: 'setCell', row, col, value });
      return { ...el, tableData: mutated, version: el.version + 1 };
    });
    commitElements(next, true, 'Edit Table Cell');
    setEditingTableCell(null);
  }, [editingTableCell, commitElements]);

  const advanceTableCellEdit = useCallback(
    (direction: TableNavDirection) => {
      if (!editingTableCell) return;
      const { elementId, row, col, value } = editingTableCell;
      const targetEl = sceneRef.current.elements.find((el) => el.id === elementId);
      if (!targetEl || targetEl.type !== 'table' || !targetEl.tableData) {
        commitTableCellEdit();
        return;
      }

      let currentData = mutateTableData(targetEl.tableData, { kind: 'setCell', row, col, value });
      let updatedEl = { ...targetEl, tableData: currentData, version: targetEl.version + 1 };

      const rowCount = currentData.rows.length;
      const colCount = currentData.rows[0]?.length || 1;
      const nextTarget = computeNextTableCellLocation({ row, col }, rowCount, colCount, direction);

      if (nextTarget.autoAddedRow) {
        currentData = mutateTableData(currentData, { kind: 'addRow' });
        updatedEl = { ...updatedEl, tableData: currentData, height: updatedEl.height + 44 };
      }

      const nextElements = sceneRef.current.elements.map((el) => (el.id === elementId ? updatedEl : el));
      commitElements(nextElements, true, 'Navigate Table Cell');

      const nextRect = getTableCellRect(updatedEl, nextTarget.row, nextTarget.col);
      if (nextRect) {
        const cellVal = updatedEl.tableData?.rows[nextTarget.row]?.[nextTarget.col] || '';
        setEditingTableCell({
          elementId,
          row: nextTarget.row,
          col: nextTarget.col,
          value: cellVal,
          rect: nextRect,
        });
      } else {
        setEditingTableCell(null);
      }
    },
    [editingTableCell, commitTableCellEdit, commitElements]
  );

  // Pointer handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return; // handled by onContextMenu
    if (tool === 'comment') {
      setShowMainMenu(false);
      setShowThemeGridPopover(false);
      setShowShapeMenu(false);
      setShowZoomMenu(false);
      setWorkshopHeaderPopover(null);
    } else {
      closeAllTransientPopovers();
    }
    if (holdKeyRef.current) {
      holdKeyRef.current.usedPointer = true;
    }
    if (followingPeerId && (tool === 'hand' || spacePanning || e.button === 1)) {
      setFollowingPeerId(null);
    }

    if (inertiaRafRef.current) {
      window.cancelAnimationFrame(inertiaRafRef.current);
      inertiaRafRef.current = null;
    }

    setActiveLinkPreview(null);
    if (editingElementId) {
      commitInlineText();
    }
    if (editingTableCell) {
      commitTableCellEdit();
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);

    // Pillar 4: Format Painter 1-click or continuous stamp mode
    if (formatPainterStyle && !scene.appState.viewModeEnabled) {
      const hitTarget = [...visibleElements]
        .reverse()
        .find((el) => !el.locked && hitTestElement(el, worldPt, 10 / scene.appState.zoom, visibleElements));
      if (hitTarget) {
        const next = sceneRef.current.elements.map((el) =>
          el.id === hitTarget.id
            ? { ...el, ...formatPainterStyle, version: el.version + 1 }
            : el
        );
        commitElements(next, true, 'Format Paint');
        setSelectedIds([hitTarget.id]);
        if (!e.shiftKey && !polishPrefs.formatPainterContinuous) {
          setFormatPainterStyle(null);
          setFormatPainterHoverId(null);
          triggerToast('Style stamped (toggle Multi-stamp or hold Shift for more)');
        } else {
          triggerToast('Style stamped — click next shape');
        }
        return;
      }
      setFormatPainterStyle(null);
      setFormatPainterHoverId(null);
    }

    // Canvas Eyedropper Tool (I)
    if (tool === 'eyedropper') {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = computeCanvasHdDpr(window.devicePixelRatio);
        const px = Math.max(0, Math.min(canvas.width - 1, Math.round((e.clientX - rect.left) * dpr)));
        const py = Math.max(0, Math.min(canvas.height - 1, Math.round((e.clientY - rect.top) * dpr)));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const data = ctx.getImageData(px, py, 1, 1).data;
          const hex = `#${[data[0], data[1], data[2]]
            .map((v) => v.toString(16).padStart(2, '0'))
            .join('')}`;
          const targetMode: 'stroke' | 'fill' = e.shiftKey ? 'fill' : 'stroke';
          handlePickColor(targetMode, hex);
          triggerToast(`Sampled ${hex} → ${targetMode === 'fill' ? 'Fill' : 'Stroke'}`);
        }
      }
      if (!toolLocked) setTool('selection');
      return;
    }

    // Pillar 7: Pen-Only / Palm-Rejection Mode — touch always pans cleanly
    const touchPalmPan = penOnlyMode && e.pointerType === 'touch';

    if (
      scene.appState.viewModeEnabled ||
      tool === 'hand' ||
      spacePanning ||
      e.button === 1 ||
      touchPalmPan
    ) {
      cancelSpringViewport();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      panVelocityRef.current = {
        vx: 0,
        vy: 0,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
      };
      setInteraction({
        type: 'panning',
        startScreen: { x: e.clientX, y: e.clientY },
        startScroll: { x: scene.appState.scrollX, y: scene.appState.scrollY },
      });
      return;
    }

    if (tool === 'laser') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setInteraction({ type: 'laser' });
      setLaserTrail([worldPt]);
      return;
    }

    if (tool === 'comment') {
      // Pin cleanly to top-left corner of hit or nearby node using R-tree spatial query
      let anchoredEl: ExcalidrawElement | null = null;
      const pad = 20 / Math.max(scene.appState.zoom, 0.4);
      const commentCandidates = spatialIndex.queryPointTopDown(worldPt, pad);
      for (let i = 0; i < commentCandidates.length; i++) {
        const candidate = commentCandidates[i];
        if (candidate.type === 'arrow' || candidate.type === 'line' || candidate.type === 'freedraw') continue;
        const b = getNormalizedBounds(candidate);
        if (
          worldPt.x >= b.minX - pad &&
          worldPt.x <= b.maxX + pad &&
          worldPt.y >= b.minY - pad &&
          worldPt.y <= b.maxY + pad
        ) {
          anchoredEl = candidate;
          break;
        }
      }
      const anchorPos = anchoredEl
        ? (() => {
            const b = getNormalizedBounds(anchoredEl);
            return { x: b.minX + 6, y: b.minY + 6 };
          })()
        : worldPt;
      const anchorTitle = anchoredEl?.text?.split('\n')[0]?.trim() || anchoredEl?.frameName || undefined;
      const newThread: CommentThread = {
        id: `cmt_${Date.now()}`,
        x: anchorPos.x,
        y: anchorPos.y,
        anchoredElementId: anchoredEl?.id,
        anchoredLabel: anchorTitle,
        resolved: false,
        createdAt: 'Just now',
        messages: [
          {
            id: `msg_${Date.now()}`,
            author: currentUserName === 'Local Creator' ? 'You' : currentUserName,
            avatarColor: '#2563EB',
            text: anchorTitle
              ? `Review note on "${anchorTitle}"`
              : 'Pinned review note on this diagram.',
            timestamp: 'Just now',
          },
        ],
      };
      const nextComments = [...scene.comments, newThread];
      onUpdateScene({ ...scene, comments: nextComments });
      collabRef.current?.sendCommentsSync(nextComments);
      try {
        broadcastChannelRef.current?.postMessage({ type: 'comment:sync', comments: nextComments });
      } catch {
        // ignore
      }
      void onSaveCloudComment?.(scene.id, newThread, true);
      setActiveCommentId(newThread.id);
      if (!toolLocked) setTool('selection');
      triggerToast(anchorTitle ? `Pinned comment on "${anchorTitle}"` : 'Pinned comment on canvas');
      return;
    }

    if (interaction.type === 'drawing-multipoint' && draftElement) {
      const existingPts = draftElement.points || [];
      const confirmedPts = existingPts.slice(0, Math.max(1, interaction.confirmedCount));
      const relPt = { x: worldPt.x - draftElement.x, y: worldPt.y - draftElement.y };
      const lastConfirmed = confirmedPts[confirmedPts.length - 1] || { x: 0, y: 0 };
      const closeEnough =
        confirmedPts.length >= 2 &&
        Math.hypot(relPt.x - lastConfirmed.x, relPt.y - lastConfirmed.y) <=
          10 / Math.max(scene.appState.zoom, 0.4);
      if (e.detail >= 2 || closeEnough) {
        const finalPts = confirmedPts.length >= 2 ? confirmedPts : [...confirmedPts, relPt];
        const endPt = finalPts[finalPts.length - 1];
        const magPort = !e.altKey && snapToPort
          ? findNearestMagneticPort(
              { x: draftElement.x + endPt.x, y: draftElement.y + endPt.y },
              visibleElements,
              new Set(draftElement.startBinding?.elementId ? [draftElement.startBinding.elementId] : []),
              12 / Math.max(scene.appState.zoom, 0.4)
            )
          : null;
        const finalized = {
          ...draftElement,
          points: finalPts,
          width: endPt.x,
          height: endPt.y,
          endBinding: magPort
            ? { elementId: magPort.elementId, focus: 0, gap: 4, port: magPort.side }
            : draftElement.endBinding ?? null,
        };
        commitElements([...scene.elements, finalized], true, `Add ${finalized.type}`);
        setSelectedIds([finalized.id]);
        setDraftElement(null);
        setHoveredBindTargetId(null);
        setHoveredPort(null);
        justFinishedMultipointAtRef.current = performance.now();
        setInteraction({ type: 'idle' });
        if (!toolLocked) setTool('selection');
        return;
      }
      const nextConfirmed = [...confirmedPts, relPt];
      setDraftElement({
        ...draftElement,
        points: [...nextConfirmed, relPt],
        width: relPt.x,
        height: relPt.y,
      });
      setInteraction({
        type: 'drawing-multipoint',
        elementId: draftElement.id,
        confirmedCount: nextConfirmed.length,
      });
      return;
    }

    if (tool === 'eraser') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      preTransformElementsRef.current = scene.elements;
      didTransformMoveRef.current = false;
      eraserPointsRef.current = [worldPt];
      setEraserTrail([worldPt]);
      const radius = 14 / Math.max(scene.appState.zoom, 0.3);
      const nextPending = new Set<string>();
      for (const el of scene.elements) {
        if (!el.isDeleted && !el.locked && hitTestElement(el, worldPt, radius, visibleElements)) {
          nextPending.add(el.id);
        }
      }
      pendingEraseIdsRef.current = nextPending;
      setPendingEraseIds(Array.from(nextPending));
      if (nextPending.size > 0) {
        didTransformMoveRef.current = true;
      }
      setInteraction({ type: 'erasing-stroke' });
      return;
    }

    if (tool === 'text') {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const draftTextEl = createExcalidrawElement({
        type: 'text',
        x: worldPt.x,
        y: worldPt.y,
        width: 1,
        height: 1,
        text: '',
        textAutoWidth: true,
        fontWeight: 'normal',
        verticalAlign: 'top',
        strokeColor,
        backgroundColor: 'transparent',
        fontFamily,
        fontSize,
        textAlign: 'left',
        opacity,
      });
      setDraftElement(draftTextEl);
      setInteraction({ type: 'drawing', elementId: draftTextEl.id, startWorld: worldPt });
      return;
    }

    if (tool === 'selection') {
      if (croppingImageId) {
        const cropEl = visibleElements.find((el) => el.id === croppingImageId && el.type === 'image' && !el.locked);
        if (cropEl) {
          const cb = getNormalizedBounds(cropEl);
          const z = Math.max(scene.appState.zoom, 0.35);
          const tol = 11 / z;
          const handleEntries: Array<{
            id: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
            x: number;
            y: number;
          }> = [
            { id: 'nw', x: cb.minX, y: cb.minY },
            { id: 'n', x: cb.centerX, y: cb.minY },
            { id: 'ne', x: cb.maxX, y: cb.minY },
            { id: 'e', x: cb.maxX, y: cb.centerY },
            { id: 'se', x: cb.maxX, y: cb.maxY },
            { id: 's', x: cb.centerX, y: cb.maxY },
            { id: 'sw', x: cb.minX, y: cb.maxY },
            { id: 'w', x: cb.minX, y: cb.centerY },
          ];
          const hitCropHandle = handleEntries.find(
            (h) => Math.hypot(worldPt.x - h.x, worldPt.y - h.y) <= tol
          );
          if (hitCropHandle) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            setInteraction({
              type: 'cropping-image',
              elementId: cropEl.id,
              handle: hitCropHandle.id,
              startWorld: worldPt,
              initialCrop: {
                left: cropEl.imageCrop?.left ?? 0,
                top: cropEl.imageCrop?.top ?? 0,
                right: cropEl.imageCrop?.right ?? 0,
                bottom: cropEl.imageCrop?.bottom ?? 0,
              },
              elementBounds: cb,
            });
            return;
          }
          if (!hitTestElement(cropEl, worldPt, tol, visibleElements)) {
            setCroppingImageId(null);
          }
        } else {
          setCroppingImageId(null);
        }
      }

      // 0. Check single-selection pro handles: table column divider resize, connector bend diamond, movable label
      if (selectedElements.length === 1 && !selectedElements[0].locked) {
        const single = selectedElements[0];
        const z = Math.max(scene.appState.zoom, 0.35);

        if (single.type === 'table' && single.tableData) {
          const dividerIdx = hitTestTableColumnDivider(single, worldPt, 8 / z);
          if (dividerIdx !== null) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            setInteraction({
              type: 'resizing-table-col',
              elementId: single.id,
              dividerIdx,
              startX: worldPt.x,
              initialTableData: { ...single.tableData },
            });
            return;
          }
        }

        if (single.type === 'arrow' || single.type === 'line') {
          const ep = hitTestConnectorEndpoint(single, worldPt, scene.appState.zoom);
          if (ep) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            setInteraction({
              type: 'dragging-endpoint',
              elementId: single.id,
              endpoint: ep,
              startWorld: worldPt,
              initialElement: { ...single },
            });
            return;
          }
          const geom = computeConnectorGeometry(single, visibleElements);
          const elbowHandles = single.arrowRouting === 'elbow' ? getElbowSegmentHandles(geom.elbowPoints) : [];
          const hitElbow = hitTestElbowSegmentHandle(elbowHandles, worldPt, 14 / z);
          if (hitElbow || Math.hypot(worldPt.x - geom.midOnCurve.x, worldPt.y - geom.midOnCurve.y) <= 14 / z) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            setInteraction({ type: 'bending', elementId: single.id });
            return;
          }
          if (single.text && single.text.trim().length > 0) {
            const labelPt = computePointOnConnector(single, single.labelPosition ?? 0.5, visibleElements);
            if (Math.hypot(worldPt.x - labelPt.x, worldPt.y - labelPt.y) <= 24 / z) {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              preTransformElementsRef.current = scene.elements;
              didTransformMoveRef.current = false;
              setInteraction({ type: 'dragging-label', elementId: single.id });
              return;
            }
          }
        }
      }

      // 0b. Check draggable Callout Pin badge (allows immediate elastic leader drag)
      {
        const z = Math.max(scene.appState.zoom, 0.35);
        for (let i = visibleElements.length - 1; i >= 0; i--) {
          const cand = visibleElements[i];
          if (cand.shapeVariant !== 'callout' || cand.locked) continue;
          const b = getNormalizedBounds(cand);
          const offset = cand.leaderOffset || { x: -48, y: 24 };
          const pinCx = b.minX + offset.x;
          const pinCy = b.minY + offset.y;
          if (Math.hypot(worldPt.x - pinCx, worldPt.y - pinCy) <= 18 / z) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setSelectedIds([cand.id]);
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            setInteraction({ type: 'dragging-callout-pin', elementId: cand.id });
            return;
          }
        }
      }

      // 0c. Check direct Bezier anchor node hit when node editing is active
      if (
        editingBezierId &&
        selectedElements.length === 1 &&
        selectedElements[0].id === editingBezierId &&
        selectedElements[0].vectorPath &&
        !selectedElements[0].locked
      ) {
        const vecEl = selectedElements[0];
        const vecPath = vecEl.vectorPath!;
        const vb = getNormalizedBounds(vecEl);
        const z = Math.max(scene.appState.zoom, 0.35);
        const hitNode = vecPath.nodes.find((n) => {
          const nx = vb.minX + n.x * vb.width;
          const ny = vb.minY + n.y * vb.height;
          return Math.hypot(worldPt.x - nx, worldPt.y - ny) <= 12 / z;
        });
        if (hitNode) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          preTransformElementsRef.current = scene.elements;
          didTransformMoveRef.current = false;
          setInteraction({ type: 'dragging-bezier-node', elementId: vecEl.id, nodeId: hitNode.id });
          return;
        }
      }

      // 1. Check resize & rotate handles first
      if (selectedIds.length > 0) {
        const selBounds = getSelectionBounds(visibleElements, selectedIds);
        if (selBounds) {
          const singleAngle = selectedElements.length === 1 ? selectedElements[0].angle || 0 : 0;
          const handle = hitTestSelectionHandle(selBounds, worldPt, scene.appState.zoom, singleAngle);
          if (handle === 'rotate') {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            const center = { x: selBounds.centerX, y: selBounds.centerY };
            const initialAngles = new Map<string, number>();
            selectedElements.forEach((el) => initialAngles.set(el.id, el.angle || 0));
            setInteraction({
              type: 'rotating',
              center,
              initialAngles,
              startAngle: computeRotationAngle(center, worldPt, false),
            });
            return;
          }
          if (handle) {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            preTransformElementsRef.current = scene.elements;
            didTransformMoveRef.current = false;
            const initialElements = new Map<string, ExcalidrawElement>();
            selectedElements.forEach((el) => initialElements.set(el.id, { ...el }));
            setInteraction({
              type: 'resizing',
              handle,
              startWorld: worldPt,
              initialBounds: selBounds,
              initialElements,
            });
            return;
          }
        }
      }

      // 2. Hit test elements via R-tree spatial index (topmost first, prioritizing foreground & connectors over backdrop frames/zones)
      const hitTol = 10 / scene.appState.zoom;
      const isBackdropZone = (cand: ExcalidrawElement) =>
        cand.type === 'frame' ||
        cand.shapeVariant === 'vpc-boundary' ||
        cand.shapeVariant === 'swimlane' ||
        cand.shapeVariant === 'matrix-2x2';
      const hitCandidates = spatialIndex.queryPointTopDown(worldPt, hitTol);
      const hit =
        hitCandidates.find((el) => !isBackdropZone(el) && hitTestElement(el, worldPt, hitTol, visibleElements)) ||
        hitCandidates.find((el) => isBackdropZone(el) && hitTestElement(el, worldPt, hitTol, visibleElements));

      if (hit) {
        // Architect Interactive Present Mode: click any box to open Model Record Drawer (no edit/drag)
        if (workspaceMode === 'pro' && architectView === 'maps' && archMapPresentMode) {
          if (hit.type !== 'arrow' && hit.type !== 'line') {
            setArchInspectedRecordId(hit.id);
            setSelectedIds([hit.id]);
          }
          return;
        }

        // Workshop Reaction Stamp Wheel click
        if (workspaceMode === 'workshop' && armedStamp && !hit.locked && hit.shapeVariant !== 'matrix-2x2') {
          const stamped = addReactionStampToElement(hit, armedStamp);
          recentStampPopRef.current.set(hit.id, performance.now());
          const pumpPopFrames = () => {
            renderStudioCanvasRef.current();
            if (recentStampPopRef.current.has(hit.id)) {
              window.requestAnimationFrame(pumpPopFrames);
            }
          };
          window.requestAnimationFrame(pumpPopFrames);
          commitElements(
            scene.elements.map((el) => (el.id === hit.id ? stamped : el)),
            true,
            `Stamp ${armedStamp}`
          );
          setSelectedIds([hit.id]);
          return;
        }

        // Workshop Dot-Voting Engine click (Alt+Click removes a dot)
        if (
          workspaceMode === 'workshop' &&
          votingSession.active &&
          !hit.locked &&
          hit.shapeVariant !== 'matrix-2x2' &&
          (isStickyElement(hit) || hit.type === 'rectangle')
        ) {
          handleCastDotVote(hit.id, e.altKey ? -1 : 1);
          setSelectedIds([hit.id]);
          return;
        }

        // Interactive Live Poll Voting Row Click
        if (hit.shapeVariant === 'live-poll' && hit.pollData && !hit.locked && !hit.pollData.closed) {
          const b = getNormalizedBounds(hit);
          const startY = b.minY + 62;
          const availH = Math.max(40, b.maxY - startY - 12);
          const rowH = Math.min(44, Math.max(30, availH / Math.max(1, hit.pollData.options.length)));
          if (worldPt.y >= startY && worldPt.x >= b.minX + 12 && worldPt.x <= b.maxX - 12) {
            const idx = Math.floor((worldPt.y - startY) / rowH);
            const opt = hit.pollData.options[idx];
            if (opt) {
              const voterKey = collabRef.current?.getClientId() || currentUserName || 'local_user';
              const updated = castPollVote(scene.elements, hit.id, opt.id, voterKey);
              commitElements(updated, true, `Poll vote: ${opt.label}`);
              setSelectedIds([hit.id]);
              triggerToast(`Voted for "${opt.label}"`);
              return;
            }
          }
        }

        // Interactive Project Tracker Status Pill Click
        if (hit.shapeVariant === 'project-tracker' && hit.trackerData && !hit.locked) {
          const b = getNormalizedBounds(hit);
          const startY = b.minY + 58;
          const rowH = Math.min(46, Math.max(32, (b.height - 70) / Math.max(1, hit.trackerData.items.length)));
          if (worldPt.y >= startY && worldPt.x >= b.maxX - 96 && worldPt.x <= b.maxX - 10) {
            const idx = Math.floor((worldPt.y - startY) / rowH);
            const item = hit.trackerData.items[idx];
            if (item) {
              const updated = cycleTrackerItemStatus(scene.elements, hit.id, item.id);
              commitElements(updated, true, 'Update Tracker Status');
              setSelectedIds([hit.id]);
              return;
            }
          }
        }

        // Interactive 1-to-5 Alignment Scale Chip / Bar Click & Drag Token
        if (hit.shapeVariant === 'alignment-scale' && !hit.locked) {
          const voterKey = collabRef.current?.getClientId() || currentUserName || 'local_user';
          const tokenHit = hitTestAlignmentParticipantToken(hit, worldPt, voterKey);
          const score = hitTestAlignmentScaleScore(hit, worldPt);
          const prevScore = hit.alignmentUserVotes?.[voterKey];
          if (tokenHit || score) {
            const startScore = score ? Number(score) : prevScore ?? Number(resolveAlignmentScoreFromX(hit, worldPt.x));
            preTransformElementsRef.current = sceneRef.current.elements;
            didTransformMoveRef.current = false;
            const prevMap = { ...(hit.alignmentUserVotes || {}) };
            prevMap[voterKey] = startScore;
            const nextCounts: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
            Object.values(prevMap).forEach((val) => {
              const k = String(val);
              if (nextCounts[k] !== undefined) nextCounts[k] += 1;
            });
            applyLiveScenePatch({
              elements: sceneRef.current.elements.map((el) =>
                el.id === hit.id
                  ? { ...el, alignmentUserVotes: prevMap, alignmentVotes: nextCounts, version: el.version + 1 }
                  : el
              ),
            });
            setInteraction({
              type: 'dragging-alignment-token',
              elementId: hit.id,
              voterKey,
              initialScore: prevScore,
              lastScore: startScore,
              hasDragged: false,
            });
            setSelectedIds([hit.id]);
            return;
          }
        }

        // Interactive Doc Card Markdown Checklist Toggle
        if (hit.shapeVariant === 'workshop-doc' && !hit.locked && hit.text) {
          const b = getNormalizedBounds(hit);
          if (worldPt.x >= b.minX + 14 && worldPt.x <= b.minX + 42 && worldPt.y >= b.minY + 48) {
            const rawLines = hit.text.split('\n');
            let curY = b.minY + 38 + 16;
            let matchedIdx: number | null = null;
            for (let i = 0; i < rawLines.length; i++) {
              const trimmed = rawLines[i].trim();
              if (!trimmed) {
                curY += 8;
                continue;
              }
              if (/^-\s+\[( |x|X)\]\s+/.test(trimmed)) {
                if (worldPt.y >= curY - 4 && worldPt.y <= curY + 20) {
                  matchedIdx = i;
                  break;
                }
                curY += 18;
              } else if (trimmed.startsWith('# ')) {
                curY += 30;
              } else if (trimmed.startsWith('## ')) {
                curY += 20;
              } else {
                curY += 18;
              }
            }
            if (matchedIdx !== null) {
              rawLines[matchedIdx] = rawLines[matchedIdx].replace(
                /^(\s*-\s*)\[( |x|X)\]/,
                (_m, prefix, mark) => `${prefix}[${mark === ' ' ? 'x' : ' '}]`
              );
              const nextDoc: ExcalidrawElement = {
                ...hit,
                text: rawLines.join('\n'),
                version: hit.version + 1,
              };
              commitElements(
                scene.elements.map((el) => (el.id === hit.id ? nextDoc : el)),
                true,
                'Toggle Doc Checklist'
              );
              setSelectedIds([hit.id]);
              return;
            }
          }
        }

        // Interactive Timeline / Roadmap Bars Widget Clicks (Scale, + Milestone, Status Cycle, Shift Left/Right)
        if (hit.shapeVariant === 'timeline-roadmap' && hit.timelineData && !hit.locked) {
          const tlAction = hitTestTimelineWidget(hit, worldPt);
          if (tlAction) {
            let nextEls = scene.elements;
            let actionMsg = 'Updated roadmap';
            if (tlAction.kind === 'toggle-scale') {
              nextEls = toggleTimelineScale(scene.elements, hit.id);
              actionMsg = 'Switched roadmap scale';
            } else if (tlAction.kind === 'add-milestone') {
              nextEls = addTimelineBar(scene.elements, hit.id, 'Milestone Release', currentUserName || 'Team', 1, 2);
              actionMsg = 'Added roadmap milestone';
            } else if (tlAction.kind === 'shift-left') {
              nextEls = shiftTimelineBar(scene.elements, hit.id, tlAction.barId, -1);
              actionMsg = 'Shifted milestone earlier';
            } else if (tlAction.kind === 'shift-right') {
              nextEls = shiftTimelineBar(scene.elements, hit.id, tlAction.barId, 1);
              actionMsg = 'Shifted milestone later';
            } else if (tlAction.kind === 'cycle-status') {
              nextEls = cycleTimelineBarStatus(scene.elements, hit.id, tlAction.barId);
              actionMsg = 'Updated milestone status';
            }
            commitElements(nextEls, true, actionMsg);
            setSelectedIds([hit.id]);
            triggerToast(actionMsg);
            return;
          }
        }

        // Interactive Mind Map Collapse / Expand Badge Click
        if (hit.type === 'rectangle' && !hit.locked) {
          const b = getNormalizedBounds(hit);
          const nearRightBadge =
            worldPt.x >= b.maxX - 14 &&
            worldPt.x <= b.maxX + 20 &&
            Math.abs(worldPt.y - b.centerY) <= 14;
          if (nearRightBadge && getMindMapDescendantIds(scene.elements, hit.id).size > 0) {
            handleToggleMindMapCollapse(hit.id);
            setSelectedIds([hit.id]);
            return;
          }
        }

        // Interactive Checklist Card (Checkbox rows + P0/P1/P2 priority badge)
        if (hit.shapeVariant === 'checklist-card' && !hit.locked) {
          const b = getNormalizedBounds(hit);
          if (
            worldPt.x >= b.maxX - 48 &&
            worldPt.x <= b.maxX - 6 &&
            worldPt.y >= b.minY + 6 &&
            worldPt.y <= b.minY + 36
          ) {
            const updated = cycleChecklistPriority(hit);
            commitElements(
              scene.elements.map((el) => (el.id === hit.id ? updated : el)),
              true,
              `Set Priority ${updated.priority}`
            );
            setSelectedIds([hit.id]);
            return;
          }
          const relX = worldPt.x - b.minX;
          if (relX >= 8 && relX <= 56 && worldPt.y >= b.minY + 46) {
            const idx = Math.floor((worldPt.y - (b.minY + 58) + 13) / 26);
            if (idx >= 0 && idx < (hit.checklistItems?.length || 0)) {
              const updated = toggleChecklistCardItem(hit, idx);
              commitElements(
                scene.elements.map((el) => (el.id === hit.id ? updated : el)),
                true,
                'Toggle Checklist Item'
              );
              setSelectedIds([hit.id]);
              return;
            }
          }
        }

        // Interactive Rich-Text Checkbox Toggle across Stickies, Shapes & Text Blocks
        if (hit.text && !hit.locked && hit.type !== 'table' && hit.shapeVariant !== 'checklist-card') {
          const hitCtx = canvasRef.current?.getContext('2d');
          const cbLineIdx = hitTestRichTextCheckboxOnCanvas(hit, worldPt, hitCtx);
          if (cbLineIdx !== null) {
            const rawLines = hit.text.split('\n');
            if (rawLines[cbLineIdx] !== undefined) {
              rawLines[cbLineIdx] = rawLines[cbLineIdx].replace(
                /^(\s*)\[(x|X| )\]/,
                (_m, ws, mark) => `${ws}[${mark === ' ' ? 'x' : ' '}]`
              );
              const updatedText = rawLines.join('\n');
              commitElements(
                scene.elements.map((el) =>
                  el.id === hit.id ? { ...el, text: updatedText, version: el.version + 1 } : el
                ),
                true,
                'Toggle Checklist'
              );
              setSelectedIds([hit.id]);
              return;
            }
          }
          const linkHit = hitTestRichTextLinkOnCanvas(hit, worldPt, hitCtx);
          if (linkHit && !e.altKey) {
            setSelectedIds([hit.id]);
            setActiveLinkPreview({
              url: linkHit.url,
              label: linkHit.label,
              screenX: e.clientX,
              screenY: e.clientY + 14,
            });
            return;
          }
        }

        // Expand group selection unless Ctrl/Cmd is held (deep-select single child)
        let nextSel = [hit.id];
        const deepSelect = e.metaKey || e.ctrlKey;
        if (!deepSelect && hit.groupIds && hit.groupIds.length > 0) {
          const primaryGroup = hit.groupIds[hit.groupIds.length - 1];
          nextSel = visibleElements
            .filter((el) => el.groupIds?.includes(primaryGroup))
            .map((el) => el.id);
        }
        if (e.shiftKey) {
          nextSel = selectedIds.includes(hit.id)
            ? selectedIds.filter((id) => id !== hit.id)
            : Array.from(new Set([...selectedIds, ...nextSel]));
        } else if (!deepSelect && selectedIds.includes(hit.id)) {
          nextSel = selectedIds;
        }

        if (!hit.locked) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          preTransformElementsRef.current = scene.elements;

          // Alt/Option + Left-Drag clones selection cleanly in-place
          if (e.altKey && !e.shiftKey) {
            const sourceEls = visibleElements.filter((el) => nextSel.includes(el.id) && !el.locked);
            const clones = sourceEls.map((el, idx) =>
              createExcalidrawElement({
                ...el,
                id: `altdup_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
                startBinding: null,
                endBinding: null,
              })
            );
            const cloneIds = clones.map((c) => c.id);
            const withClones = [...scene.elements, ...clones];
            applyLiveScenePatch({ elements: withClones });
            setSelectedIds(cloneIds);
            didTransformMoveRef.current = true;
            dragActivatedRef.current = true;

            const initialPositions = new Map<string, { x: number; y: number; points?: Point[] }>();
            clones.forEach((el) =>
              initialPositions.set(el.id, {
                x: el.x,
                y: el.y,
                points: el.points ? el.points.map((p) => ({ ...p })) : undefined,
              })
            );
            setInteraction({
              type: 'dragging',
              startWorld: worldPt,
              startScreen: { x: e.clientX, y: e.clientY },
              initialPositions,
            });
          } else {
            setSelectedIds(nextSel);
            didTransformMoveRef.current = false;
            dragActivatedRef.current = false;
            const expandedMoveIds = expandSelectionWithFrameChildren(allPageElements, nextSel);
            const initialPositions = new Map<string, { x: number; y: number; points?: Point[] }>();
            allPageElements
              .filter((el) => expandedMoveIds.includes(el.id) && !el.locked)
              .forEach((el) =>
                initialPositions.set(el.id, {
                  x: el.x,
                  y: el.y,
                  points: el.points ? el.points.map((p) => ({ ...p })) : undefined,
                })
              );
            setInteraction({
              type: 'dragging',
              startWorld: worldPt,
              startScreen: { x: e.clientX, y: e.clientY },
              initialPositions,
            });
          }
        } else {
          setSelectedIds(nextSel);
        }
      } else {
        // Architect Present Mode: empty canvas click closes record drawer and pans smoothly
        if (workspaceMode === 'pro' && architectView === 'maps' && archMapPresentMode) {
          setArchInspectedRecordId(null);
          setSelectedIds([]);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          setInteraction({
            type: 'panning',
            startScreen: { x: e.clientX, y: e.clientY },
            startScroll: { x: scene.appState.scrollX, y: scene.appState.scrollY },
          });
          return;
        }
        // Start rubber-band marquee multi-select
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        if (!e.shiftKey) setSelectedIds([]);
        setRecognizedShape(null);
        if (e.altKey) {
          setInteraction({
            type: 'lasso',
            points: [worldPt],
          });
        } else {
          setInteraction({
            type: 'marquee',
            startWorld: worldPt,
            currentWorld: worldPt,
          });
        }
      }
      return;
    }

    // Drawing new shape (Callout Pin places directly on click; others drag to draw)
    if (tool === 'callout') {
      const pinEl = createCalloutPinElement(
        worldPt,
        scene.elements,
        effectiveTheme,
        'Callout note',
        roughness
      );
      commitElements([...scene.elements, pinEl], true, `Add Callout Pin #${pinEl.calloutNumber ?? 1}`);
      canvasAudio.play('pop');
      setSelectedIds([pinEl.id]);
      triggerToast(`Placed Callout Pin #${pinEl.calloutNumber ?? 1}`);
      if (!toolLocked) setTool('selection');
      return;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    freedrawDwellSnappedRef.current = false;
    const isHighlighterTool = tool === 'highlighter';
    const allowConnectorSnap = (tool === 'arrow' || tool === 'line') && !e.altKey && snapToPort;
    const snapRadius = 28 / Math.max(scene.appState.zoom, 0.35);
    const magPort = allowConnectorSnap
      ? findNearestMagneticPort(
          worldPt,
          visibleElements,
          new Set(),
          snapRadius
        )
      : null;
    const startOrigin = magPort ? magPort.point : worldPt;
    const startBind =
      !magPort && allowConnectorSnap
        ? findNearestBindableShape(worldPt, visibleElements, [], snapRadius)
        : null;

    const isCylinderTool = tool === 'cylinder';
    const isSketchHighlighter = isHighlighterTool || (tool === 'freedraw' && sketchBrushStyle === 'highlighter');
    const resolvedBrushStyle: SketchBrushStyle | undefined =
      tool === 'freedraw' || isHighlighterTool
        ? isSketchHighlighter
          ? 'highlighter'
          : sketchBrushStyle
        : undefined;
    const newEl = createExcalidrawElement({
      type: (isHighlighterTool
        ? 'freedraw'
        : isCylinderTool
        ? 'rectangle'
        : tool) as ExcalidrawElement['type'],
      shapeVariant: isCylinderTool ? 'cylinder' : undefined,
      x: startOrigin.x,
      y: startOrigin.y,
      width: tool === 'sticky' ? 180 : 1,
      height: tool === 'sticky' ? 168 : 1,
      strokeColor: isSketchHighlighter
        ? strokeColor === '#14171a' || strokeColor === '#1F2937'
          ? '#F59E0B'
          : strokeColor
        : tool === 'sticky'
        ? effectiveTheme === 'dark'
          ? '#FACC15'
          : '#F59E0B'
        : tool === 'frame' && workspaceMode === 'workshop'
        ? effectiveTheme === 'dark'
          ? '#3B4559'
          : '#CBD5E1'
        : strokeColor,
      backgroundColor:
        tool === 'sticky'
          ? effectiveTheme === 'dark'
            ? '#3B3318'
            : '#FEF3C7'
          : tool === 'frame' && workspaceMode === 'workshop'
          ? effectiveTheme === 'dark'
            ? '#161A23'
            : '#F8FAFC'
          : tool === 'frame' || tool === 'arrow' || tool === 'line' || tool === 'freedraw' || isHighlighterTool
          ? 'transparent'
          : backgroundColor,
      textColor: tool === 'sticky' ? (effectiveTheme === 'dark' ? '#F3F4F6' : '#1F2937') : undefined,
      authorName: tool === 'sticky' ? currentUserName || 'Facilitator' : undefined,
      frameStyle: tool === 'frame' && workspaceMode === 'workshop' ? 'section' : undefined,
      fillStyle: tool === 'sticky' || (tool === 'frame' && workspaceMode === 'workshop') ? 'solid' : fillStyle,
      fillOpacity:
        workspaceMode === 'sketch' &&
        sketchFillSoftWash &&
        tool !== 'sticky' &&
        tool !== 'freedraw' &&
        !isHighlighterTool
          ? 44
          : undefined,
      strokeWidth: isSketchHighlighter ? Math.max(4, strokeWidth) : strokeWidth,
      strokeStyle,
      roughness: workspaceMode === 'pro' || (workspaceMode === 'workshop' && (tool === 'sticky' || tool === 'frame')) ? 0 : roughness,
      bowing,
      roundness,
      borderRadius:
        tool === 'sticky'
          ? 6
          : tool === 'frame' && workspaceMode === 'workshop'
          ? 18
          : workspaceMode === 'pro'
          ? 6
          : undefined,
      opacity: isSketchHighlighter ? 42 : opacity,
      isHighlighter: isSketchHighlighter || undefined,
      brushStyle: resolvedBrushStyle,
      washiPattern: resolvedBrushStyle === 'washi' ? sketchWashiPattern : undefined,
      pointPressures:
        tool === 'freedraw' || isHighlighterTool
          ? [e.pressure > 0 ? e.pressure : 0.55, e.pressure > 0 ? e.pressure : 0.55]
          : undefined,
      fontFamily: tool === 'sticky' ? 2 : fontFamily,
      fontSize,
      textAlign: tool === 'sticky' ? 'center' : textAlign,
      arrowRouting: workspaceMode === 'pro' ? 'elbow' : arrowRouting,
      startArrowhead: tool === 'arrow' ? startArrowhead : null,
      endArrowhead: tool === 'arrow' ? endArrowhead : null,
      points:
        tool === 'freedraw' || isHighlighterTool || tool === 'arrow' || tool === 'line'
          ? [
              { x: 0, y: 0 },
              { x: 1, y: 1 },
            ]
          : undefined,
      startBinding: magPort
        ? { elementId: magPort.elementId, focus: 0, gap: 4, port: magPort.side }
        : startBind
        ? { elementId: startBind.id, focus: 0, gap: 6 }
        : null,
      frameName:
        tool === 'frame'
          ? workspaceMode === 'workshop'
            ? `Section ${frames.length + 1}`
            : `Slide ${frames.length + 1}`
          : undefined,
      slideOrder: tool === 'frame' ? frames.length + 1 : undefined,
    });

    setDraftElement(newEl);
    setInteraction({ type: 'drawing', elementId: newEl.id, startWorld: startOrigin });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect && !cursorChatOpen) {
      setCursorChatPos({
        x: Math.round(e.clientX - rect.left),
        y: Math.round(e.clientY - rect.top),
      });
    }

    if (remotePeers.length > 0) {
      for (const peer of remotePeers) {
        if (peer.name === currentUserName || peer.clientId === collabRef.current?.getClientId()) continue;
        if (shouldTriggerHighFive(peer.clientId, worldPt, { x: peer.x, y: peer.y }, highFiveHistoryRef.current)) {
          highFiveHistoryRef.current[peer.clientId] = Date.now();
          canvasAudio.play('clap');
          const screenPos = worldToScreen({ x: (peer.x + worldPt.x) / 2, y: (peer.y + worldPt.y) / 2 });
          const leftPct = Math.max(8, Math.min(92, (screenPos.x / (viewportSize.width || window.innerWidth)) * 100));
          const burst = generateHighFiveBurst(`hf-${Date.now()}`, leftPct);
          setEmoteBursts((prev) => [...prev, ...burst]);
          triggerToast(`High Five with ${peer.name}! 🙏💥`);
          collabRef.current?.sendCursorChat('🙏 High Five!');
          window.setTimeout(() => {
            setEmoteBursts((prev) => prev.filter((b) => !burst.some((nb) => nb.id === b.id)));
          }, 2400);
        }
      }
    }

    if (tool === 'eraser') {
      setEraserHoverPt(worldPt);
    } else if (eraserHoverPt) {
      setEraserHoverPt(null);
    }

    if (tool === 'eyedropper') {
      const canvas = canvasRef.current;
      if (canvas && rect) {
        const dpr = computeCanvasHdDpr(window.devicePixelRatio);
        const sx = Math.round(e.clientX - rect.left);
        const sy = Math.round(e.clientY - rect.top);
        const px = Math.max(0, Math.min(canvas.width - 1, Math.round(sx * dpr)));
        const py = Math.max(0, Math.min(canvas.height - 1, Math.round(sy * dpr)));
        const cctx = canvas.getContext('2d');
        if (cctx) {
          const data = cctx.getImageData(px, py, 1, 1).data;
          const hex = `#${[data[0], data[1], data[2]]
            .map((v) => v.toString(16).padStart(2, '0'))
            .join('')}`.toUpperCase();
          setEyedropperLoupe({ screenX: sx, screenY: sy, hex });
        }
      }
    } else if (eyedropperLoupe) {
      setEyedropperLoupe(null);
    }

    // Emit throttled cursor over WebSocket
    collabRef.current?.sendCursor(
      worldPt,
      selectedIds,
      interaction.type === 'laser' ? worldPt : null
    );

    if (interaction.type === 'idle') {
      if (tool === 'selection' && selectedIds.length > 0 && !scene.appState.viewModeEnabled) {
        let nextHovered: ResizeHandle | ConnectorEndpointHandle | null = null;
        let onTableDiv = false;
        if (selectedElements.length === 1 && !selectedElements[0].locked) {
          const singleSel = selectedElements[0];
          if (singleSel.type === 'table') {
            onTableDiv = hitTestTableColumnDivider(singleSel, worldPt, 8 / Math.max(scene.appState.zoom, 0.35)) !== null;
          }
          if (!onTableDiv) {
            nextHovered = hitTestConnectorEndpoint(singleSel, worldPt, scene.appState.zoom);
          }
        }
        setHoveredTableDivider(onTableDiv);
        if (!nextHovered && !onTableDiv) {
          const selBounds = getSelectionBounds(visibleElements, selectedIds);
          if (selBounds) {
            const singleAngle = selectedElements.length === 1 ? selectedElements[0].angle || 0 : 0;
            nextHovered = hitTestSelectionHandle(selBounds, worldPt, scene.appState.zoom, singleAngle);
          }
        }
        setHoveredHandle(nextHovered);
        if (!nextHovered && !onTableDiv) {
          const hoverTol = 10 / Math.max(scene.appState.zoom, 0.4);
          const isBackdropHover = (cand: ExcalidrawElement) =>
            cand.type === 'frame' ||
            cand.shapeVariant === 'vpc-boundary' ||
            cand.shapeVariant === 'swimlane' ||
            cand.shapeVariant === 'matrix-2x2';
          const hoverCandidates = spatialIndex.queryPointTopDown(worldPt, hoverTol);
          const nonFrameHover = hoverCandidates.find(
            (el) => !isBackdropHover(el) && hitTestElement(el, worldPt, hoverTol, visibleElements)
          );
          const frameHover =
            nonFrameHover ||
            hoverCandidates.find((el) => isBackdropHover(el) && hitTestElement(el, worldPt, hoverTol, visibleElements));
          setHoveredElementId(frameHover?.id || null);
        } else {
          setHoveredElementId(null);
        }
      } else {
        setHoveredTableDivider(false);
        setHoveredHandle(null);
        if (hoveredElementId) setHoveredElementId(null);
      }

      // Hover ERD Table column lineage tracking in Architect mode
      if (workspaceMode === 'pro' && architectView === 'maps' && tool === 'selection') {
        const erdHoverCandidates = spatialIndex.queryPointTopDown(worldPt, 4 / Math.max(scene.appState.zoom, 0.4));
        const erdTableHit = erdHoverCandidates.find(
          (el) =>
            (el.shapeVariant === 'erd-table' || (el.type === 'table' && el.tableData)) &&
            hitTestElement(el, worldPt, 4, visibleElements)
        );
        let nextCell: { tableId: string; columnName: string } | null = null;
        if (erdTableHit?.tableData?.rows && erdTableHit.tableData.rows.length > 1) {
          const tb = getNormalizedBounds(erdTableHit);
          const bodyRows = erdTableHit.tableData.rows.slice(1);
          const { headerH, rowH } = computeErdTableMetrics(tb.height, bodyRows.length);
          const relY = worldPt.y - (tb.minY + headerH);
          if (relY >= 0 && relY <= bodyRows.length * rowH) {
            const rIdx = Math.min(bodyRows.length - 1, Math.max(0, Math.floor(relY / rowH)));
            const colName = (bodyRows[rIdx]?.[0] || '').trim();
            if (colName) nextCell = { tableId: erdTableHit.id, columnName: colName };
          }
        }
        setHoveredErdCell((prev) => {
          if (prev?.tableId === nextCell?.tableId && prev?.columnName === nextCell?.columnName) return prev;
          return nextCell;
        });
      } else if (hoveredErdCell) {
        setHoveredErdCell(null);
      }

      // Alt-hover Figma-style pixel distance redlines
      if (altPressed && selectedElements.length === 1) {
        const altTol = 8 / Math.max(scene.appState.zoom, 0.4);
        const hovered = spatialIndex
          .queryPointTopDown(worldPt, altTol)
          .find(
            (el) =>
              el.id !== selectedElements[0].id &&
              el.type !== 'frame' &&
              hitTestElement(el, worldPt, altTol, visibleElements)
          );
        setAltHoveredElementId(hovered?.id || null);
      } else if (altHoveredElementId) {
        setAltHoveredElementId(null);
      }

      if (formatPainterStyle && !scene.appState.viewModeEnabled) {
        const paintTol = 10 / scene.appState.zoom;
        const paintHit = spatialIndex
          .queryPointTopDown(worldPt, paintTol)
          .find((el) => !el.locked && hitTestElement(el, worldPt, paintTol, visibleElements));
        setFormatPainterHoverId(paintHit?.id || null);
      } else if (formatPainterHoverId) {
        setFormatPainterHoverId(null);
      }

      if ((tool === 'arrow' || tool === 'line') && !e.altKey && snapToPort) {
        const mag = findNearestMagneticPort(
          worldPt,
          visibleElements,
          new Set(),
          12 / Math.max(scene.appState.zoom, 0.4)
        );
        setHoveredPort(mag);
        const target = mag
          ? visibleElements.find((el) => el.id === mag.elementId) || null
          : findNearestBindableShape(worldPt, visibleElements, [], 8);
        setHoveredBindTargetId(target?.id || null);
      } else {
        if (hoveredBindTargetId) setHoveredBindTargetId(null);
        if (hoveredPort) setHoveredPort(null);
      }
      return;
    }

    if (interaction.type === 'panning') {
      const now = performance.now();
      const dt = Math.max(8, now - panVelocityRef.current.lastT);
      const scale = 16 / dt;
      panVelocityRef.current = {
        vx: (e.clientX - panVelocityRef.current.lastX) * scale,
        vy: (e.clientY - panVelocityRef.current.lastY) * scale,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: now,
      };
      applyLiveScenePatch({
        appState: {
          ...sceneRef.current.appState,
          scrollX: interaction.startScroll.x + (e.clientX - interaction.startScreen.x),
          scrollY: interaction.startScroll.y + (e.clientY - interaction.startScreen.y),
        },
      });
      return;
    }

    if (interaction.type === 'laser') {
      setLaserTrail((prev) => [...prev.slice(-26), worldPt]);
      return;
    }

    if (interaction.type === 'erasing-stroke') {
      setEraserTrail((prev) => [...prev.slice(-18), worldPt]);
      eraserPointsRef.current.push(worldPt);
      const radius = 14 / Math.max(scene.appState.zoom, 0.3);
      let addedAny = false;
      const eraseCandidates = spatialIndex.queryPointTopDown(worldPt, radius);
      for (const el of eraseCandidates) {
        if (el.isDeleted || el.locked || pendingEraseIdsRef.current.has(el.id)) continue;
        if (hitTestElement(el, worldPt, radius, visibleElements)) {
          pendingEraseIdsRef.current.add(el.id);
          addedAny = true;
        }
      }
      if (addedAny) {
        didTransformMoveRef.current = true;
        setPendingEraseIds(Array.from(pendingEraseIdsRef.current));
      }
      return;
    }

    if (interaction.type === 'drawing-multipoint' && draftElement) {
      const confirmed = (draftElement.points || []).slice(0, Math.max(1, interaction.confirmedCount));
      const lastConfirmed = confirmed[confirmed.length - 1] || { x: 0, y: 0 };
      const rawDx = worldPt.x - (draftElement.x + lastConfirmed.x);
      const rawDy = worldPt.y - (draftElement.y + lastConfirmed.y);
      const snapped = e.shiftKey ? snapLineEndpointAngle(rawDx, rawDy) : { x: rawDx, y: rawDy };
      const hoverWorld = {
        x: draftElement.x + lastConfirmed.x + snapped.x,
        y: draftElement.y + lastConfirmed.y + snapped.y,
      };
      const relHover = { x: hoverWorld.x - draftElement.x, y: hoverWorld.y - draftElement.y };
      const snapRadius = 28 / Math.max(scene.appState.zoom, 0.35);
      const magPort = !e.altKey && snapToPort
        ? findNearestMagneticPort(
            hoverWorld,
            visibleElements,
            new Set(draftElement.startBinding?.elementId ? [draftElement.startBinding.elementId] : []),
            snapRadius,
            { x: draftElement.x + lastConfirmed.x, y: draftElement.y + lastConfirmed.y }
          )
        : null;
      setHoveredPort(magPort);
      setHoveredBindTargetId(magPort?.elementId || null);
      const resolvedRel = magPort
        ? { x: magPort.point.x - draftElement.x, y: magPort.point.y - draftElement.y }
        : relHover;
      setDraftElement({
        ...draftElement,
        points: [...confirmed, resolvedRel],
        width: resolvedRel.x,
        height: resolvedRel.y,
        endBinding: magPort
          ? { elementId: magPort.elementId, focus: 0, gap: 4, port: magPort.side }
          : null,
      });
      return;
    }

    if (interaction.type === 'bending') {
      didTransformMoveRef.current = true;
      const next = scene.elements.map((el) => {
        if (el.id !== interaction.elementId) return el;
        const nextRouting: ArrowRouting = el.arrowRouting === 'elbow' ? 'elbow' : 'curved';
        const cp = controlPointFromCurveMidpoint(el, worldPt);
        return { ...el, arrowRouting: nextRouting, controlPoint: cp, version: el.version + 1 };
      });
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'dragging-label') {
      didTransformMoveRef.current = true;
      const next = scene.elements.map((el) => {
        if (el.id !== interaction.elementId) return el;
        const t = projectPointToConnectorT(el, worldPt);
        return { ...el, labelPosition: t, version: el.version + 1 };
      });
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'dragging-callout-pin') {
      didTransformMoveRef.current = true;
      const next = scene.elements.map((el) => {
        if (el.id !== interaction.elementId) return el;
        const b = getNormalizedBounds(el);
        return {
          ...el,
          leaderOffset: {
            x: Math.round(worldPt.x - b.minX),
            y: Math.round(worldPt.y - b.minY),
          },
          version: el.version + 1,
        };
      });
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'dragging-bezier-node') {
      didTransformMoveRef.current = true;
      const next = scene.elements.map((el) => {
        if (el.id !== interaction.elementId || !el.vectorPath) return el;
        const vb = getNormalizedBounds(el);
        const relX = Math.max(-0.25, Math.min(1.25, (worldPt.x - vb.minX) / Math.max(1, vb.width)));
        const relY = Math.max(-0.25, Math.min(1.25, (worldPt.y - vb.minY) / Math.max(1, vb.height)));
        return {
          ...el,
          vectorPath: {
            ...el.vectorPath,
            nodes: el.vectorPath.nodes.map((n) =>
              n.id === interaction.nodeId ? { ...n, x: +relX.toFixed(4), y: +relY.toFixed(4) } : n
            ),
          },
          version: el.version + 1,
        };
      });
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'marquee') {
      setInteraction({ ...interaction, currentWorld: worldPt });
      const marqueeCandidates = spatialIndex.queryRect({
        minX: Math.min(interaction.startWorld.x, worldPt.x),
        minY: Math.min(interaction.startWorld.y, worldPt.y),
        maxX: Math.max(interaction.startWorld.x, worldPt.x),
        maxY: Math.max(interaction.startWorld.y, worldPt.y),
      });
      setSelectedIds(getMarqueeSelectedIds(marqueeCandidates, interaction.startWorld, worldPt));
      return;
    }

    if (interaction.type === 'lasso') {
      const nextPts = [...interaction.points, worldPt];
      setInteraction({ type: 'lasso', points: nextPts });
      const picked = visibleElements
        .filter((el) => !el.locked && isElementInLassoPolygon(el, nextPts))
        .map((el) => el.id);
      setSelectedIds(picked);
      return;
    }

    if (interaction.type === 'dragging') {
      if (!dragActivatedRef.current) {
        const distPx = Math.hypot(
          e.clientX - interaction.startScreen.x,
          e.clientY - interaction.startScreen.y
        );
        if (distPx < 4) return;
        dragActivatedRef.current = true;
        didTransformMoveRef.current = true;
      }

      const unconstrainedDx = worldPt.x - interaction.startWorld.x;
      const unconstrainedDy = worldPt.y - interaction.startWorld.y;
      const constrained = e.shiftKey
        ? constrainDragAxis(unconstrainedDx, unconstrainedDy)
        : { x: unconstrainedDx, y: unconstrainedDy };
      const rawDx = constrained.x;
      const rawDy = constrained.y;

      if (Math.hypot(rawDx, rawDy) > 0.5) {
        didTransformMoveRef.current = true;
      }
      const movingIds = new Set(interaction.initialPositions.keys());

      // Compute smart snap guides only when enabled in Polish preferences (Alt always bypasses)
      const others = visibleElements.filter((el) => !movingIds.has(el.id));

      let snapDx = 0;
      let snapDy = 0;
      if (polishPrefs.smartSnap && !e.altKey) {
        const tempMoved = scene.elements.map((el) => {
          const init = interaction.initialPositions.get(el.id);
          if (!init) return el;
          return { ...el, x: init.x + rawDx, y: init.y + rawDy };
        });
        const movingBounds = getSelectionBounds(tempMoved, Array.from(movingIds));
        if (movingBounds) {
          const z = Math.max(scene.appState.zoom, 0.35);
          const pad = 400 / z;
          const vMinX = -scene.appState.scrollX / z - pad;
          const vMinY = -scene.appState.scrollY / z - pad;
          const vMaxX = (viewportSize.width - scene.appState.scrollX) / z + pad;
          const vMaxY = (viewportSize.height - scene.appState.scrollY) / z + pad;
          const nearbyOthers = others.filter((el) => {
            const b = getNormalizedBounds(el);
            return b.maxX >= vMinX && b.minX <= vMaxX && b.maxY >= vMinY && b.minY <= vMaxY;
          });
          const tol = 4 / z;
          const lockX = e.shiftKey && Math.abs(rawDx) < Math.abs(rawDy);
          const lockY = e.shiftKey && Math.abs(rawDy) < Math.abs(rawDx);
          const snap = computeSmartSnapGuides(movingBounds, nearbyOthers, tol);
          snapDx = lockX ? 0 : snap.snapDx;
          snapDy = lockY ? 0 : snap.snapDy;

          // Equal-gap spacing pills & parent-frame midline snapping (fills axes not snapped by edge guides)
          let parentFrameBounds: BoundsRect | null = null;
          const sceneGraph = buildSceneGraph(scene.elements);
          const primaryMoved = tempMoved.find((el) => movingIds.has(el.id));
          if (primaryMoved) {
            const enclosingId =
              primaryMoved.frameId ??
              findEnclosingFrameId(sceneGraph, primaryMoved, movingIds);
            const frameEl = enclosingId ? sceneGraph.byId.get(enclosingId) : null;
            if (frameEl && frameEl.type === 'frame') {
              parentFrameBounds = getNormalizedBounds(frameEl);
            }
          }
          const eqSnap = computeEqualGapSnaps(movingBounds, nearbyOthers, {
            threshold: tol * 1.6,
            parentFrameBounds,
          });
          if (!lockX && snapDx === 0 && eqSnap.snappedX) {
            snapDx = eqSnap.dx;
          }
          if (!lockY && snapDy === 0 && eqSnap.snappedY) {
            snapDy = eqSnap.dy;
          }
          setEqualGapOverlay({
            indicators: eqSnap.indicators,
            midlineSnapX: eqSnap.midlineSnapX,
            midlineSnapY: eqSnap.midlineSnapY,
            midlineFrameBounds: parentFrameBounds,
          });

          for (const g of activeGuides) {
            if (g.axis === 'x' && snapDx === 0) {
              for (const edge of [movingBounds.minX, movingBounds.centerX, movingBounds.maxX]) {
                if (Math.abs(edge - g.position) <= tol) {
                  snapDx = g.position - edge;
                  break;
                }
              }
            } else if (g.axis === 'y' && snapDy === 0) {
              for (const edge of [movingBounds.minY, movingBounds.centerY, movingBounds.maxY]) {
                if (Math.abs(edge - g.position) <= tol) {
                  snapDy = g.position - edge;
                  break;
                }
              }
            }
          }
          setSnapGuides(snap.guides);
        } else {
          if (snapGuides.length > 0) setSnapGuides([]);
          if (equalGapOverlay.indicators.length > 0 || equalGapOverlay.midlineSnapX !== null || equalGapOverlay.midlineSnapY !== null) {
            setEqualGapOverlay({ indicators: [], midlineSnapX: null, midlineSnapY: null, midlineFrameBounds: null });
          }
        }
      } else {
        if (snapGuides.length > 0) setSnapGuides([]);
        if (equalGapOverlay.indicators.length > 0 || equalGapOverlay.midlineSnapX !== null || equalGapOverlay.midlineSnapY !== null) {
          setEqualGapOverlay({ indicators: [], midlineSnapX: null, midlineSnapY: null, midlineFrameBounds: null });
        }
      }

      const finalDx = rawDx + snapDx;
      const finalDy = rawDy + snapDy;

      const moved = scene.elements.map((el) => {
        const init = interaction.initialPositions.get(el.id);
        if (!init) return el;
        return { ...el, x: init.x + finalDx, y: init.y + finalDy };
      });

      // Pillar 4: Opt-In Drag-to-Swap Candidate Detection
      let foundSwapId: string | null = null;
      if (interaction.initialPositions.size === 1 && polishPrefs.swapMode !== 'off' && !e.altKey) {
        const draggedId = Array.from(interaction.initialPositions.keys())[0];
        const draggedMoved = moved.find((el) => el.id === draggedId);
        const swapCandidate = draggedMoved ? findDragSwapCandidate(draggedMoved, others) : null;
        foundSwapId = swapCandidate?.id || null;
        setDragSwapTargetId(foundSwapId);
      } else if (dragSwapTargetId) {
        setDragSwapTargetId(null);
      }

      // Opt-In Drop-to-Split Arrow Candidate Detection
      if (interaction.initialPositions.size === 1 && polishPrefs.autoSplitArrows && !foundSwapId && !e.altKey) {
        const draggedId = Array.from(interaction.initialPositions.keys())[0];
        const draggedMoved = moved.find((el) => el.id === draggedId);
        const splitCand = draggedMoved ? findArrowSplitCandidate(draggedMoved, others) : null;
        setSplitCandidateArrowId(splitCand?.arrowId || null);
      } else if (splitCandidateArrowId) {
        setSplitCandidateArrowId(null);
      }

      const withAttached = syncAttachedPills(moved, movingIds);
      const withBoundArrows = recomputeBoundArrows(withAttached, movingIds);
      applyLiveScenePatch({ elements: withBoundArrows });
      return;
    }

    if (interaction.type === 'dragging-endpoint') {
      didTransformMoveRef.current = true;
      const init = interaction.initialElement;
      const pts =
        init.points && init.points.length >= 2
          ? init.points
          : [
              { x: 0, y: 0 },
              { x: init.width, y: init.height },
            ];
      const origStart = { x: init.x + pts[0].x, y: init.y + pts[0].y };
      const origEnd = {
        x: init.x + pts[pts.length - 1].x,
        y: init.y + pts[pts.length - 1].y,
      };
      const fixedPt = interaction.endpoint === 'start' ? origEnd : origStart;
      const oppositeBindId =
        interaction.endpoint === 'start'
          ? init.endBinding?.elementId
          : init.startBinding?.elementId;

      const rawDx = worldPt.x - fixedPt.x;
      const rawDy = worldPt.y - fixedPt.y;
      const snappedDelta = e.shiftKey
        ? snapLineEndpointAngle(rawDx, rawDy)
        : { x: rawDx, y: rawDy };
      const candidatePt = {
        x: fixedPt.x + snappedDelta.x,
        y: fixedPt.y + snappedDelta.y,
      };

      const ignoreIds = new Set<string>([init.id]);
      if (oppositeBindId) ignoreIds.add(oppositeBindId);

      const magPort = !e.altKey && snapToPort
        ? findNearestMagneticPort(
            candidatePt,
            visibleElements,
            ignoreIds,
            12 / Math.max(scene.appState.zoom, 0.4)
          )
        : null;
      setHoveredPort(magPort);

      const fallbackBind =
        magPort || e.altKey
          ? null
          : findNearestBindableShape(
              candidatePt,
              visibleElements,
              Array.from(ignoreIds),
              8
            );
      setHoveredBindTargetId(magPort?.elementId || fallbackBind?.id || null);

      const finalMovingPt = magPort ? magPort.point : candidatePt;
      const nextStart = interaction.endpoint === 'start' ? finalMovingPt : origStart;
      const nextEnd = interaction.endpoint === 'end' ? finalMovingPt : origEnd;
      const newBinding = magPort
        ? { elementId: magPort.elementId, focus: 0, gap: 4, port: magPort.side }
        : fallbackBind
        ? { elementId: fallbackBind.id, focus: 0, gap: 6 }
        : null;

      let nextControlPoint = init.controlPoint ?? null;
      if (init.controlPoint) {
        const absCp = { x: init.x + init.controlPoint.x, y: init.y + init.controlPoint.y };
        nextControlPoint = { x: absCp.x - nextStart.x, y: absCp.y - nextStart.y };
      }

      const next = scene.elements.map((el) => {
        if (el.id !== init.id) return el;
        const shiftDx = init.x - nextStart.x;
        const shiftDy = init.y - nextStart.y;
        const midPoints =
          init.points && init.points.length > 2
            ? init.points.slice(1, -1).map((p) => ({ x: p.x + shiftDx, y: p.y + shiftDy }))
            : [];
        return {
          ...el,
          x: nextStart.x,
          y: nextStart.y,
          width: nextEnd.x - nextStart.x,
          height: nextEnd.y - nextStart.y,
          points: [
            { x: 0, y: 0 },
            ...midPoints,
            { x: nextEnd.x - nextStart.x, y: nextEnd.y - nextStart.y },
          ],
          controlPoint: nextControlPoint,
          startBinding: interaction.endpoint === 'start' ? newBinding : init.startBinding ?? null,
          endBinding: interaction.endpoint === 'end' ? newBinding : init.endBinding ?? null,
          version: el.version + 1,
        };
      });
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'resizing') {
      const dx = worldPt.x - interaction.startWorld.x;
      const dy = worldPt.y - interaction.startWorld.y;
      if (Math.hypot(dx, dy) > 0.5) {
        didTransformMoveRef.current = true;
      }
      const resizedIds = new Set(interaction.initialElements.keys());
      let next: ExcalidrawElement[];
      if (interaction.initialElements.size > 1) {
        const anyLocked = Array.from(interaction.initialElements.values()).some(
          (el) => el.aspectRatioLocked === true
        );
        next = applyResizeToSelectionGroup(
          scene.elements,
          interaction.initialElements,
          interaction.initialBounds,
          interaction.handle,
          dx,
          dy,
          e.shiftKey || anyLocked
        );
      } else {
        next = scene.elements.map((el) => {
          const init = interaction.initialElements.get(el.id);
          if (!init) return el;
          const baseLock =
            init.type === 'image'
              ? init.aspectRatioLocked !== false
              : Boolean(init.aspectRatioLocked);
          const lockAspect = e.shiftKey ? true : baseLock;
          return applyResizeToElement(init, interaction.handle, dx, dy, {
            lockAspectRatio: lockAspect,
            scaleFontSize: init.type === 'text' && interaction.handle.length === 2,
            measureTextHeight: (w, fs) =>
              computeWrappedTextHeight(init.text || '', w, fs, init.fontFamily),
          });
        });
      }
      applyLiveScenePatch({ elements: recomputeBoundArrows(next, resizedIds) });
      return;
    }

    if (interaction.type === 'resizing-table-col') {
      const deltaX = worldPt.x - interaction.startX;
      if (Math.abs(deltaX) > 0.5) {
        didTransformMoveRef.current = true;
      }
      const next = scene.elements.map((el) => {
        if (el.id !== interaction.elementId) return el;
        return {
          ...el,
          tableData: resizeTableColumnWidths(
            interaction.initialTableData,
            interaction.dividerIdx,
            deltaX,
            Math.abs(el.width)
          ),
          version: el.version + 1,
        };
      });
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'rotating') {
      const currentAngle = computeRotationAngle(interaction.center, worldPt, e.shiftKey);
      const deltaAngle = currentAngle - interaction.startAngle;
      if (Math.abs(deltaAngle) > 0.002) {
        didTransformMoveRef.current = true;
      }
      let readoutAngle: number | null = null;
      const next = scene.elements.map((el) => {
        const initAngle = interaction.initialAngles.get(el.id);
        if (initAngle === undefined) return el;
        const raw = initAngle + deltaAngle;
        const snapped = e.shiftKey ? Math.round(raw / (Math.PI / 12)) * (Math.PI / 12) : raw;
        if (readoutAngle === null) {
          readoutAngle = Math.round(((snapped * 180) / Math.PI + 360) % 360);
        }
        return { ...el, angle: snapped };
      });
      setRotationReadout(
        readoutAngle ?? Math.round(((currentAngle * 180) / Math.PI + 360) % 360)
      );
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'cropping-image') {
      didTransformMoveRef.current = true;
      const dx = worldPt.x - interaction.startWorld.x;
      const dy = worldPt.y - interaction.startWorld.y;
      const { initialCrop, elementBounds, handle } = interaction;
      const visW = Math.max(0.1, 1 - initialCrop.left - initialCrop.right);
      const visH = Math.max(0.1, 1 - initialCrop.top - initialCrop.bottom);
      const fullW = Math.max(20, elementBounds.width / visW);
      const fullH = Math.max(20, elementBounds.height / visH);
      let nextLeft = initialCrop.left;
      let nextRight = initialCrop.right;
      let nextTop = initialCrop.top;
      let nextBottom = initialCrop.bottom;
      if (handle.includes('w')) {
        nextLeft = Math.max(0, Math.min(0.45, Math.min(1 - nextRight - 0.1, initialCrop.left + dx / fullW)));
      }
      if (handle.includes('e')) {
        nextRight = Math.max(0, Math.min(0.45, Math.min(1 - nextLeft - 0.1, initialCrop.right - dx / fullW)));
      }
      if (handle.includes('n')) {
        nextTop = Math.max(0, Math.min(0.45, Math.min(1 - nextBottom - 0.1, initialCrop.top + dy / fullH)));
      }
      if (handle.includes('s')) {
        nextBottom = Math.max(0, Math.min(0.45, Math.min(1 - nextTop - 0.1, initialCrop.bottom - dy / fullH)));
      }
      const next = scene.elements.map((el) =>
        el.id === interaction.elementId
          ? {
              ...el,
              imageCrop: {
                left: Number(nextLeft.toFixed(3)),
                top: Number(nextTop.toFixed(3)),
                right: Number(nextRight.toFixed(3)),
                bottom: Number(nextBottom.toFixed(3)),
              },
              version: el.version + 1,
            }
          : el
      );
      applyLiveScenePatch({ elements: next });
      return;
    }

    if (interaction.type === 'dragging-alignment-token') {
      const targetScale = sceneRef.current.elements.find((el) => el.id === interaction.elementId);
      if (!targetScale) return;
      const snappedScore = Number(resolveAlignmentScoreFromX(targetScale, worldPt.x));
      if (snappedScore !== interaction.lastScore) {
        didTransformMoveRef.current = true;
        const nextMap = { ...(targetScale.alignmentUserVotes || {}) };
        nextMap[interaction.voterKey] = snappedScore;
        const nextCounts: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
        Object.values(nextMap).forEach((val) => {
          const k = String(val);
          if (nextCounts[k] !== undefined) nextCounts[k] += 1;
        });
        applyLiveScenePatch({
          elements: sceneRef.current.elements.map((el) =>
            el.id === targetScale.id
              ? { ...el, alignmentUserVotes: nextMap, alignmentVotes: nextCounts, version: el.version + 1 }
              : el
          ),
        });
        setInteraction({
          ...interaction,
          lastScore: snappedScore,
          hasDragged: true,
        });
      }
      return;
    }

    if (interaction.type === 'drawing' && draftElement) {
      if (draftElement.type === 'freedraw') {
        const relPt = { x: worldPt.x - draftElement.x, y: worldPt.y - draftElement.y };
        const prevPts = draftElement.points || [];
        const prevLast = prevPts[prevPts.length - 1];
        const dist = prevLast ? Math.hypot(relPt.x - prevLast.x, relPt.y - prevLast.y) : 10;
        if (dist < 1.2) return;
        const pts = [...prevPts, relPt];
        const dynamicPressure =
          e.pressure > 0 && e.pressure !== 0.5
            ? e.pressure
            : Math.max(0.28, Math.min(0.95, 0.85 - dist * 0.015));
        const pressures = [...(draftElement.pointPressures || prevPts.map(() => 0.55)), dynamicPressure];
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const updatedDraft: ExcalidrawElement = {
          ...draftElement,
          points: pts,
          pointPressures: pressures,
          width: Math.max(10, Math.max(...xs) - Math.min(...xs)),
          height: Math.max(10, Math.max(...ys) - Math.min(...ys)),
        };
        setDraftElement(updatedDraft);
        draftElementRef.current = updatedDraft;
        if (freedrawDwellTimerRef.current) {
          window.clearTimeout(freedrawDwellTimerRef.current);
          freedrawDwellTimerRef.current = null;
        }
        if (!updatedDraft.isHighlighter && updatedDraft.brushStyle !== 'washi' && pts.length >= 6) {
          freedrawDwellTimerRef.current = window.setTimeout(() => {
            const latest = draftElementRef.current;
            if (!latest || latest.type !== 'freedraw') return;
            const match = recognizeHandDrawnShapeEnhanced(latest);
            if (match && match.confidence >= 0.72) {
              freedrawDwellSnappedRef.current = true;
              const snappedEl = { ...match.element, id: latest.id };
              draftElementRef.current = snappedEl;
              setDraftElement(snappedEl);
              triggerToast(`Snapped stroke → ${match.label}`);
            }
          }, 600);
        }
      } else if (draftElement.type === 'arrow' || draftElement.type === 'line') {
        const rawDx = worldPt.x - interaction.startWorld.x;
        const rawDy = worldPt.y - interaction.startWorld.y;
        const snapped = e.shiftKey ? snapLineEndpointAngle(rawDx, rawDy) : { x: rawDx, y: rawDy };
        const candidateEnd = {
          x: interaction.startWorld.x + snapped.x,
          y: interaction.startWorld.y + snapped.y,
        };
        const snapRadius = 28 / Math.max(scene.appState.zoom, 0.35);
        const startId = draftElement.startBinding?.elementId;
        const magPort = !e.altKey && snapToPort
          ? findNearestMagneticPort(
              candidateEnd,
              visibleElements,
              new Set(startId ? [startId] : []),
              snapRadius,
              interaction.startWorld
            )
          : null;
        setHoveredPort(magPort);

        const dx = magPort ? magPort.point.x - interaction.startWorld.x : snapped.x;
        const dy = magPort ? magPort.point.y - interaction.startWorld.y : snapped.y;

        const endBind =
          magPort || e.altKey
            ? null
            : findNearestBindableShape(
                { x: interaction.startWorld.x + dx, y: interaction.startWorld.y + dy },
                visibleElements,
                [startId || ''],
                snapRadius
              );
        setHoveredBindTargetId(magPort?.elementId || endBind?.id || null);

        let previewPoints: Point[] = [
          { x: 0, y: 0 },
          { x: dx, y: dy },
        ];

        if (draftElement.arrowRouting === 'elbow') {
          const tempEl: ExcalidrawElement = {
            ...draftElement,
            width: dx,
            height: dy,
            points: previewPoints,
            endBinding: magPort
              ? { elementId: magPort.elementId, focus: 0, gap: 4, port: magPort.side }
              : endBind
              ? { elementId: endBind.id, focus: 0, gap: 6 }
              : null,
          };
          const geom = computeConnectorGeometry(tempEl, visibleElements);
          previewPoints = geom.elbowPoints.map((p) => ({
            x: p.x - interaction.startWorld.x,
            y: p.y - interaction.startWorld.y,
          }));
        }

        setDraftElement({
          ...draftElement,
          width: dx,
          height: dy,
          points: previewPoints,
          endBinding: magPort
            ? { elementId: magPort.elementId, focus: 0, gap: 4, port: magPort.side }
            : endBind
            ? { elementId: endBind.id, focus: 0, gap: 6 }
            : null,
        });
      } else {
        let w = worldPt.x - interaction.startWorld.x;
        let h = worldPt.y - interaction.startWorld.y;
        if (draftElement.type === 'sticky') {
          if (Math.hypot(w, h) < 20) {
            setDraftElement({ ...draftElement, width: 180, height: 168 });
          } else {
            const clampedW = Math.max(180, Math.abs(w));
            const clampedH = Math.min(Math.max(168, Math.abs(h)), clampedW * 1.45);
            setDraftElement({
              ...draftElement,
              width: Math.sign(w || 1) * clampedW,
              height: Math.sign(h || 1) * clampedH,
            });
          }
          return;
        }
        if (e.shiftKey) {
          const side = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * side;
          h = Math.sign(h || 1) * side;
        }
        setDraftElement({ ...draftElement, width: w, height: h });
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (freedrawDwellTimerRef.current) {
      window.clearTimeout(freedrawDwellTimerRef.current);
      freedrawDwellTimerRef.current = null;
    }
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }

    // Inertial Panning Glide on Hand / Space-pan release
    if (interaction.type === 'panning') {
      const vel = panVelocityRef.current;
      const age = performance.now() - vel.lastT;
      if (age < 80 && Math.hypot(vel.vx, vel.vy) > 1.8) {
        let vx = Math.max(-42, Math.min(42, vel.vx));
        let vy = Math.max(-42, Math.min(42, vel.vy));
        const glide = () => {
          const stepped = stepInertialVelocity(vx, vy, 0.91);
          vx = stepped.vx;
          vy = stepped.vy;
          const curr = sceneRef.current.appState;
          applyLiveScenePatch({
            appState: {
              ...curr,
              scrollX: curr.scrollX + vx,
              scrollY: curr.scrollY + vy,
            },
          });
          if (!stepped.done) {
            inertiaRafRef.current = window.requestAnimationFrame(glide);
          } else {
            inertiaRafRef.current = null;
            flushLiveSceneToParent();
          }
        };
        inertiaRafRef.current = window.requestAnimationFrame(glide);
      } else {
        flushLiveSceneToParent();
      }
    }

    if (interaction.type === 'drawing' && draftElement) {
      if (draftElement.type === 'text') {
        const b = getNormalizedBounds(draftElement);
        const isBoxDrag = b.width >= 10 || b.height >= 10;
        const baseFont = draftElement.fontSize || 20;
        const singleLineH = Math.ceil(baseFont * 1.38 + 14);
        const preEls = sceneRef.current.elements;
        const finalizedText = isBoxDrag
          ? {
              ...draftElement,
              x: b.minX,
              y: b.minY,
              width: Math.max(96, b.width),
              height: Math.max(singleLineH, b.height),
              textAutoWidth: false,
            }
          : {
              ...draftElement,
              x: interaction.startWorld.x,
              y: interaction.startWorld.y - singleLineH / 2,
              width: 64,
              height: singleLineH,
              textAutoWidth: true,
            };
        applyLiveScenePatch({ elements: [...preEls, finalizedText] });
        setSelectedIds([finalizedText.id]);
        startInlineTextEditing(finalizedText.id, '', 'main', {
          isNewEmptyText: true,
          snapshotElements: preEls,
        });
        setDraftElement(null);
        if (!toolLocked) setTool('selection');
        setInteraction({ type: 'idle' });
        return;
      }

      let finalized = { ...draftElement };
      if (
        (finalized.type === 'arrow' || finalized.type === 'line') &&
        workspaceMode === 'sketch' &&
        (finalized.points?.length ?? 0) <= 2 &&
        Math.hypot(finalized.width, finalized.height) < 6 / Math.max(scene.appState.zoom, 0.4)
      ) {
        setDraftElement({
          ...finalized,
          points: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
        });
        setInteraction({
          type: 'drawing-multipoint',
          elementId: finalized.id,
          confirmedCount: 1,
        });
        return;
      }

      if (
        finalized.type !== 'freedraw' &&
        finalized.type !== 'arrow' &&
        finalized.type !== 'line' &&
        !freedrawDwellSnappedRef.current
      ) {
        const b = getNormalizedBounds(finalized);
        if (finalized.type === 'sticky') {
          const safeW = Math.max(180, b.width);
          const safeH = Math.min(Math.max(168, b.height), safeW * 1.45);
          finalized = {
            ...finalized,
            x: b.minX,
            y: b.minY,
            width: safeW,
            height: safeH,
          };
        } else {
          finalized = {
            ...finalized,
            x: b.minX,
            y: b.minY,
            width: Math.max(80, b.width),
            height: Math.max(54, b.height),
          };
        }
      }
      const wasDwellSnapped = freedrawDwellSnappedRef.current;
      freedrawDwellSnappedRef.current = false;

      // Freehand Pen single-step undo batching + Smart Shape Recognition
      if (finalized.type === 'freedraw') {
        const strokePts = finalized.points || [];
        const first = strokePts[0];
        const last = strokePts[strokePts.length - 1];
        const span = first && last ? Math.hypot(last.x - first.x, last.y - first.y) : 0;
        if (strokePts.length <= 2 && span < 2.5) {
          // Ignore accidental empty click without adding an undo step
          setDraftElement(null);
          setInteraction({ type: 'idle' });
          return;
        }
        if (!finalized.isHighlighter) {
          if (finalized.points && inkSmoothing > 0) {
            const stabilized = stabilizeStrokePoints(
              finalized.points,
              finalized.pointPressures,
              inkSmoothing
            );
            finalized = {
              ...finalized,
              points: stabilized.points,
              pointPressures: stabilized.pressures,
            };
          }
          if (finalized.points && isPolygonClosure(finalized.points, 16)) {
            const closedPts = closePolygonPoints(finalized.points);
            finalized = {
              ...finalized,
              points: closedPts,
              backgroundColor:
                finalized.backgroundColor && finalized.backgroundColor !== 'transparent'
                  ? finalized.backgroundColor
                  : 'rgba(99, 102, 241, 0.14)',
              fillStyle: 'solid',
            };
            triggerToast('Auto-closed polygon');
          }
          const recognized = recognizeHandDrawnShapeEnhanced(finalized);
          if (recognized && smartShapeAssist) {
            commitElements([...scene.elements, recognized.element], true, `Smart ${recognized.label}`);
            setSelectedIds([recognized.element.id]);
            setRecognizedShape(null);
            triggerToast(`Auto-cleaned stroke → ${recognized.label}`);
          } else {
            commitElements([...scene.elements, finalized], true, 'Draw Freehand Stroke');
            if (workspaceMode === 'sketch') {
              setSelectedIds([]);
              setRecognizedShape(recognized ? { sourceId: finalized.id, result: recognized } : null);
            } else {
              setSelectedIds([finalized.id]);
              setRecognizedShape(recognized ? { sourceId: finalized.id, result: recognized } : null);
            }
          }
        } else {
          commitElements([...scene.elements, finalized], true, 'Highlight Stroke');
          if (workspaceMode === 'sketch') {
            setSelectedIds([]);
          } else {
            setSelectedIds([finalized.id]);
          }
          setRecognizedShape(null);
        }
      } else {
        if (finalized.type === 'arrow' || finalized.type === 'line') {
          finalized = reconcileNewArrowBinding(finalized, scene.elements);
        }
        commitElements([...scene.elements, finalized], true, `Add ${finalized.type}`);
        canvasAudio.play('pop');
        setSelectedIds(wasDwellSnapped && workspaceMode === 'sketch' ? [] : [finalized.id]);
        setRecognizedShape(null);
        if (finalized.type === 'sticky') {
          window.requestAnimationFrame(() => {
            startInlineTextEditing(finalized.id, '', 'main');
          });
        }
      }

      setDraftElement(null);
      setHoveredBindTargetId(null);
      setHoveredPort(null);
      if (!toolLocked && finalized.type !== 'freedraw' && !wasDwellSnapped) {
        setTool('selection');
      }
    } else if (interaction.type === 'erasing-stroke') {
      const toErase = new Set(pendingEraseIdsRef.current);
      if (toErase.size > 0) {
        const radius = 14 / Math.max(scene.appState.zoom, 0.3);
        const pts = eraserPointsRef.current;
        const nextEls: ExcalidrawElement[] = [];
        for (const el of sceneRef.current.elements) {
          if (el.isDeleted || el.locked || !toErase.has(el.id)) {
            nextEls.push(el);
            continue;
          }
          if (eraserMode === 'stroke' && el.type === 'freedraw' && pts.length > 0) {
            let activeSegments: ExcalidrawElement[] = [el];
            for (const pt of pts) {
              const stepOut: ExcalidrawElement[] = [];
              for (const seg of activeSegments) {
                stepOut.push(...sliceFreedrawElementByEraser(seg, pt, radius).replacements);
              }
              activeSegments = stepOut;
            }
            nextEls.push(...activeSegments);
          }
        }
        commitElements(nextEls, true, 'Erase');
      }
      pendingEraseIdsRef.current.clear();
      setPendingEraseIds([]);
      eraserPointsRef.current = [];
      setEraserTrail([]);
      preTransformElementsRef.current = null;
      didTransformMoveRef.current = false;
    } else if (interaction.type === 'dragging-alignment-token') {
      const preSnapshot = preTransformElementsRef.current;
      const targetScale = sceneRef.current.elements.find((el) => el.id === interaction.elementId);
      if (targetScale && preSnapshot) {
        const shouldClear =
          !interaction.hasDragged &&
          interaction.initialScore !== undefined &&
          interaction.initialScore === interaction.lastScore;
        let committedElements = sceneRef.current.elements;
        if (shouldClear) {
          const clearedMap = { ...(targetScale.alignmentUserVotes || {}) };
          delete clearedMap[interaction.voterKey];
          const nextCounts: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
          Object.values(clearedMap).forEach((val) => {
            const k = String(val);
            if (nextCounts[k] !== undefined) nextCounts[k] += 1;
          });
          committedElements = sceneRef.current.elements.map((el) =>
            el.id === targetScale.id
              ? { ...el, alignmentUserVotes: clearedMap, alignmentVotes: nextCounts, version: el.version + 1 }
              : el
          );
        }
        setLiveSceneOverride(null);
        recordUndoSnapshot(preSnapshot, 'Alignment Vote');
        onUpdateScene({ ...sceneRef.current, elements: committedElements, updatedAt: 'Just now' });
        collabRef.current?.sendElements(committedElements);
        triggerToast(shouldClear ? 'Cleared alignment vote' : `Aligned on ${interaction.lastScore}/5`);
      }
      preTransformElementsRef.current = null;
      didTransformMoveRef.current = false;
    } else if (
      interaction.type === 'dragging' ||
      interaction.type === 'resizing' ||
      interaction.type === 'resizing-table-col' ||
      interaction.type === 'cropping-image' ||
      interaction.type === 'dragging-endpoint' ||
      interaction.type === 'rotating' ||
      interaction.type === 'bending' ||
      interaction.type === 'dragging-label' ||
      interaction.type === 'dragging-callout-pin' ||
      interaction.type === 'dragging-bezier-node'
    ) {
      if (didTransformMoveRef.current && preTransformElementsRef.current) {
        const preSnapshot = preTransformElementsRef.current;
        let finalElements = sceneRef.current.elements;
        let actionLabel =
          interaction.type === 'bending'
            ? 'Bend Connector'
            : interaction.type === 'dragging-endpoint'
            ? 'Adjust Connector'
            : interaction.type === 'dragging-label'
            ? 'Move Label'
            : interaction.type === 'dragging-callout-pin'
            ? 'Move Callout Pin'
            : interaction.type === 'dragging-bezier-node'
            ? 'Edit Bezier Node'
            : interaction.type === 'resizing-table-col'
            ? 'Resize Table Column'
            : interaction.type === 'cropping-image'
            ? 'Crop Image'
            : interaction.type === 'resizing'
            ? 'Resize'
            : interaction.type === 'rotating'
            ? 'Rotate'
            : 'Move Selection';

        // Pillar 4: Commit Drag-to-Swap cleanly with all bound arrows attached
        if (
          interaction.type === 'dragging' &&
          dragSwapTargetId &&
          interaction.initialPositions.size === 1 &&
          polishPrefs.swapMode !== 'off'
        ) {
          const entry = Array.from(interaction.initialPositions.entries())[0];
          if (entry) {
            finalElements = commitDragSwap(
              sceneRef.current.elements,
              entry[0],
              dragSwapTargetId,
              { x: entry[1].x, y: entry[1].y }
            );
            actionLabel = 'Swap Positions';
            triggerToast('Swapped positions');
          }
        } else if (
          interaction.type === 'dragging' &&
          polishPrefs.autoSplitArrows &&
          splitCandidateArrowId &&
          interaction.initialPositions.size === 1
        ) {
          const entry = Array.from(interaction.initialPositions.entries())[0];
          if (entry) {
            finalElements = spliceElementIntoArrow(
              sceneRef.current.elements,
              entry[0],
              splitCandidateArrowId
            );
            actionLabel = 'Splice Connector';
            triggerToast('Spliced card inline into arrow');
          }
        } else if (interaction.type === 'dragging' && polishPrefs.autoTidyLive) {
          // Real-Time Auto-Tidy when enabled and a connected node was moved
          const movedIds = new Set(interaction.initialPositions.keys());
          const touchesGraph = sceneRef.current.elements.some(
            (el) =>
              !el.isDeleted &&
              (el.type === 'arrow' || el.type === 'line') &&
              ((el.startBinding && movedIds.has(el.startBinding.elementId)) ||
                (el.endBinding && movedIds.has(el.endBinding.elementId)))
          );
          if (touchesGraph) {
            finalElements = untangleConnectedGraph(sceneRef.current.elements, null, {
              direction: polishPrefs.untangleDirection,
              density: polishPrefs.untangleDensity,
              connectorStyle: polishPrefs.untangleConnectorStyle,
            });
            actionLabel = 'Auto-Tidy Layout';
          }
        }

        if (interaction.type === 'dragging') {
          const movedIds = new Set(interaction.initialPositions.keys());
          finalElements = syncAttachedPills(finalElements, movedIds);
          if (movedIds.size === 1) {
            const draggedId = Array.from(movedIds)[0];
            const draggedEl = finalElements.find((el) => el.id === draggedId);
            if (draggedEl && draggedEl.shapeVariant === 'sla-pill') {
              const hostMatch = findHostForAttachedPill(draggedEl, finalElements);
              finalElements = finalElements.map((el) => {
                if (el.id !== draggedEl.id) return el;
                return hostMatch
                  ? {
                      ...el,
                      attachedToId: hostMatch.hostId,
                      attachOffset: hostMatch.attachOffset,
                      version: el.version + 1,
                    }
                  : {
                      ...el,
                      attachedToId: undefined,
                      attachOffset: undefined,
                      version: el.version + 1,
                    };
              });
              if (hostMatch) {
                triggerToast('SLA Pill snapped to host node');
              }
            }
          }
          if (workspaceMode === 'workshop') {
            const snapRes = snapDraggedCardsToKanbanColumns(finalElements, movedIds);
            if (snapRes.snapped) {
              finalElements = snapRes.elements;
              if (snapRes.wipExceeded) {
                triggerToast(
                  `WIP limit exceeded in ${snapRes.wipExceeded.title} (${snapRes.wipExceeded.count}/${snapRes.wipExceeded.limit})`
                );
              } else if (snapRes.targetColumnTitle) {
                triggerToast(`Snapped to ${snapRes.targetColumnTitle}`);
              }
            } else if (movedIds.size === 1) {
              const movedId = Array.from(movedIds)[0];
              const movedSticky = finalElements.find(
                (el) =>
                  el.id === movedId &&
                  (isStickyElement(el) ||
                    (el.type === 'rectangle' && el.shapeVariant !== 'matrix-2x2'))
              );
              if (movedSticky) {
                const matrixQuads = finalElements.filter(
                  (el) => !el.isDeleted && el.shapeVariant === 'matrix-2x2'
                );
                let hitQuad = matrixQuads.find((cell) =>
                  isElementInBoxCenterOrOverlap(movedSticky, cell, 0.5)
                );
                if (!hitQuad) {
                  // Fallback to any quadrant with highest overlap >= 50%
                  const stickyBounds = getNormalizedBounds(movedSticky);
                  const sArea = Math.max(1, stickyBounds.width * stickyBounds.height);
                  let bestRatio = 0;
                  for (const cell of matrixQuads) {
                    const cb = getNormalizedBounds(cell);
                    const ix = Math.max(0, Math.min(stickyBounds.maxX, cb.maxX) - Math.max(stickyBounds.minX, cb.minX));
                    const iy = Math.max(0, Math.min(stickyBounds.maxY, cb.maxY) - Math.max(stickyBounds.minY, cb.minY));
                    const ratio = (ix * iy) / sArea;
                    if (ratio >= 0.5 && ratio > bestRatio) {
                      bestRatio = ratio;
                      hitQuad = cell;
                    }
                  }
                }
                if (hitQuad) {
                  let minMx = Infinity,
                    minMy = Infinity,
                    maxMx = -Infinity,
                    maxMy = -Infinity;
                  matrixQuads.forEach((q) => {
                    minMx = Math.min(minMx, q.x);
                    minMy = Math.min(minMy, q.y);
                    maxMx = Math.max(maxMx, q.x + q.width);
                    maxMy = Math.max(maxMy, q.y + q.height);
                  });
                  const matrixBox = {
                    x: minMx,
                    y: minMy,
                    width: Math.max(hitQuad.width, maxMx - minMx),
                    height: Math.max(hitQuad.height, maxMy - minMy),
                    type: 'impact-effort' as const,
                  };
                  const classified = classifyStickyIn2x2Quadrant(movedSticky, matrixBox);
                  const existingInQuad = finalElements.filter(
                    (el) =>
                      el.id !== movedSticky.id &&
                      !el.isDeleted &&
                      (isStickyElement(el) ||
                        (el.type === 'rectangle' && el.shapeVariant !== 'matrix-2x2')) &&
                      isElementInBoxCenterOrOverlap(el, hitQuad!, 0.5)
                  ).length;
                  const staggerOffsetX = ((existingInQuad % 2) - 0.5) * 26;
                  const staggerOffsetY = (Math.floor(existingInQuad / 2) % 2) * 22;
                  const maxSnappedX = Math.max(
                    hitQuad.x + 12,
                    hitQuad.x + hitQuad.width - Math.abs(movedSticky.width) - 12
                  );
                  const maxSnappedY = Math.max(
                    hitQuad.y + 46,
                    hitQuad.y + hitQuad.height - Math.abs(movedSticky.height) - 12
                  );
                  const snappedX = Math.max(
                    hitQuad.x + 12,
                    Math.min(maxSnappedX, Math.round(classified.snapX + staggerOffsetX))
                  );
                  const snappedY = Math.max(
                    hitQuad.y + 46,
                    Math.min(maxSnappedY, Math.round(classified.snapY + staggerOffsetY))
                  );
                  finalElements = finalElements.map((el) =>
                    el.id === movedSticky.id
                      ? { ...el, x: snappedX, y: snappedY, version: el.version + 1 }
                      : el
                  );
                  triggerToast(`Snapped to ${classified.quadrantLabel}`);
                  canvasAudio.play('snap');
                }
              }
            }
          }
          // Cycle-safe frame container drag-reparenting via SceneGraph
          if (movedIds.size > 0) {
            const sgAfterMove = buildSceneGraph(finalElements);
            const reparentableIds = Array.from(movedIds).filter((id) => {
              const el = sgAfterMove.byId.get(id);
              return el && el.type !== 'arrow' && el.type !== 'line';
            });
            if (reparentableIds.length > 0) {
              let attachedCount = 0;
              let detachedCount = 0;
              let updated = finalElements;
              const movedSet = new Set(reparentableIds);
              for (const id of reparentableIds) {
                const el = sgAfterMove.byId.get(id);
                if (!el) continue;
                const enclosingFrameId = findEnclosingFrameId(sgAfterMove, el, movedSet);
                const prevFrameId = el.frameId ?? null;
                if (enclosingFrameId !== prevFrameId) {
                  updated = reparentElements(updated, [id], enclosingFrameId);
                  if (enclosingFrameId) attachedCount += 1;
                  else detachedCount += 1;
                }
              }
              if (updated !== finalElements) {
                finalElements = updated;
                if (attachedCount > 0 && detachedCount === 0) {
                  triggerToast(`Added ${attachedCount} item${attachedCount > 1 ? 's' : ''} to frame`);
                }
              }
            }
          }
        }

        if (interaction.type === 'dragging') {
          canvasAudio.play('thud');
        }

        recordUndoSnapshot(preSnapshot, actionLabel);
        setHistoryCheckpoints((prev) => {
          const sliced = prev.slice(0, activeHistoryIndex + 1);
          const next = [...sliced.slice(-29), createHistoryCheckpoint(actionLabel, finalElements)];
          setActiveHistoryIndex(next.length - 1);
          return next;
        });
        const nextDslOverrides =
          workspaceMode === 'pro' &&
          (interaction.type === 'dragging' || interaction.type === 'resizing') &&
          finalElements.some((el) => Boolean(el.dslKey))
            ? extractManualOverridesFromElements(
                archDslCode,
                finalElements,
                sceneRef.current.architectDslOverrides || {}
              )
            : sceneRef.current.architectDslOverrides;
        onUpdateScene({
          ...sceneRef.current,
          elements: finalElements,
          architectDslOverrides: nextDslOverrides,
          updatedAt: 'Just now',
        });
        if (!isRemoteSyncRef.current) {
          collabRef.current?.sendElements(finalElements);
        }
      }
      preTransformElementsRef.current = null;
      didTransformMoveRef.current = false;
    }

    dragActivatedRef.current = false;
    setDragSwapTargetId(null);
    setSplitCandidateArrowId(null);
    setSnapGuides([]);
    setEqualGapOverlay({ indicators: [], midlineSnapX: null, midlineSnapY: null, midlineFrameBounds: null });
    setRotationReadout(null);
    setHoveredBindTargetId(null);
    setHoveredPort(null);
    setInteraction({ type: 'idle' });
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (
      scene.appState.viewModeEnabled ||
      performance.now() - justFinishedMultipointAtRef.current < 320 ||
      (workspaceMode === 'workshop' && (votingSession.active || Boolean(armedStamp)))
    ) {
      return;
    }
    e.preventDefault();
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const dblTol = 10 / scene.appState.zoom;
    const isBackdropDbl = (cand: ExcalidrawElement) =>
      cand.type === 'frame' ||
      cand.shapeVariant === 'vpc-boundary' ||
      cand.shapeVariant === 'swimlane' ||
      cand.shapeVariant === 'matrix-2x2';
    const dblCandidates = spatialIndex.queryPointTopDown(worldPt, dblTol);
    let hit =
      dblCandidates.find((el) => !isBackdropDbl(el) && hitTestElement(el, worldPt, dblTol, visibleElements)) ||
      dblCandidates.find((el) => isBackdropDbl(el) && hitTestElement(el, worldPt, dblTol, visibleElements));
    if (!hit) {
      const rev = [...visibleElements].reverse();
      hit =
        rev.find((el) => !isBackdropDbl(el) && hitTestElement(el, worldPt, dblTol, visibleElements)) ||
        rev.find((el) => isBackdropDbl(el) && hitTestElement(el, worldPt, dblTol, visibleElements));
    }

    if (hit && hit.type === 'image' && !hit.locked) {
      setTool('selection');
      setSelectedIds([hit.id]);
      setCroppingImageId(hit.id);
      triggerToast('Image Crop Mode — drag handles or Esc when finished');
      return;
    }

    if (hit && hit.shapeVariant === 'erd-table' && !hit.locked) {
      setSelectedIds([hit.id]);
      setEditingErdTableId(hit.id);
      return;
    }

    if (workspaceMode === 'pro' && architectView === 'maps' && hit && !hit.locked) {
      if (hit.linkTarget?.kind === 'page') {
        setArchDrillTrail((prev) => {
          const base = prev.length > 0 ? prev : [activePageId];
          return base[base.length - 1] === hit.linkTarget!.targetId ? base : [...base, hit.linkTarget!.targetId];
        });
        setArchInspectedRecordId(null);
        handleSelectPage(hit.linkTarget.targetId);
        triggerToast(`Drilled into "${hit.linkTarget.label}"`);
        return;
      }
      const hb = getNormalizedBounds(hit);
      const isVpcBodyDbl = hit.shapeVariant === 'vpc-boundary' && worldPt.y > hb.minY + 34;
      const isC4ContainerDbl =
        hit.shapeVariant === 'c4-container' ||
        hit.iconKey === 'cloud' ||
        /^(system|container|vpc)$/i.test(hit.roleLayer || '') ||
        ((scene.c4Level || 'L2') === 'L1' && Boolean(hit.iconKey || hit.roleLayer));
      if (isVpcBodyDbl || isC4ContainerDbl) {
        const currLvl: 'L1' | 'L2' | 'L3' = scene.c4Level || 'L2';
        const nextLvl: 'L1' | 'L2' | 'L3' = currLvl === 'L1' ? 'L2' : 'L3';
        const nodeTitle = (hit.text || hit.name || 'Container').split('\n')[0].trim();
        setArchC4DrillStack((prev) => [...prev, { id: hit.id, name: nodeTitle, prevLevel: currLvl }]);
        onUpdateScene({
          ...sceneRef.current,
          c4Level: nextLvl,
          updatedAt: 'Just now',
        });
        setSelectedIds([hit.id]);
        focusElementInViewport(hit);
        triggerToast(`Drilled down to C4 ${nextLvl}: ${nodeTitle} (Esc to step up)`);
        return;
      }
    }

    if (hit && hit.type === 'table' && !hit.locked && hit.tableData) {
      const visibleRowIndices = getVisibleTableRowIndices(hit.tableData);
      const hasSummary = Boolean(hit.tableData.showSummary);
      const renderedRowsCount = Math.max(1, visibleRowIndices.length + (hasSummary ? 1 : 0));
      const b = getNormalizedBounds(hit);
      const renderedRowH = b.height / renderedRowsCount;
      const clickedVisualRow = Math.min(
        renderedRowsCount - 1,
        Math.max(0, Math.floor((worldPt.y - b.minY) / renderedRowH))
      );
      if (hasSummary && clickedVisualRow === renderedRowsCount - 1) {
        setSelectedIds([hit.id]);
        triggerToast('Summary row updates automatically');
        return;
      }
      const mappedRowIdx = visibleRowIndices[clickedVisualRow];
      const cell = hitTestTableCell(hit, worldPt);
      if (cell && mappedRowIdx !== undefined) {
        setSelectedIds([hit.id]);
        setEditingTableCell({
          elementId: hit.id,
          row: mappedRowIdx,
          col: cell.col,
          rect: {
            x: cell.rect.x,
            y: b.minY + clickedVisualRow * renderedRowH,
            width: cell.rect.width,
            height: renderedRowH,
          },
          value: hit.tableData.rows[mappedRowIdx]?.[cell.col] ?? '',
        });
        return;
      }
    }

    if (hit && hit.type === 'frame' && !hit.locked) {
      const fb = getNormalizedBounds(hit);
      const headerBand = hit.frameStyle === 'section' || workspaceMode === 'workshop' ? 48 : 36;
      const isFrameHeader =
        worldPt.y <= fb.minY + headerBand / Math.max(scene.appState.zoom, 0.4) ||
        Math.abs(worldPt.y - fb.minY) < 26;
      if (isFrameHeader) {
        setSelectedIds([hit.id]);
        startInlineTextEditing(hit.id, hit.frameName || '', 'main');
        return;
      }
      const preEls = sceneRef.current.elements;
      const textEl = createExcalidrawElement({
        type: 'text',
        x: worldPt.x,
        y: worldPt.y - 16,
        width: 64,
        height: Math.ceil((fontSize || 20) * 1.38 + 14),
        text: '',
        textAutoWidth: true,
        fontWeight: 'normal',
        verticalAlign: 'top',
        strokeColor,
        backgroundColor: 'transparent',
        fontFamily,
        fontSize,
        textAlign: 'left',
      });
      applyLiveScenePatch({ elements: [...preEls, textEl] });
      setSelectedIds([textEl.id]);
      startInlineTextEditing(textEl.id, '', 'main', {
        isNewEmptyText: true,
        snapshotElements: preEls,
      });
      return;
    }

    if (hit && hit.type !== 'freedraw' && hit.type !== 'image' && hit.type !== 'table' && !hit.locked) {
      setSelectedIds([hit.id]);
      const b = getNormalizedBounds(hit);
      const isC4Card =
        Boolean(hit.iconKey || hit.subtitle) && hit.type === 'rectangle' && b.width >= 110;
      if (isC4Card) {
        const isCylinder = hit.shapeVariant === 'cylinder';
        const contentTop = isCylinder ? b.minY + Math.min(20, b.height * 0.24) : b.minY;
        const contentCenterY = contentTop + (b.maxY - contentTop) / 2;
        const hasDesc = Boolean(hit.description);
        const subY = hasDesc ? contentCenterY + 2 : contentCenterY + 10;
        const descY = contentCenterY + 19;
        if (hasDesc && worldPt.y >= descY - 9) {
          startInlineTextEditing(hit.id, hit.description || '', 'description');
          return;
        }
        if (hit.subtitle && worldPt.y >= subY - 8) {
          startInlineTextEditing(hit.id, hit.subtitle || '', 'subtitle');
          return;
        }
      }
      startInlineTextEditing(hit.id, hit.text || '', 'main', { clickWorldPt: worldPt });
    } else if (!hit) {
      const preEls = sceneRef.current.elements;
      const textEl = createExcalidrawElement({
        type: 'text',
        x: worldPt.x,
        y: worldPt.y - 16,
        width: 64,
        height: Math.ceil((fontSize || 20) * 1.38 + 14),
        text: '',
        textAutoWidth: true,
        fontWeight: 'normal',
        verticalAlign: 'top',
        strokeColor,
        backgroundColor: 'transparent',
        fontFamily,
        fontSize,
        textAlign: 'left',
      });
      applyLiveScenePatch({ elements: [...preEls, textEl] });
      setSelectedIds([textEl.id]);
      startInlineTextEditing(textEl.id, '', 'main', {
        isNewEmptyText: true,
        snapshotElements: preEls,
      });
    }
  };

  const commitInlineText = () => {
    if (!editingElementId || committingTextRef.current) return;
    committingTextRef.current = true;
    const currentId = editingElementId;
    const currentSlot = editingTextSlot;
    const preSnap = preEditSnapshotRef.current;
    const target = sceneRef.current.elements.find((e) => e.id === currentId);

    if (target) {
      const trimmed = editingText.trim();
      if (target.type === 'text' && currentSlot === 'main' && !trimmed) {
        // Auto-prune empty standalone Text without polluting undo stack
        const baseWithout = (preSnap?.isNewEmptyText ? preSnap.elements : sceneRef.current.elements).filter(
          (e) => e.id !== currentId
        );
        applyLiveScenePatch({ elements: baseWithout });
        flushLiveSceneToParent();
        setSelectedIds((prev) => prev.filter((id) => id !== currentId));
      } else {
        const nextRaw = sceneRef.current.elements.map((el) => {
          if (el.id !== currentId) return el;
          if (el.type === 'frame') {
            return { ...el, frameName: trimmed || 'Slide Frame', version: el.version + 1 };
          }
          if (currentSlot === 'subtitle') {
            return { ...el, subtitle: editingText.trim(), version: el.version + 1 };
          }
          if (currentSlot === 'description') {
            return { ...el, description: editingText.trim(), version: el.version + 1 };
          }
          const canAutoGrow =
            el.type === 'rectangle' ||
            el.type === 'sticky' ||
            el.type === 'ellipse' ||
            el.type === 'diamond' ||
            el.type === 'text';
          const sized = canAutoGrow
            ? computeRichTextContentSize(
                editingText,
                { ...el, text: editingText },
                measureRichRunWithCanvas({ ...el, text: editingText })
              )
            : { width: el.width, height: el.height };
          return {
            ...el,
            text: editingText,
            width: el.type === 'text' && el.textAutoWidth ? sized.width : el.width,
            height:
              el.type === 'text'
                ? sized.height
                : canAutoGrow
                ? Math.max(Math.abs(el.height), sized.height)
                : el.height,
            version: el.version + 1,
          };
        });
        const next = recomputeBoundArrows(nextRaw, new Set([currentId]));
        const preEl = preSnap?.elements.find((e) => e.id === currentId);
        const postEl = next.find((e) => e.id === currentId);
        const didChange =
          Boolean(preSnap?.isNewEmptyText) ||
          !preEl ||
          !postEl ||
          preEl.text !== postEl.text ||
          preEl.subtitle !== postEl.subtitle ||
          preEl.description !== postEl.description ||
          preEl.frameName !== postEl.frameName ||
          preEl.fontFamily !== postEl.fontFamily ||
          preEl.fontSize !== postEl.fontSize ||
          preEl.fontWeight !== postEl.fontWeight ||
          preEl.fontStyle !== postEl.fontStyle ||
          preEl.textAlign !== postEl.textAlign ||
          preEl.verticalAlign !== postEl.verticalAlign ||
          preEl.textColor !== postEl.textColor ||
          preEl.textHighlightColor !== postEl.textHighlightColor ||
          Math.abs(preEl.width - postEl.width) > 0.5 ||
          Math.abs(preEl.height - postEl.height) > 0.5;

        if (didChange && preSnap && preSnap.elementId === currentId) {
          recordUndoSnapshot(preSnap.elements, 'Edit Text', `text:${currentId}`);
          setHistoryCheckpoints((prev) => {
            const sliced = prev.slice(0, activeHistoryIndex + 1);
            const nextCk = [...sliced.slice(-29), createHistoryCheckpoint('Edit Text', next)];
            setActiveHistoryIndex(nextCk.length - 1);
            return nextCk;
          });
          onUpdateScene({ ...sceneRef.current, elements: next, updatedAt: 'Just now' });
          if (!isRemoteSyncRef.current) {
            collabRef.current?.sendElements(next);
          }
        } else {
          applyLiveScenePatch({ elements: next });
        }
        setSelectedIds([currentId]);
      }
    }
    preEditSnapshotRef.current = null;
    setEditingElementId(null);
    setEditingText('');
    setEditingTextSlot('main');
    window.setTimeout(() => {
      committingTextRef.current = false;
    }, 0);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (scene.appState.viewModeEnabled) return;
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const hit = spatialIndex
      .queryPointTopDown(worldPt, 8)
      .find((el) => hitTestElement(el, worldPt, 8, visibleElements));
    if (hit && !selectedIds.includes(hit.id)) {
      setSelectedIds([hit.id]);
    }
    // Pillar 7: Alt + Right-Click opens the circular Radial Quick Menu on desktop
    if (e.altKey && hit) {
      setContextMenu(null);
      setRadialMenu({ screenX: e.clientX, screenY: e.clientY, elementId: hit.id });
      return;
    }
    setRadialMenu(null);
    setContextMenu({ x: e.clientX, y: e.clientY, worldPoint: worldPt });
  };

  // Non-passive native wheel listener: critically damped spring zoom on Ctrl/Cmd+Wheel, crisp 1:1 trackpad pan
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      setFollowingPeerId(null);
      if (inertiaRafRef.current) {
        window.cancelAnimationFrame(inertiaRafRef.current);
        inertiaRafRef.current = null;
      }
      const curr = sceneRef.current.appState;
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        if (!springViewportRef.current.active) {
          springViewportRef.current = createSpringViewportState({
            zoom: curr.zoom,
            scrollX: curr.scrollX,
            scrollY: curr.scrollY,
          });
        }
        const baseZoom = springViewportRef.current.target.zoom;
        springViewportRef.current = setSpringZoomAroundPoint(
          springViewportRef.current,
          baseZoom * factor,
          cx,
          cy
        );
        ensureSpringLoopRunning();
        return;
      }

      cancelSpringViewport();
      let nextAppState: SceneDocument['appState'];
      if (e.shiftKey) {
        const horizontalDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        nextAppState = {
          ...curr,
          scrollX: curr.scrollX - horizontalDelta,
        };
      } else {
        nextAppState = {
          ...curr,
          scrollX: curr.scrollX - e.deltaX,
          scrollY: curr.scrollY - e.deltaY,
        };
      }
      applyLiveScenePatch({ appState: nextAppState });
      if (wheelFlushTimerRef.current) window.clearTimeout(wheelFlushTimerRef.current);
      wheelFlushTimerRef.current = window.setTimeout(() => {
        flushLiveSceneToParent();
      }, 180);
    };
    canvas.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onNativeWheel);
  }, [applyLiveScenePatch, cancelSpringViewport, ensureSpringLoopRunning, flushLiveSceneToParent]);

  // Smart Exports (Full Board / Selection / Frame + Scale 1x/2x/3x + Padding + Transparent + Clipboard)
  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resolveExportSubset = (cfg: SmartExportConfig): ExcalidrawElement[] => {
    if (cfg.region === 'selection' && selectedElements.length > 0) {
      return selectedElements;
    }
    if (cfg.region === 'frame' && cfg.frameId) {
      const targetFrame = visibleElements.find((e) => e.id === cfg.frameId && e.type === 'frame');
      if (targetFrame) {
        const fb = getNormalizedBounds(targetFrame);
        return visibleElements.filter((el) => {
          if (el.id === targetFrame.id) return true;
          const b = getNormalizedBounds(el);
          return (
            b.centerX >= fb.minX &&
            b.centerX <= fb.maxX &&
            b.centerY >= fb.minY &&
            b.centerY <= fb.maxY
          );
        });
      }
    }
    return visibleElements;
  };

  const renderSvgToPngBlob = async (svg: string, scale: number): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const widthMatch = svg.match(/width="([\d.]+)"/);
      const heightMatch = svg.match(/height="([\d.]+)"/);
      const w = Math.max(120, Math.round(Number(widthMatch?.[1] || 960)));
      const h = Math.max(120, Math.round(Number(heightMatch?.[1] || 640)));
      const img = new Image();
      const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      img.onload = () => {
        const off = document.createElement('canvas');
        off.width = Math.min(8192, Math.round(w * scale));
        off.height = Math.min(8192, Math.round(h * scale));
        const ctx = off.getContext('2d');
        if (ctx) {
          ctx.scale(off.width / w, off.height / h);
          ctx.drawImage(img, 0, 0, w, h);
        }
        URL.revokeObjectURL(url);
        off.toBlob((blob) => resolve(blob), 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  };

  const handleExportJSON = () => {
    const json = serializeToExcalidrawJSON(scene.elements, scene.appState);
    triggerDownload(`${scene.title.replace(/\s+/g, '_').toLowerCase()}.excalidraw`, json, 'application/json');
    triggerToast('Downloaded .excalidraw (v2 JSON)');
  };

  const handleExportDrawioXml = () => {
    const xml = exportElementsToDrawioXml(visibleElements, scene.title);
    const slug = (scene.title || 'velum-diagram').replace(/\s+/g, '_').toLowerCase();
    triggerDownload(`${slug}.drawio`, xml, 'application/xml;charset=utf-8');
    triggerToast('Downloaded .drawio XML (compatible with diagrams.net)');
  };

  const handleExportMermaid = () => {
    const { code, diagramType } = exportElementsToMermaid(visibleElements, 'LR');
    const slug = (scene.title || 'velum-diagram').replace(/\s+/g, '_').toLowerCase();
    triggerDownload(`${slug}.mmd`, code, 'text/plain;charset=utf-8');
    triggerToast(`Downloaded Mermaid ${diagramType} (.mmd)`);
  };

  const handleCopyMermaid = async () => {
    const { code, diagramType } = exportElementsToMermaid(visibleElements, 'LR');
    try {
      await navigator.clipboard.writeText(code);
      triggerToast(`Copied Mermaid ${diagramType} to clipboard`);
    } catch {
      const slug = (scene.title || 'velum-diagram').replace(/\s+/g, '_').toLowerCase();
      triggerDownload(`${slug}.mmd`, code, 'text/plain;charset=utf-8');
      triggerToast(`Clipboard unavailable — downloaded Mermaid ${diagramType}`);
    }
  };

  const handleExportVotingCsv = () => {
    const csv = exportVotingResultsToCsv(allPageElements, votingSession.prompt, {
      blindMode: votingSession.blindMode,
      myVotesByElement: votingSession.myVotesByElement,
    });
    const slug = (scene.title || 'workshop').replace(/\s+/g, '_').toLowerCase();
    triggerDownload(`${slug}-voting-matrix.csv`, csv, 'text/csv;charset=utf-8');
    triggerToast('Downloaded Workshop Voting Matrix (.csv)');
  };

  const handleExportWorkshopReportMd = () => {
    const md = exportWorkshopFacilitationMarkdown(allPageElements, {
      boardTitle: scene.title,
      votingPrompt: votingSession.prompt,
      blindMode: votingSession.blindMode,
      myVotesByElement: votingSession.myVotesByElement,
      comments: scene.comments,
    });
    const slug = (scene.title || 'workshop').replace(/\s+/g, '_').toLowerCase();
    triggerDownload(`${slug}-facilitation-report.md`, md, 'text/markdown;charset=utf-8');
    triggerToast('Downloaded Workshop Action Report (.md)');
  };

  const handleCopyWorkshopReportMd = async () => {
    const md = exportWorkshopFacilitationMarkdown(allPageElements, {
      boardTitle: scene.title,
      votingPrompt: votingSession.prompt,
      blindMode: votingSession.blindMode,
      myVotesByElement: votingSession.myVotesByElement,
      comments: scene.comments,
    });
    try {
      await navigator.clipboard.writeText(md);
      triggerToast('Copied Workshop Action Report (Markdown) to clipboard');
    } catch {
      handleExportWorkshopReportMd();
    }
  };

  const handleRunWorkshopPlaybookPhase = (phase: FacilitationPhasePreset) => {
    const mins = Math.max(1, Math.round(phase.durationSeconds / 60));
    setActivePlaybookPhaseId(phase.id);
    setWorkshopTimerPresetMin(mins);
    setTimerSeconds(phase.durationSeconds);
    setTimerRunning(true);
    collabRef.current?.sendTimerState({ running: true, secondsRemaining: phase.durationSeconds });
    updateAppState({
      workshopStage: phase.stage,
      privateBrainstormActive: phase.privateBrainstorm,
      votingSession: {
        ...votingSession,
        active: phase.votingActive,
        blindMode: phase.blindVoting,
      },
    });
    if (phase.id === 'decide-actions') {
      setShowVotingResultsModal(true);
    }
    setWorkshopHeaderPopover(null);
    triggerToast(`Playbook → ${phase.shortLabel} (${mins}m${phase.privateBrainstorm ? ' · Private ON' : ''})`);
  };

  const handleSmartExportSVG = (cfg: SmartExportConfig) => {
    const subset = resolveExportSubset(cfg);
    const svg = exportElementsToSVGString(subset, scene.appState.viewBackgroundColor, {
      padding: cfg.padding,
      transparent: cfg.transparent,
    });
    triggerDownload(`${scene.title.replace(/\s+/g, '_').toLowerCase()}.svg`, svg, 'image/svg+xml');
    triggerToast(`Downloaded ${cfg.region} SVG (${cfg.transparent ? 'transparent' : 'solid'})`);
  };

  const handleCopySVG = async (cfg: SmartExportConfig) => {
    const subset = resolveExportSubset(cfg);
    const svg = exportElementsToSVGString(subset, scene.appState.viewBackgroundColor, {
      padding: cfg.padding,
      transparent: cfg.transparent,
    });
    try {
      await navigator.clipboard.writeText(svg);
      triggerToast('Copied vector SVG markup to clipboard');
    } catch {
      triggerDownload(`${scene.title.replace(/\s+/g, '_').toLowerCase()}.svg`, svg, 'image/svg+xml');
      triggerToast('Clipboard unavailable — downloaded SVG');
    }
  };

  const handleSmartExportPNG = async (cfg: SmartExportConfig) => {
    const subset = resolveExportSubset(cfg);
    const svg = exportElementsToSVGString(subset, scene.appState.viewBackgroundColor, {
      padding: cfg.padding,
      transparent: cfg.transparent,
    });
    const blob = await renderSvgToPngBlob(svg, cfg.scale);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${scene.title.replace(/\s+/g, '_').toLowerCase()}_${cfg.scale}x.png`;
      a.click();
      URL.revokeObjectURL(url);
      triggerToast(`Downloaded crisp ${cfg.scale}× PNG`);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scene.title.replace(/\s+/g, '_').toLowerCase()}.png`;
    a.click();
    triggerToast('Downloaded high-DPI PNG');
  };

  const renderSvgToJpegBlob = async (svg: string, scale: number, bgHex: string): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const widthMatch = svg.match(/width="([\d.]+)"/);
      const heightMatch = svg.match(/height="([\d.]+)"/);
      const w = Math.max(120, Math.round(Number(widthMatch?.[1] || 960)));
      const h = Math.max(120, Math.round(Number(heightMatch?.[1] || 640)));
      const img = new Image();
      const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      img.onload = () => {
        const off = document.createElement('canvas');
        off.width = Math.min(8192, Math.round(w * scale));
        off.height = Math.min(8192, Math.round(h * scale));
        const ctx = off.getContext('2d');
        if (ctx) {
          ctx.fillStyle = bgHex && bgHex !== 'transparent' ? bgHex : '#FFFFFF';
          ctx.fillRect(0, 0, off.width, off.height);
          ctx.scale(off.width / w, off.height / h);
          ctx.drawImage(img, 0, 0, w, h);
        }
        URL.revokeObjectURL(url);
        off.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  };

  const handleSmartExportJPG = async (cfg: SmartExportConfig) => {
    const subset = resolveExportSubset(cfg);
    const bgHex = scene.appState.viewBackgroundColor || (isDark ? '#0D1017' : '#FFFFFF');
    const svg = exportElementsToSVGString(subset, bgHex, {
      padding: cfg.padding,
      transparent: false,
    });
    const blob = await renderSvgToJpegBlob(svg, cfg.scale, bgHex);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${scene.title.replace(/\s+/g, '_').toLowerCase()}_${cfg.scale}x.jpg`;
      a.click();
      URL.revokeObjectURL(url);
      triggerToast(`Downloaded crisp ${cfg.scale}× JPG`);
    }
  };

  const handlePrintTiledPoster = (cfg: SmartExportConfig, tiling: PrintTilingConfig) => {
    const subset = resolveExportSubset(cfg);
    const bgHex = cfg.transparent ? '#FFFFFF' : scene.appState.viewBackgroundColor || '#FFFFFF';
    const svg = exportElementsToSVGString(subset, bgHex, {
      padding: cfg.padding,
      transparent: cfg.transparent,
    });
    const html = buildMultiPagePrintHtml({
      title: scene.title || 'Calque Board',
      svgMarkup: svg,
      config: tiling,
      backgroundColor: bgHex,
    });
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.srcdoc = html;
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Fallback to downloadable printable sheets if host iframe disables print()
        triggerDownload(`${(scene.title || 'calque').replace(/\s+/g, '_').toLowerCase()}_poster_${tiling.cols}x${tiling.rows}.html`, html, 'text/html');
      }
      window.setTimeout(() => iframe.remove(), 4000);
    };
    document.body.appendChild(iframe);
    triggerToast(`Prepared ${tiling.cols}×${tiling.rows} poster print tiling (${tiling.cols * tiling.rows} ${tiling.paperSize} sheets)`);
  };

  const handleDownloadTiledHtml = (cfg: SmartExportConfig, tiling: PrintTilingConfig) => {
    const subset = resolveExportSubset(cfg);
    const bgHex = cfg.transparent ? '#FFFFFF' : scene.appState.viewBackgroundColor || '#FFFFFF';
    const svg = exportElementsToSVGString(subset, bgHex, {
      padding: cfg.padding,
      transparent: cfg.transparent,
    });
    const html = buildMultiPagePrintHtml({
      title: scene.title || 'Calque Board',
      svgMarkup: svg,
      config: tiling,
      backgroundColor: bgHex,
    });
    triggerDownload(
      `${(scene.title || 'calque').replace(/\s+/g, '_').toLowerCase()}_poster_${tiling.cols}x${tiling.rows}.html`,
      html,
      'text/html'
    );
    triggerToast(`Saved ${tiling.cols}×${tiling.rows} multi-page poster sheets (.html)`);
  };

  const handleCopyPNG = async (cfg: SmartExportConfig) => {
    const subset = resolveExportSubset(cfg);
    const svg = exportElementsToSVGString(subset, scene.appState.viewBackgroundColor, {
      padding: cfg.padding,
      transparent: cfg.transparent,
    });
    const blob = await renderSvgToPngBlob(svg, cfg.scale);
    if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        triggerToast(`Copied ${cfg.scale}× PNG to clipboard`);
        return;
      } catch {
        // fall through to download
      }
    }
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${scene.title.replace(/\s+/g, '_').toLowerCase()}_${cfg.scale}x.png`;
      a.click();
      URL.revokeObjectURL(url);
      triggerToast('Downloaded PNG (clipboard permission blocked)');
    }
  };

  // Phase 2 (P1.4): Instant 1-click Copy 2x PNG (Cmd+Shift+C)
  const handleQuickCopyPNG = async () => {
    await handleCopyPNG({
      region: selectedElements.length > 0 ? 'selection' : 'all',
      scale: 2,
      padding: 24,
      transparent: false,
    });
  };

  // Phase 2 (P1.1): Direct Local File & Git-Repo Workflow (Cmd+O / Cmd+S)
  const handleOpenLocalFile = async () => {
    const opened = await openLocalDiagramFile();
    if (!opened) return;
    const parsed = parseExcalidrawJSON(opened.text);
    if (!parsed) {
      triggerToast('Could not parse file — expected .excalidraw or Calque JSON');
      return;
    }
    const cleanTitle = opened.fileName.replace(/\.(excalidraw|calque\.json|velum\.json|json)$/i, '');
    commitElements(parsed.elements, true, `Opened ${opened.fileName}`);
    if (parsed.appState) {
      updateAppState(parsed.appState);
    }
    onUpdateScene({
      ...sceneRef.current,
      title: cleanTitle || sceneRef.current.title,
      elements: parsed.elements,
      updatedAt: 'Just now',
    });
    setLinkedFile({
      handle: opened.handle,
      fileName: opened.fileName,
      lastModified: opened.lastModified,
    });
    triggerToast(
      opened.handle
        ? `Linked local file: ${opened.fileName} (⌘S saves in place)`
        : `Opened ${opened.fileName}`
    );
  };

  const handleSaveLocalFile = async () => {
    const currScene = sceneRef.current;
    if (linkedFile?.handle) {
      const saved = await saveSceneToLinkedFile(linkedFile.handle, currScene);
      if (saved.ok) {
        setLinkedFile((prev) => (prev ? { ...prev, lastModified: saved.lastModified } : prev));
        triggerToast(`Saved in place → ${linkedFile.fileName}`);
        return;
      }
    }
    const res = await saveSceneAsNewLocalFile(currScene);
    if (res?.handle) {
      setLinkedFile({
        handle: res.handle,
        fileName: res.fileName,
        lastModified: res.lastModified,
      });
      triggerToast(`Linked & saved → ${res.fileName}`);
    } else if (res) {
      triggerToast(`Downloaded ${res.fileName}`);
    }
  };

  // Phase 3 (P2.1): Position & stage or commit AI/schema elements cleanly in current viewport
  const placeElementsInViewport = useCallback(
    (generatedEls: ExcalidrawElement[]) => {
      const ts = Date.now().toString(36);
      const idMap = new Map<string, string>();
      generatedEls.forEach((el, idx) => {
        idMap.set(el.id, `${el.id}_${ts}_${idx}`);
      });
      const genBounds = getSelectionBounds(
        generatedEls,
        generatedEls.map((e) => e.id)
      );
      const container = containerRef.current;
      const cw = container?.clientWidth || viewportSize.width;
      const ch = container?.clientHeight || viewportSize.height;
      const viewCenterWorld = {
        x: (cw / 2 - sceneRef.current.appState.scrollX) / sceneRef.current.appState.zoom,
        y: (ch / 2 - sceneRef.current.appState.scrollY) / sceneRef.current.appState.zoom,
      };
      const dx = genBounds ? Math.round(viewCenterWorld.x - genBounds.centerX) : 0;
      const dy = genBounds ? Math.round(viewCenterWorld.y - genBounds.centerY) : 0;
      return generatedEls.map((el) => ({
        ...el,
        id: idMap.get(el.id) || el.id,
        x: el.x + dx,
        y: el.y + dy,
        startBinding: el.startBinding
          ? { ...el.startBinding, elementId: idMap.get(el.startBinding.elementId) || el.startBinding.elementId }
          : null,
        endBinding: el.endBinding
          ? { ...el.endBinding, elementId: idMap.get(el.endBinding.elementId) || el.endBinding.elementId }
          : null,
      }));
    },
    [viewportSize.height, viewportSize.width]
  );

  const handleStageGhostPreview = useCallback(
    (generatedEls: ExcalidrawElement[], summary: string) => {
      const placed = placeElementsInViewport(generatedEls);
      setGhostPreview({ elements: placed, summary });
      setShowAIDrawer(false);
      triggerToast(`Previewing ${placed.length} elements — Accept or Discard on canvas`);
    },
    [placeElementsInViewport, triggerToast]
  );

  const handleAcceptGhostPreview = useCallback(() => {
    if (!ghostPreview) return;
    commitElements(
      [...sceneRef.current.elements, ...ghostPreview.elements],
      true,
      ghostPreview.summary || 'Accept Ghost Preview'
    );
    setSelectedIds(ghostPreview.elements.map((e) => e.id));
    setGhostStartersDismissed(true);
    triggerToast(`Committed ${ghostPreview.elements.length} previewed elements`);
    setGhostPreview(null);
  }, [commitElements, ghostPreview, triggerToast]);

  const handleExportSVG = () => {
    handleSmartExportSVG({ region: 'all', scale: 2, padding: 36, transparent: false });
  };

  const handleExportDeck = () => {
    const deckHtml = exportFramesToPresentationDeck(
      scene.title,
      scene.elements,
      scene.appState.viewBackgroundColor
    );
    triggerDownload(
      `${scene.title.replace(/\s+/g, '_').toLowerCase()}_slides.html`,
      deckHtml,
      'text/html'
    );
    triggerToast('Exported Frame Presentation Deck (HTML Slides)');
  };

  const handleExportPDF = () => {
    const pagesInput = (boardPages && boardPages.length > 0 ? boardPages : [{ id: 'active', name: scene.title || 'Page 1', elements: scene.elements }]).map((p) => ({
      id: p.id,
      name: p.name,
      elements: p.id === activePageId ? scene.elements : (p.elements || []),
    }));

    const pdfBytes = buildMultiPageProjectPdfBytes(scene.title || 'velum-slides', pagesInput, {
      backgroundColor: scene.appState.viewBackgroundColor || '#FFFFFF',
      includeSpeakerNotes: true,
    });
    const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(scene.title || 'velum-presentation').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    triggerToast(`Downloaded project PDF presentation across all pages`);
  };

  const handleExportPPTX = () => {
    const pptxBytes = buildRealPptxBytes(scene.title, scene.elements);
    const blob = new Blob([pptxBytes as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(scene.title || 'velum-deck').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.pptx`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    triggerToast(`Downloaded PowerPoint .pptx (${Math.max(1, frames.length)} slide${frames.length > 1 ? 's' : ''})`);
  };

  const handleSubmitWebEmbed = (parsed: ParsedWebEmbed, editingId?: string | null) => {
    if (editingId) {
      const next = sceneRef.current.elements.map((el) =>
        el.id === editingId
          ? {
              ...el,
              text: parsed.title,
              embedUrl: parsed.originalUrl,
              embedSrc: parsed.embedSrc,
              embedTitle: parsed.title,
              embedProvider: parsed.provider,
              docsUrl: parsed.originalUrl,
              version: el.version + 1,
            }
          : el
      );
      commitElements(next, true, 'Update Web Embed');
      triggerToast(`Updated ${parsed.providerLabel} embed`);
    } else {
      const embedEl = createWebEmbedElement(parsed, canvasCenterWorld, effectiveTheme);
      commitElements([...sceneRef.current.elements, embedEl], true, `Embed ${parsed.providerLabel}`);
      setSelectedIds([embedEl.id]);
      setTool('selection');
      triggerToast(`Embedded ${parsed.providerLabel} on canvas`);
    }
    setShowWebEmbedModal(false);
    setEditingEmbedElement(null);
  };

  const handleInsertPresetFrame = (presetId: SketchFramePreset['id']) => {
    const frameEl = createPresetFrameElement(
      presetId,
      sceneRef.current.elements,
      canvasCenterWorld,
      effectiveTheme
    );
    commitElements([frameEl, ...sceneRef.current.elements], true, `Add ${frameEl.frameName}`);
    setSelectedIds([frameEl.id]);
    focusElementInViewport(frameEl);
    triggerToast(`Added ${frameEl.frameName}`);
  };

  const handleAutoWrapBoardAsSlide = () => {
    const frameEl = autoWrapBoardIntoSlideFrame(
      sceneRef.current.elements,
      `Slide 1 · ${scene.title || 'Overview'}`,
      effectiveTheme
    );
    commitElements([frameEl, ...sceneRef.current.elements], true, 'Wrap Board as Slide 1');
    setSelectedIds([frameEl.id]);
    focusElementInViewport(frameEl);
    triggerToast('Wrapped board into Slide 1');
  };

  const handleReorderSlideFrame = (frameId: string, direction: 'up' | 'down') => {
    const reordered = reorderSlideFrames(sceneRef.current.elements, frameId, direction);
    commitElements(reordered, true, `Move Slide ${direction === 'up' ? 'Up' : 'Down'}`);
  };

  const handleUpdateFrameMeta = (
    frameId: string,
    patch: { frameName?: string; speakerNotes?: string }
  ) => {
    const next = sceneRef.current.elements.map((el) =>
      el.id === frameId ? { ...el, ...patch, version: el.version + 1 } : el
    );
    commitElements(next, false);
  };

  const handleExportMarkdownSpec = () => {
    const md = exportSceneToMarkdownSpec(scene.title, scene.elements, scene.comments);
    triggerDownload(
      `${scene.title.replace(/\s+/g, '_').toLowerCase()}_spec.md`,
      md,
      'text/markdown'
    );
    triggerToast('Downloaded Executive Specification (.md)');
  };

  const handleAutoLayoutPattern = (pattern: AutoLayoutPattern) => {
    const targetIds =
      selectedIds.length >= 2
        ? selectedIds
        : visibleElements
            .filter((e) => !e.locked && e.type !== 'frame' && e.type !== 'arrow' && e.type !== 'line')
            .map((e) => e.id);
    if (targetIds.length < 2) {
      triggerToast('Select at least 2 shapes to apply Smart Auto-Layout');
      return;
    }
    const arranged = recomputeBoundArrows(
      layoutElementsInPattern(scene.elements, targetIds, pattern),
      new Set(targetIds)
    );
    commitElements(arranged);
    triggerToast(`Applied ${pattern} auto-layout`);
  };

  const handleVoteSelected = (delta: number) => {
    if (selectedIds.length === 0) return;
    const next = scene.elements.map((el) =>
      selectedIds.includes(el.id)
        ? { ...el, votes: delta === 0 ? 0 : Math.max(0, (el.votes || 0) + delta) }
        : el
    );
    commitElements(next);
    triggerToast(delta > 0 ? 'Added +1 vote to selection' : 'Reset votes on selection');
  };

  const handleInsertExecutiveStamp = (stamp: ExecutiveStampId) => {
    const centerWorld = screenToWorld(viewportSize.width / 2 - 90, viewportSize.height / 2 - 22);
    const stampEl = createExecutiveStampElement(stamp, centerWorld.x, centerWorld.y);
    commitElements([...scene.elements, stampEl]);
    setSelectedIds([stampEl.id]);
    triggerToast(`Stamped "${stampEl.text}" onto canvas`);
  };

  const handleInsertTableFromText = () => {
    if (tableModalMode === 'csv-table') {
      const parsed = parseCsvToTableData(tableInputText);
      const selectedTable =
        selectedIds.length === 1
          ? sceneRef.current.elements.find((e) => e.id === selectedIds[0] && e.type === 'table')
          : null;
      if (selectedTable) {
        const next = sceneRef.current.elements.map((el) =>
          el.id === selectedTable.id ? { ...el, tableData: parsed, version: el.version + 1 } : el
        );
        commitElements(next, true, 'Import CSV into Table');
        setShowTableModal(false);
        triggerToast(`Imported ${parsed.rows.length}×${parsed.rows[0]?.length || 2} CSV rows`);
        return;
      }
      const center = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
      const cols = Math.max(2, parsed.rows[0]?.length || 2);
      const rows = Math.max(2, parsed.rows.length);
      const w = Math.min(720, Math.max(320, cols * 140));
      const h = Math.min(540, Math.max(120, rows * 44));
      const tbl = createExcalidrawElement({
        type: 'table',
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        strokeColor: effectiveTheme === 'dark' ? '#94A3B8' : '#1E293B',
        backgroundColor: effectiveTheme === 'dark' ? '#121620' : '#FFFFFF',
        fillStyle: 'solid',
        fontSize: 13,
        fontFamily: 2,
        tableData: parsed,
      });
      commitElements([...sceneRef.current.elements, tbl], true, 'Insert Rich CSV Table');
      setSelectedIds([tbl.id]);
      setShowTableModal(false);
      triggerToast(`Inserted ${rows}×${cols} rich CSV table`);
      return;
    }

    const centerWorld = screenToWorld(Math.max(120, viewportSize.width / 2 - 280), Math.max(120, viewportSize.height / 2 - 140));
    const generated = parseTableOrListToElements(tableInputText, centerWorld.x, centerWorld.y);
    if (generated.length === 0) {
      triggerToast('Enter at least one row or list item');
      return;
    }
    commitElements([...scene.elements, ...generated]);
    setSelectedIds(generated.map((g) => g.id));
    setShowTableModal(false);
    triggerToast(`Synthesized ${generated.length} spatial table/list cards`);
  };

  const handleImportJSONFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      try {
        if (file.name.toLowerCase().endsWith('.svg') || raw.trim().startsWith('<svg')) {
          const recovered = extractSceneFromCalqueSVG(raw);
          if (recovered && recovered.elements.length > 0) {
            const adapted =
              effectiveTheme === 'dark' ? adaptElementsToDarkTheme(recovered.elements, true) : recovered.elements;
            commitElements(adapted, true, `Restore ${file.name}`);
            triggerToast(`Restored ${adapted.length} editable elements from ${file.name}`);
            return;
          }
          const imported = importAnyDeveloperFile(file.name, raw, canvasCenterWorld, effectiveTheme);
          const adapted =
            effectiveTheme === 'dark' ? adaptElementsToDarkTheme(imported.elements, true) : imported.elements;
          commitElements(adapted, true, `Import ${file.name}`);
          triggerToast(imported.summary || `Imported ${adapted.length} elements from ${file.name}`);
          return;
        }
        const parsed = parseExcalidrawJSON(raw);
        const adapted =
          effectiveTheme === 'dark' ? adaptElementsToDarkTheme(parsed.elements, true) : parsed.elements;
        commitElements(adapted);
        triggerToast(`Imported ${adapted.length} elements from ${file.name}`);
      } catch {
        triggerToast('Invalid .excalidraw JSON or Calque SVG file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveSnapshot = async () => {
    const label = snapshotLabel.trim() || `Checkpoint v${(scene.versions?.length || 0) + 1}`;
    const snap: SceneVersionSnapshot = {
      id: `ver_${Date.now()}`,
      label,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      author: currentUserName,
      elementCount: visibleElements.length,
      elements: JSON.parse(JSON.stringify(scene.elements)),
    };
    onUpdateScene({
      ...scene,
      versions: [snap, ...(scene.versions || [])],
    });
    setSnapshotLabel('');
    await onCreateCloudSnapshot?.(scene.id, snap);
    triggerToast(`Saved snapshot "${label}"`);
  };

  const handlePublishShare = async () => {
    setShareBusy(true);
    try {
      let url = `${window.location.origin}/?view=editor&scene=${scene.id}&mode=${shareAccess}`;
      if (onPublishShareLink) {
        const published = await onPublishShareLink(scene, shareAccess);
        if (published) {
          url = published.startsWith('http://') || published.startsWith('https://')
            ? published
            : `${window.location.origin}/?share=${published}`;
        }
      }
      setShareUrl(url);
      let copied = false;
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        try {
          const temp = document.createElement('textarea');
          temp.value = url;
          temp.style.position = 'fixed';
          temp.style.opacity = '0';
          document.body.appendChild(temp);
          temp.select();
          copied = document.execCommand('copy');
          document.body.removeChild(temp);
        } catch {
          copied = false;
        }
      }
      triggerToast(
        copied
          ? `Published & copied ${shareAccess === 'edit' ? 'Editable' : 'View-Only'} link`
          : `Published ${shareAccess === 'edit' ? 'Editable' : 'View-Only'} link`
      );
    } catch (err) {
      console.error('Publish share link failed:', err);
      triggerToast('Could not publish cloud share link. Please try again.');
    } finally {
      setShareBusy(false);
    }
  };

  const emitCommentsSync = (nextComments: CommentThread[]) => {
    collabRef.current?.sendCommentsSync(nextComments);
    try {
      broadcastChannelRef.current?.postMessage({ type: 'comment:sync', comments: nextComments });
    } catch {
      // ignore
    }
  };

  const workshopNotifications = useMemo(
    () =>
      extractWorkshopNotifications(
        scene.comments,
        visibleElements,
        currentUserName,
        readNotificationIds
      ),
    [scene.comments, visibleElements, currentUserName, readNotificationIds]
  );

  const handleAddReply = (threadId: string) => {
    if (!newCommentReply.trim()) return;
    let updatedThread: CommentThread | null = null;
    const nextComments = scene.comments.map((c) => {
      if (c.id !== threadId) return c;
      updatedThread = {
        ...c,
        messages: [
          ...c.messages,
          {
            id: `msg_${Date.now()}`,
            author: currentUserName,
            avatarColor: '#1971c2',
            text: newCommentReply.trim(),
            timestamp: 'Just now',
          },
        ],
      };
      return updatedThread;
    });
    onUpdateScene({ ...scene, comments: nextComments });
    emitCommentsSync(nextComments);
    if (updatedThread) {
      void onSaveCloudComment?.(scene.id, updatedThread, false);
    }
    setNewCommentReply('');
  };

  const handleAddReplyToThread = (threadId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    let updatedThread: CommentThread | null = null;
    const nextComments = scene.comments.map((c) => {
      if (c.id !== threadId) return c;
      updatedThread = {
        ...c,
        messages: [
          ...c.messages,
          {
            id: `msg_${Date.now()}`,
            author: currentUserName,
            avatarColor: '#1971c2',
            text: trimmed,
            timestamp: 'Just now',
          },
        ],
      };
      return updatedThread;
    });
    onUpdateScene({ ...scene, comments: nextComments });
    emitCommentsSync(nextComments);
    if (updatedThread) {
      void onSaveCloudComment?.(scene.id, updatedThread, false);
    }
  };

  const handleToggleCommentReaction = (threadId: string, emoji: string) => {
    let updatedThread: CommentThread | null = null;
    const nextComments = scene.comments.map((c) => {
      if (c.id !== threadId) return c;
      updatedThread = toggleCommentThreadReaction(c, emoji, currentUserName);
      return updatedThread;
    });
    onUpdateScene({ ...scene, comments: nextComments });
    emitCommentsSync(nextComments);
    if (updatedThread) {
      void onSaveCloudComment?.(scene.id, updatedThread, false);
    }
  };

  const handleSelectAndFocusComment = (threadId: string) => {
    setActiveCommentId(threadId);
    const cmt = scene.comments.find((c) => c.id === threadId);
    if (!cmt) return;
    animateViewportTo(
      (containerRef.current?.clientWidth || viewportSize.width) / 2 - cmt.x * scene.appState.zoom,
      (containerRef.current?.clientHeight || viewportSize.height) / 2 - cmt.y * scene.appState.zoom,
      scene.appState.zoom
    );
  };

  const handlePatchElementById = (
    elementId: string,
    patch: Partial<ExcalidrawElement>,
    historyLabel?: string
  ) => {
    const nextElements = sceneRef.current.elements.map((el) =>
      el.id === elementId ? { ...el, ...patch, version: el.version + 1 } : el
    );
    commitElements(nextElements, true, historyLabel || 'Update Node Spec');
  };

  const handleJumpToMapElement = (elementId: string) => {
    setArchitectView('maps');
    setSelectedIds([elementId]);
    window.setTimeout(() => {
      const target = sceneRef.current.elements.find((e) => !e.isDeleted && e.id === elementId);
      if (target) focusElementInViewport(target);
    }, 45);
  };

  const handleToggleResolveComment = (threadId: string) => {
    let updatedThread: CommentThread | null = null;
    const nextComments = scene.comments.map((c) => {
      if (c.id !== threadId) return c;
      updatedThread = { ...c, resolved: !c.resolved };
      return updatedThread;
    });
    onUpdateScene({ ...scene, comments: nextComments });
    emitCommentsSync(nextComments);
    if (updatedThread) {
      void onSaveCloudComment?.(scene.id, updatedThread, false);
    }
  };

  const handleDeleteComment = (threadId: string) => {
    const nextComments = scene.comments.filter((c) => c.id !== threadId);
    onUpdateScene({ ...scene, comments: nextComments });
    emitCommentsSync(nextComments);
    if (activeCommentId === threadId) setActiveCommentId(null);
    void onDeleteCloudComment?.(scene.id, threadId);
  };

  // Cursor computation (rotation-aware resize handles, hover feedback & tool feedback)
  const canvasCursor = useMemo(() => {
    if (interaction.type === 'panning' || interaction.type === 'dragging' || interaction.type === 'dragging-alignment-token') return 'grabbing';
    if (interaction.type === 'cropping-image') return 'crosshair';
    if (interaction.type === 'resizing-table-col' || hoveredTableDivider) return 'col-resize';
    if (tool === 'hand' || spacePanning) return 'grab';
    if (interaction.type === 'rotating') return 'grabbing';
    if (hoveredHandle) {
      const singleAngle = selectedElements.length === 1 ? selectedElements[0].angle || 0 : 0;
      return getRotatedResizeCursor(hoveredHandle, singleAngle);
    }
    if (tool === 'selection') {
      if (!hoveredElementId) return 'default';
      if (workspaceMode === 'workshop') {
        const hoveredEl = visibleElements.find((el) => el.id === hoveredElementId);
        if (hoveredEl && !hoveredEl.locked && !hoveredEl.facilitatorLocked) return 'grab';
      }
      return 'pointer';
    }
    if (tool === 'eraser' && eraserHoverPt) return 'none';
    if (tool === 'text') return 'text';
    if (tool === 'eyedropper') return 'crosshair';
    return 'crosshair';
  }, [eraserHoverPt, hoveredElementId, hoveredHandle, hoveredTableDivider, interaction.type, selectedElements, spacePanning, tool, visibleElements, workspaceMode]);

  // Show contextual left inspector when drawing a shape OR when elements are selected
  const isDrawingTool =
    tool === 'rectangle' ||
    tool === 'diamond' ||
    tool === 'ellipse' ||
    tool === 'arrow' ||
    tool === 'line' ||
    tool === 'freedraw' ||
    tool === 'highlighter' ||
    tool === 'eraser' ||
    tool === 'text' ||
    tool === 'sticky';
  const showInspector =
    !scene.appState.zenModeEnabled &&
    !scene.appState.viewModeEnabled &&
    !isPresenting &&
    (isDrawingTool || selectedIds.length > 0);

  const showArrowOptions =
    tool === 'arrow' ||
    tool === 'line' ||
    selectedElements.some((el) => el.type === 'arrow' || el.type === 'line');

  const selectionBounds = useMemo(
    () => (selectedIds.length > 0 ? getSelectionBounds(visibleElements, selectedIds) : null),
    [selectedIds, visibleElements]
  );

  const allImagesSelected =
    selectedElements.length > 0 && selectedElements.every((e) => e.type === 'image');
  const hasFramedImageSelected = selectedElements.some(
    (e) => e.type === 'image' && e.imageMask === 'frame'
  );
  const isTextOnlyContext =
    (selectedElements.length > 0 && selectedElements.every((e) => e.type === 'text')) ||
    (selectedElements.length === 0 && tool === 'text');
  const isConnectorOnlyContext =
    (selectedElements.length > 0 &&
      selectedElements.every((e) => e.type === 'arrow' || e.type === 'line')) ||
    (selectedElements.length === 0 && (tool === 'arrow' || tool === 'line'));
  const showInspectorStrokeColors = !allImagesSelected || hasFramedImageSelected;
  const showInspectorWashFill =
    !allImagesSelected && !isTextOnlyContext && !isConnectorOnlyContext;
  const showInspectorWeight =
    (!allImagesSelected && !isTextOnlyContext) || hasFramedImageSelected;
  const showInspectorLineAndPrecision = !allImagesSelected && !isTextOnlyContext;
  const showInspectorTypography = !allImagesSelected;

  const toolItems: { id: ElementType; label: string; badge: string; icon: React.ReactNode }[] = [
    { id: 'selection', label: 'Select · V', badge: 'V', icon: <IconSelect className="w-[16px] h-[16px]" /> },
    { id: 'hand', label: 'Hand / Pan · H', badge: 'H', icon: <IconHand className="w-[16px] h-[16px]" /> },
    { id: 'frame', label: 'Frame · F', badge: 'F', icon: <IconFrame className="w-[16px] h-[16px]" /> },
    { id: 'rectangle', label: 'Rectangle · R', badge: 'R', icon: <IconRect className="w-[16px] h-[16px]" /> },
    { id: 'ellipse', label: 'Ellipse · O', badge: 'O', icon: <IconEllipse className="w-[16px] h-[16px]" /> },
    { id: 'diamond', label: 'Diamond · D', badge: 'D', icon: <IconDiamond className="w-[16px] h-[16px]" /> },
    {
      id: 'cylinder',
      label: 'Database · C',
      badge: 'C',
      icon: (
        <svg className="w-[16px] h-[16px]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="10" cy="5.5" rx="6" ry="2.4" />
          <path d="M4 5.5v9c0 1.35 2.7 2.4 6 2.4s6-1.05 6-2.4v-9" />
        </svg>
      ),
    },
    { id: 'arrow', label: 'Connector / Arrow · A', badge: 'A', icon: <IconArrow className="w-[16px] h-[16px]" /> },
    { id: 'freedraw', label: 'Draw / Pen · P', badge: 'P', icon: <IconPen className="w-[16px] h-[16px]" /> },
    { id: 'text', label: 'Text · T', badge: 'T', icon: <IconText className="w-[16px] h-[16px]" /> },
    { id: 'sticky', label: 'Sticky Note · S', badge: 'S', icon: <IconSticky className="w-[16px] h-[16px]" /> },
    { id: 'eraser', label: 'Eraser · E', badge: 'E', icon: <IconEraser className="w-[16px] h-[16px]" /> },
  ];

  const editingTarget = editingElementId
    ? scene.elements.find((e) => e.id === editingElementId) || null
    : null;
  const editingScreenPos = editingTarget
    ? worldToScreen({
        x: getNormalizedBounds(editingTarget).minX,
        y: getNormalizedBounds(editingTarget).minY,
      })
    : null;

  const unifiedCommandActions: StudioCommandAction[] = useMemo(
    () => [
      {
        id: 'studio-ai-copilot',
        label: 'Studio AI Copilot — Audits, Auto-healing, and Smart Expansions',
        category: 'AI & Sync',
        shortcut: '⌘J',
        keywords: 'copilot ai assistant audit heal schema resilience bpmn wcag bridge',
        run: () => window.dispatchEvent(new CustomEvent('calque-open-studio-copilot')),
      },
      {
        id: 'theme',
        label: effectiveTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        category: 'Navigation',
        shortcut: '⇧D',
        keywords: 'dark mode light mode theme appearance',
        run: handleToggleEditorTheme,
      },
      {
        id: 'switch-subapp-overview',
        label: 'Switch App in Overview (Trace / Huddle / Schema)',
        category: 'Navigation',
        shortcut: 'Overview',
        keywords: 'overview switch sub-app trace huddle schema sketch workshop architect home',
        run: onBackToWorkspace,
      },
      {
        id: 'open-issue-sync',
        label: 'Two-Way Issue Sync (GitHub, Linear, Jira)',
        category: 'Export',
        keywords: 'issue sync github linear jira oauth pull push tracker',
        run: () => setShowIssueSyncModal(true),
      },
      {
        id: 'add-sticky-note',
        label: 'Add Sticky Note',
        category: 'Workflow',
        shortcut: 'S',
        keywords: 'add sticky note post-it idea card',
        run: () => {
          const c = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
          const sticky = createSmartStickyElement(c, effectiveTheme, { text: 'New idea...' });
          commitElements([...sceneRef.current.elements, sticky], true, 'Add Sticky Note');
          setSelectedIds([sticky.id]);
          setTool('selection');
          startInlineTextEditing(sticky.id, sticky.text || '', 'main');
        },
      },
      {
        id: 'add-text-block',
        label: 'Add Text Block',
        category: 'Workflow',
        shortcut: 'T',
        keywords: 'add text label heading typography',
        run: () => {
          const c = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
          const textEl = createExcalidrawElement({
            type: 'text',
            x: Math.round(c.x - 80),
            y: Math.round(c.y - 18),
            width: 160,
            height: 36,
            text: '',
            textAutoWidth: true,
            strokeColor,
            backgroundColor: 'transparent',
            fontFamily,
            fontSize,
            textAlign: 'left',
          });
          const preEls = sceneRef.current.elements;
          applyLiveScenePatch({ elements: [...preEls, textEl] });
          setSelectedIds([textEl.id]);
          setTool('selection');
          startInlineTextEditing(textEl.id, '', 'main', { isNewEmptyText: true, snapshotElements: preEls });
        },
      },
      {
        id: 'add-rectangle',
        label: 'Add Rectangle Shape',
        category: 'Workflow',
        shortcut: 'R',
        keywords: 'add rectangle box node shape',
        run: () => {
          const c = screenToWorld(viewportSize.width / 2, viewportSize.height / 2);
          const rect = createExcalidrawElement({
            type: 'rectangle',
            x: Math.round(c.x - 90),
            y: Math.round(c.y - 45),
            width: 180,
            height: 90,
            strokeColor,
            backgroundColor,
            fillStyle,
            fontFamily,
            fontSize,
            text: 'New Node',
          });
          commitElements([...sceneRef.current.elements, rect], true, 'Add Rectangle');
          setSelectedIds([rect.id]);
          setTool('selection');
        },
      },
      {
        id: 'insert-image',
        label: 'Insert Image from Computer',
        category: 'Workflow',
        shortcut: 'I',
        keywords: 'insert image upload photo png jpg svg',
        run: () => imageInputRef.current?.click(),
      },
      {
        id: 'mermaid-sync',
        label: 'Mermaid Studio — Live Sync & RFC',
        category: 'AI & Sync',
        shortcut: 'Sync',
        keywords: 'mermaid studio markdown rfc code export live sync',
        run: () => {
          setAiTab('mermaid');
          setShowAIDrawer(true);
        },
      },
      {
        id: 'export-png-modal',
        label: 'Export PNG / SVG / PDF Deck',
        category: 'Export',
        shortcut: '⇧⌘E',
        keywords: 'export png svg pdf image download',
        run: () => setShowExportModal(true),
      },
      {
        id: 'fit-all',
        label: 'Fit to Screen',
        category: 'Navigation',
        shortcut: '⇧1',
        keywords: 'fit to screen zoom canvas all',
        run: () => handleZoomToFit('all'),
      },
      {
        id: 'align-center',
        label: 'Align Center (Horizontal)',
        category: 'Polish',
        shortcut: '⌥H',
        keywords: 'align center horizontal distribute',
        run: () => {
          if (selectedIds.length >= 2) handleAlign('center');
          else triggerToast('Select 2 or more elements to align');
        },
      },
      {
        id: 'align-middle',
        label: 'Align Middle (Vertical)',
        category: 'Polish',
        shortcut: '⌥V',
        keywords: 'align middle vertical center',
        run: () => {
          if (selectedIds.length >= 2) handleAlign('middle');
          else triggerToast('Select 2 or more elements to align');
        },
      },
      {
        id: 'group-ungroup',
        label: 'Group / Ungroup Selection',
        category: 'Polish',
        shortcut: '⌘G',
        keywords: 'group ungroup combine elements',
        run: handleGroupToggle,
      },
      {
        id: 'layer-front',
        label: 'Bring to Front',
        category: 'Polish',
        shortcut: ']',
        keywords: 'bring front layer order z-index top',
        run: () => handleReorderLayer('front'),
      },
      {
        id: 'layer-back',
        label: 'Send to Back',
        category: 'Polish',
        shortcut: '[',
        keywords: 'send back layer order z-index bottom',
        run: () => handleReorderLayer('back'),
      },
      ...(onOpenStyleStudio
        ? [
            {
              id: 'workspace-settings',
              label: 'Open Workspace Settings & Paper Presets',
              category: 'Workflow' as const,
              keywords: 'workspace settings customize paper theme preferences',
              run: onOpenStyleStudio,
            },
          ]
        : []),
      ...(onOpenTemplateStudio
        ? [
            {
              id: 'insert-template-studio',
              label: 'Insert Diagram Template on Canvas (Template Studio)',
              category: 'Workflow' as const,
              shortcut: 'Insert',
              keywords: 'template studio insert architecture flowchart erd uml c4 mermaid',
              run: () => onOpenTemplateStudio({ mode: 'insert' }),
            },
            {
              id: 'save-canvas-template',
              label: 'Save Current Canvas as Custom Template',
              category: 'Workflow' as const,
              shortcut: 'Save',
              keywords: 'save custom template reusable library blueprint',
              run: () => onOpenTemplateStudio({ mode: 'create', openSave: true }),
            },
          ]
        : []),
      ...(onOpenNewCanvasModal
        ? [
            {
              id: 'new-canvas-template',
              label: 'New Canvas from Template (Architecture / Flowchart / Blank)',
              category: 'Workflow' as const,
              shortcut: 'New',
              keywords: 'new canvas template architecture flowchart blank create',
              run: onOpenNewCanvasModal,
            },
          ]
        : []),
      { id: 'open-local', label: 'Open Local .excalidraw File (Link for ⌘S)', category: 'Workflow', shortcut: '⌘O', keywords: 'git file disk open', run: () => void handleOpenLocalFile() },
      { id: 'save-local', label: linkedFile ? `Save Linked File (${linkedFile.fileName})` : 'Save Board to Local .excalidraw File', category: 'Workflow', shortcut: '⌘S', keywords: 'git save disk write', run: () => void handleSaveLocalFile() },
      { id: 'copy-png', label: 'Copy Crisp 2× PNG to Clipboard', category: 'Export', shortcut: '⇧⌘C', keywords: 'clipboard screenshot image paste', run: () => void handleQuickCopyPNG() },
      { id: 'save-milestone', label: 'Pin Named Revision Milestone to Local Vault', category: 'Workflow', shortcut: 'History', keywords: 'version checkpoint snapshot backup', run: () => handleSaveNamedMilestone(`Milestone ${historyCheckpoints.filter((c) => c.pinned).length + 1}`) },
      { id: 'schema-parse', label: 'SQL DDL / Prisma / JSON Schema → ERD', category: 'AI & Sync', shortcut: 'SQL', keywords: 'erd database table prisma json parser', run: () => { setAiTab('schema'); setShowAIDrawer(true); } },
      { id: 'ai-diagram', label: 'AI Generate / Edit Diagram (Gemini)', category: 'AI & Sync', shortcut: 'AI', keywords: 'gemini prompt diagram generate edit', run: () => { setAiTab('diagram'); setAiSubMode('generate'); setShowAIDrawer(true); } },
      { id: 'ai-photo-canvas', label: 'Photo / Whiteboard → Editable Canvas', category: 'AI & Sync', shortcut: 'Photo', keywords: 'image screenshot whiteboard photo extract', run: () => { setAiTab('diagram'); setAiSubMode('photo'); setShowAIDrawer(true); } },
      { id: 'ai-audit-board', label: 'Audit Board Architecture & Suggested Fixes', category: 'AI & Sync', shortcut: 'Audit', keywords: 'critique review single point failure security', run: () => { setAiTab('diagram'); setAiSubMode('audit'); setShowAIDrawer(true); } },
      { id: 'ai-synthesize-workshop', label: 'Synthesize Workshop Stickies & Action Plan', category: 'AI & Sync', shortcut: 'Synth', keywords: 'cluster sticky notes themes checklist', run: () => { setAiTab('diagram'); setAiSubMode('audit'); setShowAIDrawer(true); } },
      { id: 'import-dev-file', label: 'Import .excalidraw / .drawio / .mmd / .sql File', category: 'AI & Sync', shortcut: 'Import', keywords: 'drawio xml excalidraw mermaid sql prisma import', run: () => { setAiTab('import'); setShowAIDrawer(true); } },
      { id: 'wireframe-code', label: 'Wireframe to React / HTML Code', category: 'AI & Sync', shortcut: 'Code', keywords: 'react html tailwind wireframe', run: () => { setAiTab('wireframe'); setShowAIDrawer(true); } },
      { id: 'stencils', label: 'Stencil & Architecture Shape Library', category: 'Workflow', shortcut: 'Shapes', run: () => setShowStencilDrawer(true) },
      { id: 'native-table', label: 'Insert Native Editable Table (3×3)', category: 'Workflow', shortcut: 'Table', run: handleInsertNativeTable },
      { id: 'checklist-sticky', label: 'Insert Interactive Checklist Sticky Note', category: 'Workflow', shortcut: 'Check', run: handleInsertChecklistSticky },
      { id: 'find-replace', label: 'Find & Replace Text on Canvas', category: 'Navigation', shortcut: '⌘F', run: () => setShowFindReplace(true) },
      { id: 'rulers', label: 'Toggle Pixel Rulers & Snap Guides', category: 'Navigation', shortcut: '⇧R', run: () => setShowRulers((v) => !v) },
      { id: 'eyedropper-tool', label: 'Color Eyedropper Tool', category: 'Polish', keywords: 'eyedropper color sample pick', run: () => setTool('eyedropper') },
      { id: 'flip-h', label: 'Flip Selection Horizontally', category: 'Polish', shortcut: '⇧H', run: () => handleFlipSelected('horizontal') },
      { id: 'flip-v', label: 'Flip Selection Vertically', category: 'Polish', shortcut: '⇧V', run: () => handleFlipSelected('vertical') },
      { id: 'mindmap-child', label: 'Mindmap: Add Child Branch', category: 'Workflow', shortcut: '⌥Tab', run: () => handleSpawnMindmap('child') },
      { id: 'mindmap-sibling', label: 'Mindmap: Add Sibling Branch', category: 'Workflow', shortcut: '⌥Enter', run: () => handleSpawnMindmap('sibling') },
      { id: 'csv-table', label: 'Synthesize Table or CSV / Markdown List to Canvas', category: 'Workflow', shortcut: 'CSV', run: () => setShowTableModal(true) },
      { id: 'layout-h', label: 'Auto-Layout: Horizontal Flow Pipeline', category: 'Polish', shortcut: 'Flow H', run: () => handleAutoLayoutPattern('horizontal') },
      { id: 'layout-v', label: 'Auto-Layout: Vertical Hierarchy Tree', category: 'Polish', shortcut: 'Tree V', run: () => handleAutoLayoutPattern('vertical') },
      { id: 'layout-radial', label: 'Auto-Layout: Radial Mind-Map Hub', category: 'Polish', shortcut: 'Radial', run: () => handleAutoLayoutPattern('radial') },
      ...(workspaceMode === 'workshop'
        ? [
            {
              id: 'workshop-summon-all',
              label: 'Workshop: Summon Everyone to My Viewport',
              category: 'Workflow' as const,
              keywords: 'summon bring everyone follow spotlight facilitate',
              run: handleSummonAll,
            },
            {
              id: 'workshop-take-lead',
              label: 'Workshop: Take the Lead in Spotlight',
              category: 'Workflow' as const,
              keywords: 'take lead spotlight presenter handoff',
              run: handleTakeLead,
            },
            {
              id: 'workshop-open-talktrack',
              label: 'Workshop: Open Async Talktrack Walkthroughs',
              category: 'Workflow' as const,
              keywords: 'talktrack async video audio walkthrough chapters',
              run: () => setShowTalktrackModal(true),
            },
            {
              id: 'workshop-open-inbox',
              label: 'Workshop: Open Notification Inbox & @Mentions',
              category: 'Workflow' as const,
              keywords: 'inbox mentions notifications replies comments',
              run: () => {
                setCommentsFilter('inbox');
                setShowCommentsDrawer(true);
              },
            },
          ]
        : []),
      { id: 'layout-grid', label: 'Auto-Layout: Bento Matrix Grid', category: 'Polish', shortcut: 'Grid', run: () => handleAutoLayoutPattern('grid') },
      { id: 'stamp-approved', label: 'Executive Stamp: APPROVED', category: 'Workflow', shortcut: 'Stamp', run: () => handleInsertExecutiveStamp('approved') },
      { id: 'stamp-p0', label: 'Executive Stamp: P0 CRITICAL', category: 'Workflow', shortcut: 'Stamp', run: () => handleInsertExecutiveStamp('p0') },
      { id: 'minimap', label: 'Toggle Spatial Radar Minimap HUD', category: 'Navigation', shortcut: '⌥R', run: () => setShowMinimap((v) => !v) },
      { id: 'layers', label: 'Toggle Layers & Outline Panel', category: 'Navigation', shortcut: '⌥L', run: () => setShowLayersPanel((v) => !v) },
      { id: 'fit-selection', label: 'Zoom to Selection', category: 'Navigation', shortcut: '⇧2', run: () => handleZoomToFit('selection') },
      { id: 'zoom-100', label: 'Reset Zoom to 100%', category: 'Navigation', shortcut: '⌘0', run: () => animateViewportTo(160, 32, 1) },
      { id: 'cycle-grid', label: 'Cycle Drafting Grid (Dots / Grid / Iso / Off)', category: 'Navigation', shortcut: '⇧G', run: handleCycleGridStyle },
      { id: 'present', label: 'Start Slide Presentation', category: 'Navigation', shortcut: '⌥P', run: () => { setActiveSlideIndex(0); setIsPresenting(true); } },
      { id: 'sketch-zen-focus', label: 'Toggle Zen Focus (Auto-Fade UI)', category: 'Navigation', shortcut: 'Z', run: () => { const nextZen = !scene.appState.zenFocusActive; updateAppState({ zenFocusActive: nextZen, zenModeEnabled: false }); triggerToast(nextZen ? 'Zen Focus ON' : 'Zen Focus OFF'); } },
      { id: 'zen', label: 'Toggle Zen Mode', category: 'Navigation', shortcut: '⌥Z', run: () => updateAppState({ zenModeEnabled: !scene.appState.zenModeEnabled }) },
      { id: 'shortcuts', label: 'Keyboard & Mouse Shortcuts Atlas', category: 'Navigation', shortcut: '? / ⌘/', run: () => setShowShortcutsModal(true) },
      { id: 'select-similar-type', label: 'Select Similar: Same Shape Type', category: 'Polish', shortcut: 'Type', run: () => handleSelectSimilar('type') },
      { id: 'select-similar-color', label: 'Select Similar: Same Color', category: 'Polish', shortcut: 'Color', run: () => handleSelectSimilar('color') },
      { id: 'match-size-both', label: 'Match Selection Size (Width & Height)', category: 'Polish', shortcut: 'Size', run: () => handleMatchSize('both') },
      { id: 'uniform-gap-h', label: 'Apply Uniform 24px Horizontal Gap', category: 'Polish', shortcut: 'Gap', run: () => handleUniformSpacing('horizontal', 24) },
      { id: 'export-drawio', label: 'Export Draw.io XML (.drawio)', category: 'Export', shortcut: 'XML', run: handleExportDrawioXml },
      { id: 'export-mermaid', label: 'Export Mermaid Diagram (.mmd)', category: 'Export', shortcut: 'MMD', run: handleExportMermaid },
      { id: 'copy-mermaid', label: 'Copy Diagram as Mermaid', category: 'Export', shortcut: 'Copy', run: () => { void handleCopyMermaid(); } },
      { id: 'export-workshop-report', label: 'Export Workshop Action Report (.md)', category: 'Export', shortcut: 'Report', run: handleExportWorkshopReportMd },
      { id: 'export-md', label: 'Export Executive Specification (.md)', category: 'Export', shortcut: 'MD', run: handleExportMarkdownSpec },
      { id: 'export-json', label: 'Export Compatible JSON v2 (.excalidraw)', category: 'Export', shortcut: 'JSON', run: handleExportJSON },
      { id: 'export-svg', label: 'Export Vector SVG', category: 'Export', shortcut: 'SVG', run: handleExportSVG },
      { id: 'export-deck', label: 'Export Slide Deck (PDF / Slides)', category: 'Export', shortcut: 'PDF', run: handleExportDeck },
      { id: 'history', label: 'Open Version History & Visual Diff', category: 'Workflow', shortcut: 'History', run: () => setShowHistoryDrawer(true) },
      { id: 'share', label: 'Share & Zero-Server Link', category: 'Export', shortcut: 'Share', run: () => setShowShareModal(true) },
      { id: 'workspace', label: 'Back to Calque Workspace', category: 'Navigation', shortcut: '⌥2', run: onBackToWorkspace },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [linkedFile, historyCheckpoints, scene.appState.zenModeEnabled, effectiveTheme, selectedIds]
  );

  const sceneAnalytics = useMemo(() => computeSceneAnalytics(visibleElements), [visibleElements]);
  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(
    timerSeconds % 60
  ).padStart(2, '0')}`;

  const isDark = effectiveTheme === 'dark';

  const gridBadgeLabel: Record<CanvasGridStyle, string> = {
    grid: 'Square',
    blueprint: 'Blueprint',
    dots: 'Dots',
    isometric: 'Iso',
    none: 'None',
  };

  const focusElementInViewport = (el: ExcalidrawElement) => {
    const container = containerRef.current;
    if (!container) return;
    const b = getNormalizedBounds(el);
    const zoom = scene.appState.zoom;
    animateViewportTo(
      container.clientWidth / 2 - b.centerX * zoom,
      container.clientHeight / 2 - b.centerY * zoom,
      zoom
    );
  };

  const renderLayerIcon = (type: ElementType) => {
    switch (type) {
      case 'rectangle':
        return <IconRect className="w-3.5 h-3.5" />;
      case 'diamond':
        return <IconDiamond className="w-3.5 h-3.5" />;
      case 'ellipse':
        return <IconEllipse className="w-3.5 h-3.5" />;
      case 'arrow':
        return <IconArrow className="w-3.5 h-3.5" />;
      case 'line':
        return <IconLine className="w-3.5 h-3.5" />;
      case 'text':
        return <IconText className="w-3.5 h-3.5" />;
      case 'sticky':
        return <IconSticky className="w-3.5 h-3.5" />;
      case 'frame':
        return <IconFrame className="w-3.5 h-3.5" />;
      case 'image':
        return <IconImage className="w-3.5 h-3.5" />;
      default:
        return <IconPen className="w-3.5 h-3.5" />;
    }
  };

  const zenFadeActive =
    workspaceMode === 'sketch' &&
    zenFocusActive &&
    interaction.type === 'drawing' &&
    !pointerNearEdge;

  const canvasViewportNode = (
    <div
      ref={handleContainerRef}
      className={`relative w-full h-full overflow-hidden ${
        workspaceMode === 'pro' ? 'bg-transparent' : 'bg-[var(--velum-canvas)]'
      }`}
    >
      {/* Interactive Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="velum-studio-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          setHoveredElementId(null);
          setEraserHoverPt(null);
          setEyedropperLoupe(null);
        }}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-velum-library')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={(e) => {
          const raw = e.dataTransfer.getData('application/x-velum-library');
          if (!raw) return;
          e.preventDefault();
          try {
            const payload = JSON.parse(raw) as LibraryDragPayload;
            const dropPt = screenToWorld(e.clientX, e.clientY);
            let created: ExcalidrawElement | null = null;
            if (payload.kind === 'basic') {
              const item = BASIC_FLOWCHART_SHAPES.find((b) => b.id === payload.id);
              if (item) created = createBasicLibraryElement(item, dropPt, effectiveTheme);
            } else if (payload.kind === 'c4') {
              const item = C4_CLOUD_CATALOG.find((c) => c.id === payload.id);
              if (item) created = createArchitectureCardElement(item, dropPt, effectiveTheme);
            } else if (payload.kind === 'connector') {
              const item = CONNECTOR_CATALOG_ITEMS.find((c) => c.id === payload.id);
              if (item) created = createConnectorPresetElement(item, dropPt, effectiveTheme);
            } else if (payload.kind === 'scratchpad') {
              const item = scratchpadItems.find((s) => s.id === payload.id);
              if (item) {
                created = createExcalidrawElement({
                  ...item.element,
                  id: undefined,
                  x: Math.round(dropPt.x - item.element.width / 2),
                  y: Math.round(dropPt.y - item.element.height / 2),
                });
              }
            } else if (payload.kind === 'sketch-callout') {
              if (payload.id === 'speech') {
                created = createSpeechBubbleElement(dropPt, effectiveTheme);
              } else if (payload.id === 'thought') {
                created = createThoughtCloudElement(dropPt, effectiveTheme);
              } else if (payload.id === 'bracket') {
                created = createHandDrawnBracketElement(dropPt, effectiveTheme);
              } else if (payload.id === 'divider') {
                created = createDividerLineElement(dropPt, effectiveTheme);
              } else if (payload.id === 'index') {
                created = createIndexCardElement(dropPt, effectiveTheme);
              } else if (payload.id === 'storyboard') {
                created = createStoryboardFrameElement(dropPt, effectiveTheme);
              }
            } else if (payload.kind === 'sketch-wireframe') {
              const item = SKETCH_WIREFRAME_CATALOG.find((w) => w.id === payload.id);
              if (item) {
                created = createWireframeKitElement(item.id, dropPt, sceneRef.current.elements, effectiveTheme, roughness);
              }
            }
            if (created) {
              commitElements([...sceneRef.current.elements, created], true, 'Drop Library Item');
              setSelectedIds([created.id]);
              setTool('selection');
              triggerToast(`Placed ${created.text || created.type}`);
            }
          } catch {
            // ignore invalid payload
          }
        }}
        onTouchStart={(e) => {
          const count = e.touches.length;
          if (longPressTimerRef.current) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
          if (count === 2) {
            // Native 2-finger pinch-to-zoom + simultaneous 2-finger pan
            cancelSpringViewport();
            setInteraction({ type: 'idle' });
            setDraftElement(null);
            const t1 = e.touches[0];
            const t2 = e.touches[1];
            const rect = canvasRef.current?.getBoundingClientRect();
            const ox = rect?.left ?? 0;
            const oy = rect?.top ?? 0;
            const curr = sceneRef.current.appState;
            pinchGestureRef.current = {
              startTouches: {
                x1: t1.clientX - ox,
                y1: t1.clientY - oy,
                x2: t2.clientX - ox,
                y2: t2.clientY - oy,
              },
              startViewport: { zoom: curr.zoom, scrollX: curr.scrollX, scrollY: curr.scrollY },
            };
          } else {
            pinchGestureRef.current = null;
          }
          if (count === 1) {
            const t = e.touches[0];
            touchTapRef.current = {
              maxTouches: 1,
              startTime: performance.now(),
              startX: t.clientX,
              startY: t.clientY,
              moved: false,
            };
            // Pillar 7: 420ms stationary touch hold opens Radial Quick Menu on hit shape
            const sx = t.clientX;
            const sy = t.clientY;
            longPressTimerRef.current = window.setTimeout(() => {
              const info = touchTapRef.current;
              if (!info || info.moved || info.maxTouches !== 1) return;
              const wp = screenToWorld(sx, sy);
              const hit = [...visibleElements]
                .reverse()
                .find((el) => hitTestElement(el, wp, 14 / sceneRef.current.appState.zoom, visibleElements));
              if (hit) {
                setSelectedIds([hit.id]);
                setRadialMenu({ screenX: sx, screenY: sy, elementId: hit.id });
              }
            }, 420);
          } else if (touchTapRef.current) {
            touchTapRef.current.maxTouches = Math.max(touchTapRef.current.maxTouches, count);
          } else {
            touchTapRef.current = {
              maxTouches: count,
              startTime: performance.now(),
              startX: e.touches[0]?.clientX ?? 0,
              startY: e.touches[0]?.clientY ?? 0,
              moved: false,
            };
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchGestureRef.current) {
            const t1 = e.touches[0];
            const t2 = e.touches[1];
            const rect = canvasRef.current?.getBoundingClientRect();
            const ox = rect?.left ?? 0;
            const oy = rect?.top ?? 0;
            const nextVp = computeTwoFingerPinchViewport(
              pinchGestureRef.current.startTouches,
              {
                x1: t1.clientX - ox,
                y1: t1.clientY - oy,
                x2: t2.clientX - ox,
                y2: t2.clientY - oy,
              },
              pinchGestureRef.current.startViewport
            );
            applyLiveScenePatch({
              appState: {
                ...sceneRef.current.appState,
                ...nextVp,
              },
            });
            if (touchTapRef.current) touchTapRef.current.moved = true;
            return;
          }
          const info = touchTapRef.current;
          if (!info) return;
          const t = e.touches[0];
          if (t && Math.hypot(t.clientX - info.startX, t.clientY - info.startY) > 12) {
            info.moved = true;
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
          }
        }}
        onTouchEnd={(e) => {
          if (longPressTimerRef.current) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
          if (e.touches.length < 2 && pinchGestureRef.current) {
            pinchGestureRef.current = null;
            flushLiveSceneToParent();
          }
          if (e.touches.length === 0 && touchTapRef.current) {
            const { maxTouches, startTime, moved } = touchTapRef.current;
            const elapsed = performance.now() - startTime;
            touchTapRef.current = null;
            if (!moved && elapsed < 320) {
              if (maxTouches === 2) {
                handleUndo();
                triggerToast('Two-finger tap: Undo');
              } else if (maxTouches >= 3) {
                handleRedo();
                triggerToast('Three-finger tap: Redo');
              }
            }
          }
        }}
        style={{ cursor: formatPainterStyle ? 'copy' : canvasCursor }}
        className="block w-full h-full touch-none"
      />

      {/* Corner Registration Marks Overlay (zero hazy scrim over canvas) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 z-[1] hidden sm:block opacity-30"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="absolute top-0 left-0">
          <path d="M1 12V3L3 1H12" stroke="var(--velum-ink-frame)" strokeWidth="1.2" />
        </svg>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="absolute top-0 right-0">
          <path d="M2 1H11L13 3V12" stroke="var(--velum-ink-frame)" strokeWidth="1.2" />
        </svg>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="absolute bottom-0 left-0">
          <path d="M1 2V11L3 13H12" stroke="var(--velum-ink-frame)" strokeWidth="1.2" />
        </svg>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="absolute bottom-0 right-0">
          <path d="M13 2V11L11 13H2" stroke="var(--velum-ink-frame)" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Zero-Jump World-Transformed Rich Text Inline Editor */}
      {editingTarget && editingScreenPos && (
        <RichCanvasTextEditor
          element={editingTarget}
          slot={editingTextSlot}
          value={editingText}
          zoom={scene.appState.zoom}
          scrollX={scene.appState.scrollX}
          scrollY={scene.appState.scrollY}
          theme={effectiveTheme}
          canvasSurfaceBg={
            scene.appState.viewBackgroundColor ||
            (effectiveTheme === 'dark' ? '#0D1017' : '#F7F8FA')
          }
          mentionCandidates={[
            ...(currentUserName ? [{ name: currentUserName, color: '#4F46E5' }] : []),
            ...remotePeers.map((p) => ({ name: p.name, color: p.color })),
            { name: 'Maya Chen', role: 'Product Lead', color: '#059669' },
            { name: 'Alex Rivera', role: 'Design Lead', color: '#D97706' },
            { name: 'Priya Nair', role: 'Engineering', color: '#0284C7' },
            { name: 'Devon Brooks', role: 'Research', color: '#DB2777' },
          ].filter(
            (cand, idx, arr) =>
              cand.name &&
              cand.name !== 'Local Creator' &&
              arr.findIndex((o) => o.name.toLowerCase() === cand.name.toLowerCase()) === idx
          )}
          textAreaRef={textAreaRef}
          selectionSnapshotRef={selectionSnapshotRef}
          editingJustStartedRef={editingJustStartedRef}
          onChangeValue={handleLiveInlineTextChange}
          onApplyInlineFormatShortcut={(kind) => handleApplyInlineFormat(kind)}
          onOpenLinkPrompt={() => setLinkPromptSignal((n) => n + 1)}
          onCommit={commitInlineText}
          onCancel={commitInlineText}
          onTriggerFlowOrSlash={(raw) => {
            const trimmedText = raw.trim();
            if (looksLikeFlowSyntax(trimmedText)) {
              const originPt = getNormalizedBounds(editingTarget);
              const flowEls = parseTypeToFlowSyntax(
                trimmedText,
                { x: originPt.centerX, y: originPt.centerY },
                effectiveTheme
              );
              if (flowEls.length > 0) {
                const withoutOrigin = sceneRef.current.elements.filter((el) => el.id !== editingTarget.id);
                commitElements([...withoutOrigin, ...flowEls], true, 'Type-to-Flow');
                setSelectedIds(flowEls.map((el) => el.id));
                setEditingElementId(null);
                setEditingText('');
                triggerToast(`Built ${flowEls.filter((el) => el.type !== 'arrow').length}-step flow diagram`);
                return true;
              }
            }
            if (trimmedText.startsWith('/')) {
              const originPt = getNormalizedBounds(editingTarget);
              const parsedSlash = parseSlashCommand(
                trimmedText,
                { x: originPt.centerX, y: originPt.centerY },
                effectiveTheme
              );
              if (parsedSlash) {
                const withoutOrigin = sceneRef.current.elements.filter((el) => el.id !== editingTarget.id);
                commitElements([...withoutOrigin, ...parsedSlash.elements], true, parsedSlash.command.label);
                setSelectedIds(parsedSlash.elements.map((el) => el.id));
                setEditingElementId(null);
                setEditingText('');
                triggerToast(`Inserted ${parsedSlash.command.label}`);
                return true;
              }
            }
            return false;
          }}
          onTriggerSpawnRight={(sourceId) => {
            const src = sceneRef.current.elements.find((el) => el.id === sourceId && !el.isDeleted);
            if (
              workspaceMode === 'workshop' &&
              src &&
              (src.mindmapParentId || getMindMapDescendantIds(sceneRef.current.elements, src.id).size > 0)
            ) {
              handleSpawnMindmapForId(sourceId, 'child');
            } else {
              handleDirectionalSpawn(sourceId, 'right');
            }
          }}
          onTriggerSiblingSticky={workspaceMode === 'workshop' ? handleTriggerSiblingSticky : undefined}
        />
      )}

      {/* Floating Rich Text Formatting Bar (Zero-Blur above active text editor) */}
      {editingTarget && editingTarget.type !== 'frame' && !isPresenting && (() => {
        const eb = getNormalizedBounds(editingTarget);
        const anchorBase =
          editingTarget.type === 'arrow' || editingTarget.type === 'line'
            ? (() => {
                const lp = computePointOnConnector(editingTarget);
                return { minX: lp.x - 56, minY: lp.y - 18, maxX: lp.x + 56, maxY: lp.y + 18, centerX: lp.x };
              })()
            : eb;
        const tlScreen = worldToScreen({ x: anchorBase.minX, y: anchorBase.minY });
        const brScreen = worldToScreen({ x: anchorBase.maxX, y: anchorBase.maxY });
        return (
          <FloatingTextToolbar
            element={editingTarget}
            isEditing
            activeTextValue={editingText}
            anchorBoundsScreen={{
              minX: Math.min(tlScreen.x, brScreen.x),
              minY: Math.min(tlScreen.y, brScreen.y),
              maxX: Math.max(tlScreen.x, brScreen.x),
              maxY: Math.max(tlScreen.y, brScreen.y),
              centerX: (tlScreen.x + brScreen.x) / 2,
            }}
            viewportWidth={viewportSize.width}
            viewportHeight={viewportSize.height}
            minLeftOffset={workspaceMode === 'sketch' ? 272 : 12}
            maxRightInset={12}
            linkPromptOpenSignal={linkPromptSignal}
            onPatchElement={(patch) => applyPropertyToSelected(patch)}
            onApplyInlineFormat={handleApplyInlineFormat}
            onToggleListPrefix={handleToggleListPrefix}
            onToggleHeading={handleToggleHeading}
            onSaveSelectionSnapshot={() => {
              const ta = textAreaRef.current;
              if (ta) {
                selectionSnapshotRef.current = {
                  start: ta.selectionStart ?? editingText.length,
                  end: ta.selectionEnd ?? editingText.length,
                };
              }
            }}
            onRestoreEditorFocus={() => textAreaRef.current?.focus()}
          />
        );
      })()}

      {/* Safe Clickable Link Preview Chip (opens validated https:// links declaratively) */}
      {activeLinkPreview && !editingElementId && (
        <div
          data-testid="rich-link-preview-chip"
          style={{
            left: `${Math.max(12, Math.min(viewportSize.width - 260, activeLinkPreview.screenX))}px`,
            top: `${Math.max(12, Math.min(viewportSize.height - 64, activeLinkPreview.screenY))}px`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="oc-floating-paper !rounded-full absolute z-40 px-3 py-1.5 flex items-center gap-2 text-[12px]"
        >
          <a
            href={activeLinkPreview.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--velum-accent)] underline font-medium max-w-[210px] truncate"
          >
            {activeLinkPreview.url}
          </a>
          <button
            type="button"
            aria-label="Dismiss link preview"
            onClick={() => setActiveLinkPreview(null)}
            className="w-5 h-5 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-muted)] cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Inline / Standalone Canvas Slash Command & Flow Shorthand Palette */}
      {editingTarget && editingScreenPos && (editingText.trim().startsWith('/') || looksLikeFlowSyntax(editingText)) && (
        <CanvasSlashMenu
          mode="inline"
          anchorX={editingScreenPos.x}
          anchorY={
            editingScreenPos.y +
            Math.max(54, getNormalizedBounds(editingTarget).height * scene.appState.zoom) +
            8
          }
          viewportWidth={viewportSize.width}
          viewportHeight={viewportSize.height}
          inlineText={editingText}
          onSelectCommand={(commandId, rawArgs) => {
            if (commandId === 'template') {
              const withoutOrigin = sceneRef.current.elements.filter((el) => el.id !== editingTarget.id);
              commitElements(withoutOrigin, false);
              setEditingElementId(null);
              setEditingText('');
              if (onOpenTemplateStudio) {
                onOpenTemplateStudio({ mode: 'insert' });
              } else {
                onOpenNewCanvasModal?.();
              }
              return;
            }
            const originPt = getNormalizedBounds(editingTarget);
            const built = buildSlashCommandElements(
              commandId,
              { x: originPt.centerX, y: originPt.centerY },
              rawArgs,
              effectiveTheme
            );
            const withoutOrigin = sceneRef.current.elements.filter((el) => el.id !== editingTarget.id);
            commitElements([...withoutOrigin, ...built], true, `Insert /${commandId}`);
            setSelectedIds(built.map((el) => el.id));
            setEditingElementId(null);
            setEditingText('');
            triggerToast(`Inserted /${commandId}`);
          }}
          onSpawnFlowChain={(flowText) => {
            const originPt = getNormalizedBounds(editingTarget);
            const built = parseTypeToFlowSyntax(
              flowText,
              { x: originPt.centerX, y: originPt.centerY },
              effectiveTheme
            );
            if (built.length > 0) {
              const withoutOrigin = sceneRef.current.elements.filter((el) => el.id !== editingTarget.id);
              commitElements([...withoutOrigin, ...built], true, 'Type-to-Flow');
              setSelectedIds(built.map((el) => el.id));
              setEditingElementId(null);
              setEditingText('');
              triggerToast(`Built ${built.filter((e) => e.type !== 'arrow').length}-step flow diagram`);
            }
          }}
          onClose={() => {
            setEditingElementId(null);
            setEditingText('');
          }}
        />
      )}

      {slashMenuOpenPos && !editingTarget && (
        <CanvasSlashMenu
          mode="standalone"
          anchorX={slashMenuOpenPos.screenX}
          anchorY={slashMenuOpenPos.screenY}
          viewportWidth={viewportSize.width}
          viewportHeight={viewportSize.height}
          onSelectCommand={(commandId, rawArgs) => {
            if (commandId === 'template') {
              setSlashMenuOpenPos(null);
              if (onOpenTemplateStudio) {
                onOpenTemplateStudio({ mode: 'insert' });
              } else {
                onOpenNewCanvasModal?.();
              }
              return;
            }
            const built = buildSlashCommandElements(
              commandId,
              slashMenuOpenPos.worldPt,
              rawArgs,
              effectiveTheme
            );
            commitElements([...sceneRef.current.elements, ...built], true, `Insert /${commandId}`);
            setSelectedIds(built.map((el) => el.id));
            setSlashMenuOpenPos(null);
            triggerToast(`Inserted /${commandId}`);
          }}
          onSpawnFlowChain={(flowText) => {
            const built = parseTypeToFlowSyntax(
              flowText,
              slashMenuOpenPos.worldPt,
              effectiveTheme
            );
            if (built.length > 0) {
              commitElements([...sceneRef.current.elements, ...built], true, 'Type-to-Flow');
              setSelectedIds(built.map((el) => el.id));
              setSlashMenuOpenPos(null);
              triggerToast(`Built ${built.filter((e) => e.type !== 'arrow').length}-step flow diagram`);
            }
          }}
          onClose={() => setSlashMenuOpenPos(null)}
        />
      )}

      {/* Rotation Angle Live Readout */}
      {rotationReadout !== null && selectedElements.length > 0 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 px-2.5 py-1 rounded-md bg-[var(--velum-ink)] text-[var(--velum-surface)] text-xs font-mono-tabular shadow-md">
          {rotationReadout}°
        </div>
      )}

      {/* Corner-Pinned Canvas Comment Thread Markers */}
      {!scene.appState.zenModeEnabled &&
        scene.comments.map((cmt, idx) => {
          const hostEl = cmt.anchoredElementId
            ? visibleElements.find((e) => e.id === cmt.anchoredElementId)
            : null;
          const worldPin = hostEl
            ? (() => {
                const hb = getNormalizedBounds(hostEl);
                return { x: hb.minX + 6, y: hb.minY + 6 };
              })()
            : { x: cmt.x, y: cmt.y };
          const pos = worldToScreen(worldPin);
          const firstAuthor = cmt.messages[0]?.author || 'Y';
          const initial = firstAuthor.trim().charAt(0).toUpperCase() || String(idx + 1);
          const rightReserved = showCommentsDrawer ? 372 : 24;
          const openLeft = pos.x + 312 > viewportSize.width - rightReserved;
          const openUp = pos.y + 300 > viewportSize.height - 28;
          return (
            <div
              key={cmt.id}
              data-testid={`canvas-comment-pin-${cmt.id}`}
              style={{ left: pos.x, top: pos.y }}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setActiveCommentId(activeCommentId === cmt.id ? null : cmt.id)}
                aria-label={`Open comment thread ${idx + 1}`}
                title={cmt.anchoredLabel ? `Comment on ${cmt.anchoredLabel}` : `Comment #${idx + 1}`}
                className={`w-[26px] h-[26px] rounded-full flex items-center justify-center text-[11px] font-bold shadow-md border-2 border-[var(--velum-surface)] transition-transform hover:scale-110 cursor-pointer ${
                  cmt.resolved
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                }`}
              >
                {cmt.resolved ? <IconCheck className="w-3.5 h-3.5" /> : initial}
              </button>

              {activeCommentId === cmt.id && (
                <div
                  data-testid="canvas-comment-popover"
                  className={`absolute z-30 ${openUp ? 'bottom-full mb-2' : 'top-full mt-2'} ${
                    openLeft ? 'right-0' : 'left-0'
                  } w-[min(18.5rem,calc(100vw-2rem))] oc-floating-paper oc-popover-panel !rounded-[18px] p-3 text-left`}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--velum-border)]">
                    <div className="min-w-0">
                      <span className="text-[12px] font-semibold text-[var(--velum-ink)] block truncate">
                        {cmt.anchoredLabel || `Thread #${idx + 1}`}
                      </span>
                      <span className="text-[11px] text-[var(--velum-ink-muted)]">
                        {cmt.resolved ? 'Resolved' : 'Open review thread'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleResolveComment(cmt.id)}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink-secondary)] cursor-pointer"
                      >
                        {cmt.resolved ? 'Reopen' : 'Resolve'}
                      </button>
                      <button
                        type="button"
                        aria-label="Delete comment thread"
                        title="Delete comment thread"
                        onClick={() => handleDeleteComment(cmt.id)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Close comment thread"
                        onClick={() => setActiveCommentId(null)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                      >
                        <IconClose className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-32 overflow-y-auto velum-thin-scroll pr-0.5">
                    {cmt.messages.map((m) => (
                      <div key={m.id} className="text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--velum-ink)]">{m.author}</span>
                          <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">{m.timestamp}</span>
                        </div>
                        <p className="text-[var(--velum-ink-secondary)] mt-0.5 leading-relaxed">{m.text}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[var(--velum-border)] flex items-center gap-1 flex-wrap">
                    {COMMENT_REACTION_EMOJIS.map((emoji) => {
                      const users = cmt.reactions?.[emoji] || [];
                      const reacted = users.includes(currentUserName);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          data-testid={`comment-popover-react-${emoji}`}
                          onClick={() => handleToggleCommentReaction(cmt.id, emoji)}
                          className={`h-6 px-2 rounded-full text-[11px] inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                            reacted
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:border-[var(--velum-border-strong)]'
                          }`}
                        >
                          <span>{emoji}</span>
                          {users.length > 0 && (
                            <span className="font-mono-tabular text-[11px]">{users.length}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddReply(cmt.id);
                    }}
                    className="mt-2.5 flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={newCommentReply}
                      onChange={(e) => setNewCommentReply(e.target.value)}
                      placeholder="Reply to thread..."
                      className="flex-1 text-[12px] px-3 py-1.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer"
                    >
                      Send
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}

      {/* Real WebSocket Remote Collaborator Cursors (strictly filtering local/stray artifacts) */}
      {remotePeers
        .filter(
          (peer) =>
            (peer.x !== 0 || peer.y !== 0) &&
            peer.name !== 'Local Creator' &&
            peer.name !== 'You' &&
            peer.name !== currentUserName
        )
        .map((peer) => {
        const pos = worldToScreen({ x: peer.x, y: peer.y });
        return (
          <div
            key={peer.clientId}
            style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
            className="absolute top-0 left-0 z-20 pointer-events-none transition-transform duration-75"
          >
            <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
              <path
                d="M1 1L6.5 16L9.5 9.8L16 6.8L1 1Z"
                fill={peer.color}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </svg>
            <span
              style={{ backgroundColor: peer.color }}
              className="ml-3 -mt-1 inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold text-white shadow-sm whitespace-nowrap"
            >
              {peer.name}
            </span>
            {remoteCursorChats[peer.clientId]?.text && Date.now() < remoteCursorChats[peer.clientId].expiresAt && (
              <div
                data-testid={`remote-cursor-chat-${peer.clientId}`}
                className="absolute bottom-6 left-2 px-2.5 py-1 rounded-2xl bg-slate-900 border border-slate-700/80 text-white text-[11px] font-medium shadow-lg max-w-[220px] break-words whitespace-normal pointer-events-none animate-in fade-in zoom-in-95 duration-150"
              >
                {remoteCursorChats[peer.clientId].text}
              </div>
            )}
          </div>
        );
      })}

      {/* Canvas Rulers Overlay */}
      <CanvasRulersOverlay
        visible={showRulers && !isPresenting && !scene.appState.zenModeEnabled}
        zoom={scene.appState.zoom}
        scrollX={scene.appState.scrollX}
        scrollY={scene.appState.scrollY}
        viewportWidth={viewportSize.width}
        viewportHeight={viewportSize.height}
        guides={activeGuides}
        onAddGuide={handleAddGuide}
        onMoveGuide={handleMoveGuide}
        onRemoveGuide={handleRemoveGuide}
      />

      {/* Contextual Selection Quick Bar (suppressed in Sketch mode where Excalidraw inspector owns styling) */}
      {workspaceMode !== 'sketch' &&
        !isPresenting &&
        !customerReviewMode &&
        !scene.appState.viewModeEnabled &&
        !scene.appState.zenModeEnabled &&
        !editingElementId &&
        !editingTableCell &&
        interaction.type === 'idle' &&
        selectedElements.length > 0 && (() => {
          const selB = getSelectionBounds(visibleElements, selectedIds);
          if (!selB) return null;
          const topCenterScreen = worldToScreen({ x: selB.centerX, y: selB.minY });
          return (
            <SelectionQuickBar
              selectedElements={selectedElements}
              screenX={topCenterScreen.x}
              screenY={Math.max(12, topCenterScreen.y - (workspaceMode === 'workshop' ? 60 : 52))}
              viewportWidth={viewportSize.width}
              minLeftOffset={12}
              workspaceMode={workspaceMode}
              theme={effectiveTheme}
              onAutoClusterStickies={handleAutoClusterStickies}
              onClusterStickiesBy={handleClusterStickiesBy}
              onSummarizeWorkshop={handleSummarizeWorkshop}
              onRunSelectionAiAction={handleRunSelectionAiAction}
              aiActionLoading={selectionAiLoading}
              onSelectStickyPalette={handleSelectStickyPalette}
              onSelectSectionPalette={handleSelectSectionPalette}
              onSetFontFamily={(family) => {
                setFontFamily(family);
                applyPropertyToSelected({ fontFamily: family });
              }}
              onToggleStickySize={handleToggleStickySize}
              onToggleStickyAuthor={handleToggleStickyAuthor}
              onWrapInSection={handleWrapSelectionInSection}
              onToggleSectionCollapsed={handleToggleSectionCollapsed}
              onCopySectionLink={handleCopySectionLink}
              onRebalanceMindMap={handleRebalanceMindMap}
              onToggleMindMapCollapse={handleToggleMindMapCollapse}
              hasMindMapChildren={
                selectedElements.length === 1 &&
                getMindMapDescendantIds(scene.elements, selectedElements[0].id).size > 0
              }
              onChangeCodeLanguage={(lang) => {
                applyPropertyToSelected({ codeLanguage: lang });
                triggerToast(`Code language → ${lang}`);
              }}
              onRichTableAction={handleRichTableAction}
              onTidyGrid={handleTidyGrid}
              onSyncToIssueTracker={() => setShowIssueSyncModal(true)}
              facilitatorMode={facilitatorMode}
              onToggleFacilitatorLock={handleToggleFacilitatorLockSelected}
              onConvertStickiesToTable={handleConvertStickiesToTable}
              onConvertTableToStickies={handleConvertTableToStickies}
              onAddKanbanCard={handleAddKanbanCard}
              onSetKanbanWipLimit={handleSetKanbanWipLimit}
              onOpenEstimationModal={(tab) => setEstimationModalState({ open: true, tab: tab || 'poker' })}
              onTimelineAction={handleTimelineAction}
              onUpdateTableFilter={handleUpdateTableFilter}
              onExportWireframeCode={() => {
                const targetEls = selectedElements.length > 0 ? selectedElements : visibleElements;
                const compiled = compileWireframeElementsToReactTailwind(targetEls, scene.title, {
                  theme: effectiveTheme,
                });
                setWireframeExportElements(targetEls);
                setCompiledWireframeCode(compiled);
              }}
              recognizedShapeLabel={
                recognizedShape && selectedIds.length === 1 && selectedIds[0] === recognizedShape.sourceId
                  ? recognizedShape.result.label
                  : null
              }
              onConvertRecognizedShape={handleConvertRecognizedShape}
              onOpenColorStudio={(m) => setColorStudioMode(m)}
              onSetTextAlign={(al) => {
                setTextAlign(al);
                applyPropertyToSelected({ textAlign: al });
              }}
              onCycleArrowRouting={(routing) => {
                setArrowRouting(routing);
                applyPropertyToSelected({ arrowRouting: routing });
              }}
              onCycleStartArrowhead={(head) => applyPropertyToSelected({ startArrowhead: head })}
              onCycleEndArrowhead={(head) => applyPropertyToSelected({ endArrowhead: head })}
              onPatchConnectorCardinality={(patch) => applyPropertyToSelected(patch)}
              onToggleAnimatedFlow={() =>
                applyPropertyToSelected({ animatedFlow: !selectedElements[0]?.animatedFlow })
              }
              onSpawnMindmapChild={() => handleSpawnMindmap('child')}
              onFlip={handleFlipSelected}
              onDuplicate={handleDuplicateSelected}
              onToggleLock={handleToggleLockSelected}
              onCopyPNG={() =>
                void handleCopyPNG({
                  region: 'selection',
                  scale: 2,
                  padding: 24,
                  transparent: false,
                })
              }
              onDelete={handleDeleteSelected}
              onTableAction={handleTableAction}
              onEditErdTable={(elId) => setEditingErdTableId(elId)}
              onBlastRadius={(elId) => {
                setArchBlastRadiusFocusId(elId);
                const res = computeBlastRadius(allPageElements, elId);
                triggerToast(
                  res
                    ? `Blast radius: ${res.upstreamList.length} upstream · ${res.downstreamList.length} downstream`
                    : 'Computed Blast Radius'
                );
              }}
              formatPainterArmed={Boolean(formatPainterStyle)}
              onToggleFormatPainter={handleToggleFormatPainter}
              onUntangleSelection={() => handleUntangleBoard('LR', true)}
              onSwapSelectedPair={handleSwapSelectedPair}
              onPreviewConnectorStyle={setPreviewConnectorPatch}
              onFilterSelection={(kind: SelectionFilterKind) => {
                const nextIds = filterSelectionByCategory(selectedElements, kind);
                setSelectedIds(nextIds);
                triggerToast(`Narrowed selection to ${nextIds.length} ${kind}`);
              }}
              onVoteElement={
                workspaceMode === 'workshop' && votingSession.active
                  ? (elId, delta) => handleCastDotVote(elId, delta < 0 ? -1 : 1)
                  : undefined
              }
              votingBlindMode={votingSession.blindMode}
              myVotesByElement={votingSession.myVotesByElement}
              pages={boardPages}
              bookmarks={scene.bookmarks || []}
              onSetElementLinkTarget={(elId, linkTarget) => {
                const next = sceneRef.current.elements.map((el) =>
                  el.id === elId ? { ...el, linkTarget, version: el.version + 1 } : el
                );
                commitElements(next, true, linkTarget ? `Link → ${linkTarget.label}` : 'Unlink Card');
                triggerToast(linkTarget ? `Linked card to "${linkTarget.label}"` : 'Removed card link');
              }}
              onBringToFront={() => handleReorderLayer('front')}
              onSendToBack={() => handleReorderLayer('back')}
              onToggleGroup={handleGroupToggle}
              onAlign={handleAlign}
              onDistribute={handleDistribute}
              onMatchSize={handleMatchSize}
              onUniformSpacing={handleUniformSpacing}
              onSelectSimilar={handleSelectSimilar}
              onToggleBold={() => {
                const nextW = selectedElements[0]?.fontWeight === 'bold' ? 'normal' : 'bold';
                applyPropertyToSelected({ fontWeight: nextW });
              }}
              onStepFontSize={(delta) => {
                const cur = Math.round(
                  selectedElements[0]?.fontSize || (selectedElements[0]?.type === 'text' ? 20 : 15)
                );
                const next = Math.max(12, Math.min(64, cur + delta));
                setFontSize(next);
                applyPropertyToSelected({ fontSize: next });
              }}
              onSwitchShapeType={(target) => {
                const patch: Partial<ExcalidrawElement> =
                  target === 'pill'
                    ? { type: 'rectangle', shapeVariant: undefined, borderRadius: 32, roundness: true }
                    : target === 'cylinder'
                    ? { type: 'rectangle', shapeVariant: 'cylinder', borderRadius: 10 }
                    : target === 'cloud'
                    ? { type: 'rectangle', shapeVariant: 'cloud' }
                    : target === 'sticky'
                    ? {
                        type: 'sticky',
                        shapeVariant: undefined,
                        backgroundColor: '#FEF3C7',
                        strokeColor: '#FDE68A',
                        textColor: '#1F2937',
                        borderRadius: 4,
                      }
                    : { type: target, shapeVariant: undefined, borderRadius: target === 'rectangle' ? 6 : undefined };
                applyPropertyToSelected(patch);
                triggerToast(`Converted to ${target}`);
              }}
              creativeProMode={creativeProMode}
              onBooleanOp={handleBooleanOp}
              onOpenCoDirector={() => setShowCoDirectorModal(true)}
              onOpenMotionTimeline={() => setShowMotionTimeline(true)}
              onEditBezierNodes={handleToggleEditBezierNodes}
              isEditingBezier={Boolean(editingBezierId && selectedElements[0]?.id === editingBezierId)}
              onJumpToPortalSource={(sid) => onSwitchScene?.(sid)}
            />
          );
        })()}

      {/* Pinned Architecture Audit Severity Badges & Suggested Fix Popover */}
      {!isPresenting &&
        !scene.appState.zenModeEnabled &&
        auditFindings
          .filter((f) => !f.dismissed)
          .map((finding) => {
            const targetEl = visibleElements.find((el) => el.id === finding.nodeId);
            if (!targetEl) return null;
            const b = getNormalizedBounds(targetEl);
            const anchor = worldToScreen({ x: b.maxX, y: b.minY });
            if (
              anchor.x < -40 ||
              anchor.y < -40 ||
              anchor.x > viewportSize.width + 40 ||
              anchor.y > viewportSize.height + 40
            ) {
              return null;
            }
            const isOpen = activeAuditFindingId === finding.id;
            const badgeStyle =
              finding.severity === 'critical'
                ? 'bg-[var(--velum-danger)] text-white border-white/80'
                : finding.severity === 'warning'
                ? 'bg-[var(--velum-brass)] text-white border-white/80'
                : 'bg-[var(--velum-accent-brand)] text-white border-white/80';
            return (
              <div
                key={finding.id}
                style={{ left: `${anchor.x - 14}px`, top: `${anchor.y - 14}px` }}
                className="absolute z-30"
              >
                <button
                  type="button"
                  data-testid={`audit-badge-${finding.id}`}
                  onClick={() => setActiveAuditFindingId(isOpen ? null : finding.id)}
                  title={`${finding.severity.toUpperCase()}: ${finding.title}`}
                  className={`h-6 px-2 rounded-full border shadow-md text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-transform hover:scale-105 ${badgeStyle}`}
                >
                  {finding.severity === 'critical' ? '!' : finding.severity === 'warning' ? '⚠' : 'i'} {finding.severity}
                </button>
                {isOpen && (
                  <div
                    data-testid="audit-finding-popover"
                    className="mt-1.5 w-72 oc-floating-paper oc-popover-panel !rounded-[18px] p-3.5 text-[11.5px] space-y-2.5 z-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--velum-accent)]">
                          {finding.severity} Finding
                        </span>
                        <p className="font-semibold text-[var(--velum-ink)]">{finding.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveAuditFindingId(null)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                    <p className="text-[var(--velum-ink-secondary)] leading-relaxed">{finding.detail}</p>
                    <div className="p-2.5 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink)]">
                      <span className="font-semibold">Fix:</span> {finding.fixLabel}
                    </div>
                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      <button
                        type="button"
                        data-testid="audit-dismiss-btn"
                        onClick={() => {
                          setAuditFindings((prev) =>
                            prev.map((item) => (item.id === finding.id ? { ...item, dismissed: true } : item))
                          );
                          setActiveAuditFindingId(null);
                        }}
                        className="px-3 py-1 rounded-full border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium cursor-pointer"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        data-testid="audit-apply-fix-btn"
                        onClick={() => {
                          const fixed = applyAuditSuggestedFix(finding, sceneRef.current.elements, effectiveTheme);
                          commitElements(fixed.elements, true, `Apply Audit Fix: ${finding.fixLabel}`);
                          setAuditFindings((prev) =>
                            prev.map((item) => (item.id === finding.id ? { ...item, dismissed: true } : item))
                          );
                          setActiveAuditFindingId(null);
                          triggerToast(`Applied suggested fix: ${finding.fixLabel}`);
                        }}
                        className="px-3 py-1 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer"
                      >
                        Apply Suggested Fix
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

      {/* Direct On-Canvas Overlays (Spawn +, Corner Radius, Spacing Bars, Compass, Smart Paste, Radial Menu) */}
      <CanvasDirectOverlays
        selectedElements={selectedElements}
        allVisibleElements={inViewportElements}
        allVisibleCount={visibleElements.length}
        scrollX={scene.appState.scrollX}
        scrollY={scene.appState.scrollY}
        zoom={scene.appState.zoom}
        viewportWidth={viewportSize.width}
        viewportHeight={viewportSize.height}
        isInteracting={interaction.type !== 'idle'}
        isEditingText={editingElementId !== null || editingTableCell !== null}
        isPresenting={isPresenting || (workspaceMode === 'pro' && archMapPresentMode)}
        viewModeEnabled={Boolean(scene.appState.viewModeEnabled) || (workspaceMode === 'pro' && archMapPresentMode)}
        formatPainterArmed={Boolean(formatPainterStyle)}
        formatPainterContinuous={polishPrefs.formatPainterContinuous}
        onToggleFormatPainterContinuous={() =>
          updatePolishPrefs({ formatPainterContinuous: !polishPrefs.formatPainterContinuous })
        }
        onCancelFormatPainter={() => {
          setFormatPainterStyle(null);
          setFormatPainterHoverId(null);
        }}
        onDirectionalSpawn={(sourceId, dir) => {
          if (workspaceMode === 'workshop' && Boolean(armedStamp)) {
            return;
          }
          handleDirectionalSpawn(sourceId, dir);
        }}
        onCornerRadiusLive={handleCornerRadiusLive}
        onCornerRadiusCommit={handleCornerRadiusCommit}
        onUniformSpacingLive={handleUniformSpacingLive}
        onUniformSpacingCommit={handleUniformSpacingCommit}
        onTableEdgeAction={(act) => handleTableAction(act)}
        compass={computeOffCanvasCompass(
          visibleElements,
          scene.appState.scrollX,
          scene.appState.scrollY,
          scene.appState.zoom,
          viewportSize.width,
          viewportSize.height
        )}
        onCompassReturn={(tx, ty) => animateViewportTo(tx, ty)}
        smartPaste={smartPaste}
        onApplySmartPaste={handleApplySmartPaste}
        onDismissSmartPaste={() => setSmartPaste(null)}
        showGhostStarters={false && !ghostStartersDismissed}
        onPickGhostStarter={handlePickGhostStarter}
        activeNudge={activeNudge}
        onDismissNudge={() => setActiveNudge(null)}
        radialMenu={radialMenu}
        onCloseRadialMenu={() => setRadialMenu(null)}
        onRadialAction={handleRadialAction}
        splitCandidateActive={Boolean(splitCandidateArrowId && !dragSwapTargetId)}
        onVoteElement={
          workspaceMode === 'workshop' && votingSession.active
            ? (elId, delta) => handleCastDotVote(elId, delta < 0 ? -1 : 1)
            : undefined
        }
        votingBlindMode={votingSession.blindMode}
        myVotesByElement={votingSession.myVotesByElement}
        onFollowElementLink={(link) => {
          if (link.kind === 'page') {
            handleSelectPage(link.targetId);
            triggerToast(`Jumped to page "${link.label}"`);
          } else {
            const bm = (scene.bookmarks || []).find((b) => b.id === link.targetId);
            if (bm) {
              handleJumpBookmark(bm);
            } else {
              triggerToast(`Saved view "${link.label}" was removed`);
            }
          }
        }}
      />

      {/* Live Web Embeds Layer (YouTube, Figma, Loom, CodePen, HTTPS iframe cards) */}
      <SketchWebEmbedOverlay
        elements={visibleElements}
        selectedIds={selectedIds}
        scrollX={scene.appState.scrollX}
        scrollY={scene.appState.scrollY}
        zoom={scene.appState.zoom}
        isInteracting={interaction.type !== 'idle'}
        onSelectElement={(id) => setSelectedIds([id])}
        onToggleInteractive={(id) => {
          const next = sceneRef.current.elements.map((el) =>
            el.id === id ? { ...el, embedInteractive: !el.embedInteractive } : el
          );
          commitElements(next, false);
        }}
        onEditEmbed={(el) => {
          setEditingEmbedElement(el);
          setShowWebEmbedModal(true);
        }}
        onDeleteElement={handleDeleteElementById}
      />

      {/* Workshop Phase Action Bar (Cluster / Decide quick facilitation workflow strip) */}
      {workspaceMode === 'workshop' &&
        !isPresenting &&
        !customerReviewMode &&
        !scene.appState.zenModeEnabled &&
        (workshopStage === 'cluster' || workshopStage === 'decide') && (
          <div
            data-testid="workshop-phase-action-strip"
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 oc-floating-paper !rounded-full absolute top-3 left-1/2 -translate-x-1/2 z-30"
          >
            {workshopStage === 'cluster' ? (
              <>
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1.5">
                  Cluster
                </span>
                <button
                  type="button"
                  data-testid="workshop-phase-cluster-color"
                  onClick={() => handleClusterStickiesBy('color')}
                  className="h-7 px-3 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                >
                  By Color
                </button>
                <button
                  type="button"
                  data-testid="workshop-phase-cluster-theme"
                  onClick={() => handleClusterStickiesBy('sentiment')}
                  className="h-7 px-3 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                >
                  By Theme
                </button>
                <button
                  type="button"
                  data-testid="workshop-phase-cluster-votes"
                  onClick={() => handleClusterStickiesBy('votes')}
                  className="h-7 px-3 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                >
                  By Votes
                </button>
                <button
                  type="button"
                  data-testid="workshop-phase-summarize-btn"
                  onClick={handleSummarizeWorkshop}
                  className="h-7 px-3 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer transition-colors"
                >
                  Summarize
                </button>
              </>
            ) : (
              <>
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1.5">
                  Decide
                </span>
                <button
                  type="button"
                  data-testid="workshop-phase-dotvote-btn"
                  onClick={handleToggleWorkshopVoting}
                  className={`h-7 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer transition-colors ${
                    votingSession.active
                      ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)]'
                  }`}
                >
                  {votingSession.active ? 'Voting Live' : 'Start Dot-Vote'}
                </button>
                <button
                  type="button"
                  data-testid="workshop-phase-results-btn"
                  onClick={() => setShowVotingResultsModal(true)}
                  className="h-7 px-3 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                >
                  Results
                </button>
                <button
                  type="button"
                  data-testid="workshop-phase-private-btn"
                  disabled={privateBrainstormActive && !facilitatorMode}
                  title={
                    privateBrainstormActive && !facilitatorMode
                      ? 'Only the Facilitator can reveal Blind Brainstorm cards'
                      : privateBrainstormActive
                      ? 'Reveal all masked sticky notes'
                      : 'Blur teammates’ sticky notes (Blind Brainstorm)'
                  }
                  onClick={handleTogglePrivateBrainstorm}
                  className={`h-7 px-3 rounded-full text-[11.5px] font-medium transition-colors ${
                    privateBrainstormActive && !facilitatorMode
                      ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] opacity-60 cursor-not-allowed'
                      : 'bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink)] cursor-pointer'
                  }`}
                >
                  {privateBrainstormActive ? 'Reveal Cards' : 'Blur Cards'}
                </button>
              </>
            )}
          </div>
        )}

      {/* Rising Emote Burst Overlay (Universal across modes) */}
      {emoteBursts.length > 0 && (
        <div
          aria-hidden="true"
          data-testid="workshop-emote-burst-layer"
          className="pointer-events-none absolute inset-0 overflow-hidden z-40"
        >
          {emoteBursts.map((p) => (
            <span
              key={p.id}
              style={{
                left: `${p.leftPct}%`,
                bottom: '96px',
                ['--emote-drift' as string]: `${p.driftPx}px`,
              }}
              className="absolute text-[28px] select-none velum-emote-rise drop-shadow-sm"
            >
              {p.emoji}
            </span>
          ))}
        </div>
      )}

      {/* Celebratory Confetti Burst Overlay (Dot-Voting Results Reveal) */}
      {confettiBursts.length > 0 && (
        <div
          aria-hidden="true"
          data-testid="workshop-confetti-layer"
          className="pointer-events-none absolute inset-0 overflow-hidden z-45"
        >
          {confettiBursts.map((c) => (
            <span
              key={c.id}
              style={{
                left: `${c.leftPct}%`,
                top: '18%',
                backgroundColor: c.color,
                animationDelay: `${c.delayMs}ms`,
                ['--emote-drift' as string]: `${c.dx}px`,
                transform: `rotate(${c.rot}deg)`,
              }}
              className="absolute w-2.5 h-3.5 rounded-[2px] velum-emote-rise shadow-xs"
            />
          ))}
        </div>
      )}

      {/* Ephemeral Local Cursor Chat Speech Bubbles (6s fade-out) */}
      {localCursorChatBubbles.map((bubble) => {
        const remaining = Math.max(0, bubble.expiresAt - cursorChatNow);
        const fadeOpacity = remaining < 1000 ? Math.max(0, remaining / 1000) : 1;
        return (
          <div
            key={bubble.id}
            data-testid="workshop-cursor-chat-bubble"
            style={{
              left: `${Math.max(72, Math.min(viewportSize.width - 260, cursorChatPos.x + 20))}px`,
              top: `${Math.max(20, Math.min(viewportSize.height - 96, cursorChatPos.y - 12))}px`,
              opacity: fadeOpacity,
            }}
            className="pointer-events-none absolute z-40 max-w-[240px] px-3 py-1.5 rounded-[14px] rounded-bl-[4px] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l2)] border border-[var(--velum-border-strong)] transition-opacity duration-200"
          >
            <span className="text-[11px] font-bold opacity-85 mr-1.5">{bubble.userName}:</span>
            <span className="text-[12px] font-medium break-words">{bubble.message}</span>
          </div>
        );
      })}

      {/* Persistent Armed Stamp Indicator Pill */}
      {workspaceMode === 'workshop' && armedStamp && !isPresenting && (
        <div
          data-testid="workshop-armed-stamp-pill"
          onPointerDown={(e) => e.stopPropagation()}
          className="oc-floating-paper !rounded-full absolute bottom-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-3.5 py-1.5 text-[var(--velum-ink)]"
        >
          <span className="text-[16px] leading-none">{armedStamp}</span>
          <span className="text-[12px] font-semibold">
            Stamp Armed — click any card
          </span>
          <button
            type="button"
            data-testid="workshop-armed-stamp-done-btn"
            onClick={() => setArmedStamp(null)}
            className="px-2.5 py-0.5 rounded-full bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer transition-colors"
          >
            Done (Esc)
          </button>
        </div>
      )}

      {/* Cursor Chat Floating Pill (`/` shortcut or Stickers tray) */}
      {cursorChatOpen && (
        <div
          data-testid="workshop-cursor-chat-pill"
          style={{
            left: `${Math.max(72, Math.min(viewportSize.width - 250, cursorChatPos.x + 18))}px`,
            top: `${Math.max(20, Math.min(viewportSize.height - 84, cursorChatPos.y + 18))}px`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-700/80 text-white shadow-[var(--velum-shadow-lg)]"
        >
          <span className="text-[11px] font-bold opacity-85 shrink-0">
            {(currentUserName || 'You').slice(0, 12)}:
          </span>
          <input
            type="text"
            autoFocus
            value={cursorChatText}
            onChange={(e) => {
              const rawVal = e.target.value;
              const val =
                rawVal === '/' && performance.now() - cursorChatSlashOpenAtRef.current < 180
                  ? ''
                  : rawVal;
              setCursorChatText(val);
              collabRef.current?.sendCursorChat(val);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                setCursorChatOpen(false);
                setCursorChatText('');
              } else if (e.key === 'Enter' && cursorChatText.trim()) {
                const msgText = cursorChatText.trim();
                const bubble = createCursorChatBubble(
                  { id: 'local', name: currentUserName || 'You', color: '#4F46E5' },
                  msgText,
                  cursorChatPos.x,
                  cursorChatPos.y,
                  6000
                );
                setCursorChatNow(Date.now());
                setLocalCursorChatBubbles((prev) => [...prev.slice(-2), bubble]);
                collabRef.current?.sendCursorChat(msgText);
                setCursorChatOpen(false);
                setCursorChatText('');
              }
            }}
            placeholder="Say something (Esc to close)..."
            className="w-44 bg-transparent text-[12px] font-medium placeholder:text-white/75 text-white focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close Cursor Chat"
            onClick={() => {
              setCursorChatOpen(false);
              setCursorChatText('');
            }}
            className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-white/20 cursor-pointer text-[11px]"
          >
            ×
          </button>
        </div>
      )}

      {/* Workshop Dot-Voting Results Leaderboard Panel */}
      {workspaceMode === 'workshop' && showVotingResultsModal && (() => {
        const board = buildVotingLeaderboard(allPageElements, {
          blindMode: votingSession.blindMode,
          myVotesByElement: votingSession.myVotesByElement,
        });
        return (
          <div
            data-testid="workshop-voting-results-panel"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-14 right-4 z-40 w-[min(22rem,calc(100vw-2rem))] oc-floating-paper oc-popover-panel !rounded-[20px] p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--velum-border)]">
              <div>
                <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
                  {votingSession.prompt?.trim() || 'Dot-Voting Results'}
                </div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular">
                  {votingSession.blindMode
                    ? `Blind Mode active · ${board.totalVotes} of your vote${board.totalVotes === 1 ? '' : 's'} shown`
                    : `${board.totalVotes} total vote${board.totalVotes === 1 ? '' : 's'} · ${board.entries.length} card${board.entries.length === 1 ? '' : 's'}`}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Voting Results"
                onClick={() => setShowVotingResultsModal(false)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            </div>

            {board.entries.length === 0 ? (
              <div className="py-5 text-center text-[12px] text-[var(--velum-ink-muted)]">
                No votes have been cast yet. Start Dot-Voting and click sticky notes to tally votes.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[280px] overflow-y-auto velum-thin-scroll pr-0.5">
                {board.entries.map((entry) => (
                  <button
                    key={entry.elementId}
                    type="button"
                    data-testid={`voting-result-row-${entry.elementId}`}
                    onClick={() => {
                      const target = allPageElements.find((el) => el.id === entry.elementId);
                      if (target) {
                        setSelectedIds([target.id]);
                        focusElementInViewport(target);
                      }
                    }}
                    className="w-full text-left p-2.5 rounded-[12px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-soft)]/50 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            entry.rank === 1
                              ? 'bg-amber-500 text-white'
                              : entry.rank === 2
                              ? 'bg-slate-400 text-white'
                              : entry.rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                          }`}
                        >
                          {entry.rank}
                        </span>
                        <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                          {entry.snippet}
                        </span>
                      </span>
                      <span className="font-mono-tabular text-[11.5px] font-bold text-[var(--velum-accent)] shrink-0">
                        {entry.votes} ({entry.sharePct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--velum-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--velum-accent)]"
                        style={{ width: `${Math.max(6, entry.sharePct)}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5 pt-1.5 border-t border-[var(--velum-border)]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="voting-results-group-winners-btn"
                  disabled={votingSession.blindMode && !facilitatorMode}
                  onClick={handleHighlightTopVoted}
                  className="flex-1 h-8 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Group Winners
                </button>
                <button
                  type="button"
                  onClick={handleResetWorkshopVotes}
                  className="h-8 px-3.5 rounded-full border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-danger)] text-[11.5px] font-medium cursor-pointer"
                >
                  Clear Votes
                </button>
              </div>
              <button
                type="button"
                data-testid="send-top-voted-to-plan-btn"
                disabled={votingSession.blindMode && !facilitatorMode}
                onClick={handleSendTopVotedToPlan}
                className="w-full h-8 px-3 rounded-full border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] hover:bg-[var(--velum-accent)] text-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11.5px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Send Top Voted to Calque Plan →
              </button>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  data-testid="voting-export-csv-btn"
                  onClick={handleExportVotingCsv}
                  className="h-7 px-2 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  data-testid="voting-export-md-btn"
                  onClick={handleExportWorkshopReportMd}
                  className="h-7 px-2 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer"
                >
                  Report .md
                </button>
                <button
                  type="button"
                  data-testid="voting-copy-md-btn"
                  onClick={() => void handleCopyWorkshopReportMd()}
                  className="h-7 px-2 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer"
                >
                  Copy MD
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Workshop Synthesis Summary Card Modal */}
      {workspaceMode === 'workshop' && workshopSummaryCard && (
        <div
          data-testid="workshop-summary-card-panel"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-14 left-1/2 -translate-x-1/2 z-40 w-[min(25rem,calc(100vw-2rem))] oc-floating-paper oc-popover-panel !rounded-[20px] p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
            <div>
              <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
                Workshop Synthesis ({workshopSummaryCard.stickyCount} stickies)
              </div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">
                Themes, top-voted signals &amp; next steps
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Summary Card"
              onClick={() => setWorkshopSummaryCard(null)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2 max-h-[240px] overflow-y-auto velum-thin-scroll text-[12px]">
            {workshopSummaryCard.topThemes.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-1">
                  Cluster Breakdown
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {workshopSummaryCard.topThemes.map((t) => (
                    <span
                      key={t.label}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink)]"
                    >
                      {t.label} · {t.count}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {workshopSummaryCard.topVoted.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] mb-1">
                  Key Signals
                </div>
                <ul className="space-y-1 text-[var(--velum-ink-secondary)]">
                  {workshopSummaryCard.topVoted.map((item, i) => (
                    <li key={i} className="truncate">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--velum-border)]">
            <button
              type="button"
              data-testid="workshop-summary-drop-btn"
              onClick={() => {
                const summaryEl = {
                  ...createSmartStickyElement(
                    {
                      x: Math.round(canvasCenterWorld.x),
                      y: Math.round(canvasCenterWorld.y),
                    },
                    effectiveTheme,
                    {
                      text: workshopSummaryCard.summaryText,
                      authorName: 'Workshop Summary',
                      colorId: 'lavender',
                    }
                  ),
                  width: 290,
                  height: 220,
                  x: Math.round(canvasCenterWorld.x - 145),
                  y: Math.round(canvasCenterWorld.y - 110),
                };
                commitElements([...sceneRef.current.elements, summaryEl], true, 'Drop Workshop Summary');
                setSelectedIds([summaryEl.id]);
                setWorkshopSummaryCard(null);
                triggerToast('Added summary card to canvas');
              }}
              className="flex-1 h-8 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer"
            >
              Add Summary Card to Board
            </button>
          </div>
        </div>
      )}

      {/* Inline Native Table Cell Editor */}
      {editingTableCell && (() => {
        const pos = worldToScreen({ x: editingTableCell.rect.x, y: editingTableCell.rect.y });
        const w = Math.max(84, editingTableCell.rect.width * scene.appState.zoom);
        const h = Math.max(30, editingTableCell.rect.height * scene.appState.zoom);
        return (
          <input
            autoFocus
            type="text"
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            data-gramm="false"
            data-gramm_editor="false"
            data-enable-grammarly="false"
            value={editingTableCell.value}
            onChange={(e) => setEditingTableCell({ ...editingTableCell, value: e.target.value })}
            onBlur={commitTableCellEdit}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                advanceTableCellEdit(e.shiftKey ? 'prev' : 'next');
              } else if (e.key === 'Enter') {
                e.preventDefault();
                advanceTableCellEdit(e.shiftKey ? 'up' : 'down');
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditingTableCell(null);
              }
            }}
            style={{
              left: pos.x,
              top: pos.y,
              width: w,
              height: h,
              background: 'transparent',
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              boxShadow: 'none',
              caretColor: 'var(--velum-accent)',
            }}
            className="absolute z-40 px-1 text-xs font-medium bg-transparent text-[var(--velum-ink)] outline-none border-none ring-0 shadow-none focus:outline-none focus:ring-0 focus:border-none selection:bg-[var(--velum-accent-soft)]"
          />
        );
      })()}

      {/* Phase 3 Workshop Floating Facilitation Overlays: Breakout Bar, Announcement, Spotlight Banner */}
      {workspaceMode === 'workshop' && !isPresenting && !scene.appState.zenModeEnabled && (
        <WorkshopBreakoutOverlays
          breakoutSession={scene.breakoutSession}
          activePageId={activePageId}
          timerSeconds={timerSeconds}
          broadcastText={broadcastText}
          onChangeBroadcastText={setBroadcastText}
          onBroadcastBreakoutMessage={handleBroadcastBreakoutMessage}
          onRecallBreakoutRooms={handleRecallBreakoutRooms}
          onSelectPage={handleSelectPage}
          activeBreakoutAnnouncement={activeBreakoutAnnouncement}
          onDismissAnnouncement={() => setActiveBreakoutAnnouncement(null)}
          spotlightPeerId={spotlightPeerId}
          myClientId={collabRef.current?.getClientId()}
          currentUserName={currentUserName}
          spotlightLeaderName={spotlightLeaderName}
          remotePeers={remotePeers}
          spotlightFollowerCount={spotlightFollowerCount}
          followSpotlight={followSpotlight}
          onToggleFollowSpotlight={() => setFollowSpotlight((v) => !v)}
          onSummonAll={handleSummonAll}
          onToggleSpotlight={handleToggleSpotlight}
          onTakeLead={handleTakeLead}
        />
      )}

      {/* Quiet Non-Blocking Empty Board Guidance (DOM only, never exported) */}
      {visibleElements.length === 0 && !isPresenting && !ghostPreview && !scene.appState.zenModeEnabled && !editingElementId && (
        <div
          data-testid="empty-canvas-guidance"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6"
        >
          <div className="max-w-sm text-center space-y-1.5 select-none">
            <div className="font-display text-[17px] font-semibold text-[var(--velum-ink-secondary)]/85">
              Start sketching, mapping, or architecting
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--velum-ink-muted)]">
              Double-click anywhere to type · Drag a shape or pen to draw · Press{' '}
              <span className="inline-flex items-center gap-0.5 align-baseline">
                <kbd className="inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] px-1 text-[11px] font-mono-tabular font-semibold text-[var(--velum-ink-secondary)]">
                  ⌘
                </kbd>
                <kbd className="inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] px-1 text-[11px] font-mono-tabular font-semibold text-[var(--velum-ink-secondary)]">
                  K
                </kbd>
              </span>{' '}
              for Quick Finder
            </p>
          </div>
        </div>
      )}

      {/* Direct Image Crop Mode HUD Bar */}
      {croppingImageId && !isPresenting && (() => {
        const cropEl = visibleElements.find((el) => el.id === croppingImageId && el.type === 'image');
        if (!cropEl) return null;
        const cb = getNormalizedBounds(cropEl);
        const topPos = worldToScreen({ x: cb.centerX, y: cb.minY });
        const masks: Array<{ id: ImageMaskMode; label: string }> = [
          { id: 'rect', label: 'Rect' },
          { id: 'rounded', label: 'Round' },
          { id: 'circle', label: 'Circle' },
          { id: 'squircle', label: 'Squircle' },
          { id: 'frame', label: 'Frame' },
        ];
        return (
          <div
            data-testid="image-crop-hud"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: Math.max(180, Math.min(viewportSize.width - 180, topPos.x)),
              top: Math.max(14, topPos.y - 46),
            }}
            className="oc-floating-paper !rounded-full absolute -translate-x-1/2 z-40 flex items-center gap-1 px-2.5 py-1"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] px-1.5">
              Crop
            </span>
            {masks.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  applyPropertyToSelected({ imageMask: m.id })
                }
                className={`h-6 px-2.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                  (cropEl.imageMask || 'rect') === m.id
                    ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                {m.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                applyPropertyToSelected({
                  imageCrop: { left: 0, top: 0, right: 0, bottom: 0 },
                })
              }
              className="h-6 px-2.5 rounded-full text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setCroppingImageId(null)}
              className="h-6 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        );
      })()}

      {/* Eyedropper Magnifier Loupe Pill */}
      {tool === 'eyedropper' && eyedropperLoupe && !isPresenting && (
        <div
          data-testid="eyedropper-loupe"
          className="pointer-events-none absolute z-40 flex items-center gap-2 px-2 py-1 rounded-full velum-floating-rail shadow-[var(--velum-shadow-md)] border border-[var(--velum-border-strong)]"
          style={{
            left: Math.min(viewportSize.width - 124, eyedropperLoupe.screenX + 16),
            top: Math.max(12, eyedropperLoupe.screenY - 38),
          }}
        >
          <span
            className="w-5 h-5 rounded-full border border-white/80 shadow-inner shrink-0"
            style={{ backgroundColor: eyedropperLoupe.hex }}
          />
          <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-ink)] pr-1">
            {eyedropperLoupe.hex}
          </span>
        </div>
      )}

      {/* Floating Auto-Updating Infinite-Canvas Minimap Navigator */}
      {!isPresenting && !scene.appState.zenModeEnabled && showMinimap && (
        <div className={`transition-opacity duration-200 ${zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <CanvasMinimapOverlay
            elements={visibleElements}
            selectedIds={selectedIds}
            remotePeers={remotePeers}
            scrollX={scene.appState.scrollX}
            scrollY={scene.appState.scrollY}
            zoom={scene.appState.zoom}
            viewportWidth={viewportSize.width}
            viewportHeight={viewportSize.height}
            isDark={isDark}
            rightOffset={12}
            onChangeViewport={(next) => updateAppState(next)}
            onFitCanvas={() => handleZoomToFit('all')}
            onResetZoom={() => handleSetZoomPreset(1)}
            onClose={() => setShowMinimap(false)}
          />
        </div>
      )}

      {/* Progressive Bottom-Center Creative Studio Capsule (Sketch & Workshop — Architect owns its bottom toolbar) */}
      {!isPresenting && !scene.appState.zenModeEnabled && workspaceMode !== 'pro' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`hidden sm:flex fixed bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex-col items-center transition-opacity duration-200 ${
            zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {showCreativeStudioMenu && (
            <div
              data-testid="creative-studio-strip"
              className="oc-floating-paper mb-2 p-2 rounded-[20px] flex items-center gap-1.5 flex-wrap max-w-[92vw] velum-animate-in"
            >
              <button
                type="button"
                data-testid="creative-pro-toggle"
                onClick={() => {
                  handleToggleCreativeProMode();
                  setShowCreativeStudioMenu(false);
                }}
                title="Switch between Easy Mode and Pro Creative Tools"
                className={`h-8 px-3 rounded-full text-[11.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  creativeProMode
                    ? 'bg-[var(--velum-accent-brand)] text-white'
                    : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <span>{creativeProMode ? 'Pro Stack' : 'Easy Mode'}</span>
              </button>
              <button
                type="button"
                data-testid="open-brand-graph-btn"
                onClick={() => {
                  setShowCreativeStudioMenu(false);
                  setShowBrandGraphDrawer(true);
                }}
                className="h-8 px-3 rounded-full text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: activeBrandKit.primaryColor }}
                />
                <span>Brand &amp; Graph</span>
              </button>
              <button
                type="button"
                data-testid="open-magic-resize-btn"
                onClick={() => {
                  setShowCreativeStudioMenu(false);
                  setShowMagicResizeModal(true);
                }}
                className="h-8 px-3 rounded-full text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] whitespace-nowrap cursor-pointer transition-colors"
              >
                Resize
              </button>
              <button
                type="button"
                data-testid="open-motion-timeline-btn"
                onClick={() => {
                  setShowCreativeStudioMenu(false);
                  setShowMotionTimeline((v) => !v);
                }}
                className={`h-8 px-3 rounded-full text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  showMotionTimeline
                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Motion
              </button>
              <button
                type="button"
                data-testid="open-codirector-btn"
                onClick={() => {
                  setShowCreativeStudioMenu(false);
                  setShowCoDirectorModal(true);
                }}
                className="h-8 px-3 rounded-full bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] hover:opacity-90 text-[11.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <IconSpark className="w-3.5 h-3.5" />
                <span>Co-Director</span>
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="creative-studio-strip-toggle"
            aria-expanded={showCreativeStudioMenu}
            title="Creative Studio Tools (Easy/Pro, Brand & Graph, Resize, Motion, Co-Director)"
            onClick={() => {
              const next = !showCreativeStudioMenu;
              closeAllTransientPopovers();
              setShowCreativeStudioMenu(next);
            }}
            className={`calque-dock h-9 !px-3.5 !rounded-full text-[11.5px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
              showCreativeStudioMenu || creativeProMode || showMotionTimeline
                ? 'ring-1 ring-[var(--velum-accent-brand)]/35 text-[var(--velum-ink)]'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
              style={{ backgroundColor: activeBrandKit.primaryColor }}
            />
            <span>Studio · {creativeProMode ? 'Pro' : 'Easy'}</span>
            <IconChevronDown className={`w-3 h-3 opacity-65 transition-transform duration-150 ${showCreativeStudioMenu ? 'rotate-180' : ''}`} />
          </button>
        </div>
      )}

      {showMotionTimeline && !isPresenting && !scene.appState.zenModeEnabled && (
        <Suspense fallback={null}>
          <MotionTimelineBar
            open={showMotionTimeline}
            onClose={() => {
              setMotionPlaying(false);
              setShowMotionTimeline(false);
            }}
            elements={visibleElements}
            selectedElements={selectedElements}
            playheadMs={motionPlayheadMs}
            isPlaying={motionPlaying}
            durationMs={5000}
            onScrub={(ms) => {
              setMotionPlaying(false);
              setMotionPlayheadMs(ms);
            }}
            onTogglePlay={() => setMotionPlaying((v) => !v)}
            onPatchMotionTrack={handlePatchMotionTrack}
            boardTitle={scene.title}
          />
        </Suspense>
      )}
    </div>
  );

  return (
    <div
      onPointerMove={(e) => {
        if (workspaceMode === 'sketch' && zenFocusActive) {
          const edge = 48;
          const near =
            e.clientX < edge ||
            e.clientX > window.innerWidth - edge ||
            e.clientY < edge ||
            e.clientY > window.innerHeight - edge;
          if (near !== pointerNearEdge) setPointerNearEdge(near);
        } else if (pointerNearEdge) {
          setPointerNearEdge(false);
        }
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        const dropWorld = screenToWorld(e.clientX, e.clientY);
        if (file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.svg')) {
          handleImageFile(file, dropWorld);
          return;
        }
        const isArchive = /\.(rtb|lucid|jam|zip)$/i.test(file.name);
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const payload =
              isArchive && reader.result instanceof ArrayBuffer
                ? new Uint8Array(reader.result)
                : String(reader.result || '');
            let importedEls: ExcalidrawElement[] = [];
            let summaryMsg = '';
            try {
              const res = importAnyDeveloperFile(file.name, payload, dropWorld, effectiveTheme);
              importedEls = res.elements;
              summaryMsg = res.summary;
            } catch {
              const text = typeof payload === 'string' ? payload : new TextDecoder().decode(payload);
              const fallback = parseImportedFileToElements(
                file.name,
                text,
                dropWorld,
                effectiveTheme
              );
              importedEls = fallback.elements;
              summaryMsg = `Imported ${fallback.elements.length} objects from ${file.name}`;
            }
            if (importedEls.length > 0) {
              const nextAll = [...sceneRef.current.elements, ...importedEls];
              commitElements(nextAll, true, `Drop ${file.name}`);
              setSelectedIds(importedEls.map((el) => el.id));
              fitElementsViewport(importedEls);
              triggerToast(summaryMsg);
            }
          } catch {
            triggerToast(`Could not parse ${file.name}`);
          }
        };
        if (isArchive) {
          reader.readAsArrayBuffer(file);
        } else {
          reader.readAsText(file);
        }
      }}
      data-workspace-mode={workspaceMode}
      data-sketch-heading={sketchHeadingFont}
      className="flex flex-col w-full h-[100dvh] overflow-hidden select-none bg-[var(--velum-canvas)] text-[var(--velum-ink)]"
    >
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".excalidraw,.json,.svg"
        className="hidden"
        onChange={handleImportJSONFile}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFile(f);
          e.target.value = '';
        }}
      />

      {/* ===================================================================== */}
      {/* DEDICATED MOBILE-FIRST STUDIO SHELL (< 640px)                         */}
      {/* ===================================================================== */}
      {!isPresenting && !(workspaceMode === 'pro' && (architectView !== 'maps' || archMapExplorerOpen)) && (
        <MobileStudioChrome
          title={scene.title}
          onChangeTitle={(nextTitle) => onUpdateScene({ ...scene, title: nextTitle })}
          onOpenMainMenu={() => toggleMainMenu()}
          canUndo={historyState.past.length > 0}
          canRedo={historyState.future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          tool={tool}
          onSelectTool={(t) => setTool(t)}
          toolItems={toolItems}
          onInsertImage={() => imageInputRef.current?.click()}
          onOpenAI={() => toggleAIDrawer()}
          onOpenShare={() => setShowShareModal(true)}
          onOpenExport={() => setShowExportModal(true)}
          onOpenLayers={() => toggleLayersPanel()}
          onOpenHistory={() => toggleHistoryDrawer()}
          onOpenStencils={() => toggleStencilDrawer()}
          onOpenStyleStudio={() => {
            closeAllTransientPopovers();
            onOpenStyleStudio?.();
          }}
          onOpenCommandPalette={() => setShowCommandPalette(true)}
          onStartPresent={() => {
            setActiveSlideIndex(0);
            setIsPresenting(true);
          }}
          onAutoBeautify={handleAutoBeautify}
          onApplyBoardLook={handleApplyBoardLook}
          onFitCanvas={() => handleZoomToFit('all')}
          zoomPct={Math.round(scene.appState.zoom * 100)}
          isDark={isDark}
          onToggleTheme={handleToggleEditorTheme}
          complexityMode={workspaceMode}
          onBackToOverview={onBackToWorkspace}
          pages={boardPages}
          activePageId={activePageId}
          onSelectPage={handleSelectPage}
          onAddPage={handleAddPage}
          zenMode={Boolean(scene.appState.zenModeEnabled)}
          onExitZen={() => updateAppState({ zenModeEnabled: false })}
          viewMode={Boolean(scene.appState.viewModeEnabled)}
          onOpenTraceReference={
            workspaceMode === 'sketch'
              ? () => {
                  closeAllTransientPopovers();
                  setShowTraceRefModal(true);
                }
              : undefined
          }
        />
      )}

      {/* ===================================================================== */}
      {/* ONE FLUSH 44px TOP STUDIO HEADER BAR (OR CUSTOMER REVIEW BAR)         */}
      {/* ===================================================================== */}
      {!isPresenting && customerReviewMode && (
        <header
          data-testid="customer-review-bar"
          onPointerDown={(e) => e.stopPropagation()}
          className="shrink-0 relative h-[44px] z-[45] bg-[var(--velum-surface)] border-b border-[var(--velum-border)] px-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[var(--velum-accent-soft)] flex items-center justify-center shrink-0">
              <VelumBrandMark className="w-4 h-4 text-[var(--velum-accent)]" />
            </div>
            <span className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">
              {scene.title}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11px] font-semibold shrink-0">
              Customer Review
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="review-comment-btn"
              onClick={() => {
                setTool((t) => (t === 'comment' ? 'selection' : 'comment'));
                toggleCommentsDrawer(true);
              }}
              className={`h-7 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                tool === 'comment' || showCommentsDrawer
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconComment className="w-3.5 h-3.5" />
              <span>Comment</span>
              {scene.comments.filter((c) => !c.resolved).length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11px] font-semibold">
                  {scene.comments.filter((c) => !c.resolved).length}
                </span>
              )}
            </button>
            <button
              type="button"
              data-testid="exit-customer-review-btn"
              onClick={() => {
                setCustomerReviewMode(false);
                triggerToast('Returned to Editor mode');
              }}
              className="h-7 px-3.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer transition-colors"
            >
              Exit Review
            </button>
          </div>
        </header>
      )}

      {!isPresenting && !customerReviewMode && showMainMenu && (
        <div
          data-testid="studio-main-menu-popover"
          onPointerDown={(e) => e.stopPropagation()}
          className={`hidden sm:block fixed ${
            workspaceMode === 'sketch' ? 'top-[54px]' : 'top-[48px]'
          } left-3 z-50 w-[min(16.5rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-4.5rem)] overflow-y-auto velum-thin-scroll oc-floating-paper oc-popover-panel !rounded-[18px] velum-menu-surface p-1.5 text-[12px]`}
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[var(--velum-border)] mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Studio Menu
            </span>
            <button
              type="button"
              aria-label="Close Studio Menu"
              onClick={() => setShowMainMenu(false)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>
          {onOpenTemplateStudio && (
            <>
              <button
                type="button"
                data-testid="editor-menu-insert-template-btn"
                onClick={() => {
                  setShowMainMenu(false);
                  onOpenTemplateStudio({ mode: 'insert' });
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer"
              >
                <span className="flex items-center gap-2 font-medium text-[var(--velum-accent)]">
                  <IconFlowGraph className="w-3.5 h-3.5" />
                  Insert Template...
                </span>
                <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">/template</span>
              </button>
              <button
                type="button"
                data-testid="editor-menu-save-template-btn"
                onClick={() => {
                  setShowMainMenu(false);
                  onOpenTemplateStudio({ mode: 'create', openSave: true });
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <span className="flex items-center gap-2 font-medium text-[var(--velum-ink)]">
                  <IconLibrary className="w-3.5 h-3.5" />
                  Save Canvas as Template...
                </span>
              </button>
            </>
          )}
          {onOpenNewCanvasModal && (
            <button
              type="button"
              data-testid="editor-menu-new-canvas-btn"
              onClick={() => {
                setShowMainMenu(false);
                onOpenNewCanvasModal();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-accent-soft)] cursor-pointer"
            >
              <span className="flex items-center gap-2 font-medium text-[var(--velum-accent)]">
                <IconPlus className="w-3.5 h-3.5" />
                New Canvas...
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowMainMenu(false);
              onBackToWorkspace();
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium text-[var(--velum-ink)]">
              <IconFolder className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              Back to Overview
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMainMenu(false);
              onBackToMarketing();
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium text-[var(--velum-ink-secondary)]">
              <VelumBrandMark className="w-3.5 h-3.5" />
              Calque Overview
            </span>
          </button>

          <div className="my-1.5 border-t border-[var(--velum-border)]" />

          <button
            type="button"
            onClick={() => {
              setShowMainMenu(false);
              void handleOpenLocalFile();
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconUpload className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              Open Local JSON
            </span>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">⌘O</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMainMenu(false);
              void handleSaveLocalFile();
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconDownload className="w-3.5 h-3.5 text-[var(--velum-pine)]" />
              {linkedFile ? `Save (${linkedFile.fileName})` : 'Save to Local File'}
            </span>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">⌘S</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowExportModal(true);
              setShowMainMenu(false);
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconDownload className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              Export SVG, PNG, or Deck...
            </span>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">⇧⌘E</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowTableModal(true);
              setShowMainMenu(false);
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconTidyGrid className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
              Table / CSV to Canvas...
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowCommandPalette(true);
              setShowMainMenu(false);
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              Command Palette
            </span>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">⌘K</span>
          </button>

          <div className="my-1.5 border-t border-[var(--velum-border)]" />

          <button
            type="button"
            onClick={() => {
              updateAppState({ zenModeEnabled: !scene.appState.zenModeEnabled });
              setShowMainMenu(false);
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconMaximize className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              Zen Mode
            </span>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">
              {scene.appState.zenModeEnabled ? 'ON' : 'Alt+Z'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMainMenu(false);
              setCustomerReviewMode(true);
              closeAllTransientPopovers();
              setShowStencilDrawer(false);
              setShowInspectorDrawer(false);
              setShowAIDrawer(false);
              triggerToast('Entered Customer Review Mode');
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-medium">
              <IconEye className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              Customer Review Mode
            </span>
          </button>
          <div className="my-1.5 border-t border-[var(--velum-border)]" />
          <div className="px-2 py-1 flex items-center justify-between gap-2">
            <PWAInstallButton compact />
            {vaultSizeLabel && (
              <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">
                Vault {vaultSizeLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              commitElements([]);
              setSelectedIds([]);
              setShowMainMenu(false);
              triggerToast('Canvas cleared (Cmd+Z to undo)');
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 font-medium cursor-pointer"
          >
            <IconTrash className="w-3.5 h-3.5" />
            Clear Canvas
          </button>
        </div>
      )}

      {!isPresenting && !customerReviewMode && showThemeGridPopover && workspaceMode !== 'sketch' && (
        <div
          data-testid="theme-grid-popover"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed top-[48px] right-3 z-50 w-64 oc-floating-paper oc-popover-panel !rounded-[18px] velum-menu-surface p-3 space-y-3 text-[12px]"
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Appearance &amp; Grid
            </span>
            <button
              type="button"
              aria-label="Close Theme and Grid Popover"
              onClick={() => setShowThemeGridPopover(false)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Theme</div>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-full bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              {(['light', 'dark'] as const).map((t) => {
                const active = effectiveTheme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    data-testid={`theme-option-${t}`}
                    onClick={() => {
                      if (effectiveTheme !== t) {
                        handleToggleEditorTheme();
                      }
                    }}
                    className={`h-7 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 capitalize cursor-pointer transition-all ${
                      active
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-xs'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {t === 'light' ? <IconSun className="w-3.5 h-3.5" /> : <IconMoon className="w-3.5 h-3.5" />}
                    <span>{t}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Canvas Grid</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'grid' as CanvasGridStyle, label: 'Square' },
                  { id: 'blueprint' as CanvasGridStyle, label: 'Blueprint' },
                  { id: 'dots' as CanvasGridStyle, label: 'Dots' },
                  { id: 'none' as CanvasGridStyle, label: 'None' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  data-testid={`grid-option-${g.id}`}
                  onClick={() =>
                    updateAppState({
                      gridStyle: g.id,
                      gridSize: g.id === 'none' ? null : scene.appState.gridSize || 20,
                    })
                  }
                  className={`h-7 px-2.5 rounded-[10px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                    activeGridStyle === g.id
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                      : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED WORKSHOP HEADER (NO SUB-APP SWITCHER INSIDE) */}
      {!isPresenting && !customerReviewMode && workspaceMode === 'workshop' && (
        <header
          data-testid="workshop-top-bar"
          onPointerDown={(e) => e.stopPropagation()}
          className={`hidden sm:flex calque-header !h-[44px] !px-3 transition-opacity duration-200 ${
            zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="relative flex items-center gap-1 min-w-0 shrink-0">
            <button
              type="button"
              data-testid="top-velum-home-btn"
              onClick={() => onBackToWorkspace()}
              title="Back to Overview (switch apps)"
              aria-label="Overview — Back to Workspace"
              className="w-8 2xl:w-auto 2xl:px-2.5 h-8 rounded-full flex items-center justify-center gap-1.5 text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
            >
              <VelumBrandMark className="w-4 h-4 shrink-0" />
              <span className="hidden 2xl:inline">Overview</span>
            </button>

            <button
              type="button"
              data-testid="studio-app-menu-btn"
              data-active={showMainMenu ? 'true' : 'false'}
              onClick={() => toggleMainMenu()}
              title="Board Menu"
              aria-label="Open Board Menu"
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                showMainMenu
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconMenu className="w-4 h-4" />
            </button>

            {!scene.appState.zenModeEnabled && (
              <>
                <div className="hidden xl:block w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />
                <input
                  type="text"
                  aria-label="Workshop Board Title"
                  title={scene.title}
                  value={scene.title}
                  onChange={(e) => onUpdateScene({ ...scene, title: e.target.value })}
                  className="hidden xl:block bg-transparent font-semibold text-[12.5px] text-[var(--velum-ink)] w-32 2xl:w-44 truncate focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] hover:bg-[var(--velum-surface-muted)]/70 rounded-full px-2.5 h-8 transition-colors"
                />
                <StudioSyncIndicator localSaveStatus={localSaveStatus} cloudSyncStatus={cloudSyncStatus} />
                <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} className="hidden xl:inline-flex" />
                <div className="hidden xl:block w-px h-4 bg-[var(--velum-border)] mx-0.5 shrink-0" />
                <div className="hidden xl:flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Undo"
                    title="Undo (⌘Z)"
                    disabled={historyState.past.length === 0}
                    onClick={handleUndo}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] disabled:opacity-35 cursor-pointer"
                  >
                    <IconUndo className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Redo"
                    title="Redo (⇧⌘Z)"
                    disabled={historyState.future.length === 0}
                    onClick={handleRedo}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] disabled:opacity-35 cursor-pointer"
                  >
                    <IconRedo className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>

          {!scene.appState.zenModeEnabled && (
            <div className="flex items-center gap-1 shrink-0">
              <CalqueGlidingTabs<WorkshopStage>
                ariaLabel="Workshop Phases"
                value={workshopStage}
                onChange={(stage) => {
                  playTactileSound('tick');
                  updateAppState({ workshopStage: stage });
                  triggerToast(`Workshop phase → ${stage[0].toUpperCase() + stage.slice(1)}`);
                }}
                buttonClassName="capitalize"
                items={(['ideate', 'cluster', 'decide'] as WorkshopStage[]).map((stage) => ({
                  id: stage,
                  testId: `workshop-phase-${stage}`,
                  label: stage,
                }))}
              />
            </div>
          )}

          {!scene.appState.zenModeEnabled && (
            <div className="relative flex items-center gap-0.5 shrink-0">
              <div
                data-testid="workshop-header-collab-cluster"
                className="relative flex items-center gap-0.5 mr-0.5 pr-1 border-r border-[var(--velum-border)] shrink-0"
              >
                {timerRunning && (
                  <div
                    data-testid="workshop-running-timer-pill"
                    className="flex items-center h-7.5 px-2.5 gap-1.5 rounded-full bg-[var(--velum-accent-soft)] border border-[var(--velum-accent)]/35 mr-1 shrink-0"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)]" />
                    <span
                      data-testid="workshop-running-timer-readout"
                      className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-accent)]"
                    >
                      {String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:
                      {String(timerSeconds % 60).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      data-testid="workshop-running-timer-add1m"
                      onClick={handleAddOneMinuteTimer}
                      title="Add 1 minute"
                      className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                    >
                      +1m
                    </button>
                    <button
                      type="button"
                      data-testid="workshop-running-timer-pause"
                      aria-label="Pause Timer"
                      title="Pause Timer"
                      onClick={handleToggleWorkshopTimer}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <svg className="w-2.5 h-2.5" viewBox="0 0 12 12" fill="currentColor">
                        <rect x="2" y="2" width="2.8" height="8" rx="0.6" />
                        <rect x="7.2" y="2" width="2.8" height="8" rx="0.6" />
                      </svg>
                    </button>
                  </div>
                )}

                {stopwatchRunning && !timerRunning && (
                  <div
                    data-testid="workshop-running-stopwatch-pill"
                    className="flex items-center h-7.5 px-2.5 gap-1.5 rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border-strong)] mr-1"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span
                      data-testid="workshop-running-stopwatch-readout"
                      className="font-mono-tabular text-[12px] font-semibold text-[var(--velum-ink)]"
                    >
                      {formatClockMMSS(stopwatchSeconds)}
                    </span>
                    <button
                      type="button"
                      data-testid="workshop-running-stopwatch-lap"
                      onClick={handleCaptureStopwatchLap}
                      className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                    >
                      Lap
                    </button>
                    <button
                      type="button"
                      onClick={() => setStopwatchRunning(false)}
                      className="text-[11px] font-semibold text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                    >
                      Pause
                    </button>
                  </div>
                )}

                <div className="relative">
                  <button
                    type="button"
                    data-testid="workshop-header-timer-btn"
                    data-active={workshopHeaderPopover === 'timer' || timerRunning || stopwatchRunning ? 'true' : 'false'}
                    title="Workshop Countdown Timer & Stopwatch"
                    onClick={() => {
                      const next = workshopHeaderPopover === 'timer' ? null : 'timer';
                      closeAllTransientPopovers();
                      setWorkshopHeaderPopover(next);
                    }}
                    className={`h-8 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      workshopHeaderPopover === 'timer' || timerRunning || stopwatchRunning
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="9" cy="10" r="6" />
                      <path d="M9 7v3.2l2.1 1.3M7 2.5h4" />
                    </svg>
                    <span className="hidden xl:inline">Timer</span>
                  </button>

                  {workshopHeaderPopover === 'timer' && (
                    <div
                      data-testid="workshop-header-timer-popover"
                      onPointerDown={(e) => e.stopPropagation()}
                      className="oc-floating-paper oc-popover-panel fixed top-[56px] right-[180px] z-50 w-72 !rounded-[20px] p-3.5 space-y-2.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Workshop Clock
                        </span>
                        <button
                          type="button"
                          aria-label="Close Timer Popover"
                          onClick={() => setWorkshopHeaderPopover(null)}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                        >
                          <IconClose className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Countdown | Stopwatch Segmented Tabs */}
                      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                        <button
                          type="button"
                          data-testid="workshop-clock-tab-countdown"
                          onClick={() => setWorkshopClockMode('countdown')}
                          className={`h-7 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            workshopClockMode === 'countdown'
                              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          Countdown
                        </button>
                        <button
                          type="button"
                          data-testid="workshop-clock-tab-stopwatch"
                          onClick={() => setWorkshopClockMode('stopwatch')}
                          className={`h-7 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            workshopClockMode === 'stopwatch'
                              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          Stopwatch
                        </button>
                      </div>

                      {workshopClockMode === 'countdown' ? (
                        <>
                          <div className="flex items-center justify-center gap-2 py-1">
                            <span className="font-mono-tabular text-[22px] font-bold text-[var(--velum-ink)]">
                              {formatClockMMSS(timerSeconds)}
                            </span>
                            <button
                              type="button"
                              data-testid="workshop-timer-add1m-btn"
                              onClick={handleAddOneMinuteTimer}
                              className="h-6 px-2.5 rounded-full border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold text-[var(--velum-accent)] cursor-pointer"
                            >
                              +1m
                            </button>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 3, 5, 10].map((min) => (
                              <button
                                key={min}
                                type="button"
                                data-testid={`workshop-timer-preset-${min}`}
                                onClick={() => handleSelectWorkshopTimerPreset(min)}
                                className={`h-7 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors ${
                                  workshopTimerPresetMin === min && !timerRunning
                                    ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                    : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                                }`}
                              >
                                {min}m
                              </button>
                            ))}
                          </div>
                          <CalqueCheckbox
                            checked={timerChimeEnabled}
                            onChange={(next) => {
                              playTactileSound('tick');
                              setTimerChimeEnabled(next);
                            }}
                            label="Completion chime"
                            className="pt-0.5 text-[11.5px] text-[var(--velum-ink-secondary)]"
                          />
                          <div className="space-y-1.5 pt-1 border-t border-[var(--velum-border)]">
                            <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-secondary)]">
                              <span className="font-medium">Focus Soundscape</span>
                              {focusSoundMode !== 'off' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                                  playing
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  { id: 'off', label: 'Mute Audio' },
                                  { id: 'lofi', label: 'Lo-Fi Ambient Beats' },
                                  { id: 'rain', label: 'Soft Rain' },
                                  { id: 'chimes', label: 'Zen Chimes' },
                                ] as const
                              ).map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  data-testid={`workshop-soundscape-${item.id}`}
                                  onClick={() => {
                                    setFocusSoundMode(item.id);
                                    if (item.id === 'off') {
                                      canvasAudio.stopFocusSound();
                                      setLofiActive(false);
                                    } else {
                                      canvasAudio.startFocusSound(item.id);
                                      setLofiActive(item.id === 'lofi');
                                    }
                                  }}
                                  className={`h-7 px-2.5 rounded-[10px] text-[11px] font-semibold border cursor-pointer transition-colors ${
                                    focusSoundMode === item.id
                                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border-[var(--velum-accent)]'
                                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] border-[var(--velum-border)] hover:text-[var(--velum-ink)]'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>
                            {focusSoundMode !== 'off' && (
                              <div className="flex items-center gap-2 pt-0.5 text-[11px] text-[var(--velum-ink-muted)]">
                                <span>Vol</span>
                                <input
                                  type="range"
                                  min="0.1"
                                  max="1"
                                  step="0.05"
                                  value={focusSoundVolume}
                                  data-testid="workshop-soundscape-volume-slider"
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    setFocusSoundVolume(val);
                                    canvasAudio.setMasterVolume(val);
                                  }}
                                  className="flex-1 h-1 bg-[var(--velum-border)] rounded-full appearance-none cursor-pointer accent-[var(--velum-accent)]"
                                />
                                <span className="tabular-nums text-[11px] w-6">{Math.round(focusSoundVolume * 100)}%</span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              data-testid="workshop-timer-toggle-btn"
                              onClick={handleToggleWorkshopTimer}
                              className="flex-1 h-8 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
                            >
                              {timerRunning ? 'Pause' : 'Start Timer'}
                            </button>
                            <button
                              type="button"
                              data-testid="workshop-timer-reset-btn"
                              onClick={handleResetWorkshopTimer}
                              className="h-8 px-3 rounded-full border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-center py-1.5">
                            <span
                              data-testid="workshop-stopwatch-readout"
                              className="font-mono-tabular text-[26px] font-bold text-[var(--velum-ink)] tracking-tight"
                            >
                              {formatClockMMSS(stopwatchSeconds)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid="workshop-stopwatch-toggle-btn"
                              onClick={() => setStopwatchRunning((r) => !r)}
                              className="flex-1 h-8 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
                            >
                              {stopwatchRunning ? 'Pause' : stopwatchSeconds > 0 ? 'Resume' : 'Start'}
                            </button>
                            <button
                              type="button"
                              data-testid="workshop-stopwatch-lap-btn"
                              onClick={handleCaptureStopwatchLap}
                              className="h-8 px-3 rounded-full border border-[var(--velum-border-strong)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-semibold cursor-pointer"
                            >
                              Lap
                            </button>
                            <button
                              type="button"
                              data-testid="workshop-stopwatch-reset-btn"
                              onClick={handleResetStopwatch}
                              className="h-8 px-3 rounded-full border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                          {stopwatchLaps.length > 0 && (
                            <div
                              data-testid="workshop-stopwatch-laps"
                              className="pt-2 border-t border-[var(--velum-border)] space-y-1 max-h-32 overflow-y-auto velum-thin-scroll"
                            >
                              {stopwatchLaps.map((lap) => (
                                <div
                                  key={lap.id}
                                  className="flex items-center justify-between text-[11px] px-2.5 py-1 rounded-[10px] bg-[var(--velum-surface-muted)]"
                                >
                                  <span className="font-medium text-[var(--velum-ink)]">{lap.label}</span>
                                  <span className="font-mono-tabular text-[var(--velum-ink-secondary)]">
                                    +{formatClockMMSS(lap.splitSeconds)} · {formatClockMMSS(lap.elapsedSeconds)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    data-testid="workshop-header-voting-btn"
                    data-active={workshopHeaderPopover === 'voting' || votingSession.active ? 'true' : 'false'}
                    title="Dot-Voting Session"
                    onClick={() => {
                      const next = workshopHeaderPopover === 'voting' ? null : 'voting';
                      closeAllTransientPopovers();
                      setWorkshopHeaderPopover(next);
                    }}
                    className={`h-8 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      workshopHeaderPopover === 'voting' || votingSession.active
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        votingSession.active ? 'bg-[var(--velum-accent)]' : 'bg-current opacity-60'
                      }`}
                    />
                    <span>
                      {votingSession.active
                        ? `Vote (${Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed)})`
                        : 'Dot-Vote'}
                    </span>
                  </button>

                  {workshopHeaderPopover === 'voting' && (
                    <div
                      data-testid="workshop-header-voting-popover"
                      onPointerDown={(e) => e.stopPropagation()}
                      className="oc-floating-paper oc-popover-panel fixed top-[56px] right-[120px] z-50 w-72 !rounded-[20px] p-3.5 space-y-2.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Dot-Voting
                        </span>
                        <button
                          type="button"
                          aria-label="Close Dot-Voting Popover"
                          onClick={() => setWorkshopHeaderPopover(null)}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                        >
                          <IconClose className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="workshop-voting-prompt-input"
                          className="text-[11px] font-medium text-[var(--velum-ink-secondary)] block"
                        >
                          Voting Prompt
                        </label>
                        <input
                          id="workshop-voting-prompt-input"
                          data-testid="workshop-voting-prompt-input"
                          type="text"
                          value={votingSession.prompt || ''}
                          onChange={(e) =>
                            updateAppState({
                              votingSession: { ...votingSession, prompt: e.target.value },
                            })
                          }
                          placeholder="e.g. Which bet ships first?"
                          className="w-full h-8 px-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </div>

                      <button
                        type="button"
                        data-testid="workshop-voting-toggle-btn"
                        onClick={handleToggleWorkshopVoting}
                        className={`w-full h-8 rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                          votingSession.active
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)]'
                        }`}
                      >
                        {votingSession.active
                          ? `Voting Active · ${Math.max(0, votingSession.budgetPerUser - votingSession.votesUsed)} left`
                          : 'Start Dot-Voting'}
                      </button>

                      <div className="space-y-1">
                        <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                          Votes per Participant
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {[3, 5, 8].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => handleChangeWorkshopVoteBudget(n)}
                              className={`h-7 rounded-full border text-[11.5px] font-semibold cursor-pointer ${
                                votingSession.budgetPerUser === n
                                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                  : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                              }`}
                            >
                              {n} votes
                            </button>
                          ))}
                        </div>
                      </div>

                      <CalqueCheckbox
                        testId="workshop-voting-blind-toggle"
                        checked={Boolean(votingSession.blindMode)}
                        onChange={(next) => {
                          playTactileSound('tick');
                          updateAppState({
                            votingSession: { ...votingSession, blindMode: next },
                          });
                        }}
                        label="Blind voting (hide tallies until end)"
                        className="text-[11.5px] text-[var(--velum-ink-secondary)]"
                      />

                      <button
                        type="button"
                        data-testid="workshop-voting-end-results-btn"
                        onClick={handleEndVotingAndShowResults}
                        className="w-full h-8 rounded-full border border-[var(--velum-accent)]/45 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer transition-colors"
                      >
                        End Voting &amp; View Results
                      </button>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid="workshop-voting-rank-btn"
                          onClick={handleHighlightTopVoted}
                          className="h-7.5 rounded-full border border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink)] hover:border-[var(--velum-accent)] cursor-pointer"
                        >
                          Group Top
                        </button>
                        <button
                          type="button"
                          data-testid="workshop-voting-reset-btn"
                          onClick={handleResetWorkshopVotes}
                          className="h-7.5 rounded-full border border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-danger)] cursor-pointer"
                        >
                          Reset Votes
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Progressive Room & Facilitation Popovers + Unified Tools Menu (clean single trigger across all widths) */}
                {workshopHeaderPopover === 'playbook' && (
                  <div
                    data-testid="workshop-playbook-popover"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="oc-floating-paper fixed top-[56px] right-[140px] z-50 w-76 rounded-[20px] p-3.5 space-y-2.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Guided Playbook
                        </div>
                        <div className="text-[11px] text-[var(--velum-ink-secondary)]">
                          One-click timer, privacy &amp; voting presets
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Close Guided Playbook"
                        onClick={() => setWorkshopHeaderPopover(null)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                      >
                        <IconClose className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {WORKSHOP_PLAYBOOK_PHASES.map((phase) => {
                        const isActive = activePlaybookPhaseId === phase.id;
                        const mins = Math.max(1, Math.round(phase.durationSeconds / 60));
                        return (
                          <button
                            key={phase.id}
                            type="button"
                            data-testid={`workshop-phase-${phase.id}`}
                            onClick={() => handleRunWorkshopPlaybookPhase(phase)}
                            className={`w-full text-left p-2.5 rounded-[12px] border transition-colors cursor-pointer space-y-0.5 ${
                              isActive
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/70'
                                : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:border-[var(--velum-accent)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[12px] text-[var(--velum-ink)]">
                                {phase.label}
                              </span>
                              <span className="font-mono text-[11px] text-[var(--velum-accent)] font-semibold">
                                {mins}m
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--velum-ink-secondary)] leading-snug">
                              {phase.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-1.5 border-t border-[var(--velum-border)] flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="playbook-export-report-btn"
                        onClick={() => {
                          handleExportWorkshopReportMd();
                          setWorkshopHeaderPopover(null);
                        }}
                        className="flex-1 h-8 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer"
                      >
                        Export Action Report (.md)
                      </button>
                      <button
                        type="button"
                        data-testid="playbook-open-results-btn"
                        onClick={() => {
                          setShowVotingResultsModal(true);
                          setWorkshopHeaderPopover(null);
                        }}
                        className="h-8 px-3 rounded-full border border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink)] hover:border-[var(--velum-accent)] cursor-pointer"
                      >
                        Results
                      </button>
                    </div>
                  </div>
                )}

                {workshopHeaderPopover === 'randomizer' && (
                  <WorkshopRandomizerPopover
                    theme={effectiveTheme}
                    elements={visibleElements}
                    activePeerNames={[currentUserName, ...remotePeers.map((p) => p.name)].filter(Boolean)}
                    onFocusElement={handleFocusWorkshopElement}
                    onSpawnBreakoutGroups={handleSpawnBreakoutGroups}
                    onLaunchBreakoutRooms={handleLaunchBreakoutRooms}
                    onClose={() => setWorkshopHeaderPopover(null)}
                  />
                )}

                {showAudioHuddlePopover && (
                  <div
                    data-testid="workshop-header-audio-popover"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="oc-floating-paper fixed top-[56px] right-[120px] z-50 w-80 rounded-[20px] p-3.5 space-y-2.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between pb-1.5 border-b border-[var(--velum-border)]">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Live WebRTC Huddle
                        </span>
                        <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                          {rtcTurnConfigured ? 'TURN Ready' : 'STUN Direct'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAudioHuddlePopover(false)}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        <IconClose className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[11.5px] text-[var(--velum-ink-secondary)]" data-testid="workshop-audio-status">
                      {rtcMediaStatus} · {rtcPeerCount} peer connections
                    </div>
                    {spotlightPeerId && spotlightPeerId !== collabRef.current?.getClientId() && (
                      <CalqueCheckbox
                        checked={followSpotlight}
                        onChange={(next) => {
                          playTactileSound('tick');
                          setFollowSpotlight(next);
                        }}
                        label="Follow spotlight presenter"
                        className="text-[11.5px] text-[var(--velum-ink)]"
                      />
                    )}
                    {raisedHands.length > 0 && (
                      <div className="rounded-[12px] bg-[var(--velum-surface-muted)] p-2 space-y-1">
                        <div className="text-[11px] font-semibold uppercase text-[var(--velum-ink-muted)]">
                          Raised Hands ({raisedHands.length})
                        </div>
                        {raisedHands.map((h) => (
                          <div key={h.clientId} className="text-[11.5px] text-[var(--velum-ink)]">
                            ✋ {h.name}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        data-testid="workshop-rtc-mic-btn"
                        onClick={() => void handleToggleHuddleAudio()}
                        className="h-8 px-2 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {localMediaActive ? (audioMuted ? 'Unmute' : 'Mute') : 'Join Mic'}
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-rtc-screen-btn"
                        onClick={() => void handleToggleHuddleScreen()}
                        className="h-8 px-2 rounded-full border border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer whitespace-nowrap"
                      >
                        {screenSharing ? 'Stop Share' : 'Share'}
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-huddle-captions-btn"
                        onClick={handleToggleCaptions}
                        className={`h-8 px-2 rounded-full border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          captionsEnabled
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                            : 'border-[var(--velum-border)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {captionsEnabled ? 'CC On' : 'CC Off'}
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Live Transcript ({huddleCaptions.length})
                        </span>
                        {huddleCaptions.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid="workshop-huddle-to-sticky-btn"
                              onClick={handleAddTranscriptSticky}
                              className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                            >
                              To Sticky
                            </button>
                            <button
                              type="button"
                              data-testid="workshop-huddle-download-btn"
                              onClick={handleDownloadTranscriptTxt}
                              className="text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                            >
                              .txt
                            </button>
                          </div>
                        )}
                      </div>
                      <div
                        data-testid="workshop-huddle-transcript"
                        className="max-h-28 overflow-y-auto velum-thin-scroll rounded-[12px] bg-[var(--velum-surface-muted)]/70 p-2 space-y-1 text-[11px]"
                      >
                        {huddleCaptions.length === 0 ? (
                          <div className="text-[var(--velum-ink-muted)]">
                            Enable CC or log spoken decisions below.
                          </div>
                        ) : (
                          huddleCaptions.map((cap) => (
                            <div key={cap.id} className="leading-snug text-[var(--velum-ink-secondary)]">
                              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] mr-1">
                                {cap.timestamp}
                              </span>
                              <span className="font-semibold text-[var(--velum-ink)]">
                                {cap.speaker}:{' '}
                              </span>
                              <span>{cap.text}</span>
                            </div>
                          ))
                        )}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSubmitManualCaption();
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          data-testid="workshop-huddle-caption-input"
                          value={captionDraft}
                          onChange={(e) => setCaptionDraft(e.target.value)}
                          placeholder="Add live caption / decision..."
                          className="flex-1 h-7.5 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
                        />
                        <button
                          type="submit"
                          data-testid="workshop-huddle-caption-submit"
                          className="h-7.5 px-3 rounded-full border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink)] cursor-pointer"
                        >
                          Log
                        </button>
                      </form>
                    </div>

                    {(localMediaActive || screenSharing) && (
                      <button
                        type="button"
                        onClick={handleLeaveAudioHuddle}
                        className="w-full h-7.5 rounded-full border border-[var(--velum-danger)]/40 text-[var(--velum-danger)] text-[11px] font-medium cursor-pointer"
                      >
                        Leave Huddle
                      </button>
                    )}
                  </div>
                )}

                <div className="relative">
                  <button
                    type="button"
                    data-testid="workshop-header-room-compact-btn"
                    title="Facilitation Tools: Playbook, Randomizer, Host/Guest Lock, Blind Brainstorm, Spotlight, Talktrack & Audio Huddle"
                    onClick={() => {
                      const next = workshopHeaderPopover === 'room-compact' ? null : 'room-compact';
                      closeAllTransientPopovers();
                      setWorkshopHeaderPopover(next);
                    }}
                    className={`h-8 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      spotlightPeerId || localMediaActive || raisedHands.length > 0 || activePlaybookPhaseId || privateBrainstormActive || workshopHeaderPopover === 'room-compact'
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconSpark className="w-3.5 h-3.5 shrink-0" />
                    <span>Tools</span>
                    <IconChevronDown className={`w-3 h-3 opacity-65 transition-transform duration-150 ${workshopHeaderPopover === 'room-compact' ? 'rotate-180' : ''}`} />
                  </button>
                  {workshopHeaderPopover === 'room-compact' && (
                    <div
                      data-testid="workshop-header-room-compact-popover"
                      onPointerDown={(e) => e.stopPropagation()}
                      className="oc-floating-paper fixed top-[56px] right-[120px] z-50 w-60 rounded-[20px] p-2 space-y-0.5 text-[12px] velum-animate-in"
                    >
                      <button
                        type="button"
                        data-testid="workshop-playbook-btn"
                        onClick={() => {
                          closeAllTransientPopovers();
                          setWorkshopHeaderPopover('playbook');
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>Guided Playbook</span>
                        {activePlaybookPhaseId && <span className="text-[10.5px] font-semibold text-[var(--velum-accent)]">Active</span>}
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-randomizer-btn"
                        onClick={() => {
                          closeAllTransientPopovers();
                          setWorkshopHeaderPopover('randomizer');
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>Randomizer &amp; Breakouts</span>
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-facilitator-btn"
                        onClick={() => {
                          const next = !facilitatorMode;
                          setFacilitatorMode(next);
                          triggerToast(
                            next
                              ? 'Facilitator Mode enabled — Facilitator Lock controls unlocked'
                              : 'Participant View active — Facilitator-locked frames are protected'
                          );
                          setWorkshopHeaderPopover(null);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>{facilitatorMode ? 'Mode: Host (Facilitator)' : 'Mode: Participant'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-blind-btn"
                        disabled={privateBrainstormActive && !facilitatorMode}
                        onClick={() => {
                          handleTogglePrivateBrainstorm();
                          setWorkshopHeaderPopover(null);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer disabled:opacity-45"
                      >
                        <span>{privateBrainstormActive ? 'Reveal Private Cards' : 'Blind Brainstorm'}</span>
                      </button>
                      <div className="my-1 border-t border-[var(--velum-border)]" />
                      <button
                        type="button"
                        data-testid="workshop-header-spotlight-btn"
                        onClick={() => {
                          handleToggleSpotlight();
                          setWorkshopHeaderPopover(null);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>{spotlightPeerId ? `Spotlight On${spotlightFollowerCount > 0 ? ` · ${spotlightFollowerCount}` : ''}` : 'Spotlight / Follow Me'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-summon-btn"
                        onClick={() => {
                          handleSummonAll();
                          setWorkshopHeaderPopover(null);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>Summon All</span>
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-talktrack-btn"
                        onClick={() => {
                          closeAllTransientPopovers();
                          setShowTalktrackModal(true);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>Talktrack{scene.talktracks && scene.talktracks.length > 0 ? ` (${scene.talktracks.length})` : ''}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-raisehand-btn"
                        onClick={() => {
                          handleToggleRaiseHand();
                          setWorkshopHeaderPopover(null);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>Raise Hand{raisedHands.length > 0 ? ` (${raisedHands.length})` : ''}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="workshop-header-audio-btn"
                        onClick={() => {
                          closeAllTransientPopovers();
                          setShowAudioHuddlePopover(true);
                        }}
                        className="w-full h-8 px-3 rounded-[10px] flex items-center justify-between text-left hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] cursor-pointer"
                      >
                        <span>{localMediaActive ? (audioMuted ? 'Huddle (Muted)' : 'Live Mic Active') : 'Audio Huddle'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                data-testid="top-command-palette-btn"
                title="Quick Finder & Commands (⌘K)"
                aria-label="⌘K Search commands"
                onClick={() => {
                  closeAllTransientPopovers();
                  setShowCommandPalette(true);
                }}
                className="h-8 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent-ink)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <IconSearch size={14} className="w-3.5 h-3.5 shrink-0" />
                <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] font-mono-tabular text-[10px] leading-none text-[var(--velum-ink-muted)]">⌘K</kbd>
              </button>

              <button
                type="button"
                data-testid="top-comment-btn"
                data-active={tool === 'comment' || showCommentsDrawer ? 'true' : 'false'}
                title={`Comments & Notification Inbox (${workshopNotifications.unreadCount} unread) (C)`}
                aria-label="Comments and Inbox"
                onClick={() => toggleCommentsDrawer()}
                className={`h-8 px-2.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tool === 'comment' || showCommentsDrawer
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <IconComment className="w-4 h-4" />
                {(scene.comments.filter((c) => !c.resolved).length > 0 || workshopNotifications.unreadCount > 0) && (
                  <span
                    aria-hidden="true"
                    className="font-mono-tabular text-[11px] font-semibold px-1.5 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)]"
                  >
                    {scene.comments.filter((c) => !c.resolved).length || workshopNotifications.unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="top-theme-grid-btn"
                data-active={showThemeGridPopover ? 'true' : 'false'}
                title="Theme & Canvas Grid"
                aria-label="Theme and Canvas Grid"
                onClick={() => {
                  const next = !showThemeGridPopover;
                  closeAllTransientPopovers();
                  setShowThemeGridPopover(next);
                }}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                  showThemeGridPopover
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                    : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {isDark ? <IconMoon className="w-4 h-4" /> : <IconSun className="w-4 h-4" />}
              </button>

              <button
                type="button"
                data-testid="editor-share-btn"
                title="Share & Export"
                aria-label="Share and Export"
                onClick={() => {
                  closeAllTransientPopovers();
                  setShowShareModal(true);
                }}
                className="calque-btn-secondary"
              >
                <IconShare className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)]" />
                <span className="hidden lg:inline">Share</span>
              </button>

              <button
                type="button"
                data-testid="editor-present-btn"
                title="Start Presentation Walkthrough"
                aria-label={`Present slides${frames.length > 0 ? ` (${frames.length})` : ''}`}
                onClick={() => {
                  closeAllTransientPopovers();
                  setActiveSlideIndex(0);
                  setShowSlideOverview(false);
                  setIsPresenting(true);
                }}
                className="calque-btn-primary"
              >
                <IconPlay className="w-3.5 h-3.5" />
                <span>Present</span>
              </button>
            </div>
          )}
        </header>
      )}

      {/* DEDICATED ERASER.IO-INSPIRED SCHEMA HEADER (Single Row, 3 Clean Zones, 1 Primary CTA) */}
      {!isPresenting && !customerReviewMode && workspaceMode === 'pro' && (
        <header
          data-testid="architect-top-bar"
          onPointerDown={(e) => e.stopPropagation()}
          className={`hidden sm:flex calque-header schema-eraser-studio !h-[44px] !px-3 transition-opacity duration-200 ${
            zenFadeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {/* Zone 1: Brand + Menu + Title + Quiet Sync Dot */}
          <div className="relative flex items-center gap-1 min-w-0 shrink-0">
            <button
              type="button"
              data-testid="top-velum-home-btn"
              onClick={() => onBackToWorkspace()}
              title="Back to Workspace"
              aria-label="Schema Overview — Back to Workspace"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
            >
              <SchemaLogoMark size={18} />
            </button>

            <button
              type="button"
              data-testid="studio-app-menu-btn"
              data-active={showMainMenu ? 'true' : 'false'}
              onClick={() => toggleMainMenu()}
              title="File & Studio Menu"
              aria-label="Open Architecture Menu"
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                showMainMenu
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <IconMenu className="w-4 h-4" />
            </button>

            {!scene.appState.zenModeEnabled && (
              <>
                <span className="text-[var(--velum-border-strong)] select-none px-0.5 text-sm">/</span>
                <input
                  type="text"
                  aria-label="Architecture Specification Title"
                  title={scene.title}
                  value={scene.title}
                  onChange={(e) => onUpdateScene({ ...scene, title: e.target.value })}
                  className="bg-transparent font-medium text-[13px] tracking-[-0.01em] text-[var(--velum-ink)] w-36 lg:w-60 xl:w-80 truncate focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] hover:bg-[var(--velum-surface-muted)] rounded-full px-2.5 h-8 transition-colors"
                />
                <StudioSyncIndicator localSaveStatus={localSaveStatus} cloudSyncStatus={cloudSyncStatus} />
              </>
            )}
          </div>

          {/* Zone 2: Single Center Mode Toggle (Doc | Both | Canvas) — zero second canvas row */}
          {!scene.appState.zenModeEnabled && (
            <div className="flex items-center justify-center min-w-0">
              {architectView === 'maps' && !archMapExplorerOpen ? (
                <div className="flex items-center gap-1.5">
                  <StudioSegmentedControl<ArchitectLayoutMode>
                    ariaLabel="Document and Canvas Layout"
                    size="sm"
                    value={archLayoutMode}
                    onChange={(nextMode) => {
                      setArchLayoutMode(nextMode);
                      if (nextMode === 'split') {
                        setArchRightOpen(false);
                      }
                      if (nextMode !== 'doc' && visibleElements.length > 0) {
                        window.requestAnimationFrame(() => {
                          window.setTimeout(() => {
                            fitElementsViewport(visibleElements);
                          }, 80);
                        });
                      }
                    }}
                    options={[
                      { id: 'doc', label: 'Document', testId: 'architect-layout-doc' },
                      { id: 'split', label: 'Both', testId: 'architect-layout-split' },
                      { id: 'canvas', label: 'Canvas', testId: 'architect-layout-canvas' },
                    ]}
                  />
                  <button
                    type="button"
                    data-testid="architect-open-governance-btn"
                    onClick={() => {
                      closeAllTransientPopovers();
                      setArchMapExplorerOpen(true);
                    }}
                    className="h-7 px-2.5 rounded-full border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    Governance
                  </button>
                </div>
              ) : (
                <nav
                  aria-label="Architect Views"
                  className="flex items-center gap-0.5 overflow-x-auto"
                >
                  {(
                    [
                      { id: 'maps' as ArchitectWorkspaceView, label: 'Maps' },
                      { id: 'models' as ArchitectWorkspaceView, label: 'Models' },
                      { id: 'rules' as ArchitectWorkspaceView, label: 'Rules' },
                      { id: 'proposals' as ArchitectWorkspaceView, label: 'Proposals' },
                      { id: 'reviews' as ArchitectWorkspaceView, label: 'Reviews' },
                      { id: 'approvals' as ArchitectWorkspaceView, label: 'Approvals' },
                    ] as const
                  ).map((tab) => {
                    const active = architectView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-testid={`architect-view-${tab.id}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          closeAllTransientPopovers();
                          setArchitectView(tab.id);
                          setArchMapExplorerOpen(tab.id === 'maps');
                        }}
                        className={`h-7.5 px-2.5 rounded-full text-[12px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                            : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          )}

          {/* Zone 3: Minimal Utilities + 1 Primary Action (Share) + Code Toggle + More */}
          {!scene.appState.zenModeEnabled && (
            <div className="relative flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="top-command-palette-btn"
                title="Search & Commands (⌘K)"
                aria-label="Search commands ⌘K"
                onClick={() => {
                  closeAllTransientPopovers();
                  setShowCommandPalette(true);
                }}
                className="w-7 h-7 rounded-full text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <IconSearch size={15} className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                data-testid="editor-present-btn"
                title="Present walkthrough"
                aria-label={`Present slides${frames.length > 0 ? ` (${frames.length})` : ''}`}
                onClick={() => {
                  closeAllTransientPopovers();
                  setActiveSlideIndex(0);
                  setShowSlideOverview(false);
                  setIsPresenting(true);
                }}
                className="h-7 px-2.5 rounded-full text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <IconPlay className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Present</span>
              </button>

              <button
                type="button"
                data-testid="editor-share-btn"
                title="Share & Export"
                aria-label="Share and Export"
                onClick={() => {
                  closeAllTransientPopovers();
                  setShowShareModal(true);
                }}
                className="calque-btn-primary !h-7 !px-3"
              >
                <IconShare className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Share</span>
              </button>

              {architectView === 'maps' && (
                <button
                  type="button"
                  data-testid="toggle-inspector-btn"
                  data-active={archRightOpen ? 'true' : 'false'}
                  title="Code & Properties Panel"
                  aria-label="Toggle Diagram-as-Code and Spec Panel"
                  onClick={() => setArchRightOpen((v) => !v)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    archRightOpen
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  <IconSidebarRight className="w-4 h-4" />
                </button>
              )}

              <StudioPopover
                open={showArchMoreMenu}
                onOpenChange={setShowArchMoreMenu}
                align="right"
                widthClass="w-60"
                ariaLabel="Schema Views and Options"
                testId="architect-header-more-popover"
                trigger={
                  <button
                    type="button"
                    data-testid="architect-header-more-btn"
                    title="Views, Comments & Appearance"
                    aria-label="More Schema views and options"
                    aria-expanded={showArchMoreMenu}
                    onClick={() => setShowArchMoreMenu((v) => !v)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      showArchMoreMenu
                        ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <IconMoreHorizontal className="w-4 h-4" />
                  </button>
                }
              >
                <div className="p-1.5 space-y-1 text-[12px]">
                  <div className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-medium text-[var(--velum-ink-muted)]">
                    Views
                  </div>
                  {(
                    [
                      { id: 'maps' as ArchitectWorkspaceView, label: 'Maps & Hierarchy' },
                      { id: 'models' as ArchitectWorkspaceView, label: 'Models & CMDB' },
                      { id: 'rules' as ArchitectWorkspaceView, label: 'Governance Rules' },
                      { id: 'proposals' as ArchitectWorkspaceView, label: 'Proposals & BOM' },
                      { id: 'reviews' as ArchitectWorkspaceView, label: 'Reviews (8-Category)' },
                      { id: 'approvals' as ArchitectWorkspaceView, label: 'Approvals & Merge' },
                    ] as const
                  ).map((tab) => {
                    const active = architectView === tab.id && (tab.id !== 'maps' || archMapExplorerOpen);
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-testid={architectView === 'maps' && !archMapExplorerOpen ? `architect-view-${tab.id}` : undefined}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          setShowArchMoreMenu(false);
                          closeAllTransientPopovers();
                          setArchitectView(tab.id);
                          setArchMapExplorerOpen(tab.id === 'maps');
                        }}
                        className={`w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                            : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]/70'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)]" />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setShowArchMoreMenu(false);
                      closeAllTransientPopovers();
                      setArchitectView('maps');
                      setArchMapExplorerOpen(false);
                    }}
                    className={`w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-left cursor-pointer transition-colors ${
                      architectView === 'maps' && !archMapExplorerOpen
                        ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]/70'
                    }`}
                  >
                    <span>Freeform Canvas</span>
                    {architectView === 'maps' && !archMapExplorerOpen && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-accent)]" />
                    )}
                  </button>

                  <div className="h-px bg-[var(--velum-border)] my-1" />

                  <button
                    type="button"
                    data-testid="top-comment-btn"
                    onClick={() => {
                      setShowArchMoreMenu(false);
                      toggleCommentsDrawer();
                    }}
                    className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <IconComment className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                      <span>Comments</span>
                    </span>
                    {scene.comments.filter((c) => !c.resolved).length > 0 && (
                      <span className="font-mono-tabular text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        {scene.comments.filter((c) => !c.resolved).length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="top-theme-grid-btn"
                    onClick={() => {
                      setShowArchMoreMenu(false);
                      closeAllTransientPopovers();
                      setShowThemeGridPopover(true);
                    }}
                    className="w-full h-8 px-2.5 rounded-[10px] flex items-center justify-between text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      {isDark ? <IconMoon className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" /> : <IconSun className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />}
                      <span>Theme &amp; Grid</span>
                    </span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)]">{isDark ? 'Dark' : 'Light'}</span>
                  </button>

                  <div className="h-px bg-[var(--velum-border)] my-1" />

                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      disabled={historyState.past.length === 0}
                      onClick={() => {
                        handleUndo();
                        setShowArchMoreMenu(false);
                      }}
                      className="h-7.5 px-2 rounded-[10px] flex items-center justify-center gap-1.5 text-[11.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] disabled:opacity-35 cursor-pointer"
                    >
                      <IconUndo className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>
                    <button
                      type="button"
                      disabled={historyState.future.length === 0}
                      onClick={() => {
                        handleRedo();
                        setShowArchMoreMenu(false);
                      }}
                      className="h-7.5 px-2 rounded-[10px] flex items-center justify-center gap-1.5 text-[11.5px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] disabled:opacity-35 cursor-pointer"
                    >
                      <IconRedo className="w-3.5 h-3.5" />
                      <span>Redo</span>
                    </button>
                  </div>

                  <div className="pt-1">
                    <LinkedSuiteSwitcher scene={scene} allScenes={allScenes} onSwitchScene={onSwitchScene} className="w-full" />
                  </div>
                </div>
              </StudioPopover>
            </div>
          )}
        </header>
      )}


      {/* ===================================================================== */}
      {/* THREE DEDICATED WORKSPACE SHELLS WRAPPING THE SHARED CANVAS VIEWPORT  */}
      {/* ===================================================================== */}
      <main className="flex-1 min-h-0 flex relative overflow-hidden">
        <h1 className="sr-only">
          {workspaceMode === 'workshop'
            ? `Calque Workshop — ${scene.title}`
            : workspaceMode === 'sketch'
            ? `Calque Sketch — ${scene.title}`
            : `Calque Architect — ${scene.title}`}
        </h1>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
        <CanvasAriaMirror
          elements={visibleElements}
          selectedIds={selectedIds}
          comments={scene.comments}
          sceneTitle={scene.title}
          privateBrainstormActive={workspaceMode === 'workshop' && privateBrainstormActive}
          currentUserName={currentUserName}
          onSelectElement={(elementId) => {
            const target = visibleElements.find((e) => e.id === elementId);
            if (target) {
              setSelectedIds([target.id]);
              focusElementInViewport(target);
              setLiveAnnouncement(formatSelectionLiveAnnouncement([target], visibleElements.length));
            }
          }}
          onEditElementText={(elementId) => {
            const target = visibleElements.find((e) => e.id === elementId);
            if (target) {
              setSelectedIds([target.id]);
              startInlineTextEditing(
                target.id,
                target.type === 'frame' ? target.frameName || '' : target.text || '',
                'main'
              );
            }
          }}
        />
      <Suspense
        fallback={
          <div className="flex-1 min-h-0 w-full flex bg-[var(--velum-canvas)] p-4 gap-4">
            <div className="hidden sm:flex w-[220px] flex-col gap-2.5 shrink-0">
              <div className="h-7 rounded-[5px] bg-[var(--velum-surface-muted)] er-shimmer" />
              <div className="h-6 w-3/4 rounded-[5px] bg-[var(--velum-surface-muted)] er-shimmer" />
              <div className="h-6 w-5/6 rounded-[5px] bg-[var(--velum-surface-muted)] er-shimmer" />
              <div className="h-6 w-2/3 rounded-[5px] bg-[var(--velum-surface-muted)] er-shimmer" />
            </div>
            <div className="flex-1 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)]/40 er-shimmer" />
          </div>
        }
      >
        {isPresenting ? (
          <div className="flex-1 min-h-0 relative overflow-hidden">{canvasViewportNode}</div>
        ) : workspaceMode === 'sketch' ? (
          <SketchDesignShell
            theme={effectiveTheme}
            onToggleTheme={handleToggleEditorTheme}
            leftOpen={sketchLeftOpen}
            rightOpen={sketchRightOpen}
            onToggleLeft={() => setSketchLeftOpen((v) => !v)}
            onToggleRight={() => setSketchRightOpen((v) => !v)}
            pages={boardPages}
            activePageId={activePageId}
            onSelectPage={handleSelectPage}
            onAddPage={handleAddPage}
            onLoadSampleBoard={() => handleLoadModeSamplePage('sketch')}
            allPageElements={allPageElements}
            selectedIds={selectedIds}
            onSelectIds={setSelectedIds}
            onFocusElement={(elementId) => {
              const target = allPageElements.find((e) => e.id === elementId);
              if (target) focusElementInViewport(target);
            }}
            onToggleElementHidden={handleToggleElementHidden}
            onToggleElementLocked={handleToggleElementLockedById}
            onDeleteElement={handleDeleteElementById}
            viewportCenter={canvasCenterWorld}
            onInsertElement={(el, label) => {
              const [placedEl] = offsetElementsToPreventStacking([el], sceneRef.current.elements);
              commitElements([...sceneRef.current.elements, placedEl], true, label || 'Insert Sketch Asset');
              setSelectedIds([placedEl.id]);
              setTool('selection');
            }}
            onApplySketchTemplate={handleApplySketchTemplate}
            tool={tool}
            onSelectTool={(t) => {
              if (t !== 'selection' && t !== 'hand') {
                setSelectedIds([]);
              }
              setTool(t);
            }}
            toolLocked={toolLocked}
            onToggleToolLocked={() => {
              setToolLocked((prev) => {
                const next = !prev;
                triggerToast(next ? 'Tool locked (keeps active after drawing)' : 'Tool unlocked');
                return next;
              });
            }}
            onInsertTable={handleInsertNativeTable}
            onTriggerImageUpload={() => imageInputRef.current?.click()}
            smartShapeAssist={smartShapeAssist}
            onToggleSmartShapeAssist={() => {
              setSmartShapeAssist((prev) => {
                const next = !prev;
                updateAppState({ smartShapeAssist: next });
                triggerToast(next ? 'Ink-to-Shape enabled' : 'Ink-to-Shape disabled');
                return next;
              });
            }}
            sketchBrushStyle={sketchBrushStyle}
            onSelectBrushStyle={handleSelectSketchBrushStyle}
            sketchRoughness={roughness}
            onChangeSketchRoughness={(r) => {
              setRoughness(r);
              if (selectedIds.length > 0) applyPropertyToSelected({ roughness: r });
            }}
            sketchFillStyle={fillStyle}
            sketchFillSoftWash={sketchFillSoftWash}
            onChangeSketchFillTexture={(tex) => {
              if (tex === 'soft-wash') {
                setSketchFillSoftWash(true);
                setFillStyle('solid');
                if (selectedIds.length > 0) applyPropertyToSelected({ fillStyle: 'solid', fillOpacity: 44 });
              } else {
                setSketchFillSoftWash(false);
                setFillStyle(tex);
                if (selectedIds.length > 0) applyPropertyToSelected({ fillStyle: tex, fillOpacity: 100 });
              }
            }}
            sketchStrokeWidth={strokeWidth}
            onChangeSketchStrokeWidth={(w) => {
              setStrokeWidth(w);
              if (selectedIds.length > 0) applyPropertyToSelected({ strokeWidth: w });
            }}
            sketchStrokeStyle={strokeStyle}
            onChangeSketchStrokeStyle={(st) => {
              setStrokeStyle(st);
              if (selectedIds.length > 0) applyPropertyToSelected({ strokeStyle: st });
            }}
            sketchRoundness={roundness}
            onChangeSketchRoundness={(r) => {
              setRoundness(r);
              if (selectedIds.length > 0) {
                applyPropertyToSelected({ roundness: r, borderRadius: r ? undefined : 0 });
              }
            }}
            sketchOpacity={opacity}
            onChangeSketchOpacity={(op) => {
              setOpacity(op);
              if (selectedIds.length > 0) applyPropertyToSelected({ opacity: op });
            }}
            sketchFontFamily={fontFamily}
            onChangeSketchFontFamily={(ff) => {
              setFontFamily(ff);
              if (selectedIds.length > 0) applyPropertyToSelected({ fontFamily: ff });
            }}
            sketchFontSize={fontSize}
            onChangeSketchFontSize={(sz) => {
              setFontSize(sz);
              if (selectedIds.length > 0) applyPropertyToSelected({ fontSize: sz });
            }}
            sketchTextAlign={textAlign}
            onChangeSketchTextAlign={(al) => {
              setTextAlign(al);
              if (selectedIds.length > 0) applyPropertyToSelected({ textAlign: al });
            }}
            sketchArrowRouting={arrowRouting}
            onChangeSketchArrowRouting={(rt) => {
              setArrowRouting(rt);
              if (selectedIds.length > 0) applyPropertyToSelected({ arrowRouting: rt });
            }}
            sketchStartArrowhead={startArrowhead}
            onChangeSketchStartArrowhead={(ah) => {
              setStartArrowhead(ah);
              if (selectedIds.length > 0) applyPropertyToSelected({ startArrowhead: ah });
            }}
            sketchEndArrowhead={endArrowhead}
            onChangeSketchEndArrowhead={(ah) => {
              setEndArrowhead(ah);
              if (selectedIds.length > 0) applyPropertyToSelected({ endArrowhead: ah });
            }}
            sketchPaletteId={sketchPaletteId}
            onApplySketchPalette={handleApplySketchPalette}
            sketchHeadingFont={sketchHeadingFont}
            onChangeSketchHeadingFont={(font) => {
              updateAppState({ sketchHeadingFont: font });
            }}
            sketchStrokeColor={strokeColor}
            onSelectSketchStrokeColor={(hex) => {
              setStrokeColor(hex);
              if (selectedIds.length > 0) applyPropertyToSelected({ strokeColor: hex });
            }}
            sketchFillColor={backgroundColor}
            onSelectSketchFillColor={(hex) => {
              setBackgroundColor(hex);
              if (selectedIds.length > 0) applyPropertyToSelected({ backgroundColor: hex });
            }}
            canUndo={historyState.past.length > 0}
            canRedo={historyState.future.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            zoomPct={Math.round(scene.appState.zoom * 100)}
            onZoomIn={() => handleZoomStep(1.18)}
            onZoomOut={() => handleZoomStep(0.84)}
            onResetZoom={() => handleSetZoomPreset(1)}
            onFitCanvas={() => handleZoomToFit('all')}
            showMinimap={showMinimap}
            onToggleMinimap={() => setShowMinimap((v) => !v)}
            selectedElements={selectedElements}
            onAlign={handleAlign}
            onDistribute={handleDistribute}
            onMatchSize={handleMatchSize}
            onUniformSpacing={handleUniformSpacing}
            onSelectSimilar={handleSelectSimilar}
            onPatchSelected={(patch) => applyPropertyToSelected(patch)}
            onReorderLayer={handleReorderLayer}
            onFlip={handleFlipSelected}
            onDuplicate={handleDuplicateSelected}
            onToggleGroup={handleGroupToggle}
            canvasBackground={
              scene.appState.viewBackgroundColor || (isDark ? '#0E1014' : '#F5F6F8')
            }
            onSetCanvasBackground={(hex) => updateAppState({ viewBackgroundColor: hex })}
            gridStyle={activeGridStyle}
            onSetGridStyle={(style) =>
              updateAppState({
                gridStyle: style,
                gridSize: style === 'none' ? null : scene.appState.gridSize || 20,
              })
            }
            onOpenHistory={() => toggleHistoryDrawer()}
            boardTitle={scene.title}
            localSaveStatus={localSaveStatus}
            cloudSyncStatus={cloudSyncStatus}
            onChangeBoardTitle={(nextTitle) => onUpdateScene({ ...scene, title: nextTitle })}
            onBackToOverview={onBackToWorkspace}
            showMainMenu={showMainMenu}
            onToggleMainMenu={() => toggleMainMenu()}
            onOpenShare={() => {
              closeAllTransientPopovers();
              setShowShareModal(true);
            }}
            onStartPresent={() => {
              closeAllTransientPopovers();
              setActiveSlideIndex(0);
              setShowSlideOverview(false);
              setIsPresenting(true);
            }}
            comments={scene.comments}
            activeCommentId={activeCommentId}
            onSelectComment={handleSelectAndFocusComment}
            onPinCommentMode={() => {
              setTool((t) => (t === 'comment' ? 'selection' : 'comment'));
              triggerToast('Click anywhere on the canvas to pin a comment');
            }}
            onReplyToComment={handleAddReplyToThread}
            onToggleResolveComment={handleToggleResolveComment}
            zenFocusActive={zenFocusActive}
            onToggleZenFocus={handleToggleSketchZenFocus}
            zenMode={Boolean(scene.appState.zenModeEnabled) || customerReviewMode || zenFadeActive}
            onOpenWebEmbed={() => {
              closeAllTransientPopovers();
              setEditingEmbedElement(null);
              setShowWebEmbedModal(true);
            }}
            onOpenSketchAI={(tab) => {
              closeAllTransientPopovers();
              setAiTab(tab);
              setShowAIDrawer(true);
            }}
            onOpenFindReplace={() => {
              closeAllTransientPopovers();
              setShowFindReplace(true);
            }}
            onInsertPresetFrame={handleInsertPresetFrame}
            onAutoWrapBoardAsSlide={handleAutoWrapBoardAsSlide}
            onReorderSlideFrame={handleReorderSlideFrame}
            onUpdateFrameMeta={handleUpdateFrameMeta}
            onExportPDF={handleExportPDF}
            onExportPPTX={handleExportPPTX}
            inkSmoothing={inkSmoothing}
            onChangeInkSmoothing={(pct) => updateAppState({ inkSmoothing: pct })}
            eraserMode={eraserMode}
            onChangeEraserMode={(nextMode) => {
              setEraserMode(nextMode);
              updateAppState({ eraserMode: nextMode });
              triggerToast(nextMode === 'stroke' ? 'Eraser: Slice ink paths' : 'Eraser: Remove whole shapes');
            }}
            onOpenTraceReference={() => {
              closeAllTransientPopovers();
              setShowTraceRefModal(true);
            }}
            onBeautifySelection={handleBeautifySketch}
            lastRecognizedLabel={recognizedShape ? recognizedShape.result.label : null}
            onConvertLastStrokeToShape={handleConvertRecognizedShape}
            onDismissRecognizedShape={() => setRecognizedShape(null)}
            customLibraries={customLibraries}
            onInsertLibraryKit={handleInsertLibraryKit}
            onSaveSelectionToLibrary={onSaveSelectionToLibrary}
            onImportLibraries={onImportLibraries}
            sketchWashiPattern={sketchWashiPattern}
            onChangeWashiPattern={(pat) => {
              setSketchWashiPattern(pat);
              if (selectedIds.length > 0 && selectedElements.some((el) => el.brushStyle === 'washi')) {
                applyPropertyToSelected({ washiPattern: pat });
              }
            }}
            onEnterImageCropMode={(elementId) => {
              setTool('selection');
              setSelectedIds([elementId]);
              setCroppingImageId(elementId);
            }}
            creativeProMode={creativeProMode}
            onToggleCreativeProMode={handleToggleCreativeProMode}
            onBooleanOp={handleBooleanOp}
            isNodeEditing={Boolean(editingBezierId && selectedElements[0]?.id === editingBezierId)}
            onToggleNodeEditing={handleToggleEditBezierNodes}
            onOpenBrandGraph={() => setShowBrandGraphDrawer(true)}
            onOpenMotionTimeline={() => setShowMotionTimeline(true)}
          >
            {canvasViewportNode}
          </SketchDesignShell>
        ) : workspaceMode === 'workshop' ? (
          <WorkshopBoardShell
            theme={effectiveTheme}
            tool={tool}
            onSelectTool={(t) => setTool(t)}
            sketchBrushStyle={sketchBrushStyle}
            onSelectBrushStyle={handleSelectSketchBrushStyle}
            strokeWidth={strokeWidth}
            onChangeStrokeWidth={setStrokeWidth}
            strokeColor={strokeColor}
            onChangeStrokeColor={setStrokeColor}
            armedStamp={armedStamp}
            onSelectStamp={(emoji) => {
              setArmedStamp(emoji);
              if (emoji && votingSession.active) {
                updateAppState({ votingSession: { ...votingSession, active: false } });
              }
              if (emoji) triggerToast(`Stamp ${emoji} armed — click any card to react`);
            }}
            externalStickyFlyoutTick={workshopStickyFlyoutTick}
            externalBulkStickyTick={workshopBulkStickyTick}
            viewportCenter={canvasCenterWorld}
            currentUserName={currentUserName}
            onInsertElement={(el, label) => {
              const [staggeredEl] = offsetElementsToPreventStacking([el], sceneRef.current.elements);
              commitElements([...sceneRef.current.elements, staggeredEl], true, label || 'Insert Workshop Item');
              setSelectedIds([staggeredEl.id]);
              setTool('selection');
            }}
            onInsertElements={(els, label) => {
              const staggeredEls = offsetElementsToPreventStacking(els, sceneRef.current.elements);
              commitElements([...sceneRef.current.elements, ...staggeredEls], true, label || 'Insert Workshop Board');
              setSelectedIds(staggeredEls.map((e) => e.id));
              setTool('selection');
            }}
            onInsertRichTable={() => {
              setTableModalMode('csv-table');
              setTableInputText('Workstream,Owner,Priority,Status\nCheckout Flow,Maya,P0,In Progress\nSSO & 2FA,Alex,P0,Done\nTelemetry API,Priya,P1,Todo');
              setShowTableModal(true);
            }}
            onConvertStickiesToTable={handleConvertStickiesToTable}
            onConvertTableToStickies={handleConvertTableToStickies}
            onOpenEstimationModal={(tab) => setEstimationModalState({ open: true, tab: tab || 'poker' })}
            onOpenWorkshopAiAssist={() => {
              setShowWorkshopAiModal(true);
              void handleRequestWorkshopAiPreview();
            }}
            onApplyTemplate={handleApplySketchTemplate}
            onLoadSampleBoard={() => handleLoadModeSamplePage('workshop')}
            pages={boardPages}
            activePageId={activePageId}
            onSelectPage={handleSelectPage}
            onAddPage={handleAddPage}
            onRenamePage={handleRenamePage}
            onDuplicatePage={handleDuplicatePage}
            onDeletePage={handleDeletePage}
            onReorderPage={handleReorderPage}
            onAddPageDivider={handleAddPageDivider}
            onCopyPageLink={handleCopyPageLink}
            onOpenHistory={() => toggleHistoryDrawer()}
            zoomPct={Math.round(scene.appState.zoom * 100)}
            onZoomIn={() => handleZoomStep(1.18)}
            onZoomOut={() => handleZoomStep(0.84)}
            onResetZoom={() => handleSetZoomPreset(1)}
            onFitCanvas={() => handleZoomToFit('all')}
            showMinimap={showMinimap}
            onToggleMinimap={() => setShowMinimap((v) => !v)}
            onAutoClusterByColor={handleAutoClusterStickies}
            onClusterByTheme={() => handleClusterStickiesBy('sentiment')}
            onTidyGrid={handleTidyGrid}
            onTriggerEmoteBurst={handleTriggerEmoteBurst}
            onTriggerHighFive={handleTriggerLocalHighFive}
            onToggleCursorChat={() => setCursorChatOpen((v) => !v)}
            cursorChatActive={cursorChatOpen}
            showStickyAuthors={showStickyAuthors}
            onToggleShowStickyAuthors={handleToggleShowStickyAuthors}
            onJumpToFrame={(frameEl) => {
              setSelectedIds([frameEl.id]);
              focusOnFrame(frameEl);
            }}
            onInsertStickyPaletteItem={handleInsertStickyPaletteItem}
            onSummarizeBoard={handleSummarizeWorkshop}
            allPageElements={allPageElements}
            selectedElements={selectedElements}
            onApplyMagicSort={(updatedStickies, headers) => {
              const prevEls = sceneRef.current.elements;
              const updatedMap = new Map(updatedStickies.map((s) => [s.id, s]));
              const nextElements = [
                ...prevEls.map((el) => updatedMap.get(el.id) || el),
                ...headers,
              ];
              animateElementsLayoutTransition(
                prevEls,
                nextElements,
                'Magic Sort Stickies',
                `Clustered ${updatedStickies.length} stickies into organized columns`
              );
            }}
            externalStickersFlyoutTick={workshopStickersFlyoutTick}
            zenMode={Boolean(scene.appState.zenModeEnabled) || customerReviewMode}
          >
            {canvasViewportNode}
          </WorkshopBoardShell>
        ) : architectView !== 'maps' || archMapExplorerOpen ? (
          <SchemaGovernanceWorkspace
            activeView={architectView}
            onSelectView={(nextView) => {
              setArchitectView(nextView);
              setArchMapExplorerOpen(nextView === 'maps');
            }}
            onOpenCanvasMap={() => {
              setArchitectView('maps');
              setArchMapExplorerOpen(false);
            }}
            workspaceId={workspaceId}
            sceneId={scene.id}
            elements={allPageElements}
            actorName={currentUserName}
            onToast={triggerToast}
          />
        ) : (
          <ArchitectWorkbenchShell
            theme={effectiveTheme}
            leftOpen={archLeftOpen}
            rightOpen={archRightOpen}
            rightTab={archRightTab}
            rightWidth={rightSplitWidth}
            onToggleLeft={() => setArchLeftOpen((v) => !v)}
            onToggleRight={() => setArchRightOpen((v) => !v)}
            onChangeRightTab={setArchRightTab}
            onChangeRightWidth={setRightSplitWidth}
            layoutMode={archLayoutMode}
            onChangeLayoutMode={(nextMode) => {
              setArchLayoutMode(nextMode);
              if (nextMode === 'split') {
                setArchRightOpen(false);
              }
              if (nextMode !== 'doc' && visibleElements.length > 0) {
                window.requestAnimationFrame(() => {
                  window.setTimeout(() => {
                    fitElementsViewport(visibleElements);
                  }, 80);
                });
              }
            }}
            presentMode={archMapPresentMode}
            onChangePresentMode={(nextPresent) => {
              setArchMapPresentMode(nextPresent);
              if (!nextPresent) setArchInspectedRecordId(null);
              if (nextPresent) {
                setTool('selection');
                setSelectedIds([]);
              }
            }}
            onChangeProposalMarkdown={(md) =>
              onUpdateScene({
                ...scene,
                proposalMarkdown: md,
                updatedAt: 'Just now',
              })
            }
            dslCode={archDslCode}
            dslOverrides={archDslOverrides}
            onChangeDslCode={(nextCode) =>
              onUpdateScene({
                ...sceneRef.current,
                architectDslCode: nextCode,
                updatedAt: 'Just now',
              })
            }
            onCompileDslToCanvas={(compiledEls, options) => {
              const latest = sceneRef.current;
              const nextElements = options.replaceScene
                ? compiledEls
                : [...latest.elements, ...compiledEls];
              const nextPages = latest.pages
                ? latest.pages.map((p) => (p.id === activePageId ? { ...p, elements: nextElements } : p))
                : undefined;
              onUpdateScene({
                ...latest,
                elements: nextElements,
                pages: nextPages,
                architectDslCode: options.dslCode ?? latest.architectDslCode,
                architectDslOverrides: options.resetOverrides ? {} : latest.architectDslOverrides,
                updatedAt: 'Just now',
              });
              setSelectedIds([]);
              fitElementsViewport(compiledEls);
              triggerToast(options.summary);
            }}
            onResetDslOverrides={() => {
              const compiled = compileArchitectDslToElements(archDslCode, { manualOverrides: {} });
              if (compiled.elements.length > 0) {
                const nextPages = scene.pages
                  ? scene.pages.map((p) => (p.id === activePageId ? { ...p, elements: compiled.elements } : p))
                  : undefined;
                onUpdateScene({
                  ...scene,
                  elements: compiled.elements,
                  pages: nextPages,
                  architectDslOverrides: {},
                  updatedAt: 'Just now',
                });
                fitElementsViewport(compiled.elements);
                triggerToast('Reset manual drag-drop positions to clean DSL auto-layout');
              } else {
                onUpdateScene({
                  ...scene,
                  architectDslOverrides: {},
                  updatedAt: 'Just now',
                });
              }
            }}
            mapFilters={archMapFilters}
            mapFilterMatchCount={archFilterResult.matchedCount}
            mapFilterTotalCount={archFilterResult.totalModelCount}
            showFiltersBar={showArchFilters}
            onToggleFiltersBar={() => setShowArchFilters((v) => !v)}
            onChangeMapFilters={setArchMapFilters}
            flows={archFlows}
            activeFlowId={activeArchFlow?.id || null}
            activeFlowStepIndex={activeFlowStepIndex}
            isFlowAutoPlaying={isFlowAutoPlaying}
            showFlowBar={showArchFlowPlayer}
            onToggleFlowBar={() => {
              setShowArchFlowPlayer((prev) => {
                const next = !prev;
                if (!next) setIsFlowAutoPlaying(false);
                return next;
              });
            }}
            onSelectFlow={(flowId) => {
              setActiveFlowId(flowId);
              setActiveFlowStepIndex(0);
              setIsFlowAutoPlaying(false);
            }}
            onFlowStepChange={(stepIdx) => {
              setActiveFlowStepIndex(stepIdx);
              const step = activeArchFlow?.steps[stepIdx];
              const firstNodeId = step?.nodeIds[0];
              if (firstNodeId) {
                const target = allPageElements.find((e) => e.id === firstNodeId);
                if (target) focusElementInViewport(target);
              }
            }}
            onToggleFlowAutoPlay={() => setIsFlowAutoPlaying((v) => !v)}
            onAutoGenerateFlow={() => {
              const generated = autoGenerateFlowsFromElements(allPageElements);
              if (generated.length === 0) {
                triggerToast('Connect at least two services with arrows to trace a playable flow');
                return;
              }
              const merged = [...generated, ...archFlows.filter((f) => !generated.some((g) => g.name === f.name))];
              onUpdateScene({
                ...scene,
                architectFlows: merged,
                updatedAt: 'Just now',
              });
              setActiveFlowId(generated[0].id);
              setActiveFlowStepIndex(0);
              setShowArchFlowPlayer(true);
              triggerToast(`Traced ${generated.length} playable architecture flow${generated.length === 1 ? '' : 's'}`);
            }}
            showVerifyDrawer={showArchVerifyDrawer}
            verifyOpenIssueCount={archVerifyOpenIssueCount}
            onToggleVerifyDrawer={() => setShowArchVerifyDrawer((v) => !v)}
            customRules={scene.architectCustomRules}
            dismissedRuleIds={scene.dismissedRuleIds}
            onUpdateCustomRules={(nextRules: ArchitectCustomRule[]) => {
              onUpdateScene({
                ...scene,
                architectCustomRules: nextRules,
                updatedAt: 'Just now',
              });
              triggerToast('Saved team architecture verification rules');
            }}
            onToggleDismissRule={(ruleId: string) => {
              const prev = scene.dismissedRuleIds || [];
              const exists = prev.includes(ruleId);
              const next = exists ? prev.filter((id) => id !== ruleId) : [...prev, ruleId];
              onUpdateScene({
                ...scene,
                dismissedRuleIds: next,
                updatedAt: 'Just now',
              });
            }}
            onFocusElements={(ids: string[]) => {
              setSelectedIds(ids);
              const first = allPageElements.find((e) => ids.includes(e.id));
              if (first) focusElementInViewport(first);
            }}
            onAutoFixIssues={handleAutoFixArchitectIssues}
            inspectedRecordElement={archInspectedRecordElement}
            onCloseRecordDrawer={() => setArchInspectedRecordId(null)}
            onDrillDownPage={(targetPageId: string) => {
              setArchDrillTrail((prev) => {
                const base = prev.length > 0 ? prev : [activePageId];
                return base[base.length - 1] === targetPageId ? base : [...base, targetPageId];
              });
              setArchInspectedRecordId(null);
              handleSelectPage(targetPageId);
            }}
            drillBreadcrumbs={archDrillBreadcrumbs}
            onNavigateBreadcrumb={(targetId: string) => {
              if (targetId.startsWith('c4:')) {
                const rawId = targetId.slice(3);
                const c4Idx = archC4DrillStack.findIndex((s) => s.id === rawId);
                if (c4Idx >= 0) {
                  setArchC4DrillStack((prev) => prev.slice(0, c4Idx + 1));
                  const targetEl = allPageElements.find((e) => e.id === rawId);
                  if (targetEl) focusElementInViewport(targetEl);
                }
                return;
              }
              setArchC4DrillStack([]);
              setArchDrillTrail((prev) => {
                const idx = prev.indexOf(targetId);
                return idx >= 0 ? prev.slice(0, idx + 1) : [targetId];
              });
              setArchInspectedRecordId(null);
              handleSelectPage(targetId);
            }}
            onStepUpDrill={handleStepUpArchDrill}
            pages={boardPages}
            activePageId={activePageId}
            onSelectPage={handleSelectPage}
            onAddPage={handleAddPage}
            onLoadSampleBoard={() => handleLoadModeSamplePage('pro')}
            allPageElements={allPageElements}
            selectedIds={selectedIds}
            selectedElements={selectedElements}
            onSelectIds={setSelectedIds}
            onFocusElement={(elementId) => {
              const target = allPageElements.find((e) => e.id === elementId);
              if (target) focusElementInViewport(target);
            }}
            viewportCenter={canvasCenterWorld}
            onInsertElement={(el, label) => {
              commitElements([...sceneRef.current.elements, el], true, label || 'Insert Architecture Stencil');
              setSelectedIds([el.id]);
              setTool('selection');
            }}
            tool={tool}
            onSelectTool={(t) => setTool(t)}
            onAutoLayout={(dir) => handleAutoLayoutPattern(dir)}
            onAutoArrange={(dir) => {
              const arranged = hierarchicalAutoArrangeElements(
                sceneRef.current.elements,
                dir === 'TB' ? 'down' : 'right'
              );
              commitElements(arranged, true, `Auto-Arrange (${dir})`);
              fitElementsViewport(arranged);
              triggerToast(`Arranged architecture graph (${dir})`);
            }}
            onAutoLegend={handleGenerateDiagramLegend}
            onSyncSchemaToAtlas={handleSyncSchemaToAtlas}
            zoomPct={Math.round(scene.appState.zoom * 100)}
            onZoomIn={() => handleZoomStep(1.18)}
            onZoomOut={() => handleZoomStep(0.84)}
            onResetZoom={() => handleSetZoomPreset(1)}
            onFitCanvas={() => handleZoomToFit('all')}
            showMinimap={showMinimap}
            onToggleMinimap={() => setShowMinimap((v) => !v)}
            scene={scene}
            visibleElements={visibleElements}
            folderContext={folderContext}
            folderName={folderName}
            studioInitialTab={aiTab}
            studioInitialSubMode={aiSubMode}
            auditFindings={auditFindings}
            onSetAuditFindings={(findings) => {
              setAuditFindings(findings);
              setActiveAuditFindingId(findings[0]?.id || null);
            }}
            onStageGhostPreview={handleStageGhostPreview}
            onInsertStudioElements={(generatedEls, replaceScene, options) => {
              const placedEls = replaceScene ? generatedEls : placeElementsInViewport(generatedEls);
              const nextElements = replaceScene ? placedEls : [...sceneRef.current.elements, ...placedEls];
              commitElements(nextElements, true, replaceScene ? 'Sync / Edit Board' : 'Insert Diagram');
              setSelectedIds(replaceScene ? [] : placedEls.map((e) => e.id));
              if (options?.zoomToFit) {
                fitElementsViewport(placedEls);
              }
              triggerToast(options?.summary || `Applied ${placedEls.length} elements onto canvas`);
            }}
            onPatchSelected={(patch) => applyPropertyToSelected(patch)}
            onEditErdTable={(el) => setEditingErdTableId(el.id)}
            snapToPort={snapToPort}
            onToggleSnapToPort={() => {
              const next = !snapToPort;
              updateAppState({ snapToPort: next });
              triggerToast(next ? 'Snap-to-Port ON' : 'Snap-to-Port OFF');
            }}
            gridStyle={activeGridStyle}
            onSetGridStyle={(style) =>
              updateAppState({
                gridStyle: style,
                gridSize: style === 'none' ? null : scene.appState.gridSize || 20,
              })
            }
            onOpenHistory={() => toggleHistoryDrawer()}
            onOpenExport={() => setShowExportModal(true)}
            c4Level={scene.c4Level || 'L2'}
            onChangeC4Level={(lvl) => {
              onUpdateScene({
                ...sceneRef.current,
                c4Level: lvl,
                updatedAt: 'Just now',
              });
              triggerToast(
                lvl === 'L1'
                  ? 'C4 L1 Context View (high-level boundaries)'
                  : lvl === 'L2'
                  ? 'C4 L2 Container View'
                  : 'C4 L3 Detail & Schema View'
              );
            }}
            adrs={scene.adrs || []}
            showAdrDrawer={showArchAdrDrawer}
            onToggleAdrDrawer={() => setShowArchAdrDrawer((v) => !v)}
            onAddAdr={(draft) => {
              const existing = sceneRef.current.adrs || [];
              const nextNum = existing.length + 1;
              const code = `ADR-${String(nextNum).padStart(3, '0')}`;
              const newAdr: ArchitectAdrItem = {
                ...draft,
                id: `adr_${Date.now()}`,
                code,
                updatedAt: new Date().toISOString().slice(0, 10),
              };
              const nextElements = sceneRef.current.elements.map((el) =>
                draft.linkedElementIds.includes(el.id)
                  ? {
                      ...el,
                      adrIds: Array.from(new Set([...(el.adrIds || []), code])),
                      version: el.version + 1,
                    }
                  : el
              );
              const nextPages = sceneRef.current.pages
                ? sceneRef.current.pages.map((p) =>
                    p.id === activePageId ? { ...p, elements: nextElements } : p
                  )
                : undefined;
              onUpdateScene({
                ...sceneRef.current,
                adrs: [newAdr, ...existing],
                elements: nextElements,
                pages: nextPages,
                updatedAt: 'Just now',
              });
              triggerToast(`Created ${code}: ${newAdr.title}`);
            }}
            onUpdateAdr={(adrId, patch) => {
              const existing = sceneRef.current.adrs || [];
              onUpdateScene({
                ...sceneRef.current,
                adrs: existing.map((a) =>
                  a.id === adrId ? { ...a, ...patch, updatedAt: new Date().toISOString().slice(0, 10) } : a
                ),
                updatedAt: 'Just now',
              });
            }}
            onDeleteAdr={(adrId) => {
              const existing = sceneRef.current.adrs || [];
              const target = existing.find((a) => a.id === adrId);
              const targetCode = target ? target.code || target.id : '';
              const nextAdrs = existing.filter((a) => a.id !== adrId);
              const nextElements = targetCode
                ? sceneRef.current.elements.map((el) =>
                    el.adrIds?.includes(targetCode)
                      ? {
                          ...el,
                          adrIds: el.adrIds.filter((c) => c !== targetCode),
                          version: el.version + 1,
                        }
                      : el
                  )
                : sceneRef.current.elements;
              const nextPages = sceneRef.current.pages
                ? sceneRef.current.pages.map((p) =>
                    p.id === activePageId ? { ...p, elements: nextElements } : p
                  )
                : undefined;
              onUpdateScene({
                ...sceneRef.current,
                adrs: nextAdrs,
                elements: nextElements,
                pages: nextPages,
                updatedAt: 'Just now',
              });
            }}
            onToggleAdrLink={(adrId, elementId) => {
              const existing = sceneRef.current.adrs || [];
              const adr = existing.find((a) => a.id === adrId);
              if (!adr) return;
              const adrCode = adr.code || adr.id;
              const isLinked = adr.linkedElementIds.includes(elementId);
              const nextLinked = isLinked
                ? adr.linkedElementIds.filter((id) => id !== elementId)
                : [...adr.linkedElementIds, elementId];
              const nextElements = sceneRef.current.elements.map((el) => {
                if (el.id !== elementId) return el;
                const currentCodes = el.adrIds || [];
                const nextCodes = isLinked
                  ? currentCodes.filter((c) => c !== adrCode)
                  : Array.from(new Set([...currentCodes, adrCode]));
                return { ...el, adrIds: nextCodes, version: el.version + 1 };
              });
              const nextPages = sceneRef.current.pages
                ? sceneRef.current.pages.map((p) =>
                    p.id === activePageId ? { ...p, elements: nextElements } : p
                  )
                : undefined;
              onUpdateScene({
                ...sceneRef.current,
                adrs: existing.map((a) => (a.id === adrId ? { ...a, linkedElementIds: nextLinked } : a)),
                elements: nextElements,
                pages: nextPages,
                updatedAt: 'Just now',
              });
            }}
            blastRadius={archBlastRadius}
            onRunBlastRadius={(elementId) => {
              setArchBlastRadiusFocusId(elementId);
              const res = computeBlastRadius(allPageElements, elementId);
              triggerToast(
                res
                  ? `Blast radius: ${res.upstreamList.length} upstream · ${res.downstreamList.length} downstream`
                  : 'Computed Blast Radius'
              );
            }}
            onClearBlastRadius={() => setArchBlastRadiusFocusId(null)}
            onHighlightDriftNodes={(ids) => {
              setDriftHighlightIds(ids);
              if (ids.length > 0) {
                setSelectedIds(ids);
                const first = allPageElements.find((e) => e.id === ids[0]);
                if (first) focusElementInViewport(first);
              }
            }}
            zenMode={Boolean(scene.appState.zenModeEnabled) || customerReviewMode}
            creativeProMode={creativeProMode}
            onToggleCreativeProMode={handleToggleCreativeProMode}
            onBooleanOp={handleBooleanOp}
            isNodeEditing={Boolean(editingBezierId && selectedElements[0]?.id === editingBezierId)}
            onToggleNodeEditing={handleToggleEditBezierNodes}
            onOpenBrandGraph={() => setShowBrandGraphDrawer(true)}
            onOpenMotionTimeline={() => setShowMotionTimeline(true)}
            workspaceFolders={workspaceFolders}
            workspaceProjects={workspaceProjects}
            activeStyle={activeStyle}
            contextRefs={contextRefs}
            onOpenAiSettings={onOpenAiSettings}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            onReorderLayer={handleReorderLayer}
            onToggleComments={() => setShowCommentsDrawer((v) => !v)}
          >
            {canvasViewportNode}
          </ArchitectWorkbenchShell>
        )}
      </Suspense>

        {/* Comments Review & Notification Inbox Drawer (Workshop & Architect Maps) */}
        {showCommentsDrawer && !isPresenting && workspaceMode !== 'sketch' && (
          <WorkshopCommentsDrawer
            comments={scene.comments}
            visibleElements={visibleElements}
            currentUserName={currentUserName}
            isCommentToolActive={tool === 'comment'}
            commentsFilter={commentsFilter}
            onChangeFilter={setCommentsFilter}
            workshopNotifications={workshopNotifications}
            drawerReplyDrafts={drawerReplyDrafts}
            onChangeReplyDraft={(commentId, value) =>
              setDrawerReplyDrafts((prev) => ({ ...prev, [commentId]: value }))
            }
            onActivatePinTool={() => {
              setTool('comment');
              triggerToast('Click anywhere on the canvas to pin a review comment');
            }}
            onClose={() => setShowCommentsDrawer(false)}
            onMarkNotificationsRead={(ids) =>
              setReadNotificationIds((prev) => Array.from(new Set([...prev, ...ids])))
            }
            onSelectElementAndFocus={(el) => {
              setSelectedIds([el.id]);
              focusElementInViewport(el);
            }}
            onSelectAndFocusComment={handleSelectAndFocusComment}
            onToggleResolveComment={handleToggleResolveComment}
            onDeleteComment={handleDeleteComment}
            onToggleCommentReaction={handleToggleCommentReaction}
            onAddReplyToThread={handleAddReplyToThread}
          />
        )}
      </main>


      {/* MOBILE MAIN MENU FALLBACK SHEET (when triggered from MobileStudioChrome on < 640px) */}
      {!isPresenting && showMainMenu && (
        <div
          className="sm:hidden fixed inset-0 z-50 oc-command-overlay"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setShowMainMenu(false)}
        >
          <div
            role="menu"
            aria-label="Mobile Studio Menu"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="fixed top-16 left-2.5 right-2.5 max-h-[75dvh] overflow-y-auto velum-thin-scroll oc-floating-paper oc-popover-panel !rounded-[20px] velum-menu-surface p-2 text-xs space-y-1"
          >
            {workspaceMode === 'pro' && (
              <button
                type="button"
                data-testid="mobile-open-governance-btn"
                onClick={() => {
                  setShowMainMenu(false);
                  closeAllTransientPopovers();
                  setArchMapExplorerOpen(true);
                }}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] bg-[var(--velum-accent-soft)]/70 hover:bg-[var(--velum-accent-soft)] font-semibold text-[var(--velum-accent)] cursor-pointer"
              >
                <IconLayers className="w-4 h-4" />
                <span>Architecture Governance (6 Pillars)</span>
              </button>
            )}
            {onOpenTemplateStudio && (
              <button
                type="button"
                data-testid="mobile-menu-insert-template-btn"
                onClick={() => {
                  setShowMainMenu(false);
                  onOpenTemplateStudio({ mode: 'insert' });
                }}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-accent-soft)] font-semibold text-[var(--velum-accent)] cursor-pointer"
              >
                <IconFlowGraph className="w-4 h-4" />
                <span>Insert Diagram Template</span>
              </button>
            )}
            {onOpenNewCanvasModal && (
              <button
                type="button"
                data-testid="mobile-menu-new-canvas-btn"
                onClick={() => {
                  setShowMainMenu(false);
                  onOpenNewCanvasModal();
                }}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-accent-soft)] font-semibold text-[var(--velum-accent)] cursor-pointer"
              >
                <IconPlus className="w-4 h-4" />
                <span>New Canvas from Template</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowMainMenu(false);
                onBackToWorkspace();
              }}
              className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-accent-soft)] font-semibold text-[var(--velum-accent)] cursor-pointer"
            >
              <IconFolder className="w-4 h-4" />
              <span>Back to Calque Workspace</span>
            </button>
            <div className="my-1 border-t border-[var(--velum-border)] pt-1 space-y-1">
              <button
                type="button"
                data-testid="mobile-menu-pro-toggle"
                onClick={() => {
                  handleToggleCreativeProMode();
                  setShowMainMenu(false);
                }}
                className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
              >
                <span>Creative Mode</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11px] font-semibold">
                  {creativeProMode ? 'Pro' : 'Easy'}
                </span>
              </button>
              <button
                type="button"
                data-testid="mobile-menu-brand-graph"
                onClick={() => {
                  setShowMainMenu(false);
                  setShowBrandGraphDrawer(true);
                }}
                className="w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: activeBrandKit.primaryColor }}
                  />
                  <span>Brand &amp; Unified Graph</span>
                </span>
                <span className="text-[11px] text-[var(--velum-ink-muted)] truncate max-w-[100px]">
                  {activeBrandKit.name}
                </span>
              </button>
              <button
                type="button"
                data-testid="mobile-menu-codirector"
                onClick={() => {
                  setShowMainMenu(false);
                  setShowCoDirectorModal(true);
                }}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] bg-[var(--velum-accent-soft)]/70 hover:bg-[var(--velum-accent-soft)] font-semibold text-[var(--velum-accent)] cursor-pointer"
              >
                <IconSpark className="w-4 h-4" />
                <span>AI Co-Director</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  data-testid="mobile-menu-resize"
                  onClick={() => {
                    setShowMainMenu(false);
                    setShowMagicResizeModal(true);
                  }}
                  className="min-h-[40px] px-3 rounded-full border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
                >
                  Magic Resize
                </button>
                <button
                  type="button"
                  data-testid="mobile-menu-motion"
                  onClick={() => {
                    setShowMainMenu(false);
                    setShowMotionTimeline((v) => !v);
                  }}
                  className="min-h-[40px] px-3 rounded-full border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
                >
                  Motion
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowMainMenu(false);
                onBackToMarketing();
              }}
              className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
            >
              <VelumBrandMark className="w-4 h-4" />
              <span>Calque Overview</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMainMenu(false);
                void handleOpenLocalFile();
              }}
              className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
            >
              <IconUpload className="w-4 h-4 text-[var(--velum-ink-muted)]" />
              <span>Open Local .excalidraw</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMainMenu(false);
                void handleSaveLocalFile();
              }}
              className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer"
            >
              <IconDownload className="w-4 h-4 text-[var(--velum-pine)]" />
              <span>Save to Local File</span>
            </button>
            <button
              type="button"
              onClick={() => {
                commitElements([]);
                setSelectedIds([]);
                setShowMainMenu(false);
                triggerToast('Canvas cleared (Undo to restore)');
              }}
              className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-[12px] text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 font-medium cursor-pointer"
            >
              <IconTrash className="w-4 h-4" />
              <span>Clear Canvas</span>
            </button>
          </div>
        </div>
      )}



      {/* LAYERS & SCENE OUTLINE PANEL (Right Slide-Over) */}
      {showLayersPanel && !isPresenting && (
        <CanvasLayersPanel
          visibleElements={allPageElements}
          selectedIds={selectedIds}
          facilitatorMode={workspaceMode === 'workshop' ? facilitatorMode : true}
          renderLayerIcon={renderLayerIcon}
          onClose={() => setShowLayersPanel(false)}
          onSelectElement={(elId, shiftKey) => {
            if (shiftKey) {
              setSelectedIds((prev) =>
                prev.includes(elId) ? prev.filter((id) => id !== elId) : [...prev, elId]
              );
            } else {
              setSelectedIds([elId]);
            }
          }}
          onFocusElement={focusElementInViewport}
          onToggleElementLock={handleToggleElementLockedById}
          onToggleHidden={handleToggleElementHidden}
          onToggleMask={handleToggleLayerMask}
          onSetColorTag={handleSetLayerColorTag}
          onTidyGrid={handleTidyGrid}
          onGroupToggle={handleGroupToggle}
        />
      )}

      {/* RIGHT-CLICK CANVAS CONTEXT MENU */}
      {contextMenu && (
        <CanvasContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          worldPoint={contextMenu.worldPoint}
          viewportWidth={viewportSize.width}
          viewportHeight={viewportSize.height}
          selectedIds={selectedIds}
          selectedElements={selectedElements}
          hasCopiedStyle={Boolean(copiedStyle)}
          clipboardCount={clipboardElements.length}
          activeGridLabel={gridBadgeLabel[activeGridStyle]}
          onClose={() => setContextMenu(null)}
          onCut={handleCutSelected}
          onCopy={handleCopySelected}
          onDuplicate={handleDuplicateSelected}
          onCopyStyles={handleCopyStyles}
          onPasteStyles={handlePasteStyles}
          onBringToFront={() => handleReorderLayer('front')}
          onSendToBack={() => handleReorderLayer('back')}
          onGroupToggle={handleGroupToggle}
          onTidyGrid={handleTidyGrid}
          onToggleLockSelected={handleToggleLockSelected}
          onWrapInFrame={handleWrapInFrame}
          onDeleteSelected={handleDeleteSelected}
          onPasteHere={handlePasteClipboard}
          onSelectAll={() => setSelectedIds(visibleElements.filter((e) => !e.locked).map((e) => e.id))}
          onCycleGridStyle={handleCycleGridStyle}
          onResetViewport={() => updateAppState({ zoom: 1, scrollX: 140, scrollY: 40 })}
        />
      )}



      {/* ===================================================================== */}
      {/* CINEMATIC PRESENTATION MODE + SPOTLIGHT + SLIDE OVERVIEW GRID         */}
      {/* ===================================================================== */}
      {isPresenting && (
        <>
          {showSlideOverview && frames.length > 0 && (
            <div
              data-testid="presentation-slide-overview"
              className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(36rem,calc(100vw-2rem))] rounded-[20px] bg-[var(--velum-surface)]/95 text-[var(--velum-ink)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)] p-4 backdrop-blur-md"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                  Slide Overview ({frames.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowSlideOverview(false)}
                  className="px-2.5 py-0.5 rounded-full text-[11px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {frames.map((frame, idx) => {
                  const active = idx === activeSlideIndex;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => {
                        setActiveSlideIndex(idx);
                        setShowSlideOverview(false);
                      }}
                      className={`p-2.5 rounded-[12px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                      }`}
                    >
                      <div className={`text-[11px] font-mono tabular-nums ${active ? 'opacity-80' : 'text-[var(--velum-ink-muted)]'}`}>SLIDE {idx + 1}</div>
                      <div className="text-[12px] font-semibold truncate mt-0.5">
                        {frame.frameName || `Frame ${idx + 1}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showSpeakerNotes && frames[activeSlideIndex] && (
            <div
              data-testid="presentation-speaker-notes"
              className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(36rem,calc(100vw-2rem))] rounded-[20px] bg-[var(--velum-surface)]/95 text-[var(--velum-ink)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)] p-4 space-y-2 backdrop-blur-md"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Speaker Notes · {frames[activeSlideIndex].frameName || `Slide ${activeSlideIndex + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSpeakerNotes(false)}
                  className="px-2.5 py-0.5 rounded-full text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Close
                </button>
              </div>
              <textarea
                rows={3}
                aria-label="Active slide speaker notes"
                value={frames[activeSlideIndex].speakerNotes || ''}
                onChange={(e) =>
                  handleUpdateFrameMeta(frames[activeSlideIndex].id, {
                    speakerNotes: e.target.value,
                  })
                }
                placeholder="Type talking points for this slide..."
                className="w-full p-3 rounded-[12px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] resize-none"
              />
            </div>
          )}

          <div
            data-testid="presentation-control-bar"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--velum-ink)] text-[var(--velum-surface)] shadow-[var(--shadow-l3)] border border-[var(--velum-border-strong)] backdrop-blur-md max-w-[calc(100vw-24px)] overflow-x-auto"
          >
            <button
              type="button"
              aria-label="Previous Slide"
              disabled={activeSlideIndex <= 0}
              onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center disabled:opacity-30 cursor-pointer shrink-0"
            >
              <IconChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono-tabular font-semibold whitespace-nowrap px-1.5">
              {frames.length > 0
                ? `${activeSlideIndex + 1} / ${frames.length} · ${frames[activeSlideIndex]?.frameName || ''}`
                : 'No Slide Frames'}
            </span>
            {frames.length === 0 && (
              <button
                type="button"
                data-testid="presentation-auto-frame-btn"
                onClick={() => {
                  handleAutoWrapBoardAsSlide();
                  setActiveSlideIndex(0);
                }}
                className="px-3 py-1 rounded-full bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:opacity-90 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                + Auto-Frame Slide 1
              </button>
            )}
            <button
              type="button"
              aria-label="Next Slide"
              disabled={activeSlideIndex >= Math.max(0, frames.length - 1)}
              onClick={() => setActiveSlideIndex((i) => Math.min(frames.length - 1, i + 1))}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center disabled:opacity-30 cursor-pointer shrink-0"
            >
              <IconChevronRight className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-white/15 shrink-0" />

            <button
              type="button"
              data-testid="presentation-overview-btn"
              onClick={() => {
                setShowSpeakerNotes(false);
                setShowSlideOverview((v) => !v);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                showSlideOverview ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)]' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              data-testid="presentation-notes-btn"
              onClick={() => {
                setShowSlideOverview(false);
                setShowSpeakerNotes((v) => !v);
              }}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                showSpeakerNotes ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)]' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              Notes
            </button>
            <button
              type="button"
              data-testid="presentation-spotlight-btn"
              onClick={() => setSpotlightEnabled((v) => !v)}
              title="Dim everything outside the active slide frame (S)"
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                spotlightEnabled ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)]' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              Spotlight
            </button>
            <button
              type="button"
              onClick={() => {
                const currentFrame = frames[activeSlideIndex];
                if (currentFrame) focusOnFrame(currentFrame);
              }}
              title="Re-center camera on active slide (R)"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Center (R)
            </button>
            <button
              type="button"
              data-testid="presentation-laser-btn"
              onClick={() => setTool(tool === 'laser' ? 'hand' : 'laser')}
              title="Toggle live Laser Pointer (K)"
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tool === 'laser' ? 'bg-[var(--velum-danger)] text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              Laser
            </button>
            <button
              type="button"
              data-testid="presentation-remote-btn"
              onClick={() => setShowPresentationRemoteModal(true)}
              title="Open Phone Presentation QR Remote"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              📱 Phone Remote
            </button>
            <button
              type="button"
              data-testid="presentation-export-pptx-btn"
              onClick={handleExportPPTX}
              title="Export Slides to PowerPoint .pptx"
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              PPTX
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSlideOverview(false);
                setShowSpeakerNotes(false);
                setSpotlightEnabled(false);
                setIsPresenting(false);
              }}
              className="px-3.5 py-1 rounded-full bg-[var(--velum-surface)] hover:opacity-90 text-[var(--velum-ink)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
            >
              Exit
            </button>
          </div>
        </>
      )}

      {/* SCENE VERSION HISTORY DRAWER */}
      {showHistoryDrawer && (
        <SceneHistoryDrawer
          versions={scene.versions}
          snapshotLabel={snapshotLabel}
          onChangeSnapshotLabel={setSnapshotLabel}
          onSaveSnapshot={handleSaveSnapshot}
          onRestoreVersion={(ver) => {
            commitElements(ver.elements);
            triggerToast(`Reverted to "${ver.label}"`);
          }}
          onClose={() => setShowHistoryDrawer(false)}
        />
      )}

      {/* Phase 3 (P2.1): Floating Non-Destructive Ghost Preview Accept / Discard Banner */}
      {ghostPreview && (
        <div
          data-testid="ghost-preview-banner"
          className="fixed top-[160px] xl:top-[108px] left-1/2 -translate-x-1/2 z-40 oc-floating-paper !rounded-full flex items-center gap-2.5 px-4 py-1.5 border border-[var(--velum-accent)] text-xs max-w-[92vw]"
        >
          <span className="font-semibold text-[var(--velum-ink)] truncate max-w-[340px]">
            Ghost Preview: {ghostPreview.summary}
          </span>
          <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap shrink-0">
            ({ghostPreview.elements.length} items)
          </span>
          <button
            type="button"
            data-testid="accept-ghost-preview-btn"
            onClick={handleAcceptGhostPreview}
            className="px-3 py-1 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            Accept &amp; Commit
          </button>
          <button
            type="button"
            data-testid="discard-ghost-preview-btn"
            onClick={() => {
              setGhostPreview(null);
              triggerToast('Discarded ghost preview');
            }}
            className="px-2.5 py-1 rounded-full border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            Discard
          </button>
        </div>
      )}

      {/* Phase 3 (P2.3): Floating Visual Diff Inspection Banner */}
      {activeDiff && activeDiffCheckpoint && (
        <div className="fixed top-[160px] xl:top-[108px] left-1/2 -translate-x-1/2 z-40 oc-floating-paper !rounded-full flex items-center gap-3 px-4 py-1.5 text-xs">
          <span className="font-semibold text-[var(--velum-ink)]">
            Diff vs &ldquo;{activeDiffCheckpoint.label}&rdquo;
          </span>
          <span className="font-mono-tabular text-[var(--velum-pine)] font-semibold">+{activeDiff.added.length} added</span>
          <span className="font-mono-tabular text-[var(--velum-brass)] font-semibold">~{activeDiff.modified.length} changed</span>
          <span className="font-mono-tabular text-[var(--velum-danger)] font-semibold">-{activeDiff.removed.length} removed</span>
          <button
            type="button"
            onClick={() => setDiffCheckpointId(null)}
            className="px-2.5 py-1 rounded-full border border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] font-medium cursor-pointer transition-colors"
          >
            Exit Diff
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STANDALONE AI STUDIO DRAWER (Sketch / Workshop Command Palette only)  */}
      {/* ===================================================================== */}
      {showAIDrawer && !customerReviewMode && workspaceMode !== 'pro' && (
        <Suspense fallback={null}>
          <AIStudioDrawer
            isOpen={showAIDrawer}
            initialTab={aiTab}
            initialSubMode={aiSubMode}
            scene={scene}
            currentElements={visibleElements}
            selectedElements={selectedElements}
            workspaceMode={workspaceMode}
            folderContext={folderContext}
            folderName={folderName}
            appTheme={effectiveTheme}
            splitWidth={rightSplitWidth}
            onChangeSplitWidth={setRightSplitWidth}
            auditFindings={auditFindings}
            onSetAuditFindings={(findings) => {
              setAuditFindings(findings);
              setActiveAuditFindingId(findings[0]?.id || null);
            }}
            onStageGhostPreview={handleStageGhostPreview}
            onInsertElements={(generatedEls, replaceScene, options) => {
              const placedEls = replaceScene ? generatedEls : placeElementsInViewport(generatedEls);
              const nextElements = replaceScene ? placedEls : [...sceneRef.current.elements, ...placedEls];
              commitElements(nextElements, true, replaceScene ? 'Sync / Edit Board' : 'Insert Diagram');
              setSelectedIds(replaceScene ? [] : placedEls.map((e) => e.id));
              if (!options?.keepDrawerOpen) {
                setShowAIDrawer(false);
              }
              if (options?.zoomToFit) {
                fitElementsViewport(placedEls);
              }
              triggerToast(options?.summary || `Applied ${placedEls.length} elements onto canvas`);
            }}
            onClose={() => setShowAIDrawer(false)}
          />
        </Suspense>
      )}

      {/* SHARE, CUSTOMER REVIEW & EXPORT MODAL */}
      {showShareModal && (
        <CanvasShareReviewModal
          shareAccess={shareAccess}
          shareBusy={shareBusy}
          offlineShareBusy={offlineShareBusy}
          shareUrl={shareUrl}
          offlineShareUrl={offlineShareUrl}
          onChangeShareAccess={setShareAccess}
          onLaunchCustomerReview={() => {
            setShowShareModal(false);
            closeAllTransientPopovers();
            setShowStencilDrawer(false);
            setShowInspectorDrawer(false);
            setShowAIDrawer(false);
            setCustomerReviewMode(true);
            triggerToast('Customer Review Mode active — Comments & Pan/Zoom enabled');
          }}
          onExportPNG={(cfg) => {
            void handleSmartExportPNG(cfg);
          }}
          onExportJPG={(cfg) => {
            void handleSmartExportJPG(cfg);
          }}
          onExportSVG={(cfg) => handleSmartExportSVG(cfg)}
          onExportMarkdownSpec={handleExportMarkdownSpec}
          onExportDeck={handleExportDeck}
          onExportJSON={handleExportJSON}
          onLoadJSON={() => {
            setShowShareModal(false);
            void handleOpenLocalFile();
          }}
          onPublishShare={handlePublishShare}
          onGenerateOfflineShareLink={() => {
            void handleGenerateOfflineShareLink();
          }}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* ===================================================================== */}
      {/* SMART EXPORT STUDIO + OFFLINE VAULT BACKUP MODAL                      */}
      {/* ===================================================================== */}
      {showExportModal && (
        <Suspense fallback={null}>
          <SmartExportModal
            isOpen={showExportModal}
            sceneTitle={scene.title}
            elements={visibleElements}
            selectedIds={selectedIds}
            selectedCount={selectedElements.length}
            canvasBackground={scene.appState.viewBackgroundColor || (isDark ? '#0D1017' : '#F7F8FA')}
            theme={isDark ? 'dark' : 'light'}
            vaultSizeLabel={vaultSizeLabel || 'Local Vault'}
            onClose={() => setShowExportModal(false)}
            onExportPNG={(cfg) => {
              void handleSmartExportPNG(cfg);
              setShowExportModal(false);
            }}
            onExportJPG={(cfg) => {
              void handleSmartExportJPG(cfg);
              setShowExportModal(false);
            }}
            onCopyPNG={(cfg) => {
              void handleCopyPNG(cfg);
            }}
            onExportSVG={(cfg) => {
              handleSmartExportSVG(cfg);
              setShowExportModal(false);
            }}
            onCopySVG={(cfg) => {
              void handleCopySVG(cfg);
            }}
            onPrintTiledPoster={(cfg, tiling) => {
              handlePrintTiledPoster(cfg, tiling);
            }}
            onDownloadTiledHtml={(cfg, tiling) => {
              handleDownloadTiledHtml(cfg, tiling);
            }}
            onExportCanvasJSON={() => {
              const payload = {
                format: 'velum-canvas',
                version: 2,
                exportedAt: new Date().toISOString(),
                title: scene.title,
                activePageId,
                pages: boardPages.map((p) =>
                  p.id === activePageId ? { ...p, elements: visibleElements } : p
                ),
                appState: scene.appState,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${(scene.title || 'studio-board').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.canvas.json`;
              a.click();
              URL.revokeObjectURL(url);
              triggerToast('Exported full multi-page .canvas.json');
              setShowExportModal(false);
            }}
            onExportJSON={() => {
              handleExportJSON();
              setShowExportModal(false);
            }}
            onExportDrawioXml={() => {
              handleExportDrawioXml();
              setShowExportModal(false);
            }}
            onExportMermaid={() => {
              handleExportMermaid();
              setShowExportModal(false);
            }}
            onCopyMermaid={() => {
              void handleCopyMermaid();
            }}
            onExportMarkdown={() => {
              handleExportMarkdownSpec();
              setShowExportModal(false);
            }}
            onExportDeck={() => {
              handleExportDeck();
              setShowExportModal(false);
            }}
            onExportPDF={() => {
              handleExportPDF();
              setShowExportModal(false);
            }}
            onExportPPTX={() => {
              handleExportPPTX();
              setShowExportModal(false);
            }}
            onDownloadFullVaultBackup={() => {
              if (onDownloadFullVaultBackup) {
                onDownloadFullVaultBackup();
                triggerToast('Downloaded full offline .velum.json vault backup');
              } else {
                handleExportJSON();
              }
            }}
            onImportFullVaultBackup={(file) => {
              if (onImportFullVaultBackup) {
                onImportFullVaultBackup(file);
                triggerToast('Restored offline vault backup');
                setShowExportModal(false);
              }
            }}
          />
        </Suspense>
      )}



      {colorStudioMode && (
        <div className="fixed inset-0 z-40 pointer-events-none">
          <div
            className="fixed inset-0 pointer-events-auto bg-black/15 dark:bg-black/30 backdrop-blur-[0.5px] transition-opacity"
            onPointerDown={() => setColorStudioMode(null)}
            onClick={() => setColorStudioMode(null)}
          />
          <div
            className="fixed top-18 sm:top-20 left-2.5 right-2.5 sm:right-auto sm:left-[64px] z-40 flex justify-center sm:block pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <ColorStudioPopover
              mode={colorStudioMode}
              value={colorStudioMode === 'stroke' ? strokeColor : backgroundColor}
              recentColors={recentColors}
              gradientEnabled={
                selectedElements[0]?.fillStyle === 'gradient' || Boolean(selectedElements[0]?.gradientEndColor)
              }
              gradientEndColor={selectedElements[0]?.gradientEndColor || '#ffffff'}
              gradientAngle={selectedElements[0]?.gradientAngle ?? 135}
              shadow={selectedElements[0]?.shadow || 'none'}
              fillOpacity={selectedElements[0]?.fillOpacity ?? 100}
              borderRadius={selectedElements[0]?.borderRadius ?? 12}
              onChangeColor={(hex) => handlePickColor(colorStudioMode, hex)}
              onActivateEyedropper={() => {
                setColorStudioMode(null);
                setTool('eyedropper');
                triggerToast('Eyedropper active — click canvas to sample stroke (Shift+Click for fill)');
              }}
              onChangeGradient={(patch) => {
                const updates: Partial<ExcalidrawElement> = {};
                if (patch.enabled !== undefined) {
                  updates.fillStyle = patch.enabled ? 'gradient' : 'solid';
                  setFillStyle(patch.enabled ? 'gradient' : 'solid');
                }
                if (patch.endColor !== undefined) updates.gradientEndColor = patch.endColor;
                if (patch.angle !== undefined) updates.gradientAngle = patch.angle;
                applyPropertyToSelected(updates);
              }}
              onChangeShadow={(shadow) => applyPropertyToSelected({ shadow })}
              onChangeFillOpacity={(fillOpacity) => applyPropertyToSelected({ fillOpacity })}
              onChangeBorderRadius={(borderRadius) => applyPropertyToSelected({ borderRadius })}
              onClose={() => setColorStudioMode(null)}
            />
          </div>
        </div>
      )}

      {showWebEmbedModal && (
        <Suspense fallback={null}>
          <SketchWebEmbedModal
            isOpen={showWebEmbedModal}
            initialUrl={editingEmbedElement?.embedUrl || ''}
            initialTitle={editingEmbedElement?.embedTitle || ''}
            editingElementId={editingEmbedElement?.id || null}
            onClose={() => {
              setShowWebEmbedModal(false);
              setEditingEmbedElement(null);
            }}
            onSubmit={handleSubmitWebEmbed}
          />
        </Suspense>
      )}

      {showTraceRefModal && (
        <Suspense fallback={null}>
          <TraceReferenceModal
            isOpen={showTraceRefModal}
            viewportCenter={canvasCenterWorld}
            strokeColor={strokeColor}
            strokeWidth={strokeWidth}
            onClose={() => setShowTraceRefModal(false)}
            onInsertUnderlay={(underlay) => {
              commitElements([underlay, ...sceneRef.current.elements], true, 'Insert Tracing Sheet');
              setSelectedIds([]);
              setTool('freedraw');
              triggerToast('Tracing sheet locked underneath — draw right on top!');
            }}
            onInsertVectorStrokes={(strokes) => {
              const gid = strokes.length > 1 ? `trace_grp_${Date.now().toString(36)}` : null;
              const grouped = gid
                ? strokes.map((s) => ({ ...s, groupIds: [...(s.groupIds || []), gid] }))
                : strokes;
              commitElements([...sceneRef.current.elements, ...grouped], true, 'Vectorize Trace Strokes');
              setSelectedIds(grouped.map((s) => s.id));
              setTool('selection');
              triggerToast(`Inserted ${grouped.length} editable vector ink strokes`);
            }}
            onOpenAiPhotoToCanvas={() => {
              setAiTab('diagram');
              setAiSubMode('photo');
              setShowAIDrawer(true);
            }}
          />
        </Suspense>
      )}

      {showFindReplace && (
        <Suspense fallback={null}>
          <FindReplacePanel
            isOpen={showFindReplace}
            elements={visibleElements}
            onClose={() => setShowFindReplace(false)}
            onJumpToElement={(elId) => {
              const target = visibleElements.find((e) => e.id === elId);
              if (target) {
                setSelectedIds([target.id]);
                focusElementInViewport(target);
              }
            }}
            onReplaceOne={(elId, findText, replaceText, options) => {
              const { elements: nextEls, replacedCount } = replaceTextInElements(
                scene.elements,
                findText,
                replaceText,
                elId,
                options
              );
              if (replacedCount > 0) {
                commitElements(nextEls, true, 'Replace Text');
                triggerToast(`Replaced ${replacedCount} match`);
              }
            }}
            onReplaceAll={(findText, replaceText, options) => {
              const { elements: nextEls, replacedCount } = replaceTextInElements(
                scene.elements,
                findText,
                replaceText,
                undefined,
                options
              );
              if (replacedCount > 0) {
                commitElements(nextEls, true, 'Replace All Text');
                triggerToast(`Replaced ${replacedCount} occurrences across canvas`);
              }
            }}
          />
        </Suspense>
      )}



      {/* Interactive ERD Table Schema Editor Modal */}
      {editingErdTableId && (() => {
        const erdEl = visibleElements.find((e) => e.id === editingErdTableId);
        if (!erdEl) return null;
        return (
          <Suspense fallback={null}>
            <ErdTableEditorModal
              element={erdEl}
              onClose={() => setEditingErdTableId(null)}
              onSave={(_elementId, patch) => {
                const next = scene.elements.map((item) =>
                  item.id === erdEl.id
                    ? { ...item, ...patch, version: item.version + 1 }
                    : item
                );
                commitElements(next, true, 'Update ERD Table Schema');
                setEditingErdTableId(null);
                triggerToast(`Updated schema for "${patch.text || erdEl.text || 'ERD Table'}"`);
              }}
            />
          </Suspense>
        );
      })()}

      {/* TABLE / CSV / MARKDOWN LIST TO CANVAS GENERATOR MODAL */}
      {showTableModal && (
        <TableCsvModal
          mode={tableModalMode}
          value={tableInputText}
          onChangeValue={setTableInputText}
          onInsert={handleInsertTableFromText}
          onClose={() => setShowTableModal(false)}
        />
      )}

      {/* ===================================================================== */}
      {/* WORKSHOP AI ASSIST — PREVIEW BEFORE APPLY MODAL                        */}
      {/* ===================================================================== */}
      {estimationModalState.open && (
        <Suspense fallback={null}>
          <WorkshopEstimationModal
            initialTab={estimationModalState.tab}
            selectedElements={selectedElements}
            activePeerNames={[currentUserName, ...remotePeers.map((p) => p.name)].filter(Boolean)}
            onApplyPokerEstimate={handleApplyPokerEstimate}
            onInsertRiceTable={handleInsertRiceTable}
            onApplyRiceToSelection={handleApplyRiceScoreToSelection}
            onClose={() => setEstimationModalState((s) => ({ ...s, open: false }))}
          />
        </Suspense>
      )}

      {showWorkshopAiModal && (
        <WorkshopAiAssistModal
          action={workshopAiAction}
          prompt={workshopAiPrompt}
          targetLang={workshopAiTargetLang}
          busy={workshopAiBusy}
          warning={workshopAiWarning}
          proposal={workshopAiProposal}
          providerLabel={workshopAiProviderLabel}
          onChangePrompt={setWorkshopAiPrompt}
          onRequestPreview={(act, lang) => {
            void handleRequestWorkshopAiPreview(act, lang);
          }}
          onApply={handleApplyWorkshopAiProposal}
          onClose={() => {
            setShowWorkshopAiModal(false);
            setWorkshopAiProposal(null);
          }}
        />
      )}

      {/* ===================================================================== */}
      {/* UNIFIED COMMAND PALETTE (⌘K — All Boards, Deep Text, Pages, Actions) */}
      {/* ===================================================================== */}
      {showCommandPalette && (
        <Suspense fallback={null}>
          <UnifiedCommandPalette
            isOpen={showCommandPalette}
            onClose={() => setShowCommandPalette(false)}
            allScenes={allScenes.length > 0 ? allScenes : [scene]}
            activeSceneId={scene.id}
            pages={boardPages}
            bookmarks={scene.bookmarks || []}
            actions={unifiedCommandActions}
            onSwitchScene={(targetSceneId, focusElId) => {
              if (targetSceneId === scene.id && focusElId) {
                const targetEl = visibleElements.find((e) => e.id === focusElId);
                if (targetEl) {
                  setSelectedIds([targetEl.id]);
                  focusElementInViewport(targetEl);
                }
              } else if (onSwitchScene) {
                onSwitchScene(targetSceneId, focusElId);
              }
            }}
            onSelectPage={handleSelectPage}
            onJumpBookmark={handleJumpBookmark}
          />
        </Suspense>
      )}

      {/* Task Tracker Issue Sync Modal (Two-Way GitHub, Linear & Jira) */}
      {showIssueSyncModal && (
        <Suspense fallback={null}>
          <IssueSyncModal
            elements={selectedElements}
            allElements={visibleElements}
            onClose={() => setShowIssueSyncModal(false)}
            onIssuesCreated={(nextEls, results) => {
              commitElements(nextEls, true, 'Sync to Tracker');
              triggerToast(
                `Synced ${results.length} issue${results.length === 1 ? '' : 's'}: ${results
                  .map((r) => r.identifier)
                  .join(', ')}`
              );
            }}
            onStatusesPulled={(nextEls, updatedCount) => {
              commitElements(nextEls, true, 'Pull Tracker Statuses');
              triggerToast(
                `Refreshed ${updatedCount} linked tracker card${updatedCount === 1 ? '' : 's'}.`
              );
            }}
          />
        </Suspense>
      )}

      {/* Phone Presentation QR Remote Modal */}
      {showPresentationRemoteModal && (
        <Suspense fallback={null}>
          <PresentationRemoteModal
            sceneId={scene.id}
            activeSlide={activeSlideIndex}
            totalSlides={frames.length}
            onClose={() => setShowPresentationRemoteModal(false)}
            onNextSlide={() => setActiveSlideIndex((i) => Math.min(frames.length - 1, i + 1))}
            onPrevSlide={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
            onToggleSpotlight={() => setSpotlightEnabled((v) => !v)}
          />
        </Suspense>
      )}

      {/* Wireframe-to-Tailwind React Code Export Modal */}
      {compiledWireframeCode && (
        <Suspense fallback={null}>
          <WireframeCodeExportModal
            compiled={compiledWireframeCode}
            elements={wireframeExportElements}
            initialTheme={effectiveTheme}
            sceneTitle={scene.title}
            onClose={() => setCompiledWireframeCode(null)}
          />
        </Suspense>
      )}

      {/* Async Workshop Talktrack Walkthroughs Modal */}
      {showTalktrackModal && (
        <Suspense fallback={null}>
          <TalktrackModal
            isOpen={showTalktrackModal}
            onClose={() => setShowTalktrackModal(false)}
            talktracks={scene.talktracks || []}
            currentUserName={currentUserName}
            currentViewport={{
              scrollX: scene.appState.scrollX,
              scrollY: scene.appState.scrollY,
              zoom: scene.appState.zoom,
              pageId: activePageId,
            }}
            onSaveTalktrack={handleSaveTalktrack}
            onDeleteTalktrack={handleDeleteTalktrack}
            onNavigateChapter={handleNavigateTalktrackChapter}
          />
        </Suspense>
      )}

      {showBrandGraphDrawer && (
        <Suspense fallback={null}>
          <BrandKitAndGraphDrawer
            open={showBrandGraphDrawer}
            onClose={() => setShowBrandGraphDrawer(false)}
            graphState={unifiedGraph}
            onUpdateGraphState={updateUnifiedGraph}
            allScenes={allScenes && allScenes.length > 0 ? allScenes : [scene]}
            currentStudio={resolveSceneSubApp(scene)}
            selectedElements={selectedElements}
            viewportCenter={canvasCenterWorld}
            onApplyBrandKitToBoard={handleApplyBrandKitToBoard}
            onInsertElements={(els, label) => {
              const staggered = offsetElementsToPreventStacking(els, sceneRef.current.elements);
              commitElements([...sceneRef.current.elements, ...staggered], true, label);
              setSelectedIds(staggered.map((e) => e.id));
              setTool('selection');
              triggerToast(label);
            }}
            onPropagateSymbol={handlePropagateSymbol}
            onJumpToScene={(sid) => {
              setShowBrandGraphDrawer(false);
              onSwitchScene?.(sid);
            }}
            onBindVariableToSelection={handleBindVariableToSelection}
          />
        </Suspense>
      )}

      {showCoDirectorModal && (
        <Suspense fallback={null}>
          <CreativeCoDirectorModal
            open={showCoDirectorModal}
            onClose={() => setShowCoDirectorModal(false)}
            studio={resolveSceneSubApp(scene)}
            brandKit={activeBrandKit}
            elements={visibleElements}
            selectedElements={selectedElements}
            viewportCenter={canvasCenterWorld}
            onApplyDirectorEdits={handleApplyDirectorEdits}
            onInsertGeneratedAsset={handleInsertGeneratedAsset}
            onUndoLastAi={handleUndoLastAi}
            canUndoAi={canUndoAi}
            onAutoFixContrastAndBrand={handleAutoFixContrastAndBrand}
          />
        </Suspense>
      )}

      {showMagicResizeModal && (
        <Suspense fallback={null}>
          <MagicResizeModal
            open={showMagicResizeModal}
            onClose={() => setShowMagicResizeModal(false)}
            elements={visibleElements}
            brandKit={activeBrandKit}
            viewportCenter={canvasCenterWorld}
            onApplyResize={(nextEls, label) => {
              commitElements(nextEls, true, label);
              fitElementsViewport(nextEls);
              triggerToast(label);
            }}
            onInsertTemplate={(created, label) => {
              const staggered = offsetElementsToPreventStacking(created, sceneRef.current.elements);
              commitElements([...sceneRef.current.elements, ...staggered], true, label);
              setSelectedIds(staggered.map((e) => e.id));
              fitElementsViewport(staggered);
              triggerToast(label);
            }}
          />
        </Suspense>
      )}

      {/* ===================================================================== */}
      {/* KEYBOARD & MOUSE SHORTCUTS ATLAS MODAL                                */}
      {/* ===================================================================== */}
      {showShortcutsModal && (
        <Suspense fallback={null}>
          <ShortcutsModal
            isOpen={showShortcutsModal}
            onClose={() => setShowShortcutsModal(false)}
          />
        </Suspense>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          data-testid="studio-toast"
          onPointerDown={(e) => e.stopPropagation()}
          className={`fixed left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-[var(--velum-ink)] text-[var(--velum-surface)] text-xs font-medium shadow-[0_4px_16px_rgba(0,0,0,0.06)] velum-animate-in inline-flex items-center gap-2.5 ${
            toastAction ? 'pointer-events-auto' : 'pointer-events-none'
          } ${
            isPresenting
              ? 'top-6'
              : workspaceMode === 'pro'
              ? 'top-[94px]'
              : 'bottom-20 lg:bottom-28'
          }`}
        >
          <span>{toastMsg}</span>
          {toastAction && (
            <button
              type="button"
              data-testid="toast-action-btn"
              onClick={() => {
                const fn = toastAction.onAction;
                setToastMsg(null);
                setToastAction(null);
                fn();
              }}
              className="px-2 py-0.5 rounded-md bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold text-[11px] hover:opacity-90 cursor-pointer"
            >
              {toastAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
