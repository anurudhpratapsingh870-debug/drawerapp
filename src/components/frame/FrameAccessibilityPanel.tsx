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
      data-side="right"
      className="fixed top-[44px] bottom-0 right-0 z-40 w-full max-w-[380px] border-l border-[var(--velum-border)] oc-floating-paper oc-popover-panel shadow-[var(--shadow-l3)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13.5px] font-semibold">WCAG 2.2 A11y &amp; Readiness Gate</h2>
          <p className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate max-w-[280px]">
            {artboard ? artboard.name : 'Select an artboard'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Accessibility panel"
          className="calque-icon-btn !w-7 !h-7"
        >
          <IconClose size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12px]">
        {/* Score Summary */}
        {report && (
          <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">Compliance Score</span>
              <span
                data-testid="frame-a11y-score"
                className={`text-[18px] font-bold tabular-nums ${
                  report.failCount > 0
                    ? 'text-[var(--velum-danger)]'
                    : report.warnCount > 0
                    ? 'text-[var(--velum-brass)]'
                    : 'text-[var(--velum-pine)]'
                }`}
              >
                {report.score}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
              <div className="text-[var(--velum-pine)] font-semibold">{report.passCount} Pass</div>
              <div className="text-[var(--velum-brass)] font-semibold">{report.warnCount} Warn</div>
              <div className="text-[var(--velum-danger)] font-semibold">{report.failCount} Fail</div>
            </div>
            {(report.failCount > 0 || report.warnCount > 0) && (
              <button
                type="button"
                data-testid="frame-a11y-fix-all"
                onClick={handleFixAll}
                className="calque-btn-primary w-full !h-8 !text-[11.5px]"
              >
                Audit &amp; Auto-Fix Contrast / Touch Targets
              </button>
            )}
          </div>
        )}

        {/* Cross-Studio Handoff Actions */}
        {onPromoteBoard && (
          <div className="rounded-[8px] border border-[var(--velum-border)] p-3 space-y-2">
            <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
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
                className="calque-btn-secondary w-full !h-8 !justify-between !text-[11.5px]"
              >
                <span>Promote to Sketch &amp; Annotate</span>
                <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">Trace →</span>
              </button>
              <button
                type="button"
                data-testid="frame-handoff-plan-btn"
                onClick={() => {
                  onClose();
                  onPromoteBoard('frame-to-plan');
                }}
                className="calque-btn-primary w-full !h-8 !justify-between !text-[11.5px]"
              >
                <span>Create Frontend Tasks</span>
                <span className="tabular-nums text-[11px] opacity-80">Plan →</span>
              </button>
            </div>
          </div>
        )}

        {/* Stage Overlays: Tab Focus Order + Vision Simulator */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-[12px]">Keyboard Tab Focus Order</div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">Show 1 → 2 → 3 focus badges on stage</div>
            </div>
            <button
              type="button"
              data-testid="frame-a11y-tab-order-toggle"
              aria-pressed={Boolean(state.showTabOrder)}
              onClick={() => onUpdateState({ ...state, showTabOrder: !state.showTabOrder })}
              className={`h-7 px-3 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                state.showTabOrder
                  ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent font-semibold'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
              }`}
            >
              {state.showTabOrder ? 'Visible' : 'Off'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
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
                    className={`h-8 px-2.5 rounded-[6px] border text-[11.5px] flex items-center justify-between cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent font-semibold'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
                    }`}
                  >
                    <span>{vm.label}</span>
                    <span className="tabular-nums text-[11px] opacity-75">{vm.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Contrast & Touch Target Ledger */}
        {report && (
          <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
            <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Element Contrast Ledger ({report.issues.length})
            </div>
            <div className="space-y-1.5">
              {report.issues.map((item) => (
                <div
                  key={item.nodeId}
                  className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 space-y-1.5"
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
                      className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                        item.status === 'fail'
                          ? 'text-[var(--velum-danger)]'
                          : item.status === 'warn'
                          ? 'text-[var(--velum-brass)]'
                          : 'text-[var(--velum-pine)]'
                      }`}
                    >
                      {item.contrast.ratio}:1 · {item.contrast.grade}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--velum-ink-muted)]">
                    <div className="flex items-center gap-1.5 tabular-nums text-[11px]">
                      <span
                        className="inline-block w-3 h-3 rounded-[3px] border border-[var(--velum-border-strong)]"
                        style={{ backgroundColor: item.fgHex }}
                        title={`Foreground ${item.fgHex}`}
                      />
                      <span>on</span>
                      <span
                        className="inline-block w-3 h-3 rounded-[3px] border border-[var(--velum-border-strong)]"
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
                        className="calque-btn-primary !h-6 !px-2 tabular-nums !text-[11px]"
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
