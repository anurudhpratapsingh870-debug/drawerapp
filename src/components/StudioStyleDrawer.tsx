import React, { useState, useEffect, useRef } from 'react';
import { IconSpark, IconClose, IconCheck, IconSun, IconMoon } from './icons/VelumIcons';
import {
  BOARD_LOOK_KITS,
  BoardLookId,
  CUSTOMIZABLE_TOOLBAR_TOOLS,
  WorkspacePersonalizationPrefs,
  applyWorkspacePersonalizationToDOM,
  loadWorkspacePersonalization,
} from '../utils/personalizationEngine';
import { ElementType } from '../types/excalidraw';

export type StudioPaletteId = 'ultramarine' | 'archival' | 'emerald' | 'imperial' | 'vermilion';
export type StudioDisplayFontId = 'bricolage' | 'playfair' | 'cormorant' | 'outfit' | 'jakarta';
export type StudioCursiveFontId =
  | 'caveat'
  | 'dancing'
  | 'sacramento'
  | 'kalam'
  | 'architects'
  | 'cormorant-italic';
export type StudioMotionLevel = 'cinematic' | 'subtle' | 'reduced';

export interface StudioStylePreferences {
  palette: StudioPaletteId;
  displayFont: StudioDisplayFontId;
  cursiveFont: StudioCursiveFontId;
  motionLevel: StudioMotionLevel;
  connectorPulses: boolean;
  cursorTrail: boolean;
}

const STORAGE_KEY_STUDIO_STYLE = 'velum_studio_style_v2';

export const DEFAULT_STUDIO_STYLE: StudioStylePreferences = {
  palette: 'ultramarine',
  displayFont: 'bricolage',
  cursiveFont: 'caveat',
  motionLevel: 'cinematic',
  connectorPulses: true,
  cursorTrail: true,
};

export const STUDIO_PALETTE_OPTIONS: Array<{
  id: StudioPaletteId;
  label: string;
  subtitle: string;
  swatch: string;
  bgSwatch: string;
}> = [
  {
    id: 'ultramarine',
    label: 'Prussian Blueprint',
    subtitle: 'Mineral Chalk & Drafting Cobalt',
    swatch: '#1b43c6',
    bgSwatch: '#f6f5f0',
  },
  {
    id: 'archival',
    label: 'Archival Limestone',
    subtitle: 'Warm Paper & Curatorial Terracotta',
    swatch: '#9a3412',
    bgSwatch: '#f8f5ee',
  },
  {
    id: 'emerald',
    label: 'Viridian Emerald',
    subtitle: 'Botanical Pine & Ivory Stone',
    swatch: '#0b6e4f',
    bgSwatch: '#f8f8f4',
  },
  {
    id: 'imperial',
    label: 'Imperial Amethyst',
    subtitle: 'Quartz Alabaster & Deep Violet',
    swatch: '#5034d4',
    bgSwatch: '#f8f7fc',
  },
  {
    id: 'vermilion',
    label: 'Swiss Vermilion',
    subtitle: 'Monochrome Paper & Drafting Red',
    swatch: '#d1341b',
    bgSwatch: '#f6f7f8',
  },
];

export const STUDIO_DISPLAY_FONTS: Array<{
  id: StudioDisplayFontId;
  label: string;
  category: string;
  cssFamily: string;
}> = [
  {
    id: 'bricolage',
    label: 'Bricolage Grotesque',
    category: 'Architectural Ink-Trap Display',
    cssFamily: "'Bricolage Grotesque', sans-serif",
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    category: 'Editorial High-Contrast Serif',
    cssFamily: "'Playfair Display', Georgia, serif",
  },
  {
    id: 'cormorant',
    label: 'Cormorant Garamond',
    category: 'Curatorial Book Serif',
    cssFamily: "'Cormorant Garamond', Georgia, serif",
  },
  {
    id: 'outfit',
    label: 'Outfit Geometric',
    category: 'Swiss Architectural Sans',
    cssFamily: "'Outfit', sans-serif",
  },
  {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    category: 'Precision Neo-Grotesque',
    cssFamily: "'Plus Jakarta Sans', sans-serif",
  },
];

