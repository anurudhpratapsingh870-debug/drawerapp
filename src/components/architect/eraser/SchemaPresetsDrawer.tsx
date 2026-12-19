import React, { useEffect, useState } from 'react';
import { authorizedFetch } from '../../../services/clientAuth';
import type { AiPresetRecord } from '../../../utils/eraserAiPlatformEngine';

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
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await authorizedFetch('/api/presets').catch(() => null);
    if (res?.ok) {
      const j = await res.json();
      setPresets(Array.isArray(j.presets) ? j.presets : []);
    }
  };

  useEffect(() => {
    if (open) void load();
  }, [open]);

  if (!open) return null;

  const activePreset = presets[0] || null;

  const handleCreatePreset = async () => {
    if (!newPresetName.trim()) return;
    setBusy(true);
    try {
      await authorizedFetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newPresetName.trim(),
          rules: newRule.trim() ? [{ statement: newRule.trim() }] : [],
          isDefault: presets.length === 0,
        }),
      });
      setNewPresetName('');
      setNewRule('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleAddRule = async () => {
    if (!newRule.trim()) return;
    setBusy(true);
    try {
      if (!activePreset) {
        await authorizedFetch('/api/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Default Engineering Preset',
            isDefault: true,
            rules: [{ statement: newRule.trim() }],
          }),
        });
      } else {
        await authorizedFetch(`/api/presets/${activePreset.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rules: [...activePreset.rules, { statement: newRule.trim() }],
          }),
        });
      }
      setNewRule('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveRule = async (ruleId: string) => {
    if (!activePreset) return;
    await authorizedFetch(`/api/presets/${activePreset.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rules: activePreset.rules.filter((r) => r.id !== ruleId),
      }),
    });
    await load();
  };

  return (
    <aside
      data-testid="schema-presets-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      className="er-drawer-enter fixed top-[44px] right-0 bottom-0 w-[360px] max-w-full bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] shadow-[var(--shadow-float)] z-50 flex flex-col text-[var(--text-primary)]"
    >
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-[14px] font-semibold">AI Presets</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            {activePreset ? activePreset.name : 'Create a preset to enforce rules'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2 h-7 rounded-[5px] text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* 3 Underline Tabs */}
      <div className="px-4 border-b border-[var(--border-hairline)] flex items-center gap-5 shrink-0">
        {(['rules', 'templates', 'references'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`py-2.5 text-[12.5px] font-medium capitalize border-b-2 transition-colors cursor-pointer ${
              tab === t
                ? 'border-[var(--accent-blue)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {tab === 'rules' && (
          <>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleAddRule()}
                placeholder="Add single-statement rule..."
                className="flex-1 h-8 px-2.5 rounded-[5px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleAddRule}
                className="h-8 px-3 rounded-[5px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11.5px] font-medium cursor-pointer"
              >
                Add
              </button>
            </div>

            {(!activePreset || activePreset.rules.length === 0) ? (
              <div className="text-[12px] text-[var(--text-muted)] py-6 text-center">
                No preset rules yet. Example: &ldquo;All edges must specify TLS or gRPC.&rdquo;
              </div>
            ) : (
              <div className="space-y-2">
                {activePreset.rules.map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-start justify-between gap-2 text-[12px]"
                  >
                    <span className="text-[var(--text-variant)] leading-snug">{r.statement}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(r.id)}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[#EC2C40] cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">New Preset</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Preset name..."
                  className="flex-1 h-8 px-2.5 rounded-[5px] bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreatePreset}
                  className="h-8 px-3 rounded-[5px] border border-[var(--border-default)] text-[11.5px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  Create
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'templates' && (
          <div className="space-y-2 text-[12px] text-[var(--text-muted)]">
            {activePreset?.templates.length ? (
              activePreset.templates.map((tpl) => (
                <div key={tpl.fileId} className="p-2.5 rounded-[8px] border border-[var(--border-hairline)]">
                  <div className="font-medium text-[var(--text-primary)]">{tpl.title}</div>
                  <div className="text-[11px]">Template · {tpl.fileId}</div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center">No template files linked to this preset yet.</div>
            )}
          </div>
        )}

        {tab === 'references' && (
          <div className="space-y-2 text-[12px] text-[var(--text-muted)]">
            {activePreset?.references.length ? (
              activePreset.references.map((ref) => (
                <div key={ref.fileId} className="p-2.5 rounded-[8px] border border-[var(--border-hairline)]">
                  <div className="font-medium text-[var(--text-primary)]">{ref.title}</div>
                  <div className="text-[11px]">Reference · {ref.fileId}</div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center">No reference architecture files linked yet.</div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
