import React, { useState } from 'react';
import { SubAppId, UILanguageCode } from '../types/excalidraw';
import { UI_TRANSLATIONS } from '../data/seedWorkspace';
import { VelumBrandMark, IconShield, IconMenu, IconClose, IconHelp } from './icons/VelumIcons';
import { VelumButton, VelumThemeToggle } from './ui/VelumPrimitives';
import { VelumSelect } from './VelumSelect';

export type ActiveAppView = 'home' | 'pricing' | 'roadmap' | 'workspace' | 'editor';

interface NavbarProps {
  activeView: ActiveAppView;
  onNavigate: (view: ActiveAppView) => void;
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

export function MarketingNavbar({
  activeView,
  onNavigate,
  onLaunchSubApp,
  activeSubApp = null,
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

  const navItems: {
    id: string;
    testId: string;
    label: string;
    isActive: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'workspace',
      testId: 'navbar-overview',
      label: 'Overview',
      isActive: activeView === 'workspace',
      onClick: () => onNavigate('workspace'),
    },
    {
      id: 'sketch',
      testId: 'navbar-app-sketch',
      label: 'Sketch',
      isActive: activeView === 'editor' && activeSubApp === 'sketch',
      onClick: () => (onLaunchSubApp ? onLaunchSubApp('sketch') : onNavigate('editor')),
    },
    {
      id: 'workshop',
      testId: 'navbar-app-workshop',
      label: 'Workshop',
      isActive: activeView === 'editor' && activeSubApp === 'workshop',
      onClick: () => (onLaunchSubApp ? onLaunchSubApp('workshop') : onNavigate('editor')),
    },
    {
      id: 'architect',
      testId: 'navbar-app-architect',
      label: 'Architect',
      isActive: activeView === 'editor' && activeSubApp === 'architect',
      onClick: () => (onLaunchSubApp ? onLaunchSubApp('architect') : onNavigate('editor')),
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
      data-testid="overview-top-navbar"
      className="sticky top-0 z-40 bg-[var(--velum-surface-elevated)] backdrop-blur-md border-b border-[var(--velum-border)] transition-colors"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6 h-16">
        {/* Zone 1: Original Velum Brand Mark + Wordmark */}
        <button
          type="button"
          data-testid="navbar-brand-btn"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('workspace');
          }}
          className="inline-flex items-center gap-2.5 group whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] rounded-lg"
        >
          <VelumBrandMark size={28} className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]" />
          <span className="font-display text-[19px] font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
            Velum
          </span>
        </button>

        {/* Zone 2: Unboxed architectural navigation links — Overview + 3 Standalone Sub-Apps */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 lg:gap-7 min-w-0">
          {navItems.map((item) => (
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

        {/* Zone 3: Theme Toggle + Signed-In Profile (when active) + AI Studio CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <VelumThemeToggle theme={theme} onToggle={onToggleTheme} />

          {user && (
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] text-xs font-semibold text-[var(--velum-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`Signed in as ${user.email}`}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-4 h-4 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-4 h-4 rounded-full bg-[var(--velum-accent)] text-white text-[10px] font-bold flex items-center justify-center">
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <span>{user.displayName.split(' ')[0]}</span>
            </button>
          )}

          <VelumButton
            variant="primary"
            size="md"
            data-testid="navbar-ai-studio-btn"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAIStudio();
            }}
          >
            {t.navAI}
          </VelumButton>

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
          {navItems.map((item) => (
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
  onNavigate: (view: ActiveAppView) => void;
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
                <span className="font-display text-xl font-bold tracking-[-0.025em]">Velum Studio</span>
              </div>
              <p className="text-sm text-[#8d96a6] mt-3 max-w-sm leading-relaxed">
                Spatial canvas and AI diagramming studio crafted for systems architecture, product blueprints, and real-time engineering reviews.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[10px] bg-[#13161D] border border-[#242934]">
                <IconShield size={18} className="text-[#5882FF]" />
                <div className="text-left">
                  <div className="text-[11px] font-semibold text-white leading-tight">SOC 2 Type II</div>
                  <div className="text-[10px] text-[#8E96A4] leading-tight">Encrypted Cloud Sync</div>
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
            <h3 className="text-white text-xs font-semibold uppercase tracking-[0.08em]">Platform</h3>
            <ul className="space-y-2.5 text-xs text-[#8d96a6]">
              <li>
                <button type="button" onClick={() => onNavigate('editor')} className="hover:text-white transition-colors cursor-pointer">
                  Studio Canvas
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('workspace')} className="hover:text-white transition-colors cursor-pointer">
                  Cloud Workspace
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('workspace')} className="hover:text-white transition-colors cursor-pointer">
                  Component Libraries
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('editor')} className="hover:text-white transition-colors cursor-pointer">
                  Frame Presentations
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-white text-xs font-semibold uppercase tracking-[0.08em]">Product</h3>
            <ul className="space-y-2.5 text-xs text-[#8d96a6]">
              <li>
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-white transition-colors cursor-pointer">
                  Overview
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('pricing')} className="hover:text-white transition-colors cursor-pointer">
                  Pricing
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('roadmap')} className="hover:text-white transition-colors cursor-pointer">
                  Releases &amp; Roadmap
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('pricing')} className="hover:text-white transition-colors cursor-pointer">
                  Security
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-white text-xs font-semibold uppercase tracking-[0.08em]">Studio Contact</h3>
            <p className="text-xs text-[#8d96a6] leading-relaxed">
              Questions about enterprise seats, custom templates, or security reviews?
            </p>
            <p className="text-xs font-mono-tabular text-[#d0d6e0]">studio@velum.design</p>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between text-xs text-[#707988] gap-4">
          <p>© {new Date().getFullYear()} Velum Studio. Crafted for spatial clarity.</p>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onNavigate('pricing')} className="hover:text-[#b4bcc8] transition-colors cursor-pointer">
              Security
            </button>
            <button type="button" onClick={() => onNavigate('roadmap')} className="hover:text-[#b4bcc8] transition-colors cursor-pointer">
              Releases
            </button>
            <button type="button" onClick={() => onNavigate('workspace')} className="hover:text-[#b4bcc8] transition-colors cursor-pointer">
              Workspace
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
