import React, { useMemo, useRef, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  ArchitectureModelKind,
  ArchitectureModelRecord,
  extractArchitectureModels,
  summarizeModelCounts,
} from '../../utils/architectGovernanceEngine';
import {
  ConditionalFormatRule,
  DEFAULT_CONDITIONAL_RULES,
  SAMPLE_TELEMETRY_CSV,
  applyDataLinkAndFormatting,
  exportArchitectureModelsToCsv,
  exportArchitectureModelsToJson,
  parseTelemetryDataInput,
} from '../../utils/architectDataLinkEngine';
import { classifyColumnSensitivity, extractDataDictionaryRows } from '../../utils/schemaEngine';
import {
  IconDatabase,
  IconDownload,
  IconFlowGraph,
  IconSearch,
  IconSpark,
  IconUpload,
} from '../icons/VelumIcons';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components/ui';

interface ArchitectModelsViewProps {
  boardTitle?: string;
  elements: ExcalidrawElement[];
  onPatchElement: (
    elementId: string,
    patch: Partial<ExcalidrawElement>,
    historyLabel?: string
  ) => void;
  onApplyDataLinkElements?: (nextElements: ExcalidrawElement[], summary: string) => void;
  onJumpToMap: (elementId: string) => void;
  onLoadSample?: () => void;
}

const STATUS_OPTIONS: Array<{
  value: ArchitectureModelRecord['status'];
  label: string;
  toneClass: string;
}> = [
  { value: 'production', label: 'Production', toneClass: 'text-emerald-600 dark:text-emerald-400' },
  { value: 'healthy', label: 'Healthy', toneClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'staging', label: 'Staging', toneClass: 'text-amber-600 dark:text-amber-400' },
  { value: 'degraded', label: 'Degraded', toneClass: 'text-rose-600 dark:text-rose-400' },
];

