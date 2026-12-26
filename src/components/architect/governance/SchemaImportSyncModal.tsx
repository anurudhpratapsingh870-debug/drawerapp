import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, Upload, X } from 'lucide-react';
import type {
  ArchImportFormat,
  ArchImportPreviewResult,
} from '../../../types/schemaGovernance';

interface SchemaImportSyncModalProps {
  open: boolean;
  onClose: () => void;
  onPreview: (
    format: ArchImportFormat,
    content: string,
    sourceLabel: string
  ) => Promise<ArchImportPreviewResult>;
  onCommit: (preview: ArchImportPreviewResult) => Promise<void>;
  busyAction: string | null;
}

const FORMAT_SAMPLES: Record<ArchImportFormat, { label: string; sample: string }> = {
  sql: {
    label: 'schema.sql',
    sample: `CREATE TABLE customers (\n  id UUID PRIMARY KEY,\n  email TEXT NOT NULL\n);\n\nCREATE TABLE payments (\n  id UUID PRIMARY KEY,\n  customer_id UUID REFERENCES customers(id),\n  amount_cents INT NOT NULL\n);`,
  },
  prisma: {
    label: 'schema.prisma',
    sample: `model Account {\n  id String @id\n  ledger LedgerEntry[]\n}\n\nmodel LedgerEntry {\n  id String @id\n  accountId String\n  account Account @relation(fields: [accountId], references: [id])\n}`,
  },
  terraform: {
    label: 'main.tf',
    sample: `resource "aws_vpc" "payments_vpc" {}\nresource "aws_rds_cluster" "card_vault_db" {}\nresource "aws_elasticache_cluster" "session_cache" {}\nresource "aws_sqs_queue" "payouts_queue" {}`,
  },
  openapi: {
    label: 'openapi.json',
    sample: JSON.stringify(
      {
        openapi: '3.0.3',
        info: { title: 'Payments API', version: '2.1.0', description: 'Card authorization gateway' },
        paths: {
          '/v2/charges': { post: { tags: ['Charges'], summary: 'Create charge' } },
          '/v2/payouts': { post: { tags: ['Payouts'], summary: 'Dispatch payout' } },
        },
      },
      null,
      2
    ),
  },
  csv: {
    label: 'cmdb.csv',
    sample: `name,kind,owner,region,tier,tech,tags\npayments-api,Service,Unassigned,us-east-1,Tier 1,Node 22,pci|core\ncard-ledger,Datastore,Unassigned,us-east-1,Tier 1,PostgreSQL 16,pci|pii`,
  },
  json: {
    label: 'cmdb.json',
    sample: JSON.stringify(
      {
        models: [
          {
            key: 'risk-engine',
            name: 'Risk Engine',
            kind: 'Service',
            owner: 'Unassigned',
            region: 'us-east-1',
            subnetTier: 'app',
            runtime: 'Go 1.23',
            tags: ['risk'],
          },
        ],
      },
      null,
      2
    ),
  },
};

export const SchemaImportSyncModal: React.FC<SchemaImportSyncModalProps> = ({
  open,
  onClose,
  onPreview,
  onCommit,
  busyAction,
}) => {
  const [format, setFormat] = useState<ArchImportFormat>('terraform');
  const [sourceLabel, setSourceLabel] = useState('main.tf');
  const [content, setContent] = useState('');
  const [preview, setPreview] = useState<ArchImportPreviewResult | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFormatChange = (next: ArchImportFormat) => {
    setFormat(next);
    setSourceLabel(FORMAT_SAMPLES[next].label);
    setPreview(null);
    setLocalError(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setContent(text.slice(0, 200_000));
    setSourceLabel(file.name);
    setPreview(null);
  };

  const handleGeneratePreview = async () => {
    setLocalError(null);
    try {
      const res = await onPreview(format, content, sourceLabel.trim() || `import.${format}`);
      setPreview(res);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to parse input.');
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    try {
      await onCommit(preview);
      setPreview(null);
      setContent('');
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to commit imported records.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import architecture models and preview diff"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="er-pop-in w-full max-w-3xl max-h-[88vh] flex flex-col rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--accent-blue)]" />
            <h2 className="text-[14px] font-semibold">Import &amp; Sync with Diff Preview</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-[12px]">
          {/* Format Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-subtle)] p-0.5 rounded-[var(--radius-md)]">
              {(['terraform', 'sql', 'prisma', 'openapi', 'csv', 'json'] as ArchImportFormat[]).map(
                (fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleFormatChange(fmt)}
                    className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11.5px] font-medium uppercase cursor-pointer transition-colors ${
                      format === fmt
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {fmt}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setContent(FORMAT_SAMPLES[format].sample);
                  setSourceLabel(FORMAT_SAMPLES[format].label);
                  setPreview(null);
                }}
                className="text-[11.5px] font-medium text-[var(--accent-blue)] hover:underline cursor-pointer"
              >
                Load {format.toUpperCase()} example
              </button>
              <label className="h-7 px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer text-[11.5px] font-medium">
                Upload file
                <input
                  type="file"
                  accept=".sql,.prisma,.tf,.tfstate,.json,.yaml,.yml,.csv,.txt"
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-[var(--text-muted)]">Source label</span>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono"
            />
          </label>

          <textarea
            rows={7}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setPreview(null);
            }}
            placeholder={`Paste ${format.toUpperCase()} schema, Terraform HCL/state JSON, OpenAPI spec, or CSV...`}
            className="w-full p-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono text-[11.5px] leading-relaxed resize-y focus:outline-none focus:border-[var(--accent-blue)]"
          />

          {localError && (
            <div
              role="alert"
              className="p-3 rounded-[var(--radius-md)] bg-[var(--accent-red)]/10 text-[var(--accent-red)] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          {/* Diff Preview Output */}
          {preview && (
            <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex flex-wrap items-center gap-4 text-[12px] tabular-nums">
                <span className="font-semibold text-[var(--text-primary)]">Diff preview</span>
                <span className="text-[var(--accent-blue)] font-medium">
                  {preview.counts.newCount} new
                </span>
                <span className="text-[var(--accent-amber)] font-medium">
                  {preview.counts.changedCount} changed
                </span>
                <span className="text-[var(--text-muted)]">
                  {preview.counts.unchangedCount} unchanged
                </span>
              </div>

              {preview.warnings.length > 0 && (
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] text-[11.5px]">
                  {preview.warnings.join(' ')}
                </div>
              )}

              <div className="max-h-52 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                {preview.items.map((item) => (
                  <div
                    key={item.key}
                    className="px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{item.name}</div>
                      <div className="font-mono text-[10.5px] text-[var(--text-muted)] truncate">
                        {item.key} · {item.record.kind || 'Service'}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded-[var(--radius-xs)] text-[10px] font-semibold uppercase shrink-0 ${
                        item.change === 'new'
                          ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                          : item.change === 'changed'
                          ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {item.change}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-[var(--radius-md)] text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="import-preview-btn"
            disabled={!content.trim() || busyAction === 'import-preview'}
            onClick={() => void handleGeneratePreview()}
            className="h-8 px-3.5 rounded-[var(--radius-md)] calque-btn-secondary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            {busyAction === 'import-preview' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Preview diff
          </button>
          {preview && (preview.counts.newCount > 0 || preview.counts.changedCount > 0) && (
            <button
              type="button"
              data-testid="import-commit-btn"
              disabled={busyAction === 'import-commit'}
              onClick={() => void handleCommit()}
              className="h-8 px-4 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {busyAction === 'import-commit' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Commit {preview.counts.newCount + preview.counts.changedCount} change(s)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
