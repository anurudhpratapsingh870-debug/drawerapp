import React, { useCallback, useEffect, useState, useRef } from 'react';
import { SceneDocument } from '../types/excalidraw';
import {
  VaultDiagnostics,
  getVaultDiagnostics,
  requestPersistentVaultStorage,
  formatStorageBytes,
} from '../utils/offlineVault';
import {
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonTableRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  emitCalqueToast,
} from './ui';
import { VelumDraftingPlate } from './ui/VelumPrimitives';
import {
  IconShield,
  IconCheck,
  IconArrowRight,
  IconRotateCcw,
} from './icons/VelumIcons';
import { playTactileSound } from '../utils/tactileSound';

interface LocalVaultPanelProps {
  scenes: SceneDocument[];
  quarantinedCount?: number;
  onOpenScene: (sceneId: string) => void;
  onDownloadFullVaultBackup: () => void;
  onImportFullVaultBackup: (file: File) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string } | void;
}

export function LocalVaultPanel({
  scenes,
  quarantinedCount = 0,
  onOpenScene,
  onDownloadFullVaultBackup,
  onImportFullVaultBackup,
}: LocalVaultPanelProps) {
  const [diag, setDiag] = useState<VaultDiagnostics | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(true);
  const [diagError, setDiagError] = useState<string | null>(null);
  const [persistNotice, setPersistNotice] = useState<string>('');
  const [requestingPersist, setRequestingPersist] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshDiagnostics = useCallback(async () => {
    setLoadingDiag(true);
    setDiagError(null);
    try {
      const next = await getVaultDiagnostics(scenes);
      setDiag(next);
    } catch (err) {
      setDiagError(
        err instanceof Error ? err.message : 'Unable to inspect local IndexedDB vault diagnostics.'
      );
    } finally {
      setLoadingDiag(false);
    }
  }, [scenes]);

  useEffect(() => {
    void refreshDiagnostics();
  }, [refreshDiagnostics]);

  const handleRequestPersist = async () => {
    setRequestingPersist(true);
    try {
      const granted = await requestPersistentVaultStorage();
      playTactileSound(granted ? 'success' : 'nav');
      emitCalqueToast({
        title: granted ? 'Persistent storage enabled' : 'Standard storage mode kept',
        kind: granted ? 'success' : 'info',
      });
      setPersistNotice(
        granted
          ? 'Persistent browser storage enabled. Your OS will not automatically evict local boards.'
          : 'Browser kept standard storage mode (Tip: install Calque as a PWA or bookmark it to grant persistent storage).'
      );
      await refreshDiagnostics();
    } catch (err) {
      emitCalqueToast({
        title: 'Failed to request persistent storage',
        description: err instanceof Error ? err.message : undefined,
        tone: 'danger',
      });
    } finally {
      setRequestingPersist(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportNotice(null);
    setImporting(true);
    try {
      const result = await onImportFullVaultBackup(file);
      if (result && typeof result === 'object' && 'ok' in result) {
        setImportNotice(result);
        playTactileSound(result.ok ? 'success' : 'error');
        emitCalqueToast({ title: result.message, kind: result.ok ? 'success' : 'error' });
      } else {
        setImportNotice({ ok: true, message: `Restored vault archive from ${file.name}.` });
        playTactileSound('success');
        emitCalqueToast({ title: `Restored vault archive from ${file.name}`, kind: 'success' });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : `Failed to restore ${file.name}.`;
      setImportNotice({ ok: false, message: msg });
      playTactileSound('error');
      emitCalqueToast({ title: msg, kind: 'error' });
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const quotaPct =
    diag?.usageBytes != null && diag?.quotaBytes && diag.quotaBytes > 0
      ? Math.min(100, (diag.usageBytes / diag.quotaBytes) * 100)
      : null;

  return (
    <div data-testid="local-vault-inspector" className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--velum-border-strong)]">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--velum-ink)]">
            Local Vault &amp; Data Ownership
          </h1>
          <p className="text-xs text-[var(--velum-ink-secondary)] mt-1.5 max-w-2xl leading-relaxed">
            Every board, image asset, and revision milestone is stored directly inside your browser&apos;s
            IndexedDB vault. No account required, no 5 MB localStorage ceiling, and zero background cloud uploads.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.calque.json,.velum.json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <Button
            variant="secondary"
            size="sm"
            loading={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            <IconRotateCcw size={14} />
            <span>Restore Archive</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              playTactileSound('success');
              onDownloadFullVaultBackup();
              emitCalqueToast({ title: 'Exporting .calque.json vault backup', kind: 'success' });
            }}
          >
            Export .calque.json
          </Button>
        </div>
      </div>

      {importNotice && (
        importNotice.ok ? (
          <div
            role="status"
            className="px-4 py-3 rounded-[8px] border border-[var(--velum-pine)]/40 bg-[var(--velum-surface)] text-xs flex items-center gap-2 text-[var(--velum-pine)]"
          >
            <IconCheck size={14} />
            <span>{importNotice.message}</span>
          </div>
        ) : (
          <ErrorState
            compact
            title="Restore archive failed"
            message={importNotice.message}
          />
        )
      )}

      {quarantinedCount > 0 && (
        <div
          role="alert"
          className="px-4 py-3 rounded-[8px] border border-[var(--velum-danger)]/45 bg-[var(--velum-surface)] text-xs text-[var(--velum-danger)] tabular-nums"
        >
          Recovered workspace safely: {quarantinedCount} malformed record{quarantinedCount === 1 ? '' : 's'} quarantined so your valid boards stayed intact.
        </div>
      )}

      {diagError ? (
        <ErrorState
          title="Unable to inspect local vault"
          message={diagError}
          onRetry={() => void refreshDiagnostics()}
        />
      ) : loadingDiag && !diag ? (
        <div aria-busy="true" aria-label="Loading vault diagnostics" className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-[12px]" />
            ))}
          </div>
          <SkeletonTableRows rows={4} columns={5} />
        </div>
      ) : (
        <>
          {/* Honest Numeric Summary Ledger Plate */}
          <VelumDraftingPlate
            variant="satin"
            className="overflow-hidden"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--velum-border)]">
              <div className="p-4">
                <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Vault Data Size</div>
                <div className="mt-1.5 font-mono-tabular tabular-nums text-lg font-bold text-[var(--velum-ink)]">
                  {diag ? formatStorageBytes(diag.estimatedVaultBytes) : '—'}
                </div>
                <div className="mt-1 text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                  {diag ? `${diag.sceneCount} active boards` : 'Calculating'}
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Browser Quota</div>
                <div className="mt-1.5 font-mono-tabular tabular-nums text-lg font-bold text-[var(--velum-ink)]">
                  {diag?.quotaBytes != null ? formatStorageBytes(diag.quotaBytes) : 'IndexedDB'}
                </div>
                <div className="mt-1 text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                  {diag?.usageBytes != null
                    ? `${formatStorageBytes(diag.usageBytes)} used${quotaPct != null ? ` (${quotaPct.toFixed(2)}%)` : ''}`
                    : 'High-capacity store'}
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Saved Milestones</div>
                <div className="mt-1.5 font-mono-tabular tabular-nums text-lg font-bold text-[var(--velum-ink)]">
                  {diag ? diag.checkpointCount : '—'}
                </div>
                <div className="mt-1 text-[11px] text-[var(--velum-ink-muted)]">
                  Persisted in IndexedDB
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Deduplicated Media</div>
                <div className="mt-1.5 font-mono-tabular tabular-nums text-lg font-bold text-[var(--velum-ink)]">
                  {diag ? diag.blobCount : '—'}
                </div>
                <div className="mt-1 text-[11px] text-[var(--velum-ink-muted)]">
                  Content-hashed image blobs
                </div>
              </div>
            </div>
          </VelumDraftingPlate>

          {/* Persistent Storage & Privacy Boundary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <VelumDraftingPlate className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--velum-ink)] flex items-center gap-2">
                    <IconShield size={15} className="text-[var(--velum-accent-brand)] shrink-0" />
                    <span>Browser Eviction Protection</span>
                  </h2>
                  <p className="text-xs text-[var(--velum-ink-secondary)] mt-1 leading-relaxed">
                    Status:{' '}
                    <span className="font-semibold text-[var(--velum-ink)]">
                      {diag?.persisted === true
                        ? 'Persistent (Protected)'
                        : diag?.persisted === false
                        ? 'Best-Effort (Standard)'
                        : 'Unavailable in this context'}
                    </span>
                  </p>
                </div>
                {diag?.persisted !== true && (
                  <Button
                    variant="secondary"
                    size="xs"
                    loading={requestingPersist}
                    onClick={() => void handleRequestPersist()}
                  >
                    {requestingPersist ? 'Requesting…' : 'Protect Storage'}
                  </Button>
                )}
              </div>
              <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
                Enabling persistent storage asks your browser to exempt Calque&apos;s IndexedDB boards, revision milestones, and deduplicated images from automatic low-disk cache eviction.
              </p>
              <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-relaxed">
                Tip: For version-controlled architecture diagrams, use <span className="font-mono text-[var(--velum-ink)]">⌘O / ⌘S</span> inside any board to edit local <span className="font-mono text-[var(--velum-ink)]">.excalidraw</span> files directly in your Git repository.
              </p>
              {persistNotice && (
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)] pt-2 border-t border-[var(--velum-border)]">
                  {persistNotice}
                </p>
              )}
            </VelumDraftingPlate>

            <VelumDraftingPlate className="p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[var(--velum-ink)]">
                Transparent Data Boundary
              </h2>
              <ul className="text-xs text-[var(--velum-ink-secondary)] space-y-1.5 leading-relaxed">
                <li>100% Local Offline: Drawing, Untangle, Harmonize, Mermaid sync, SQL/JSON parsers, and local file saves never leave your machine.</li>
                <li>Explicit AI Opt-In: Only selected elements or prompts you trigger in AI Studio are sent to the AI proxy—with a payload preview beforehand.</li>
                <li>Open Portability: Standard .excalidraw v2 JSON, SVG, PNG, Markdown RFC, and .calque.json full archives.</li>
              </ul>
            </VelumDraftingPlate>
          </div>

          {/* Per-Scene Storage Table */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--velum-ink)]">
                Per-Board Storage Breakdown
              </h2>
              <span className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                {diag ? `${diag.perSceneBytes.length} boards indexed` : ''}
              </span>
            </div>

            {diag && diag.perSceneBytes.length > 0 ? (
              <Table className="min-w-[520px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Board</TableHead>
                    <TableHead numeric>Objects</TableHead>
                    <TableHead numeric>Pages</TableHead>
                    <TableHead numeric>Estimated Size</TableHead>
                    <TableHead numeric>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {diag.perSceneBytes.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium max-w-[260px] truncate">
                        {item.title}
                      </TableCell>
                      <TableCell numeric>{item.elementCount}</TableCell>
                      <TableCell numeric>{item.pageCount}</TableCell>
                      <TableCell numeric>{formatStorageBytes(item.bytes)}</TableCell>
                      <TableCell numeric>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => onOpenScene(item.id)}
                          className="text-[var(--velum-accent-brand)]"
                        >
                          <span>Open</span>
                          <IconArrowRight size={12} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState
                compact
                title="No active boards in your local vault yet"
                description="Create a diagram or restore a .calque.json archive to populate your IndexedDB vault."
                actionLabel="Restore Archive"
                onAction={() => fileInputRef.current?.click()}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
