import React, { useEffect, useMemo, useState } from 'react';
import {
  DmnHitPolicy,
  FlowDmnTable,
  FlowState,
  detectDmnIssues,
  evaluateDmnTable,
  exportDmnTablesToXml,
} from '../../utils/flowEngine';
import { IconCheck, IconDownload, IconPlus, IconSpark, IconTrash } from '../icons/VelumIcons';
import { authorizedFetch } from '../../services/clientAuth';

interface FlowDmnViewProps {
  title: string;
  state: FlowState;
  onUpdateState: (next: FlowState) => void;
  onShowToast: (msg: string) => void;
}

export function FlowDmnView({
  title,
  state,
  onUpdateState,
  onShowToast,
}: FlowDmnViewProps) {
  const tables = state.dmnTables || [];
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || '');
  const [testInputs, setTestInputs] = useState<Record<string, string>>({});
  const [aiDmnPrompt, setAiDmnPrompt] = useState('');
  const [aiDmnLoading, setAiDmnLoading] = useState(false);
  const [aiDmnError, setAiDmnError] = useState<string | null>(null);
  const [simPulseTick, setSimPulseTick] = useState(0);

  useEffect(() => {
    if (tables.length > 0 && !tables.some((t) => t.id === selectedTableId)) {
      setSelectedTableId(tables[0].id);
    }
  }, [selectedTableId, tables]);

  const activeTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || tables[0] || null,
    [selectedTableId, tables]
  );

  // Keep test evaluator input keys synced dynamically with the active table columns (audit #21)
  useEffect(() => {
    if (!activeTable) return;
    setTestInputs((prev) => {
      const next: Record<string, string> = {};
      activeTable.inputs.forEach((col) => {
        if (prev[col.id] !== undefined) {
          next[col.id] = prev[col.id];
        } else if (col.type === 'number') {
          const lower = col.name.toLowerCase();
          next[col.id] = lower.includes('score') || lower.includes('pct') || lower.includes('rate')
            ? '22'
            : '25000';
        } else if (col.type === 'boolean') {
          next[col.id] = 'true';
        } else {
          next[col.id] = col.name.toLowerCase().includes('tier') ? 'Tier1' : 'Enterprise';
        }
      });
      return next;
    });
  }, [activeTable]);

  const dmnIssues = useMemo(
    () => (activeTable ? detectDmnIssues(activeTable) : []),
    [activeTable]
  );

  const evalResult = useMemo(() => {
    if (!activeTable) return null;
    return evaluateDmnTable(activeTable, testInputs);
  }, [activeTable, testInputs]);

  const handleAiGenerateDmn = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = aiDmnPrompt.trim();
    if (!prompt && !activeTable) {
      setAiDmnError('Describe the decision policy you want AI to build.');
      return;
    }
    setAiDmnLoading(true);
    setAiDmnError(null);
    try {
      const linkedNode = activeTable?.linkedNodeId
        ? state.nodes.find((n) => n.id === activeTable.linkedNodeId) || null
        : ruleNodes[0] || null;
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'flow-generate-dmn',
          prompt: prompt || `Create routing rules for ${linkedNode?.label || title}`,
          linkedNode: linkedNode
            ? { id: linkedNode.id, label: linkedNode.label, description: linkedNode.description }
            : null,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.result) {
        throw new Error(data.error || 'Gemini DMN generation failed.');
      }
      const r = data.result;
      const stamp = Date.now().toString(36);
      const inputs = (Array.isArray(r.inputs) ? r.inputs : []).slice(0, 6).map(
        (col: { name?: string; type?: 'number' | 'string' | 'boolean' }, idx: number) => ({
          id: `in_${stamp}_${idx}`,
          name: col.name || `input_${idx + 1}`,
          type: col.type || 'string',
        })
      );
      const outputs = (Array.isArray(r.outputs) && r.outputs.length > 0
        ? r.outputs
        : [{ name: 'decision' }]
      )
        .slice(0, 3)
        .map((out: { name?: string }, idx: number) => ({
          id: `out_${stamp}_${idx}`,
          name: out.name || `output_${idx + 1}`,
        }));
      const newTable: FlowDmnTable = {
        id: `dmn_${stamp}`,
        name: r.name || 'AI Decision Table',
        linkedNodeId: linkedNode?.id,
        hitPolicy: r.hitPolicy || 'FIRST',
        inputs,
        outputs,
        rules: (Array.isArray(r.rules) ? r.rules : []).slice(0, 16).map(
          (row: { inputExprs?: string[]; outputValues?: string[]; annotation?: string }, rIdx: number) => ({
            id: `r_${stamp}_${rIdx}`,
            inputExprs: inputs.map((_: unknown, iIdx: number) => row.inputExprs?.[iIdx] ?? '*'),
            outputValues: outputs.map((_: unknown, oIdx: number) => row.outputValues?.[oIdx] ?? ''),
            annotation: row.annotation || '',
          })
        ),
      };
      onUpdateState({ ...state, dmnTables: [...tables, newTable] });
      setSelectedTableId(newTable.id);
      setAiDmnPrompt('');
      onShowToast(`AI generated "${newTable.name}" (${newTable.rules.length} rules)`);
    } catch (err) {
      setAiDmnError(err instanceof Error ? err.message : 'DMN generation failed.');
    } finally {
      setAiDmnLoading(false);
    }
  };

  const handleSimulateDecision = () => {
    if (!activeTable) return;
    setSimPulseTick((c) => c + 1);
    const res = evaluateDmnTable(activeTable, testInputs);
    if (res.matchedRuleIds.length > 0) {
      onShowToast(
        `Fired ${res.matchedRuleIds.length} rule${res.matchedRuleIds.length === 1 ? '' : 's'} (${activeTable.hitPolicy})`
      );
    } else {
      onShowToast('No decision rule matched these test inputs');
    }
  };

  const ruleNodes = useMemo(
    () =>
      state.nodes.filter(
        (n) =>
          n.type === 'business_rule_task' ||
          n.type === 'xor_gateway' ||
          n.type === 'or_gateway'
      ),
    [state.nodes]
  );

  const updateTable = (tableId: string, updater: (t: FlowDmnTable) => FlowDmnTable) => {
    onUpdateState({
      ...state,
      dmnTables: tables.map((t) => (t.id === tableId ? updater(t) : t)),
    });
  };

  const handleCreateTable = () => {
    const newId = `dmn_${Date.now().toString(36)}`;
    const newTable: FlowDmnTable = {
      id: newId,
      name: `Decision Table ${tables.length + 1}`,
      linkedNodeId: ruleNodes[0]?.id,
      hitPolicy: 'FIRST',
      inputs: [
        { id: `in_${Date.now().toString(36)}_1`, name: 'amount', type: 'number' },
        { id: `in_${Date.now().toString(36)}_2`, name: 'tier', type: 'string' },
      ],
      outputs: [{ id: `out_${Date.now().toString(36)}_1`, name: 'decision' }],
      rules: [
        {
          id: `r_${Date.now().toString(36)}_1`,
          inputExprs: ['>= 10000', '== "Enterprise"'],
          outputValues: ['Executive Sign-off'],
          annotation: 'High value contract rule',
        },
        {
          id: `r_${Date.now().toString(36)}_2`,
          inputExprs: ['*', '*'],
          outputValues: ['Standard Route'],
          annotation: 'Default fallback rule',
        },
      ],
    };
    onUpdateState({ ...state, dmnTables: [...tables, newTable] });
    setSelectedTableId(newId);
    onShowToast('Created DMN decision table');
  };

  const handleDeleteTable = (tableId: string) => {
    const nextTables = tables.filter((t) => t.id !== tableId);
    onUpdateState({ ...state, dmnTables: nextTables });
    setSelectedTableId(nextTables[0]?.id || '');
    onShowToast('Deleted DMN table');
  };

  const handleDownloadDmn = () => {
    const xml = exportDmnTablesToXml(title, tables);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-flow'}.dmn`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onShowToast('Downloaded DMN 1.3 XML');
  };

  return (
    <div
      data-testid="flow-dmn-view"
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-5 sm:p-8"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="pb-5 border-b border-[var(--velum-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              DMN 1.3 Decision Model &amp; Notation · Linked to BPMN gateways
            </div>
            <h1 className="text-[22px] font-bold tracking-tight">Decision Rules &amp; Evaluator</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="flow-dmn-new-btn"
              onClick={handleCreateTable}
              className="calque-btn-secondary"
            >
              <IconPlus size={13} />
              <span>New DMN Table</span>
            </button>
            <button
              type="button"
              data-testid="flow-dmn-export-btn"
              onClick={handleDownloadDmn}
              disabled={tables.length === 0}
              className="calque-btn-secondary disabled:opacity-40"
            >
              <IconDownload size={13} />
              <span>Export .dmn XML</span>
            </button>
          </div>
        </div>

        {/* AI DMN Rule Generator Bar */}
        <form
          onSubmit={handleAiGenerateDmn}
          data-testid="flow-dmn-ai-form"
          className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5"
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <IconSpark size={14} className="text-[var(--velum-accent-brand)] shrink-0" />
            <input
              type="text"
              aria-label="Describe policy for AI rule generation"
              data-testid="flow-dmn-ai-input"
              value={aiDmnPrompt}
              onChange={(e) => setAiDmnPrompt(e.target.value)}
              disabled={aiDmnLoading}
              placeholder="Describe policy in plain English (e.g. Auto-approve < $5k, VP > $25k, Security review for PII)..."
              className="w-full bg-transparent text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            data-testid="flow-dmn-ai-btn"
            disabled={aiDmnLoading}
            className="calque-btn-primary shrink-0 disabled:opacity-50"
          >
            {aiDmnLoading ? 'Generating…' : 'Generate Rules with AI'}
          </button>
        </form>
        {aiDmnError && (
          <div className="rounded-[8px] border border-[var(--velum-danger)]/40 bg-[var(--velum-danger)]/10 px-3 py-2 text-[12px] text-[var(--velum-danger)]">
            {aiDmnError}
          </div>
        )}

        {/* Table Switcher Tabs */}
        {tables.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-8 text-center space-y-3">
            <p className="text-[13.5px] text-[var(--velum-ink-secondary)]">
              No DMN decision tables yet. Create one to govern XOR gateways or Business Rule Tasks with testable input rules.
            </p>
            <button
              type="button"
              onClick={handleCreateTable}
              className="calque-btn-primary !h-9 !px-4 !text-[12.5px] mx-auto"
            >
              + Create First DMN Table
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div className="calque-segment-track flex-wrap">
                {tables.map((t) => {
                  const active = t.id === activeTable?.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-active={active ? 'true' : 'false'}
                      onClick={() => setSelectedTableId(t.id)}
                      className="calque-segment-btn"
                    >
                      <span>{t.name}</span>
                      <span className="font-mono text-[11px] opacity-70">{t.hitPolicy}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTable && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Decision Table Matrix (2/3 width) */}
                <div className="lg:col-span-2 space-y-4">
                  {/* Inline Quality / Overlap / Gap Analysis (audit #22) */}
                  {dmnIssues.length > 0 && (
                    <div
                      data-testid="flow-dmn-issues-banner"
                      className="rounded-[8px] border border-[var(--velum-brass)]/45 bg-[var(--velum-surface)] px-3.5 py-2.5 space-y-1 text-[12px]"
                    >
                      <div className="text-[11.5px] font-semibold text-[var(--velum-brass)]">
                        Decision rule check ({dmnIssues.length})
                      </div>
                      {dmnIssues.map((iss) => (
                        <div
                          key={iss.id}
                          className={
                            iss.severity === 'error'
                              ? 'text-[var(--velum-danger)]'
                              : 'text-[var(--velum-ink-secondary)]'
                          }
                        >
                          • {iss.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Table Metadata Controls */}
                  <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <label className="sm:col-span-12 block space-y-1">
                      <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        Table name
                      </span>
                      <input
                        type="text"
                        aria-label="DMN table name"
                        value={activeTable.name}
                        onChange={(e) =>
                          updateTable(activeTable.id, (t) => ({ ...t, name: e.target.value }))
                        }
                        className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-2.5 py-1.5 text-[12.5px] font-medium focus:outline-none focus:border-[var(--velum-accent-brand)]"
                      />
                    </label>

                    <label className="sm:col-span-6 block space-y-1">
                      <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        Hit policy
                      </span>
                      <select
                        aria-label="DMN hit policy"
                        value={activeTable.hitPolicy}
                        onChange={(e) =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            hitPolicy: e.target.value as DmnHitPolicy,
                          }))
                        }
                        className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-2 py-1.5 text-[12px] font-mono focus:outline-none focus:border-[var(--velum-accent-brand)]"
                      >
                        <option value="FIRST">FIRST (Priority)</option>
                        <option value="UNIQUE">UNIQUE (Strict)</option>
                        <option value="COLLECT">COLLECT (All)</option>
                      </select>
                    </label>

                    <label className="sm:col-span-6 block space-y-1">
                      <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        Linked step
                      </span>
                      <select
                        aria-label="Linked BPMN step"
                        value={activeTable.linkedNodeId || ''}
                        onChange={(e) =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            linkedNodeId: e.target.value || undefined,
                          }))
                        }
                        className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-2 py-1.5 text-[12px] focus:outline-none focus:border-[var(--velum-accent)]"
                      >
                        <option value="">Unlinked</option>
                        {ruleNodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Decision Table Grid */}
                  <div className="rounded-[10px] border border-[var(--velum-border)] overflow-x-auto velum-thin-scroll bg-[var(--velum-surface)]">
                    <table className="w-full min-w-[600px] text-left text-[12px] border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                          <th className="px-3 py-2.5 w-10">#</th>
                          {activeTable.inputs.map((inp, cIdx) => (
                            <th
                              key={inp.id}
                              className="px-2.5 py-2 border-l border-[var(--velum-border)]"
                            >
                              <div className="flex items-center gap-1">
                                <span className="text-[var(--velum-ink-muted)] shrink-0">In ·</span>
                                <input
                                  type="text"
                                  aria-label={`Input column ${inp.name}`}
                                  value={inp.name}
                                  onChange={(e) =>
                                    updateTable(activeTable.id, (t) => ({
                                      ...t,
                                      inputs: t.inputs.map((col, idx) =>
                                        idx === cIdx ? { ...col, name: e.target.value } : col
                                      ),
                                    }))
                                  }
                                  className="min-w-[132px] w-full bg-transparent border border-transparent hover:border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] rounded-[4px] px-1 py-0.5 font-mono text-[11px] normal-case font-semibold text-[var(--velum-ink)] focus:outline-none"
                                />
                              </div>
                            </th>
                          ))}
                          {activeTable.outputs.map((out, oIdx) => (
                            <th
                              key={out.id}
                              className="px-2.5 py-2 border-l-2 border-[var(--velum-border-strong)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink)]"
                            >
                              <div className="flex items-center gap-1">
                                <span className="opacity-70 shrink-0">Out ·</span>
                                <input
                                  type="text"
                                  aria-label={`Output column ${out.name}`}
                                  value={out.name}
                                  onChange={(e) =>
                                    updateTable(activeTable.id, (t) => ({
                                      ...t,
                                      outputs: t.outputs.map((col, idx) =>
                                        idx === oIdx ? { ...col, name: e.target.value } : col
                                      ),
                                    }))
                                  }
                                  className="min-w-[120px] w-full bg-transparent border border-transparent hover:border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] rounded-[4px] px-1 py-0.5 font-mono text-[11px] normal-case font-semibold focus:outline-none"
                                />
                              </div>
                            </th>
                          ))}
                          <th className="px-3 py-2.5 border-l border-[var(--velum-border)] w-16 text-right">
                            Match
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--velum-border)]">
                        {activeTable.rules.map((rule, rIdx) => {
                          const isMatched = Boolean(evalResult?.matchedRuleIds.includes(rule.id));
                          return (
                            <tr
                              key={rule.id}
                              data-testid={`dmn-rule-row-${rule.id}`}
                              data-dmn-fired={isMatched ? 'true' : 'false'}
                              className={`transition-colors ${
                                isMatched
                                  ? 'bg-[#dcfce7]/70 dark:bg-[#14532d]/40 ring-1 ring-inset ring-[var(--velum-pine)]/50'
                                  : 'hover:bg-[var(--velum-surface-muted)]/60'
                              }`}
                            >
                              <td className="px-3 py-2 font-mono text-[11px] tabular-nums text-[var(--velum-ink-secondary)]">
                                <div className="flex items-center gap-1.5">
                                  <span>{rIdx + 1}</span>
                                  {isMatched && (
                                    <span
                                      key={`${rule.id}-${simPulseTick}`}
                                      className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-pine)] text-[#ffffff] text-[10.5px] font-semibold"
                                    >
                                      Fired
                                    </span>
                                  )}
                                </div>
                              </td>
                              {activeTable.inputs.map((inp, cIdx) => (
                                <td
                                  key={inp.id}
                                  className="px-2 py-1.5 border-l border-[var(--velum-border)]"
                                >
                                  <input
                                    type="text"
                                    aria-label={`Rule ${rIdx + 1} input ${inp.name}`}
                                    value={rule.inputExprs[cIdx] ?? '*'}
                                    onChange={(e) =>
                                      updateTable(activeTable.id, (t) => ({
                                        ...t,
                                        rules: t.rules.map((r) =>
                                          r.id === rule.id
                                            ? {
                                                ...r,
                                                inputExprs: r.inputExprs.map((val, i) =>
                                                  i === cIdx ? e.target.value : val
                                                ),
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-full rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] bg-transparent px-2 py-1 font-mono text-[11.5px] focus:outline-none"
                                  />
                                </td>
                              ))}
                              {activeTable.outputs.map((out, oIdx) => (
                                <td
                                  key={out.id}
                                  className="px-2 py-1.5 border-l-2 border-[var(--velum-border-strong)]"
                                >
                                  <input
                                    type="text"
                                    aria-label={`Rule ${rIdx + 1} output ${out.name}`}
                                    value={rule.outputValues[oIdx] ?? ''}
                                    onChange={(e) =>
                                      updateTable(activeTable.id, (t) => ({
                                        ...t,
                                        rules: t.rules.map((r) =>
                                          r.id === rule.id
                                            ? {
                                                ...r,
                                                outputValues: r.outputValues.map((val, i) =>
                                                  i === oIdx ? e.target.value : val
                                                ),
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-full rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent)] bg-transparent px-2 py-1 text-[12px] font-semibold focus:outline-none"
                                  />
                                </td>
                              ))}
                              <td className="px-2 py-1.5 border-l border-[var(--velum-border)] text-center">
                                <button
                                  type="button"
                                  aria-label="Delete rule row"
                                  onClick={() =>
                                    updateTable(activeTable.id, (t) => ({
                                      ...t,
                                      rules: t.rules.filter((r) => r.id !== rule.id),
                                    }))
                                  }
                                  className="text-[var(--velum-danger)] opacity-70 hover:opacity-100 p-1 rounded-[4px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                                >
                                  <IconTrash size={12} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="flow-dmn-add-rule-btn"
                        onClick={() =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            rules: [
                              ...t.rules,
                              {
                                id: `r_${Date.now().toString(36)}`,
                                inputExprs: t.inputs.map(() => '*'),
                                outputValues: t.outputs.map(() => 'Route'),
                              },
                            ],
                          }))
                        }
                        className="calque-btn-secondary"
                      >
                        + Add Decision Rule
                      </button>
                      <button
                        type="button"
                        data-testid="flow-dmn-add-input-btn"
                        onClick={() =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            inputs: [
                              ...t.inputs,
                              {
                                id: `in_${Date.now().toString(36)}`,
                                name: `input${t.inputs.length + 1}`,
                                type: 'string',
                              },
                            ],
                            rules: t.rules.map((r) => ({ ...r, inputExprs: [...r.inputExprs, '*'] })),
                          }))
                        }
                        className="calque-btn-secondary !text-[11.5px]"
                      >
                        + Input Col
                      </button>
                      <button
                        type="button"
                        data-testid="flow-dmn-add-output-btn"
                        onClick={() =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            outputs: [
                              ...t.outputs,
                              {
                                id: `out_${Date.now().toString(36)}`,
                                name: `output${t.outputs.length + 1}`,
                              },
                            ],
                            rules: t.rules.map((r) => ({ ...r, outputValues: [...r.outputValues, 'OK'] })),
                          }))
                        }
                        className="calque-btn-secondary !text-[11.5px]"
                      >
                        + Output Col
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteTable(activeTable.id)}
                      className="text-[11.5px] text-[var(--velum-danger)] hover:underline cursor-pointer"
                    >
                      Delete Table
                    </button>
                  </div>
                </div>

                {/* Live Interactive Rule Test Evaluator (1/3 width) */}
                <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4 space-y-4">
                  <div className="space-y-0.5">
                    <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Interactive test bench
                    </div>
                    <div className="text-[14px] font-semibold">Evaluate Live Decision</div>
                  </div>

                  <div className="space-y-2.5">
                    {activeTable.inputs.map((inp) => (
                      <label key={inp.id} className="block space-y-1">
                        <span className="font-mono text-[11px] text-[var(--velum-ink-secondary)]">
                          {inp.name} ({inp.type})
                        </span>
                        <input
                          type="text"
                          data-testid={`dmn-test-input-${inp.name}`}
                          value={testInputs[inp.id] ?? testInputs[inp.name] ?? ''}
                          onChange={(e) =>
                            setTestInputs((prev) => ({
                              ...prev,
                              [inp.id]: e.target.value,
                              [inp.name]: e.target.value,
                            }))
                          }
                          placeholder={inp.type === 'number' ? 'e.g. 25' : 'e.g. Tier1'}
                          className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-2.5 py-1.5 font-mono text-[12px] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-testid="dmn-simulate-btn"
                    onClick={handleSimulateDecision}
                    className="calque-btn-primary w-full !h-9 !text-[12.5px] justify-center"
                  >
                    Simulate Decision
                  </button>

                  <div className="pt-3 border-t border-[var(--velum-border)] space-y-2">
                    <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Evaluated decision output
                    </div>
                    {evalResult?.conflictWarning && (
                      <div className="rounded-[8px] border border-[var(--velum-brass)]/50 bg-[#f4ecd6] dark:bg-[#78350f]/30 p-2.5 text-[11.5px] text-[#92400e] dark:text-[#fcd34d]">
                        {evalResult.conflictWarning}
                      </div>
                    )}
                    {evalResult && evalResult.outputs.length > 0 ? (
                      <div
                        data-testid="dmn-eval-output"
                        className="rounded-[8px] border border-[var(--velum-pine)]/40 bg-[#dcfce7]/60 dark:bg-[#14532d]/30 p-3 space-y-1.5"
                      >
                        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#166534] dark:text-[#86efac]">
                          <IconCheck size={13} />
                          <span>
                            Matched {evalResult.matchedRuleIds.length} rule
                            {evalResult.matchedRuleIds.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        {evalResult.outputs.map((outObj, idx) => (
                          <div key={idx} className="font-mono text-[11.5px] space-y-0.5">
                            {Object.entries(outObj).map(([k, v]) => (
                              <div key={k} className="flex justify-between gap-2">
                                <span className="opacity-70">{k}:</span>
                                <span className="font-bold">{v}</span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3 text-[12px] text-[var(--velum-ink-secondary)]">
                        No rule matched current test inputs. Adjust inputs or add a wildcard fallback (<code className="font-mono text-[11px] px-1 py-0.5 rounded bg-[var(--velum-surface-muted)]">*</code>).
                      </div>
                    )}
                    <p className="text-[11px] text-[var(--velum-ink-muted)] leading-relaxed">
                      Supports exact values, numeric comparisons (<code className="font-mono text-[10.5px]">&lt; 30</code>, <code className="font-mono text-[10.5px]">&gt;= 50000</code>), ranges (<code className="font-mono text-[10.5px]">30..70</code>), and wildcard (<code className="font-mono text-[10.5px]">*</code>).
                    </p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

