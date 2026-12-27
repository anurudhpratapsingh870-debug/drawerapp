import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileCode2,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { authorizedFetch } from '../../../services/clientAuth';
import type { ArchImportPreviewResult } from '../../../types/schemaGovernance';
import { emitCalqueToast } from '../../ui';

export type DataSourceImportFormat =
  | 'sql'
  | 'prisma'
  | 'terraform'
  | 'openapi'
  | 'csv'
  | 'json'
  | 'yaml';

const FORMAT_SAMPLES: Record<DataSourceImportFormat, { label: string; ext: string; sample: string }> = {
  sql: {
    label: 'SQL DDL',
    ext: '.sql',
    sample: `CREATE TABLE organizations (\n  id UUID PRIMARY KEY,\n  name TEXT NOT NULL,\n  plan TEXT NOT NULL\n);\n\nCREATE TABLE projects (\n  id UUID PRIMARY KEY,\n  org_id UUID REFERENCES organizations(id),\n  title TEXT NOT NULL\n);`,
  },
  prisma: {
    label: 'Prisma',
    ext: '.prisma',
    sample: `model User {\n  id    String @id @default(cuid())\n  email String @unique\n  posts Post[]\n}\n\nmodel Post {\n  id       String @id @default(cuid())\n  title    String\n  authorId String\n  author   User   @relation(fields: [authorId], references: [id])\n}`,
  },
  terraform: {
    label: 'Terraform',
    ext: '.tf',
    sample: `resource "aws_vpc" "core_vpc" {\n  cidr_block = "10.0.0.0/16"\n}\n\nresource "aws_db_instance" "orders_db" {\n  engine = "postgres"\n  instance_class = "db.r6g.large"\n}\n\nresource "aws_lambda_function" "billing_worker" {\n  runtime = "nodejs20.x"\n}`,
  },
  openapi: {
    label: 'OpenAPI',
    ext: '.json',
    sample: JSON.stringify(
      {
        openapi: '3.0.3',
        info: { title: 'Payments API', version: '1.0.0' },
        paths: {
          '/v1/charges': { post: { summary: 'Create charge' } },
          '/v1/refunds': { post: { summary: 'Refund charge' } },
        },
      },
      null,
      2
    ),
  },
  csv: {
    label: 'CSV',
    ext: '.csv',
    sample: `name,kind,owner,region,runtime,description\nPayments API,Service,Billing Team,us-east-1,Node 20,Processes card charges\nOrders DB,Datastore,Core Data,us-east-1,PostgreSQL 16,Primary transactional ledger\nEdge Cache,Cache,Platform,us-east-1,Redis 7,Low-latency session store`,
  },
  json: {
    label: 'JSON',
    ext: '.json',
    sample: JSON.stringify(
      [
        { name: 'Auth Gateway', kind: 'Gateway', owner: 'Identity Team', region: 'us-east-1', runtime: 'Envoy' },
        { name: 'Audit Worker', kind: 'Service', owner: 'Security', region: 'us-east-1', runtime: 'Go 1.22' },
      ],
      null,
      2
    ),
  },
  yaml: {
    label: 'YAML',
    ext: '.yaml',
    sample: `- name: Ingest API\n  kind: Gateway\n  owner: Data Platform\n  region: us-west-2\n  runtime: Go\n- name: Event Bus\n  kind: Event Bus\n  owner: Data Platform\n  region: us-west-2\n  runtime: Kafka`,
  },
};

export interface SchemaDataSourceImporterProps {
  open: boolean;
  initialFormat?: DataSourceImportFormat;
  sourceName?: string;
  onClose: () => void;
  onImported?: (count: number, totalModels: number) => void;
}

