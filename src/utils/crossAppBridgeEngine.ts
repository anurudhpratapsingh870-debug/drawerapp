import { ExcalidrawElement, SceneDocument, SubAppId } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  SUB_APP_DEFINITIONS,
  resolveSceneSubApp,
  subAppToComplexityMode,
} from './subAppEngine';
import { MODE_AESTHETIC_PRESETS } from './workspaceModeEngine';
import {
  PlanItem,
  PlanPriority,
  PlanState,
  analyzePlanDependencies,
  computePlanMetrics,
  createDefaultPlanState,
  evaluateMilestoneCountdown,
  hydratePlanState,
  syncPlanToPreviewElements,
} from './planEngine';
import {
  FrameArtboard,
  FrameNode,
  FrameNodeType,
  FrameState,
  auditArtboardAccessibility,
  createDefaultFrameState,
  hydrateFrameState,
  syncFrameToPreviewElements,
} from './frameEngine';
import { FlowState, hydrateFlowState, isEventType, isGatewayType } from './flowEngine';
import { computeOrthogonalRouteWithClearance } from './connectorRouting';
import {
  ATLAS_BRANCH_COLORS,
  AtlasNode,
  AtlasRelationArc,
  AtlasState,
  createDefaultAtlasState,
  evaluateDecisionMatrix,
  evaluateNodeSlaBreach,
  hydrateAtlasState,
  inferNodeCloudProvider,
  simulateBlastRadius,
  syncAtlasToPreviewElements,
} from './atlasEngine';
import {
  DEFAULT_BRAND_KIT,
  DeckSlide,
  DeckState,
  generateDeckFromWorkspaceScenes,
  syncDeckToPreviewElements,
} from './deckEngine';
import { estimateCloudCost, extractBillableCloudNodes } from './schemaEngine';

export type CrossAppBridgeId =
  | 'trace-to-frame'
  | 'frame-to-trace'
  | 'frame-to-plan'
  | 'huddle-to-plan'
  | 'flow-to-schema'
  | 'flow-to-atlas-sre'
  | 'atlas-to-plan'
  | 'atlas-incident-pack'
  | 'schema-to-plan'
  | 'board-to-deck'
  | 'board-to-atlas';

export interface CrossAppBridgeOption {
  id: CrossAppBridgeId;
  sourceApps: SubAppId[];
  targetApp: SubAppId;
  label: string;
  shortLabel: string;
  description: string;
  outcomeSummary: string;
}

export interface BridgeConversionResult {
  bridgeId: CrossAppBridgeId;
  targetApp: SubAppId;
  newScene: SceneDocument;
  secondaryScenes?: SceneDocument[];
  summary: string;
  convertedCount: number;
}

export const CROSS_APP_BRIDGE_OPTIONS: CrossAppBridgeOption[] = [
  {
    id: 'trace-to-frame',
    sourceApps: ['sketch'],
    targetApp: 'frame',
    label: 'Graduate Wireframe to Frame',
    shortLabel: 'Trace → Frame',
    description:
      'Convert rough Trace blocks and labels into a structured responsive Frame artboard with clickable prototype wiring.',
    outcomeSummary: 'Creates a responsive Frame board with auto-mapped UI components & prototype screen',
  },
  {
    id: 'frame-to-trace',
    sourceApps: ['frame'],
    targetApp: 'sketch',
    label: 'Promote to Sketch & Annotate',
    shortLabel: 'Frame → Trace',
    description:
      'Convert UI artboards, components, and prototype transitions into freeform Calque Trace sketch frames for redlines and design critique.',
    outcomeSummary: 'Creates a Trace sketch canvas with artboard frames, UI blocks & critique callouts',
  },
  {
    id: 'frame-to-plan',
    sourceApps: ['frame'],
    targetApp: 'plan',
    label: 'Create Frontend Tasks',
    shortLabel: 'Frame → Plan',
    description:
      'Extract Frame screens, component specs, API endpoints, and WCAG fixes into prioritized frontend engineering tasks in Calque Plan.',
    outcomeSummary: 'Creates a sequenced Plan backlog with screen epics, Dev Inspect specs & backlinks',
  },
  {
    id: 'huddle-to-plan',
    sourceApps: ['workshop'],
    targetApp: 'plan',
    label: 'Convert Stickies to Sprint Plan',
    shortLabel: 'Huddle → Plan',
    description:
      'Extract sticky notes and action checklists ranked by votes into a sequenced Calque Plan roadmap & Kanban board.',
    outcomeSummary: 'Creates a prioritized Plan board with effort points, owners & backlinks to Huddle',
  },
  {
    id: 'flow-to-schema',
    sourceApps: ['flow'],
    targetApp: 'architect',
    label: 'Graduate Process to Schema Blueprint',
    shortLabel: 'Flow → Schema',
    description:
      'Transform BPMN actor swimlanes, service tasks, and gateways into an orthogonal Calque Schema system architecture diagram.',
    outcomeSummary: 'Creates a Schema topology with service containers, actor zones & orthogonal arrows',
  },
  {
    id: 'flow-to-atlas-sre',
    sourceApps: ['flow'],
    targetApp: 'atlas',
    label: 'Seed Atlas SRE Services →',
    shortLabel: 'Flow → Atlas SRE',
    description:
      'Promote automated BPMN Service, Script, and Rule tasks into a Calque Atlas SRE Topology map preserving swimlane owners and SLA targets.',
    outcomeSummary: 'Creates an Atlas SRE Topology with owning teams, p99 SLA targets & service dependency links',
  },
  {
    id: 'atlas-to-plan',
    sourceApps: ['atlas'],
    targetApp: 'plan',
    label: 'Promote Map Branches to Plan Roadmap',
    shortLabel: 'Atlas → Plan',
    description:
      'Turn winning decision options and key Atlas branches into sequenced Plan epics, tasks, and delivery milestones.',
    outcomeSummary: 'Creates a sequenced Plan board preserving branch hierarchy as upstream dependencies',
  },
  {
    id: 'atlas-incident-pack',
    sourceApps: ['atlas'],
    targetApp: 'deck',
    label: 'Create Incident Deck + Remediation Tasks',
    shortLabel: 'Incident Pack',
    description:
      'Generate an Executive Postmortem Slide in Calque Deck with a live topology portal AND seed P0 remediation tasks in Calque Plan.',
    outcomeSummary: 'Creates a Postmortem Deck + P0 Remediation Plan linked back to the outage topology',
  },
  {
    id: 'schema-to-plan',
    sourceApps: ['architect'],
    targetApp: 'plan',
    label: 'Generate Delivery Plan from Schema',
    shortLabel: 'Schema → Plan',
    description:
      'Turn system architecture services, data stores, and edges into an engineering implementation roadmap.',
    outcomeSummary: 'Creates a Plan board with engineering deliverables wired to architectural dependencies',
  },
  {
    id: 'board-to-deck',
    sourceApps: ['sketch', 'workshop', 'architect', 'plan', 'frame', 'flow', 'atlas'],
    targetApp: 'deck',
    label: 'Present Live in Calque Deck',
    shortLabel: 'Open in Deck',
    description:
      'Compile an executive 16:9 presentation embedding a live synced Calque Portal to this board—zero static screenshots.',
    outcomeSummary: 'Creates a live Deck with cover, synced Calque Portal stage, insights & next steps',
  },
  {
    id: 'board-to-atlas',
    sourceApps: ['sketch', 'workshop', 'architect', 'plan', 'frame', 'flow', 'deck'],
    targetApp: 'atlas',
    label: 'Map Concepts in Calque Atlas',
    shortLabel: 'Map in Atlas',
    description:
      'Extract key items from this board into a structured Atlas mind map & decision tree with automatic backlinks.',
    outcomeSummary: 'Creates a navigable Atlas map linked directly back to this source board',
  },
];

export function getAvailableBridgesForScene(scene: SceneDocument): CrossAppBridgeOption[] {
  const sourceApp = resolveSceneSubApp(scene);
  return CROSS_APP_BRIDGE_OPTIONS.filter((opt) => opt.sourceApps.includes(sourceApp));
}

