import {
  createDeckCanvasElement,
  nextDeckElId,
  type DeckCanvasElement,
  type DeckElementGradient,
  type DeckImageMask,
} from './deckCanvas';
import type { DeckSlideBackgroundTexture } from './deckEngine';

export type DeckMediaKind = 'photo' | 'video' | 'icon' | 'audio';

export interface DeckMediaAudioDescriptor {
  bpm: number;
  key: string;
  mood: string;
  waveform: number[];
  notesHz: number[];
  beatTimesSec: number[];
}

export interface DeckMediaItem {
  id: string;
  kind: DeckMediaKind;
  title: string;
  category: string;
  tags: string[];
  src: string;
  thumbUrl: string;
  previewUrl?: string;
  width?: number;
  height?: number;
  durationSec?: number;
  attribution?: string;
  author?: string;
  license?: string;
  iconName?: string;
  svgMarkup?: string;
  audioPreset?: DeckMediaAudioDescriptor;
}

export interface DeckBackgroundPreset {
  id: string;
  label: string;
  category: 'Editorial' | 'Mesh' | 'Grain' | 'Geometric' | 'Stage';
  backgroundColor: string;
  backgroundGradient?: DeckElementGradient | null;
  backgroundTexture: DeckSlideBackgroundTexture;
  surface: 'paper' | 'cream' | 'ink';
  previewCss: string;
  inkColor: string;
}

