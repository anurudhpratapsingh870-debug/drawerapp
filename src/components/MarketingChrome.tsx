import React, { useEffect, useRef, useState } from 'react';
import { SubAppId, UILanguageCode } from '../types/excalidraw';
import { UI_TRANSLATIONS } from '../data/seedWorkspace';
import {
  SuiteAppView,
  WorkspaceProductLens,
  productViewToSubApp,
} from '../utils/suiteRouting';
import { SUB_APP_ORDER } from '../utils/subAppEngine';
import {
  VelumBrandMark,
  VelumStudioEmblem,
  IconShield,
  IconMenu,
  IconClose,
  IconChevronDown,
  IconArrowRight,
  IconLayers,
} from './icons/VelumIcons';
import { TrustCredentialIcon } from './icons/TrustEcosystemIcons';
import { CalqueSoundToggle, VelumButton, VelumThemeToggle } from './ui/VelumPrimitives';
import { VelumSelect } from './VelumSelect';
import { playTactileSound } from '../utils/tactileSound';

export type ActiveAppView = SuiteAppView;

interface NavbarProps {
  activeView: ActiveAppView;
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; subApp?: SubAppId; hash?: string }
  ) => void;
  onLaunchSubApp?: (app: SubAppId) => void;
  activeSubApp?: SubAppId | null;
  onOpenAIStudio: () => void;
  lang: UILanguageCode;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenShortcuts?: () => void;
  user?: { displayName: string; email: string; photoURL?: string } | null;
  onSignInGoogle?: () => Promise<void>;
}

interface ProductNavSpec {
  app: SubAppId;
  name: string;
  view: ActiveAppView;
  tagline: string;
  blockBg: string;
  ctaLabel: string;
  workspaceLabel: string;
  links: { id: string; label: string; anchor?: string; action?: 'workspace' | 'pricing' }[];
}

const PRODUCT_NAV_SPECS: Record<SubAppId, ProductNavSpec> = {
  sketch: {
    app: 'sketch',
    name: 'Calque Trace',
    view: 'product-sketch',
    tagline: 'Hand-drawn whiteboard, wireframes & rough-ink flows',
    blockBg: '#dceeb1',
    ctaLabel: 'Launch Trace',
    workspaceLabel: 'Trace Files',
    links: [
      { id: 'playground', label: 'Canvas', anchor: '#sketch-playground' },
      { id: 'features', label: 'Features', anchor: '#sketch-features' },
      { id: 'templates', label: 'Templates', anchor: '#sketch-templates' },
      { id: 'workspace', label: 'Trace Files', action: 'workspace' },
    ],
  },
  workshop: {
    app: 'workshop',
    name: 'Calque Huddle',
    view: 'product-workshop',
    tagline: 'Sticky notes, dot voting, live timers & team rituals',
    blockBg: '#f4ecd6',
    ctaLabel: 'Launch Huddle',
    workspaceLabel: 'Huddle Boards',
    links: [
      { id: 'playground', label: 'Live Board', anchor: '#workshop-playground' },
      { id: 'features', label: 'Facilitation', anchor: '#workshop-features' },
      { id: 'templates', label: 'Rituals', anchor: '#workshop-templates' },
      { id: 'workspace', label: 'Huddle Boards', action: 'workspace' },
    ],
  },
  architect: {
    app: 'architect',
    name: 'Calque Schema',
    view: 'product-architect',
    tagline: 'System architecture, Mermaid, SQL ERDs & cloud maps',
    blockBg: '#f3c9b6',
    ctaLabel: 'Launch Schema',
    workspaceLabel: 'Schema Files',
    links: [
      { id: 'playground', label: 'Diagram-as-Code', anchor: '#architect-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#architect-features' },
      { id: 'templates', label: 'Blueprints', anchor: '#architect-templates' },
      { id: 'workspace', label: 'Schema Files', action: 'workspace' },
    ],
  },
  plan: {
    app: 'plan',
    name: 'Calque Plan',
    view: 'product-plan',
    tagline: 'Gantt roadmaps, WIP Kanban & PI dependency grids',
    blockBg: '#c8e6cd',
    ctaLabel: 'Launch Plan',
    workspaceLabel: 'Plan Roadmaps',
    links: [
      { id: 'playground', label: 'Modes', anchor: '#plan-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#plan-features' },
      { id: 'templates', label: 'Templates', anchor: '#plan-templates' },
      { id: 'workspace', label: 'Plan Roadmaps', action: 'workspace' },
    ],
  },
  frame: {
    app: 'frame',
    name: 'Calque Frame',
    view: 'product-frame',
    tagline: 'UI artboards, clickable prototypes & Dev Inspect',
    blockBg: '#e4dcf7',
    ctaLabel: 'Launch Frame',
    workspaceLabel: 'Frame Designs',
    links: [
      { id: 'playground', label: 'Modes', anchor: '#frame-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#frame-features' },
      { id: 'templates', label: 'Templates', anchor: '#frame-templates' },
      { id: 'workspace', label: 'Frame Designs', action: 'workspace' },
    ],
  },
  flow: {
    app: 'flow',
    name: 'Calque Flow',
    view: 'product-flow',
    tagline: 'BPMN 2.0 swimlanes, linting & cycle simulation',
    blockBg: '#d8e6f8',
    ctaLabel: 'Launch Flow',
    workspaceLabel: 'Flow Processes',
    links: [
      { id: 'playground', label: 'Modes', anchor: '#flow-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#flow-features' },
      { id: 'templates', label: 'Templates', anchor: '#flow-templates' },
      { id: 'workspace', label: 'Flow Processes', action: 'workspace' },
    ],
  },
  atlas: {
    app: 'atlas',
    name: 'Calque Atlas',
    view: 'product-atlas',
    tagline: 'Mind maps, org trees, outlines & decision scoring',
    blockBg: '#f4ecd6',
    ctaLabel: 'Launch Atlas',
    workspaceLabel: 'Atlas Maps',
    links: [
      { id: 'playground', label: 'Modes', anchor: '#atlas-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#atlas-features' },
      { id: 'templates', label: 'Templates', anchor: '#atlas-templates' },
      { id: 'workspace', label: 'Atlas Maps', action: 'workspace' },
    ],
  },
  deck: {
    app: 'deck',
    name: 'Calque Deck',
    view: 'product-deck',
    tagline: 'Live board portal slides, presenter mode & walkthroughs',
    blockBg: '#f3c9b6',
    ctaLabel: 'Launch Deck',
    workspaceLabel: 'Deck Slides',
    links: [
      { id: 'playground', label: 'Modes', anchor: '#deck-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#deck-features' },
      { id: 'templates', label: 'Templates', anchor: '#deck-templates' },
      { id: 'workspace', label: 'Deck Slides', action: 'workspace' },
    ],
  },
};

