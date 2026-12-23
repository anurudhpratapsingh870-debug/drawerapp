import React, { useState, useEffect } from 'react';
import { ExcalidrawElement, TableIndexDef } from '../../types/excalidraw';
import { IconClose, IconPlus, IconTrash } from '../icons/VelumIcons';

export interface ErdColumnRow {
  id: string;
  name: string;
  type: string;
  badges: string[]; // e.g. ['PK'], ['FK'], ['UQ'], ['NOT NULL']
  fkRef?: string;
  onDelete?: 'RESTRICT' | 'CASCADE' | 'SET NULL' | 'NO ACTION';
}

export interface ErdIndexDraft {
  id: string;
  name: string;
  columnsText: string;
  unique: boolean;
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
const ON_DELETE_OPTIONS: Array<NonNullable<ErdColumnRow['onDelete']>> = [
  'RESTRICT',
  'CASCADE',
  'SET NULL',
  'NO ACTION',
];

export function parseErdElementToModel(el: ExcalidrawElement): {
  tableName: string;
  columns: ErdColumnRow[];
  indexes: ErdIndexDraft[];
} {
  const rows = el.tableData?.rows || [];
  const header = rows[0] || [el.text || 'table_name', 'Type', 'Key'];
  const tableName = (header[0] || el.text || 'table_name').trim();
  const dataRows = rows.slice(1);

  const indexes: ErdIndexDraft[] = (el.tableData?.indexes || []).map((idx, i) => ({
    id: `idx_${i}_${idx.name}`,
    name: idx.name,
    columnsText: idx.columns.join(', '),
    unique: Boolean(idx.unique),
  }));

  if (dataRows.length === 0) {
    return {
      tableName,
      columns: [
        { id: 'col_0', name: 'id', type: 'UUID', badges: ['PK'] },
        { id: 'col_1', name: 'created_at', type: 'TIMESTAMPTZ', badges: ['NOT NULL'] },
      ],
      indexes,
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
    if (upper.includes('NOT NULL') || /\bNN\b/.test(upper)) badges.push('NOT NULL');

    const fkMatch = rawKey.match(/FK\s*->\s*([^\s,·]+)/i);
    const delMatch = rawKey.match(/ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION)/i);
    return {
      id: `col_${idx}_${rawName}`,
      name: rawName,
      type: rawType,
      badges,
      fkRef: fkMatch ? fkMatch[1] : undefined,
      onDelete: delMatch ? (delMatch[1].toUpperCase() as ErdColumnRow['onDelete']) : undefined,
    };
  });

  return { tableName, columns, indexes };
}

