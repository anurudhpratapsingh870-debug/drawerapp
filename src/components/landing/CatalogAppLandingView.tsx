import React, { useEffect, useState } from 'react';
import { SubAppId } from '../../types/excalidraw';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens, subAppToProductView } from '../../utils/suiteRouting';
import { SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import { CATALOG_APP_SPECS, CatalogAppId } from '../../data/catalogAppSpecs';
import {
  IconArrowRight,
  IconCheck,
  IconLayers,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { CalqueGlareCard, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { HdStudioBadge } from '../icons/HdUiIcons';
import {
  FloatingCollaboratorPill,
  ProductWindowFrame,
  REAL_STUDIO_SCREENSHOTS,
  RevealSection,
} from './MotionShowcase';
import { playTactileSound } from '../../utils/tactileSound';

interface CatalogAppLandingViewProps {
  app: CatalogAppId;
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; subApp?: SubAppId; hash?: string }
  ) => void;
  onLaunchApp: (app: CatalogAppId) => void;
  onLaunchTemplate: (app: CatalogAppId, templateId: string, title: string) => void;
}

function InteractiveCatalogModeCanvas({
  app,
  activeModeId,
}: {
  app: CatalogAppId;
  activeModeId: string;
}) {
  // -------------------------------------------------------------------------
  // CALQUE PLAN — Roadmap / Kanban / Dependency Grid / Table
  // -------------------------------------------------------------------------
  if (app === 'plan') {
    if (activeModeId === 'kanban') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 h-full">
          {[
            {
              lane: 'In Progress',
              wip: '2 / 3 WIP',
              cards: [
                { title: 'Auth & RBAC v2', meta: 'Priya · 8 pts', bg: '#c8e6cd' },
                { title: 'Sync Worker Pool', meta: 'Dev · 13 pts', bg: '#f4ecd6' },
              ],
            },
            {
              lane: 'Blocked / Risk',
              wip: '1 / 2 WIP',
              cards: [
                { title: 'Billing Webhook SLA', meta: 'Alex · Blocker', bg: '#f3c9b6' },
              ],
            },
            {
              lane: 'Ready to Ship',
              wip: '2 Done',
              cards: [
                { title: 'Unified 8-App Nav', meta: 'Maya · 5 pts', bg: '#dceeb1' },
                { title: 'Firestore Rules v4', meta: 'Priya · 3 pts', bg: '#d8e6f8' },
              ],
            },
          ].map((col) => (
            <div
              key={col.lane}
              className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between text-[12px] font-medium">
                <span>{col.lane}</span>
                <span className="font-mono text-[11px] opacity-65">{col.wip}</span>
              </div>
              {col.cards.map((c) => (
                <div
                  key={c.title}
                  className="rounded-[8px] border border-[#000000]/12 p-3 text-[#000000]"
                  style={{ backgroundColor: c.bg }}
                >
                  <div className="text-[13px] font-semibold leading-snug">{c.title}</div>
                  <div className="font-mono text-[11px] opacity-75 mt-1">{c.meta}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
      );
    }

    if (activeModeId === 'dependencies') {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2 font-mono text-[11px] uppercase tracking-[0.05em] opacity-65 pb-1 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
            <span>Squad</span>
            <span>Sprint 13</span>
            <span>Sprint 14</span>
            <span>Sprint 15</span>
          </div>
          {[
            { squad: 'Platform', s1: 'RBAC Schema', s2: 'Sync Engine', s3: 'Load Audit', risk: false },
            { squad: 'Product', s1: 'Catalog UX', s2: '8-App Shell ← RBAC', s3: 'GA Launch', risk: true },
            { squad: 'Billing', s1: 'Stripe Plans', s2: 'Webhook Retry', s3: 'Usage Export', risk: false },
          ].map((row) => (
            <div key={row.squad} className="grid grid-cols-4 gap-2 items-center text-[12.5px]">
              <div className="font-medium">{row.squad}</div>
              <div className="rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] px-2.5 py-2 truncate">
                {row.s1}
              </div>
              <div
                className={`rounded-[8px] px-2.5 py-2 truncate font-medium ${
                  row.risk
                    ? 'bg-[#f3c9b6] text-[#000000] border border-[#000000]'
                    : 'bg-[#c8e6cd] text-[#000000]'
                }`}
              >
                {row.s2}
              </div>
              <div className="rounded-[8px] bg-[#dceeb1] text-[#000000] px-2.5 py-2 truncate">
                {row.s3}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (activeModeId === 'table') {
      return (
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-hidden text-[12.5px]">
          <div className="grid grid-cols-12 gap-2 px-3.5 py-2 bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
            <span className="col-span-5">Work Item</span>
            <span className="col-span-2">Owner</span>
            <span className="col-span-2">Points</span>
            <span className="col-span-3">Status</span>
          </div>
          {[
            { name: 'Auth & RBAC v2 Migration', owner: 'Priya', pts: '8 pts', status: 'In Progress' },
            { name: 'Unified 8-App Workspace', owner: 'Maya', pts: '8 pts', status: 'Ready' },
            { name: 'Billing Webhook Retries', owner: 'Alex', pts: '5 pts', status: 'Blocked' },
            { name: 'GA Security Sign-Off', owner: 'Dev', pts: '3 pts', status: 'Planned' },
          ].map((r) => (
            <div
              key={r.name}
              className="grid grid-cols-12 gap-2 px-3.5 py-2.5 border-t border-[#f1f1f1] dark:border-[#2a2a2e] items-center"
            >
              <span className="col-span-5 font-medium truncate">{r.name}</span>
              <span className="col-span-2 opacity-75">{r.owner}</span>
              <span className="col-span-2 font-mono text-[11.5px]">{r.pts}</span>
              <span className="col-span-3 font-mono text-[11px] uppercase">{r.status}</span>
            </div>
          ))}
        </div>
      );
    }

    // Default: Roadmap Gantt
    return (
      <div className="space-y-3.5">
        <div className="grid grid-cols-12 gap-2 font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
          <span className="col-span-3">Squad / Track</span>
          <span className="col-span-3">July</span>
          <span className="col-span-3">August</span>
          <span className="col-span-3">September</span>
        </div>
        {[
          { track: 'Platform', label: 'Auth & RBAC v2 · 8 pts', start: 'col-start-4 col-span-4', bg: '#c8e6cd' },
          { track: 'Experience', label: '8-App Catalog & Switcher · 8 pts', start: 'col-start-6 col-span-5', bg: '#dceeb1' },
          { track: 'Critical Path', label: 'Billing Webhook SLA (Blocks GA)', start: 'col-start-5 col-span-4', bg: '#f3c9b6' },
          { track: 'Launch', label: '◆ GA Release · Aug 28', start: 'col-start-9 col-span-4', bg: '#e4dcf7' },
        ].map((bar) => (
          <div key={bar.track} className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-3 text-[12.5px] font-medium truncate">{bar.track}</div>
            <div className={`${bar.start} rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#000000] truncate border border-[#000000]/12`} style={{ backgroundColor: bar.bg }}>
              {bar.label}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // CALQUE FRAME — Design / Prototype / Dev Inspect
  // -------------------------------------------------------------------------
  if (app === 'frame') {
    if (activeModeId === 'inspect') {
      return (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          <div className="md:col-span-5 rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-4 flex flex-col justify-between">
            <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
              Selected Layer · Primary CTA
            </div>
            <div className="my-4 p-4 rounded-[16px] border border-dashed border-[#6D28D9] flex items-center justify-center bg-[#ffffff] dark:bg-[#141416]">
              <span className="px-4 py-2 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[13px] font-medium">
                Continue to Checkout
              </span>
            </div>
            <div className="font-mono text-[11px] opacity-75">
              W 232px · H 44px · Radius 50px · Pad 12/20
            </div>
          </div>
          <div className="md:col-span-7 rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#141416] text-[#ffffff] p-4 font-mono text-[12px] leading-relaxed overflow-x-auto">
            <div className="text-[#c5b0f4] text-[11px] uppercase tracking-[0.06em] mb-2">
              React + Tailwind Output
            </div>
            <pre className="whitespace-pre-wrap">{`<button className="h-11 px-5 rounded-[50px] bg-black text-white text-sm font-medium">
  Continue to Checkout
</button>`}</pre>
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        {[
          { title: '01 · Cart Summary', badge: '393×852', bg: '#e4dcf7', cta: 'Proceed →' },
          { title: '02 · Payment Details', badge: activeModeId === 'prototype' ? 'onClick → Slide' : 'Auto-Layout', bg: '#d8e6f8', cta: 'Pay $24 →' },
          { title: '03 · Receipt Confirmed', badge: 'Target Screen', bg: '#c8e6cd', cta: 'Done' },
        ].map((screen) => (
          <div
            key={screen.title}
            className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold truncate">{screen.title}</span>
              <span className="font-mono text-[11px] opacity-65 shrink-0">{screen.badge}</span>
            </div>
            <div
              className="h-20 rounded-[8px] p-2.5 flex flex-col justify-between text-[#000000]"
              style={{ backgroundColor: screen.bg }}
            >
              <div className="w-2/3 h-2.5 rounded-full bg-[#000000]/20" />
              <div className="w-1/2 h-2 rounded-full bg-[#000000]/15" />
            </div>
            <div className="h-8 rounded-[6px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[11.5px] font-medium flex items-center justify-center">
              {screen.cta}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // CALQUE FLOW — Model / Lint / Simulate / SOP
  // -------------------------------------------------------------------------
  if (app === 'flow') {
    if (activeModeId === 'lint') {
      return (
        <div className="space-y-2.5 text-[13px]">
          {[
            { status: 'PASS', msg: 'Single Start Event connected to Billing Intake lane', bg: '#c8e6cd' },
            { status: 'PASS', msg: 'All 4 reachable paths terminate at a valid End Event', bg: '#c8e6cd' },
            { status: 'WARN', msg: 'XOR Gateway "Order > $10k?" exceeds 30m SLA on Manual Risk branch', bg: '#f4ecd6' },
          ].map((item) => (
            <div
              key={item.msg}
              className="rounded-[8px] px-4 py-3 flex items-center justify-between gap-3 text-[#000000]"
              style={{ backgroundColor: item.bg }}
            >
              <span className="font-medium">{item.msg}</span>
              <span className="font-mono text-[11px] font-semibold shrink-0">{item.status}</span>
            </div>
          ))}
        </div>
      );
    }

    if (activeModeId === 'sop') {
      return (
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-4 space-y-2 text-[13px]">
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-65">
            Auto-Compiled SOP · Order-to-Cash v2.4
          </div>
          <ol className="space-y-1.5 list-decimal list-inside">
            <li><strong>Billing System</strong> validates invoice schema and tax lines (SLA: 2 min).</li>
            <li><strong>Decision Gate</strong>: If order value &gt; $10,000, route to Risk Ops lane.</li>
            <li><strong>Risk Analyst</strong> approves credit limit and logs compliance ID (SLA: 45 min).</li>
            <li><strong>Fulfillment</strong> dispatches shipment and triggers customer receipt webhook.</li>
          </ol>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 flex flex-wrap items-center gap-2.5 text-[12px]">
          <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65 w-24 shrink-0">
            Billing
          </span>
          <span className="px-3 py-1.5 rounded-full bg-[#c8e6cd] text-[#000000] font-medium">Start</span>
          <span>→</span>
          <span className="px-3 py-1.5 rounded-[8px] bg-[#d8e6f8] text-[#000000] font-medium">
            Validate Invoice (2m)
          </span>
          <span>→</span>
          <span className="px-3 py-1.5 rounded-[8px] bg-[#f4ecd6] text-[#000000] font-medium">
            XOR: &gt;$10k?
          </span>
        </div>
        <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 flex flex-wrap items-center gap-2.5 text-[12px]">
          <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65 w-24 shrink-0">
            Risk &amp; Ops
          </span>
          <span className="px-3 py-1.5 rounded-[8px] bg-[#f3c9b6] text-[#000000] font-semibold">
            {activeModeId === 'simulate' ? '● Token Active: Manual Review (45m)' : 'Manual Risk Review (45m)'}
          </span>
          <span>→</span>
          <span className="px-3 py-1.5 rounded-[8px] bg-[#dceeb1] text-[#000000] font-medium">
            Dispatch (5m)
          </span>
          <span>→</span>
          <span className="px-3 py-1.5 rounded-full bg-[#000000] text-[#ffffff] font-medium">End</span>
        </div>
        {activeModeId === 'simulate' && (
          <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75 pt-1">
            Simulated Lead Time: 52 min · 2 Actor Handoffs · Primary Bottleneck: Manual Risk Review (86%)
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // CALQUE ATLAS — Mind Map / Tree / Outline / Decision Matrix
  // -------------------------------------------------------------------------
  if (app === 'atlas') {
    if (activeModeId === 'decision') {
      return (
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-hidden text-[12.5px]">
          <div className="grid grid-cols-12 gap-2 px-3.5 py-2 bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
            <span className="col-span-4">Option</span>
            <span className="col-span-2">Impact (40%)</span>
            <span className="col-span-2">Speed (35%)</span>
            <span className="col-span-2">Risk (25%)</span>
            <span className="col-span-2">Score</span>
          </div>
          {[
            { name: 'Calque Suite 8-App Catalog', c1: '9.5', c2: '8.5', c3: '9.0', score: '9.0', win: true },
            { name: 'Single Monolith Toolbar', c1: '5.0', c2: '9.0', c3: '4.5', score: '6.3', win: false },
            { name: 'External Plugin Store Only', c1: '6.5', c2: '6.0', c3: '7.5', score: '6.6', win: false },
          ].map((row) => (
            <div
              key={row.name}
              className={`grid grid-cols-12 gap-2 px-3.5 py-2.5 border-t border-[#f1f1f1] dark:border-[#2a2a2e] items-center ${
                row.win ? 'bg-[#dceeb1]/45 dark:bg-[#dceeb1]/15 font-semibold' : ''
              }`}
            >
              <span className="col-span-4 truncate">{row.name}</span>
              <span className="col-span-2 font-mono">{row.c1}</span>
              <span className="col-span-2 font-mono">{row.c2}</span>
              <span className="col-span-2 font-mono">{row.c3}</span>
              <span className="col-span-2 font-mono">{row.score}</span>
            </div>
          ))}
        </div>
      );
    }

    if (activeModeId === 'outline') {
      return (
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-4 font-mono text-[12.5px] space-y-1.5">
          <div className="font-semibold"># 2026 Product Expansion Strategy</div>
          <div className="pl-4">- 01. Core Suite Depth (Trace, Huddle, Schema)</div>
          <div className="pl-8 opacity-75">• Preserve zero-clutter dedicated navbars</div>
          <div className="pl-4">- 02. Execution &amp; Design Catalog (Plan, Frame, Flow, Atlas, Deck)</div>
          <div className="pl-8 opacity-75">• Shared Firestore schema &amp; live cross-app links</div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
        <div className="space-y-2.5">
          <div className="rounded-[8px] bg-[#dceeb1] text-[#000000] p-3 text-[12.5px] font-medium">
            01 · Core Suite Depth
          </div>
          <div className="rounded-[8px] bg-[#f4ecd6] text-[#000000] p-3 text-[12.5px] font-medium">
            02 · Offline Vault &amp; RBAC
          </div>
        </div>
        <div className="rounded-[16px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] p-4 text-center">
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">
            {activeModeId === 'tree' ? 'Root Org Node' : 'Central Topic'}
          </div>
          <div className="text-[14px] font-semibold mt-1">2026 Product Strategy</div>
        </div>
        <div className="space-y-2.5">
          <div className="rounded-[8px] bg-[#e4dcf7] text-[#000000] p-3 text-[12.5px] font-medium">
            03 · Live Cross-App Links
          </div>
          <div className="rounded-[8px] bg-[#d8e6f8] text-[#000000] p-3 text-[12.5px] font-medium">
            04 · Weighted Decisions
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // CALQUE DECK — Edit / Slide Grid / Present
  // -------------------------------------------------------------------------
  if (activeModeId === 'grid') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { num: '01', title: 'Executive Summary', bg: '#f3c9b6' },
          { num: '02', title: 'Live Schema VPC', bg: '#d8e6f8' },
          { num: '03', title: 'Live Q3 Roadmap', bg: '#c8e6cd' },
          { num: '04', title: 'Launch Decision', bg: '#e4dcf7' },
        ].map((slide) => (
          <div
            key={slide.num}
            className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 text-[#000000] flex flex-col justify-between h-28"
            style={{ backgroundColor: slide.bg }}
          >
            <span className="font-mono text-[11px] font-semibold">{slide.num}</span>
            <span className="text-[12.5px] font-semibold leading-snug">{slide.title}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
      <div className="md:col-span-8 rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] p-4 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.05em] opacity-70">
          <span>Slide 02 / 06 · Live Board Portal</span>
          <span>{activeModeId === 'present' ? 'Presenter Mode · 04:12' : '16:9 Canvas'}</span>
        </div>
        <div className="rounded-[8px] bg-[#d8e6f8] text-[#000000] p-4 space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
            Live Embedded Board · Calque Schema
          </div>
          <div className="text-[14px] font-semibold">Payments VPC &amp; Failover Topology</div>
          <div className="text-[12px] font-normal">
            Edge WAF → API Gateway → Ledger Cluster → PostgreSQL 16 (Interactive Zoom Enabled)
          </div>
        </div>
      </div>
      <div className="md:col-span-4 rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-4 flex flex-col justify-between">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-65">
            Speaker Notes
          </div>
          <p className="text-[12.5px] font-normal leading-relaxed mt-2">
            Click directly into the VPC portal if Finance asks about regional failover latency—no tab switching required.
          </p>
        </div>
        <div className="font-mono text-[11px] uppercase opacity-70 pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          Next: Q3 Live Plan Roadmap
        </div>
      </div>
    </div>
  );
}

export function CatalogAppLandingView({
  app,
  onNavigate,
  onLaunchApp,
  onLaunchTemplate,
}: CatalogAppLandingViewProps) {
  const spec = CATALOG_APP_SPECS[app];
  const [activeModeId, setActiveModeId] = useState<string>(spec.navbarModes[0].id);

  useEffect(() => {
    setActiveModeId(spec.navbarModes[0].id);
  }, [app, spec.navbarModes]);

  const activeMode =
    spec.navbarModes.find((m) => m.id === activeModeId) || spec.navbarModes[0];

  return (
    <main
      data-testid={`catalog-landing-${app}`}
      className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff]"
    >
      {/* -------------------------------------------------------------------
       * 1. HERO + REAL STUDIO PRODUCT SHOWCASE
       * ------------------------------------------------------------------- */}
      <section className="pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2.5">
                <HdStudioBadge appType={app} size={28} />
                <p className="text-[12.5px] font-medium text-[var(--velum-ink-secondary)]">
                  {spec.eyebrow}
                </p>
              </div>

              <h1 className="text-[clamp(2.2rem,3.6vw,3.25rem)] font-bold leading-[1.07] tracking-[-0.035em] text-[var(--velum-ink)] [text-wrap:balance]">
                {spec.headline}
              </h1>

              <p className="text-[16px] sm:text-[17px] font-normal leading-[1.55] text-[var(--velum-ink-secondary)] max-w-[46ch]">
                {spec.subheadline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  data-testid={`catalog-hero-launch-${app}`}
                  onClick={() => {
                    playTactileSound('pop');
                    onLaunchApp(app);
                  }}
                  className="oc-btn-push h-[44px] px-5 rounded-[10px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#f8fafc] dark:hover:bg-[#e2e8f0] text-[#ffffff] dark:text-[#111827] text-[14px] font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-[0_2px_8px_rgba(16,24,40,0.12)]"
                >
                  <span>{spec.ctaLabel}</span>
                  <IconArrowRight size={15} />
                </button>
                <button
                  type="button"
                  data-testid={`catalog-hero-workspace-${app}`}
                  onClick={() => {
                    playTactileSound('click');
                    onNavigate('workspace', { workspaceLens: app });
                  }}
                  className="t-raise h-[44px] px-5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-subtle)] text-[var(--velum-ink)] text-[14px] font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <IconLayers size={15} />
                  <span>{spec.workspaceLabel}</span>
                </button>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[var(--velum-ink-muted)]">
                {spec.metaStrip.map((item, idx) => (
                  <React.Fragment key={item}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="whitespace-nowrap">{item}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <RevealSection>
                <ProductWindowFrame
                  src={REAL_STUDIO_SCREENSHOTS[app].src}
                  alt={REAL_STUDIO_SCREENSHOTS[app].alt}
                  title={REAL_STUDIO_SCREENSHOTS[app].title}
                  studioIcon={app}
                  aura={REAL_STUDIO_SCREENSHOTS[app].aura}
                  badgeLabel="Live Studio"
                  floatingSlot={
                    <FloatingCollaboratorPill
                      label="Live Sync"
                      colorVar="var(--badge-emerald)"
                      className="hidden sm:inline-flex absolute bottom-9 right-8 z-[2]"
                      driftX={-10}
                      driftY={-6}
                      duration={6.2}
                    />
                  }
                />
              </RevealSection>
            </div>
          </div>

          {/* Interactive Dedicated Navbar & Mode Stage */}
          <div
            id={`${app}-playground`}
            data-testid={`catalog-mode-stage-${app}`}
            className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] flex flex-wrap items-center justify-between gap-3">
              <CalqueGlidingTabs
                ariaLabel={`${spec.fullName} Studio Modes`}
                value={activeMode.id}
                onChange={setActiveModeId}
                items={spec.navbarModes.map((mode) => ({
                  id: mode.id,
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <span>{mode.label}</span>
                      <span className="font-mono text-[11px] opacity-60">{mode.shortcut}</span>
                    </span>
                  ),
                  testId: `catalog-mode-tab-${app}-${mode.id}`,
                }))}
              />

              <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-65">
                Live Interactive Preview · Synced to Workspace
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.015em]">
                    {spec.previewTitle}
                  </h2>
                  <p className="text-[14px] font-normal opacity-75 mt-1">{activeMode.summary}</p>
                </div>
                <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                  Inspector: {activeMode.inspectorLabel}
                </div>
              </div>

              <InteractiveCatalogModeCanvas app={app} activeModeId={activeMode.id} />

              <div className="pt-4 border-t border-[#f1f1f1] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-3 text-[12px]">
                <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                  Tools: {activeMode.toolbarTools.join(' · ')}
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchApp(app)}
                  className="min-h-[36px] inline-flex items-center font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Open Live {spec.name} Studio →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------------
       * 2. END-TO-END 4-STEP WORKFLOW STRIP (Editorial Pastel Block)
       * ------------------------------------------------------------------- */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24">
        <div
          className="rounded-[14px] p-8 sm:p-12 text-[#000000] space-y-8"
          style={{ backgroundColor: spec.blockBg }}
        >
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-[12px] uppercase tracking-[0.06em] opacity-75">
              {spec.number} · End-to-End {spec.name} Workflow
            </p>
            <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] tracking-[-0.025em]">
              Built from start to finish for one clear job.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {spec.workflowSteps.map((step) => (
              <div
                key={step.step}
                className="rounded-[16px] bg-[#ffffff] text-[#000000] p-5 border border-[#000000]/10 space-y-2.5"
              >
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-60">
                  Step {step.step}
                </div>
                <h3 className="text-[16px] font-semibold leading-snug">{step.title}</h3>
                <p className="text-[14px] font-normal leading-[1.45] opacity-85">{step.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------------
       * 3. SIGNATURE SUB-FEATURES GRID
       * ------------------------------------------------------------------- */}
      <section
        id={`${app}-features`}
        className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24 space-y-10"
      >
        <div className="max-w-3xl space-y-3">
          <p className="figma-eyebrow">Dedicated {spec.name} Capabilities</p>
          <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
            Purpose-built tools—zero compromised menus.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {spec.subFeatures.map((feat) => (
            <CalqueGlareCard
              key={feat.code}
              className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-7 space-y-3"
            >
              <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-65">
                {feat.code}
              </div>
              <h3 className="font-sans text-[20px] font-semibold tracking-[-0.015em]">
                {feat.title}
              </h3>
              <p className="text-[15px] font-normal leading-[1.5] opacity-85">{feat.description}</p>
              <div className="pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e] font-mono text-[11px] uppercase tracking-[0.05em] opacity-70 flex items-center gap-2">
                <IconCheck size={13} className="shrink-0" />
                <span>{feat.detailLine}</span>
              </div>
            </CalqueGlareCard>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------------------
       * 4. STARTER TEMPLATES & CROSS-APP CONNECTIONS
       * ------------------------------------------------------------------- */}
      <section
        id={`${app}-templates`}
        className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24 space-y-16"
      >
        <div className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="figma-eyebrow">Starter Blueprints</p>
              <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
                Start from a real {spec.name} template.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                playTactileSound('click');
                onLaunchApp(app);
              }}
              className="figma-btn figma-btn-secondary t-raise"
            >
              <span>Blank {spec.name} Board</span>
              <IconArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {spec.templates.map((tpl) => (
              <CalqueGlareCard
                key={tpl.id}
                className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] transition-colors"
              >
                <button
                  type="button"
                  data-testid={`catalog-template-${tpl.id}`}
                  onClick={() => {
                    playTactileSound('pop');
                    onLaunchTemplate(app, tpl.id, tpl.title);
                  }}
                  className="w-full h-full p-6 text-left flex flex-col justify-between gap-6 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div
                      className="h-2.5 w-14 rounded-full"
                      style={{ backgroundColor: tpl.swatch }}
                    />
                    <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-65">
                      {tpl.meta}
                    </div>
                    <h3 className="text-[17px] font-semibold leading-snug">{tpl.title}</h3>
                    <p className="text-[13.5px] font-normal leading-[1.45] opacity-80">
                      {tpl.subtitle}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                    <span>Use Template</span>
                    <IconArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              </CalqueGlareCard>
            ))}
          </div>
        </div>

        {/* Cross-App Suite Connections */}
        <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] p-7 sm:p-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="figma-eyebrow">Connected Across the 8-App Suite</p>
              <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] mt-1">
                Works natively with sibling Calque studios.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                playTactileSound('click');
                onNavigate('home');
              }}
              className="text-[14px] font-medium underline underline-offset-4 cursor-pointer"
            >
              View all 8 studios →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {spec.connections.map((conn) => {
              const target = SUB_APP_DEFINITIONS[conn.targetApp];
              return (
                <CalqueGlareCard
                  key={conn.targetApp}
                  className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      playTactileSound('nav');
                      onNavigate(subAppToProductView(conn.targetApp));
                    }}
                    className="w-full h-full p-5 text-left space-y-2.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#000000]"
                        style={{ backgroundColor: target.blockBg }}
                      >
                        <VelumStudioEmblem app={conn.targetApp} size={18} />
                      </span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
                        {conn.relation}
                      </span>
                    </div>
                    <div className="text-[16px] font-semibold">{target.fullName}</div>
                    <p className="text-[13.5px] font-normal leading-[1.45] opacity-80">
                      {conn.description}
                    </p>
                  </button>
                </CalqueGlareCard>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
