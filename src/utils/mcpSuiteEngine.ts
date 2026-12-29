/**
 * Pure 8-app MCP & REST v1 metadata, filtering, and studioData summarization helpers.
 * Shared between Express server endpoints and unit tests.
 */

export const SUPPORTED_SUITE_APP_TYPES = [
  'sketch',
  'workshop',
  'architect',
  'plan',
  'frame',
  'flow',
  'atlas',
  'deck',
] as const;

export type SuiteAppType = (typeof SUPPORTED_SUITE_APP_TYPES)[number];

export const SUITE_APP_LABELS: Record<SuiteAppType, string> = {
  sketch: 'Calque Trace',
  workshop: 'Calque Huddle',
  architect: 'Calque Schema',
  plan: 'Calque Plan',
  frame: 'Calque Frame',
  flow: 'Calque Flow',
  atlas: 'Calque Atlas',
  deck: 'Calque Deck',
};

export function normalizeSuiteAppType(raw: unknown): SuiteAppType {
  if (typeof raw === 'string' && (SUPPORTED_SUITE_APP_TYPES as readonly string[]).includes(raw)) {
    return raw as SuiteAppType;
  }
  return 'sketch';
}

export function isValidSuiteAppTypeFilter(raw: unknown): raw is SuiteAppType {
  return typeof raw === 'string' && (SUPPORTED_SUITE_APP_TYPES as readonly string[]).includes(raw);
}

export interface McpBoardListItem {
  id: string;
  title: string;
  appType: SuiteAppType;
  appName: string;
  updatedAt: string;
  elementCount: number;
  hasStudioData: boolean;
  studioKeys: string[];
}

export function formatMcpBoardList(
  rawScenes: Array<Record<string, unknown>>,
  appTypeFilter?: unknown
): McpBoardListItem[] {
  const filter = isValidSuiteAppTypeFilter(appTypeFilter) ? appTypeFilter : null;

  return rawScenes
    .filter((s) => s && typeof s === 'object' && !s.isTrashed)
    .map((s) => {
      const appType = normalizeSuiteAppType(s.appType);
      const studioData =
        s.studioData && typeof s.studioData === 'object' && !Array.isArray(s.studioData)
          ? (s.studioData as Record<string, unknown>)
          : null;
      const studioKeys = studioData ? Object.keys(studioData) : [];
      return {
        id: String(s.id || ''),
        title: String(s.title || 'Untitled Board'),
        appType,
        appName: SUITE_APP_LABELS[appType],
        updatedAt: String(s.updatedAt || ''),
        elementCount: Array.isArray(s.elements) ? s.elements.length : 0,
        hasStudioData: studioKeys.length > 0,
        studioKeys,
      };
    })
    .filter((item) => (filter ? item.appType === filter : true));
}

export interface McpBoardSummary {
  id: string;
  title: string;
  appType: SuiteAppType;
  appName: string;
  elementCount: number;
  summary: Record<string, unknown>;
}

