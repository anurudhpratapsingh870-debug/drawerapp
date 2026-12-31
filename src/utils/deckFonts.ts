export interface DeckCuratedFont {
  name: string;
  category: 'Sans' | 'Serif' | 'Display' | 'Script' | 'Mono';
  css: string;
  googleSpec?: string;
  /** Real loaded weights shipped by this family (prevents synthetic faux-bold). */
  weights: readonly (400 | 500 | 600 | 700)[];
}

export const DECK_CURATED_FONTS: DeckCuratedFont[] = [
  { name: 'DM Sans', category: 'Sans', css: "'DM Sans', system-ui, sans-serif", weights: [400, 500, 600, 700] },
  { name: 'Instrument Serif', category: 'Serif', css: "'Instrument Serif', Georgia, serif", weights: [400] },
  { name: 'IBM Plex Sans', category: 'Sans', css: "'IBM Plex Sans', system-ui, sans-serif", googleSpec: 'IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400', weights: [400, 500, 600, 700] },
  { name: 'JetBrains Mono', category: 'Mono', css: "'JetBrains Mono', ui-monospace, monospace", googleSpec: 'JetBrains+Mono:wght@400;500;600;700', weights: [400, 500, 600, 700] },
  { name: 'Inter', category: 'Sans', css: "'Inter', system-ui, sans-serif", googleSpec: 'Inter:wght@400;500;600;700', weights: [400, 500, 600, 700] },
  { name: 'Plus Jakarta Sans', category: 'Sans', css: "'Plus Jakarta Sans', system-ui, sans-serif", googleSpec: 'Plus+Jakarta+Sans:wght@400;500;600;700', weights: [400, 500, 600, 700] },
  { name: 'Space Grotesk', category: 'Display', css: "'Space Grotesk', system-ui, sans-serif", googleSpec: 'Space+Grotesk:wght@400;500;600;700', weights: [400, 500, 600, 700] },
  { name: 'Outfit', category: 'Sans', css: "'Outfit', system-ui, sans-serif", googleSpec: 'Outfit:wght@400;500;600;700', weights: [400, 500, 600, 700] },
  { name: 'Sora', category: 'Display', css: "'Sora', system-ui, sans-serif", googleSpec: 'Sora:wght@400;500;600;700', weights: [400, 500, 600, 700] },
  { name: 'Playfair Display', category: 'Serif', css: "'Playfair Display', Georgia, serif", googleSpec: 'Playfair+Display:ital,wght@0,400;0,600;0,700;1,400', weights: [400, 600, 700] },
  { name: 'Fraunces', category: 'Serif', css: "'Fraunces', Georgia, serif", googleSpec: 'Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400', weights: [400, 600, 700] },
  { name: 'Cormorant Garamond', category: 'Serif', css: "'Cormorant Garamond', Georgia, serif", googleSpec: 'Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400', weights: [400, 600, 700] },
  { name: 'Lora', category: 'Serif', css: "'Lora', Georgia, serif", googleSpec: 'Lora:ital,wght@0,400;0,600;0,700;1,400', weights: [400, 600, 700] },
  { name: 'Syne', category: 'Display', css: "'Syne', system-ui, sans-serif", googleSpec: 'Syne:wght@500;600;700', weights: [500, 600, 700] },
  { name: 'Anton', category: 'Display', css: "'Anton', Impact, sans-serif", googleSpec: 'Anton', weights: [400] },
  { name: 'Caveat', category: 'Script', css: "'Caveat', cursive", googleSpec: 'Caveat:wght@500;600;700', weights: [500, 600, 700] },
];

export type DeckFontWeight = 400 | 500 | 600 | 700;
const ALL_DEFAULT_WEIGHTS: readonly DeckFontWeight[] = [400, 500, 600, 700];

export function getFontAvailableWeights(fontName?: string): readonly DeckFontWeight[] {
  const found = DECK_CURATED_FONTS.find((f) => f.name === fontName);
  return found ? found.weights : ALL_DEFAULT_WEIGHTS;
}

export function canFontBeBold(fontName?: string): boolean {
  return getFontAvailableWeights(fontName).some((w) => w >= 600);
}

export function clampFontWeight(fontName: string | undefined, weight: number | undefined): DeckFontWeight {
  const available = getFontAvailableWeights(fontName);
  const target = weight ?? 400;
  let best = available[0];
  let bestDiff = Math.abs(target - best);
  for (const w of available) {
    const diff = Math.abs(target - w);
    if (diff < bestDiff) {
      best = w;
      bestDiff = diff;
    }
  }
  return best;
}

const loadedFonts = new Set<string>(['DM Sans', 'Instrument Serif']);

export function getDeckFontCss(fontName?: string): string {
  const found = DECK_CURATED_FONTS.find((f) => f.name === fontName);
  if (found) return found.css;
  if (!fontName) return "'DM Sans', system-ui, sans-serif";
  return `'${fontName}', 'DM Sans', system-ui, sans-serif`;
}

export function ensureDeckFontLoaded(fontName?: string): void {
  if (typeof document === 'undefined' || !fontName || loadedFonts.has(fontName)) return;
  const meta = DECK_CURATED_FONTS.find((f) => f.name === fontName);
  if (!meta?.googleSpec) {
    loadedFonts.add(fontName);
    return;
  }
  const id = `calque-gfont-${meta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  if (!document.getElementById(id)) {
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${meta.googleSpec}&display=swap`;
    document.head.appendChild(link);
  }
  loadedFonts.add(fontName);
}

export function ensureAllDeckFontsLoaded(): void {
  DECK_CURATED_FONTS.forEach((f) => {
    if (f.googleSpec) ensureDeckFontLoaded(f.name);
  });
}
