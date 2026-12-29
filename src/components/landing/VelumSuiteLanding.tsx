import { useMemo, useState } from 'react';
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
import {
  ProductWindowFrame,
  REAL_STUDIO_SCREENSHOTS,
  RevealSection,
} from './MotionShowcase';
import { computePointerGlare } from '../../utils/uiMotionEngine';
import { playTactileSound } from '../../utils/tactileSound';
import { PublicSuiteHero } from './PublicLandingHero';
import { StudioSymbol } from '../icons/StudioSymbol';
import '../../styles/public-suite.css';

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

export function VelumSuiteLanding({
  scenes,
  onNavigate,
  onLaunchSubApp,
  onCreateSubAppScene,
}: VelumSuiteLandingProps) {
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
    <main className="public-suite">
      <PublicSuiteHero
        onOpenWorkspace={() => onNavigate('workspace', { workspaceLens: 'all' })}
        onExplore={(studio) => onNavigate(subAppToProductView(studio))}
        onLaunch={onLaunchSubApp}
      />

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
          <div className="text-[16px] leading-[1.45] text-[var(--velum-ink)]">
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
            <h2 className="figma-display-lg text-[var(--velum-ink)]">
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
                className="rounded-[16px] border border-[rgba(16,24,40,0.07)] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[rgba(16,24,40,0.16)] dark:hover:border-slate-600 shadow-[0_2px_10px_-4px_rgba(16,24,40,0.04)] hover:shadow-[0_12px_30px_-10px_rgba(16,24,40,0.10)] p-5 flex flex-col justify-between gap-5 transition-[border-color,box-shadow] duration-200"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <StudioSymbol studio={appId} size={26} />
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] tabular-nums">
                      {def.number} · {def.categoryLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-sans text-[17px] font-semibold tracking-[-0.02em] text-zinc-900 dark:text-slate-50">
                      {def.fullName}
                    </h3>
                    <p className="text-[13.5px] font-normal leading-[1.5] text-[var(--velum-ink-secondary)] mt-1">
                      {def.shortTagline} — {def.primaryWorkflow}.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--velum-border)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid={`suite-catalog-explore-${appId}`}
                    onClick={() => {
                      playTactileSound('nav');
                      onNavigate(subAppToProductView(appId));
                    }}
                    className="text-[13px] font-medium text-[var(--velum-ink)] hover:opacity-70 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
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
                    className="t-raise h-8 px-3.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-zinc-950 text-[12.5px] font-medium cursor-pointer whitespace-nowrap"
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
      <section id="suite-products" className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-20 lg:py-24 space-y-12">
        <header className="public-showcase-heading">
          <h2>From the first sketch to the system diagram.</h2>
          <p>Sketch ideas in Trace, run a workshop in Huddle and map systems in Schema. Each studio has its own canvas and tools, with files together in your workspace.</p>
        </header>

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
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <StudioSymbol studio={product.id} size={22} />
                    <span>{product.name}</span>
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
                          className={`mt-1 shrink-0 ${isInverse ? 'text-white' : 'text-zinc-950'}`}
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
                          ? 'figma-btn figma-cta-responsive bg-white/15 hover:bg-white/25 text-white'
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
            <p className="tabular-nums text-[12px] uppercase tracking-[0.60px] text-zinc-950 opacity-75">
              02 — Unified Workspace · Zero Fragmentation
            </p>
            <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.6rem)] leading-[1.1] tracking-[-0.025em] text-zinc-950">
              One shared library, filtered to whichever studio you open.
            </h2>
            <p className="text-[17px] font-normal leading-[1.45] tracking-[-0.14px] text-zinc-950">
              No juggling separate dashboards or duplicate team lists. Every Trace board, Huddle session, and Schema blueprint syncs through one workspace—and opens filtered to your active studio whenever you want focus.
            </p>

            <div className="space-y-3 pt-2 text-[15px] text-zinc-950">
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

          <div className="lg:col-span-7 lg:border-l lg:border-zinc-950/12 lg:pl-10 text-zinc-950 space-y-5">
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
                        ? 'bg-zinc-950 text-white'
                        : 'bg-white text-zinc-950 border border-zinc-950/12 hover:bg-stone-100'
                    }`}
                  >
                    {lens.label}{' '}
                    <span className="tabular-nums text-[11px] opacity-75 ml-1">{counts[lens.id]}</span>
                  </button>
                ))}
              </div>
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-75">
                Live Workspace Preview
              </span>
            </div>

            <div className="divide-y divide-[#000000]/10 border-y border-zinc-950/10">
              {previewScenes.length > 0 ? (
                previewScenes.map((scene) => {
                  const sub = resolveSceneSubApp(scene);
                  const subLabel = SUB_APP_DEFINITIONS[sub].name;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => onNavigate('workspace', { workspaceLens: sub })}
                      className="w-full px-3 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-zinc-950/5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-medium text-zinc-950 truncate">
                          {scene.title}
                        </div>
                        <div className="tabular-nums text-[11px] uppercase tracking-[0.05em] text-zinc-950/70 mt-0.5">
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
                <div className="px-4 py-8 text-center text-[14px] font-normal text-zinc-950">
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
            <h2 className="figma-display-lg text-[var(--velum-ink)]">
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
              className="oc-card-glare rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-ink)] p-6 text-left flex flex-col justify-between gap-6 transition-colors cursor-pointer group active:scale-[0.99]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span
                      className="w-9 h-9 rounded-[8px] border border-zinc-950/12 flex items-center justify-center text-zinc-950"
                      style={{ backgroundColor: wf.swatch }}
                    >
                      <RealAppIcon app={wf.apps[0]} size={18} />
                    </span>
                    <span className="w-9 h-9 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink)]">
                      <RealAppIcon app={wf.apps[1]} size={18} />
                    </span>
                  </div>
                  <VelumStudioEmblem app={wf.studio} size={18} />
                </div>

                <div className="space-y-1.5">
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-zinc-950/60 dark:text-white/60">
                    {wf.appLabels}
                  </div>
                  <h3 className="font-sans text-[18px] font-semibold leading-[1.28] tracking-[-0.015em] text-[var(--velum-ink)]">
                    {wf.title}
                  </h3>
                  <p className="text-[14px] font-normal leading-[1.45] text-zinc-950/80 dark:text-white/80">
                    {wf.description}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--velum-ink)]">
                <span>{wf.actionLabel}</span>
                <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>

        {/* Verified Security & Reliability Strip */}
        <div
          data-testid="suite-trust-credentials"
          className="rounded-[12px] border border-[var(--velum-border)] bg-zinc-100/80 dark:bg-zinc-900 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {VERIFIED_TRUST_CREDENTIALS.map((cred) => (
            <div key={cred.id} className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-[8px] bg-white dark:bg-zinc-900 border border-[var(--velum-border)] flex items-center justify-center shrink-0 text-[var(--velum-ink)]">
                <TrustCredentialIcon credential={cred.id} size={20} />
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[14.5px] font-semibold text-[var(--velum-ink)] leading-snug">
                  {cred.title}
                </div>
                <p className="text-[12.5px] font-normal text-zinc-950/75 dark:text-white/70 leading-snug mt-0.5">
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
                  className="h-11 px-5 rounded-[10px] bg-white hover:bg-slate-100 text-zinc-900 text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-[0_6px_20px_rgba(0,0,0,0.22)]"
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
                previewKey="workspace"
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
