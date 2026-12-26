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
import { FRAME_BINDABLE_TOKENS } from '../../utils/frameStudioPro';
import {
  VECTOR_BOOLEAN_PRESETS,
  emitRecursiveArtboardReactTailwind,
} from '../../utils/frameDepthPro';
import {
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  LayoutGrid,
} from 'lucide-react';
import { IconCheck, IconCopy, IconDownload, IconTrash } from '../icons/VelumIcons';
import { Select } from '../ui';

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
  onWrapInContainer?: (artboardId: string, nodeIds: string[]) => void;
  onUnwrapContainer?: (artboardId: string, containerId: string) => void;
  onRegenNode?: (artboardId: string, node: FrameNode) => void;
  regenNodeLoading?: boolean;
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
        className="block text-[11.5px] font-medium text-[var(--velum-ink-secondary)] cursor-ew-resize select-none truncate"
      >
        {label}
      </span>
      <input
        type="number"
        aria-label={label}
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
        className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2 py-1 text-[11.5px] font-mono tabular-nums shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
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
  onWrapInContainer,
  onUnwrapContainer,
  onRegenNode,
  regenNodeLoading = false,
}: FrameInspectorPanelProps) {
  const [codeLang, setCodeLang] = useState<CodeLangTarget>('tailwind');
  const [codeScope, setCodeScope] = useState<'node' | 'artboard'>('node');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedClasses, setCopiedClasses] = useState(false);
  const [showDiffPanel, setShowDiffPanel] = useState(false);
  const [creatingNewWire, setCreatingNewWire] = useState(false);
  const [showIndividualRadii, setShowIndividualRadii] = useState(false);
  const [showCustomShadow, setShowCustomShadow] = useState(false);
  const [useTokenCodegen, setUseTokenCodegen] = useState(true);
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
      <aside className="w-full lg:w-[316px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 text-[12.5px] text-[var(--velum-ink-muted)]">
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
          ? emitRecursiveArtboardReactTailwind(artboard, state.tokens, { useCssTokens: useTokenCodegen })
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
        className="w-full lg:w-[332px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
            Dev Mode · Handoff
          </span>
          <Select
            ariaLabel="Artboard Dev Readiness Status"
            testId="frame-dev-status-select"
            compact
            className="w-[138px]"
            value={artboard.devStatus || 'draft'}
            onChange={(val) => {
              const nextStatus = val as FrameArtboardDevStatus;
              if (nextStatus === 'ready-for-dev' && !artboard.baselineSnapshot) {
                onCaptureBaseline(artboard.id);
              } else {
                onUpdateArtboard(artboard.id, { devStatus: nextStatus });
              }
            }}
            options={[
              { value: 'draft', label: 'Draft' },
              { value: 'in-review', label: 'In Review' },
              { value: 'ready-for-dev', label: 'Ready for Dev' },
            ]}
          />
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-3.5 space-y-3.5 text-[12px]">
          {/* Dev Baseline Snapshot & Diff Control */}
          <div className="rounded-[8px] p-3 space-y-2 bg-[var(--velum-surface-muted)]/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Baseline Diff ({baselineDiff?.capturedAt || 'No snapshot'})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="frame-capture-baseline-btn"
                  onClick={() => onCaptureBaseline(artboard.id)}
                  className="calque-btn-secondary !h-6 !px-2 !text-[11px]"
                >
                  Snapshot
                </button>
                {baselineDiff?.hasBaseline && (
                  <button
                    type="button"
                    data-testid="frame-toggle-diff-btn"
                    onClick={() => setShowDiffPanel((v) => !v)}
                    className="calque-btn-primary !h-6 !px-2 !text-[11px] tabular-nums"
                  >
                    Diff ({baselineDiff.totalChanges})
                  </button>
                )}
              </div>
            </div>

            {showDiffPanel && baselineDiff?.hasBaseline && (
              <div
                data-testid="frame-baseline-diff-list"
                className="pt-2 border-t border-[var(--velum-border)] space-y-1.5 text-[11px]"
              >
                {baselineDiff.totalChanges === 0 ? (
                  <div className="text-[var(--velum-ink-muted)]">Matches baseline snapshot exactly.</div>
                ) : (
                  <>
                    {baselineDiff.added.map((a) => (
                      <div key={a.id} className="text-[var(--velum-pine)]">
                        + Added {a.type}: {a.label}
                      </div>
                    ))}
                    {baselineDiff.removed.map((r) => (
                      <div key={r.id} className="text-[var(--velum-danger)]">
                        − Removed {r.type}: {r.label}
                      </div>
                    ))}
                    {baselineDiff.modified.map((m) => (
                      <div key={m.nodeId} className="space-y-0.5">
                        <div className="font-semibold text-[var(--velum-brass)]">Δ {m.label}</div>
                        {m.changes.map((c, idx) => (
                          <div key={idx} className="text-[11px] opacity-80 pl-2 tabular-nums">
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
            <div className="rounded-[8px] bg-[var(--velum-surface-muted)]/45 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold truncate">{inspectTarget.label}</span>
                {targetContrast && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                      targetContrast.isDisabled
                        ? 'text-[var(--velum-ink-muted)]'
                        : targetContrast.grade === 'Fail'
                        ? 'text-[var(--velum-danger)]'
                        : 'text-[var(--velum-pine)]'
                    }`}
                  >
                    {targetContrast.isDisabled
                      ? `WCAG ${targetContrast.ratio}:1 (Disabled Exempt)`
                      : `WCAG ${targetContrast.ratio}:1 (${targetContrast.grade})`}
                  </span>
                )}
              </div>

              {/* Nested CSS Box Model */}
              <div className="rounded-[6px] border border-dashed border-[var(--velum-border-strong)] p-2 text-center text-[11px] tabular-nums bg-[var(--velum-surface-muted)]/60">
                <div className="text-[var(--velum-ink-muted)] mb-1">
                  Edge Offset: T {guides.top} · R {guides.right} · B {guides.bottom} · L {guides.left}
                </div>
                <div className="rounded-[6px] p-2 bg-[var(--velum-surface)]">
                  <div className="text-[var(--velum-ink-muted)] mb-1">
                    Padding {inspectTarget.padding ?? state.tokens.spacingUnit}px · Radius{' '}
                    {inspectTarget.radius ?? state.tokens.radiusScale}px
                  </div>
                  <div className="rounded-[6px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] py-1 font-semibold">
                    {inspectTarget.width} × {inspectTarget.height}px
                  </div>
                </div>
              </div>

              {/* Code Connect Snippet */}
              {inspectTarget.codeConnect && (
                <div className="rounded-[6px] bg-[var(--velum-surface-muted)] p-2 space-y-1">
                  <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                    Code Connect (Repo)
                  </div>
                  <code className="block font-mono text-[11px] break-all">
                    {inspectTarget.codeConnect}
                  </code>
                </div>
              )}
            </div>
          )}

          {/* Scope & 5-Target Code Switcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="calque-segment-track">
                <button
                  type="button"
                  data-active={codeScope === 'node' ? 'true' : 'false'}
                  onClick={() => setCodeScope('node')}
                  className="calque-segment-btn !px-2 !text-[11px]"
                >
                  Element
                </button>
                <button
                  type="button"
                  data-active={codeScope === 'artboard' ? 'true' : 'false'}
                  onClick={() => setCodeScope('artboard')}
                  className="calque-segment-btn !px-2 !text-[11px]"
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
                  className="calque-btn-secondary !h-7 !px-2 !text-[11px]"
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
                  className="calque-btn-secondary !h-7 !px-2 !text-[11px]"
                >
                  SVG
                </button>
              </div>
            </div>

            <div className="calque-segment-track w-full grid grid-cols-5">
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
                  data-active={codeLang === lang.id ? 'true' : 'false'}
                  onClick={() => setCodeLang(lang.id)}
                  className="calque-segment-btn !px-1 !text-[11px]"
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Emitted Code Output */}
          <div className="rounded-[8px] border border-[var(--velum-border)] overflow-hidden">
            <div className="px-3 py-2 bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
              <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate">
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
              <div className="flex items-center gap-1.5 shrink-0">
                {codeScope === 'artboard' && codeLang === 'tailwind' && (
                  <button
                    type="button"
                    data-testid="frame-inspect-token-codegen-toggle"
                    onClick={() => setUseTokenCodegen((v) => !v)}
                    className={`calque-btn-secondary !h-6 !px-2 !text-[10.5px] ${
                      useTokenCodegen ? '!border-[var(--velum-accent-brand)] !text-[var(--velum-accent-brand)]' : ''
                    }`}
                    title="Toggle semantic CSS token variables vs raw hex classes"
                  >
                    {useTokenCodegen ? '◆ Tokens' : 'Raw Hex'}
                  </button>
                )}
                {codeScope === 'node' && codeLang === 'tailwind' && inspectTarget && (
                  <button
                    type="button"
                    data-testid="frame-copy-classes-btn"
                    onClick={handleCopyTailwindClasses}
                    className="calque-btn-secondary !h-6 !px-1.5 !text-[11px]"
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
              tabIndex={0}
              aria-label="Generated component code snippet"
              className="p-3 text-[11px] tabular-nums leading-relaxed overflow-x-auto bg-[var(--velum-surface)] max-h-[240px] focus:outline-none focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
            >
              {codeSnippet}
            </pre>
          </div>

          {/* Structured Dev Mode Spec Annotations */}
          {inspectTarget && (
            <div className="rounded-[8px] bg-[var(--velum-surface-muted)]/45 p-3 space-y-2">
              <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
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
                className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1.5 font-mono text-[11px] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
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
                className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1.5 text-[11.5px] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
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
        className="w-full lg:w-[332px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between">
          <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
            Prototype · Stateful Flows
          </span>
          <span className="text-[11.5px] text-[var(--velum-ink-muted)] tabular-nums whitespace-nowrap">
            {state.edges.length} links
          </span>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-3.5 space-y-3.5 text-[12px]">
          {node ? (
            <div className="rounded-[8px] p-3.5 space-y-3 bg-[var(--velum-surface-muted)]/65">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Selected Trigger</div>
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
                    className="calque-btn-secondary !h-6 !px-2 !text-[11px]"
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
                        className={`px-2 py-0.5 rounded-[6px] text-[11px] tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-semibold'
                            : 'bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        Wire {idx + 1} · {ne.trigger}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Action</span>
                  <Select
                    ariaLabel="Prototype action"
                    compact
                    value={activeAction}
                    onChange={(val) => {
                      const nextAct = val as PrototypeActionType;
                      setEdgeActionType(nextAct);
                      if (existingEdge) saveEdgePatch({ actionType: nextAct });
                    }}
                    options={[
                      { value: 'navigate', label: 'Navigate' },
                      { value: 'open-overlay', label: 'Open Overlay' },
                      { value: 'back', label: 'Go Back' },
                    ]}
                  />
                </div>

                <div className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Trigger</span>
                  <Select
                    ariaLabel="Prototype trigger"
                    compact
                    value={activeTrigger}
                    onChange={(val) => {
                      const nextTr = val as PrototypeTrigger;
                      setEdgeTrigger(nextTr);
                      if (existingEdge) saveEdgePatch({ trigger: nextTr });
                    }}
                    options={[
                      { value: 'click', label: 'On Click' },
                      { value: 'hover', label: 'On Hover' },
                      { value: 'submit', label: 'On Submit' },
                      { value: 'delay', label: 'After Delay' },
                    ]}
                  />
                </div>
              </div>

              {activeAction !== 'back' && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Target Screen</span>
                    <Select
                      ariaLabel="Target screen"
                      compact
                      value={activeTarget}
                      onChange={(val) => {
                        setEdgeTargetId(val);
                        if (existingEdge) saveEdgePatch({ targetArtboardId: val });
                      }}
                      options={allArtboards.map((target) => ({
                        value: target.id,
                        label:
                          target.id === artboard.id
                            ? `${target.name} (This Screen)`
                            : target.name,
                      }))}
                    />
                  </div>

                  <div className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Transition</span>
                    <Select
                      ariaLabel="Prototype transition"
                      compact
                      value={activeTransition}
                      onChange={(val) => {
                        const nextTrans = val as PrototypeTransition;
                        setEdgeTransition(nextTrans);
                        if (existingEdge) saveEdgePatch({ transition: nextTrans });
                      }}
                      options={[
                        { value: 'instant', label: 'Instant' },
                        { value: 'fade', label: 'Fade' },
                        { value: 'slide-left', label: 'Slide Left' },
                        { value: 'slide-up', label: 'Slide Up' },
                        { value: 'modal-sheet', label: 'Modal Sheet' },
                        { value: 'smart-morph', label: 'Smart Morph' },
                      ]}
                    />
                  </div>
                </div>
              )}

              {/* Set Variable Mutation */}
              {variables.length > 0 && (
                <div className="pt-2 border-t border-[var(--velum-border)] space-y-1.5">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                    Update Variable on Trigger
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Select
                      ariaLabel="Variable to mutate"
                      compact
                      value={existingEdge?.setVariable?.name || ''}
                      onChange={(name) => {
                        saveEdgePatch({
                          setVariable: name ? { name, op: 'toggle' } : undefined,
                        });
                      }}
                      options={[
                        { value: '', label: 'None' },
                        ...variables.map((v) => ({ value: v.name, label: v.name })),
                      ]}
                    />
                    {existingEdge?.setVariable?.name && (
                      <Select
                        ariaLabel="Variable mutation op"
                        compact
                        value={existingEdge.setVariable.op}
                        onChange={(val) =>
                          saveEdgePatch({
                            setVariable: {
                              name: existingEdge.setVariable!.name,
                              op: val as 'set' | 'toggle' | 'increment',
                              value: val === 'set' ? true : 1,
                            },
                          })
                        }
                        options={[
                          { value: 'toggle', label: 'Toggle' },
                          { value: 'set', label: 'Set True' },
                          { value: 'increment', label: '+1 Increment' },
                        ]}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Conditional Branching */}
              {variables.length > 0 && otherArtboards.length > 1 && (
                <div className="pt-2 border-t border-[var(--velum-border)] space-y-1.5">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                    Conditional Branch (IF / ELSE)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Select
                      ariaLabel="Condition variable"
                      compact
                      value={existingEdge?.condition?.variableName || ''}
                      onChange={(vName) => {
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
                      options={[
                        { value: '', label: 'Always Navigate' },
                        ...variables.map((v) => ({
                          value: v.name,
                          label:
                            v.type === 'number'
                              ? `IF ${v.name} > 0`
                              : v.type === 'string'
                              ? `IF ${v.name} is set`
                              : `IF ${v.name}: Enabled`,
                        })),
                      ]}
                    />
                    {existingEdge?.condition?.variableName && (
                      <Select
                        ariaLabel="Fallback else screen"
                        compact
                        value={existingEdge.fallbackTargetArtboardId || ''}
                        onChange={(val) =>
                          saveEdgePatch({ fallbackTargetArtboardId: val })
                        }
                        options={otherArtboards.map((t) => ({
                          value: t.id,
                          label: `ELSE → ${t.name}`,
                        }))}
                      />
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {!existingEdge && activeTarget && (
                  <button
                    type="button"
                    onClick={() => saveEdgePatch({})}
                    className="calque-btn-primary flex-1 !h-8"
                  >
                    {creatingNewWire ? 'Save Additional Wire' : 'Wire Interaction'}
                  </button>
                )}
                {creatingNewWire && (
                  <button
                    type="button"
                    onClick={() => setCreatingNewWire(false)}
                    className="calque-btn-secondary !h-8"
                  >
                    Cancel
                  </button>
                )}
                {existingEdge && (
                  <button
                    type="button"
                    onClick={() => onDeleteEdge(existingEdge.id)}
                    className="h-8 px-3 rounded-[6px] bg-[var(--velum-danger)]/8 text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/15 text-[11.5px] font-medium cursor-pointer transition-colors"
                  >
                    Remove Link
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-[var(--velum-ink-muted)]">
              Select any button or component on an artboard—or drag/click its blue{' '}
              <strong className="text-[var(--velum-ink)]">+</strong> port—to wire a stateful screen transition.
            </p>
          )}

          {/* Prototype State Variables Manager */}
          <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Prototype State Variables ({variables.length})
            </div>
            <div className="space-y-1">
              {variables.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] bg-[var(--velum-surface-muted)]/60 tabular-nums text-[11px]"
                >
                  <span className="truncate">
                    {v.name} <span className="text-[var(--velum-ink-muted)]">= {String(v.initialValue)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeletePrototypeVariable(v.id)}
                    aria-label={`Remove variable ${v.name}`}
                    className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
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
                className="flex-1 min-w-0 h-7 rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2 font-mono text-[11px] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
              />
              <Select
                ariaLabel="New prototype variable type"
                compact
                className="w-[72px] shrink-0"
                value={newVarType}
                onChange={(val) =>
                  setNewVarType(val as 'boolean' | 'number' | 'string')
                }
                options={[
                  { value: 'boolean', label: 'bool' },
                  { value: 'number', label: 'num' },
                  { value: 'string', label: 'str' },
                ]}
              />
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
                className="calque-btn-primary !h-7 !px-2.5 !text-[11px]"
              >
                +
              </button>
            </div>
          </div>

          {/* Flow Connections Ledger */}
          <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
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
                    className={`rounded-[6px] p-2 flex items-center justify-between gap-2 text-[11.5px] transition-colors ${
                      isSelected
                        ? 'bg-[var(--velum-accent-soft)]'
                        : 'bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-surface-muted)]'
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
                        {(srcNode?.label || 'Element').replace(/\s*[→➜➔]+\s*$/, '')} → {dstAb?.name || 'Screen'}
                      </div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)]">
                        {edge.trigger} · {edge.actionType || 'navigate'} · {edge.transition}
                        {edge.setVariable ? ` · ${edge.setVariable.name}` : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEdge(edge.id)}
                      aria-label="Remove prototype link"
                      className="p-1 text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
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
      className="w-full lg:w-[332px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden"
    >
      <div className="px-3.5 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)] truncate">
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
            className="text-[var(--velum-danger)] hover:opacity-75 p-1 cursor-pointer shrink-0"
          >
            <IconTrash size={14} />
          </button>
        )}
      </div>

      {/* Top Align & Distribute Bar */}
      {!canvasBackgroundSelected && (
        <div
          data-testid="frame-align-bar"
          className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 space-y-1.5"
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
                className="h-6 rounded-[6px] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-hover)] disabled:opacity-35 text-[11px] cursor-pointer transition-colors"
              >
                {btn.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'horizontal', label: 'Distribute', title: 'Distribute Horizontally', Icon: AlignHorizontalDistributeCenter },
                { id: 'vertical', label: 'Space V', title: 'Distribute Vertically', Icon: AlignVerticalDistributeCenter },
                { id: 'tidy', label: 'Tidy', title: 'Tidy Up Spacing', Icon: LayoutGrid },
              ] as const
            ).map(({ id, label, title, Icon }) => (
              <button
                key={id}
                type="button"
                title={title}
                aria-label={title}
                disabled={selectedNodeIds.length < 2 || !onDistributeNodes}
                onClick={() => onDistributeNodes?.(artboard.id, selectedNodeIds, id)}
                className="h-7 px-1.5 rounded-[6px] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-hover)] disabled:opacity-35 inline-flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
              >
                <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-3.5 space-y-4 text-[12px]">
        {canvasBackgroundSelected ? (
          <>
            <div
              data-testid="frame-batch-export-panel"
              className="rounded-[8px] bg-[var(--velum-surface-muted)] p-3.5 space-y-3"
            >
              <div>
                <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Canvas Batch Export
                </div>
                <div className="font-semibold text-[13px] mt-0.5 text-[var(--velum-ink)]">
                  All Exportable Layers &amp; Screens
                </div>
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-1 leading-snug">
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
                      className={`h-7 rounded-[6px] text-[11px] tabular-nums cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-semibold'
                          : 'bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                className="w-full h-8 calque-btn-primary text-[11.5px] flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <IconDownload size={13} />
                <span>Batch Export All Exportable Layers</span>
              </button>
            </div>
          </>
        ) : node ? (
          <>
            {/* Component Master / Instance Actions + Multi-Edit */}
            <div className="rounded-[8px] bg-[var(--velum-surface-muted)] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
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
                    className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                      nodeContrast.isDisabled
                        ? 'text-[var(--velum-ink-muted)]'
                        : nodeContrast.grade === 'Fail'
                        ? 'text-[var(--velum-danger)]'
                        : 'text-[var(--velum-pine)]'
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
                    className="h-7 px-2.5 calque-btn-primary text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    Create Master ◆
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="frame-sync-master-btn"
                      onClick={() => onPropagateMaster(node.masterId!, node)}
                      className="h-7 px-2.5 calque-btn-primary text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      {node.isMaster ? 'Sync to Instances' : 'Push to Instances'}
                    </button>
                    {!node.isMaster && onResetInstanceOverrides && (
                      <button
                        type="button"
                        data-testid="frame-reset-overrides-btn"
                        onClick={() => onResetInstanceOverrides(artboard.id, node.id)}
                        className="h-7 px-2 calque-btn-secondary text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        Reset Overrides
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDetachInstance(artboard.id, node.id)}
                      className="h-7 px-2 calque-btn-secondary text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      Detach
                    </button>
                  </>
                )}
                <button
                  type="button"
                  data-testid="frame-select-matching-btn"
                  onClick={() => onSelectMatchingNodes(node)}
                  className="h-7 px-2 calque-btn-secondary text-[11px] cursor-pointer whitespace-nowrap"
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
                    className="h-7 px-2 rounded-[6px] bg-[var(--velum-danger)] text-[var(--velum-on-accent-brand)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Fix Contrast
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Label / Headline</span>
                <input
                  type="text"
                  aria-label="Element label or headline"
                  data-testid="frame-node-label-input"
                  value={node.label}
                  onChange={(e) => onUpdateNode(artboard.id, node.id, { label: e.target.value })}
                  className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--velum-ink)] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  {node.type === 'icon' ? 'Icon Glyph (star / check / bolt / heart)' : 'Sublabel / Copy'}
                </span>
                <textarea
                  rows={2}
                  aria-label={node.type === 'icon' ? 'Icon glyph name' : 'Element sublabel or copy'}
                  value={node.sublabel || ''}
                  onChange={(e) =>
                    onUpdateNode(artboard.id, node.id, { sublabel: e.target.value })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1.5 text-[12px] text-[var(--velum-ink)] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
                />
              </label>
            </div>

            {/* UI3 Pro Controls: AI Redo · Nested Auto Layout · Sizing · Variable Bindings · Props */}
            <div className="frame-ui3-card p-2.5 space-y-2.5" data-testid="frame-ui3-pro-controls">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--velum-ink)]">
                  Layout &amp; variable bindings
                </span>
                <div className="flex items-center gap-1">
                  {onRegenNode && (
                    <button
                      type="button"
                      data-testid="frame-regen-node-btn"
                      disabled={regenNodeLoading}
                      onClick={() => onRegenNode(artboard.id, node)}
                      className="h-6 px-2 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] text-[10.5px] font-medium cursor-pointer disabled:opacity-45 whitespace-nowrap"
                    >
                      {regenNodeLoading ? 'Redoing…' : 'AI redo node'}
                    </button>
                  )}
                  {(node.isContainer || node.type === 'container') && onUnwrapContainer ? (
                    <button
                      type="button"
                      onClick={() => onUnwrapContainer(artboard.id, node.id)}
                      className="h-6 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[10.5px] font-medium cursor-pointer hover:bg-[var(--velum-surface-hover)] whitespace-nowrap"
                    >
                      Unwrap
                    </button>
                  ) : onWrapInContainer ? (
                    <button
                      type="button"
                      data-testid="frame-wrap-container-btn"
                      onClick={() =>
                        onWrapInContainer(
                          artboard.id,
                          selectedNodeIds.length > 1 ? selectedNodeIds : [node.id]
                        )
                      }
                      className="h-6 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] text-[10.5px] font-medium cursor-pointer hover:bg-[var(--velum-surface-hover)] whitespace-nowrap"
                    >
                      Wrap frame
                    </button>
                  ) : null}
                </div>
              </div>

              {(node.isContainer || node.type === 'container') && (
                <div className="space-y-1.5 pt-1.5 border-t border-[var(--velum-border)]">
                  <div className="grid grid-cols-4 gap-1">
                    {(['free', 'auto-vertical', 'auto-horizontal', 'css-grid'] as FrameLayoutMode[]).map((lm) => (
                      <button
                        key={lm}
                        type="button"
                        onClick={() => onUpdateNode(artboard.id, node.id, { layoutMode: lm })}
                        className={`h-6 rounded-[6px] text-[10px] font-medium cursor-pointer ${
                          (node.layoutMode || 'auto-vertical') === lm
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {lm === 'free' ? 'Free' : lm === 'auto-vertical' ? 'Col' : lm === 'auto-horizontal' ? 'Row' : 'Grid'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(node.layoutWrap)}
                        onChange={(e) => onUpdateNode(artboard.id, node.id, { layoutWrap: e.target.checked })}
                        className="accent-[var(--velum-accent-brand)]"
                      />
                      <span>Wrap</span>
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-[var(--velum-ink-muted)]">Gap</span>
                      <input
                        type="number"
                        min={0}
                        max={48}
                        value={node.gap ?? 10}
                        onChange={(e) => onUpdateNode(artboard.id, node.id, { gap: Number(e.target.value) || 0 })}
                        className="w-11 rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-1 py-0.5 tabular-nums text-[10.5px] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-[var(--velum-ink-muted)]">Pad</span>
                      <input
                        type="number"
                        min={0}
                        max={64}
                        value={node.padding ?? 12}
                        onChange={(e) => onUpdateNode(artboard.id, node.id, { padding: Number(e.target.value) || 0 })}
                        className="w-11 rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-1 py-0.5 tabular-nums text-[10.5px] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Child Sizing (Fixed / Hug / Fill) */}
              <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[var(--velum-border)]">
                <div className="space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--velum-ink-muted)]">Width sizing</span>
                  <Select
                    ariaLabel="Width sizing"
                    compact
                    value={node.sizingH || 'fill'}
                    onChange={(val) => onUpdateNode(artboard.id, node.id, { sizingH: val as 'fixed' | 'hug' | 'fill' })}
                    options={[
                      { value: 'fill', label: 'Fill container' },
                      { value: 'fixed', label: 'Fixed px' },
                      { value: 'hug', label: 'Hug content' },
                    ]}
                  />
                </div>
                <div className="space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--velum-ink-muted)]">Height sizing</span>
                  <Select
                    ariaLabel="Height sizing"
                    compact
                    value={node.sizingV || 'fixed'}
                    onChange={(val) => onUpdateNode(artboard.id, node.id, { sizingV: val as 'fixed' | 'hug' | 'fill' })}
                    options={[
                      { value: 'fixed', label: 'Fixed px' },
                      { value: 'hug', label: 'Hug content' },
                      { value: 'fill', label: 'Fill container' },
                    ]}
                  />
                </div>
              </div>

              {/* Inline Diamond Variable Binding */}
              <div className="space-y-1 pt-1.5 border-t border-[var(--velum-border)]">
                <div className="text-[10.5px] text-[var(--velum-ink-muted)] flex items-center justify-between">
                  <span>◆ Variable bindings</span>
                  <span className="text-[10.5px] tabular-nums">
                    {Object.values(node.tokenBindings || {}).filter(Boolean).length} bound
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { prop: 'fill', label: 'Fill', group: 'color' },
                      { prop: 'strokeColor', label: 'Stroke', group: 'color' },
                      { prop: 'textColor', label: 'Text', group: 'color' },
                      { prop: 'radius', label: 'Radius', group: 'number' },
                    ] as const
                  ).map(({ prop, label, group }) => (
                    <div key={prop} className="flex items-center justify-between gap-1 text-[10.5px]">
                      <span className="text-[var(--velum-ink-muted)] truncate">{label}</span>
                      <Select
                        testId={`frame-bind-${prop}`}
                        ariaLabel={`Bind ${label} token`}
                        compact
                        className="w-[100px] shrink-0"
                        value={node.tokenBindings?.[prop] || ''}
                        onChange={(raw) => {
                          const val = raw || undefined;
                          const next = { ...(node.tokenBindings || {}) };
                          if (val) next[prop] = val;
                          else delete next[prop];
                          onUpdateNode(artboard.id, node.id, { tokenBindings: next });
                        }}
                        options={[
                          { value: '', label: 'Raw' },
                          ...FRAME_BINDABLE_TOKENS.filter((t) => t.group === group).map((tok) => ({
                            value: tok.key,
                            label: `◆ ${tok.label}`,
                          })),
                        ]}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive 5-State Variant Matrix */}
            <div data-testid="frame-state-matrix" className="space-y-1.5">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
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
                      className={`rounded-[6px] p-1.5 text-center transition cursor-pointer ${
                        active
                          ? 'bg-[var(--velum-accent-soft)] ring-1 ring-[var(--velum-accent-brand)]'
                          : 'bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <div
                        className={`h-4 rounded-[6px] mb-1 flex items-center justify-center text-[11px] font-medium ${
                          st.id === 'disabled'
                            ? 'opacity-40 bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]'
                            : st.id === 'hover'
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                            : st.id === 'pressed'
                            ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)] scale-95'
                            : st.id === 'loading'
                            ? 'bg-[var(--velum-brass)]/20 text-[var(--velum-ink)]'
                            : 'bg-[var(--velum-surface)] text-[var(--velum-ink)]'
                        }`}
                      >
                        {st.id === 'loading' ? '•••' : 'Aa'}
                      </div>
                      <div className="text-[11px] font-medium leading-tight truncate">
                        {st.label}
                      </div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] leading-tight">
                        {st.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Variants & Interactive States */}
            <div className="grid grid-cols-2 gap-2">
              <div className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Surface Variant</span>
                <Select
                  ariaLabel="Surface variant"
                  testId="frame-node-variant-select"
                  compact
                  value={node.variant || 'surface'}
                  onChange={(val) =>
                    onUpdateNode(artboard.id, node.id, {
                      variant: val as FrameNode['variant'],
                      fill: val === 'pastel' ? node.fill || '#d8e6f8' : undefined,
                    })
                  }
                  options={[
                    { value: 'primary', label: 'Primary Ink' },
                    { value: 'secondary', label: 'Secondary' },
                    { value: 'surface', label: 'Surface Card' },
                    { value: 'pastel', label: 'Pastel Swatch' },
                  ]}
                />
              </div>

              <div className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">State Variant</span>
                <Select
                  ariaLabel="State variant"
                  testId="frame-node-state-select"
                  compact
                  value={node.stateVariant || 'default'}
                  onChange={(val) =>
                    onUpdateNode(artboard.id, node.id, {
                      stateVariant: val as FrameNodeStateVariant,
                    })
                  }
                  options={[
                    { value: 'default', label: 'Default' },
                    { value: 'hover', label: 'Hover' },
                    { value: 'pressed', label: 'Pressed' },
                    { value: 'disabled', label: 'Disabled' },
                    { value: 'loading', label: 'Loading' },
                  ]}
                />
              </div>

              <div className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Size Scale</span>
                <Select
                  ariaLabel="Size scale"
                  compact
                  value={node.sizeVariant || 'md'}
                  onChange={(val) =>
                    onUpdateNode(artboard.id, node.id, {
                      sizeVariant: val as FrameNodeSizeVariant,
                    })
                  }
                  options={[
                    { value: 'sm', label: 'Small (sm)' },
                    { value: 'md', label: 'Medium (md)' },
                    { value: 'lg', label: 'Large (lg)' },
                  ]}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Shadow</span>
                  <button
                    type="button"
                    onClick={() => setShowCustomShadow((v) => !v)}
                    className="text-[11px] font-medium underline text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    {showCustomShadow ? 'Preset' : 'Custom'}
                  </button>
                </div>
                <Select
                  ariaLabel="Shadow preset"
                  compact
                  value={node.shadow || 'none'}
                  onChange={(val) =>
                    onUpdateNode(artboard.id, node.id, {
                      shadow: val as FrameNodeShadow,
                      customShadow: undefined,
                    })
                  }
                  options={[
                    { value: 'none', label: 'Flat' },
                    { value: 'sm', label: 'Subtle SM' },
                    { value: 'md', label: 'Elevated MD' },
                    { value: 'lg', label: 'Floating LG' },
                  ]}
                />
              </div>
            </div>

            {showCustomShadow && (
              <div className="grid grid-cols-4 gap-1.5 rounded-[8px] bg-[var(--velum-surface-muted)]/60 p-2">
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
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Opacity</span>
                <span className="text-[11px] tabular-nums text-[var(--velum-ink)]">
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
                className="w-full accent-[var(--velum-accent-brand)] cursor-pointer"
              />
              <div className="grid grid-cols-3 gap-2 items-end">
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Fill</span>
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
                    className="w-full h-7 rounded-[6px] border border-[var(--velum-border)] bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Stroke</span>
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
                    className="w-full h-7 rounded-[6px] border border-[var(--velum-border)] bg-transparent cursor-pointer"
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

            {/* Scroll Overflow, Mask Clip, Blur & Vector Boolean */}
            <div data-testid="frame-effects-vector-section" className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Scroll, Mask & Blur
                </span>
                <span className="text-[10.5px] text-[var(--velum-ink-muted)] tabular-nums">
                  {node.maskClip && node.maskClip !== 'none' ? node.maskClip : 'no mask'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Scroll Overflow</span>
                  <Select
                    testId="frame-scroll-overflow-select"
                    ariaLabel="Scroll overflow"
                    compact
                    value={node.scrollOverflow || 'hidden'}
                    onChange={(val) =>
                      onUpdateNode(artboard.id, node.id, {
                        scrollOverflow: val as FrameNode['scrollOverflow'],
                      })
                    }
                    options={[
                      { value: 'hidden', label: 'Clip' },
                      { value: 'vertical', label: 'Vertical' },
                      { value: 'horizontal', label: 'Horizontal' },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10.5px] text-[var(--velum-ink-muted)]">Mask Clip</span>
                  <Select
                    testId="frame-mask-clip-select"
                    ariaLabel="Mask clip"
                    compact
                    value={node.maskClip || 'none'}
                    onChange={(val) =>
                      onUpdateNode(artboard.id, node.id, {
                        maskClip: val as FrameNode['maskClip'],
                      })
                    }
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'rounded', label: 'Rounded 20px' },
                      { value: 'pill', label: 'Pill' },
                      { value: 'circle', label: 'Circle' },
                    ]}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ScrubNumberInput
                  label="Layer Blur"
                  value={node.layerBlur ?? 0}
                  min={0}
                  max={24}
                  onChange={(v) => onUpdateNode(artboard.id, node.id, { layerBlur: v })}
                />
                <ScrubNumberInput
                  label="Backdrop Blur"
                  value={node.backdropBlur ?? 0}
                  min={0}
                  max={24}
                  onChange={(v) => onUpdateNode(artboard.id, node.id, { backdropBlur: v })}
                />
              </div>

              {(node.type === 'icon' || node.type === 'container' || Boolean(node.vectorPreset && node.vectorPreset !== 'none') || Boolean(node.vectorPath)) && (
                <div className="pt-1.5 border-t border-[var(--velum-border)] space-y-1.5">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                    Vector & Boolean Op
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      testId="frame-vector-preset-select"
                      ariaLabel="Vector preset"
                      compact
                      value={node.vectorPreset || 'none'}
                      onChange={(val) => {
                        const preset = VECTOR_BOOLEAN_PRESETS.find((p) => p.id === val);
                        onUpdateNode(artboard.id, node.id, {
                          vectorPreset: val as FrameNode['vectorPreset'],
                          ...(preset
                            ? { vectorPath: preset.path, booleanOp: preset.defaultBooleanOp }
                            : { vectorPath: undefined, booleanOp: 'none' }),
                        });
                      }}
                      options={[
                        { value: 'none', label: 'Standard' },
                        ...VECTOR_BOOLEAN_PRESETS.map((p) => ({ value: p.id, label: p.label })),
                      ]}
                    />
                    <Select
                      testId="frame-boolean-op-select"
                      ariaLabel="Boolean operation"
                      compact
                      value={node.booleanOp || 'none'}
                      onChange={(val) =>
                        onUpdateNode(artboard.id, node.id, {
                          booleanOp: val as FrameNode['booleanOp'],
                        })
                      }
                      options={[
                        { value: 'none', label: 'Stroke' },
                        { value: 'union', label: 'Union' },
                        { value: 'subtract', label: 'Subtract' },
                        { value: 'intersect', label: 'Intersect' },
                      ]}
                    />
                  </div>
                </div>
              )}
            </div>

            {node.variant === 'pastel' && (
              <div className="space-y-1.5">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Pastel Swatches</span>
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
                          ? 'border-[var(--velum-ink)] ring-2 ring-[var(--velum-accent-brand)]/35'
                          : 'border-[var(--velum-border-strong)]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Typography Controls */}
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Typography</span>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  ariaLabel="Font family"
                  compact
                  value={node.fontFamily || 'Inter'}
                  onChange={(val) =>
                    onUpdateNode(artboard.id, node.id, { fontFamily: val })
                  }
                  options={FONT_FAMILIES.map((ff) => ({ value: ff, label: ff }))}
                />
                <div className="grid grid-cols-4 gap-0.5 calque-segment-track">
                  {FONT_WEIGHT_OPTIONS.map((fw) => (
                    <button
                      key={fw.id}
                      type="button"
                      data-active={(node.fontWeight || 'semibold') === fw.id ? 'true' : 'false'}
                      onClick={() =>
                        onUpdateNode(artboard.id, node.id, { fontWeight: fw.id })
                      }
                      className="calque-segment-btn !px-0 !h-6 justify-center text-[11px]"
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
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="grid grid-cols-2 gap-2">
                <div className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">H-Constraint</span>
                  <Select
                    ariaLabel="Horizontal constraint"
                    compact
                    value={node.constraints?.horizontal || 'scale'}
                    onChange={(val) =>
                      onUpdateNode(artboard.id, node.id, {
                        constraints: {
                          horizontal: val as FrameNodeConstraints['horizontal'],
                          vertical: node.constraints?.vertical || 'top',
                        },
                      })
                    }
                    options={[
                      { value: 'scale', label: 'Stretch / Scale' },
                      { value: 'left', label: 'Pin Left' },
                      { value: 'center', label: 'Pin Center' },
                      { value: 'right', label: 'Pin Right' },
                    ]}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Radius (px)</span>
                    <button
                      type="button"
                      data-testid="frame-individual-radii-toggle"
                      onClick={() => setShowIndividualRadii((v) => !v)}
                      className="text-[11px] font-medium underline text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                    >
                      {showIndividualRadii ? 'Uniform' : 'Corners'}
                    </button>
                  </div>
                  <input
                    type="number"
                    aria-label="Border radius in pixels"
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
                    className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1 text-[12px] tabular-nums text-[var(--velum-ink)] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
                  />
                </div>
              </div>

              {(showIndividualRadii || Boolean(node.cornerRadii)) && (
                <div
                  data-testid="frame-corner-radii-grid"
                  className="grid grid-cols-4 gap-1.5 rounded-[8px] bg-[var(--velum-surface-muted)]/60 p-2"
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
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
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
                      className={`h-7 rounded-[6px] text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                        (node.sticky || 'none') === opt.id
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
              className="rounded-[8px] bg-[var(--velum-surface-muted)]/60 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Asset Slicing Export
                </span>
                <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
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
                      className={`h-7 rounded-[6px] text-[11px] tabular-nums cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                className="w-full h-7 calque-btn-secondary text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <IconDownload size={12} />
                <span>Export {activeSlices.length} Asset Slice{activeSlices.length === 1 ? '' : 's'}</span>
              </button>
            </div>

            {/* Code Connect Production JSX Mapping */}
            <label className="block space-y-1 pt-2 border-t border-[var(--velum-border)]">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Code Connect JSX Snippet
              </span>
              <input
                type="text"
                aria-label="Code Connect JSX snippet"
                placeholder='<Button variant="primary">Continue</Button>'
                value={node.codeConnect || ''}
                onChange={(e) =>
                  onUpdateNode(artboard.id, node.id, { codeConnect: e.target.value })
                }
                className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--velum-ink)] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
              />
            </label>
          </>
        ) : (
          <>
            {/* Artboard Inspector */}
            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">Screen Name</span>
              <input
                type="text"
                aria-label="Artboard screen name"
                value={artboard.name}
                onChange={(e) => onUpdateArtboard(artboard.id, { name: e.target.value })}
                className="w-full rounded-[6px] border border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)] bg-[var(--velum-surface)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--velum-ink)] shadow-[var(--shadow-l0)] focus:outline-none focus:border-[var(--velum-accent-brand)] transition-colors"
              />
            </label>

            {/* Dimensions & Orientation */}
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Viewport &amp; Orientation
                </span>
                <button
                  type="button"
                  data-testid="frame-orientation-toggle"
                  onClick={() => onRotateArtboard?.(artboard.id)}
                  className="h-6 px-2 calque-btn-secondary text-[11px] cursor-pointer whitespace-nowrap"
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
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Scrollable Artboard
                </span>
                <button
                  type="button"
                  data-testid="frame-artboard-scrollable-toggle"
                  onClick={() =>
                    onUpdateArtboard(artboard.id, { scrollable: !artboard.scrollable })
                  }
                  className={`h-6 px-2.5 rounded-[6px] text-[11px] cursor-pointer ${
                    artboard.scrollable || artboard.height > 852
                      ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {artboard.scrollable || artboard.height > 852 ? 'Vertical Scroll On' : 'Fixed'}
                </button>
              </div>
            </div>

            {/* Persistent Artboard Asset Slicing Export */}
            <div
              data-testid="frame-asset-slicing"
              className="rounded-[8px] bg-[var(--velum-surface-muted)]/60 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  Asset Slicing Export
                </span>
                <span className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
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
                      className={`h-7 rounded-[6px] text-[11px] tabular-nums cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                className="w-full h-7 calque-btn-secondary text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <IconDownload size={12} />
                <span>
                  Export {artboardSlices.length} Artboard Slice{artboardSlices.length === 1 ? '' : 's'}
                </span>
              </button>
            </div>

            {/* 2D Flexbox & CSS Grid Auto-Layout Engine */}
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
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
                    className={`h-8 rounded-[6px] text-[11.5px] font-medium cursor-pointer ${
                      artboard.layoutMode === mode.id
                        ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                        : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                      className={`h-7 rounded-[6px] text-[11px] tabular-nums cursor-pointer ${
                        (artboard.gridColumns || 2) === cols
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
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
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Responsive Reflow (Create Breakpoint Copy)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['mobile', 'tablet', 'desktop'] as DevicePresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`frame-reflow-${preset}`}
                    onClick={() => onReflowArtboard(artboard.id, preset)}
                    className="h-8 calque-btn-secondary text-[11.5px] font-medium capitalize cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* AI UX Copy & Localization Stress-Test */}
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                AI UX Copy &amp; Localization Test
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={aiCopyLoading}
                  onClick={() => onRunAiCopyPolish(artboard.id, 'realistic')}
                  className="h-8 calque-btn-secondary text-[11px] font-medium disabled:opacity-50 cursor-pointer"
                >
                  {aiCopyLoading ? 'Polishing…' : 'Realistic Copy'}
                </button>
                <button
                  type="button"
                  disabled={aiCopyLoading}
                  onClick={() => onRunAiCopyPolish(artboard.id, 'stress-de')}
                  className="h-8 calque-btn-secondary text-[11px] font-medium disabled:opacity-50 cursor-pointer"
                >
                  DE Length Test
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <button
                type="button"
                disabled={artboard.isStartScreen}
                onClick={() => onSetStartScreen(artboard.id)}
                className="w-full h-8 calque-btn-secondary text-[12px] font-medium disabled:opacity-45 cursor-pointer"
              >
                {artboard.isStartScreen ? 'Active Flow Start Screen' : 'Set as Flow Start Screen'}
              </button>

              {state.artboards.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteArtboard(artboard.id)}
                  className="w-full h-8 rounded-[6px] bg-[var(--velum-danger)]/8 text-[var(--velum-danger)] text-[12px] font-medium hover:bg-[var(--velum-danger)]/15 cursor-pointer"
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
