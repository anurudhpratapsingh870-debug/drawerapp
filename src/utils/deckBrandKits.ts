import type { DeckBrandKit, DeckState } from './deckEngine';

export interface NamedDeckBrandKit extends DeckBrandKit {
  id: string;
  name: string;
  secondaryColor: string;
  palette: string[];
  bodyFont: string;
  logoDataUrl?: string;
  voiceNotes?: string;
}

const BRAND_KITS_KEY = 'calque_deck_brand_kits_v1';

export const DEFAULT_NAMED_BRAND_KITS: NamedDeckBrandKit[] = [
  {
    id: 'bk_calque',
    name: 'Calque Precision',
    logoLabel: 'CALQUE',
    footerText: 'Calque Studio · Presentation',
    accentColor: '#3b4be0',
    secondaryColor: '#181a1f',
    palette: ['#3b4be0', '#181a1f', '#f3f3ef', '#15803d', '#d97706'],
    headingFont: 'geometric',
    bodyFont: 'DM Sans',
    voiceNotes: 'Clear, concise, factual engineering voice.',
    locked: false,
  },
  {
    id: 'bk_flora',
    name: 'Flora Editorial',
    logoLabel: 'FLORA',
    footerText: 'Flora · Exhibition Series',
    accentColor: '#ea5216',
    secondaryColor: '#1f1c18',
    palette: ['#ea5216', '#fff0bc', '#f8d7da', '#1f1c18', '#3b4be0'],
    headingFont: 'editorial',
    bodyFont: 'DM Sans',
    voiceNotes: 'Warm gallery tone with generous whitespace and serif headlines.',
    locked: false,
  },
  {
    id: 'bk_slate_exec',
    name: 'Executive Slate',
    logoLabel: 'EXEC',
    footerText: 'Quarterly Board Review',
    accentColor: '#0f172a',
    secondaryColor: '#0284c7',
    palette: ['#0f172a', '#0284c7', '#e2e8f0', '#059669', '#dc2626'],
    headingFont: 'geometric',
    bodyFont: 'IBM Plex Sans',
    voiceNotes: 'Boardroom directness with crisp data hierarchy.',
    locked: false,
  },
];

export function loadNamedBrandKits(): NamedDeckBrandKit[] {
  try {
    if (typeof window === 'undefined') return DEFAULT_NAMED_BRAND_KITS;
    const raw = window.localStorage.getItem(BRAND_KITS_KEY);
    if (!raw) return DEFAULT_NAMED_BRAND_KITS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_NAMED_BRAND_KITS;
    return parsed as NamedDeckBrandKit[];
  } catch {
    return DEFAULT_NAMED_BRAND_KITS;
  }
}

export function saveNamedBrandKits(kits: NamedDeckBrandKit[]): void {
  try {
    window.localStorage.setItem(BRAND_KITS_KEY, JSON.stringify(kits.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
}

export function applyBrandKitToDeckState(state: DeckState, kit: NamedDeckBrandKit): DeckState {
  const headingFamily =
    kit.headingFont === 'editorial'
      ? 'Instrument Serif'
      : kit.headingFont === 'mono'
        ? 'JetBrains Mono'
        : 'DM Sans';
  return {
    ...state,
    brandKit: {
      locked: kit.locked,
      footerText: kit.footerText,
      logoLabel: kit.logoLabel,
      accentColor: kit.accentColor,
      headingFont: kit.headingFont,
    },
    slides: state.slides.map((sl) => ({
      ...sl,
      bodyFont: kit.bodyFont,
      elements: sl.elements?.map((el) => {
        if (el.kind === 'text') {
          const isHeading = el.role === 'display' || el.role === 'heading' || (el.fontSize || 0) >= 34;
          return {
            ...el,
            fontFamily: isHeading ? headingFamily : kit.bodyFont,
            color: isHeading ? kit.secondaryColor : el.color,
          };
        }
        return el;
      }),
    })),
  };
}
