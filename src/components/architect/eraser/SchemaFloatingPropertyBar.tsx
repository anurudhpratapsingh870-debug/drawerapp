import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Code2,
  Copy,
  Layers,
  MoreHorizontal,
  Spline,
  Trash2,
  Type,
} from 'lucide-react';
import type { ArrowRouting, ExcalidrawElement, StrokeStyle } from '../../../types/excalidraw';
import {
  IDENTITY_COLOR_NAMES,
  deriveDiagramSurface,
  type DiagramFillVariant,
  type DiagramStyleMode,
} from '../../../utils/schemaColorEngine';
import { IconGlyph, IconPicker, type CustomUploadedIcon } from '../../../../packages/icons/src';

export interface SchemaFloatingPropertyBarProps {
  selected: ExcalidrawElement | null;
  theme: 'light' | 'dark';
  customIcons?: CustomUploadedIcon[];
  onPatch: (patch: Partial<ExcalidrawElement>, label?: string) => void;
  onEditErdTable?: (el: ExcalidrawElement) => void;
  onOpenCode?: () => void;
  onOpenVerify?: () => void;
  onConvertFreeform?: () => void;
  onRunBlastRadius?: (elementId: string) => void;
  onSendImageToAi?: (el: ExcalidrawElement) => void;
  onUploadCustomIcon?: (name: string, rawSvg: string) => Promise<{ ok: boolean; error?: string }>;
  onAutoLayout?: (dir: 'horizontal' | 'vertical') => void;
  onResetLayout?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onBringToFront?: () => void;
  onSendToBack?: () => void;
}

/**
 * Eraser.io Floating Contextual Property Bar (`38px`, `8px` radius, `--shadow-float`).
 * Stays completely hidden when nothing is selected so empty canvas remains ~92% open.
 */
