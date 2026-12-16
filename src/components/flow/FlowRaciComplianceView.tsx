import React, { useMemo, useState } from 'react';
import {
  FlowRegulationTag,
  FlowRiskLevel,
  FlowState,
  RaciRoleCode,
  buildRaciMatrix,
  exportComplianceAuditCsv,
  exportRaciCsv,
} from '../../utils/flowEngine';
import { IconCheck, IconDownload } from '../icons/VelumIcons';

interface FlowRaciComplianceViewProps {
  title: string;
  state: FlowState;
  onUpdateState: (next: FlowState) => void;
  onShowToast: (msg: string) => void;
}

const RACI_CYCLE: RaciRoleCode[] = ['', 'R', 'A', 'C', 'I'];

function raciToneClass(code: RaciRoleCode): string {
  if (code === 'A') return 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-bold';
  if (code === 'R') return 'bg-[#dcfce7] text-[#166534] dark:bg-[#14532d]/50 dark:text-[#86efac] font-bold';
  if (code === 'C') return 'bg-[#fef3c7] text-[#92400e] dark:bg-[#78350f]/45 dark:text-[#fcd34d] font-semibold';
  if (code === 'I') return 'bg-[#f7f7f5] text-[#52525b] dark:bg-[#27272a] dark:text-[#d4d4d8] font-medium';
  return 'opacity-35 hover:opacity-80';
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FlowRaciComplianceView({
  title,
  state,
  onUpdateState,
  onShowToast,
}: FlowRaciComplianceViewProps) {
  const [subTab, setSubTab] = useState<'raci' | 'compliance'>('raci');
  const [filterReg, setFilterReg] = useState<string>('all');

  const raciRows = useMemo(() => buildRaciMatrix(state), [state]);
  const raciIssuesCount = useMemo(
    () => raciRows.filter((r) => Boolean(r.validationIssue)).length,
    [raciRows]
  );

  const handleCycleRaciCell = (nodeId: string, laneId: string, current: RaciRoleCode) => {
    const idx = RACI_CYCLE.indexOf(current);
    const nextCode = RACI_CYCLE[(idx + 1) % RACI_CYCLE.length];
    const nextOverrides = {
      ...(state.raciOverrides || {}),
      [`${nodeId}:${laneId}`]: nextCode,
    };
    onUpdateState({ ...state, raciOverrides: nextOverrides });
  };

  const handleAutoAssignAccountable = () => {
    const nextOverrides = { ...(state.raciOverrides || {}) };
    let updated = 0;
    const riskLane = state.lanes.find((l) => l.name.toLowerCase().includes('risk')) || state.lanes[0];
    for (const row of raciRows) {
      if (row.nodeType === 'start' || row.nodeType === 'end') continue;
      if (row.accountableCount === 0) {
        // Assign Accountable to non-owner lead or owner lane
        const targetLane =
          riskLane && riskLane.id !== row.ownerLaneId ? riskLane : state.lanes[0];
        if (targetLane) {
          nextOverrides[`${row.nodeId}:${targetLane.id}`] = 'A';
          updated++;
        }
      }
    }
    onUpdateState({ ...state, raciOverrides: nextOverrides });
    onShowToast(
      updated > 0 ? `Assigned Accountable (A) on ${updated} steps` : 'All steps already have A assigned'
    );
  };

  const orderedNodes = useMemo(
    () =>
      [...state.nodes]
        .sort((a, b) => a.x - b.x)
        .filter((n) => filterReg === 'all' || (n.regulationTag || 'none') === filterReg),
    [filterReg, state.nodes]
  );

  const highRiskCount = state.nodes.filter((n) => n.riskLevel === 'high').length;
  const controlledCount = state.nodes.filter(
    (n) => n.regulationTag && n.regulationTag !== 'none'
  ).length;

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-flow';

  return (
    <div
      data-testid="flow-raci-view"
      className="flex-1 overflow-y-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 sm:p-8"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="pb-5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-60">
              Governance &amp; Controls · Click Any RACI Cell to Cycle (R → A → C → I)
            </div>
            <h1 className="text-[22px] font-bold tracking-tight">RACI Matrix &amp; Risk Compliance</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-[9px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e]">
              <button
                type="button"
                data-testid="flow-raci-subtab-raci"
                onClick={() => setSubTab('raci')}
                className={`h-7 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  subTab === 'raci'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'opacity-70'
                }`}
              >
                RACI Matrix
              </button>
              <button
                type="button"
                data-testid="flow-raci-subtab-compliance"
                onClick={() => setSubTab('compliance')}
                className={`h-7 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  subTab === 'compliance'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'opacity-70'
                }`}
              >
                Risk &amp; Controls ({controlledCount})
              </button>
            </div>

            {subTab === 'raci' ? (
              <>
                {raciIssuesCount > 0 && (
                  <button
                    type="button"
                    data-testid="flow-raci-autoassign-btn"
                    onClick={handleAutoAssignAccountable}
                    className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium cursor-pointer"
                  >
                    Auto-Fill Missing (A)
                  </button>
                )}
                <button
                  type="button"
                  data-testid="flow-raci-export-csv"
                  onClick={() => {
                    downloadText(`${slug}-raci.csv`, exportRaciCsv(state), 'text/csv;charset=utf-8');
                    onShowToast('Downloaded RACI CSV');
                  }}
                  className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <IconDownload size={13} />
                  <span>Export RACI CSV</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="flow-compliance-export-csv"
                onClick={() => {
                  downloadText(
                    `${slug}-compliance.csv`,
                    exportComplianceAuditCsv(state),
                    'text/csv;charset=utf-8'
                  );
                  onShowToast('Downloaded Compliance CSV');
                }}
                className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <IconDownload size={13} />
                <span>Export Audit CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-4 text-[12px] font-mono opacity-80">
          <span>{state.nodes.length} Steps</span>
          <span aria-hidden="true">·</span>
          <span>{state.lanes.length} Actor Lanes</span>
          <span aria-hidden="true">·</span>
          <span className={raciIssuesCount > 0 ? 'text-[#d97706] font-semibold' : 'text-[#16a34a] font-semibold'}>
            {raciIssuesCount === 0
              ? 'RACI Governance Validated'
              : `${raciIssuesCount} RACI Accountability Gaps`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{highRiskCount} High-Risk Steps</span>
        </div>

        {subTab === 'raci' ? (
          <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-x-auto bg-[#ffffff] dark:bg-[#141416]">
            <table className="w-full min-w-[680px] text-left text-[12.5px] border-collapse">
              <thead>
                <tr className="bg-[#f7f7f5] dark:bg-[#1b1b1f] border-b border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10.5px] uppercase">
                  <th className="px-4 py-3">Process Step</th>
                  {state.lanes.map((lane) => (
                    <th key={lane.id} className="px-3 py-3 text-center border-l border-[#e6e6e6] dark:border-[#2a2a2e]">
                      <div className="font-semibold">{lane.name}</div>
                      <div className="text-[9.5px] opacity-60 font-normal">{lane.role}</div>
                    </th>
                  ))}
                  <th className="px-4 py-3 border-l border-[#e6e6e6] dark:border-[#2a2a2e]">
                    Validation
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                {raciRows.map((row) => (
                  <tr key={row.nodeId}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{row.stepLabel}</div>
                      <div className="font-mono text-[10px] opacity-55 uppercase">
                        {row.nodeType.replace(/_/g, ' ')}
                      </div>
                    </td>
                    {state.lanes.map((lane) => {
                      const code = row.cells[lane.id] || '';
                      return (
                        <td
                          key={lane.id}
                          className="px-2 py-2 text-center border-l border-[#e6e6e6] dark:border-[#2a2a2e]"
                        >
                          <button
                            type="button"
                            data-testid={`raci-cell-${row.nodeId}-${lane.id}`}
                            onClick={() => handleCycleRaciCell(row.nodeId, lane.id, code)}
                            className={`w-9 h-8 rounded-[7px] font-mono text-[12px] cursor-pointer transition-colors ${raciToneClass(
                              code
                            )}`}
                            title="Click to cycle R / A / C / I"
                          >
                            {code || '—'}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-4 py-2.5 border-l border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[11px]">
                      {row.validationIssue ? (
                        <span className="text-[#d97706] font-semibold">{row.validationIssue}</span>
                      ) : (
                        <span className="text-[#16a34a] inline-flex items-center gap-1 font-semibold">
                          <IconCheck size={12} /> Valid
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10.5px] uppercase opacity-65">Filter Framework:</span>
              {['all', 'SOX', 'SOC2', 'GDPR', 'HIPAA', 'ISO9001'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setFilterReg(tag)}
                  className={`h-7 px-2.5 rounded-[7px] font-mono text-[11px] cursor-pointer ${
                    filterReg === tag
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold'
                      : 'border border-[#e6e6e6] dark:border-[#2a2a2e] opacity-75'
                  }`}
                >
                  {tag === 'all' ? 'All' : tag}
                </button>
              ))}
            </div>

            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-x-auto bg-[#ffffff] dark:bg-[#141416]">
              <table className="w-full min-w-[780px] text-left text-[12px] border-collapse">
                <thead>
                  <tr className="bg-[#f7f7f5] dark:bg-[#1b1b1f] border-b border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10px] uppercase">
                    <th className="px-3.5 py-2.5">Step</th>
                    <th className="px-3 py-2.5">IT System</th>
                    <th className="px-3 py-2.5">Risk</th>
                    <th className="px-3 py-2.5">Regulation</th>
                    <th className="px-3 py-2.5">Control ID</th>
                    <th className="px-3 py-2.5">Audit Evidence Requirement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                  {orderedNodes.map((node) => (
                    <tr key={node.id}>
                      <td className="px-3.5 py-2 font-semibold">{node.label}</td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={node.itSystem || ''}
                          placeholder="e.g. Stripe"
                          onChange={(e) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id ? { ...n, itSystem: e.target.value } : n
                              ),
                            })
                          }
                          className="w-28 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 text-[11.5px]"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={node.riskLevel || 'none'}
                          onChange={(e) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id
                                  ? { ...n, riskLevel: e.target.value as FlowRiskLevel }
                                  : n
                              ),
                            })
                          }
                          className="rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 font-mono text-[11px]"
                        >
                          <option value="none">None</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={node.regulationTag || 'none'}
                          onChange={(e) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id
                                  ? { ...n, regulationTag: e.target.value as FlowRegulationTag }
                                  : n
                              ),
                            })
                          }
                          className="rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 font-mono text-[11px]"
                        >
                          <option value="none">None</option>
                          <option value="SOX">SOX</option>
                          <option value="SOC2">SOC 2</option>
                          <option value="GDPR">GDPR</option>
                          <option value="HIPAA">HIPAA</option>
                          <option value="ISO9001">ISO 9001</option>
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={node.controlId || ''}
                          placeholder="CTRL-01"
                          onChange={(e) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id ? { ...n, controlId: e.target.value } : n
                              ),
                            })
                          }
                          className="w-24 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 font-mono text-[11px]"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={node.auditEvidence || ''}
                          placeholder="Required artifact or log..."
                          onChange={(e) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id ? { ...n, auditEvidence: e.target.value } : n
                              ),
                            })
                          }
                          className="w-full min-w-[180px] rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 text-[11.5px]"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
