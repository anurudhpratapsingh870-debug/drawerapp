import { getContrastRatio, getSlideBgColor } from './deckCanvas';
import type { DeckCanvasElement, DeckSlide, DeckState } from './deckEngine';

export interface DeckA11yIssue {
  slideId: string;
  slideIndex: number;
  elementId?: string;
  rule: 'contrast' | 'font-size' | 'missing-alt' | 'missing-title';
  severity: 'error' | 'warning';
  message: string;
}

/**
 * Computes logical top-to-bottom, left-to-right reading order for assistive tech
 * and tagged accessible PDF exports.
 */
export function computeSlideReadingOrder(slide: DeckSlide): DeckCanvasElement[] {
  return [...(slide.elements || [])]
    .filter((e) => !e.hidden)
    .sort((a, b) => {
      if (Math.abs(a.y - b.y) <= 28) return a.x - b.x;
      return a.y - b.y;
    });
}

/**
 * Full WCAG 2.2 AA slide deck accessibility audit (projector readability floor >= 14px,
 * AA contrast >= 4.5:1 normal / 3:1 large, image alt text, and non-empty slide titles).
 */
export function auditDeckAccessibility(state: DeckState): {
  score: number;
  passedSlides: number;
  issues: DeckA11yIssue[];
} {
  const issues: DeckA11yIssue[] = [];
  let passedSlides = 0;

  state.slides.forEach((sl, slideIndex) => {
    if (sl.hidden) return;
    const beforeCount = issues.length;
    const bg = getSlideBgColor(sl);
    const hasHeading =
      Boolean(sl.title?.trim()) ||
      (sl.elements || []).some((e) => e.kind === 'text' && (e.fontSize || 0) >= 28 && Boolean(e.text?.trim()));

    if (!hasHeading) {
      issues.push({
        slideId: sl.id,
        slideIndex,
        rule: 'missing-title',
        severity: 'warning',
        message: `Slide ${slideIndex + 1} has no clear heading for screen readers.`,
      });
    }

    for (const el of sl.elements || []) {
      if (el.hidden) continue;
      if (el.kind === 'text') {
        const fs = el.fontSize || 16;
        if (fs < 14) {
          issues.push({
            slideId: sl.id,
            slideIndex,
            elementId: el.id,
            rule: 'font-size',
            severity: 'warning',
            message: `Text "${(el.text || '').slice(0, 24)}" is ${fs}px (below 14px projector floor).`,
          });
        }
        const ratio = getContrastRatio(el.color || '#181a1f', el.bgFill || bg);
        const minRatio = fs >= 24 ? 3.0 : 4.5;
        if (ratio < minRatio) {
          issues.push({
            slideId: sl.id,
            slideIndex,
            elementId: el.id,
            rule: 'contrast',
            severity: 'error',
            message: `Contrast ${ratio}:1 fails WCAG AA (${minRatio}:1 required).`,
          });
        }
      }
      if (el.kind === 'image' && !el.alt?.trim()) {
        issues.push({
          slideId: sl.id,
          slideIndex,
          elementId: el.id,
          rule: 'missing-alt',
          severity: 'warning',
          message: `Image on Slide ${slideIndex + 1} is missing alt text.`,
        });
      }
    }

    if (issues.length === beforeCount) passedSlides++;
  });

  const penalty = issues.reduce((acc, i) => acc + (i.severity === 'error' ? 14 : 6), 0);
  return {
    score: Math.max(0, 100 - penalty),
    passedSlides,
    issues,
  };
}

export function exportDeckAccessibleMarkdown(state: DeckState): string {
  return state.slides
    .filter((s) => !s.hidden)
    .map((sl, idx) => {
      const ordered = computeSlideReadingOrder(sl);
      const lines = [`## Slide ${idx + 1}: ${sl.title || 'Untitled'}`];
      for (const el of ordered) {
        if (el.kind === 'text' && el.text?.trim()) lines.push(el.text.trim());
        else if (el.kind === 'image') lines.push(`[Image: ${el.alt || 'No description provided'}]`);
        else if (el.kind === 'chart' && el.chartData) lines.push(`[Chart (${el.chartData.chartType}): ${el.chartData.seriesNames.join(', ')}]`);
        else if (el.kind === 'table' && el.tableData) lines.push(`[Table: ${el.tableData.headers.join(' | ')}]`);
      }
      if (sl.speakerNotes?.trim()) lines.push(`\n> Notes: ${sl.speakerNotes.trim()}`);
      return lines.join('\n\n');
    })
    .join('\n\n---\n\n');
}