export function SchemaDataSourceImporter({
  open,
  initialFormat = 'csv',
  sourceName,
  onClose,
  onImported,
}: SchemaDataSourceImporterProps) {
  const [format, setFormat] = useState<DataSourceImportFormat>(initialFormat);
  const [content, setContent] = useState<string>(() => FORMAT_SAMPLES[initialFormat].sample);
  const [sourceLabel, setSourceLabel] = useState<string>(
    () => sourceName || `schema-import${FORMAT_SAMPLES[initialFormat].ext}`
  );
  const [preview, setPreview] = useState<ArchImportPreviewResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const meta = useMemo(() => FORMAT_SAMPLES[format], [format]);

  useEffect(() => {
    if (!open) return;
    setFormat(initialFormat);
    setContent(FORMAT_SAMPLES[initialFormat].sample);
    setSourceLabel(sourceName || `schema-import${FORMAT_SAMPLES[initialFormat].ext}`);
    setPreview(null);
    setError(null);
  }, [open, initialFormat, sourceName]);

  if (!open) return null;

  const handleSelectFormat = (next: DataSourceImportFormat) => {
    setFormat(next);
    setContent(FORMAT_SAMPLES[next].sample);
    setSourceLabel(`schema-import${FORMAT_SAMPLES[next].ext}`);
    setPreview(null);
    setError(null);
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSourceLabel(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setContent(typeof reader.result === 'string' ? reader.result : '');
      setPreview(null);
      setError(null);
    };
    reader.readAsText(file);
  };

  const runImport = async (commit: boolean) => {
    if (!content.trim()) {
      setError('Paste or upload structured schema content before importing.');
      return;
    }
    setError(null);
    if (commit) setCommitting(true);
    else setLoadingPreview(true);
    try {
      const res = await authorizedFetch('/api/schema/models/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          content,
          sourceLabel: sourceLabel.trim() || `import${meta.ext}`,
          commit,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        importedCount?: number;
        totalModels?: number;
        preview?: ArchImportPreviewResult;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || `Import failed (HTTP ${res.status}).`);
        return;
      }
      if (json.preview) setPreview(json.preview);
      if (commit) {
        const count = json.importedCount ?? 0;
        const total = json.totalModels ?? count;
        emitCalqueToast({
          title: `Imported ${count} model${count === 1 ? '' : 's'}`,
          description: `${total} canonical record${total === 1 ? '' : 's'} stored in Schema Governance.`,
          tone: 'success',
        });
        onImported?.(count, total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error calling import API.');
    } finally {
      setLoadingPreview(false);
      setCommitting(false);
    }
  };

  return (
    <div
      data-testid="schema-datasource-importer-backdrop"
      className="fixed inset-0 z-50 bg-black/40 flex justify-end"
      onClick={onClose}
    >
      <aside
        data-testid="schema-datasource-importer-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Import Data Source into Schema Models"
        className="w-full max-w-[540px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-[var(--shadow-popover)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[54px] px-5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Database className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
            <span className="text-[14px] font-semibold truncate">
              {sourceName ? `Import · ${sourceName}` : 'Import Data Source'}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close importer"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-5 space-y-4">
          <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
            Parse structured infrastructure or schema definitions into canonical <strong className="text-[var(--text-primary)]">ArchModelRecord</strong> entries persisted directly in your Schema Governance catalog.
          </p>

          {/* Format selector tabs */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Import format">
            {(Object.keys(FORMAT_SAMPLES) as DataSourceImportFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                role="tab"
                aria-selected={format === fmt}
                data-testid={`importer-format-${fmt}`}
                onClick={() => handleSelectFormat(fmt)}
                className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                  format === fmt
                    ? 'bg-[var(--accent-blue)] text-white'
                    : 'border border-[var(--border-default)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {FORMAT_SAMPLES[fmt].label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="text-[11.5px] font-semibold text-[var(--text-subtle)] uppercase tracking-[0.05em]">
              Source label
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 px-2.5 rounded-[5px] border border-[var(--border-default)] text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-subtle)]"
            >
              <Upload className="w-3 h-3" />
              <span>Upload file</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".sql,.prisma,.tf,.json,.yaml,.yml,.csv,.txt"
              onChange={handleFilePicked}
              className="hidden"
            />
          </div>

          <input
            type="text"
            aria-label="Source label"
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.target.value)}
            className="w-full h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] focus:outline-none focus:border-[var(--accent-blue)]"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11.5px] font-semibold text-[var(--text-subtle)] uppercase tracking-[0.05em] inline-flex items-center gap-1.5">
                {format === 'csv' ? <FileSpreadsheet className="w-3.5 h-3.5" /> : <FileCode2 className="w-3.5 h-3.5" />}
                <span>{meta.label} content</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setContent(meta.sample);
                  setPreview(null);
                  setError(null);
                }}
                className="text-[11.5px] text-[var(--accent-blue)] hover:underline cursor-pointer"
              >
                Load sample
              </button>
            </div>
            <textarea
              aria-label={`${meta.label} import payload`}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setPreview(null);
              }}
              rows={9}
              spellCheck={false}
              className="w-full p-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface-low)] font-mono text-[12px] leading-relaxed focus:outline-none focus:border-[var(--accent-blue)] resize-y"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-[6px] border border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 text-[12px] text-[var(--accent-red)]"
            >
              {error}
            </div>
          )}

          {preview && (
            <div
              data-testid="importer-preview-card"
              className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Diff Preview</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  +{preview.counts.newCount} new · ~{preview.counts.changedCount} updated
                </span>
              </div>
              <div className="max-h-40 overflow-y-auto velum-thin-scroll divide-y divide-[var(--border-hairline)]">
                {preview.items.slice(0, 20).map((item) => (
                  <div key={item.key} className="py-1.5 flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-medium truncate">{item.name}</span>
                    <span className="text-[11px] font-mono text-[var(--text-subtle)] shrink-0">
                      {item.record.kind || 'Component'} · {item.change}
                    </span>
                  </div>
                ))}
                {preview.items.length === 0 && (
                  <div className="py-2 text-[12px] text-[var(--text-muted)]">
                    No new or changed models detected.
                  </div>
                )}
              </div>
              {preview.warnings && preview.warnings.length > 0 && (
                <div className="text-[11px] text-amber-600 dark:text-amber-400">
                  {preview.warnings.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2 shrink-0 bg-[var(--bg-surface)]">
          <button
            type="button"
            data-testid="importer-preview-btn"
            disabled={loadingPreview || committing}
            onClick={() => void runImport(false)}
            className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[12px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {loadingPreview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Preview diff</span>
          </button>
          <button
            type="button"
            data-testid="importer-commit-btn"
            disabled={loadingPreview || committing}
            onClick={() => void runImport(true)}
            className="h-8 px-3.5 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12px] font-semibold hover:opacity-92 cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {committing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Import models</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
