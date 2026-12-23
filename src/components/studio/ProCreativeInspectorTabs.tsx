import React, { useState } from 'react';
import type {
  BlendModeId,
  ExcalidrawElement,
  LutPresetId,
  VectorPathData,
} from '../../types/excalidraw';
import {
  BLEND_MODE_OPTIONS,
  LUT_COLOR_PRESETS,
  createDefaultGradient,
  elementToVectorPathData,
  offsetVectorNodes,
  simplifyVectorNodes,
} from '../../utils/creativeVectorEngine';
import { CalqueAccordionItem } from '../ui/VelumPrimitives';

export interface ProCreativeInspectorTabsProps {
  selectedElements: ExcalidrawElement[];
  onPatchSelected: (patch: Partial<ExcalidrawElement>, historyLabel?: string) => void;
  onBooleanOp?: (op: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  isNodeEditing?: boolean;
  onToggleNodeEditing?: () => void;
  onOpenBrandGraph?: () => void;
  onOpenMotionTimeline?: () => void;
}

export function ProCreativeInspectorTabs({
  selectedElements,
  onPatchSelected,
  onBooleanOp,
  isNodeEditing = false,
  onToggleNodeEditing,
  onOpenBrandGraph,
  onOpenMotionTimeline,
}: ProCreativeInspectorTabsProps) {
  const [openGroup, setOpenGroup] = useState<'vec' | 'blend' | 'fx' | 'vars' | null>('vec');
  const primary = selectedElements[0];
  if (!primary) return null;

  const fx = primary.layerEffects || {};
  const grad = primary.gradientConfig;
  const textFx = primary.textEffects || {};

  const patchEffects = (patch: Partial<NonNullable<ExcalidrawElement['layerEffects']>>, label: string) => {
    onPatchSelected({ layerEffects: { ...fx, ...patch } }, label);
  };

  return (
    <div data-testid="pro-creative-inspector-section" className="space-y-2.5 pt-3 border-t border-[var(--velum-border)]">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-accent)]">
          Pro Creative Stack
        </span>
        {onOpenMotionTimeline && (
          <button
            type="button"
            onClick={onOpenMotionTimeline}
            className="px-2.5 py-0.5 rounded-full bg-[var(--velum-accent-soft)] text-[11px] font-semibold text-[var(--velum-accent)] hover:opacity-90 cursor-pointer"
          >
            Motion Timeline
          </button>
        )}
      </div>

      {/* 1. Vector Path, Node Editing & Pathfinder Booleans */}
      <CalqueAccordionItem
        open={openGroup === 'vec'}
        onToggle={() => setOpenGroup((g) => (g === 'vec' ? null : 'vec'))}
        className="rounded-[12px] bg-[var(--velum-surface-muted)]/45 border border-[var(--velum-border)] px-2.5 py-2"
        buttonClassName="text-[11.5px] font-semibold text-[var(--velum-ink)]"
        contentClassName="pt-2 space-y-2"
        title="Vector & Pathfinder"
      >
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="pro-convert-bezier-btn"
            onClick={() => {
              const vec = elementToVectorPathData(primary);
              onPatchSelected({ vectorPath: vec, roughness: 0 }, 'Convert to Bezier Path');
              onToggleNodeEditing?.();
            }}
            className={`min-h-[30px] py-1 leading-tight px-2.5 rounded-full border text-[11px] font-semibold cursor-pointer ${
              isNodeEditing
                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)]'
            }`}
          >
            {isNodeEditing ? 'Editing Bezier Nodes' : primary.vectorPath ? 'Edit Bezier Nodes' : 'Convert to Vector'}
          </button>
          <button
            type="button"
            onClick={() => {
              const current = elementToVectorPathData(primary);
              onPatchSelected(
                { vectorPath: { ...current, nodes: offsetVectorNodes(current.nodes, 0.08) } },
                'Offset Vector Path'
              );
            }}
            className="min-h-[30px] py-1 leading-tight px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold cursor-pointer"
          >
            Offset +8%
          </button>
        </div>

