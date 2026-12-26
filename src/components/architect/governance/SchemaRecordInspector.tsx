import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Link2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  ArchModelHistoryEntry,
  ArchModelRecord,
  ArchReviewFinding,
  ArchThreadRecord,
} from '../../../types/schemaGovernance';

interface SchemaRecordInspectorProps {
  model: ArchModelRecord | null;
  allModels: ArchModelRecord[];
  history: ArchModelHistoryEntry[];
  findings: ArchReviewFinding[];
  threads: ArchThreadRecord[];
  onClose: () => void;
  onUpdateModel: (key: string, patch: Partial<ArchModelRecord>, summary?: string) => Promise<void>;
  onSelectModelKey: (key: string) => void;
  onCreateThread: (input: {
    modelKey: string;
    anchorLabel: string;
    body: string;
  }) => Promise<void>;
  onToggleResolveThread: (threadId: string) => Promise<void>;
}

type InspectorTab = 'details' | 'history' | 'threads';

function formatShortTime(iso: string | null): string {
  if (!iso) return 'Never synced';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const SchemaRecordInspector: React.FC<SchemaRecordInspectorProps> = ({
  model,
  allModels,
  history,
  findings,
  threads,
  onClose,
  onUpdateModel,
  onSelectModelKey,
  onCreateThread,
  onToggleResolveThread,
}) => {
  const [tab, setTab] = useState<InspectorTab>('details');
  const [draftOwner, setDraftOwner] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftRuntime, setDraftRuntime] = useState('');
  const [draftDatabase, setDraftDatabase] = useState('');
  const [draftSla, setDraftSla] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [newConnTarget, setNewConnTarget] = useState('');
  const [newConnProtocol, setNewConnProtocol] = useState('HTTPS');
  const [commentBody, setCommentBody] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!model) return;
    setDraftOwner(model.owner);
    setDraftDesc(model.description);
    setDraftRuntime(model.runtime);
    setDraftDatabase(model.database);
    setDraftSla(model.slaTarget);
    setDraftTags(model.tags.join(', '));
    setTab('details');
  }, [model?.key, model?.rev]);

  useEffect(() => {
    if (!model) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [model, onClose]);

  if (!model) return null;

  const relatedFindings = findings.filter((f) => f.affectedModelKeys.includes(model.key));
  const relatedThreads = threads.filter((t) => t.modelKey === model.key);
  const inbound = allModels.filter((m) =>
    m.connections.some((c) => c.targetModelKey === model.key)
  );

  const handleSaveDetails = async () => {
    setSaving(true);
    try {
      await onUpdateModel(
        model.key,
        {
          owner: draftOwner.trim() || 'Unassigned',
          description: draftDesc.trim(),
          runtime: draftRuntime.trim(),
          database: draftDatabase.trim(),
          slaTarget: draftSla.trim(),
          tags: draftTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        },
        'Updated record metadata in Inspector'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddConnection = async () => {
    if (!newConnTarget) return;
    const nextConns = [
      ...model.connections,
      {
        id: `conn_${model.key}_${newConnTarget}_${Date.now()}`,
        verb: 'posts_to' as const,
        targetModelKey: newConnTarget,
        protocol: newConnProtocol.trim() || undefined,
      },
    ];
    await onUpdateModel(model.key, { connections: nextConns }, `Linked to ${newConnTarget}`);
    setNewConnTarget('');
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    await onCreateThread({
      modelKey: model.key,
      anchorLabel: `on record ${model.key}`,
      body: commentBody.trim(),
    });
    setCommentBody('');
  };

  return (
    <aside
      data-testid="schema-record-inspector"
      aria-label={`Record inspector for ${model.name}`}
      className="er-drawer-enter absolute lg:static inset-y-0 right-0 z-30 w-full sm:w-[348px] shrink-0 flex flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-float)] lg:shadow-none"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-semibold truncate">{model.name}</span>
            <span className="px-1.5 py-0.5 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] text-[10.5px] font-medium text-[var(--text-muted)] shrink-0">
              {model.kind}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)] font-mono">
            <span className="truncate">{model.key}</span>
            <span>·</span>
            <span className="tabular-nums">rev {model.rev}</span>
          </div>
        </div>
        <button
          type="button"
          data-testid="inspector-close-btn"
          onClick={onClose}
          aria-label="Close record inspector"
          className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Inspector sections"
        className="px-4 border-b border-[var(--border-hairline)] flex items-center gap-4 text-[12px]"
      >
        {(
          [
            { id: 'details' as const, label: 'Details' },
            { id: 'history' as const, label: `History (${history.length})` },
            { id: 'threads' as const, label: `Notes (${relatedThreads.length})` },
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
              className={`py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                active
                  ? 'border-[var(--text-primary)] text-[var(--text-primary)] font-semibold'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-[12px]">
        {tab === 'details' && (
          <>
            {/* Provenance strip */}
            <div className="grid grid-cols-2 gap-y-2 gap-x-3 pb-4 border-b border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">Source</div>
              <div className="text-right font-medium capitalize">{model.source}</div>
              <div className="text-[var(--text-muted)]">Last synced</div>
              <div className="text-right tabular-nums text-[var(--text-variant)]">
                {formatShortTime(model.lastSyncedAt)}
              </div>
              <div className="text-[var(--text-muted)]">Placement</div>
              <div className="text-right font-mono text-[11px] truncate">
                {model.region} / {model.vpcName}
              </div>
              <div className="text-[var(--text-muted)]">Subnet tier</div>
              <div className="text-right font-medium capitalize">{model.subnetTier}</div>
            </div>

            {/* Open Findings */}
            {relatedFindings.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-red)]">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Open findings ({relatedFindings.length})
                </div>
                <div className="space-y-1.5">
                  {relatedFindings.map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] font-semibold text-[var(--text-primary)]">
                          {f.ruleCode}
                        </span>
                        <span
                          className={`text-[10px] font-semibold uppercase ${
                            f.severity === 'must_fix'
                              ? 'text-[var(--accent-red)]'
                              : 'text-[var(--accent-amber)]'
                          }`}
                        >
                          {f.severity === 'must_fix' ? 'Must fix' : 'Optional'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] text-[var(--text-variant)]">{f.title}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editable Fields */}
            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                Common &amp; Application fields
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">Description</span>
                <textarea
                  rows={2}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  placeholder="Describe purpose and data flow..."
                  className="w-full px-2.5 py-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)] resize-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Owner</span>
                  <input
                    type="text"
                    value={draftOwner}
                    onChange={(e) => setDraftOwner(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">SLA target</span>
                  <input
                    type="text"
                    value={draftSla}
                    onChange={(e) => setDraftSla(e.target.value)}
                    placeholder="99.95%"
                    className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Runtime</span>
                  <input
                    type="text"
                    value={draftRuntime}
                    onChange={(e) => setDraftRuntime(e.target.value)}
                    placeholder="Node 22 / Go"
                    className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Database</span>
                  <input
                    type="text"
                    value={draftDatabase}
                    onChange={(e) => setDraftDatabase(e.target.value)}
                    placeholder="PostgreSQL 16"
                    className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Lifecycle</span>
                  <select
                    value={model.lifecycle}
                    onChange={(e) =>
                      void onUpdateModel(model.key, {
                        lifecycle: e.target.value as ArchModelRecord['lifecycle'],
                      })
                    }
                    className="w-full h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
                  >
                    <option value="planned">Planned</option>
                    <option value="active">Active</option>
                    <option value="staging">Staging</option>
                    <option value="degraded">Degraded</option>
                    <option value="deprecated">Deprecated</option>
                    <option value="retired">Retired</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Subnet tier</span>
                  <select
                    value={model.subnetTier}
                    onChange={(e) =>
                      void onUpdateModel(model.key, {
                        subnetTier: e.target.value as ArchModelRecord['subnetTier'],
                      })
                    }
                    className="w-full h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
                  >
                    <option value="edge">Edge</option>
                    <option value="public">Public</option>
                    <option value="app">App</option>
                    <option value="data">Data (private)</option>
                    <option value="isolated">Isolated</option>
                    <option value="none">None</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">Tags (comma separated)</span>
                <input
                  type="text"
                  value={draftTags}
                  onChange={(e) => setDraftTags(e.target.value)}
                  placeholder="pci, payments, core"
                  className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
                />
              </label>

              <button
                type="button"
                disabled={saving}
                aria-busy={saving}
                onClick={() => void handleSaveDetails()}
                className="w-full h-8 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>

            {/* Connections */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                <Link2 className="w-3.5 h-3.5" />
                Connections ({model.connections.length + inbound.length})
              </div>
              {model.connections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectModelKey(c.targetModelKey)}
                  className="w-full px-2.5 py-1.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      {c.verb.replace(/_/g, ' ')}
                    </span>
                    <ArrowRight className="w-3 h-3 text-[var(--text-subtle)] shrink-0" />
                    <span className="font-medium truncate">{c.targetModelKey}</span>
                  </span>
                  {c.protocol && (
                    <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                      {c.protocol}
                    </span>
                  )}
                </button>
              ))}
              {inbound.map((src) => (
                <button
                  key={`in_${src.key}`}
                  type="button"
                  onClick={() => onSelectModelKey(src.key)}
                  className="w-full px-2.5 py-1.5 rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-medium truncate">{src.name}</span>
                  <span className="text-[10.5px] text-[var(--text-muted)]">inbound</span>
                </button>
              ))}

              {allModels.length > 1 && (
                <div className="flex items-center gap-1.5 pt-1">
                  <select
                    aria-label="Connect to resource"
                    value={newConnTarget}
                    onChange={(e) => setNewConnTarget(e.target.value)}
                    className="flex-1 min-w-0 h-7 px-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px]"
                  >
                    <option value="">Link to...</option>
                    {allModels
                      .filter((m) => m.key !== model.key)
                      .map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    value={newConnProtocol}
                    onChange={(e) => setNewConnProtocol(e.target.value)}
                    placeholder="HTTPS"
                    className="w-16 h-7 px-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddConnection()}
                    disabled={!newConnTarget}
                    aria-label="Add connection"
                    className="h-7 w-7 rounded-[var(--radius-sm)] border border-[var(--border-default)] flex items-center justify-center hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'history' && (
          <div className="space-y-3">
            {history.length === 0 ? (
              <div className="py-8 text-center text-[var(--text-muted)]">
                <Clock className="w-5 h-5 mx-auto mb-2 opacity-60" />
                No revision entries recorded yet.
              </div>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  className="pb-3 border-b border-[var(--border-hairline)] last:border-b-0 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{h.actorName}</span>
                    <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                      rev {h.rev}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--text-variant)]">{h.summary}</p>
                  <div className="text-[10.5px] text-[var(--text-muted)]">
                    {h.sourceLabel} · {formatShortTime(h.timestamp)}
                  </div>
                  {h.changedFields.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {h.changedFields.slice(0, 6).map((d, idx) => (
                        <div
                          key={`${h.id}_${idx}`}
                          className="flex items-center gap-1.5 text-[10.5px] font-mono bg-[var(--bg-subtle)] px-2 py-1 rounded-[var(--radius-xs)]"
                        >
                          <span className="text-[var(--text-muted)]">{d.field}:</span>
                          <span className="line-through opacity-60 truncate max-w-[90px]">
                            {d.before}
                          </span>
                          <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                          <span className="font-semibold truncate">{d.after}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'threads' && (
          <div className="space-y-3">
            <form onSubmit={handlePostComment} className="space-y-2">
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={`Pin a note on ${model.key}...`}
                className="w-full px-2.5 py-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)] resize-none"
              />
              <button
                type="submit"
                disabled={!commentBody.trim()}
                className="h-7 px-3 rounded-[var(--radius-md)] calque-btn-primary text-[11.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3 h-3" />
                Post note
              </button>
            </form>

            {relatedThreads.length === 0 ? (
              <div className="py-6 text-center text-[var(--text-muted)]">
                <MessageSquare className="w-5 h-5 mx-auto mb-2 opacity-60" />
                No pinned discussions on this record.
              </div>
            ) : (
              relatedThreads.map((t) => (
                <div
                  key={t.id}
                  className="p-2.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{t.authorName}</span>
                    <button
                      type="button"
                      onClick={() => void onToggleResolveThread(t.id)}
                      className="text-[10.5px] font-medium text-[var(--accent-blue)] hover:underline cursor-pointer"
                    >
                      {t.resolved ? 'Reopen' : 'Resolve'}
                    </button>
                  </div>
                  <p
                    className={`text-[12px] ${
                      t.resolved ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-variant)]'
                    }`}
                  >
                    {t.body}
                  </p>
                  <div className="text-[10.5px] text-[var(--text-subtle)]">
                    {formatShortTime(t.createdAt)}
                    {t.replies.length > 0 ? ` · ${t.replies.length} repl${t.replies.length === 1 ? 'y' : 'ies'}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Subtle warning footer if unassigned Tier 1 */}
      {model.criticality === 'Tier 1' && model.owner.toLowerCase() === 'unassigned' && (
        <div className="px-4 py-2 border-t border-[var(--border-hairline)] bg-[var(--accent-amber-soft)] flex items-center gap-2 text-[11px] text-[var(--accent-amber)]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Tier-1 resource has no assigned owner (BIZ-001).</span>
        </div>
      )}
    </aside>
  );
};
