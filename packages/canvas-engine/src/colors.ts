/**
 * Restrained, high-trust neutral palette tokens for Calque's 3 independent canvas editors.
 * Chrome remains calm monochrome; accents are muted precision blues/slates; semantic color
 * is reserved strictly for diagram/sticky data meaning.
 */
export const CALM_STROKE_SWATCHES = Object.freeze([
  '#181a1f', // Charcoal ink
  '#374151', // Slate graphite
  '#525b6c', // Cool steel
  '#2866df', // Precision cobalt
  '#2f528f', // Drafting navy
  '#1f6f78', // Muted teal
  '#1f6e4a', // Forest pine
  '#9a6700', // Ochre brass
  '#b45309', // Warm sienna
  '#b42318', // Calm crimson
  '#5b468c', // Muted plum
  '#6b7280', // Neutral stone
]);

export const CALM_SURFACE_SWATCHES = Object.freeze([
  'transparent',
  '#eef2f7', // Ice slate
  '#e6eff7', // Soft blue wash
  '#e8f2ec', // Sage paper
  '#f6f1e3', // Warm parchment
  '#f4eceb', // Muted rose tint
]);

export const CALM_CANVAS_BACKGROUNDS = Object.freeze([
  '#fcfbf9', // Warm alabaster
  '#ffffff', // Clean paper
  '#f4f4f1', // Stone neutral
  '#f0f3f7', // Drafting mist
  '#f6f4ef', // Soft linen
]);

export const STUDIO_CALM_ACCENTS = Object.freeze({
  schema: { light: '#2866df', dark: '#5aa2f0' },
  sketch: { light: '#2f4b8c', dark: '#7fa1e8' },
  workshop: { light: '#2b547e', dark: '#78a5d4' },
});

const KNOWN_DARK_BG_HEXES = new Set([
  '#0e1014',
  '#0e1118',
  '#0d1117',
  '#161514',
  '#12131a',
  '#121319',
  '#111216',
  '#141519',
  '#181a1f',
  '#0b1221',
  '#0d1017',
  '#111827',
  '#1e1d1b',
]);

const KNOWN_LIGHT_DEFAULT_BG_HEXES = new Set([
  '#ffffff',
  '#faf7f2',
  '#f7f8fa',
  '#f8fafc',
  '#f8fafd',
  '#f5f6f8',
  '#fafbfc',
  '#fafafb',
  '#fcfdfe',
  '#fcfbf9',
  '#f3f4f6',
  '#fbfbf9',
]);

/**
 * Resolves the actual painted canvas surface color for Light or Dark mode,
 * preventing saved dark-mode hexes (such as `#111216` or `#121319`) from staying
 * stuck dark after switching back to Light mode.
 */
export function resolveCanvasSurfaceBg(
  mode: 'schema' | 'sketch' | 'workshop',
  theme: 'light' | 'dark',
  rawBg: string | undefined | null
): string {
  const normalized = (rawBg || '').trim().toLowerCase();
  const isDarkHex = KNOWN_DARK_BG_HEXES.has(normalized);
  const isNeutralDefault = !normalized || KNOWN_LIGHT_DEFAULT_BG_HEXES.has(normalized);

  if (mode === 'sketch') {
    if (theme === 'dark') return isDarkHex ? (rawBg as string) : '#111216';
    return isNeutralDefault || isDarkHex ? '#fafbfc' : (rawBg as string);
  }
  if (mode === 'workshop') {
    if (theme === 'dark') return isDarkHex ? (rawBg as string) : '#121319';
    return isNeutralDefault || isDarkHex ? '#fcfbf9' : (rawBg as string);
  }
  if (theme === 'dark') return normalized === '#111827' ? '#111827' : '#0f1013';
  return isNeutralDefault || isDarkHex ? '#ffffff' : (rawBg as string);
}
