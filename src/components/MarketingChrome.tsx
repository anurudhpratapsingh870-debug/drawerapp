import React, { useEffect, useRef, useState } from 'react';
import { SubAppId, UILanguageCode } from '../types/excalidraw';
import { UI_TRANSLATIONS } from '../data/seedWorkspace';
import {
  SuiteAppView,
  WorkspaceProductLens,
  productViewToSubApp,
} from '../utils/suiteRouting';
import {
  VelumBrandMark,
  IconShield,
  IconMenu,
  IconClose,
  IconChevronDown,
  IconPen,
  IconUsers,
  IconFlowGraph,
  IconArrowRight,
  IconLayers,
} from './icons/VelumIcons';
import { VelumButton, VelumThemeToggle } from './ui/VelumPrimitives';
import { VelumSelect } from './VelumSelect';

export type ActiveAppView = SuiteAppView;

interface NavbarProps {
  activeView: ActiveAppView;
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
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
  accentHex: string;
  ctaClass: string;
  ctaLabel: string;
  workspaceLabel: string;
  links: { id: string; label: string; anchor?: string; action?: 'workspace' | 'pricing' }[];
}

const PRODUCT_NAV_SPECS: Record<SubAppId, ProductNavSpec> = {
  sketch: {
    app: 'sketch',
    name: 'Velum Sketch',
    view: 'product-sketch',
    tagline: 'Hand-drawn whiteboard, wireframes & rough-ink flows',
    accentHex: '#6965db',
    ctaClass:
      'bg-[#6965db] hover:bg-[#5854c7] text-white shadow-[0_1px_2px_rgba(105,101,219,0.28)]',
    ctaLabel: 'Launch Sketch',
    workspaceLabel: 'Sketch Files',
    links: [
      { id: 'playground', label: 'Canvas', anchor: '#sketch-playground' },
      { id: 'features', label: 'Features', anchor: '#sketch-features' },
      { id: 'templates', label: 'Templates', anchor: '#sketch-templates' },
      { id: 'workspace', label: 'Sketch Files', action: 'workspace' },
    ],
  },
  workshop: {
    app: 'workshop',
    name: 'Velum Workshop',
    view: 'product-workshop',
    tagline: 'Sticky notes, dot voting, live timers & team rituals',
    accentHex: '#7c3aed',
    ctaClass:
      'bg-[#7c3aed] hover:bg-[#6d28d9] text-white shadow-[0_1px_2px_rgba(124,58,237,0.28)]',
    ctaLabel: 'Launch Workshop',
    workspaceLabel: 'Workshop Boards',
    links: [
      { id: 'playground', label: 'Live Board', anchor: '#workshop-playground' },
      { id: 'features', label: 'Facilitation', anchor: '#workshop-features' },
      { id: 'templates', label: 'Rituals', anchor: '#workshop-templates' },
      { id: 'workspace', label: 'Workshop Boards', action: 'workspace' },
    ],
  },
  architect: {
    app: 'architect',
    name: 'Velum Architect',
    view: 'product-architect',
    tagline: 'System architecture, Mermaid, SQL ERDs & cloud maps',
    accentHex: '#1d4ed8',
    ctaClass:
      'bg-[#111827] hover:bg-[#1f2937] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] text-white shadow-[0_1px_2px_rgba(15,23,42,0.28)]',
    ctaLabel: 'Launch Architect',
    workspaceLabel: 'Blueprints',
    links: [
      { id: 'playground', label: 'Diagram-as-Code', anchor: '#architect-playground' },
      { id: 'features', label: 'Capabilities', anchor: '#architect-features' },
      { id: 'templates', label: 'Blueprints', anchor: '#architect-templates' },
      { id: 'workspace', label: 'Architect Files', action: 'workspace' },
    ],
  },
};

