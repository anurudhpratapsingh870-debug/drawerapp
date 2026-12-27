import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Clock, RefreshCw, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { ExcalidrawElement, SceneVersionSnapshot } from '../../../types/excalidraw';
import { computeSnapshotDiff } from '../../../utils/markdownTableUtils';
import { authorizedFetch } from '../../../services/clientAuth';
import { emitCalqueToast } from '../../ui';

export interface ServerSchemaVersionMeta {
  id: string;
  sceneId: string;
  rev: number;
  label: string;
  author: string;
  elementCount: number;
  createdAt: string;
}

export interface ServerSchemaVersionDiff {
  fromRev: number;
  toRev: number;
  addedCount: number;
  removedCount: number;
  changedCount: number;
  markdownChanged: boolean;
  dslChanged: boolean;
}

export interface SchemaVersionHistoryPanelProps {
  sceneId?: string;
  proposalMarkdown?: string;
  architectureDsl?: string;
  versions: SceneVersionSnapshot[];
  currentElements?: ExcalidrawElement[];
  layoutMode: 'doc' | 'split' | 'canvas';
  onChangeLayoutMode: (mode: 'doc' | 'split' | 'canvas') => void;
  snapshotLabel: string;
  onChangeSnapshotLabel: (val: string) => void;
  onSaveSnapshot: () => void;
  onRestoreVersion: (ver: SceneVersionSnapshot) => void;
  onRestoreServerSnapshot?: (payload: {
    label: string;
    elements: ExcalidrawElement[];
    proposalMarkdown?: string;
    architectureDsl?: string;
  }) => void;
  onDone: () => void;
}

/**
 * Eraser-style Read-Only Version History mode backed by `/api/schema/versions/:sceneId`
 * (SQLite/Postgres immutable snapshots + live diff API) with clean local fallback.
 * Implements all 5 UI states: populated, matched skeleton, empty, recoverable error + Retry,
 * and pending/optimistic feedback.
 */
