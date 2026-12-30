import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getActiveCaptionAtTime, parseSrtCaptions } from '../../utils/deckImportExportPlus';

export interface DeckVideoPlayerProps {
  src: string;
  poster?: string;
  loop?: boolean;
  muted?: boolean;
  autoPlay?: boolean;
  controls?: boolean;
  speed?: number;
  startSec?: number;
  endSec?: number;
  volume?: number;
  captionsSrt?: string;
  className?: string;
}

/**
 * Enhanced embedded video player enforcing playback speed, trim start/end loop bounds,
 * audio volume, and live SRT closed-caption overlay during playback.
 */
export function DeckVideoPlayer({
  src,
  poster,
  loop = true,
  muted = true,
  autoPlay = false,
  controls = false,
  speed = 1,
  startSec = 0,
  endSec,
  volume = 80,
  captionsSrt,
  className = 'w-full h-full object-cover',
}: DeckVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(startSec);
  const cues = useMemo(() => parseSrtCaptions(captionsSrt), [captionsSrt]);
  const activeCaption = useMemo(
    () => getActiveCaptionAtTime(cues, currentTime),
    [cues, currentTime]
  );

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const safeSpeed = Math.max(0.25, Math.min(3, Number.isFinite(speed) ? speed : 1));
    v.playbackRate = safeSpeed;
  }, [speed, src]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = Math.max(0, Math.min(1, (Number.isFinite(volume) ? volume : 80) / 100));
  }, [volume, src]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const safeStart = Math.max(0, startSec || 0);
    if (v.readyState >= 1 && (v.currentTime < safeStart || (endSec && v.currentTime > endSec))) {
      v.currentTime = safeStart;
      setCurrentTime(safeStart);
    }
  }, [startSec, endSec]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0f1117]">
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        loop={loop && !endSec}
        muted={muted}
        autoPlay={autoPlay}
        controls={controls}
        playsInline
        className={className}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          const safeSpeed = Math.max(0.25, Math.min(3, Number.isFinite(speed) ? speed : 1));
          v.playbackRate = safeSpeed;
          const safeStart = Math.max(0, startSec || 0);
          if (safeStart > 0 && Number.isFinite(v.duration)) {
            v.currentTime = Math.min(safeStart, Math.max(0, v.duration - 0.1));
          }
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          const t = v.currentTime;
          setCurrentTime(t);
          if (endSec && endSec > (startSec || 0) && t >= endSec) {
            if (loop) {
              v.currentTime = Math.max(0, startSec || 0);
              void v.play().catch(() => {});
            } else {
              v.pause();
            }
          }
        }}
      />
      {activeCaption && (
        <div
          data-testid="deck-video-caption-overlay"
          aria-live="polite"
          className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center"
        >
          <span className="max-w-[92%] rounded-[6px] bg-black/80 px-3 py-1.5 text-center text-[14px] font-medium leading-snug text-white shadow-sm whitespace-pre-wrap">
            {activeCaption}
          </span>
        </div>
      )}
    </div>
  );
}
