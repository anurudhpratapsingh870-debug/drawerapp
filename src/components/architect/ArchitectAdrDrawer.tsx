import React, { useMemo, useState } from 'react';
import {
  ArchitectAdrItem,
  ExcalidrawElement,
} from '../../types/excalidraw';
import {
  IconClose,
  IconPlus,
  IconShield,
  IconTrash,
} from '../icons/VelumIcons';

export interface ArchitectAdrDrawerProps {
  adrs: ArchitectAdrItem[];
  elements: ExcalidrawElement[];
  selectedIds: string[];
  rightOffsetPx?: number;
  onAddAdr: (adr: Omit<ArchitectAdrItem, 'id' | 'code' | 'updatedAt'>) => void;
  onUpdateAdr: (adrId: string, patch: Partial<ArchitectAdrItem>) => void;
  onDeleteAdr: (adrId: string) => void;
  onToggleLinkElement: (adrId: string, elementId: string) => void;
  onFocusElement: (elementId: string) => void;
  onClose: () => void;
}

const STATUS_BADGE_CLASS: Record<ArchitectAdrItem['status'], string> = {
  Proposed: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
  Accepted: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  Superseded: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/35',
};

export function ArchitectAdrDrawer({
  adrs,
  elements,
  selectedIds,
  rightOffsetPx = 0,
  onAddAdr,
  onUpdateAdr,
  onDeleteAdr,
  onToggleLinkElement,
  onFocusElement,
  onClose,
}: ArchitectAdrDrawerProps) {
  const [showNewForm, setShowNewForm] = useState(adrs.length === 0);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<ArchitectAdrItem['status']>('Proposed');
  const [context, setContext] = useState('');
  const [decision, setDecision] = useState('');
  const [consequences, setConsequences] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(adrs[0]?.id || null);

  const elById = useMemo(
    () => new Map(elements.filter((e) => !e.isDeleted).map((e) => [e.id, e])),
    [elements]
  );

  const linkableSelected = useMemo(
    () =>
      selectedIds
        .map((id) => elById.get(id))
        .filter((e): e is ExcalidrawElement => Boolean(e && e.type !== 'arrow' && e.type !== 'line')),
    [selectedIds, elById]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddAdr({
      title: title.trim(),
      status,
      date: new Date().toISOString().slice(0, 10),
      context: context.trim() || 'Architecture trade-off under review.',
      decision: decision.trim() || 'Adopt selected topology and governance boundaries.',
      consequences: consequences.trim() || undefined,
      linkedElementIds: linkableSelected.map((el) => el.id),
    });
    setTitle('');
    setContext('');
    setDecision('');
    setConsequences('');
    setStatus('Proposed');
    setShowNewForm(false);
  };

  return (
    <aside
      data-testid="architect-adr-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ right: `${16 + rightOffsetPx}px` }}
      className="fixed top-[92px] z-40 w-[370px] max-w-[calc(100vw-32px)] max-h-[calc(100vh-112px)] rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <IconShield className="w-4 h-4 text-[var(--velum-accent)] shrink-0" />
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[var(--velum-ink)]">
              Architecture Decision Records
            </div>
            <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular">
              {adrs.length} decision{adrs.length === 1 ? '' : 's'} tracked
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="adr-new-toggle-btn"
            onClick={() => setShowNewForm((v) => !v)}
            className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <IconPlus className="w-3 h-3" />
            <span>New ADR</span>
          </button>
          <button
            type="button"
            aria-label="Close ADR Drawer"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleSubmit}
          data-testid="adr-create-form"
          className="p-3.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-2 text-[11.5px] shrink-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--velum-ink-muted)]">
              Draft ADR-{String(adrs.length + 1).padStart(3, '0')}
            </span>
            <select
              aria-label="ADR Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ArchitectAdrItem['status'])}
              className="h-6 px-2 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11px] font-semibold"
            >
              <option value="Proposed">Proposed</option>
              <option value="Accepted">Accepted</option>
              <option value="Superseded">Superseded</option>
            </select>
          </div>
          <input
            type="text"
            data-testid="adr-title-input"
            placeholder="Decision title (e.g. Use Envoy Edge + Multi-AZ Postgres)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
          />
          <textarea
            rows={2}
            data-testid="adr-context-input"
            placeholder="Context & problem statement..."
            value={context}
            onChange={(e) => setContext(e.target.value)}
            className="w-full p-2 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)] resize-none focus:outline-none focus:border-[var(--velum-accent)]"
          />
          <textarea
            rows={2}
            data-testid="adr-decision-input"
            placeholder="Architectural decision & rationale..."
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
            className="w-full p-2 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)] resize-none focus:outline-none focus:border-[var(--velum-accent)]"
          />
          {linkableSelected.length > 0 && (
            <div className="text-[10.5px] text-[var(--velum-accent)] font-medium">
              Auto-linking {linkableSelected.length} selected canvas node
              {linkableSelected.length === 1 ? '' : 's'}
            </div>
          )}
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="h-7 px-2.5 rounded-[6px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="adr-save-btn"
              className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold cursor-pointer"
            >
              Save ADR
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 velum-thin-scroll">
        {adrs.length === 0 ? (
          <div className="p-6 text-center space-y-2 text-[12px] text-[var(--velum-ink-muted)]">
            <p className="font-semibold text-[var(--velum-ink)]">No Decision Records Yet</p>
            <p className="text-[11.5px] leading-relaxed">
              Document key trade-offs as <code>ADR-001</code> and pin badges directly onto canvas services.
            </p>
          </div>
        ) : (
          adrs.map((adr) => {
            const isExpanded = expandedId === adr.id || adrs.length <= 2;
            return (
              <div
                key={adr.id}
                data-testid={`adr-card-${adr.code}`}
                className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded && expandedId === adr.id ? null : adr.id)}
                    className="min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-mono text-[10px] font-bold">
                        {adr.code}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold ${STATUS_BADGE_CLASS[adr.status]}`}
                      >
                        {adr.status}
                      </span>
                    </div>
                    <div className="text-[12.5px] font-bold text-[var(--velum-ink)] mt-1 leading-snug">
                      {adr.title}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <select
                      aria-label={`Status for ${adr.code}`}
                      value={adr.status}
                      onChange={(e) =>
                        onUpdateAdr(adr.id, { status: e.target.value as ArchitectAdrItem['status'] })
                      }
                      className="h-6 px-1.5 rounded bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[10px] font-medium"
                    >
                      <option value="Proposed">Proposed</option>
                      <option value="Accepted">Accepted</option>
                      <option value="Superseded">Superseded</option>
                    </select>
                    <button
                      type="button"
                      aria-label={`Delete ${adr.code}`}
                      onClick={() => onDeleteAdr(adr.id)}
                      className="w-6 h-6 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <IconTrash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="space-y-2 pt-1 border-t border-[var(--velum-border)]/70 text-[11.5px]">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--velum-ink-muted)]">
                        Context
                      </div>
                      <p className="text-[var(--velum-ink-secondary)] mt-0.5 leading-snug">
                        {adr.context}
                      </p>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--velum-ink-muted)]">
                        Decision
                      </div>
                      <p className="text-[var(--velum-ink)] mt-0.5 leading-snug">
                        {adr.decision}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1 pt-1">
                  {adr.linkedElementIds.map((elId) => {
                    const el = elById.get(elId);
                    if (!el) return null;
                    return (
                      <span
                        key={elId}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[10.5px]"
                      >
                        <button
                          type="button"
                          onClick={() => onFocusElement(elId)}
                          className="font-medium text-[var(--velum-accent)] hover:underline cursor-pointer max-w-[140px] truncate"
                        >
                          {(el.text || el.name || 'Node').split('\n')[0]}
                        </button>
                        <button
                          type="button"
                          aria-label={`Unlink ${el.text || 'node'} from ${adr.code}`}
                          onClick={() => onToggleLinkElement(adr.id, elId)}
                          className="text-[var(--velum-ink-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}

                  {linkableSelected.map((sel) => {
                    const linked = adr.linkedElementIds.includes(sel.id);
                    if (linked) return null;
                    return (
                      <button
                        key={`link_${sel.id}`}
                        type="button"
                        data-testid={`adr-link-selected-${adr.code}`}
                        onClick={() => onToggleLinkElement(adr.id, sel.id)}
                        className="h-5.5 px-2 rounded-[6px] border border-dashed border-[var(--velum-accent)]/50 text-[10px] font-semibold text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] cursor-pointer"
                      >
                        + Pin to {(sel.text || sel.name || 'Selection').split('\n')[0].slice(0, 18)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