export function SchemaVersionHistoryPanel({
  sceneId,
  proposalMarkdown = '',
  architectureDsl = '',
  versions,
  currentElements = [],
  layoutMode,
  onChangeLayoutMode,
  snapshotLabel,
  onChangeSnapshotLabel,
  onSaveSnapshot,
  onRestoreVersion,
  onRestoreServerSnapshot,
  onDone,
}: SchemaVersionHistoryPanelProps) {
  const [selectedId, setSelectedId] = useState<string>('current');
  const [serverVersions, setServerVersions] = useState<ServerSchemaVersionMeta[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(sceneId));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [serverDiff, setServerDiff] = useState<ServerSchemaVersionDiff | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);

  const loadServerVersions = useCallback(async () => {
    if (!sceneId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authorizedFetch(`/api/schema/versions/${encodeURIComponent(sceneId)}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error || `Failed to load versions (HTTP ${res.status}).`);
        return;
      }
      const json = (await res.json()) as { versions?: ServerSchemaVersionMeta[] };
      setServerVersions(Array.isArray(json.versions) ? json.versions : []);
    } catch {
      setError('Unable to reach version history service. Showing local snapshots.');
    } finally {
      setLoading(false);
    }
  }, [sceneId]);

  useEffect(() => {
    void loadServerVersions();
  }, [loadServerVersions]);

  const selectedLocalSnapshot = versions.find((v) => v.id === selectedId) || null;
  const selectedServerMeta = serverVersions.find((v) => v.id === selectedId) || null;

  useEffect(() => {
    if (!sceneId || !selectedServerMeta || serverVersions.length < 2) {
      setServerDiff(null);
      return;
    }
    const latest = serverVersions[0];
    if (!latest || latest.id === selectedServerMeta.id) {
      setServerDiff(null);
      return;
    }
    let cancelled = false;
    setDiffLoading(true);
    void authorizedFetch(
      `/api/schema/versions/${encodeURIComponent(sceneId)}/${encodeURIComponent(selectedServerMeta.id)}/diff/${encodeURIComponent(latest.id)}`
    )
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as ServerSchemaVersionDiff & { ok?: boolean };
        if (!cancelled && json.ok) setServerDiff(json);
      })
      .catch(() => {
        if (!cancelled) setServerDiff(null);
      })
      .finally(() => {
        if (!cancelled) setDiffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sceneId, selectedServerMeta, serverVersions]);

  const selectedLocalDiff = useMemo(
    () => (selectedLocalSnapshot ? computeSnapshotDiff(currentElements, selectedLocalSnapshot.elements || []) : null),
    [currentElements, selectedLocalSnapshot]
  );

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      onSaveSnapshot();
      if (sceneId) {
        const res = await authorizedFetch(`/api/schema/versions/${encodeURIComponent(sceneId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            label: snapshotLabel.trim() || 'Checkpoint',
            elements: currentElements,
            proposalMarkdown,
            architectureDsl,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { version?: ServerSchemaVersionMeta };
          if (json.version) {
            setServerVersions((prev) => [json.version!, ...prev]);
            setSelectedId(json.version.id);
          }
          emitCalqueToast({ title: 'Version saved to vault', tone: 'success' });
        } else {
          emitCalqueToast({ title: 'Saved locally (server sync failed)', tone: 'info' });
        }
      }
    } catch {
      emitCalqueToast({ title: 'Saved locally (offline)', tone: 'info' });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreServer = async (meta: ServerSchemaVersionMeta) => {
    if (!sceneId || restoringId) return;
    setRestoringId(meta.id);
    try {
      const res = await authorizedFetch(
        `/api/schema/versions/${encodeURIComponent(sceneId)}/${encodeURIComponent(meta.id)}`
      );
      if (!res.ok) {
        emitCalqueToast({ title: 'Could not fetch snapshot', tone: 'info' });
        return;
      }
      const json = (await res.json()) as {
        version?: ServerSchemaVersionMeta & {
          elements?: ExcalidrawElement[];
          proposalMarkdown?: string;
          architectureDsl?: string;
        };
      };
      const ver = json.version;
      if (!ver || !Array.isArray(ver.elements)) {
        emitCalqueToast({ title: 'Snapshot payload was empty', tone: 'info' });
        return;
      }
      if (onRestoreServerSnapshot) {
        onRestoreServerSnapshot({
          label: ver.label,
          elements: ver.elements,
          proposalMarkdown: ver.proposalMarkdown,
          architectureDsl: ver.architectureDsl,
        });
      } else {
        onRestoreVersion({
          id: ver.id,
          label: ver.label,
          author: ver.author || 'Schema User',
          timestamp: new Date(ver.createdAt).toLocaleString(),
          elementCount: ver.elementCount,
          elements: ver.elements,
        });
      }
      emitCalqueToast({ title: `Restored "${ver.label}"`, tone: 'success' });
    } catch {
      emitCalqueToast({ title: 'Network error restoring snapshot', tone: 'info' });
    } finally {
      setRestoringId(null);
    }
  };

  const handleDeleteServer = async (meta: ServerSchemaVersionMeta) => {
    if (!sceneId || deletingId) return;
    setDeletingId(meta.id);
    const prev = serverVersions;
    setServerVersions((list) => list.filter((v) => v.id !== meta.id));
    if (selectedId === meta.id) setSelectedId('current');
    try {
      const res = await authorizedFetch(
        `/api/schema/versions/${encodeURIComponent(sceneId)}/${encodeURIComponent(meta.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        setServerVersions(prev);
        emitCalqueToast({ title: 'Could not delete version', tone: 'info' });
        return;
      }
      emitCalqueToast({ title: `Deleted "${meta.label}"`, tone: 'info' });
    } catch {
      setServerVersions(prev);
      emitCalqueToast({ title: 'Network error deleting version', tone: 'info' });
    } finally {
      setDeletingId(null);
    }
  };

  const activeLabel = selectedServerMeta
    ? `Viewing rev ${selectedServerMeta.rev} "${selectedServerMeta.label}"`
    : selectedLocalSnapshot
    ? `Viewing snapshot "${selectedLocalSnapshot.label}" (${selectedLocalSnapshot.timestamp})`
    : 'Viewing current live version';

  const hasAnyList = serverVersions.length > 0 || versions.length > 0;

  return (
    <>
      <div
        data-testid="schema-version-readonly-banner"
        className="fixed top-0 inset-x-0 z-[60] h-12 px-4 bg-[var(--velum-surface)] border-b border-[var(--velum-border)] shadow-md flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-6 px-2.5 rounded-[5px] bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0">
            <Clock className="w-3 h-3" aria-hidden="true" />
            <span>Read Only</span>
          </span>
          <span className="text-[12.5px] text-[var(--velum-ink-muted)] truncate hidden sm:inline">
            {activeLabel}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Version preview layout"
          className="inline-flex items-center gap-0.5 p-0.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]"
        >
          {([
            { id: 'doc', label: 'Document' },
            { id: 'split', label: 'Both' },
            { id: 'canvas', label: 'Canvas' },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={layoutMode === m.id}
              onClick={() => onChangeLayoutMode(m.id)}
              className={`h-6 px-2.5 rounded-[4px] text-[12px] font-medium cursor-pointer transition-colors ${
                layoutMode === m.id
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs font-semibold'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="schema-version-done-btn"
          onClick={onDone}
          className="h-7 px-3 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[12px] font-semibold hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
        >
          <span>Done</span>
        </button>
      </div>

      <aside
        data-testid="schema-version-timeline"
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed top-12 bottom-0 right-0 z-[55] w-[min(20.5rem,100vw)] bg-[var(--velum-surface)] border-l border-[var(--velum-border)] shadow-xl flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold text-[var(--velum-ink)]">Version History</h2>
            <p className="text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
              {serverVersions.length > 0 ? `${serverVersions.length} synced snapshot${serverVersions.length === 1 ? '' : 's'}` : 'Immutable checkpoints'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {sceneId && (
              <button
                type="button"
                aria-label="Refresh versions"
                onClick={() => void loadServerVersions()}
                className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label="Close version history"
              onClick={onDone}
              className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-3.5 border-b border-[var(--velum-border)] space-y-2">
          <input
            type="text"
            aria-label="Version label"
            value={snapshotLabel}
            onChange={(e) => onChangeSnapshotLabel(e.target.value)}
            placeholder="Version name (e.g. Pre-migration)"
            className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] text-[12px] focus:outline-none focus:border-[var(--velum-accent)]"
          />
          <button
            type="button"
            data-testid="schema-version-save-btn"
            aria-busy={saving}
            disabled={saving}
            onClick={() => void handleSave()}
            className="w-full h-8 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-ink)] hover:text-[var(--velum-surface)] text-[var(--velum-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save version'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-1">
          <button
            type="button"
            onClick={() => setSelectedId('current')}
            className={`w-full text-left px-3 py-2.5 rounded-[7px] transition-colors cursor-pointer ${
              selectedId === 'current'
                ? 'bg-[var(--velum-surface-muted)] border border-[var(--velum-border-strong)]'
                : 'border border-transparent hover:bg-[var(--velum-surface-muted)]/60'
            }`}
          >
            <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">Current version</div>
            <div className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">Live editable workspace</div>
          </button>

          {error && (
            <div
              role="alert"
              className="p-2.5 rounded-[7px] border border-amber-500/40 bg-amber-500/10 text-[12px] space-y-1.5"
            >
              <div className="flex items-start gap-1.5 text-[var(--velum-ink)]">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadServerVersions()}
                className="text-[12px] font-semibold underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading && !hasAnyList ? (
            <div className="space-y-2 p-1" aria-label="Loading version snapshots">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-[7px] bg-[var(--velum-surface-muted)] animate-pulse" />
              ))}
            </div>
          ) : !hasAnyList ? (
            <div className="px-3 py-8 text-center text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
              No saved snapshots yet. Click <strong>Save version</strong> above to lock an immutable restore point.
            </div>
          ) : (
            <>
              {serverVersions.map((ver) => {
                const active = selectedId === ver.id;
                return (
                  <div
                    key={ver.id}
                    data-testid="schema-server-version-row"
                    className={`rounded-[7px] p-2.5 transition-colors ${
                      active
                        ? 'bg-[var(--velum-surface-muted)] border border-[var(--velum-border-strong)]'
                        : 'border border-transparent hover:bg-[var(--velum-surface-muted)]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(ver.id)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                          {ver.label}
                        </span>
                        <span className="text-[12px] font-mono tabular-nums text-[var(--velum-ink-muted)] shrink-0">
                          r{ver.rev}
                        </span>
                      </div>
                      <div className="text-[12px] font-mono tabular-nums text-[var(--velum-ink-muted)] mt-0.5 truncate">
                        {new Date(ver.createdAt).toLocaleString()} · {ver.elementCount} items
                      </div>
                    </button>
                    {active && (
                      <div className="mt-2 space-y-2">
                        {diffLoading ? (
                          <div className="h-8 rounded-[5px] bg-[var(--velum-surface)] animate-pulse" />
                        ) : serverDiff ? (
                          <div
                            data-testid="schema-version-diff-summary"
                            className="p-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] font-mono tabular-nums space-y-0.5 text-[var(--velum-ink-muted)]"
                          >
                            <div>
                              r{serverDiff.fromRev} → r{serverDiff.toRev}: +{serverDiff.addedCount} · -{serverDiff.removedCount} · ~{serverDiff.changedCount}
                            </div>
                            {(serverDiff.markdownChanged || serverDiff.dslChanged) && (
                              <div className="text-[12px]">
                                {serverDiff.markdownChanged ? 'Doc updated' : ''}
                                {serverDiff.markdownChanged && serverDiff.dslChanged ? ' · ' : ''}
                                {serverDiff.dslChanged ? 'DSL updated' : ''}
                              </div>
                            )}
                          </div>
                        ) : null}
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            data-testid="schema-version-restore-btn"
                            aria-busy={restoringId === ver.id}
                            disabled={restoringId === ver.id}
                            onClick={() => void handleRestoreServer(ver)}
                            className="flex-1 h-7 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-ink)] text-[var(--velum-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>{restoringId === ver.id ? 'Restoring…' : 'Restore'}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete version ${ver.label}`}
                            disabled={deletingId === ver.id}
                            onClick={() => void handleDeleteServer(ver)}
                            className="w-7 h-7 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-rose-500 hover:text-rose-500 text-[var(--velum-ink-muted)] inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {serverVersions.length === 0 &&
                versions.map((ver) => {
                  const active = selectedId === ver.id;
                  return (
                    <div
                      key={ver.id}
                      className={`rounded-[7px] p-2.5 transition-colors ${
                        active
                          ? 'bg-[var(--velum-surface-muted)] border border-[var(--velum-border-strong)]'
                          : 'border border-transparent hover:bg-[var(--velum-surface-muted)]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(ver.id)}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                          {ver.label}
                        </div>
                        <div className="text-[12px] font-mono tabular-nums text-[var(--velum-ink-muted)] mt-0.5">
                          {ver.timestamp} · {ver.elementCount} items (local)
                        </div>
                      </button>
                      {active && (
                        <div className="mt-2 space-y-2">
                          {selectedLocalDiff && (
                            <div
                              data-testid="schema-version-diff-summary"
                              className="p-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] font-mono tabular-nums text-[var(--velum-ink-muted)]"
                            >
                              Restore delta: +{selectedLocalDiff.added.length} back · -{selectedLocalDiff.removed.length} removed · {selectedLocalDiff.unchangedCount} same
                            </div>
                          )}
                          <button
                            type="button"
                            data-testid="schema-version-restore-btn"
                            onClick={() => onRestoreVersion(ver)}
                            className="w-full h-7 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-ink)] text-[var(--velum-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Restore this version</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </>
          )}
        </div>
      </aside>
    </>
  );
}
