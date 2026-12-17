import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DevicePresetId,
  FrameAlignAction,
  FrameArtboard,
  FrameArtboardDevStatus,
  FrameCornerRadii,
  FrameCustomShadow,
  FrameDesignTokens,
  FrameLayoutMode,
  FrameNode,
  FrameNodeConstraints,
  FrameNodeShadow,
  FrameNodeSizeVariant,
  FrameNodeStateVariant,
  FramePrototypeVariable,
  FrameState,
  PrototypeActionType,
  PrototypeEdge,
  PrototypeTransition,
  PrototypeTrigger,
  autoFixNodeContrast,
  computeArtboardBaselineDiff,
  computeElementSpacingGuides,
  emitArtboardCssTokens,
  emitArtboardHtmlCss,
  emitArtboardReactTailwind,
  emitArtboardSpecMarkdown,
  emitArtboardSvg,
  emitNodeCssTokens,
  emitNodeFlutter,
  emitNodeHtmlCss,
  emitNodeReactTailwind,
  emitNodeSvg,
  emitNodeSwiftUi,
  getNodeTailwindClasses,
  resolveNodeEffectiveContrast,
} from '../../utils/frameEngine';
import { IconCheck, IconCopy, IconDownload, IconTrash } from '../icons/VelumIcons';

const PASTEL_SWATCHES = ['#d8e6f8', '#c8e6cd', '#dceeb1', '#f4ecd6', '#f3c9b6', '#e4dcf7'];

const STATE_MATRIX_ITEMS: { id: FrameNodeStateVariant; label: string; hint: string }[] = [
  { id: 'default', label: 'Default', hint: 'Resting' },
  { id: 'hover', label: 'Hover', hint: 'Pointer' },
  { id: 'pressed', label: 'Pressed', hint: 'Active' },
  { id: 'disabled', label: 'Disabled', hint: '45% α' },
  { id: 'loading', label: 'Loading', hint: 'Spinner' },
];

const SLICE_OPTIONS: { id: '1x-svg' | '2x-png' | '3x-webp'; label: string }[] = [
  { id: '1x-svg', label: '@1x SVG' },
  { id: '2x-png', label: '@2x PNG' },
  { id: '3x-webp', label: '@3x WebP' },
];

const FONT_FAMILIES = ['Inter', 'Geist', 'DM Sans', 'JetBrains Mono', 'Space Grotesk'];

const FONT_WEIGHT_OPTIONS: { id: NonNullable<FrameNode['fontWeight']>; label: string }[] = [
  { id: 'normal', label: '400' },
  { id: 'medium', label: '500' },
  { id: 'semibold', label: '600' },
  { id: 'bold', label: '700' },
];

type CodeLangTarget = 'tailwind' | 'css' | 'tokens' | 'swiftui' | 'flutter';

interface FrameInspectorPanelProps {
  state: FrameState;
  artboard: FrameArtboard | null;
  node: FrameNode | null;
  selectedNodeIds?: string[];
  canvasBackgroundSelected?: boolean;
  selectedEdgeId?: string | null;
  onUpdateArtboard: (artboardId: string, patch: Partial<FrameArtboard>) => void;
  onRotateArtboard?: (artboardId: string) => void;
  onResizeArtboardWidth?: (artboardId: string, nextWidth: number) => void;
  onApplyLayoutMode: (artboardId: string, mode: FrameLayoutMode, gridColumns?: 1 | 2 | 3 | 4) => void;
  onCaptureBaseline: (artboardId: string) => void;
  onReflowArtboard: (artboardId: string, targetPreset: DevicePresetId) => void;
  onSetStartScreen: (artboardId: string) => void;
  onDeleteArtboard: (artboardId: string) => void;
  onUpdateNode: (artboardId: string, nodeId: string, patch: Partial<FrameNode>) => void;
  onDeleteNode: (artboardId: string, nodeId: string) => void;
  onPromoteMaster: (artboardId: string, nodeId: string) => void;
  onPropagateMaster: (masterId: string, sourceNode?: FrameNode) => void;
  onResetInstanceOverrides?: (artboardId: string, nodeId: string) => void;
  onDetachInstance: (artboardId: string, nodeId: string) => void;
  onSelectMatchingNodes: (node: FrameNode) => void;
  onAlignNodes?: (artboardId: string, nodeIds: string[], align: FrameAlignAction) => void;
  onDistributeNodes?: (artboardId: string, nodeIds: string[], mode: 'horizontal' | 'vertical' | 'tidy') => void;
  onUpsertEdge: (edge: Omit<PrototypeEdge, 'id'>, existingEdgeId?: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSelectEdge?: (edgeId: string | null, artboardId?: string, nodeId?: string) => void;
  onAddPrototypeVariable: (v: Omit<FramePrototypeVariable, 'id'>) => void;
  onDeletePrototypeVariable: (varId: string) => void;
  onSelectArtboard: (artboardId: string) => void;
  onRunAiCopyPolish: (artboardId: string, mode: 'realistic' | 'stress-de') => void;
  aiCopyLoading?: boolean;
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadFile(filename: string, content: string, mime: string) {
  downloadBlob(filename, new Blob([content], { type: mime }));
}

function renderSvgSlice(
  svgMarkup: string,
  slug: string,
  width: number,
  height: number,
  slice: '1x-svg' | '2x-png' | '3x-webp'
) {
  if (slice === '1x-svg') {
    downloadFile(`${slug}@1x.svg`, svgMarkup, 'image/svg+xml;charset=utf-8');
    return;
  }

  const scale = slice === '2x-png' ? 2 : 3;
  const mime = slice === '2x-png' ? 'image/png' : 'image/webp';
  const ext = slice === '2x-png' ? 'png' : 'webp';
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width * scale);
    canvas.height = Math.max(1, height * scale);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(`${slug}@${scale}x.${ext}`, blob);
        }
        URL.revokeObjectURL(svgUrl);
      }, mime);
    } else {
      URL.revokeObjectURL(svgUrl);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(svgUrl);
    downloadFile(`${slug}@1x.svg`, svgMarkup, 'image/svg+xml;charset=utf-8');
  };
  img.src = svgUrl;
}

export function exportNodeAssetSlice(
  node: FrameNode,
  tokens: FrameDesignTokens,
  slice: '1x-svg' | '2x-png' | '3x-webp'
) {
  const svgMarkup = emitNodeSvg(node, tokens);
  const slug =
    node.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || node.id;
  renderSvgSlice(svgMarkup, slug, node.width, node.height, slice);
}

export function exportArtboardAssetSlice(
  artboard: FrameArtboard,
  tokens: FrameDesignTokens,
  slice: '1x-svg' | '2x-png' | '3x-webp'
) {
  const svgMarkup = emitArtboardSvg(artboard, tokens);
  const slug =
    artboard.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || artboard.id;
  renderSvgSlice(svgMarkup, slug, artboard.width, artboard.height, slice);
}

interface ScrubNumberInputProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  testId?: string;
  onChange: (nextVal: number) => void;
}

function ScrubNumberInput({
  label,
  value,
  min = 0,
  max = 3600,
  step = 1,
  testId,
  onChange,
}: ScrubNumberInputProps) {
  const scrubRef = useRef<{ startX: number; origVal: number } | null>(null);

  return (
    <label className="block space-y-1 min-w-0">
      <span
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          scrubRef.current = { startX: e.clientX, origVal: value };
        }}
        onPointerMove={(e) => {
          if (!scrubRef.current) return;
          const dx = e.clientX - scrubRef.current.startX;
          const raw = scrubRef.current.origVal + Math.round(dx * 0.5) * step;
          onChange(Math.max(min, Math.min(max, raw)));
        }}
        onPointerUp={() => {
          scrubRef.current = null;
        }}
        title="Drag horizontally to scrub value"
        className="block font-mono text-[10px] uppercase opacity-65 cursor-ew-resize select-none truncate"
      >
        {label}
      </span>
      <input
        type="number"
        data-testid={testId}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          const next = Number.isFinite(parsed) ? parsed : min;
          onChange(Math.max(min, Math.min(max, next)));
        }}
        className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 text-[11.5px] font-mono tabular-nums"
      />
    </label>
  );
}

