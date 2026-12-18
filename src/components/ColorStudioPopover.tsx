import React, { useState, useEffect, useRef } from 'react';
import { ElementShadow } from '../types/excalidraw';
import {
  CURATED_COLOR_GROUPS,
  hexToHsl,
  hslToHex,
  normalizeHexInput,
} from '../utils/canvasProEngine';
import { IconClose, IconEyedropper } from './icons/VelumIcons';

function hexToRgb(hex: string): [number, number, number] | null {
  const raw = hex.replace('#', '').trim();
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const s = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
}

function computeContrastRatio(hexA: string, hexB: string): number {
  const rgbA = hexToRgb(hexA);
  const rgbB = hexToRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

interface ColorStudioPopoverProps {
  mode: 'stroke' | 'fill';
  value: string;
  recentColors: string[];
  gradientEnabled?: boolean;
  gradientEndColor?: string;
  gradientAngle?: number;
  shadow?: ElementShadow;
  fillOpacity?: number;
  borderRadius?: number;
  onChangeColor: (color: string) => void;
  onActivateEyedropper: () => void;
  onChangeGradient?: (patch: { enabled?: boolean; endColor?: string; angle?: number }) => void;
  onChangeShadow?: (shadow: ElementShadow) => void;
  onChangeFillOpacity?: (opacity: number) => void;
  onChangeBorderRadius?: (radius: number) => void;
  onClose: () => void;
}

export function ColorStudioPopover({
  mode,
  value,
  recentColors,
  gradientEnabled = false,
  gradientEndColor = '#ffffff',
  gradientAngle = 135,
  shadow = 'none',
  fillOpacity = 100,
  borderRadius = 12,
  onChangeColor,
  onActivateEyedropper,
  onChangeGradient,
  onChangeShadow,
  onChangeFillOpacity,
  onChangeBorderRadius,
  onClose,
}: ColorStudioPopoverProps) {
  const safeHex = value && value !== 'transparent' ? value : '#1b43c6';
  const [hexDraft, setHexDraft] = useState(safeHex);
  const [hsl, setHsl] = useState(() => hexToHsl(safeHex));
  const [activeGroupId, setActiveGroupId] = useState<string>('architect');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', handleOutside, { capture: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handleOutside, { capture: true });
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (value && value !== 'transparent') {
      setHexDraft(value);
      setHsl(hexToHsl(value));
    }
  }, [value]);

  const applyHsl = (next: { h: number; s: number; l: number }) => {
    setHsl(next);
    const hex = hslToHex(next.h, next.s, next.l);
    setHexDraft(hex);
    onChangeColor(hex);
  };

  const activeGroup =
    CURATED_COLOR_GROUPS.find((g) => g.id === activeGroupId) || CURATED_COLOR_GROUPS[0];
  const swatches = mode === 'stroke' ? activeGroup.strokes : activeGroup.fills;

  const hasNativeEyeDropper =
    typeof window !== 'undefined' && 'EyeDropper' in window;
  const contrastLight = computeContrastRatio(safeHex, '#ffffff');
  const contrastDark = computeContrastRatio(safeHex, '#14171a');
  const bestContrast = Math.max(contrastLight, contrastDark);
  const wcagLabel = bestContrast >= 7 ? 'AAA' : bestContrast >= 4.5 ? 'AA' : bestContrast >= 3 ? 'AA Lg' : 'Low';
  const targetSurface = contrastLight >= contrastDark ? 'light' : 'dark';

  const handleAutoFixContrast = () => {
    const step = contrastLight >= contrastDark ? -6 : 6;
    let nextL = hsl.l;
    for (let i = 0; i < 12; i++) {
      const candidate = hslToHex(hsl.h, hsl.s, nextL);
      const ratio = Math.max(
        computeContrastRatio(candidate, '#ffffff'),
        computeContrastRatio(candidate, '#14171a')
      );
      if (ratio >= 4.5) break;
      nextL = Math.max(8, Math.min(96, nextL + step));
    }
    applyHsl({ ...hsl, l: nextL });
  };

  const handleNativeEyeDropper = async () => {
    try {
      const EyeDropperCtor = (
        window as unknown as {
          EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> };
        }
      ).EyeDropper;
      const result = await new EyeDropperCtor().open();
      if (result?.sRGBHex) {
        onChangeColor(result.sRGBHex);
      }
    } catch {
      // User cancelled native eyedropper
    }
  };

  return (
    <div
      ref={popoverRef}
      data-testid="color-studio-popover"
      className="w-full max-w-[284px] sm:w-[280px] rounded-[16px] velum-menu-surface text-[var(--velum-ink)] p-3.5 sm:p-4 space-y-3.5 select-none max-h-[min(76dvh,540px)] overflow-y-auto velum-thin-scroll shadow-[0_12px_32px_rgba(0,0,0,0.18)] border border-[var(--velum-border-strong)]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[var(--velum-ink)]">
          {mode === 'stroke' ? 'Stroke color' : 'Fill & surface'}
        </span>
        <div className="flex items-center gap-1">
          {hasNativeEyeDropper && (
            <button
              type="button"
              onClick={handleNativeEyeDropper}
              title="Sample anywhere on screen"
              className="h-7 px-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] transition-colors cursor-pointer"
            >
              Screen
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onActivateEyedropper();
              onClose();
            }}
            title="Canvas eyedropper (I)"
            className="h-7 px-2 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <IconEyedropper size={13} />
            <span>Pick</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Color Studio"
            className="w-7 h-7 rounded-[6px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
          >
            <IconClose size={14} />
          </button>
        </div>
      </div>

      {/* Palette Set Recessed Segmented Tabs */}
      <div className="grid grid-cols-4 gap-0.5 bg-[var(--velum-segment-track)] p-0.5 rounded-[8px]">
        {CURATED_COLOR_GROUPS.map((g) => {
          const shortLabel = g.id === 'architect' ? 'Studio' : g.label.split(' ')[0];
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGroupId(g.id)}
              className={`py-1 px-1 text-[11px] rounded-[6px] truncate transition-all cursor-pointer ${
                activeGroupId === g.id
                  ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-[var(--velum-shadow-xs)]'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
              }`}
            >
              {shortLabel}
            </button>
          );
        })}
      </div>

      {/* Swatches */}
      <div className="grid grid-cols-6 gap-1.5">
        {swatches.map((swatch) => {
          const isSelected = value.toLowerCase() === swatch.toLowerCase();
          return (
            <button
              key={swatch}
              type="button"
              onClick={() => onChangeColor(swatch)}
              title={swatch}
              aria-label={`Color ${swatch}`}
              className={`h-7 rounded-[8px] border transition-transform hover:scale-105 cursor-pointer ${
                isSelected
                  ? 'border-[var(--velum-accent)] ring-2 ring-[var(--velum-accent-ring)] scale-105'
                  : 'border-black/12 dark:border-white/18'
              }`}
              style={{
                background:
                  swatch === 'transparent'
                    ? 'repeating-conic-gradient(#d4d7de 0% 25%, #ffffff 0% 50%) 50% / 8px 8px'
                    : swatch,
              }}
            />
          );
        })}
      </div>

      {/* Offline HSL Sliders + Hex Input */}
      <div className="space-y-2.5 pt-2.5 border-t border-[var(--velum-border)]">
        <div className="flex items-center gap-2">
          <label
            title="Custom color picker"
            className="relative w-8 h-8 rounded-[8px] border border-black/15 dark:border-white/20 shrink-0 cursor-pointer overflow-hidden shadow-xs"
            style={{ backgroundColor: safeHex }}
          >
            <input
              type="color"
              aria-label="Native Color Swatch"
              value={safeHex}
              onChange={(e) => onChangeColor(e.target.value)}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            />
          </label>
          <input
            type="text"
            aria-label="Hex Color Code"
            value={hexDraft}
            onChange={(e) => {
              setHexDraft(e.target.value);
              const norm = normalizeHexInput(e.target.value);
              if (norm) onChangeColor(norm);
            }}
            placeholder="#1b43c6"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono-tabular text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
          />
          {mode === 'fill' && (
            <button
              type="button"
              onClick={() => onChangeColor('transparent')}
              className={`h-8 px-2.5 rounded-[8px] text-[11px] font-medium shrink-0 transition-colors cursor-pointer ${
                value === 'transparent'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Clear
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[var(--velum-ink-secondary)]">Hue</span>
              <span className="font-mono-tabular text-[var(--velum-ink-muted)]">{hsl.h}°</span>
            </div>
            <input
              type="range"
              aria-label="Hue"
              min={0}
              max={359}
              value={hsl.h}
              onChange={(e) => applyHsl({ ...hsl, h: Number(e.target.value) })}
              className="velum-hue-slider"
              style={{
                background:
                  'linear-gradient(to right, #ef4444, #f59e0b, #10b981, #06b6d4, #2563eb, #9333ea, #ef4444)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[var(--velum-ink-secondary)]">Saturation</span>
                <span className="font-mono-tabular text-[var(--velum-ink-muted)]">{hsl.s}%</span>
              </div>
              <input
                type="range"
                aria-label="Saturation"
                min={0}
                max={100}
                value={hsl.s}
                onChange={(e) => applyHsl({ ...hsl, s: Number(e.target.value) })}
                className="velum-slider"
                style={{
                  background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${hsl.s}%, var(--velum-border-strong) ${hsl.s}%, var(--velum-border-strong) 100%)`,
                }}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[var(--velum-ink-secondary)]">Lightness</span>
                <span className="font-mono-tabular text-[var(--velum-ink-muted)]">{hsl.l}%</span>
              </div>
              <input
                type="range"
                aria-label="Lightness"
                min={8}
                max={96}
                value={hsl.l}
                onChange={(e) => applyHsl({ ...hsl, l: Number(e.target.value) })}
                className="velum-slider"
                style={{
                  background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${Math.round(((hsl.l - 8) / 88) * 100)}%, var(--velum-border-strong) ${Math.round(((hsl.l - 8) / 88) * 100)}%, var(--velum-border-strong) 100%)`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Live WCAG Contrast Readout */}
        {value !== 'transparent' && (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)]/75 text-[10.5px]">
            <span className="text-[var(--velum-ink-secondary)] font-mono-tabular">
              Contrast {bestContrast.toFixed(1)}:1{' '}
              <span className="text-[var(--velum-ink-muted)]">on {targetSurface}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`px-1.5 py-0.5 rounded-[4px] font-semibold ${
                  bestContrast >= 4.5
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {wcagLabel}
              </span>
              {bestContrast < 4.5 && (
                <button
                  type="button"
                  onClick={handleAutoFixContrast}
                  className="text-[var(--velum-accent)] hover:underline font-medium cursor-pointer"
                >
                  Fix
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recent Colors */}
      {recentColors.length > 0 && (
        <div className="space-y-1.5 pt-2.5 border-t border-[var(--velum-border)]">
          <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Recent</div>
          <div className="flex flex-wrap gap-1.5">
            {recentColors.slice(0, 8).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeColor(c)}
                title={c}
                aria-label={`Recent color ${c}`}
                className="w-5.5 h-5.5 rounded-[6px] border border-black/15 dark:border-white/20 cursor-pointer hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Fill Surface Extras */}
      {mode === 'fill' && (
        <div className="space-y-3 pt-2.5 border-t border-[var(--velum-border)]">
          {onChangeGradient && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  2-stop gradient
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={gradientEnabled}
                  aria-label="Toggle 2-stop gradient"
                  onClick={() => onChangeGradient({ enabled: !gradientEnabled })}
                  className={`relative inline-flex h-[20px] w-[34px] items-center rounded-full transition-colors cursor-pointer ${
                    gradientEnabled ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-[14px] w-[14px] rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      gradientEnabled ? 'translate-x-[17px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>
              {gradientEnabled && (
                <div className="flex items-center gap-2.5">
                  <label
                    title="Gradient end color"
                    className="relative w-6.5 h-6.5 rounded-[8px] border border-black/15 dark:border-white/20 shrink-0 cursor-pointer overflow-hidden"
                    style={{ backgroundColor: gradientEndColor || '#ffffff' }}
                  >
                    <input
                      type="color"
                      aria-label="Gradient End Color"
                      value={gradientEndColor || '#ffffff'}
                      onChange={(e) => onChangeGradient({ endColor: e.target.value })}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                    />
                  </label>
                  <input
                    type="range"
                    aria-label="Gradient angle"
                    min={0}
                    max={360}
                    value={gradientAngle}
                    onChange={(e) => onChangeGradient({ angle: Number(e.target.value) })}
                    className="velum-slider flex-1"
                    style={{
                      background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${Math.round((gradientAngle / 360) * 100)}%, var(--velum-border-strong) ${Math.round((gradientAngle / 360) * 100)}%, var(--velum-border-strong) 100%)`,
                    }}
                  />
                  <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] w-8 text-right">
                    {gradientAngle}°
                  </span>
                </div>
              )}
            </div>
          )}

          {onChangeShadow && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Elevation
              </span>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)]">
                {(['none', 'subtle', 'lifted'] as ElementShadow[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeShadow(s)}
                    className={`px-2 py-1 rounded-[6px] text-[10.5px] capitalize transition-all cursor-pointer ${
                      shadow === s
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-[var(--velum-shadow-xs)]'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {onChangeFillOpacity && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[var(--velum-ink-secondary)]">Fill opacity</span>
                <span className="font-mono-tabular text-[var(--velum-ink-muted)]">{fillOpacity}%</span>
              </div>
              <input
                type="range"
                aria-label="Fill opacity"
                min={0}
                max={100}
                value={fillOpacity}
                onChange={(e) => onChangeFillOpacity(Number(e.target.value))}
                className="velum-slider"
                style={{
                  background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${fillOpacity}%, var(--velum-border-strong) ${fillOpacity}%, var(--velum-border-strong) 100%)`,
                }}
              />
            </div>
          )}

          {onChangeBorderRadius && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[var(--velum-ink-secondary)]">Corner radius</span>
                <span className="font-mono-tabular text-[var(--velum-ink-muted)]">{borderRadius}px</span>
              </div>
              <input
                type="range"
                aria-label="Corner radius"
                min={0}
                max={48}
                value={borderRadius}
                onChange={(e) => onChangeBorderRadius(Number(e.target.value))}
                className="velum-slider"
                style={{
                  background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${Math.round((borderRadius / 48) * 100)}%, var(--velum-border-strong) ${Math.round((borderRadius / 48) * 100)}%, var(--velum-border-strong) 100%)`,
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
