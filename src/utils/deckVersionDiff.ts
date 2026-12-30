import type { DeckState } from './deckEngine';

export interface SlideDiffEntry {
  slideId: string;
  title: string;
  status: 'added' | 'removed' | 'modified' | 'unchanged';
  addedElements: number;
  removedElements: number;
  changedElements: number;
  wordDelta: number;
  backgroundChanged: boolean;
}

export interface DeckVersionDiff {
  addedSlides: number;
  removedSlides: number;
  modifiedSlides: number;
  totalWordDelta: number;
  entries: SlideDiffEntry[];
}

function countSlideWords(slide: DeckState['slides'][number]): number {
  const parts = [
    slide.title || '',
    slide.subtitle || '',
    slide.speakerNotes || '',
    ...(slide.bullets || []),
    ...(slide.elements || []).map((e) => e.text || e.label || ''),
  ];
  return parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Computes structural, element, background, and word-count diffs between two
 * persisted DeckState revisions for the Version History modal.
 */
export function computeDeckVersionDiff(before: DeckState, after: DeckState): DeckVersionDiff {
  const bMap = new Map(before.slides.map((s) => [s.id, s]));
  const aMap = new Map(after.slides.map((s) => [s.id, s]));
  const entries: SlideDiffEntry[] = [];
  let addedSlides = 0;
  let removedSlides = 0;
  let modifiedSlides = 0;
  let totalWordDelta = 0;

  for (const a of after.slides) {
    const b = bMap.get(a.id);
    const aWords = countSlideWords(a);
    if (!b) {
      addedSlides++;
      totalWordDelta += aWords;
      entries.push({
        slideId: a.id,
        title: a.title || 'Untitled slide',
        status: 'added',
        addedElements: a.elements?.length || 0,
        removedElements: 0,
        changedElements: 0,
        wordDelta: aWords,
        backgroundChanged: false,
      });
      continue;
    }

    const bWords = countSlideWords(b);
    const wordDelta = aWords - bWords;
    totalWordDelta += wordDelta;

    const bEls = new Map((b.elements || []).map((e) => [e.id, e]));
    const aEls = new Map((a.elements || []).map((e) => [e.id, e]));
    let addedElements = 0;
    let removedElements = 0;
    let changedElements = 0;

    for (const [eid, aEl] of aEls) {
      const bEl = bEls.get(eid);
      if (!bEl) addedElements++;
      else if (JSON.stringify(bEl) !== JSON.stringify(aEl)) changedElements++;
    }
    for (const eid of bEls.keys()) {
      if (!aEls.has(eid)) removedElements++;
    }

    const backgroundChanged =
      (b.backgroundColor || '') !== (a.backgroundColor || '') ||
      JSON.stringify(b.backgroundGradient || null) !== JSON.stringify(a.backgroundGradient || null);

    const changed =
      addedElements > 0 ||
      removedElements > 0 ||
      changedElements > 0 ||
      backgroundChanged ||
      wordDelta !== 0 ||
      b.title !== a.title ||
      b.subtitle !== a.subtitle;

    if (changed) modifiedSlides++;
    entries.push({
      slideId: a.id,
      title: a.title || b.title || 'Untitled slide',
      status: changed ? 'modified' : 'unchanged',
      addedElements,
      removedElements,
      changedElements,
      wordDelta,
      backgroundChanged,
    });
  }

  for (const b of before.slides) {
    if (!aMap.has(b.id)) {
      removedSlides++;
      const bWords = countSlideWords(b);
      totalWordDelta -= bWords;
      entries.push({
        slideId: b.id,
        title: b.title || 'Removed slide',
        status: 'removed',
        addedElements: 0,
        removedElements: b.elements?.length || 0,
        changedElements: 0,
        wordDelta: -bWords,
        backgroundChanged: false,
      });
    }
  }

  return { addedSlides, removedSlides, modifiedSlides, totalWordDelta, entries };
}
