import React, { useMemo, useState } from 'react';
import { SceneDocument, SubAppId } from '../../types/excalidraw';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens, subAppToProductView } from '../../utils/suiteRouting';
import { resolveSceneSubApp } from '../../utils/subAppEngine';
import {
  IconArrowRight,
  IconPen,
  IconUsers,
  IconFlowGraph,
  IconLayers,
  IconCloud,
  IconCheck,
  IconSpark,
} from '../icons/VelumIcons';

interface VelumSuiteLandingProps {
  scenes: SceneDocument[];
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
  onLaunchSubApp: (app: SubAppId) => void;
  onCreateSubAppScene: (app: SubAppId, initialMode?: 'default' | 'ai-diagram') => void;
}

interface SuiteProductCard {
  id: SubAppId;
  number: string;
  name: string;
  eyebrow: string;
  headline: string;
  description: string;
  accent: string;
  capabilities: string[];
  exploreLabel: string;
  launchLabel: string;
}

const SUITE_PRODUCTS: SuiteProductCard[] = [
  {
    id: 'sketch',
    number: '01',
    name: 'Velum Sketch',
    eyebrow: 'Hand-drawn whiteboard · Wireframes · Reviews',
    headline: 'Sketch ideas with organic ink feel and zero friction.',
    description:
      'Built for rapid visual thinking, rough wireframes, and annotated reviews. Rough-ink geometry, hachure fills, custom ink swatches, and threaded canvas comments stay effortless without clutter.',
    accent: '#6965db',
    capabilities: [
      'Rough-ink geometry with Architect, Artist & Cartoonist sloppiness',
      'Hachure, cross-hatch, and solid fills with custom hex palettes',
      'Spatial comment pins, collaborator roster, and frame presentations',
    ],
    exploreLabel: 'Explore Velum Sketch',
    launchLabel: 'Launch Sketch',
  },
  {
    id: 'workshop',
    number: '02',
    name: 'Velum Workshop',
    eyebrow: 'Facilitation · Sticky notes · Team alignment',
    headline: 'Run collaborative sessions that end with clear decisions.',
    description:
      'Purpose-built for sprint retrospectives, journey mapping, and group brainstorms. Combine color-coded sticky notes, section frames, dot voting, countdown timers, and AI theme synthesis.',
    accent: '#7c3aed',
    capabilities: [
      'Structured sections, pastel stickies, and checklist cards',
      'Live facilitator countdown timer and interactive dot voting',
      'AI sticky clustering and instant action-item extraction',
    ],
    exploreLabel: 'Explore Velum Workshop',
    launchLabel: 'Launch Workshop',
  },
  {
    id: 'architect',
    number: '03',
    name: 'Velum Architect',
    eyebrow: 'System design · Diagram-as-code · ERDs',
    headline: 'Map cloud topologies and data models grounded in code.',
    description:
      'Engineered for software and solutions architects. Generate and edit cloud VPCs, Mermaid flows, and SQL DDL schemas on a precision blueprint grid with snap-to-port orthogonal connectors.',
    accent: '#1d4ed8',
    capabilities: [
      'Bi-directional Mermaid and PostgreSQL SQL DDL diagramming',
      'Snap-to-port orthogonal routing with cloud & C4 stencil packs',
      'AI architecture copilot for system audits and schema drafts',
    ],
    exploreLabel: 'Explore Velum Architect',
    launchLabel: 'Launch Architect',
  },
];

