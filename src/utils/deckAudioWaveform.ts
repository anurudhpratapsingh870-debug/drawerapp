/**
 * Audio waveform peak generator and narration ducking envelope helpers.
 */
export function generateDeterministicWaveformPeaks(seed: string, barCount = 48): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const peaks: number[] = [];
  for (let i = 0; i < barCount; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const raw = (Math.abs(h) % 1000) / 1000;
    const env = Math.sin((i / Math.max(1, barCount - 1)) * Math.PI) * 0.55 + 0.45;
    peaks.push(Math.max(0.12, Math.min(1, Math.round(raw * env * 100) / 100)));
  }
  return peaks;
}

/**
 * Computes normalized volume multiplier (0..1) for background music when
 * slide narration is active (smooth ducking).
 */
export function computeDuckedMusicGain(
  baseVolume: number,
  isNarrationPlaying: boolean,
  duckLevel = 0.25
): number {
  const clampedBase = Math.max(0, Math.min(1, baseVolume));
  const clampedDuck = Math.max(0.05, Math.min(1, duckLevel));
  return isNarrationPlaying ? Math.round(clampedBase * clampedDuck * 1000) / 1000 : clampedBase;
}
