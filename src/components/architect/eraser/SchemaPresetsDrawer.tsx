import React, { useCallback, useEffect, useState } from 'react';
import { FilePlus2, FileText, Plus, Trash2, Upload } from 'lucide-react';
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
 * Eraser.io AI Presets Drawer with 3 accessible tabs (`Rules`, `References`, `Templates`),
 * inline `# | Rule` table entry, and 3-path creation cards wired to `/api/presets`.
 */
export function SchemaPresetsDrawer({ open, onClose }: SchemaPresetsDrawerProps) {
  const [tab, setTab] = useState<'rules' | 'references' | 'templates'>('rules');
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

  const renderCreationPaths = (kind: 'Reference' | 'Template') => (
    <div className="grid grid-cols-1 gap-2 pt-1">
      {[
        {
          id: 'upload',
          title: 'Upload files (AI)',
          desc:
            kind === 'Reference'
              ? 'Extract architecture patterns from PDF, image, or Draw.io'
              : 'Convert an existing diagram into a reusable template',
          icon: Upload,
        },
        {
          id: 'existing',
          title: 'Use existing workspace file',
          desc: `Link a current Calque file as a ${kind.toLowerCase()}`,
          icon: FileText,
        },
        {
          id: 'scratch',
          title: 'Start from scratch',
          desc: `Draft a blank ${kind.toLowerCase()} with AI Rules attached`,
          icon: FilePlus2,
        },
      ].map((opt) => {
        const Icon = opt.icon;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() =>
              emitCalqueToast({
                title: `${kind}: ${opt.title}`,
                description: 'Configure full preset workflows from Workspace → Reference Library.',
                kind: 'info',
              })
            }
            className="w-full p-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] hover:border-[var(--velum-border-strong)] flex items-start gap-2.5 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
          >
            <span className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] flex items-center justify-center shrink-0 mt-0.5">
              <Icon className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)]" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-medium text-[var(--velum-ink)] truncate">
                {opt.title}
              </span>
              <span className="block text-[11px] text-[var(--velum-ink-muted)] leading-snug">
                {opt.desc}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <aside
      data-testid="schema-presets-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      className="oc-floating-paper fixed top-14 right-3 bottom-3 w-[380px] max-w-[calc(100vw-24px)] !rounded-[12px] border border-[var(--velum-border)] z-50 flex flex-col overflow-hidden text-[var(--velum-ink)]"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold truncate">AI Presets</h2>
          <p className="text-[11px] text-[var(--velum-ink-muted)] truncate">
            {activePreset ? `AI Preset: ${activePreset.name}` : 'Rules, references & templates for AI'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 h-7 rounded-[6px] border border-[var(--velum-border)] text-[11.5px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
        >
          Close
        </button>
      </div>

      {/* 3 Accessible Segmented Tabs (matching Eraser: Rules | References | Templates) */}
      <div className="px-4 py-2 border-b border-[var(--velum-border)] shrink-0">
        <div
          role="tablist"
          aria-label="AI Preset sections"
          className="inline-flex items-center p-0.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
        >
          {(
            [
              { id: 'rules', label: 'Rules', count: activePreset?.rules.length ?? 0 },
              { id: 'references', label: 'References', count: activePreset?.references.length ?? 0 },
              { id: 'templates', label: 'Templates', count: activePreset?.templates.length ?? 0 },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] ${
                  active
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                <span>{t.label}</span>
                <span className="tabular-nums text-[10.5px] text-[var(--velum-ink-muted)]">
                  {t.count}
                </span>
              </button>
            );
          })}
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
            <Skeleton className="h-9 w-full rounded-[8px]" />
            <Skeleton className="h-12 w-full rounded-[8px]" />
            <Skeleton className="h-12 w-full rounded-[8px]" />
          </div>
        ) : tab === 'rules' ? (
          <>
            <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-relaxed">
              Use rules to control how the AI generates diagrams and docs — constraints like styling, naming, and security policies.
            </p>

            {/* Eraser-style Inline Rule Table (`# | Rule`) */}
            <div className="rounded-[8px] border border-[var(--velum-border)] overflow-hidden bg-[var(--velum-surface)]">
              <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                <span className="w-5 text-center">#</span>
                <span className="flex-1">Rule</span>
              </div>

              {activePreset && activePreset.rules.length > 0 && (
                <div className="divide-y divide-[var(--velum-border)]">
                  {activePreset.rules.map((r, idx) => (
                    <div
                      key={r.id}
                      className="px-3 py-2 flex items-start gap-2 text-[12px] hover:bg-[var(--velum-surface-muted)]/40 transition-colors"
                    >
                      <span className="w-5 text-center font-mono tabular-nums text-[11px] text-[var(--velum-ink-muted)] pt-0.5 shrink-0">
                        {idx + 1}
                      </span>
                      <span className="flex-1 text-[var(--velum-ink-secondary)] leading-snug min-w-0">
                        {r.statement}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove rule ${idx + 1}`}
                        onClick={() => void handleRemoveRule(r.id)}
                        className="p-1 rounded-[4px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Inline Add & Continue row */}
              <div className="p-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/25 space-y-2">
                <div className="flex items-start gap-2">
                  <span className="w-5 text-center font-mono tabular-nums text-[11px] text-[var(--velum-ink-muted)] pt-2 shrink-0">
                    {(activePreset?.rules.length ?? 0) + 1}
                  </span>
                  <input
                    type="text"
                    aria-label="New preset rule"
                    value={newRule}
                    onChange={(e) => setNewRule(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void handleAddRule()}
                    placeholder="Enter rule (e.g., Label every edge with TLS or gRPC)…"
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5">
                  {newRule.trim() && (
                    <button
                      type="button"
                      onClick={() => setNewRule('')}
                      className="h-7 px-2.5 rounded-[6px] text-[11.5px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy || !newRule.trim()}
                    aria-busy={busy}
                    onClick={() => void handleAddRule()}
                    className="h-7 px-3 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-45"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>Add &amp; Continue</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--velum-border)] space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                New Preset Profile
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  aria-label="New preset name"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void handleCreatePreset()}
                  placeholder="Preset name (e.g., Cloud Security)…"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                />
                <button
                  type="button"
                  disabled={busy || !newPresetName.trim()}
                  onClick={() => void handleCreatePreset()}
                  className="h-8 px-3 rounded-[6px] border border-[var(--velum-border-strong)] text-[11.5px] font-medium hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors disabled:opacity-45"
                >
                  Create
                </button>
              </div>
            </div>
          </>
        ) : tab === 'references' ? (
          <div className="space-y-3">
            <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-relaxed">
              Attach example architecture files so the AI learns your team&apos;s naming, grouping, and visual patterns.
            </p>
            {activePreset?.references.length ? (
              <div className="space-y-1.5">
                {activePreset.references.map((ref) => (
                  <div
                    key={ref.fileId}
                    className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--velum-ink)] truncate">{ref.title}</div>
                      <div className="text-[11px] font-mono text-[var(--velum-ink-muted)] truncate">
                        Reference · {ref.fileId}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                title="No references linked yet"
                description="Choose how to add a reference diagram or spec."
              />
            )}
            {renderCreationPaths('Reference')}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-relaxed">
              Reusable templates let teammates generate new files with AI or duplicate an exact starting structure.
            </p>
            {activePreset?.templates.length ? (
              <div className="space-y-1.5">
                {activePreset.templates.map((tpl) => (
                  <div
                    key={tpl.fileId}
                    className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--velum-ink)] truncate">{tpl.title}</div>
                      <div className="text-[11px] font-mono text-[var(--velum-ink-muted)] truncate">
                        Template · {tpl.fileId}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                title="No templates linked yet"
                description="Create a reusable template starting point."
              />
            )}
            {renderCreationPaths('Template')}
          </div>
        )}
      </div>
    </aside>
  );
}
