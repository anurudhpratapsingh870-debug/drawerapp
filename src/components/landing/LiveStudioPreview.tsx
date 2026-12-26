import React from 'react';
import type { SubAppId } from '../../types/excalidraw';
import { INITIAL_SCENES } from '../../data/seedWorkspace';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { HdFolderGlyph, HdStudioBadge, HdWorkflowIcon } from '../icons/HdUiIcons';
import { STUDIO_IDENTITY, getFolderIdentityColors } from '../../utils/studioIdentity';

export type LiveStudioPreviewKey = SubAppId | 'workspace' | 'ai';

function getSeedElements(appType: SubAppId) {
  const scene = INITIAL_SCENES.find((s) => s.appType === appType);
  return (scene?.elements || []).filter((e) => !e.isDeleted);
}

function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = React.useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

/**
 * Crisp high-DPI React + SVG live stage previews for all 8 Calque studios + Workspace & AI.
 * Replaces blurry raster JPEG screenshots on landing pages with razor-sharp semantic UI & SVG vectors.
 */
export function LiveStudioPreview({
  previewKey,
}: {
  previewKey: LiveStudioPreviewKey;
}) {
  const isDark = useIsDarkTheme();
  const thumbTheme = isDark ? 'dark' : 'light';
  if (previewKey === 'sketch' || previewKey === 'workshop' || previewKey === 'architect') {
    const els = getSeedElements(previewKey);
    const badgeLabel =
      previewKey === 'sketch'
        ? 'Select · Pen · Sticky · Shapes'
        : previewKey === 'workshop'
          ? '19 Votes · 3 Clusters · Timer 04:20'
          : 'Schema.sql ↔ Live ERD · Auto-Layout';

    return (
      <div className="relative w-full h-full bg-[var(--velum-canvas-bg)] flex flex-col justify-between overflow-hidden select-none">
        {/* Crisp top studio sub-toolbar */}
        <div className="h-8 px-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5">
            <HdStudioBadge appType={previewKey} size={14} />
            <span className="text-[11px] font-semibold text-[var(--velum-ink)]">
              {STUDIO_IDENTITY[previewKey].label} Canvas
            </span>
          </div>
          <span className="text-[10.5px] font-medium text-[var(--velum-ink-muted)] truncate">
            {badgeLabel}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold tabular-nums shrink-0"
            style={{
              backgroundColor: STUDIO_IDENTITY[previewKey].softVar,
              color: STUDIO_IDENTITY[previewKey].colorVar,
            }}
          >
            100% HD
          </span>
        </div>

        {/* Live SVG vector diagram preview */}
        <div className="flex-1 min-h-0 p-2 bg-[var(--velum-canvas-bg)]">
          <div className="w-full h-full rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden">
            <SceneThumbnailSVG
              elements={els}
              backgroundColor="var(--velum-surface)"
              theme={thumbTheme}
              staticPreview
            />
          </div>
        </div>
      </div>
    );
  }

  if (previewKey === 'plan') {
    const tracks = [
      { sprint: 'Sprint 14', title: 'Auth & RBAC v2', owner: 'Priya', pts: '8p', startCol: 1, span: 5, accent: 'var(--studio-plan)', soft: 'var(--studio-plan-soft)' },
      { sprint: 'Sprint 14', title: '8-App Unified Nav', owner: 'Maya', pts: '5p', startCol: 3, span: 5, accent: 'var(--studio-schema)', soft: 'var(--studio-schema-soft)' },
      { sprint: 'Critical', title: 'Billing Webhook SLA', owner: 'Alex', pts: '13p', startCol: 4, span: 4, accent: 'var(--studio-trace)', soft: 'var(--studio-trace-soft)' },
      { sprint: 'Milestone', title: 'GA Launch Sign-Off', owner: 'Team', pts: '3p', startCol: 7, span: 4, accent: 'var(--studio-frame)', soft: 'var(--studio-frame-soft)' },
    ];
    return (
      <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col justify-between gap-2.5 overflow-hidden select-none">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--velum-border)] pb-2">
          <div className="flex items-center gap-2">
            <HdStudioBadge appType="plan" size={16} />
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Q3 Release Roadmap
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px] tabular-nums">
            <span
              className="px-2 py-0.5 rounded-[5px] font-semibold"
              style={{ backgroundColor: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }}
            >
              74% Burned
            </span>
            <span
              className="px-2 py-0.5 rounded-[5px] font-medium"
              style={{ backgroundColor: 'var(--studio-schema-soft)', color: 'var(--studio-schema)' }}
            >
              29 / 36 pts
            </span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-1.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] px-1">
          <span className="col-span-3">Initiative</span>
          <span className="col-span-3 text-center">Jul</span>
          <span className="col-span-3 text-center">Aug</span>
          <span className="col-span-3 text-center">Sep</span>
        </div>

        <div className="flex-1 flex flex-col justify-center gap-2">
          {tracks.map((t) => (
            <div key={t.title} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-3 min-w-0">
                <div className="text-[11px] font-medium text-[var(--velum-ink)] truncate">{t.title}</div>
                <div className="text-[9.5px] text-[var(--velum-ink-muted)] truncate">{t.owner} · {t.pts}</div>
              </div>
              <div className="col-span-9 grid grid-cols-10 items-center bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[6px] p-1">
                <div
                  className="rounded-[5px] px-2 py-1 text-[10.5px] font-semibold truncate border"
                  style={{
                    gridColumn: `${t.startCol} / span ${t.span}`,
                    backgroundColor: t.soft,
                    color: t.accent,
                    borderColor: t.accent,
                  }}
                >
                  {t.title}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (previewKey === 'frame') {
    const screens = [
      { title: '01 · Sign In', dim: '393×852', accent: 'var(--studio-frame)', soft: 'var(--studio-frame-soft)', btn: 'Continue →' },
      { title: '02 · Workspace', dim: 'Auto-Layout', accent: 'var(--studio-schema)', soft: 'var(--studio-schema-soft)', btn: 'Open Board' },
      { title: '03 · Inspect', dim: 'Tailwind JSX', accent: 'var(--studio-plan)', soft: 'var(--studio-plan-soft)', btn: 'Copy Code' },
    ];
    return (
      <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col gap-2.5 overflow-hidden select-none">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2">
          <div className="flex items-center gap-2">
            <HdStudioBadge appType="frame" size={16} />
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Checkout Mobile Prototype &amp; Dev Inspect
            </span>
          </div>
          <span
            className="px-2 py-0.5 rounded-[5px] text-[10px] font-mono font-semibold"
            style={{ backgroundColor: 'var(--studio-frame-soft)', color: 'var(--studio-frame)' }}
          >
            gap-3 · rounded-lg
          </span>
        </div>

        <div className="flex-1 grid grid-cols-3 gap-2.5 items-stretch min-h-0">
          {screens.map((sc) => (
            <div
              key={sc.title}
              className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[var(--velum-ink)] truncate">{sc.title}</span>
                <span className="text-[9.5px] tabular-nums text-[var(--velum-ink-muted)] shrink-0">{sc.dim}</span>
              </div>
              <div
                className="flex-1 rounded-[7px] p-2 flex flex-col justify-between border border-[var(--velum-border)]"
                style={{ backgroundColor: sc.soft }}
              >
                <div className="space-y-1.5">
                  <div className="h-2 w-2/3 rounded-full opacity-75" style={{ backgroundColor: sc.accent }} />
                  <div className="h-1.5 w-1/2 rounded-full bg-[var(--velum-ink-muted)]/35" />
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div className="h-6 rounded-[4px] bg-[var(--velum-surface)] border border-[var(--velum-border)]" />
                  <div className="h-6 rounded-[4px] bg-[var(--velum-surface)] border border-[var(--velum-border)]" />
                </div>
              </div>
              <div
                className="h-6 rounded-[6px] flex items-center justify-center text-[10.5px] font-semibold text-[var(--velum-on-accent-brand)]"
                style={{ backgroundColor: sc.accent }}
              >
                {sc.btn}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (previewKey === 'flow') {
    return (
      <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col justify-between gap-2 overflow-hidden select-none">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2">
          <div className="flex items-center gap-2">
            <HdStudioBadge appType="flow" size={16} />
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Order-to-Cash · BPMN Swimlanes
            </span>
          </div>
          <span
            className="px-2 py-0.5 rounded-[5px] text-[10px] font-semibold tabular-nums"
            style={{ backgroundColor: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }}
          >
            Health 94/100 · 0 Errors
          </span>
        </div>

        <div className="flex-1 flex flex-col justify-center gap-2.5">
          <div className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 flex items-center gap-2 overflow-hidden">
            <span className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] w-20 shrink-0">
              Billing Ops
            </span>
            <span
              className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold shrink-0"
              style={{ backgroundColor: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }}
            >
              Start Event
            </span>
            <span className="text-[var(--velum-ink-muted)]">→</span>
            <span
              className="px-2.5 py-1 rounded-[6px] border text-[10.5px] font-medium truncate"
              style={{ backgroundColor: 'var(--studio-flow-soft)', color: 'var(--studio-flow)', borderColor: 'var(--studio-flow)' }}
            >
              Validate Tax Schema (2m)
            </span>
            <span className="text-[var(--velum-ink-muted)]">→</span>
            <span
              className="px-2.5 py-1 rounded-[6px] text-[10.5px] font-semibold shrink-0"
              style={{ backgroundColor: 'var(--studio-trace-soft)', color: 'var(--studio-trace)' }}
            >
              ◆ XOR &gt; $10k
            </span>
          </div>

          <div className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 flex items-center gap-2 overflow-hidden">
            <span className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] w-20 shrink-0">
              Risk &amp; Ship
            </span>
            <span
              className="px-2.5 py-1 rounded-[6px] border text-[10.5px] font-medium truncate"
              style={{ backgroundColor: 'var(--studio-huddle-soft)', color: 'var(--studio-huddle)', borderColor: 'var(--studio-huddle)' }}
            >
              Compliance Approval (18m)
            </span>
            <span className="text-[var(--velum-ink-muted)]">→</span>
            <span
              className="px-2.5 py-1 rounded-[6px] text-[10.5px] font-medium truncate"
              style={{ backgroundColor: 'var(--studio-schema-soft)', color: 'var(--studio-schema)' }}
            >
              Dispatch &amp; Webhook (4m)
            </span>
            <span className="text-[var(--velum-ink-muted)]">→</span>
            <span className="px-2.5 py-1 rounded-full bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[10.5px] font-semibold shrink-0">
              Complete
            </span>
          </div>
        </div>

        <div className="text-[10.5px] text-[var(--velum-ink-muted)] tabular-nums flex items-center justify-between pt-1 border-t border-[var(--velum-border)]">
          <span>Simulated Cycle Time: 24m median</span>
          <span>SLA Target: &lt; 30m</span>
        </div>
      </div>
    );
  }

  if (previewKey === 'atlas') {
    return (
      <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col justify-between gap-2 overflow-hidden select-none">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2">
          <div className="flex items-center gap-2">
            <HdStudioBadge appType="atlas" size={16} />
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              2026 Platform Strategy Map
            </span>
          </div>
          <span
            className="px-2 py-0.5 rounded-[5px] text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--studio-atlas-soft)', color: 'var(--studio-atlas)' }}
          >
            Mind Map · Decision Score 9.2
          </span>
        </div>

        <div className="flex-1 grid grid-cols-3 gap-2.5 items-center">
          <div className="space-y-2">
            <div
              className="rounded-[8px] border p-2 text-[11px] font-medium"
              style={{ backgroundColor: 'var(--studio-plan-soft)', borderColor: 'var(--studio-plan)', color: 'var(--velum-ink)' }}
            >
              01 · Offline-First Vault
            </div>
            <div
              className="rounded-[8px] border p-2 text-[11px] font-medium"
              style={{ backgroundColor: 'var(--studio-trace-soft)', borderColor: 'var(--studio-trace)', color: 'var(--velum-ink)' }}
            >
              02 · RBAC &amp; Audit Logs
            </div>
          </div>

          <div
            className="rounded-[12px] p-3 text-center border-2 shadow-[var(--shadow-l1)] bg-[var(--velum-surface)]"
            style={{ borderColor: 'var(--studio-atlas)' }}
          >
            <div
              className="text-[9.5px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: 'var(--studio-atlas)' }}
            >
              Root Strategy
            </div>
            <div className="text-[12.5px] font-bold text-[var(--velum-ink)] mt-0.5">
              Calque v3 Suite
            </div>
            <div className="text-[10px] text-[var(--velum-ink-muted)] mt-0.5 tabular-nums">
              4 Pillars · 12 OKRs
            </div>
          </div>

          <div className="space-y-2">
            <div
              className="rounded-[8px] border p-2 text-[11px] font-medium"
              style={{ backgroundColor: 'var(--studio-frame-soft)', borderColor: 'var(--studio-frame)', color: 'var(--velum-ink)' }}
            >
              03 · Live Cross-Links
            </div>
            <div
              className="rounded-[8px] border p-2 text-[11px] font-medium"
              style={{ backgroundColor: 'var(--studio-schema-soft)', borderColor: 'var(--studio-schema)', color: 'var(--velum-ink)' }}
            >
              04 · AI Topology Diff
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (previewKey === 'deck') {
    return (
      <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col gap-2 overflow-hidden select-none">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2">
          <div className="flex items-center gap-2">
            <HdStudioBadge appType="deck" size={16} />
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Q3 Architecture &amp; Delivery Review
            </span>
          </div>
          <span
            className="px-2 py-0.5 rounded-[5px] text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }}
          >
            Approved · Slide 2 / 6
          </span>
        </div>

        <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0">
          <div className="col-span-3 space-y-1.5">
            {[
              { idx: '01', name: 'Summary', active: false },
              { idx: '02', name: 'Live VPC Portal', active: true },
              { idx: '03', name: 'Q3 Metrics', active: false },
            ].map((s) => (
              <div
                key={s.idx}
                className="rounded-[6px] p-1.5 border text-[10px] font-medium truncate"
                style={{
                  borderColor: s.active ? 'var(--studio-deck)' : 'var(--velum-border)',
                  backgroundColor: s.active ? 'var(--studio-deck-soft)' : 'var(--velum-surface)',
                  color: s.active ? 'var(--studio-deck)' : 'var(--velum-ink-secondary)',
                }}
              >
                {s.idx} · {s.name}
              </div>
            ))}
          </div>

          <div className="col-span-9 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              <span>Live Embedded Calque Schema Portal</span>
              <span className="tabular-nums">99.98% SLA</span>
            </div>
            <div
              className="flex-1 rounded-[7px] border border-[var(--velum-border)] p-2.5 flex flex-col justify-center gap-1"
              style={{ backgroundColor: 'var(--studio-schema-soft)' }}
            >
              <div className="text-[12.5px] font-bold text-[var(--velum-ink)]">
                Payments Multi-Region Failover Topology
              </div>
              <div className="text-[10.5px] text-[var(--velum-ink-secondary)]">
                Edge WAF → API Gateway → Kafka Ledger → Primary / Replica PostgreSQL
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
              {[
                { label: 'P99 Latency', val: '18ms', c: 'var(--studio-schema)' },
                { label: 'Throughput', val: '+42%', c: 'var(--studio-plan)' },
                { label: 'Target Launch', val: 'Aug 28', c: 'var(--studio-deck)' },
              ].map((m) => (
                <div key={m.label} className="rounded-[6px] bg-[var(--velum-canvas-bg)] px-2 py-1 border border-[var(--velum-border)]">
                  <div className="text-[9.5px] text-[var(--velum-ink-muted)]">{m.label}</div>
                  <div className="text-[11.5px] font-bold" style={{ color: m.c }}>{m.val}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (previewKey === 'ai') {
    const workflows = [
      { id: 'architect-system', label: 'Design Architecture', sub: 'Multi-tier services & queues' },
      { id: 'audit-failures', label: 'Audit Bottlenecks', sub: 'Cycles & SPOF checks' },
      { id: 'doc-from-diagram', label: 'Generate RFC', sub: 'Markdown synced to board' },
      { id: 'code-to-diagram', label: 'SQL / Prisma Extract', sub: 'Schema to interactive ERD' },
    ];
    return (
      <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col justify-between gap-2.5 overflow-hidden select-none">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2">
          <div className="flex items-center gap-2">
            <HdWorkflowIcon workflowId="architect-system" size={16} />
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Calque AI Workspace
            </span>
          </div>
          <span
            className="px-2 py-0.5 rounded-[5px] text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--studio-plan-soft)', color: 'var(--studio-plan)' }}
          >
            Context Linked · Style Active
          </span>
        </div>

        <div className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-2.5 space-y-1.5 shadow-[var(--shadow-l1)]">
          <div className="text-[11px] text-[var(--velum-ink-secondary)]">
            “Design an event-driven payments pipeline with API Gateway, Kafka DLQ, and PostgreSQL replicas.”
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium text-[var(--velum-accent-brand)]">
              @System Architecture · @PostgreSQL Rules
            </span>
            <span className="px-2 py-0.5 rounded-[5px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[10px] font-semibold">
              Run Diff
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2 flex items-center gap-2"
            >
              <HdWorkflowIcon workflowId={wf.id} size={20} />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[var(--velum-ink)] truncate">{wf.label}</div>
                <div className="text-[9.5px] text-[var(--velum-ink-muted)] truncate">{wf.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: 'workspace' (Recents grid + folders)
  const sampleFiles: Array<{ title: string; app: SubAppId; folder: string; count: number }> = [
    { title: 'System Architecture Studio', app: 'architect', folder: 'Architecture & Specs', count: 24 },
    { title: 'Checkout Flow Sketch', app: 'sketch', folder: 'Product & Engineering', count: 16 },
    { title: 'Q3 Product Sprint Retro', app: 'workshop', folder: 'Sprint Rituals', count: 19 },
  ];
  const folders = ['Architecture & Specs', 'Product & Engineering', 'Sprint Rituals'];

  return (
    <div className="w-full h-full bg-[var(--velum-canvas-bg)] p-3 flex flex-col justify-between gap-2.5 overflow-hidden select-none">
      <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2">
        <div className="flex items-center gap-2">
          <HdStudioBadge appType="architect" size={16} />
          <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
            Workspace · Recents &amp; Spaces
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {folders.map((fname) => {
            const fc = getFolderIdentityColors(fname);
            return (
              <span
                key={fname}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-medium"
                style={{ backgroundColor: fc.soft, color: fc.color }}
              >
                <HdFolderGlyph colorVar={fc.color} size={11} />
                <span className="truncate max-w-[78px]">{fname.split(' ')[0]}</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-3 gap-2.5 min-h-0">
        {sampleFiles.map((file) => {
          const studioMeta = STUDIO_IDENTITY[file.app];
          const els = getSeedElements(file.app);
          return (
            <div
              key={file.title}
              className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-1.5 flex flex-col gap-1.5 min-w-0"
            >
              <div className="flex-1 min-h-0 rounded-[6px] border border-[var(--velum-border)] overflow-hidden bg-[var(--velum-canvas-bg)]">
                <SceneThumbnailSVG elements={els} backgroundColor="var(--velum-surface)" theme={thumbTheme} staticPreview />
              </div>
              <div className="px-0.5">
                <div className="text-[10.5px] font-semibold text-[var(--velum-ink)] truncate">
                  {file.title}
                </div>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-medium truncate" style={{ color: studioMeta.colorVar }}>
                    <HdStudioBadge appType={file.app} size={11} />
                    <span>{studioMeta.label}</span>
                  </span>
                  <span className="text-[9.5px] text-[var(--velum-ink-muted)] tabular-nums">{file.count}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
