import {
  DEVICE_PRESETS,
  FRAME_TEXT_STYLE_PRESETS,
  type DevicePresetId,
  type FrameArtboard,
  type FrameLayoutMode,
  type FrameNode,
  type FrameNodeType,
  type FrameState,
  type FrameTextStyle,
  type PrototypeActionType,
  type PrototypeTransition,
  type PrototypeTrigger,
  auditArtboardAccessibility,
  createDefaultFrameState,
  createNodeFromKit,
  emitArtboardCssTokens,
  emitArtboardHtmlCss,
  emitArtboardReactTailwind,
  emitArtboardSpecMarkdown,
  emitArtboardSvg,
  emitNodeFlutter,
  emitNodeSwiftUi,
  exportTokensToW3cJson,
  hydrateFrameState,
} from './frameEngine.ts';

export const FRAME_MCP_WRITE_TOOLS = new Set([
  'frame_create_artboard',
  'frame_upsert_node',
  'frame_apply_text_style',
  'frame_wire_prototype',
]);

export const FRAME_MCP_READ_TOOLS = new Set(['frame_audit_a11y', 'frame_export_code']);

export function isFrameMcpTool(tool: string): boolean {
  return FRAME_MCP_WRITE_TOOLS.has(tool) || FRAME_MCP_READ_TOOLS.has(tool);
}

export interface FrameMcpExecutionResult {
  ok: true;
  mutated: boolean;
  result: Record<string, unknown>;
  updatedScene?: Record<string, unknown>;
}

export interface FrameMcpExecutionError {
  ok: false;
  status: number;
  error: string;
}

const VALID_PRESETS: readonly DevicePresetId[] = ['mobile', 'tablet', 'desktop'];
const VALID_LAYOUTS: readonly FrameLayoutMode[] = [
  'free',
  'auto-vertical',
  'auto-horizontal',
  'css-grid',
];
const VALID_TRIGGERS: readonly PrototypeTrigger[] = ['click', 'hover', 'submit', 'delay'];
const VALID_TRANSITIONS: readonly PrototypeTransition[] = [
  'instant',
  'fade',
  'slide-left',
  'slide-up',
  'modal-sheet',
  'smart-morph',
];
const VALID_ACTIONS: readonly PrototypeActionType[] = ['navigate', 'open-overlay', 'back'];
const VALID_BLEND_MODES = new Set([
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
]);

function readFrameStateFromScene(scene: Record<string, unknown>): FrameState {
  const studioData = scene.studioData as Record<string, unknown> | undefined;
  if (studioData?.frame) {
    return hydrateFrameState({ studioData: { frame: studioData.frame } });
  }
  return createDefaultFrameState();
}

