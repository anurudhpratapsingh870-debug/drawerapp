import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  DeckLiveSessionState,
  DeckReviewRoomConfig,
  DeckState,
  hydrateDeckState,
} from '../../utils/deckEngine';
import { DeckSlideStage } from './DeckSlideStage';
import { VelumStudioEmblem } from '../icons/VelumIcons';

interface DeckLiveAudiencePageProps {
  sessionId: string;
  allScenes: SceneDocument[];
  onBackHome: () => void;
}

const LIVE_REACTIONS = ['👏', '✋', '🔥', '💡'];

interface LaserPoint {
  x: number;
  y: number;
  ts: number;
}

function getOrCreateLiveVoterId(sessionId: string): string {
  try {
    const key = `calque_live_voter_${sessionId}`;
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const generated = `vt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `vt_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function DeckLiveAudiencePage({
  sessionId,
  allScenes,
  onBackHome,
}: DeckLiveAudiencePageProps) {
  const [session, setSession] = useState<DeckLiveSessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'audience' | 'remote'>('audience');
  const [attendeeName, setAttendeeName] = useState('Guest');
  const [wordDraft, setWordDraft] = useState('');
  const [questionDraft, setQuestionDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [remoteLaserPoints, setRemoteLaserPoints] = useState<LaserPoint[]>([]);
  const remoteLaserRef = useRef<LaserPoint[]>([]);
  const joinedRef = useRef(false);
  const voterIdRef = useRef<string>(getOrCreateLiveVoterId(sessionId));
  const viewerIdRef = useRef<string>(`aud_${Math.random().toString(36).slice(2, 8)}`);
  const enteredAtRef = useRef<number>(Date.now());
  const lastTrackedSlideRef = useRef<{ id: string; title: string; idx: number; deckSceneId: string } | null>(null);

  const fetchSession = useCallback(async () => {
    if (!sessionId) {
      setError('Missing live session ID.');
      setLoading(false);
      return;
    }
    try {
      const resp = await fetch(`/api/deck-live/${encodeURIComponent(sessionId)}`);
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        session?: DeckLiveSessionState;
        error?: string;
      };
      if (!resp.ok || !payload.ok || !payload.session) {
        setError(payload.error || 'Live presentation session not found or ended.');
        setLoading(false);
        return;
      }
      setSession(payload.session);
      setError(null);
      setLoading(false);
    } catch {
      setError('Unable to connect to live session.');
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void fetchSession();
    if (!sessionId) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let cancelled = false;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(
        `${proto}//${window.location.host}/ws/deck-live?sessionId=${encodeURIComponent(sessionId)}`
      );
      ws.onopen = () => {
        if (cancelled) ws?.close();
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            session?: DeckLiveSessionState;
            points?: { x: number; y: number; ts?: number }[] | null;
          };
          if (msg.type === 'deck-live:update' && msg.session) {
            setSession(msg.session);
            setError(null);
            setLoading(false);
          } else if (msg.type === 'deck-live:laser') {
            if (!Array.isArray(msg.points) || msg.points.length === 0) {
              remoteLaserRef.current = [];
              setRemoteLaserPoints([]);
            } else {
              const now = Date.now();
              const normalized = msg.points.slice(-32).map((p, idx, arr) => ({
                x: Number(p.x) || 0,
                y: Number(p.y) || 0,
                ts: now - (arr.length - 1 - idx) * 20,
              }));
              remoteLaserRef.current = normalized;
              setRemoteLaserPoints(normalized);
            }
          }
        } catch {
          // ignore malformed WS frames
        }
      };
    } catch {
      ws = null;
    }

    const fallbackId = window.setInterval(() => void fetchSession(), 8000);
    return () => {
      cancelled = true;
      window.clearInterval(fallbackId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [fetchSession, sessionId]);

  // Smooth fade-out of incoming WebSocket laser trail
  useEffect(() => {
    if (remoteLaserPoints.length === 0) return;
    const raf = window.requestAnimationFrame(() => {
      const cutoff = Date.now() - 750;
      const alive = remoteLaserRef.current.filter((p) => p.ts >= cutoff);
      if (alive.length !== remoteLaserRef.current.length) {
        remoteLaserRef.current = alive;
        setRemoteLaserPoints(alive);
      } else if (alive.length > 0) {
        setRemoteLaserPoints([...alive]);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [remoteLaserPoints]);

  useEffect(() => {
    if (!session || joinedRef.current) return;
    joinedRef.current = true;
    void fetch(`/api/deck-live/${encodeURIComponent(sessionId)}/interact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'join' }),
    }).catch(() => undefined);
  }, [session, sessionId]);

  const emitAudienceDwell = useCallback(
    (deckSceneId: string, slideId: string, slideTitle: string, idx: number) => {
      if (!deckSceneId) return;
      const dwellSec = Math.max(1, Math.round((Date.now() - enteredAtRef.current) / 1000));
      void fetch(`/api/deck-analytics/${encodeURIComponent(deckSceneId)}/event`, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewerId: viewerIdRef.current,
          source: 'Audience Live',
          slideId,
          slideTitle,
          slideIdx: idx,
          dwellSec,
        }),
      }).catch(() => undefined);
    },
    []
  );

  const activeSlide = session
    ? session.slides[session.activeSlideIndex] || session.slides[0]
    : undefined;

  useEffect(() => {
    if (!session || !activeSlide) return;
    if (
      lastTrackedSlideRef.current &&
      lastTrackedSlideRef.current.id !== activeSlide.id
    ) {
      emitAudienceDwell(
        lastTrackedSlideRef.current.deckSceneId,
        lastTrackedSlideRef.current.id,
        lastTrackedSlideRef.current.title,
        lastTrackedSlideRef.current.idx
      );
    }
    enteredAtRef.current = Date.now();
    lastTrackedSlideRef.current = {
      id: activeSlide.id,
      title: activeSlide.title,
      idx: session.activeSlideIndex,
      deckSceneId: session.deckSceneId,
    };
  }, [activeSlide, emitAudienceDwell, session]);

  useEffect(() => {
    const flushDwell = () => {
      if (lastTrackedSlideRef.current) {
        emitAudienceDwell(
          lastTrackedSlideRef.current.deckSceneId,
          lastTrackedSlideRef.current.id,
          lastTrackedSlideRef.current.title,
          lastTrackedSlideRef.current.idx
        );
        lastTrackedSlideRef.current = null;
      }
    };
    window.addEventListener('pagehide', flushDwell);
    return () => {
      window.removeEventListener('pagehide', flushDwell);
      flushDwell();
    };
  }, [emitAudienceDwell]);

  const sendInteraction = async (body: Record<string, unknown>, toast?: string) => {
    setSubmitting(true);
    try {
      const resp = await fetch(`/api/deck-live/${encodeURIComponent(sessionId)}/interact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        alreadyVoted?: boolean;
        session?: DeckLiveSessionState;
      };
      if (resp.ok && payload.ok && payload.session) {
        setSession(payload.session);
        const msg = payload.alreadyVoted
          ? 'Already voted for this option'
          : toast;
        if (msg) {
          setStatusNotice(msg);
          window.setTimeout(() => setStatusNotice(null), 2400);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const sendPresenterOp = async (body: Record<string, unknown>) => {
    const resp = await fetch(`/api/deck-live/${encodeURIComponent(sessionId)}/presenter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      session?: DeckLiveSessionState;
    };
    if (resp.ok && payload.ok && payload.session) {
      setSession(payload.session);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex items-center justify-center p-6">
        <div className="font-mono text-[12px] uppercase tracking-[0.06em] opacity-70">
          Joining Live Session…
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex flex-col items-center justify-center p-6 text-center gap-4">
        <VelumStudioEmblem size={28} app="deck" />
        <h1 className="text-[20px] font-bold">Live Session Unavailable</h1>
        <p className="text-[13px] opacity-70 max-w-sm">
          {error || 'This live audience session has ended or the link is invalid.'}
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold cursor-pointer"
        >
          Return to Calque
        </button>
      </div>
    );
  }

  const pinnedQa = session.qaQuestions.find((q) => q.pinned) || null;
  const sortedQuestions = [...session.qaQuestions].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.upvotes - a.upvotes
  );

  return (
    <div
      data-testid="deck-live-audience-page"
      className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex flex-col"
    >
      {/* Mobile-First Header */}
      <header className="h-14 shrink-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <VelumStudioEmblem size={18} app="deck" />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold truncate">{session.deckTitle}</div>
            <div className="font-mono text-[10px] opacity-65 tabular-nums truncate">
              Live · Slide {session.activeSlideIndex + 1} / {session.slides.length} · {session.participantCount} joined
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] shrink-0">
          <button
            type="button"
            data-testid="deck-live-tab-audience"
            onClick={() => setTab('audience')}
            className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium whitespace-nowrap cursor-pointer ${
              tab === 'audience'
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                : 'opacity-75'
            }`}
          >
            Audience
          </button>
          <button
            type="button"
            data-testid="deck-live-tab-remote"
            onClick={() => setTab('remote')}
            className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium whitespace-nowrap cursor-pointer ${
              tab === 'remote'
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                : 'opacity-75'
            }`}
          >
            Remote
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
        {statusNotice && (
          <div
            role="status"
            data-testid="deck-live-status-notice"
            className="px-3 py-2 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium text-center"
          >
            {statusNotice}
          </div>
        )}

        {/* Current Slide Synced Preview (True 16:9 Stage + WebSocket Laser Overlay) */}
        {activeSlide && (
          <div className="relative w-full">
            <DeckSlideStage
              slide={activeSlide}
              slideNumber={session.activeSlideIndex + 1}
              totalSlides={session.slides.length}
              allScenes={allScenes}
              viewFormat="slides"
              pinnedQa={pinnedQa ? { author: pinnedQa.author, text: pinnedQa.text } : null}
              onVotePoll={(optId) =>
                void sendInteraction(
                  {
                    kind: 'vote',
                    slideId: activeSlide.id,
                    optionId: optId,
                    voterId: voterIdRef.current,
                  },
                  'Vote recorded'
                )
              }
              onSubmitWord={(word) =>
                void sendInteraction(
                  { kind: 'word', slideId: activeSlide.id, word },
                  `Added "${word}"`
                )
              }
            />
            {remoteLaserPoints.length > 0 && (
              <svg
                data-testid="deck-live-laser-layer"
                viewBox="0 0 1000 562.5"
                className="absolute inset-0 w-full h-full pointer-events-none z-20"
              >
                {remoteLaserPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity="0.65"
                    points={remoteLaserPoints
                      .map((p) => `${(p.x * 10).toFixed(1)},${(p.y * 5.625).toFixed(1)}`)
                      .join(' ')}
                  />
                )}
                {(() => {
                  const head = remoteLaserPoints[remoteLaserPoints.length - 1];
                  const cx = head.x * 10;
                  const cy = head.y * 5.625;
                  return (
                    <>
                      <circle cx={cx} cy={cy} r="14" fill="rgba(239,68,68,0.28)" />
                      <circle cx={cx} cy={cy} r="6.5" fill="#ef4444" stroke="#ffffff" strokeWidth="2" />
                    </>
                  );
                })()}
              </svg>
            )}
          </div>
        )}

        {tab === 'remote' ? (
          <section
            data-testid="deck-live-remote-panel"
            className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                Mobile Presenter Remote
              </span>
              <span className="font-mono text-[11px] tabular-nums opacity-70">
                Slide {session.activeSlideIndex + 1} of {session.slides.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="deck-remote-prev"
                disabled={session.activeSlideIndex <= 0}
                onClick={() =>
                  void sendPresenterOp({
                    op: 'set-slide',
                    activeSlideIndex: Math.max(0, session.activeSlideIndex - 1),
                  })
                }
                className="h-12 rounded-[8px] border border-[#d4d4d8] dark:border-[#3f3f46] dark:bg-[#1b1b1f] dark:text-[#e4e4e7] font-semibold text-[14px] disabled:border-[#e4e4e7] dark:disabled:border-[#2e2e34] disabled:bg-[#f4f4f5] dark:disabled:bg-[#141416] disabled:text-[#71717a] dark:disabled:text-[#a1a1aa] disabled:opacity-80 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                ← Prev Slide
              </button>
              <button
                type="button"
                data-testid="deck-remote-next"
                disabled={session.activeSlideIndex >= session.slides.length - 1}
                onClick={() =>
                  void sendPresenterOp({
                    op: 'set-slide',
                    activeSlideIndex: Math.min(
                      session.slides.length - 1,
                      session.activeSlideIndex + 1
                    ),
                  })
                }
                className="h-12 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold text-[14px] disabled:bg-[#e4e4e7] dark:disabled:bg-[#27272a] disabled:text-[#71717a] dark:disabled:text-[#a1a1aa] disabled:opacity-80 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Next Slide →
              </button>
            </div>
            {activeSlide?.speakerNotes && (
              <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
                  Speaker Notes
                </div>
                <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                  {activeSlide.speakerNotes}
                </p>
              </div>
            )}
            {activeSlide?.poll?.kind === 'quiz' && (
              <button
                type="button"
                onClick={() =>
                  void sendPresenterOp({ op: 'reveal-quiz', slideId: activeSlide.id })
                }
                className="w-full h-10 rounded-[8px] border border-[#000000] dark:border-[#ffffff] text-[12.5px] font-semibold cursor-pointer"
              >
                {activeSlide.poll.revealed ? 'Hide Quiz Answer' : 'Reveal Quiz Answer'}
              </button>
            )}
          </section>
        ) : (
          <div className="space-y-4">
            {/* Live Reactions Bar */}
            <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-3.5 flex items-center justify-between gap-2 flex-wrap">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                Live Reactions
              </span>
              <div className="flex items-center gap-2">
                {LIVE_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    data-testid={`deck-live-reaction-${emoji}`}
                    onClick={() =>
                      void sendInteraction({
                        kind: 'reaction',
                        emoji,
                        author: attendeeName,
                      })
                    }
                    className="h-9 w-10 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[16px] cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Word Cloud Quick Submission (always handy when active slide has word cloud) */}
            {activeSlide?.layout === 'word-cloud' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = wordDraft.trim();
                  if (!clean) return;
                  setWordDraft('');
                  void sendInteraction(
                    { kind: 'word', slideId: activeSlide.id, word: clean },
                    `Submitted "${clean}"`
                  );
                }}
                className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-2.5"
              >
                <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                  Submit to Live Word Cloud
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wordDraft}
                    onChange={(e) => setWordDraft(e.target.value)}
                    placeholder={activeSlide.wordCloudPrompt || 'Enter 1–2 words…'}
                    className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !wordDraft.trim()}
                    className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Submit
                  </button>
                </div>
              </form>
            )}

            {/* Audience Q&A Queue */}
            <section className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                  Audience Q&A ({sortedQuestions.length})
                </span>
                <input
                  type="text"
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  aria-label="Your name"
                  placeholder="Your name"
                  className="h-7 w-32 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[11.5px]"
                />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = questionDraft.trim();
                  if (!q) return;
                  setQuestionDraft('');
                  void sendInteraction(
                    { kind: 'question', text: q, author: attendeeName.trim() || 'Guest' },
                    'Question posted to Q&A'
                  );
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  data-testid="deck-live-qa-input"
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  placeholder="Ask the presenter a question…"
                  className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[13px]"
                />
                <button
                  type="submit"
                  data-testid="deck-live-qa-submit"
                  disabled={submitting || !questionDraft.trim()}
                  className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Ask
                </button>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {sortedQuestions.map((q) => (
                  <div
                    key={q.id}
                    data-testid={`deck-live-qa-item-${q.id}`}
                    className={`rounded-[8px] border p-3 flex items-start justify-between gap-3 ${
                      q.pinned
                        ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                    } ${q.answered ? 'opacity-55' : ''}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="font-mono text-[10px] opacity-65 flex items-center gap-1.5">
                        <span>{q.author}</span>
                        {q.pinned && <span className="text-[#d97706] font-bold">· PINNED</span>}
                        {q.answered && <span className="text-[#16a34a] font-bold">· ANSWERED</span>}
                      </div>
                      <p className="text-[13px] leading-snug">{q.text}</p>
                    </div>
                    <button
                      type="button"
                      data-testid={`deck-live-upvote-${q.id}`}
                      onClick={() =>
                        void sendInteraction({ kind: 'upvote-question', questionId: q.id })
                      }
                      className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] font-mono text-[11px] tabular-nums shrink-0 cursor-pointer"
                    >
                      ▲ {q.upvotes}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

interface DeckReviewRoomPageProps {
  roomId: string;
  allScenes: SceneDocument[];
  onOpenBoard: (sceneId: string) => void;
  onBackHome: () => void;
}

interface ServerReviewComment {
  id: string;
  slideId: string;
  slideIdx?: number;
  author: string;
  text: string;
  xPct?: number;
  yPct?: number;
  resolved?: boolean;
  createdAt: string;
}

interface ServerReviewApproval {
  status: 'pending' | 'approved' | 'changes_requested';
  reviewer?: string;
  note?: string;
  updatedAt: string;
}

interface ServerRoomResponse {
  roomId: string;
  deckSceneId: string;
  deckTitle: string;
  config: Partial<DeckReviewRoomConfig>;
  deckState: Partial<DeckState>;
  linkedBoards: { id: string; title: string; appName: string; stats: string }[];
  comments?: ServerReviewComment[];
  approval?: ServerReviewApproval;
  updatedAt: string;
}

export function DeckReviewRoomPage({
  roomId,
  allScenes,
  onOpenBoard,
  onBackHome,
}: DeckReviewRoomPageProps) {
  const [room, setRoom] = useState<ServerRoomResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [playAllActive, setPlayAllActive] = useState(false);

  // Anchored Slide Comments + Stakeholder Approval state
  const [pinMode, setPinMode] = useState(false);
  const [pendingPin, setPendingPin] = useState<{ xPct: number; yPct: number } | null>(null);
  const [commentAuthor, setCommentAuthor] = useState('Executive Reviewer');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSaving, setCommentSaving] = useState(false);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);
  const [reviewerDraft, setReviewerDraft] = useState('Executive Reviewer');
  const [approvalSaving, setApprovalSaving] = useState(false);
  const roomStageRef = useRef<HTMLDivElement | null>(null);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const viewerIdRef = useRef(`rm_${Math.random().toString(36).slice(2, 8)}`);
  const enteredAtRef = useRef(Date.now());
  const lastTrackedSlideRef = useRef<{ id: string; title: string; idx: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}`);
        const payload = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          room?: ServerRoomResponse;
          error?: string;
        };
        if (cancelled) return;
        if (!resp.ok || !payload.ok || !payload.room) {
          setError(payload.error || 'Branded Review Room not found.');
          setLoading(false);
          return;
        }
        setRoom(payload.room);
        if (payload.room.approval?.reviewer) {
          setReviewerDraft(payload.room.approval.reviewer);
        }
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError('Unable to load Review Room.');
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roomId]);

  const deckState = useMemo(() => {
    if (!room) return null;
    const pseudoScene = {
      id: room.deckSceneId || 'room_deck',
      title: room.deckTitle,
      studioData: { deck: room.deckState },
    } as unknown as SceneDocument;
    return hydrateDeckState(pseudoScene);
  }, [room]);

  const slides = deckState?.slides.filter((s) => !s.hidden) || [];
  const activeSlide = slides[slideIdx] || slides[0];

  const emitDwell = useCallback(
    (slideId: string, slideTitle: string, idx: number) => {
      if (!room?.deckSceneId) return;
      const dwellSec = Math.max(1, Math.round((Date.now() - enteredAtRef.current) / 1000));
      void fetch(`/api/deck-analytics/${encodeURIComponent(room.deckSceneId)}/event`, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewerId: viewerIdRef.current,
          source: 'Review Room',
          slideId,
          slideTitle,
          slideIdx: idx,
          dwellSec,
        }),
      }).catch(() => undefined);
    },
    [room?.deckSceneId]
  );

  useEffect(() => {
    if (!activeSlide) return;
    if (
      lastTrackedSlideRef.current &&
      lastTrackedSlideRef.current.id !== activeSlide.id
    ) {
      emitDwell(
        lastTrackedSlideRef.current.id,
        lastTrackedSlideRef.current.title,
        lastTrackedSlideRef.current.idx
      );
    }
    enteredAtRef.current = Date.now();
    lastTrackedSlideRef.current = {
      id: activeSlide.id,
      title: activeSlide.title,
      idx: slideIdx,
    };
    setPendingPin(null);
  }, [activeSlide, emitDwell, slideIdx]);

  // Flush final viewed slide dwell on unmount / tab close
  useEffect(() => {
    const flushRoomDwell = () => {
      if (lastTrackedSlideRef.current) {
        emitDwell(
          lastTrackedSlideRef.current.id,
          lastTrackedSlideRef.current.title,
          lastTrackedSlideRef.current.idx
        );
        lastTrackedSlideRef.current = null;
      }
    };
    window.addEventListener('pagehide', flushRoomDwell);
    return () => {
      window.removeEventListener('pagehide', flushRoomDwell);
      flushRoomDwell();
    };
  }, [emitDwell]);

  // Play-All auto-advance when active
  useEffect(() => {
    if (!playAllActive || slides.length <= 1) return;
    const currentDurMs =
      Math.max(4, Math.min(20, activeSlide?.narration?.durationSec || 5)) * 1000;
    const id = window.setTimeout(() => {
      if (slideIdx < slides.length - 1) {
        setSlideIdx((i) => i + 1);
      } else {
        setPlayAllActive(false);
      }
    }, currentDurMs);
    return () => window.clearTimeout(id);
  }, [activeSlide?.narration?.durationSec, playAllActive, slideIdx, slides.length]);

  const handleStagePinClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode || !roomStageRef.current) return;
    const rect = roomStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.max(4, Math.min(96, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(6, Math.min(94, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setPendingPin({ xPct, yPct });
    setPinMode(false);
    window.setTimeout(() => commentInputRef.current?.focus(), 0);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSlide || !commentDraft.trim() || commentSaving) return;
    setCommentSaving(true);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slideId: activeSlide.id,
          slideIdx,
          author: commentAuthor.trim() || 'Executive Reviewer',
          text: commentDraft.trim(),
          xPct: pendingPin?.xPct,
          yPct: pendingPin?.yPct,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        room?: ServerRoomResponse;
      };
      if (resp.ok && payload.ok && payload.room) {
        setRoom(payload.room);
        setCommentDraft('');
        setPendingPin(null);
      }
    } finally {
      setCommentSaving(false);
    }
  };

  const handleToggleResolve = async (commentId: string) => {
    const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle-resolve', commentId }),
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      room?: ServerRoomResponse;
    };
    if (resp.ok && payload.ok && payload.room) {
      setRoom(payload.room);
    }
  };

  const handleApprovalUpdate = async (status: 'approved' | 'changes_requested' | 'pending') => {
    if (approvalSaving) return;
    setApprovalSaving(true);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          reviewer: reviewerDraft.trim() || 'Executive Reviewer',
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        room?: ServerRoomResponse;
      };
      if (resp.ok && payload.ok && payload.room) {
        setRoom(payload.room);
      }
    } finally {
      setApprovalSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex items-center justify-center p-6">
        <div className="font-mono text-[12px] uppercase tracking-[0.06em] opacity-70">
          Loading Review Room…
        </div>
      </div>
    );
  }

  if (error || !room || !deckState || !activeSlide) {
    return (
      <div className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex flex-col items-center justify-center p-6 text-center gap-4">
        <VelumStudioEmblem size={28} app="deck" />
        <h1 className="text-[20px] font-bold">Review Room Unavailable</h1>
        <p className="text-[13px] opacity-70 max-w-sm">
          {error || 'Publish a Review Room from Calque Deck to share this microsite.'}
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold cursor-pointer"
        >
          Back to Calque
        </button>
      </div>
    );
  }

  const allComments = room.comments || [];
  const slideComments = allComments.filter((c) => c.slideId === activeSlide.id);
  const pinnedSlideComments = slideComments.filter(
    (c) => typeof c.xPct === 'number' && typeof c.yPct === 'number'
  );
  const approvalStatus = room.approval?.status || 'pending';

  return (
    <div
      data-testid="deck-review-room-page"
      className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex flex-col"
    >
      <header className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <VelumStudioEmblem size={22} app="deck" />
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.07em] opacity-60 flex items-center gap-2">
              <span>{deckState.brandKit.logoLabel || 'CALQUE'} · Branded Review Room</span>
              <span
                data-testid="deck-room-approval-status"
                className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold uppercase tracking-[0.05em] ${
                  approvalStatus === 'approved'
                    ? 'bg-[#dcfce7] text-[#166534] dark:bg-[#14532d]/50 dark:text-[#86efac]'
                    : approvalStatus === 'changes_requested'
                      ? 'bg-[#fef3c7] text-[#92400e] dark:bg-[#78350f]/50 dark:text-[#fcd34d]'
                      : 'bg-[#f4f4f5] text-[#52525b] dark:bg-[#27272a] dark:text-[#d4d4d8]'
                }`}
              >
                {approvalStatus === 'approved'
                  ? 'Approved'
                  : approvalStatus === 'changes_requested'
                    ? 'Changes Requested'
                    : 'Pending Review'}
              </span>
            </div>
            <h1 className="text-[17px] font-bold truncate">
              {room.config?.title || room.deckTitle}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="text"
            data-testid="deck-room-reviewer-input"
            value={reviewerDraft}
            onChange={(e) => setReviewerDraft(e.target.value)}
            aria-label="Reviewer name"
            placeholder="Reviewer name"
            className="h-8 w-36 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
          />
          <button
            type="button"
            data-testid="deck-room-approve-btn"
            disabled={approvalSaving}
            onClick={() => void handleApprovalUpdate('approved')}
            className={`h-8 px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
              approvalStatus === 'approved'
                ? 'bg-[#16a34a] text-[#ffffff]'
                : 'border border-[#16a34a] text-[#16a34a] hover:bg-[#16a34a] hover:text-[#ffffff]'
            }`}
          >
            {approvalStatus === 'approved' ? '✓ Approved' : 'Approve Slide Deck'}
          </button>
          <button
            type="button"
            data-testid="deck-room-changes-btn"
            disabled={approvalSaving}
            onClick={() => void handleApprovalUpdate('changes_requested')}
            className={`h-8 px-3 rounded-[8px] text-[12px] font-medium cursor-pointer whitespace-nowrap ${
              approvalStatus === 'changes_requested'
                ? 'bg-[#d97706] text-[#ffffff]'
                : 'border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#d97706] hover:text-[#d97706]'
            }`}
          >
            Request Changes
          </button>
          <button
            type="button"
            data-testid="deck-room-play-all-btn"
            onClick={() => setPlayAllActive((v) => !v)}
            className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium cursor-pointer whitespace-nowrap"
          >
            {playAllActive ? 'Pause Walkthrough' : 'Play-All Slides'}
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold cursor-pointer whitespace-nowrap"
          >
            {room.config?.ctaLabel || 'Open Calque'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-8 space-y-6">
        {room.config?.subtitle && (
          <p className="text-[13.5px] opacity-75">{room.config.subtitle}</p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          {/* Slide Stage + Anchored Comment Pins */}
          <div className="space-y-3 min-w-0">
            <div ref={roomStageRef} className="relative w-full">
              <DeckSlideStage
                slide={activeSlide}
                slideNumber={slideIdx + 1}
                totalSlides={slides.length}
                allScenes={allScenes}
                brandKit={deckState.brandKit}
                viewFormat="slides"
                onOpenPortalScene={onOpenBoard}
              />

              {/* Pin placement overlay when Pin Comment mode is active */}
              {pinMode && (
                <div
                  data-testid="deck-room-pin-overlay"
                  onClick={handleStagePinClick}
                  className="absolute inset-0 z-20 cursor-crosshair bg-[#000000]/5 border-2 border-dashed border-[#000000] dark:border-[#ffffff] rounded-[16px] flex items-start justify-center pt-3"
                >
                  <span className="px-3.5 py-1 rounded-[50px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-mono text-[11px] font-semibold shadow-sm">
                    Click anywhere on the slide to place a comment pin
                  </span>
                </div>
              )}

              {/* Existing anchored comment pins for active slide */}
              {pinnedSlideComments.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`deck-room-pin-${c.id}`}
                  onClick={() => setSelectedCommentId(c.id)}
                  style={{ left: `${c.xPct}%`, top: `${c.yPct}%` }}
                  title={`${c.author}: ${c.text}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 h-7 min-w-7 px-1.5 rounded-full font-mono text-[11px] font-bold shadow-md border-2 border-[#ffffff] cursor-pointer transition-transform ${
                    c.resolved
                      ? 'bg-[#16a34a] text-[#ffffff] opacity-75'
                      : selectedCommentId === c.id
                        ? 'bg-[#ff3d8b] text-[#ffffff] scale-110'
                        : 'bg-[#000000] text-[#ffffff] hover:scale-105'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}

              {/* Pending pin draft marker */}
              {pendingPin && (
                <div
                  data-testid="deck-room-pending-pin"
                  style={{ left: `${pendingPin.xPct}%`, top: `${pendingPin.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 h-7 w-7 rounded-full bg-[#ff3d8b] text-[#ffffff] border-2 border-[#ffffff] shadow-md flex items-center justify-center font-mono text-[12px] font-bold pointer-events-none"
                >
                  +
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11.5px] opacity-65 tabular-nums">
                  Slide {slideIdx + 1} of {slides.length}
                </span>
                <button
                  type="button"
                  data-testid="deck-room-pin-mode-btn"
                  onClick={() => setPinMode((v) => !v)}
                  className={`h-8 px-3.5 rounded-[50px] border text-[12px] font-medium cursor-pointer transition-colors ${
                    pinMode
                      ? 'bg-[#000000] text-[#ffffff] border-[#000000] dark:bg-[#ffffff] dark:text-[#000000] dark:border-[#ffffff]'
                      : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff]'
                  }`}
                >
                  {pinMode ? 'Cancel Pinning' : 'Pin Comment'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="h-8 px-3 rounded-[8px] border border-[#d4d4d8] dark:border-[#3f3f46] dark:bg-[#1b1b1f] dark:text-[#e4e4e7] disabled:border-[#e4e4e7] dark:disabled:border-[#2e2e34] disabled:bg-[#f4f4f5] dark:disabled:bg-[#141416] disabled:text-[#71717a] dark:disabled:text-[#a1a1aa] disabled:opacity-80 disabled:cursor-not-allowed text-[12px] font-medium cursor-pointer transition-colors"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  disabled={slideIdx >= slides.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                  className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] disabled:bg-[#e4e4e7] dark:disabled:bg-[#27272a] disabled:text-[#71717a] dark:disabled:text-[#a1a1aa] disabled:opacity-80 disabled:cursor-not-allowed text-[12px] font-semibold cursor-pointer transition-colors"
                >
                  Next →
                </button>
              </div>
            </div>
          </div>

          {/* Stakeholder Comments Sidebar */}
          <aside
            data-testid="deck-room-comments-panel"
            className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                Slide Comments ({slideComments.length})
              </span>
              {room.approval?.reviewer && room.approval.status !== 'pending' && (
                <span className="font-mono text-[10px] opacity-60 truncate">
                  by {room.approval.reviewer}
                </span>
              )}
            </div>

            <form onSubmit={handleSubmitComment} className="space-y-2">
              <input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                aria-label="Comment author"
                placeholder="Your name"
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
              />
              {pendingPin && (
                <div className="flex items-center justify-between px-2 py-1 rounded-[6px] bg-[#eff6ff] dark:bg-[#1e3a8a]/30 text-[#1d4ed8] dark:text-[#93c5fd] font-mono text-[10.5px]">
                  <span>Pinned at {pendingPin.xPct}%, {pendingPin.yPct}%</span>
                  <button
                    type="button"
                    onClick={() => setPendingPin(null)}
                    className="underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  ref={commentInputRef}
                  type="text"
                  data-testid="deck-room-comment-input"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add slide feedback…"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
                />
                <button
                  type="submit"
                  data-testid="deck-room-comment-submit"
                  disabled={commentSaving || !commentDraft.trim()}
                  className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  Post
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pt-1">
              {slideComments.length === 0 ? (
                <p className="text-[12px] opacity-60 py-2">
                  No comments on this slide yet. Click &ldquo;Pin Comment&rdquo; or post feedback above.
                </p>
              ) : (
                slideComments.map((c) => {
                  const pinNumber = pinnedSlideComments.findIndex((p) => p.id === c.id) + 1;
                  return (
                    <div
                      key={c.id}
                      data-testid={`deck-room-comment-${c.id}`}
                      onClick={() => setSelectedCommentId(c.id)}
                      className={`rounded-[8px] border p-2.5 space-y-1.5 cursor-pointer ${
                        selectedCommentId === c.id
                          ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                      } ${c.resolved ? 'opacity-60' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-mono text-[10.5px] font-semibold flex items-center gap-1.5 min-w-0">
                          {pinNumber > 0 && (
                            <span className="inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-[#000000] text-[#ffffff] text-[9.5px]">
                              #{pinNumber}
                            </span>
                          )}
                          <span className="truncate">{c.author}</span>
                        </div>
                        <button
                          type="button"
                          data-testid={`deck-room-comment-resolve-${c.id}`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            void handleToggleResolve(c.id);
                          }}
                          className="font-mono text-[10px] px-1.5 py-0.5 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] cursor-pointer shrink-0"
                        >
                          {c.resolved ? 'Reopen' : 'Resolve'}
                        </button>
                      </div>
                      <p className={`text-[12.5px] leading-snug ${c.resolved ? 'line-through' : ''}`}>
                        {c.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>

        {/* Connected Live Calque Boards Bundle */}
        {room.linkedBoards.length > 0 && (
          <section className="pt-4 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-3">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.07em] opacity-65">
              Included Live Workspace Boards ({room.linkedBoards.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {room.linkedBoards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => onOpenBoard(board.id)}
                  className="text-left rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] p-3.5 space-y-1 cursor-pointer"
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-60">
                    {board.appName}
                  </div>
                  <div className="text-[13.5px] font-semibold truncate">{board.title}</div>
                  <div className="font-mono text-[11px] opacity-65 truncate">{board.stats}</div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