function buildBaseSceneShell(
  source: SceneDocument,
  targetApp: SubAppId,
  title: string,
  elements: ExcalidrawElement[],
  theme: 'light' | 'dark',
  extraTags: string[],
  studioData?: SceneDocument['studioData']
): SceneDocument {
  const complexityMode = subAppToComplexityMode(targetApp);
  const preset = MODE_AESTHETIC_PRESETS[complexityMode];
  const modeSpec = theme === 'dark' ? preset.dark : preset.light;
  const def = SUB_APP_DEFINITIONS[targetApp];
  const cleanTags = Array.from(
    new Set([def.name, ...extraTags, 'Bridged'].filter(Boolean))
  ).slice(0, 6);

  return {
    id: `scene_${targetApp}_bridge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    appType: targetApp,
    title,
    folderId: source.folderId || 'folder_arch',
    tags: cleanTags,
    updatedAt: 'Just now',
    isFavorite: false,
    author: source.author || 'Workspace Creator',
    collaboratorsCount: 1,
    elements,
    comments: [],
    ...(studioData ? { studioData } : {}),
    appState: {
      viewBackgroundColor: modeSpec.canvasBg,
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      gridStyle: modeSpec.gridStyle,
      theme,
      zenModeEnabled: false,
      viewModeEnabled: false,
      complexityMode,
      snapToPort: targetApp === 'architect' || targetApp === 'flow',
      sketchPaletteId: targetApp === 'sketch' ? (theme === 'dark' ? 'chalk-dark' : 'ink-paper') : undefined,
      roughBowing: targetApp === 'sketch' ? 1 : 0,
      hachureGap: 5,
    },
  };
}

function classifyWireframeNodeType(label: string, el: ExcalidrawElement): FrameNodeType {
  const lower = label.toLowerCase();
  if (/nav|header|topbar|menu/.test(lower) || (el.height <= 68 && el.width >= 320)) return 'navbar';
  if (/hero|banner|welcome|headline/.test(lower)) return 'hero';
  if (/cta|submit|save|continue|start|sign|button|action|launch/.test(lower) || (el.width <= 190 && el.height <= 54)) {
    return 'button';
  }
  if (/input|email|search|field|password|filter/.test(lower)) return 'input';
  if (/kpi|metric|revenue|growth|conversion|%|rate|\$/.test(lower)) return 'metric';
  if (/tab|switch|segment/.test(lower)) return 'tabs';
  if (/list|activity|feed|table|items/.test(lower)) return 'list';
  return 'card';
}

function extractReadableBlocks(scene: SceneDocument): Array<{ id: string; text: string; el: ExcalidrawElement; votes: number }> {
  const active = (scene.elements || []).filter((e) => !e.isDeleted && e.type !== 'arrow' && e.type !== 'line');
  const results: Array<{ id: string; text: string; el: ExcalidrawElement; votes: number }> = [];

  for (const el of active) {
    const rawText = (el.text || el.name || '').trim();
    if (!rawText) continue;
    const checklistSuffix =
      Array.isArray(el.checklistItems) && el.checklistItems.length > 0
        ? ` (${el.checklistItems.length} steps)`
        : '';
    const votes = typeof el.votes === 'number' ? el.votes : 0;
    results.push({
      id: el.id,
      text: `${rawText.replace(/\s+/g, ' ').slice(0, 88)}${checklistSuffix}`,
      el,
      votes,
    });
  }
  return results;
}

export function promoteTraceToFrame(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const blocks = extractReadableBlocks(source)
    .sort((a, b) => a.el.y - b.el.y || a.el.x - b.el.x)
    .slice(0, 8);

  const base = createDefaultFrameState();
  const mappedNodes: FrameNode[] = [];

  if (blocks.length > 0) {
    let cursorY = 24;
    blocks.forEach((b, idx) => {
      const nodeType = classifyWireframeNodeType(b.text, b.el);
      const height =
        nodeType === 'navbar'
          ? 56
          : nodeType === 'hero'
          ? 124
          : nodeType === 'button'
          ? 44
          : nodeType === 'input'
          ? 48
          : nodeType === 'metric'
          ? 84
          : 92;
      const width = nodeType === 'button' ? 200 : 980;
      mappedNodes.push({
        id: `fn_tr_${idx + 1}`,
        type: nodeType,
        label: b.text.slice(0, 48),
        sublabel:
          nodeType === 'hero'
            ? `Promoted from Trace board "${source.title}"`
            : nodeType === 'metric'
            ? '+14% target'
            : undefined,
        x: 48,
        y: cursorY,
        width,
        height,
        variant: nodeType === 'button' ? 'primary' : nodeType === 'navbar' ? 'surface' : 'surface',
        radius: 10,
        padding: 16,
        fontSize: nodeType === 'hero' ? 22 : 14,
        fontWeight: nodeType === 'hero' || nodeType === 'button' ? 'bold' : 'semibold',
      });
      cursorY += height + 16;
    });
  } else {
    mappedNodes.push(
      {
        id: 'fn_tr_1',
        type: 'navbar',
        label: source.title.slice(0, 32),
        x: 48,
        y: 24,
        width: 980,
        height: 56,
        variant: 'surface',
        radius: 10,
        padding: 16,
        fontSize: 14,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_tr_2',
        type: 'hero',
        label: `${source.title} — Interactive Screen`,
        sublabel: 'Graduated from Calque Trace sketch into a responsive Frame artboard.',
        x: 48,
        y: 96,
        width: 980,
        height: 132,
        variant: 'surface',
        radius: 10,
        padding: 20,
        fontSize: 22,
        fontWeight: 'bold',
      },
      {
        id: 'fn_tr_3',
        type: 'button',
        label: 'Continue to Detail View',
        x: 48,
        y: 244,
        width: 220,
        height: 44,
        variant: 'primary',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'bold',
      }
    );
  }

  const primaryTriggerNode =
    mappedNodes.find((n) => n.type === 'button') || mappedNodes[mappedNodes.length - 1];

  const mainArtboard: FrameArtboard = {
    id: 'ab_trace_main',
    name: `${source.title.slice(0, 26)} · Screen 1`,
    preset: 'desktop',
    x: 40,
    y: 40,
    width: 1080,
    height: Math.max(720, mappedNodes.reduce((acc, n) => Math.max(acc, n.y + n.height + 48), 720)),
    layoutMode: 'auto-vertical',
    gap: 16,
    padding: 32,
    isStartScreen: true,
    nodes: mappedNodes,
  };

  const detailArtboard: FrameArtboard = {
    id: 'ab_trace_detail',
    name: 'Detail & Confirmation',
    preset: 'desktop',
    x: 1180,
    y: 40,
    width: 1080,
    height: 720,
    layoutMode: 'auto-vertical',
    gap: 16,
    padding: 32,
    isStartScreen: false,
    nodes: [
      {
        id: 'fn_det_1',
        type: 'navbar',
        label: `${source.title.slice(0, 24)} · Detail`,
        x: 48,
        y: 24,
        width: 980,
        height: 56,
        variant: 'surface',
        radius: 10,
        padding: 16,
        fontSize: 14,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_det_2',
        type: 'card',
        label: 'Flow Completed Successfully',
        sublabel: 'Connected automatically from your graduated Trace screen. Preview or inspect Tailwind code.',
        x: 48,
        y: 96,
        width: 980,
        height: 140,
        variant: 'surface',
        radius: 10,
        padding: 20,
        fontSize: 16,
        fontWeight: 'semibold',
      },
      {
        id: 'fn_det_3',
        type: 'button',
        label: 'Back to Screen 1',
        x: 48,
        y: 256,
        width: 190,
        height: 44,
        variant: 'secondary',
        radius: 10,
        padding: 12,
        fontSize: 13,
        fontWeight: 'semibold',
      },
    ],
  };

  const frameState: FrameState = {
    ...base,
    mode: 'design',
    artboards: [mainArtboard, detailArtboard],
    edges: [
      {
        id: 'pe_tr_1',
        sourceArtboardId: mainArtboard.id,
        sourceNodeId: primaryTriggerNode.id,
        targetArtboardId: detailArtboard.id,
        trigger: 'click',
        transition: 'slide-left',
      },
      {
        id: 'pe_tr_2',
        sourceArtboardId: detailArtboard.id,
        sourceNodeId: 'fn_det_3',
        targetArtboardId: mainArtboard.id,
        trigger: 'click',
        transition: 'fade',
      },
    ],
    comments: [],
  };

  const title = `${source.title} — Frame UI`;
  const previewElements = syncFrameToPreviewElements(title, frameState);
  const newScene = buildBaseSceneShell(
    source,
    'frame',
    title,
    previewElements,
    theme,
    ['From Trace', 'UI Prototype'],
    { frame: frameState }
  );

  return {
    bridgeId: 'trace-to-frame',
    targetApp: 'frame',
    newScene,
    summary: `Graduated ${mappedNodes.length} Trace blocks into a 2-screen clickable Frame prototype.`,
    convertedCount: mappedNodes.length,
  };
}

export function extractHashtagsFromText(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_-]+/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

export function sendTopVotedToPlan(
  source: SceneDocument,
  candidateElements: ExcalidrawElement[],
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const base = createDefaultPlanState();
  const squads = base.squads;
  const extractedItems: PlanItem[] = [];

  const sorted = [...candidateElements]
    .filter((e) => !e.isDeleted)
    .sort((a, b) => (b.voteDots?.length ?? b.votes ?? 0) - (a.voteDots?.length ?? a.votes ?? 0));

  sorted.slice(0, 12).forEach((el, idx) => {
    const votes = el.voteDots?.length ?? (typeof el.votes === 'number' ? el.votes : 0);
    const priority: PlanPriority =
      votes >= 3 || idx < 2 ? 'p0' : votes >= 1 || idx < 5 ? 'p1' : 'p2';
    const squad = squads[idx % squads.length];
    const startWeek = Math.min(8, Math.floor(idx / 2) * 2);
    const rawText = el.text || el.name || `Workshop Action ${idx + 1}`;
    const tags = extractHashtagsFromText(rawText);
    const title = rawText
      .replace(/#[a-zA-Z0-9_-]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 72) || rawText.replace(/\s+/g, ' ').trim().slice(0, 72);
    const isChecklist = el.shapeVariant === 'checklist-card' || (el.checklistItems?.length || 0) > 0;
    const author = (el.authorName || el.author || el.ownerName || '').trim();
    const owner = author || (idx % 2 === 0 ? 'Maya Lin' : 'Devon Park');
    const tagSummary = tags.length > 0 ? ` · Tags: ${tags.map((t) => `#${t}`).join(', ')}` : '';
    const checklistNote =
      Array.isArray(el.checklistItems) && el.checklistItems.length > 0
        ? `Checklist: ${el.checklistItems.map((c) => c.text).join('; ')}${tagSummary}`
        : `Promoted from Huddle board "${source.title}"${votes > 0 ? ` (#${idx + 1}, ${votes} votes)` : ''}${tagSummary}.`;

    extractedItems.push({
      id: `pi_hud_${idx + 1}`,
      key: `CAL-${101 + idx}`,
      title,
      description: checklistNote,
      kind: isChecklist ? 'epic' : 'task',
      status: idx < 2 ? 'planned' : 'backlog',
      priority,
      squadId: squad.id,
      owner,
      reporter: author || source.author || 'Workshop Participant',
      startWeek,
      durationWeeks: isChecklist ? 3 : 2,
      points: votes >= 3 ? 8 : votes >= 1 ? 5 : 3,
      dependencies: idx >= 2 && idx % 3 === 0 ? [`pi_hud_${idx - 1}`] : [],
      linkedBoardId: source.id,
      ...(tags.length > 0 ? { tags } : {}),
    });
  });

  if (extractedItems.length === 0) {
    extractedItems.push(
      {
        id: 'pi_hud_1',
        key: 'CAL-101',
        title: `Synthesize takeaways from ${source.title}`,
        description: `Action epic promoted from Calque Huddle board "${source.title}".`,
        kind: 'epic',
        status: 'planned',
        priority: 'p0',
        squadId: squads[0].id,
        owner: 'Maya Lin',
        reporter: source.author || 'Facilitator',
        startWeek: 0,
        durationWeeks: 2,
        points: 5,
        dependencies: [],
        linkedBoardId: source.id,
      },
      {
        id: 'pi_hud_2',
        key: 'CAL-102',
        title: 'Assign sprint owners & ship quick wins',
        description: 'Follow-up execution milestone linked back to the Huddle session.',
        kind: 'milestone',
        status: 'backlog',
        priority: 'p1',
        squadId: squads[1 % squads.length].id,
        owner: 'Devon Park',
        reporter: source.author || 'Facilitator',
        startWeek: 2,
        durationWeeks: 1,
        points: 3,
        dependencies: ['pi_hud_1'],
        linkedBoardId: source.id,
      }
    );
  }

  const planState: PlanState = {
    ...base,
    viewMode: 'kanban',
    quarterLabel: `${source.title.slice(0, 18)} · Sprint`,
    items: extractedItems,
  };

  const title = `${source.title} — Sprint Plan`;
  const previewElements = syncPlanToPreviewElements(title, planState);
  const tagLabels = Array.from(new Set(extractedItems.flatMap((i) => i.tags || []))).slice(0, 3);
  const newScene = buildBaseSceneShell(
    source,
    'plan',
    title,
    previewElements,
    theme,
    ['From Huddle', 'Sprint Backlog', ...tagLabels],
    { plan: planState }
  );

  return {
    bridgeId: 'huddle-to-plan',
    targetApp: 'plan',
    newScene,
    summary: `Converted ${extractedItems.length} Huddle stickies & cards into a prioritized Sprint Plan.`,
    convertedCount: extractedItems.length,
  };
}

export function promoteHuddleToPlan(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const active = (source.elements || []).filter((e) => !e.isDeleted);
  const stickiesAndCards = active
    .filter(
      (e) =>
        e.type === 'sticky' ||
        e.shapeVariant === 'sticky' ||
        e.shapeVariant === 'checklist-card' ||
        (e.type === 'rectangle' && Boolean(e.text && e.text.trim().length > 2))
    )
    .sort((a, b) => (b.voteDots?.length ?? b.votes ?? 0) - (a.voteDots?.length ?? a.votes ?? 0));

  return sendTopVotedToPlan(source, stickiesAndCards, theme);
}

export function promoteFlowToSchema(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const flow = hydrateFlowState(source);
  const elements: ExcalidrawElement[] = [];
  const promotedNodes: ExcalidrawElement[] = [];
  const nodeElementIdByFlowId = new Map<string, string>();
  const nodeCenterByFlowId = new Map<string, { x: number; y: number; w: number; h: number }>();
  const laneById = new Map(flow.lanes.map((l) => [l.id, l]));
  const flowNodeById = new Map(flow.nodes.map((n) => [n.id, n]));

  const laneHeight = 204;
  const xScaled = (rawX: number) => 96 + Math.round(Math.max(0, rawX) * 1.12);
  const laneWidth = Math.max(
    1140,
    flow.nodes.reduce((m, n) => Math.max(m, xScaled(n.x) + 290), 960)
  );

  // 1. Convert actor swimlanes into Schema VPC / Boundary zones
  flow.lanes.forEach((lane, laneIdx) => {
    const laneY = 60 + laneIdx * (laneHeight + 24);
    elements.push(
      createExcalidrawElement({
        id: `sch_lane_${lane.id}`,
        type: 'rectangle',
        x: 40,
        y: laneY,
        width: laneWidth,
        height: laneHeight,
        strokeColor: '#64748b',
        backgroundColor: lane.color || '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
        strokeWidth: 1.5,
        strokeStyle: 'dashed',
        opacity: 45,
        text: `${lane.name} · ${lane.role}`,
        shapeVariant: 'vpc-boundary',
        fontSize: 13,
        fontFamily: 2,
        textAlign: 'left',
        verticalAlign: 'top',
      })
    );
  });

  // 2. Convert BPMN nodes into Schema C4 / Architecture service cards
  flow.nodes.forEach((node, idx) => {
    const laneIdx = Math.max(
      0,
      flow.lanes.findIndex((l) => l.id === node.laneId)
    );
    const lane = laneById.get(node.laneId);
    const laneY = 60 + laneIdx * (laneHeight + 24);
    const isGateway = isGatewayType(node.type);
    const isEvent = isEventType(node.type);
    const width = isGateway ? 156 : isEvent ? 148 : 212;
    const height = isGateway ? 92 : isEvent ? 68 : 96;
    const x = xScaled(node.x);
    const y = laneY + Math.round((laneHeight - height) / 2) + 10;

    const elId = `sch_node_${idx + 1}`;
    nodeElementIdByFlowId.set(node.id, elId);
    nodeCenterByFlowId.set(node.id, { x, y, w: width, h: height });

    const roleSubtitle =
      node.type === 'service_task'
        ? `${node.itSystem || 'Automated Service'} · ${node.durationMinutes}m`
        : node.type === 'script_task'
        ? `Script Worker · ${node.durationMinutes}m`
        : node.type === 'business_rule_task'
        ? `DMN Rule Engine · ${node.durationMinutes}m`
        : node.type === 'user_task' || node.type === 'task'
        ? `Operator UI · ${node.durationMinutes}m`
        : node.type === 'xor_gateway'
        ? 'Router / Rule Gate'
        : node.type === 'and_gateway'
        ? 'Parallel Fan-Out'
        : node.type === 'or_gateway'
        ? 'Inclusive Router'
        : node.type === 'event_gateway'
        ? 'Event-Driven Gate'
        : `${node.type.replace(/_/g, ' ')} · ${node.durationMinutes}m`;

    const strokeColor =
      node.type === 'end_error' || node.type === 'boundary_sla_event'
        ? '#dc2626'
        : isGateway
        ? '#d97706'
        : isEvent
        ? '#059669'
        : node.type === 'business_rule_task'
        ? '#7c3aed'
        : node.type === 'service_task' || node.type === 'script_task'
        ? '#2563eb'
        : '#334155';

    const backgroundColor =
      node.type === 'end_error' || node.type === 'boundary_sla_event'
        ? '#fee2e2'
        : node.type === 'service_task' || node.type === 'script_task'
        ? '#d8e6f8'
        : node.type === 'business_rule_task'
        ? '#ede9fe'
        : isGateway
        ? '#f4ecd6'
        : isEvent
        ? '#dceeb1'
        : '#ffffff';

    const iconKey =
      node.type === 'service_task' || node.type === 'script_task'
        ? 'service'
        : node.type === 'business_rule_task'
        ? 'analytics'
        : isGateway
        ? 'gateway'
        : node.type === 'user_task' || node.type === 'task'
        ? 'web'
        : isEvent
        ? 'queue'
        : 'cloud';

    const el = createExcalidrawElement({
      id: elId,
      type: isGateway ? 'diamond' : isEvent ? 'ellipse' : 'rectangle',
      x,
      y,
      width,
      height,
      strokeColor,
      backgroundColor,
      fillStyle: 'solid',
      roughness: 0,
      strokeWidth: 1.75,
      text: node.label,
      subtitle: roleSubtitle,
      description: node.description,
      ownerName: lane?.role || lane?.name || 'Operations',
      slaMetric: node.slaMinutes
        ? `${node.slaMinutes}m SLA`
        : `${Math.max(1, node.durationMinutes || 1)}m SLA`,
      roleLayer: isGateway ? 'Router' : isEvent ? 'Event' : 'Container',
      shapeVariant: isGateway || isEvent ? undefined : 'c4-container',
      iconKey,
      fontSize: 13,
      fontFamily: 2,
      textAlign: 'center',
      verticalAlign: 'middle',
    });
    elements.push(el);
    promotedNodes.push(el);
  });

  // 3. Convert BPMN edges into obstacle-avoiding orthogonal Schema arrows
  const parallelOffsetCounter = new Map<string, number>();
  flow.edges.forEach((edge, idx) => {
    const src = nodeCenterByFlowId.get(edge.sourceId);
    const dst = nodeCenterByFlowId.get(edge.targetId);
    const srcId = nodeElementIdByFlowId.get(edge.sourceId);
    const dstId = nodeElementIdByFlowId.get(edge.targetId);
    if (!src || !dst || !srcId || !dstId) return;

    const srcCount = parallelOffsetCounter.get(edge.sourceId) || 0;
    parallelOffsetCounter.set(edge.sourceId, srcCount + 1);
    const laneOffset = srcCount === 0 ? 0 : (srcCount % 2 === 1 ? 1 : -1) * Math.ceil(srcCount / 2) * 12;

    const isBackward = dst.x + dst.w <= src.x + 24;
    const isVerticallyStacked = !isBackward && dst.x < src.x + src.w && Math.abs(dst.y - src.y) > 40;

    let startPort: 'top' | 'right' | 'bottom' | 'left' = 'right';
    let endPort: 'top' | 'right' | 'bottom' | 'left' = 'left';
    let startPt = { x: src.x + src.w, y: src.y + src.h / 2 };
    let endPt = { x: dst.x, y: dst.y + dst.h / 2 };

    if (isBackward) {
      startPort = 'bottom';
      endPort = 'bottom';
      startPt = { x: src.x + src.w / 2, y: src.y + src.h };
      endPt = { x: dst.x + dst.w / 2, y: dst.y + dst.h };
    } else if (isVerticallyStacked) {
      const goingDown = dst.y > src.y;
      startPort = goingDown ? 'bottom' : 'top';
      endPort = goingDown ? 'top' : 'bottom';
      startPt = { x: src.x + src.w / 2, y: goingDown ? src.y + src.h : src.y };
      endPt = { x: dst.x + dst.w / 2, y: goingDown ? dst.y : dst.y + dst.h };
    }

    const routed = computeOrthogonalRouteWithClearance(startPt, endPt, {
      startPort,
      endPort,
      startElementId: srcId,
      endElementId: dstId,
      obstacles: promotedNodes,
      margin: 22,
      laneOffset,
    });

    const origin = routed[0] || startPt;
    const relPts = routed.map((p) => ({
      x: Math.round(p.x - origin.x),
      y: Math.round(p.y - origin.y),
    }));
    const minRelX = Math.min(...relPts.map((p) => p.x));
    const maxRelX = Math.max(...relPts.map((p) => p.x));
    const minRelY = Math.min(...relPts.map((p) => p.y));
    const maxRelY = Math.max(...relPts.map((p) => p.y));

    const srcFlowNode = flowNodeById.get(edge.sourceId);
    const isAsync =
      Boolean(edge.isFallback) ||
      (srcFlowNode ? isEventType(srcFlowNode.type) || srcFlowNode.type === 'and_gateway' : false);
    const protoLabel = isAsync ? 'Async Event' : 'HTTPS / REST';
    const cleanCond = edge.conditionLabel?.trim();
    const labelText = cleanCond ? `${cleanCond} · ${protoLabel}` : protoLabel;

    elements.push(
      createExcalidrawElement({
        id: `sch_edge_${idx + 1}`,
        type: 'arrow',
        x: Math.round(origin.x),
        y: Math.round(origin.y),
        width: Math.max(4, maxRelX - minRelX),
        height: Math.max(4, maxRelY - minRelY),
        points: relPts,
        strokeColor: isBackward ? '#d97706' : '#475569',
        strokeStyle: isAsync ? 'dashed' : 'solid',
        strokeWidth: 1.5,
        roughness: 0,
        arrowRouting: 'elbow',
        startArrowhead: null,
        endArrowhead: 'arrow',
        startBinding: { elementId: srcId, focus: 0, gap: 6 },
        endBinding: { elementId: dstId, focus: 0, gap: 6 },
        text: labelText,
        fontSize: 11,
      })
    );
  });

  // 4. Include non-overlapping Architecture Legend Card so Governance verification passes cleanly
  const legendY = 60 + flow.lanes.length * (laneHeight + 24) + 14;
  elements.push(
    createExcalidrawElement({
      id: 'sch_legend_card',
      type: 'rectangle',
      x: 40,
      y: legendY,
      width: 360,
      height: 88,
      strokeColor: '#475569',
      backgroundColor: '#f8fafc',
      fillStyle: 'solid',
      roughness: 0,
      strokeWidth: 1.25,
      shapeVariant: 'legend-card',
      text: 'Legend · Graduated from Calque Flow',
      subtitle: 'Blue: Automated Service · Amber: Gateway/Rework · Green: Event · Solid: HTTPS · Dashed: Async',
      fontSize: 12,
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'top',
    })
  );

  const title = `${source.title} — System Schema`;
  const newScene = buildBaseSceneShell(
    source,
    'architect',
    title,
    elements,
    theme,
    ['From Flow', 'Architecture']
  );

  return {
    bridgeId: 'flow-to-schema',
    targetApp: 'architect',
    newScene,
    summary: `Graduated ${flow.lanes.length} swimlanes, ${flow.nodes.length} BPMN steps, and ${flow.edges.length} flows into a Schema blueprint.`,
    convertedCount: flow.nodes.length,
  };
}

export function promoteFlowToAtlasSre(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const flow = hydrateFlowState(source);
  const base = createDefaultAtlasState();
  const rootId = 'an_flow_sre_root';
  const laneById = new Map(flow.lanes.map((l) => [l.id, l]));
  const poolById = new Map((flow.pools || []).map((p) => [p.id, p.name]));

  // Map attached boundary SLA events to host task SLA targets
  const boundarySlaByHost = new Map<string, number>();
  for (const n of flow.nodes) {
    if (n.type === 'boundary_sla_event' && n.attachedToNodeId) {
      const targetSla = n.slaMinutes || n.durationMinutes || 15;
      boundarySlaByHost.set(n.attachedToNodeId, targetSla);
    }
  }

  const serviceCandidates = flow.nodes.filter(
    (n) =>
      n.type === 'service_task' ||
      n.type === 'script_task' ||
      n.type === 'business_rule_task' ||
      n.type === 'call_subprocess' ||
      (!isEventType(n.type) && !isGatewayType(n.type) && Boolean(n.itSystem || n.automated))
  );

  const selectedNodes =
    serviceCandidates.length > 0
      ? serviceCandidates
      : flow.nodes.filter((n) => !isEventType(n.type) && !isGatewayType(n.type));

  const atlasIdByFlowId = new Map<string, string>();
  selectedNodes.forEach((n, idx) => {
    atlasIdByFlowId.set(n.id, `an_sre_${idx + 1}`);
  });

  const childNodes: AtlasNode[] = selectedNodes.map((n, idx) => {
    const lane = laneById.get(n.laneId);
    const poolName = lane?.poolId ? poolById.get(lane.poolId) : undefined;
    const effectiveSla = boundarySlaByHost.get(n.id) ?? n.slaMinutes ?? Math.max(1, n.durationMinutes);
    const isHighRisk = n.riskLevel === 'high' || n.type === 'business_rule_task';
    const tags = Array.from(
      new Set(
        [
          lane?.name,
          n.itSystem,
          n.regulationTag && n.regulationTag !== 'none' ? n.regulationTag : '',
          n.type.replace(/_/g, ' '),
        ].filter((v): v is string => Boolean(v && v.trim()))
      )
    );

    return {
      id: atlasIdByFlowId.get(n.id)!,
      parentId: rootId,
      title: n.itSystem ? `${n.label} (${n.itSystem})` : n.label,
      owner: lane?.role || lane?.name || 'Platform SRE',
      role: lane?.name || 'Service Owner',
      status: 'aligned',
      priority: isHighRisk ? 'P1' : 'P2',
      color: ATLAS_BRANCH_COLORS[idx % ATLAS_BRANCH_COLORS.length],
      tags,
      notesMarkdown:
        n.description ||
        `Automated BPMN ${n.type.replace(/_/g, ' ')} owned by ${lane?.name || 'Operations'}.`,
      checklist: [
        {
          id: `chk_sre_${idx}_1`,
          text: `Verify SLA <= ${effectiveSla}m`,
          done: false,
        },
      ],
      pros: [n.automated ? 'Automated execution path' : 'Tracked SLA step'],
      cons: n.riskLevel === 'high' ? ['High operational risk control'] : [],
      scores: {},
      backlinkSceneIds: [source.id],
      serviceTier: isHighRisk ? 'Tier-1' : 'Tier-2',
      language: n.type === 'script_task' ? 'TypeScript Worker' : 'REST / gRPC',
      cloudProvider: 'aws',
      healthStatus: 'healthy',
      slaMetric: `Target p99 <= ${effectiveSla}m`,
      slaBreached: false,
      vpcBoundary: poolName || lane?.name || 'Core Services VPC',
      runbookUrl: n.runbookUrl || n.webhookConfig?.url,
      onCall: lane?.role || 'On-Call SRE',
    };
  });

  const nodes: AtlasNode[] = [
    {
      id: rootId,
      parentId: null,
      title: `${source.title} — SRE Topology`,
      owner: source.author || 'Platform Engineering',
      status: 'aligned',
      priority: 'P1',
      color: '#111827',
      tags: ['SRE', 'From Flow', 'Topology'],
      notesMarkdown: `Seeded from Calque Flow workflow "${source.title}" (${selectedNodes.length} automated services).`,
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [source.id],
      serviceTier: 'Tier-1',
      cloudProvider: 'aws',
      healthStatus: 'healthy',
      slaMetric: `Target p99 <= ${flow.monteCarloConfig?.slaTargetMinutes || 120}m`,
      vpcBoundary: flow.pools?.[0]?.name || 'Enterprise Process Pool',
    },
    ...childNodes,
  ];

  const relations = flow.edges
    .map((e, idx) => {
      const fromId = atlasIdByFlowId.get(e.sourceId);
      const toId = atlasIdByFlowId.get(e.targetId);
      if (!fromId || !toId || fromId === toId) return null;
      return {
        id: `rel_sre_${idx + 1}`,
        fromId,
        toId,
        label: e.conditionLabel || `${e.probabilityPct}%`,
        dashed: Boolean(e.isFallback),
      };
    })
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const atlasState: AtlasState = {
    ...base,
    viewMode: 'topology',
    rootId,
    nodes,
    relations,
    sessionGoal: `Track SRE service health, team ownership, and SLAs derived from "${source.title}".`,
  };

  const title = `${source.title} — Atlas SRE`;
  const previewElements = syncAtlasToPreviewElements(title, atlasState);
  const newScene = buildBaseSceneShell(
    source,
    'atlas',
    title,
    previewElements,
    theme,
    ['From Flow', 'SRE Topology', 'SLA'],
    { atlas: atlasState }
  );

  return {
    bridgeId: 'flow-to-atlas-sre',
    targetApp: 'atlas',
    newScene,
    summary: `Seeded ${childNodes.length} SRE services in Atlas Topology with team owners and p99 SLA targets from "${source.title}".`,
    convertedCount: childNodes.length,
  };
}

export function promoteAtlasToPlan(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const atlas = hydrateAtlasState(source);
  const matrix = evaluateDecisionMatrix(atlas);
  const winnerId = matrix.winnerNodeId;
  const base = createDefaultPlanState();
  const squads = base.squads;

  const nonRootNodes = atlas.nodes.filter((n) => n.id !== atlas.rootId && n.status !== 'parked');
  const orderedNodes = [...nonRootNodes].sort((a, b) => {
    if (a.id === winnerId) return -1;
    if (b.id === winnerId) return 1;
    const rankOrder = { decided: 0, aligned: 1, exploring: 2, parked: 3 };
    return rankOrder[a.status] - rankOrder[b.status];
  });

  const idToPlanId = new Map<string, string>();
  orderedNodes.slice(0, 12).forEach((node, idx) => {
    idToPlanId.set(node.id, `pi_atl_${idx + 1}`);
  });

  const items: PlanItem[] = orderedNodes.slice(0, 12).map((node, idx) => {
    const isTopLevel = node.parentId === atlas.rootId;
    const parentPlanId = node.parentId ? idToPlanId.get(node.parentId) : undefined;
    const isWinner = node.id === winnerId;
    const squad = squads[idx % squads.length];
    const startWeek = isTopLevel ? Math.min(6, Math.floor(idx / 2) * 2) : Math.min(8, Math.floor(idx / 2) * 2 + 1);
    const checklistDetail =
      node.checklist.length > 0
        ? `Checklist (${node.checklist.filter((c) => c.done).length}/${node.checklist.length}): ${node.checklist
            .map((c) => c.text)
            .join(', ')}`
        : '';

    return {
      id: idToPlanId.get(node.id)!,
      key: `ATL-${101 + idx}`,
      title: isWinner ? `★ ${node.title}` : node.title,
      description: [node.notesMarkdown, checklistDetail]
        .filter(Boolean)
        .join('\n')
        .slice(0, 260) || `Promoted from Calque Atlas "${source.title}".`,
      kind: isTopLevel ? 'epic' : 'task',
      status: node.status === 'decided' ? 'in_progress' : node.status === 'aligned' ? 'planned' : 'backlog',
      priority: isWinner || node.status === 'decided' ? 'p0' : node.status === 'aligned' ? 'p1' : 'p2',
      squadId: squad.id,
      owner: node.owner || 'Strategy Lead',
      startWeek,
      durationWeeks: isTopLevel ? 3 : 2,
      points: isTopLevel ? 8 : Math.max(2, node.checklist.length * 2 || 3),
      dependencies: parentPlanId ? [parentPlanId] : [],
      linkedBoardId: source.id,
    };
  });

  const planState: PlanState = {
    ...base,
    viewMode: 'roadmap',
    quarterLabel: `${source.title.slice(0, 18)} · Execution`,
    items: items.length > 0 ? items : base.items,
  };

  const title = `${source.title} — Delivery Plan`;
  const previewElements = syncPlanToPreviewElements(title, planState);
  const newScene = buildBaseSceneShell(
    source,
    'plan',
    title,
    previewElements,
    theme,
    ['From Atlas', 'Roadmap'],
    { plan: planState }
  );

  return {
    bridgeId: 'atlas-to-plan',
    targetApp: 'plan',
    newScene,
    summary: `Promoted ${items.length} Atlas branches${winnerId ? ' (prioritizing winning decision option)' : ''} into a sequenced Plan roadmap.`,
    convertedCount: items.length,
  };
}

export function promoteSchemaToPlan(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const base = createDefaultPlanState();
  const squads = base.squads;
  const active = (source.elements || []).filter((e) => !e.isDeleted);
  const nodeElements = active
    .filter((e) => e.type !== 'arrow' && e.type !== 'line' && Boolean(e.text || e.name))
    .slice(0, 10);

  const elToPlanId = new Map<string, string>();
  nodeElements.forEach((el, idx) => elToPlanId.set(el.id, `pi_sch_${idx + 1}`));

  const upstreamByPlanId = new Map<string, Set<string>>();
  active
    .filter((e) => e.type === 'arrow')
    .forEach((arrow) => {
      const fromPlan = arrow.startBinding?.elementId ? elToPlanId.get(arrow.startBinding.elementId) : undefined;
      const toPlan = arrow.endBinding?.elementId ? elToPlanId.get(arrow.endBinding.elementId) : undefined;
      if (fromPlan && toPlan && fromPlan !== toPlan) {
        const set = upstreamByPlanId.get(toPlan) || new Set<string>();
        set.add(fromPlan);
        upstreamByPlanId.set(toPlan, set);
      }
    });

  const items: PlanItem[] = nodeElements.map((el, idx) => {
    const planId = elToPlanId.get(el.id)!;
    const rawTitle = (el.text || el.name || `Component ${idx + 1}`).split('\n')[0].trim();
    const deps = Array.from(upstreamByPlanId.get(planId) || []);
    return {
      id: planId,
      key: `ENG-${201 + idx}`,
      title: `Build ${rawTitle.slice(0, 56)}`,
      description:
        el.subtitle ||
        el.description ||
        `Implementation deliverable derived from Schema board "${source.title}".`,
      kind: idx === 0 ? 'epic' : 'task',
      status: idx < 2 ? 'in_progress' : 'planned',
      priority: idx < 3 ? 'p0' : 'p1',
      squadId: squads[idx % squads.length].id,
      owner: idx % 2 === 0 ? 'Alex Rivera' : 'Sam Patel',
      startWeek: Math.min(8, deps.length > 0 ? Math.min(7, idx + 1) : Math.floor(idx / 2) * 2),
      durationWeeks: 2,
      points: 5,
      dependencies: deps,
      linkedBoardId: source.id,
    };
  });

  const planState: PlanState = {
    ...base,
    viewMode: 'roadmap',
    quarterLabel: `${source.title.slice(0, 18)} · Build`,
    items: items.length > 0 ? items : base.items,
  };

  const title = `${source.title} — Engineering Plan`;
  const previewElements = syncPlanToPreviewElements(title, planState);
  const newScene = buildBaseSceneShell(
    source,
    'plan',
    title,
    previewElements,
    theme,
    ['From Schema', 'Engineering'],
    { plan: planState }
  );

  return {
    bridgeId: 'schema-to-plan',
    targetApp: 'plan',
    newScene,
    summary: `Generated ${items.length} sequenced engineering deliverables from your Schema topology.`,
    convertedCount: items.length,
  };
}

export function promoteBoardToDeck(
  source: SceneDocument,
  allScenes: SceneDocument[],
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const sourceApp = resolveSceneSubApp(source);
  const appDef = SUB_APP_DEFINITIONS[sourceApp];

  let deckState: DeckState;

  if (sourceApp === 'plan' && source.studioData?.plan) {
    const plan = hydratePlanState(source.studioData.plan);
    const metrics = computePlanMetrics(plan.items, plan.wipLimits);
    const depAnalysis = analyzePlanDependencies(plan.items);
    const activeItems = plan.items.filter((i) => i.status !== 'triage');
    const milestones = activeItems.filter((i) => i.kind === 'milestone');
    const conflictItems = activeItems.filter((i) => depAnalysis.conflictItemIds.has(i.id));
    const arrTotalK = Math.round(metrics.totalCustomerArr / 1000);
    const stamp = Date.now().toString(36);

    const milestoneBullets =
      milestones.length > 0
        ? milestones.slice(0, 4).map((m) => {
            const cd = evaluateMilestoneCountdown(m, plan.items, plan.quarterStartIso);
            return `◆ ${m.key} ${m.title} — ${cd.countdownLabel} (${cd.readinessPct}% ready · ${m.owner})`;
          })
        : activeItems.slice(0, 4).map((i) => `${i.key} ${i.title} — ${i.status} (${i.points} pts · ${i.owner})`);

    if (conflictItems.length > 0 && milestoneBullets.length < 5) {
      milestoneBullets.push(
        `Conflict focus: ${conflictItems
          .slice(0, 2)
          .map((b) => `${b.key} (${b.owner})`)
          .join(', ')}`
      );
    }

    const slides: DeckSlide[] = [
      {
        id: `ds_plan_cover_${stamp}`,
        layout: 'title',
        surface: 'paper',
        transition: 'fade',
        status: 'review',
        owner: source.author || 'Product Lead',
        kicker: `Calque Plan · ${plan.quarterLabel}`,
        title: source.title,
        subtitle: `Executive sprint & quarter review compiled directly from ${activeItems.length} live work items across ${plan.squads.length} squads.`,
        bullets: [
          `${metrics.totalPoints} total pts`,
          `${metrics.shippedPoints} pts shipped`,
          `${milestones.length} milestones`,
        ],
        metrics: [],
        speakerNotes: `Introduce "${source.title}" (${plan.quarterLabel}) with live Plan metrics.`,
        stepBuildEnabled: false,
      },
      {
        id: `ds_plan_kpi_${stamp}`,
        layout: 'metrics',
        surface: 'cream',
        transition: 'slide',
        status: 'review',
        owner: source.author || 'Product Lead',
        kicker: '01 · Delivery Scorecard',
        title: `${plan.quarterLabel} Delivery Health`,
        subtitle: `${metrics.activeItems} active items · $${arrTotalK}K ARR tracked`,
        bullets: [
          `${metrics.completionPct}% of scoped story points are shipped (${metrics.shippedPoints} / ${metrics.totalPoints} pts).`,
          metrics.conflictCount > 0
            ? `${metrics.conflictCount} dependency timing conflict(s) flagged for review.`
            : 'Zero dependency timing conflicts across the active timeline.',
        ],
        metrics: [
          {
            id: `m_scope_${stamp}`,
            label: 'Quarter Scope',
            value: `${metrics.totalPoints} pts`,
            delta: `${metrics.activeItems} active items`,
          },
          {
            id: `m_ship_${stamp}`,
            label: 'Shipped Velocity',
            value: `${metrics.completionPct}%`,
            delta: `${metrics.shippedPoints} pts delivered`,
          },
          {
            id: `m_risk_${stamp}`,
            label: 'Schedule Conflicts',
            value: String(metrics.conflictCount),
            delta: `${conflictItems.length} conflicted · ${milestones.length} milestones`,
          },
        ],
        speakerNotes: 'Review overall quarter burn-up, shipped velocity, and dependency health.',
        stepBuildEnabled: true,
      },
      {
        id: `ds_plan_portal_${stamp}`,
        layout: 'portal',
        surface: 'paper',
        transition: 'scale',
        status: 'review',
        owner: source.author || 'Product Lead',
        kicker: '02 · Live Plan Portal',
        title: `${source.title} — Live Board`,
        subtitle: `Connected directly to Calque Plan · ${activeItems.length} items · ${metrics.totalPoints} pts`,
        bullets: [],
        metrics: [],
        portal: {
          sceneId: source.id,
          caption: `Calque Plan — ${source.title}`,
          zoomPct: 100,
        },
        speakerNotes: 'Walk stakeholders through live work items directly synced from Calque Plan.',
        stepBuildEnabled: false,
      },
      {
        id: `ds_plan_mile_${stamp}`,
        layout: 'split',
        surface: 'cream',
        transition: 'slide',
        status: 'draft',
        owner: source.author || 'Product Lead',
        kicker: '03 · Milestones & Risks',
        title: 'Upcoming Milestones & Blockers',
        subtitle: 'Readiness percentages and countdowns synced from Roadmap milestones.',
        bullets: milestoneBullets,
        metrics: [],
        speakerNotes: 'Align on upcoming milestone dates and unblock owners.',
        stepBuildEnabled: true,
      },
      {
        id: `ds_plan_close_${stamp}`,
        layout: 'closing',
        surface: 'ink',
        transition: 'fade',
        status: 'draft',
        owner: source.author || 'Product Lead',
        kicker: '04 · Decisions & Next Steps',
        title: 'Alignment & Owner Sign-Off',
        subtitle: 'Updates made in Calque Plan automatically refresh this Deck.',
        bullets: [
          'Resolve remaining dependency timing conflicts on the Roadmap',
          'Re-balance sprint point loads within team capacity',
          'Confirm milestone readiness gates with squad leads',
        ],
        metrics: [],
        speakerNotes: 'Capture sign-off decisions and next sprint actions.',
        stepBuildEnabled: true,
      },
    ];

    deckState = {
      version: 1,
      mode: 'edit',
      viewFormat: 'slides',
      brandKit: { ...DEFAULT_BRAND_KIT },
      reviewRoom: {
        roomId: `room_${stamp}`,
        title: `${source.title} Review Room`,
        subtitle: `${plan.quarterLabel} · Live Calque Plan briefing`,
        ctaLabel: 'Open Plan Board',
        linkedBoardIds: [source.id],
      },
      slides,
      walkthroughChapters: [
        {
          id: 'wc_br_1',
          slideId: slides[0].id,
          slideTitle: slides[0].title,
          timestampSec: 0,
          note: `Introduce "${source.title}" (${appDef.name}) live from workspace.`,
        },
        {
          id: 'wc_br_2',
          slideId: slides[2].id,
          slideTitle: slides[2].title,
          timestampSec: 35,
          note: `Walk live Plan portal & milestone readiness.`,
        },
      ],
      aspectRatio: '16:9',
    };
  } else {
    const siblingBoards = allScenes
      .filter((s) => !s.isTrashed && s.id !== source.id && s.folderId === source.folderId)
      .slice(0, 2);
    const orderedBoards = [source, ...siblingBoards];

    const generated = generateDeckFromWorkspaceScenes(source.title, orderedBoards, '');
    deckState = {
      ...generated,
      mode: 'edit',
      walkthroughChapters: [
        {
          id: 'wc_br_1',
          slideId: generated.slides[0]?.id || 'ds_1',
          slideTitle: generated.slides[0]?.title || source.title,
          timestampSec: 0,
          note: `Introduce "${source.title}" (${appDef.name}) live from workspace.`,
        },
      ],
    };
  }

  const title = `${source.title} — Executive Deck`;
  const previewElements = syncDeckToPreviewElements(title, deckState);
  const newScene = buildBaseSceneShell(
    source,
    'deck',
    title,
    previewElements,
    theme,
    [`From ${appDef.name}`, 'Live Deck'],
    { deck: deckState }
  );

  return {
    bridgeId: 'board-to-deck',
    targetApp: 'deck',
    newScene,
    summary: `Compiled a ${deckState.slides.length}-slide Deck with Live Calque Portals linked to "${source.title}".`,
    convertedCount: deckState.slides.length,
  };
}

export function compileBoardsToDeck(
  boards: SceneDocument[],
  deckTitle: string,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const validBoards = boards.filter((b) => !b.isTrashed);
  const anchor = validBoards[0];
  const generated = generateDeckFromWorkspaceScenes(deckTitle, validBoards, '');
  const deckState: DeckState = {
    ...generated,
    mode: 'edit',
    walkthroughChapters: generated.slides.slice(0, 3).map((s, idx) => ({
      id: `wc_col_${idx + 1}`,
      slideId: s.id,
      slideTitle: s.title,
      timestampSec: idx * 35,
      note: `Walk through ${s.title}`,
    })),
  };

  const title = `${deckTitle} — Suite Deck`;
  const previewElements = syncDeckToPreviewElements(title, deckState);
  const newScene = buildBaseSceneShell(
    anchor,
    'deck',
    title,
    previewElements,
    theme,
    ['Compiled Deck', 'Live Portals'],
    { deck: deckState }
  );

  return {
    bridgeId: 'board-to-deck',
    targetApp: 'deck',
    newScene,
    summary: `Compiled ${validBoards.length} boards into a ${deckState.slides.length}-slide Deck with Live Calque Portals.`,
    convertedCount: deckState.slides.length,
  };
}

export function promoteBoardToAtlas(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const sourceApp = resolveSceneSubApp(source);
  const appDef = SUB_APP_DEFINITIONS[sourceApp];
  const base = createDefaultAtlasState();
  const rootId = 'an_br_root';

  const isArchitectSource = sourceApp === 'architect';
  const extractedLabels: Array<{
    sourceElId?: string;
    title: string;
    note: string;
    owner: string;
    slaMetric?: string;
    vpcBoundary?: string;
    monthlyCostUsd?: number;
  }> = [];
  const extractedRelations: AtlasRelationArc[] = [];

  const planData = source.studioData?.plan as PlanState | undefined;
  const flowData = source.studioData?.flow as FlowState | undefined;
  const frameData = source.studioData?.frame as FrameState | undefined;

  if (sourceApp === 'plan' && planData?.items?.length) {
    planData.items.slice(0, 8).forEach((item) => {
      extractedLabels.push({
        title: item.title,
        note: item.description || `${item.key} · ${item.status} · ${item.points} pts`,
        owner: item.owner || 'PM',
      });
    });
  } else if (sourceApp === 'flow' && flowData?.nodes?.length) {
    flowData.nodes
      .filter((n) => n.type !== 'start' && n.type !== 'end')
      .slice(0, 8)
      .forEach((n) => {
        extractedLabels.push({
          title: n.label,
          note: n.description || `${n.durationMinutes} min · $${n.costAmount}`,
          owner: 'Ops Lead',
        });
      });
  } else if (sourceApp === 'frame' && frameData?.artboards?.length) {
    frameData.artboards.slice(0, 6).forEach((ab) => {
      extractedLabels.push({
        title: ab.name,
        note: `${ab.preset} artboard · ${ab.nodes.length} UI components`,
        owner: 'Design Lead',
      });
    });
  } else if (isArchitectSource) {
    const activeEls = (source.elements || []).filter((e) => !e.isDeleted && !e.isHidden);
    const costBom = estimateCloudCost(extractBillableCloudNodes(activeEls));
    const costByName = new Map(costBom.items.map((i) => [i.name.toLowerCase(), i]));
    const serviceEls = activeEls
      .filter(
        (e) =>
          e.type !== 'arrow' &&
          e.type !== 'line' &&
          e.type !== 'freedraw' &&
          e.type !== 'text' &&
          e.shapeVariant !== 'legend-card' &&
          e.shapeVariant !== 'vpc-boundary' &&
          e.shapeVariant !== 'status-badge'
      )
      .slice(0, 10);

    const atlasIdByElId = new Map<string, string>();
    serviceEls.forEach((e, idx) => {
      atlasIdByElId.set(e.id, `an_br_${idx + 1}`);
      const title = (e.text || e.name || e.c4Title || 'Service').split('\n')[0].trim();
      const bomItem = costByName.get(title.toLowerCase());
      const costNote = bomItem ? ` · Est. $${bomItem.monthlyTotal.toFixed(0)}/mo (${bomItem.tier})` : '';
      const tags = (e.tags || []).map((t) => `#${t.replace(/^#/, '')}`).join(' ');
      const sla = e.slaMetric ? ` · SLA ${e.slaMetric}` : '';
      extractedLabels.push({
        sourceElId: e.id,
        title,
        note: `${e.subtitle || e.roleLayer || 'Architecture Component'}${sla}${costNote}${tags ? ` · ${tags}` : ''}`,
        owner: e.ownerName || source.author || 'Platform Architect',
        slaMetric: e.slaMetric || 'p99: 45ms · 99.95%',
        vpcBoundary: e.roleLayer || 'Cloud Topology VPC',
        monthlyCostUsd: bomItem ? Math.round(bomItem.monthlyTotal) : undefined,
      });
    });

    activeEls
      .filter((e) => e.type === 'arrow')
      .forEach((arrow, aIdx) => {
        const fromId = arrow.startBinding?.elementId ? atlasIdByElId.get(arrow.startBinding.elementId) : undefined;
        const toId = arrow.endBinding?.elementId ? atlasIdByElId.get(arrow.endBinding.elementId) : undefined;
        if (fromId && toId && fromId !== toId) {
          extractedRelations.push({
            id: `rel_arch_${aIdx + 1}`,
            fromId,
            toId,
            label: arrow.text?.trim() || 'calls',
            dashed: true,
          });
        }
      });

    (source.adrs || []).slice(0, 4).forEach((adr) => {
      extractedLabels.push({
        title: `${adr.id}: ${adr.title}`,
        note: `Status: ${adr.status} — ${adr.decision}`,
        owner: source.author || 'Architecture Guild',
      });
    });
  } else {
    extractReadableBlocks(source)
      .slice(0, 8)
      .forEach((b) => {
        extractedLabels.push({
          title: b.text.slice(0, 56),
          note: `Extracted from ${appDef.name} board "${source.title}".`,
          owner: source.author || 'Creator',
        });
      });
  }

  if (extractedLabels.length === 0) {
    extractedLabels.push(
      { title: 'Core Problem & Goals', note: `Research branch for "${source.title}".`, owner: 'Lead' },
      { title: 'Architecture & Trade-offs', note: 'Key system constraints to evaluate.', owner: 'Eng' },
      { title: 'Delivery Risks & Open Questions', note: 'Dependencies and next decisions.', owner: 'PM' }
    );
  }

  const nodes: AtlasNode[] = [
    {
      id: rootId,
      parentId: null,
      title: source.title,
      owner: source.author || 'Workspace Lead',
      status: 'aligned',
      color: isArchitectSource ? '#d8e6f8' : '#ffffff',
      tags: [appDef.name, 'Source'],
      notesMarkdown: `Knowledge map promoted from **${appDef.name}** board "${source.title}".`,
      checklist: [],
      pros: [],
      cons: [],
      scores: {},
      backlinkSceneIds: [source.id],
      ...(isArchitectSource
        ? {
            serviceTier: 'Tier-1' as const,
            cloudProvider: 'aws' as const,
            healthStatus: 'healthy' as const,
            slaMetric: 'p99: 25ms · 99.99%',
            vpcBoundary: 'Core VPC',
            environment: 'prod' as const,
          }
        : {}),
    },
    ...extractedLabels.map((item, idx) => {
      const baseNode: AtlasNode = {
        id: `an_br_${idx + 1}`,
        parentId: rootId,
        title: item.title,
        owner: item.owner,
        status: (idx < 2 ? 'aligned' : 'exploring') as AtlasNode['status'],
        color: ATLAS_BRANCH_COLORS[idx % ATLAS_BRANCH_COLORS.length],
        tags: [appDef.name],
        notesMarkdown: item.note,
        checklist: [],
        pros: ['Directly linked to live workspace board'],
        cons: [],
        scores: {
          crit_impact: 4,
          crit_speed: 3 + (idx % 2),
          crit_confidence: 4,
        },
        backlinkSceneIds: [source.id],
        isDecisionOption: idx < 3,
      };
      if (isArchitectSource) {
        baseNode.serviceTier = idx < 2 ? 'Tier-1' : 'Tier-2';
        baseNode.healthStatus = 'healthy';
        baseNode.slaMetric = item.slaMetric || 'p99: 45ms · 99.95%';
        baseNode.vpcBoundary = item.vpcBoundary || 'Cloud Topology VPC';
        baseNode.environment = 'prod';
        baseNode.monthlyCostUsd = item.monthlyCostUsd;
        baseNode.cloudProvider = inferNodeCloudProvider(baseNode);
      }
      return baseNode;
    }),
  ];

  const atlasState: AtlasState = {
    ...base,
    viewMode: isArchitectSource ? 'topology' : base.viewMode,
    rootId,
    nodes,
    relations: extractedRelations.length > 0 ? extractedRelations : base.relations,
  };

  const title = isArchitectSource ? `${source.title} — Service Catalog` : `${source.title} — Atlas Map`;
  const previewElements = syncAtlasToPreviewElements(title, atlasState);
  const newScene = buildBaseSceneShell(
    source,
    'atlas',
    title,
    previewElements,
    theme,
    [`From ${appDef.name}`, isArchitectSource ? 'SRE Topology' : 'Knowledge Map'],
    { atlas: atlasState }
  );

  return {
    bridgeId: 'board-to-atlas',
    targetApp: 'atlas',
    newScene,
    summary: `Mapped ${extractedLabels.length} ${isArchitectSource ? 'services into SRE Topology' : 'concepts into an Atlas tree'} with live backlinks to "${source.title}".`,
    convertedCount: extractedLabels.length,
  };
}

