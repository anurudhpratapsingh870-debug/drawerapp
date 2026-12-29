import { useState } from 'react';
import { ArrowRight, ChevronDown, Menu, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import type { SubAppId, UILanguageCode } from '../types/excalidraw';
import { UI_TRANSLATIONS } from '../data/seedWorkspace';
import { type SuiteAppView, type WorkspaceProductLens, productViewToSubApp } from '../utils/suiteRouting';
import { SUB_APP_DEFINITIONS, SUB_APP_ORDER } from '../utils/subAppEngine';
import { VelumBrandMark } from './icons/VelumIcons';
import { StudioSymbol } from './icons/StudioSymbol';
import { TrustCredentialIcon } from './icons/TrustEcosystemIcons';
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from './ui';
import { VelumSelect } from './VelumSelect';
import { playTactileSound, useTactileSound } from '../utils/tactileSound';
import { SCHEMA_AGENT_ENTRIES, SCHEMA_PRODUCT_ENTRIES, SCHEMA_SOLUTION_ENTRIES } from '../data/schemaCatalog';

export type ActiveAppView = SuiteAppView;

interface NavbarProps {
  activeView: ActiveAppView;
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; subApp?: SubAppId; resourceId?: string; hash?: string }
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
    blockBg: 'var(--block-lime)',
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
    blockBg: 'var(--block-cream)',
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
    blockBg: 'var(--block-coral)',
    ctaLabel: 'Launch Schema',
    workspaceLabel: 'Schema Files',
    links: [
      { id: 'product', label: 'Product', anchor: '#schema-showcase' },
      { id: 'models', label: 'Models & Maps', anchor: '#schema-models' },
      { id: 'proposals', label: 'Proposals', anchor: '#schema-proposals' },
      { id: 'agents', label: 'Agents', anchor: '#schema-reviews' },
      { id: 'security', label: 'Enterprise', anchor: '#schema-enterprise' },
      { id: 'templates', label: 'Blueprints', anchor: '#architect-templates' },
      { id: 'workspace', label: 'Schema Files', action: 'workspace' },
    ],
  },
  plan: {
    app: 'plan',
    name: 'Calque Plan',
    view: 'product-plan',
    tagline: 'Gantt roadmaps, WIP Kanban & PI dependency grids',
    blockBg: 'var(--block-mint)',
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
    blockBg: 'var(--block-lilac)',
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
    blockBg: 'var(--block-mint)',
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
    blockBg: 'var(--block-cream)',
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
    blockBg: 'var(--block-coral)',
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

const SCHEMA_NAV_GROUPS = [
  { id: 'product', label: 'Product', entries: SCHEMA_PRODUCT_ENTRIES },
  { id: 'solutions', label: 'Solutions', entries: SCHEMA_SOLUTION_ENTRIES },
  { id: 'agents', label: 'Agents & MCP', entries: SCHEMA_AGENT_ENTRIES },
];

export function MarketingNavbar({
  activeView, onNavigate, onLaunchSubApp, activeSubApp, lang, theme,
  onToggleTheme, onOpenShortcuts, user, onSignInGoogle,
}: NavbarProps) {
  const labels = UI_TRANSLATIONS[lang];
  const [signInPending, setSignInPending] = useState(false);
  const { muted, toggleMuted } = useTactileSound();
  const product = activeView === 'schema-page' ? 'architect' : productViewToSubApp(activeView);
  const productSpec = product ? PRODUCT_NAV_SPECS[product] : null;
  const showSignIn = !user && Boolean(onSignInGoogle);

  function openWorkspace() {
    playTactileSound('click');
    onNavigate('workspace', { workspaceLens: 'all' });
  }

  function openStudio(app: SubAppId) {
    playTactileSound('click');
    if (onLaunchSubApp) onLaunchSubApp(app);
    else onNavigate('editor', { subApp: app });
  }

  async function signIn() {
    if (!onSignInGoogle || signInPending) return;
    setSignInPending(true);
    try {
      await onSignInGoogle();
    } finally {
      setSignInPending(false);
    }
  }

  function goToProductSection(item: ProductNavSpec['links'][number]) {
    if (!productSpec) return;
    if (item.action === 'workspace') {
      if (product === 'architect') onNavigate('app-schema', { workspaceLens: 'architect', subApp: 'architect' });
      else onNavigate('workspace', { workspaceLens: productSpec.app });
    } else if (item.anchor) {
      if (activeView === 'schema-page') onNavigate('product-architect', { hash: item.anchor });
      else document.getElementById(item.anchor.slice(1))?.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
  }

  function studioItems() {
    return SUB_APP_ORDER.map((studio) => (
      <DropdownMenuItem
        key={studio}
        data-testid={`${productSpec ? 'switcher-product' : 'menu-product'}-${studio}`}
        aria-current={studio === product ? 'page' : undefined}
        onSelect={() => onNavigate(PRODUCT_NAV_SPECS[studio].view)}
      >
        <StudioSymbol studio={studio} size={19} />
        {SUB_APP_DEFINITIONS[studio].name}
      </DropdownMenuItem>
    ));
  }

  function utilityItems() {
    return (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuItem data-testid="navbar-workspace" onSelect={openWorkspace}>Workspace</DropdownMenuItem>
        <DropdownMenuItem data-testid="navbar-releases" onSelect={() => onNavigate('roadmap')}>{labels.navRoadmap}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onToggleTheme}>
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={toggleMuted}>
          {muted ? <Volume2 size={15} /> : <VolumeX size={15} />}
          {muted ? 'Enable interface sounds' : 'Mute interface sounds'}
        </DropdownMenuItem>
        {onOpenShortcuts && <DropdownMenuItem onSelect={onOpenShortcuts}>Keyboard shortcuts</DropdownMenuItem>}
      </>
    );
  }

  const workspace = activeView === 'workspace';
  const openLabel = productSpec ? productSpec.ctaLabel : workspace ? 'Open studio' : 'Open workspace';

  return (
    <header
      className="public-nav"
      data-testid={productSpec ? `product-navbar-${productSpec.app}` : 'suite-top-navbar'}
    >
      <div className="public-nav-inner">
        <Button variant="ghost" className="public-wordmark" data-testid="navbar-brand-btn" onClick={() => onNavigate('home')}>
          <VelumBrandMark size={29} /> Calque
        </Button>

        <nav className="public-nav-links" aria-label="Primary navigation">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="public-nav-link" data-testid={productSpec ? 'product-suite-switcher-btn' : 'navbar-products-dropdown'}>
                Studios <ChevronDown size={15} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="public-studios-menu" data-testid={productSpec ? 'suite-switcher-menu' : 'suite-products-menu'}>
              {productSpec && <DropdownMenuItem data-testid="switcher-velum-suite" onSelect={() => onNavigate('home')}>Calque Suite Home</DropdownMenuItem>}
              {studioItems()}
              {utilityItems()}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" className="public-nav-link" data-testid="navbar-templates" onClick={() => onNavigate('app-templates')}>Templates</Button>
          <Button variant="ghost" className="public-nav-link" data-testid="navbar-pricing" aria-current={activeView === 'pricing' ? 'page' : undefined} onClick={() => onNavigate('pricing')}>{labels.navPricing}</Button>
          {productSpec && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="public-nav-link">
                  {SUB_APP_DEFINITIONS[productSpec.app].name} <ChevronDown size={15} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="public-studios-menu" align="start">
                {productSpec.links.map((item) => (
                  <DropdownMenuItem key={item.id} data-testid={`product-nav-${productSpec.app}-${item.id}`} onSelect={() => goToProductSection(item)}>{item.label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {product === 'architect' && SCHEMA_NAV_GROUPS.map((group) => (
            <DropdownMenu key={group.id} modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="public-nav-link public-schema-menu" data-testid={`schema-mega-${group.id}`}>
                  {group.label} <ChevronDown size={15} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="public-studios-menu" align="start">
                {group.entries.map((entry) => (
                  <DropdownMenuItem key={entry.slug} data-testid={`schema-mega-item-${entry.slug.replace(/\//g, '-')}`} onSelect={() => onNavigate('schema-page', {
                    workspaceLens: 'architect', subApp: 'architect', resourceId: entry.slug,
                  })}>{entry.label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ))}
        </nav>

        <div className="public-nav-actions">
          {showSignIn && <Button variant="ghost" className="public-nav-link public-nav-sign-in" loading={signInPending} onClick={() => void signIn()}>Sign in</Button>}
          <Button
            variant="secondary"
            className="public-open-workspace"
            data-testid={productSpec ? `product-launch-cta-${productSpec.app}` : workspace ? 'navbar-open-studio-btn' : 'navbar-open-workspace-btn'}
            onClick={productSpec ? () => openStudio(productSpec.app) : workspace ? () => openStudio(activeSubApp || 'sketch') : openWorkspace}
          >
            {openLabel} <ArrowRight size={16} aria-hidden="true" />
          </Button>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="public-mobile-menu" aria-label="Open navigation menu"><Menu size={20} /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="public-studios-menu">
              {showSignIn && (
                <DropdownMenuItem disabled={signInPending} aria-busy={signInPending} onSelect={(event) => {
                  event.preventDefault();
                  void signIn();
                }}>{signInPending ? 'Signing in…' : 'Sign in'}</DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => onNavigate('app-templates')}>Templates</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onNavigate('pricing')}>{labels.navPricing}</DropdownMenuItem>
              {productSpec && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{productSpec.name}</DropdownMenuLabel>
                  {productSpec.links.map((item) => <DropdownMenuItem key={item.id} onSelect={() => goToProductSection(item)}>{item.label}</DropdownMenuItem>)}
                  {product === 'architect' && SCHEMA_NAV_GROUPS.map((group) => (
                    <div key={group.id}>
                      <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                      {group.entries.map((entry) => <DropdownMenuItem key={entry.slug} onSelect={() => onNavigate('schema-page', {
                        workspaceLens: 'architect', subApp: 'architect', resourceId: entry.slug,
                      })}>{entry.label}</DropdownMenuItem>)}
                    </div>
                  ))}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Studios</DropdownMenuLabel>
              {studioItems()}
              {utilityItems()}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

interface FooterProps {
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; subApp?: SubAppId; resourceId?: string; hash?: string }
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
    <footer className="bg-[var(--velum-surface)] text-[var(--velum-ink)] border-t border-[var(--velum-border)] py-16 sm:py-20 px-5 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto">
        <div className="grid grid-cols-1 min-[560px]:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-12 pb-14 border-b border-[var(--velum-border)]">
          {/* Brand & Security Column */}
          <div className="min-[560px]:col-span-2 lg:col-span-5 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center gap-2.5 text-[var(--velum-ink)]">
                <VelumBrandMark size={30} />
                <span className="font-sans text-[24px] font-semibold tracking-[-0.03em]">
                  Calque Suite
                </span>
              </div>
              <p className="text-[16px] font-normal leading-[1.45] tracking-[-0.14px] text-[var(--velum-ink-secondary)] mt-4 max-w-sm">
                Eight dedicated visual studios—Trace, Huddle, Schema, Plan, Frame, Flow, Atlas, and Deck—connected by one cloud-synced workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('pricing', { hash: '#security' })}
                className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
              >
                <TrustCredentialIcon credential="soc2" size={20} className="text-[var(--velum-ink)]" />
                <div className="text-left">
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] font-medium text-[var(--velum-ink)] leading-tight">
                    Enterprise Security
                  </div>
                  <div className="text-[12px] font-normal text-[var(--velum-ink-secondary)] leading-tight mt-0.5">
                    AES-256 · TLS 1.3
                  </div>
                </div>
              </button>

              <div className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                <TrustCredentialIcon credential="local-first" size={20} className="text-[var(--velum-ink)]" />
                <div className="text-left">
                  <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] font-medium text-[var(--velum-ink)] leading-tight">
                    Offline Vault
                  </div>
                  <div className="text-[12px] font-normal text-[var(--velum-ink-secondary)] leading-tight mt-0.5">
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
            <h3 className="tabular-nums text-[12px] font-medium uppercase tracking-[0.60px] text-[var(--velum-ink)]">
              Studios
            </h3>
            <ul className="space-y-2.5 text-[14.5px] font-normal tracking-[-0.14px] text-[var(--velum-ink-secondary)]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                >
                  Calque Suite
                </button>
              </li>
              {SUB_APP_ORDER.map((appId) => (
                <li key={appId}>
                  <button
                    type="button"
                    onClick={() => onNavigate(PRODUCT_NAV_SPECS[appId].view)}
                    className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                  >
                    {PRODUCT_NAV_SPECS[appId].name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <h3 className="tabular-nums text-[12px] font-medium uppercase tracking-[0.60px] text-[var(--velum-ink)]">
              Workspace
            </h3>
            <ul className="space-y-2.5 text-[14.5px] font-normal tracking-[-0.14px] text-[var(--velum-ink-secondary)]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
                  className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                >
                  All Files
                </button>
              </li>
              {SUB_APP_ORDER.map((appId) => (
                <li key={appId}>
                  <button
                    type="button"
                    onClick={() => onNavigate('workspace', { workspaceLens: appId })}
                    className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                  >
                    {PRODUCT_NAV_SPECS[appId].workspaceLabel}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h3 className="tabular-nums text-[12px] font-medium uppercase tracking-[0.60px] text-[var(--velum-ink)]">
              Suite &amp; Contact
            </h3>
            <ul className="space-y-3 text-[15px] font-normal tracking-[-0.14px] text-[var(--velum-ink-secondary)] mb-4">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pricing')}
                  className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                >
                  Pricing
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
                >
                  Releases &amp; Roadmap
                </button>
              </li>
            </ul>
            <p className="tabular-nums text-[12px] tracking-[0.04em] text-[var(--velum-ink)]">
              studio@calque.design
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between tabular-nums text-[12px] uppercase tracking-[0.60px] text-[var(--velum-ink-muted)] gap-4">
          <p>© {new Date().getFullYear()} Calque Studio · Crafted for spatial clarity</p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              data-testid="footer-security-link"
              onClick={() => onNavigate('pricing', { hash: '#security' })}
              className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
            >
              Releases
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'all' })}
              className="hover:text-[var(--velum-ink)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded"
            >
              Workspace
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