export const STUDIO_CURSIVE_FONTS: Array<{
  id: StudioCursiveFontId;
  label: string;
  sample: string;
  cssFamily: string;
  italic?: boolean;
}> = [
  {
    id: 'caveat',
    label: 'Caveat Script',
    sample: 'Organic studio margin notes',
    cssFamily: "'Caveat', cursive",
  },
  {
    id: 'dancing',
    label: 'Dancing Script',
    sample: 'Flowing calligraphic rhythm',
    cssFamily: "'Dancing Script', cursive",
  },
  {
    id: 'sacramento',
    label: 'Sacramento',
    sample: 'Monoline signature cursive',
    cssFamily: "'Sacramento', cursive",
  },
  {
    id: 'kalam',
    label: 'Kalam Ink',
    sample: 'Fountain-pen notebook sketch',
    cssFamily: "'Kalam', cursive",
  },
  {
    id: 'architects',
    label: 'Architects Daughter',
    sample: 'Blueprint drafting hand lettering',
    cssFamily: "'Architects Daughter', cursive",
  },
  {
    id: 'cormorant-italic',
    label: 'Cormorant Italic',
    sample: 'Editorial gallery script',
    cssFamily: "'Cormorant Garamond', Georgia, serif",
    italic: true,
  },
];

export function loadStudioStylePreferences(): StudioStylePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STUDIO_STYLE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioStylePreferences>;
      return {
        ...DEFAULT_STUDIO_STYLE,
        ...parsed,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_STUDIO_STYLE;
}