function SuiteHeroPreviewStage({
  activeApp,
  onSelectApp,
  onNavigate,
  onLaunchSubApp,
}: {
  activeApp: SubAppId;
  onSelectApp: (app: SubAppId) => void;
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
  onLaunchSubApp: (app: SubAppId) => void;
}) {
  return (
    <div
      data-testid="suite-hero-stage"
      className="rounded-[18px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--velum-shadow-lg)] overflow-hidden flex flex-col"
    >
      {/* Interactive Product Mode Switcher Header */}
      <div className="px-4 py-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Preview Velum Studio Apps"
          className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)]"
        >
          {(
            [
              { id: 'sketch', label: 'Sketch', icon: IconPen, color: '#6965db' },
              { id: 'workshop', label: 'Workshop', icon: IconUsers, color: '#7c3aed' },
              { id: 'architect', label: 'Architect', icon: IconFlowGraph, color: '#1d4ed8' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeApp === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`suite-hero-tab-${tab.id}`}
                onClick={() => onSelectApp(tab.id)}
                className={`h-8 px-3 rounded-[7px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'text-white shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
                style={selected ? { backgroundColor: tab.color } : undefined}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="suite-hero-stage-launch"
          onClick={() => onLaunchSubApp(activeApp)}
          className="text-[12.5px] font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent)] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <span>Open {activeApp === 'sketch' ? 'Sketch' : activeApp === 'workshop' ? 'Workshop' : 'Architect'}</span>
          <IconArrowRight size={13} />
        </button>
      </div>

      {/* Live Visual Stage */}
      <div className="relative h-[340px] sm:h-[380px] p-5 overflow-hidden bg-[var(--velum-canvas-bg)]">
        {activeApp === 'sketch' && (
          <div
            data-testid="suite-preview-sketch"
            className="h-full w-full rounded-[12px] border border-[var(--velum-border)] bg-white dark:bg-[#14161c] p-4 flex flex-col justify-between relative overflow-hidden"
          >
            {/* Mini Excalidraw-inspired floating toolbar */}
            <div className="mx-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--velum-shadow-xs)]">
              <span className="w-6 h-6 rounded-[6px] bg-[#6965db]/12 text-[#6965db] flex items-center justify-center text-[11px] font-mono-tabular font-semibold">
                1
              </span>
              <span className="w-6 h-6 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] flex items-center justify-center text-[11px] font-mono-tabular">
                2
              </span>
              <span className="w-6 h-6 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] flex items-center justify-center text-[11px] font-mono-tabular">
                3
              </span>
              <span className="w-6 h-6 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] flex items-center justify-center text-[11px] font-mono-tabular">
                4
              </span>
              <span className="w-6 h-6 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] flex items-center justify-center text-[11px] font-mono-tabular">
                5
              </span>
            </div>

            {/* Hand-drawn SVG flow preview */}
            <svg viewBox="0 0 640 220" className="w-full h-[215px]" aria-label="Velum Sketch canvas preview">
              <defs>
                <pattern id="suiteHachure" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#6965db" strokeWidth="1.2" strokeOpacity="0.28" />
                </pattern>
              </defs>
              {/* Rough rounded card 1 */}
              <path
                d="M42 52 Q122 48 196 52 Q204 54 202 104 Q198 148 192 152 Q115 156 44 150 Q36 146 38 100 Q38 56 42 52 Z"
                fill="url(#suiteHachure)"
                stroke="#6965db"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text x="120" y="96" textAnchor="middle" className="fill-[#1e1e1e] dark:fill-[#f3f4f6] text-[18px]" style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}>
                Mobile Flow
              </text>
              <text x="120" y="120" textAnchor="middle" className="fill-[#6b7280] text-[13px]" style={{ fontFamily: 'Caveat, cursive' }}>
                rough wireframe
              </text>

              {/* Hand-drawn arrow 1 */}
              <path d="M210 102 Q245 96 276 102" fill="none" stroke="#1e1e1e" className="dark:stroke-[#d1d5db]" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M268 95 L278 102 L267 109" fill="none" stroke="#1e1e1e" className="dark:stroke-[#d1d5db]" strokeWidth="1.8" strokeLinecap="round" />

              {/* Rough diamond */}
              <path
                d="M352 38 L428 102 L352 166 L278 102 Z"
                fill="#fff3bf"
                fillOpacity="0.65"
                stroke="#f08c00"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <text x="352" y="106" textAnchor="middle" className="fill-[#1e1e1e] text-[17px]" style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}>
                Team Review
              </text>

              {/* Hand-drawn arrow 2 */}
              <path d="M434 102 Q466 106 492 100" fill="none" stroke="#1e1e1e" className="dark:stroke-[#d1d5db]" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M483 93 L494 100 L484 108" fill="none" stroke="#1e1e1e" className="dark:stroke-[#d1d5db]" strokeWidth="1.8" strokeLinecap="round" />

              {/* Output card */}
              <path
                d="M502 58 Q562 54 606 58 Q610 104 606 146 Q558 150 502 146 Q498 102 502 58 Z"
                fill="#d3f9d8"
                fillOpacity="0.65"
                stroke="#2f9e44"
                strokeWidth="2"
              />
              <text x="554" y="106" textAnchor="middle" className="fill-[#1e1e1e] text-[17px]" style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}>
                Ship It
              </text>
            </svg>

            <div className="flex items-center justify-between text-[12px] text-[var(--velum-ink-secondary)] border-t border-[var(--velum-border)] pt-2.5">
              <span>Rough-ink engine · Hachure fills · Threaded comments</span>
              <button
                type="button"
                onClick={() => onNavigate('product-sketch')}
                className="font-semibold text-[#6965db] hover:underline cursor-pointer whitespace-nowrap"
              >
                Explore Sketch →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'workshop' && (
          <div
            data-testid="suite-preview-workshop"
            className="h-full w-full rounded-[12px] border border-[var(--velum-border)] velum-paper-dots p-4 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-[13px] font-semibold text-[var(--velum-ink)]">
                Q4 Sprint Retrospective
              </div>
              <div className="font-mono-tabular text-[12px] font-semibold px-2.5 py-1 rounded-[7px] bg-[#7c3aed]/12 text-[#7c3aed]">
                04:53 Timer
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 my-3 flex-1 items-center">
              <div className="rounded-[10px] bg-[#fef3c7] text-[#1f2937] p-3 border border-[#f59e0b]/30 shadow-[var(--velum-shadow-xs)]">
                <div className="text-[12.5px] font-semibold leading-snug">
                  Ship instant onboarding checklist
                </div>
                <div className="mt-3 text-[11px] font-mono-tabular text-[#92400e]">
                  6 votes · Maya
                </div>
              </div>
              <div className="rounded-[10px] bg-[#ede9fe] text-[#1f2937] p-3 border border-[#7c3aed]/25 shadow-[var(--velum-shadow-xs)] translate-y-2">
                <div className="text-[12.5px] font-semibold leading-snug">
                  Automate async design handoffs
                </div>
                <div className="mt-3 text-[11px] font-mono-tabular text-[#5b21b6]">
                  9 votes · Dev
                </div>
              </div>
              <div className="rounded-[10px] bg-[#dcfce7] text-[#1f2937] p-3 border border-[#16a34a]/25 shadow-[var(--velum-shadow-xs)]">
                <div className="text-[12.5px] font-semibold leading-snug">
                  Trim CI wait times under 4 min
                </div>
                <div className="mt-3 text-[11px] font-mono-tabular text-[#166534]">
                  4 votes · Priya
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[12px] text-[var(--velum-ink-secondary)] border-t border-[var(--velum-border)] pt-2.5">
              <span>Stickies · Dot voting · Facilitator timer · AI clustering</span>
              <button
                type="button"
                onClick={() => onNavigate('product-workshop')}
                className="font-semibold text-[#7c3aed] hover:underline cursor-pointer whitespace-nowrap"
              >
                Explore Workshop →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'architect' && (
          <div
            data-testid="suite-preview-architect"
            className="h-full w-full rounded-[12px] border border-[var(--velum-border)] velum-paper-blueprint p-4 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono-tabular font-semibold text-[var(--velum-ink)]">
                us-east-1 · Payments VPC Topology
              </span>
              <span className="font-mono-tabular text-[11.5px] text-[var(--velum-ink-secondary)]">
                Mermaid + SQL Sync
              </span>
            </div>

            <div className="grid grid-cols-12 gap-3 my-3 flex-1 items-center">
              <div className="col-span-3 rounded-[9px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-2.5">
                <div className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  Edge Ingress
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] mt-0.5">
                  CloudFront + WAF
                </div>
              </div>
              <div className="col-span-1 flex items-center justify-center text-[var(--velum-accent)] font-mono-tabular">
                →
              </div>
              <div className="col-span-4 rounded-[9px] border border-[#1d4ed8]/40 bg-[var(--velum-surface)] p-2.5">
                <div className="text-[10.5px] font-mono-tabular text-[#1d4ed8]">
                  Private Subnet · 10.20.0.0/16
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] mt-0.5">
                  Payments API + Workers
                </div>
                <div className="text-[11px] text-[var(--velum-ink-secondary)] mt-1">
                  gRPC · Idempotent ledger queue
                </div>
              </div>
              <div className="col-span-1 flex items-center justify-center text-[var(--velum-accent)] font-mono-tabular">
                →
              </div>
              <div className="col-span-3 rounded-[9px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-2.5">
                <div className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  Primary Store
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] mt-0.5">
                  PostgreSQL 16
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[12px] text-[var(--velum-ink-secondary)] border-t border-[var(--velum-border)] pt-2.5">
              <span>Snap-to-port routing · SQL DDL ERDs · AI Architecture Audit</span>
              <button
                type="button"
                onClick={() => onNavigate('product-architect')}
                className="font-semibold text-[#1d4ed8] dark:text-[#60a5fa] hover:underline cursor-pointer whitespace-nowrap"
              >
                Explore Architect →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function VelumSuiteLanding({
  scenes,
  onNavigate,
  onLaunchSubApp,
  onCreateSubAppScene,
}: VelumSuiteLandingProps) {
  const [heroApp, setHeroApp] = useState<SubAppId>('sketch');
  const [workspacePreviewLens, setWorkspacePreviewLens] = useState<WorkspaceProductLens>('all');

  const activeScenes = useMemo(() => scenes.filter((s) => !s.isTrashed), [scenes]);

  const counts = useMemo(() => {
    const map: Record<WorkspaceProductLens, number> = {
      all: activeScenes.length,
      sketch: 0,
      workshop: 0,
      architect: 0,
    };
    for (const s of activeScenes) {
      map[resolveSceneSubApp(s)] += 1;
    }
    return map;
  }, [activeScenes]);

  const previewScenes = useMemo(() => {
    const filtered =
      workspacePreviewLens === 'all'
        ? activeScenes
        : activeScenes.filter((s) => resolveSceneSubApp(s) === workspacePreviewLens);
    return filtered.slice(0, 4);
  }, [activeScenes, workspacePreviewLens]);

  return (
    <main className="bg-[var(--velum-bg)] text-[var(--velum-ink)]">
      {/* ---------------------------------------------------------------------
       * 1. HERO SECTION (Figma-inspired confident asymmetric split)
       * --------------------------------------------------------------------- */}
      <section className="border-b border-[var(--velum-border)] bg-[var(--velum-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[13px] font-medium text-[var(--velum-ink-secondary)]">
              Velum Suite · Sketch · Workshop · Architect
            </p>
            <h1 className="font-display font-bold tracking-[-0.032em] text-[var(--velum-ink)] text-[clamp(2.35rem,4.1vw,3.65rem)] leading-[1.06]">
              One visual suite for every stage of your work.
            </h1>
            <p className="text-[16px] leading-[1.6] text-[var(--velum-ink-secondary)] max-w-[46ch]">
              Three focused studios built for completely different workflows—hand-drawn sketching, team workshops, and code-grounded architecture—united by one shared workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                data-testid="suite-hero-cta-workspace"
                onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
                className="h-11 px-6 rounded-[10px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] text-white text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>Enter Velum Workspace</span>
                <IconArrowRight size={15} />
              </button>
              <button
                type="button"
                data-testid="suite-hero-cta-explore"
                onClick={() => {
                  document.getElementById('suite-products')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="h-11 px-5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[14px] font-semibold text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Explore the 3 Apps
              </button>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[var(--velum-ink-muted)]">
              <span className="whitespace-nowrap">Local IndexedDB vault</span>
              <span className="text-[var(--velum-border-strong)]" aria-hidden="true">/</span>
              <span className="whitespace-nowrap">Firestore cloud sync</span>
              <span className="text-[var(--velum-border-strong)] hidden sm:inline" aria-hidden="true">/</span>
              <span className="whitespace-nowrap">Dedicated AI helpers</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <SuiteHeroPreviewStage
              activeApp={heroApp}
              onSelectApp={setHeroApp}
              onNavigate={onNavigate}
              onLaunchSubApp={onLaunchSubApp}
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. THREE INDEPENDENT APPS — Editorial Alternating Showcases
       * --------------------------------------------------------------------- */}
      <section id="suite-products" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28 space-y-20">
        <div className="max-w-2xl space-y-3">
          <p className="text-[13px] font-medium text-[var(--velum-ink-secondary)]">
            Independent by design
          </p>
          <h2 className="font-display font-bold text-[clamp(1.75rem,2.8vw,2.65rem)] leading-[1.12] tracking-[-0.025em] text-[var(--velum-ink)]">
            Three deep applications. Zero compromised toolbars.
          </h2>
          <p className="text-[15.5px] leading-[1.65] text-[var(--velum-ink-secondary)]">
            Instead of squeezing every feature onto one cluttered screen, each Velum product has its own canvas mechanics, templates, inspector, and dedicated home.
          </p>
        </div>

        <div className="space-y-14">
          {SUITE_PRODUCTS.map((product, index) => {
            const reversed = index % 2 === 1;
            const productView = subAppToProductView(product.id);
            return (
              <article
                key={product.id}
                data-testid={`suite-product-showcase-${product.id}`}
                className="rounded-[20px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
              >
                <div className={`lg:col-span-6 space-y-5 ${reversed ? 'lg:order-2' : ''}`}>
                  <div className="text-[12.5px] font-medium text-[var(--velum-ink-secondary)]">
                    <span className="font-mono-tabular font-semibold" style={{ color: product.accent }}>
                      {product.number}.
                    </span>{' '}
                    <span>{product.name}</span>
                    <span className="mx-2 text-[var(--velum-ink-muted)]" aria-hidden="true">
                      /
                    </span>
                    <span className="text-[var(--velum-ink-muted)]">{product.eyebrow}</span>
                  </div>

                  <h3 className="font-display font-bold text-[clamp(1.45rem,2.2vw,2.05rem)] leading-[1.15] tracking-[-0.024em] text-[var(--velum-ink)]">
                    {product.headline}
                  </h3>

                  <p className="text-[15px] leading-[1.65] text-[var(--velum-ink-secondary)]">
                    {product.description}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {product.capabilities.map((cap) => (
                      <li
                        key={cap}
                        className="flex items-start gap-2.5 text-[14px] text-[var(--velum-ink)]"
                      >
                        <IconCheck
                          size={15}
                          className="mt-1 shrink-0"
                          style={{ color: product.accent }}
                        />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center gap-3 pt-3">
                    <button
                      type="button"
                      data-testid={`suite-explore-${product.id}`}
                      onClick={() => onNavigate(productView)}
                      className="h-10 px-5 rounded-[9px] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-92"
                      style={{ backgroundColor: product.accent }}
                    >
                      <span>{product.exploreLabel}</span>
                      <IconArrowRight size={14} />
                    </button>

                    <button
                      type="button"
                      data-testid={`suite-launch-${product.id}`}
                      onClick={() => onLaunchSubApp(product.id)}
                      className="h-10 px-4 rounded-[9px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[13.5px] font-semibold text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {product.launchLabel}
                    </button>
                  </div>
                </div>

                {/* Product Architectural Specimen Visual */}
                <div className={`lg:col-span-6 ${reversed ? 'lg:order-1' : ''}`}>
                  {product.id === 'sketch' && (
                    <div className="rounded-[14px] border border-[var(--velum-border)] bg-[#fbfbfd] dark:bg-[#12141b] p-6 space-y-5">
                      <div className="flex items-center justify-between text-[12px] text-[var(--velum-ink-muted)]">
                        <span className="font-mono-tabular">Sketch Studio · Roughness 1.5</span>
                        <span>Hachure Fill</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-[10px] border-2 border-[#6965db] bg-[#6965db]/8 p-4">
                          <div
                            className="text-[20px] font-bold text-[#1e1e1e] dark:text-white"
                            style={{ fontFamily: 'Caveat, cursive' }}
                          >
                            Checkout Flow
                          </div>
                          <div className="text-[12px] text-[var(--velum-ink-secondary)] mt-1">
                            3 interactive screens · 4 comments
                          </div>
                        </div>
                        <div className="rounded-[10px] border-2 border-dashed border-[#f08c00] bg-[#fff3bf]/45 dark:bg-[#f08c00]/12 p-4">
                          <div
                            className="text-[20px] font-bold text-[#1e1e1e] dark:text-white"
                            style={{ fontFamily: 'Caveat, cursive' }}
                          >
                            Design Note
                          </div>
                          <div className="text-[12px] text-[var(--velum-ink-secondary)] mt-1">
                            Simplify payment selector step
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--velum-border)] text-[12px] text-[var(--velum-ink-secondary)]">
                        <span>Swatches · Eyedropper · Layers · Frame Deck</span>
                        <span className="font-mono-tabular text-[#6965db]">/sketch</span>
                      </div>
                    </div>
                  )}

                  {product.id === 'workshop' && (
                    <div className="rounded-[14px] border border-[var(--velum-border)] velum-paper-dots p-6 space-y-5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-[var(--velum-ink)]">
                          How might we speed up releases?
                        </span>
                        <span className="font-mono-tabular text-[#7c3aed] font-semibold">
                          19 votes cast
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3.5">
                        <div className="rounded-[10px] bg-[#fef3c7] text-[#1f2937] p-3.5 border border-[#f59e0b]/30">
                          <div className="text-[13px] font-semibold">
                            Automate preview deployments per PR
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#92400e] mt-2">
                            8 votes · Cluster A
                          </div>
                        </div>
                        <div className="rounded-[10px] bg-[#ede9fe] text-[#1f2937] p-3.5 border border-[#7c3aed]/25">
                          <div className="text-[13px] font-semibold">
                            Weekly 15-min architecture sync
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#5b21b6] mt-2">
                            11 votes · Cluster A
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--velum-border)] text-[12px] text-[var(--velum-ink-secondary)]">
                        <span>Timers · Voting · Sections · AI Synthesis</span>
                        <span className="font-mono-tabular text-[#7c3aed]">/workshop</span>
                      </div>
                    </div>
                  )}

                  {product.id === 'architect' && (
                    <div className="rounded-[14px] border border-[var(--velum-border)] velum-paper-blueprint p-6 space-y-4">
                      <div className="flex items-center justify-between text-[12px] font-mono-tabular">
                        <span className="text-[var(--velum-ink)] font-semibold">
                          schema.sql ↔ Live ERD
                        </span>
                        <span className="text-[#1d4ed8] dark:text-[#60a5fa]">Synced</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <pre className="rounded-[9px] bg-[#0f172a] text-[#e2e8f0] p-3 text-[11px] font-mono-tabular leading-relaxed overflow-x-auto">
{`CREATE TABLE workspaces (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL
);
CREATE TABLE scenes (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id)
);`}
                        </pre>
                        <div className="rounded-[9px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-3 space-y-2">
                          <div className="text-[11.5px] font-mono-tabular font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
                            scenes (table)
                          </div>
                          <div className="text-[11.5px] font-mono-tabular text-[var(--velum-ink)] flex justify-between border-t border-[var(--velum-border)] pt-1.5">
                            <span>PK id</span>
                            <span className="text-[var(--velum-ink-muted)]">UUID</span>
                          </div>
                          <div className="text-[11.5px] font-mono-tabular text-[var(--velum-ink)] flex justify-between">
                            <span>FK workspace_id</span>
                            <span className="text-[var(--velum-ink-muted)]">UUID</span>
                          </div>
                          <div className="text-[11.5px] font-mono-tabular text-[var(--velum-ink)] flex justify-between">
                            <span>app_type</span>
                            <span className="text-[var(--velum-ink-muted)]">ENUM</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--velum-border)] text-[12px] text-[var(--velum-ink-secondary)]">
                        <span>Mermaid · SQL DDL · Cloud Stencils · AI Audit</span>
                        <span className="font-mono-tabular text-[#1d4ed8] dark:text-[#60a5fa]">/architect</span>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. ONE UNIFIED WORKSPACE WITH PRODUCT LENSES
       * --------------------------------------------------------------------- */}
      <section className="border-y border-[var(--velum-border)] bg-[var(--velum-surface)] py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[13px] font-medium text-[var(--velum-ink-secondary)]">
              Unified Workspace · Zero Fragmentation
            </p>
            <h2 className="font-display font-bold text-[clamp(1.65rem,2.6vw,2.35rem)] leading-[1.14] tracking-[-0.024em] text-[var(--velum-ink)]">
              One shared library, filtered to whichever studio you open.
            </h2>
            <p className="text-[15px] leading-[1.65] text-[var(--velum-ink-secondary)]">
              No juggling separate dashboards or duplicate team lists. Every Sketch board, Workshop session, and Architect blueprint syncs through one workspace—and opens filtered to your active product whenever you want focus.
            </p>

            <div className="space-y-3 pt-2 text-[14px] text-[var(--velum-ink)]">
              <div className="flex items-center gap-2.5">
                <IconLayers size={16} className="text-[var(--velum-accent)] shrink-0" />
                <span>Shared folders, instant cross-board search, and reusable component libraries</span>
              </div>
              <div className="flex items-center gap-2.5">
                <IconCloud size={16} className="text-[var(--velum-accent)] shrink-0" />
                <span>Offline IndexedDB vault paired with real-time Firestore cloud sync</span>
              </div>
              <div className="flex items-center gap-2.5">
                <IconSpark size={16} className="text-[var(--velum-accent)] shrink-0" />
                <span>Tailored AI helpers built specifically for Sketch, Workshop, and Architect</span>
              </div>
            </div>

            <div className="pt-3">
              <button
                type="button"
                data-testid="suite-open-workspace-lens-btn"
                onClick={() => onNavigate('workspace', { workspaceLens: workspacePreviewLens })}
                className="h-10 px-5 rounded-[9px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>
                  Open{' '}
                  {workspacePreviewLens === 'all'
                    ? 'Unified Workspace'
                    : `${workspacePreviewLens.charAt(0).toUpperCase() + workspacePreviewLens.slice(1)} Workspace`}
                </span>
                <IconArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-bg)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)]">
                {(
                  [
                    { id: 'all', label: 'All Suite' },
                    { id: 'sketch', label: 'Sketch' },
                    { id: 'workshop', label: 'Workshop' },
                    { id: 'architect', label: 'Architect' },
                  ] as const
                ).map((lens) => (
                  <button
                    key={lens.id}
                    type="button"
                    data-testid={`suite-lens-preview-${lens.id}`}
                    onClick={() => setWorkspacePreviewLens(lens.id)}
                    className={`h-8 px-3 rounded-[7px] text-[12.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      workspacePreviewLens === lens.id
                        ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {lens.label}{' '}
                    <span className="font-mono-tabular opacity-75 ml-1">{counts[lens.id]}</span>
                  </button>
                ))}
              </div>
              <span className="text-[12px] font-mono-tabular text-[var(--velum-ink-muted)]">
                Live Workspace Preview
              </span>
            </div>

            <div className="divide-y divide-[var(--velum-border)] rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden">
              {previewScenes.length > 0 ? (
                previewScenes.map((scene) => {
                  const sub = resolveSceneSubApp(scene);
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => onNavigate('workspace', { workspaceLens: sub })}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[var(--velum-surface-muted)]/60 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[var(--velum-ink)] truncate">
                          {scene.title}
                        </div>
                        <div className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
                          Velum {sub.charAt(0).toUpperCase() + sub.slice(1)} ·{' '}
                          <span className="font-mono-tabular">{scene.elements.length} elements</span> ·{' '}
                          {scene.updatedAt}
                        </div>
                      </div>
                      <IconArrowRight size={14} className="text-[var(--velum-ink-muted)] shrink-0" />
                    </button>
                  );
                })
              ) : (
                <div className="px-4 py-8 text-center text-[13px] text-[var(--velum-ink-secondary)]">
                  No boards in this lens yet. Launch a studio to create your first file.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 4. CLOSING CONVERSION BAND
       * --------------------------------------------------------------------- */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center space-y-6">
        <h2 className="font-display font-bold text-[clamp(1.75rem,3vw,2.6rem)] leading-[1.12] tracking-[-0.026em] text-[var(--velum-ink)] max-w-2xl mx-auto">
          Start in one studio. Grow across the whole suite.
        </h2>
        <p className="text-[15.5px] text-[var(--velum-ink-secondary)] max-w-xl mx-auto">
          Open a fresh Sketch, kick off a Workshop board, or map your system in Architect—with instant local saving and cloud sync whenever you sign in.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onCreateSubAppScene('sketch')}
            className="h-11 px-5 rounded-[10px] bg-[#6965db] hover:bg-[#5854c7] text-white text-[13.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            New Sketch Board
          </button>
          <button
            type="button"
            onClick={() => onCreateSubAppScene('workshop')}
            className="h-11 px-5 rounded-[10px] bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-[13.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            New Workshop Board
          </button>
          <button
            type="button"
            onClick={() => onCreateSubAppScene('architect')}
            className="h-11 px-5 rounded-[10px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] text-white text-[13.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            New Architect Blueprint
          </button>
        </div>
      </section>
    </main>
  );
}
