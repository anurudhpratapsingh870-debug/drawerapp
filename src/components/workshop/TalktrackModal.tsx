import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Circle,
  Film,
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { TalktrackChapter, TalktrackRecording } from '../../types/excalidraw';
import {
  formatTalktrackTime,
  resolveTalktrackChapterAtTime,
} from '../../utils/workshopPhase3Engine';

interface TalktrackModalProps {
  isOpen: boolean;
  onClose: () => void;
  talktracks: TalktrackRecording[];
  currentUserName: string;
  currentViewport: {
    scrollX: number;
    scrollY: number;
    zoom: number;
    pageId?: string;
  };
  onSaveTalktrack: (recording: TalktrackRecording) => void;
  onDeleteTalktrack: (talktrackId: string) => void;
  onNavigateChapter: (chapter: TalktrackChapter) => void;
}

export const TalktrackModal: React.FC<TalktrackModalProps> = ({
  isOpen,
  onClose,
  talktracks,
  currentUserName,
  currentViewport,
  onSaveTalktrack,
  onDeleteTalktrack,
  onNavigateChapter,
}) => {
  const [titleDraft, setTitleDraft] = useState('Workshop Walkthrough');
  const [chapterLabelDraft, setChapterLabelDraft] = useState('');
  const [includeMicAudio, setIncludeMicAudio] = useState(true);
  const [recordingActive, setRecordingActive] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [capturedChapters, setCapturedChapters] = useState<TalktrackChapter[]>([]);
  const [recordingStatus, setRecordingStatus] = useState<string>('Ready to record camera + voice walkthrough');

  const [activeTrackId, setActiveTrackId] = useState<string | null>(
    () => talktracks[0]?.id || null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const lastJumpedChapterRef = useRef<string | null>(null);
  const latestChaptersRef = useRef<TalktrackChapter[]>([]);
  latestChaptersRef.current = capturedChapters;
  const latestSecondsRef = useRef<number>(0);
  latestSecondsRef.current = recordingSeconds;

  const activeTrack = useMemo(
    () => talktracks.find((t) => t.id === activeTrackId) || talktracks[0] || null,
    [talktracks, activeTrackId]
  );

  useEffect(() => {
    if (!isOpen) {
      setIsPlaying(false);
      audioPlayerRef.current?.pause();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!recordingActive) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recordingActive]);

  // Drive playhead via interval only for silent camera-only tracks;
  // tracks with real audio stay locked to <audio> onTimeUpdate/onEnded to avoid drift.
  useEffect(() => {
    if (!isPlaying || !activeTrack || activeTrack.audioDataUrl) return;
    const maxSec = Math.max(1, activeTrack.durationSec || 5);
    const id = window.setInterval(() => {
      setPlayheadSec((prev) => {
        const next = prev + 0.25 * playbackRate;
        if (next >= maxSec) {
          setIsPlaying(false);
          return maxSec;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [isPlaying, activeTrack, playbackRate]);

  useEffect(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeTrack?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        e.key === ' ' &&
        tag !== 'INPUT' &&
        tag !== 'TEXTAREA' &&
        tag !== 'BUTTON' &&
        tag !== 'SELECT' &&
        activeTrack
      ) {
        e.preventDefault();
        if (isPlaying) {
          setIsPlaying(false);
          audioPlayerRef.current?.pause();
        } else {
          const maxSec = Math.max(1, activeTrack.durationSec || 5);
          const startSec = playheadSec >= maxSec ? 0 : playheadSec;
          if (startSec === 0) setPlayheadSec(0);
          lastJumpedChapterRef.current = null;
          if (activeTrack.audioDataUrl && audioPlayerRef.current) {
            audioPlayerRef.current.currentTime = startSec;
            audioPlayerRef.current.playbackRate = playbackRate;
            void audioPlayerRef.current.play().catch((err) => {
        console.warn('[TalktrackModal] Audio playback blocked:', err);
      });
          }
          setIsPlaying(true);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose, activeTrack, isPlaying, playheadSec, playbackRate]);

  useEffect(() => {
    if (!isPlaying || !activeTrack) return;
    const matched = resolveTalktrackChapterAtTime(activeTrack.chapters, playheadSec);
    if (matched && matched.id !== lastJumpedChapterRef.current) {
      lastJumpedChapterRef.current = matched.id;
      onNavigateChapter(matched);
    }
  }, [isPlaying, activeTrack, playheadSec, onNavigateChapter]);

  useEffect(() => {
    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioPlayerRef.current?.pause();
    };
  }, []);

  if (!isOpen) return null;

  const handleCaptureWaypoint = () => {
    const label =
      chapterLabelDraft.trim() || `Chapter ${capturedChapters.length + 1}`;
    const ch: TalktrackChapter = {
      id: `tt_ch_${Date.now()}_${capturedChapters.length}`,
      label,
      timeSec: recordingActive ? recordingSeconds : capturedChapters.length * 4,
      scrollX: currentViewport.scrollX,
      scrollY: currentViewport.scrollY,
      zoom: currentViewport.zoom,
      pageId: currentViewport.pageId,
    };
    setCapturedChapters((prev) => [...prev, ch]);
    setChapterLabelDraft('');
  };

  const handleStartRecording = async () => {
    setIsPlaying(false);
    audioPlayerRef.current?.pause();
    audioChunksRef.current = [];

    const initialChapter: TalktrackChapter = {
      id: `tt_ch_${Date.now()}_0`,
      label: 'Opening Overview',
      timeSec: 0,
      scrollX: currentViewport.scrollX,
      scrollY: currentViewport.scrollY,
      zoom: currentViewport.zoom,
      pageId: currentViewport.pageId,
    };
    setCapturedChapters([initialChapter]);
    setRecordingSeconds(0);

    if (
      includeMicAudio &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };
        recorder.start(250);
        mediaRecorderRef.current = recorder;
        setRecordingStatus('Recording mic audio + viewport chapters');
        setRecordingActive(true);
        return;
      } catch {
        setRecordingStatus('No mic hardware detected — recording silent camera chapters');
      }
    } else {
      setRecordingStatus('Recording timed camera walkthrough chapters');
    }
    setRecordingActive(true);
  };

  const finalizeAndSaveRecording = (audioDataUrl?: string) => {
    const chapters =
      latestChaptersRef.current.length > 0
        ? latestChaptersRef.current
        : [
            {
              id: `tt_ch_${Date.now()}`,
              label: 'Board Snapshot',
              timeSec: 0,
              scrollX: currentViewport.scrollX,
              scrollY: currentViewport.scrollY,
              zoom: currentViewport.zoom,
              pageId: currentViewport.pageId,
            },
          ];

    const durationSec = Math.max(
      latestSecondsRef.current,
      chapters[chapters.length - 1]?.timeSec + 4,
      4
    );
    const saved: TalktrackRecording = {
      id: `tt_${Date.now()}`,
      title: titleDraft.trim() || 'Workshop Walkthrough',
      author: currentUserName || 'Facilitator',
      createdAt: 'Just now',
      durationSec,
      audioDataUrl,
      chapters,
    };
    onSaveTalktrack(saved);
    setActiveTrackId(saved.id);
    setPlayheadSec(0);
    setRecordingActive(false);
    setRecordingStatus(`Saved "${saved.title}" (${chapters.length} chapters)`);
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size > 0) {
          const reader = new FileReader();
          reader.onloadend = () => {
            finalizeAndSaveRecording(
              typeof reader.result === 'string' ? reader.result : undefined
            );
          };
          reader.readAsDataURL(blob);
        } else {
          finalizeAndSaveRecording(undefined);
        }
      };
      recorder.stop();
      return;
    }

    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    finalizeAndSaveRecording(undefined);
  };

  const handleTogglePlayback = () => {
    if (!activeTrack) return;
    if (isPlaying) {
      setIsPlaying(false);
      audioPlayerRef.current?.pause();
      return;
    }
    const maxSec = Math.max(1, activeTrack.durationSec || 5);
    const startSec = playheadSec >= maxSec ? 0 : playheadSec;
    if (startSec === 0) setPlayheadSec(0);
    lastJumpedChapterRef.current = null;
    if (activeTrack.audioDataUrl && audioPlayerRef.current) {
      audioPlayerRef.current.currentTime = startSec;
      audioPlayerRef.current.playbackRate = playbackRate;
      void audioPlayerRef.current.play().catch((err) => {
        console.warn('[TalktrackModal] Audio playback blocked:', err);
      });
    }
    setIsPlaying(true);
  };

  const activePlaybackChapter = activeTrack
    ? resolveTalktrackChapterAtTime(activeTrack.chapters, playheadSec)
    : null;

  return (
    <div
      data-testid="workshop-talktrack-modal"
      className="fixed inset-0 z-[120] oc-command-overlay flex items-center justify-center p-4"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[680px] !rounded-[20px] oc-floating-paper overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.22)] flex flex-col max-h-[86vh]">
        <div className="h-12.5 px-5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[var(--velum-accent)]" />
            <span className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
              Async Talktrack Walkthroughs
            </span>
            <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded-full bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]">
              {talktracks.length}
            </span>
          </div>
          <button
            type="button"
            data-testid="talktrack-close-btn"
            aria-label="Close Talktracks"
            onClick={onClose}
            className="w-7.5 h-7.5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto velum-thin-scroll space-y-4">
          {/* Record Section */}
          <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Record Walkthrough
              </div>
              <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-secondary)]">
                {recordingStatus}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                data-testid="talktrack-title-input"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                disabled={recordingActive}
                placeholder="Walkthrough title..."
                className="sm:col-span-6 h-8.5 px-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
              />
              <button
                type="button"
                onClick={() => setIncludeMicAudio((v) => !v)}
                disabled={recordingActive}
                className={`sm:col-span-3 h-8.5 px-3 rounded-full border text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  includeMicAudio
                    ? 'border-[var(--velum-accent)]/50 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
                }`}
              >
                {includeMicAudio ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                <span>{includeMicAudio ? 'Mic Audio' : 'Camera Only'}</span>
              </button>
              {!recordingActive ? (
                <button
                  type="button"
                  data-testid="talktrack-start-record-btn"
                  onClick={() => void handleStartRecording()}
                  className="sm:col-span-3 h-8.5 px-3.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white dark:text-[#0b0b0c] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Circle className="w-3 h-3 fill-current" />
                  <span>Record</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="talktrack-stop-record-btn"
                  onClick={handleStopRecording}
                  className="sm:col-span-3 h-8.5 px-3.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span className="font-mono-tabular">
                    Stop {formatTalktrackTime(recordingSeconds)}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                data-testid="talktrack-chapter-label-input"
                value={chapterLabelDraft}
                onChange={(e) => setChapterLabelDraft(e.target.value)}
                placeholder="Chapter label (e.g. Prioritized Top Themes)..."
                className="flex-1 h-8.5 px-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)]"
              />
              <button
                type="button"
                data-testid="talktrack-add-chapter-btn"
                onClick={handleCaptureWaypoint}
                className="h-8.5 px-3 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Bookmark className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
                <span>Add Waypoint</span>
              </button>
            </div>

            {capturedChapters.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {capturedChapters.map((ch) => (
                  <span
                    key={ch.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11px] text-[var(--velum-ink-secondary)]"
                  >
                    <span className="font-mono-tabular text-[var(--velum-accent)]">
                      {formatTalktrackTime(ch.timeSec)}
                    </span>
                    <span className="truncate max-w-[140px]">{ch.label}</span>
                    <button
                      type="button"
                      aria-label={`Remove chapter ${ch.label}`}
                      onClick={() =>
                        setCapturedChapters((prev) => prev.filter((item) => item.id !== ch.id))
                      }
                      className="text-[var(--velum-ink-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Saved Walkthroughs & Interactive Player */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Saved Walkthroughs
            </div>

            {talktracks.length === 0 ? (
              <div
                data-testid="talktrack-empty-state"
                className="rounded-[16px] border border-dashed border-[var(--velum-border)] p-5 text-center text-[12px] text-[var(--velum-ink-muted)]"
              >
                Record an async Talktrack to bundle voice narration and viewport chapters right inside this board.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5 space-y-1.5 max-h-56 overflow-y-auto velum-thin-scroll pr-1">
                  {talktracks.map((track) => {
                    const selected = activeTrack?.id === track.id;
                    return (
                      <div
                        key={track.id}
                        data-testid={`talktrack-item-${track.id}`}
                        className={`p-2.5 rounded-[12px] border transition-colors flex items-start justify-between gap-2 ${
                          selected
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/55'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            audioPlayerRef.current?.pause();
                            setActiveTrackId(track.id);
                            setPlayheadSec(0);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="text-[12px] font-semibold text-[var(--velum-ink)] truncate">
                            {track.title}
                          </div>
                          <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 flex items-center gap-2 font-mono-tabular">
                            <span>{formatTalktrackTime(track.durationSec)}</span>
                            <span>·</span>
                            <span>{track.chapters.length} chapters</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${track.title}`}
                          onClick={() => onDeleteTalktrack(track.id)}
                          className="w-6.5 h-6.5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {activeTrack && (
                  <div
                    data-testid="talktrack-player-panel"
                    className="md:col-span-7 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">
                          {activeTrack.title}
                        </div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">
                          By {activeTrack.author} · {activeTrack.createdAt}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex p-0.5 rounded-full bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                          {[1, 1.25, 1.5, 2].map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              data-testid={`talktrack-speed-${rate}`}
                              onClick={() => setPlaybackRate(rate)}
                              className={`h-6 px-2 rounded-full text-[11px] font-mono-tabular font-semibold cursor-pointer ${
                                playbackRate === rate
                                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                              }`}
                            >
                              {rate}×
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          data-testid="talktrack-play-toggle-btn"
                          onClick={handleTogglePlayback}
                          className="h-8 px-3.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white dark:text-[#0b0b0c] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{isPlaying ? 'Pause' : 'Play'}</span>
                        </button>
                      </div>
                    </div>

                    {activeTrack.audioDataUrl && (
                      <audio
                        ref={audioPlayerRef}
                        src={activeTrack.audioDataUrl}
                        preload="metadata"
                        onTimeUpdate={(e) => {
                          if (!isPlaying) return;
                          setPlayheadSec(e.currentTarget.currentTime);
                        }}
                        onEnded={() => {
                          setIsPlaying(false);
                          const audioDur = audioPlayerRef.current?.duration;
                          const safeDur =
                            typeof audioDur === 'number' && Number.isFinite(audioDur) && audioDur > 0
                              ? audioDur
                              : activeTrack.durationSec || 1;
                          setPlayheadSec(Math.max(1, safeDur));
                        }}
                      />
                    )}

                    <div className="space-y-1">
                      <input
                        type="range"
                        aria-label="Talktrack timeline"
                        min={0}
                        max={Math.max(1, activeTrack.durationSec)}
                        step={0.25}
                        value={Math.min(playheadSec, Math.max(1, activeTrack.durationSec))}
                        onChange={(e) => {
                          const sec = Number(e.target.value);
                          setPlayheadSec(sec);
                          if (audioPlayerRef.current) {
                            audioPlayerRef.current.currentTime = sec;
                          }
                          const ch = resolveTalktrackChapterAtTime(activeTrack.chapters, sec);
                          if (ch) onNavigateChapter(ch);
                        }}
                        className="w-full accent-[var(--velum-accent)] cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                        <span>{formatTalktrackTime(playheadSec)}</span>
                        <span>{formatTalktrackTime(activeTrack.durationSec)}</span>
                      </div>
                    </div>

                    <div className="space-y-1 max-h-32 overflow-y-auto velum-thin-scroll">
                      {activeTrack.chapters.map((ch) => {
                        const isCurrent = activePlaybackChapter?.id === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            data-testid={`talktrack-chapter-btn-${ch.id}`}
                            onClick={() => {
                              setPlayheadSec(ch.timeSec);
                              if (audioPlayerRef.current) {
                                audioPlayerRef.current.currentTime = ch.timeSec;
                              }
                              onNavigateChapter(ch);
                            }}
                            className={`w-full px-3 py-1.5 rounded-[10px] border text-left flex items-center justify-between gap-2 text-[11.5px] cursor-pointer transition-colors ${
                              isCurrent
                                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/50 text-[var(--velum-ink)] font-medium'
                                : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] text-[var(--velum-ink-secondary)]'
                            }`}
                          >
                            <span className="truncate">{ch.label}</span>
                            <span className="font-mono-tabular text-[11px] text-[var(--velum-accent)] shrink-0">
                              {formatTalktrackTime(ch.timeSec)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
