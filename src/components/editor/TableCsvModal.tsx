import React from 'react';
import { IconClose } from '../icons/VelumIcons';

interface TableCsvModalProps {
  mode: 'spatial' | 'csv-table';
  value: string;
  onChangeValue: (val: string) => void;
  onInsert: () => void;
  onClose: () => void;
}

export function TableCsvModal({
  mode,
  value,
  onChangeValue,
  onInsert,
  onClose,
}: TableCsvModalProps) {
  return (
    <div
      data-testid="table-csv-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 oc-command-overlay flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto velum-thin-scroll oc-floating-paper !rounded-[20px] shadow-[0_18px_48px_rgba(0,0,0,0.22)] text-[var(--velum-ink)] p-6 space-y-4 velum-animate-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em]">
              {mode === 'csv-table' ? 'Import Rich CSV Table' : 'Table & list to spatial canvas'}
            </h2>
            <p className="text-xs text-[var(--velum-ink-muted)] mt-0.5">
              {mode === 'csv-table'
                ? 'Paste comma-separated or tab-separated rows to create or update an interactive table widget.'
                : 'Paste pipe-separated rows, CSV data, or bullet items to generate aligned canvas cards.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Table Modal"
            onClick={onClose}
            className="w-7.5 h-7.5 rounded-full bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer shrink-0"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
        <textarea
          data-testid="table-csv-textarea"
          rows={5}
          value={value}
          onChange={(e) => onChangeValue(e.target.value)}
          className="w-full rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 dark:bg-[#17191d] p-3.5 font-mono text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
          placeholder="Header 1,Header 2,Header 3..."
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8.5 px-4 rounded-full border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-xs font-medium text-[var(--velum-ink-secondary)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="table-csv-insert-btn"
            onClick={onInsert}
            className="h-8.5 px-4.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer"
          >
            {mode === 'csv-table' ? 'Insert Rich Table' : 'Insert on canvas'}
          </button>
        </div>
      </div>
    </div>
  );
}
