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
  const joinedRef = useRef(false);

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
    const id = window.setInterval(() => void fetchSession(), 2000);
    return () => window.clearInterval(id);
  }, [fetchSession]);

  useEffect(() => {
    if (!session || joinedRef.current) return;
    joinedRef.current = true;
    void fetch(`/api/deck-live/${encodeURIComponent(sessionId)}/interact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'join' }),
    }).catch(() => undefined);
  }, [session, sessionId]);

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
        session?: DeckLiveSessionState;
      };
      if (resp.ok && payload.ok && payload.session) {
        setSession(payload.session);
        if (toast) {
          setStatusNotice(toast);
          window.setTimeout(() => setStatusNotice(null), 2000);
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

  const activeSlide =
    session.slides[session.activeSlideIndex] || session.slides[0];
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

        <div className="flex items-center gap-1 p-1 rounded-[9px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] shrink-0">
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
            className="px-3 py-2 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium text-center"
          >
            {statusNotice}
          </div>
        )}

        {/* Current Slide Synced Preview */}
        {activeSlide && (
          <DeckSlideStage
            slide={activeSlide}
            slideNumber={session.activeSlideIndex + 1}
            totalSlides={session.slides.length}
            allScenes={allScenes}
            viewFormat="fluid"
            pinnedQa={pinnedQa ? { author: pinnedQa.author, text: pinnedQa.text } : null}
            onVotePoll={(optId) =>
              void sendInteraction(
                { kind: 'vote', slideId: activeSlide.id, optionId: optId },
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
        )}

        {tab === 'remote' ? (
          <section
            data-testid="deck-live-remote-panel"
            className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-4"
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
                className="h-12 rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] font-semibold text-[14px] disabled:opacity-40 cursor-pointer"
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
                className="h-12 rounded-[10px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold text-[14px] disabled:opacity-40 cursor-pointer"
              >
                Next Slide →
              </button>
            </div>
            {activeSlide?.speakerNotes && (
              <div className="rounded-[9px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 space-y-1">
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
                className="w-full h-10 rounded-[9px] border border-[#000000] dark:border-[#ffffff] text-[12.5px] font-semibold cursor-pointer"
              >
                {activeSlide.poll.revealed ? 'Hide Quiz Answer' : 'Reveal Quiz Answer'}
              </button>
            )}
          </section>
        ) : (
          <div className="space-y-4">
            {/* Live Reactions Bar */}
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-3.5 flex items-center justify-between gap-2 flex-wrap">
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
                className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-2.5"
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
            <section className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-3">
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
                    className={`rounded-[9px] border p-3 flex items-start justify-between gap-3 ${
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
                      className="h-8 px-2.5 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] font-mono text-[11px] tabular-nums shrink-0 cursor-pointer"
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

interface ServerRoomResponse {
  roomId: string;
  deckSceneId: string;
  deckTitle: string;
  config: Partial<DeckReviewRoomConfig>;
  deckState: Partial<DeckState>;
  linkedBoards: { id: string; title: string; appName: string; stats: string }[];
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
  }, [activeSlide, emitDwell, slideIdx]);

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

  return (
    <div
      data-testid="deck-review-room-page"
      className="min-h-screen bg-[#f7f7f5] text-[#000000] dark:bg-[#0a0a0b] dark:text-[#ffffff] flex flex-col"
    >
      <header className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <VelumStudioEmblem size={22} app="deck" />
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-[0.07em] opacity-60">
              {deckState.brandKit.logoLabel || 'CALQUE'} · Branded Review Room
            </div>
            <h1 className="text-[17px] font-bold truncate">
              {room.config?.title || room.deckTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="deck-room-play-all-btn"
            onClick={() => setPlayAllActive((v) => !v)}
            className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium cursor-pointer"
          >
            {playAllActive ? 'Pause Walkthrough' : 'Play-All Slides'}
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold cursor-pointer"
          >
            {room.config?.ctaLabel || 'Open Calque'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
        {room.config?.subtitle && (
          <p className="text-[13.5px] opacity-75">{room.config.subtitle}</p>
        )}

        <DeckSlideStage
          slide={activeSlide}
          slideNumber={slideIdx + 1}
          totalSlides={slides.length}
          allScenes={allScenes}
          brandKit={deckState.brandKit}
          onOpenPortalScene={onOpenBoard}
        />

        <div className="flex items-center justify-between gap-3">
          <div className="font-mono text-[11.5px] opacity-65 tabular-nums">
            Slide {slideIdx + 1} of {slides.length}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] disabled:opacity-40 text-[12px] font-medium cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={slideIdx >= slides.length - 1}
              onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] disabled:opacity-40 text-[12px] font-semibold cursor-pointer"
            >
              Next →
            </button>
          </div>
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
                  className="text-left rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] p-3.5 space-y-1 cursor-pointer"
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
