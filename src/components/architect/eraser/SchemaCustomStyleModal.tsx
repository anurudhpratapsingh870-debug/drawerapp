import React, { useEffect, useState } from 'react';
import { authorizedFetch } from '../../../services/clientAuth';
import type { CustomStyleRecord, SemanticPaletteRole } from '../../../utils/eraserAiPlatformEngine';

export interface SchemaCustomStyleModalProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_PALETTE: SemanticPaletteRole[] = [
  { name: 'Service', borderOrIcon: '#2866df', shapeFill: '#2866df22', groupFill: '#2866df12' },
  { name: 'Datastore', borderOrIcon: '#0d9488', shapeFill: '#0d948822', groupFill: '#0d948812' },
  { name: 'Security', borderOrIcon: '#b4780a', shapeFill: '#b4780a22', groupFill: '#b4780a12' },
];

/**
 * Eraser.io Custom Styles split live-preview editor:
 *   - Brief (≤ 300 words)
 *   - 3-role Semantic Palette swatch triplets
 *   - Live sample diagram preview (Light / Dark toggle)
 *   - Wired to live `/api/styles` and `/api/styles/extract`
 */
export function SchemaCustomStyleModal({ open, onClose }: SchemaCustomStyleModalProps) {
  const [styles, setStyles] = useState<CustomStyleRecord[]>([]);
  const [name, setName] = useState('Engineering Default');
  const [brief, setBrief] = useState(
    'Crisp orthogonal connectors, grouped VPC security boundaries, pastel semantic fills with high-contrast graphite typography.'
  );
  const [palette, setPalette] = useState<SemanticPaletteRole[]>(DEFAULT_PALETTE);
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    authorizedFetch('/api/styles')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.styles && Array.isArray(j.styles)) {
          setStyles(j.styles);
        }
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const wordCount = brief.trim().split(/\s+/).filter(Boolean).length;

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await authorizedFetch('/api/styles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, brief, palette, isDefault: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error || 'Failed to save style.');
        return;
      }
      setStyles((prev) => [json.style, ...prev]);
      setMessage('Saved custom style to workspace.');
    } catch {
      setMessage('Network error while saving style.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="er-fade-in fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Custom Diagram Styles"
        data-testid="schema-custom-style-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(780px, 100%)',
          borderRadius: 12,
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-hairline)',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="er-pop-in overflow-hidden text-[var(--text-primary)]"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold">Custom Diagram Styles</h2>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              Define reusable brief, 3-role palette triplets, and live preview defaults.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 h-7 rounded-[5px] text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
          {/* Editor Column */}
          <div className="p-5 space-y-4">
            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[var(--text-variant)]">Style Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-8 px-2.5 rounded-[5px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12.5px] focus:outline-none focus:border-[var(--accent-blue)]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-[var(--text-variant)]">AI Style Brief</span>
                <span className={`font-mono text-[10.5px] tabular-nums ${wordCount > 300 ? 'text-[#EC2C40]' : 'text-[var(--text-muted)]'}`}>
                  {wordCount} / 300 words
                </span>
              </div>
              <textarea
                rows={4}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                className="w-full p-2.5 rounded-[5px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-medium text-[var(--text-variant)]">
                  3-Role Semantic Palette
                </span>
                <button
                  type="button"
                  onClick={() => setPalette(DEFAULT_PALETTE)}
                  className="text-[11px] text-[var(--accent-blue)] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="space-y-1.5">
                {palette.map((role, idx) => (
                  <div key={role.name} className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="w-20 text-[var(--text-variant)]">{role.name}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={role.borderOrIcon}
                        onChange={(e) => {
                          const hex = e.target.value;
                          setPalette((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, borderOrIcon: hex, shapeFill: `${hex}22`, groupFill: `${hex}12` }
                                : r
                            )
                          );
                        }}
                        className="w-7 h-7 rounded-[3px] border border-[var(--border-default)] cursor-pointer bg-transparent p-0"
                      />
                      <span className="w-7 h-7 rounded-[3px] border border-[var(--border-hairline)]" style={{ backgroundColor: role.shapeFill }} />
                      <span className="w-7 h-7 rounded-[3px] border border-[var(--border-hairline)]" style={{ backgroundColor: role.groupFill }} />
                      <span className="font-mono text-[11px] text-[var(--text-muted)] w-16">{role.borderOrIcon}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {message && <div className="text-[11.5px] text-[var(--accent-green)]">{message}</div>}

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {styles.length} saved style(s)
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="h-8 px-4 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Style'}
              </button>
            </div>
          </div>

          {/* Live Preview Column */}
          <div className="p-5 flex flex-col gap-3 bg-[var(--bg-surface-low)]">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[var(--text-variant)]">Live Diagram Preview</span>
              <div className="flex p-0.5 rounded-[5px] bg-[var(--bg-subtle)]">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPreviewTheme(t)}
                    className={`px-2.5 h-6 rounded-[3px] text-[11px] font-medium capitalize cursor-pointer ${
                      previewTheme === t ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="flex-1 min-h-[240px] rounded-[8px] border border-[var(--border-hairline)] p-5 flex items-center justify-center"
              style={{
                backgroundColor: previewTheme === 'dark' ? '#0F1013' : '#FCFBF9',
              }}
            >
              <div
                className="w-full rounded-[8px] p-4 space-y-4 border border-dashed"
                style={{
                  backgroundColor: palette[2]?.groupFill,
                  borderColor: palette[2]?.borderOrIcon,
                }}
              >
                <div
                  className="text-[11px] font-semibold"
                  style={{ color: previewTheme === 'dark' ? '#ECEEF2' : '#242424' }}
                >
                  Production Security Boundary
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className="flex-1 p-3 rounded-[6px] border text-center text-[12px] font-medium"
                    style={{
                      backgroundColor: palette[0]?.shapeFill,
                      borderColor: palette[0]?.borderOrIcon,
                      color: previewTheme === 'dark' ? '#ECEEF2' : '#242424',
                    }}
                  >
                    API Service
                  </div>
                  <span
                    className="font-mono text-[11px]"
                    style={{ color: previewTheme === 'dark' ? '#989DA8' : '#666666' }}
                  >
                    →
                  </span>
                  <div
                    className="flex-1 p-3 rounded-[6px] border text-center text-[12px] font-medium"
                    style={{
                      backgroundColor: palette[1]?.shapeFill,
                      borderColor: palette[1]?.borderOrIcon,
                      color: previewTheme === 'dark' ? '#ECEEF2' : '#242424',
                    }}
                  >
                    Primary DB
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
