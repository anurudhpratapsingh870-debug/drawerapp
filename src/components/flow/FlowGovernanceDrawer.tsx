import React, { useRef, useState } from 'react';
import {
  FlowApprovalStage,
  FlowState,
  analyzeProcessEventLogCsv,
} from '../../utils/flowEngine';
import { IconCheck, IconClose, IconPlus } from '../icons/VelumIcons';

interface FlowGovernanceDrawerProps {
  state: FlowState;
  onUpdateState: (next: FlowState) => void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const STAGES: { id: FlowApprovalStage; label: string }[] = [
  { id: 'draft', label: 'Draft' },
  { id: 'sme-review', label: 'SME Review' },
  { id: 'compliance-approved', label: 'Compliance Approved' },
  { id: 'published', label: 'Published SOP' },
];

export function FlowGovernanceDrawer({
  state,
  onUpdateState,
  onClose,
  onShowToast,
}: FlowGovernanceDrawerProps) {
  const [tab, setTab] = useState<'approvals' | 'glossary' | 'mining'>('approvals');
  const [noteDraft, setNoteDraft] = useState('');
  const [ackActorDraft, setAckActorDraft] = useState('');
  const [newSysName, setNewSysName] = useState('');
  const [newSysCat, setNewSysCat] = useState('SaaS / API');
  const csvFileRef = useRef<HTMLInputElement | null>(null);

  const approval = state.approvalState || {
    stage: 'draft' as FlowApprovalStage,
    versionLabel: 'v1.0-draft',
    owner: 'Operations Lead',
    updatedAt: 'Today',
    history: [],
    acknowledgments: [],
  };

  const handleTransitionStage = (nextStage: FlowApprovalStage) => {
    const nextVersion =
      nextStage === 'published'
        ? `v${(state.snapshots?.length || 0) + 1}.0`
        : approval.versionLabel;

    const entry = {
      id: `app_${Date.now().toString(36)}`,
      stage: nextStage,
      actor: approval.owner || 'Operations Lead',
      note: noteDraft.trim() || `Transitioned workflow to ${nextStage}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextSnapshots =
      nextStage === 'published'
        ? [
            {
              id: `snap_${Date.now().toString(36)}`,
              versionLabel: nextVersion,
              createdAt: entry.timestamp,
              author: entry.actor,
              note: entry.note,
              nodes: state.nodes.map((n) => ({ ...n })),
              lanes: state.lanes.map((l) => ({ ...l })),
              edges: state.edges.map((e) => ({ ...e })),
            },
            ...(state.snapshots || []),
          ]
        : state.snapshots || [];

    onUpdateState({
      ...state,
      approvalState: {
        ...approval,
        stage: nextStage,
        versionLabel: nextVersion,
        updatedAt: entry.timestamp,
        history: [entry, ...approval.history],
      },
      snapshots: nextSnapshots,
    });
    setNoteDraft('');
    onShowToast(`Workflow status: ${nextStage}`);
  };

  const handleRecordAck = () => {
    const name = ackActorDraft.trim();
    if (!name) return;
    const ack = {
      id: `ack_${Date.now().toString(36)}`,
      roleOwner: name,
      versionLabel: approval.versionLabel,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    onUpdateState({
      ...state,
      approvalState: {
        ...approval,
        acknowledgments: [ack, ...(approval.acknowledgments || [])],
      },
    });
    setAckActorDraft('');
    onShowToast(`Recorded read-acknowledgment for ${name}`);
  };

  const handleAddSystem = () => {
    const clean = newSysName.trim();
    if (!clean) return;
    onUpdateState({
      ...state,
      systemGlossary: [
        ...(state.systemGlossary || []),
        {
          id: `sys_${Date.now().toString(36)}`,
          name: clean,
          category: newSysCat.trim() || 'Platform',
          ownerLaneId: state.lanes[0]?.id,
        },
      ],
    });
    setNewSysName('');
    onShowToast(`Added ${clean} to glossary`);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const overlay = analyzeProcessEventLogCsv(text, state, file.name);
    onUpdateState({ ...state, miningOverlay: overlay });
    onShowToast(`Imported ${overlay.totalCases} cases (${overlay.conformancePct}% conformance)`);
    e.target.value = '';
  };

  const handleLoadSampleEventLog = () => {
    const sampleCsv = [
      'case_id,activity,timestamp,duration_min',
      'CASE-101,Submit Enterprise Order,2026-12-10T09:00:00Z,5',
      'CASE-101,Automated KYB Check,2026-12-10T09:05:00Z,4',
      'CASE-101,Provision SSO & Vault,2026-12-10T09:09:00Z,48',
      'CASE-101,Activate Seat Metering,2026-12-10T09:57:00Z,4',
      'CASE-102,Submit Enterprise Order,2026-12-10T10:00:00Z,6',
      'CASE-102,Automated KYB Check,2026-12-10T10:06:00Z,3',
      'CASE-102,Manual Compliance Review,2026-12-10T10:09:00Z,135',
      'CASE-102,Provision SSO & Vault,2026-12-10T12:24:00Z,38',
      'CASE-102,Activate Seat Metering,2026-12-10T13:02:00Z,5',
      'CASE-103,Submit Enterprise Order,2026-12-10T11:00:00Z,4',
      'CASE-103,Provision SSO & Vault,2026-12-10T11:04:00Z,31',
    ].join('\n');
    const overlay = analyzeProcessEventLogCsv(sampleCsv, state, 'sample-q4-cases.csv');
    onUpdateState({ ...state, miningOverlay: overlay });
    onShowToast(`Process mining: ${overlay.conformancePct}% conformance across ${overlay.totalCases} cases`);
  };

  return (
    <aside
      data-testid="flow-governance-drawer"
      aria-label="Approvals, Glossary, and Process Mining Drawer"
      className="fixed top-14 right-0 bottom-0 w-full max-w-[420px] z-35 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-60">
            Process Governance
          </div>
          <div className="text-[14px] font-semibold">Approvals, Glossary &amp; Mining</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close governance drawer"
          className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
        >
          <IconClose size={15} />
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="px-4 pt-2.5 pb-2 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center gap-1">
        {(
          [
            { id: 'approvals', label: 'Approvals' },
            { id: 'glossary', label: 'Roles & Systems' },
            { id: 'mining', label: 'Process Mining' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`flow-gov-tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`flex-1 h-7 rounded-[8px] text-[11.5px] font-medium cursor-pointer ${
              tab === t.id
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                : 'bg-[#f7f7f5] dark:bg-[#1b1b1f] opacity-75'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12.5px]">
        {tab === 'approvals' && (
          <>
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] uppercase opacity-65">Lifecycle Stage</span>
                <span className="font-mono text-[11px] font-semibold">
                  {approval.versionLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {STAGES.map((st) => {
                  const active = approval.stage === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`flow-stage-btn-${st.id}`}
                      onClick={() => handleTransitionStage(st.id)}
                      className={`h-8 px-2.5 rounded-[8px] border text-[11.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416]'
                      }`}
                    >
                      {active && <IconCheck size={12} />}
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                placeholder="Sign-off note (optional)..."
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1.5 text-[12px]"
              />
            </div>

            {/* Role-Owner Change Acknowledgment Log */}
            <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="font-mono text-[10px] uppercase opacity-65">
                Role-Owner Read Acknowledgments ({approval.acknowledgments?.length || 0})
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Role owner name (e.g. Alex T.)"
                  value={ackActorDraft}
                  onChange={(e) => setAckActorDraft(e.target.value)}
                  className="flex-1 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[12px]"
                />
                <button
                  type="button"
                  onClick={handleRecordAck}
                  className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold cursor-pointer"
                >
                  Acknowledge
                </button>
              </div>
              {(approval.acknowledgments || []).map((ack) => (
                <div
                  key={ack.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px]"
                >
                  <span className="font-medium">{ack.roleOwner}</span>
                  <span className="font-mono text-[10.5px] opacity-65">
                    {ack.versionLabel} · {ack.timestamp}
                  </span>
                </div>
              ))}
            </div>

            {/* Sign-off History */}
            <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="font-mono text-[10px] uppercase opacity-65">Audit Trail</div>
              <div className="space-y-1.5">
                {approval.history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 space-y-0.5"
                  >
                    <div className="flex items-center justify-between font-mono text-[10.5px]">
                      <span className="font-semibold uppercase">{h.stage}</span>
                      <span className="opacity-60">{h.timestamp}</span>
                    </div>
                    <div className="text-[12px]">{h.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'glossary' && (
          <>
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase opacity-65">
                Actor Swimlanes &amp; Staffing Capacity (Monte Carlo Queueing)
              </div>
              {state.lanes.map((lane) => (
                <div
                  key={lane.id}
                  className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/20"
                      style={{ backgroundColor: lane.color }}
                    />
                    <span className="font-semibold text-[12.5px] truncate">{lane.name}</span>
                  </div>
                  <label className="block font-mono">
                    <span className="text-[9.5px] uppercase opacity-60">Lane Name</span>
                    <input
                      type="text"
                      aria-label={`Lane name for ${lane.name}`}
                      value={lane.name}
                      onChange={(e) =>
                        onUpdateState({
                          ...state,
                          lanes: state.lanes.map((l) =>
                            l.id === lane.id ? { ...l, name: e.target.value } : l
                          ),
                        })
                      }
                      className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 text-[11.5px] font-sans font-medium"
                    />
                  </label>
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                    <label className="block">
                      <span className="text-[9.5px] uppercase opacity-60">Role</span>
                      <input
                        type="text"
                        value={lane.role}
                        onChange={(e) =>
                          onUpdateState({
                            ...state,
                            lanes: state.lanes.map((l) =>
                              l.id === lane.id ? { ...l, role: e.target.value } : l
                            ),
                          })
                        }
                        className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9.5px] uppercase opacity-60">Staff</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={lane.staffCount ?? 2}
                        onChange={(e) =>
                          onUpdateState({
                            ...state,
                            lanes: state.lanes.map((l) =>
                              l.id === lane.id
                                ? { ...l, staffCount: Math.max(1, Number(e.target.value) || 1) }
                                : l
                            ),
                          })
                        }
                        className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9.5px] uppercase opacity-60">$/Hr</span>
                      <input
                        type="number"
                        min={0}
                        value={lane.hourlyRate ?? 85}
                        onChange={(e) =>
                          onUpdateState({
                            ...state,
                            lanes: state.lanes.map((l) =>
                              l.id === lane.id
                                ? { ...l, hourlyRate: Math.max(0, Number(e.target.value) || 0) }
                                : l
                            ),
                          })
                        }
                        className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="font-mono text-[10px] uppercase opacity-65">
                IT System Dictionary ({(state.systemGlossary || []).length})
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="System (e.g. NetSuite)"
                  value={newSysName}
                  onChange={(e) => setNewSysName(e.target.value)}
                  className="flex-1 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1 text-[12px]"
                />
                <input
                  type="text"
                  placeholder="Category"
                  value={newSysCat}
                  onChange={(e) => setNewSysCat(e.target.value)}
                  className="w-24 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1 text-[11.5px]"
                />
                <button
                  type="button"
                  onClick={handleAddSystem}
                  className="w-8 h-8 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Add system"
                >
                  <IconPlus size={13} />
                </button>
              </div>
              <div className="space-y-1">
                {(state.systemGlossary || []).map((sys) => (
                  <div
                    key={sys.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px]"
                  >
                    <span className="font-medium">{sys.name}</span>
                    <span className="font-mono text-[10.5px] opacity-60">{sys.category}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'mining' && (
          <div className="space-y-4">
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-2.5">
              <div className="font-semibold">Event-Log CSV Conformance Overlay</div>
              <p className="text-[11.5px] opacity-75 leading-relaxed">
                Upload a CSV (`case_id, activity, timestamp, duration_min`) to overlay real case counts, observed timings, and off-model conformance deviations directly onto your BPMN canvas.
              </p>
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => csvFileRef.current?.click()}
                  className="flex-1 h-8 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold cursor-pointer"
                >
                  Upload Event Log CSV
                </button>
                <button
                  type="button"
                  data-testid="flow-mining-sample-btn"
                  onClick={handleLoadSampleEventLog}
                  className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] text-[11.5px] font-medium cursor-pointer"
                >
                  Load Sample Log
                </button>
              </div>
            </div>

            {state.miningOverlay && (
              <div
                data-testid="flow-mining-summary"
                className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold truncate">
                    {state.miningOverlay.fileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateState({ ...state, miningOverlay: null })}
                    className="text-[11px] text-[#dc2626] underline cursor-pointer"
                  >
                    Clear Overlay
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-center">
                  <div className="rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-2">
                    <div className="text-[14px] font-bold tabular-nums">
                      {state.miningOverlay.totalCases}
                    </div>
                    <div className="text-[9.5px] uppercase opacity-60">Cases</div>
                  </div>
                  <div className="rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-2">
                    <div className="text-[14px] font-bold tabular-nums">
                      {state.miningOverlay.totalEvents}
                    </div>
                    <div className="text-[9.5px] uppercase opacity-60">Events</div>
                  </div>
                  <div className="rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-2">
                    <div className="text-[14px] font-bold tabular-nums">
                      {state.miningOverlay.conformancePct}%
                    </div>
                    <div className="text-[9.5px] uppercase opacity-60">Conformant</div>
                  </div>
                </div>

                {state.miningOverlay.deviations.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-mono text-[10px] uppercase text-[#d97706] font-semibold">
                      Observed Process Deviations
                    </div>
                    {state.miningOverlay.deviations.map((dev, i) => (
                      <div key={i} className="text-[11.5px] opacity-85">
                        • {dev}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
