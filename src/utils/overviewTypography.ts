export interface SpecimenMetrics {
  glyphCount: number;
  wordCount: number;
  displaySizePx: number;
  cursiveSizePx: number;
  captionSizePx: number;
  scaleRatioLabel: string;
}

export const OVERVIEW_SPECIMEN_PRESETS = [
  'Architectural Clarity',
  'Draft Without Friction',
  'Fluid Ink & Precision',
  'Spatial Systems Thinking',
] as const;

/**
 * Pure typographic proportion calculator used by the Overview Specimen Showcase.
 * Scales display and cursive specimen sizes cleanly based on phrase length
 * so multi-word and concise phrases both sit inside an optically balanced box.
 */
export function computeSpecimenMetrics(rawText: string): SpecimenMetrics {
  const normalized = rawText.trim();
  const glyphs = normalized.length;
  const words = normalized ? normalized.split(/\s+/).filter(Boolean).length : 0;

  let displaySizePx = 44;
  if (glyphs > 36) displaySizePx = 28;
  else if (glyphs > 26) displaySizePx = 32;
  else if (glyphs > 18) displaySizePx = 38;

  const cursiveSizePx = Math.round(displaySizePx * 1.12);
  const captionSizePx = Math.max(12, Math.round(displaySizePx * 0.34));

  return {
    glyphCount: glyphs,
    wordCount: words,
    displaySizePx,
    cursiveSizePx,
    captionSizePx,
    scaleRatioLabel: '1 : 1.618',
  };
}
