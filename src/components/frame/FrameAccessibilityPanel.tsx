import React, { useMemo } from 'react';
import {
  FrameArtboard,
  FrameState,
  VisionSimulationMode,
  auditArtboardAccessibility,
  autoFixNodeContrast,
} from '../../utils/frameEngine';
import { CrossAppBridgeId } from '../../utils/crossAppBridgeEngine';
import { IconClose } from '../icons/VelumIcons';

interface FrameAccessibilityPanelProps {
  state: FrameState;
  artboard: FrameArtboard | null;
  onUpdateState: (next: FrameState) => void;
  onSelectNode: (artboardId: string, nodeId: string) => void;
  onPromoteBoard?: (bridgeId: CrossAppBridgeId) => void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const VISION_MODES: { id: VisionSimulationMode; label: string; hint: string }[] = [
  { id: 'none', label: 'Normal Vision', hint: 'Default' },
  { id: 'protanopia', label: 'Protanopia', hint: 'Red-blind' },
  { id: 'deuteranopia', label: 'Deuteranopia', hint: 'Green-blind' },
  { id: 'tritanopia', label: 'Tritanopia', hint: 'Blue-blind' },
  { id: 'achromatopsia', label: 'Achromatopsia', hint: 'Monochrome' },
];

export function FrameAccessibilityPanel({
  state,
  artboard,
  onUpdateState,
  onSelectNode,
  onPromoteBoard,
  onClose,
  onShowToast,
}: FrameAccessibilityPanelProps) {
  const report = useMemo(
    () => (artboard ? auditArtboardAccessibility(artboard, state.tokens) : null),
    [artboard, state.tokens]
  );

  const handleFixNode = (nodeId: string) => {
    if (!artboard) return;
    const nextArtboards = state.artboards.map((ab) =>
      ab.id !== artboard.id
        ? ab
        : {
            ...ab,
            nodes: ab.nodes.map((n) =>
              n.id === nodeId ? autoFixNodeContrast(n, state.tokens) : n
            ),
          }
    );
    onUpdateState({ ...state, artboards: nextArtboards });
    onShowToast('Auto-fixed WCAG contrast & touch target');
  };

  const handleFixAll = () => {
    if (!artboard) return;
    const nextArtboards = state.artboards.map((ab) =>
      ab.id !== artboard.id
        ? ab
        : {
            ...ab,
            nodes: ab.nodes.map((n) => autoFixNodeContrast(n, state.tokens)),
          }
    );
    onUpdateState({ ...state, artboards: nextArtboards });
    onShowToast(`Auto-fixed all elements on ${artboard.name}`);
  };

  return (
    <div
      data-testid="frame-a11y-panel"
      role="dialog"
      aria-label="WCAG Accessibility Auditor and Vision Simulator"
      className="fixed inset-y-14 right-0 z-40 w-full max-w-[390px] border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13.5px] font-semibold">WCAG 2.2 A11y &amp; Readiness Gate</h2>
          <p className="font-mono text-[10.5px] opacity-60 truncate max-w-[280px]">
            {artboard ? artboard.name : 'Select an artboard'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Accessibility panel"
          className="w-7 h-7 rounded-[8px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
        >
          <IconClose size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12px]">
        {/* Score Summary */}
        {report && (
          <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] uppercase opacity-65">Compliance Score</span>
              <span
                data-testid="frame-a11y-score"
                className={`font-mono text-[18px] font-bold tabular-nums ${
                  report.failCount > 0
                    ? 'text-[#dc2626]'
                    : report.warnCount > 0
                    ? 'text-[#d97706]'
                    : 'text-[#16a34a]'
                }`}
              >
                {report.score}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
              <div className="text-[#16a34a] font-semibold">{report.passCount} Pass</div>
              <div className="text-[#d97706] font-semibold">{report.warnCount} Warn</div>
              <div className="text-[#dc2626] font-semibold">{report.failCount} Fail</div>
            </div>
            {(report.failCount > 0 || report.warnCount > 0) && (
              <button
                type="button"
                data-testid="frame-a11y-fix-all"
                onClick={handleFixAll}
                className="w-full h-8 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold cursor-pointer"
              >
                Audit &amp; Auto-Fix Contrast / Touch Targets
              </button>
            )}
          </div>
        )}

        {/* Cross-Studio Handoff Actions */}
        {onPromoteBoard && (
          <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
              Cross-Studio Handoff
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                data-testid="frame-handoff-trace-btn"
                onClick={() => {
                  onClose();
                  onPromoteBoard('frame-to-trace');
                }}
                className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11.5px] font-medium flex items-center justify-between cursor-pointer"
              >
                <span>Promote to Sketch &amp; Annotate</span>
                <span className="font-mono text-[10px] opacity-60">Trace →</span>
              </button>
              <button
                type="button"
                data-testid="frame-handoff-plan-btn"
                onClick={() => {
                  onClose();
                  onPromoteBoard('frame-to-plan');
                }}
                className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] hover:opacity-90 text-[11.5px] font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>Create Frontend Tasks</span>
                <span className="font-mono text-[10px] opacity-75">Plan →</span>
              </button>
            </div>
          </div>
        )}

        {/* Stage Overlays: Tab Focus Order + Vision Simulator */}
        <div className="space-y-2.5 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-[12px]">Keyboard Tab Focus Order</div>
              <div className="text-[11px] opacity-60">Show 1 → 2 → 3 focus badges on stage</div>
            </div>
            <button
              type="button"
              data-testid="frame-a11y-tab-order-toggle"
              aria-pressed={Boolean(state.showTabOrder)}
              onClick={() => onUpdateState({ ...state, showTabOrder: !state.showTabOrder })}
              className={`h-7 px-3 rounded-[8px] border text-[11px] font-medium cursor-pointer ${
                state.showTabOrder
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                  : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
              }`}
            >
              {state.showTabOrder ? 'Visible' : 'Off'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
              Color-Blindness Vision Simulator
            </div>
            <div className="grid grid-cols-1 gap-1">
              {VISION_MODES.map((vm) => {
                const active = (state.visionSimulation || 'none') === vm.id;
                return (
                  <button
                    key={vm.id}
                    type="button"
                    data-testid={`frame-vision-${vm.id}`}
                    onClick={() => {
                      onUpdateState({ ...state, visionSimulation: vm.id });
                      onShowToast(`Vision simulation: ${vm.label}`);
                    }}
                    className={`h-8 px-2.5 rounded-[8px] border text-[11.5px] flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent font-semibold'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff]'
                    }`}
                  >
                    <span>{vm.label}</span>
                    <span className="font-mono text-[10px] opacity-65">{vm.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Contrast & Touch Target Ledger */}
        {report && (
          <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
              Element Contrast Ledger ({report.issues.length})
            </div>
            <div className="space-y-1.5">
              {report.issues.map((item) => (
                <div
                  key={item.nodeId}
                  className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => artboard && onSelectNode(artboard.id, item.nodeId)}
                      className="text-left font-semibold truncate hover:underline cursor-pointer"
                    >
                      {item.label}
                    </button>
                    <span
                      className={`font-mono text-[10.5px] font-semibold tabular-nums shrink-0 ${
                        item.status === 'fail'
                          ? 'text-[#dc2626]'
                          : item.status === 'warn'
                          ? 'text-[#d97706]'
                          : 'text-[#16a34a]'
                      }`}
                    >
                      {item.contrast.ratio}:1 · {item.contrast.grade}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] opacity-70">
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span
                        className="inline-block w-3 h-3 rounded border border-[#000000]/20"
                        style={{ backgroundColor: item.fgHex }}
                        title={`Foreground ${item.fgHex}`}
                      />
                      <span>on</span>
                      <span
                        className="inline-block w-3 h-3 rounded border border-[#000000]/20"
                        style={{ backgroundColor: item.bgHex }}
                        title={`Background ${item.bgHex}`}
                      />
                      <span>{item.type}</span>
                    </div>
                    {item.status !== 'pass' && (
                      <button
                        type="button"
                        data-testid={`frame-a11y-fix-${item.nodeId}`}
                        onClick={() => handleFixNode(item.nodeId)}
                        className="px-2 py-0.5 rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-mono text-[10px] font-semibold cursor-pointer"
                      >
                        Auto-Fix
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
