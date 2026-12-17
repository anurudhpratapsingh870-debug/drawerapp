import React, { useState, useEffect } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { IconClose, IconPlus, IconTrash } from '../icons/VelumIcons';

export interface ErdColumnRow {
  id: string;
  name: string;
  type: string;
  badges: string[]; // e.g. ['PK'], ['FK'], ['UQ'], ['NOT NULL']
  fkRef?: string;
}

const COMMON_DATA_TYPES = [
  'UUID',
  'BIGSERIAL',
  'INT',
  'VARCHAR(255)',
  'TEXT',
  'BOOLEAN',
  'TIMESTAMPTZ',
  'JSONB',
  'NUMERIC(12,2)',
  'VECTOR(1536)',
];

const KEY_BADGES = ['PK', 'FK', 'UQ', 'NOT NULL'] as const;

export function parseErdElementToModel(el: ExcalidrawElement): {
  tableName: string;
  columns: ErdColumnRow[];
} {
  const rows = el.tableData?.rows || [];
  const header = rows[0] || [el.text || 'table_name', 'Type', 'Key'];
  const tableName = (header[0] || el.text || 'table_name').trim();
  const dataRows = rows.slice(1);

  if (dataRows.length === 0) {
    return {
      tableName,
      columns: [
        { id: 'col_0', name: 'id', type: 'UUID', badges: ['PK'] },
        { id: 'col_1', name: 'created_at', type: 'TIMESTAMPTZ', badges: ['NOT NULL'] },
      ],
    };
  }

  const columns: ErdColumnRow[] = dataRows.map((row, idx) => {
    const rawName = (row[0] || `column_${idx + 1}`).trim();
    const rawType = (row[1] || 'VARCHAR(255)').trim();
    const rawKey = (row[2] || '').trim();
    const upper = rawKey.toUpperCase();

    const badges: string[] = [];
    if (upper.includes('PK')) badges.push('PK');
    if (upper.includes('FK')) badges.push('FK');
    if (upper.includes('UQ') || upper.includes('UNIQUE')) badges.push('UQ');
    if (upper.includes('NOT NULL')) badges.push('NOT NULL');

    const fkMatch = rawKey.match(/FK\s*->\s*([^\s,·]+)/i);
    return {
      id: `col_${idx}_${rawName}`,
      name: rawName,
      type: rawType,
      badges,
      fkRef: fkMatch ? fkMatch[1] : undefined,
    };
  });

  return { tableName, columns };
}

export function serializeErdModelToPatch(
  tableName: string,
  columns: ErdColumnRow[],
  currentWidth: number
): Partial<ExcalidrawElement> {
  const cleanTable = tableName.trim() || 'untitled_table';
  const safeCols =
    columns.length > 0
      ? columns
      : [{ id: 'col_0', name: 'id', type: 'UUID', badges: ['PK'] }];

  const rows: string[][] = [
    [cleanTable, 'Type', 'Key'],
    ...safeCols.map((col) => {
      const keyParts = col.badges.map((b) =>
        b === 'FK' && col.fkRef?.trim() ? `FK -> ${col.fkRef.trim()}` : b
      );
      return [
        col.name.trim() || 'column',
        col.type.trim() || 'TEXT',
        keyParts.join(' · '),
      ];
    }),
  ];

  const computedHeight = Math.max(132, 42 + safeCols.length * 32 + 12);
  const computedWidth = Math.max(296, currentWidth || 312);

  return {
    text: cleanTable,
    width: computedWidth,
    height: computedHeight,
    tableData: {
      rows,
      headerRow: true,
    },
  };
}

interface ErdTableEditorModalProps {
  element: ExcalidrawElement | null;
  onClose: () => void;
  onSave: (elementId: string, patch: Partial<ExcalidrawElement>) => void;
}