export interface DeckPhotoFramePreset {
  id: string;
  label: string;
  frameShape: NonNullable<DeckCanvasElement['frameShape']>;
  maskShape: DeckImageMask;
  width: number;
  height: number;
  defaultSrc: string;
  description: string;
  createElements: (x?: number, y?: number, src?: string) => DeckCanvasElement[];
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function makeEditorialSvg(opts: {
  id: string;
  bg1: string;
  bg2: string;
  accent1: string;
  accent2: string;
  ink: string;
  variant:
    | 'bauhaus'
    | 'contours'
    | 'orbs'
    | 'isometric'
    | 'architecture'
    | 'growth'
    | 'waveform'
    | 'botanical'
    | 'editorial-portrait'
    | 'horizon'
    | 'device-stack'
    | 'prism';
}): string {
  const { id, bg1, bg2, accent1, accent2, ink, variant } = opts;
  const gradId = `g_${id}`;
  const grad2Id = `g2_${id}`;
  let shapes = '';

  switch (variant) {
    case 'bauhaus':
      shapes = `
        <rect x="60" y="60" width="320" height="320" rx="160" fill="${accent1}" opacity="0.92"/>
        <path d="M420 60 H740 V380 H420 Z" fill="${ink}" opacity="0.88"/>
        <circle cx="580" cy="220" r="96" fill="${bg1}"/>
        <path d="M60 410 H520 A130 130 0 0 1 650 540 V540 H60 Z" fill="${accent2}" opacity="0.9"/>
        <rect x="580" y="400" width="160" height="140" rx="22" fill="${accent1}" opacity="0.72"/>
      `;
      break;
    case 'contours':
      shapes = `
        <path d="M-40 420 C140 280, 310 470, 500 320 C660 190, 740 260, 840 160 L840 600 L-40 600 Z" fill="${accent1}" opacity="0.34"/>
        <path d="M-40 470 C180 330, 340 500, 520 370 C680 250, 750 320, 840 240" fill="none" stroke="${accent1}" stroke-width="4" opacity="0.85"/>
        <path d="M-40 515 C200 385, 360 535, 540 415 C700 305, 760 375, 840 310" fill="none" stroke="${accent2}" stroke-width="3" opacity="0.7"/>
        <circle cx="610" cy="145" r="78" fill="${accent2}" opacity="0.88"/>
        <circle cx="610" cy="145" r="118" fill="none" stroke="${ink}" stroke-width="1.5" stroke-dasharray="6 8" opacity="0.4"/>
      `;
      break;
    case 'orbs':
      shapes = `
        <defs>
          <radialGradient id="${grad2Id}" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85"/>
            <stop offset="45%" stop-color="${accent1}" stop-opacity="0.95"/>
            <stop offset="100%" stop-color="${accent2}" stop-opacity="0.95"/>
          </radialGradient>
        </defs>
        <circle cx="290" cy="270" r="190" fill="url(#${grad2Id})"/>
        <circle cx="515" cy="340" r="135" fill="${accent2}" opacity="0.65"/>
        <rect x="110" y="100" width="580" height="400" rx="28" fill="none" stroke="${ink}" stroke-opacity="0.16" stroke-width="2"/>
        <circle cx="585" cy="155" r="34" fill="${accent1}" opacity="0.9"/>
      `;
      break;
    case 'isometric':
      shapes = `
        <g transform="translate(400 300)">
          <polygon points="0,-190 190,-95 0,0 -190,-95" fill="${accent1}" opacity="0.92"/>
          <polygon points="-190,-95 0,0 0,190 -190,95" fill="${ink}" opacity="0.84"/>
          <polygon points="190,-95 190,95 0,190 0,0" fill="${accent2}" opacity="0.88"/>
          <polygon points="0,-130 120,-70 0,-10 -120,-70" fill="${bg1}" opacity="0.85"/>
        </g>
        <circle cx="130" cy="120" r="10" fill="${accent1}"/>
        <circle cx="670" cy="480" r="14" fill="${accent2}"/>
      `;
      break;
    case 'architecture':
      shapes = `
        <rect x="85" y="120" width="210" height="420" rx="105" fill="${accent1}" opacity="0.88"/>
        <rect x="315" y="75" width="210" height="465" rx="18" fill="${ink}" opacity="0.9"/>
        <rect x="545" y="190" width="170" height="350" rx="85" fill="${accent2}" opacity="0.82"/>
        <line x1="60" y1="540" x2="740" y2="540" stroke="${ink}" stroke-width="3" opacity="0.35"/>
        <circle cx="420" cy="180" r="56" fill="${bg1}" opacity="0.92"/>
      `;
      break;
    case 'growth':
      shapes = `
        <line x1="90" y1="480" x2="710" y2="480" stroke="${ink}" stroke-opacity="0.22" stroke-width="2"/>
        <rect x="120" y="340" width="90" height="140" rx="14" fill="${accent2}" opacity="0.5"/>
        <rect x="245" y="280" width="90" height="200" rx="14" fill="${accent2}" opacity="0.72"/>
        <rect x="370" y="205" width="90" height="275" rx="14" fill="${accent1}" opacity="0.86"/>
        <rect x="495" y="120" width="90" height="360" rx="14" fill="${accent1}"/>
        <path d="M165 320 L290 250 L415 175 L645 92" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="645" cy="92" r="14" fill="${accent2}"/>
      `;
      break;
    case 'waveform':
      shapes = `
        <rect x="90" y="235" width="28" height="130" rx="14" fill="${accent1}"/>
        <rect x="148" y="165" width="28" height="270" rx="14" fill="${accent2}"/>
        <rect x="206" y="110" width="28" height="380" rx="14" fill="${accent1}"/>
        <rect x="264" y="195" width="28" height="210" rx="14" fill="${ink}" opacity="0.78"/>
        <rect x="322" y="130" width="28" height="340" rx="14" fill="${accent2}"/>
        <rect x="380" y="80" width="28" height="440" rx="14" fill="${accent1}"/>
        <rect x="438" y="155" width="28" height="290" rx="14" fill="${accent2}"/>
        <rect x="496" y="200" width="28" height="200" rx="14" fill="${ink}" opacity="0.72"/>
        <rect x="554" y="140" width="28" height="320" rx="14" fill="${accent1}"/>
        <rect x="612" y="215" width="28" height="170" rx="14" fill="${accent2}"/>
        <rect x="670" y="255" width="28" height="90" rx="14" fill="${accent1}"/>
      `;
      break;
    case 'botanical':
      shapes = `
        <path d="M400 520 C400 320, 400 180, 400 90" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
        <path d="M400 410 C270 390, 210 310, 230 220 C310 230, 385 300, 400 410 Z" fill="${accent1}" opacity="0.9"/>
        <path d="M400 340 C530 320, 595 245, 575 155 C490 165, 415 235, 400 340 Z" fill="${accent2}" opacity="0.9"/>
        <path d="M400 240 C305 220, 260 150, 285 85 C355 98, 395 155, 400 240 Z" fill="${accent2}" opacity="0.7"/>
        <circle cx="400" cy="86" r="24" fill="${accent1}"/>
      `;
      break;
    case 'editorial-portrait':
      shapes = `
        <rect x="170" y="75" width="460" height="475" rx="230" fill="${accent2}" opacity="0.35"/>
        <circle cx="400" cy="235" r="88" fill="${ink}" opacity="0.88"/>
        <path d="M230 535 C235 405, 310 345, 400 345 C490 345, 565 405, 570 535 Z" fill="${accent1}" opacity="0.94"/>
        <circle cx="575" cy="140" r="46" fill="${accent1}" opacity="0.82"/>
      `;
      break;
    case 'horizon':
      shapes = `
        <circle cx="400" cy="310" r="165" fill="${accent1}"/>
        <rect x="0" y="340" width="800" height="260" fill="${accent2}" opacity="0.75"/>
        <line x1="60" y1="365" x2="740" y2="365" stroke="${bg1}" stroke-width="5" opacity="0.8"/>
        <line x1="120" y1="415" x2="680" y2="415" stroke="${bg1}" stroke-width="4" opacity="0.6"/>
        <line x1="190" y1="465" x2="610" y2="465" stroke="${bg1}" stroke-width="3" opacity="0.45"/>
      `;
      break;
    case 'device-stack':
      shapes = `
        <rect x="100" y="95" width="520" height="350" rx="22" fill="${ink}" opacity="0.92"/>
        <rect x="122" y="132" width="476" height="288" rx="12" fill="${bg1}"/>
        <rect x="148" y="160" width="210" height="120" rx="12" fill="${accent1}" opacity="0.88"/>
        <rect x="378" y="160" width="194" height="54" rx="10" fill="${accent2}" opacity="0.78"/>
        <rect x="378" y="226" width="194" height="54" rx="10" fill="${ink}" opacity="0.14"/>
        <rect x="520" y="220" width="185" height="300" rx="26" fill="${accent2}" stroke="${bg1}" stroke-width="8"/>
        <rect x="546" y="258" width="133" height="110" rx="12" fill="${bg1}" opacity="0.92"/>
      `;
      break;
    case 'prism':
      shapes = `
        <polygon points="400,70 670,480 130,480" fill="${accent1}" opacity="0.82"/>
        <polygon points="400,70 670,480 400,480" fill="${accent2}" opacity="0.86"/>
        <polygon points="400,190 545,445 255,445" fill="${bg1}" opacity="0.28"/>
        <line x1="60" y1="295" x2="310" y2="235" stroke="${ink}" stroke-width="5" opacity="0.65"/>
        <line x1="485" y1="255" x2="750" y2="185" stroke="${accent1}" stroke-width="6"/>
        <line x1="505" y1="280" x2="750" y2="270" stroke="${accent2}" stroke-width="6"/>
      `;
      break;
  }

  return svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#${gradId})"/>
  ${shapes}
</svg>
  `);
}

export const DECK_EDITORIAL_ARTWORKS = {
  cobaltBauhaus: makeEditorialSvg({ id: 'cb', bg1: '#eef2ff', bg2: '#dbe4ff', accent1: '#3b4be0', accent2: '#f59e0b', ink: '#141824', variant: 'bauhaus' }),
  emeraldContours: makeEditorialSvg({ id: 'ec', bg1: '#ecfdf5', bg2: '#d1fae5', accent1: '#15803d', accent2: '#0ea5e9', ink: '#0f291e', variant: 'contours' }),
  vermilionOrbs: makeEditorialSvg({ id: 'vo', bg1: '#fff7ed', bg2: '#ffedd5', accent1: '#ea5216', accent2: '#fbbf24', ink: '#1f1612', variant: 'orbs' }),
  slateIsometric: makeEditorialSvg({ id: 'si', bg1: '#f1f5f9', bg2: '#e2e8f0', accent1: '#4338ca', accent2: '#0284c7', ink: '#0f172a', variant: 'isometric' }),
  midnightAurora: makeEditorialSvg({ id: 'ma', bg1: '#0b0e17', bg2: '#161b2c', accent1: '#6366f1', accent2: '#22d3ee', ink: '#f8fafc', variant: 'orbs' }),
  obsidianPrism: makeEditorialSvg({ id: 'op', bg1: '#090b10', bg2: '#151926', accent1: '#f43f5e', accent2: '#818cf8', ink: '#f8fafc', variant: 'prism' }),
  nordicArchitecture: makeEditorialSvg({ id: 'na', bg1: '#f8fafc', bg2: '#eef2f6', accent1: '#0284c7', accent2: '#0f766e', ink: '#0f172a', variant: 'architecture' }),
  fintechGrowth: makeEditorialSvg({ id: 'fg', bg1: '#eff6ff', bg2: '#dbeafe', accent1: '#1d4ed8', accent2: '#10b981', ink: '#0f172a', variant: 'growth' }),
  keynoteHorizon: makeEditorialSvg({ id: 'kh', bg1: '#14111d', bg2: '#271934', accent1: '#f43f5e', accent2: '#f59e0b', ink: '#f8fafc', variant: 'horizon' }),
  botanicalSage: makeEditorialSvg({ id: 'bs', bg1: '#fdfbf7', bg2: '#f3efe3', accent1: '#15803d', accent2: '#d97706', ink: '#1c1917', variant: 'botanical' }),
  studioPortrait: makeEditorialSvg({ id: 'sp', bg1: '#fdf2f8', bg2: '#fce7f3', accent1: '#be185d', accent2: '#f59e0b', ink: '#1f1620', variant: 'editorial-portrait' }),
  productDevices: makeEditorialSvg({ id: 'pd', bg1: '#f5f7ff', bg2: '#e8edff', accent1: '#2563eb', accent2: '#7c3aed', ink: '#111827', variant: 'device-stack' }),
  audioWaveform: makeEditorialSvg({ id: 'aw', bg1: '#0f172a', bg2: '#1e1b4b', accent1: '#38bdf8', accent2: '#a855f7', ink: '#f8fafc', variant: 'waveform' }),
  terracottaArch: makeEditorialSvg({ id: 'ta', bg1: '#faf3eb', bg2: '#f2e4d5', accent1: '#c2410c', accent2: '#d97706', ink: '#261812', variant: 'architecture' }),
};

export const DECK_BACKGROUND_PRESETS: DeckBackgroundPreset[] = [
  {
    id: 'bg_paper_grain',
    label: 'Warm Paper Grain',
    category: 'Grain',
    backgroundColor: '#faf7f0',
    backgroundGradient: null,
    backgroundTexture: 'grain',
    surface: 'cream',
    previewCss: 'radial-gradient(circle at 20% 20%, #fffdf8 0%, #f5efe2 100%)',
    inkColor: '#181a1f',
  },
  {
    id: 'bg_slate_grain',
    label: 'Obsidian Grain Stage',
    category: 'Stage',
    backgroundColor: '#11131a',
    backgroundGradient: { from: '#0f1117', to: '#1b2030', angle: 135 },
    backgroundTexture: 'grain',
    surface: 'ink',
    previewCss: 'linear-gradient(135deg, #0f1117, #1b2030)',
    inkColor: '#f8fafc',
  },
  {
    id: 'bg_cobalt_mesh',
    label: 'Cobalt Mist Mesh',
    category: 'Mesh',
    backgroundColor: '#eef2ff',
    backgroundGradient: { from: '#eef2ff', to: '#dbeafe', angle: 128 },
    backgroundTexture: 'mesh',
    surface: 'paper',
    previewCss: 'linear-gradient(128deg, #eef2ff 0%, #dbeafe 55%, #ede9fe 100%)',
    inkColor: '#161b2e',
  },
  {
    id: 'bg_sunset_mesh',
    label: 'Apricot Blush Mesh',
    category: 'Mesh',
    backgroundColor: '#fff5ee',
    backgroundGradient: { from: '#fff7ed', to: '#fce7f3', angle: 135 },
    backgroundTexture: 'mesh',
    surface: 'cream',
    previewCss: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 45%, #fce7f3 100%)',
    inkColor: '#23161a',
  },
  {
    id: 'bg_aurora_dark_mesh',
    label: 'Aurora Stage Mesh',
    category: 'Stage',
    backgroundColor: '#0c1020',
    backgroundGradient: { from: '#0b0e19', to: '#1e1b4b', angle: 145 },
    backgroundTexture: 'mesh',
    surface: 'ink',
    previewCss: 'linear-gradient(145deg, #0b0e19 0%, #1e1b4b 60%, #164e63 100%)',
    inkColor: '#f8fafc',
  },
  {
    id: 'bg_blueprint_grid',
    label: 'Architect Grid',
    category: 'Geometric',
    backgroundColor: '#f8fafc',
    backgroundGradient: null,
    backgroundTexture: 'grid',
    surface: 'paper',
    previewCss: 'linear-gradient(to right, rgba(59,75,224,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,75,224,0.08) 1px, transparent 1px), #f8fafc',
    inkColor: '#0f172a',
  },
  {
    id: 'bg_dark_grid',
    label: 'Engineering Grid Dark',
    category: 'Stage',
    backgroundColor: '#0e1118',
    backgroundGradient: null,
    backgroundTexture: 'grid',
    surface: 'ink',
    previewCss: 'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px), #0e1118',
    inkColor: '#f8fafc',
  },
  {
    id: 'bg_studio_dots',
    label: 'Editorial Dot Matrix',
    category: 'Geometric',
    backgroundColor: '#ffffff',
    backgroundGradient: null,
    backgroundTexture: 'dots',
    surface: 'paper',
    previewCss: 'radial-gradient(rgba(24,26,31,0.16) 1px, transparent 1px), #ffffff',
    inkColor: '#181a1f',
  },
  {
    id: 'bg_butter_cream',
    label: 'Butter Editorial',
    category: 'Editorial',
    backgroundColor: '#fff0bc',
    backgroundGradient: null,
    backgroundTexture: 'grain',
    surface: 'cream',
    previewCss: '#fff0bc',
    inkColor: '#181a1f',
  },
  {
    id: 'bg_sage_editorial',
    label: 'Botanical Sage',
    category: 'Editorial',
    backgroundColor: '#eef3ea',
    backgroundGradient: { from: '#f4f7f0', to: '#e4ecde', angle: 160 },
    backgroundTexture: 'grain',
    surface: 'paper',
    previewCss: 'linear-gradient(160deg, #f4f7f0, #e4ecde)',
    inkColor: '#172219',
  },
  {
    id: 'bg_crimson_velvet',
    label: 'Keynote Crimson Stage',
    category: 'Stage',
    backgroundColor: '#160d14',
    backgroundGradient: { from: '#160d14', to: '#311022', angle: 135 },
    backgroundTexture: 'mesh',
    surface: 'ink',
    previewCss: 'linear-gradient(135deg, #160d14, #311022)',
    inkColor: '#fdf2f8',
  },
  {
    id: 'bg_emerald_mesh',
    label: 'Mint Studio Mesh',
    category: 'Mesh',
    backgroundColor: '#ecfdf5',
    backgroundGradient: { from: '#ecfdf5', to: '#cffafe', angle: 130 },
    backgroundTexture: 'mesh',
    surface: 'paper',
    previewCss: 'linear-gradient(130deg, #ecfdf5, #cffafe)',
    inkColor: '#0f291e',
  },
];

export const DECK_PHOTO_FRAME_PRESETS: DeckPhotoFramePreset[] = [
  {
    id: 'frame_circle',
    label: 'Circle Portrait',
    frameShape: 'circle',
    maskShape: 'circle',
    width: 340,
    height: 340,
    defaultSrc: DECK_EDITORIAL_ARTWORKS.studioPortrait,
    description: 'Circular drop zone for speaker avatars and hero cutouts.',
    createElements: (x = 470, y = 190, src = DECK_EDITORIAL_ARTWORKS.studioPortrait) => [
      createDeckCanvasElement('image', {
        name: 'Circle Photo Frame',
        x,
        y,
        width: 340,
        height: 340,
        src,
        alt: 'Drop image into circle frame',
        objectFit: 'cover',
        maskShape: 'circle',
        isPhotoFrame: true,
        frameShape: 'circle',
      }),
    ],
  },
  {
    id: 'frame_arch',
    label: 'Editorial Arch',
    frameShape: 'arch',
    maskShape: 'arch',
    width: 340,
    height: 440,
    defaultSrc: DECK_EDITORIAL_ARTWORKS.terracottaArch,
    description: 'Architectural arch frame ideal for posters and lookbooks.',
    createElements: (x = 470, y = 140, src = DECK_EDITORIAL_ARTWORKS.terracottaArch) => [
      createDeckCanvasElement('image', {
        name: 'Arch Photo Frame',
        x,
        y,
        width: 340,
        height: 440,
        src,
        alt: 'Drop image into arch frame',
        objectFit: 'cover',
        maskShape: 'arch',
        isPhotoFrame: true,
        frameShape: 'arch',
      }),
    ],
  },
  {
    id: 'frame_diamond',
    label: 'Diamond Badge',
    frameShape: 'diamond',
    maskShape: 'diamond',
    width: 340,
    height: 340,
    defaultSrc: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    description: 'Crisp rotated diamond cutout for feature callouts.',
    createElements: (x = 470, y = 190, src = DECK_EDITORIAL_ARTWORKS.obsidianPrism) => [
      createDeckCanvasElement('image', {
        name: 'Diamond Photo Frame',
        x,
        y,
        width: 340,
        height: 340,
        src,
        alt: 'Drop image into diamond frame',
        objectFit: 'cover',
        maskShape: 'diamond',
        isPhotoFrame: true,
        frameShape: 'diamond',
      }),
    ],
  },
  {
    id: 'frame_pill',
    label: 'Capsule Pill',
    frameShape: 'pill',
    maskShape: 'pill',
    width: 480,
    height: 240,
    defaultSrc: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    description: 'Horizontal capsule drop zone for banners and split cards.',
    createElements: (x = 400, y = 240, src = DECK_EDITORIAL_ARTWORKS.keynoteHorizon) => [
      createDeckCanvasElement('image', {
        name: 'Pill Photo Frame',
        x,
        y,
        width: 480,
        height: 240,
        src,
        alt: 'Drop image into pill frame',
        objectFit: 'cover',
        maskShape: 'pill',
        isPhotoFrame: true,
        frameShape: 'pill',
      }),
    ],
  },
  {
    id: 'frame_rounded',
    label: 'Soft Card Frame',
    frameShape: 'rounded',
    maskShape: 'rounded',
    width: 440,
    height: 320,
    defaultSrc: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
    description: 'Clean 28px rounded frame for product shots and mockups.',
    createElements: (x = 420, y = 200, src = DECK_EDITORIAL_ARTWORKS.cobaltBauhaus) => [
      createDeckCanvasElement('image', {
        name: 'Rounded Photo Frame',
        x,
        y,
        width: 440,
        height: 320,
        src,
        alt: 'Drop image into rounded frame',
        objectFit: 'cover',
        maskShape: 'rounded',
        isPhotoFrame: true,
        frameShape: 'rounded',
      }),
    ],
  },
  {
    id: 'frame_collage_2x2',
    label: '2×2 Collage Grid',
    frameShape: 'collage-2x2',
    maskShape: 'rounded',
    width: 480,
    height: 480,
    defaultSrc: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
    description: 'Four linked drop-zone cells arranged in a crisp 2×2 grid.',
    createElements: (x = 400, y = 120) => {
      const gid = nextDeckElId('collage');
      const cellW = 232;
      const cellH = 232;
      const gap = 16;
      const sources = [
        DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
        DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
        DECK_EDITORIAL_ARTWORKS.emeraldContours,
        DECK_EDITORIAL_ARTWORKS.botanicalSage,
      ];
      return sources.map((src, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        return createDeckCanvasElement('image', {
          name: `Collage Cell ${idx + 1}`,
          groupId: gid,
          x: x + col * (cellW + gap),
          y: y + row * (cellH + gap),
          width: cellW,
          height: cellH,
          src,
          alt: `Collage photo ${idx + 1}`,
          objectFit: 'cover',
          maskShape: 'rounded',
          borderRadius: 16,
          isPhotoFrame: true,
          frameShape: 'collage-2x2',
        });
      });
    },
  },
];

export function buildPhotoFrameElements(
  frameShape: NonNullable<DeckCanvasElement['frameShape']>,
  x?: number,
  y?: number,
  src?: string
): DeckCanvasElement[] {
  const preset =
    DECK_PHOTO_FRAME_PRESETS.find((p) => p.frameShape === frameShape) || DECK_PHOTO_FRAME_PRESETS[0];
  return preset.createElements(x, y, src);
}

export const DECK_LOCAL_PHOTOS: DeckMediaItem[] = [
  {
    id: 'local_photo_swallowtail',
    kind: 'photo',
    title: 'Tiger Swallowtail Botanical Study',
    category: 'Editorial',
    tags: ['butterfly', 'nature', 'botanical', 'yellow', 'editorial'],
    src: '/deck-media/swallowtail.webp',
    thumbUrl: '/deck-media/swallowtail.webp',
    width: 1024,
    height: 1024,
    author: 'Calque Curatorial',
    license: 'Bundled Studio Asset',
  },
  {
    id: 'local_photo_poppy',
    kind: 'photo',
    title: 'Oriental Poppy Crimson Light',
    category: 'Editorial',
    tags: ['flower', 'poppy', 'crimson', 'botanical', 'light'],
    src: '/deck-media/poppy.webp',
    thumbUrl: '/deck-media/poppy.webp',
    width: 1024,
    height: 1024,
    author: 'Calque Curatorial',
    license: 'Bundled Studio Asset',
  },
  {
    id: 'local_photo_petal',
    kind: 'photo',
    title: 'Scarlet Petal Macro Texture',
    category: 'Editorial',
    tags: ['petal', 'macro', 'red', 'minimal', 'texture'],
    src: '/deck-media/petal.webp',
    thumbUrl: '/deck-media/petal.webp',
    width: 1024,
    height: 1024,
    author: 'Calque Curatorial',
    license: 'Bundled Studio Asset',
  },
  {
    id: 'local_svg_bauhaus',
    kind: 'photo',
    title: 'Cobalt Bauhaus Composition',
    category: 'Abstract',
    tags: ['bauhaus', 'geometry', 'cobalt', 'startup', 'modern'],
    src: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.cobaltBauhaus,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_contours',
    kind: 'photo',
    title: 'Emerald Topography Contours',
    category: 'Abstract',
    tags: ['topography', 'contours', 'strategy', 'emerald', 'consulting'],
    src: DECK_EDITORIAL_ARTWORKS.emeraldContours,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.emeraldContours,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_orbs',
    kind: 'photo',
    title: 'Vermilion Glass Orbs',
    category: 'Gradient',
    tags: ['orbs', 'gradient', 'warm', 'marketing', 'launch'],
    src: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.vermilionOrbs,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_isometric',
    kind: 'photo',
    title: 'Isometric Architecture Cube',
    category: 'Technology',
    tags: ['isometric', 'cube', 'architecture', 'systems', 'product'],
    src: DECK_EDITORIAL_ARTWORKS.slateIsometric,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.slateIsometric,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_aurora',
    kind: 'photo',
    title: 'Midnight Aurora Sphere',
    category: 'Stage',
    tags: ['dark', 'aurora', 'keynote', 'stage', 'ai'],
    src: DECK_EDITORIAL_ARTWORKS.midnightAurora,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.midnightAurora,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_prism',
    kind: 'photo',
    title: 'Obsidian Light Prism',
    category: 'Stage',
    tags: ['prism', 'keynote', 'dark', 'spectrum', 'creative'],
    src: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_nordic',
    kind: 'photo',
    title: 'Nordic Colonnade Geometry',
    category: 'Architecture',
    tags: ['architecture', 'nordic', 'minimal', 'board', 'finance'],
    src: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.nordicArchitecture,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_growth',
    kind: 'photo',
    title: 'Ascending Revenue Pillars',
    category: 'Business',
    tags: ['finance', 'growth', 'bars', 'revenue', 'sales'],
    src: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.fintechGrowth,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_horizon',
    kind: 'photo',
    title: 'Keynote Solar Horizon',
    category: 'Stage',
    tags: ['sunset', 'horizon', 'keynote', 'poster', 'event'],
    src: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_devices',
    kind: 'photo',
    title: 'Workspace Device Stack',
    category: 'Product',
    tags: ['device', 'ui', 'laptop', 'mobile', 'product'],
    src: DECK_EDITORIAL_ARTWORKS.productDevices,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.productDevices,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
  {
    id: 'local_svg_portrait',
    kind: 'photo',
    title: 'Editorial Silhouette Frame',
    category: 'Portfolio',
    tags: ['portrait', 'portfolio', 'brand', 'creative', 'editorial'],
    src: DECK_EDITORIAL_ARTWORKS.studioPortrait,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.studioPortrait,
    width: 800,
    height: 600,
    author: 'Calque Art Direction',
    license: 'Bundled Vector Artwork',
  },
];

export const DECK_LOCAL_VIDEOS: DeckMediaItem[] = [
  {
    id: 'local_vid_aurora_loop',
    kind: 'video',
    title: 'Aurora Ambient Stage Loop',
    category: 'Stage Backdrop',
    tags: ['aurora', 'loop', 'dark', 'keynote', 'ambient'],
    src: DECK_EDITORIAL_ARTWORKS.midnightAurora,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.midnightAurora,
    previewUrl: DECK_EDITORIAL_ARTWORKS.midnightAurora,
    width: 1280,
    height: 720,
    durationSec: 8,
    author: 'Calque Motion Studio',
    license: 'Bundled Motion Preset',
  },
  {
    id: 'local_vid_horizon_pulse',
    kind: 'video',
    title: 'Solar Horizon Opener',
    category: 'Title Intro',
    tags: ['horizon', 'sunset', 'intro', 'reel', 'video'],
    src: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    previewUrl: DECK_EDITORIAL_ARTWORKS.keynoteHorizon,
    width: 1280,
    height: 720,
    durationSec: 6,
    author: 'Calque Motion Studio',
    license: 'Bundled Motion Preset',
  },
  {
    id: 'local_vid_prism_refract',
    kind: 'video',
    title: 'Prism Spectrum B-Roll',
    category: 'Product',
    tags: ['prism', 'light', 'launch', 'tech', 'loop'],
    src: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    previewUrl: DECK_EDITORIAL_ARTWORKS.obsidianPrism,
    width: 1280,
    height: 720,
    durationSec: 10,
    author: 'Calque Motion Studio',
    license: 'Bundled Motion Preset',
  },
  {
    id: 'local_vid_waveform_groove',
    kind: 'video',
    title: 'Audio Spectrum Visualizer',
    category: 'Social',
    tags: ['waveform', 'audio', 'reel', 'podcast', 'music'],
    src: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    previewUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    width: 1280,
    height: 720,
    durationSec: 12,
    author: 'Calque Motion Studio',
    license: 'Bundled Motion Preset',
  },
];

const CURATED_ICON_SPECS: Array<{ id: string; title: string; iconName: string; category: string; tags: string[]; path: string }> = [
  { id: 'ic_sparkles', title: 'Sparkles', iconName: 'Sparkles', category: 'AI & Creative', tags: ['ai', 'magic', 'star'], path: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>' },
  { id: 'ic_rocket', title: 'Rocket Launch', iconName: 'Rocket', category: 'Startup', tags: ['launch', 'gtm', 'growth'], path: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>' },
  { id: 'ic_chart', title: 'Bar Chart', iconName: 'BarChart3', category: 'Data', tags: ['analytics', 'kpi', 'metrics'], path: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>' },
  { id: 'ic_trending', title: 'Trending Up', iconName: 'TrendingUp', category: 'Finance', tags: ['growth', 'revenue', 'up'], path: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>' },
  { id: 'ic_target', title: 'Target Goal', iconName: 'Target', category: 'Strategy', tags: ['goal', 'okr', 'focus'], path: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>' },
  { id: 'ic_shield', title: 'Security Shield', iconName: 'ShieldCheck', category: 'Enterprise', tags: ['security', 'trust', 'compliance'], path: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>' },
  { id: 'ic_layers', title: 'Layers Stack', iconName: 'Layers', category: 'Architecture', tags: ['stack', 'system', 'ui'], path: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>' },
  { id: 'ic_globe', title: 'Global Reach', iconName: 'Globe', category: 'Business', tags: ['world', 'scale', 'global'], path: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>' },
  { id: 'ic_users', title: 'Team Users', iconName: 'Users', category: 'People', tags: ['team', 'hr', 'customers'], path: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
  { id: 'ic_zap', title: 'Lightning Speed', iconName: 'Zap', category: 'Performance', tags: ['fast', 'energy', 'speed'], path: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>' },
  { id: 'ic_compass', title: 'Compass Strategy', iconName: 'Compass', category: 'Consulting', tags: ['direction', 'roadmap', 'plan'], path: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>' },
  { id: 'ic_award', title: 'Award Badge', iconName: 'Award', category: 'Achievements', tags: ['prize', 'quality', 'top'], path: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>' },
  { id: 'ic_clock', title: 'Timeline Clock', iconName: 'Clock', category: 'Operations', tags: ['time', 'schedule', 'sla'], path: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' },
  { id: 'ic_cpu', title: 'Compute Core', iconName: 'Cpu', category: 'Technology', tags: ['ai', 'chip', 'infra'], path: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3"/><path d="M15 1v3"/><path d="M9 20v3"/><path d="M15 20v3"/><path d="M20 9h3"/><path d="M20 14h3"/><path d="M1 9h3"/><path d="M1 14h3"/>' },
  { id: 'ic_book', title: 'Research Book', iconName: 'BookOpen', category: 'Education', tags: ['study', 'learn', 'guide'], path: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>' },
  { id: 'ic_palette', title: 'Design Palette', iconName: 'Palette', category: 'Creative', tags: ['brand', 'color', 'studio'], path: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>' },
];

export const DECK_LOCAL_ICONS: DeckMediaItem[] = CURATED_ICON_SPECS.map((spec) => {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="#181a1f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${spec.path}</svg>`;
  const dataUrl = svgToDataUrl(svgMarkup);
  return {
    id: spec.id,
    kind: 'icon',
    title: spec.title,
    category: spec.category,
    tags: spec.tags,
    src: dataUrl,
    thumbUrl: dataUrl,
    width: 64,
    height: 64,
    iconName: spec.iconName,
    svgMarkup,
    author: 'Calque Icon Set',
    license: 'MIT',
  };
});

