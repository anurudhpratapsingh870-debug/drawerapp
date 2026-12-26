export interface AdaptiveSurfaceStyle {
  backgroundColor: string;
  borderColor: string;
  isDarkSurface: boolean;
}

/**
 * Computes a refined Light or Dark surface and border color from any pastel hex or CSS variable.
 * In Dark Mode, blends pastel fills into elevated dark slate so cards never glow like neon stickies.
 */
export function resolveAdaptiveSurface(
  rawColor: string,
  isDark: boolean,
  options?: {
    tintPct?: number;
    borderTintPct?: number;
    isEmphasized?: boolean;
    lightFallback?: string;
    darkBaseVar?: string;
    lightBorderBlend?: string;
  }
): AdaptiveSurfaceStyle {
  const base = rawColor || options?.lightFallback || '#f1f5f9';
  const tintPct = options?.tintPct ?? 20;
  const borderTintPct = options?.borderTintPct ?? 36;
  const darkBaseVar = options?.darkBaseVar ?? 'var(--velum-surface-elevated)';

  if (isDark) {
    return {
      backgroundColor: `color-mix(in srgb, ${base} ${tintPct}%, ${darkBaseVar})`,
      borderColor: options?.isEmphasized
        ? `color-mix(in srgb, ${base} 52%, var(--velum-ink))`
        : `color-mix(in srgb, ${base} ${borderTintPct}%, var(--velum-border-strong))`,
      isDarkSurface: true,
    };
  }

  return {
    backgroundColor: base,
    borderColor: options?.isEmphasized
      ? `color-mix(in srgb, ${base} 45%, #334155)`
      : `color-mix(in srgb, ${base} 48%, ${options?.lightBorderBlend ?? '#94a3b8'})`,
    isDarkSurface: false,
  };
}
