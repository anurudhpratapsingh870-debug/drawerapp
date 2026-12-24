import React, { useCallback, useEffect, useState } from 'react';
import { authorizedFetch } from '../../../services/clientAuth';
import type { AiPresetRecord } from '../../../utils/eraserAiPlatformEngine';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { Skeleton } from '../../ui/Skeleton';
import { emitCalqueToast } from '../../ui/CalqueToast';

export interface SchemaPresetsDrawerProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Eraser.io AI Presets Drawer with 3 underline tabs (`Rules`, `Templates`, `References`)
 * wired directly to `GET/POST/PUT/DELETE /api/presets`.
 */
export function SchemaPresetsDrawer({ open, onClose }: SchemaPresetsDrawerProps) {
  const [tab, setTab] = useState<'rules' | 'templates' | 'references'>('rules');
  const [presets, setPresets] = useState<AiPresetRecord[]>([]);
  const [newRule, setNewRule] = useState('');
  const [newPresetName, setNewPresetName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authorizedFetch('/api/presets');
      if (!res.ok) {
        setError(`Failed to load presets (${res.status})`);
        return;
      }
      const j = await res.json();
      setPresets(Array.isArray(j.presets) ? j.presets : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach presets endpoint.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const activePreset = presets[0] || null;

  const handleCreatePreset = async () => {
    if (!newPresetName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authorizedFetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newPresetName.trim(),
          rules: newRule.trim() ? [{ statement: newRule.trim() }] : [],
          isDefault: presets.length === 0,
        }),
      });
      if (!res.ok) throw new Error(`Create preset failed (${res.status})`);
      setNewPresetName('');
      setNewRule('');
      emitCalqueToast({ title: 'Preset created', kind: 'success' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create preset.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddRule = async () => {
    if (!newRule.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = !activePreset
        ? await authorizedFetch('/api/presets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: 'Default Engineering Preset',
              isDefault: true,
              rules: [{ statement: newRule.trim() }],
            }),
          })
        : await authorizedFetch(`/api/presets/${activePreset.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rules: [...activePreset.rules, { statement: newRule.trim() }],
            }),
          });
      if (!res.ok) throw new Error(`Save rule failed (${res.status})`);
      setNewRule('');
      emitCalqueToast({ title: 'Added preset rule', kind: 'success' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveRule = async (ruleId: string) => {
    if (!activePreset) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authorizedFetch(`/api/presets/${activePreset.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rules: activePreset.rules.filter((r) => r.id !== ruleId),
        }),
      });
      if (!res.ok) throw new Error(`Remove rule failed (${res.status})`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove rule.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      data-testid="schema-presets-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      className="oc-floating-paper fixed top-14 right-3 bottom-3 w-[360px] max-w-[calc(100vw-24px)] !rounded-[20px] z-50 flex flex-col overflow-hidden text-[var(--velum-ink)]"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-[14px] font-semibold">AI Presets</h2>
          <p className="text-[11px] text-[var(--velum-ink-muted)]">
            {activePreset ? activePreset.name : 'Create a preset to enforce rules'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 h-7 rounded-full border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
        >
          Close
        </button>
      </div>

      {/* 3 Segmented Pill Tabs */}
      <div className="px-4 py-2 border-b border-[var(--velum-border)] shrink-0">
        <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
          {(['rules', 'templates', 'references'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-6.5 px-3 rounded-full text-[11.5px] font-medium capitalize transition-all cursor-pointer ${
                tab === t
                  ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-xs'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 velum-thin-scroll">
        {error && (
          <ErrorState
            compact
            title="Could not sync presets"
            message={error}
            onRetry={() => void load()}
            retrying={loading}
          />
        )}
        {loading && presets.length === 0 ? (
          <div className="space-y-2.5" aria-busy="true">
            <Skeleton className="h-9 w-full rounded-[10px]" />
            <Skeleton className="h-14 w-full rounded-[14px]" />
            <Skeleton className="h-14 w-full rounded-[14px]" />
          </div>
        ) : tab === 'rules' && (
          <>
            <div className="flex gap-1.5">
              <input
                type="text"
                aria-label="New preset rule"
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleAddRule()}
                placeholder="Add single-statement rule..."
                className="flex-1 min-w-0 h-8 px-3 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
              />
              <button
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={handleAddRule}
                className="h-8 px-3.5 rounded-full bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11.5px] font-medium cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                Add
              </button>
            </div>

            {(!activePreset || activePreset.rules.length === 0) ? (
              <EmptyState
                compact
                title="No preset rules yet"
                description="Enforce architecture conventions like 'All edges must specify TLS or gRPC.'"
                actionLabel="Add Starter Rule"
                onAction={() => setNewRule('All edges must specify TLS or gRPC')}
              />
            ) : (
              <div className="space-y-2">
                {activePreset.rules.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex items-start justify-between gap-2 text-[12px]"
                  >
                    <span className="text-[var(--velum-ink-secondary)] leading-snug">{r.statement}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(r.id)}
                      className="text-[11px] text-[var(--velum-ink-muted)] hover:text-rose-500 cursor-pointer shrink-0 transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[var(--velum-border)] space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">New Preset</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  aria-label="New preset name"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Preset name..."
                  className="flex-1 h-8 px-3 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreatePreset}
                  className="h-8 px-3.5 rounded-full border border-[var(--velum-border)] text-[11.5px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  Create
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'templates' && (
          <div className="space-y-2 text-[12px] text-[var(--velum-ink-muted)]">
            {activePreset?.templates.length ? (
              activePreset.templates.map((tpl) => (
                <div key={tpl.fileId} className="p-3 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50">
                  <div className="font-medium text-[var(--velum-ink)]">{tpl.title}</div>
                  <div className="text-[11px]">Template · {tpl.fileId}</div>
                </div>
              ))
            ) : (
              <EmptyState
                compact
                title="No templates linked yet"
                description="No template files are linked to this preset yet. Switch to Rules to configure defaults."
                actionLabel="Manage Rules"
                onAction={() => setTab('rules')}
              />
            )}
          </div>
        )}

        {tab === 'references' && (
          <div className="space-y-2 text-[12px] text-[var(--velum-ink-muted)]">
            {activePreset?.references.length ? (
              activePreset.references.map((ref) => (
                <div key={ref.fileId} className="p-3 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50">
                  <div className="font-medium text-[var(--velum-ink)]">{ref.title}</div>
                  <div className="text-[11px]">Reference · {ref.fileId}</div>
                </div>
              ))
            ) : (
              <EmptyState
                compact
                title="No references linked yet"
                description="No reference architecture files are linked to this preset yet."
                actionLabel="Manage Rules"
                onAction={() => setTab('rules')}
              />
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
