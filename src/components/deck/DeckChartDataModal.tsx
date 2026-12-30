import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  FileSpreadsheet,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import {
  type DeckChartData,
  type DeckChartType,
  parseChartCsv,
} from '../../utils/deckEngine';
import { evaluateSafeFormula } from '../../utils/deckFormula';
import {
  parseXlsxBytesToTables,
  xlsxSheetToChartData,
  type ParsedXlsxWorkbook,
} from '../../utils/deckXlsxImport';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  VelumSelect,
} from '../ui';

export interface DeckChartDataModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chartData: DeckChartData;
  allScenes?: SceneDocument[];
  onApply: (nextChartData: DeckChartData) => void;
}

const CHART_TYPE_OPTIONS: { value: DeckChartType; label: string }[] = [
  { value: 'bar', label: 'Bar Chart' },
  { value: 'stacked_bar', label: 'Stacked Bar' },
  { value: 'line', label: 'Line Chart' },
  { value: 'area', label: 'Area Chart' },
  { value: 'pie', label: 'Pie Chart' },
  { value: 'donut', label: 'Donut Chart' },
  { value: 'scatter', label: 'Scatter Plot' },
  { value: 'radar', label: 'Radar Chart' },
  { value: 'funnel', label: 'Funnel Chart' },
  { value: 'waterfall', label: 'Waterfall Chart' },
];

const DEFAULT_SERIES_COLORS = [
  '#181a1f',
  '#3b4be0',
  '#15803d',
  '#b45309',
  '#be123c',
  '#0891b2',
];

interface WorkspaceTableSource {
  id: string;
  label: string;
  category: 'Plan' | 'Atlas';
  buildChartData: () => DeckChartData;
}

function extractWorkspaceTableSources(allScenes: SceneDocument[] = []): WorkspaceTableSource[] {
  const sources: WorkspaceTableSource[] = [];

  for (const scene of allScenes) {
    if (!scene || scene.isTrashed) continue;
    const sd = scene.studioData as Record<string, unknown> | undefined;
    if (!sd || typeof sd !== 'object') continue;

    // Plan studio table extraction (pure data inspection, zero cross-studio imports)
    const plan = sd.plan as
      | {
          items?: Array<{
            status?: string;
            points?: number;
            effortPoints?: number;
            squadId?: string;
            priority?: string;
          }>;
          squads?: Array<{ id?: string; name?: string }>;
        }
      | undefined;

    if (plan && Array.isArray(plan.items) && plan.items.length > 0) {
      const items = plan.items;
      const squads = Array.isArray(plan.squads) ? plan.squads : [];

      sources.push({
        id: `plan_status_${scene.id}`,
        label: `Plan · ${scene.title} (Items & Points by Status)`,
        category: 'Plan',
        buildChartData: () => {
          const order = ['backlog', 'planned', 'in_progress', 'review', 'shipped'];
          const labels: Record<string, string> = {
            backlog: 'Backlog',
            planned: 'Planned',
            in_progress: 'In Progress',
            review: 'Review',
            shipped: 'Shipped',
          };
          const rows = order.map((st) => {
            const matching = items.filter((it) => it.status === st);
            const pts = matching.reduce(
              (sum, it) => sum + (Number(it.points ?? it.effortPoints) || 0),
              0
            );
            return {
              label: labels[st] || st,
              values: [matching.length, pts],
            };
          });
          return {
            chartType: 'bar',
            unit: '',
            seriesNames: ['Work Items', 'Story Points'],
            rows,
            showLegend: true,
            showLabels: true,
          };
        },
      });

      if (squads.length > 0) {
        sources.push({
          id: `plan_squads_${scene.id}`,
          label: `Plan · ${scene.title} (Points by Squad)`,
          category: 'Plan',
          buildChartData: () => ({
            chartType: 'stacked_bar',
            unit: 'pts',
            seriesNames: ['Active Pts', 'Shipped Pts'],
            rows: squads.map((sq, idx) => {
              const sqItems = items.filter((it) => it.squadId === sq.id);
              const shipped = sqItems
                .filter((it) => it.status === 'shipped')
                .reduce((s, it) => s + (Number(it.points ?? it.effortPoints) || 0), 0);
              const active = sqItems
                .filter((it) => it.status !== 'shipped')
                .reduce((s, it) => s + (Number(it.points ?? it.effortPoints) || 0), 0);
              return {
                label: sq.name || `Squad ${idx + 1}`,
                values: [active, shipped],
              };
            }),
            showLegend: true,
            showLabels: true,
          }),
        });
      }
    }

    // Atlas studio table extraction (pure data inspection, zero cross-studio imports)
    const atlas = sd.atlas as
      | {
          nodes?: Array<{
            id?: string;
            title?: string;
            status?: string;
            isDecisionOption?: boolean;
            scores?: Record<string, number>;
          }>;
          criteria?: Array<{ id?: string; name?: string; weight?: number }>;
        }
      | undefined;

    if (atlas && Array.isArray(atlas.nodes) && atlas.nodes.length > 0) {
      const nodes = atlas.nodes;
      const criteria = Array.isArray(atlas.criteria) ? atlas.criteria : [];
      const options = nodes.filter(
        (n) => n.isDecisionOption || (n.scores && Object.keys(n.scores).length > 0)
      );

      if (options.length > 0 && criteria.length > 0) {
        sources.push({
          id: `atlas_matrix_${scene.id}`,
          label: `Atlas · ${scene.title} (Decision Matrix)`,
          category: 'Atlas',
          buildChartData: () => ({
            chartType: 'radar',
            unit: '/5',
            seriesNames: options.slice(0, 4).map((o, idx) => o.title || `Option ${idx + 1}`),
            rows: criteria.slice(0, 8).map((crit, cIdx) => ({
              label: crit.name || `Criterion ${cIdx + 1}`,
              values: options
                .slice(0, 4)
                .map((opt) => Number(opt.scores?.[crit.id || ''] ?? 0)),
            })),
            showLegend: true,
            showLabels: true,
          }),
        });
      }

      sources.push({
        id: `atlas_status_${scene.id}`,
        label: `Atlas · ${scene.title} (Nodes by Status)`,
        category: 'Atlas',
        buildChartData: () => {
          const statuses = ['exploring', 'aligned', 'decided', 'parked'];
          return {
            chartType: 'donut',
            unit: 'nodes',
            seriesNames: ['Nodes'],
            rows: statuses.map((st) => ({
              label: st.charAt(0).toUpperCase() + st.slice(1),
              values: [nodes.filter((n) => (n.status || 'exploring') === st).length],
            })),
            showLegend: true,
            showLabels: true,
          };
        },
      });
    }
  }

  return sources;
}