function attachFrameStateToScene(
  scene: Record<string, unknown>,
  nextFrame: FrameState
): Record<string, unknown> {
  const prevStudioData =
    scene.studioData && typeof scene.studioData === 'object' && !Array.isArray(scene.studioData)
      ? (scene.studioData as Record<string, unknown>)
      : {};
  return {
    ...scene,
    appType: 'frame',
    studioData: { ...prevStudioData, frame: nextFrame },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Executes a registered `frame_*` MCP tool against a Frame board scene document.
 * Pure function so it can be unit-tested and reused by Express and headless runners.
 */
export function executeFrameMcpTool(
  scene: Record<string, unknown> | undefined,
  tool: string,
  rawArgs: Record<string, unknown> = {}
): FrameMcpExecutionResult | FrameMcpExecutionError {
  if (!scene) {
    return { ok: false, status: 404, error: 'Frame board not found.' };
  }

  const frame = readFrameStateFromScene(scene);

  if (tool === 'frame_create_artboard') {
    const presetRaw = String(rawArgs.preset || 'desktop').toLowerCase() as DevicePresetId;
    const preset: DevicePresetId = VALID_PRESETS.includes(presetRaw) ? presetRaw : 'desktop';
    const layoutRaw = String(rawArgs.layoutMode || 'free') as FrameLayoutMode;
    const layoutMode: FrameLayoutMode = VALID_LAYOUTS.includes(layoutRaw) ? layoutRaw : 'free';
    const dims = DEVICE_PRESETS[preset];
    const maxRight = frame.artboards.reduce((m, ab) => Math.max(m, ab.x + ab.width + 64), 40);
    const id =
      typeof rawArgs.artboardId === 'string' && rawArgs.artboardId.trim()
        ? rawArgs.artboardId.trim().slice(0, 64)
        : `ab_mcp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const width = Number.isFinite(Number(rawArgs.width))
      ? Math.max(240, Math.min(2560, Math.round(Number(rawArgs.width))))
      : dims.width;
    const height = Number.isFinite(Number(rawArgs.height))
      ? Math.max(240, Math.min(4096, Math.round(Number(rawArgs.height))))
      : dims.height;

    const newAb: FrameArtboard = {
      id,
      name: String(rawArgs.name || `${preset[0].toUpperCase()}${preset.slice(1)} Artboard`).slice(
        0,
        100
      ),
      preset,
      x: maxRight,
      y: 44,
      width,
      height,
      layoutMode,
      gridColumns: Number.isFinite(Number(rawArgs.gridColumns))
        ? (Math.max(1, Math.min(4, Math.round(Number(rawArgs.gridColumns)))) as 1 | 2 | 3 | 4)
        : undefined,
      gap: 16,
      padding: 24,
      nodes: [],
    };
    const nextFrame: FrameState = {
      ...frame,
      artboards: [...frame.artboards, newAb],
    };
    return {
      ok: true,
      mutated: true,
      result: { artboard: newAb, artboardCount: nextFrame.artboards.length },
      updatedScene: attachFrameStateToScene(scene, nextFrame),
    };
  }

  if (tool === 'frame_upsert_node') {
    const artboardId = String(rawArgs.artboardId || frame.artboards[0]?.id || '').trim();
    const abIdx = frame.artboards.findIndex((ab) => ab.id === artboardId);
    if (abIdx === -1) {
      return { ok: false, status: 404, error: `Artboard "${artboardId}" not found.` };
    }
    const ab = frame.artboards[abIdx];
    const requestedNodeId = typeof rawArgs.nodeId === 'string' ? rawArgs.nodeId.trim() : '';
    const existingIdx = requestedNodeId
      ? ab.nodes.findIndex((n) => n.id === requestedNodeId)
      : -1;

    const baseNode: FrameNode =
      existingIdx >= 0
        ? { ...ab.nodes[existingIdx] }
        : createNodeFromKit(
            (String(rawArgs.type || 'card') as FrameNodeType) || 'card',
            ab,
            frame.gridSize
          );

    if (requestedNodeId && existingIdx === -1) {
      baseNode.id = requestedNodeId.slice(0, 64);
    }
    if (typeof rawArgs.type === 'string') baseNode.type = rawArgs.type as FrameNodeType;
    if (typeof rawArgs.label === 'string') baseNode.label = rawArgs.label.slice(0, 240);
    if (typeof rawArgs.sublabel === 'string') baseNode.sublabel = rawArgs.sublabel.slice(0, 240);
    if (Number.isFinite(Number(rawArgs.x))) baseNode.x = Math.round(Number(rawArgs.x));
    if (Number.isFinite(Number(rawArgs.y))) baseNode.y = Math.round(Number(rawArgs.y));
    if (Number.isFinite(Number(rawArgs.width)))
      baseNode.width = Math.max(16, Math.min(2560, Math.round(Number(rawArgs.width))));
    if (Number.isFinite(Number(rawArgs.height)))
      baseNode.height = Math.max(16, Math.min(4096, Math.round(Number(rawArgs.height))));
    if (Number.isFinite(Number(rawArgs.rotation)))
      baseNode.rotation = Math.max(-180, Math.min(180, Math.round(Number(rawArgs.rotation))));
    if (typeof rawArgs.blendMode === 'string' && VALID_BLEND_MODES.has(rawArgs.blendMode)) {
      baseNode.blendMode = rawArgs.blendMode as FrameNode['blendMode'];
    }
    if (typeof rawArgs.fixedOnScroll === 'boolean') baseNode.fixedOnScroll = rawArgs.fixedOnScroll;
    if (typeof rawArgs.fill === 'string') baseNode.fill = rawArgs.fill.slice(0, 32);
    if (typeof rawArgs.strokeColor === 'string')
      baseNode.strokeColor = rawArgs.strokeColor.slice(0, 32);
    if (Number.isFinite(Number(rawArgs.radius)))
      baseNode.radius = Math.max(0, Math.min(999, Math.round(Number(rawArgs.radius))));
    if (typeof rawArgs.imageUrl === 'string') {
      const url = rawArgs.imageUrl.trim();
      if (url === '' || /^(\/|https:\/\/)/i.test(url)) {
        baseNode.imageUrl = url || undefined;
      }
    }
    if (rawArgs.constraints && typeof rawArgs.constraints === 'object') {
      baseNode.constraints = rawArgs.constraints as FrameNode['constraints'];
    }

    const nextNodes =
      existingIdx >= 0
        ? ab.nodes.map((n, i) => (i === existingIdx ? baseNode : n))
        : [...ab.nodes, baseNode];
    const nextArtboards = frame.artboards.map((item, i) =>
      i === abIdx ? { ...item, nodes: nextNodes } : item
    );
    return {
      ok: true,
      mutated: true,
      result: { artboardId: ab.id, action: existingIdx >= 0 ? 'updated' : 'created', node: baseNode },
      updatedScene: attachFrameStateToScene(scene, { ...frame, artboards: nextArtboards }),
    };
  }

  if (tool === 'frame_apply_text_style') {
    const styleId = String(rawArgs.style || rawArgs.textStyle || '') as FrameTextStyle;
    const preset = FRAME_TEXT_STYLE_PRESETS.find((p) => p.id === styleId);
    if (!preset) {
      return {
        ok: false,
        status: 400,
        error: `Unknown text style "${styleId}". Expected one of: ${FRAME_TEXT_STYLE_PRESETS.map((p) => p.id).join(', ')}.`,
      };
    }
    const artboardId = String(rawArgs.artboardId || '').trim();
    const nodeId = String(rawArgs.nodeId || '').trim();
    const abIdx = frame.artboards.findIndex((ab) => ab.id === artboardId);
    if (abIdx === -1) {
      return { ok: false, status: 404, error: `Artboard "${artboardId}" not found.` };
    }
    const ab = frame.artboards[abIdx];
    const nIdx = ab.nodes.findIndex((n) => n.id === nodeId);
    if (nIdx === -1) {
      return { ok: false, status: 404, error: `Node "${nodeId}" not found in "${artboardId}".` };
    }
    const updatedNode: FrameNode = {
      ...ab.nodes[nIdx],
      textStyle: preset.id,
      fontFamily: preset.fontFamily,
      fontSize: preset.fontSize,
      fontWeight: preset.fontWeight,
      lineHeight: preset.lineHeight,
      letterSpacing: preset.letterSpacing,
    };
    const nextArtboards = frame.artboards.map((item, i) =>
      i === abIdx
        ? { ...item, nodes: item.nodes.map((n, j) => (j === nIdx ? updatedNode : n)) }
        : item
    );
    return {
      ok: true,
      mutated: true,
      result: { artboardId, nodeId, style: preset.id, node: updatedNode },
      updatedScene: attachFrameStateToScene(scene, { ...frame, artboards: nextArtboards }),
    };
  }

  if (tool === 'frame_wire_prototype') {
    const sourceArtboardId = String(rawArgs.sourceArtboardId || '').trim();
    const sourceNodeId = String(rawArgs.sourceNodeId || '').trim();
    const targetArtboardId = String(rawArgs.targetArtboardId || '').trim();
    const srcAb = frame.artboards.find((ab) => ab.id === sourceArtboardId);
    const dstAb = frame.artboards.find((ab) => ab.id === targetArtboardId);
    if (!srcAb || !dstAb) {
      return { ok: false, status: 404, error: 'Source or target artboard not found.' };
    }
    if (!srcAb.nodes.some((n) => n.id === sourceNodeId)) {
      return {
        ok: false,
        status: 404,
        error: `Source node "${sourceNodeId}" not found in "${sourceArtboardId}".`,
      };
    }
    const triggerRaw = String(rawArgs.trigger || 'click') as PrototypeTrigger;
    const transitionRaw = String(rawArgs.transition || 'smart-morph') as PrototypeTransition;
    const actionRaw = String(rawArgs.actionType || 'navigate') as PrototypeActionType;
    const edge = {
      id: `edge_mcp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      sourceArtboardId,
      sourceNodeId,
      targetArtboardId,
      trigger: VALID_TRIGGERS.includes(triggerRaw) ? triggerRaw : 'click',
      transition: VALID_TRANSITIONS.includes(transitionRaw) ? transitionRaw : 'smart-morph',
      actionType: VALID_ACTIONS.includes(actionRaw) ? actionRaw : 'navigate',
    };
    const nextFrame: FrameState = {
      ...frame,
      edges: [
        ...frame.edges.filter(
          (e) =>
            !(
              e.sourceArtboardId === sourceArtboardId &&
              e.sourceNodeId === sourceNodeId &&
              e.trigger === edge.trigger
            )
        ),
        edge,
      ],
    };
    return {
      ok: true,
      mutated: true,
      result: { edge, edgeCount: nextFrame.edges.length },
      updatedScene: attachFrameStateToScene(scene, nextFrame),
    };
  }

  if (tool === 'frame_audit_a11y') {
    const requestedAbId = typeof rawArgs.artboardId === 'string' ? rawArgs.artboardId.trim() : '';
    const targets = requestedAbId
      ? frame.artboards.filter((ab) => ab.id === requestedAbId)
      : frame.artboards;
    if (targets.length === 0) {
      return { ok: false, status: 404, error: `Artboard "${requestedAbId}" not found.` };
    }
    const reports = targets.map((ab) => ({
      name: ab.name,
      ...auditArtboardAccessibility(ab, frame.tokens),
      artboardId: ab.id,
    }));
    const failCount = reports.reduce((sum, r) => sum + r.failCount, 0);
    return {
      ok: true,
      mutated: false,
      result: { artboardCount: reports.length, failCount, reports },
    };
  }

  if (tool === 'frame_export_code') {
    const artboardId = String(rawArgs.artboardId || frame.artboards[0]?.id || '').trim();
    const ab = frame.artboards.find((a) => a.id === artboardId);
    if (!ab) {
      return { ok: false, status: 404, error: `Artboard "${artboardId}" not found.` };
    }
    const target = String(rawArgs.target || 'tailwind').toLowerCase();
    let code = '';
    if (target === 'css') code = emitArtboardHtmlCss(ab, frame.tokens);
    else if (target === 'tokens') code = exportTokensToW3cJson(frame.tokens);
    else if (target === 'css-tokens') code = emitArtboardCssTokens(ab, frame.tokens);
    else if (target === 'svg') code = emitArtboardSvg(ab, frame.tokens);
    else if (target === 'design-md') code = emitArtboardSpecMarkdown(ab, frame.tokens);
    else if (target === 'swiftui')
      code = ab.nodes.map((n) => emitNodeSwiftUi(n, frame.tokens)).join('\n\n');
    else if (target === 'flutter')
      code = ab.nodes.map((n) => emitNodeFlutter(n, frame.tokens)).join('\n\n');
    else code = emitArtboardReactTailwind(ab, frame.tokens);

    return {
      ok: true,
      mutated: false,
      result: { artboardId: ab.id, name: ab.name, target, code },
    };
  }

  return { ok: false, status: 400, error: `Unsupported Frame MCP tool "${tool}".` };
}
