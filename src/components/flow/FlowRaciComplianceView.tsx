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
import { Select } from '../ui';

interface FlowRaciComplianceViewProps {
  title: string;
  state: FlowState;
  onUpdateState: (next: FlowState) => void;
  onShowToast: (msg: string) => void;
}

const RACI_CYCLE: RaciRoleCode[] = ['', 'R', 'A', 'C', 'I'];

function raciToneClass(code: RaciRoleCode): string {
  if (code === 'A') return 'bg-[var(--velum-ink)] text-[var(--velum-bg)] font-bold';
  if (code === 'R') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold';
  if (code === 'C') return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-semibold';
  if (code === 'I') return 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] font-medium';
  return 'opacity-40 hover:opacity-85';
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
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-5 sm:p-8"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="pb-5 border-b border-[var(--velum-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Governance &amp; controls · Click any RACI cell to cycle (R → A → C → I)
            </div>
            <h1 className="text-[22px] font-bold tracking-tight">RACI Matrix &amp; Risk Compliance</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="calque-segment-track">
              <button
                type="button"
                data-testid="flow-raci-subtab-raci"
                data-active={subTab === 'raci' ? 'true' : 'false'}
                onClick={() => setSubTab('raci')}
                className="calque-segment-btn"
              >
                RACI Matrix
              </button>
              <button
                type="button"
                data-testid="flow-raci-subtab-compliance"
                data-active={subTab === 'compliance' ? 'true' : 'false'}
                onClick={() => setSubTab('compliance')}
                className="calque-segment-btn"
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
                    className="calque-btn-secondary"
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
                  className="calque-btn-primary"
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
                className="calque-btn-primary"
              >
                <IconDownload size={13} />
                <span>Export Audit CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
          <span><strong className="font-semibold text-[var(--velum-ink)]">{state.nodes.length}</strong> steps</span>
          <span aria-hidden="true">·</span>
          <span><strong className="font-semibold text-[var(--velum-ink)]">{state.lanes.length}</strong> actor lanes</span>
          <span aria-hidden="true">·</span>
          <span className={raciIssuesCount > 0 ? 'text-[var(--velum-brass)] font-semibold' : 'text-[var(--velum-pine)] font-semibold'}>
            {raciIssuesCount === 0
              ? 'RACI Governance Validated'
              : `${raciIssuesCount} RACI Accountability Gaps`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{highRiskCount} High-Risk Steps</span>
        </div>

        {subTab === 'raci' ? (
          <div className="rounded-[10px] border border-[var(--velum-border)] overflow-x-auto velum-thin-scroll bg-[var(--velum-surface)]">
            <table className="w-full min-w-[680px] text-left text-[12.5px] border-collapse">
              <thead>
                <tr className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                  <th className="px-4 py-3">Process step</th>
                  {state.lanes.map((lane) => (
                    <th key={lane.id} className="px-3 py-3 text-center border-l border-[var(--velum-border)]">
                      <div className="font-semibold text-[var(--velum-ink)]">{lane.name}</div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] font-normal">{lane.role}</div>
                    </th>
                  ))}
                  <th className="px-4 py-3 border-l border-[var(--velum-border)]">
                    Validation
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--velum-border)]">
                {raciRows.map((row) => (
                  <tr key={row.nodeId} className="hover:bg-[var(--velum-surface-muted)]/40 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{row.stepLabel}</div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] capitalize">
                        {row.nodeType.replace(/_/g, ' ')}
                      </div>
                    </td>
                    {state.lanes.map((lane) => {
                      const code = row.cells[lane.id] || '';
                      return (
                        <td
                          key={lane.id}
                          className="px-2 py-2 text-center border-l border-[var(--velum-border)]"
                        >
                          <button
                            type="button"
                            data-testid={`raci-cell-${row.nodeId}-${lane.id}`}
                            onClick={() => handleCycleRaciCell(row.nodeId, lane.id, code)}
                            className={`w-9 h-8 rounded-[6px] font-mono text-[12px] cursor-pointer transition-colors ${raciToneClass(
                              code
                            )}`}
                            title="Click to cycle R / A / C / I"
                          >
                            {code || '—'}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-4 py-2.5 border-l border-[var(--velum-border)] font-mono text-[11px]">
                      {row.validationIssue ? (
                        <span className="text-[var(--velum-brass)] font-semibold">{row.validationIssue}</span>
                      ) : (
                        <span className="text-[var(--velum-pine)] inline-flex items-center gap-1 font-semibold">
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
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Filter framework:
              </span>
              <div className="calque-segment-track">
                {['all', 'SOX', 'SOC2', 'GDPR', 'HIPAA', 'ISO9001'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    data-active={filterReg === tag ? 'true' : 'false'}
                    onClick={() => setFilterReg(tag)}
                    className="calque-segment-btn font-mono !text-[11px]"
                  >
                    {tag === 'all' ? 'All' : tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[10px] border border-[var(--velum-border)] overflow-x-auto velum-thin-scroll bg-[var(--velum-surface)]">
              <table className="w-full min-w-[780px] text-left text-[12px] border-collapse">
                <thead>
                  <tr className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                    <th className="px-3.5 py-2.5">Step</th>
                    <th className="px-3 py-2.5">IT system</th>
                    <th className="px-3 py-2.5">Risk</th>
                    <th className="px-3 py-2.5">Regulation</th>
                    <th className="px-3 py-2.5">Control ID</th>
                    <th className="px-3 py-2.5">Audit evidence requirement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--velum-border)]">
                  {orderedNodes.map((node) => (
                    <tr key={node.id} className="hover:bg-[var(--velum-surface-muted)]/40 transition-colors">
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
                          className="w-28 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] px-2 py-1 text-[11.5px] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          compact
                          ariaLabel={`Risk level for ${node.label}`}
                          value={node.riskLevel || 'none'}
                          onChange={(val) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id
                                  ? { ...n, riskLevel: val as FlowRiskLevel }
                                  : n
                              ),
                            })
                          }
                          options={[
                            { value: 'none', label: 'None' },
                            { value: 'low', label: 'Low' },
                            { value: 'medium', label: 'Medium' },
                            { value: 'high', label: 'High' },
                          ]}
                          className="min-w-[92px]"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          compact
                          ariaLabel={`Regulation tag for ${node.label}`}
                          value={node.regulationTag || 'none'}
                          onChange={(val) =>
                            onUpdateState({
                              ...state,
                              nodes: state.nodes.map((n) =>
                                n.id === node.id
                                  ? { ...n, regulationTag: val as FlowRegulationTag }
                                  : n
                              ),
                            })
                          }
                          options={[
                            { value: 'none', label: 'None' },
                            { value: 'SOX', label: 'SOX' },
                            { value: 'SOC2', label: 'SOC 2' },
                            { value: 'GDPR', label: 'GDPR' },
                            { value: 'HIPAA', label: 'HIPAA' },
                            { value: 'ISO9001', label: 'ISO 9001' },
                          ]}
                          className="min-w-[98px]"
                        />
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
                          className="w-24 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] px-2 py-1 font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent)]"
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
                          className="w-full min-w-[180px] rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] px-2 py-1 text-[11.5px] focus:outline-none focus:border-[var(--velum-accent)]"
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
