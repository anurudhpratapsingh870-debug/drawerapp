import React, { useId, useRef } from 'react';

export type SchemaBackgroundMode =
  | 'dots'
  | 'line'
  | 'graph'
  | 'solid'
  | 'paper'
  | 'image';

export interface SchemaBackgroundConfig {
  mode: SchemaBackgroundMode;
  solidTint?: string;
  imageUrl?: string;
  imageOpacity?: number; // 0.1 - 1
  imageFit?: 'contain' | 'cover' | 'tile';
  imageLocked?: boolean;
  dimInDarkMode?: boolean;
  includeInExport?: boolean;
}

export const DEFAULT_SCHEMA_BACKGROUND: SchemaBackgroundConfig = {
  mode: 'dots',
  imageOpacity: 0.35,
  imageFit: 'contain',
  imageLocked: true,
  dimInDarkMode: true,
  includeInExport: true,
};

/**
 * Computes zoom-adaptive grid pitch so lines/dots never turn into noise
 * from 10% to 800% zoom (`20 -> 40 -> 80px` stepping when zoomed out).
 */
export function computeAdaptivePitch(basePitch: number, zoomPct: number): number {
  const z = Math.max(0.1, zoomPct / 100);
  if (z < 0.25) return basePitch * 4;
  if (z < 0.5) return basePitch * 2;
  return basePitch;
}

export interface SchemaCanvasBackgroundProps {
  config: SchemaBackgroundConfig;
  zoomPct?: number;
  offsetX?: number;
  offsetY?: number;
  theme?: 'light' | 'dark';
}

export function SchemaCanvasBackground({
  config,
  zoomPct = 100,
  offsetX = 0,
  offsetY = 0,
  theme = 'light',
}: SchemaCanvasBackgroundProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scale = Math.max(0.1, zoomPct / 100);

  if (config.mode === 'solid') {
    return (
      <div
        aria-hidden="true"
        data-testid="schema-bg-solid"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundColor: config.solidTint || 'var(--bg-page)' }}
      />
    );
  }

  const basePitch = config.mode === 'line' ? 24 : 20;
  const pitch = computeAdaptivePitch(basePitch, zoomPct) * scale;
  const majorPitch = pitch * 5;
  const patX = ((offsetX % majorPitch) + majorPitch) % majorPitch;
  const patY = ((offsetY % majorPitch) + majorPitch) % majorPitch;

  return (
    <div
      aria-hidden="true"
      data-testid={`schema-bg-${config.mode}`}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ backgroundColor: config.solidTint || 'var(--bg-page)' }}
    >
      {/* Dot / Line / Graph Vector Pattern */}
      {(config.mode === 'dots' || config.mode === 'line' || config.mode === 'graph') && (
        <svg className="absolute inset-0 w-full h-full">
          <defs>
            {config.mode === 'dots' && (
              <pattern
                id={`er_dot_${uid}`}
                width={pitch}
                height={pitch}
                x={patX}
                y={patY}
                patternUnits="userSpaceOnUse"
              >
                <circle cx={pitch / 2} cy={pitch / 2} r={1.25} fill="var(--bg-canvas-dot)" />
              </pattern>
            )}
            {config.mode === 'line' && (
              <pattern
                id={`er_line_${uid}`}
                width={pitch}
                height={pitch}
                x={patX}
                y={patY}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${pitch} 0 L 0 0 0 ${pitch}`}
                  fill="none"
                  stroke="var(--bg-canvas-line)"
                  strokeWidth={1}
                />
              </pattern>
            )}
            {config.mode === 'graph' && (
              <>
                <pattern
                  id={`er_sub_${uid}`}
                  width={pitch}
                  height={pitch}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${pitch} 0 L 0 0 0 ${pitch}`}
                    fill="none"
                    stroke="var(--bg-canvas-line)"
                    strokeWidth={0.75}
                  />
                </pattern>
                <pattern
                  id={`er_maj_${uid}`}
                  width={majorPitch}
                  height={majorPitch}
                  x={patX}
                  y={patY}
                  patternUnits="userSpaceOnUse"
                >
                  <rect width={majorPitch} height={majorPitch} fill={`url(#er_sub_${uid})`} />
                  <path
                    d={`M ${majorPitch} 0 L 0 0 0 ${majorPitch}`}
                    fill="none"
                    stroke="var(--bg-canvas-line-major)"
                    strokeWidth={1}
                  />
                </pattern>
              </>
            )}
          </defs>
          <rect
            width="100%"
            height="100%"
            fill={
              config.mode === 'dots'
                ? `url(#er_dot_${uid})`
                : config.mode === 'line'
                ? `url(#er_line_${uid})`
                : `url(#er_maj_${uid})`
            }
          />
        </svg>
      )}

      {/* Subtle 2.5% Paper Grain Sketchbook Texture */}
      {config.mode === 'paper' && (
        <svg className="absolute inset-0 w-full h-full opacity-[0.045] dark:opacity-[0.06]">
          <defs>
            <filter id={`er_paper_${uid}`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect width="100%" height="100%" filter={`url(#er_paper_${uid})`} />
        </svg>
      )}

      {/* Custom Backdrop Image */}
      {config.mode === 'image' && config.imageUrl && (
        <div
          className="absolute inset-0"
          style={{
            opacity: config.imageOpacity ?? 0.35,
            filter: theme === 'dark' && config.dimInDarkMode ? 'brightness(0.65) contrast(1.05)' : undefined,
            backgroundImage: `url("${config.imageUrl}")`,
            backgroundRepeat: config.imageFit === 'tile' ? 'repeat' : 'no-repeat',
            backgroundSize:
              config.imageFit === 'cover' ? 'cover' : config.imageFit === 'tile' ? 'auto' : 'contain',
            backgroundPosition: 'center',
          }}
        />
      )}
    </div>
  );
}

