import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, MessageSquare, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  RouteUnavailableCard,
  Skeleton,
  StudioSegmentedControl,
} from '@/src/components/ui';
import { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  DeckLiveSessionState,
  DeckReviewRoomConfig,
  DeckSlide,
  DeckState,
  getDeckCanvasSize,
  hydrateDeckState,
  resolveEffectiveSlide,
} from '../../utils/deckEngine';
import { BLOB_URI_PREFIX, getVaultBlob } from '../../utils/offlineVault';
import { DeckSlideStage } from './DeckSlideStage';
import { DeckCanvasStage } from './DeckCanvasStage';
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

function useMeasuredStageScale(canvasWidth: number, canvasHeight: number) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.6);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const update = () => {
      const w = node.clientWidth;
      if (w > 0) {
        setScale(Math.min(1.4, w / Math.max(1, canvasWidth)));
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [canvasWidth, canvasHeight]);

  return { containerRef, scale };
}

function useResolvedSlide(slide: DeckSlide | undefined, masterSlides?: DeckSlide[]): DeckSlide | undefined {
  const effective = useMemo(
    () => (slide ? resolveEffectiveSlide(slide, masterSlides?.length ? { masterSlides } : undefined) : undefined),
    [masterSlides, slide]
  );
  const [blobMap, setBlobMap] = useState<Record<string, string>>({});
  const cacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!effective) return;
    const uris: string[] = [];
    if (effective.mediaUrl?.startsWith(BLOB_URI_PREFIX)) uris.push(effective.mediaUrl);
    for (const el of effective.elements || []) {
      if (el.src?.startsWith(BLOB_URI_PREFIX)) uris.push(el.src);
    }
    if (uris.length === 0) return;
    let cancelled = false;
    void (async () => {
      let changed = false;
      for (const uri of uris) {
        if (cacheRef.current[uri]) continue;
        const stored = await getVaultBlob(uri);
        if (cancelled || !stored) continue;
        if (typeof stored === 'string') {
          cacheRef.current[uri] = stored;
          changed = true;
        } else if (stored instanceof Blob) {
          cacheRef.current[uri] = URL.createObjectURL(stored);
          changed = true;
        }
      }
      if (!cancelled && changed) setBlobMap({ ...cacheRef.current });
    })();
    return () => {
      cancelled = true;
    };
  }, [effective]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(cacheRef.current)) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      }
      cacheRef.current = {};
    };
  }, []);

  return useMemo(() => {
    if (!effective) return undefined;
    const hasBlob =
      (effective.mediaUrl?.startsWith(BLOB_URI_PREFIX) && blobMap[effective.mediaUrl]) ||
      effective.elements?.some((el) => el.src?.startsWith(BLOB_URI_PREFIX) && blobMap[el.src]);
    if (!hasBlob) return effective;
    return {
      ...effective,
      ...(effective.mediaUrl && blobMap[effective.mediaUrl] ? { mediaUrl: blobMap[effective.mediaUrl] } : {}),
      elements: effective.elements?.map((el) =>
        el.src && blobMap[el.src] ? { ...el, src: blobMap[el.src] } : el
      ),
    };
  }, [blobMap, effective]);
}

