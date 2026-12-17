import React, { useEffect, useMemo, useState } from 'react';
import {
  DmnHitPolicy,
  FlowDmnTable,
  FlowState,
  evaluateDmnTable,
  exportDmnTablesToXml,
} from '../../utils/flowEngine';
import { IconCheck, IconDownload, IconPlus, IconTrash } from '../icons/VelumIcons';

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
  const [testInputs, setTestInputs] = useState<Record<string, string>>({
    in_risk: '22',
    in_tier: 'Tier1',
    in_arr: '45000',
  });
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

  const evalResult = useMemo(() => {
    if (!activeTable) return null;
    return evaluateDmnTable(activeTable, testInputs);
  }, [activeTable, testInputs]);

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
      className="flex-1 overflow-y-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 sm:p-8"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="pb-5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-60">
              DMN 1.3 Decision Model &amp; Notation · Linked to BPMN Gateways
            </div>
            <h1 className="text-[22px] font-bold tracking-tight">Decision Rules &amp; Evaluator</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="flow-dmn-new-btn"
              onClick={handleCreateTable}
              className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <IconPlus size={13} />
              <span>New DMN Table</span>
            </button>
            <button
              type="button"
              data-testid="flow-dmn-export-btn"
              onClick={handleDownloadDmn}
              disabled={tables.length === 0}
              className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] disabled:opacity-40 text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <IconDownload size={13} />
              <span>Export .dmn XML</span>
            </button>
          </div>
        </div>

        {/* Table Switcher Tabs */}
        {tables.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#e6e6e6] dark:border-[#2a2a2e] p-8 text-center space-y-3">
            <p className="text-[13.5px] opacity-75">
              No DMN decision tables yet. Create one to govern XOR gateways or Business Rule Tasks with testable input rules.
            </p>
            <button
              type="button"
              onClick={handleCreateTable}
              className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold cursor-pointer"
            >
              + Create First DMN Table
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {tables.map((t) => {
                const active = t.id === activeTable?.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTableId(t.id)}
                    className={`h-8 px-3 rounded-[8px] border text-[12px] font-medium cursor-pointer flex items-center gap-2 ${
                      active
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f]'
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className="font-mono text-[10px] opacity-70">{t.hitPolicy}</span>
                  </button>
                );
              })}
            </div>

            {activeTable && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Decision Table Matrix (2/3 width) */}
                <div className="lg:col-span-2 space-y-4">
                  {/* Table Metadata Controls */}
                  <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5]/60 dark:bg-[#141416] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <label className="sm:col-span-2 block space-y-1">
                      <span className="font-mono text-[10px] uppercase opacity-65">Table Name</span>
                      <input
                        type="text"
                        value={activeTable.name}
                        onChange={(e) =>
                          updateTable(activeTable.id, (t) => ({ ...t, name: e.target.value }))
                        }
                        className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[12.5px] font-medium"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="font-mono text-[10px] uppercase opacity-65">Hit Policy</span>
                      <select
                        value={activeTable.hitPolicy}
                        onChange={(e) =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            hitPolicy: e.target.value as DmnHitPolicy,
                          }))
                        }
                        className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] px-2 py-1.5 text-[12px] font-mono"
                      >
                        <option value="FIRST">FIRST (Priority)</option>
                        <option value="UNIQUE">UNIQUE (Strict)</option>
                        <option value="COLLECT">COLLECT (All)</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="font-mono text-[10px] uppercase opacity-65">Linked Step</span>
                      <select
                        value={activeTable.linkedNodeId || ''}
                        onChange={(e) =>
                          updateTable(activeTable.id, (t) => ({
                            ...t,
                            linkedNodeId: e.target.value || undefined,
                          }))
                        }
                        className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] px-2 py-1.5 text-[12px]"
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
                  <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-x-auto bg-[#ffffff] dark:bg-[#141416]">
                    <table className="w-full min-w-[600px] text-left text-[12px] border-collapse">
                      <thead>
                        <tr className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[10px] uppercase">
                          <th className="px-3 py-2.5 w-10">#</th>
                          {activeTable.inputs.map((inp, cIdx) => (
                            <th key={inp.id} className="px-2.5 py-2 border-l border-[#e6e6e6] dark:border-[#2a2a2e]">
                              <div className="flex items-center gap-1">
                                <span className="opacity-55 shrink-0">IN·</span>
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
                                  className="w-24 bg-transparent border border-transparent hover:border-[#d4d4d8] focus:border-[#000000] dark:focus:border-[#ffffff] rounded-[4px] px-1 py-0.5 font-mono text-[10.5px] normal-case font-semibold focus:outline-none"
                                />
                              </div>
                            </th>
                          ))}
                          {activeTable.outputs.map((out, oIdx) => (
                            <th
                              key={out.id}
                              className="px-2.5 py-2 border-l-2 border-[#000000]/25 dark:border-[#ffffff]/25 bg-[#eef4fb] dark:bg-[#162133]"
                            >
                              <div className="flex items-center gap-1">
                                <span className="opacity-65 shrink-0">OUT·</span>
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
                                  className="w-24 bg-transparent border border-transparent hover:border-[#d4d4d8] focus:border-[#000000] dark:focus:border-[#ffffff] rounded-[4px] px-1 py-0.5 font-mono text-[10.5px] normal-case font-semibold focus:outline-none"
                                />
                              </div>
                            </th>
                          ))}
                          <th className="px-3 py-2.5 border-l border-[#e6e6e6] dark:border-[#2a2a2e] w-16 text-right">
                            Match
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                        {activeTable.rules.map((rule, rIdx) => {
                          const isMatched = Boolean(evalResult?.matchedRuleIds.includes(rule.id));
                          return (
                            <tr
                              key={rule.id}
                              data-testid={`dmn-rule-row-${rule.id}`}
                              data-dmn-fired={isMatched ? 'true' : 'false'}
                              className={`transition-colors ${
                                isMatched
                                  ? 'bg-[#dcfce7]/70 dark:bg-[#14532d]/40 ring-1 ring-inset ring-[#16a34a]/50'
                                  : 'hover:bg-[#f7f7f5]/50 dark:hover:bg-[#1b1b1f]/40'
                              }`}
                            >
                              <td className="px-3 py-2 font-mono text-[11px] tabular-nums opacity-75">
                                <div className="flex items-center gap-1.5">
                                  <span>{rIdx + 1}</span>
                                  {isMatched && (
                                    <span
                                      key={`${rule.id}-${simPulseTick}`}
                                      className="px-1.5 py-0.5 rounded-[4px] bg-[#16a34a] text-[#ffffff] text-[9px] font-bold tracking-wider"
                                    >
                                      FIRED
                                    </span>
                                  )}
                                </div>
                              </td>
                              {activeTable.inputs.map((inp, cIdx) => (
                                <td
                                  key={inp.id}
                                  className="px-2 py-1.5 border-l border-[#e6e6e6] dark:border-[#2a2a2e]"
                                >
                                  <input
                                    type="text"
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
                                    className="w-full rounded-[6px] border border-transparent hover:border-[#e6e6e6] focus:border-[#000000] dark:focus:border-[#ffffff] bg-transparent px-2 py-1 font-mono text-[11.5px] focus:outline-none"
                                  />
                                </td>
                              ))}
                              {activeTable.outputs.map((out, oIdx) => (
                                <td
                                  key={out.id}
                                  className="px-2 py-1.5 border-l-2 border-[#000000]/20 dark:border-[#ffffff]/20"
                                >
                                  <input
                                    type="text"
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
                                    className="w-full rounded-[6px] border border-transparent hover:border-[#e6e6e6] focus:border-[#000000] dark:focus:border-[#ffffff] bg-transparent px-2 py-1 text-[12px] font-semibold focus:outline-none"
                                  />
                                </td>
                              ))}
                              <td className="px-2 py-1.5 border-l border-[#e6e6e6] dark:border-[#2a2a2e] text-center">
                                <button
                                  type="button"
                                  aria-label="Delete rule row"
                                  onClick={() =>
                                    updateTable(activeTable.id, (t) => ({
                                      ...t,
                                      rules: t.rules.filter((r) => r.id !== rule.id),
                                    }))
                                  }
                                  className="text-[#dc2626] opacity-65 hover:opacity-100 p-1 cursor-pointer"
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
                        className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium cursor-pointer"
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
                        className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] font-medium cursor-pointer"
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
                        className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[11.5px] font-medium cursor-pointer"
                      >
                        + Output Col
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteTable(activeTable.id)}
                      className="text-[11.5px] text-[#dc2626] hover:underline cursor-pointer"
                    >
                      Delete Table
                    </button>
                  </div>
                </div>

                {/* Live Interactive Rule Test Evaluator (1/3 width) */}
                <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] p-4 space-y-4">
                  <div className="space-y-0.5">
                    <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                      Interactive Test Bench
                    </div>
                    <div className="text-[14px] font-semibold">Evaluate Live Decision</div>
                  </div>

                  <div className="space-y-2.5">
                    {activeTable.inputs.map((inp) => (
                      <label key={inp.id} className="block space-y-1">
                        <span className="font-mono text-[10.5px] opacity-75">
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
                          className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] px-2.5 py-1.5 font-mono text-[12px]"
                        />
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-testid="dmn-simulate-btn"
                    onClick={handleSimulateDecision}
                    className="w-full h-9 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-semibold cursor-pointer hover:opacity-90"
                  >
                    Simulate Decision
                  </button>

                  <div className="pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2">
                    <div className="font-mono text-[10px] uppercase opacity-65">
                      Evaluated Decision Output
                    </div>
                    {evalResult?.conflictWarning && (
                      <div className="rounded-[8px] border border-[#d97706]/50 bg-[#f4ecd6] dark:bg-[#78350f]/30 p-2.5 text-[11.5px] text-[#92400e] dark:text-[#fcd34d]">
                        {evalResult.conflictWarning}
                      </div>
                    )}
                    {evalResult && evalResult.outputs.length > 0 ? (
                      <div
                        data-testid="dmn-eval-output"
                        className="rounded-[10px] border border-[#16a34a]/40 bg-[#dcfce7]/60 dark:bg-[#14532d]/30 p-3 space-y-1.5"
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
                      <div className="rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] p-3 text-[12px] opacity-70">
                        No rule matched current test inputs. Adjust inputs or add a wildcard fallback (`*`).
                      </div>
                    )}
                    <p className="text-[11px] opacity-60 leading-relaxed">
                      Supports exact values, numeric comparisons (`&lt; 30`, `&gt;= 50000`), ranges (`30..70`), and wildcard (`*`).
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