const SOLID_TINTS_LIGHT = ['#FCFBF9', '#FFFFFF', '#F2FAFB', '#F6F6F5', '#F8F5EE', '#F3F6FA'];
const SOLID_TINTS_DARK = ['#0F1013', '#131418', '#141B22', '#17161B', '#141918', '#181A1F'];

export interface SchemaBackgroundSwitcherProps {
  open: boolean;
  config: SchemaBackgroundConfig;
  theme: 'light' | 'dark';
  onChange: (next: SchemaBackgroundConfig) => void;
  onClose: () => void;
}

export function SchemaBackgroundSwitcher({
  open,
  config,
  theme,
  onChange,
  onClose,
}: SchemaBackgroundSwitcherProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  if (!open) return null;

  const tints = theme === 'dark' ? SOLID_TINTS_DARK : SOLID_TINTS_LIGHT;

  const modes: Array<{ id: SchemaBackgroundMode; label: string }> = [
    { id: 'dots', label: 'Dot Grid' },
    { id: 'line', label: 'Line Grid' },
    { id: 'graph', label: 'Graph' },
    { id: 'solid', label: 'Blank' },
    { id: 'paper', label: 'Paper' },
    { id: 'image', label: 'Image' },
  ];

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ ...config, mode: 'image', imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      data-testid="schema-bg-switcher"
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        width: 280,
        borderRadius: 12,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
        boxShadow: 'var(--shadow-popover)',
      }}
      className="p-3 space-y-3 text-[12px] text-[var(--text-primary)] select-none z-50"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold text-[12.5px]">Canvas Background</span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          Done
        </button>
      </div>

      {/* Live Mini-Tile Previews */}
      <div className="grid grid-cols-3 gap-1.5">
        {modes.map((m) => {
          const active = config.mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange({ ...config, mode: m.id })}
              className={`p-1 rounded-[8px] border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                active
                  ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                  : 'border-[var(--border-hairline)] hover:border-[var(--border-default)]'
              }`}
            >
              <div className="w-full h-9 rounded-[5px] relative overflow-hidden border border-[var(--border-hairline)]">
                <SchemaCanvasBackground
                  config={
                    m.id === 'image'
                      ? { mode: 'image', imageUrl: config.imageUrl, imageOpacity: 0.7 }
                      : { mode: m.id }
                  }
                  zoomPct={100}
                  theme={theme}
                />
                {m.id === 'image' && !config.imageUrl && (
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[var(--text-muted)]">
                    IMG
                  </div>
                )}
              </div>
              <span className="text-[11px] font-medium truncate">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Solid Tint Swatches */}
      {config.mode === 'solid' && (
        <div className="flex items-center gap-1.5">
          {tints.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={`Background tint ${swatch}`}
              onClick={() => onChange({ ...config, solidTint: swatch })}
              className={`w-6 h-6 rounded-[3px] border cursor-pointer ${
                config.solidTint === swatch ? 'border-[var(--accent-blue)] ring-1 ring-[var(--accent-blue)]' : 'border-[var(--border-default)]'
              }`}
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>
      )}

      {/* Custom Backdrop Image Controls */}
      {config.mode === 'image' && (
        <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={handleUpload} />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex-1 h-7 rounded-[5px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11px] font-medium cursor-pointer"
            >
              {config.imageUrl ? 'Replace Image' : 'Upload Backdrop'}
            </button>
            {config.imageUrl && (
              <button
                type="button"
                onClick={() => onChange({ ...DEFAULT_SCHEMA_BACKGROUND })}
                className="h-7 px-2.5 rounded-[5px] border border-[var(--border-default)] text-[11px] cursor-pointer hover:bg-[var(--bg-subtle)]"
              >
                Reset
              </button>
            )}
          </div>
          <label className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[var(--text-muted)]">Opacity</span>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round((config.imageOpacity ?? 0.35) * 100)}
              onChange={(e) => onChange({ ...config, imageOpacity: Number(e.target.value) / 100 })}
              className="w-28 accent-[var(--accent-blue)]"
            />
            <span className="font-mono w-8 text-right tabular-nums">
              {Math.round((config.imageOpacity ?? 0.35) * 100)}%
            </span>
          </label>
          <div className="flex items-center gap-1">
            {(['contain', 'cover', 'tile'] as const).map((fit) => (
              <button
                key={fit}
                type="button"
                onClick={() => onChange({ ...config, imageFit: fit })}
                className={`flex-1 h-6 rounded-[5px] text-[11px] capitalize cursor-pointer ${
                  (config.imageFit || 'contain') === fit
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                }`}
              >
                {fit}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={config.dimInDarkMode !== false}
              onChange={(e) => onChange({ ...config, dimInDarkMode: e.target.checked })}
              className="accent-[var(--accent-blue)]"
            />
            <span>Dim backdrop in dark mode</span>
          </label>
        </div>
      )}

      {/* Export toggle */}
      <label className="flex items-center gap-2 pt-2 border-t border-[var(--border-hairline)] text-[11px] cursor-pointer">
        <input
          type="checkbox"
          checked={config.includeInExport !== false}
          onChange={(e) => onChange({ ...config, includeInExport: e.target.checked })}
          className="accent-[var(--accent-blue)]"
        />
        <span className="text-[var(--text-variant)]">Include background in export</span>
      </label>
    </div>
  );
}
