import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SceneDocument, SubAppId } from '../../types/excalidraw';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens, subAppToProductView } from '../../utils/suiteRouting';
import {
  SUB_APP_DEFINITIONS,
  SUB_APP_ORDER,
  SubAppCategory,
  resolveSceneSubApp,
} from '../../utils/subAppEngine';
import {
  IconArrowRight,
  IconLayers,
  IconCloud,
  IconCheck,
  IconSpark,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { EditorialShowcaseMedia } from '../illustrations/EditorialShowcaseMedia';
import {
  REAL_ECOSYSTEM_APPS,
  RealAppIcon,
  RealAppIconId,
  TrustCredentialIcon,
  TrustCredentialId,
} from '../icons/TrustEcosystemIcons';
import { CalqueGlareCard, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { HdStudioBadge } from '../icons/HdUiIcons';
import {
  HeroProductSwitcher,
  ProductWindowFrame,
  REAL_STUDIO_SCREENSHOTS,
  RevealSection,
} from './MotionShowcase';
import { computeIndicatorMetrics, computePointerGlare, IndicatorMetrics } from '../../utils/uiMotionEngine';
import { playTactileSound } from '../../utils/tactileSound';

interface VelumSuiteLandingProps {
  scenes: SceneDocument[];
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; subApp?: SubAppId; hash?: string }
  ) => void;
  onLaunchSubApp: (app: SubAppId) => void;
  onCreateSubAppScene: (app: SubAppId, initialMode?: 'default' | 'ai-diagram') => void;
}

interface SuiteProductCard {
  id: 'sketch' | 'workshop' | 'architect';
  number: string;
  name: string;
  eyebrow: string;
  headline: string;
  description: string;
  blockClass: string;
  isInverse?: boolean;
  capabilities: string[];
  exploreLabel: string;
  launchLabel: string;
}

const SUITE_PRODUCTS: SuiteProductCard[] = [
  {
    id: 'sketch',
    number: '01',
    name: 'Calque Trace',
    eyebrow: 'HAND-DRAWN WHITEBOARD · WIREFRAMES · REVIEWS',
    headline: 'Sketch ideas with organic ink feel and zero friction.',
    description:
      'Built for rapid visual thinking, rough wireframes, and annotated reviews. Rough-ink geometry, hachure fills, custom ink swatches, and threaded canvas comments stay effortless without clutter.',
    blockClass: 'figma-block-lime',
    capabilities: [
      'Rough-ink geometry with Architect, Artist & Cartoonist sloppiness',
      'Hachure, cross-hatch, and solid fills with custom hex palettes',
      'Spatial comment pins, collaborator roster, and frame presentations',
    ],
    exploreLabel: 'Explore Calque Trace',
    launchLabel: 'Launch Trace',
  },
  {
    id: 'workshop',
    number: '02',
    name: 'Calque Huddle',
    eyebrow: 'FACILITATION · STICKY NOTES · TEAM ALIGNMENT',
    headline: 'Run collaborative sessions that end with clear decisions.',
    description:
      'Purpose-built for sprint retrospectives, journey mapping, and group brainstorms. Combine color-coded sticky notes, section frames, dot voting, countdown timers, and AI theme synthesis.',
    blockClass: 'figma-block-navy',
    isInverse: true,
    capabilities: [
      'Structured sections, pastel stickies, and checklist cards',
      'Live facilitator countdown timer and interactive dot voting',
      'AI sticky clustering and instant action-item extraction',
    ],
    exploreLabel: 'Explore Calque Huddle',
    launchLabel: 'Launch Huddle',
  },
  {
    id: 'architect',
    number: '03',
    name: 'Calque Schema',
    eyebrow: 'SYSTEM DESIGN · DIAGRAM-AS-CODE · ERDS',
    headline: 'Map cloud topologies and data models grounded in code.',
    description:
      'Engineered for software and solutions architects. Generate and edit cloud VPCs, Mermaid flows, and SQL DDL schemas on a precision blueprint grid with snap-to-port orthogonal connectors.',
    blockClass: 'figma-block-coral',
    capabilities: [
      'Bi-directional Mermaid and PostgreSQL SQL DDL diagramming',
      'Snap-to-port orthogonal routing with cloud & C4 stencil packs',
      'AI architecture copilot for system audits and schema drafts',
    ],
    exploreLabel: 'Explore Calque Schema',
    launchLabel: 'Launch Schema',
  },
];

interface RealWorldWorkflowCard {
  id: string;
  apps: [RealAppIconId, RealAppIconId];
  appLabels: string;
  title: string;
  description: string;
  studio: SubAppId;
  actionLabel: string;
  swatch: string;
}

const REAL_WORLD_WORKFLOWS: RealWorldWorkflowCard[] = [
  {
    id: 'github-rfc',
    apps: ['github', 'vscode'],
    appLabels: 'GitHub · VS Code',
    title: 'PR Architecture & Engineering RFCs',
    description:
      'Keep Mermaid sequences, system boundaries, and versioned architecture snapshots in sync with pull requests.',
    studio: 'architect',
    actionLabel: 'Open in Schema',
    swatch: '#f3c9b6',
  },
  {
    id: 'linear-retros',
    apps: ['linear', 'slack'],
    appLabels: 'Linear · Slack',
    title: 'Sprint Retros & Priority Alignment',
    description:
      'Run time-boxed brainstorms, dot-vote top proposals, and turn sticky clusters into crisp sprint action items.',
    studio: 'workshop',
    actionLabel: 'Open in Huddle',
    swatch: '#f4ecd6',
  },
  {
    id: 'postgres-k8s',
    apps: ['postgres', 'kubernetes'],
    appLabels: 'PostgreSQL · Kubernetes',
    title: 'Live SQL ERDs & Cloud Topologies',
    description:
      'Parse PostgreSQL DDL schemas into editable ERD tables alongside AWS, GCP, and Kubernetes cluster maps.',
    studio: 'architect',
    actionLabel: 'Open Schema Studio',
    swatch: '#c8e6cd',
  },
  {
    id: 'notion-wireframes',
    apps: ['notion', 'excalidraw'],
    appLabels: 'Notion · .excalidraw',
    title: 'Product Wireframes & Spec Embeds',
    description:
      'Draft rough UX flows with hachure fills, import .excalidraw files losslessly, and share read-only review links.',
    studio: 'sketch',
    actionLabel: 'Open in Trace',
    swatch: '#dceeb1',
  },
];

