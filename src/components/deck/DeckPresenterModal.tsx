import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CameraOff, Clock, Disc, EyeOff, ExternalLink, LayoutGrid, Maximize2, Minimize2, Pause, Play, Smartphone, Sparkles, Square, Volume2, VolumeX } from 'lucide-react';
import { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_WIDTH,
  DeckAudioTrack,
  DeckBrandKit,
  DeckLiveSessionState,
  DeckSlide,
  advancePresenterStep,
  exportEngagementToCsv,
  exportEngagementToMarkdown,
  getPresentableSlides,
  getSlideBuildStepCount,
  resolveEffectiveSlide,
} from '../../utils/deckEngine';
import { computeAudioEnvelopeGain } from '../../utils/deckAudioSync';
import { buildRehearsalPacingReport } from '../../utils/deckPresenterSync';
import { DECK_LOCAL_AUDIO } from '../../utils/deckMediaCatalog';
import { BLOB_URI_PREFIX, getVaultBlob } from '../../utils/offlineVault';
import { generateQrMatrix } from '../../utils/qrCodeSvg';
import { IconClose, IconDownload } from '../icons/VelumIcons';
import { DeckSlideStage } from './DeckSlideStage';
import { DeckCanvasStage } from './DeckCanvasStage';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';

interface DeckPresenterModalProps {
  deckId: string;
  title: string;
  slides: DeckSlide[];
  brandKit?: DeckBrandKit;
  masterSlides?: DeckSlide[];
  audioTrack?: DeckAudioTrack | null;
  canvasWidth?: number;
  canvasHeight?: number;
  initialSlideId?: string;
  allScenes: SceneDocument[];
  onVotePoll: (slideId: string, optionId: string) => void;
  onSubmitWord?: (slideId: string, word: string) => void;
  onSyncLiveSlides?: (liveSlides: DeckSlide[]) => void;
  onOpenPortalScene: (sceneId: string) => void;
  onClose: () => void;
}

interface InkStroke {
  color: string;
  points: { x: number; y: number }[];
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DeckPresenterModal({
  deckId,
  title,
  slides,
  brandKit,
  masterSlides,
  audioTrack = null,
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = 720,
  initialSlideId,
  allScenes,
  onVotePoll,
  onSubmitWord,
  onSyncLiveSlides,
  onOpenPortalScene,
  onClose,
}: DeckPresenterModalProps) {
  const presentable = getPresentableSlides(slides);
  const startIdx = Math.max(
    0,
    presentable.findIndex((s) => s.id === initialSlideId)
  );

  const [slideIdx, setSlideIdx] = useState(startIdx);
  const [slideDirection, setSlideDirection] = useState<'forward' | 'backward'>('forward');
  const [buildStep, setBuildStep] = useState(1);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [showNotes, setShowNotes] = useState(true);
  const [presenterGridOpen, setPresenterGridOpen] = useState(false);
  const [blackoutActive, setBlackoutActive] = useState(false);
  const [whiteoutActive, setWhiteoutActive] = useState(false);
  const [autoplayActive, setAutoplayActive] = useState(false);
  const [rehearsalOpen, setRehearsalOpen] = useState(false);
  const [slideTimings, setSlideTimings] = useState<Record<string, number>>({});
  const [screenRecActive, setScreenRecActive] = useState(false);
  const [teleprompterActive, setTeleprompterActive] = useState(false);
  const [teleprompterWpm, setTeleprompterWpm] = useState(130);
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [resolvedBlobUrls, setResolvedBlobUrls] = useState<Record<string, string>>({});
  const [prevSlideForTransition, setPrevSlideForTransition] = useState<DeckSlide | null>(null);
  const [matchMoveActive, setMatchMoveActive] = useState(false);
  const [matchMoveProgress, setMatchMoveProgress] = useState(1);
  const [remoteCopied, setRemoteCopied] = useState(false);
  const screenRecorderRef = useRef<MediaRecorder | null>(null);
  const screenChunksRef = useRef<Blob[]>([]);
  const ownerTokenRef = useRef<string>('');
  const channelRef = useRef<BroadcastChannel | null>(null);
  const notesContainerRef = useRef<HTMLDivElement | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const presenterAudioRef = useRef<HTMLAudioElement | null>(null);
  const presenterSynthTimerRef = useRef<number | null>(null);
  const presenterSynthCtxRef = useRef<AudioContext | null>(null);
  const resolvedBlobCacheRef = useRef<Record<string, string>>({});
  const prevSlideIdxRef = useRef<number>(startIdx);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [laserLatched, setLaserLatched] = useState(false);
  const [laserHeld, setLaserHeld] = useState(false);
  const [laserStagePos, setLaserStagePos] = useState<{ xPct: number; yPct: number } | null>(null);
  const [laserTrail, setLaserTrail] = useState<{ x: number; y: number; ts: number }[]>([]);
  const laserKeyDownAtRef = useRef<number>(0);
  const laserMovedWhileHeldRef = useRef(false);
  const laserTrailRef = useRef<{ x: number; y: number; ts: number }[]>([]);
  const lastLaserWsSentRef = useRef<number>(0);
  const slideStageBoxRef = useRef<HTMLDivElement | null>(null);
  const [presenterScale, setPresenterScale] = useState(0.75);

  useEffect(() => {
    const node = slideStageBoxRef.current;
    if (!node) return;
    const syncScale = () => {
      const w = node.clientWidth;
      const h = window.innerHeight * 0.72;
      if (w > 0) {
        setPresenterScale(Math.min(1.5, w / Math.max(1, canvasWidth), h / Math.max(1, canvasHeight)));
      }
    };
    syncScale();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncScale);
    ro.observe(node);
    return () => ro.disconnect();
  }, [slideIdx, showNotes, canvasWidth, canvasHeight]);

  const isLaserActive = laserLatched || laserHeld;

  // Temporary Drawing Pen (D toggle, X clear)
  const [drawEnabled, setDrawEnabled] = useState(false);
  const [penColor, setPenColor] = useState('#dc2626');
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const drawingStrokeRef = useRef<InkStroke | null>(null);
  const stageOverlayRef = useRef<SVGSVGElement | null>(null);

  // Live Audience Participation + QR Session
  const [liveSession, setLiveSession] = useState<DeckLiveSessionState | null>(null);
  const [liveDrawerOpen, setLiveDrawerOpen] = useState(false);
  const [startingLive, setStartingLive] = useState(false);
  const [pollQuestionDraft, setPollQuestionDraft] = useState('Which initiative should we prioritize next?');
  const [pollOptionsDraft, setPollOptionsDraft] = useState('Velocity, Reliability, Ecosystem');
  const liveWsRef = useRef<WebSocket | null>(null);
  const ignoreRemoteSlideUntilRef = useRef<number>(0);
  const slideIdxRef = useRef(slideIdx);
  slideIdxRef.current = slideIdx;

  // Viewer dwell analytics tracking
  const viewerIdRef = useRef(`pr_${Math.random().toString(36).slice(2, 8)}`);
  const slideEnteredAtRef = useRef(Date.now());
  const prevTrackedRef = useRef<{ id: string; title: string; idx: number } | null>(null);

  const currentSlide = presentable[slideIdx] || presentable[0];
  const maxBuild = currentSlide ? getSlideBuildStepCount(currentSlide) : 1;

  // Render live slide data when liveSession updates polls/word clouds
  const mergedCurrentSlide = useMemo(() => {
    if (!currentSlide || !liveSession) return currentSlide;
    return liveSession.slides.find((s) => s.id === currentSlide.id) || currentSlide;
  }, [currentSlide, liveSession]);

  // Resolve master slide inheritance + any velum-blob:// media URIs
  const resolveSlideMediaUris = useCallback(
    (rawSlide: DeckSlide | undefined): DeckSlide | undefined => {
      if (!rawSlide) return rawSlide;
      const effective = resolveEffectiveSlide(
        rawSlide,
        masterSlides?.length ? { masterSlides } : undefined
      );
      const hasBlobElement = effective.elements?.some(
        (el) => typeof el.src === 'string' && el.src.startsWith(BLOB_URI_PREFIX) && resolvedBlobUrls[el.src]
      );
      const hasBlobMedia =
        typeof effective.mediaUrl === 'string' &&
        effective.mediaUrl.startsWith(BLOB_URI_PREFIX) &&
        resolvedBlobUrls[effective.mediaUrl];
      if (!hasBlobElement && !hasBlobMedia) return effective;
      return {
        ...effective,
        ...(hasBlobMedia && effective.mediaUrl ? { mediaUrl: resolvedBlobUrls[effective.mediaUrl] } : {}),
        elements: effective.elements?.map((el) =>
          typeof el.src === 'string' && el.src.startsWith(BLOB_URI_PREFIX) && resolvedBlobUrls[el.src]
            ? { ...el, src: resolvedBlobUrls[el.src] }
            : el
        ),
      };
    },
    [masterSlides, resolvedBlobUrls]
  );