export function promoteOutageToIncidentPack(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light',
  focusServiceId?: string
): BridgeConversionResult {
  const atlas = hydrateAtlasState(source);
  const byId = new Map(atlas.nodes.map((n) => [n.id, n]));

  const primaryOutage =
    (focusServiceId && byId.get(focusServiceId)) ||
    (atlas.blastSourceId && byId.get(atlas.blastSourceId)) ||
    atlas.nodes.find((n) => n.healthStatus === 'outage') ||
    atlas.nodes.find((n) => evaluateNodeSlaBreach(n)) ||
    atlas.nodes.find((n) => n.healthStatus === 'degraded') ||
    atlas.nodes[0];

  const blast = primaryOutage
    ? simulateBlastRadius(atlas, primaryOutage.id)
    : {
        sourceId: '',
        impactedIds: new Set<string>(),
        impactedTier1Count: 0,
        impactedSlaCount: 0,
      };

  const rawImpactedNodes = atlas.nodes.filter(
    (n) => blast.impactedIds.has(n.id) || n.healthStatus === 'outage' || evaluateNodeSlaBreach(n)
  );
  const unsortedTargets = rawImpactedNodes.length > 0 ? rawImpactedNodes : atlas.nodes.slice(0, 4);
  const targetNodes = primaryOutage
    ? [primaryOutage, ...unsortedTargets.filter((n) => n.id !== primaryOutage.id)]
    : unsortedTargets;

  // 1. Seed P0 Remediation Plan board in Calque Plan
  const planBase = createDefaultPlanState();
  const squads = planBase.squads;
  const planItems: PlanItem[] = targetNodes.slice(0, 8).map((node, idx) => {
    const isRootCause = primaryOutage && node.id === primaryOutage.id;
    const isBreached = evaluateNodeSlaBreach(node);
    const priority: PlanPriority = isRootCause || node.healthStatus === 'outage' || isBreached ? 'p0' : 'p1';
    const slaNote = node.slaMetric ? `Current telemetry: ${node.slaMetric}.` : '';
    const runbookNote = node.runbookUrl ? `Runbook: ${node.runbookUrl}` : '';
    return {
      id: `pi_inc_${idx + 1}`,
      key: `INC-${101 + idx}`,
      title: isRootCause
        ? `[P0 Mitigation] Stabilize ${node.title}`
        : `Verify Failover & SLA Recovery: ${node.title}`,
      description: [
        isRootCause
          ? `Root-cause incident remediation triggered from ${source.title}.`
          : `Impacted caller/downstream service within blast radius of ${primaryOutage?.title || source.title}.`,
        slaNote,
        runbookNote,
      ]
        .filter(Boolean)
        .join(' '),
      kind: isRootCause ? 'epic' : 'task',
      status: isRootCause ? 'in_progress' : 'planned',
      priority,
      squadId: squads[idx % squads.length].id,
      owner: node.onCall || node.owner || 'On-Call SRE',
      startWeek: 0,
      durationWeeks: isRootCause ? 2 : 1,
      points: isRootCause ? 5 : 3,
      dependencies: !isRootCause && primaryOutage ? ['pi_inc_1'] : [],
      linkedBoardId: source.id,
      tags: ['incident', 'p0-remediation', node.serviceTier?.toLowerCase() || 'sre'],
    };
  });

  const planState: PlanState = {
    ...planBase,
    viewMode: 'kanban',
    quarterLabel: `Incident · ${primaryOutage?.title?.slice(0, 16) || 'Postmortem'}`,
    items: planItems,
  };
  const planTitle = `${primaryOutage?.title || source.title} — P0 Remediation Plan`;
  const planPreview = syncPlanToPreviewElements(planTitle, planState);
  const planScene = buildBaseSceneShell(
    source,
    'plan',
    planTitle,
    planPreview,
    theme,
    ['Incident', 'P0 Remediation', 'From Atlas'],
    { plan: planState }
  );

  // 2. Build Executive Postmortem Deck in Calque Deck with Live Topology Portal
  const stamp = Date.now().toString(36);
  const breachedCount = atlas.nodes.filter((n) => evaluateNodeSlaBreach(n)).length;
  const deckTitle = `${primaryOutage?.title || source.title} — Incident Postmortem`;
  const slides: DeckSlide[] = [
    {
      id: `sl_inc_cover_${stamp}`,
      layout: 'title',
      surface: 'ink',
      transition: 'fade',
      status: 'review',
      owner: primaryOutage?.onCall || primaryOutage?.owner || 'SRE Lead',
      kicker: '01 · Incident Postmortem',
      title: `Incident Review: ${primaryOutage?.title || source.title}`,
      subtitle: `Blast Radius: ${blast.impactedIds.size} impacted services (${blast.impactedTier1Count} Tier-1) · ${planItems.length} P0 remediation tasks seeded`,
      bullets: [
        `Primary Trigger: ${primaryOutage?.title || 'Service Degradation'} (${primaryOutage?.owner || 'SRE'})`,
        `SLO Status: ${primaryOutage?.slaMetric || 'Breach Detected'}`,
        `Linked Remediation Plan: "${planTitle}" (${planItems.length} tracked tasks)`,
      ],
      metrics: [],
      speakerNotes: `Executive incident review compiled directly from Calque Atlas SRE topology "${source.title}".`,
      stepBuildEnabled: true,
    },
    {
      id: `sl_inc_portal_${stamp}`,
      layout: 'portal',
      surface: 'paper',
      transition: 'slide',
      status: 'draft',
      owner: primaryOutage?.owner || 'SRE Lead',
      kicker: '02 · Live Topology Portal',
      title: 'Live Service Topology & Blast Radius',
      subtitle: `Synced Calque Portal to "${source.title}" — ${targetNodes.length} impacted nodes`,
      bullets: targetNodes.slice(0, 4).map((n) => `${n.title} (${n.owner}) — ${n.slaMetric || n.healthStatus || 'monitored'}`),
      metrics: [
        { id: `dm_inc_1_${stamp}`, label: 'Impacted Services', value: String(blast.impactedIds.size || targetNodes.length), delta: `${blast.impactedTier1Count} Tier-1` },
        { id: `dm_inc_2_${stamp}`, label: 'SLA Breaches', value: String(breachedCount), delta: primaryOutage?.healthStatus || 'alert' },
        { id: `dm_inc_3_${stamp}`, label: 'P0 Actions', value: String(planItems.length), delta: 'Seeded in Plan' },
      ],
      portal: {
        sceneId: source.id,
        caption: `Live SRE Topology snapshot synced with ${source.title}`,
        zoomPct: 100,
      },
      speakerNotes: 'Inspect the live topology portal during the postmortem walkthrough.',
      stepBuildEnabled: false,
    },
    {
      id: `sl_inc_actions_${stamp}`,
      layout: 'metrics',
      surface: 'cream',
      transition: 'fade',
      status: 'draft',
      owner: primaryOutage?.owner || 'Engineering Lead',
      kicker: '03 · Remediation Plan',
      title: 'P0 Remediation & Follow-Up Ownership',
      subtitle: `Automatically synchronized with Calque Plan (${planItems.length} tasks)`,
      bullets: planItems.slice(0, 5).map((item) => `[${item.priority.toUpperCase()}] ${item.key} ${item.title} — ${item.owner}`),
      metrics: [
        { id: `dm_inc_4_${stamp}`, label: 'P0 Tasks', value: String(planItems.filter((i) => i.priority === 'p0').length), delta: 'Immediate' },
        { id: `dm_inc_5_${stamp}`, label: 'Owning Teams', value: String(new Set(targetNodes.map((n) => n.owner)).size), delta: 'Assigned' },
        { id: `dm_inc_6_${stamp}`, label: 'Runbooks Linked', value: String(targetNodes.filter((n) => Boolean(n.runbookUrl)).length), delta: 'Verified' },
      ],
      speakerNotes: 'Switch to the linked Calque Plan board to execute and track sprint remediation.',
      stepBuildEnabled: true,
    },
  ];

  const deckState: DeckState = {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    brandKit: { ...DEFAULT_BRAND_KIT },
    reviewRoom: {
      roomId: `room_inc_${stamp}`,
      title: `${primaryOutage?.title || source.title} Postmortem Room`,
      subtitle: `Blast radius review · Linked Plan (${planItems.length} tasks)`,
      ctaLabel: 'Open Remediation Plan',
      linkedBoardIds: [source.id, planScene.id],
    },
    slides,
    walkthroughChapters: slides.map((s, i) => ({
      id: `wc_inc_${i + 1}`,
      slideId: s.id,
      slideTitle: s.title,
      timestampSec: i * 40,
      note: s.subtitle,
    })),
    aspectRatio: '16:9',
  };

  const deckPreview = syncDeckToPreviewElements(deckTitle, deckState);
  const deckScene = buildBaseSceneShell(
    source,
    'deck',
    deckTitle,
    deckPreview,
    theme,
    ['Postmortem', 'Incident Pack', 'Live Portal'],
    { deck: deckState }
  );

  return {
    bridgeId: 'atlas-incident-pack',
    targetApp: 'deck',
    newScene: deckScene,
    secondaryScenes: [planScene],
    summary: `Created Incident Postmortem Deck + ${planItems.length} P0 remediation tasks in Calque Plan.`,
    convertedCount: planItems.length,
  };
}

