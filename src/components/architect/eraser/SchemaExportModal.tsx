import React, { useState } from 'react';
import { authorizedFetch } from '../../../services/clientAuth';
import { playTactileSound } from '../../../utils/tactileSound';
import { emitCalqueToast } from '../../ui/CalqueToast';

export type SchemaExportFormat = 'svg' | 'drawio' | 'bpmn' | 'visio' | 'powerpoint' | 'html' | 'markdown';

export interface SchemaExportModalProps {
  open: boolean;
  dslCode: string;
  boardTitle: string;
  theme: 'light' | 'dark';
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ id: SchemaExportFormat; label: string; ext: string; paid?: boolean }> = [
  { id: 'svg', label: 'SVG Vector', ext: 'svg' },
  { id: 'drawio', label: 'draw.io XML', ext: 'drawio', paid: true },
  { id: 'visio', label: 'Visio (.vsdx)', ext: 'vsdx', paid: true },
  { id: 'powerpoint', label: 'PPTX (.pptx)', ext: 'pptx', paid: true },
  { id: 'bpmn', label: 'BPMN 2.0 XML', ext: 'bpmn' },
  { id: 'html', label: 'Interactive HTML', ext: 'html' },
  { id: 'markdown', label: 'Markdown', ext: 'md' },
];

/**
 * Exact `560px` Eraser.io Export Modal with live preview, transparency checkerboard,
 * `solid | transparent | grid` toggle, and real server-side OOXML/SVG/HTML export.
 */
export function SchemaExportModal({
  open,
  dslCode,
  boardTitle,
  theme,
  onClose,
}: SchemaExportModalProps) {
  const [format, setFormat] = useState<SchemaExportFormat>('svg');
  const [bgMode, setBgMode] = useState<'solid' | 'transparent' | 'grid'>('transparent');
  const [exportTheme, setExportTheme] = useState<'light' | 'dark'>(theme);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) setExportTheme(theme);
  }, [open, theme]);

  React.useEffect(() => {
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

  const handleDownload = async () => {
    setError(null);
    setDoneMsg(null);
    setLoading(true);
    try {
      const code = dslCode.trim() || `title ${boardTitle || 'Architecture'}\nWeb > API: HTTPS\nAPI > DB: SQL`;
      const res = await authorizedFetch('/api/export/diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          code,
          theme: exportTheme,
          background: bgMode !== 'transparent',
          title: boardTitle,
          returnAs: 'file',
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({ error: `Export failed (${res.status})` }));
        setError(j.error || `Export failed (${res.status})`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const ext = FORMAT_OPTIONS.find((f) => f.id === format)?.ext || format;
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(boardTitle || 'schema-diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      playTactileSound('success');
      emitCalqueToast({ title: `Downloaded .${ext}`, kind: 'success' });
      setDoneMsg(`Downloaded .${ext} (${blob.size.toLocaleString()} bytes)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="schema-export-modal-backdrop"
      onClick={onClose}
      className="oc-command-overlay fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/45"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export Diagram"
        data-testid="schema-export-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(560px, 100%)',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="oc-command-dialog oc-floating-paper !rounded-[20px] overflow-hidden text-[var(--text-primary)]"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold leading-tight">Export Diagram</h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">{boardTitle || 'Schema Diagram'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 h-7 rounded-full text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Preview with Transparency Checkerboard */}
          <div
            className={`h-36 rounded-[14px] border border-[var(--border-hairline)] flex items-center justify-center relative overflow-hidden ${
              bgMode === 'transparent' ? 'er-checkerboard' : ''
            }`}
            style={{
              backgroundColor:
                bgMode === 'transparent'
                  ? undefined
                  : exportTheme === 'dark'
                  ? '#17191d'
                  : '#f8f7f4',
              backgroundImage:
                bgMode === 'grid'
                  ? `radial-gradient(${exportTheme === 'dark' ? '#2A2F38' : '#E0DED9'} 1px, transparent 1px)`
                  : undefined,
              backgroundSize: bgMode === 'grid' ? '16px 16px' : undefined,
            }}
          >
            <div className="flex items-center gap-4">
              <div className={`px-3.5 py-2 rounded-[10px] border text-[11.5px] font-medium ${exportTheme === 'dark' ? 'bg-[#20232b] border-[#3898EC] text-[#ECEEF2]' : 'bg-white border-[#2866DF] text-[#242424]'}`}>
                API Gateway
              </div>
              <span className={`text-[11px] font-mono ${exportTheme === 'dark' ? 'text-[#989DA8]' : 'text-[#666666]'}`}>
                ──▶
              </span>
              <div className={`px-3.5 py-2 rounded-[10px] border text-[11.5px] font-medium ${exportTheme === 'dark' ? 'bg-[#20232b] border-[#4A505E] text-[#ECEEF2]' : 'bg-white border-[#D0D0D0] text-[#242424]'}`}>
                Database
              </div>
            </div>
            <span className="absolute bottom-2 right-2.5 text-[10.5px] font-mono text-[var(--text-muted)]">
              {format.toUpperCase()} · {exportTheme}
            </span>
          </div>

          {/* Format Grid (balanced 4 + 4 layout) */}
          <div className="space-y-1.5">
            <div className="text-[11.5px] font-medium text-[var(--text-variant)]">Format</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`h-8.5 px-3 rounded-[10px] border text-[11.5px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                    opt.id === 'markdown' ? 'col-span-2' : ''
                  } ${
                    format === opt.id
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'border-[var(--border-hairline)] hover:border-[var(--border-default)] text-[var(--text-primary)]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.paid && (
                    <span className="text-[9.5px] font-mono uppercase text-[var(--accent-amber)] ml-1 shrink-0">
                      Pro
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Theme + Background */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="text-[11.5px] font-medium text-[var(--text-variant)]">Background</div>
              <div className="flex p-0.5 rounded-full bg-[var(--bg-subtle)]">
                {(['solid', 'transparent', 'grid'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBgMode(m)}
                    className={`flex-1 h-7 rounded-full text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                      bgMode === m ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11.5px] font-medium text-[var(--text-variant)]">Diagram Theme</div>
              <div className="flex p-0.5 rounded-full bg-[var(--bg-subtle)]">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setExportTheme(t)}
                    className={`flex-1 h-7 rounded-full text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                      exportTheme === t ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <div className="text-[12px] text-[#EC2C40] bg-[#EC2C4012] px-3 py-2 rounded-[10px]">{error}</div>}
          {doneMsg && <div className="text-[12px] text-[var(--accent-green)] bg-[var(--accent-green-soft)] px-3 py-2 rounded-[10px]">{doneMsg}</div>}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-full border border-[var(--border-default)] text-[12.5px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleDownload}
            className="t-raise oc-btn-push h-8 px-4 rounded-full bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Exporting...' : `Download .${FORMAT_OPTIONS.find((f) => f.id === format)?.ext}`}
          </button>
        </div>
      </div>
    </div>
  );
}