        {primary.vectorPath && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const current = primary.vectorPath!;
                onPatchSelected(
                  { vectorPath: { ...current, nodes: simplifyVectorNodes(current.nodes, 0.06) } },
                  'Simplify Path'
                );
              }}
              className="h-7 px-2.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[10.5px] font-semibold cursor-pointer"
            >
              Simplify
            </button>
            <select
              aria-label="Variable stroke profile"
              value={primary.vectorPath.strokeProfile || 'uniform'}
              onChange={(e) =>
                onPatchSelected(
                  {
                    vectorPath: {
                      ...primary.vectorPath!,
                      strokeProfile: e.target.value as VectorPathData['strokeProfile'],
                    },
                  },
                  'Change Stroke Taper'
                )
              }
              className="flex-1 h-7 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px]"
            >
              <option value="uniform">Uniform Stroke</option>
              <option value="taper-start">Taper Start</option>
              <option value="taper-end">Taper End</option>
              <option value="taper-both">Taper Both</option>
              <option value="calligraphy">Calligraphy Nib</option>
            </select>
          </div>
        )}

        {selectedElements.length >= 2 && onBooleanOp && (
          <div className="grid grid-cols-4 gap-1 pt-0.5">
            {(['union', 'subtract', 'intersect', 'exclude'] as const).map((op) => (
              <button
                key={op}
                type="button"
                data-testid={`pro-boolean-${op}`}
                onClick={() => onBooleanOp(op)}
                className="h-7 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[10.5px] font-semibold capitalize cursor-pointer"
              >
                {op}
              </button>
            ))}
          </div>
        )}
      </CalqueAccordionItem>

      {/* 2. Blend Mode & Multi-Stop Gradient */}
      <CalqueAccordionItem
        open={openGroup === 'blend'}
        onToggle={() => setOpenGroup((g) => (g === 'blend' ? null : 'blend'))}
        className="rounded-[12px] bg-[var(--velum-surface-muted)]/45 border border-[var(--velum-border)] px-2.5 py-2"
        buttonClassName="text-[11.5px] font-semibold text-[var(--velum-ink)]"
        contentClassName="pt-2 space-y-2"
        title="Blend & Gradient Fill"
      >
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            <span className="block">Blend Mode</span>
            <select
              data-testid="pro-blend-mode-select"
              aria-label="Layer blend mode"
              value={primary.blendMode || 'normal'}
              onChange={(e) =>
                onPatchSelected({ blendMode: e.target.value as BlendModeId }, 'Change Blend Mode')
              }
              className="w-full h-7.5 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] font-medium text-[var(--velum-ink)] normal-case"
            >
              {BLEND_MODE_OPTIONS.map((bm) => (
                <option key={bm.id} value={bm.id}>
                  {bm.label}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Gradient Fill
            </span>
            <button
              type="button"
              data-testid="pro-gradient-toggle"
              onClick={() => {
                if (grad) {
                  onPatchSelected({ gradientConfig: undefined, fillStyle: 'solid' }, 'Disable Gradient');
                } else {
                  const start = primary.backgroundColor === 'transparent' ? '#3b4be0' : primary.backgroundColor;
                  const end = primary.gradientEndColor || '#ff3d8b';
                  onPatchSelected(
                    { fillStyle: 'gradient', gradientConfig: createDefaultGradient(start, end) },
                    'Enable Multi-Stop Gradient'
                  );
                }
              }}
              className={`w-full h-7.5 px-2 rounded-full border text-[11px] font-semibold cursor-pointer truncate ${
                grad
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              {grad ? `${grad.kind} (${grad.angle}°)` : 'Add Gradient'}
            </button>
          </div>
        </div>

        {grad && (
          <div className="p-2.5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-2">
            <div className="grid grid-cols-3 gap-1">
              {(['linear', 'radial', 'conic'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onPatchSelected({ gradientConfig: { ...grad, kind: k } }, 'Gradient Kind')}
                  className={`h-6.5 rounded-full border text-[10.5px] font-semibold capitalize cursor-pointer ${
                    grad.kind === k
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'border-[var(--velum-border)]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {grad.stops.map((st, idx) => (
                <input
                  key={idx}
                  type="color"
                  aria-label={`Gradient stop ${idx + 1}`}
                  value={st.color}
                  onChange={(e) => {
                    const nextStops = grad.stops.map((s, i) => (i === idx ? { ...s, color: e.target.value } : s));
                    onPatchSelected({ gradientConfig: { ...grad, stops: nextStops } }, 'Edit Gradient Stop');
                  }}
                  className="w-7 h-7 rounded-full cursor-pointer border-0 bg-transparent p-0"
                />
              ))}
              <input
                type="range"
                min={0}
                max={360}
                aria-label="Gradient angle"
                value={grad.angle}
                onChange={(e) =>
                  onPatchSelected({ gradientConfig: { ...grad, angle: Number(e.target.value) } }, 'Gradient Angle')
                }
                className="velum-slider flex-1"
              />
            </div>
          </div>
        )}
      </CalqueAccordionItem>

      {/* 3. Non-Destructive Grading, Blur & LUTs */}
      <CalqueAccordionItem
        open={openGroup === 'fx'}
        onToggle={() => setOpenGroup((g) => (g === 'fx' ? null : 'fx'))}
        className="rounded-[12px] bg-[var(--velum-surface-muted)]/45 border border-[var(--velum-border)] px-2.5 py-2"
        buttonClassName="text-[11.5px] font-semibold text-[var(--velum-ink)]"
        contentClassName="pt-2 space-y-2"
        title="Grading, Blur & Masks"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Color LUT</span>
          <select
            aria-label="Color grading LUT preset"
            value={fx.lutPreset || 'none'}
            onChange={(e) => {
              const id = e.target.value as LutPresetId;
              const preset = LUT_COLOR_PRESETS.find((l) => l.id === id);
              patchEffects({ lutPreset: id, ...(preset?.patch || {}) }, `Apply ${id} LUT`);
            }}
            className="h-7 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[10.5px]"
          >
            {LUT_COLOR_PRESETS.map((lut) => (
              <option key={lut.id} value={lut.id}>
                {lut.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10.5px] text-[var(--velum-ink-muted)] space-y-0.5">
            <span className="flex justify-between">
              <span>Blur</span>
              <span className="font-mono-tabular">{fx.blurPx || 0}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={24}
              value={fx.blurPx || 0}
              onChange={(e) => patchEffects({ blurPx: Number(e.target.value) }, 'Layer Blur')}
              className="velum-slider w-full"
            />
          </label>
          <label className="text-[10.5px] text-[var(--velum-ink-muted)] space-y-0.5">
            <span className="flex justify-between">
              <span>Contrast</span>
              <span className="font-mono-tabular">{fx.contrast ?? 100}%</span>
            </span>
            <input
              type="range"
              min={50}
              max={180}
              value={fx.contrast ?? 100}
              onChange={(e) => patchEffects({ contrast: Number(e.target.value) }, 'Layer Contrast')}
              className="velum-slider w-full"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="pro-mask-layer-toggle"
            onClick={() =>
              onPatchSelected(
                { isMaskLayer: !primary.isMaskLayer, maskMode: primary.isMaskLayer ? undefined : 'clip' },
                'Toggle Clipping Mask'
              )
            }
            className={`h-7 rounded-full border text-[10.5px] font-semibold cursor-pointer ${
              primary.isMaskLayer
                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
            }`}
          >
            {primary.isMaskLayer ? 'Mask Layer Active' : 'Use as Clip Mask'}
          </button>
          <button
            type="button"
            onClick={() =>
              patchEffects(
                {
                  innerShadow: fx.innerShadow
                    ? undefined
                    : { color: 'rgba(15,23,42,0.28)', blur: 10, offsetX: 0, offsetY: 3 },
                },
                'Toggle Inner Shadow'
              )
            }
            className={`h-7 rounded-full border text-[10.5px] font-semibold cursor-pointer ${
              fx.innerShadow
                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
            }`}
          >
            {fx.innerShadow ? 'Inner Shadow On' : 'Inner Shadow'}
          </button>
        </div>
      </CalqueAccordionItem>

      {/* 4. Pro Typography & Variable Template Binding */}
      <CalqueAccordionItem
        open={openGroup === 'vars'}
        onToggle={() => setOpenGroup((g) => (g === 'vars' ? null : 'vars'))}
        className="rounded-[12px] bg-[var(--velum-surface-muted)]/45 border border-[var(--velum-border)] px-2.5 py-2"
        buttonClassName="text-[11.5px] font-semibold text-[var(--velum-ink)]"
        contentClassName="pt-2 space-y-2"
        title="Live $Variable Binding"
      >
        {onOpenBrandGraph && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onOpenBrandGraph}
              className="text-[10.5px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
            >
              Browse Tokens
            </button>
          </div>
        )}
        <input
          type="text"
          value={primary.variableBindings?.textTemplate || ''}
          onChange={(e) =>
            onPatchSelected(
              { variableBindings: { textTemplate: e.target.value || undefined } },
              'Bind Live Variable'
            )
          }
          placeholder="e.g., Spend: $monthly_cloud_cost"
          className="w-full h-8 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] font-mono text-[11px]"
        />
        <div className="grid grid-cols-3 gap-1">
          {(['none', 'uppercase', 'capitalize'] as const).map((tr) => (
            <button
              key={tr}
              type="button"
              onClick={() =>
                onPatchSelected(
                  { textEffects: { ...textFx, textTransform: tr } },
                  `Text Transform ${tr}`
                )
              }
              className={`h-6.5 rounded-full border text-[10.5px] font-semibold capitalize cursor-pointer ${
                (textFx.textTransform || 'none') === tr
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              {tr === 'none' ? 'Normal' : tr === 'uppercase' ? 'UPPER' : 'Title'}
            </button>
          ))}
        </div>
      </CalqueAccordionItem>
    </div>
  );
}

