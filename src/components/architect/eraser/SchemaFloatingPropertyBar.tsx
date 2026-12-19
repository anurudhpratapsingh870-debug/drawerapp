import React, { useState } from 'react';
import type { ArrowRouting, ExcalidrawElement } from '../../../types/excalidraw';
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
}: SchemaFloatingPropertyBarProps) {
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [swatchOpen, setSwatchOpen] = useState(false);

  if (!selected) return null;

  const isConnector = selected.type === 'arrow' || selected.type === 'line';
  const isImage = selected.type === 'image';
  const isErd = selected.type === 'table' || selected.shapeVariant === 'erd-table';
  const isFrame = selected.type === 'frame';

  const applyIdentityColor = (name: string, variant: DiagramFillVariant = 'pastel', styleMode: DiagramStyleMode = 'shadow') => {
    const surface = deriveDiagramSurface(name, { variant, theme, styleMode });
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
      style={{
        height: 38,
        borderRadius: 8,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
        boxShadow: 'var(--shadow-float)',
      }}
      className="relative pointer-events-auto inline-flex items-center gap-1 px-1.5 text-[12px] text-[var(--text-primary)] select-none z-40"
    >
      {/* Connector Controls */}
      {isConnector && (
        <>
          <div className="flex items-center gap-0.5 bg-[var(--bg-subtle)] p-0.5 rounded-[5px]">
            {(['elbow', 'curved', 'straight'] as ArrowRouting[]).map((rt) => (
              <button
                key={rt}
                type="button"
                onClick={() => onPatch({ arrowRouting: rt }, `Route ${rt}`)}
                className={`h-6 px-2 rounded-[3px] text-[11px] font-medium capitalize cursor-pointer ${
                  (selected.arrowRouting || 'elbow') === rt
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {rt}
              </button>
            ))}
          </div>
          <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />
          {([
            { id: '1:1', s: 'one-mandatory', e: 'one-mandatory' },
            { id: '1:N', s: 'one-mandatory', e: 'many-mandatory' },
            { id: 'N:M', s: 'many-mandatory', e: 'many-mandatory' },
          ] as const).map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() =>
                onPatch({ startArrowhead: card.s, endArrowhead: card.e }, `Cardinality ${card.id}`)
              }
              className={`h-6 px-1.5 rounded-[3px] font-mono text-[11px] font-semibold cursor-pointer ${
                selected.startArrowhead === card.s && selected.endArrowhead === card.e
                  ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {card.id}
            </button>
          ))}
          <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />
          <input
            type="text"
            value={selected.text || ''}
            placeholder="Protocol label..."
            onChange={(e) => onPatch({ text: e.target.value }, 'Connector Label')}
            className="w-28 h-6 px-2 rounded-[5px] bg-[var(--bg-subtle)] border border-transparent focus:border-[var(--accent-blue)] font-mono text-[11px] text-[var(--text-primary)] focus:outline-none"
          />
        </>
      )}

      {/* Image Element Controls */}
      {isImage && (
        <>
          <span className="px-1.5 text-[11px] font-medium text-[var(--text-muted)]">Image</span>
          <label className="inline-flex items-center gap-1.5 text-[11px] px-1">
            <span className="text-[var(--text-muted)]">Opacity</span>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(selected.opacity ?? 100)}
              onChange={(e) => onPatch({ opacity: Number(e.target.value) }, 'Image Opacity')}
              className="w-16 accent-[var(--accent-blue)]"
            />
          </label>
          <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />
          <button
            type="button"
            onClick={() =>
              onPatch({ strokeWidth: (selected.strokeWidth || 0) > 0 ? 0 : 1.5 }, 'Toggle Image Border')
            }
            className={`h-6 px-2 rounded-[5px] text-[11px] cursor-pointer ${
              (selected.strokeWidth || 0) > 0
                ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-medium'
                : 'text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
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
            className="h-6 px-2 rounded-[5px] text-[11px] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Radius
          </button>
          {onSendImageToAi && (
            <button
              type="button"
              onClick={() => onSendImageToAi(selected)}
              className="h-6 px-2.5 rounded-[5px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11px] font-medium cursor-pointer whitespace-nowrap"
            >
              Send to AI
            </button>
          )}
        </>
      )}

      {/* Shape / Service / Group / ERD Controls */}
      {!isConnector && !isImage && (
        <>
          {/* Identity Color Swatch Trigger */}
          <div className="relative">
            <button
              type="button"
              title="Identity Color & Surface Style"
              onClick={() => {
                setSwatchOpen((v) => !v);
                setIconPickerOpen(false);
              }}
              className="h-6.5 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1 cursor-pointer"
            >
              <span
                className="w-4 h-4 rounded-[3px] border border-[var(--border-default)]"
                style={{ backgroundColor: selected.backgroundColor || 'var(--bg-surface)' }}
              />
              <span
                className="w-2.5 h-2.5 rounded-[2px] border"
                style={{ borderColor: selected.strokeColor || 'var(--border-strong)' }}
              />
            </button>

            {swatchOpen && (
              <div
                style={{
                  borderRadius: 12,
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  boxShadow: 'var(--shadow-popover)',
                }}
                className="absolute bottom-full mb-2 left-0 w-56 p-2.5 space-y-2.5 z-50"
              >
                <div className="grid grid-cols-6 gap-1">
                  {IDENTITY_COLOR_NAMES.map((cname) => {
                    const preview = deriveDiagramSurface(cname, { variant: 'pastel', theme });
                    return (
                      <button
                        key={cname}
                        type="button"
                        title={cname}
                        onClick={() => applyIdentityColor(cname, 'pastel', 'shadow')}
                        className="w-7 h-7 rounded-[3px] border cursor-pointer hover:scale-105 transition-transform"
                        style={{ backgroundColor: preview.shapeFill, borderColor: preview.border }}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center gap-1 pt-1 border-t border-[var(--border-hairline)]">
                  {(['pastel', 'bold', 'outline'] as DiagramFillVariant[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => applyIdentityColor(selected.strokeColor || 'blue', v, 'shadow')}
                      className="flex-1 h-6 rounded-[5px] bg-[var(--bg-subtle)] hover:bg-[var(--accent-blue-soft)] hover:text-[var(--accent-blue)] text-[11px] font-medium capitalize cursor-pointer"
                    >
                      {v}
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
                  setIconPickerOpen((v) => !v);
                  setSwatchOpen(false);
                }}
                className="h-6.5 px-1.5 rounded-[5px] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1 cursor-pointer"
              >
                <IconGlyph
                  name={selected.iconKey || 'server'}
                  size={15}
                  theme={theme}
                  customIcons={customIcons}
                />
                <span className="text-[11px] text-[var(--text-variant)]">Icon</span>
              </button>
              {iconPickerOpen && (
                <div className="absolute bottom-full mb-2 left-0 z-50">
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
              className="h-6.5 px-2 rounded-[5px] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] text-[11px] font-semibold cursor-pointer"
            >
              Edit Columns
            </button>
          )}

          <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />

          {/* Quick Role / Subtitle Edit */}
          <input
            type="text"
            value={selected.text?.split('\n')[0] || ''}
            onChange={(e) => onPatch({ text: e.target.value }, 'Rename')}
            placeholder="Label"
            className="w-28 h-6 px-2 rounded-[5px] bg-[var(--bg-subtle)] border border-transparent focus:border-[var(--accent-blue)] text-[11.5px] font-medium text-[var(--text-primary)] focus:outline-none"
          />

          <div className="w-px h-4 bg-[var(--border-hairline)] mx-0.5" />

          {onRunBlastRadius && (
            <button
              type="button"
              onClick={() => onRunBlastRadius(selected.id)}
              className="h-6.5 px-2 rounded-[5px] text-[11px] font-medium text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              Impact
            </button>
          )}
          {onOpenCode && (
            <button
              type="button"
              onClick={onOpenCode}
              className="h-6.5 px-2 rounded-[5px] text-[11px] font-medium text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
            >
              Edit Code
            </button>
          )}
          {onConvertFreeform && (
            <button
              type="button"
              onClick={onConvertFreeform}
              className="h-6.5 px-2 rounded-[5px] text-[11px] font-medium text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
            >
              Freeform
            </button>
          )}
          {onOpenVerify && (
            <button
              type="button"
              onClick={onOpenVerify}
              className="h-6.5 px-2 rounded-[5px] text-[11px] font-semibold bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              Verify
            </button>
          )}
        </>
      )}
    </div>
  );
}
