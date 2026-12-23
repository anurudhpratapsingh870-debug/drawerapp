import React, { useEffect, useMemo, useState } from 'react';
import { LayoutTemplate, X, Plus, Monitor, Tablet, Smartphone } from 'lucide-react';
import {
  DEVICE_PRESETS,
  DevicePresetId,
  FrameDesignTokens,
  FrameNode,
  resolveActiveTokenPalette,
} from '../../utils/frameEngine';
import { FRAME_UI_TEMPLATES, FrameUiTemplate, applyNestedLayoutToArtboard } from '../../utils/frameStudioPro';

interface FrameTemplatesModalProps {
  open: boolean;
  onClose: () => void;
  tokens: FrameDesignTokens;
  onInsert: (templateId: string, presetOverride?: DevicePresetId) => void;
}

const CATEGORIES: ('All' | FrameUiTemplate['category'])[] = ['All', 'SaaS', 'Commerce', 'Mobile', 'AI'];

function renderTemplateWireframe(
  tpl: FrameUiTemplate,
  preset: DevicePresetId,
  nodes: FrameNode[],
  palette: ReturnType<typeof resolveActiveTokenPalette>,
  radiusScale: number
) {
  const presetMeta = DEVICE_PRESETS[preset];
  const srcW = presetMeta.width;
  const maxBottom = nodes.reduce((m, n) => Math.max(m, n.y + n.height), 0);
  const srcH = Math.max(presetMeta.height, maxBottom + 16);
  const isMobile = preset === 'mobile';
  const boxW = isMobile ? 64 : preset === 'tablet' ? 124 : 188;
  const boxH = 104;

  const scaleX = boxW / srcW;
  const scaleY = Math.min(scaleX, boxH / Math.min(srcH, isMobile ? 760 : 720));

  return (
    <div
      className="relative overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
      style={{
        width: boxW,
        height: boxH,
        background: palette.surface,
        border: `1px solid ${palette.border}`,
        borderRadius: Math.min(8, Math.max(4, radiusScale - 3)),
      }}
    >
      {nodes.slice(0, 14).map((n, idx) => {
        const isPrimary = n.variant === 'primary' || n.type === 'button';
        const isDark = n.variant === 'primary' || n.type === 'navbar';
        const left = Math.max(2, Math.min(boxW - 6, n.x * scaleX));
        const top = Math.max(2, Math.min(boxH - 6, n.y * scaleY));
        const w = Math.max(6, Math.min(boxW - left - 2, n.width * scaleX));
        const h = Math.max(4, Math.min(boxH - top - 2, Math.max(22, n.height) * scaleY));
        const isBrand = n.type === 'button' && n.variant === 'primary';
        const bg = isBrand
          ? palette.accent
          : n.type === 'metric' || n.type === 'hero'
          ? 'color-mix(in srgb, var(--velum-accent-brand, #3957a6) 11%, transparent)'
          : isDark && n.type === 'navbar'
          ? palette.surfaceAlt
          : isPrimary
          ? palette.accent
          : palette.surfaceAlt;

        return (
          <div
            key={`${tpl.id}_wf_${idx}`}
            className="absolute"
            style={{
              left,
              top,
              width: w,
              height: h,
              background: bg,
              border: isBrand || isPrimary ? 'none' : `1px solid ${palette.border}`,
              borderRadius: Math.min(4, Math.max(1.5, radiusScale / 4)),
            }}
          />
        );
      })}
    </div>
  );
}

export const FrameTemplatesModal: React.FC<FrameTemplatesModalProps> = ({
  open,
  onClose,
  tokens,
  onInsert,
}) => {
  const [category, setCategory] = useState<'All' | FrameUiTemplate['category']>('All');
  const [presetOverride, setPresetOverride] = useState<'default' | DevicePresetId>('default');
  const palette = resolveActiveTokenPalette(tokens);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const visible = useMemo(
    () => (category === 'All' ? FRAME_UI_TEMPLATES : FRAME_UI_TEMPLATES.filter((t) => t.category === category)),
    [category]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="SaaS UI Templates Library"
    >
      <div className="oc-command-dialog flex max-h-[84vh] w-full max-w-[880px] flex-col overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-4 w-4 text-[var(--velum-accent-brand)]" />
            <div>
              <h2 className="text-[13.5px] font-semibold leading-tight">SaaS UI template library</h2>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Token-bound starter screens remixed automatically with your active palette and corner radius.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]"
            aria-label="Close templates modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 px-4 py-2">
          <div className="flex items-center gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  category === cat
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                    : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="calque-segment-track flex items-center bg-[var(--velum-surface-muted)]">
            {[
              { id: 'default' as const, label: 'Auto' },
              { id: 'desktop' as const, label: 'Desktop', icon: Monitor },
              { id: 'tablet' as const, label: 'Tablet', icon: Tablet },
              { id: 'mobile' as const, label: 'Mobile', icon: Smartphone },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPresetOverride(opt.id)}
                className={`calque-segment-btn flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                  presetOverride === opt.id
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {opt.icon && <opt.icon className="h-3 w-3" />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid flex-1 auto-rows-max grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((tpl) => {
            const targetPreset = presetOverride === 'default' ? tpl.preset : presetOverride;
            const spec = DEVICE_PRESETS[targetPreset];
            const pad = 24;
            const gap = targetPreset === 'mobile' ? 12 : 16;
            const rawNodes: FrameNode[] = tpl.buildNodes(tokens).map((def, idx) => ({
              ...def,
              id: `pv_${tpl.id}_${idx}`,
              x: pad,
              y: pad + idx * 72,
            }));
            const laidOut = applyNestedLayoutToArtboard({
              id: `pv_${tpl.id}`,
              name: tpl.name,
              preset: targetPreset,
              x: 0,
              y: 0,
              width: spec.width,
              height: spec.height,
              layoutMode: tpl.layoutMode,
              gridColumns: tpl.gridColumns,
              gap,
              padding: pad,
              nodes: rawNodes,
            });
            const nodes = laidOut.nodes;
            return (
              <div
                key={tpl.id}
                className="group flex flex-col overflow-hidden rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] transition-colors hover:border-[var(--velum-accent-brand)]"
              >
                {/* Live proportionally scaled miniature wireframe preview */}
                <div
                  className="flex h-[126px] shrink-0 items-center justify-center p-2.5"
                  style={{ background: palette.surfaceAlt, borderBottom: `1px solid ${palette.border}` }}
                >
                  {renderTemplateWireframe(tpl, targetPreset, nodes, palette, tokens.radiusScale)}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <h3 className="truncate text-[12.5px] font-semibold text-[var(--velum-ink)]">
                        {tpl.name}
                      </h3>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--velum-ink-muted)]">
                        {tpl.preset}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--velum-ink-muted)]">
                      {tpl.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onInsert(tpl.id, presetOverride === 'default' ? undefined : targetPreset);
                      onClose();
                    }}
                    className="calque-btn-secondary flex w-full items-center justify-center gap-1.5 py-1.5 text-[11.5px] font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Insert as {targetPreset}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