export function serializeErdModelToPatch(
  tableName: string,
  columns: ErdColumnRow[],
  currentWidth: number,
  indexes: ErdIndexDraft[] = []
): Partial<ExcalidrawElement> {
  const cleanTable = tableName.trim() || 'untitled_table';
  const safeCols =
    columns.length > 0
      ? columns
      : [{ id: 'col_0', name: 'id', type: 'UUID', badges: ['PK'] }];

  const rows: string[][] = [
    [cleanTable, 'Type', 'Key'],
    ...safeCols.map((col) => {
      const hasFk = col.badges.includes('FK');
      const keyParts = col.badges.map((b) =>
        b === 'FK' && col.fkRef?.trim() ? `FK -> ${col.fkRef.trim()}` : b
      );
      if (hasFk && col.onDelete) {
        keyParts.push(`ON DELETE ${col.onDelete}`);
      }
      return [
        col.name.trim() || 'column',
        col.type.trim() || 'TEXT',
        keyParts.join(' · '),
      ];
    }),
  ];

  const normalizedIndexes: TableIndexDef[] = indexes.reduce<TableIndexDef[]>((acc, idx, i) => {
    const cols = idx.columnsText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (cols.length === 0) return acc;
    acc.push({
      name: idx.name.trim() || `idx_${cleanTable}_${cols.join('_')}_${i + 1}`,
      columns: cols,
      unique: idx.unique,
    });
    return acc;
  }, []);

  const computedHeight = Math.max(132, 38 + safeCols.length * 32 + 8);
  const computedWidth = Math.max(296, currentWidth || 312);

  return {
    text: cleanTable,
    width: computedWidth,
    height: computedHeight,
    tableData: {
      rows,
      headerRow: true,
      ...(normalizedIndexes.length > 0 ? { indexes: normalizedIndexes } : {}),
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
  const [indexes, setIndexes] = useState<ErdIndexDraft[]>([]);

  useEffect(() => {
    if (!element) return;
    const parsed = parseErdElementToModel(element);
    setTableName(parsed.tableName);
    setColumns(parsed.columns);
    setIndexes(parsed.indexes);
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

  const addIndex = () => {
    const defaultCol = columns.find((c) => !c.badges.includes('PK'))?.name || columns[0]?.name || 'id';
    const safeTable = tableName.trim() || 'table';
    setIndexes((prev) => [
      ...prev,
      {
        id: `idx_${Date.now()}_${prev.length}`,
        name: `idx_${safeTable}_${defaultCol}`,
        columnsText: defaultCol,
        unique: false,
      },
    ]);
  };

  const updateIndex = (idxId: string, patch: Partial<ErdIndexDraft>) => {
    setIndexes((prev) => prev.map((item) => (item.id === idxId ? { ...item, ...patch } : item)));
  };

  const removeIndex = (idxId: string) => {
    setIndexes((prev) => prev.filter((item) => item.id !== idxId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const patch = serializeErdModelToPatch(tableName, columns, element.width, indexes);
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
      className="fixed inset-0 z-[75] oc-command-overlay flex items-center justify-center p-4"
    >
      <form
        data-testid="erd-editor-modal"
        onSubmit={handleSubmit}
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full max-w-[660px] max-h-[86vh] flex flex-col oc-floating-paper !rounded-[20px] text-[var(--velum-ink)] shadow-[0_18px_48px_rgba(0,0,0,0.22)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 bg-[var(--velum-surface-muted)]/45">
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-[var(--velum-accent)] font-bold">
              PostgreSQL / Relational ERD Table
            </div>
            <h3 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)]">
              Edit Table Schema, Keys &amp; Indexes
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ERD editor"
            className="w-7.5 h-7.5 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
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
              className="block text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]"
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
              className="w-full h-9.5 px-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 font-mono text-[13px] font-semibold text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
            />
          </div>

          {/* Columns */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Columns ({columns.length})
              </span>
              <button
                type="button"
                data-testid="erd-add-row-btn"
                onClick={addColumn}
                className="h-7.5 px-3 rounded-full border border-[var(--velum-accent)]/35 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent)] hover:text-[var(--velum-on-accent)] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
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
                    className="p-3 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-2"
                  >
                    <div className="grid grid-cols-[1fr_150px_auto] gap-2 items-center">
                      <input
                        type="text"
                        aria-label={`Column ${idx + 1} name`}
                        data-testid={`erd-col-name-${idx}`}
                        value={col.name}
                        onChange={(e) => updateCol(col.id, { name: e.target.value })}
                        placeholder="column_name"
                        className="h-8.5 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                      <input
                        type="text"
                        list="erd-common-types"
                        aria-label={`Column ${idx + 1} data type`}
                        data-testid={`erd-col-type-${idx}`}
                        value={col.type}
                        onChange={(e) => updateCol(col.id, { type: e.target.value })}
                        placeholder="UUID"
                        className="h-8.5 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => removeColumn(col.id)}
                        disabled={columns.length <= 1}
                        aria-label={`Remove column ${col.name || idx + 1}`}
                        className="w-8 h-8 rounded-full border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:border-[var(--velum-danger)]/40 disabled:opacity-35 transition-colors cursor-pointer"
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
                            className={`h-6 px-2.5 rounded-full border font-mono text-[10.5px] font-bold transition-colors cursor-pointer ${
                              active
                                ? badge === 'PK'
                                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : badge === 'FK'
                                  ? 'border-blue-500/60 bg-blue-500/15 text-blue-700 dark:text-sky-300'
                                  : badge === 'UQ'
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                                : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                            }`}
                          >
                            {badge}
                          </button>
                        );
                      })}

                      {hasFk && (
                        <>
                          <input
                            type="text"
                            value={col.fkRef || ''}
                            onChange={(e) => updateCol(col.id, { fkRef: e.target.value })}
                            placeholder="ref table (e.g., orgs.id)"
                            aria-label={`Foreign key target for ${col.name}`}
                            className="h-6.5 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] flex-1 min-w-[120px] focus:outline-none focus:border-[var(--velum-accent)]"
                          />
                          <select
                            aria-label={`ON DELETE behavior for ${col.name}`}
                            data-testid={`erd-col-${idx}-on-delete`}
                            value={col.onDelete || 'RESTRICT'}
                            onChange={(e) =>
                              updateCol(col.id, {
                                onDelete: e.target.value as NonNullable<ErdColumnRow['onDelete']>,
                              })
                            }
                            className="h-6.5 px-2 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] cursor-pointer"
                          >
                            {ON_DELETE_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                ON DELETE {opt}
                              </option>
                            ))}
                          </select>
                        </>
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

          {/* Indexes */}
          <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
                Indexes &amp; Unique Constraints ({indexes.length})
              </span>
              <button
                type="button"
                data-testid="erd-add-index-btn"
                onClick={addIndex}
                className="h-7.5 px-3 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <IconPlus size={12} />
                <span>Add Index</span>
              </button>
            </div>

            {indexes.length > 0 && (
              <div className="space-y-1.5">
                {indexes.map((idxItem, i) => (
                  <div
                    key={idxItem.id}
                    data-testid={`erd-index-row-${i}`}
                    className="p-2.5 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/25 grid grid-cols-[1fr_1fr_auto_auto] gap-2 items-center"
                  >
                    <input
                      type="text"
                      aria-label={`Index ${i + 1} name`}
                      value={idxItem.name}
                      onChange={(e) => updateIndex(idxItem.id, { name: e.target.value })}
                      placeholder="idx_name"
                      className="h-8 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <input
                      type="text"
                      aria-label={`Index ${i + 1} columns`}
                      value={idxItem.columnsText}
                      onChange={(e) => updateIndex(idxItem.id, { columnsText: e.target.value })}
                      placeholder="col_a, col_b"
                      className="h-8 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[11px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                    <button
                      type="button"
                      data-testid={`erd-index-${i}-unique`}
                      onClick={() => updateIndex(idxItem.id, { unique: !idxItem.unique })}
                      className={`h-7.5 px-3 rounded-full border font-mono text-[10.5px] font-bold transition-colors cursor-pointer ${
                        idxItem.unique
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      UNIQUE
                    </button>
                    <button
                      type="button"
                      onClick={() => removeIndex(idxItem.id)}
                      aria-label={`Remove index ${idxItem.name}`}
                      className="w-7.5 h-7.5 rounded-full border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] transition-colors cursor-pointer"
                    >
                      <IconTrash size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">
            Double-click any ERD table to edit schema &amp; indexes
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 px-4 rounded-full border border-[var(--velum-border)] text-[12px] font-semibold text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="erd-save-btn"
              className="h-8.5 px-4.5 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold transition-colors cursor-pointer"
            >
              Save Schema
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
