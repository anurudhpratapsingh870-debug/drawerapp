import type { DeckSlide } from './deckEngine';

export type SlideScope = 'all' | 'current' | 'range';

export function selectDeckPages(slides: DeckSlide[], scope: SlideScope, range: string, current = 0, includeHidden = false) {
  const numbers = new Set<number>();
  const invalid = (error: string) => ({ slides: [] as DeckSlide[], numbers: [] as number[], error });
  if (!slides.length) return invalid('Add a slide before choosing pages.');
  if (scope === 'all') {
    slides.forEach((slide, index) => {
      if (includeHidden || !slide.hidden) numbers.add(index + 1);
    });
  } else if (scope === 'current') {
    if (!slides[current]) return invalid('Choose an existing slide.');
    numbers.add(current + 1);
  } else {
    for (const part of range.split(',')) {
      const match = /^\s*(\d+)\s*(?:[-–—]\s*(\d+)\s*)?$/.exec(part);
      if (!match) return invalid('Enter page numbers or ranges, such as 1–3, 5.');
      const start = Number(match[1]);
      const end = Number(match[2] ?? match[1]);
      if (start < 1 || end > slides.length || start > end) {
        return invalid('Use ascending ranges between 1 and ' + slides.length + '.');
      }
      for (let n = start; n <= end; n++) numbers.add(n);
    }
  }
  if (!numbers.size) return invalid('All pages are hidden. Choose a specific page or range.');
  const ordered = [...numbers];
  return {
    numbers: ordered,
    slides: ordered.map(n => {
      const slide = slides[n - 1];
      return slide.hidden && !includeHidden ? { ...slide, hidden: false } : slide;
    }),
    error: '',
  };
}