function buildBeatTimes(bpm: number, durationSec: number): number[] {
  const step = 60 / Math.max(40, bpm);
  const out: number[] = [];
  for (let t = 0; t < durationSec - 0.05; t += step) {
    out.push(Number(t.toFixed(3)));
  }
  return out;
}

export const DECK_LOCAL_AUDIO: DeckMediaItem[] = [
  {
    id: 'local_audio_clarity',
    kind: 'audio',
    title: 'Editorial Pulse (110 BPM)',
    category: 'Corporate & Clean',
    tags: ['ambient', 'clean', 'product', 'startup', 'beat'],
    src: 'calque-synth://local_audio_clarity',
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    durationSec: 24,
    author: 'Calque Sound Lab',
    license: 'Procedural Web Audio Loop',
    audioPreset: {
      bpm: 110,
      key: 'C maj',
      mood: 'Focused & Optimistic',
      waveform: [0.35, 0.72, 0.54, 0.88, 0.42, 0.76, 0.62, 0.91, 0.48, 0.69, 0.83, 0.44, 0.74, 0.58, 0.86, 0.39],
      notesHz: [261.63, 329.63, 392.0, 523.25],
      beatTimesSec: buildBeatTimes(110, 24),
    },
  },
  {
    id: 'local_audio_keynote',
    kind: 'audio',
    title: 'Mainstage Horizon (120 BPM)',
    category: 'Keynote & Launch',
    tags: ['keynote', 'cinematic', 'launch', 'energetic', 'beat'],
    src: 'calque-synth://local_audio_keynote',
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    durationSec: 24,
    author: 'Calque Sound Lab',
    license: 'Procedural Web Audio Loop',
    audioPreset: {
      bpm: 120,
      key: 'A min',
      mood: 'Bold & Driving',
      waveform: [0.45, 0.92, 0.6, 0.95, 0.52, 0.86, 0.64, 0.94, 0.48, 0.89, 0.68, 0.92, 0.51, 0.84, 0.62, 0.9],
      notesHz: [220.0, 261.63, 329.63, 440.0],
      beatTimesSec: buildBeatTimes(120, 24),
    },
  },
  {
    id: 'local_audio_warm_lofi',
    kind: 'audio',
    title: 'Warm Studio Rhodes (88 BPM)',
    category: 'Editorial & Calm',
    tags: ['lofi', 'calm', 'portfolio', 'study', 'soft'],
    src: 'calque-synth://local_audio_warm_lofi',
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    durationSec: 24,
    author: 'Calque Sound Lab',
    license: 'Procedural Web Audio Loop',
    audioPreset: {
      bpm: 88,
      key: 'F maj7',
      mood: 'Warm & Reflective',
      waveform: [0.28, 0.46, 0.38, 0.54, 0.32, 0.48, 0.41, 0.56, 0.3, 0.44, 0.36, 0.52, 0.34, 0.47, 0.39, 0.5],
      notesHz: [174.61, 220.0, 261.63, 329.63],
      beatTimesSec: buildBeatTimes(88, 24),
    },
  },
  {
    id: 'local_audio_reel_pop',
    kind: 'audio',
    title: 'Social Reel Snap (128 BPM)',
    category: 'Social & Reel',
    tags: ['reel', 'fast', 'social', 'upbeat', 'promo'],
    src: 'calque-synth://local_audio_reel_pop',
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    durationSec: 20,
    author: 'Calque Sound Lab',
    license: 'Procedural Web Audio Loop',
    audioPreset: {
      bpm: 128,
      key: 'D min',
      mood: 'Punchy & Modern',
      waveform: [0.5, 0.96, 0.42, 0.9, 0.56, 0.98, 0.44, 0.92, 0.52, 0.95, 0.46, 0.88, 0.58, 0.97, 0.45, 0.91],
      notesHz: [293.66, 349.23, 440.0, 587.33],
      beatTimesSec: buildBeatTimes(128, 20),
    },
  },
  {
    id: 'local_audio_boardroom',
    kind: 'audio',
    title: 'Executive Minimalist (96 BPM)',
    category: 'Executive',
    tags: ['board', 'finance', 'consulting', 'minimal', 'subtle'],
    src: 'calque-synth://local_audio_boardroom',
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    durationSec: 24,
    author: 'Calque Sound Lab',
    license: 'Procedural Web Audio Loop',
    audioPreset: {
      bpm: 96,
      key: 'G maj',
      mood: 'Composed & Confident',
      waveform: [0.24, 0.52, 0.36, 0.58, 0.28, 0.5, 0.38, 0.6, 0.26, 0.49, 0.34, 0.55, 0.28, 0.51, 0.35, 0.54],
      notesHz: [196.0, 246.94, 293.66, 392.0],
      beatTimesSec: buildBeatTimes(96, 24),
    },
  },
  {
    id: 'local_audio_kinetic',
    kind: 'audio',
    title: 'Kinetic Sprint (134 BPM)',
    category: 'Product Demo',
    tags: ['demo', 'tech', 'kinetic', 'fast', 'beat'],
    src: 'calque-synth://local_audio_kinetic',
    thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
    durationSec: 20,
    author: 'Calque Sound Lab',
    license: 'Procedural Web Audio Loop',
    audioPreset: {
      bpm: 134,
      key: 'E min',
      mood: 'Crisp & Kinetic',
      waveform: [0.6, 0.94, 0.48, 0.92, 0.62, 0.96, 0.5, 0.9, 0.64, 0.95, 0.52, 0.91, 0.59, 0.94, 0.49, 0.89],
      notesHz: [164.81, 246.94, 329.63, 493.88],
      beatTimesSec: buildBeatTimes(134, 20),
    },
  },
];

export function searchLocalDeckMedia(
  type: DeckMediaKind,
  query = '',
  page = 1,
  perPage = 18
): DeckMediaItem[] {
  const pool =
    type === 'video'
      ? DECK_LOCAL_VIDEOS
      : type === 'icon'
        ? DECK_LOCAL_ICONS
        : type === 'audio'
          ? DECK_LOCAL_AUDIO
          : DECK_LOCAL_PHOTOS;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? pool.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
      )
    : pool;

  const source = filtered.length > 0 ? filtered : pool;
  const safePage = Math.max(1, Math.floor(page));
  const safePerPage = Math.max(1, Math.min(40, Math.floor(perPage)));
  const start = ((safePage - 1) * safePerPage) % source.length;
  const sliced = source.slice(start, start + safePerPage);
  return sliced.length > 0 ? sliced : source.slice(0, safePerPage);
}
