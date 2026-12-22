import React, { useState } from 'react';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { playTactileSound } from '../../utils/tactileSound';
import { emitCalqueToast } from '../ui/CalqueToast';

interface PresentationRemoteModalProps {
  sceneId: string;
  activeSlide: number;
  totalSlides: number;
  onClose: () => void;
  onNextSlide: () => void;
  onPrevSlide: () => void;
  onToggleSpotlight: () => void;
}

export function PresentationRemoteModal({
  sceneId,
  activeSlide,
  totalSlides,
  onClose,
  onNextSlide,
  onPrevSlide,
  onToggleSpotlight,
}: PresentationRemoteModalProps) {
  const [copied, setCopied] = useState(false);
  const remoteUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/?presentRemote=${encodeURIComponent(sceneId)}`
    : `https://velum.studio/?presentRemote=${encodeURIComponent(sceneId)}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(remoteUrl);
    setCopied(true);
    canvasAudio.play('pop');
    playTactileSound('copy');
    emitCalqueToast({ title: 'Remote pairing link copied', tone: 'success' });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="presentation-remote-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 oc-command-overlay"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-[14px] oc-command-dialog oc-floating-paper p-6 shadow-2xl text-[#000000] dark:text-[#ffffff] text-center space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="text-left">
            <h2 className="font-display text-[16px] font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#ffffff]">
              Phone Presentation Remote
            </h2>
            <p className="text-[11px] text-[#000000]/65 dark:text-white/65">
              Scan from your mobile phone to control slides
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close presentation remote modal"
            className="w-7 h-7 rounded-[6px] bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Clean SVG QR Matrix */}
        <div className="flex justify-center p-4 bg-white rounded-xl border border-slate-200 shadow-inner">
          <svg
            className="w-40 h-40"
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Top-left position marker */}
            <rect x="10" y="10" width="30" height="30" rx="4" fill="#0F172A" />
            <rect x="16" y="16" width="18" height="18" rx="2" fill="#FFFFFF" />
            <rect x="20" y="20" width="10" height="10" rx="1" fill="#0F172A" />

            {/* Top-right position marker */}
            <rect x="80" y="10" width="30" height="30" rx="4" fill="#0F172A" />
            <rect x="86" y="16" width="18" height="18" rx="2" fill="#FFFFFF" />
            <rect x="90" y="20" width="10" height="10" rx="1" fill="#0F172A" />

            {/* Bottom-left position marker */}
            <rect x="10" y="80" width="30" height="30" rx="4" fill="#0F172A" />
            <rect x="16" y="86" width="18" height="18" rx="2" fill="#FFFFFF" />
            <rect x="20" y="90" width="10" height="10" rx="1" fill="#0F172A" />

            {/* Data matrix pattern */}
            <rect x="48" y="12" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="58" y="12" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="48" y="24" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="66" y="24" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="48" y="36" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="58" y="36" width="6" height="6" rx="1" fill="#0F172A" />

            <rect x="12" y="48" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="24" y="48" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="36" y="48" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="48" y="48" width="8" height="8" rx="2" fill="#4F46E5" />
            <rect x="62" y="48" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="74" y="48" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="86" y="48" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="98" y="48" width="6" height="6" rx="1" fill="#0F172A" />

            <rect x="48" y="62" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="58" y="62" width="8" height="8" rx="2" fill="#4F46E5" />
            <rect x="72" y="62" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="84" y="62" width="6" height="6" rx="1" fill="#0F172A" />

            <rect x="48" y="76" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="64" y="76" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="78" y="76" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="92" y="76" width="6" height="6" rx="1" fill="#0F172A" />

            <rect x="48" y="90" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="60" y="90" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="74" y="90" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="88" y="90" width="6" height="6" rx="1" fill="#0F172A" />
            <rect x="100" y="90" width="6" height="6" rx="1" fill="#0F172A" />
          </svg>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            readOnly
            value={remoteUrl}
            className="flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px] font-mono text-[var(--velum-ink-muted)] truncate"
          />
          <button
            type="button"
            data-testid="copy-remote-url-btn"
            onClick={handleCopy}
            className="h-8 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Live Remote Handset Simulator */}
        <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--velum-ink-muted)]">
            Handset Remote Simulator
          </div>
          <div className="text-xs font-semibold text-[var(--velum-ink)]">
            Slide {activeSlide + 1} of {Math.max(1, totalSlides)}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              data-testid="remote-prev-btn"
              onClick={() => {
                onPrevSlide();
                canvasAudio.play('snap');
              }}
              disabled={activeSlide <= 0}
              className="py-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] hover:bg-[var(--velum-surface-muted)] text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              ◀ Previous
            </button>
            <button
              type="button"
              data-testid="remote-next-btn"
              onClick={() => {
                onNextSlide();
                canvasAudio.play('snap');
              }}
              disabled={activeSlide >= totalSlides - 1}
              className="py-2 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              Next Slide ▶
            </button>
          </div>
          <button
            type="button"
            data-testid="remote-spotlight-btn"
            onClick={() => {
              onToggleSpotlight();
              canvasAudio.play('pop');
            }}
            className="w-full py-1.5 rounded-[6px] border border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
          >
            Toggle Presenter Spotlight
          </button>
        </div>
      </div>
    </div>
  );
}