export function summarizeBoardForMcp(rawScene: Record<string, unknown>): McpBoardSummary {
  const appType = normalizeSuiteAppType(rawScene.appType);
  const elements = Array.isArray(rawScene.elements)
    ? (rawScene.elements as Array<Record<string, unknown>>).filter((e) => e && !e.isDeleted)
    : [];
  const studioData =
    rawScene.studioData && typeof rawScene.studioData === 'object' && !Array.isArray(rawScene.studioData)
      ? (rawScene.studioData as Record<string, any>)
      : {};

  let summary: Record<string, unknown>;

  if (appType === 'plan' && studioData.plan) {
    const items = Array.isArray(studioData.plan.items) ? studioData.plan.items : [];
    const squads = Array.isArray(studioData.plan.squads) ? studioData.plan.squads : [];
    const totalPoints = items.reduce((acc: number, it: any) => acc + (Number(it?.points) || 0), 0);
    summary = {
      quarterLabel: studioData.plan.quarterLabel || '',
      itemCount: items.length,
      squadCount: squads.length,
      totalPoints,
      items: items.slice(0, 20).map((it: any) => ({
        key: it.key,
        title: it.title,
        status: it.status,
        priority: it.priority,
        owner: it.owner,
        points: it.points,
      })),
    };
  } else if (appType === 'frame' && studioData.frame) {
    const f = studioData.frame;
    const artboards = Array.isArray(f.artboards) ? f.artboards : [];
    const edges = Array.isArray(f.edges) ? f.edges : [];
    const components = Array.isArray(f.components) ? f.components : [];
    const pages = Array.isArray(f.pages) ? f.pages : [];
    const activeMode = f.tokens?.activeMode || f.tokens?.previewMode || 'light';
    summary = {
      mode: f.mode || 'design',
      activeTokenMode: activeMode,
      tokens: {
        radiusScale: f.tokens?.radiusScale ?? 10,
        spacingUnit: f.tokens?.spacingUnit ?? 8,
        density: f.tokens?.density || 'cozy',
        palette: f.tokens?.modes?.[activeMode] || null,
      },
      designMd: typeof f.designMd?.markdown === 'string' ? f.designMd.markdown.slice(0, 2400) : null,
      pageCount: pages.length || 1,
      pages: pages.map((p: any) => ({ id: p.id, name: p.name, artboardCount: Array.isArray(p.artboardIds) ? p.artboardIds.length : 0 })),
      componentCount: components.length,
      components: components.slice(0, 20).map((c: any) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        variant: c.variant,
        codeConnect: c.codeConnect || null,
      })),
      artboardCount: artboards.length,
      prototypeEdgeCount: edges.length,
      artboards: artboards.map((ab: any) => {
        const nodes = Array.isArray(ab.nodes) ? ab.nodes : [];
        return {
          id: ab.id,
          name: ab.name,
          preset: ab.preset,
          width: ab.width,
          height: ab.height,
          layoutMode: ab.layoutMode,
          devStatus: ab.devStatus || 'draft',
          nodeCount: nodes.length,
          nestedContainerCount: nodes.filter((n: any) => n?.isContainer || n?.type === 'container').length,
          nodes: nodes.slice(0, 24).map((n: any) => ({
            id: n.id,
            type: n.type,
            label: n.label,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            rotation: n.rotation || 0,
            blendMode: n.blendMode || 'normal',
            fixedOnScroll: Boolean(n.fixedOnScroll),
            textStyle: n.textStyle || null,
            imageUrl: n.imageUrl || null,
            parentId: n.parentId || null,
            sizingH: n.sizingH || null,
            tokenBindings: n.tokenBindings || null,
          })),
        };
      }),
      edges: edges.slice(0, 30).map((e: any) => ({
        from: `${e.sourceArtboardId}:${e.sourceNodeId}`,
        to: e.targetArtboardId,
        trigger: e.trigger,
        transition: e.transition,
      })),
    };
  } else if (appType === 'flow' && studioData.flow) {
    const lanes = Array.isArray(studioData.flow.lanes) ? studioData.flow.lanes : [];
    const nodes = Array.isArray(studioData.flow.nodes) ? studioData.flow.nodes : [];
    const edges = Array.isArray(studioData.flow.edges) ? studioData.flow.edges : [];
    const totalDurationMinutes = nodes.reduce(
      (acc: number, n: any) => acc + (Number(n?.durationMinutes) || 0),
      0
    );
    summary = {
      laneCount: lanes.length,
      nodeCount: nodes.length,
      edgeCount: edges.length,
      totalDurationMinutes,
      lanes: lanes.map((l: any) => l.name),
      steps: nodes.slice(0, 20).map((n: any) => ({
        id: n.id,
        type: n.type,
        label: n.label,
        durationMinutes: n.durationMinutes,
      })),
    };
  } else if (appType === 'atlas' && studioData.atlas) {
    const nodes = Array.isArray(studioData.atlas.nodes) ? studioData.atlas.nodes : [];
    const criteria = Array.isArray(studioData.atlas.criteria) ? studioData.atlas.criteria : [];
    summary = {
      viewMode: studioData.atlas.viewMode || 'mindmap',
      nodeCount: nodes.length,
      criteriaCount: criteria.length,
      nodes: nodes.slice(0, 25).map((n: any) => ({
        id: n.id,
        title: n.title,
        status: n.status,
        owner: n.owner,
      })),
    };
  } else if (appType === 'deck' && studioData.deck) {
    const slides = Array.isArray(studioData.deck.slides) ? studioData.deck.slides : [];
    const portalCount = slides.filter((s: any) => Boolean(s?.portal?.sceneId)).length;
    summary = {
      slideCount: slides.length,
      livePortalCount: portalCount,
      slides: slides.map((s: any) => ({
        id: s.id,
        layout: s.layout,
        title: s.title,
        portalSceneId: s.portal?.sceneId || null,
      })),
    };
  } else {
    const labels = elements
      .map((e) => String(e.c4Title || e.text || e.customLabel || '').trim())
      .filter(Boolean)
      .slice(0, 25);
    summary = {
      nodeCount: elements.filter((e) => e.type !== 'arrow' && e.type !== 'line').length,
      connectorCount: elements.filter((e) => e.type === 'arrow' || e.type === 'line').length,
      labels,
    };
  }

  return {
    id: String(rawScene.id || ''),
    title: String(rawScene.title || 'Untitled Board'),
    appType,
    appName: SUITE_APP_LABELS[appType],
    elementCount: elements.length,
    summary,
  };
}

export interface McpToolDefinition {
  name: string;
  scope: 'read' | 'read-write' | 'admin';
  description: string;
}

