/**
 * Real dual-window Presenter <-> Audience synchronization over BroadcastChannel,
 * plus rehearsal pacing analytics (actual vs target seconds per slide & WPM).
 */
export interface PresenterSyncMessage {
  deckId: string;
  slideIndex: number;
  slideId: string;
  buildStep: number;
  blackout?: boolean;
  whiteout?: boolean;
  laser?: { xPct: number; yPct: number } | null;
  ts: number;
}

export function getPresenterChannelName(deckId: string): string {
  return `calque_deck_presenter_${deckId}`;
}

export function createPresenterSyncChannel(deckId: string): {
  post: (msg: Omit<PresenterSyncMessage, 'deckId' | 'ts'>) => void;
  subscribe: (handler: (msg: PresenterSyncMessage) => void) => () => void;
  close: () => void;
} {
  if (typeof BroadcastChannel === 'undefined') {
    return {
      post: () => {},
      subscribe: () => () => {},
      close: () => {},
    };
  }
  const ch = new BroadcastChannel(getPresenterChannelName(deckId));
  return {
    post: (msg) => {
      ch.postMessage({ ...msg, deckId, ts: Date.now() } satisfies PresenterSyncMessage);
    },
    subscribe: (handler) => {
      const listener = (ev: MessageEvent<PresenterSyncMessage>) => {
        if (ev.data && ev.data.deckId === deckId) handler(ev.data);
      };
      ch.addEventListener('message', listener);
      return () => ch.removeEventListener('message', listener);
    },
    close: () => ch.close(),
  };
}

export interface RehearsalSlideTiming {
  slideId: string;
  title: string;
  actualSec: number;
  targetSec: number;
  noteWords: number;
}

export function buildRehearsalPacingReport(timings: RehearsalSlideTiming[]): {
  totalActualSec: number;
  totalTargetSec: number;
  overUnderSec: number;
  avgWpm: number;
  flaggedSlides: Array<{ slideId: string; title: string; status: 'over' | 'under' }>;
} {
  const totalActualSec = timings.reduce((s, t) => s + Math.max(0, t.actualSec), 0);
  const totalTargetSec = timings.reduce((s, t) => s + Math.max(1, t.targetSec), 0);
  const totalWords = timings.reduce((s, t) => s + Math.max(0, t.noteWords), 0);
  const avgWpm = totalActualSec > 0 ? Math.round((totalWords / totalActualSec) * 60) : 0;
  const flaggedSlides: Array<{ slideId: string; title: string; status: 'over' | 'under' }> = [];

  for (const t of timings) {
    if (t.actualSec > t.targetSec * 1.25) {
      flaggedSlides.push({ slideId: t.slideId, title: t.title, status: 'over' });
    } else if (t.targetSec >= 10 && t.actualSec > 0 && t.actualSec < t.targetSec * 0.45) {
      flaggedSlides.push({ slideId: t.slideId, title: t.title, status: 'under' });
    }
  }

  return {
    totalActualSec: Math.round(totalActualSec),
    totalTargetSec: Math.round(totalTargetSec),
    overUnderSec: Math.round(totalActualSec - totalTargetSec),
    avgWpm,
    flaggedSlides,
  };
}