export function applyStudioStylePreferencesToDOM(prefs: StudioStylePreferences): void {
  const root = document.documentElement;
  if (prefs.palette === 'ultramarine') {
    root.removeAttribute('data-palette');
  } else {
    root.setAttribute('data-palette', prefs.palette);
  }
  root.setAttribute('data-display-font', prefs.displayFont);
  root.setAttribute('data-cursive-font', prefs.cursiveFont);
  root.setAttribute('data-motion-level', prefs.motionLevel);
  root.setAttribute('data-connector-pulses', prefs.connectorPulses ? 'on' : 'off');
  root.setAttribute('data-cursor-trail', prefs.cursorTrail ? 'on' : 'off');
  try {
    localStorage.setItem(STORAGE_KEY_STUDIO_STYLE, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('velum-style-change', { detail: prefs }));
}

/**
 * Self-drawing SVG hand-sketched ink arrow paired with a flowing cursive annotation.
 */
export function CursiveInkCallout({
  text,
  direction = 'down-right',
  className = '',
}: {
  text: string;
  direction?: 'down-right' | 'down-left' | 'right';
  className?: string;
}) {
  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <span className="font-cursive text-[21px] sm:text-[23px] leading-tight text-[var(--velum-accent)] tracking-normal">
        {text}
      </span>
      <svg
        width="54"
        height="34"
        viewBox="0 0 54 34"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-[var(--velum-accent)]"
      >
        {direction === 'down-left' ? (
          <>
            <path
              d="M48 5 C 32 5, 18 12, 10 27"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="velum-ink-arrow-path"
            />
            <path
              d="M7 19 L 9.5 28 L 18 24"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : direction === 'right' ? (
          <>
            <path
              d="M4 18 C 18 11, 32 13, 46 17"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="velum-ink-arrow-path"
            />
            <path
              d="M39 11 L 47 17.5 L 38 23"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <>
            <path
              d="M6 6 C 22 5, 36 12, 44 27"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="velum-ink-arrow-path"
            />
            <path
              d="M36 24 L 44.5 28 L 47 19"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </svg>
    </div>
  );
}

interface StudioStyleDrawerProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  compactTrigger?: boolean;
  hideTrigger?: boolean;
  onApplyBoardLook?: (lookId: BoardLookId) => void;
}

export function StudioStyleDrawer({
  theme,
  onToggleTheme,
  isOpen: controlledOpen,
  onOpenChange,
  compactTrigger = false,
  hideTrigger = false,
  onApplyBoardLook,
}: StudioStyleDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'workspace' | 'appearance'>('workspace');
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  const [prefs, setPrefs] = useState<StudioStylePreferences>(() => loadStudioStylePreferences());
  const [workPrefs, setWorkPrefs] = useState<WorkspacePersonalizationPrefs>(() =>
    loadWorkspacePersonalization()
  );

  useEffect(() => {
    applyStudioStylePreferencesToDOM(prefs);
  }, [prefs]);

  useEffect(() => {
    applyWorkspacePersonalizationToDOM(workPrefs);
  }, [workPrefs]);

  useEffect(() => {
    const onExternalUpdate = (e: Event) => {
      const custom = e as CustomEvent<StudioStylePreferences>;
      if (custom.detail) {
        setPrefs(custom.detail);
      }
    };
    const onPersonalizationUpdate = (e: Event) => {
      const custom = e as CustomEvent<WorkspacePersonalizationPrefs>;
      if (custom.detail) {
        setWorkPrefs(custom.detail);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setOpen(!isOpen);
      }
    };
    window.addEventListener('velum-style-change', onExternalUpdate);
    window.addEventListener('velum-personalization-change', onPersonalizationUpdate);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('velum-style-change', onExternalUpdate);
      window.removeEventListener('velum-personalization-change', onPersonalizationUpdate);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const updatePref = <K extends keyof StudioStylePreferences>(
    key: K,
    value: StudioStylePreferences[K]
  ) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    applyStudioStylePreferencesToDOM(next);
  };

  const updateWorkPref = <K extends keyof WorkspacePersonalizationPrefs>(
    key: K,
    value: WorkspacePersonalizationPrefs[K]
  ) => {
    const next = { ...workPrefs, [key]: value };
    setWorkPrefs(next);
    applyWorkspacePersonalizationToDOM(next);
  };

  const toggleHiddenTool = (toolId: ElementType) => {
    const exists = workPrefs.hiddenTools.includes(toolId);
    const nextHidden = exists
      ? workPrefs.hiddenTools.filter((t) => t !== toolId)
      : [...workPrefs.hiddenTools, toolId];
    updateWorkPref('hiddenTools', nextHidden);
  };

  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent | PointerEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (target.closest('button[aria-label="Open Personal Workspace & Style Studio"]')) {
          return;
        }
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleCloseTransient = () => {
      setOpen(false);
    };
    window.addEventListener('pointerdown', handleOutsideClick, { capture: true });
    window.addEventListener('click', handleOutsideClick, { capture: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('velum-close-all-transient', handleCloseTransient);
    return () => {
      window.removeEventListener('pointerdown', handleOutsideClick, { capture: true });
      window.removeEventListener('click', handleOutsideClick, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('velum-close-all-transient', handleCloseTransient);
    };
  }, [isOpen]);

  return (
    <>
      {/* Floating Studio Customizer Trigger */}
      {!hideTrigger && (
        <div
          className={`fixed z-40 ${
            compactTrigger ? 'bottom-16 right-3 sm:right-4' : 'bottom-3.5 right-3.5 sm:bottom-5 sm:right-5'
          } flex items-center gap-2`}
        >
          <button
            type="button"
            onClick={() => setOpen(!isOpen)}
            aria-label="Open Personal Workspace & Style Studio"
            className="group inline-flex items-center gap-2 px-3 py-2 sm:px-3.5 sm:py-2 rounded-[8px] bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-border-strong)] shadow-[var(--velum-shadow-md)] hover:border-[var(--velum-accent)] transition-all cursor-pointer"
          >
            <span
              className="w-2.5 h-2.5 rounded-[3px] shrink-0 rotate-45 ring-2 ring-[var(--velum-accent-ring)]"
              style={{ backgroundColor: 'var(--velum-accent)' }}
            />
            <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
              Studio Style
            </span>
            <IconSpark size={14} className="text-[var(--velum-accent)]" />
          </button>
        </div>
      )}

      {/* Live Floating Personal Workspace & Style Customizer Drawer & Backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-40 pointer-events-none">
          {/* Click-Away Backdrop Overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-transparent pointer-events-auto"
            onPointerDown={() => setOpen(false)}
            onClick={() => setOpen(false)}
          />

          {/* Live Floating Personal Workspace & Style Customizer Drawer */}
          <div
            ref={drawerRef}
            role="dialog"
            aria-label="Personal Workspace and Style Customizer"
            data-testid="studio-customizer-drawer"
            className={`absolute ${
              compactTrigger ? 'bottom-[4.5rem]' : 'bottom-16 sm:bottom-[4.5rem]'
            } right-2.5 sm:right-5 z-50 w-[min(calc(100vw-1.25rem),412px)] max-h-[min(80dvh,660px)] overflow-y-auto velum-thin-scroll rounded-[16px] velum-glass-surface p-4 sm:p-5 text-[var(--velum-ink)] velum-animate-in shadow-[0_12px_32px_rgba(0,0,0,0.18)] pointer-events-auto`}
          >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--velum-border)]">
            <div>
              <div className="flex items-center gap-2">
                <IconSpark size={15} className="text-[var(--velum-accent)]" />
                <h3 className="font-display text-base font-bold text-[var(--velum-ink)]">
                  Personal Workspace Studio
                </h3>
              </div>
              <p className="text-xs text-[var(--velum-ink-muted)] mt-0.5">
                Tailor layout, comfort, accessibility &amp; looks — saved automatically
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Studio Customizer"
              className="p-1.5 rounded-[8px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <IconClose size={15} />
            </button>
          </div>

          {/* Segmented Tab Switcher: Layout & Comfort vs Look & Fonts */}
          <div className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            <button
              type="button"
              data-testid="customizer-tab-workspace"
              onClick={() => setActiveTab('workspace')}
              className={`h-8 rounded-[8px] text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'workspace'
                  ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Layout &amp; Comfort
            </button>
            <button
              type="button"
              data-testid="customizer-tab-appearance"
              onClick={() => setActiveTab('appearance')}
              className={`h-8 rounded-[8px] text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'appearance'
                  ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Fonts, Color &amp; Motion
            </button>
          </div>

          {activeTab === 'workspace' ? (
            <div className="mt-4 space-y-4">
              {/* Optional 1-Click Board Looks when inside Editor */}
              {onApplyBoardLook && (
                <div>
                  <div className="text-xs font-semibold text-[var(--velum-ink)] mb-2">
                    1-Click Board Looks
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {BOARD_LOOK_KITS.map((kit) => (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => onApplyBoardLook(kit.id)}
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{kit.label}</div>
                          <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                            {kit.tagline}
                          </div>
                        </div>
                        <span className="flex items-center gap-1 shrink-0">
                          {kit.previewSwatches.map((hex, idx) => (
                            <span
                              key={`${kit.id}-${idx}`}
                              className="w-3.5 h-3.5 rounded-full border border-black/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Toolbar Position */}
              <div>
                <div className="text-xs font-semibold text-[var(--velum-ink)] mb-1.5">
                  Toolbar Position (Desktop &amp; Tablet)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'top', label: 'Top Bar' },
                      { id: 'bottom', label: 'Bottom Dock' },
                      { id: 'left', label: 'Left Rail' },
                    ] as const
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      data-testid={`toolbar-pos-${pos.id}`}
                      aria-pressed={workPrefs.toolbarPosition === pos.id}
                      onClick={() => updateWorkPref('toolbarPosition', pos.id)}
                      className={`h-8 rounded-[8px] text-xs font-semibold transition-all cursor-pointer ${
                        workPrefs.toolbarPosition === pos.id
                          ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] shadow-xs'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* UI Density / Button Size */}
              <div>
                <div className="text-xs font-semibold text-[var(--velum-ink)] mb-1.5">
                  Button Size &amp; Touch Comfort
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'compact', label: 'Compact' },
                      { id: 'comfortable', label: 'Balanced' },
                      { id: 'large-touch', label: 'Large Touch' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      data-testid={`ui-density-${d.id}`}
                      aria-pressed={workPrefs.uiDensity === d.id}
                      onClick={() => updateWorkPref('uiDensity', d.id)}
                      className={`h-8 rounded-[8px] text-xs font-semibold transition-all cursor-pointer ${
                        workPrefs.uiDensity === d.id
                          ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] shadow-xs'
                          : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default Drawing Feel & Handedness */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="text-xs font-semibold text-[var(--velum-ink)] mb-1.5">
                    Default Feel
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
                    {(
                      [
                        { id: 'sketch', label: 'Sketchy' },
                        { id: 'crisp', label: 'Crisp' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        data-testid={`drawing-feel-${f.id}`}
                        onClick={() => updateWorkPref('defaultFeel', f.id)}
                        className={`h-7 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                          workPrefs.defaultFeel === f.id
                            ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] shadow-xs'
                            : 'text-[var(--velum-ink-secondary)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[var(--velum-ink)] mb-1.5">
                    Handedness Flip
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
                    {(
                      [
                        { id: 'right', label: 'Right' },
                        { id: 'left', label: 'Left' },
                      ] as const
                    ).map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        data-testid={`handedness-${h.id}`}
                        onClick={() => updateWorkPref('handedness', h.id)}
                        className={`h-7 rounded-[6px] text-[11px] font-semibold cursor-pointer ${
                          workPrefs.handedness === h.id
                            ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] shadow-xs'
                            : 'text-[var(--velum-ink-secondary)]'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Accessibility: High Contrast & Text Scale */}
              <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                <div className="text-xs font-semibold text-[var(--velum-ink)]">
                  Accessibility &amp; Readability
                </div>
                <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)]/80 text-xs">
                  <div>
                    <div className="font-medium text-[var(--velum-ink)]">High-Contrast Mode</div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)]">
                      Crisper borders &amp; AAA text contrast
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    data-testid="high-contrast-switch"
                    aria-checked={workPrefs.highContrast}
                    aria-label="Toggle High-Contrast Mode"
                    onClick={() => updateWorkPref('highContrast', !workPrefs.highContrast)}
                    className={`relative inline-flex h-[22px] w-[40px] items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                      workPrefs.highContrast ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[16px] w-[16px] rounded-full shadow-xs transition-transform duration-150 ${
                        workPrefs.highContrast
                          ? 'translate-x-[21px] bg-[var(--velum-on-accent)]'
                          : 'translate-x-[3px] bg-white'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-[var(--velum-ink-secondary)]">
                      Interface Text Scale
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                      {workPrefs.uiTextScale}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([100, 115, 125] as const).map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        data-testid={`text-scale-${scale}`}
                        onClick={() => updateWorkPref('uiTextScale', scale)}
                        className={`h-8 rounded-[8px] font-mono-tabular text-xs font-semibold transition-all cursor-pointer ${
                          workPrefs.uiTextScale === scale
                            ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] shadow-xs'
                            : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {scale}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pin or Hide Toolbar Tools */}
              <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--velum-ink)]">
                    Show / Hide Extra Tools
                  </span>
                  {workPrefs.hiddenTools.length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateWorkPref('hiddenTools', [])}
                      className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {CUSTOMIZABLE_TOOLBAR_TOOLS.map((t) => {
                    const visible = !workPrefs.hiddenTools.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`toggle-tool-${t.id}`}
                        aria-pressed={visible}
                        onClick={() => toggleHiddenTool(t.id)}
                        className={`h-8 px-2 rounded-[8px] border text-[11px] font-medium truncate transition-colors cursor-pointer ${
                          visible
                            ? 'border-[var(--velum-accent)]/50 bg-[var(--velum-accent-soft)] text-[var(--velum-ink)] font-semibold'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 text-[var(--velum-ink-muted)] line-through'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {/* 1. Editorial & Geometric Display Fonts */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[var(--velum-ink)]">
                  1. Display Headline Typography
                </span>
                <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  --font-display
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STUDIO_DISPLAY_FONTS.map((f) => {
                  const active = prefs.displayFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updatePref('displayFont', f.id)}
                      className={`p-2.5 rounded-[8px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-ink)]'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-border-strong)]'
                      }`}
                    >
                      <div
                        className="text-sm font-bold truncate"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.label}
                      </div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                        {f.category}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Cursive Calligraphy & Hand-Lettered Scripts */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[var(--velum-ink)]">
                  2. Cursive &amp; Calligraphic Ink Script
                </span>
                <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  --font-cursive
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STUDIO_CURSIVE_FONTS.map((c) => {
                  const active = prefs.cursiveFont === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updatePref('cursiveFont', c.id)}
                      className={`p-2.5 rounded-[8px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-ink)]'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-border-strong)]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[var(--velum-ink)] flex items-center justify-between">
                        <span className="truncate">{c.label}</span>
                        {active && <IconCheck size={12} className="text-[var(--velum-accent)] shrink-0" />}
                      </div>
                      <div
                        className="text-[17px] text-[var(--velum-accent)] truncate mt-0.5 leading-tight"
                        style={{
                          fontFamily: c.cssFamily,
                          fontStyle: c.italic ? 'italic' : 'normal',
                        }}
                      >
                        {c.sample}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Studio Color Atmosphere & Light/Dark Mode */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[var(--velum-ink)]">
                  3. Architectural Color System
                </span>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-xs font-semibold bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] cursor-pointer"
                >
                  {theme === 'dark' ? <IconSun size={13} /> : <IconMoon size={13} />}
                  {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
                </button>
              </div>
              <div className="space-y-1.5">
                {STUDIO_PALETTE_OPTIONS.map((p) => {
                  const active = prefs.palette === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updatePref('palette', p.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-[8px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 hover:border-[var(--velum-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: p.swatch }}
                        />
                        <div>
                          <div className="text-xs font-semibold text-[var(--velum-ink)]">
                            {p.label}
                          </div>
                          <div className="text-[11px] text-[var(--velum-ink-muted)]">
                            {p.subtitle}
                          </div>
                        </div>
                      </div>
                      {active && <IconCheck size={14} className="text-[var(--velum-accent)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Kinetic Animation & Interactive Canvas Physics */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[var(--velum-ink)]">
                  4. Kinetic &amp; SVG Animation Physics
                </span>
                <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  60fps
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                {(
                  [
                    { id: 'cinematic', label: 'Cinematic' },
                    { id: 'subtle', label: 'Subtle Spring' },
                    { id: 'reduced', label: 'Static' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updatePref('motionLevel', m.id)}
                    className={`px-2.5 py-1.5 rounded-[8px] text-xs font-semibold transition-all cursor-pointer ${
                      prefs.motionLevel === m.id
                        ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)] shadow-xs'
                        : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)]/80 text-xs">
                  <span className="font-medium text-[var(--velum-ink)]">
                    Live SVG connector data pulses
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.connectorPulses}
                    aria-label="Live SVG connector data pulses"
                    onClick={() => updatePref('connectorPulses', !prefs.connectorPulses)}
                    className={`relative inline-flex h-[20px] w-[36px] items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                      prefs.connectorPulses ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[14px] w-[14px] rounded-full shadow-xs transition-transform duration-150 ${
                        prefs.connectorPulses
                          ? 'translate-x-[19px] bg-[var(--velum-on-accent)]'
                          : 'translate-x-[3px] bg-white'
                      }`}
                    />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)]/80 text-xs">
                  <span className="font-medium text-[var(--velum-ink)]">
                    Interactive canvas cursor ink trail
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.cursorTrail}
                    aria-label="Interactive canvas cursor ink trail"
                    onClick={() => updatePref('cursorTrail', !prefs.cursorTrail)}
                    className={`relative inline-flex h-[20px] w-[36px] items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                      prefs.cursorTrail ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[14px] w-[14px] rounded-full shadow-xs transition-transform duration-150 ${
                        prefs.cursorTrail
                          ? 'translate-x-[19px] bg-[var(--velum-on-accent)]'
                          : 'translate-x-[3px] bg-white'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}
          </div>
        </div>
      )}
    </>
  );
}
