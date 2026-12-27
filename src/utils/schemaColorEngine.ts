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
  'white',
  'black',
  'gray',
  'blue',
  'lightblue',
  'green',
  'teal',
  'purple',
  'orange',
  'red',
  'yellow',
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
  white: [220, 0, 100],
  black: [222, 10, 12],
  gray: [220, 8, 46],
  blue: [220, 56, 46],
  lightblue: [201, 58, 45],
  green: [152, 46, 34],
  teal: [176, 48, 34],
  purple: [258, 42, 48],
  orange: [26, 62, 46],
  red: [354, 58, 46],
  yellow: [40, 66, 44],
};

function hexToHsl(input: string): [number, number, number] | null {
  const hslMatch = input.trim().match(/^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/i);
  if (hslMatch) {
    return [Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3])];
  }
  const clean = input.trim().replace(/^#/, '');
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
  const key = (color || 'white').trim().toLowerCase();
  const aliasKey =
    key === 'slate' || key === 'zinc' || key === 'neutral' || key === 'stone'
      ? 'gray'
      : key === '#fff' || key === '#ffffff' || key === 'transparent'
      ? 'white'
      : key === '#000' || key === '#000000' || key === '#111216' || key === '#171717'
      ? 'black'
      : key;

  const parsedHex = hexToHsl(aliasKey);
  const [h, s, l] =
    aliasKey in NAMED_HSL
      ? NAMED_HSL[aliasKey as IdentityColorName]
      : parsedHex || NAMED_HSL.white;

  const isNeutralWhite =
    aliasKey === 'white' ||
    (!(aliasKey in NAMED_HSL) && !parsedHex) ||
    Boolean(parsedHex && parsedHex[1] <= 4 && parsedHex[2] >= 96);
  const isNeutralBlack =
    aliasKey === 'black' || Boolean(parsedHex && parsedHex[1] <= 12 && parsedHex[2] <= 16);
  const isNeutralGray =
    aliasKey === 'gray' || Boolean(parsedHex && parsedHex[1] <= 10 && !isNeutralWhite && !isNeutralBlack);
  const effSat = isNeutralWhite || isNeutralBlack || isNeutralGray ? Math.min(8, s) : Math.min(58, Math.max(12, s));

  if (theme === 'dark') {
    const border = isNeutralWhite
      ? '#4A4F5A'
      : isNeutralBlack
      ? '#71717A'
      : isNeutralGray
      ? '#525866'
      : hsl(h, effSat, 62);
    const shapeFill =
      variant === 'outline'
        ? 'transparent'
        : variant === 'bold'
        ? isNeutralWhite
          ? '#F4F4F5'
          : isNeutralBlack
          ? '#09090B'
          : hsl(h, effSat, 40)
        : isNeutralWhite
        ? '#181A1F'
        : isNeutralBlack
        ? '#111216'
        : isNeutralGray
        ? '#1E2026'
        : hsl(h, Math.min(effSat, 32), 18);
    const groupFill =
      variant === 'outline'
        ? 'transparent'
        : isNeutralWhite || isNeutralGray || isNeutralBlack
        ? '#131418'
        : hsl(h, Math.min(effSat, 24), 13);
    const groupHeaderFill =
      variant === 'bold' ? (isNeutralWhite ? '#27272A' : hsl(h, effSat, 36)) : hsl(h, Math.min(effSat, 26), 17);
    return {
      identityColor: color || 'white',
      variant,
      shapeFill,
      groupFill,
      groupHeaderFill,
      border,
      icon: isNeutralWhite && variant === 'bold' ? '#18181B' : border,
      text: variant === 'bold' ? (isNeutralWhite ? '#18181B' : '#FFFFFF') : '#ECEEF2',
      badgeBg: variant === 'outline' ? '#0F1013' : hsl(h, Math.min(effSat, 28), 24),
      strokeWidth: variant === 'outline' ? 1.5 : 1.25,
      offsetShadow: styleMode === 'shadow' ? '0 1px 2px rgba(0, 0, 0, 0.35)' : undefined,
    };
  }

  // Light mode (crisp calm monochrome defaults; zero candy saturation)
  const border = isNeutralWhite
    ? '#C9CDD4'
    : isNeutralBlack
    ? '#1F2329'
    : isNeutralGray
    ? '#8B929E'
    : hsl(h, Math.min(effSat, 50), Math.min(46, Math.max(36, l)));
  if (variant === 'outline') {
    return {
      identityColor: color || 'white',
      variant,
      shapeFill: 'transparent',
      groupFill: 'transparent',
      groupHeaderFill: 'transparent',
      border: isNeutralWhite ? '#6B7280' : border,
      icon: isNeutralWhite ? '#242424' : border,
      text: '#242424',
      badgeBg: '#FFFFFF',
      strokeWidth: 1.5,
      offsetShadow: styleMode === 'shadow' ? '0 1px 2px rgba(17, 18, 22, 0.06)' : undefined,
    };
  }

  if (variant === 'bold') {
    const boldFill = isNeutralWhite
      ? '#FFFFFF'
      : isNeutralBlack
      ? '#18181B'
      : isNeutralGray
      ? '#3F4652'
      : hsl(h, effSat, 42);
    return {
      identityColor: color || 'white',
      variant,
      shapeFill: boldFill,
      groupFill: isNeutralWhite ? '#FFFFFF' : '#F8F9FA',
      groupHeaderFill: boldFill,
      border: isNeutralWhite ? '#D0D4DC' : isNeutralBlack ? '#18181B' : hsl(h, effSat, 34),
      icon: isNeutralWhite ? '#242424' : '#FFFFFF',
      text: isNeutralWhite ? '#242424' : '#FFFFFF',
      badgeBg: isNeutralWhite ? '#F4F5F7' : hsl(h, effSat, 34),
      strokeWidth: 1.25,
      offsetShadow: styleMode === 'shadow' ? '0 1px 2px rgba(17, 18, 22, 0.08)' : undefined,
    };
  }

  // Default: calm architectural surface (pure crisp #FFFFFF for white; whisper-soft tint for accents)
  const shapeFill = isNeutralWhite
    ? '#FFFFFF'
    : isNeutralBlack
    ? '#ECEEF2'
    : isNeutralGray
    ? '#F4F5F7'
    : hsl(h, Math.min(effSat, 38), 95);
  const groupFill = isNeutralWhite
    ? '#FFFFFF'
    : isNeutralGray || isNeutralBlack
    ? '#FAFAFB'
    : hsl(h, Math.min(effSat, 24), 97.5);
  return {
    identityColor: color || 'white',
    variant,
    shapeFill,
    groupFill,
    groupHeaderFill: isNeutralWhite ? '#F4F5F7' : hsl(h, Math.min(effSat, 28), 93),
    border,
    icon: isNeutralWhite || isNeutralBlack || isNeutralGray ? '#242424' : hsl(h, effSat, 38),
    text: '#242424',
    badgeBg: isNeutralWhite ? '#F4F5F7' : hsl(h, Math.min(effSat, 30), 93),
    strokeWidth: 1.25,
    offsetShadow: styleMode === 'shadow' ? '0 1px 2px rgba(17, 18, 22, 0.05)' : undefined,
  };
}