export function DeckLiveAudiencePage({
  sessionId,
  allScenes,
  onBackHome,
}: DeckLiveAudiencePageProps) {
  const initialTab =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('tab') === 'remote'
      ? 'remote'
      : 'audience';

  const [session, setSession] = useState<DeckLiveSessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<'audience' | 'remote'>(initialTab);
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

  const { containerRef: liveStageBoxRef, scale: liveStageScale } = useMeasuredStageScale(
    DECK_CANVAS_WIDTH,
    DECK_CANVAS_HEIGHT
  );

  const fetchSession = useCallback(async () => {
    if (!sessionId) {
      setNotFound(true);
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
      if (resp.status === 404) {
        setNotFound(true);
        setError(payload.error || 'Live presentation session not found or ended.');
        setLoading(false);
        return;
      }
      if (!resp.ok || !payload.ok || !payload.session) {
        setNotFound(false);
        setError(payload.error || 'Unable to load live session.');
        setLoading(false);
        return;
      }
      setSession(payload.session);
      setNotFound(false);
      setError(null);
      setLoading(false);
    } catch {
      setNotFound(false);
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
            setNotFound(false);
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

  const rawActiveSlide = session
    ? session.slides[session.activeSlideIndex] || session.slides[0]
    : undefined;
  const activeSlide = useResolvedSlide(rawActiveSlide);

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
      error?: string;
    };
    if (resp.ok && payload.ok && payload.session) {
      setSession(payload.session);
    } else if (payload.error) {
      setStatusNotice(payload.error);
      window.setTimeout(() => setStatusNotice(null), 2600);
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

  if (notFound) {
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

  if (error || !session) {
    return (
      <main className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <ErrorState
            title="Could not connect to Live Session"
            message={error || 'Network error loading live session.'}
            onRetry={() => {
              setLoading(true);
              void fetchSession();
            }}
            retrying={loading}
          />
          <div className="flex justify-center">
            <Button variant="ghost" size="sm" onClick={onBackHome}>
              Return to Calque
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const pinnedQa = session.qaQuestions.find((q) => q.pinned) || null;
  const sortedQuestions = [...session.qaQuestions].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.upvotes - a.upvotes
  );
  const useCanvasStage = Boolean(activeSlide && (activeSlide.elements?.length || 0) > 0);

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

        {/* Current Slide Synced Preview */}
        {activeSlide && (
          <div ref={liveStageBoxRef} className="relative w-full overflow-hidden rounded-[10px] border border-[var(--velum-border)] shadow-sm">
            {useCanvasStage ? (
              <DeckCanvasStage
                slide={activeSlide}
                slideNumber={session.activeSlideIndex + 1}
                totalSlides={session.slides.length}
                allScenes={allScenes}
                canvasWidth={DECK_CANVAS_WIDTH}
                canvasHeight={DECK_CANVAS_HEIGHT}
                scale={liveStageScale}
                selectedIds={[]}
                editingTextId={null}
                interactiveMode
                onSelectIds={() => undefined}
                onStartEditText={() => undefined}
                onUpdateElement={() => undefined}
                onUpdateSlide={() => undefined}
                onConvertLegacyToCanvas={() => undefined}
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
            ) : (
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
            )}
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

interface ServerReviewCommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

interface ServerReviewComment {
  id: string;
  slideId: string;
  slideIdx?: number;
  author: string;
  text: string;
  xPct?: number;
  yPct?: number;
  mentions?: string[];
  assignee?: string;
  resolved?: boolean;
  createdAt: string;
  replies?: ServerReviewCommentReply[];
}

interface ServerReviewApprovalLogEntry {
  status: string;
  canonicalStatus?: 'draft' | 'in_review' | 'approved' | 'needs_changes';
  actor: string;
  note?: string;
  ts: string;
}

interface ServerReviewApproval {
  status: 'draft' | 'in_review' | 'approved' | 'needs_changes' | 'pending' | 'changes_requested';
  canonicalStatus?: 'draft' | 'in_review' | 'approved' | 'needs_changes';
  reviewer?: string;
  note?: string;
  updatedAt: string;
  log?: ServerReviewApprovalLogEntry[];
}

interface ServerRoomResponse {
  roomId: string;
  deckSceneId: string;
  deckTitle: string;
  permissionTier?: 'view' | 'comment' | 'edit';
  disableDownloads?: boolean;
  expiresAt?: string | null;
  hasPassword?: boolean;
  permissions?: {
    tier: 'view' | 'comment' | 'edit';
    hasPassword?: boolean;
    expiresAt?: string | null;
    disableDownloads?: boolean;
  };
  config: Partial<DeckReviewRoomConfig>;
  deckState: Partial<DeckState>;
  linkedBoards: { id: string; title: string; appName: string; stats: string }[];
  comments?: ServerReviewComment[];
  approval?: ServerReviewApproval;
  approvalLog?: ServerReviewApprovalLogEntry[];
  updatedAt: string;
}

function getCanonicalApprovalStatus(
  approval?: ServerReviewApproval
): 'draft' | 'in_review' | 'approved' | 'needs_changes' {
  const raw = approval?.canonicalStatus || approval?.status;
  if (raw === 'approved') return 'approved';
  if (raw === 'needs_changes' || raw === 'changes_requested') return 'needs_changes';
  if (raw === 'draft') return 'draft';
  return 'in_review';
}

function formatApprovalLabel(status: 'draft' | 'in_review' | 'approved' | 'needs_changes'): string {
  if (status === 'approved') return 'Approved';
  if (status === 'needs_changes') return 'Needs Changes';
  if (status === 'draft') return 'Draft';
  return 'In Review';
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
  const [unavailableReason, setUnavailableReason] = useState<'404' | '410' | null>(null);
  const [lockedMeta, setLockedMeta] = useState<{ roomId: string; deckTitle?: string } | null>(null);
  const [passwordDraft, setPasswordDraft] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [slideIdx, setSlideIdx] = useState(0);
  const [playAllActive, setPlayAllActive] = useState(false);

  // Anchored Slide Comments + @mentions + Replies + Stakeholder Approval state
  const [pinMode, setPinMode] = useState(false);
  const [pendingPin, setPendingPin] = useState<{ xPct: number; yPct: number } | null>(null);
  const [commentAuthor, setCommentAuthor] = useState('Executive Reviewer');
  const [commentAssignee, setCommentAssignee] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentFilter, setCommentFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [commentSaving, setCommentSaving] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const [reviewerDraft, setReviewerDraft] = useState('Executive Reviewer');
  const [approvalNoteDraft, setApprovalNoteDraft] = useState('');
  const [approvalSaving, setApprovalSaving] = useState(false);
  const [approvalLogOpen, setApprovalLogOpen] = useState(false);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);

  const roomStageRef = useRef<HTMLDivElement | null>(null);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const viewerIdRef = useRef(`rm_${Math.random().toString(36).slice(2, 8)}`);
  const enteredAtRef = useRef(Date.now());
  const lastTrackedSlideRef = useRef<{ id: string; title: string; idx: number } | null>(null);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnavailableReason(null);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}`);
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        locked?: boolean;
        expired?: boolean;
        roomId?: string;
        deckTitle?: string;
        room?: ServerRoomResponse;
        error?: string;
      };
      if (resp.status === 410 || payload.expired) {
        setUnavailableReason('410');
        setError(payload.error || 'This Review Room link has expired.');
        setLockedMeta(null);
        setLoading(false);
        return;
      }
      if (resp.status === 401 && payload.locked) {
        setLockedMeta({ roomId: payload.roomId || roomId, deckTitle: payload.deckTitle });
        setError(null);
        setLoading(false);
        return;
      }
      if (resp.status === 404) {
        setUnavailableReason('404');
        setError(payload.error || 'Branded Review Room not found.');
        setLoading(false);
        return;
      }
      if (!resp.ok || !payload.ok || !payload.room) {
        setError(payload.error || `Unable to load Review Room (${resp.status}).`);
        setLoading(false);
        return;
      }
      setRoom(payload.room);
      setLockedMeta(null);
      if (payload.room.approval?.reviewer) {
        setReviewerDraft(payload.room.approval.reviewer);
      }
      setLoading(false);
    } catch {
      setError('Unable to load Review Room. Check your connection and retry.');
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordDraft.trim() || unlocking) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordDraft }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        expired?: boolean;
        room?: ServerRoomResponse;
        error?: string;
      };
      if (resp.status === 410 || payload.expired) {
        setLockedMeta(null);
        setUnavailableReason('410');
        setError(payload.error || 'This Review Room link has expired.');
        return;
      }
      if (!resp.ok || !payload.ok || !payload.room) {
        setUnlockError(payload.error || 'Incorrect password. Please try again.');
        return;
      }
      setRoom(payload.room);
      setLockedMeta(null);
      setPasswordDraft('');
      if (payload.room.approval?.reviewer) {
        setReviewerDraft(payload.room.approval.reviewer);
      }
    } catch {
      setUnlockError('Network error while unlocking Review Room.');
    } finally {
      setUnlocking(false);
    }
  };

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
  const rawActiveSlide = slides[slideIdx] || slides[0];
  const activeSlide = useResolvedSlide(rawActiveSlide, deckState?.masterSlides);
  const canvasSize = useMemo(() => getDeckCanvasSize(deckState ?? undefined), [deckState]);
  const { containerRef: measuredRoomBoxRef, scale: roomScale } = useMeasuredStageScale(
    canvasSize.width,
    canvasSize.height
  );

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

  const permissionTier = room?.permissionTier || room?.permissions?.tier || 'edit';
  const canComment = permissionTier === 'comment' || permissionTier === 'edit';
  const canApprove = permissionTier === 'comment' || permissionTier === 'edit';
  const disableDownloads = Boolean(
    room?.disableDownloads ??
      room?.permissions?.disableDownloads ??
      room?.config?.disableDownloads ??
      deckState?.shareSettings?.disableDownloads
  );

  const handleStagePinClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode || !canComment || !roomStageRef.current) return;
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
    if (!canComment || !activeSlide || !commentDraft.trim() || commentSaving) return;
    setCommentSaving(true);
    setCommentError(null);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slideId: activeSlide.id,
          slideIdx,
          author: commentAuthor.trim() || 'Executive Reviewer',
          assignee: commentAssignee.trim() || undefined,
          text: commentDraft.trim(),
          xPct: pendingPin?.xPct,
          yPct: pendingPin?.yPct,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        room?: ServerRoomResponse;
        error?: string;
      };
      if (!resp.ok || !payload.ok || !payload.room) {
        setCommentError(payload.error || 'Could not save comment.');
        return;
      }
      setRoom(payload.room);
      setCommentDraft('');
      setCommentAssignee('');
      setPendingPin(null);
      setRoomNotice('Comment posted');
      window.setTimeout(() => setRoomNotice(null), 2000);
    } catch {
      setCommentError('Network error saving comment.');
    } finally {
      setCommentSaving(false);
    }
  };

  const handleSubmitReply = async (commentId: string) => {
    if (!canComment || !replyDraft.trim() || commentSaving) return;
    setCommentSaving(true);
    setCommentError(null);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reply',
          commentId,
          author: commentAuthor.trim() || 'Executive Reviewer',
          text: replyDraft.trim(),
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        room?: ServerRoomResponse;
        error?: string;
      };
      if (resp.ok && payload.ok && payload.room) {
        setRoom(payload.room);
        setReplyDraft('');
        setReplyTargetId(null);
      } else {
        setCommentError(payload.error || 'Could not post reply.');
      }
    } finally {
      setCommentSaving(false);
    }
  };

  const handleToggleResolve = async (commentId: string) => {
    if (!canComment) return;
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

  const handleApprovalUpdate = async (
    status: 'draft' | 'in_review' | 'approved' | 'needs_changes'
  ) => {
    if (!canApprove || approvalSaving) return;
    setApprovalSaving(true);
    try {
      const resp = await fetch(`/api/deck-rooms/${encodeURIComponent(roomId)}/approval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          reviewer: reviewerDraft.trim() || 'Executive Reviewer',
          note: approvalNoteDraft.trim() || undefined,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        room?: ServerRoomResponse;
        error?: string;
      };
      if (resp.ok && payload.ok && payload.room) {
        setRoom(payload.room);
        setApprovalNoteDraft('');
        setRoomNotice(`Status updated to ${formatApprovalLabel(status)}`);
        window.setTimeout(() => setRoomNotice(null), 2400);
      } else if (payload.error) {
        setRoomNotice(payload.error);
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
        <div className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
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

  if (unavailableReason === '410') {
    return (
      <RouteUnavailableCard
        eyebrow="410 · Review Room Expired"
        title="Review Room Link Expired"
        description={error || 'This shared Review Room link has passed its expiration date.'}
        actionLabel="Back to Calque"
        onAction={onBackHome}
        app="deck"
      />
    );
  }

  if (lockedMeta) {
    return (
      <main
        data-testid="deck-room-unlock-page"
        className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-[10px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Protected Review Room
              </div>
              <h1 className="text-[16px] font-bold truncate">
                {lockedMeta.deckTitle || 'Enter Password to View Deck'}
              </h1>
            </div>
          </div>

          <form onSubmit={handleUnlockSubmit} data-testid="deck-room-unlock-form" className="space-y-4">
            <Field
              id="deck-room-password-input"
              label="Room Password"
              hint="Ask the deck owner for the Review Room passcode."
              error={unlockError ? <span data-testid="deck-room-unlock-error">{unlockError}</span> : undefined}
            >
              <Input
                type="password"
                autoFocus
                required
                data-testid="deck-room-password-input"
                value={passwordDraft}
                onChange={(e) => setPasswordDraft(e.target.value)}
                placeholder="Enter room password…"
              />
            </Field>
            <div className="flex items-center justify-between gap-2 pt-1">
              <Button type="button" variant="ghost" size="md" onClick={onBackHome}>
                Back to Calque
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                data-testid="deck-room-unlock-submit"
                loading={unlocking}
                disabled={unlocking || !passwordDraft.trim()}
              >
                Unlock Room
              </Button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  if (unavailableReason === '404') {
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

  if (error || !room || !deckState || !activeSlide) {
    return (
      <main className="min-h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <ErrorState
            title="Could not load Review Room"
            message={error || 'Unexpected error loading Review Room.'}
            onRetry={() => void loadRoom()}
            retrying={loading}
          />
          <div className="flex justify-center">
            <Button variant="ghost" size="sm" onClick={onBackHome}>
              Back to Calque
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const allComments = room.comments || [];
  const slideComments = allComments.filter((c) => c.slideId === activeSlide.id);
  const filteredSlideComments = slideComments.filter((c) => {
    if (commentFilter === 'open') return !c.resolved;
    if (commentFilter === 'resolved') return Boolean(c.resolved);
    return true;
  });
  const pinnedSlideComments = slideComments.filter(
    (c) => typeof c.xPct === 'number' && typeof c.yPct === 'number'
  );
  const canonicalStatus = getCanonicalApprovalStatus(room.approval);
  const approvalLog = room.approvalLog || room.approval?.log || [];
  const useCanvasStage = (activeSlide.elements?.length || 0) > 0;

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
                  canonicalStatus === 'approved'
                    ? 'bg-[var(--velum-success-soft)] text-[var(--velum-pine)]'
                    : canonicalStatus === 'needs_changes'
                      ? 'bg-[var(--velum-warning-soft)] text-[var(--velum-brass)]'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                }`}
              >
                {formatApprovalLabel(canonicalStatus)}
              </span>
              <Badge variant="neutral" className="tabular-nums text-[10.5px]">
                {permissionTier === 'view' ? 'View Only' : permissionTier === 'comment' ? 'Commenter' : 'Editor'}
              </Badge>
              {disableDownloads && (
                <Badge variant="warning" className="text-[10.5px]">
                  <ShieldAlert className="w-3 h-3 mr-1" />
                  Downloads Disabled
                </Badge>
              )}
            </div>
            <h1 className="text-[16px] font-bold truncate">
              {room.config?.title || room.deckTitle}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          {canApprove && (
            <>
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
                variant={canonicalStatus === 'approved' ? 'primary' : 'secondary'}
                data-testid="deck-room-approve-btn"
                loading={approvalSaving}
                disabled={approvalSaving}
                onClick={() => void handleApprovalUpdate('approved')}
                className={
                  canonicalStatus === 'approved'
                    ? '!bg-[var(--velum-pine)] !text-[var(--velum-on-accent-brand)] !border-transparent'
                    : '!border-[var(--velum-pine)] !text-[var(--velum-pine)] hover:!bg-[var(--velum-pine)] hover:!text-[var(--velum-on-accent-brand)]'
                }
              >
                {canonicalStatus === 'approved' ? '✓ Approved' : 'Approve Slide Deck'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                data-testid="deck-room-changes-btn"
                loading={approvalSaving}
                disabled={approvalSaving}
                onClick={() => void handleApprovalUpdate('needs_changes')}
                className={
                  canonicalStatus === 'needs_changes'
                    ? '!bg-[var(--velum-brass)] !text-[var(--velum-on-accent-brand)] !border-transparent'
                    : 'hover:!border-[var(--velum-brass)] hover:!text-[var(--velum-brass)]'
                }
              >
                Request Changes
              </Button>
            </>
          )}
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
        {roomNotice && (
          <div
            role="status"
            className="px-3 py-2 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-bg)] text-[12px] font-medium text-center"
          >
            {roomNotice}
          </div>
        )}

        {room.config?.subtitle && (
          <p className="text-[13.5px] text-[var(--velum-ink-secondary)]">{room.config.subtitle}</p>
        )}

        {/* Approval Workflow Bar & Sign-Off Log */}
        <section
          data-testid="deck-room-approval-bar"
          className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="font-semibold text-[var(--velum-ink)]">Workflow:</span>
            {(['draft', 'in_review', 'approved', 'needs_changes'] as const).map((st) => {
              const active = canonicalStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  disabled={!canApprove || approvalSaving}
                  onClick={() => void handleApprovalUpdate(st)}
                  className={`h-7 px-2.5 rounded-[6px] border text-[11.5px] font-medium cursor-pointer transition-colors disabled:cursor-default ${
                    active
                      ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                      : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] disabled:opacity-60'
                  }`}
                >
                  {formatApprovalLabel(st)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canApprove && (
              <Input
                type="text"
                aria-label="Sign-off note"
                value={approvalNoteDraft}
                onChange={(e) => setApprovalNoteDraft(e.target.value)}
                placeholder="Optional sign-off note…"
                className="!h-7 !min-h-[32px] !w-48 !px-2 !text-[12px]"
              />
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setApprovalLogOpen((v) => !v)}
              className="tabular-nums text-[11.5px]"
            >
              Sign-Off Log ({approvalLog.length})
            </Button>
          </div>
          {approvalLogOpen && (
            <div className="w-full pt-2 border-t border-[var(--velum-border)] space-y-1.5 text-[12px]">
              {approvalLog.length === 0 ? (
                <p className="text-[var(--velum-ink-muted)]">No sign-off activity recorded yet.</p>
              ) : (
                approvalLog
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <div key={`${entry.ts}-${idx}`} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate">
                        <strong>{entry.actor}</strong> marked{' '}
                        <span className="font-medium">{entry.canonicalStatus || entry.status}</span>
                        {entry.note ? ` — "${entry.note}"` : ''}
                      </span>
                      <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                        {new Date(entry.ts).toLocaleString()}
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          {/* Slide Stage + Anchored Comment Pins */}
          <div className="space-y-3 min-w-0">
            <div
              ref={(el) => {
                roomStageRef.current = el;
                measuredRoomBoxRef.current = el;
              }}
              className="relative w-full overflow-hidden rounded-[10px] border border-[var(--velum-border)] shadow-sm"
            >
              {useCanvasStage ? (
                <DeckCanvasStage
                  slide={activeSlide}
                  masterSlides={deckState.masterSlides}
                  slideNumber={slideIdx + 1}
                  totalSlides={slides.length}
                  allScenes={allScenes}
                  brandKit={deckState.brandKit}
                  viewFormat="slides"
                  canvasWidth={canvasSize.width}
                  canvasHeight={canvasSize.height}
                  scale={roomScale}
                  selectedIds={[]}
                  editingTextId={null}
                  interactiveMode
                  onSelectIds={() => undefined}
                  onStartEditText={() => undefined}
                  onUpdateElement={() => undefined}
                  onUpdateSlide={() => undefined}
                  onConvertLegacyToCanvas={() => undefined}
                  onOpenPortalScene={onOpenBoard}
                />
              ) : (
                <DeckSlideStage
                  slide={activeSlide}
                  slideNumber={slideIdx + 1}
                  totalSlides={slides.length}
                  allScenes={allScenes}
                  brandKit={deckState.brandKit}
                  viewFormat="slides"
                  onOpenPortalScene={onOpenBoard}
                />
              )}

              {pinMode && canComment && (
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
                <span className="tabular-nums text-[11.5px] text-[var(--velum-ink-muted)]">
                  Slide {slideIdx + 1} of {slides.length}
                </span>
                {canComment && (
                  <Button
                    size="sm"
                    variant={pinMode ? 'primary' : 'secondary'}
                    data-testid="deck-room-pin-mode-btn"
                    onClick={() => setPinMode((v) => !v)}
                  >
                    {pinMode ? 'Cancel Pinning' : 'Pin Comment'}
                  </Button>
                )}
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
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Slide Comments ({slideComments.length})
              </span>
              <StudioSegmentedControl
                ariaLabel="Filter comments"
                size="sm"
                value={commentFilter}
                onChange={setCommentFilter}
                options={[
                  { id: 'all', label: 'All' },
                  { id: 'open', label: 'Open' },
                  { id: 'resolved', label: 'Done' },
                ]}
              />
            </div>

            {canComment ? (
              <form onSubmit={handleSubmitComment} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="text"
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    aria-label="Comment author"
                    placeholder="Your name"
                    className="!h-8 !min-h-[36px] sm:!min-h-[32px] !px-2.5 !text-[12px]"
                  />
                  <Input
                    type="text"
                    value={commentAssignee}
                    onChange={(e) => setCommentAssignee(e.target.value)}
                    aria-label="Comment assignee"
                    placeholder="Assignee (optional)"
                    className="!h-8 !min-h-[36px] sm:!min-h-[32px] !px-2.5 !text-[12px]"
                  />
                </div>
                {pendingPin && (
                  <div className="flex items-center justify-between px-2 py-1 rounded-[6px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] tabular-nums text-[11px]">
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
                    placeholder="Feedback (@mention teammates)…"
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
                {commentError && (
                  <p role="alert" className="text-[11.5px] text-[var(--velum-danger)]">
                    {commentError}
                  </p>
                )}
              </form>
            ) : (
              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-3 py-2 text-[12px] text-[var(--velum-ink-secondary)]">
                View-only link: commenting and approval sign-off are disabled.
              </div>
            )}

            <div className="space-y-2 max-h-[380px] overflow-y-auto velum-thin-scroll pt-1">
              {filteredSlideComments.length === 0 ? (
                <EmptyState
                  compact
                  testId="deck-room-comments-empty"
                  title={slideComments.length === 0 ? 'No comments on this slide' : 'No matching comments'}
                  description={
                    canComment
                      ? 'Click Pin Comment or post feedback above to annotate this slide.'
                      : 'Switch filters or browse other slides for feedback.'
                  }
                />
              ) : (
                filteredSlideComments.map((c) => {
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
                      } ${c.resolved ? 'opacity-65' : ''}`}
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
                        {canComment && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setReplyTargetId((prev) => (prev === c.id ? null : c.id));
                                setReplyDraft('');
                              }}
                              className="tabular-nums text-[11px] px-1.5 py-0.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] cursor-pointer inline-flex items-center gap-1"
                            >
                              <MessageSquare className="w-2.5 h-2.5" />
                              <span>Reply</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`deck-room-comment-resolve-${c.id}`}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                void handleToggleResolve(c.id);
                              }}
                              className="tabular-nums text-[11px] px-1.5 py-0.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
                            >
                              {c.resolved ? 'Reopen' : 'Resolve'}
                            </button>
                          </div>
                        )}
                      </div>
                      <p className={`text-[12.5px] leading-snug break-words ${c.resolved ? 'line-through' : ''}`}>
                        {c.text}
                      </p>
                      {(c.assignee || (c.mentions && c.mentions.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {c.assignee && (
                            <Badge variant="neutral" className="text-[10px]">
                              Assigned: {c.assignee}
                            </Badge>
                          )}
                          {c.mentions?.map((m) => (
                            <Badge key={m} variant="accent" className="text-[10px]">
                              @{m}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {c.replies && c.replies.length > 0 && (
                        <div className="pl-2.5 ml-1 border-l border-[var(--velum-border-strong)] space-y-1 pt-1">
                          {c.replies.map((rep) => (
                            <div key={rep.id} className="text-[11.5px]">
                              <span className="font-semibold">{rep.author}: </span>
                              <span className="text-[var(--velum-ink-secondary)]">{rep.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {replyTargetId === c.id && canComment && (
                        <div
                          onClick={(ev) => ev.stopPropagation()}
                          className="flex gap-1.5 pt-1"
                        >
                          <Input
                            type="text"
                            aria-label="Write a reply"
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Reply (@mention)…"
                            className="flex-1 !h-7 !min-h-[28px] !px-2 !text-[11.5px]"
                          />
                          <Button
                            size="xs"
                            variant="primary"
                            disabled={!replyDraft.trim() || commentSaving}
                            onClick={() => void handleSubmitReply(c.id)}
                          >
                            Send
                          </Button>
                        </div>
                      )}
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
            <div className="tabular-nums text-[11px] uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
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
