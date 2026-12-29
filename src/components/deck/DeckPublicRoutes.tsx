import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  EmptyState,
  Input,
  RouteUnavailableCard,
  Skeleton,
  StudioSegmentedControl,
} from '@/src/components/ui';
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
      <main
        data-testid="deck-live-loading"
        aria-busy="true"
        aria-label="Joining Live Session"
        className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex flex-col"
      >
        <div className="h-[52px] sm:h-[44px] border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 flex items-center justify-between gap-2">
          <div className="space-y-1.5 min-w-0">
            <Skeleton className="h-3.5 w-40 rounded-[6px]" />
            <Skeleton className="h-2.5 w-28 rounded-[6px]" />
          </div>
          <Skeleton className="h-7 w-36 rounded-[8px]" />
        </div>
        <div className="flex-1 w-full max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
          <Skeleton className="w-full aspect-video rounded-[12px]" />
          <Skeleton className="h-14 w-full rounded-[10px]" />
          <Skeleton className="h-44 w-full rounded-[10px]" />
        </div>
      </main>
    );
  }

  if (error || !session) {
    return (
      <RouteUnavailableCard
        eyebrow="404 · Live Session Unavailable"
        title="Live Session Unavailable"
        description={error || 'This live audience session has ended or the link is invalid.'}
        actionLabel="Return to Calque"
        onAction={onBackHome}
        app="deck"
      />
    );
  }

  const pinnedQa = session.qaQuestions.find((q) => q.pinned) || null;
  const sortedQuestions = [...session.qaQuestions].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.upvotes - a.upvotes
  );

  return (
    <div
      data-testid="deck-live-audience-page"
      className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex flex-col overflow-x-hidden"
    >
      {/* Mobile-First Header */}
      <header className="min-h-[52px] sm:h-[44px] shrink-0 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 py-1.5 sm:py-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <VelumStudioEmblem size={16} app="deck" />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold truncate">{session.deckTitle}</div>
            <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate">
              Live · Slide {session.activeSlideIndex + 1} / {session.slides.length} · {session.participantCount} joined
            </div>
          </div>
        </div>

        <StudioSegmentedControl
          ariaLabel="Live Session Mode"
          size="sm"
          value={tab}
          onChange={(next) => setTab(next)}
          options={[
            { id: 'audience', label: 'Audience', testId: 'deck-live-tab-audience' },
            { id: 'remote', label: 'Remote', testId: 'deck-live-tab-remote' },
          ]}
        />
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto p-4 sm:p-6 space-y-5 min-w-0">
        {statusNotice && (
          <div
            role="status"
            data-testid="deck-live-status-notice"
            className="px-3 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-bg)] text-[12px] font-medium text-center velum-animate-in"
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
                    stroke="var(--velum-danger)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity="0.7"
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
                      <circle cx={cx} cy={cy} r="14" fill="var(--velum-danger-soft)" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r="6.5"
                        fill="var(--velum-danger)"
                        stroke="var(--velum-surface)"
                        strokeWidth="2"
                      />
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
            className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Mobile Presenter Remote
              </span>
              <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                Slide {session.activeSlideIndex + 1} of {session.slides.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                size="lg"
                data-testid="deck-remote-prev"
                disabled={session.activeSlideIndex <= 0}
                onClick={() =>
                  void sendPresenterOp({
                    op: 'set-slide',
                    activeSlideIndex: Math.max(0, session.activeSlideIndex - 1),
                  })
                }
                className="!h-12 justify-center !text-[14px]"
              >
                ← Prev Slide
              </Button>
              <Button
                variant="primary"
                size="lg"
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
                className="!h-12 justify-center !text-[14px]"
              >
                Next Slide →
              </Button>
            </div>
            {activeSlide?.speakerNotes && (
              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-3 space-y-1">
                <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Speaker Notes
                </div>
                <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                  {activeSlide.speakerNotes}
                </p>
              </div>
            )}
            {activeSlide?.poll?.kind === 'quiz' && (
              <Button
                variant="secondary"
                size="md"
                onClick={() =>
                  void sendPresenterOp({ op: 'reveal-quiz', slideId: activeSlide.id })
                }
                className="w-full justify-center font-semibold"
              >
                {activeSlide.poll.revealed ? 'Hide Quiz Answer' : 'Reveal Quiz Answer'}
              </Button>
            )}
          </section>
        ) : (
          <div className="space-y-4">
            {/* Live Reactions Bar */}
            <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3.5 flex items-center justify-between gap-2 flex-wrap">
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Live Reactions
              </span>
              <div className="flex items-center gap-2">
                {LIVE_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`Send ${emoji} reaction`}
                    data-testid={`deck-live-reaction-${emoji}`}
                    onClick={() =>
                      void sendInteraction({
                        kind: 'reaction',
                        emoji,
                        author: attendeeName,
                      })
                    }
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[40px] rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] text-[16px] cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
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
                className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-2.5"
              >
                <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Submit to Live Word Cloud
                </div>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    aria-label="Word cloud response"
                    value={wordDraft}
                    onChange={(e) => setWordDraft(e.target.value)}
                    placeholder={activeSlide.wordCloudPrompt || 'Enter 1–2 words…'}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={submitting}
                    disabled={submitting || !wordDraft.trim()}
                  >
                    Submit
                  </Button>
                </div>
              </form>
            )}

            {/* Audience Q&A Queue */}
            <section className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] ">
                  Audience Q&amp;A ({sortedQuestions.length})
                </span>
                <Input
                  type="text"
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  aria-label="Your name"
                  placeholder="Your name"
                  className="!h-8 !min-h-[36px] sm:!min-h-[32px] !w-32 !px-2 !text-[11.5px]"
                />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = questionDraft.trim();
                  if (!q) return;
                  setQuestionDraft('');
                  void sendInteraction(
                    {
                      kind: 'question',
                      text: q,
                      author: attendeeName.trim() || 'Guest',
                      voterId: voterIdRef.current,
                    },
                    'Question posted to Q&A'
                  );
                }}
                className="flex gap-2"
              >
                <Input
                  type="text"
                  aria-label="Ask the presenter a question"
                  data-testid="deck-live-qa-input"
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  placeholder="Ask the presenter a question…"
                  className="flex-1 min-w-0"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  data-testid="deck-live-qa-submit"
                  loading={submitting}
                  disabled={submitting || !questionDraft.trim()}
                >
                  Ask
                </Button>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto velum-thin-scroll">
                {sortedQuestions.length === 0 ? (
                  <EmptyState
                    compact
                    testId="deck-live-qa-empty"
                    title="No audience questions yet"
                    description="Submit a question above to ask the presenter."
                  />
                ) : (
                  sortedQuestions.map((q) => (
                    <div
                      key={q.id}
                      data-testid={`deck-live-qa-item-${q.id}`}
                      className={`rounded-[8px] border p-3 flex items-start justify-between gap-3 ${
                        q.pinned
                          ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]'
                          : 'border-[var(--velum-border)]'
                      } ${q.answered ? 'opacity-60' : ''}`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{q.author}</span>
                          {q.pinned && <span className="text-[var(--velum-brass)] font-bold shrink-0">· PINNED</span>}
                          {q.answered && <span className="text-[var(--velum-pine)] font-bold shrink-0">· ANSWERED</span>}
                        </div>
                        <p className="text-[13px] leading-snug break-words">{q.text}</p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-pressed={Boolean(q.voterIds?.includes(voterIdRef.current))}
                        aria-label={`${q.voterIds?.includes(voterIdRef.current) ? 'Remove upvote from' : 'Upvote'} question from ${q.author} (${q.upvotes})`}
                        data-testid={`deck-live-upvote-${q.id}`}
                        onClick={() =>
                          void sendInteraction({
                            kind: 'upvote-question',
                            questionId: q.id,
                            voterId: voterIdRef.current,
                          })
                        }
                        className={`tabular-nums !text-[11px] shrink-0 ${
                          q.voterIds?.includes(voterIdRef.current)
                            ? '!border-[var(--velum-accent-brand)] !bg-[var(--velum-accent-brand-soft)] !text-[var(--velum-accent-brand)]'
                            : ''
                        }`}
                      >
                        ▲ {q.upvotes}
                      </Button>
                    </div>
                  ))
                )}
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
      <main
        data-testid="deck-room-loading"
        aria-busy="true"
        aria-label="Loading Review Room"
        className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex flex-col"
      >
        <div className="border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-44 rounded-[6px]" />
            <Skeleton className="h-4 w-56 rounded-[6px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-28 rounded-[8px]" />
            <Skeleton className="h-8 w-28 rounded-[8px]" />
          </div>
        </div>
        <div className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          <div className="space-y-3">
            <Skeleton className="w-full aspect-video rounded-[12px]" />
            <div className="flex justify-between">
              <Skeleton className="h-8 w-28 rounded-[8px]" />
              <Skeleton className="h-8 w-36 rounded-[8px]" />
            </div>
          </div>
          <Skeleton className="h-80 w-full rounded-[12px]" />
        </div>
      </main>
    );
  }

  if (error || !room || !deckState || !activeSlide) {
    return (
      <RouteUnavailableCard
        eyebrow="404 · Review Room Unavailable"
        title="Review Room Unavailable"
        description={error || 'Publish a Review Room from Calque Deck to share this microsite.'}
        actionLabel="Back to Calque"
        onAction={onBackHome}
        app="deck"
      />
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
      className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex flex-col overflow-x-hidden"
    >
      <header className="border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <VelumStudioEmblem size={20} app="deck" />
          <div className="min-w-0">
            <div className="tabular-nums text-[11px] uppercase tracking-[0.07em] text-[var(--velum-ink-muted)] flex flex-wrap items-center gap-2">
              <span className="truncate">{deckState.brandKit.logoLabel || 'CALQUE'} · Branded Review Room</span>
              <span
                data-testid="deck-room-approval-status"
                className={`px-2 py-0.5 rounded-[6px] text-[11px] font-bold uppercase tracking-[0.05em] shrink-0 ${
                  approvalStatus === 'approved'
                    ? 'bg-[var(--velum-success-soft)] text-[var(--velum-pine)]'
                    : approvalStatus === 'changes_requested'
                      ? 'bg-[var(--velum-warning-soft)] text-[var(--velum-brass)]'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                }`}
              >
                {approvalStatus === 'approved'
                  ? 'Approved'
                  : approvalStatus === 'changes_requested'
                    ? 'Changes Requested'
                    : 'Pending Review'}
              </span>
            </div>
            <h1 className="text-[16px] font-bold truncate">
              {room.config?.title || room.deckTitle}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          <Input
            type="text"
            data-testid="deck-room-reviewer-input"
            value={reviewerDraft}
            onChange={(e) => setReviewerDraft(e.target.value)}
            aria-label="Reviewer name"
            placeholder="Reviewer name"
            className="!h-8 !min-h-[36px] sm:!min-h-[32px] !w-36 !px-2.5 !text-[12px]"
          />
          <Button
            size="sm"
            variant={approvalStatus === 'approved' ? 'primary' : 'secondary'}
            data-testid="deck-room-approve-btn"
            loading={approvalSaving}
            disabled={approvalSaving}
            onClick={() => void handleApprovalUpdate('approved')}
            className={
              approvalStatus === 'approved'
                ? '!bg-[var(--velum-pine)] !text-[var(--velum-on-accent-brand)] !border-transparent'
                : '!border-[var(--velum-pine)] !text-[var(--velum-pine)] hover:!bg-[var(--velum-pine)] hover:!text-[var(--velum-on-accent-brand)]'
            }
          >
            {approvalStatus === 'approved' ? '✓ Approved' : 'Approve Slide Deck'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-testid="deck-room-changes-btn"
            loading={approvalSaving}
            disabled={approvalSaving}
            onClick={() => void handleApprovalUpdate('changes_requested')}
            className={
              approvalStatus === 'changes_requested'
                ? '!bg-[var(--velum-brass)] !text-[var(--velum-on-accent-brand)] !border-transparent'
                : 'hover:!border-[var(--velum-brass)] hover:!text-[var(--velum-brass)]'
            }
          >
            Request Changes
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-testid="deck-room-play-all-btn"
            onClick={() => setPlayAllActive((v) => !v)}
          >
            {playAllActive ? 'Pause Walkthrough' : 'Play-All Slides'}
          </Button>
          <Button size="sm" variant="primary" onClick={onBackHome}>
            {room.config?.ctaLabel || 'Open Calque'}
          </Button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-8 space-y-6 min-w-0">
        {room.config?.subtitle && (
          <p className="text-[13.5px] text-[var(--velum-ink-secondary)]">{room.config.subtitle}</p>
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
                  className="absolute inset-0 z-20 cursor-crosshair bg-[var(--velum-accent-brand-soft)] border-2 border-dashed border-[var(--velum-accent-brand)] rounded-[10px] flex items-start justify-center pt-3"
                >
                  <span className="px-3 py-1 rounded-[7px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[11.5px] font-medium shadow-sm">
                    Click anywhere on the slide to place a comment pin
                  </span>
                </div>
              )}

              {/* Existing anchored comment pins for active slide */}
              {pinnedSlideComments.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Comment pin ${idx + 1} by ${c.author}`}
                  data-testid={`deck-room-pin-${c.id}`}
                  onClick={() => setSelectedCommentId(c.id)}
                  style={{ left: `${c.xPct}%`, top: `${c.yPct}%` }}
                  title={`${c.author}: ${c.text}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 h-7 min-w-7 px-1.5 rounded-full text-[11px] tabular-nums font-semibold shadow-md border-2 border-[var(--velum-surface)] cursor-pointer transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
                    c.resolved
                      ? 'bg-[var(--velum-pine)] text-[var(--velum-on-accent-brand)] opacity-80'
                      : selectedCommentId === c.id
                        ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] scale-110'
                        : 'bg-[var(--velum-ink)] text-[var(--velum-bg)] hover:scale-105'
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
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 h-7 w-7 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-2 border-[var(--velum-surface)] shadow-md flex items-center justify-center text-[13px] font-semibold pointer-events-none"
                >
                  +
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-[11.5px] text-[var(--velum-ink-muted)] ">
                  Slide {slideIdx + 1} of {slides.length}
                </span>
                <Button
                  size="sm"
                  variant={pinMode ? 'primary' : 'secondary'}
                  data-testid="deck-room-pin-mode-btn"
                  onClick={() => setPinMode((v) => !v)}
                >
                  {pinMode ? 'Cancel Pinning' : 'Pin Comment'}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                >
                  ← Prev
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={slideIdx >= slides.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                >
                  Next →
                </Button>
              </div>
            </div>
          </div>

          {/* Stakeholder Comments Sidebar */}
          <aside
            data-testid="deck-room-comments-panel"
            className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-3 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] ">
                Slide Comments ({slideComments.length})
              </span>
              {room.approval?.reviewer && room.approval.status !== 'pending' && (
                <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate">
                  by {room.approval.reviewer}
                </span>
              )}
            </div>

            <form onSubmit={handleSubmitComment} className="space-y-2">
              <Input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                aria-label="Comment author"
                placeholder="Your name"
                className="!h-8 !min-h-[36px] sm:!min-h-[32px] !px-2.5 !text-[12px]"
              />
              {pendingPin && (
                <div className="flex items-center justify-between px-2 py-1 rounded-[6px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] tabular-nums text-[11px] ">
                  <span>Pinned at {pendingPin.xPct}%, {pendingPin.yPct}%</span>
                  <button
                    type="button"
                    onClick={() => setPendingPin(null)}
                    className="underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                  >
                    Clear
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  ref={commentInputRef}
                  type="text"
                  aria-label="Add slide feedback"
                  data-testid="deck-room-comment-input"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add slide feedback…"
                  className="flex-1 min-w-0 !h-8 !min-h-[36px] sm:!min-h-[32px] !px-2.5 !text-[12px]"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  data-testid="deck-room-comment-submit"
                  loading={commentSaving}
                  disabled={commentSaving || !commentDraft.trim()}
                  className="shrink-0"
                >
                  Post
                </Button>
              </div>
            </form>

            <div className="space-y-2 max-h-[340px] overflow-y-auto velum-thin-scroll pt-1">
              {slideComments.length === 0 ? (
                <EmptyState
                  compact
                  testId="deck-room-comments-empty"
                  title="No comments on this slide"
                  description="Click Pin Comment or post feedback above to annotate this slide."
                />
              ) : (
                slideComments.map((c) => {
                  const pinNumber = pinnedSlideComments.findIndex((p) => p.id === c.id) + 1;
                  return (
                    <div
                      key={c.id}
                      data-testid={`deck-room-comment-${c.id}`}
                      onClick={() => setSelectedCommentId(c.id)}
                      className={`rounded-[8px] border p-2.5 space-y-1.5 cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                        selectedCommentId === c.id
                          ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]'
                          : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                      } ${c.resolved ? 'opacity-60' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="tabular-nums text-[11px] font-semibold flex items-center gap-1.5 min-w-0">
                          {pinNumber > 0 && (
                            <span className="inline-flex items-center justify-center h-4 min-w-4 px-1 rounded-full bg-[var(--velum-ink)] text-[var(--velum-bg)] text-[11px] tabular-nums">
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
                          className="tabular-nums text-[11px] px-1.5 py-0.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] cursor-pointer shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
                        >
                          {c.resolved ? 'Reopen' : 'Resolve'}
                        </button>
                      </div>
                      <p className={`text-[12.5px] leading-snug break-words ${c.resolved ? 'line-through' : ''}`}>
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
          <section className="pt-4 border-t border-[var(--velum-border)] space-y-3">
            <div className="tabular-nums text-[11px] uppercase tracking-[0.07em] text-[var(--velum-ink-muted)] ">
              Included Live Workspace Boards ({room.linkedBoards.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {room.linkedBoards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => onOpenBoard(board.id)}
                  className="text-left rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] p-3.5 space-y-1 cursor-pointer transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] min-w-0"
                >
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] truncate">
                    {board.appName}
                  </div>
                  <div className="text-[13.5px] font-semibold truncate">{board.title}</div>
                  <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate">{board.stats}</div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
