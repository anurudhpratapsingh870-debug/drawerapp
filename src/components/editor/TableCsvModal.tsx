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
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto velum-thin-scroll rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] text-[#000000] dark:text-[#ffffff] p-6 space-y-4 velum-animate-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em]">
              {mode === 'csv-table' ? 'Import Rich CSV Table' : 'Table & list to spatial canvas'}
            </h2>
            <p className="text-xs text-[#000000]/65 dark:text-white/65 mt-0.5">
              {mode === 'csv-table'
                ? 'Paste comma-separated or tab-separated rows to create or update an interactive table widget.'
                : 'Paste pipe-separated rows, CSV data, or bullet items to generate aligned canvas cards.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Table Modal"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] transition-colors cursor-pointer shrink-0"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
        <textarea
          data-testid="table-csv-textarea"
          rows={5}
          value={value}
          onChange={(e) => onChangeValue(e.target.value)}
          className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] p-3 font-mono text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff] focus:ring-2 focus:ring-black/8 transition-colors"
          placeholder="Header 1,Header 2,Header 3..."
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[50px] border border-[#000000] dark:border-[#ffffff]/35 hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-xs font-semibold text-[#000000] dark:text-[#ffffff] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="table-csv-insert-btn"
            onClick={onInsert}
            className="px-5 py-2 rounded-[50px] bg-[#000000] hover:bg-[#1a1a1a] dark:bg-[#ffffff] dark:hover:bg-[#e6e6e6] text-[#ffffff] dark:text-[#000000] text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer"
          >
            {mode === 'csv-table' ? 'Insert Rich Table' : 'Insert on canvas'}
          </button>
        </div>
      </div>
    </div>
  );
}
