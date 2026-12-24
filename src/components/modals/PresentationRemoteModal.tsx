import React, { useState } from 'react';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { playTactileSound } from '../../utils/tactileSound';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
  emitCalqueToast,
} from '../ui';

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
    try {
      void navigator.clipboard?.writeText(remoteUrl);
    } catch {
      // ignore
    }
    setCopied(true);
    canvasAudio.play('pop');
    playTactileSound('copy');
    emitCalqueToast({ title: 'Remote pairing link copied', tone: 'success' });
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="sm"
        data-testid="presentation-remote-modal"
        className="max-w-sm text-center"
      >
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-[16px]">
            Phone Presentation Remote
          </DialogTitle>
          <DialogDescription className="text-[11.5px]">
            Scan from your mobile phone to control slides
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {/* Clean SVG QR Matrix */}
          <div className="flex justify-center p-4 bg-[var(--velum-canvas-bg)] rounded-[12px] border border-[var(--velum-border-strong)]">
            <svg
              className="w-40 h-40 text-[var(--velum-ink)]"
              viewBox="0 0 120 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Pairing QR Matrix"
            >
              {/* Top-left position marker */}
              <rect x="10" y="10" width="30" height="30" rx="4" fill="currentColor" />
              <rect x="16" y="16" width="18" height="18" rx="2" fill="var(--velum-canvas-bg)" />
              <rect x="20" y="20" width="10" height="10" rx="1" fill="currentColor" />

              {/* Top-right position marker */}
              <rect x="80" y="10" width="30" height="30" rx="4" fill="currentColor" />
              <rect x="86" y="16" width="18" height="18" rx="2" fill="var(--velum-canvas-bg)" />
              <rect x="90" y="20" width="10" height="10" rx="1" fill="currentColor" />

              {/* Bottom-left position marker */}
              <rect x="10" y="80" width="30" height="30" rx="4" fill="currentColor" />
              <rect x="16" y="86" width="18" height="18" rx="2" fill="var(--velum-canvas-bg)" />
              <rect x="20" y="90" width="10" height="10" rx="1" fill="currentColor" />

              {/* Data matrix pattern */}
              <rect x="48" y="12" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="58" y="12" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="48" y="24" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="66" y="24" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="48" y="36" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="58" y="36" width="6" height="6" rx="1" fill="currentColor" />

              <rect x="12" y="48" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="24" y="48" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="36" y="48" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="48" y="48" width="8" height="8" rx="2" fill="var(--velum-accent-brand)" />
              <rect x="62" y="48" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="74" y="48" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="86" y="48" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="98" y="48" width="6" height="6" rx="1" fill="currentColor" />

              <rect x="48" y="62" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="58" y="62" width="8" height="8" rx="2" fill="var(--velum-accent-brand)" />
              <rect x="72" y="62" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="84" y="62" width="6" height="6" rx="1" fill="currentColor" />

              <rect x="48" y="76" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="64" y="76" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="78" y="76" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="92" y="76" width="6" height="6" rx="1" fill="currentColor" />

              <rect x="48" y="90" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="60" y="90" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="74" y="90" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="88" y="90" width="6" height="6" rx="1" fill="currentColor" />
              <rect x="100" y="90" width="6" height="6" rx="1" fill="currentColor" />
            </svg>
          </div>

          <div className="flex items-center gap-2">
            <Field label="Remote pairing URL" labelClassName="sr-only" className="flex-1 min-w-0">
              <Input
                type="text"
                readOnly
                value={remoteUrl}
                className="h-8 text-[11px] font-mono text-[var(--velum-ink-muted)] truncate bg-[var(--velum-surface-subtle)]"
              />
            </Field>
            <Button
              variant="secondary"
              size="sm"
              data-testid="copy-remote-url-btn"
              onClick={handleCopy}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>

          {/* Live Remote Handset Simulator */}
          <div className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--velum-ink-muted)]">
              Handset Remote Simulator
            </div>
            <div className="text-xs font-semibold text-[var(--velum-ink)] tabular-nums">
              Slide {activeSlide + 1} of {Math.max(1, totalSlides)}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                data-testid="remote-prev-btn"
                onClick={() => {
                  onPrevSlide();
                  canvasAudio.play('snap');
                }}
                disabled={activeSlide <= 0}
              >
                ◀ Previous
              </Button>
              <Button
                variant="primary"
                size="sm"
                data-testid="remote-next-btn"
                onClick={() => {
                  onNextSlide();
                  canvasAudio.play('snap');
                }}
                disabled={activeSlide >= totalSlides - 1}
              >
                Next Slide ▶
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              data-testid="remote-spotlight-btn"
              onClick={() => {
                onToggleSpotlight();
                canvasAudio.play('pop');
              }}
              className="w-full"
            >
              Toggle Presenter Spotlight
            </Button>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