export function promoteFrameToTrace(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const frameState = hydrateFrameState(source);
  const elements: ExcalidrawElement[] = [];
  const artboardRectMap = new Map<string, string>();
  const isDark = theme === 'dark';
  const strokeMain = isDark ? '#f4f4f5' : '#18181b';
  const frameFill = isDark ? '#141416' : '#ffffff';

  elements.push(
    createExcalidrawElement({
      id: `ft_title_${Date.now().toString(36)}`,
      type: 'text',
      x: 40,
      y: 16,
      width: 640,
      height: 36,
      text: `${source.title} — Sketch Critique & Redlines`,
      fontSize: 22,
      fontWeight: 'bold',
      fontFamily: 1,
      strokeColor: strokeMain,
      backgroundColor: 'transparent',
      roughness: 0,
    })
  );

  let cursorX = 40;
  let componentCount = 0;

  for (const ab of frameState.artboards) {
    const abElId = `ft_ab_${ab.id}`;
    artboardRectMap.set(ab.id, abElId);
    const frameW = Math.max(320, ab.width);
    const frameH = Math.max(480, ab.height);

    elements.push(
      createExcalidrawElement({
        id: abElId,
        type: 'frame',
        x: cursorX,
        y: 80,
        width: frameW,
        height: frameH,
        name: `${ab.name} (${ab.width}×${ab.height})`,
        strokeColor: strokeMain,
        backgroundColor: frameFill,
        fillStyle: 'solid',
        roughness: 1,
        borderRadius: 16,
      })
    );

    for (const node of ab.nodes.filter((n) => !n.hidden)) {
      componentCount += 1;
      const bg =
        node.variant === 'primary'
          ? '#000000'
          : node.fill || (isDark ? '#1f1f23' : '#f7f7f5');
      const txtCol = node.variant === 'primary' ? '#ffffff' : strokeMain;
      elements.push(
        createExcalidrawElement({
          id: `ft_nd_${ab.id}_${node.id}`,
          type: 'rectangle',
          x: cursorX + node.x,
          y: 80 + node.y,
          width: node.width,
          height: node.height,
          groupIds: [abElId],
          strokeColor: txtCol,
          backgroundColor: bg,
          fillStyle: 'solid',
          roughness: 1,
          borderRadius: node.radius ?? 10,
          text: node.sublabel ? `${node.label}\n${node.sublabel}` : node.label,
          fontSize: Math.min(16, Math.max(11, node.fontSize ?? 13)),
          fontFamily: 1,
        })
      );
    }

    // Include open comments on this screen as sketch callout stickies below/beside
    const abComments = frameState.comments.filter((c) => c.artboardId === ab.id && !c.resolved);
    abComments.forEach((c, idx) => {
      elements.push(
        createExcalidrawElement({
          id: `ft_cm_${c.id}`,
          type: 'sticky',
          x: cursorX + idx * 190,
          y: 80 + frameH + 28,
          width: 176,
          height: 120,
          backgroundColor: '#fef08a',
          strokeColor: '#ca8a04',
          text: `${c.author}: ${c.text}`,
          fontSize: 12,
        })
      );
    });

    cursorX += frameW + 96;
  }

  // Convert prototype edges into annotated sketch arrows between artboard frames
  frameState.edges.forEach((edge, idx) => {
    const src = frameState.artboards.find((a) => a.id === edge.sourceArtboardId);
    const dst = frameState.artboards.find((a) => a.id === edge.targetArtboardId);
    const srcElId = artboardRectMap.get(edge.sourceArtboardId);
    const dstElId = artboardRectMap.get(edge.targetArtboardId);
    if (!src || !dst || !srcElId || !dstElId) return;
    const srcEl = elements.find((e) => e.id === srcElId);
    const dstEl = elements.find((e) => e.id === dstElId);
    if (!srcEl || !dstEl) return;

    const startX = srcEl.x + srcEl.width;
    const startY = srcEl.y + 120 + (idx % 4) * 56;
    const endX = dstEl.x;
    const endY = dstEl.y + 120 + (idx % 4) * 56;
    elements.push(
      createExcalidrawElement({
        id: `ft_edge_${edge.id}`,
        type: 'arrow',
        x: startX,
        y: startY,
        width: endX - startX,
        height: endY - startY,
        strokeColor: '#2563eb',
        strokeWidth: 2,
        roughness: 1,
        text: `${edge.trigger} · ${edge.transition}`,
        startBinding: { elementId: srcEl.id, focus: 0, gap: 6 },
        endBinding: { elementId: dstEl.id, focus: 0, gap: 6 },
      })
    );
  });

  const title = `${source.title} — Sketch & Annotate`;
  const newScene = buildBaseSceneShell(
    source,
    'sketch',
    title,
    elements,
    theme,
    ['From Frame', 'Critique'],
    undefined
  );

  return {
    bridgeId: 'frame-to-trace',
    targetApp: 'sketch',
    newScene,
    summary: `Promoted ${frameState.artboards.length} screens and ${componentCount} UI blocks into Calque Trace for sketch redlines.`,
    convertedCount: componentCount || frameState.artboards.length,
  };
}

