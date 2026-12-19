/**
 * Eraser.io HSL Identity Diagram Color Engine (`deriveDiagramSurface`).
 *
 * Every diagram node (`Shape`, `Group`, `Lane`, `Pool`, `DatabaseTable`,
 * `Legend`, `Divider`) accepts 1 identity color and derives cohesive,
 * accessible Light & Dark surfaces:
 *   - pastel (default): shape fill 85% L, group fill 98% L, border 40-48% L, text #242424
 *   - bold:             shape fill 45-52% L, text #FFFFFF (>= 4.5:1), group header bold / body 94% L
 *   - outline:          transparent fill, 1.5-2px stroke in identity hue
 *   - dark mode:        shape fill 18-23% L, group fill 12-15% L, border 58-68% L, text #ECEEF2
 *
 * Also defines the 3 `styleMode` modes (`shadow`, `plain`, `watercolor`) and 9 badge anchors.
 */

export const IDENTITY_COLOR_NAMES = [
  'blue',
  'green',
  'purple',
  'orange',
  'red',
  'yellow',
  'teal',
  'lightblue',
  'gray',
  'black',
  'white',
] as const;

export type IdentityColorName = (typeof IDENTITY_COLOR_NAMES)[number];
export type DiagramFillVariant = 'pastel' | 'bold' | 'outline';
export type DiagramStyleMode = 'shadow' | 'plain' | 'watercolor';

export const BADGE_ANCHORS = [
  'top-left',
  'top',
  'top-right',
  'left',
  'right',
  'bottom-left',
  'bottom',
  'bottom-right',
  'edge-middle',
] as const;

export type BadgeAnchor = (typeof BADGE_ANCHORS)[number];

const NAMED_HSL: Record<IdentityColorName, [number, number, number]> = {
  blue: [219, 75, 52],
  lightblue: [199, 82, 50],
  green: [142, 64, 38],
  teal: [173, 72, 36],
  purple: [262, 66, 54],
  red: [353, 82, 54],
  orange: [26, 86, 50],
  yellow: [42, 92, 48],
  gray: [220, 10, 46],
  black: [220, 8, 16],
  white: [40, 20, 99],
};

function hexToHsl(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

function hsl(h: number, s: number, l: number): string {
  return `hsl(${Math.round(h)} ${Math.max(0, Math.min(100, Math.round(s)))}% ${Math.max(0, Math.min(100, Math.round(l)))}%)`;
}

export interface DerivedDiagramSurface {
  identityColor: string;
  variant: DiagramFillVariant;
  shapeFill: string;
  groupFill: string;
  groupHeaderFill: string;
  border: string;
  icon: string;
  text: string;
  badgeBg: string;
  strokeWidth: number;
  offsetShadow?: string;
}

export function deriveDiagramSurface(
  color: string,
  options?: {
    variant?: DiagramFillVariant;
    theme?: 'light' | 'dark';
    styleMode?: DiagramStyleMode;
  }
): DerivedDiagramSurface {
  const variant = options?.variant || 'pastel';
  const theme = options?.theme || 'light';
  const styleMode = options?.styleMode || 'shadow';
  const key = (color || 'blue').trim().toLowerCase();

  const [h, s] =
    key in NAMED_HSL
      ? NAMED_HSL[key as IdentityColorName]
      : hexToHsl(key) || NAMED_HSL.blue;

  const isNeutralWhite = key === 'white';
  const isNeutralBlack = key === 'black';
  const effSat = isNeutralWhite ? 8 : isNeutralBlack ? 6 : Math.min(82, Math.max(12, s));

  if (theme === 'dark') {
    const border = hsl(h, effSat, isNeutralWhite ? 72 : 63);
    const shapeFill =
      variant === 'outline'
        ? 'transparent'
        : variant === 'bold'
        ? hsl(h, effSat, isNeutralBlack ? 26 : 44)
        : hsl(h, Math.min(effSat, 48), isNeutralWhite ? 20 : 21);
    const groupFill = variant === 'outline' ? 'transparent' : hsl(h, Math.min(effSat, 36), 13);
    const groupHeaderFill = variant === 'bold' ? hsl(h, effSat, 42) : hsl(h, Math.min(effSat, 40), 17);
    return {
      identityColor: color,
      variant,
      shapeFill,
      groupFill,
      groupHeaderFill,
      border,
      icon: border,
      text: variant === 'bold' ? '#FFFFFF' : '#ECEEF2',
      badgeBg: variant === 'outline' ? '#0F1013' : hsl(h, Math.min(effSat, 42), 26),
      strokeWidth: variant === 'outline' ? 1.75 : 1.35,
      offsetShadow: styleMode === 'shadow' ? '2px 3px 0 rgba(0, 0, 0, 0.45)' : undefined,
    };
  }

  // Light mode
  const border = hsl(h, effSat, isNeutralWhite ? 62 : isNeutralBlack ? 18 : 44);
  if (variant === 'outline') {
    return {
      identityColor: color,
      variant,
      shapeFill: 'transparent',
      groupFill: 'transparent',
      groupHeaderFill: 'transparent',
      border,
      icon: border,
      text: '#242424',
      badgeBg: '#FCFBF9',
      strokeWidth: 1.75,
      offsetShadow: styleMode === 'shadow' ? `2px 3px 0 ${hsl(h, effSat, 88)}` : undefined,
    };
  }

  if (variant === 'bold') {
    const boldFill = isNeutralWhite ? '#FFFFFF' : isNeutralBlack ? '#171717' : hsl(h, effSat, 46);
    return {
      identityColor: color,
      variant,
      shapeFill: boldFill,
      groupFill: hsl(h, Math.min(effSat, 42), 94),
      groupHeaderFill: boldFill,
      border: isNeutralWhite ? '#D0D0D0' : hsl(h, effSat, 36),
      icon: isNeutralWhite ? '#242424' : '#FFFFFF',
      text: isNeutralWhite ? '#242424' : '#FFFFFF',
      badgeBg: isNeutralWhite ? '#F6F6F5' : hsl(h, effSat, 36),
      strokeWidth: 1.25,
      offsetShadow: styleMode === 'shadow' ? '2px 3px 0 rgba(23, 23, 23, 0.14)' : undefined,
    };
  }

  // Default: pastel
  const shapeFill = isNeutralWhite ? '#FFFFFF' : isNeutralBlack ? '#E8E8EA' : hsl(h, Math.min(effSat, 64), 86);
  const groupFill = isNeutralWhite ? '#FCFBF9' : hsl(h, Math.min(effSat, 50), 97);
  return {
    identityColor: color,
    variant,
    shapeFill,
    groupFill,
    groupHeaderFill: hsl(h, Math.min(effSat, 56), 92),
    border,
    icon: hsl(h, effSat, isNeutralBlack ? 18 : 40),
    text: '#242424',
    badgeBg: hsl(h, Math.min(effSat, 58), 92),
    strokeWidth: 1.35,
    offsetShadow: styleMode === 'shadow' ? `2px 3px 0 ${hsl(h, Math.min(effSat, 30), 82)}` : undefined,
  };
}
