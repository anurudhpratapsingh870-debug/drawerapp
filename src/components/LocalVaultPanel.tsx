import React, { useEffect, useState, useRef } from 'react';
import { SceneDocument } from '../types/excalidraw';
import {
  VaultDiagnostics,
  getVaultDiagnostics,
  requestPersistentVaultStorage,
  formatStorageBytes,
} from '../utils/offlineVault';
import { VelumButton, VelumDraftingPlate } from './ui/VelumPrimitives';
import {
  IconShield,
  IconCheck,
  IconArrowRight,
  IconRotateCcw,
} from './icons/VelumIcons';
import { playTactileSound } from '../utils/tactileSound';
import { emitCalqueToast } from './ui/CalqueToast';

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
  const [persistNotice, setPersistNotice] = useState<string>('');
  const [requestingPersist, setRequestingPersist] = useState(false);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshDiagnostics = async () => {
    const next = await getVaultDiagnostics(scenes);
    setDiag(next);
  };

  useEffect(() => {
    void refreshDiagnostics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes]);

  const handleRequestPersist = async () => {
    setRequestingPersist(true);
    const granted = await requestPersistentVaultStorage();
    setRequestingPersist(false);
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
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportNotice(null);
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
        <div>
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
          <VelumButton
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconRotateCcw size={14} />
            Restore Archive
          </VelumButton>
          <VelumButton
            variant="primary"
            size="sm"
            push
            onClick={() => {
              playTactileSound('success');
              onDownloadFullVaultBackup();
              emitCalqueToast({ title: 'Exporting .calque.json vault backup', kind: 'success' });
            }}
          >
            Export .calque.json
          </VelumButton>
        </div>
      </div>

      {importNotice && (
        <div
          role={importNotice.ok ? 'status' : 'alert'}
          className={`px-4 py-3 rounded-[8px] border text-xs flex items-center gap-2 ${
            importNotice.ok
              ? 'border-[var(--velum-pine)]/40 bg-[var(--velum-surface)] text-[var(--velum-pine)]'
              : 'border-[var(--velum-danger)]/50 bg-[var(--velum-surface)] text-[var(--velum-danger)]'
          }`}
        >
          {importNotice.ok ? <IconCheck size={14} /> : null}
          <span>{importNotice.message}</span>
        </div>
      )}

      {quarantinedCount > 0 && (
        <div className="px-4 py-3 rounded-[8px] border border-[var(--velum-danger)]/45 bg-[var(--velum-surface)] text-xs text-[var(--velum-danger)]">
          Recovered workspace safely: {quarantinedCount} malformed record{quarantinedCount === 1 ? '' : 's'} quarantined so your valid boards stayed intact.
        </div>
      )}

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
            <div className="mt-1 text-[11px] text-[var(--velum-ink-muted)]">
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
            <div>
              <h2 className="text-sm font-semibold text-[var(--velum-ink)] flex items-center gap-2">
                <IconShield size={15} className="text-[var(--velum-accent)]" />
                Browser Eviction Protection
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
              <VelumButton
                variant="secondary"
                size="xs"
                onClick={handleRequestPersist}
                disabled={requestingPersist}
              >
                {requestingPersist ? 'Requesting…' : 'Protect Storage'}
              </VelumButton>
            )}
          </div>
          <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
            Enabling persistent storage asks your browser to exempt Calque&apos;s IndexedDB boards, revision milestones, and deduplicated images from automatic low-disk cache eviction.
          </p>
          <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-relaxed">
            Tip: For version-controlled architecture diagrams, use <span className="font-mono text-[var(--velum-ink)]">⌘O / ⌘S</span> inside any board to edit local <span className="font-mono text-[var(--velum-ink)]">.excalidraw</span> files directly in your Git repository.
          </p>
          {persistNotice && (
            <p className="text-[11.5px] text-[var(--velum-ink-secondary)] pt-1 border-t border-[var(--velum-border)]">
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
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--velum-ink)]">
            Per-Board Storage Breakdown
          </h2>
          <span className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
            {diag ? `${diag.perSceneBytes.length} boards indexed` : ''}
          </span>
        </div>

        <VelumDraftingPlate className="overflow-x-auto velum-thin-scroll">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border-strong)] text-[var(--velum-ink-muted)]">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Board</th>
                <th className="py-2.5 px-4 font-semibold text-right">Objects</th>
                <th className="py-2.5 px-4 font-semibold text-right">Pages</th>
                <th className="py-2.5 px-4 font-semibold text-right">Estimated Size</th>
                <th className="py-2.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--velum-border)]">
              {diag && diag.perSceneBytes.length > 0 ? (
                diag.perSceneBytes.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--velum-surface-muted)]/50 transition-colors">
                    <td className="py-2.5 px-4 font-medium text-[var(--velum-ink)] truncate max-w-[260px]">
                      {item.title}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular tabular-nums text-[var(--velum-ink-secondary)]">
                      {item.elementCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular tabular-nums text-[var(--velum-ink-secondary)]">
                      {item.pageCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular tabular-nums text-[var(--velum-ink-secondary)]">
                      {formatStorageBytes(item.bytes)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenScene(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                      >
                        Open
                        <IconArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-xs text-[var(--velum-ink-muted)]">
                    No active boards in your local vault yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </VelumDraftingPlate>
      </div>
    </div>
  );
}