export function SchemaFloatingPropertyBar({
  selected,
  theme,
  customIcons = [],
  onPatch,
  onEditErdTable,
  onOpenCode,
  onOpenVerify,
  onConvertFreeform,
  onRunBlastRadius,
  onSendImageToAi,
  onUploadCustomIcon,
  onAutoLayout,
  onResetLayout,
  onDuplicate,
  onDelete,
  onBringToFront,
  onSendToBack,
}: SchemaFloatingPropertyBarProps) {
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [swatchOpen, setSwatchOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [lastIdentityColor, setLastIdentityColor] = useState<string>('white');
  const [activeVariant, setActiveVariant] = useState<DiagramFillVariant>('pastel');
  const [colorTarget, setColorTarget] = useState<'both' | 'border'>('both');
  const [hexDraft, setHexDraft] = useState<string>('#FFFFFF');
  const iconPopoverRef = useRef<HTMLDivElement | null>(null);
  const swatchPopoverRef = useRef<HTMLDivElement | null>(null);
  const [iconShiftX, setIconShiftX] = useState(0);
  const [swatchShiftX, setSwatchShiftX] = useState(0);

  // Clamp floating popovers inside viewport [12px, innerWidth - 12px] so right edge never clips.
  useEffect(() => {
    if (!iconPickerOpen) {
      setIconShiftX(0);
      return;
    }
    const clamp = () => {
      const el = iconPopoverRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = 12;
      let delta = 0;
      if (rect.right > window.innerWidth - pad) delta = window.innerWidth - pad - rect.right;
      else if (rect.left < pad) delta = pad - rect.left;
      if (delta !== 0) setIconShiftX((prev) => prev + delta);
    };
    const id = window.requestAnimationFrame(clamp);
    window.addEventListener('resize', clamp);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('resize', clamp);
    };
  }, [iconPickerOpen]);

  useEffect(() => {
    if (!swatchOpen) {
      setSwatchShiftX(0);
      return;
    }
    const clamp = () => {
      const el = swatchPopoverRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = 12;
      let delta = 0;
      if (rect.right > window.innerWidth - pad) delta = window.innerWidth - pad - rect.right;
      else if (rect.left < pad) delta = pad - rect.left;
      if (delta !== 0) setSwatchShiftX((prev) => prev + delta);
    };
    const id = window.requestAnimationFrame(clamp);
    window.addEventListener('resize', clamp);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('resize', clamp);
    };
  }, [swatchOpen]);

  useEffect(() => {
    const bg = (selected?.backgroundColor || '').trim().toLowerCase();
    if (!bg || bg === 'transparent') {
      setLastIdentityColor('white');
      setActiveVariant(bg === 'transparent' ? 'outline' : 'pastel');
      setHexDraft(selected?.strokeColor || '#FFFFFF');
    } else if (bg === '#fff' || bg === '#ffffff' || bg === '#fcfbf9') {
      setLastIdentityColor('white');
      setActiveVariant('pastel');
      setHexDraft('#FFFFFF');
    } else if (bg.includes('e8e8ea') || bg.includes('eceef2') || bg === '#171717' || bg === '#18181b') {
      setLastIdentityColor('black');
      setActiveVariant(bg === '#171717' || bg === '#18181b' ? 'bold' : 'pastel');
      setHexDraft(bg.startsWith('#') ? bg : '#18181B');
    } else if (selected?.strokeColor) {
      setLastIdentityColor(selected.strokeColor);
      setHexDraft(bg.startsWith('#') ? bg : selected.strokeColor);
    }
  }, [selected?.id]);

  const closeAllMenus = () => {
    setIconPickerOpen(false);
    setSwatchOpen(false);
    setRouteOpen(false);
    setTypeOpen(false);
    setMoreOpen(false);
  };

  if (!selected) return null;

  const isConnector = selected.type === 'arrow' || selected.type === 'line';
  const isImage = selected.type === 'image';
  const isErd = selected.type === 'table' || selected.shapeVariant === 'erd-table';
  const isFrame = selected.type === 'frame';

  const applyIdentityColor = (name: string, variant: DiagramFillVariant = activeVariant, styleMode: DiagramStyleMode = 'shadow') => {
    setLastIdentityColor(name);
    setActiveVariant(variant);
    const surface = deriveDiagramSurface(name, { variant, theme, styleMode });
    if (name.startsWith('#')) setHexDraft(name);
    if (colorTarget === 'border') {
      onPatch({ strokeColor: surface.border, strokeWidth: surface.strokeWidth }, `Border ${name}`);
      return;
    }
    onPatch(
      {
        backgroundColor: isFrame ? surface.groupFill : surface.shapeFill,
        strokeColor: surface.border,
        textColor: surface.text,
        strokeWidth: surface.strokeWidth,
      },
      `Color ${name} (${variant})`
    );
  };

  return (
    <div
      data-testid="schema-floating-property-bar"
      onPointerDown={(e) => e.stopPropagation()}
      className="oc-floating-paper relative pointer-events-auto inline-flex items-center gap-1.5 h-11 !rounded-[10px] px-2 text-[13px] text-[var(--velum-ink)] select-none z-40"
    >
      {/* Connector Controls (compact Eraser dropdown pills) */}
      {isConnector && (
        <>
          <div className="relative">
            <button
              type="button"
              data-testid="inspector-route-btn"
              onClick={() => {
                const next = !routeOpen;
                closeAllMenus();
                setRouteOpen(next);
              }}
              className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 text-[11.5px] font-medium capitalize text-[var(--velum-ink)] cursor-pointer"
            >
              <Spline className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              <span>{selected.arrowRouting || 'elbow'}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>
            {routeOpen && (
              <div className="oc-popover-panel absolute bottom-full mb-2 left-0 w-44 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-lg p-1.5 space-y-1.5 z-50">
                <div className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">Routing</div>
                <div className="grid grid-cols-3 gap-0.5">
                  {(['elbow', 'curved', 'straight'] as ArrowRouting[]).map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => { onPatch({ arrowRouting: rt }, `Route ${rt}`); setRouteOpen(false); }}
                      className={`h-6.5 rounded-[5px] text-[10.5px] font-medium capitalize cursor-pointer ${
                        (selected.arrowRouting || 'elbow') === rt
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {rt}
                    </button>
                  ))}
                </div>
                <div className="h-px bg-[var(--velum-border)]" />
                <div className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">Stroke</div>
                <div className="grid grid-cols-3 gap-0.5" role="group" aria-label="Line style">
                  {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      data-testid={`inspector-stroke-${st}`}
                      onClick={() => { onPatch({ strokeStyle: st }, `Line ${st}`); setRouteOpen(false); }}
                      className={`h-6.5 rounded-[5px] text-[10.5px] font-medium capitalize cursor-pointer ${
                        (selected.strokeStyle || 'solid') === st
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="h-px bg-[var(--velum-border)]" />
                <div className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">Cardinality</div>
                <div className="grid grid-cols-3 gap-0.5">
                  {([
                    { id: '1:1', s: 'one-mandatory', e: 'one-mandatory' },
                    { id: '1:N', s: 'one-mandatory', e: 'many-mandatory' },
                    { id: 'N:M', s: 'many-mandatory', e: 'many-mandatory' },
                  ] as const).map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        onPatch({ startArrowhead: card.s, endArrowhead: card.e }, `Cardinality ${card.id}`);
                        setRouteOpen(false);
                      }}
                      className={`h-6.5 rounded-[5px] font-mono text-[10.5px] font-semibold cursor-pointer ${
                        selected.startArrowhead === card.s && selected.endArrowhead === card.e
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {card.id}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
          <input
            type="text"
            aria-label="Connector label"
            value={selected.text || ''}
            placeholder="Label..."
            onChange={(e) => onPatch({ text: e.target.value }, 'Connector Label')}
            className="w-28 h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-transparent focus:border-[var(--velum-accent)] font-mono text-[12px] text-[var(--velum-ink)] focus:outline-none"
          />
          {onDelete && (
            <button
              type="button"
              title="Delete connector"
              aria-label="Delete connector"
              onClick={onDelete}
              className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-rose-500 hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </>
      )}

      {/* Image Element Controls */}
      {isImage && (
        <>
          <span className="px-1.5 text-[12px] font-medium text-[var(--velum-ink-muted)]">Image</span>
          <label className="inline-flex items-center gap-1.5 text-[12px] px-1">
            <span className="text-[var(--velum-ink-muted)]">Opacity</span>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(selected.opacity ?? 100)}
              onChange={(e) => onPatch({ opacity: Number(e.target.value) }, 'Image Opacity')}
              className="w-16 accent-[var(--velum-accent)]"
            />
          </label>
          <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
          <button
            type="button"
            onClick={() =>
              onPatch({ strokeWidth: (selected.strokeWidth || 0) > 0 ? 0 : 1.5 }, 'Toggle Image Border')
            }
            className={`h-6.5 px-2.5 rounded-full text-[12px] cursor-pointer ${
              (selected.strokeWidth || 0) > 0
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            Border
          </button>
          <button
            type="button"
            onClick={() =>
              onPatch(
                { roundness: !selected.roundness },
                'Toggle Corner Radius'
              )
            }
            className="h-6.5 px-2.5 rounded-full text-[12px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            Radius
          </button>
          {onSendImageToAi && (
            <button
              type="button"
              onClick={() => onSendImageToAi(selected)}
              className="h-6.5 px-3 rounded-full bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-medium cursor-pointer whitespace-nowrap"
            >
              Send to AI
            </button>
          )}
        </>
      )}

      {/* Shape / Service / Group / ERD Controls — contextual single-element actions only */}
      {!isConnector && !isImage && (
        <>
          {/* Quick Role / Subtitle Edit */}
          <input
            type="text"
            aria-label="Element title"
            value={selected.text?.split('\n')[0] || ''}
            onChange={(e) => onPatch({ text: e.target.value }, 'Rename')}
            placeholder="Label"
            className="w-28 sm:w-36 h-7 px-2.5 rounded-[6px] bg-transparent hover:bg-[var(--velum-surface-muted)] focus:bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] focus:border-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] focus:outline-none"
          />

          {/* Flow Direction arrows */}
          {onAutoLayout && (
            <div className="hidden sm:flex items-center gap-0.5" role="group" aria-label="Flow direction">
              <button
                type="button"
                title="Arrange left to right"
                aria-label="Arrange left to right"
                onClick={() => onAutoLayout('horizontal')}
                className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Arrange top to bottom"
                aria-label="Arrange top to bottom"
                onClick={() => onAutoLayout('vertical')}
                className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

          {/* Identity Color Swatch Trigger */}
          <div className="relative">
            <button
              type="button"
              title="Color & Surface Style"
              aria-label="Color and surface style"
              onClick={() => {
                const next = !swatchOpen;
                closeAllMenus();
                setSwatchOpen(next);
              }}
              className="h-8 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span
                className="w-4 h-4 rounded-full border border-[var(--velum-border-strong)]"
                style={{ backgroundColor: selected.backgroundColor || '#FFFFFF' }}
              />
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {swatchOpen && (
              <div
                ref={swatchPopoverRef}
                data-testid="inspector-swatch-popover"
                style={{
                  maxWidth: 'calc(100vw - 24px)',
                  transform: swatchShiftX ? `translateX(${swatchShiftX}px)` : undefined,
                }}
                className="oc-floating-paper oc-popover-panel absolute bottom-full mb-2.5 left-0 w-72 !rounded-[12px] p-3.5 space-y-3 z-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--velum-ink)]">Node color</span>
                  <div className="inline-flex rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-0.5">
                    {(['both', 'border'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setColorTarget(mode)}
                        className={`h-6 px-2 rounded-[4px] text-[12px] font-medium cursor-pointer transition-colors ${
                          colorTarget === mode
                            ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                            : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {mode === 'both' ? 'Fill + Border' : 'Border'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Neutrals</div>
                  <div className="flex items-center gap-2">
                    {(['white', 'gray', 'black'] as const).map((cname) => {
                      const preview = deriveDiagramSurface(cname, { variant: 'pastel', theme });
                      const isActive = lastIdentityColor === cname;
                      return (
                        <button
                          key={cname}
                          type="button"
                          title={cname === 'white' ? 'Pure White (#FFFFFF)' : cname}
                          aria-label={`Set color ${cname}`}
                          onClick={() => applyIdentityColor(cname, activeVariant, 'shadow')}
                          className={`w-7 h-7 rounded-full border cursor-pointer hover:scale-105 transition-transform ${
                            isActive ? 'ring-2 ring-[var(--velum-accent)] ring-offset-1' : ''
                          }`}
                          style={{ backgroundColor: preview.shapeFill, borderColor: preview.border }}
                        />
                      );
                    })}
                    <button
                      type="button"
                      title="Transparent fill"
                      aria-label="Set transparent fill"
                      onClick={() => {
                        setActiveVariant('outline');
                        onPatch({ backgroundColor: 'transparent' }, 'Transparent fill');
                      }}
                      className="w-7 h-7 rounded-full border border-dashed border-[var(--velum-border-strong)] bg-transparent text-[12px] font-bold text-[var(--velum-ink-muted)] cursor-pointer hover:scale-105 transition-transform"
                    >
                      ∅
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Muted accents</div>
                  <div className="grid grid-cols-4 gap-2">
                    {IDENTITY_COLOR_NAMES.filter((c) => c !== 'white' && c !== 'gray' && c !== 'black').map((cname) => {
                      const preview = deriveDiagramSurface(cname, { variant: activeVariant === 'outline' ? 'pastel' : activeVariant, theme });
                      const isActive = lastIdentityColor === cname;
                      return (
                        <button
                          key={cname}
                          type="button"
                          title={cname}
                          aria-label={`Set color ${cname}`}
                          onClick={() => applyIdentityColor(cname, activeVariant, 'shadow')}
                          className={`h-7 rounded-[6px] border text-[12px] font-medium capitalize cursor-pointer hover:opacity-90 transition-opacity ${
                            isActive ? 'ring-2 ring-[var(--velum-accent)] ring-offset-1' : ''
                          }`}
                          style={{
                            backgroundColor: preview.shapeFill,
                            borderColor: preview.border,
                            color: preview.text,
                          }}
                        >
                          {cname === 'lightblue' ? 'Sky' : cname}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-1 pt-2 border-t border-[var(--velum-border)]">
                  {(['pastel', 'bold', 'outline'] as DiagramFillVariant[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      data-testid={`inspector-variant-${v}`}
                      aria-pressed={activeVariant === v}
                      onClick={() => applyIdentityColor(lastIdentityColor, v, 'shadow')}
                      className={`flex-1 h-7 rounded-[6px] text-[12px] font-medium capitalize cursor-pointer transition-colors ${
                        activeVariant === v
                          ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] hover:bg-[var(--velum-accent-soft)]'
                      }`}
                    >
                      {v === 'pastel' ? 'Tint' : v}
                    </button>
                  ))}
                </div>

                <form
                  className="flex items-center gap-2 pt-2 border-t border-[var(--velum-border)]"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = hexDraft.trim().startsWith('#') ? hexDraft.trim() : `#${hexDraft.trim()}`;
                    if (/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(clean)) {
                      applyIdentityColor(clean, activeVariant, 'shadow');
                    }
                  }}
                >
                  <span
                    className="w-6 h-6 rounded-[5px] border border-[var(--velum-border-strong)] shrink-0"
                    style={{ backgroundColor: /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(hexDraft.trim()) ? hexDraft.trim() : '#ffffff' }}
                  />
                  <input
                    type="text"
                    aria-label="Custom hex color"
                    value={hexDraft}
                    onChange={(e) => setHexDraft(e.target.value)}
                    placeholder="#FFFFFF"
                    className="flex-1 min-w-0 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[12px] text-[var(--velum-ink)]"
                  />
                  <button
                    type="submit"
                    className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer hover:bg-[var(--velum-surface-muted)]"
                  >
                    Apply
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Compact Typography & Size (`T ▾`) dropdown matching Eraser step_66 */}
          <div className="relative">
            <button
              type="button"
              data-testid="inspector-type-btn"
              title="Typography & Size"
              aria-label="Typography and text size"
              onClick={() => {
                const next = !typeOpen;
                closeAllMenus();
                setTypeOpen(next);
              }}
              className="h-7 px-2 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer"
            >
              <Type className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              <span className="hidden md:inline text-[12px] text-[var(--velum-ink-secondary)]">
                {(selected.fontSize || 16) <= 14 ? 'Small' : (selected.fontSize || 16) >= 20 ? 'Large' : 'Medium'}
              </span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>
            {typeOpen && (
              <div className="oc-popover-panel absolute bottom-full mb-2 left-0 w-44 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-lg p-1.5 space-y-1.5 z-50">
                <div className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">Font</div>
                <div className="grid grid-cols-3 gap-0.5" role="group" aria-label="Typography">
                  {([
                    { id: 2, label: 'Clean' },
                    { id: 1, label: 'Rough' },
                    { id: 3, label: 'Mono' },
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`inspector-font-${f.label.toLowerCase()}`}
                      onClick={() => { onPatch({ fontFamily: f.id }, `Font ${f.label}`); setTypeOpen(false); }}
                      className={`h-6.5 rounded-[5px] text-[10.5px] cursor-pointer ${
                        (selected.fontFamily || 2) === f.id
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="h-px bg-[var(--velum-border)]" />
                <div className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">Size</div>
                <div className="grid grid-cols-3 gap-0.5" role="group" aria-label="Text size">
                  {([
                    { px: 13, label: 'S' },
                    { px: 16, label: 'M' },
                    { px: 22, label: 'L' },
                  ] as const).map((sz) => (
                    <button
                      key={sz.label}
                      type="button"
                      data-testid={`inspector-size-${sz.label.toLowerCase()}`}
                      onClick={() => { onPatch({ fontSize: sz.px }, `Text size ${sz.label}`); setTypeOpen(false); }}
                      className={`h-6.5 rounded-[5px] text-[10.5px] font-mono cursor-pointer ${
                        Math.round(selected.fontSize || 16) === sz.px
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 8-Pack Icon Picker Trigger */}
          {!isErd && (
            <div className="relative">
              <button
                type="button"
                title="Change Service Icon (8 packs + Custom)"
                onClick={() => {
                  const next = !iconPickerOpen;
                  closeAllMenus();
                  setIconPickerOpen(next);
                }}
                className="h-7 px-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"
              >
                <IconGlyph
                  name={selected.iconKey || 'server'}
                  size={15}
                  theme={theme}
                  customIcons={customIcons}
                />
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>
              {iconPickerOpen && (
                <div
                  ref={iconPopoverRef}
                  data-testid="inspector-icon-picker-anchor"
                  style={{
                    maxWidth: 'calc(100vw - 24px)',
                    transform: iconShiftX ? `translateX(${iconShiftX}px)` : undefined,
                  }}
                  className="absolute bottom-full mb-2.5 right-0 overflow-hidden rounded-[12px] z-50"
                >
                  <IconPicker
                    open={iconPickerOpen}
                    theme={theme}
                    selectedKey={selected.iconKey}
                    customIcons={customIcons}
                    onUploadCustomIcon={onUploadCustomIcon}
                    onSelect={(key) => {
                      onPatch({ iconKey: key as ExcalidrawElement['iconKey'] }, `Icon ${key}`);
                      setIconPickerOpen(false);
                    }}
                    onClose={() => setIconPickerOpen(false)}
                  />
                </div>
              )}
            </div>
          )}

          {/* ERD Edit Action */}
          {isErd && onEditErdTable && (
            <button
              type="button"
              onClick={() => onEditErdTable(selected)}
              className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[12px] font-semibold cursor-pointer"
            >
              Edit Columns
            </button>
          )}

          {onOpenCode && (
            <button
              type="button"
              data-testid="inspector-open-code-btn"
              title="Open Diagram-as-Code"
              aria-label="Open Diagram-as-Code"
              onClick={onOpenCode}
              className="w-7 h-7 rounded-[6px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer inline-flex items-center justify-center"
            >
              <Code2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* More (...) Overflow Menu */}
          <div className="relative">
            <button
              type="button"
              data-testid="inspector-more-btn"
              aria-label="More element actions"
              aria-expanded={moreOpen}
              onClick={() => {
                const next = !moreOpen;
                closeAllMenus();
                setMoreOpen(next);
              }}
              className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {moreOpen && (
              <div
                data-testid="inspector-more-menu"
                className="oc-popover-panel absolute bottom-full mb-2 right-0 w-48 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-lg p-1 text-[12px] z-50"
              >
                {onOpenVerify && (
                  <button
                    type="button"
                    onClick={() => { onOpenVerify(); setMoreOpen(false); }}
                    className="w-full h-7.5 px-2.5 rounded-[6px] text-left font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer flex items-center gap-2"
                  >
                    <span>Verify Diagram</span>
                  </button>
                )}
                {onRunBlastRadius && (
                  <button
                    type="button"
                    onClick={() => { onRunBlastRadius(selected.id); setMoreOpen(false); }}
                    className="w-full h-7.5 px-2.5 rounded-[6px] text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer flex items-center gap-2"
                  >
                    <Layers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                    <span>Impact Analysis</span>
                  </button>
                )}
                {onConvertFreeform && (
                  <button
                    type="button"
                    onClick={() => { onConvertFreeform(); setMoreOpen(false); }}
                    className="w-full h-7.5 px-2.5 rounded-[6px] text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    Convert to Freeform
                  </button>
                )}
                {onDuplicate && (
                  <button
                    type="button"
                    onClick={() => { onDuplicate(); setMoreOpen(false); }}
                    className="w-full h-7.5 px-2.5 rounded-[6px] text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer flex items-center gap-2"
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                    <span>Duplicate</span>
                  </button>
                )}
                {onBringToFront && (
                  <button
                    type="button"
                    onClick={() => { onBringToFront(); setMoreOpen(false); }}
                    className="w-full h-7.5 px-2.5 rounded-[6px] text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    Bring to Front
                  </button>
                )}
                {onSendToBack && (
                  <button
                    type="button"
                    onClick={() => { onSendToBack(); setMoreOpen(false); }}
                    className="w-full h-7.5 px-2.5 rounded-[6px] text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                  >
                    Send to Back
                  </button>
                )}
                {onDelete && (
                  <>
                    <div className="h-px bg-[var(--velum-border)] my-1" />
                    <button
                      type="button"
                      onClick={() => { onDelete(); setMoreOpen(false); }}
                      className="w-full h-7.5 px-2.5 rounded-[6px] text-left text-rose-500 hover:bg-rose-500/10 cursor-pointer flex items-center gap-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