export function ErdTableEditorModal({
  element,
  onClose,
  onSave,
}: ErdTableEditorModalProps) {
  const [tableName, setTableName] = useState('');
  const [columns, setColumns] = useState<ErdColumnRow[]>([]);

  useEffect(() => {
    if (!element) return;
    const parsed = parseErdElementToModel(element);
    setTableName(parsed.tableName);
    setColumns(parsed.columns);
  }, [element]);

  useEffect(() => {
    if (!element) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [element, onClose]);

  if (!element) return null;

  const toggleBadge = (colId: string, badge: string) => {
    setColumns((prev) =>
      prev.map((c) => {
        if (c.id !== colId) return c;
        const exists = c.badges.includes(badge);
        return {
          ...c,
          badges: exists ? c.badges.filter((b) => b !== badge) : [...c.badges, badge],
        };
      })
    );
  };

  const updateCol = (colId: string, patch: Partial<ErdColumnRow>) => {
    setColumns((prev) => prev.map((c) => (c.id === colId ? { ...c, ...patch } : c)));
  };

  const addColumn = () => {
    setColumns((prev) => [
      ...prev,
      {
        id: `col_${Date.now()}_${prev.length}`,
        name: `field_${prev.length + 1}`,
        type: 'VARCHAR(255)',
        badges: [],
      },
    ]);
  };

  const removeColumn = (colId: string) => {
    setColumns((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.id !== colId)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const patch = serializeErdModelToPatch(tableName, columns, element.width);
    onSave(element.id, patch);
    onClose();
  };

  return (
    <div
      data-testid="erd-editor-backdrop"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <form
        data-testid="erd-editor-modal"
        onSubmit={handleSubmit}
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full max-w-[640px] max-h-[84vh] flex flex-col rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 bg-[var(--velum-surface-muted)]/60">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[var(--velum-accent)] font-bold">
              PostgreSQL / Relational ERD Table
            </div>
            <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)]">
              Edit Table Schema &amp; Keys
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ERD editor"
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4">
          {/* Table Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="erd-table-name"
              className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]"
            >
              Table Name
            </label>
            <input
              id="erd-table-name"
              data-testid="erd-table-name-input"
              type="text"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              placeholder="e.g., organizations"
              className="w-full h-9 px-3 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] font-mono text-[13px] font-semibold text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
            />
          </div>

          {/* Columns */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Columns ({columns.length})
              </span>
              <button
                type="button"
                data-testid="erd-add-row-btn"
                onClick={addColumn}
                className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <IconPlus size={12} />
                <span>Add Column</span>
              </button>
            </div>

            <div className="space-y-2">
              {columns.map((col, idx) => {
                const hasFk = col.badges.includes('FK');
                return (
                  <div
                    key={col.id}
                    data-testid={`erd-column-row-${idx}`}
                    className="p-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-2"
                  >
                    <div className="grid grid-cols-[1fr_150px_auto] gap-2 items-center">
                      <input
                        type="text"
                        aria-label={`Column ${idx + 1} name`}
                        data-testid={`erd-col-name-${idx}`}
                        value={col.name}
                        onChange={(e) => updateCol(col.id, { name: e.target.value })}
                        placeholder="column_name"
                        className="h-8 px-2.5 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                      <input
                        type="text"
                        list="erd-common-types"
                        aria-label={`Column ${idx + 1} data type`}
                        data-testid={`erd-col-type-${idx}`}
                        value={col.type}
                        onChange={(e) => updateCol(col.id, { type: e.target.value })}
                        placeholder="UUID"
                        className="h-8 px-2.5 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => removeColumn(col.id)}
                        disabled={columns.length <= 1}
                        aria-label={`Remove column ${col.name || idx + 1}`}
                        className="w-8 h-8 rounded-[5px] border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:border-[var(--velum-danger)]/40 disabled:opacity-35 cursor-pointer"
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {KEY_BADGES.map((badge) => {
                        const active = col.badges.includes(badge);
                        return (
                          <button
                            key={badge}
                            type="button"
                            data-testid={`erd-col-${idx}-badge-${badge.toLowerCase().replace(/\s+/g, '-')}`}
                            onClick={() => toggleBadge(col.id, badge)}
                            className={`h-6 px-2 rounded-[4px] border font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                              active
                                ? badge === 'PK'
                                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : badge === 'FK'
                                  ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-sky-300'
                                  : badge === 'UQ'
                                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                            }`}
                          >
                            {badge}
                          </button>
                        );
                      })}

                      {hasFk && (
                        <input
                          type="text"
                          value={col.fkRef || ''}
                          onChange={(e) => updateCol(col.id, { fkRef: e.target.value })}
                          placeholder="ref table (e.g., orgs.id)"
                          aria-label={`Foreign key target for ${col.name}`}
                          className="h-6 px-2 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[10.5px] text-[var(--velum-ink)] flex-1 min-w-[130px] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <datalist id="erd-common-types">
              {COMMON_DATA_TYPES.map((dt) => (
                <option key={dt} value={dt} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">
            Double-click any ERD table to edit schema
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-[6px] border border-[var(--velum-border-strong)] text-[12px] font-semibold text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="erd-save-btn"
              className="h-8 px-3.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
            >
              Save Schema
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