  const effectiveCurrentSlide = useMemo(
    () => resolveSlideMediaUris(mergedCurrentSlide),
    [mergedCurrentSlide, resolveSlideMediaUris]
  );

  const effectivePrevSlide = useMemo(
    () => resolveSlideMediaUris(prevSlideForTransition ?? undefined),
    [prevSlideForTransition, resolveSlideMediaUris]
  );

  // Collect and resolve velum-blob:// URIs from slides & audioTrack with clean revocation
  useEffect(() => {
    const uris = new Set<string>();
    for (const sl of presentable) {
      const eff = resolveEffectiveSlide(sl, masterSlides?.length ? { masterSlides } : undefined);
      if (eff.mediaUrl?.startsWith(BLOB_URI_PREFIX)) uris.add(eff.mediaUrl);
      if (eff.narration?.mediaUrl?.startsWith(BLOB_URI_PREFIX)) uris.add(eff.narration.mediaUrl);
      for (const el of eff.elements || []) {
        if (el.src?.startsWith(BLOB_URI_PREFIX)) uris.add(el.src);
      }
    }
    if (audioTrack?.src?.startsWith(BLOB_URI_PREFIX)) uris.add(audioTrack.src);

    let cancelled = false;
    void (async () => {
      let changed = false;
      for (const uri of uris) {
        if (resolvedBlobCacheRef.current[uri]) continue;
        const stored = await getVaultBlob(uri);
        if (cancelled || !stored) continue;
        if (typeof stored === 'string') {
          resolvedBlobCacheRef.current[uri] = stored;
          changed = true;
        } else if (stored instanceof Blob) {
          resolvedBlobCacheRef.current[uri] = URL.createObjectURL(stored);
          changed = true;
        }
      }
      if (!cancelled && changed) {
        setResolvedBlobUrls({ ...resolvedBlobCacheRef.current });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [audioTrack?.src, masterSlides, presentable]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(resolvedBlobCacheRef.current)) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      }
      resolvedBlobCacheRef.current = {};
    };
  }, []);

