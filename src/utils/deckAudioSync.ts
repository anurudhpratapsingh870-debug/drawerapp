import type { DeckAudioTrack, DeckSlide } from './deckEngine';

export interface BeatDetectionOptions {
  minBpm?: number;
  maxBpm?: number;
}

/**
 * Pure TypeScript energy-flux transient peak detector.
 * Works identically in unit tests (Float32Array) and browsers (AudioBuffer.getChannelData(0)).
 */
export function detectAudioBeatsFromSamples(
  samples: Float32Array,
  sampleRate: number,
  options: BeatDetectionOptions = {}
): number[] {
  if (!samples || samples.length === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return [];
  }

  const maxBpm = Math.max(40, Math.min(300, options.maxBpm ?? 180));
  const minBpm = Math.max(30, Math.min(maxBpm, options.minBpm ?? 50));
  void minBpm;

  const winSize = Math.max(64, Math.round(sampleRate * 0.02)); // ~20ms analysis window
  const hopSize = Math.max(32, Math.round(winSize / 2)); // ~10ms hop

  if (samples.length < winSize) {
    return [];
  }

  const frameCount = Math.floor((samples.length - winSize) / hopSize) + 1;
  const energies = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const start = f * hopSize;
    let sumSq = 0;
    for (let i = 0; i < winSize; i++) {
      const s = samples[start + i];
      sumSq += s * s;
    }
    energies[f] = Math.sqrt(sumSq / winSize);
  }

  const flux = new Float32Array(frameCount);
  let maxFlux = 0;
  for (let f = 1; f < frameCount; f++) {
    const diff = energies[f] - energies[f - 1];
    const val = diff > 0 ? diff : 0;
    flux[f] = val;
    if (val > maxFlux) maxFlux = val;
  }

  if (maxFlux <= 1e-6) {
    return [];
  }

  const localRadius = 15; // ~150ms neighborhood each side
  const minSpacingSec = 60 / maxBpm;
  const minFloor = maxFlux * 0.12;

  const candidates: Array<{ timeSec: number; strength: number }> = [];

  for (let f = 1; f < frameCount - 1; f++) {
    const val = flux[f];
    if (val < minFloor) continue;
    // Strict local peak in flux
    if (val < flux[f - 1] || val <= flux[f + 1]) continue;

    const lo = Math.max(0, f - localRadius);
    const hi = Math.min(frameCount - 1, f + localRadius);
    const count = hi - lo + 1;
    let sum = 0;
    for (let k = lo; k <= hi; k++) sum += flux[k];
    const mean = sum / count;

    let varSum = 0;
    for (let k = lo; k <= hi; k++) {
      const d = flux[k] - mean;
      varSum += d * d;
    }
    const std = Math.sqrt(varSum / count);
    const threshold = Math.max(minFloor, mean + 1.2 * std);

    if (val >= threshold) {
      const timeSec = Math.round(((f * hopSize) / sampleRate) * 1000) / 1000;
      candidates.push({ timeSec, strength: val });
    }
  }

  // Refractory period filter keeping strongest transient inside minSpacingSec
  const accepted: Array<{ timeSec: number; strength: number }> = [];
  for (const cand of candidates) {
    const prev = accepted[accepted.length - 1];
    if (prev && cand.timeSec - prev.timeSec < minSpacingSec) {
      if (cand.strength > prev.strength) {
        accepted[accepted.length - 1] = cand;
      }
      continue;
    }
    accepted.push(cand);
  }

  return accepted.map((a) => a.timeSec);
}

/**
 * Extracts mono samples from a Web Audio API AudioBuffer and detects beat timestamps in seconds.
 */
export function detectAudioBeatsFromBuffer(
  audioBuffer: AudioBuffer,
  options: BeatDetectionOptions = {}
): number[] {
  if (!audioBuffer || audioBuffer.length === 0 || audioBuffer.numberOfChannels <= 0) {
    return [];
  }
  const ch0 = audioBuffer.getChannelData(0);
  if (audioBuffer.numberOfChannels === 1) {
    return detectAudioBeatsFromSamples(ch0, audioBuffer.sampleRate, options);
  }
  // Average channels into mono mix for accurate multi-channel transient detection
  const ch1 = audioBuffer.getChannelData(1);
  const mono = new Float32Array(ch0.length);
  for (let i = 0; i < ch0.length; i++) {
    mono[i] = 0.5 * (ch0[i] + ch1[i]);
  }
  return detectAudioBeatsFromSamples(mono, audioBuffer.sampleRate, options);
}

/**
 * Adjusts each slide's `sceneDurationSec` so cumulative slide transitions snap
 * to the nearest detected musical beat while preserving a 0.5s minimum duration.
 */
export function snapSlideDurationsToBeats(
  slides: DeckSlide[],
  beatTimesSec: number[]
): DeckSlide[] {
  if (!Array.isArray(slides) || slides.length === 0) return slides;
  const sortedBeats = Array.from(
    new Set(
      (beatTimesSec || [])
        .filter((b) => Number.isFinite(b) && b > 0)
        .map((b) => Math.round(b * 1000) / 1000)
    )
  ).sort((a, b) => a - b);

  if (sortedBeats.length === 0) return slides;

  let cursorSec = 0;
  return slides.map((slide) => {
    const baseDur = Math.max(0.5, Number(slide.sceneDurationSec) || 5);
    const targetEnd = cursorSec + baseDur;
    const minEnd = cursorSec + 0.5;

    let bestBeat: number | null = null;
    let bestDiff = Infinity;
    for (const beat of sortedBeats) {
      if (beat < minEnd) continue;
      const diff = Math.abs(beat - targetEnd);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestBeat = beat;
      }
    }

    if (bestBeat === null) {
      cursorSec = targetEnd;
      return slide;
    }

    const snappedDur = Math.max(0.5, Math.round((bestBeat - cursorSec) * 100) / 100);
    cursorSec += snappedDur;
    return {
      ...slide,
      sceneDurationSec: snappedDur,
    };
  });
}

/**
 * Computes linear gain in [0, 1] for a background audio track at `timeSec`,
 * honoring mute, normalized volume (0..1 or 0..100), fadeInSec, and fadeOutSec.
 */
export function computeAudioEnvelopeGain(
  timeSec: number,
  durationSec: number,
  track: DeckAudioTrack
): number {
  if (!track || track.muted) return 0;
  if (!Number.isFinite(timeSec) || !Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (timeSec < 0 || timeSec > durationSec) return 0;

  const rawVol = Number.isFinite(track.volume) ? track.volume : 1;
  const baseVolume = rawVol > 1 ? Math.max(0, Math.min(1, rawVol / 100)) : Math.max(0, Math.min(1, rawVol));
  if (baseVolume <= 0) return 0;

  const fadeIn = Math.max(0, Number(track.fadeInSec) || 0);
  const fadeOut = Math.max(0, Number(track.fadeOutSec) || 0);

  const inFactor = fadeIn > 0 && timeSec < fadeIn ? Math.max(0, Math.min(1, timeSec / fadeIn)) : 1;
  const remaining = durationSec - timeSec;
  const outFactor = fadeOut > 0 && remaining < fadeOut ? Math.max(0, Math.min(1, remaining / fadeOut)) : 1;

  return Math.round(baseVolume * Math.min(inFactor, outFactor) * 10000) / 10000;
}