export function ArchitectModelsView({
  boardTitle = 'Architecture Board',
  elements,
  onPatchElement,
  onApplyDataLinkElements,
  onJumpToMap,
  onLoadSample,
}: ArchitectModelsViewProps) {
  const [viewMode, setViewMode] = useState<'registry' | 'dictionary'>('registry');
  const [dictSearchQuery, setDictSearchQuery] = useState('');
  const [onlySensitiveCols, setOnlySensitiveCols] = useState(false);
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [batchOwner, setBatchOwner] = useState('');
  const [batchSla, setBatchSla] = useState('');
  const [batchStatus, setBatchStatus] = useState<'' | ArchitectureModelRecord['status']>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ArchitectureModelKind>('all');
  const [showDataLinkPanel, setShowDataLinkPanel] = useState(false);
  const [telemetryInput, setTelemetryInput] = useState('');
  const [rules, setRules] = useState<ConditionalFormatRule[]>(DEFAULT_CONDITIONAL_RULES);
  const [dataLinkStatus, setDataLinkStatus] = useState<{
    tone: 'ok' | 'error';
    message: string;
  } | null>(null);
  const dataLinkFileRef = useRef<HTMLInputElement | null>(null);

  const models = useMemo(() => extractArchitectureModels(elements), [elements]);
  const dictionaryRows = useMemo(
    () =>
      extractDataDictionaryRows(elements).map((r) => ({
        ...r,
        sensitivity: classifyColumnSensitivity(r.columnName),
      })),
    [elements]
  );
  const sensitiveColCount = useMemo(
    () => dictionaryRows.filter((r) => r.sensitivity !== null).length,
    [dictionaryRows]
  );
  const filteredDictionaryRows = useMemo(() => {
    const q = dictSearchQuery.trim().toLowerCase();
    return dictionaryRows.filter((r) => {
      if (onlySensitiveCols && !r.sensitivity) return false;
      if (!q) return true;
      return (
        r.tableName.toLowerCase().includes(q) ||
        r.columnName.toLowerCase().includes(q) ||
        r.dataType.toLowerCase().includes(q) ||
        r.constraint.toLowerCase().includes(q) ||
        (r.sensitivity && r.sensitivity.toLowerCase().includes(q)) ||
        (r.referencesTarget && r.referencesTarget.toLowerCase().includes(q))
      );
    });
  }, [dictionaryRows, dictSearchQuery, onlySensitiveCols]);
  const countsByKind = useMemo(() => summarizeModelCounts(models), [models]);

  const elementById = useMemo(() => {
    const map = new Map<string, ExcalidrawElement>();
    for (const el of elements) map.set(el.id, el);
    return map;
  }, [elements]);

  const downloadTextFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const slug = (boardTitle || 'architecture')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const handleExportCsv = () => {
    const csv = exportArchitectureModelsToCsv(elements);
    downloadTextFile(csv, `${slug || 'architecture'}-service-registry.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    const json = exportArchitectureModelsToJson(elements, boardTitle);
    downloadTextFile(json, `${slug || 'architecture'}-service-registry.json`, 'application/json');
  };

  const handleApplyDataLink = () => {
    const raw = telemetryInput.trim();
    if (!raw) {
      setDataLinkStatus({
        tone: 'error',
        message: 'Paste CSV or JSON telemetry rows (or click Load Sample Telemetry) before binding.',
      });
      return;
    }
    let rows;
    try {
      rows = parseTelemetryDataInput(raw);
    } catch {
      setDataLinkStatus({
        tone: 'error',
        message: 'Invalid JSON or CSV syntax. Check quotes and brackets and try again.',
      });
      return;
    }
    if (rows.length === 0) {
      setDataLinkStatus({
        tone: 'error',
        message: 'Could not parse any rows. Provide valid CSV headers or a JSON array of service objects.',
      });
      return;
    }
    const result = applyDataLinkAndFormatting(elements, rows, rules);
    if (result.matchedCount === 0) {
      setDataLinkStatus({
        tone: 'error',
        message: `Parsed ${rows.length} rows, but none matched active canvas node names. Check the "name" column against your service labels.`,
      });
      return;
    }
    const summary = `Bound ${result.matchedCount} service${result.matchedCount === 1 ? '' : 's'} · formatted ${result.formattedCount} node${result.formattedCount === 1 ? '' : 's'}`;
    if (onApplyDataLinkElements) {
      onApplyDataLinkElements(result.elements, summary);
    } else {
      result.elements.forEach((nextEl) => {
        const prev = elementById.get(nextEl.id);
        if (prev && prev.version !== nextEl.version) {
          onPatchElement(nextEl.id, nextEl, 'Bind Telemetry Data');
        }
      });
    }
    const unmatchedSuffix =
      result.unmatchedRowNames.length > 0
        ? ` (${result.unmatchedRowNames.length} unmatched row${result.unmatchedRowNames.length === 1 ? '' : 's'})`
        : '';
    setDataLinkStatus({
      tone: 'ok',
      message: `${summary}${unmatchedSuffix}`,
    });
  };

  const connectorCount = useMemo(
    () =>
      elements.filter(
        (e) => !e.isDeleted && !e.isHidden && (e.type === 'arrow' || e.type === 'line')
      ).length,
    [elements]
  );

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return models.filter((m) => {
      if (kindFilter !== 'all' && m.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.kind.toLowerCase().includes(q) ||
        m.technology.toLowerCase().includes(q) ||
        m.owner.toLowerCase().includes(q) ||
        m.roleLayer.toLowerCase().includes(q)
      );
    });
  }, [models, searchQuery, kindFilter]);

  const tier1Count = useMemo(
    () => models.filter((m) => m.criticality === 'Tier 1').length,
    [models]
  );
  const datastoreCount = useMemo(
    () =>
      models.filter(
        (m) =>
          m.kind === 'Datastore' ||
          m.kind === 'Cache' ||
          m.kind === 'Event Bus' ||
          m.kind === 'Storage' ||
          m.kind === 'ERD Table'
      ).length,
    [models]
  );
  const boundaryCount = useMemo(
    () => models.filter((m) => m.kind === 'Boundary').length,
    [models]
  );

  return (
    <div
      data-testid="architect-models-view"
      className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas)] text-[var(--velum-ink)]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-5">
        {/* Header & Metrics */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--velum-border)] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
              <IconDatabase className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
              <span>Architecture Asset Inventory</span>
            </div>
            <h2 className="text-[20px] font-bold tracking-[-0.02em]">
              System Models &amp; Service Registry
            </h2>
            <p className="text-[12.5px] text-[var(--velum-ink-secondary)]">
              Live inventory extracted from your active Map. Edit runtime stack specs, team ownership, or deployment status directly and jump back to any component.
            </p>
            <div className="pt-1.5 inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
              <button
                type="button"
                data-testid="models-tab-registry"
                onClick={() => setViewMode('registry')}
                className={`h-7 px-3 rounded-[6px] text-[11.5px] font-semibold cursor-pointer transition-colors ${
                  viewMode === 'registry'
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Service Registry ({models.length})
              </button>
              <button
                type="button"
                data-testid="models-tab-dictionary"
                onClick={() => setViewMode('dictionary')}
                className={`h-7 px-3 rounded-[6px] text-[11.5px] font-semibold cursor-pointer transition-colors ${
                  viewMode === 'dictionary'
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Data Dictionary ({dictionaryRows.length} cols)
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="architect-datalink-toggle-btn"
              onClick={() => setShowDataLinkPanel((v) => !v)}
              className={`h-8 px-3 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                showDataLinkPanel
                  ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                  : 'border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:opacity-90'
              }`}
            >
              <IconSpark className="w-3.5 h-3.5" />
              <span>Live Data Link</span>
            </button>
            <button
              type="button"
              data-testid="architect-export-models-csv"
              disabled={models.length === 0}
              onClick={handleExportCsv}
              className="h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-40 cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              data-testid="architect-export-models-json"
              disabled={models.length === 0}
              onClick={handleExportJson}
              className="h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-40 cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            {models.length === 0 && onLoadSample && (
              <button
                type="button"
                onClick={onLoadSample}
                className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Load Sample Topology
              </button>
            )}
          </div>
        </div>

        {/* Live Data Linking & Conditional Formatting Drawer */}
        {showDataLinkPanel && (
          <div
            data-testid="architect-datalink-panel"
            className="rounded-[8px] border border-[var(--velum-accent)]/35 bg-[var(--velum-surface)] p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[13.5px] font-bold text-[var(--velum-ink)]">
                  Live Telemetry Data Linking &amp; Conditional Formatting
                </h3>
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-0.5">
                  Import CSV or JSON metrics (owner, SLA, P99 latency, monthly cost, status) to bind live telemetry onto matching diagram nodes and auto-highlight SLO breaches.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="architect-datalink-sample-btn"
                  onClick={() => {
                    setTelemetryInput(SAMPLE_TELEMETRY_CSV);
                    setDataLinkStatus(null);
                  }}
                  className="h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer"
                >
                  Load Sample Telemetry
                </button>
                <button
                  type="button"
                  onClick={() => dataLinkFileRef.current?.click()}
                  className="h-7.5 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <IconUpload className="w-3 h-3" />
                  <span>Upload CSV / JSON</span>
                </button>
                <input
                  ref={dataLinkFileRef}
                  type="file"
                  accept=".csv,.json,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const txt = await f.text();
                      setTelemetryInput(txt);
                      setDataLinkStatus(null);
                    }
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="architect-telemetry-input"
                  className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]"
                >
                  Telemetry Source (CSV or JSON Array)
                </label>
                <textarea
                  id="architect-telemetry-input"
                  data-testid="architect-datalink-textarea"
                  value={telemetryInput}
                  onChange={(e) => setTelemetryInput(e.target.value)}
                  rows={6}
                  spellCheck={false}
                  placeholder={`name,owner,sla,p99_ms,monthly_cost,status\nAPI Gateway,Edge Team,99.99%,42,1450,production`}
                  className="w-full rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-canvas)] p-2.5 font-mono text-[11px] leading-relaxed text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                  Conditional Formatting Rules
                </div>
                <div className="space-y-1.5">
                  {rules.map((rule) => (
                    <label
                      key={rule.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 hover:bg-[var(--velum-surface-muted)]/75 cursor-pointer text-[11.5px]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <CalqueCheckbox
                          checked={rule.enabled}
                          onChange={() =>
                            setRules((prev) =>
                              prev.map((r) =>
                                r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                              )
                            )
                          }
                          ariaLabel={`Toggle rule ${rule.label || rule.id}`}
                        />
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border"
                          style={{
                            backgroundColor: rule.backgroundColor,
                            borderColor: rule.strokeColor,
                          }}
                        />
                        <span className="font-medium text-[var(--velum-ink)] truncate">
                          {rule.label}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                        {rule.badgeText}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {dataLinkStatus && dataLinkStatus.tone === 'error' && (
              <ErrorState
                compact
                title="Telemetry bind issue"
                message={dataLinkStatus.message}
                onRetry={handleApplyDataLink}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--velum-border)]">
              <div className="text-[11.5px] min-h-[18px]">
                {dataLinkStatus && dataLinkStatus.tone === 'ok' && (
                  <span
                    role="status"
                    data-testid="architect-datalink-status"
                    className="text-emerald-700 dark:text-emerald-400 font-semibold"
                  >
                    {dataLinkStatus.message}
                  </span>
                )}
              </div>
              <button
                type="button"
                data-testid="architect-datalink-apply-btn"
                onClick={handleApplyDataLink}
                className="h-8 px-4 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer transition-colors"
              >
                Bind &amp; Format Canvas
              </button>
            </div>
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Total Assets', value: models.length },
            { label: 'Tier 1 Services', value: tier1Count },
            { label: 'Data & Queues', value: datastoreCount },
            { label: 'Trust Boundaries', value: boundaryCount },
            { label: 'Data Flows', value: connectorCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-3.5 py-2.5"
            >
              <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                {stat.label}
              </div>
              <div className="font-mono-tabular text-[19px] font-bold text-[var(--velum-ink)] mt-0.5">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {viewMode === 'dictionary' ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 flex-wrap text-[12px] text-[var(--velum-ink-secondary)]">
                <span>
                  Showing <span className="font-mono-tabular font-semibold text-[var(--velum-ink)]">{filteredDictionaryRows.length}</span> of {dictionaryRows.length} columns across ERD tables on canvas.
                </span>
                {sensitiveColCount > 0 && (
                  <button
                    type="button"
                    data-testid="architect-dict-sensitive-filter"
                    onClick={() => setOnlySensitiveCols((v) => !v)}
                    className={`h-6 px-2 rounded-[6px] border text-[11px] font-semibold cursor-pointer ${
                      onlySensitiveCols
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    Sensitive ({sensitiveColCount})
                  </button>
                )}
              </div>
              <div className="relative w-full sm:w-72 shrink-0">
                <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="architect-dictionary-search"
                  aria-label="Filter data dictionary columns and tables"
                  value={dictSearchQuery}
                  onChange={(e) => setDictSearchQuery(e.target.value)}
                  placeholder="Filter column, table, PII/PCI, or FK..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </div>
            </div>

            <div data-testid="architect-dictionary-table">
              {filteredDictionaryRows.length === 0 ? (
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4">
                  <EmptyState
                    compact
                    title={dictionaryRows.length === 0 ? 'No ERD columns indexed yet' : 'No matching columns'}
                    description={
                      dictionaryRows.length === 0
                        ? 'Place an ERD Table stencil or compile SQL DDL / Prisma from Code & Schema to inspect columns, constraints, and foreign-key targets here.'
                        : 'Adjust or clear your column/sensitivity filter to view indexed table fields.'
                    }
                    actionLabel={dictionaryRows.length > 0 ? 'Reset Filters' : undefined}
                    onAction={
                      dictionaryRows.length > 0
                        ? () => {
                            setDictSearchQuery('');
                            setOnlySensitiveCols(false);
                          }
                        : undefined
                    }
                  />
                </div>
              ) : (
                <Table wrapperClassName="rounded-[8px]" className="text-[12px]">
                  <TableHeader className="bg-[var(--velum-surface-muted)]/60 text-[11px] tracking-[0.06em]">
                    <TableRow>
                      <TableHead className="py-2.5 px-3.5 h-auto">Table</TableHead>
                      <TableHead className="py-2.5 px-3 h-auto">Column</TableHead>
                      <TableHead className="py-2.5 px-3 h-auto">Data Type</TableHead>
                      <TableHead className="py-2.5 px-3 h-auto">Constraints</TableHead>
                      <TableHead className="py-2.5 px-3 h-auto">Sensitivity</TableHead>
                      <TableHead className="py-2.5 px-3 h-auto">References</TableHead>
                      <TableHead numeric className="py-2.5 px-3.5 h-auto">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDictionaryRows.map((row, idx) => (
                      <TableRow key={`${row.tableId}-${row.columnName}-${idx}`}>
                        <TableCell className="py-2.5 px-3.5 min-h-0 font-semibold text-[var(--velum-ink)]">
                          {row.tableName}
                        </TableCell>
                        <TableCell className="py-2.5 px-3 min-h-0 font-mono text-[11.5px] text-[var(--velum-ink)]">
                          {row.columnName}
                        </TableCell>
                        <TableCell className="py-2.5 px-3 min-h-0 font-mono text-[11.5px] text-[var(--velum-ink-secondary)]">
                          {row.dataType}
                        </TableCell>
                        <TableCell className="py-2.5 px-3 min-h-0 font-mono text-[11px] font-semibold text-[var(--velum-accent)]">
                          {row.constraint}
                        </TableCell>
                        <TableCell className="py-2.5 px-3 min-h-0 whitespace-nowrap">
                          {row.sensitivity ? (
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded-[4px] font-mono text-[11px] font-bold border ${
                                row.sensitivity === 'SECRET'
                                  ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                  : row.sensitivity === 'PCI'
                                  ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                  : 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30'
                              }`}
                            >
                              {row.sensitivity}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--velum-ink-muted)]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 px-3 min-h-0 font-mono text-[11px] text-[var(--velum-ink-muted)]">
                          {row.referencesTarget || '—'}
                        </TableCell>
                        <TableCell numeric className="py-2 px-3.5 min-h-0 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onJumpToMap(row.tableId)}
                            className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <IconFlowGraph className="w-3 h-3" />
                            <span>Open on Map</span>
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        ) : (
        <>
        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setKindFilter('all')}
              className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                kindFilter === 'all'
                  ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                  : 'border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              All ({models.length})
            </button>
            {countsByKind.map((entry) => (
              <button
                key={entry.kind}
                type="button"
                onClick={() => setKindFilter(entry.kind)}
                className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium cursor-pointer transition-colors ${
                  kindFilter === entry.kind
                    ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                    : 'border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {entry.kind} ({entry.count})
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="architect-models-search"
              aria-label="Filter services, tech, or owners"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter services, tech, or owners..."
              className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
            />
          </div>
        </div>

        {/* Batch Edit Bar */}
        {selectedModelIds.length > 0 && (
          <div
            data-testid="architect-models-batch-bar"
            className="rounded-[8px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)]/35 px-3.5 py-2 flex flex-wrap items-center gap-2 text-[11.5px]"
          >
            <span className="font-semibold text-[var(--velum-ink)] shrink-0">
              {selectedModelIds.length} selected
            </span>
            <input
              type="text"
              aria-label="Batch assign owner team"
              value={batchOwner}
              onChange={(e) => setBatchOwner(e.target.value)}
              placeholder="Assign owner team..."
              className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] w-40"
            />
            <input
              type="text"
              aria-label="Batch set SLA target"
              value={batchSla}
              onChange={(e) => setBatchSla(e.target.value)}
              placeholder="SLA (e.g. 99.95%)"
              className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-mono w-32"
            />
            <select
              aria-label="Batch set status"
              value={batchStatus}
              onChange={(e) => setBatchStatus(e.target.value as '' | ArchitectureModelRecord['status'])}
              className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px]"
            >
              <option value="">Keep status</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="architect-models-batch-apply"
              onClick={() => {
                const patch: Partial<ExcalidrawElement> = {};
                if (batchOwner.trim()) patch.ownerName = batchOwner.trim();
                if (batchSla.trim()) patch.slaMetric = batchSla.trim();
                if (batchStatus) patch.healthStatus = batchStatus;
                if (Object.keys(patch).length > 0) {
                  for (const id of selectedModelIds) {
                    onPatchElement(id, patch, 'Batch update model metadata');
                  }
                }
                setBatchOwner('');
                setBatchSla('');
                setBatchStatus('');
                setSelectedModelIds([]);
              }}
              className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold cursor-pointer"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => setSelectedModelIds([])}
              className="h-7 px-2 rounded-[6px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer ml-auto"
            >
              Clear
            </button>
          </div>
        )}

        {/* Registry Table */}
        <div data-testid="architect-models-table">
          {filteredModels.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4">
              <EmptyState
                compact
                title={models.length === 0 ? 'No architecture components found' : 'No components match filter'}
                description={
                  models.length === 0
                    ? 'Switch to Maps to place C4 containers, Cloud services, Datastores, or ERD tables onto the canvas—they automatically register here.'
                    : 'Reset your search or category filter to view all registered architecture components.'
                }
                actionLabel={
                  models.length > 0
                    ? 'Reset Filters'
                    : onLoadSample
                    ? 'Load Sample Topology'
                    : undefined
                }
                onAction={
                  models.length > 0
                    ? () => {
                        setSearchQuery('');
                        setKindFilter('all');
                      }
                    : onLoadSample
                }
              />
            </div>
          ) : (
            <Table wrapperClassName="rounded-[8px]" className="text-[12px]">
              <TableHeader className="bg-[var(--velum-surface-muted)]/60 text-[11px] tracking-[0.06em]">
                <TableRow>
                  <TableHead className="py-2.5 pl-3.5 pr-1 w-8 h-auto">
                    <CalqueCheckbox
                      ariaLabel="Select all components"
                      checked={
                        filteredModels.length > 0 &&
                        filteredModels.every((m) => selectedModelIds.includes(m.elementId))
                      }
                      onChange={(next) =>
                        setSelectedModelIds(
                          next ? filteredModels.map((m) => m.elementId) : []
                        )
                      }
                    />
                  </TableHead>
                  <TableHead className="py-2.5 px-3 h-auto">Component</TableHead>
                  <TableHead className="py-2.5 px-3 h-auto">Type</TableHead>
                  <TableHead className="py-2.5 px-3 h-auto">Technology / Runtime</TableHead>
                  <TableHead className="py-2.5 px-3 h-auto">Team Owner</TableHead>
                  <TableHead className="py-2.5 px-3 h-auto">Status</TableHead>
                  <TableHead numeric className="py-2.5 px-3 h-auto">Fan In / Out</TableHead>
                  <TableHead numeric className="py-2.5 px-3.5 h-auto">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModels.map((model) => {
                  const statusTone =
                    STATUS_OPTIONS.find((o) => o.value === model.status)?.toneClass ||
                    'text-[var(--velum-ink-secondary)]';
                  const isSelected = selectedModelIds.includes(model.elementId);
                  return (
                    <TableRow
                      key={model.id}
                      data-testid={`architect-model-row-${model.elementId}`}
                      data-state={isSelected ? 'selected' : undefined}
                    >
                      <TableCell className="py-2.5 pl-3.5 pr-1 w-8 min-h-0">
                        <CalqueCheckbox
                          ariaLabel={`Select ${model.name}`}
                          checked={isSelected}
                          onChange={(next) =>
                            setSelectedModelIds((prev) =>
                              next
                                ? [...prev, model.elementId]
                                : prev.filter((id) => id !== model.elementId)
                            )
                          }
                        />
                      </TableCell>
                      <TableCell className="py-2.5 px-3 min-h-0 font-semibold text-[var(--velum-ink)] max-w-[220px]">
                        <div className="truncate">{model.name}</div>
                        {(() => {
                          const rawEl = elementById.get(model.elementId);
                          const metrics = rawEl?.dataMetrics;
                          if (!metrics || Object.keys(metrics).length === 0) return null;
                          return (
                            <div className="flex flex-wrap items-center gap-1 mt-1 tabular-nums">
                              {metrics.latencyMs !== undefined && (
                                <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] font-mono text-[11px] font-medium text-[var(--velum-ink-secondary)] tabular-nums">
                                  p99 {metrics.latencyMs}ms
                                </span>
                              )}
                              {metrics.costMonthly !== undefined && (
                                <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] font-mono text-[11px] font-medium text-[var(--velum-ink-secondary)] tabular-nums">
                                  ${metrics.costMonthly}/mo
                                </span>
                              )}
                              {metrics.sla !== undefined && (
                                <span className="px-1.5 py-0.5 rounded-[4px] bg-emerald-500/10 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                  SLA {metrics.sla}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 min-h-0 whitespace-nowrap">
                        <span className="font-mono text-[11px] text-[var(--velum-ink-secondary)]">
                          {model.kind}
                        </span>
                        <span className="ml-1.5 text-[11px] font-mono text-[var(--velum-ink-muted)]">
                          · {model.criticality}
                        </span>
                      </TableCell>
                      <TableCell className="py-2 px-3 min-h-0">
                        <input
                          type="text"
                          aria-label={`Technology for ${model.name}`}
                          value={model.technology === 'Unspecified' ? '' : model.technology}
                          placeholder="e.g. Go · gRPC"
                          onChange={(e) =>
                            onPatchElement(
                              model.elementId,
                              { subtitle: e.target.value },
                              `Update ${model.name} spec`
                            )
                          }
                          className="w-full min-w-[140px] h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/60 border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] font-mono text-[11.5px] text-[var(--velum-ink)] focus:outline-none"
                        />
                      </TableCell>
                      <TableCell className="py-2 px-3 min-h-0">
                        <input
                          type="text"
                          aria-label={`Owner for ${model.name}`}
                          value={model.owner}
                          placeholder="Owner team"
                          onChange={(e) =>
                            onPatchElement(
                              model.elementId,
                              { ownerName: e.target.value },
                              `Assign ${model.name} owner`
                            )
                          }
                          className="w-full min-w-[120px] h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)]/60 border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink)] focus:outline-none"
                        />
                      </TableCell>
                      <TableCell className="py-2 px-3 min-h-0 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${model.name}`}
                          value={model.status}
                          onChange={(e) =>
                            onPatchElement(
                              model.elementId,
                              {
                                healthStatus: e.target.value as ArchitectureModelRecord['status'],
                              },
                              `Set ${model.name} status`
                            )
                          }
                          className={`h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11.5px] font-semibold focus:outline-none focus:border-[var(--velum-accent)] cursor-pointer ${statusTone}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell numeric className="py-2.5 px-3 min-h-0 text-[11px]">
                        <span className="text-[var(--velum-ink-secondary)]" title="Incoming dependencies">
                          ↓{model.fanIn}
                        </span>
                        <span className="mx-1 text-[var(--velum-ink-muted)]">/</span>
                        <span className="text-[var(--velum-ink-secondary)]" title="Outgoing dependencies">
                          ↑{model.fanOut}
                        </span>
                      </TableCell>
                      <TableCell numeric className="py-2 px-3.5 min-h-0 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onJumpToMap(model.elementId)}
                          className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <IconFlowGraph className="w-3 h-3" />
                          <span>Open on Map</span>
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
}