function ProductGlyph({ app, className = 'w-4 h-4' }: { app: SubAppId; className?: string }) {
  if (app === 'sketch') return <IconPen className={className} />;
  if (app === 'workshop') return <IconUsers className={className} />;
  return <IconFlowGraph className={className} />;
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
  onOpenAIStudio,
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
        setProductsMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // DEDICATED PRODUCT LANDING NAVBAR (/sketch, /workshop, /architect)
  // ---------------------------------------------------------------------------
  if (productSpec) {
    return (
      <header
        data-testid={`product-navbar-${productSpec.app}`}
        className="sticky top-0 z-40 bg-[var(--velum-surface-elevated)] backdrop-blur-md border-b border-[var(--velum-border)] transition-colors"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-6 lg:gap-8 px-4 sm:px-6 h-16">
          {/* Zone 1: Product Brand Lockup + Suite Switcher */}
          <div className="relative shrink-0 min-w-0" ref={dropdownRef}>
            <button
              type="button"
              data-testid="product-suite-switcher-btn"
              aria-expanded={productsMenuOpen}
              aria-haspopup="menu"
              onClick={() => setProductsMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 sm:gap-2.5 h-9 px-1.5 sm:px-2 -ml-1.5 sm:-ml-2 rounded-[9px] hover:bg-[var(--velum-surface-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VelumBrandMark size={24} />
              <span className="font-display text-[15.5px] sm:text-[17.5px] font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
                {productSpec.name}
              </span>
              <IconChevronDown
                size={14}
                className={`text-[var(--velum-ink-muted)] transition-transform duration-150 ${
                  productsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {productsMenuOpen && (
              <div
                role="menu"
                data-testid="suite-switcher-menu"
                className="velum-menu-surface absolute left-0 top-12 w-[310px] rounded-[14px] p-2 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="switcher-velum-suite"
                  onClick={() => {
                    setProductsMenuOpen(false);
                    onNavigate('home');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] text-left hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
                      Velum Suite Home
                    </div>
                    <div className="text-[11.5px] text-[var(--velum-ink-secondary)]">
                      Overview of all three studios
                    </div>
                  </div>
                  <IconArrowRight size={14} className="text-[var(--velum-ink-muted)]" />
                </button>

                <div className="my-1.5 border-t border-[var(--velum-border)]" />

                {(['sketch', 'workshop', 'architect'] as SubAppId[]).map((appId) => {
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
                      className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--velum-surface-muted)]'
                          : 'hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span
                        className="mt-0.5 w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: spec.accentHex }}
                      >
                        <ProductGlyph app={appId} className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[var(--velum-ink)]">
                            {spec.name}
                          </span>
                          {isCurrent && (
                            <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                              Viewing
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[var(--velum-ink-secondary)] leading-snug mt-0.5">
                          {spec.tagline}
                        </div>
                      </div>
                    </button>
                  );
                })}

                <div className="my-1.5 border-t border-[var(--velum-border)]" />

                <button
                  type="button"
                  role="menuitem"
                  data-testid="switcher-unified-workspace"
                  onClick={() => {
                    setProductsMenuOpen(false);
                    onNavigate('workspace', { workspaceLens: 'all' });
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[12.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                >
                  <IconLayers size={14} />
                  <span>Unified Workspace (All Files)</span>
                </button>
              </div>
            )}
          </div>

          {/* Zone 2: Dedicated Product Navigation Links (4 single-line links) */}
          <nav
            aria-label={`${productSpec.name} Navigation`}
            className="hidden md:flex items-center gap-7 min-w-0"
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
                className="relative py-2 text-[13.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer group"
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[1px] h-[2px] scale-x-0 group-hover:scale-x-100 transition-transform duration-150 origin-left"
                  style={{ backgroundColor: productSpec.accentHex }}
                />
              </button>
            ))}
          </nav>

          {/* Zone 3: Theme Toggle + 1 Primary Product Launch CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <VelumThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              data-testid={`product-launch-cta-${productSpec.app}`}
              onClick={() => {
                setMobileMenuOpen(false);
                if (onLaunchSubApp) {
                  onLaunchSubApp(productSpec.app);
                } else {
                  onNavigate('editor');
                }
              }}
              className={`h-9 px-3 sm:px-4 rounded-[9px] text-[12.5px] sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${productSpec.ctaClass}`}
            >
              <span className="sm:hidden">Launch</span>
              <span className="hidden sm:inline">{productSpec.ctaLabel}</span>
              <IconArrowRight size={14} />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-9 h-9 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <IconClose size={17} /> : <IconMenu size={17} />}
            </button>
          </div>
        </div>

        {/* Mobile Product Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label={`${productSpec.name} Mobile Navigation`}
            className="md:hidden border-t border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 py-3 space-y-1 shadow-[var(--velum-shadow-md)]"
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
                className="w-full text-left px-3 py-2.5 rounded-[8px] text-sm font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 mt-2 border-t border-[var(--velum-border)] space-y-1">
              <div className="px-3 py-1 text-[11px] font-semibold text-[var(--velum-ink-muted)]">
                Switch Velum Product
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('home');
                }}
                className="w-full text-left px-3 py-2 rounded-[8px] text-sm font-medium text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                Velum Suite Home
              </button>
              {(['sketch', 'workshop', 'architect'] as SubAppId[]).map((appId) => (
                <button
                  key={appId}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate(PRODUCT_NAV_SPECS[appId].view);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-[8px] text-sm font-medium cursor-pointer ${
                    appId === productSpec.app
                      ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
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

  return (
    <header
      data-testid="suite-top-navbar"
      className="sticky top-0 z-40 bg-[var(--velum-surface-elevated)] backdrop-blur-md border-b border-[var(--velum-border)] transition-colors"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6 h-16">
        {/* Zone 1: Single-line Velum Brand Wordmark */}
        <button
          type="button"
          data-testid="navbar-brand-btn"
          onClick={() => {
            setMobileMenuOpen(false);
            setProductsMenuOpen(false);
            onNavigate('home');
          }}
          className="inline-flex items-center gap-2.5 group whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded-lg"
        >
          <VelumBrandMark
            size={28}
            className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />
          <span className="font-display text-[19px] font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
            Velum
          </span>
        </button>

        {/* Zone 2: Clean single-line suite links (Products menu + Workspace + Pricing + Releases) */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7 min-w-0">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              data-testid="navbar-products-dropdown"
              aria-expanded={productsMenuOpen}
              aria-haspopup="menu"
              onClick={() => setProductsMenuOpen((v) => !v)}
              className={`relative py-2 inline-flex items-center gap-1.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer group ${
                productsMenuOpen
                  ? 'text-[var(--velum-ink)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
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
                className="velum-menu-surface absolute left-0 top-12 w-[340px] rounded-[14px] p-2 z-50"
              >
                {(['sketch', 'workshop', 'architect'] as SubAppId[]).map((appId) => {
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
                      className="w-full flex items-start gap-3 px-3 py-2.5 rounded-[10px] text-left hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                    >
                      <span
                        className="mt-0.5 w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: spec.accentHex }}
                      >
                        <ProductGlyph app={appId} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                          {spec.name}
                        </div>
                        <div className="text-[12px] text-[var(--velum-ink-secondary)] leading-snug mt-0.5">
                          {spec.tagline}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {suiteLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              onClick={item.onClick}
              className={`relative py-2 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer group ${
                item.isActive
                  ? 'text-[var(--velum-ink)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {item.label}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 -bottom-[1px] h-[2px] bg-[var(--velum-accent)] transition-transform duration-150 origin-left ${
                  item.isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-50'
                }`}
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Theme Toggle + 1 Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <VelumThemeToggle theme={theme} onToggle={onToggleTheme} />

          {activeView === 'workspace' ? (
            <button
              type="button"
              data-testid="navbar-open-studio-btn"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('editor');
              }}
              className="h-9 px-3.5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Open Studio</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="navbar-open-workspace-btn"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('workspace', { workspaceLens: 'all' });
              }}
              className="h-9 px-4 rounded-[9px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>{user ? 'Open Workspace' : 'Enter Workspace'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden w-9 h-9 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <IconClose size={17} /> : <IconMenu size={17} />}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 py-3 space-y-1 shadow-[var(--velum-shadow-md)]"
        >
          <div className="px-3 py-1 text-[11px] font-semibold text-[var(--velum-ink-muted)]">
            Products
          </div>
          {(['sketch', 'workshop', 'architect'] as SubAppId[]).map((appId) => {
            const spec = PRODUCT_NAV_SPECS[appId];
            return (
              <button
                key={appId}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(spec.view);
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-[8px] text-sm font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                <span>{spec.name}</span>
                <IconArrowRight size={14} className="text-[var(--velum-ink-muted)]" />
              </button>
            );
          })}
          <div className="my-2 border-t border-[var(--velum-border)]" />
          {suiteLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                item.onClick();
              }}
              className={`w-full text-left px-3 py-2.5 rounded-[8px] text-sm font-medium transition-colors cursor-pointer ${
                item.isActive
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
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
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-[8px] text-sm font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <span>Keyboard &amp; Mouse Shortcuts</span>
              <span className="font-mono text-xs opacity-70">?</span>
            </button>
          )}
          {!user && onSignInGoogle && (
            <div className="pt-2 mt-2 border-t border-[var(--velum-border)]">
              <VelumButton
                variant="secondary"
                size="md"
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
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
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
    <footer className="velum-footer-surface text-[#b4bcc8] border-t border-[#232732] pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-12 border-b border-[#232732]">
          {/* Brand & Security Column */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center gap-2.5 text-white">
                <VelumBrandMark size={28} />
                <span className="font-display text-xl font-bold tracking-[-0.025em]">
                  Velum Suite
                </span>
              </div>
              <p className="text-sm text-[#8d96a6] mt-3 max-w-sm leading-relaxed">
                Three dedicated visual studios—Sketch, Workshop, and Architect—connected by one cloud-synced workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[10px] bg-[#13161D] border border-[#242934]">
                <IconShield size={18} className="text-[#5882FF]" />
                <div className="text-left">
                  <div className="text-[11px] font-semibold text-white leading-tight">
                    SOC 2 Type II
                  </div>
                  <div className="text-[10px] text-[#8E96A4] leading-tight">
                    Encrypted Cloud Sync
                  </div>
                </div>
              </div>

              <div className="min-w-[144px]">
                <VelumSelect
                  ariaLabel="Interface Language"
                  value={lang}
                  tone="dark"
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

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-white text-xs font-semibold tracking-[0.04em]">Products</h3>
            <ul className="space-y-2.5 text-xs text-[#8d96a6]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Velum Suite
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('product-sketch')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Velum Sketch
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('product-workshop')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Velum Workshop
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('product-architect')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Velum Architect
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-white text-xs font-semibold tracking-[0.04em]">Workspace</h3>
            <ul className="space-y-2.5 text-xs text-[#8d96a6]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  All Files
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'sketch' })}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Sketch Files
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'workshop' })}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Workshop Boards
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'architect' })}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Architect Blueprints
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-white text-xs font-semibold tracking-[0.04em]">Suite &amp; Contact</h3>
            <ul className="space-y-2.5 text-xs text-[#8d96a6] mb-3">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pricing')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Pricing
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Releases &amp; Roadmap
                </button>
              </li>
            </ul>
            <p className="text-xs font-mono-tabular text-[#d0d6e0]">studio@velum.design</p>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between text-xs text-[#707988] gap-4">
          <p>© {new Date().getFullYear()} Velum Studio. Crafted for spatial clarity.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="hover:text-[#b4bcc8] transition-colors cursor-pointer"
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="hover:text-[#b4bcc8] transition-colors cursor-pointer"
            >
              Releases
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
              className="hover:text-[#b4bcc8] transition-colors cursor-pointer"
            >
              Workspace
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