function cloneChartData(data: DeckChartData): DeckChartData {
  const seriesNames = data.seriesNames?.length ? [...data.seriesNames] : ['Series 1'];
  const rows = (data.rows || []).map((r) => ({
    label: r.label ?? '',
    values: seriesNames.map((_, i) => Number(r.values?.[i] ?? 0)),
  }));
  const seriesColors = seriesNames.map(
    (_, i) => data.seriesColors?.[i] || DEFAULT_SERIES_COLORS[i % DEFAULT_SERIES_COLORS.length]
  );
  return {
    chartType: data.chartType || 'bar',
    unit: data.unit ?? '',
    seriesNames,
    rows,
    seriesColors,
    showLegend: data.showLegend !== false,
    showLabels: data.showLabels !== false,
  };
}

export function DeckChartDataModal({
  open,
  onOpenChange,
  chartData,
  allScenes = [],
  onApply,
}: DeckChartDataModalProps) {
  const [draft, setDraft] = useState<DeckChartData>(() => cloneChartData(chartData));
  const [formulaDrafts, setFormulaDrafts] = useState<Record<string, string>>({});
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [workbook, setWorkbook] = useState<ParsedXlsxWorkbook | null>(null);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState('0');
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(cloneChartData(chartData));
      setFormulaDrafts({});
      setFormulaError(null);
      setWorkbook(null);
      setSelectedSheetIdx('0');
      setImportError(null);
    }
  }, [open, chartData]);

  const workspaceSources = useMemo(
    () => extractWorkspaceTableSources(allScenes),
    [allScenes]
  );

  const handleUpdateSeriesName = (sIdx: number, name: string) => {
    setDraft((prev) => ({
      ...prev,
      seriesNames: prev.seriesNames.map((n, i) => (i === sIdx ? name : n)),
    }));
  };

  const handleUpdateSeriesColor = (sIdx: number, hex: string) => {
    setDraft((prev) => {
      const nextCols = prev.seriesNames.map(
        (_, i) => prev.seriesColors?.[i] || DEFAULT_SERIES_COLORS[i % DEFAULT_SERIES_COLORS.length]
      );
      nextCols[sIdx] = hex;
      return { ...prev, seriesColors: nextCols };
    });
  };

  const handleUpdateRowLabel = (rIdx: number, label: string) => {
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r, i) => (i === rIdx ? { ...r, label } : r)),
    }));
  };

  const handleUpdateCellValue = (rIdx: number, sIdx: number, raw: string) => {
    const key = `${rIdx}:${sIdx}`;
    setFormulaDrafts((prev) => ({ ...prev, [key]: raw }));
    const trimmed = raw.trim();
    if (trimmed === '') {
      setFormulaError(null);
      setDraft((prev) => ({
        ...prev,
        rows: prev.rows.map((r, i) => {
          if (i !== rIdx) return r;
          const nextVals = [...r.values];
          nextVals[sIdx] = 0;
          return { ...r, values: nextVals };
        }),
      }));
      return;
    }
    if (trimmed.startsWith('=')) {
      const rowMap: Record<string, number> = {};
      draft.rows[rIdx]?.values.forEach((v, vi) => {
        rowMap[`C${vi + 1}`] = v;
      });
      const evaluated = evaluateSafeFormula(trimmed, rowMap);
      if (evaluated === null) {
        setFormulaError(`Formula "${trimmed}" is incomplete or unsupported (try =SUM(10,20), =AVG(C1,C2), =PCT(25,100), =CAGR(10,20,2)).`);
        return;
      }
      setFormulaError(null);
      setDraft((prev) => ({
        ...prev,
        rows: prev.rows.map((r, i) => {
          if (i !== rIdx) return r;
          const nextVals = [...r.values];
          nextVals[sIdx] = evaluated;
          return { ...r, values: nextVals };
        }),
      }));
      return;
    }
    const num = Number(trimmed);
    setFormulaError(null);
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r, i) => {
        if (i !== rIdx) return r;
        const nextVals = [...r.values];
        nextVals[sIdx] = Number.isFinite(num) ? num : 0;
        return { ...r, values: nextVals };
      }),
    }));
  };

  const handleAddRow = () => {
    setDraft((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          label: `Item ${prev.rows.length + 1}`,
          values: prev.seriesNames.map(() => 0),
        },
      ],
    }));
  };

  const handleRemoveRow = (rIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== rIdx),
    }));
  };

  const handleAddSeries = () => {
    setDraft((prev) => {
      const idx = prev.seriesNames.length;
      const nextCols = [
        ...(prev.seriesColors || []),
        DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length],
      ];
      return {
        ...prev,
        seriesNames: [...prev.seriesNames, `Series ${idx + 1}`],
        seriesColors: nextCols,
        rows: prev.rows.map((r) => ({ ...r, values: [...r.values, 0] })),
      };
    });
  };

  const handleRemoveSeries = (sIdx: number) => {
    if (draft.seriesNames.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      seriesNames: prev.seriesNames.filter((_, i) => i !== sIdx),
      seriesColors: prev.seriesColors?.filter((_, i) => i !== sIdx),
      rows: prev.rows.map((r) => ({
        ...r,
        values: r.values.filter((_, i) => i !== sIdx),
      })),
    }));
  };

  const handleFileUpload = async (file: File) => {
    setImporting(true);
    setImportError(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.csv') || file.type === 'text/csv') {
        const text = await file.text();
        const parsed = parseChartCsv(text, draft.chartType);
        if (!parsed.rows.length) {
          throw new Error('CSV file had no data rows.');
        }
        setWorkbook(null);
        setDraft((prev) => ({
          ...cloneChartData(parsed),
          chartType: prev.chartType,
          unit: prev.unit,
          showLegend: prev.showLegend,
          showLabels: prev.showLabels,
        }));
      } else {
        const buf = await file.arrayBuffer();
        const wb = parseXlsxBytesToTables(new Uint8Array(buf));
        if (!wb.sheets.length) {
          throw new Error('No worksheets found inside the Excel (.xlsx) file.');
        }
        setWorkbook(wb);
        setSelectedSheetIdx('0');
        const chartFromSheet = xlsxSheetToChartData(wb.sheets[0]);
        setDraft((prev) => ({
          ...cloneChartData(chartFromSheet),
          chartType: prev.chartType,
          unit: prev.unit,
          showLegend: prev.showLegend,
          showLabels: prev.showLabels,
        }));
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Could not parse spreadsheet file.'
      );
    } finally {
      setImporting(false);
    }
  };

  const handleSelectWorkbookSheet = (idxStr: string) => {
    setSelectedSheetIdx(idxStr);
    const sheet = workbook?.sheets[Number(idxStr)];
    if (!sheet) return;
    const chartFromSheet = xlsxSheetToChartData(sheet);
    setDraft((prev) => ({
      ...cloneChartData(chartFromSheet),
      chartType: prev.chartType,
      unit: prev.unit,
      showLegend: prev.showLegend,
      showLabels: prev.showLabels,
    }));
  };

  const handleBindWorkspaceSource = (sourceId: string) => {
    setSelectedSourceId(sourceId);
    const src = workspaceSources.find((s) => s.id === sourceId);
    if (!src) return;
    setImportError(null);
    setDraft((prev) => ({
      ...cloneChartData(src.buildChartData()),
      unit: prev.unit || src.buildChartData().unit,
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        data-testid="deck-chart-data-modal"
        aria-labelledby="deck-chart-data-title"
      >
        <DialogHeader>
          <DialogTitle id="deck-chart-data-title">Edit Chart Data</DialogTitle>
          <DialogDescription>
            Edit spreadsheet values directly, import an .xlsx or .csv file, or bind live data from Plan &amp; Atlas boards.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {/* Top Controls Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <Field label="Chart type">
              <VelumSelect
                testId="deck-chart-modal-type"
                ariaLabel="Chart type"
                value={draft.chartType}
                options={CHART_TYPE_OPTIONS}
                onChange={(v) =>
                  setDraft((prev) => ({ ...prev, chartType: v as DeckChartType }))
                }
              />
            </Field>
            <Field label="Unit suffix" hint="Optional (e.g. $K, %, ms)">
              <Input
                aria-label="Unit suffix"
                value={draft.unit || ''}
                placeholder="e.g. $K"
                onChange={(e) => setDraft((prev) => ({ ...prev, unit: e.target.value }))}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-4 pb-2">
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--velum-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showLegend !== false}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showLegend: e.target.checked }))
                  }
                  className="accent-[var(--velum-accent-brand)]"
                />
                <span>Show legend</span>
              </label>
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--velum-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showLabels !== false}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showLabels: e.target.checked }))
                  }
                  className="accent-[var(--velum-accent-brand)]"
                />
                <span>Show labels</span>
              </label>
            </div>
          </div>

          {/* Import (.xlsx / .csv) & Live Plan/Atlas Binding */}
          <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleFileUpload(f);
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  loading={importing}
                  data-testid="deck-chart-import-xlsx-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import .xlsx / .csv</span>
                </Button>

                {workbook && workbook.sheets.length > 1 && (
                  <div className="w-44">
                    <VelumSelect
                      ariaLabel="Select worksheet"
                      value={selectedSheetIdx}
                      options={workbook.sheets.map((s, idx) => ({
                        value: String(idx),
                        label: s.name,
                      }))}
                      onChange={handleSelectWorkbookSheet}
                      compact
                    />
                  </div>
                )}
              </div>

              {workspaceSources.length > 0 && (
                <div className="flex items-center gap-2 min-w-0 flex-1 sm:max-w-xs justify-end">
                  <Database className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <VelumSelect
                      testId="deck-chart-bind-workspace-select"
                      ariaLabel="Bind live Plan or Atlas table"
                      value={selectedSourceId}
                      placeholder="Bind Plan / Atlas table…"
                      options={workspaceSources.map((s) => ({
                        value: s.id,
                        label: s.label,
                      }))}
                      onChange={handleBindWorkspaceSource}
                      compact
                      align="right"
                    />
                  </div>
                </div>
              )}
            </div>

            {importError && (
              <ErrorState
                compact
                title="Spreadsheet import failed"
                message={importError}
                onRetry={() => fileInputRef.current?.click()}
              />
            )}
          </div>

          {/* Interactive Spreadsheet Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                <span>Data grid</span>
                <span className="font-normal text-[var(--velum-ink-muted)] tabular-nums">
                  ({draft.rows.length} rows × {draft.seriesNames.length} series)
                </span>
                <span className="hidden sm:inline font-mono text-[11px] font-normal px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]">
                  =SUM · =AVG · =PCT · =CAGR
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="xs" onClick={handleAddSeries}>
                  <Plus className="w-3 h-3" />
                  <span>Add series</span>
                </Button>
                <Button variant="secondary" size="xs" onClick={handleAddRow}>
                  <Plus className="w-3 h-3" />
                  <span>Add row</span>
                </Button>
              </div>
            </div>

            {formulaError && (
              <p role="alert" className="text-[11.5px] text-[var(--velum-danger)]">
                {formulaError}
              </p>
            )}

            {draft.rows.length === 0 ? (
              <EmptyState
                compact
                title="No chart rows"
                description="Add a row or import a spreadsheet to populate this chart."
                actionLabel="Add first row"
                onAction={handleAddRow}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[140px]">Category</TableHead>
                    {draft.seriesNames.map((sName, sIdx) => {
                      const colorHex =
                        draft.seriesColors?.[sIdx] ||
                        DEFAULT_SERIES_COLORS[sIdx % DEFAULT_SERIES_COLORS.length];
                      return (
                        <TableHead key={`series-h-${sIdx}`} className="min-w-[140px]">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              aria-label={`Color for ${sName}`}
                              value={colorHex}
                              onChange={(e) => handleUpdateSeriesColor(sIdx, e.target.value)}
                              className="h-5 w-5 rounded border border-[var(--velum-border)] bg-transparent p-0 cursor-pointer shrink-0"
                            />
                            <input
                              type="text"
                              aria-label={`Series ${sIdx + 1} name`}
                              value={sName}
                              onChange={(e) => handleUpdateSeriesName(sIdx, e.target.value)}
                              className="w-full min-w-0 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] font-semibold text-[var(--velum-ink)] normal-case tracking-normal focus:outline-none focus:border-[var(--velum-accent-brand)]"
                            />
                            {draft.seriesNames.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove series ${sName}`}
                                onClick={() => handleRemoveSeries(sIdx)}
                                className="h-6 w-6 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </TableHead>
                      );
                    })}
                    <TableHead className="w-10 text-right"> </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {draft.rows.map((row, rIdx) => (
                    <TableRow key={`row-${rIdx}`}>
                      <TableCell>
                        <input
                          type="text"
                          aria-label={`Category row ${rIdx + 1}`}
                          value={row.label}
                          onChange={(e) => handleUpdateRowLabel(rIdx, e.target.value)}
                          className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12.5px] font-medium text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                        />
                      </TableCell>
                      {draft.seriesNames.map((sName, sIdx) => {
                        const cellKey = `${rIdx}:${sIdx}`;
                        const cellRaw = formulaDrafts[cellKey];
                        return (
                        <TableCell key={`cell-${rIdx}-${sIdx}`} numeric>
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`${row.label || `Row ${rIdx + 1}`} ${sName}`}
                            value={cellRaw !== undefined ? cellRaw : String(row.values[sIdx] ?? 0)}
                            onChange={(e) =>
                              handleUpdateCellValue(rIdx, sIdx, e.target.value)
                            }
                            onBlur={() => {
                              if (cellRaw?.trim().startsWith('=')) {
                                setFormulaDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[cellKey];
                                  return next;
                                });
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && cellRaw?.trim().startsWith('=')) {
                                e.preventDefault();
                                setFormulaDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[cellKey];
                                  return next;
                                });
                              }
                            }}
                            className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-right tabular-nums text-[12.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                          />
                        </TableCell>
                        );
                      })}
                      <TableCell className="text-right">
                        <button
                          type="button"
                          aria-label={`Delete row ${row.label || rIdx + 1}`}
                          disabled={draft.rows.length <= 1}
                          onClick={() => handleRemoveRow(rIdx)}
                          className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 disabled:opacity-35 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            data-testid="deck-chart-modal-apply-btn"
            onClick={() => {
              onApply(draft);
              onOpenChange(false);
            }}
          >
            Apply chart data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
