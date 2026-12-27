import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Database,
  Plus,
  Search,
  Square,
  Upload,
} from 'lucide-react';
import type { ArchModelRecord, ArchReviewFinding } from '../../../types/schemaGovernance';

interface SchemaModelsTableProps {
  models: ArchModelRecord[];
  findings: ArchReviewFinding[];
  inspectedModelKey: string | null;
  onInspectModel: (key: string) => void;
  onCreateModel: (draft: Partial<ArchModelRecord> & { name: string }) => Promise<void>;
  onBulkUpdate: (keys: string[], patch: Partial<ArchModelRecord>, summary: string) => Promise<void>;
  onOpenImport: () => void;
  onSyncFromCanvas: () => Promise<void>;
}

type GroupByOption = 'none' | 'systemGroup' | 'region' | 'owner' | 'criticality';
type SubTab = 'catalog' | 'dictionary';

export const SchemaModelsTable: React.FC<SchemaModelsTableProps> = ({
  models,
  findings,
  inspectedModelKey,
  onInspectModel,
  onCreateModel,
  onBulkUpdate,
  onOpenImport,
  onSyncFromCanvas,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('catalog');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [lifecycleFilter, setLifecycleFilter] = useState('all');
  const [groupBy, setGroupBy] = useState<GroupByOption>('systemGroup');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [bulkOwner, setBulkOwner] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<ArchModelRecord['kind']>('Service');
  const [newOwner, setNewOwner] = useState('');
  const [newRegion, setNewRegion] = useState('us-east-1');

  const findingsCountByKey = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of findings) {
      for (const k of f.affectedModelKeys) {
        m.set(k, (m.get(k) || 0) + 1);
      }
    }
    return m;
  }, [findings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return models.filter((m) => {
      if (subTab === 'dictionary' && m.kind !== 'ERD Table' && m.kind !== 'Datastore' && m.kind !== 'Cache') {
        return false;
      }
      if (kindFilter !== 'all' && m.kind !== kindFilter) return false;
      if (lifecycleFilter !== 'all' && m.lifecycle !== lifecycleFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.key.toLowerCase().includes(q) ||
        m.owner.toLowerCase().includes(q) ||
        m.database.toLowerCase().includes(q) ||
        m.runtime.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [models, search, kindFilter, lifecycleFilter, subTab]);

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ label: 'All records', items: filtered }];
    const map = new Map<string, ArchModelRecord[]>();
    for (const m of filtered) {
      const key = String(m[groupBy] || 'Unassigned');
      const list = map.get(key) || [];
      list.push(m);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [filtered, groupBy]);

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleBulkAssignOwner = async () => {
    if (!bulkOwner.trim() || selectedKeys.size === 0) return;
    await onBulkUpdate(
      Array.from(selectedKeys),
      { owner: bulkOwner.trim() },
      `Bulk assigned owner → ${bulkOwner.trim()}`
    );
    setBulkOwner('');
    setSelectedKeys(new Set());
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onCreateModel({
      name: newName.trim(),
      kind: newKind,
      owner: newOwner.trim() || 'Unassigned',
      region: newRegion.trim() || 'us-east-1',
    });
    setNewName('');
    setNewOwner('');
    setShowNewForm(false);
  };

  const uniqueKinds = Array.from(new Set(models.map((m) => m.kind)));

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      {/* Header matching Schema Dashboard #16 */}
      <div className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
              Models
            </h1>
            <div role="tablist" aria-label="Models view" className="at-seg-track !h-8">
              {(
                [
                  { id: 'catalog' as const, label: 'CMDB Catalog' },
                  { id: 'dictionary' as const, label: 'Data Dictionary' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={subTab === t.id}
                  data-active={subTab === t.id ? 'true' : 'false'}
                  onClick={() => setSubTab(t.id)}
                  className="at-seg-tab !px-2.5 !text-[12.5px]"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Canonical, versioned inventory backing every map, proposal, and review.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenImport}
            className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <button
            type="button"
            data-testid="models-new-record-btn"
            onClick={() => setShowNewForm((v) => !v)}
            className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New record
          </button>
        </div>
      </div>

      {/* Quick Create Bar */}
      {showNewForm && (
        <form
          onSubmit={handleAddRecord}
          className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            required
            placeholder="Service or datastore name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 min-w-[180px] h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
          />
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as ArchModelRecord['kind'])}
            className="h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
          >
            <option value="Service">Service</option>
            <option value="Gateway">Gateway</option>
            <option value="Datastore">Datastore</option>
            <option value="Cache">Cache</option>
            <option value="Event Bus">Event Bus</option>
            <option value="Storage">Storage</option>
            <option value="ERD Table">ERD Table</option>
            <option value="Boundary">Boundary</option>
          </select>
          <input
            type="text"
            placeholder="Owner (or Unassigned)"
            value={newOwner}
            onChange={(e) => setNewOwner(e.target.value)}
            className="w-40 h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
          />
          <input
            type="text"
            placeholder="Region"
            value={newRegion}
            onChange={(e) => setNewRegion(e.target.value)}
            className="w-28 h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-mono"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setShowNewForm(false)}
            className="h-8 px-2.5 rounded-[var(--radius-md)] text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Filter & Group Toolbar */}
      <div className="px-6 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
          <div className="relative flex-1 max-w-xs min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, key, owner, tech..."
              className="w-full h-8 pl-8 pr-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-primary)]"
            />
          </div>
          <select
            aria-label="Filter by kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)]"
          >
            <option value="all">All kinds</option>
            {uniqueKinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by lifecycle"
            value={lifecycleFilter}
            onChange={(e) => setLifecycleFilter(e.target.value)}
            className="h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)]"
          >
            <option value="all">All lifecycles</option>
            <option value="active">Active</option>
            <option value="planned">Planned</option>
            <option value="staging">Staging</option>
            <option value="degraded">Degraded</option>
            <option value="deprecated">Deprecated</option>
            <option value="retired">Retired</option>
          </select>
        </div>

        <div className="flex items-center gap-2 text-[12.5px]">
          <span className="text-[var(--text-muted)]">Group:</span>
          <select
            aria-label="Group models by"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as GroupByOption)}
            className="h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)]"
          >
            <option value="systemGroup">System</option>
            <option value="region">Region</option>
            <option value="owner">Owner</option>
            <option value="criticality">Criticality</option>
            <option value="none">Flat list</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedKeys.size > 0 && (
        <div className="px-5 py-2 border-b border-[var(--border-hairline)] bg-[var(--accent-blue-soft)] flex flex-wrap items-center gap-2 text-[12px]">
          <span className="font-semibold tabular-nums">{selectedKeys.size} selected</span>
          <input
            type="text"
            placeholder="Assign owner..."
            value={bulkOwner}
            onChange={(e) => setBulkOwner(e.target.value)}
            className="h-7 px-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11.5px]"
          />
          <button
            type="button"
            onClick={() => void handleBulkAssignOwner()}
            disabled={!bulkOwner.trim()}
            className="h-7 px-2.5 rounded-[var(--radius-sm)] calque-btn-primary text-[11.5px] font-medium disabled:opacity-45 cursor-pointer"
          >
            Assign owner
          </button>
          <button
            type="button"
            onClick={() => setSelectedKeys(new Set())}
            className="ml-auto text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Table Body */}
      <div className="flex-1 overflow-auto">
        {models.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <Database className="w-6 h-6 text-[var(--text-subtle)] mb-2" />
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">No model records yet</h2>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)] max-w-sm">
              Sync elements from your Map canvas, import SQL/Prisma/Terraform/OpenAPI, or add a record manually.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onSyncFromCanvas()}
                className="h-8 px-3.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium cursor-pointer"
              >
                Sync from canvas
              </button>
              <button
                type="button"
                onClick={onOpenImport}
                className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium cursor-pointer"
              >
                Import file
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
            No matching model records. Try clearing your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse text-[13px] bg-[var(--bg-surface)]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                <tr>
                  <th className="w-10 px-4 py-2.5" />
                  <th className="px-3 py-2.5">Resource</th>
                  <th className="px-3 py-2.5">Kind</th>
                  <th className="px-3 py-2.5">Owner</th>
                  <th className="px-3 py-2.5">Tier</th>
                  <th className="px-3 py-2.5">Placement</th>
                  <th className="px-3 py-2.5">Runtime / DB</th>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5 text-right">Rev</th>
                  <th className="px-4 py-2.5 text-right">Findings</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((grp) => (
                  <React.Fragment key={grp.label}>
                    {groupBy !== 'none' && (
                      <tr className="bg-[var(--bg-subtle)]/45 border-b border-[var(--border-hairline)]">
                        <td colSpan={10} className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                          {grp.label}{' '}
                          <span className="font-medium tabular-nums">
                            ({grp.items.length})
                          </span>
                        </td>
                      </tr>
                    )}
                    {grp.items.map((m) => {
                      const active = inspectedModelKey === m.key;
                      const isSel = selectedKeys.has(m.key);
                      const fCount = findingsCountByKey.get(m.key) || 0;
                      return (
                        <tr
                          key={m.key}
                          onClick={() => onInspectModel(m.key)}
                          className={`border-b border-[var(--border-hairline)] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--bg-subtle)]'
                              : 'hover:bg-[var(--bg-hover)]/50'
                          }`}
                        >
                          <td
                            className="px-4 py-3"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelect(m.key);
                            }}
                          >
                            <button
                              type="button"
                              aria-label={`Select ${m.name}`}
                              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              {isSel ? (
                                <CheckSquare className="w-4 h-4 text-[var(--accent-blue)]" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-3 max-w-[240px]">
                            <div className="font-semibold text-[var(--text-primary)] truncate">
                              {m.name}
                            </div>
                            <div className="font-mono text-[12px] text-[var(--text-muted)] truncate">
                              {m.key}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[var(--text-variant)] whitespace-nowrap">
                            {m.kind}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={
                                m.owner.toLowerCase() === 'unassigned'
                                  ? 'text-[var(--accent-amber)]'
                                  : 'text-[var(--text-variant)]'
                              }
                            >
                              {m.owner}
                            </span>
                          </td>
                          <td className="px-3 py-3 tabular-nums whitespace-nowrap text-[var(--text-variant)]">
                            {m.criticality}
                          </td>
                          <td className="px-3 py-3 font-mono text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                            {m.region} / {m.subnetTier}
                          </td>
                          <td className="px-3 py-3 font-mono text-[12px] text-[var(--text-variant)] truncate max-w-[180px]">
                            {m.database || m.runtime || '—'}
                          </td>
                          <td className="px-3 py-3 capitalize text-[var(--text-muted)] whitespace-nowrap">
                            {m.source}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                            {m.rev}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {fCount > 0 ? (
                              <span className="font-semibold text-[var(--accent-red)]">
                                {fCount}
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">0</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