const VERIFIED_TRUST_CREDENTIALS: {
  id: TrustCredentialId;
  title: string;
  detail: string;
}[] = [
  {
    id: 'soc2',
    title: 'Workspace Access Controls',
    detail: 'Audit logs, RBAC roles & passcode share links',
  },
  {
    id: 'encryption',
    title: 'TLS 1.3 & AES-256',
    detail: 'Encrypted cloud persistence via Google Cloud Firestore',
  },
  {
    id: 'local-first',
    title: 'Offline-First Vault',
    detail: 'Instant local IndexedDB saves with zero lock-in exports',
  },
  {
    id: 'realtime',
    title: 'Live Multi-User Sync',
    detail: 'WebSocket cursors, spotlight mode & instant room links',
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
  const tabTrackRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<IndicatorMetrics>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measureHeroTabs = useCallback(() => {
    const track = tabTrackRef.current;
    const btn = tabBtnRefs.current[activeApp];
    if (!track || !btn) return;
    setIndicator(
      computeIndicatorMetrics(track.getBoundingClientRect(), btn.getBoundingClientRect(), {
        left: track.scrollLeft,
        top: track.scrollTop,
      })
    );
  }, [activeApp]);

  useLayoutEffect(() => {
    measureHeroTabs();
    const el = tabTrackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureHeroTabs());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureHeroTabs]);

  return (
    <div
      data-testid="suite-hero-stage"
      className="rounded-[20px] border border-[rgba(16,24,40,0.07)] bg-[var(--velum-surface)] shadow-[0_20px_54px_-16px_rgba(16,24,40,0.12),0_2px_6px_rgba(16,24,40,0.04)] overflow-hidden flex flex-col"
    >
      {/* Clean Segmented 8-Studio Switcher Header */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12.5px] font-medium text-[var(--velum-ink-muted)] tabular-nums">
            {SUB_APP_DEFINITIONS[activeApp].number} of 08 · <span className="text-[var(--velum-ink)] font-semibold">{SUB_APP_DEFINITIONS[activeApp].fullName}</span>
          </span>
          <button
            type="button"
            data-testid="suite-hero-stage-launch"
            onClick={() => {
              playTactileSound('click');
              onLaunchSubApp(activeApp);
            }}
            className="text-[13px] font-medium text-[var(--velum-accent-brand)] hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
          >
            <span>Open {SUB_APP_DEFINITIONS[activeApp].name}</span>
            <IconArrowRight size={13} />
          </button>
        </div>

        <div
          ref={tabTrackRef}
          role="tablist"
          aria-label="Preview all 8 Calque Studio Apps"
          className="oc-sliding-tabs grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-[10px] bg-[var(--velum-surface-muted)]"
        >
          {indicator.visible && (
            <span
              aria-hidden="true"
              data-slot="tabs-indicator"
              className="!rounded-[7px]"
              style={{
                width: `${indicator.width}px`,
                height: `${indicator.height}px`,
                transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
              }}
            />
          )}
          {SUB_APP_ORDER.map((appId) => {
            const def = SUB_APP_DEFINITIONS[appId];
            const selected = activeApp === appId;
            return (
              <button
                key={appId}
                ref={(node) => {
                  tabBtnRefs.current[appId] = node;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                data-active={selected ? 'true' : 'false'}
                data-testid={`suite-hero-tab-${appId}`}
                onClick={() => {
                  if (!selected) playTactileSound('nav');
                  onSelectApp(appId);
                }}
                className={`relative z-[1] h-[32px] px-2 rounded-[7px] text-[12.5px] tracking-[-0.01em] inline-flex items-center justify-center gap-1.5 transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  selected
                    ? `${
                        indicator.visible
                          ? 'bg-transparent'
                          : 'bg-[var(--velum-surface)] shadow-[0_1px_3px_rgba(16,24,40,0.08)]'
                      } text-[var(--velum-ink)] font-semibold`
                    : 'text-[var(--velum-ink-muted)] font-medium hover:text-[var(--velum-ink)]'
                }`}
              >
                <VelumStudioEmblem app={appId} size={13} />
                <span className="truncate">{def.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Visual Stage */}
      <div className="relative h-[300px] sm:h-[336px] overflow-hidden bg-[#ffffff] dark:bg-[#141416]">
        {activeApp === 'sketch' && (
          <div
            data-testid="suite-preview-sketch"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden"
          >
            {/* Mini floating pill toolbar */}
            <div className="mx-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f]">
              <span className="w-6 h-6 rounded-full bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] flex items-center justify-center text-[11px] font-mono font-medium">
                1
              </span>
              {['2', '3', '4', '5'].map((n) => (
                <span
                  key={n}
                  className="w-6 h-6 rounded-full bg-[#f7f7f5] dark:bg-[#26262b] text-[#000000] dark:text-[#ffffff] flex items-center justify-center text-[11px] font-mono"
                >
                  {n}
                </span>
              ))}
            </div>

            {/* Hand-drawn SVG flow preview */}
            <svg viewBox="0 0 640 220" className="w-full h-[215px]" aria-label="Calque Trace canvas preview">
              <defs>
                <pattern id="suiteHachure" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#000000" strokeWidth="1.2" strokeOpacity="0.18" />
                </pattern>
              </defs>
              {/* Rough rounded card 1 */}
              <path
                d="M42 52 Q122 48 196 52 Q204 54 202 104 Q198 148 192 152 Q115 156 44 150 Q36 146 38 100 Q38 56 42 52 Z"
                fill="#c5b0f4"
                fillOpacity="0.45"
                stroke="#000000"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text x="120" y="96" textAnchor="middle" className="fill-[#000000] dark:fill-[#ffffff] text-[18px]" style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}>
                Mobile Flow
              </text>
              <text x="120" y="120" textAnchor="middle" className="fill-[#000000] dark:fill-[#ffffff] opacity-75 text-[13px]" style={{ fontFamily: 'Caveat, cursive' }}>
                rough wireframe
              </text>

              {/* Hand-drawn arrow 1 */}
              <path d="M210 102 Q245 96 276 102" fill="none" stroke="#000000" className="dark:stroke-[#ffffff]" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M268 95 L278 102 L267 109" fill="none" stroke="#000000" className="dark:stroke-[#ffffff]" strokeWidth="1.8" strokeLinecap="round" />

              {/* Rough diamond */}
              <path
                d="M352 38 L428 102 L352 166 L278 102 Z"
                fill="#f4ecd6"
                stroke="#000000"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <text x="352" y="106" textAnchor="middle" className="fill-[#000000] text-[17px]" style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}>
                Team Review
              </text>

              {/* Hand-drawn arrow 2 */}
              <path d="M434 102 Q466 106 492 100" fill="none" stroke="#000000" className="dark:stroke-[#ffffff]" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M483 93 L494 100 L484 108" fill="none" stroke="#000000" className="dark:stroke-[#ffffff]" strokeWidth="1.8" strokeLinecap="round" />

              {/* Output card */}
              <path
                d="M502 58 Q562 54 606 58 Q610 104 606 146 Q558 150 502 146 Q498 102 502 58 Z"
                fill="#dceeb1"
                stroke="#000000"
                strokeWidth="2"
              />
              <text x="554" y="106" textAnchor="middle" className="fill-[#000000] text-[17px]" style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}>
                Ship It
              </text>
            </svg>

            <div className="flex items-center justify-between text-[12px] text-[#000000] dark:text-[#ffffff] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Rough-ink engine · Hachure fills · Comments
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-sketch')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Trace →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'workshop' && (
          <div
            data-testid="suite-preview-workshop"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[14px] font-semibold text-[#000000] dark:text-[#ffffff]">
                Q4 Sprint Retrospective
              </div>
              <div className="font-mono text-[11px] uppercase tracking-[0.06em] px-2.5 py-1 rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]">
                04:53 Timer
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 my-3 flex-1 items-center">
              <div className="rounded-[6px] bg-[#f4ecd6] text-[#000000] p-3.5 -rotate-1">
                <div className="text-[13px] font-medium leading-snug">
                  Ship instant onboarding checklist
                </div>
                <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                  6 votes · Maya
                </div>
              </div>
              <div className="rounded-[6px] bg-[#c5b0f4] text-[#000000] p-3.5 rotate-1 translate-y-2">
                <div className="text-[13px] font-medium leading-snug">
                  Automate async design handoffs
                </div>
                <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                  9 votes · Dev
                </div>
              </div>
              <div className="rounded-[6px] bg-[#c8e6cd] text-[#000000] p-3.5 -rotate-1">
                <div className="text-[13px] font-medium leading-snug">
                  Trim CI wait times under 4 min
                </div>
                <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                  4 votes · Priya
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[12px] text-[#000000] dark:text-[#ffffff] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Stickies · Dot voting · Timer · AI clustering
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-workshop')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Huddle →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'architect' && (
          <div
            data-testid="suite-preview-architect"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono text-[11.5px] uppercase tracking-[0.05em] font-medium text-[#000000] dark:text-[#ffffff]">
                us-east-1 · Payments VPC Topology
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                Mermaid + SQL Sync
              </span>
            </div>

            <div className="grid grid-cols-12 gap-3 my-3 flex-1 items-center">
              <div className="col-span-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3">
                <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                  Edge Ingress
                </div>
                <div className="text-[13px] font-semibold mt-1">
                  CloudFront + WAF
                </div>
              </div>
              <div className="col-span-1 flex items-center justify-center font-mono text-[14px]">
                →
              </div>
              <div className="col-span-4 rounded-[8px] border border-[#000000] dark:border-[#ffffff] bg-[#f3c9b6] text-[#000000] p-3">
                <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-80">
                  Private Subnet · 10.20.0.0/16
                </div>
                <div className="text-[13px] font-semibold mt-1">
                  Payments API + Workers
                </div>
                <div className="text-[11.5px] font-normal mt-1">
                  gRPC · Idempotent ledger queue
                </div>
              </div>
              <div className="col-span-1 flex items-center justify-center font-mono text-[14px]">
                →
              </div>
              <div className="col-span-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3">
                <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                  Primary Store
                </div>
                <div className="text-[13px] font-semibold mt-1">
                  PostgreSQL 16
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[12px] text-[#000000] dark:text-[#ffffff] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Snap-to-port routing · SQL ERDs · AI Audit
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-architect')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Schema →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'plan' && (
          <div
            data-testid="suite-preview-plan"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono text-[11.5px] uppercase tracking-[0.05em] font-medium">
                Q3 Launch · Gantt &amp; Critical Path
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                Roadmap · Kanban · PI Grid
              </span>
            </div>
            <div className="space-y-2.5 my-2">
              <div className="grid grid-cols-12 gap-2 items-center">
                <span className="col-span-3 text-[12px] font-medium">Platform</span>
                <div className="col-start-4 col-span-5 rounded-[8px] bg-[#c8e6cd] text-[#000000] px-3 py-2 text-[12px] font-medium truncate">
                  Auth &amp; RBAC v2 · 8 pts
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <span className="col-span-3 text-[12px] font-medium">Product</span>
                <div className="col-start-6 col-span-6 rounded-[8px] bg-[#dceeb1] text-[#000000] px-3 py-2 text-[12px] font-medium truncate">
                  8-App Catalog &amp; Switcher · 8 pts
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <span className="col-span-3 text-[12px] font-medium">Blocker</span>
                <div className="col-start-5 col-span-4 rounded-[8px] bg-[#f3c9b6] text-[#000000] border border-[#000000] px-3 py-2 text-[12px] font-semibold truncate">
                  Billing Webhook SLA → GA
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                WIP Limits · Critical Path · Table Sync
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-plan')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Plan →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'frame' && (
          <div
            data-testid="suite-preview-frame"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono text-[11.5px] uppercase tracking-[0.05em] font-medium">
                Checkout Flow · 3 Responsive Artboards
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                Design · Prototype · Inspect
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 my-2 flex-1 items-center">
              {[
                { label: '01 · Cart', bg: '#e4dcf7', meta: '393×852' },
                { label: '02 · Pay', bg: '#d8e6f8', meta: 'onClick →' },
                { label: '03 · Done', bg: '#c8e6cd', meta: 'Tailwind JSX' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-[11.5px] font-semibold">
                    <span>{s.label}</span>
                    <span className="font-mono text-[11px] opacity-65">{s.meta}</span>
                  </div>
                  <div className="h-14 rounded-[8px]" style={{ backgroundColor: s.bg }} />
                  <div className="h-6 rounded-[6px] bg-[#000000] dark:bg-[#ffffff]" />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-[12px] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Device Artboards · Clickable Play · Dev Inspect
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-frame')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Frame →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'flow' && (
          <div
            data-testid="suite-preview-flow"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono text-[11.5px] uppercase tracking-[0.05em] font-medium">
                Order-to-Cash · BPMN 2.0 Swimlanes
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                Lint: 0 Errors · 52m Cycle
              </span>
            </div>
            <div className="space-y-2.5 my-2">
              <div className="rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 flex items-center gap-2 text-[11.5px] overflow-x-auto">
                <span className="font-mono text-[11px] uppercase opacity-65 w-16 shrink-0">Billing</span>
                <span className="px-2.5 py-1 rounded-full bg-[#c8e6cd] text-[#000000] font-medium shrink-0">Start</span>
                <span>→</span>
                <span className="px-2.5 py-1 rounded-[6px] bg-[#d8e6f8] text-[#000000] font-medium shrink-0">Validate (2m)</span>
                <span>→</span>
                <span className="px-2.5 py-1 rounded-[6px] bg-[#f4ecd6] text-[#000000] font-medium shrink-0">XOR &gt;$10k?</span>
              </div>
              <div className="rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] p-2.5 flex items-center gap-2 text-[11.5px] overflow-x-auto">
                <span className="font-mono text-[11px] uppercase opacity-65 w-16 shrink-0">Risk Ops</span>
                <span className="px-2.5 py-1 rounded-[6px] bg-[#f3c9b6] text-[#000000] font-semibold shrink-0">Risk Sign-off (45m)</span>
                <span>→</span>
                <span className="px-2.5 py-1 rounded-[6px] bg-[#dceeb1] text-[#000000] font-medium shrink-0">Dispatch (5m)</span>
                <span>→</span>
                <span className="px-2.5 py-1 rounded-full bg-[#000000] text-[#ffffff] font-medium shrink-0">End</span>
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Swimlanes · Linter · Simulation · Auto-SOP
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-flow')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Flow →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'atlas' && (
          <div
            data-testid="suite-preview-atlas"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono text-[11.5px] uppercase tracking-[0.05em] font-medium">
                2026 Strategy · Radial Map ↔ Outline
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                Tab Child · Enter Sibling
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 items-center my-2 flex-1">
              <div className="space-y-2">
                <div className="rounded-[8px] bg-[#dceeb1] text-[#000000] p-2.5 text-[12px] font-medium">01 · Core Depth</div>
                <div className="rounded-[8px] bg-[#f4ecd6] text-[#000000] p-2.5 text-[12px] font-medium">02 · Offline Vault</div>
              </div>
              <div className="rounded-[16px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] p-3.5 text-center">
                <div className="font-mono text-[11px] uppercase opacity-70">Root Node</div>
                <div className="text-[13px] font-semibold mt-0.5">Product Strategy</div>
              </div>
              <div className="space-y-2">
                <div className="rounded-[8px] bg-[#e4dcf7] text-[#000000] p-2.5 text-[12px] font-medium">03 · Live Graph</div>
                <div className="rounded-[8px] bg-[#d8e6f8] text-[#000000] p-2.5 text-[12px] font-medium">04 · Decision Score</div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Mind Map · Org Tree · Markdown · Decision Matrix
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-atlas')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Atlas →
              </button>
            </div>
          </div>
        )}

        {activeApp === 'deck' && (
          <div
            data-testid="suite-preview-deck"
            className="h-full w-full p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono text-[11.5px] uppercase tracking-[0.05em] font-medium">
                Slide 02 / 06 · Executive Review Deck
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-70">
                Live Portal · Zero Screenshots
              </span>
            </div>
            <div className="grid grid-cols-12 gap-3 my-2 flex-1 items-stretch">
              <div className="col-span-8 rounded-[8px] bg-[#d8e6f8] text-[#000000] p-3.5 flex flex-col justify-between">
                <span className="font-mono text-[11px] uppercase opacity-75">Embedded Live Schema Board</span>
                <div className="text-[14px] font-semibold">Payments VPC Failover Architecture</div>
                <div className="text-[11.5px] font-normal">Interactive zoom &amp; pan enabled inside slide</div>
              </div>
              <div className="col-span-4 rounded-[8px] bg-[#f3c9b6] text-[#000000] p-3 flex flex-col justify-between">
                <span className="font-mono text-[11px] uppercase opacity-75">Speaker Cue</span>
                <div className="text-[11.5px] font-medium leading-snug">Highlight 99.98% SLA &amp; Aug 12 GA milestone.</div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[12px] border-t border-[#f1f1f1] dark:border-[#2a2a2e] pt-2.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                Live Portals · Laser Pointer · Async Walkthroughs
              </span>
              <button
                type="button"
                onClick={() => onNavigate('product-deck')}
                className="font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore Deck →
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
  const [catalogCategory, setCatalogCategory] = useState<'all' | SubAppCategory>('all');
  const [workspacePreviewLens, setWorkspacePreviewLens] = useState<WorkspaceProductLens>('all');

  const activeScenes = useMemo(() => scenes.filter((s) => !s.isTrashed), [scenes]);

  const counts = useMemo(() => {
    const map: Record<WorkspaceProductLens, number> = {
      all: activeScenes.length,
      sketch: 0,
      workshop: 0,
      architect: 0,
      plan: 0,
      frame: 0,
      flow: 0,
      atlas: 0,
      deck: 0,
    };
    for (const s of activeScenes) {
      map[resolveSceneSubApp(s)] += 1;
    }
    return map;
  }, [activeScenes]);

  const filteredCatalogApps = useMemo(() => {
    if (catalogCategory === 'all') return SUB_APP_ORDER;
    return SUB_APP_ORDER.filter((id) => SUB_APP_DEFINITIONS[id].category === catalogCategory);
  }, [catalogCategory]);

  const previewScenes = useMemo(() => {
    const filtered =
      workspacePreviewLens === 'all'
        ? activeScenes
        : activeScenes.filter((s) => resolveSceneSubApp(s) === workspacePreviewLens);
    return filtered.slice(0, 4);
  }, [activeScenes, workspacePreviewLens]);

  return (
    <main className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff]">
      {/* ---------------------------------------------------------------------
       * 1. HERO SECTION (Monochrome Editorial White Canvas + Interactive Stage)
       * --------------------------------------------------------------------- */}
      <section className="bg-[var(--velum-surface)] pt-8 sm:pt-10 lg:pt-12 pb-8 lg:pb-10 border-b border-[var(--velum-border)]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[13px] font-medium text-[var(--velum-accent-brand)]">
              Eight dedicated visual studios in one workspace
            </p>
            <h1 className="text-[clamp(2.35rem,3.8vw,3.45rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--velum-ink)] [text-wrap:balance]">
              One visual suite for every stage{' '}
              <span className="text-[#94a3b8] dark:text-[#64748b]">of your work.</span>
            </h1>
            <p className="text-[16px] sm:text-[17px] font-normal leading-[1.6] text-[var(--velum-ink-secondary)] max-w-[44ch]">
              Move smoothly from freehand ideas in Trace and Huddle to architecture in Schema, roadmaps in Plan, prototypes in Frame, workflows in Flow, strategy in Atlas, and live decks.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                data-testid="suite-hero-cta-workspace"
                onClick={() => {
                  playTactileSound('click');
                  onNavigate('workspace', { workspaceLens: 'all' });
                }}
                className="oc-btn-push h-[44px] px-5 rounded-[10px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#f8fafc] dark:hover:bg-[#e2e8f0] text-[#ffffff] dark:text-[#111827] text-[14px] font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-[0_2px_8px_rgba(16,24,40,0.12)]"
              >
                <span>Enter Workspace</span>
                <IconArrowRight size={15} />
              </button>
              <button
                type="button"
                data-testid="suite-hero-cta-explore"
                onClick={() => {
                  playTactileSound('click');
                  document.getElementById('suite-catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="t-raise h-[44px] px-5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-subtle)] text-[var(--velum-ink)] text-[14px] font-medium inline-flex items-center whitespace-nowrap cursor-pointer"
              >
                Explore All 8 Apps
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[var(--velum-ink-muted)]">
              <span className="whitespace-nowrap">8 dedicated studios</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Local + cloud sync</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Zero-lock-in exports</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <HeroProductSwitcher
              activeApp={heroApp}
              onSelectApp={setHeroApp}
              onLaunchSubApp={onLaunchSubApp}
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 1B. REAL ECOSYSTEM STRIP (Static Responsive Ribbon + Real App Icons)
       * --------------------------------------------------------------------- */}
      <div className="figma-ecosystem-strip" aria-label="Built for modern engineering and product ecosystems">
        <div className="figma-ecosystem-list">
          {REAL_ECOSYSTEM_APPS.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-2 text-[var(--velum-ink-secondary)] whitespace-nowrap text-[12px] font-medium"
            >
              <RealAppIcon app={item.id} size={14} />
              <span>{item.name}</span>
              <span className="text-[var(--velum-ink-muted)] font-normal">· {item.category}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ---------------------------------------------------------------------
       * 1C. SINGLE-SHOT INLINE LILAC PROMO BANNER + MAGENTA CTA
       * --------------------------------------------------------------------- */}
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-14">
        <div className="figma-promo-banner">
          <div className="text-[16px] leading-[1.45] text-[#000000]">
            <strong className="font-semibold">Release Notes</strong> · Explore live audio haptics, GitHub &amp; Linear issue sync, and multi-studio cloud workflows in Calque.
          </div>
          <button
            type="button"
            data-testid="suite-promo-releases-btn"
            onClick={() => onNavigate('roadmap')}
            className="figma-btn figma-btn-magenta shrink-0"
          >
            <span>Explore Releases</span>
            <IconArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* ---------------------------------------------------------------------
       * 1D. COMPACT 8-APP CATALOG GRID (All 8 Flagship Studios with Category Lens)
       * --------------------------------------------------------------------- */}
      <section
        id="suite-catalog"
        data-testid="suite-8app-catalog"
        className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-16 lg:pt-20 space-y-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <p className="figma-eyebrow">The Complete Calque App Catalog · 01 — 08</p>
            <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
              Eight specialized studios. One shared visual graph.
            </h2>
          </div>

          <CalqueGlidingTabs
            ariaLabel="Filter Calque App Catalog by category"
            value={catalogCategory}
            onChange={(id) => setCatalogCategory(id as 'all' | SubAppCategory)}
            className="flex-wrap"
            buttonClassName="min-h-[30px] px-3 text-[13px]"
            items={[
              { id: 'all', label: 'All 8 Studios', testId: 'catalog-category-all' },
              { id: 'create', label: 'Create & Design', testId: 'catalog-category-create' },
              { id: 'align', label: 'Align & Plan', testId: 'catalog-category-align' },
              { id: 'engineer', label: 'Engineer & Operate', testId: 'catalog-category-engineer' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredCatalogApps.map((appId) => {
            const def = SUB_APP_DEFINITIONS[appId];
            return (
              <CalqueGlareCard
                key={appId}
                data-testid={`suite-catalog-card-${appId}`}
                className="rounded-[16px] border border-[rgba(16,24,40,0.07)] dark:border-[#2a2f3a] bg-[#ffffff] dark:bg-[#161920] hover:border-[rgba(16,24,40,0.16)] dark:hover:border-[#3b4252] shadow-[0_2px_10px_-4px_rgba(16,24,40,0.04)] hover:shadow-[0_12px_30px_-10px_rgba(16,24,40,0.10)] p-5 flex flex-col justify-between gap-5 transition-[border-color,box-shadow] duration-200"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <HdStudioBadge appType={appId} size={30} />
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] tabular-nums">
                      {def.number} · {def.categoryLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-sans text-[17px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-[#f8fafc]">
                      {def.fullName}
                    </h3>
                    <p className="text-[13.5px] font-normal leading-[1.5] text-[#475467] dark:text-[#94a3b8] mt-1">
                      {def.shortTagline} — {def.primaryWorkflow}.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#f1f1f1] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid={`suite-catalog-explore-${appId}`}
                    onClick={() => {
                      playTactileSound('nav');
                      onNavigate(subAppToProductView(appId));
                    }}
                    className="text-[13px] font-medium text-[#000000] dark:text-[#ffffff] hover:opacity-70 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Explore</span>
                    <IconArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    data-testid={`suite-catalog-open-${appId}`}
                    onClick={() => {
                      playTactileSound('click');
                      onLaunchSubApp(appId);
                    }}
                    className="t-raise h-8 px-3.5 rounded-[6px] bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:bg-[#000000] hover:text-[#ffffff] dark:hover:bg-[#ffffff] dark:hover:text-[#000000] text-[12.5px] font-medium cursor-pointer whitespace-nowrap"
                  >
                    Open
                  </button>
                </div>
              </CalqueGlareCard>
            );
          })}
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. FEATURED CORE STUDIOS — Oversized Pastel & Navy Color Blocks
       *    (White canvas returns between every color block; full-bleed <=768px)
       * --------------------------------------------------------------------- */}
      <section id="suite-products" className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-20 lg:py-24 space-y-20">
        <div className="max-w-3xl space-y-4">
          <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
            Deep applications. Zero compromised toolbars.
          </h2>
          <p className="text-[18px] sm:text-[20px] font-normal leading-[1.45] tracking-[-0.14px] text-[#000000] dark:text-[#ffffff]">
            Independent by design: instead of squeezing every feature onto one cluttered screen, each Calque studio has its own canvas mechanics, templates, inspector, and dedicated home.
          </p>
        </div>

        <EditorialShowcaseMedia
          variant="suite"
          captionLeft="CALQUE STUDIO SUITE · HAND-DRAWN INK & FLAT PASTEL SYSTEM"
          captionRight="TRACE · HUDDLE · SCHEMA"
        />

        <div className="space-y-20 lg:space-y-24">
          {SUITE_PRODUCTS.map((product, index) => {
            const reversed = index % 2 === 1;
            const productView = subAppToProductView(product.id);
            const isInverse = Boolean(product.isInverse);
            return (
              <article
                key={product.id}
                data-testid={`suite-product-showcase-${product.id}`}
                className={`figma-color-block figma-color-block-bleed ${product.blockClass} grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center`}
              >
                <div className={`lg:col-span-6 space-y-5 ${reversed ? 'lg:order-2' : ''}`}>
                  <div className="font-mono text-[12px] uppercase tracking-[0.60px] opacity-80">
                    <span>{product.number} · {product.name}</span>
                    <span className="mx-2" aria-hidden="true">/</span>
                    <span>{product.eyebrow}</span>
                  </div>

                  <h3 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] tracking-[-0.025em]">
                    {product.headline}
                  </h3>

                  <p className="text-[17px] sm:text-[18px] font-normal leading-[1.45] tracking-[-0.2px] opacity-90">
                    {product.description}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {product.capabilities.map((cap) => (
                      <li
                        key={cap}
                        className="flex items-start gap-2.5 text-[15px] font-normal leading-[1.45]"
                      >
                        <IconCheck
                          size={16}
                          className={`mt-1 shrink-0 ${isInverse ? 'text-[#ffffff]' : 'text-[#000000]'}`}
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
                      className={
                        isInverse
                          ? 'figma-btn figma-btn-on-color figma-cta-responsive'
                          : 'figma-btn figma-btn-primary-fixed figma-cta-responsive'
                      }
                    >
                      <span>{product.exploreLabel}</span>
                      <IconArrowRight size={15} />
                    </button>

                    <button
                      type="button"
                      data-testid={`suite-launch-${product.id}`}
                      onClick={() => onLaunchSubApp(product.id)}
                      className={
                        isInverse
                          ? 'figma-btn figma-cta-responsive bg-white/15 hover:bg-white/25 text-[#ffffff]'
                          : 'figma-btn figma-btn-on-color figma-cta-responsive'
                      }
                    >
                      {product.launchLabel}
                    </button>
                  </div>
                </div>

                {/* Embedded Art-Directed Editorial Sketch Showcase Frame */}
                <div className={`lg:col-span-6 ${reversed ? 'lg:order-1' : ''}`}>
                  <EditorialShowcaseMedia
                    variant={product.id}
                    captionLeft={
                      product.id === 'sketch'
                        ? 'SKETCH STUDIO · ROUGHNESS 1.5 · HACHURE FILL'
                        : product.id === 'workshop'
                        ? 'WORKSHOP STUDIO · CLUSTERS · 19 VOTES CAST'
                        : 'ARCHITECT STUDIO · SCHEMA.SQL ↔ LIVE ERD'
                    }
                    captionRight={`/${product.id}`}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. ONE UNIFIED WORKSPACE WITH PRODUCT LENSES (Warm Cream Color Block)
       * --------------------------------------------------------------------- */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24">
        <div className="figma-color-block figma-color-block-bleed figma-block-cream grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000] opacity-75">
              02 — Unified Workspace · Zero Fragmentation
            </p>
            <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.6rem)] leading-[1.1] tracking-[-0.025em] text-[#000000]">
              One shared library, filtered to whichever studio you open.
            </h2>
            <p className="text-[17px] font-normal leading-[1.45] tracking-[-0.14px] text-[#000000]">
              No juggling separate dashboards or duplicate team lists. Every Trace board, Huddle session, and Schema blueprint syncs through one workspace—and opens filtered to your active studio whenever you want focus.
            </p>

            <div className="space-y-3 pt-2 text-[15px] text-[#000000]">
              <div className="flex items-center gap-2.5">
                <IconLayers size={16} className="shrink-0" />
                <span>Shared folders, instant cross-board search, and reusable component libraries</span>
              </div>
              <div className="flex items-center gap-2.5">
                <IconCloud size={16} className="shrink-0" />
                <span>Offline IndexedDB vault paired with real-time Firestore cloud sync</span>
              </div>
              <div className="flex items-center gap-2.5">
                <IconSpark size={16} className="shrink-0" />
                <span>Tailored AI helpers built specifically for Trace, Huddle, and Schema</span>
              </div>
            </div>

            <div className="pt-3">
              <button
                type="button"
                data-testid="suite-open-workspace-lens-btn"
                onClick={() => onNavigate('workspace', { workspaceLens: workspacePreviewLens })}
                className="figma-btn figma-btn-primary-fixed figma-cta-responsive"
              >
                <span>
                  Open{' '}
                  {workspacePreviewLens === 'all'
                    ? 'Unified Workspace'
                    : `${SUB_APP_DEFINITIONS[workspacePreviewLens].name} Workspace`}
                </span>
                <IconArrowRight size={15} />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 lg:border-l lg:border-[#000000]/12 lg:pl-10 text-[#000000] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'all' as const, label: 'All Suite' },
                    ...SUB_APP_ORDER.map((id) => ({
                      id,
                      label: SUB_APP_DEFINITIONS[id].name,
                    })),
                  ]
                ).map((lens) => (
                  <button
                    key={lens.id}
                    type="button"
                    data-testid={`suite-lens-preview-${lens.id}`}
                    onClick={() => setWorkspacePreviewLens(lens.id)}
                    className={`min-h-[32px] px-3 rounded-[6px] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      workspacePreviewLens === lens.id
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'bg-[#ffffff] text-[#000000] border border-[#000000]/12 hover:bg-[#f7f7f5]'
                    }`}
                  >
                    {lens.label}{' '}
                    <span className="font-mono text-[11px] opacity-75 ml-1">{counts[lens.id]}</span>
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-75">
                Live Workspace Preview
              </span>
            </div>

            <div className="divide-y divide-[#000000]/10 border-y border-[#000000]/10">
              {previewScenes.length > 0 ? (
                previewScenes.map((scene) => {
                  const sub = resolveSceneSubApp(scene);
                  const subLabel = SUB_APP_DEFINITIONS[sub].name;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => onNavigate('workspace', { workspaceLens: sub })}
                      className="w-full px-3 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#000000]/5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-medium text-[#000000] truncate">
                          {scene.title}
                        </div>
                        <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#000000]/70 mt-0.5">
                          Calque {subLabel} · {scene.elements.length} elements · {scene.updatedAt}
                        </div>
                      </div>
                      <span className="figma-icon-btn w-9 h-9 shrink-0">
                        <IconArrowRight size={14} />
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="px-4 py-8 text-center text-[14px] font-normal text-[#000000]">
                  No boards in this lens yet. Launch a studio to create your first file.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3B. REAL-WORLD APPLICATIONS & VERIFIED TRUST CREDENTIALS
       * --------------------------------------------------------------------- */}
      <section
        id="real-applications"
        data-testid="suite-real-applications"
        className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24 space-y-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <p className="figma-eyebrow">03 — Built for real engineering &amp; product stacks</p>
            <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
              Real workflows that fit the tools your team ships with every day.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pricing', { hash: '#security' })}
            className="figma-btn figma-btn-secondary"
          >
            <span>Security &amp; Governance</span>
            <IconArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {REAL_WORLD_WORKFLOWS.map((wf) => (
            <button
              key={wf.id}
              type="button"
              data-testid={`workflow-app-card-${wf.id}`}
              onPointerMove={(e) => {
                const { gx, gy } = computePointerGlare(
                  e.clientX,
                  e.clientY,
                  e.currentTarget.getBoundingClientRect()
                );
                e.currentTarget.style.setProperty('--oc-gx', gx);
                e.currentTarget.style.setProperty('--oc-gy', gy);
              }}
              onClick={() => {
                playTactileSound('click');
                onLaunchSubApp(wf.studio);
              }}
              className="oc-card-glare rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] p-6 text-left flex flex-col justify-between gap-6 transition-colors cursor-pointer group active:scale-[0.99]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span
                      className="w-9 h-9 rounded-[8px] border border-[#000000]/12 flex items-center justify-center text-[#000000]"
                      style={{ backgroundColor: wf.swatch }}
                    >
                      <RealAppIcon app={wf.apps[0]} size={18} />
                    </span>
                    <span className="w-9 h-9 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] flex items-center justify-center text-[#000000] dark:text-[#ffffff]">
                      <RealAppIcon app={wf.apps[1]} size={18} />
                    </span>
                  </div>
                  <VelumStudioEmblem app={wf.studio} size={18} />
                </div>

                <div className="space-y-1.5">
                  <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000]/60 dark:text-[#ffffff]/60">
                    {wf.appLabels}
                  </div>
                  <h3 className="font-sans text-[18px] font-semibold leading-[1.28] tracking-[-0.015em] text-[#000000] dark:text-[#ffffff]">
                    {wf.title}
                  </h3>
                  <p className="text-[14px] font-normal leading-[1.45] text-[#000000]/80 dark:text-[#ffffff]/80">
                    {wf.description}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#000000] dark:text-[#ffffff]">
                <span>{wf.actionLabel}</span>
                <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>

        {/* Verified Security & Reliability Strip */}
        <div
          data-testid="suite-trust-credentials"
          className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {VERIFIED_TRUST_CREDENTIALS.map((cred) => (
            <div key={cred.id} className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-[8px] bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center shrink-0 text-[#000000] dark:text-[#ffffff]">
                <TrustCredentialIcon credential={cred.id} size={20} />
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[14.5px] font-semibold text-[#000000] dark:text-[#ffffff] leading-snug">
                  {cred.title}
                </div>
                <p className="text-[12.5px] font-normal text-[#000000]/75 dark:text-[#ffffff]/70 leading-snug mt-0.5">
                  {cred.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 4. CLOSING AURORA BANNER (ClickUp-grade Dark Gradient + Floating Real Workspace)
       * --------------------------------------------------------------------- */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 pt-4">
        <RevealSection>
          <div className="calque-aura-frame calque-aura-aurora p-8 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div
              aria-hidden="true"
              className="calque-aurora-orb pointer-events-none absolute -inset-16 bg-[radial-gradient(circle_at_22%_18%,rgba(167,139,250,0.40),transparent_46%),radial-gradient(circle_at_82%_80%,rgba(251,146,60,0.34),transparent_48%)]"
            />
            <div className="relative z-[1] lg:col-span-5 space-y-5 text-white">
              <h2 className="text-[clamp(1.9rem,3vw,2.6rem)] font-bold leading-[1.08] tracking-[-0.03em]">
                Start in one studio. Grow across the whole suite.
              </h2>
              <p className="text-[15.5px] leading-[1.55] text-white/85 max-w-[42ch]">
                Open a fresh Trace board, run a Huddle retro, or map cloud systems in Schema today — with instant local saving and cloud sync whenever you sign in.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onCreateSubAppScene('sketch')}
                  className="h-11 px-5 rounded-[10px] bg-white hover:bg-[#f1f5f9] text-[#111827] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-[0_6px_20px_rgba(0,0,0,0.22)]"
                >
                  <span>Start for Free</span>
                  <IconArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
                  className="h-11 px-5 rounded-[10px] border border-white/25 bg-white/10 hover:bg-white/18 text-white text-[14px] font-medium inline-flex items-center cursor-pointer transition-colors backdrop-blur-sm"
                >
                  Open Workspace
                </button>
              </div>
            </div>

            <div className="relative z-[1] lg:col-span-7">
              <ProductWindowFrame
                src={REAL_STUDIO_SCREENSHOTS.workspace.src}
                alt={REAL_STUDIO_SCREENSHOTS.workspace.alt}
                title="Calque Workspace · Recents"
                studioIcon="architect"
                aura="none"
                badgeLabel="Synced"
              />
            </div>
          </div>
        </RevealSection>
      </section>
    </main>
  );
}
