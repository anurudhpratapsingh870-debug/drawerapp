import React, { useEffect, useState } from 'react';
import { ParsedWebEmbed, parseWebEmbedUrl } from '../../utils/sketchPlusEngine';
import { IconClose } from '../icons/VelumIcons';

interface SketchWebEmbedModalProps {
  isOpen: boolean;
  initialUrl?: string;
  initialTitle?: string;
  editingElementId?: string | null;
  onClose: () => void;
  onSubmit: (parsed: ParsedWebEmbed, editingElementId?: string | null) => void;
}

const EMBED_EXAMPLES = [
  {
    label: 'YouTube Demo',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Product Walkthrough Video',
  },
  {
    label: 'Figma Prototype',
    url: 'https://www.figma.com/file/velum-demo/Design-System',
    title: 'Design System Spec',
  },
  {
    label: 'Loom Clip',
    url: 'https://www.loom.com/share/8a1b2c3d4e5f6a7b8c9d0e1f',
    title: 'Sprint Review Recording',
  },
  {
    label: 'CodePen UI',
    url: 'https://codepen.io/velum/pen/MWqXyZa',
    title: 'Interactive Prototype',
  },
];

export function SketchWebEmbedModal({
  isOpen,
  initialUrl = '',
  initialTitle = '',
  editingElementId = null,
  onClose,
  onSubmit,
}: SketchWebEmbedModalProps) {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [titleInput, setTitleInput] = useState(initialTitle);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setUrlInput(initialUrl);
      setTitleInput(initialTitle);
      setError('');
    }
  }, [isOpen, initialUrl, initialTitle]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const preview = urlInput.trim() ? parseWebEmbedUrl(urlInput, titleInput) : null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseWebEmbedUrl(urlInput, titleInput);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError('');
    onSubmit(res, editingElementId);
  };

  return (
    <div
      data-testid="sketch-web-embed-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Embed web link on canvas"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 oc-command-overlay flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] !rounded-[20px] oc-command-dialog oc-floating-paper shadow-[0_18px_48px_rgba(0,0,0,0.22)] text-[var(--velum-ink)] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--velum-border)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              {editingElementId ? 'Edit Web Embed' : 'Embed Live Web Content'}
            </h2>
            <p className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
              YouTube, Figma, Loom, CodePen, or any embeddable HTTPS URL
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Web Embed modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
          >
            <IconClose size={15} />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="sketch-embed-url-input" className="block text-[12px] font-medium text-[var(--velum-ink-secondary)]">
              URL to embed
            </label>
            <input
              id="sketch-embed-url-input"
              data-testid="sketch-embed-url-input"
              type="text"
              autoFocus
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="https://www.youtube.com/watch?v=... or https://figma.com/..."
              className="w-full h-10 px-3 rounded-[10px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)] text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sketch-embed-title-input" className="block text-[12px] font-medium text-[var(--velum-ink-secondary)]">
              Card label (optional)
            </label>
            <input
              id="sketch-embed-title-input"
              data-testid="sketch-embed-title-input"
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="e.g. Onboarding Prototype or Demo Video"
              className="w-full h-9.5 px-3 rounded-[10px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)] text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="px-3 py-2 rounded-[12px] bg-red-500/10 border border-red-500/25 text-[12px] text-red-600 dark:text-red-400"
            >
              {error}
            </div>
          )}

          {preview && preview.ok && (
            <div className="px-3 py-2.5 rounded-[12px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)] flex items-center justify-between gap-2 text-[12px]">
              <div className="min-w-0">
                <div className="font-semibold text-[var(--velum-ink)] truncate">
                  {preview.providerLabel} · {preview.displayHost}
                </div>
                <div className="text-[11px] font-mono text-[var(--velum-ink-muted)] truncate">
                  {preview.embedSrc}
                </div>
              </div>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                Ready
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
              Quick presets
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {EMBED_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setUrlInput(ex.url);
                    setTitleInput(ex.title);
                    setError('');
                  }}
                  className="h-8.5 px-3 rounded-[10px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/50 text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-left truncate cursor-pointer transition-colors"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 px-4 rounded-full border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="sketch-embed-submit-btn"
              className="h-8.5 px-4.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer transition-colors"
            >
              {editingElementId ? 'Update Embed' : 'Embed on Canvas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