export function promoteFrameToPlan(
  source: SceneDocument,
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  const frameState = hydrateFrameState(source);
  const base = createDefaultPlanState();
  const squads = base.squads;
  const items: PlanItem[] = [];
  let keyCounter = 101;

  frameState.artboards.forEach((ab, abIdx) => {
    const epicId = `pi_fe_ab_${ab.id}`;
    const a11y = auditArtboardAccessibility(ab, frameState.tokens);
    const annotatedNodes = ab.nodes.filter(
      (n) => Boolean(n.devAnnotation?.endpoint || n.devAnnotation?.rule || n.codeConnect)
    );
    const summaryParts = [
      `Screen: ${ab.width}×${ab.height} (${ab.layoutMode}) · ${ab.nodes.length} layers`,
      `WCAG 2.2 Score: ${a11y.score}% (${a11y.failCount} fails, ${a11y.warnCount} warns)`,
      annotatedNodes.length > 0
        ? `Endpoints/Specs: ${annotatedNodes
            .map((n) => n.devAnnotation?.endpoint || n.label)
            .slice(0, 3)
            .join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');

    items.push({
      id: epicId,
      key: `FE-${keyCounter++}`,
      title: `Implement Screen: ${ab.name}`,
      description: summaryParts.slice(0, 260),
      kind: 'epic',
      status: ab.devStatus === 'ready-for-dev' ? 'planned' : 'backlog',
      priority: ab.isStartScreen ? 'p0' : 'p1',
      squadId: squads[abIdx % squads.length].id,
      owner: 'Frontend Core',
      startWeek: Math.min(6, abIdx * 2),
      durationWeeks: 2,
      points: Math.max(3, Math.min(8, ab.nodes.length)),
      dependencies: [],
      linkedBoardId: source.id,
      tags: ['frontend', ab.preset],
    });

    ab.nodes
      .filter((n) => !n.hidden && (n.devAnnotation?.endpoint || n.devAnnotation?.rule || n.isMaster))
      .slice(0, 3)
      .forEach((node, nIdx) => {
        items.push({
          id: `pi_fe_nd_${ab.id}_${node.id}`,
          key: `FE-${keyCounter++}`,
          title: node.devAnnotation?.endpoint
            ? `Wire ${node.label} (${node.devAnnotation.endpoint})`
            : `Build Component: ${node.label}`,
          description:
            node.devAnnotation?.rule ||
            node.codeConnect ||
            `${node.type} (${node.width}×${node.height}px) on ${ab.name}`,
          kind: 'task',
          status: ab.devStatus === 'ready-for-dev' ? 'planned' : 'backlog',
          priority: nIdx === 0 ? 'p0' : 'p1',
          squadId: squads[(abIdx + nIdx) % squads.length].id,
          owner: node.devAnnotation?.owner || 'Frontend Core',
          startWeek: Math.min(7, abIdx * 2 + 1),
          durationWeeks: 1,
          points: 3,
          dependencies: [epicId],
          linkedBoardId: source.id,
          tags: ['ui', node.type],
        });
      });

    if (a11y.failCount > 0) {
      items.push({
        id: `pi_fe_a11y_${ab.id}`,
        key: `FE-${keyCounter++}`,
        title: `Resolve ${a11y.failCount} WCAG A11y issue${a11y.failCount === 1 ? '' : 's'} on ${ab.name}`,
        description: a11y.issues
          .filter((i) => i.status === 'fail')
          .map((i) => `${i.label} (${i.contrast.ratio}:1)`)
          .slice(0, 3)
          .join(', '),
        kind: 'task',
        status: 'planned',
        priority: 'p0',
        squadId: squads[abIdx % squads.length].id,
        owner: 'Design Systems',
        startWeek: Math.min(6, abIdx * 2),
        durationWeeks: 1,
        points: 2,
        dependencies: [epicId],
        linkedBoardId: source.id,
        tags: ['a11y', 'wcag'],
      });
    }
  });

  const planState: PlanState = {
    ...base,
    viewMode: 'kanban',
    quarterLabel: `${source.title.slice(0, 18)} · Frontend`,
    items: items.length > 0 ? items.slice(0, 16) : base.items,
  };

  const title = `${source.title} — Frontend Tasks`;
  const previewElements = syncPlanToPreviewElements(title, planState);
  const newScene = buildBaseSceneShell(
    source,
    'plan',
    title,
    previewElements,
    theme,
    ['From Frame', 'Frontend'],
    { plan: planState }
  );

  return {
    bridgeId: 'frame-to-plan',
    targetApp: 'plan',
    newScene,
    summary: `Created ${planState.items.length} frontend tasks from ${frameState.artboards.length} Frame screens & specs.`,
    convertedCount: planState.items.length,
  };
}

export function runCrossAppBridge(
  bridgeId: CrossAppBridgeId,
  source: SceneDocument,
  allScenes: SceneDocument[],
  theme: 'light' | 'dark' = 'light'
): BridgeConversionResult {
  switch (bridgeId) {
    case 'trace-to-frame':
      return promoteTraceToFrame(source, theme);
    case 'frame-to-trace':
      return promoteFrameToTrace(source, theme);
    case 'frame-to-plan':
      return promoteFrameToPlan(source, theme);
    case 'huddle-to-plan':
      return promoteHuddleToPlan(source, theme);
    case 'flow-to-schema':
      return promoteFlowToSchema(source, theme);
    case 'flow-to-atlas-sre':
      return promoteFlowToAtlasSre(source, theme);
    case 'atlas-to-plan':
      return promoteAtlasToPlan(source, theme);
    case 'atlas-incident-pack':
      return promoteOutageToIncidentPack(source, theme);
    case 'schema-to-plan':
      return promoteSchemaToPlan(source, theme);
    case 'board-to-atlas':
      return promoteBoardToAtlas(source, theme);
    case 'board-to-deck':
    default:
      return promoteBoardToDeck(source, allScenes, theme);
  }
}
