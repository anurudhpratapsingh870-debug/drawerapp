import { useCallback, useEffect, useState } from 'react';
import { SOUND_PRESETS, TactileSoundKind } from './uiMotionEngine';

const SOUND_PREF_KEY = 'calque_tactile_sound_v1';
const SOUND_EVENT_NAME = 'calque-tactile-sound-pref';

let sharedAudioCtx: AudioContext | null = null;
let lastSoundTimestamp = 0;

function readMutedPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === 'muted';
  } catch {
    return false;
  }
}

export function isTactileSoundMuted(): boolean {
  return readMutedPreference();
}

export function setTactileSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, muted ? 'muted' : 'on');
  } catch {
    // ignore storage quota / privacy mode failures
  }
  window.dispatchEvent(new CustomEvent(SOUND_EVENT_NAME, { detail: { muted } }));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch((err) => {
      // Browser autoplay policy may reject AudioContext resume before user gesture
      console.debug?.('[tactileSound] AudioContext resume deferred:', err);
    });
  }
  return sharedAudioCtx;
}

/**
 * Plays a crisp, low-gain Web Audio synthesized tactile cue adapted from One & Compass.
 * Respects reduced-motion / sound mute preferences and rate-limits rapid fire calls.
 */
export function playTactileSound(kind: TactileSoundKind = 'click'): void {
  if (typeof window === 'undefined') return;
  if (readMutedPreference()) return;

  const nowMs = performance.now();
  if (nowMs - lastSoundTimestamp < 28) return;
  lastSoundTimestamp = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  const steps = SOUND_PRESETS[kind];
  if (!steps || steps.length === 0) return;

  const baseTime = ctx.currentTime;
  try {
    for (const step of steps) {
      const start = baseTime + step.delaySec;
      const stop = start + step.durationSec;

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = step.waveform;
      osc.frequency.setValueAtTime(step.startFreq, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, step.endFreq), stop);

      gainNode.gain.setValueAtTime(0.0001, start);
      gainNode.gain.linearRampToValueAtTime(step.gain, start + 0.005);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(start);
      osc.stop(stop + 0.01);
    }
  } catch {
    // Silent fallback when browser blocks audio before user activation
  }
}

export function useTactileSound() {
  const [muted, setMutedState] = useState<boolean>(() => readMutedPreference());

  useEffect(() => {
    const onPrefChange = (e: Event) => {
      const detail = (e as CustomEvent<{ muted?: boolean }>).detail;
      if (typeof detail?.muted === 'boolean') {
        setMutedState(detail.muted);
      } else {
        setMutedState(readMutedPreference());
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === SOUND_PREF_KEY) {
        setMutedState(readMutedPreference());
      }
    };
    window.addEventListener(SOUND_EVENT_NAME, onPrefChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SOUND_EVENT_NAME, onPrefChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggleMuted = useCallback(() => {
    const next = !readMutedPreference();
    setTactileSoundMuted(next);
    setMutedState(next);
    if (!next) {
      playTactileSound('toggle');
    }
  }, []);

  return {
    muted,
    setMuted: setTactileSoundMuted,
    toggleMuted,
    playSound: playTactileSound,
  };
}
