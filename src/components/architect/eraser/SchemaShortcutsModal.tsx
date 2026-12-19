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
      className="er-fade-in fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        data-testid="schema-shortcuts-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, 100%)',
          borderRadius: 12,
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-hairline)',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="er-pop-in overflow-hidden text-[var(--text-primary)]"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-[14.5px] font-semibold">Keyboard Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2 h-7 rounded-[5px] text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="p-4 space-y-1.5">
          {SHORTCUTS.map((s) => (
            <div key={s.label} className="flex items-center justify-between py-1.5 px-2 rounded-[5px] hover:bg-[var(--bg-subtle)] text-[12.5px]">
              <span className="text-[var(--text-variant)]">{s.label}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <span key={k} className="er-kbd">{k}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
