import React, { useMemo, useState } from 'react';
import {
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ARCH_RULE_CATEGORY_META,
  type ArchRuleCategory,
  type ArchRulePredicateKind,
  type ArchRuleRecord,
} from '../../../types/schemaGovernance';

interface SchemaRulesViewProps {
  rules: ArchRuleRecord[];
  onLoadStarterRules: () => Promise<void>;
  onUpsertRule: (rule: ArchRuleRecord, isNew: boolean) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
  onExtractRulesWithAi: (documentText: string, sourceDocRef: string) => Promise<ArchRuleRecord[]>;
  busyAction: string | null;
}

export const SchemaRulesView: React.FC<SchemaRulesViewProps> = ({
  rules,
  onLoadStarterRules,
  onUpsertRule,
  onDeleteRule,
  onExtractRulesWithAi,
  busyAction,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArchRuleCategory>('all');
  const [showNewForm, setShowNewForm] = useState(false);
  const [showExtractModal, setShowExtractModal] = useState(false);

  const [code, setCode] = useState('SEC-101');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ArchRuleCategory>('security');
  const [severity, setSeverity] = useState<'must_fix' | 'optional'>('must_fix');
  const [checkKind, setCheckKind] = useState<'programmatic' | 'ai' | 'both'>('programmatic');
  const [predicateKind, setPredicateKind] = useState<ArchRulePredicateKind>('require_private_subnet_for_data');

  const [docRef, setDocRef] = useState('architecture-standards.md');
  const [docText, setDocText] = useState('');
  const [candidates, setCandidates] = useState<ArchRuleRecord[]>([]);

  const filtered = useMemo(
    () => (categoryFilter === 'all' ? rules : rules.filter((r) => r.category === categoryFilter)),
    [rules, categoryFilter]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim()) return;
    const now = new Date().toISOString();
    const rule: ArchRuleRecord = {
      id: `rule_${code.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      description: description.trim(),
      category,
      severity,
      checkKind,
      predicateKind,
      scopeTags: [],
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };
    await onUpsertRule(rule, true);
    setTitle('');
    setDescription('');
    setShowNewForm(false);
  };

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docText.trim()) return;
    try {
      const extracted = await onExtractRulesWithAi(docText, docRef.trim() || 'policy.md');
      setCandidates(extracted);
    } catch {
      // surfaced in parent banner
    }
  };

  const handleAcceptCandidate = async (candidate: ArchRuleRecord) => {
    await onUpsertRule(candidate, true);
    setCandidates((prev) => prev.filter((c) => c.id !== candidate.id));
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      {/* Header matching Schema Dashboard #16 */}
      <div className="px-6 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            Rules
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Set architecture standards once across all 8 review categories. Programmatic and AI checks cite these codes directly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="rules-extract-ai-btn"
            onClick={() => setShowExtractModal(true)}
            className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Import from doc (AI)
          </button>
          <button
            type="button"
            data-testid="rules-new-btn"
            onClick={() => setShowNewForm((v) => !v)}
            className="h-8 px-3 rounded-[var(--radius-md)] calque-btn-primary text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New rule
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="px-5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
            categoryFilter === 'all'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          All ({rules.length})
        </button>
        {ARCH_RULE_CATEGORY_META.map((cat) => {
          const count = rules.filter((r) => r.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                categoryFilter === cat.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat.shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* New Rule Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="px-5 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] grid grid-cols-1 md:grid-cols-12 gap-3 text-[12px]"
        >
          <input
            type="text"
            required
            placeholder="Code (SEC-101)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="md:col-span-2 h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono"
          />
          <input
            type="text"
            required
            placeholder="Rule title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="md:col-span-5 h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ArchRuleCategory)}
            className="md:col-span-3 h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)]"
          >
            {ARCH_RULE_CATEGORY_META.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as 'must_fix' | 'optional')}
            className="md:col-span-2 h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)]"
          >
            <option value="must_fix">Must fix</option>
            <option value="optional">Optional</option>
          </select>
          <input
            type="text"
            placeholder="Description / enforcement criteria"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="md:col-span-6 h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)]"
          />
          <select
            value={checkKind}
            onChange={(e) => setCheckKind(e.target.value as 'programmatic' | 'ai' | 'both')}
            className="md:col-span-2 h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)]"
          >
            <option value="programmatic">Programmatic</option>
            <option value="ai">AI check</option>
            <option value="both">Both</option>
          </select>
          <select
            value={predicateKind}
            onChange={(e) => setPredicateKind(e.target.value as ArchRulePredicateKind)}
            className="md:col-span-2 h-8 px-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)]"
          >
            <option value="require_private_subnet_for_data">Private subnet for data</option>
            <option value="require_owner">Require owner</option>
            <option value="require_sla">Require SLA</option>
            <option value="require_tags">Require tags</option>
            <option value="require_naming_pattern">Naming pattern</option>
            <option value="require_protocol_labels">Protocol labels</option>
            <option value="require_no_secrets">No secrets</option>
            <option value="require_no_orphans">No orphans</option>
            <option value="require_async_queue_or_dlq">Async queue / DLQ</option>
            <option value="require_description">Require description</option>
            <option value="custom_ai">Custom AI rule</option>
          </select>
          <div className="md:col-span-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="h-8 px-2 text-[var(--text-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 px-3 rounded-[var(--radius-md)] calque-btn-primary font-medium cursor-pointer"
            >
              Save rule
            </button>
          </div>
        </form>
      )}

      {/* Rules List */}
      <div className="flex-1 overflow-auto p-5">
        {rules.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <ShieldCheck className="w-7 h-7 text-[var(--accent-blue)] mb-3" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              No governance rules enabled yet
            </h2>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)] max-w-md">
              Install the opt-in starter pack (11 enforceable rules across all 8 Eraser categories) or extract rules straight from your existing RFCs.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                data-testid="rules-install-starter-btn"
                onClick={() => void onLoadStarterRules()}
                className="h-9 px-4 rounded-[var(--radius-md)] calque-btn-primary text-[12.5px] font-medium cursor-pointer"
              >
                Install 11 starter rules
              </button>
              <button
                type="button"
                onClick={() => setShowExtractModal(true)}
                className="h-9 px-3.5 rounded-[var(--radius-md)] calque-btn-secondary text-[12.5px] font-medium cursor-pointer"
              >
                Import from RFC doc
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl space-y-2">
            {filtered.map((rule) => {
              const catMeta = ARCH_RULE_CATEGORY_META.find((c) => c.id === rule.category);
              return (
                <div
                  key={rule.id}
                  className={`p-3.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 ${
                    rule.enabled ? '' : 'opacity-60'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                        {rule.code}
                      </span>
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {rule.title}
                      </span>
                      <span
                        className={`text-[10.5px] font-semibold uppercase ${
                          rule.severity === 'must_fix'
                            ? 'text-[var(--accent-red)]'
                            : 'text-[var(--accent-amber)]'
                        }`}
                      >
                        {rule.severity === 'must_fix' ? 'Must fix' : 'Optional'}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                      {rule.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-[var(--text-subtle)]">
                      <span>{catMeta?.label || rule.category}</span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            rule.checkKind === 'ai'
                              ? 'bg-[var(--accent-blue)]'
                              : 'bg-[var(--accent-green)]'
                          }`}
                        />
                        {rule.checkKind === 'both'
                          ? 'Programmatic + AI'
                          : rule.checkKind === 'ai'
                          ? 'AI check'
                          : 'Programmatic'}
                      </span>
                      {rule.sourceDocRef && (
                        <span className="font-mono">Source: {rule.sourceDocRef}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onUpsertRule({ ...rule, enabled: !rule.enabled }, false)}
                      className="h-7 px-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[11.5px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      {rule.enabled ? 'Enabled' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete rule ${rule.code}`}
                      onClick={() => void onDeleteRule(rule.id)}
                      className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--accent-red)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Extract Rules from Document Modal */}
      {showExtractModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import rules from document"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
        >
          <div className="er-pop-in w-full max-w-xl rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] flex flex-col max-h-[85vh]">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent-blue)]" />
                <h2 className="text-[14px] font-semibold">Extract Rules from Doc / RFC</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowExtractModal(false)}
                aria-label="Close modal"
                className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-[12px]">
              <form onSubmit={handleExtract} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">Source reference</span>
                  <input
                    type="text"
                    value={docRef}
                    onChange={(e) => setDocRef(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Paste policy, RFC, or security standards Markdown
                  </span>
                  <textarea
                    rows={6}
                    value={docText}
                    onChange={(e) => setDocText(e.target.value)}
                    placeholder="e.g. All production databases storing cardholder data must live in isolated private subnets..."
                    className="w-full px-2.5 py-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] resize-y"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!docText.trim() || busyAction === 'extract-rules'}
                  className="h-8 px-4 rounded-[var(--radius-md)] calque-btn-primary font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'extract-rules' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Extract rules with AI
                </button>
              </form>

              {candidates.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    Extracted candidates ({candidates.length})
                  </div>
                  {candidates.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-[var(--radius-md)] border border-[var(--border-default)] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold">{c.code}</span>
                          <span className="font-medium truncate">{c.title}</span>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">{c.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleAcceptCandidate(c)}
                        className="h-7 px-2.5 rounded-[var(--radius-sm)] calque-btn-primary text-[11px] font-medium shrink-0 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
