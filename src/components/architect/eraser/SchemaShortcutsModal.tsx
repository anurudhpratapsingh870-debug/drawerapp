import React from 'react';

export interface SchemaShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ label: string; keys: string[] }> = [
  { label: 'Command Palette', keys: ['⌘', 'K'] },
  { label: 'Insert Menu', keys: ['/'] },
  { label: 'Select Tool', keys: ['V'] },
  { label: 'Connector Tool', keys: ['A'] },
  { label: 'Export Modal', keys: ['⌘', 'E'] },
  { label: 'Toggle Filters Bar', keys: ['Ctrl', '3'] },
  { label: 'Toggle Flow Player', keys: ['Ctrl', '2'] },
  { label: 'Toggle Inspector', keys: ['Ctrl', '1'] },
  { label: 'Keyboard Shortcuts', keys: ['?'] },
];

export function SchemaShortcutsModal({ open, onClose }: SchemaShortcutsModalProps) {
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
  return (
    <div
      onClick={onClose}
      className="oc-command-overlay fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/45"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        data-testid="schema-shortcuts-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, 100%)',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="oc-command-dialog oc-floating-paper !rounded-[20px] overflow-hidden text-[var(--text-primary)]"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-[14.5px] font-semibold">Keyboard Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 h-7 rounded-full text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
        <div className="p-4 space-y-1">
          {SHORTCUTS.map((s) => (
            <div key={s.label} className="flex items-center justify-between py-2 px-3 rounded-[10px] hover:bg-[var(--bg-subtle)] text-[12.5px]">
              <span className="text-[var(--text-variant)]">{s.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] font-mono text-[11px] text-[var(--text-muted)] tracking-tight">
                {s.keys.join(' ')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