const PRODUCT_NAV_GROUPS: { label: string; apps: SubAppId[] }[] = [
  { label: 'Create & Design', apps: ['sketch', 'frame', 'atlas'] },
  { label: 'Align & Plan', apps: ['workshop', 'plan', 'deck'] },
  { label: 'Engineer & Operate', apps: ['architect', 'flow'] },
];

function ProductGlyph({ app, className = 'w-[18px] h-[18px]' }: { app: SubAppId; className?: string }) {
  return <VelumStudioEmblem app={app} size={18} className={className} />;
}

function scrollToSection(anchor: string) {
  const id = anchor.replace(/^#/, '');
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export function MarketingNavbar({
  activeView,
  onNavigate,
  onLaunchSubApp,
  activeSubApp,
  lang,
  theme,
  onToggleTheme,
  onOpenShortcuts,
  user,
  onSignInGoogle,
}: NavbarProps) {
  const t = UI_TRANSLATIONS[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [productsMenuOpen, setProductsMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const productsBtnRef = useRef<HTMLButtonElement>(null);

  const productSubApp = productViewToSubApp(activeView);
  const productSpec = productSubApp ? PRODUCT_NAV_SPECS[productSubApp] : null;

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProductsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (productsMenuOpen) {
          setProductsMenuOpen(false);
          productsBtnRef.current?.focus();
        }
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [productsMenuOpen]);

  // ---------------------------------------------------------------------------
  // DEDICATED PRODUCT LANDING NAVBAR (/sketch, /workshop, /architect)
  // ---------------------------------------------------------------------------
  if (productSpec) {
    return (
      <header
        data-testid={`product-navbar-${productSpec.app}`}
        className="sticky top-0 z-40 bg-[#ffffff] dark:bg-[#0a0a0b] border-b border-[#e6e6e6] dark:border-[#2a2a2e] transition-colors"
      >
        <div className="max-w-[1440px] mx-auto flex min-[960px]:grid min-[960px]:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center justify-between gap-2 sm:gap-6 px-3 sm:px-8 lg:px-12 h-16">
          {/* Zone 1: Product Brand Lockup + Suite Switcher */}
          <div className="relative shrink-0 justify-self-start" ref={dropdownRef}>
            <button
              ref={productsBtnRef}
              type="button"
              data-testid="product-suite-switcher-btn"
              aria-expanded={productsMenuOpen}
              aria-haspopup="menu"
              onClick={() => {
                playTactileSound(productsMenuOpen ? 'click' : 'pop');
                setProductsMenuOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2.5 h-9 px-1.5 sm:px-2.5 sm:-ml-2.5 rounded-[8px] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] transition-colors whitespace-nowrap cursor-pointer active:scale-[0.985]"
            >
              <VelumBrandMark size={22} />
              <span className="font-sans text-[14px] sm:text-[18px] font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#ffffff] whitespace-nowrap">
                {productSpec.name}
              </span>
              <IconChevronDown
                size={14}
                className={`text-[#000000] dark:text-[#ffffff] opacity-70 transition-transform duration-150 shrink-0 ${
                  productsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {productsMenuOpen && (
              <div
                role="menu"
                data-testid="suite-switcher-menu"
                data-side="bottom"
                className="oc-floating-paper oc-popover-panel absolute left-0 top-12 w-[560px] max-w-[calc(100vw-2rem)] rounded-[16px] p-3 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="switcher-velum-suite"
                  onClick={() => {
                    setProductsMenuOpen(false);
                    onNavigate('home');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-left hover:bg-[#f7f7f5] dark:hover:bg-[#1e1e22] transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-[14px] font-medium text-[#000000] dark:text-[#ffffff]">
                      Calque Suite Home
                    </div>
                    <div className="text-[12px] font-normal text-[#000000]/75 dark:text-[#ffffff]/70">
                      Overview of all 8 flagship visual studios
                    </div>
                  </div>
                  <IconArrowRight size={14} className="text-[#000000] dark:text-[#ffffff] opacity-65" />
                </button>

                <div className="my-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {SUB_APP_ORDER.map((appId) => {
                    const spec = PRODUCT_NAV_SPECS[appId];
                    const isCurrent = appId === productSpec.app;
                    return (
                      <button
                        key={appId}
                        type="button"
                        role="menuitem"
                        data-testid={`switcher-product-${appId}`}
                        onClick={() => {
                          setProductsMenuOpen(false);
                          onNavigate(spec.view);
                        }}
                        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#f7f7f5] dark:bg-[#1e1e22]'
                            : 'hover:bg-[#f7f7f5] dark:hover:bg-[#1e1e22]'
                        }`}
                      >
                        <span
                          className="mt-0.5 w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 text-[#000000]"
                          style={{ backgroundColor: spec.blockBg }}
                        >
                          <ProductGlyph app={appId} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-medium text-[#000000] dark:text-[#ffffff] truncate">
                              {spec.name}
                            </span>
                            {isCurrent && (
                              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000] dark:text-[#ffffff] opacity-70 shrink-0">
                                Viewing
                              </span>
                            )}
                          </div>
                          <div className="text-[11.5px] font-normal text-[#000000]/75 dark:text-[#ffffff]/70 leading-snug mt-0.5 line-clamp-1">
                            {spec.tagline}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="my-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]" />

                <button
                  type="button"
                  role="menuitem"
                  data-testid="switcher-unified-workspace"
                  onClick={() => {
                    setProductsMenuOpen(false);
                    onNavigate('workspace', { workspaceLens: 'all' });
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-[13px] font-medium text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1e1e22] transition-colors cursor-pointer"
                >
                  <IconLayers size={14} />
                  <span>Unified Workspace (All 8 Studios)</span>
                </button>
              </div>
            )}
          </div>

          {/* Zone 2: Dedicated Product Navigation Links (centered) */}
          <nav
            aria-label={`${productSpec.name} Navigation`}
            className="hidden min-[960px]:flex items-center justify-self-center gap-5 lg:gap-7 min-w-0"
          >
            {productSpec.links.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`product-nav-${productSpec.app}-${item.id}`}
                onClick={() => {
                  if (item.action === 'workspace') {
                    onNavigate('workspace', { workspaceLens: productSpec.app });
                  } else if (item.anchor) {
                    scrollToSection(item.anchor);
                  }
                }}
                className="relative py-2 px-1 text-[16px] font-normal tracking-[-0.01em] text-[#000000] dark:text-[#ffffff] transition-opacity hover:opacity-70 whitespace-nowrap shrink-0 cursor-pointer group"
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1 -bottom-[1px] h-[1.5px] bg-[#000000] dark:bg-[#ffffff] scale-x-0 group-hover:scale-x-100 transition-transform duration-150 origin-left"
                />
              </button>
            ))}
          </nav>

          {/* Zone 3: Sound Toggle + Theme Toggle + Monochrome Pill Launch CTA */}
          <div className="flex items-center justify-self-end gap-1.5 sm:gap-2 shrink-0">
            <CalqueSoundToggle className="hidden sm:inline-flex" />
            <VelumThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              data-testid={`product-launch-cta-${productSpec.app}`}
              onClick={() => {
                playTactileSound('click');
                setMobileMenuOpen(false);
                if (onLaunchSubApp) {
                  onLaunchSubApp(productSpec.app);
                } else {
                  onNavigate('editor');
                }
              }}
              className="oc-btn-push min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-4 rounded-[8px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[13px] sm:text-[13.5px] font-medium inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Launch</span>
              <span className="hidden sm:inline">{productSpec.ctaLabel}</span>
              <IconArrowRight size={14} className="hidden sm:inline" />
            </button>

            <button
              type="button"
              onClick={() => {
                playTactileSound('nav');
                setMobileMenuOpen((v) => !v);
              }}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="t-raise min-[960px]:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-[8px] bg-[#f7f7f5] hover:bg-[#ebebea] dark:bg-[#1b1b1f] dark:hover:bg-[#26262b] text-[#000000] dark:text-[#ffffff] flex items-center justify-center shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <IconClose size={18} /> : <IconMenu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Product Navigation Overlay Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label={`${productSpec.name} Mobile Navigation`}
            data-side="bottom"
            className="oc-popover-panel min-[960px]:hidden border-t border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] px-5 py-5 space-y-2 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
          >
            {productSpec.links.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (item.action === 'workspace') {
                    onNavigate('workspace', { workspaceLens: productSpec.app });
                  } else if (item.anchor) {
                    scrollToSection(item.anchor);
                  }
                }}
                className="w-full text-left px-3 py-3 rounded-[8px] text-[16px] font-normal text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 mt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-1.5">
              <div className="px-3 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000] dark:text-[#ffffff] opacity-65">
                Switch Calque Studio
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('home');
                }}
                className="w-full text-left px-3 py-2.5 rounded-[8px] text-[15px] font-normal text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] cursor-pointer"
              >
                Calque Suite Home
              </button>
              {SUB_APP_ORDER.map((appId) => (
                <button
                  key={appId}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate(PRODUCT_NAV_SPECS[appId].view);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-[8px] text-[15px] cursor-pointer ${
                    appId === productSpec.app
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-medium'
                      : 'text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f]'
                  }`}
                >
                  {PRODUCT_NAV_SPECS[appId].name}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>
    );
  }

  // ---------------------------------------------------------------------------
  // VELUM SUITE TOP NAVBAR (/, /workspace, /pricing, /roadmap)
  // ---------------------------------------------------------------------------
  const suiteLinks: {
    id: string;
    testId: string;
    label: string;
    isActive: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'workspace',
      testId: 'navbar-workspace',
      label: 'Workspace',
      isActive: activeView === 'workspace',
      onClick: () => onNavigate('workspace', { workspaceLens: 'all' }),
    },
    {
      id: 'pricing',
      testId: 'navbar-pricing',
      label: t.navPricing,
      isActive: activeView === 'pricing',
      onClick: () => onNavigate('pricing'),
    },
    {
      id: 'roadmap',
      testId: 'navbar-releases',
      label: t.navRoadmap,
      isActive: activeView === 'roadmap',
      onClick: () => onNavigate('roadmap'),
    },
  ];

  const isWorkspaceNav = activeView === 'workspace';
  return (
    <header
      data-testid="suite-top-navbar"
      className="sticky top-0 z-40 bg-[var(--velum-surface)] border-b border-[var(--velum-border)] transition-colors"
    >
      <div
        className={`max-w-[1440px] mx-auto flex min-[960px]:grid min-[960px]:grid-cols-[1fr_auto_1fr] items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-8 ${
          isWorkspaceNav ? 'lg:px-5 h-[48px]' : 'lg:px-10 h-16'
        }`}
      >
        {/* Zone 1: Single-line Calque Brand Wordmark */}
        <button
          type="button"
          data-testid="navbar-brand-btn"
          onClick={() => {
            setMobileMenuOpen(false);
            setProductsMenuOpen(false);
            onNavigate('home');
          }}
          className="inline-flex items-center gap-2 sm:gap-2.5 justify-self-start group whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000000]/25 rounded-[8px] py-1 pr-1 sm:pr-2"
        >
          <VelumBrandMark
            size={24}
            className="transition-transform duration-150 group-hover:scale-[1.04]"
          />
          <span className="font-sans text-[17.5px] sm:text-[19px] font-semibold tracking-[-0.025em] text-[#000000] dark:text-[#ffffff]">
            Calque
          </span>
        </button>

        {/* Zone 2: Clean centered suite links (Products menu + Workspace + Pricing + Releases) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden min-[960px]:flex items-center justify-self-center gap-7 min-w-0"
        >
          <div className="relative" ref={dropdownRef}>
            <button
              ref={productsBtnRef}
              type="button"
              data-testid="navbar-products-dropdown"
              aria-expanded={productsMenuOpen}
              aria-haspopup="menu"
              onClick={() => {
                playTactileSound(productsMenuOpen ? 'click' : 'pop');
                setProductsMenuOpen((v) => !v);
              }}
              className={`relative py-2 inline-flex items-center gap-1.5 tracking-[-0.01em] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isWorkspaceNav ? 'text-[13px] font-medium' : 'text-[14.5px] font-medium'
              }`}
            >
              <span>Products</span>
              <IconChevronDown
                size={13}
                className={`transition-transform duration-150 ${
                  productsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {productsMenuOpen && (
              <div
                role="menu"
                data-testid="suite-products-menu"
                data-side="bottom"
                className="oc-floating-paper oc-popover-panel absolute left-0 top-12 w-[620px] max-w-[calc(100vw-2rem)] rounded-[16px] p-4 z-50 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {PRODUCT_NAV_GROUPS.map((group) => (
                    <div
                      key={group.label}
                      className={group.apps.length === 2 ? 'sm:col-span-2 pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]' : ''}
                    >
                      <div className="px-2.5 pb-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000]/55 dark:text-[#ffffff]/55">
                        {group.label}
                      </div>
                      <div className={group.apps.length === 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5' : 'space-y-1'}>
                        {group.apps.map((appId) => {
                          const spec = PRODUCT_NAV_SPECS[appId];
                          return (
                            <button
                              key={appId}
                              type="button"
                              role="menuitem"
                              data-testid={`menu-product-${appId}`}
                              onClick={() => {
                                setProductsMenuOpen(false);
                                onNavigate(spec.view);
                              }}
                              className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] text-left hover:bg-[#f7f7f5] dark:hover:bg-[#1e1e22] transition-colors cursor-pointer"
                            >
                              <span
                                className="mt-0.5 w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 text-[#000000]"
                                style={{ backgroundColor: spec.blockBg }}
                              >
                                <ProductGlyph app={appId} className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[13.5px] font-medium text-[#000000] dark:text-[#ffffff]">
                                  {spec.name}
                                </div>
                                <div className="text-[11.5px] font-normal text-[#000000]/75 dark:text-[#ffffff]/70 leading-snug mt-0.5">
                                  {spec.tagline}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {suiteLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              onClick={item.onClick}
              className={`relative py-2 tracking-[-0.01em] transition-colors whitespace-nowrap shrink-0 cursor-pointer group ${
                isWorkspaceNav ? 'text-[13px]' : 'text-[14.5px]'
              } ${
                item.isActive
                  ? 'font-semibold text-[var(--velum-ink)]'
                  : 'font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {item.label}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[var(--velum-accent-brand)] transition-transform duration-150 origin-left ${
                  item.isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                }`}
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Sound Toggle + Theme Toggle + Right-Anchored Pill CTAs */}
        <div className="flex items-center justify-self-end gap-1.5 sm:gap-2 shrink-0">
          <CalqueSoundToggle compact={isWorkspaceNav} className={isWorkspaceNav ? '!w-8 !h-8 !rounded-[8px]' : ''} />
          <VelumThemeToggle
            theme={theme}
            onToggle={onToggleTheme}
            className={isWorkspaceNav ? '!w-8 !h-8 !rounded-[8px]' : ''}
          />

          {activeView === 'workspace' ? (
            <button
              type="button"
              data-testid="navbar-open-studio-btn"
              onClick={() => {
                playTactileSound('click');
                setMobileMenuOpen(false);
                if (onLaunchSubApp && activeSubApp) {
                  onLaunchSubApp(activeSubApp);
                } else {
                  onNavigate('editor', { subApp: activeSubApp || 'sketch' });
                }
              }}
              className="calque-btn-primary oc-btn-push !px-2.5 sm:!px-3.5"
            >
              <span className="sm:hidden">Studio</span>
              <span className="hidden sm:inline">Open Studio</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="navbar-open-workspace-btn"
              onClick={() => {
                playTactileSound('click');
                setMobileMenuOpen(false);
                onNavigate('workspace', { workspaceLens: 'all' });
              }}
              className="oc-btn-push min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-4 rounded-[8px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[12.5px] sm:text-[13.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Workspace</span>
              <span className="hidden sm:inline">{user ? 'Open Workspace' : 'Enter Workspace'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playTactileSound('nav');
              setMobileMenuOpen((v) => !v);
            }}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="t-raise min-[960px]:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-[8px] bg-[#f7f7f5] hover:bg-[#ebebea] dark:bg-[#1b1b1f] dark:hover:bg-[#26262b] text-[#000000] dark:text-[#ffffff] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {mobileMenuOpen ? <IconClose size={18} /> : <IconMenu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Navigation Drawer (< 960px) */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          data-side="bottom"
          className="oc-popover-panel min-[960px]:hidden border-t border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] px-5 py-5 space-y-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
        >
          <div className="px-3 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000] dark:text-[#ffffff] opacity-65">
            8 Flagship Studios
          </div>
          <div className="grid grid-cols-2 gap-1">
            {SUB_APP_ORDER.map((appId) => {
              const spec = PRODUCT_NAV_SPECS[appId];
              return (
                <button
                  key={appId}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate(spec.view);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[8px] text-[14.5px] font-normal text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] cursor-pointer"
                >
                  <span className="truncate">{spec.name}</span>
                  <IconArrowRight size={13} className="opacity-65 shrink-0" />
                </button>
              );
            })}
          </div>
          <div className="my-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]" />
          {suiteLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                item.onClick();
              }}
              className={`w-full text-left px-3 py-3 rounded-[8px] text-[16px] transition-colors cursor-pointer ${
                item.isActive
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-medium'
                  : 'text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f]'
              }`}
            >
              {item.label}
            </button>
          ))}
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenShortcuts();
              }}
              className="w-full flex items-center justify-between px-3 py-3 rounded-[8px] text-[15px] text-[#000000] dark:text-[#ffffff] hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] cursor-pointer"
            >
              <span>Keyboard &amp; Mouse Shortcuts</span>
              <span className="font-mono text-xs opacity-70">?</span>
            </button>
          )}
          {!user && onSignInGoogle && (
            <div className="pt-3 mt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <VelumButton
                variant="secondary"
                size="lg"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void onSignInGoogle();
                }}
                className="w-full"
              >
                Sign in with Google
              </VelumButton>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}

interface FooterProps {
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; subApp?: SubAppId; hash?: string }
  ) => void;
  lang: UILanguageCode;
  onChangeLang: (lang: UILanguageCode) => void;
}

export function MarketingFooter({ onNavigate, lang, onChangeLang }: FooterProps) {
  const languages: { code: UILanguageCode; label: string }[] = [
    { code: 'EN', label: 'English (EN)' },
    { code: 'ES', label: 'Español (ES)' },
    { code: 'FR', label: 'Français (FR)' },
    { code: 'DE', label: 'Deutsch (DE)' },
    { code: 'HI', label: 'हिन्दी (HI)' },
    { code: 'JA', label: '日本語 (JA)' },
  ];

  return (
    <footer className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff] border-t border-[#e6e6e6] dark:border-[#2a2a2e] py-16 sm:py-20 px-5 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto">
        <div className="grid grid-cols-1 min-[560px]:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-12 pb-14 border-b border-[#f1f1f1] dark:border-[#2a2a2e]">
          {/* Brand & Security Column */}
          <div className="min-[560px]:col-span-2 lg:col-span-5 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center gap-2.5 text-[#000000] dark:text-[#ffffff]">
                <VelumBrandMark size={30} />
                <span className="font-sans text-[24px] font-semibold tracking-[-0.03em]">
                  Calque Suite
                </span>
              </div>
              <p className="text-[16px] font-normal leading-[1.45] tracking-[-0.14px] text-[#000000] dark:text-[#ffffff] opacity-85 mt-4 max-w-sm">
                Eight dedicated visual studios—Trace, Huddle, Schema, Plan, Frame, Flow, Atlas, and Deck—connected by one cloud-synced workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('pricing', { hash: '#security' })}
                className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-[#f7f7f5] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] transition-colors cursor-pointer"
              >
                <TrustCredentialIcon credential="soc2" size={20} className="text-[#000000] dark:text-[#ffffff]" />
                <div className="text-left">
                  <div className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[#000000] dark:text-[#ffffff] leading-tight">
                    Enterprise Security
                  </div>
                  <div className="text-[12px] font-normal text-[#000000]/75 dark:text-[#ffffff]/70 leading-tight mt-0.5">
                    AES-256 · TLS 1.3
                  </div>
                </div>
              </button>

              <div className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-[#f7f7f5] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e]">
                <TrustCredentialIcon credential="local-first" size={20} className="text-[#000000] dark:text-[#ffffff]" />
                <div className="text-left">
                  <div className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-[#000000] dark:text-[#ffffff] leading-tight">
                    Offline Vault
                  </div>
                  <div className="text-[12px] font-normal text-[#000000]/75 dark:text-[#ffffff]/70 leading-tight mt-0.5">
                    IndexedDB + Cloud
                  </div>
                </div>
              </div>

              <div className="min-w-[152px]">
                <VelumSelect
                  ariaLabel="Interface Language"
                  value={lang}
                  tone="auto"
                  preferUp
                  onChange={(val) => onChangeLang(val as UILanguageCode)}
                  options={languages.map((l) => ({
                    value: l.code,
                    label: l.label,
                  }))}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.60px] text-[#000000] dark:text-[#ffffff]">
              Studios
            </h3>
            <ul className="space-y-2.5 text-[14.5px] font-normal tracking-[-0.14px]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:opacity-65 transition-opacity cursor-pointer"
                >
                  Calque Suite
                </button>
              </li>
              {SUB_APP_ORDER.map((appId) => (
                <li key={appId}>
                  <button
                    type="button"
                    onClick={() => onNavigate(PRODUCT_NAV_SPECS[appId].view)}
                    className="hover:opacity-65 transition-opacity cursor-pointer"
                  >
                    {PRODUCT_NAV_SPECS[appId].name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.60px] text-[#000000] dark:text-[#ffffff]">
              Workspace
            </h3>
            <ul className="space-y-2.5 text-[14.5px] font-normal tracking-[-0.14px]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
                  className="hover:opacity-65 transition-opacity cursor-pointer"
                >
                  All Files
                </button>
              </li>
              {SUB_APP_ORDER.map((appId) => (
                <li key={appId}>
                  <button
                    type="button"
                    onClick={() => onNavigate('workspace', { workspaceLens: appId })}
                    className="hover:opacity-65 transition-opacity cursor-pointer"
                  >
                    {PRODUCT_NAV_SPECS[appId].workspaceLabel}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.60px] text-[#000000] dark:text-[#ffffff]">
              Suite &amp; Contact
            </h3>
            <ul className="space-y-3 text-[15px] font-normal tracking-[-0.14px] mb-4">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pricing')}
                  className="hover:opacity-65 transition-opacity cursor-pointer"
                >
                  Pricing
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="hover:opacity-65 transition-opacity cursor-pointer"
                >
                  Releases &amp; Roadmap
                </button>
              </li>
            </ul>
            <p className="font-mono text-[12px] tracking-[0.04em] text-[#000000] dark:text-[#ffffff]">
              studio@calque.design
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000]/70 dark:text-[#ffffff]/70 gap-4">
          <p>© {new Date().getFullYear()} Calque Studio · Crafted for spatial clarity</p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              data-testid="footer-security-link"
              onClick={() => onNavigate('pricing', { hash: '#security' })}
              className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors cursor-pointer"
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors cursor-pointer"
            >
              Releases
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
              className="hover:text-[#000000] dark:hover:text-[#ffffff] transition-colors cursor-pointer"
            >
              Workspace
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