  // Trigger Match & Move transition animation when changing slides
  useEffect(() => {
    const prevIdx = prevSlideIdxRef.current;
    if (prevIdx === slideIdx) return;
    const prevSlide = presentable[prevIdx] || null;
    prevSlideIdxRef.current = slideIdx;

    if (!prevSlide || currentSlide?.transition !== 'match-move') {
      setPrevSlideForTransition(null);
      setMatchMoveActive(false);
      setMatchMoveProgress(1);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setPrevSlideForTransition(null);
      setMatchMoveActive(false);
      setMatchMoveProgress(1);
      return;
    }

    setPrevSlideForTransition(prevSlide);
    setMatchMoveActive(true);
    setMatchMoveProgress(0);

    const durMs = Math.max(250, (currentSlide.transitionDurationSec || 0.65) * 1000);
    const startTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - startTs) / durMs));
      setMatchMoveProgress(t);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setMatchMoveActive(false);
        setPrevSlideForTransition(null);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentSlide?.transition, currentSlide?.transitionDurationSec, presentable, slideIdx]);

  // Teleprompter smooth auto-scroll on speaker notes
  useEffect(() => {
    if (!teleprompterActive || !showNotes) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const el = notesContainerRef.current;
      if (el && el.scrollHeight > el.clientHeight) {
        const pxPerSec = (teleprompterWpm / 130) * 26;
        el.scrollTop = Math.min(el.scrollHeight - el.clientHeight, el.scrollTop + pxPerSec * dt);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [showNotes, slideIdx, teleprompterActive, teleprompterWpm]);

  // Reset notes scroll when changing slides
  useEffect(() => {
    if (notesContainerRef.current) {
      notesContainerRef.current.scrollTop = 0;
    }
  }, [slideIdx]);

  // Webcam PiP lifecycle
  const toggleWebcamPip = useCallback(async () => {
    if (webcamActive) {
      webcamStreamRef.current?.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
      setWebcamActive(false);
      setWebcamError(null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Camera capture is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      webcamStreamRef.current = stream;
      setWebcamError(null);
      setWebcamActive(true);
    } catch {
      setWebcamError('Camera permission denied or no camera available.');
      setWebcamActive(false);
    }
  }, [webcamActive]);

  useEffect(() => {
    if (webcamActive && webcamVideoRef.current && webcamStreamRef.current) {
      webcamVideoRef.current.srcObject = webcamStreamRef.current;
    }
  }, [webcamActive]);

  useEffect(() => {
    return () => {
      webcamStreamRef.current?.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
    };
  }, []);

  // Background audioTrack playback during autoplay / recording
  const totalDeckDurationSec = useMemo(
    () =>
      Math.max(
        5,
        presentable.reduce((sum, s) => sum + Math.max(1, s.sceneDurationSec || 5), 0)
      ),
    [presentable]
  );

  const resolvedAudioTrackSrc = useMemo(() => {
    if (!audioTrack?.src) return '';
    if (audioTrack.src.startsWith(BLOB_URI_PREFIX)) {
      return resolvedBlobUrls[audioTrack.src] || '';
    }
    return audioTrack.src;
  }, [audioTrack?.src, resolvedBlobUrls]);

  useEffect(() => {
    const stopSynth = () => {
      if (presenterSynthTimerRef.current !== null) {
        window.clearInterval(presenterSynthTimerRef.current);
        presenterSynthTimerRef.current = null;
      }
      if (presenterSynthCtxRef.current) {
        void presenterSynthCtxRef.current.close().catch(() => undefined);
        presenterSynthCtxRef.current = null;
      }
    };

    const shouldPlay =
      Boolean(audioTrack) &&
      !audioTrack?.muted &&
      musicEnabled &&
      (autoplayActive || screenRecActive) &&
      !blackoutActive &&
      !whiteoutActive;

    if (!shouldPlay || !audioTrack) {
      presenterAudioRef.current?.pause();
      stopSynth();
      return;
    }

    const gain = computeAudioEnvelopeGain(elapsedSec, totalDeckDurationSec, audioTrack);

    if (audioTrack.src.startsWith('calque-synth://')) {
      presenterAudioRef.current?.pause();
      if (presenterSynthTimerRef.current === null && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        const preset = DECK_LOCAL_AUDIO.find((a) => a.src === audioTrack.src) || DECK_LOCAL_AUDIO[0];
        if (AudioCtx && preset?.audioPreset) {
          try {
            const ctx = new AudioCtx();
            presenterSynthCtxRef.current = ctx;
            const notes = preset.audioPreset.notesHz || [261.63, 329.63, 392.0];
            const stepMs = Math.max(250, Math.round((60 / Math.max(60, preset.audioPreset.bpm)) * 1000));
            let stepIdx = 0;
            const trigger = () => {
              if (!presenterSynthCtxRef.current || presenterSynthCtxRef.current.state === 'closed') return;
              const osc = ctx.createOscillator();
              const gNode = ctx.createGain();
              const curGain = Math.max(0.001, gain * 0.14);
              osc.type = 'sine';
              osc.frequency.value = notes[stepIdx % notes.length];
              gNode.gain.setValueAtTime(0.001, ctx.currentTime);
              gNode.gain.exponentialRampToValueAtTime(curGain, ctx.currentTime + 0.04);
              gNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + stepMs / 1000);
              osc.connect(gNode);
              gNode.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + stepMs / 1000 + 0.02);
              stepIdx += 1;
            };
            trigger();
            presenterSynthTimerRef.current = window.setInterval(trigger, stepMs);
          } catch {
            // ignore Web Audio autoplay restrictions
          }
        }
      }
      return () => stopSynth();
    }

    stopSynth();
    const audioEl = presenterAudioRef.current;
    if (audioEl && resolvedAudioTrackSrc) {
      audioEl.volume = Math.max(0, Math.min(1, gain));
      const startOff = Math.max(0, audioTrack.startOffsetSec || 0);
      const trimEnd = audioTrack.trimEndSec && audioTrack.trimEndSec > startOff ? audioTrack.trimEndSec : undefined;
      if (audioEl.currentTime < startOff) {
        audioEl.currentTime = startOff;
      }
      if (trimEnd && audioEl.currentTime >= trimEnd) {
        audioEl.currentTime = startOff;
      }
      if (audioEl.paused) {
        void audioEl.play().catch(() => undefined);
      }
    }
    return undefined;
  }, [
    audioTrack,
    autoplayActive,
    blackoutActive,
    elapsedSec,
    musicEnabled,
    resolvedAudioTrackSrc,
    screenRecActive,
    totalDeckDurationSec,
    whiteoutActive,
  ]);

  const pinnedQa = useMemo(() => {
    if (!liveSession) return null;
    const pinned = liveSession.qaQuestions.find((q) => q.pinned);
    return pinned ? { author: pinned.author, text: pinned.text } : null;
  }, [liveSession]);

  const emitDwellBeacon = useCallback(
    (sId: string, sTitle: string, idx: number) => {
      if (!deckId) return;
      const dwellSec = Math.max(
        1,
        Math.round((Date.now() - slideEnteredAtRef.current) / 1000)
      );
      void fetch(`/api/deck-analytics/${encodeURIComponent(deckId)}/event`, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewerId: viewerIdRef.current,
          source: 'Presenter',
          slideId: sId,
          slideTitle: sTitle,
          slideIdx: idx,
          dwellSec,
        }),
      }).catch(() => undefined);
    },
    [deckId]
  );

  useEffect(() => {
    if (!currentSlide) return;
    if (prevTrackedRef.current && prevTrackedRef.current.id !== currentSlide.id) {
      emitDwellBeacon(
        prevTrackedRef.current.id,
        prevTrackedRef.current.title,
        prevTrackedRef.current.idx
      );
    }
    slideEnteredAtRef.current = Date.now();
    prevTrackedRef.current = {
      id: currentSlide.id,
      title: currentSlide.title,
      idx: slideIdx,
    };
  }, [currentSlide, emitDwellBeacon, slideIdx]);

  useEffect(() => {
    return () => {
      if (prevTrackedRef.current) {
        emitDwellBeacon(
          prevTrackedRef.current.id,
          prevTrackedRef.current.title,
          prevTrackedRef.current.idx
        );
      }
    };
  }, [emitDwellBeacon]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
      const sid = presentable[slideIdxRef.current]?.id;
      if (sid) {
        setSlideTimings((prev) => ({ ...prev, [sid]: (prev[sid] || 0) + 1 }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [presentable, timerRunning]);

  // Autoplay / Loop timer
  useEffect(() => {
    if (!autoplayActive || presentable.length <= 1) return;
    const durMs = Math.max(2, presentable[slideIdx]?.sceneDurationSec || 5) * 1000;
    const tid = window.setTimeout(() => {
      const nextIdx = (slideIdx + 1) % presentable.length;
      setSlideDirection('forward');
      setSlideIdx(nextIdx);
      setBuildStep(1);
    }, durMs);
    return () => window.clearTimeout(tid);
  }, [autoplayActive, presentable, slideIdx]);

  // Broadcast current slide state to separate audience popup window
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`calque_deck_audience_${deckId}`);
    channelRef.current = ch;
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [deckId]);

  useEffect(() => {
    const sl = presentable[slideIdx];
    channelRef.current?.postMessage({
      title: sl?.title || '',
      subtitle: sl?.subtitle || '',
      kicker: sl?.kicker || `${slideIdx + 1} / ${presentable.length}`,
      bullets: sl?.bullets || [],
      bg: sl?.backgroundColor || (sl?.surface === 'ink' ? '#09090b' : '#ffffff'),
      ink: sl?.surface === 'ink' ? '#f8fafc' : '#181a1f',
      blackout: blackoutActive,
      whiteout: whiteoutActive,
    });
  }, [blackoutActive, presentable, slideIdx, whiteoutActive]);

  const openAudienceWindow = useCallback(() => {
    const win = window.open('', `calque_audience_${deckId}`, 'width=1280,height=720');
    if (!win) return;
    const sl = presentable[slideIdx];
    win.document.write(`<!doctype html><html><head><title>${title} — Audience View</title>
      <style>html,body{margin:0;height:100%;font-family:system-ui,-apple-system,sans-serif;overflow:hidden}
      #stage{height:100%;display:flex;flex-direction:column;justify-content:center;padding:8vh 8vw;box-sizing:border-box;transition:background .2s,color .2s}
      #k{text-transform:uppercase;letter-spacing:.12em;font-size:14px;opacity:.65;margin-bottom:18px}
      #t{font-size:clamp(36px,5.2vw,72px);font-weight:700;line-height:1.06;margin:0 0 18px}
      #s{font-size:clamp(18px,2.2vw,30px);opacity:.78;margin:0 0 28px;max-width:52ch}
      #b{font-size:clamp(16px,1.8vw,24px);line-height:1.6;padding-left:24px}</style></head>
      <body><div id="stage"><div id="k"></div><h1 id="t"></h1><p id="s"></p><ul id="b"></ul></div>
      <script>
        function paint(d){
          var st=document.getElementById('stage');
          if(d.blackout){st.style.background='#000';st.style.color='#000';return;}
          if(d.whiteout){st.style.background='#fff';st.style.color='#fff';return;}
          st.style.background=d.bg||'#fff';st.style.color=d.ink||'#181a1f';
          document.getElementById('k').textContent=d.kicker||'';
          document.getElementById('t').textContent=d.title||'';
          document.getElementById('s').textContent=d.subtitle||'';
          var ul=document.getElementById('b');ul.innerHTML='';
          (d.bullets||[]).forEach(function(x){var li=document.createElement('li');li.textContent=x;ul.appendChild(li);});
        }
        paint(${JSON.stringify({
          title: sl?.title || '',
          subtitle: sl?.subtitle || '',
          kicker: sl?.kicker || `${slideIdx + 1} / ${presentable.length}`,
          bullets: sl?.bullets || [],
          bg: sl?.backgroundColor || (sl?.surface === 'ink' ? '#09090b' : '#ffffff'),
          ink: sl?.surface === 'ink' ? '#f8fafc' : '#181a1f',
          blackout: blackoutActive,
          whiteout: whiteoutActive,
        })});
        var ch=new BroadcastChannel(${JSON.stringify(`calque_deck_audience_${deckId}`)});
        ch.onmessage=function(e){paint(e.data);};
      </script></body></html>`);
    win.document.close();
  }, [blackoutActive, deckId, presentable, slideIdx, title, whiteoutActive]);

  // Fade out SVG laser trail smoothly over 750ms
  useEffect(() => {
    if (laserTrail.length === 0) return;
    const raf = window.requestAnimationFrame(() => {
      const cutoff = Date.now() - 750;
      const alive = laserTrailRef.current.filter((p) => p.ts >= cutoff);
      if (alive.length !== laserTrailRef.current.length) {
        laserTrailRef.current = alive;
        setLaserTrail(alive);
      } else if (alive.length > 0) {
        setLaserTrail([...alive]);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [laserTrail]);

  // Clear laser dot and remote laser when deactivated
  useEffect(() => {
    if (!isLaserActive) {
      setLaserStagePos(null);
      if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
        liveWsRef.current.send(JSON.stringify({ type: 'deck-live:laser', points: null }));
      }
    }
  }, [isLaserActive]);

  const applyLiveSessionUpdate = useCallback(
    (incoming: DeckLiveSessionState) => {
      setLiveSession(incoming);
      onSyncLiveSlides?.(incoming.slides);
      if (
        Date.now() > ignoreRemoteSlideUntilRef.current &&
        typeof incoming.activeSlideIndex === 'number' &&
        incoming.activeSlideIndex !== slideIdxRef.current &&
        incoming.activeSlideIndex < presentable.length
      ) {
        setSlideDirection(incoming.activeSlideIndex >= slideIdxRef.current ? 'forward' : 'backward');
        setSlideIdx(incoming.activeSlideIndex);
        setBuildStep(1);
      }
    },
    [onSyncLiveSlides, presentable.length]
  );

  // Real-time WebSocket sync + 8s safety fallback poll for live session
  const liveSessionId = liveSession?.sessionId || '';
  useEffect(() => {
    if (!liveSessionId) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let cancelled = false;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/ws/deck-live?sessionId=${encodeURIComponent(liveSessionId)}`);
      liveWsRef.current = ws;
      ws.onopen = () => {
        if (cancelled) ws?.close();
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { type?: string; session?: DeckLiveSessionState };
          if (msg.type === 'deck-live:update' && msg.session) {
            applyLiveSessionUpdate(msg.session);
          }
        } catch {
          // ignore malformed frames
        }
      };
    } catch {
      liveWsRef.current = null;
    }

    const id = window.setInterval(async () => {
      try {
        const resp = await fetch(`/api/deck-live/${encodeURIComponent(liveSessionId)}`);
        const payload = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          session?: DeckLiveSessionState;
        };
        if (resp.ok && payload.ok && payload.session) {
          applyLiveSessionUpdate(payload.session);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 8000);

    return () => {
      cancelled = true;
      window.clearInterval(id);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      if (liveWsRef.current === ws) liveWsRef.current = null;
    };
  }, [applyLiveSessionUpdate, liveSessionId]);

  const stepBy = useCallback(
    (delta: 1 | -1) => {
      const next = advancePresenterStep(presentable, slideIdx, buildStep, delta);
      if (next.slideIdx !== slideIdx) {
        setSlideDirection(next.slideIdx >= slideIdx ? 'forward' : 'backward');
        setStrokes([]); // clear temporary ink on slide advance
        ignoreRemoteSlideUntilRef.current = Date.now() + 1200;
        if (liveSession) {
          void fetch(`/api/deck-live/${encodeURIComponent(liveSession.sessionId)}/presenter`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(ownerTokenRef.current ? { 'x-deck-owner-token': ownerTokenRef.current } : {}),
            },
            body: JSON.stringify({ op: 'set-slide', activeSlideIndex: next.slideIdx }),
          }).catch(() => undefined);
        }
      }
      setSlideIdx(next.slideIdx);
      setBuildStep(next.buildStep);
    },
    [buildStep, liveSession, presentable, slideIdx]
  );

  const jumpToSlide = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(presentable.length - 1, idx));
      setSlideDirection(clamped >= slideIdx ? 'forward' : 'backward');
      setStrokes([]);
      setSlideIdx(clamped);
      setBuildStep(1);
      setPresenterGridOpen(false);
      ignoreRemoteSlideUntilRef.current = Date.now() + 1200;
      if (liveSession) {
        void fetch(`/api/deck-live/${encodeURIComponent(liveSession.sessionId)}/presenter`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(ownerTokenRef.current ? { 'x-deck-owner-token': ownerTokenRef.current } : {}),
          },
          body: JSON.stringify({ op: 'set-slide', activeSlideIndex: clamped }),
        }).catch(() => undefined);
      }
    },
    [liveSession, presentable.length, slideIdx]
  );

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
  }, []);

  const togglePresentAndRecord = useCallback(async () => {
    if (screenRecActive && screenRecorderRef.current) {
      screenRecorderRef.current.stop();
      setScreenRecActive(false);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') return;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      screenChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) screenChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(screenChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'presentation'}-recording.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setScreenRecActive(false);
      };
      screenRecorderRef.current = recorder;
      recorder.start();
      setScreenRecActive(true);
    } catch {
      setScreenRecActive(false);
    }
  }, [screenRecActive, title]);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing) return;

      if (e.key === 'Escape') {
        if (rehearsalOpen) { setRehearsalOpen(false); return; }
        if (presenterGridOpen) { setPresenterGridOpen(false); return; }
        if (blackoutActive) { setBlackoutActive(false); return; }
        if (whiteoutActive) { setWhiteoutActive(false); return; }
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setBlackoutActive(false);
        setWhiteoutActive(false);
        stepBy(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setBlackoutActive(false);
        setWhiteoutActive(false);
        stepBy(-1);
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === 'g') {
        setPresenterGridOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'b') {
        setWhiteoutActive(false);
        setBlackoutActive((v) => !v);
      } else if (e.key.toLowerCase() === 'w') {
        setBlackoutActive(false);
        setWhiteoutActive((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'l' && !e.repeat) {
        laserKeyDownAtRef.current = Date.now();
        laserMovedWhileHeldRef.current = false;
        setLaserHeld(true);
        setDrawEnabled(false);
      } else if (e.key.toLowerCase() === 'd') {
        setDrawEnabled((v) => !v);
        setLaserLatched(false);
        setLaserHeld(false);
      } else if (e.key.toLowerCase() === 'x') {
        setStrokes([]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'l') return;
      const heldDuration = Date.now() - laserKeyDownAtRef.current;
      const moved = laserMovedWhileHeldRef.current;
      setLaserHeld(false);
      if (!moved && heldDuration < 220) {
        setLaserLatched((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [blackoutActive, onClose, presenterGridOpen, rehearsalOpen, stepBy, toggleFullscreen, whiteoutActive]);

  const handleToggleLiveSession = async () => {
    if (liveSession) {
      setLiveDrawerOpen((v) => !v);
      return;
    }
    setStartingLive(true);
    try {
      const resp = await fetch('/api/deck-live/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckSceneId: deckId,
          deckTitle: title,
          activeSlideIndex: slideIdx,
          slides: presentable,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        ownerToken?: string;
        session?: DeckLiveSessionState;
      };
      if (resp.ok && payload.ok && payload.session) {
        if (payload.ownerToken) ownerTokenRef.current = payload.ownerToken;
        setLiveSession(payload.session);
        setLiveDrawerOpen(true);
      }
    } finally {
      setStartingLive(false);
    }
  };

  const handlePresenterOp = async (body: Record<string, unknown>) => {
    if (!liveSession) return;
    const resp = await fetch(`/api/deck-live/${encodeURIComponent(liveSession.sessionId)}/presenter`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(ownerTokenRef.current ? { 'x-deck-owner-token': ownerTokenRef.current } : {}),
      },
      body: JSON.stringify(body),
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      session?: DeckLiveSessionState;
    };
    if (resp.ok && payload.ok && payload.session) {
      setLiveSession(payload.session);
      onSyncLiveSlides?.(payload.session.slides);
    }
  };

  const handleDrawPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drawEnabled || !stageOverlayRef.current) return;
    const rect = stageOverlayRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 1000;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 562.5;
    const nextStroke: InkStroke = { color: penColor, points: [{ x, y }] };
    drawingStrokeRef.current = nextStroke;
    setStrokes((prev) => [...prev, nextStroke]);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handleDrawPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drawEnabled || !drawingStrokeRef.current || !stageOverlayRef.current) return;
    const rect = stageOverlayRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 1000;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 562.5;
    drawingStrokeRef.current.points.push({ x, y });
    const updated = drawingStrokeRef.current;
    setStrokes((prev) => [...prev.slice(0, -1), { ...updated, points: [...updated.points] }]);
  };

  const handleDrawPointerUp = () => {
    drawingStrokeRef.current = null;
  };

  const liveJoinUrl = useMemo(() => {
    if (!liveSession) return '';
    return `${window.location.origin}/deck-live/${liveSession.sessionId}`;
  }, [liveSession]);

  const liveRemoteUrl = useMemo(() => {
    if (!liveSession) return '';
    return `${window.location.origin}/deck-live/${liveSession.sessionId}?tab=remote`;
  }, [liveSession]);

  const qrMatrix = useMemo(
    () => (liveJoinUrl ? generateQrMatrix(liveJoinUrl) : []),
    [liveJoinUrl]
  );

  if (!currentSlide || !mergedCurrentSlide || !effectiveCurrentSlide) return null;

  const transitionClass =
    currentSlide.transition === 'match-move'
      ? ''
      : currentSlide.transition === 'scale'
      ? 'deck-trans-scale'
      : currentSlide.transition === 'push'
      ? slideDirection === 'forward'
        ? 'deck-trans-push-forward'
        : 'deck-trans-push-backward'
      : currentSlide.transition === 'slide'
      ? slideDirection === 'forward'
        ? 'deck-trans-slide-forward'
        : 'deck-trans-slide-backward'
      : 'deck-trans-fade';

  const recentReactions = (liveSession?.reactions || []).slice(-5);

  const handlePresenterPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isLaserActive) return;
    if (laserHeld) laserMovedWhileHeldRef.current = true;

    const box = slideStageBoxRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0 || box.height <= 0) {
      setLaserStagePos(null);
      return;
    }

    const insideStage =
      e.clientX >= box.left &&
      e.clientX <= box.right &&
      e.clientY >= box.top &&
      e.clientY <= box.bottom;

    if (!insideStage) {
      setLaserStagePos(null);
      return;
    }

    const xNorm = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
    const yNorm = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
    setLaserStagePos({ xPct: xNorm * 100, yPct: yNorm * 100 });

    const now = Date.now();
    const cutoff = now - 750;
    const nextTrail = [
      ...laserTrailRef.current.filter((p) => p.ts >= cutoff),
      { x: xNorm * 1000, y: yNorm * 562.5, ts: now },
    ].slice(-36);
    laserTrailRef.current = nextTrail;
    setLaserTrail(nextTrail);

    if (
      liveWsRef.current &&
      liveWsRef.current.readyState === WebSocket.OPEN &&
      now - lastLaserWsSentRef.current >= 40
    ) {
      lastLaserWsSentRef.current = now;
      liveWsRef.current.send(
        JSON.stringify({
          type: 'deck-live:laser',
          points: nextTrail.map((p) => ({
            x: Number((p.x / 10).toFixed(2)),
            y: Number(((p.y / 562.5) * 100).toFixed(2)),
            ts: p.ts,
          })),
        })
      );
    }
  };

  return (
    <div
      data-testid="deck-presenter-modal"
      onPointerMove={handlePresenterPointerMove}
      className="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col overflow-hidden"
    >
      {resolvedAudioTrackSrc && !resolvedAudioTrackSrc.startsWith('calque-synth://') && (
        <audio ref={presenterAudioRef} src={resolvedAudioTrackSrc} loop className="hidden" />
      )}
      {/* Top Presenter HUD */}
      <div className="h-14 shrink-0 px-4 sm:px-6 border-b border-zinc-800 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-3 min-w-0">
          <span className="tabular-nums text-[11px] uppercase tracking-[0.07em] opacity-65 whitespace-nowrap">
            Live Presenter View
          </span>
          <span aria-hidden="true" className="opacity-35 hidden sm:inline">/</span>
          <span className="text-[13px] font-semibold truncate hidden sm:inline">{title}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-[8px] bg-zinc-900 border border-zinc-800 shrink-0">
            <span
              data-testid="deck-presenter-timer"
              className="text-[12px] tabular-nums px-1.5 py-0.5 whitespace-nowrap"
            >
              {formatTimer(elapsedSec)}
            </span>
            <button
              type="button"
              data-testid="deck-presenter-timer-toggle"
              onClick={() => setTimerRunning((v) => !v)}
              className="h-6 px-2 rounded-[6px] border border-zinc-800 hover:border-white text-[11px] tabular-nums cursor-pointer"
            >
              {timerRunning ? 'Pause' : 'Resume'}
            </button>
            <button
              type="button"
              data-testid="deck-presenter-timer-reset"
              onClick={() => {
                setElapsedSec(0);
                setTimerRunning(true);
              }}
              className="h-6 px-2 rounded-[6px] border border-zinc-800 hover:border-white text-[11px] tabular-nums cursor-pointer"
            >
              Reset
            </button>
          </div>

          <button
            type="button"
            data-testid="deck-presenter-live-btn"
            disabled={startingLive}
            onClick={() => void handleToggleLiveSession()}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap cursor-pointer ${
              liveSession
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'border-zinc-800 hover:border-white'
            }`}
          >
            {startingLive
              ? 'Starting…'
              : liveSession
              ? `Live Q&A (${liveSession.qaQuestions.length})`
              : 'Go Live · QR'}
          </button>

          <button
            type="button"
            data-testid="deck-presenter-laser-btn"
            onClick={() => {
              setLaserLatched((v) => !v);
              setLaserHeld(false);
              setDrawEnabled(false);
            }}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap cursor-pointer ${
              isLaserActive
                ? 'bg-red-600 border-red-600 text-white'
                : 'border-zinc-800 hover:border-white'
            }`}
          >
            Laser (L)
          </button>

          <button
            type="button"
            data-testid="deck-presenter-draw-btn"
            onClick={() => {
              setDrawEnabled((v) => !v);
              setLaserLatched(false);
              setLaserHeld(false);
            }}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap cursor-pointer ${
              drawEnabled
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'border-zinc-800 hover:border-white'
            }`}
          >
            Pen (D)
          </button>

          {drawEnabled && (
            <div className="hidden md:flex items-center gap-1 px-1.5 py-1 rounded-[8px] bg-zinc-900 border border-zinc-800">
              {['#dc2626', '#2563eb', '#16a34a', '#ffffff'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Pen color ${hex}`}
                  onClick={() => setPenColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`w-4 h-4 rounded-full cursor-pointer ${
                    penColor === hex ? 'ring-2 ring-white' : 'opacity-70'
                  }`}
                />
              ))}
              {strokes.length > 0 && (
                <button
                  type="button"
                  data-testid="deck-presenter-clear-ink"
                  onClick={() => setStrokes([])}
                  className="ml-1 text-[11px] tabular-nums underline cursor-pointer"
                >
                  Clear (X)
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            data-testid="deck-presenter-webcam-btn"
            aria-pressed={webcamActive}
            onClick={() => void toggleWebcamPip()}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              webcamActive
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'border-zinc-800 hover:border-white'
            }`}
          >
            {webcamActive ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Cam PiP</span>
          </button>

          {audioTrack && (
            <button
              type="button"
              data-testid="deck-presenter-audio-toggle"
              aria-pressed={musicEnabled && !audioTrack.muted}
              title={`Background Music: ${audioTrack.title}`}
              onClick={() => setMusicEnabled((v) => !v)}
              className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                musicEnabled && !audioTrack.muted
                  ? 'border-indigo-500/70 bg-indigo-500/15 text-indigo-200'
                  : 'border-zinc-800 text-zinc-400 hover:border-white'
              }`}
            >
              {musicEnabled && !audioTrack.muted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline truncate max-w-[110px]">{audioTrack.title}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="deck-presenter-notes-toggle"
            onClick={() => setShowNotes((v) => !v)}
            className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap cursor-pointer ${
              showNotes
                ? 'bg-white text-black border-white'
                : 'border-zinc-800 hover:border-white'
            }`}
          >
            Notes (N)
          </button>

          <button
            type="button"
            data-testid="deck-presenter-close-btn"
            onClick={onClose}
            aria-label="Exit Presenter View"
            className="h-8 px-3 rounded-[8px] border border-zinc-800 hover:bg-zinc-800 text-[12px] font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <IconClose size={13} />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Presenter Stage + Drawers */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        <div className="flex-1 min-w-0 min-h-[260px] flex flex-col p-3 sm:p-5 overflow-y-auto overflow-x-hidden">
          {webcamError && (
            <div
              role="status"
              data-testid="deck-presenter-webcam-status"
              className="w-full max-w-5xl mx-auto mb-2 px-3 py-1.5 rounded-[8px] bg-amber-950/70 border border-amber-700/60 text-amber-200 text-[12px] flex items-center justify-between gap-2"
            >
              <span>{webcamError}</span>
              <button
                type="button"
                onClick={() => setWebcamError(null)}
                className="text-[11px] underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          <div
            ref={slideStageBoxRef}
            key={currentSlide.transition === 'match-move' ? 'match_move_stage' : `${currentSlide.id}_${slideIdx}`}
            className={`w-full max-w-5xl mx-auto my-auto relative overflow-hidden rounded-[10px] ${transitionClass}`}
          >
            {(effectiveCurrentSlide.elements?.length || 0) > 0 ? (
              <DeckCanvasStage
                slide={effectiveCurrentSlide}
                previousSlide={effectivePrevSlide}
                matchMoveActive={matchMoveActive}
                matchMoveProgress={matchMoveProgress}
                masterSlides={masterSlides}
                slideNumber={slideIdx + 1}
                totalSlides={presentable.length}
                allScenes={allScenes}
                brandKit={brandKit}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
                scale={presenterScale}
                selectedIds={[]}
                editingTextId={null}
                interactiveMode
                presenterBuildStep={buildStep}
                onSelectIds={() => undefined}
                onStartEditText={() => undefined}
                onUpdateElement={() => undefined}
                onUpdateSlide={() => undefined}
                onConvertLegacyToCanvas={() => undefined}
                onNavigateSlide={(num) => {
                  const idx = Math.max(0, Math.min(presentable.length - 1, num - 1));
                  setSlideIdx(idx);
                }}
                onOpenPortalScene={(sceneId) => {
                  onClose();
                  onOpenPortalScene(sceneId);
                }}
                onVotePoll={(optId) => {
                  onVotePoll(currentSlide.id, optId);
                  if (liveSession) {
                    void fetch(`/api/deck-live/${encodeURIComponent(liveSession.sessionId)}/interact`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        kind: 'vote',
                        slideId: currentSlide.id,
                        optionId: optId,
                        voterId: viewerIdRef.current,
                      }),
                    }).catch(() => undefined);
                  }
                }}
                onSubmitWord={onSubmitWord ? (w) => onSubmitWord(currentSlide.id, w) : undefined}
              />
            ) : (
              <DeckSlideStage
                slide={effectiveCurrentSlide}
                slideNumber={slideIdx + 1}
                totalSlides={presentable.length}
                allScenes={allScenes}
                brandKit={brandKit}
                presenterBuildStep={buildStep}
                isPresenting={true}
                pinnedQa={pinnedQa}
                onVotePoll={(optId) => {
                  onVotePoll(currentSlide.id, optId);
                  if (liveSession) {
                    void fetch(`/api/deck-live/${encodeURIComponent(liveSession.sessionId)}/interact`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        kind: 'vote',
                        slideId: currentSlide.id,
                        optionId: optId,
                        voterId: viewerIdRef.current,
                      }),
                    }).catch(() => undefined);
                  }
                }}
                onSubmitWord={
                  onSubmitWord ? (w) => onSubmitWord(currentSlide.id, w) : undefined
                }
                onOpenPortalScene={(sceneId) => {
                  onClose();
                  onOpenPortalScene(sceneId);
                }}
              />
            )}

            {/* Fading SVG Laser Trail Overlay */}
            {(isLaserActive || laserTrail.length > 0) && (
              <svg
                data-testid="deck-presenter-laser-layer"
                viewBox="0 0 1000 562.5"
                className="absolute inset-0 w-full h-full pointer-events-none z-20"
              >
                {laserTrail.map((pt, i) => {
                  if (i === 0) return null;
                  const prev = laserTrail[i - 1];
                  const ratio = (i + 1) / laserTrail.length;
                  return (
                    <line
                      key={`${pt.ts}_${i}`}
                      x1={prev.x}
                      y1={prev.y}
                      x2={pt.x}
                      y2={pt.y}
                      stroke="#ef4444"
                      strokeWidth={3 + ratio * 5}
                      strokeLinecap="round"
                      strokeOpacity={Math.max(0.12, ratio * 0.85)}
                    />
                  );
                })}
                {laserTrail.length > 0 && (
                  <>
                    <circle
                      cx={laserTrail[laserTrail.length - 1].x}
                      cy={laserTrail[laserTrail.length - 1].y}
                      r="12"
                      fill="#ef4444"
                      fillOpacity="0.28"
                    />
                    <circle
                      cx={laserTrail[laserTrail.length - 1].x}
                      cy={laserTrail[laserTrail.length - 1].y}
                      r="5.5"
                      fill="#dc2626"
                    />
                  </>
                )}
              </svg>
            )}

            {/* Live Laser Pointer Dot clipped strictly inside 16:9 slide stage */}
            {isLaserActive && laserStagePos && (
              <div
                aria-hidden="true"
                data-testid="deck-presenter-laser-dot"
                style={{
                  left: `${laserStagePos.xPct}%`,
                  top: `${laserStagePos.yPct}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-red-600 shadow-[0_0_14px_3px_rgba(220,38,38,0.85)] pointer-events-none z-20"
              />
            )}

            {/* Temporary Drawing Pen Ink Overlay */}
            {(drawEnabled || strokes.length > 0) && (
              <svg
                ref={stageOverlayRef}
                data-testid="deck-presenter-ink-layer"
                viewBox="0 0 1000 562.5"
                onPointerDown={handleDrawPointerDown}
                onPointerMove={handleDrawPointerMove}
                onPointerUp={handleDrawPointerUp}
                className={`absolute inset-0 w-full h-full rounded-[10px] ${
                  drawEnabled ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                {strokes.map((st, idx) => {
                  if (st.points.length === 0) return null;
                  const d = st.points
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                    .join(' ');
                  return (
                    <path
                      key={idx}
                      d={d}
                      fill="none"
                      stroke={st.color}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}
              </svg>
            )}
          </div>
        </div>

        {/* Webcam PiP Floating Bubble */}
        {webcamActive && (
          <div
            data-testid="deck-presenter-webcam-bubble"
            className="fixed bottom-20 right-6 z-[58] w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-2 border-white/80 shadow-xl bg-zinc-900"
          >
            <video
              ref={webcamVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
        )}

        {/* Live Audience Floating Reactions Overlay */}
        {recentReactions.length > 0 && (
          <div className="fixed bottom-20 left-6 z-[55] flex items-center gap-2 pointer-events-none">
            {recentReactions.map((rx) => (
              <span
                key={rx.id}
                className="px-2.5 py-1 rounded-full bg-zinc-900/90 border border-zinc-800 text-[14px] shadow-md"
              >
                {rx.emoji}
              </span>
            ))}
          </div>
        )}

        {/* Live QR + Poll Launcher + Q&A Moderation Drawer */}
        {liveSession && liveDrawerOpen && (
          <aside
            data-testid="deck-presenter-live-drawer"
            className="w-full h-44 shrink-0 border-t border-zinc-800 bg-zinc-900 flex flex-col overflow-hidden lg:w-[270px] xl:w-[300px] lg:h-auto lg:border-t-0 lg:border-l"
          >
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-75">
                Live Audience · {liveSession.participantCount} Joined
              </span>
              <button
                type="button"
                onClick={() => setLiveDrawerOpen(false)}
                className="text-[11px] opacity-65 hover:opacity-100 cursor-pointer"
              >
                Hide
              </button>
            </div>

            <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12px]">
              {/* QR Code Card + Audience Window Link */}
              <div className="rounded-[8px] border border-zinc-800 bg-zinc-900 p-3 flex items-center gap-3">
                <div className="bg-white p-1.5 rounded-[6px] shrink-0" data-testid="deck-live-qr-svg">
                  <svg
                    width="76"
                    height="76"
                    viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                    shapeRendering="crispEdges"
                    role="img"
                    aria-label="QR Code to join live session"
                  >
                    <rect
                      width={qrMatrix.length + 4}
                      height={qrMatrix.length + 4}
                      fill="#ffffff"
                    />
                    <g fill="#000000">
                      {qrMatrix.map((row, r) =>
                        row.map((cell, c) =>
                          cell ? <rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" /> : null
                        )
                      )}
                    </g>
                  </svg>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="tabular-nums text-[11px] uppercase opacity-60">
                    Scan or Open Join Link
                  </div>
                  <a
                    href={`/deck-live/${encodeURIComponent(liveSession.sessionId)}`}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="deck-live-join-link"
                    className="block tabular-nums text-[11px] underline break-all text-blue-300"
                  >
                    Audience Window (/deck-live/{liveSession.sessionId}) ↗
                  </a>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <a
                      href={liveRemoteUrl}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="deck-live-mobile-remote-link"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10.5px] text-zinc-100"
                    >
                      <Smartphone className="w-3 h-3" />
                      <span>Mobile Remote ↗</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(liveRemoteUrl).catch(() => undefined);
                        setRemoteCopied(true);
                        window.setTimeout(() => setRemoteCopied(false), 1800);
                      }}
                      className="px-2 py-0.5 rounded border border-zinc-700 hover:border-zinc-500 text-[10.5px] text-zinc-200 cursor-pointer"
                    >
                      {remoteCopied ? 'Copied!' : 'Copy Remote URL'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Presenter Console: Launch / Update Live Poll on Current Slide */}
              <div className="rounded-[8px] border border-zinc-800 bg-zinc-900 p-3 space-y-2">
                <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-65">
                  Launch Live Poll on Slide {slideIdx + 1}
                </div>
                <input
                  type="text"
                  data-testid="deck-live-poll-question-input"
                  value={pollQuestionDraft}
                  onChange={(e) => setPollQuestionDraft(e.target.value)}
                  placeholder="Poll question…"
                  className="w-full h-7 px-2 rounded-[6px] border border-zinc-700 bg-zinc-900 text-[11.5px]"
                />
                <input
                  type="text"
                  data-testid="deck-live-poll-options-input"
                  value={pollOptionsDraft}
                  onChange={(e) => setPollOptionsDraft(e.target.value)}
                  placeholder="Comma-separated options…"
                  className="w-full h-7 px-2 rounded-[6px] border border-zinc-700 bg-zinc-900 text-[11.5px]"
                />
                <button
                  type="button"
                  data-testid="deck-live-launch-poll-btn"
                  onClick={() => {
                    const opts = pollOptionsDraft
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    void handlePresenterOp({
                      op: 'launch-poll',
                      slideId: currentSlide.id,
                      question: pollQuestionDraft.trim() || 'Live Pulse Poll',
                      options: opts.length >= 2 ? opts : ['Option A', 'Option B'],
                    });
                  }}
                  className="w-full h-7 rounded-[6px] bg-white text-black text-[11.5px] font-semibold cursor-pointer"
                >
                  Push Poll to Audience
                </button>
              </div>

              {/* Quiz Reveal or Word Cloud Moderation if applicable */}
              {mergedCurrentSlide.poll?.kind === 'quiz' && (
                <button
                  type="button"
                  onClick={() =>
                    void handlePresenterOp({ op: 'reveal-quiz', slideId: currentSlide.id })
                  }
                  className="w-full h-8 rounded-[8px] bg-white text-black font-semibold cursor-pointer"
                >
                  {mergedCurrentSlide.poll.revealed ? 'Hide Quiz Answer' : 'Reveal Quiz Answer'}
                </button>
              )}

              {/* Upvoted Audience Q&A Queue */}
              <div className="space-y-2">
                <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-60">
                  Audience Q&amp;A Queue ({liveSession.qaQuestions.length})
                </div>
                {liveSession.qaQuestions
                  .slice()
                  .sort(
                    (a, b) =>
                      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
                      b.upvotes - a.upvotes
                  )
                  .map((q) => (
                    <div
                      key={q.id}
                      className={`rounded-[8px] border p-2.5 space-y-2 ${
                        q.pinned
                          ? 'border-amber-600 bg-amber-950/60'
                          : 'border-zinc-800 bg-zinc-900'
                      } ${q.answered ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-center justify-between tabular-nums text-[11px] opacity-65">
                        <span>{q.author}</span>
                        <span>▲ {q.upvotes}</span>
                      </div>
                      <p className="text-[12.5px] leading-snug">{q.text}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handlePresenterOp({ op: 'pin-qa', questionId: q.id })
                          }
                          className="h-6 px-2 rounded border border-zinc-700 text-[11px] cursor-pointer"
                        >
                          {q.pinned ? 'Unpin' : 'Pin on Stage'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handlePresenterOp({ op: 'answer-qa', questionId: q.id })
                          }
                          className="h-6 px-2 rounded border border-zinc-700 text-[11px] cursor-pointer"
                        >
                          {q.answered ? 'Reopen' : 'Mark Answered'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove question from ${q.author}`}
                          onClick={() =>
                            void handlePresenterOp({ op: 'delete-qa', questionId: q.id })
                          }
                          className="h-6 px-2 rounded border border-zinc-700 hover:border-red-500 hover:text-red-300 text-[11px] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Post-session CSV & MD Export */}
              <div className="pt-2 border-t border-zinc-800 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const csv = exportEngagementToCsv(
                      title,
                      liveSession.slides,
                      liveSession.qaQuestions
                    );
                    downloadTextFile('engagement-report.csv', csv, 'text/csv;charset=utf-8');
                  }}
                  className="h-8 px-2 rounded-[8px] border border-zinc-800 hover:border-white flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                >
                  <IconDownload size={11} />
                  <span>Q&amp;A CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const md = exportEngagementToMarkdown(
                      title,
                      liveSession.slides,
                      liveSession.qaQuestions
                    );
                    downloadTextFile('engagement-summary.md', md, 'text/markdown;charset=utf-8');
                  }}
                  className="h-8 px-2 rounded-[8px] border border-zinc-800 hover:border-white flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                >
                  <IconDownload size={11} />
                  <span>Summary MD</span>
                </button>
              </div>
            </div>
          </aside>
        )}

        {showNotes && (
          <aside
            data-testid="deck-presenter-notes-drawer"
            className="flex w-full h-36 shrink-0 border-t border-zinc-800 bg-zinc-900 flex-col p-3.5 gap-2 lg:w-[240px] xl:w-[270px] lg:h-auto lg:border-t-0 lg:border-l lg:p-5 lg:gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-60">
                Notes · {slideIdx + 1}/{presentable.length}
              </div>
              <button
                type="button"
                data-testid="deck-presenter-teleprompter-toggle"
                aria-pressed={teleprompterActive}
                onClick={() => setTeleprompterActive((v) => !v)}
                className={`h-6 px-2 rounded-[5px] border text-[10.5px] font-medium cursor-pointer transition-colors ${
                  teleprompterActive
                    ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                    : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                {teleprompterActive ? 'Teleprompter On' : 'Teleprompter'}
              </button>
            </div>
            {teleprompterActive && (
              <div className="flex items-center gap-2 text-[11px] text-zinc-300 tabular-nums">
                <span className="shrink-0">Pace</span>
                <input
                  type="range"
                  aria-label="Teleprompter speed in words per minute"
                  min={60}
                  max={240}
                  step={10}
                  value={teleprompterWpm}
                  onChange={(e) => setTeleprompterWpm(Number(e.target.value) || 130)}
                  className="flex-1 accent-indigo-400"
                />
                <span className="w-14 text-right shrink-0">{teleprompterWpm} wpm</span>
              </div>
            )}
            <div
              ref={notesContainerRef}
              className="flex-1 overflow-y-auto velum-thin-scroll text-[14px] leading-relaxed opacity-90 whitespace-pre-wrap"
            >
              {currentSlide.speakerNotes.trim() || 'No speaker notes for this slide.'}
            </div>
            {presentable[slideIdx + 1] && (
              <div className="pt-2.5 border-t border-zinc-800 hidden lg:block">
                <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-55">
                  Up Next
                </div>
                <div className="text-[13px] font-semibold mt-1">
                  {presentable[slideIdx + 1].title}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Blackout & Whiteout Screen Curtains (B / W keys) */}
      {(blackoutActive || whiteoutActive) && (
        <div
          role="dialog"
          aria-label={whiteoutActive ? 'White screen active' : 'Screen blacked out'}
          onClick={() => { setBlackoutActive(false); setWhiteoutActive(false); }}
          className={`fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 cursor-pointer ${
            whiteoutActive ? 'bg-white text-zinc-600' : 'bg-black text-zinc-400'
          }`}
        >
          <EyeOff className="w-6 h-6 opacity-60" />
          <p className="text-[13px] font-medium">
            {whiteoutActive ? 'White screen pause for audience focus' : 'Screen hidden for audience focus'}
          </p>
          <span className="text-[11.5px] opacity-60">Click anywhere or press {whiteoutActive ? 'W' : 'B'} / Esc to resume</span>
        </div>
      )}

      {/* Rehearsal Timing Report Overlay */}
      {rehearsalOpen && (() => {
        const pacing = buildRehearsalPacingReport(
          presentable.map((sl, idx) => ({
            slideId: sl.id,
            title: sl.title || `Slide ${idx + 1}`,
            actualSec: slideTimings[sl.id] || 0,
            targetSec: Math.max(1, Math.round(sl.sceneDurationSec || 5)),
            noteWords: (sl.speakerNotes || '').trim().split(/\s+/).filter(Boolean).length,
          }))
        );
        const flagMap = new Map(pacing.flaggedSlides.map((f) => [f.slideId, f.status]));
        return (
        <div
          role="dialog"
          aria-label="Rehearsal timing report"
          className="fixed inset-x-0 top-14 bottom-16 z-[66] bg-zinc-950/95 backdrop-blur-md p-6 overflow-y-auto velum-thin-scroll"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-zinc-100">Rehearsal timing report</h2>
                <p className="text-[12px] text-zinc-400 tabular-nums">
                  Total elapsed: {formatTimer(elapsedSec)} across {presentable.length} slides · Target {pacing.totalTargetSec}s ({pacing.overUnderSec >= 0 ? `+${pacing.overUnderSec}s` : `${pacing.overUnderSec}s`}) · {pacing.avgWpm} WPM
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRehearsalOpen(false)}
                className="h-7 px-3 rounded-[7px] border border-zinc-700 text-[12px] text-zinc-200 hover:border-white cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="rounded-[10px] border border-zinc-800 overflow-hidden bg-zinc-900/70">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-[0.06em] text-zinc-400">
                    <th className="px-3 py-2 font-medium">Slide</th>
                    <th className="px-3 py-2 font-medium text-right">Target</th>
                    <th className="px-3 py-2 font-medium text-right">Actual</th>
                    <th className="px-3 py-2 font-medium text-right">Delta</th>
                    <th className="px-3 py-2 font-medium text-right">Pace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80 text-zinc-200">
                  {presentable.map((sl, idx) => {
                    const target = Math.max(1, Math.round(sl.sceneDurationSec || 5));
                    const actual = slideTimings[sl.id] || 0;
                    const delta = actual - target;
                    const flag = flagMap.get(sl.id);
                    return (
                      <tr key={sl.id}>
                        <td className="px-3 py-2 truncate max-w-[260px]">{idx + 1}. {sl.title || 'Untitled'}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-400">{target}s</td>
                        <td className="px-3 py-2 text-right tabular-nums">{actual}s</td>
                        <td className={`px-3 py-2 text-right tabular-nums ${actual === 0 ? 'text-zinc-500' : delta > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {actual === 0 ? '—' : `${delta > 0 ? '+' : ''}${delta}s`}
                        </td>
                        <td className="px-3 py-2 text-right text-[11px]">
                          {flag === 'over' ? (
                            <span className="text-amber-400 font-medium">Over</span>
                          ) : flag === 'under' ? (
                            <span className="text-sky-400 font-medium">Fast</span>
                          ) : (
                            <span className="text-zinc-500">On pace</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Canva-style Presenter Grid Jump Overlay (G key / quick button) */}
      {presenterGridOpen && (
        <div
          role="dialog"
          aria-label="Jump to slide"
          className="fixed inset-x-0 top-14 bottom-16 z-[65] bg-zinc-950/95 backdrop-blur-md p-6 overflow-y-auto velum-thin-scroll"
        >
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[14px] font-semibold text-zinc-100">
                Jump to slide ({presentable.length})
              </h2>
              <button
                type="button"
                onClick={() => setPresenterGridOpen(false)}
                className="h-7 px-3 rounded-[7px] border border-zinc-700 text-[12px] text-zinc-200 hover:border-white cursor-pointer"
              >
                Close (G)
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {presentable.map((sl, idx) => {
                const isCurr = idx === slideIdx;
                return (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => jumpToSlide(idx)}
                    className={`rounded-[10px] border p-1.5 text-left transition-all cursor-pointer ${
                      isCurr
                        ? 'border-white ring-2 ring-white/30 bg-zinc-900'
                        : 'border-zinc-800 hover:border-zinc-500 bg-zinc-900/70'
                    }`}
                  >
                    <div className="rounded-[6px] overflow-hidden">
                      <DeckScaledSlideThumb
                        slide={sl}
                        allScenes={allScenes}
                        canvasWidth={canvasWidth}
                        canvasHeight={canvasHeight}
                      />
                    </div>
                    <div className="mt-1.5 px-1 flex items-center justify-between gap-1 text-[11.5px]">
                      <span className="text-zinc-100 font-medium truncate">
                        {idx + 1}. {sl.title || 'Untitled'}
                      </span>
                      <span className="tabular-nums text-[10.5px] text-zinc-400 shrink-0">
                        {(sl.sceneDurationSec || 5).toFixed(0)}s
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Canva-grade Live Presenter Bottom Command Bar */}
      <div
        data-testid="deck-presenter-bottom-bar"
        className="h-16 shrink-0 px-3 sm:px-5 border-t border-zinc-800 bg-zinc-950/95 backdrop-blur-md flex items-center justify-between gap-3"
      >
        {/* Left: Slide badge, build step & live tool indicators */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="px-2.5 py-1 rounded-[7px] bg-zinc-900 border border-zinc-800 text-[12px] font-medium text-zinc-100 tabular-nums whitespace-nowrap">
            {slideIdx + 1} / {presentable.length}
          </span>
          {maxBuild > 1 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-zinc-900/80 border border-zinc-800 text-[11px] text-zinc-300 tabular-nums whitespace-nowrap">
              <Sparkles className="w-3 h-3 text-indigo-400" />
              Step {buildStep}/{maxBuild}
            </span>
          )}
          {isLaserActive && (
            <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40 text-[11px] font-medium">
              Laser
            </span>
          )}
          {drawEnabled && (
            <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/40 text-[11px] font-medium">
              Pen · X clears
            </span>
          )}
        </div>

        {/* Center: Clickable slide progress scrubber + quick presenter tools */}
        <div className="hidden md:flex items-center gap-3 min-w-0 flex-1 justify-center">
          <div
            role="tablist"
            aria-label="Jump to slide"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-zinc-900/90 border border-zinc-800 max-w-[340px] overflow-x-auto scrollbar-none"
          >
            {presentable.map((sl, idx) => {
              const isCurr = idx === slideIdx;
              const isPast = idx < slideIdx;
              return (
                <button
                  key={sl.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurr}
                  aria-label={`Go to slide ${idx + 1}: ${sl.title || 'Untitled'}`}
                  title={`${idx + 1}. ${sl.title || 'Untitled'}`}
                  onClick={() => jumpToSlide(idx)}
                  className={`h-2 rounded-full transition-all duration-150 cursor-pointer shrink-0 ${
                    isCurr
                      ? 'w-7 bg-white'
                      : isPast
                        ? 'w-2.5 bg-zinc-400 hover:bg-zinc-200'
                        : 'w-2.5 bg-zinc-700 hover:bg-zinc-400'
                  }`}
                />
              );
            })}
          </div>
          <div className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="deck-presenter-grid-btn"
              aria-pressed={presenterGridOpen}
              title="All slides grid (G)"
              aria-label="Toggle slide grid"
              onClick={() => setPresenterGridOpen((v) => !v)}
              className={`h-8 px-2.5 rounded-[7px] border inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer transition-colors ${
                presenterGridOpen
                  ? 'border-white bg-white text-black'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Grid</span>
            </button>
            <button
              type="button"
              data-testid="deck-presenter-blackout-btn"
              aria-pressed={blackoutActive}
              title="Blackout screen (B)"
              aria-label="Blackout screen"
              onClick={() => { setWhiteoutActive(false); setBlackoutActive((v) => !v); }}
              className={`h-8 px-2.5 rounded-[7px] border inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer transition-colors ${
                blackoutActive
                  ? 'border-white bg-white text-black'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Blank</span>
            </button>
            <button
              type="button"
              data-testid="deck-presenter-whiteout-btn"
              aria-pressed={whiteoutActive}
              title="White screen (W)"
              aria-label="White screen"
              onClick={() => { setBlackoutActive(false); setWhiteoutActive((v) => !v); }}
              className={`h-8 px-2 rounded-[7px] border text-[11px] font-semibold cursor-pointer transition-colors ${
                whiteoutActive
                  ? 'border-white bg-white text-black'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400'
              }`}
            >
              W
            </button>
            <button
              type="button"
              data-testid="deck-presenter-autoplay-btn"
              aria-pressed={autoplayActive}
              title="Autoplay & loop slides"
              aria-label={autoplayActive ? 'Pause autoplay' : 'Start autoplay'}
              onClick={() => setAutoplayActive((v) => !v)}
              className={`h-8 w-8 rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors ${
                autoplayActive
                  ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400'
              }`}
            >
              {autoplayActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              data-testid="deck-presenter-rehearsal-btn"
              aria-pressed={rehearsalOpen}
              title="Rehearsal timing report"
              aria-label="Rehearsal timing report"
              onClick={() => setRehearsalOpen((v) => !v)}
              className="h-8 w-8 rounded-[7px] border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <Clock className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="deck-presenter-record-btn"
              aria-pressed={screenRecActive}
              title={screenRecActive ? 'Stop & download recording (.webm)' : 'Present & Record screen (.webm)'}
              aria-label={screenRecActive ? 'Stop recording' : 'Present and record'}
              onClick={() => void togglePresentAndRecord()}
              className={`h-8 px-2 rounded-[7px] border inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                screenRecActive
                  ? 'border-red-500 bg-red-600 text-white'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400'
              }`}
            >
              {screenRecActive ? <Square className="w-3 h-3 fill-current" /> : <Disc className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{screenRecActive ? 'Stop' : 'Rec'}</span>
            </button>
            <button
              type="button"
              data-testid="deck-presenter-popup-btn"
              title="Open separate audience display window"
              aria-label="Open audience window"
              onClick={openAudienceWindow}
              className="h-8 w-8 rounded-[7px] border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              onClick={toggleFullscreen}
              className="h-8 w-8 rounded-[7px] border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Right: Prev / Next + mobile Grid */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Toggle slide grid"
            onClick={() => setPresenterGridOpen((v) => !v)}
            className="md:hidden h-8 w-8 rounded-[8px] border border-zinc-700 bg-zinc-900 text-zinc-200 inline-flex items-center justify-center cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid="deck-presenter-prev"
            onClick={() => stepBy(-1)}
            disabled={slideIdx === 0 && buildStep === 1}
            className="h-8 px-3.5 rounded-[8px] border border-zinc-600 bg-zinc-900 text-zinc-100 hover:border-white hover:bg-zinc-800 disabled:border-zinc-800 disabled:bg-zinc-900/50 disabled:text-zinc-500 disabled:cursor-not-allowed text-[12px] font-medium cursor-pointer transition-colors"
          >
            ← Prev
          </button>
          <button
            type="button"
            data-testid="deck-presenter-next"
            onClick={() => stepBy(1)}
            disabled={slideIdx === presentable.length - 1 && buildStep === maxBuild}
            className="h-8 px-4 rounded-[8px] bg-white text-black hover:opacity-90 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-[12px] font-semibold cursor-pointer transition-colors"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