export function FrameInspectorPanel({
  state,
  artboard,
  node,
  selectedNodeIds = [],
  canvasBackgroundSelected = false,
  selectedEdgeId,
  onUpdateArtboard,
  onRotateArtboard,
  onResizeArtboardWidth,
  onApplyLayoutMode,
  onCaptureBaseline,
  onReflowArtboard,
  onSetStartScreen,
  onDeleteArtboard,
  onUpdateNode,
  onDeleteNode,
  onPromoteMaster,
  onPropagateMaster,
  onResetInstanceOverrides,
  onDetachInstance,
  onSelectMatchingNodes,
  onAlignNodes,
  onDistributeNodes,
  onUpsertEdge,
  onDeleteEdge,
  onSelectEdge,
  onAddPrototypeVariable,
  onDeletePrototypeVariable,
  onSelectArtboard,
  onRunAiCopyPolish,
  aiCopyLoading = false,
}: FrameInspectorPanelProps) {
  const [codeLang, setCodeLang] = useState<CodeLangTarget>('tailwind');
  const [codeScope, setCodeScope] = useState<'node' | 'artboard'>('node');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedClasses, setCopiedClasses] = useState(false);
  const [showDiffPanel, setShowDiffPanel] = useState(false);
  const [creatingNewWire, setCreatingNewWire] = useState(false);
  const [showIndividualRadii, setShowIndividualRadii] = useState(false);
  const [showCustomShadow, setShowCustomShadow] = useState(false);
  const [artboardSlices, setArtboardSlices] = useState<('1x-svg' | '2x-png' | '3x-webp')[]>([
    '1x-svg',
    '2x-png',
  ]);
  const [batchSlices, setBatchSlices] = useState<('1x-svg' | '2x-png' | '3x-webp')[]>(['1x-svg']);

  const nodeEdges = useMemo(
    () =>
      artboard && node
        ? state.edges.filter(
            (e) => e.sourceArtboardId === artboard.id && e.sourceNodeId === node.id
          )
        : [],
    [artboard, node, state.edges]
  );

  useEffect(() => {
    setCreatingNewWire(false);
  }, [artboard?.id, node?.id]);

  const existingEdge = creatingNewWire
    ? null
    : (selectedEdgeId ? nodeEdges.find((e) => e.id === selectedEdgeId) : null) ||
      nodeEdges[0] ||
      null;

  const [edgeTargetId, setEdgeTargetId] = useState('');
  const [edgeTrigger, setEdgeTrigger] = useState<PrototypeTrigger>('click');
  const [edgeTransition, setEdgeTransition] = useState<PrototypeTransition>('slide-left');
  const [edgeActionType, setEdgeActionType] = useState<PrototypeActionType>('navigate');
  const [newVarName, setNewVarName] = useState('');
  const [newVarType, setNewVarType] = useState<'boolean' | 'number' | 'string'>('boolean');

  const baselineDiff = useMemo(
    () => (artboard ? computeArtboardBaselineDiff(artboard) : null),
    [artboard]
  );

  if (!artboard) {
    return (
      <aside className="w-full lg:w-[330px] shrink-0 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 text-[12.5px] opacity-65">
        Select an artboard or UI component to inspect properties.
      </aside>
    );
  }

  // =========================================================================
  // DEV INSPECT MODE PANEL
  // =========================================================================
  if (state.mode === 'inspect') {
    const inspectTarget = node || artboard.nodes[0] || null;
    const guides = inspectTarget ? computeElementSpacingGuides(artboard, inspectTarget) : null;
    const targetContrast = inspectTarget
      ? resolveNodeEffectiveContrast(inspectTarget, state.tokens)
      : null;

    const codeSnippet =
      codeScope === 'artboard' || !inspectTarget
        ? codeLang === 'tailwind'
          ? emitArtboardReactTailwind(artboard, state.tokens)
          : codeLang === 'css'
          ? emitArtboardHtmlCss(artboard, state.tokens)
          : codeLang === 'tokens'
          ? emitArtboardCssTokens(artboard, state.tokens)
          : codeLang === 'swiftui'
          ? `// SwiftUI Screen: ${artboard.name}\nVStack(alignment: .leading, spacing: ${artboard.gap}) {\n${artboard.nodes
              .filter((n) => !n.hidden)
              .map((n) => emitNodeSwiftUi(n, state.tokens))
              .join('\n\n')}\n}\n.padding(${artboard.padding})`
          : `// Flutter Screen: ${artboard.name}\nColumn(\n  crossAxisAlignment: CrossAxisAlignment.stretch,\n  children: [\n${artboard.nodes
              .filter((n) => !n.hidden)
              .map((n) => `${emitNodeFlutter(n, state.tokens)},`)
              .join('\n')}\n  ],\n)`
        : codeLang === 'tailwind'
        ? emitNodeReactTailwind(inspectTarget, state.tokens)
        : codeLang === 'css'
        ? emitNodeHtmlCss(inspectTarget, state.tokens)
        : codeLang === 'tokens'
        ? emitNodeCssTokens(inspectTarget, state.tokens)
        : codeLang === 'swiftui'
        ? emitNodeSwiftUi(inspectTarget, state.tokens)
        : emitNodeFlutter(inspectTarget, state.tokens);

    const handleCopySnippet = async () => {
      try {
        await navigator.clipboard.writeText(codeSnippet);
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } catch {
        setCopiedCode(false);
      }
    };

    const handleCopyTailwindClasses = async () => {
      if (!inspectTarget) return;
      try {
        await navigator.clipboard.writeText(getNodeTailwindClasses(inspectTarget, state.tokens));
        setCopiedClasses(true);
        window.setTimeout(() => setCopiedClasses(false), 1800);
      } catch {
        setCopiedClasses(false);
      }
    };

    return (
      <aside
        data-testid="frame-dev-inspect-panel"
        aria-label="Dev Inspect Panel"
        className="w-full lg:w-[356px] shrink-0 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold">
            Dev Mode · Handoff
          </span>
          <select
            aria-label="Artboard Dev Readiness Status"
            data-testid="frame-dev-status-select"
            value={artboard.devStatus || 'draft'}
            onChange={(e) => {
              const nextStatus = e.target.value as FrameArtboardDevStatus;
              if (nextStatus === 'ready-for-dev' && !artboard.baselineSnapshot) {
                onCaptureBaseline(artboard.id);
              } else {
                onUpdateArtboard(artboard.id, { devStatus: nextStatus });
              }
            }}
            className="h-7 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 font-mono text-[10.5px]"
          >
            <option value="draft">Draft</option>
            <option value="in-review">In Review</option>
            <option value="ready-for-dev">Ready for Dev</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12px]">
          {/* Dev Baseline Snapshot & Diff Control */}
          <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 space-y-2 bg-[#f7f7f5] dark:bg-[#1b1b1f]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase opacity-65">
                Baseline Diff ({baselineDiff?.capturedAt || 'No snapshot'})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="frame-capture-baseline-btn"
                  onClick={() => onCaptureBaseline(artboard.id)}
                  className="px-2 py-0.5 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] font-mono text-[10px] cursor-pointer"
                >
                  Snapshot
                </button>
                {baselineDiff?.hasBaseline && (
                  <button
                    type="button"
                    data-testid="frame-toggle-diff-btn"
                    onClick={() => setShowDiffPanel((v) => !v)}
                    className="px-2 py-0.5 rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-mono text-[10px] font-semibold cursor-pointer tabular-nums"
                  >
                    Diff ({baselineDiff.totalChanges})
                  </button>
                )}
              </div>
            </div>

            {showDiffPanel && baselineDiff?.hasBaseline && (
              <div
                data-testid="frame-baseline-diff-list"
                className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-1.5 text-[11px]"
              >
                {baselineDiff.totalChanges === 0 ? (
                  <div className="opacity-70 font-mono">Matches baseline snapshot exactly.</div>
                ) : (
                  <>
                    {baselineDiff.added.map((a) => (
                      <div key={a.id} className="text-[#16a34a] font-mono">
                        + Added {a.type}: {a.label}
                      </div>
                    ))}
                    {baselineDiff.removed.map((r) => (
                      <div key={r.id} className="text-[#dc2626] font-mono">
                        − Removed {r.type}: {r.label}
                      </div>
                    ))}
                    {baselineDiff.modified.map((m) => (
                      <div key={m.nodeId} className="space-y-0.5">
                        <div className="font-semibold text-[#d97706]">Δ {m.label}</div>
                        {m.changes.map((c, idx) => (
                          <div key={idx} className="font-mono text-[10px] opacity-80 pl-2">
                            {c}
                          </div>
                        ))}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* CSS Box-Model Visual Diagram */}
          {inspectTarget && guides && (
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold truncate">{inspectTarget.label}</span>
                {targetContrast && (
                  <span
                    className={`font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap ${
                      targetContrast.isDisabled
                        ? 'opacity-70'
                        : targetContrast.grade === 'Fail'
                        ? 'text-[#dc2626]'
                        : 'text-[#16a34a]'
                    }`}
                  >
                    {targetContrast.isDisabled
                      ? `WCAG ${targetContrast.ratio}:1 (Disabled Exempt)`
                      : `WCAG ${targetContrast.ratio}:1 (${targetContrast.grade})`}
                  </span>
                )}
              </div>

              {/* Nested CSS Box Model */}
              <div className="rounded-[8px] border border-dashed border-[#a1a1aa] p-2 text-center font-mono text-[10px] tabular-nums bg-[#f7f7f5]/60 dark:bg-[#1b1b1f]/60">
                <div className="opacity-60 mb-1">
                  Edge Offset: T {guides.top} · R {guides.right} · B {guides.bottom} · L {guides.left}
                </div>
                <div className="rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2 bg-[#ffffff] dark:bg-[#141416]">
                  <div className="opacity-65 mb-1">
                    Padding {inspectTarget.padding ?? state.tokens.spacingUnit}px · Radius{' '}
                    {inspectTarget.radius ?? state.tokens.radiusScale}px
                  </div>
                  <div className="rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] py-1 font-semibold">
                    {inspectTarget.width} × {inspectTarget.height}px
                  </div>
                </div>
              </div>

              {/* Code Connect Snippet */}
              {inspectTarget.codeConnect && (
                <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-2 space-y-1">
                  <div className="font-mono text-[9.5px] uppercase opacity-60">
                    Code Connect (Repo)
                  </div>
                  <code className="block font-mono text-[10.5px] break-all">
                    {inspectTarget.codeConnect}
                  </code>
                </div>
              )}
            </div>
          )}

          {/* Scope & 5-Target Code Switcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-0.5 bg-[#f7f7f5] dark:bg-[#1b1b1f]">
                <button
                  type="button"
                  onClick={() => setCodeScope('node')}
                  className={`px-2 py-1 rounded-[6px] text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    codeScope === 'node'
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'opacity-70'
                  }`}
                >
                  Element
                </button>
                <button
                  type="button"
                  onClick={() => setCodeScope('artboard')}
                  className={`px-2 py-1 rounded-[6px] text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    codeScope === 'artboard'
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'opacity-70'
                  }`}
                >
                  Full Screen
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      `${artboard.id}-spec.md`,
                      emitArtboardSpecMarkdown(artboard, state.tokens),
                      'text/markdown;charset=utf-8'
                    )
                  }
                  className="h-7 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <IconDownload size={11} />
                  <span>Spec.md</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      `${artboard.id}.svg`,
                      emitArtboardSvg(artboard, state.tokens),
                      'image/svg+xml;charset=utf-8'
                    )
                  }
                  className="h-7 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10px] cursor-pointer whitespace-nowrap"
                >
                  SVG
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-0.5 bg-[#f7f7f5] dark:bg-[#1b1b1f]">
              {(
                [
                  { id: 'tailwind', label: 'React' },
                  { id: 'css', label: 'CSS' },
                  { id: 'tokens', label: 'Tokens' },
                  { id: 'swiftui', label: 'Swift' },
                  { id: 'flutter', label: 'Flutter' },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  data-testid={`frame-code-lang-${lang.id}`}
                  onClick={() => setCodeLang(lang.id)}
                  className={`py-1 rounded-[6px] text-[10.5px] font-medium cursor-pointer whitespace-nowrap ${
                    codeLang === lang.id
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Emitted Code Output */}
          <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-hidden">
            <div className="px-3 py-2 bg-[#f7f7f5] dark:bg-[#1b1b1f] border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] opacity-70 truncate">
                {codeScope === 'artboard'
                  ? codeLang === 'tailwind'
                    ? `${artboard.name}.tsx`
                    : codeLang === 'css'
                    ? `${artboard.id}.css`
                    : codeLang === 'tokens'
                    ? 'tokens.css'
                    : codeLang === 'swiftui'
                    ? 'ScreenView.swift'
                    : 'screen.dart'
                  : codeLang === 'tailwind'
                  ? 'Component.tsx'
                  : codeLang === 'css'
                  ? 'styles.css'
                  : codeLang === 'tokens'
                  ? 'tokens.css'
                  : codeLang === 'swiftui'
                  ? 'ComponentView.swift'
                  : 'component.dart'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {codeScope === 'node' && codeLang === 'tailwind' && inspectTarget && (
                  <button
                    type="button"
                    data-testid="frame-copy-classes-btn"
                    onClick={handleCopyTailwindClasses}
                    className="flex items-center gap-1 text-[10.5px] font-mono px-1.5 py-0.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:opacity-80 cursor-pointer whitespace-nowrap"
                  >
                    {copiedClasses ? <IconCheck size={11} /> : <IconCopy size={11} />}
                    <span>{copiedClasses ? 'Copied' : 'Copy Classes'}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="frame-copy-code-btn"
                  onClick={handleCopySnippet}
                  className="flex items-center gap-1 text-[11px] font-medium hover:opacity-75 cursor-pointer whitespace-nowrap"
                >
                  {copiedCode ? <IconCheck size={12} /> : <IconCopy size={12} />}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <pre
              data-testid="frame-dev-code-output"
              className="p-3 text-[11px] font-mono leading-relaxed overflow-x-auto bg-[#ffffff] dark:bg-[#0a0a0b] max-h-[240px]"
            >
              {codeSnippet}
            </pre>
          </div>

          {/* Structured Dev Mode Spec Annotations */}
          {inspectTarget && (
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
                Dev Spec Annotations
              </div>
              <input
                type="text"
                aria-label="API Endpoint annotation"
                placeholder="API Endpoint (e.g. POST /api/checkout)"
                value={inspectTarget.devAnnotation?.endpoint || ''}
                onChange={(e) =>
                  onUpdateNode(artboard.id, inspectTarget.id, {
                    devAnnotation: {
                      ...(inspectTarget.devAnnotation || {}),
                      endpoint: e.target.value,
                    },
                  })
                }
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 font-mono text-[11px]"
              />
              <textarea
                rows={2}
                aria-label="Interaction rule annotation"
                placeholder="Edge-case or validation rule for engineers…"
                value={inspectTarget.devAnnotation?.rule || ''}
                onChange={(e) =>
                  onUpdateNode(artboard.id, inspectTarget.id, {
                    devAnnotation: {
                      ...(inspectTarget.devAnnotation || {}),
                      rule: e.target.value,
                    },
                  })
                }
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[11.5px]"
              />
            </div>
          )}
        </div>
      </aside>
    );
  }

  // =========================================================================
  // PROTOTYPE MODE PANEL
  // =========================================================================
  if (state.mode === 'prototype') {
    const allArtboards = state.artboards;
    const otherArtboards = state.artboards.filter((a) => a.id !== artboard.id);
    const activeTarget =
      existingEdge?.targetArtboardId || edgeTargetId || otherArtboards[0]?.id || artboard.id;
    const activeTrigger = existingEdge?.trigger || edgeTrigger;
    const activeTransition = existingEdge?.transition || edgeTransition;
    const activeAction: PrototypeActionType = existingEdge?.actionType || edgeActionType;
    const variables = state.prototypeVariables || [];

    const saveEdgePatch = (patch: Partial<Omit<PrototypeEdge, 'id'>>) => {
      if (!node || !activeTarget) return;
      onUpsertEdge(
        {
          sourceArtboardId: artboard.id,
          sourceNodeId: node.id,
          targetArtboardId: activeTarget,
          trigger: activeTrigger,
          transition: activeTransition,
          actionType: activeAction,
          setVariable: existingEdge?.setVariable,
          condition: existingEdge?.condition,
          fallbackTargetArtboardId: existingEdge?.fallbackTargetArtboardId,
          delayMs: existingEdge?.delayMs,
          ...patch,
        },
        creatingNewWire ? undefined : existingEdge?.id
      );
      if (creatingNewWire) setCreatingNewWire(false);
    };

    return (
      <aside
        data-testid="frame-prototype-panel"
        aria-label="Prototype Interactions Panel"
        className="w-full lg:w-[356px] shrink-0 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold">
            Prototype · Stateful Flows
          </span>
          <span className="font-mono text-[10.5px] opacity-60 tabular-nums whitespace-nowrap">
            {state.edges.length} links
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12px]">
          {node ? (
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 space-y-3 bg-[#f7f7f5] dark:bg-[#1b1b1f]">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase opacity-60">Selected Trigger</div>
                  <div className="font-semibold mt-0.5 truncate">{node.label}</div>
                </div>
                {nodeEdges.length > 0 && (
                  <button
                    type="button"
                    data-testid="frame-add-wire-btn"
                    onClick={() => {
                      setCreatingNewWire(true);
                      setEdgeTrigger('hover');
                      setEdgeTransition('fade');
                    }}
                    className="h-6 px-2.5 rounded-[50px] border border-[#000000] dark:border-[#ffffff] text-[#000000] dark:text-[#ffffff] font-mono text-[10px] font-semibold cursor-pointer whitespace-nowrap hover:bg-[#000000] hover:text-[#ffffff] dark:hover:bg-[#ffffff] dark:hover:text-[#000000] transition-colors"
                  >
                    + Add Wire
                  </button>
                )}
              </div>

              {/* Multi-wire selector for the same source node */}
              {nodeEdges.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  {nodeEdges.map((ne, idx) => {
                    const active = !creatingNewWire && existingEdge?.id === ne.id;
                    return (
                      <button
                        key={ne.id}
                        type="button"
                        onClick={() => {
                          setCreatingNewWire(false);
                          onSelectEdge?.(ne.id, ne.sourceArtboardId, ne.sourceNodeId);
                        }}
                        className={`px-2.5 py-0.5 rounded-[50px] font-mono text-[10px] cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                            : 'bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e]'
                        }`}
                      >
                        Wire {idx + 1} · {ne.trigger}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase opacity-65">Action</span>
                  <select
                    value={activeAction}
                    onChange={(e) => {
                      const nextAct = e.target.value as PrototypeActionType;
                      setEdgeActionType(nextAct);
                      if (existingEdge) saveEdgePatch({ actionType: nextAct });
                    }}
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 text-[11.5px]"
                  >
                    <option value="navigate">Navigate</option>
                    <option value="open-overlay">Open Overlay</option>
                    <option value="back">Go Back</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase opacity-65">Trigger</span>
                  <select
                    value={activeTrigger}
                    onChange={(e) => {
                      const nextTr = e.target.value as PrototypeTrigger;
                      setEdgeTrigger(nextTr);
                      if (existingEdge) saveEdgePatch({ trigger: nextTr });
                    }}
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 text-[11.5px]"
                  >
                    <option value="click">On Click</option>
                    <option value="hover">On Hover</option>
                    <option value="submit">On Submit</option>
                    <option value="delay">After Delay</option>
                  </select>
                </label>
              </div>

              {activeAction !== 'back' && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="font-mono text-[10px] uppercase opacity-65">Target Screen</span>
                    <select
                      value={activeTarget}
                      onChange={(e) => {
                        setEdgeTargetId(e.target.value);
                        if (existingEdge) saveEdgePatch({ targetArtboardId: e.target.value });
                      }}
                      className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 text-[11.5px]"
                    >
                      {allArtboards.map((target) => (
                        <option key={target.id} value={target.id}>
                          {target.id === artboard.id
                            ? `${target.name} (This Screen)`
                            : target.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[10px] uppercase opacity-65">Transition</span>
                    <select
                      value={activeTransition}
                      onChange={(e) => {
                        const nextTrans = e.target.value as PrototypeTransition;
                        setEdgeTransition(nextTrans);
                        if (existingEdge) saveEdgePatch({ transition: nextTrans });
                      }}
                      className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 text-[11.5px]"
                    >
                      <option value="instant">Instant</option>
                      <option value="fade">Fade</option>
                      <option value="slide-left">Slide Left</option>
                      <option value="slide-up">Slide Up</option>
                      <option value="modal-sheet">Modal Sheet</option>
                      <option value="smart-morph">Smart Morph</option>
                    </select>
                  </label>
                </div>
              )}

              {/* Set Variable Mutation */}
              {variables.length > 0 && (
                <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-1.5">
                  <span className="font-mono text-[10px] uppercase opacity-65">
                    Update Variable on Trigger
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Variable to mutate"
                      value={existingEdge?.setVariable?.name || ''}
                      onChange={(e) => {
                        const name = e.target.value;
                        saveEdgePatch({
                          setVariable: name ? { name, op: 'toggle' } : undefined,
                        });
                      }}
                      className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1 font-mono text-[11px]"
                    >
                      <option value="">None</option>
                      {variables.map((v) => (
                        <option key={v.id} value={v.name}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    {existingEdge?.setVariable?.name && (
                      <select
                        aria-label="Variable mutation op"
                        value={existingEdge.setVariable.op}
                        onChange={(e) =>
                          saveEdgePatch({
                            setVariable: {
                              name: existingEdge.setVariable!.name,
                              op: e.target.value as 'set' | 'toggle' | 'increment',
                              value: e.target.value === 'set' ? true : 1,
                            },
                          })
                        }
                        className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1 font-mono text-[11px]"
                      >
                        <option value="toggle">Toggle</option>
                        <option value="set">Set True</option>
                        <option value="increment">+1 Increment</option>
                      </select>
                    )}
                  </div>
                </div>
              )}

              {/* Conditional Branching */}
              {variables.length > 0 && otherArtboards.length > 1 && (
                <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-1.5">
                  <span className="font-mono text-[10px] uppercase opacity-65">
                    Conditional Branch (IF / ELSE)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                      <select
                        aria-label="Condition variable"
                        value={existingEdge?.condition?.variableName || ''}
                        onChange={(e) => {
                          const vName = e.target.value;
                          const matchedVar = variables.find((v) => v.name === vName);
                          const condition = vName
                            ? matchedVar?.type === 'number'
                              ? { variableName: vName, operator: '>' as const, value: 0 }
                              : matchedVar?.type === 'string'
                              ? { variableName: vName, operator: '!=' as const, value: '' }
                              : { variableName: vName, operator: '==' as const, value: true }
                            : undefined;
                          saveEdgePatch({
                            condition,
                            fallbackTargetArtboardId: vName ? otherArtboards[1]?.id : undefined,
                          });
                        }}
                        className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1 font-mono text-[11px]"
                      >
                        <option value="">Always Navigate</option>
                        {variables.map((v) => (
                          <option key={v.id} value={v.name}>
                            {v.type === 'number'
                              ? `IF ${v.name} > 0`
                              : v.type === 'string'
                              ? `IF ${v.name} is set`
                              : `IF ${v.name}: Enabled`}
                          </option>
                        ))}
                      </select>
                    {existingEdge?.condition?.variableName && (
                      <select
                        aria-label="Fallback else screen"
                        value={existingEdge.fallbackTargetArtboardId || ''}
                        onChange={(e) =>
                          saveEdgePatch({ fallbackTargetArtboardId: e.target.value })
                        }
                        className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1 text-[11px]"
                      >
                        {otherArtboards.map((t) => (
                          <option key={t.id} value={t.id}>
                            ELSE → {t.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {!existingEdge && activeTarget && (
                  <button
                    type="button"
                    onClick={() => saveEdgePatch({})}
                    className="flex-1 h-8 rounded-[50px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    {creatingNewWire ? 'Save Additional Wire' : 'Wire Interaction'}
                  </button>
                )}
                {creatingNewWire && (
                  <button
                    type="button"
                    onClick={() => setCreatingNewWire(false)}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                {existingEdge && (
                  <button
                    type="button"
                    onClick={() => onDeleteEdge(existingEdge.id)}
                    className="h-8 px-3 rounded-[8px] border border-[#dc2626]/40 text-[#dc2626] text-[11.5px] font-medium cursor-pointer"
                  >
                    Remove Link
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[12px] opacity-70">
              Select any button or component on an artboard—or drag/click its blue{' '}
              <strong>+</strong> port—to wire a stateful screen transition.
            </p>
          )}

          {/* Prototype State Variables Manager */}
          <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
              Prototype State Variables ({variables.length})
            </div>
            <div className="space-y-1">
              {variables.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[11px]"
                >
                  <span className="truncate">
                    {v.name} <span className="opacity-55">= {String(v.initialValue)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeletePrototypeVariable(v.id)}
                    aria-label={`Remove variable ${v.name}`}
                    className="opacity-55 hover:opacity-100 hover:text-[#dc2626] cursor-pointer"
                  >
                    <IconTrash size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label="New prototype variable name"
                value={newVarName}
                onChange={(e) => setNewVarName(e.target.value)}
                placeholder="e.g. cartItems"
                className="flex-1 min-w-0 h-7 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 font-mono text-[11px]"
              />
              <select
                aria-label="New prototype variable type"
                value={newVarType}
                onChange={(e) =>
                  setNewVarType(e.target.value as 'boolean' | 'number' | 'string')
                }
                className="h-7 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-1.5 font-mono text-[10.5px]"
              >
                <option value="boolean">bool</option>
                <option value="number">num</option>
                <option value="string">str</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const clean = newVarName.trim().replace(/[^a-zA-Z0-9_]/g, '');
                  if (!clean) return;
                  onAddPrototypeVariable({
                    name: clean,
                    type: newVarType,
                    initialValue: newVarType === 'boolean' ? false : newVarType === 'number' ? 0 : '',
                  });
                  setNewVarName('');
                }}
                className="h-7 px-2.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          {/* Flow Connections Ledger */}
          <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
              Active Flow Connections ({state.edges.length})
            </div>
            <div className="space-y-1.5">
              {state.edges.map((edge) => {
                const srcAb = state.artboards.find((a) => a.id === edge.sourceArtboardId);
                const dstAb = state.artboards.find((a) => a.id === edge.targetArtboardId);
                const srcNode = srcAb?.nodes.find((n) => n.id === edge.sourceNodeId);
                const isSelected = selectedEdgeId === edge.id;
                return (
                  <div
                    key={edge.id}
                    className={`rounded-[8px] border p-2 flex items-center justify-between gap-2 text-[11.5px] transition-colors ${
                      isSelected
                        ? 'border-[#2563eb] bg-[#2563eb]/5'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingNewWire(false);
                        if (onSelectEdge) {
                          onSelectEdge(edge.id, edge.sourceArtboardId, edge.sourceNodeId);
                        } else {
                          onSelectArtboard(edge.sourceArtboardId);
                        }
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="font-semibold truncate">
                        {srcNode?.label || 'Element'} → {dstAb?.name || 'Screen'}
                      </div>
                      <div className="font-mono text-[10px] opacity-65">
                        {edge.trigger} · {edge.actionType || 'navigate'} · {edge.transition}
                        {edge.setVariable ? ` · ${edge.setVariable.name}` : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEdge(edge.id)}
                      aria-label="Remove prototype link"
                      className="p-1 opacity-60 hover:opacity-100 hover:text-[#dc2626] cursor-pointer"
                    >
                      <IconTrash size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // =========================================================================
  // DESIGN MODE PANEL
  // =========================================================================
  const nodeContrast = node ? resolveNodeEffectiveContrast(node, state.tokens) : null;
  const activeSlices = node?.exportSlices || ['1x-svg'];
  const isLandscape = artboard.width > artboard.height;
  const alignTargetIds =
    selectedNodeIds.length >= 2
      ? selectedNodeIds
      : node
      ? [node.id]
      : [];
  const allExportableCount = state.artboards.reduce(
    (acc, ab) => acc + ab.nodes.filter((n) => !n.hidden).length,
    0
  );

  const cornerRadii: FrameCornerRadii = node?.cornerRadii || {
    tl: node?.radius ?? state.tokens.radiusScale,
    tr: node?.radius ?? state.tokens.radiusScale,
    br: node?.radius ?? state.tokens.radiusScale,
    bl: node?.radius ?? state.tokens.radiusScale,
  };

  const customShadow: FrameCustomShadow = node?.customShadow || {
    x: 0,
    y: 4,
    blur: 14,
    spread: 0,
  };

  return (
    <aside
      data-testid="frame-design-inspector"
      aria-label="Design Properties Inspector"
      className="w-full lg:w-[336px] shrink-0 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold truncate">
          {canvasBackgroundSelected
            ? 'Canvas · Batch Export'
            : selectedNodeIds.length > 1
            ? `${selectedNodeIds.length} Layers Selected`
            : node
            ? `Element · ${node.type}`
            : 'Artboard Properties'}
        </span>
        {node && !canvasBackgroundSelected && (
          <button
            type="button"
            onClick={() => onDeleteNode(artboard.id, node.id)}
            aria-label="Delete selected element"
            className="text-[#dc2626] hover:opacity-75 p-1 cursor-pointer shrink-0"
          >
            <IconTrash size={14} />
          </button>
        )}
      </div>

      {/* Top Align & Distribute Bar */}
      {!canvasBackgroundSelected && (
        <div
          data-testid="frame-align-bar"
          className="px-3 py-2 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5]/60 dark:bg-[#111113]/60 space-y-1.5"
        >
          <div className="grid grid-cols-6 gap-1">
            {(
              [
                { id: 'left', label: '⇤', title: 'Align Left' },
                { id: 'center', label: '↔', title: 'Align Center' },
                { id: 'right', label: '⇥', title: 'Align Right' },
                { id: 'top', label: '⤒', title: 'Align Top' },
                { id: 'middle', label: '↕', title: 'Align Middle' },
                { id: 'bottom', label: '⤓', title: 'Align Bottom' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                title={btn.title}
                aria-label={btn.title}
                disabled={alignTargetIds.length === 0 || !onAlignNodes}
                onClick={() => onAlignNodes?.(artboard.id, alignTargetIds, btn.id)}
                className="h-6 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] disabled:opacity-35 font-mono text-[11px] cursor-pointer"
              >
                {btn.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'horizontal', label: 'Dist H' },
                { id: 'vertical', label: 'Dist V' },
                { id: 'tidy', label: 'Tidy Up' },
              ] as const
            ).map((dist) => (
              <button
                key={dist.id}
                type="button"
                disabled={selectedNodeIds.length < 2 || !onDistributeNodes}
                onClick={() => onDistributeNodes?.(artboard.id, selectedNodeIds, dist.id)}
                className="h-6 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] disabled:opacity-35 font-mono text-[10px] cursor-pointer whitespace-nowrap"
              >
                {dist.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12px]">
        {canvasBackgroundSelected ? (
          <>
            <div
              data-testid="frame-batch-export-panel"
              className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-3"
            >
              <div>
                <div className="font-mono text-[10px] uppercase opacity-65">
                  Canvas Batch Export
                </div>
                <div className="font-semibold text-[13px] mt-0.5">
                  All Exportable Layers &amp; Screens
                </div>
                <p className="text-[11.5px] opacity-70 mt-1 leading-snug">
                  Export every visible layer ({allExportableCount}) and artboard ({state.artboards.length}) across this file at selected scales.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SLICE_OPTIONS.map((sliceOpt) => {
                  const checked = batchSlices.includes(sliceOpt.id);
                  return (
                    <button
                      key={sliceOpt.id}
                      type="button"
                      data-testid={`frame-batch-slice-${sliceOpt.id}`}
                      onClick={() =>
                        setBatchSlices((prev) =>
                          prev.includes(sliceOpt.id)
                            ? prev.filter((s) => s !== sliceOpt.id)
                            : [...prev, sliceOpt.id]
                        )
                      }
                      className={`h-7 rounded-[6px] border font-mono text-[10px] cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent font-semibold'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416]'
                      }`}
                    >
                      {sliceOpt.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                data-testid="frame-batch-export-btn"
                disabled={batchSlices.length === 0}
                onClick={() => {
                  state.artboards.forEach((ab) => {
                    batchSlices.forEach((s) => exportArtboardAssetSlice(ab, state.tokens, s));
                    ab.nodes
                      .filter((n) => !n.hidden && (n.exportSlices?.length || n.isMaster || n.type === 'icon' || n.type === 'button'))
                      .slice(0, 6)
                      .forEach((n) => {
                        batchSlices.forEach((s) => exportNodeAssetSlice(n, state.tokens, s));
                      });
                  });
                }}
                className="w-full h-8 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <IconDownload size={13} />
                <span>Batch Export All Exportable Layers</span>
              </button>
            </div>
          </>
        ) : node ? (
          <>
            {/* Component Master / Instance Actions + Multi-Edit */}
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase opacity-70">
                  {node.isMaster
                    ? '◆ Master Component'
                    : node.masterId
                    ? `◇ Linked Instance${
                        (node.instanceOverrides?.length || 0) > 0
                          ? ` (${node.instanceOverrides!.length} override)`
                          : ''
                      }`
                    : 'Local Element'}
                </span>
                {nodeContrast && (
                  <span
                    data-testid="frame-node-contrast-badge"
                    className={`font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap ${
                      nodeContrast.isDisabled
                        ? 'opacity-70'
                        : nodeContrast.grade === 'Fail'
                        ? 'text-[#dc2626]'
                        : 'text-[#16a34a]'
                    }`}
                  >
                    {nodeContrast.isDisabled
                      ? `${nodeContrast.ratio}:1 Disabled`
                      : `${nodeContrast.ratio}:1 ${nodeContrast.grade}`}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {!node.masterId ? (
                  <button
                    type="button"
                    data-testid="frame-create-master-btn"
                    onClick={() => onPromoteMaster(artboard.id, node.id)}
                    className="h-7 px-2.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Create Master ◆
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="frame-sync-master-btn"
                      onClick={() => onPropagateMaster(node.masterId!, node)}
                      className="h-7 px-2.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {node.isMaster ? 'Sync to Instances' : 'Push to Instances'}
                    </button>
                    {!node.isMaster && onResetInstanceOverrides && (
                      <button
                        type="button"
                        data-testid="frame-reset-overrides-btn"
                        onClick={() => onResetInstanceOverrides(artboard.id, node.id)}
                        className="h-7 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        Reset Overrides
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDetachInstance(artboard.id, node.id)}
                      className="h-7 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      Detach
                    </button>
                  </>
                )}
                <button
                  type="button"
                  data-testid="frame-select-matching-btn"
                  onClick={() => onSelectMatchingNodes(node)}
                  className="h-7 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] cursor-pointer whitespace-nowrap"
                >
                  Select Matching
                </button>
                {nodeContrast && !nodeContrast.isDisabled && nodeContrast.grade === 'Fail' && (
                  <button
                    type="button"
                    onClick={() => {
                      const fixed = autoFixNodeContrast(node, state.tokens);
                      onUpdateNode(artboard.id, node.id, {
                        textColor: fixed.textColor,
                        height: fixed.height,
                      });
                    }}
                    className="h-7 px-2 rounded-[8px] bg-[#dc2626] text-[#ffffff] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Fix Contrast
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">Label / Headline</span>
                <input
                  type="text"
                  data-testid="frame-node-label-input"
                  value={node.label}
                  onChange={(e) => onUpdateNode(artboard.id, node.id, { label: e.target.value })}
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[13px] font-medium"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">
                  {node.type === 'icon' ? 'Icon Glyph (star / check / bolt / heart)' : 'Sublabel / Copy'}
                </span>
                <textarea
                  rows={2}
                  value={node.sublabel || ''}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, { sublabel: e.target.value })
                  }
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[12px]"
                />
              </label>
            </div>

            {/* Interactive 5-State Variant Matrix */}
            <div data-testid="frame-state-matrix" className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase opacity-65">
                Interactive State Matrix
              </span>
              <div className="grid grid-cols-5 gap-1">
                {STATE_MATRIX_ITEMS.map((st) => {
                  const active = (node.stateVariant || 'default') === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`frame-state-cell-${st.id}`}
                      onClick={() =>
                        onUpdateNode(artboard.id, node.id, { stateVariant: st.id })
                      }
                      className={`rounded-[8px] border p-1.5 text-center transition cursor-pointer ${
                        active
                          ? 'border-[#2563eb] bg-[#2563eb]/10'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000]/40'
                      }`}
                    >
                      <div
                        className={`h-4 rounded-[4px] mb-1 border border-[#000000]/15 dark:border-[#ffffff]/20 flex items-center justify-center text-[8px] font-mono ${
                          st.id === 'disabled'
                            ? 'opacity-40 bg-[#e5e5e5] dark:bg-[#27272a]'
                            : st.id === 'hover'
                            ? 'bg-[#2563eb]/20'
                            : st.id === 'pressed'
                            ? 'bg-[#000000] text-[#ffffff] scale-95'
                            : st.id === 'loading'
                            ? 'bg-[#f4ecd6] text-[#000000]'
                            : 'bg-[#ffffff] dark:bg-[#1b1b1f]'
                        }`}
                      >
                        {st.id === 'loading' ? '•••' : 'Aa'}
                      </div>
                      <div className="text-[9.5px] font-medium leading-tight truncate">
                        {st.label}
                      </div>
                      <div className="text-[8.5px] font-mono opacity-55 leading-tight">
                        {st.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Variants & Interactive States */}
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">Surface Variant</span>
                <select
                  data-testid="frame-node-variant-select"
                  value={node.variant || 'surface'}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, {
                      variant: e.target.value as FrameNode['variant'],
                      fill: e.target.value === 'pastel' ? node.fill || '#d8e6f8' : undefined,
                    })
                  }
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[11.5px]"
                >
                  <option value="primary">Primary Ink</option>
                  <option value="secondary">Secondary</option>
                  <option value="surface">Surface Card</option>
                  <option value="pastel">Pastel Swatch</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">State Variant</span>
                <select
                  data-testid="frame-node-state-select"
                  value={node.stateVariant || 'default'}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, {
                      stateVariant: e.target.value as FrameNodeStateVariant,
                    })
                  }
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[11.5px]"
                >
                  <option value="default">Default</option>
                  <option value="hover">Hover</option>
                  <option value="pressed">Pressed</option>
                  <option value="disabled">Disabled</option>
                  <option value="loading">Loading</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">Size Scale</span>
                <select
                  value={node.sizeVariant || 'md'}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, {
                      sizeVariant: e.target.value as FrameNodeSizeVariant,
                    })
                  }
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[11.5px]"
                >
                  <option value="sm">Small (sm)</option>
                  <option value="md">Medium (md)</option>
                  <option value="lg">Large (lg)</option>
                </select>
              </label>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase opacity-65">Shadow</span>
                  <button
                    type="button"
                    onClick={() => setShowCustomShadow((v) => !v)}
                    className="font-mono text-[9.5px] underline opacity-75 cursor-pointer"
                  >
                    {showCustomShadow ? 'Preset' : 'Custom'}
                  </button>
                </div>
                <select
                  value={node.shadow || 'none'}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, {
                      shadow: e.target.value as FrameNodeShadow,
                      customShadow: undefined,
                    })
                  }
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[11.5px]"
                >
                  <option value="none">Flat</option>
                  <option value="sm">Subtle SM</option>
                  <option value="md">Elevated MD</option>
                  <option value="lg">Floating LG</option>
                </select>
              </div>
            </div>

            {showCustomShadow && (
              <div className="grid grid-cols-4 gap-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2">
                {(['x', 'y', 'blur', 'spread'] as const).map((k) => (
                  <ScrubNumberInput
                    key={k}
                    label={k.toUpperCase()}
                    value={customShadow[k]}
                    min={-24}
                    max={64}
                    onChange={(v) =>
                      onUpdateNode(artboard.id, node.id, {
                        customShadow: { ...customShadow, [k]: v },
                      })
                    }
                  />
                ))}
              </div>
            )}

            {/* Fill, Stroke & Opacity */}
            <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase opacity-65">Opacity</span>
                <span className="font-mono text-[10.5px] tabular-nums">
                  {Math.round((node.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Layer opacity"
                min={10}
                max={100}
                value={Math.round((node.opacity ?? 1) * 100)}
                onChange={(e) =>
                  onUpdateNode(artboard.id, node.id, {
                    opacity: Math.max(0.1, Math.min(1, Number(e.target.value) / 100)),
                  })
                }
                className="w-full accent-[#000000] dark:accent-[#ffffff] cursor-pointer"
              />
              <div className="grid grid-cols-3 gap-2 items-end">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase opacity-65">Fill</span>
                  <input
                    type="color"
                    aria-label="Node fill color"
                    data-testid="frame-node-fill-input"
                    value={node.fill || '#ffffff'}
                    onChange={(e) =>
                      onUpdateNode(artboard.id, node.id, {
                        variant: node.variant === 'primary' ? 'primary' : 'pastel',
                        fill: e.target.value,
                      })
                    }
                    className="w-full h-7 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase opacity-65">Stroke</span>
                  <input
                    type="color"
                    aria-label="Node stroke color"
                    value={node.strokeColor || '#e6e6e6'}
                    onChange={(e) =>
                      onUpdateNode(artboard.id, node.id, {
                        strokeColor: e.target.value,
                        strokeWidth: node.strokeWidth ?? 1,
                      })
                    }
                    className="w-full h-7 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent cursor-pointer"
                  />
                </label>
                <ScrubNumberInput
                  label="Stroke W"
                  value={node.strokeWidth ?? 1}
                  min={0}
                  max={8}
                  onChange={(v) => onUpdateNode(artboard.id, node.id, { strokeWidth: v })}
                />
              </div>
            </div>

            {node.variant === 'pastel' && (
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] uppercase opacity-65">Pastel Swatches</span>
                <div className="flex items-center gap-2">
                  {PASTEL_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set swatch ${hex}`}
                      onClick={() => onUpdateNode(artboard.id, node.id, { fill: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        node.fill === hex
                          ? 'border-[#000000] ring-2 ring-[#000000]/30'
                          : 'border-[#000000]/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Typography Controls */}
            <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase opacity-65">Typography</span>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Font family"
                  value={node.fontFamily || 'Inter'}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, { fontFamily: e.target.value })
                  }
                  className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 text-[11.5px]"
                >
                  {FONT_FAMILIES.map((ff) => (
                    <option key={ff} value={ff}>
                      {ff}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-4 gap-0.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-0.5 bg-[#f7f7f5] dark:bg-[#1b1b1f]">
                  {FONT_WEIGHT_OPTIONS.map((fw) => (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() =>
                        onUpdateNode(artboard.id, node.id, { fontWeight: fw.id })
                      }
                      className={`rounded-[6px] font-mono text-[10px] cursor-pointer ${
                        (node.fontWeight || 'semibold') === fw.id
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                          : 'opacity-70'
                      }`}
                    >
                      {fw.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <ScrubNumberInput
                  label="Size"
                  value={node.fontSize ?? 13}
                  min={10}
                  max={48}
                  onChange={(v) => onUpdateNode(artboard.id, node.id, { fontSize: v })}
                />
                <ScrubNumberInput
                  label="Line H (%)"
                  value={Math.round((node.lineHeight ?? 1.4) * 100)}
                  min={100}
                  max={220}
                  onChange={(v) =>
                    onUpdateNode(artboard.id, node.id, { lineHeight: Number((v / 100).toFixed(2)) })
                  }
                />
                <ScrubNumberInput
                  label="Track"
                  value={node.letterSpacing ?? 0}
                  min={-2}
                  max={8}
                  onChange={(v) => onUpdateNode(artboard.id, node.id, { letterSpacing: v })}
                />
              </div>
            </div>

            {/* Responsive Pinning, Scroll Position & Corner Radii */}
            <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase opacity-65">H-Constraint</span>
                  <select
                    value={node.constraints?.horizontal || 'scale'}
                    onChange={(e) =>
                      onUpdateNode(artboard.id, node.id, {
                        constraints: {
                          horizontal: e.target.value as FrameNodeConstraints['horizontal'],
                          vertical: node.constraints?.vertical || 'top',
                        },
                      })
                    }
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[11.5px]"
                  >
                    <option value="scale">Stretch / Scale</option>
                    <option value="left">Pin Left</option>
                    <option value="center">Pin Center</option>
                    <option value="right">Pin Right</option>
                  </select>
                </label>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase opacity-65">Radius (px)</span>
                    <button
                      type="button"
                      data-testid="frame-individual-radii-toggle"
                      onClick={() => setShowIndividualRadii((v) => !v)}
                      className="font-mono text-[9.5px] underline opacity-75 cursor-pointer"
                    >
                      {showIndividualRadii ? 'Uniform' : 'Corners'}
                    </button>
                  </div>
                  <input
                    type="number"
                    data-testid="frame-node-radius-input"
                    min={0}
                    max={64}
                    value={node.radius ?? state.tokens.radiusScale}
                    onChange={(e) => {
                      const nextR = Math.max(0, Number(e.target.value) || 0);
                      onUpdateNode(artboard.id, node.id, {
                        radius: nextR,
                        cornerRadii: undefined,
                      });
                    }}
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1 text-[12px] font-mono tabular-nums"
                  />
                </div>
              </div>

              {(showIndividualRadii || Boolean(node.cornerRadii)) && (
                <div
                  data-testid="frame-corner-radii-grid"
                  className="grid grid-cols-4 gap-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2"
                >
                  {(['tl', 'tr', 'br', 'bl'] as const).map((corner) => (
                    <ScrubNumberInput
                      key={corner}
                      label={corner.toUpperCase()}
                      testId={`frame-radius-${corner}`}
                      value={cornerRadii[corner]}
                      min={0}
                      max={64}
                      onChange={(v) =>
                        onUpdateNode(artboard.id, node.id, {
                          cornerRadii: { ...cornerRadii, [corner]: v },
                        })
                      }
                    />
                  ))}
                </div>
              )}

              {/* Fix Position While Scrolling */}
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">
                  Scroll Behavior (Play Mode)
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'none', label: 'Scrolls' },
                      { id: 'top', label: 'Fix Top' },
                      { id: 'bottom', label: 'Fix Bottom' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`frame-sticky-${opt.id}`}
                      onClick={() => onUpdateNode(artboard.id, node.id, { sticky: opt.id })}
                      className={`h-7 rounded-[6px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        (node.sticky || 'none') === opt.id
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Geometry with Scrubbable Labels */}
            <div className="grid grid-cols-2 gap-2">
              <ScrubNumberInput
                label="X"
                value={node.x}
                min={0}
                onChange={(v) => onUpdateNode(artboard.id, node.id, { x: v })}
              />
              <ScrubNumberInput
                label="Y"
                value={node.y}
                min={0}
                onChange={(v) => onUpdateNode(artboard.id, node.id, { y: v })}
              />
              <ScrubNumberInput
                label="Width"
                value={node.width}
                min={32}
                onChange={(v) => onUpdateNode(artboard.id, node.id, { width: v })}
              />
              <ScrubNumberInput
                label="Height"
                value={node.height}
                min={28}
                onChange={(v) => onUpdateNode(artboard.id, node.id, { height: v })}
              />
            </div>

            {/* Multi-Scale Asset Slicing (Node Selection) */}
            <div
              data-testid="frame-asset-slicing"
              className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase opacity-65">
                  Asset Slicing Export
                </span>
                <span className="font-mono text-[10px] opacity-55 tabular-nums">
                  {activeSlices.length} selected
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SLICE_OPTIONS.map((sliceOpt) => {
                  const checked = activeSlices.includes(sliceOpt.id);
                  return (
                    <button
                      key={sliceOpt.id}
                      type="button"
                      data-testid={`frame-slice-toggle-${sliceOpt.id}`}
                      onClick={() => {
                        const next = checked
                          ? activeSlices.filter((s) => s !== sliceOpt.id)
                          : [...activeSlices, sliceOpt.id];
                        onUpdateNode(artboard.id, node.id, { exportSlices: next });
                      }}
                      className={`h-7 rounded-[6px] border font-mono text-[10px] cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent font-semibold'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] opacity-75'
                      }`}
                    >
                      {sliceOpt.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                data-testid="frame-export-slices-btn"
                disabled={activeSlices.length === 0}
                onClick={() => {
                  activeSlices.forEach((s) => exportNodeAssetSlice(node, state.tokens, s));
                }}
                className="w-full h-7 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <IconDownload size={12} />
                <span>Export {activeSlices.length} Asset Slice{activeSlices.length === 1 ? '' : 's'}</span>
              </button>
            </div>

            {/* Code Connect Production JSX Mapping */}
            <label className="block space-y-1 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase opacity-65">
                Code Connect JSX Snippet
              </span>
              <input
                type="text"
                placeholder='<Button variant="primary">Continue</Button>'
                value={node.codeConnect || ''}
                onChange={(e) =>
                  onUpdateNode(artboard.id, node.id, { codeConnect: e.target.value })
                }
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 font-mono text-[11px]"
              />
            </label>
          </>
        ) : (
          <>
            {/* Artboard Inspector */}
            <label className="block space-y-1">
              <span className="font-mono text-[10px] uppercase opacity-65">Screen Name</span>
              <input
                type="text"
                value={artboard.name}
                onChange={(e) => onUpdateArtboard(artboard.id, { name: e.target.value })}
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[13px] font-medium"
              />
            </label>

            {/* Dimensions & Orientation */}
            <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase opacity-65">
                  Viewport &amp; Orientation
                </span>
                <button
                  type="button"
                  data-testid="frame-orientation-toggle"
                  onClick={() => onRotateArtboard?.(artboard.id)}
                  className="h-6 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] font-mono text-[10px] cursor-pointer whitespace-nowrap"
                >
                  {isLandscape ? 'Landscape ⇄ Portrait' : 'Portrait ⇄ Landscape'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ScrubNumberInput
                  label="Width (px)"
                  testId="frame-artboard-width-input"
                  value={artboard.width}
                  min={260}
                  max={1920}
                  onChange={(nextW) => {
                    if (onResizeArtboardWidth) {
                      onResizeArtboardWidth(artboard.id, nextW);
                    } else {
                      onUpdateArtboard(artboard.id, { width: nextW });
                    }
                  }}
                />
                <ScrubNumberInput
                  label="Height (px)"
                  testId="frame-artboard-height-input"
                  value={artboard.height}
                  min={260}
                  max={3600}
                  onChange={(nextH) =>
                    onUpdateArtboard(artboard.id, { height: nextH, minHeight: nextH })
                  }
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[10px] uppercase opacity-65">
                  Scrollable Artboard
                </span>
                <button
                  type="button"
                  data-testid="frame-artboard-scrollable-toggle"
                  onClick={() =>
                    onUpdateArtboard(artboard.id, { scrollable: !artboard.scrollable })
                  }
                  className={`h-6 px-2.5 rounded-[6px] border font-mono text-[10px] cursor-pointer ${
                    artboard.scrollable || artboard.height > 852
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                      : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                  }`}
                >
                  {artboard.scrollable || artboard.height > 852 ? 'Vertical Scroll On' : 'Fixed'}
                </button>
              </div>
            </div>

            {/* Persistent Artboard Asset Slicing Export */}
            <div
              data-testid="frame-asset-slicing"
              className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase opacity-65">
                  Asset Slicing Export
                </span>
                <span className="font-mono text-[10px] opacity-55 tabular-nums">
                  {artboardSlices.length} selected
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SLICE_OPTIONS.map((sliceOpt) => {
                  const checked = artboardSlices.includes(sliceOpt.id);
                  return (
                    <button
                      key={sliceOpt.id}
                      type="button"
                      data-testid={`frame-slice-toggle-${sliceOpt.id}`}
                      onClick={() =>
                        setArtboardSlices((prev) =>
                          prev.includes(sliceOpt.id)
                            ? prev.filter((s) => s !== sliceOpt.id)
                            : [...prev, sliceOpt.id]
                        )
                      }
                      className={`h-7 rounded-[6px] border font-mono text-[10px] cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent font-semibold'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] opacity-75'
                      }`}
                    >
                      {sliceOpt.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                data-testid="frame-export-slices-btn"
                disabled={artboardSlices.length === 0}
                onClick={() => {
                  artboardSlices.forEach((s) => exportArtboardAssetSlice(artboard, state.tokens, s));
                }}
                className="w-full h-7 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <IconDownload size={12} />
                <span>
                  Export {artboardSlices.length} Artboard Slice{artboardSlices.length === 1 ? '' : 's'}
                </span>
              </button>
            </div>

            {/* 2D Flexbox & CSS Grid Auto-Layout Engine */}
            <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase opacity-65">
                2D Layout Engine (Flexbox &amp; CSS Grid)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'free', label: 'Freeform', tid: 'frame-layout-free' },
                    { id: 'auto-vertical', label: 'Flex Column', tid: 'frame-auto-layout-btn' },
                    { id: 'auto-horizontal', label: 'Flex Row', tid: 'frame-layout-row-btn' },
                    { id: 'css-grid', label: 'CSS Grid', tid: 'frame-layout-grid-btn' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    data-testid={mode.tid}
                    onClick={() =>
                      onApplyLayoutMode(artboard.id, mode.id, artboard.gridColumns || 2)
                    }
                    className={`h-8 rounded-[8px] border text-[11.5px] font-medium cursor-pointer ${
                      artboard.layoutMode === mode.id
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {artboard.layoutMode === 'css-grid' && (
                <div className="grid grid-cols-3 gap-1 pt-1">
                  {([2, 3, 4] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      data-testid={`frame-grid-cols-${cols}`}
                      onClick={() => onApplyLayoutMode(artboard.id, 'css-grid', cols)}
                      className={`h-7 rounded-[6px] border font-mono text-[11px] cursor-pointer ${
                        (artboard.gridColumns || 2) === cols
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                      }`}
                    >
                      {cols} Cols
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <ScrubNumberInput
                  label="Gap (px)"
                  value={artboard.gap}
                  min={0}
                  max={48}
                  onChange={(nextGap) => onUpdateArtboard(artboard.id, { gap: nextGap })}
                />
                <ScrubNumberInput
                  label="Padding (px)"
                  value={artboard.padding}
                  min={0}
                  max={64}
                  onChange={(nextPad) => onUpdateArtboard(artboard.id, { padding: nextPad })}
                />
              </div>
            </div>

            {/* Responsive Reflow */}
            <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase opacity-65">
                Responsive Reflow (Create Breakpoint Copy)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`frame-reflow-${preset}`}
                    onClick={() => onReflowArtboard(artboard.id, preset)}
                    className="h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium capitalize cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* AI UX Copy & Localization Stress-Test */}
            <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase opacity-65">
                AI UX Copy &amp; Localization Test
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={aiCopyLoading}
                  onClick={() => onRunAiCopyPolish(artboard.id, 'realistic')}
                  className="h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium disabled:opacity-50 cursor-pointer"
                >
                  {aiCopyLoading ? 'Polishing…' : 'Realistic Copy'}
                </button>
                <button
                  type="button"
                  disabled={aiCopyLoading}
                  onClick={() => onRunAiCopyPolish(artboard.id, 'stress-de')}
                  className="h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium disabled:opacity-50 cursor-pointer"
                >
                  DE Length Test
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <button
                type="button"
                disabled={artboard.isStartScreen}
                onClick={() => onSetStartScreen(artboard.id)}
                className="w-full h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-medium disabled:opacity-45 hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer"
              >
                {artboard.isStartScreen ? 'Active Flow Start Screen' : 'Set as Flow Start Screen'}
              </button>

              {state.artboards.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteArtboard(artboard.id)}
                  className="w-full h-8 rounded-[8px] border border-[#dc2626]/35 text-[#dc2626] text-[12px] font-medium hover:bg-[#dc2626]/5 cursor-pointer"
                >
                  Delete Artboard
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
