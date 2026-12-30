import type { DeckState } from './deckEngine';

export interface DeckRecoverySnapshot {
  sceneId: string;
  title: string;
  savedAt: string;
  state: DeckState;
}

const PREFIX = 'calque_deck_recovery_v1_';

export function saveDeckRecoverySnapshot(sceneId: string, title: string, state: DeckState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const payload: DeckRecoverySnapshot = {
      sceneId,
      title,
      savedAt: new Date().toISOString(),
      state,
    };
    window.localStorage.setItem(`${PREFIX}${sceneId}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadDeckRecoverySnapshot(sceneId: string): DeckRecoverySnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${PREFIX}${sceneId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeckRecoverySnapshot;
    if (!parsed?.state?.slides || !Array.isArray(parsed.state.slides)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDeckRecoverySnapshot(sceneId: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${PREFIX}${sceneId}`);
    }
  } catch {
    // ignore storage restriction
  }
}

/**
 * Simple persistent deck view/dwell telemetry stored locally per deck
 * so Deck Analytics always displays REAL measured sessions (never fake numbers).
 */
export interface DeckViewEvent {
  deckId: string;
  slideId: string;
  dwellSec: number;
  ts: string;
}

const ANALYTICS_KEY = 'calque_deck_analytics_v1';

export function recordDeckSlideDwell(deckId: string, slideId: string, dwellSec: number): void {
  if (dwellSec < 0.5) return;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    const list: DeckViewEvent[] = raw ? JSON.parse(raw) : [];
    list.push({ deckId, slideId, dwellSec: Math.round(dwellSec * 10) / 10, ts: new Date().toISOString() });
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(list.slice(-500)));
  } catch {
    // ignore quota error
  }
}

export function summarizeDeckAnalytics(deckId?: string): {
  totalViews: number;
  totalDwellSec: number;
  bySlide: Array<{ slideId: string; views: number; avgDwellSec: number }>;
} {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { totalViews: 0, totalDwellSec: 0, bySlide: [] };
    }
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    const list: DeckViewEvent[] = raw ? JSON.parse(raw) : [];
    const filtered = deckId ? list.filter((e) => e.deckId === deckId) : list;
    const map = new Map<string, { views: number; dwell: number }>();
    for (const ev of filtered) {
      const prev = map.get(ev.slideId) || { views: 0, dwell: 0 };
      map.set(ev.slideId, { views: prev.views + 1, dwell: prev.dwell + ev.dwellSec });
    }
    const bySlide = Array.from(map.entries()).map(([slideId, s]) => ({
      slideId,
      views: s.views,
      avgDwellSec: Math.round((s.dwell / s.views) * 10) / 10,
    }));
    const totalDwellSec = Math.round(filtered.reduce((s, e) => s + e.dwellSec, 0));
    return { totalViews: filtered.length, totalDwellSec, bySlide };
  } catch {
    return { totalViews: 0, totalDwellSec: 0, bySlide: [] };
  }
}