export const MCP_TOOL_DEFINITIONS: McpToolDefinition[] = [
  {
    name: 'list_boards',
    scope: 'read',
    description: 'List boards across all 8 Calque studios (optional args.appType filter)',
  },
  {
    name: 'get_board',
    scope: 'read',
    description: 'Fetch full JSON geometry, pages, and studioData for any Calque board id',
  },
  {
    name: 'get_board_summary',
    scope: 'read',
    description:
      'Fetch structured AI-ready summary for Plan, Frame, Flow, Atlas, Deck, Trace, Huddle, or Schema boards',
  },
  {
    name: 'create_diagram',
    scope: 'read-write',
    description:
      'Create a new diagram board from DSL code or nodes (matches Eraser MCP create_diagram)',
  },
  {
    name: 'update_diagram',
    scope: 'read-write',
    description:
      'Update an existing diagram board code, title, or elements (matches Eraser MCP update_diagram)',
  },
  {
    name: 'export_diagram',
    scope: 'read',
    description:
      'Export a board to SVG, PNG, PDF, or JSON format (matches Eraser MCP export_diagram)',
  },
  {
    name: 'sync_markdown_diagram',
    scope: 'read-write',
    description:
      'Synchronize an embedded <!-- eraser-diagram:id --> block in a markdown doc with a board',
  },
  {
    name: 'scan_cloud_infra',
    scope: 'read-write',
    description:
      'Scan live cloud infrastructure (AWS, GCP, Azure, ServiceNow, Cisco) and detect diagram drift',
  },
  {
    name: 'add_board_comment',
    scope: 'read-write',
    description: 'Append a persisted review comment onto a board',
  },
  {
    name: 'frame_create_artboard',
    scope: 'read-write',
    description: 'Create a responsive mobile, tablet, or desktop Frame artboard with layout mode and grid',
  },
  {
    name: 'frame_upsert_node',
    scope: 'read-write',
    description: 'Create or patch a Frame node (position, size, rotation, blendMode, constraints, imageUrl, fill, stroke, typography, tokenBindings)',
  },
  {
    name: 'frame_apply_text_style',
    scope: 'read-write',
    description: 'Apply a named Frame typography preset (display, h1, h2, body, caption, mono) to a node',
  },
  {
    name: 'frame_wire_prototype',
    scope: 'read-write',
    description: 'Connect a Frame node to a target artboard with trigger, transition, actionType, and optional variable condition',
  },
  {
    name: 'frame_audit_a11y',
    scope: 'read',
    description: 'Run WCAG 2.2 AA contrast, target-size, and focus-order checks across a Frame board',
  },
  {
    name: 'frame_export_code',
    scope: 'read',
    description: 'Export clean React+Tailwind, HTML/CSS, W3C tokens, SwiftUI, Flutter, SVG, or DESIGN.md from a Frame artboard',
  },
];

export function createDiagramViaMcp(params: {
  title: string;
  appType?: SuiteAppType;
  code?: string;
  theme?: 'light' | 'dark';
}): Record<string, unknown> {
  const appType = normalizeSuiteAppType(params.appType);
  const id = `scene_mcp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const elements: any[] = [];
  if (params.code) {
    const lines = params.code.split('\n').filter((l) => l.trim().length > 0);
    lines.forEach((line, idx) => {
      elements.push({
        id: `mcp_node_${idx}`,
        type: 'rectangle',
        x: 100 + (idx % 3) * 220,
        y: 100 + Math.floor(idx / 3) * 120,
        width: 180,
        height: 80,
        text: line.trim(),
        shapeVariant: 'index-card',
        strokeColor: '#000000',
        backgroundColor: '#f8fafc',
        fillStyle: 'solid',
        strokeWidth: 1.5,
        version: 1,
        isDeleted: false,
      });
    });
  }

  return {
    id,
    title: params.title || 'Untitled MCP Diagram',
    appType,
    elements,
    appState: {
      theme: params.theme || 'light',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
    },
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}

export function updateDiagramViaMcp(
  existingScene: Record<string, unknown>,
  patch: { title?: string; code?: string; elements?: any[] }
): Record<string, unknown> {
  let nextElements = Array.isArray(existingScene.elements) ? [...existingScene.elements] : [];

  if (Array.isArray(patch.elements)) {
    nextElements = patch.elements;
  } else if (patch.code) {
    const lines = patch.code.split('\n').filter((l) => l.trim().length > 0);
    nextElements = lines.map((line, idx) => ({
      id: `mcp_node_${idx}`,
      type: 'rectangle',
      x: 100 + (idx % 3) * 220,
      y: 100 + Math.floor(idx / 3) * 120,
      width: 180,
      height: 80,
      text: line.trim(),
      shapeVariant: 'index-card',
      strokeColor: '#000000',
      backgroundColor: '#f8fafc',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      version: 2,
      isDeleted: false,
    }));
  }

  return {
    ...existingScene,
    title: patch.title || existingScene.title,
    elements: nextElements,
    version: (Number(existingScene.version) || 1) + 1,
    updatedAt: new Date().toISOString(),
  };
}
