import React, { useState, useMemo } from 'react';
import {
  INITIAL_SCENES,
  PRICING_COMPARISON_CATEGORIES,
  PRICING_FAQ_ITEMS,
  ROADMAP_ITEMS,
  TESTIMONIALS,
  UI_TRANSLATIONS,
  SECTOR_BLUEPRINTS,
  VelumTemplateId,
  createTemplateSceneElements,
  RoadmapItem,
} from '../data/seedWorkspace';
import { ExcalidrawElement, UILanguageCode } from '../types/excalidraw';
import { ActiveAppView } from './MarketingChrome';
import { HeroInteractiveCanvas } from './HeroInteractiveCanvas';
import { SceneThumbnailSVG } from './SceneThumbnailSVG';
import { VelumSelect } from './VelumSelect';
import {
  VelumBrandMark,
  VelumPencilLoader,
  IconCheck,
  IconCheckCircle,
  IconClose,
  IconPlus,
  IconMinus,
  IconSpark,
  IconFlowGraph,
  IconCode,
  IconLayers,
  IconUsers,
  IconShare,
  IconPlay,
  IconSearch,
  IconUpvote,
  IconArrowRight,
  IconLibrary,
} from './icons/VelumIcons';
import { MultiLanguageCompilerFlowSVG } from './illustrations/VelumIllustrations';
import {
  VelumButton,
  VelumKbd,
  VelumDraftingPlate,
  VelumNibSwatch,
  VelumPaperSwitcher,
  VelumPaperSurface,
  getVelumPaperClass,
} from './ui/VelumPrimitives';
import { OverviewTypographySpecimen } from './OverviewTypographySpecimen';
import {
  CursiveInkCallout,
  StudioStylePreferences,
  loadStudioStylePreferences,
  applyStudioStylePreferencesToDOM,
  STUDIO_PALETTE_OPTIONS,
} from './StudioStyleDrawer';
import {
  VelumSketchArtwork,
  VelumHeroSketchBackdrop,
} from './VelumSketchArtwork';
import { TrustCredentialIcon } from './icons/TrustEcosystemIcons';

const STUDIO_TEAMS = [
  'GitHub',
  'Linear',
  'Slack',
  'PostgreSQL',
  'Kubernetes',
  'AWS',
  'Google Cloud',
  'VS Code',
];

interface HomeViewProps {
  onNavigate: (view: ActiveAppView) => void;
  onOpenEditorWithMode: (
    mode?: 'default' | 'ai-diagram' | 'wireframe-code' | 'mermaid' | 'present'
  ) => void;
  onLaunchSectorTemplate?: (template: VelumTemplateId, title: string) => void;
  onHeroSketchChange?: (elements: ExcalidrawElement[], isModified: boolean) => void;
  lang: UILanguageCode;
  onChangeLang: (lang: UILanguageCode) => void;
  theme: 'light' | 'dark';
}

export function HomeMarketingView({
  onNavigate,
  onOpenEditorWithMode,
  onLaunchSectorTemplate,
  onHeroSketchChange,
  lang,
  theme,
}: HomeViewProps) {
  const t = UI_TRANSLATIONS[lang];
  const [selectedUsecase, setSelectedUsecase] = useState<'uml' | 'wireframe' | 'presentation'>('uml');
  const [activeSectorId, setActiveSectorId] = useState<VelumTemplateId>('architecture');
  const [chapterPaper, setChapterPaper] = useState<VelumPaperSurface>('vellum');
  const [pencilDurationSec, setPencilDurationSec] = useState<number>(3);
  const [pencilPaused, setPencilPaused] = useState<boolean>(false);
  const [stylePrefs, setStylePrefs] = useState<StudioStylePreferences>(() =>
    loadStudioStylePreferences()
  );

  React.useEffect(() => {
    const onStyleChange = (e: Event) => {
      const custom = e as CustomEvent<StudioStylePreferences>;
      if (custom.detail) {
        setStylePrefs(custom.detail);
      }
    };
    window.addEventListener('velum-style-change', onStyleChange);
    return () => window.removeEventListener('velum-style-change', onStyleChange);
  }, []);

  const updateStylePref = <K extends keyof StudioStylePreferences>(
    key: K,
    val: StudioStylePreferences[K]
  ) => {
    const next = { ...stylePrefs, [key]: val };
    setStylePrefs(next);
    applyStudioStylePreferencesToDOM(next);
  };

  const handleCardSpotlight = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const activeSector =
    SECTOR_BLUEPRINTS.find((s) => s.id === activeSectorId) || SECTOR_BLUEPRINTS[0];
  const activeSectorElements = useMemo(
    () => createTemplateSceneElements(activeSector.id),
    [activeSector.id]
  );

  const archScene = INITIAL_SCENES[0];
  const wireframeScene = INITIAL_SCENES[1] || INITIAL_SCENES[0];
  const sprintScene = INITIAL_SCENES[2] || INITIAL_SCENES[0];

  const activeUsecaseScene =
    selectedUsecase === 'uml'
      ? archScene
      : selectedUsecase === 'wireframe'
      ? wireframeScene
      : sprintScene;

  const previewBg = theme === 'dark' ? '#10141e' : '#fafbfe';

  return (
    <div className="bg-[var(--velum-bg)] text-[var(--velum-ink)] transition-colors">
      {/* HERO: Calm Architectural Drafting Stage + Dominant Interactive Canvas */}
      <section className="relative overflow-hidden velum-vellum-field pt-6 sm:pt-8 pb-9 sm:pb-11 px-4 sm:px-6 border-b border-[var(--velum-border)]">
        <VelumHeroSketchBackdrop />

        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="max-w-3xl mx-auto text-center">
            <h1
              className="font-display velum-hero-title font-bold text-[var(--velum-ink)]"
              style={{ textWrap: 'balance' }}
            >
              <span className="inline-block velum-stagger-1">{t.heroHeadlinePre}</span>{' '}
              <span className="relative inline-block velum-stagger-2">
                <span className="font-editorial-italic text-[var(--velum-accent)]">
                  {t.heroHeadlineHighlight}
                </span>
                <svg
                  viewBox="0 0 260 18"
                  fill="none"
                  aria-hidden="true"
                  className="absolute -bottom-2 left-0 w-full h-3.5 pointer-events-none"
                >
                  <path
                    d="M4 11C58 4 148 3 256 12"
                    stroke="var(--velum-accent)"
                    strokeOpacity="0.22"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M4 11C58 4 148 3 256 12"
                    stroke="var(--velum-accent)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    className="velum-ink-swoosh-path"
                  />
                </svg>
              </span>{' '}
              <span className="inline-block velum-stagger-3">{t.heroHeadlinePost}</span>
            </h1>

            <p className="mt-3.5 sm:mt-4 text-[15px] sm:text-[17px] text-[var(--velum-ink-secondary)] max-w-[54ch] mx-auto leading-relaxed velum-stagger-2">
              {t.heroSubtitle}
            </p>

            <div className="mt-4 sm:mt-5 flex flex-wrap items-center justify-center gap-3 velum-stagger-3">
              <VelumButton variant="primary" size="lg" onClick={() => onOpenEditorWithMode('default')}>
                {t.startDrawing}
                <IconArrowRight size={15} />
              </VelumButton>
              <VelumButton variant="secondary" size="lg" onClick={() => onNavigate('workspace')}>
                {t.exploreWorkspace}
              </VelumButton>
            </div>

            {/* Circular Pigment Palette Strip & Atelier Jump Link */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--velum-ink-muted)] velum-stagger-3">
              <span className="font-mono-tabular text-[11px] uppercase tracking-wider font-semibold text-[var(--velum-ink-secondary)]">
                Studio Ink
              </span>
              <div className="inline-flex items-center gap-2" role="group" aria-label="Studio color palette">
                {STUDIO_PALETTE_OPTIONS.map((pal) => (
                  <VelumNibSwatch
                    key={pal.id}
                    color={pal.swatch}
                    label={`${pal.label} palette`}
                    active={stylePrefs.palette === pal.id}
                    size="sm"
                    onClick={() => updateStylePref('palette', pal.id)}
                  />
                ))}
              </div>
              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-secondary)]">
                {STUDIO_PALETTE_OPTIONS.find((p) => p.id === stylePrefs.palette)?.label}
              </span>
              <span className="text-[var(--velum-border-strong)]" aria-hidden="true">·</span>
              <a
                href="#typography-atelier"
                className="font-medium text-[var(--velum-accent)] hover:underline underline-offset-4"
              >
                Typography &amp; Fonts ↓
              </a>
            </div>
          </div>

          {/* Immediate Dominant Above-the-Fold Interactive Canvas Anchor */}
          <div className="max-w-6xl mx-auto mt-4">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <CursiveInkCallout
                text="Drag any node, double-click to edit text, or glide for a live ink trail"
                direction="down-right"
              />
              <span className="text-xs font-mono-tabular text-[var(--velum-ink-muted)] hidden md:inline">
                Interactive Vellum Stage · Light &amp; Obsidian Adaptive
              </span>
            </div>

            <HeroInteractiveCanvas
              theme={theme}
              onSketchChange={onHeroSketchChange}
              onOpenFullEditor={(mode) => onOpenEditorWithMode(mode)}
            />
          </div>
        </div>
      </section>

      {/* QUIET PARTNER STRIP */}
      <section className="py-9 px-4 sm:px-6 bg-[var(--velum-surface)] border-b border-[var(--velum-border)]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-xs font-semibold tracking-[0.04em] text-[var(--velum-ink-muted)] whitespace-nowrap shrink-0">
            Trusted by product &amp; systems teams
          </p>
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-8 gap-y-3 text-[var(--velum-ink-muted)] font-display font-semibold text-[15px] tracking-tight select-none">
            {STUDIO_TEAMS.map((team) => (
              <span key={team} className="opacity-80 hover:opacity-100 hover:text-[var(--velum-ink)] transition-colors">
                {team}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ASYMMETRIC SCULPTURAL EXHIBITION SPREAD: 3 Contrasting Shapes */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-[var(--velum-bg)] border-b border-[var(--velum-border)]">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--velum-accent)]">
                Crafted directly in Calque
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
                Every stroke, arrow, and spec stays native to the canvas
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenEditorWithMode('default')}
              className="text-xs font-semibold text-[var(--velum-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
            >
              Open infinite studio <IconArrowRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
            {/* Primary Left Asymmetric Sweep Frame (7 cols) */}
            <VelumDraftingPlate
              variant="asymmetric"
              interactive
              className="lg:col-span-7 overflow-hidden flex flex-col justify-between"
            >
              <div className="aspect-[16/10] w-full flex-1 bg-[var(--velum-canvas-bg)]">
                <VelumSketchArtwork variant="atelier" className="w-full h-full" />
              </div>
              <div className="px-6 py-4 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-accent)]">01</span>
                  <span className="font-display text-base font-bold text-[var(--velum-ink)]">
                    Connected topology &amp; smart arrows
                  </span>
                </div>
                <span className="text-xs font-mono-tabular text-[var(--velum-ink-muted)]">
                  Multi-plane ink · brass calipers
                </span>
              </div>
            </VelumDraftingPlate>

            {/* Secondary Stacked Contrasting Duo (5 cols): Layered Paper Stack + Dark Obsidian Card */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <VelumDraftingPlate
                variant="layered"
                interactive
                className="flex flex-col flex-1 overflow-hidden"
              >
                <div className="aspect-[16/9] w-full bg-[var(--velum-canvas-bg)] rounded-t-[17px] overflow-hidden">
                  <VelumSketchArtwork variant="spatial" className="w-full h-full" />
                </div>
                <div className="px-5 py-3.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] rounded-b-[17px] flex items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-accent)]">02</span>
                    <span className="font-display text-[15px] font-bold text-[var(--velum-ink)]">
                      One-click Untangle &amp; Harmonize
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] hidden sm:inline">
                    Zero-Skill Polish
                  </span>
                </div>
              </VelumDraftingPlate>

              <VelumDraftingPlate
                variant="obsidian"
                interactive
                className="flex flex-col flex-1 overflow-hidden"
              >
                <div className="aspect-[16/9] w-full bg-[#0e131e]">
                  <VelumSketchArtwork variant="synthesis" className="w-full h-full" />
                </div>
                <div className="px-5 py-3.5 border-t border-white/10 bg-white/[0.03] flex items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#84a6ff]">03</span>
                    <span className="font-display text-[15px] font-bold text-white">
                      Sketch wireframes to clean TSX
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-white/55 hidden sm:inline">
                    AST Synthesis
                  </span>
                </div>
              </VelumDraftingPlate>
            </div>
          </div>

          {/* 04. Interactive Kinetic Drafting Pencil & Eraser Loader Specimen (Uiverse rare-pug-90) */}
          <VelumDraftingPlate
            variant="layered"
            data-testid="overview-uiverse-pencil-specimen"
            className="p-5 sm:p-6 bg-[var(--velum-surface)]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 p-5 rounded-[16px] border border-[var(--velum-border)] velum-paper-vellum flex flex-col items-center justify-center gap-3">
                <VelumPencilLoader
                  size={132}
                  durationSec={pencilDurationSec}
                  paused={pencilPaused}
                  label="Kinetic Drafting Pencil and Eraser Loader"
                />
                <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  <span>720° Orbit</span>
                  <span aria-hidden="true">·</span>
                  <span>3-Arc Barrel</span>
                  <span aria-hidden="true">·</span>
                  <span>Skew Eraser</span>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-accent)]">
                      04
                    </span>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--velum-ink)]">
                      Kinetic drafting instrument &amp; synthesis loader
                    </h3>
                  </div>
                  <span className="text-xs font-mono-tabular text-[var(--velum-ink-muted)]">
                    8 synchronized SVG keyframe channels
                  </span>
                </div>

                <p className="text-xs sm:text-[13.5px] text-[var(--velum-ink-secondary)] leading-relaxed max-w-2xl">
                  Every synthesis pass, cloud sync, and vector export uses a multi-layered kinetic drafting pencil that draws a live cobalt ink orbit while its ferrule and rubber eraser sweep and skew to refine the stroke.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[var(--velum-segment-track)]">
                    {(
                      [
                        { label: 'Precision 4.8s', sec: 4.8 },
                        { label: 'Standard 3.0s', sec: 3 },
                        { label: 'Rapid 1.8s', sec: 1.8 },
                      ] as const
                    ).map((opt) => {
                      const active = !pencilPaused && pencilDurationSec === opt.sec;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          data-testid={`pencil-speed-${opt.sec}`}
                          onClick={() => {
                            setPencilPaused(false);
                            setPencilDurationSec(opt.sec);
                          }}
                          className={`px-2.5 py-1 rounded-[8px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-[var(--velum-shadow-xs)]'
                              : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      data-testid="pencil-toggle-pause"
                      onClick={() => setPencilPaused((p) => !p)}
                      className={`px-2.5 py-1 rounded-[8px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                        pencilPaused
                          ? 'bg-[var(--velum-segment-active)] text-[var(--velum-nib)] font-semibold shadow-[var(--velum-shadow-xs)]'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {pencilPaused ? 'Resume Orbit' : 'Pause Orbit'}
                    </button>
                  </div>

                  <VelumButton
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenEditorWithMode('ai-diagram')}
                  >
                    <IconSpark size={14} />
                    <span>Launch Synthesis Studio</span>
                  </VelumButton>
                </div>
              </div>
            </div>
          </VelumDraftingPlate>
        </div>
      </section>

      {/* INTERACTIVE TYPOGRAPHY, EDITORIAL SERIF & CURSIVE SPECIMEN WORKBENCH */}
      <OverviewTypographySpecimen stylePrefs={stylePrefs} onUpdatePref={updateStylePref} />

      {/* CHAPTERS 01–04: ARCHITECTURE, SYNTHESIS, WORKFLOWS & SECTORS */}
      <section className="py-14 sm:py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-16 sm:space-y-24">
          {/* CHAPTER 01 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="text-xs font-semibold tracking-[0.04em] text-[var(--velum-accent)]">
                01. Spatial Drafting
              </div>
              <h2 className="font-display velum-section-title font-bold">
                Tactile sketching meets architectural precision
              </h2>
              <p className="text-sm text-[var(--velum-ink-secondary)] leading-relaxed max-w-[54ch]">
                Move seamlessly between organic freehand thinking and clean system diagrams. Switch canvas paper between dot matrix, blueprint grid, and isometric guides, with smart alignment snapping and soft gradient surfaces.
              </p>

              {/* Quantitative Craft Metrics directly adjacent to claim */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-3 pb-1 border-y border-[var(--velum-border)]">
                <div>
                  <div className="font-mono-tabular text-lg font-bold text-[var(--velum-ink)]">60fps</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">Canvas Render</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-lg font-bold text-[var(--velum-ink)]">4 Grids</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">Drafting Papers</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-lg font-bold text-[var(--velum-ink)]">6 Fonts</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">Serif to Script</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--velum-ink)]">
                    <IconLayers size={15} className="text-[var(--velum-accent)]" />
                    Layer Outline &amp; Auto-Tidy
                  </div>
                  <p className="text-xs text-[var(--velum-ink-muted)] leading-relaxed">
                    Inspect Z-order, lock reference frames, and distribute messy brainstorms into aligned grids.
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--velum-ink)]">
                    <IconLibrary size={15} className="text-[var(--velum-accent)]" />
                    Reusable Stencil Kits
                  </div>
                  <p className="text-xs text-[var(--velum-ink-muted)] leading-relaxed">
                    Save any group of nodes into your personal component library for one-click reuse.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <VelumDraftingPlate
                variant="layered"
                onPointerMove={handleCardSpotlight}
                className="velum-spotlight-card overflow-visible"
              >
                <div className="relative z-10 rounded-[17px] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]/95 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-accent)] truncate">
                        {archScene.title}
                      </span>
                      <span className="text-[var(--velum-border-strong)]">·</span>
                      <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                        {archScene.elements.length} objects
                      </span>
                    </div>
                    <VelumPaperSwitcher compact value={chapterPaper} onChange={setChapterPaper} />
                  </div>
                  <div className={`aspect-[16/10] w-full p-4 ${getVelumPaperClass(chapterPaper)}`}>
                    <SceneThumbnailSVG
                      elements={archScene.elements}
                      backgroundColor="transparent"
                      theme={theme}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              </VelumDraftingPlate>
            </div>
          </div>

          {/* CHAPTER 02: AI SYNTHESIS CONSOLE (High-Contrast Dark Obsidian Stage) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <VelumDraftingPlate
                variant="obsidian"
                className="overflow-hidden divide-y divide-white/10"
              >
                {/* Live AST Flow inside Obsidian Console */}
                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-white/55 mb-3">
                    <span>Topological Wireframe AST Flow</span>
                    <span className="font-cursive text-sm text-[#84a6ff]">Live compiler pulses</span>
                  </div>
                  <MultiLanguageCompilerFlowSVG className="w-full h-32" />
                </div>

                {/* Translucent Dark Interactive Synthesis Triggers */}
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
                  <button
                    type="button"
                    onClick={() => onOpenEditorWithMode('ai-diagram')}
                    className="text-left p-4 sm:p-5 bg-white/[0.02] hover:bg-white/[0.07] transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-[#84a6ff] mb-2">
                      <IconSpark size={16} />
                      <span className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] opacity-80">Prompt</span>
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-[#a8c2ff] transition-colors">
                      Text to Diagram
                    </div>
                    <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
                      Describe an architecture or workflow in plain language and insert editable nodes directly.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEditorWithMode('mermaid')}
                    className="text-left p-4 sm:p-5 bg-white/[0.02] hover:bg-white/[0.07] transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-[#eba047] mb-2">
                      <IconFlowGraph size={16} />
                      <span className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] opacity-80">Graph</span>
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-[#ffd296] transition-colors">
                      Mermaid Parser
                    </div>
                    <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
                      Convert Mermaid flowcharts into tactile, cleanly routed Calque nodes in milliseconds.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEditorWithMode('wireframe-code')}
                    className="text-left p-4 sm:p-5 bg-white/[0.02] hover:bg-white/[0.07] transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-[#35d49a] mb-2">
                      <IconCode size={16} />
                      <span className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] opacity-80">Compile</span>
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-[#74efc1] transition-colors">
                      Wireframe to Code
                    </div>
                    <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
                      Compile low-fidelity canvas wireframes straight into React TSX, Vue 3, HTML, or Python UI.
                    </p>
                  </button>
                </div>

                {/* Console Footer Strip */}
                <div className="px-5 py-3 bg-white/[0.04] flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <kbd className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-mono-tabular rounded-[4px] bg-white/10 border border-white/15 text-white/85">⌘K</kbd> Command Palette
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <kbd className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-mono-tabular rounded-[4px] bg-white/10 border border-white/15 text-white/85">1–9</kbd> Instant Tools
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEditorWithMode('ai-diagram')}
                    className="font-semibold text-[#84a6ff] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    Open AI Studio <IconArrowRight size={13} />
                  </button>
                </div>
              </VelumDraftingPlate>
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
              <div className="text-xs font-semibold tracking-[0.04em] text-[var(--velum-accent)]">
                02. Intelligent Synthesis
              </div>
              <h2 className="font-display velum-section-title font-bold">
                From rough idea to diagram or running code
              </h2>
              <p className="text-sm text-[var(--velum-ink-secondary)] leading-relaxed max-w-[54ch]">
                Skip the blank canvas bottleneck. Generate structured system diagrams from prompts, parse Mermaid specs, or compile sketched UI frames into production-ready component code without leaving your workspace.
              </p>

              <div className="divide-y divide-[var(--velum-border)] border-y border-[var(--velum-border)] text-xs">
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <span className="font-semibold text-[var(--velum-ink)]">Output targets</span>
                  <span className="font-mono-tabular text-[var(--velum-ink-muted)]">React · Vue · Python · SVG</span>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <span className="font-semibold text-[var(--velum-ink)]">Routing engine</span>
                  <span className="font-mono-tabular text-[var(--velum-ink-muted)]">Deterministic Sugiyama</span>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <span className="font-semibold text-[var(--velum-ink)]">Editability</span>
                  <span className="font-mono-tabular text-[var(--velum-ink-muted)]">100% native canvas nodes</span>
                </div>
              </div>
            </div>
          </div>

          {/* CHAPTER 03: PANORAMIC LIVE WORKFLOWS SHOWCASE (Full-Width Chamfer Viewport + Open 3-Col Feature Strip) */}
          <div className="space-y-7">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="text-xs font-semibold tracking-[0.04em] text-[var(--velum-accent)]">
                  03. Live Workflows
                </div>
                <h2
                  className="font-display velum-section-title font-bold"
                  style={{ textWrap: 'balance' }}
                >
                  One studio for specs, wireframes, and live presentations
                </h2>
              </div>

              <div className="inline-flex items-center border-b border-[var(--velum-border)] gap-6 self-start md:self-auto">
                {(
                  [
                    { id: 'uml', label: 'Architecture' },
                    { id: 'wireframe', label: 'Wireframes' },
                    { id: 'presentation', label: 'Sprint Decks' },
                  ] as const
                ).map((tab) => {
                  const active = selectedUsecase === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedUsecase(tab.id)}
                      className={`relative pb-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-[var(--velum-ink)]'
                          : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[var(--velum-accent)]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <VelumDraftingPlate variant="chamfer" className="overflow-hidden">
              <div className="min-h-[260px] sm:min-h-[340px] lg:h-[380px] velum-blueprint-grid p-5 sm:p-7">
                <SceneThumbnailSVG
                  elements={activeUsecaseScene.elements}
                  backgroundColor={previewBg}
                  theme={theme}
                  className="w-full h-full"
                />
              </div>
            </VelumDraftingPlate>

            {/* Unboxed 3-Column Horizontal Workflow Strip */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2 items-center border-t border-[var(--velum-border)]">
              <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:divide-x divide-[var(--velum-border)] pt-4">
                <div className="flex items-start gap-3">
                  <IconUsers size={18} className="text-[var(--velum-accent)] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--velum-ink)]">Real-Time Multiplayer</div>
                    <p className="text-xs text-[var(--velum-ink-muted)] mt-1 leading-relaxed">
                      Presence cursors, voice huddles, and pinned review threads.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 sm:pl-6">
                  <IconPlay size={18} className="text-[var(--velum-accent)] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--velum-ink)]">Frame-to-Slide Decks</div>
                    <p className="text-xs text-[var(--velum-ink-muted)] mt-1 leading-relaxed">
                      Ordered walkthrough slides with a built-in laser pointer.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 sm:pl-6">
                  <IconShare size={18} className="text-[var(--velum-accent)] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--velum-ink)]">Snapshot Sharing</div>
                    <p className="text-xs text-[var(--velum-ink-muted)] mt-1 leading-relaxed">
                      Export SVG, PNG, Markdown spec, and `.excalidraw` v2 bundles.
                    </p>
                  </div>
                </div>
              </div>

              <div className="md:col-span-3 flex md:justify-end pt-2 md:pt-4">
                <VelumButton
                  variant="primary"
                  size="md"
                  onClick={() =>
                    onOpenEditorWithMode(
                      selectedUsecase === 'uml'
                        ? 'mermaid'
                        : selectedUsecase === 'wireframe'
                        ? 'wireframe-code'
                        : 'present'
                    )
                  }
                  className="w-full md:w-auto"
                >
                  {selectedUsecase === 'uml'
                    ? 'Open Architecture Studio'
                    : selectedUsecase === 'wireframe'
                    ? 'Launch Wireframe Compiler'
                    : 'Preview Presentation Mode'}
                  <IconArrowRight size={14} />
                </VelumButton>
              </div>
            </div>
          </div>

          {/* CHAPTER 04: CROSS-SECTOR DAILY-DRIVER BLUEPRINTS (Asymmetric Gallery Frame + Borderless Spec Column) */}
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-semibold tracking-[0.04em] text-[var(--velum-accent)]">
                  04. Built for Every Sector
                </div>
                <h2
                  className="font-display velum-section-title font-bold"
                  style={{ textWrap: 'balance' }}
                >
                  Custom domain blueprints for every discipline
                </h2>
                <p className="text-sm text-[var(--velum-ink-secondary)] leading-relaxed max-w-[58ch]">
                  From hospital emergency triage pathways and ISO 20022 financial clearing rails to university seminars, legal escrow trees, and spatial floorplans — launch any sector blueprint onto your infinite canvas in one click.
                </p>
              </div>
            </div>

            {/* Clean Underlined Sector Selector Tabs */}
            <div
              role="tablist"
              aria-label="Industry Sector Blueprints"
              className="flex items-center gap-6 border-b border-[var(--velum-border)] overflow-x-auto velum-thin-scroll"
            >
              {SECTOR_BLUEPRINTS.map((sec) => {
                const isSelected = sec.id === activeSector.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveSectorId(sec.id)}
                    className={`relative pb-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'text-[var(--velum-accent)]'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {sec.sectorLabel}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[var(--velum-accent)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Asymmetric Gallery Preview + Unboxed Editorial Spec Column */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-2">
              <VelumDraftingPlate
                variant="asymmetric"
                className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[380px] velum-paper-vellum p-5 overflow-hidden"
              >
                <SceneThumbnailSVG
                  elements={activeSectorElements}
                  backgroundColor="transparent"
                  theme={theme}
                  className="w-full h-full"
                />
              </VelumDraftingPlate>

              <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-mono-tabular uppercase tracking-wider font-semibold text-[var(--velum-accent)]">
                      {activeSector.sectorLabel}
                    </span>
                    <span className="font-mono-tabular text-[var(--velum-ink-muted)]">
                      {activeSectorElements.length} spatial nodes
                    </span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[var(--velum-ink)]">
                    {activeSector.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--velum-ink-secondary)] leading-relaxed">
                    {activeSector.summary}
                  </p>
                  <div className="divide-y divide-[var(--velum-border)] border-y border-[var(--velum-border)] text-xs">
                    <div className="py-2.5 flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-[var(--velum-ink)] shrink-0">Daily Teams</span>
                      <span className="text-[var(--velum-ink-secondary)] text-right">{activeSector.roles}</span>
                    </div>
                    <div className="py-2.5 flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-[var(--velum-pine)] shrink-0">Verified Impact</span>
                      <span className="font-mono-tabular text-[var(--velum-ink)] text-right">{activeSector.outcomeMetric}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <VelumButton
                    variant="primary"
                    size="md"
                    onClick={() => {
                      if (onLaunchSectorTemplate) {
                        onLaunchSectorTemplate(activeSector.id, activeSector.title);
                      } else {
                        onOpenEditorWithMode('default');
                      }
                    }}
                  >
                    Launch {activeSector.sectorLabel} Blueprint
                    <IconArrowRight size={14} />
                  </VelumButton>
                  <VelumButton
                    variant="secondary"
                    size="md"
                    onClick={() => onOpenEditorWithMode('ai-diagram')}
                  >
                    <IconSpark size={14} />
                    Customize with AI
                  </VelumButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ARCHITECTURAL EDITORIAL VOICES STRIP (No floating box grid) */}
      <section className="py-14 sm:py-20 px-4 sm:px-6 bg-[var(--velum-surface)] border-y border-[var(--velum-border)]">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-xl mb-8">
            <div className="text-xs font-semibold tracking-[0.04em] text-[var(--velum-accent)]">
              Studio Voices
            </div>
            <h2 className="font-display velum-section-title font-bold mt-2">
              Built for teams who think visually
            </h2>
          </div>

          <div className="border-y border-[var(--velum-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--velum-border)]">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.name}
                className="p-6 sm:p-7 flex flex-col justify-between gap-6"
              >
                <p className="text-[13.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </p>
                <div className="pt-3 border-t border-[var(--velum-border)]">
                  <div className="text-xs font-semibold text-[var(--velum-ink)]">{item.name}</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                    {item.handle} · {item.role}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CLOSING EDITORIAL CALLOUT BAND */}
      <section className="relative overflow-hidden velum-vellum-field py-16 sm:py-20 px-4 sm:px-6 border-b border-[var(--velum-border)]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="flex items-start gap-5 max-w-2xl">
            <VelumBrandMark size={48} className="hidden sm:block shrink-0 mt-1" />
            <div className="space-y-2">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em]"
                style={{ textWrap: 'balance' }}
              >
                Start drafting in seconds — no account required
              </h2>
              <p className="text-sm text-[var(--velum-ink-secondary)] leading-relaxed">
                Open the infinite studio immediately, or connect Google Sign-In for encrypted cloud sync, nested team folders, and version snapshots.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <VelumButton variant="primary" size="lg" onClick={() => onOpenEditorWithMode('default')}>
              Open Studio
              <IconArrowRight size={15} />
            </VelumButton>
            <VelumButton variant="secondary" size="lg" onClick={() => onNavigate('pricing')}>
              Compare Plans
            </VelumButton>
          </div>
        </div>
      </section>
    </div>
  );
}

interface PricingViewProps {
  onNavigate: (view: ActiveAppView) => void;
  onOpenEditor: () => void;
}

export function PricingMarketingView({ onNavigate, onOpenEditor }: PricingViewProps) {
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [mobileCompareTier, setMobileCompareTier] = useState<'solo' | 'plus' | 'team'>('plus');
  const [openCompareCats, setOpenCompareCats] = useState<Record<string, boolean>>({
    [PRICING_COMPARISON_CATEGORIES[0]?.category ?? '']: true,
  });
  const [teamSeats, setTeamSeats] = useState<number>(12);
  const [calcSector, setCalcSector] = useState<string>('Software & Cloud');

  const plusPrice = billingCycle === 'annual' ? 8 : 10;
  const teamPrice = billingCycle === 'annual' ? 15 : 19;
  const monthlyTotal = teamSeats * plusPrice;
  const hoursSavedPerWeek = Math.round(teamSeats * 3.4);
  const annualHoursSaved = hoursSavedPerWeek * 50;

  return (
    <div className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff] transition-colors">
      <div className="max-w-[1280px] mx-auto pt-14 sm:pt-20 pb-24 px-5 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="max-w-3xl space-y-5">
          <p className="figma-eyebrow">Transparent Pricing</p>
          <h1 className="figma-display-xl text-[#000000] dark:text-[#ffffff]">
            Start free. Scale when your studio grows.
          </h1>
          <p className="text-[18px] sm:text-[20px] font-light leading-[1.45] tracking-[-0.14px] max-w-2xl">
            Trace, Huddle, and Schema are free forever for solo builders. Upgrade to Calque Plus or Team for cloud collections, 24h Open Sessions, embeds, and SSO.
          </p>

          {/* Segmented Billing Cycle Toggle */}
          <div className="pt-2 inline-flex items-center gap-1 p-1 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
            <button
              type="button"
              data-testid="pricing-billing-monthly"
              aria-pressed={billingCycle === 'monthly'}
              onClick={() => setBillingCycle('monthly')}
              className={`min-h-[34px] px-4 rounded-[7px] text-[13.5px] font-medium transition-all cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-sm'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              data-testid="pricing-billing-annual"
              aria-pressed={billingCycle === 'annual'}
              onClick={() => setBillingCycle('annual')}
              className={`min-h-[34px] px-4 rounded-[7px] text-[13.5px] font-medium transition-all cursor-pointer inline-flex items-center gap-2 ${
                billingCycle === 'annual'
                  ? 'bg-[#4f46e5] text-[#ffffff] dark:bg-[#4f46e5] shadow-sm'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <span>Annual</span>
              <span className="font-mono text-[11px] uppercase tracking-[0.04em] opacity-90">-20%</span>
            </button>
          </div>
        </div>

        {/* Crisp 3-Tier Plan Grid (24px hairline pricing-cards; 1-up <768, 2-up 768-959, 3-up >=960) */}
        <div
          data-testid="pricing-tiers-grid"
          className="mt-14 grid grid-cols-1 md:grid-cols-2 min-[960px]:grid-cols-3 gap-6 items-stretch"
        >
          {/* SOLO */}
          <article
            data-testid="pricing-card-solo"
            className="figma-pricing-card flex flex-col justify-between"
          >
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.60px] opacity-70 mb-3">
                Solo Edition · Local Vault
              </div>
              <div className="flex items-baseline justify-between gap-3 pb-6 border-b border-[#f1f1f1] dark:border-[#2a2a2e]">
                <div>
                  <h2 className="font-sans text-[24px] font-bold leading-[1.35]">
                    Calque Solo
                  </h2>
                  <p className="text-[14px] font-light opacity-75 mt-1">
                    Instant browser studio
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-sans text-[32px] font-semibold tracking-[-0.5px]">
                    $0
                  </div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
                    free forever
                  </div>
                </div>
              </div>

              <ul className="mt-6 space-y-3.5 text-[15px] font-light leading-[1.45]">
                {[
                  'Full Trace, Huddle & Schema canvases',
                  'RoughJS hand-drawn strokes, stickies & timers',
                  'Offline IndexedDB vault + .excalidraw import/export',
                  '15 AI diagram & wireframe syntheses per day',
                  'Unlimited Mermaid & Diagram-as-Code DSL',
                  'Crisp PNG, SVG & JSON open export',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <span className="figma-checkmark mt-0.5" aria-hidden="true">✓</span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
              <VelumButton variant="secondary" size="lg" onClick={onOpenEditor} className="w-full">
                Open Solo Studio
              </VelumButton>
            </div>
          </article>

          {/* PLUS (RECOMMENDED) */}
          <article
            data-testid="pricing-card-plus"
            className="rounded-[12px] border-2 border-[#4f46e5] dark:border-[#6366f1] bg-[var(--velum-surface)] p-6 flex flex-col justify-between shadow-[0_8px_28px_-8px_rgba(79,70,229,0.16)]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#4f46e5] dark:text-[#a5b4fc]">
                  Plus Edition · Most Popular
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 pb-6 border-b border-[#f1f1f1] dark:border-[#2a2a2e]">
                <div>
                  <h2 className="font-sans text-[24px] font-bold leading-[1.35]">
                    Calque Plus
                  </h2>
                  <p className="text-[14px] font-light opacity-75 mt-1">
                    For builders &amp; facilitators
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div
                    data-testid="pricing-plus-amount"
                    className="font-sans text-[32px] font-semibold tracking-[-0.5px]"
                  >
                    ${plusPrice}
                  </div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
                    / editor / mo {billingCycle === 'annual' ? 'yearly' : ''}
                  </div>
                </div>
              </div>

              <ul className="mt-6 space-y-3.5 text-[15px] font-light leading-[1.45]">
                {[
                  'Everything in Solo, plus unlimited cloud boards',
                  'Read-only stakeholder links & live <iframe> embeds',
                  '24-hour Open Sessions (no-login workshop guests)',
                  'Nested collections, board tags, Archive & 30d history',
                  'Frame-to-Slide presentations with laser pointer',
                  '200 AI syntheses/day + cloud synced community kits',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <span className="figma-checkmark mt-0.5" aria-hidden="true">✓</span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-[#f1f1f1] dark:border-[#2a2a2e] space-y-3">
              <VelumButton
                variant="primary"
                size="lg"
                onClick={() => onNavigate('workspace')}
                className="w-full"
              >
                Start 14-day Plus Trial
                <IconArrowRight size={15} />
              </VelumButton>
              <p className="font-mono text-[11px] uppercase tracking-[0.05em] text-center opacity-65">
                No credit card required · Guests join free
              </p>
            </div>
          </article>

          {/* TEAM & ORG */}
          <article
            data-testid="pricing-card-team"
            className="figma-pricing-card flex flex-col justify-between md:col-span-2 min-[960px]:col-span-1"
          >
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.60px] opacity-70 mb-3">
                Team &amp; Org · Governance
              </div>
              <div className="flex items-baseline justify-between gap-3 pb-6 border-b border-[#f1f1f1] dark:border-[#2a2a2e]">
                <div>
                  <h2 className="font-sans text-[24px] font-bold leading-[1.35]">
                    Calque Team
                  </h2>
                  <p className="text-[14px] font-light opacity-75 mt-1">
                    For product &amp; platform orgs
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div
                    data-testid="pricing-team-amount"
                    className="font-sans text-[32px] font-semibold tracking-[-0.5px]"
                  >
                    ${teamPrice}
                  </div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-65">
                    / editor / mo {billingCycle === 'annual' ? 'yearly' : ''}
                  </div>
                </div>
              </div>

              <ul className="mt-6 space-y-3.5 text-[15px] font-light leading-[1.45]">
                {[
                  'Everything in Plus, with unlimited version history',
                  'SAML / Google Workspace SSO & domain capture',
                  'Shared org-wide component libraries & templates',
                  'Granular RBAC roles (Owner, Admin, Editor, Viewer)',
                  'Workspace REST API & MCP agent endpoint tokens',
                  'Bring Your Own Model Key (BYOK) + priority support',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <span className="figma-checkmark mt-0.5" aria-hidden="true">✓</span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
              <VelumButton
                variant="secondary"
                size="lg"
                onClick={() => onNavigate('workspace')}
                className="w-full"
              >
                Configure Team Workspace
              </VelumButton>
            </div>
          </article>
        </div>

        {/* Interactive Studio Estimator — Warm Cream Color Block */}
        <section className="mt-20 figma-color-block figma-color-block-bleed figma-block-cream space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-black/10">
            <div className="space-y-2">
              <p className="font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000] opacity-75">
                Interactive Studio Estimator
              </p>
              <h2 className="font-sans text-[26px] sm:text-[32px] font-semibold tracking-[-0.02em] leading-[1.15] text-[#000000]">
                Calculate team investment &amp; weekly hours reclaimed
              </h2>
            </div>
            <VelumSelect
              ariaLabel="Select Sector Workflow"
              align="right"
              value={calcSector}
              onChange={setCalcSector}
              className="min-w-[220px]"
              options={SECTOR_BLUEPRINTS.map((s) => ({
                value: s.sectorLabel,
                label: `Sector: ${s.sectorLabel}`,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-6 space-y-4">
              <div className="flex items-center justify-between text-[15px] font-medium text-[#000000]">
                <span>Active Plus Editors ({calcSector})</span>
                <span className="font-mono text-[18px] font-semibold">
                  {teamSeats} seats
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={teamSeats}
                onChange={(e) => setTeamSeats(Number(e.target.value))}
                aria-label="Active Studio Editors Count"
                className="velum-slider"
              />
              <div className="flex justify-between font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000]/70">
                <span>1 solo</span>
                <span>25 pod</span>
                <span>50 dept</span>
                <span>100 org</span>
              </div>
            </div>

            <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
              <div className="p-5 rounded-[16px] bg-[#ffffff] text-[#000000] border border-[#e6e6e6]">
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">Monthly Total</div>
                <div className="font-sans text-[28px] font-semibold tracking-[-0.02em] mt-1">
                  ${monthlyTotal}
                </div>
                <div className="text-[12px] font-light opacity-75 mt-1">unlimited guests free</div>
              </div>
              <div className="p-5 rounded-[16px] bg-[#ffffff] text-[#000000] border border-[#e6e6e6]">
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">Weekly Saved</div>
                <div className="font-sans text-[28px] font-semibold tracking-[-0.02em] text-[#1ea64a] mt-1">
                  {hoursSavedPerWeek} hrs
                </div>
                <div className="text-[12px] font-light opacity-75 mt-1">diagram + retro sync</div>
              </div>
              <div className="p-5 rounded-[16px] bg-[#ffffff] text-[#000000] border border-[#e6e6e6]">
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">Annual Reclaimed</div>
                <div className="font-sans text-[28px] font-semibold tracking-[-0.02em] mt-1">
                  {annualHoursSaved.toLocaleString()}h
                </div>
                <div className="text-[12px] font-light opacity-75 mt-1">across 50 sprint weeks</div>
              </div>
            </div>
          </div>
        </section>

        {/* Verified Enterprise Security & Trust Credentials Anchor (#security) */}
        <section
          id="security"
          data-testid="pricing-security-section"
          className="mt-24 scroll-mt-24"
        >
          <div className="space-y-2 mb-8">
            <p className="figma-eyebrow">Security &amp; Trust Architecture</p>
            <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
              Built for verified enterprise compliance.
            </h2>
            <p className="text-[16px] font-light text-[#666666] dark:text-[#a1a1aa] max-w-2xl">
              Every Calque workspace protects sensitive architecture specs, roadmaps, and board snapshots with verifiable transport encryption, local-first offline vaults, and workspace-level access controls.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-5 space-y-3">
              <div className="w-9 h-9 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center text-[#000000] dark:text-[#ffffff]">
                <TrustCredentialIcon credential="soc2" size={20} />
              </div>
              <div>
                <h3 className="font-sans text-[16px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#ffffff]">
                  SOC 2 Type II Controls
                </h3>
                <p className="text-[13px] font-light leading-[1.5] text-[#666666] dark:text-[#a1a1aa] mt-1">
                  Scoped Firebase Firestore security rules, role-based workspace isolation, and auditable revision checkpoints.
                </p>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-5 space-y-3">
              <div className="w-9 h-9 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center text-[#000000] dark:text-[#ffffff]">
                <TrustCredentialIcon credential="encryption" size={20} />
              </div>
              <div>
                <h3 className="font-sans text-[16px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#ffffff]">
                  TLS 1.3 &amp; AES-256
                </h3>
                <p className="text-[13px] font-light leading-[1.5] text-[#666666] dark:text-[#a1a1aa] mt-1">
                  Encrypted in transit and at rest, with optional passcode-protected guest share links and read-only review modes.
                </p>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-5 space-y-3">
              <div className="w-9 h-9 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center text-[#000000] dark:text-[#ffffff]">
                <TrustCredentialIcon credential="local-first" size={20} />
              </div>
              <div>
                <h3 className="font-sans text-[16px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#ffffff]">
                  Offline-First Vault
                </h3>
                <p className="text-[13px] font-light leading-[1.5] text-[#666666] dark:text-[#a1a1aa] mt-1">
                  Instant IndexedDB persistence keeps drawings safe offline with full .excalidraw, SVG, and PNG portability.
                </p>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-5 space-y-3">
              <div className="w-9 h-9 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center text-[#000000] dark:text-[#ffffff]">
                <TrustCredentialIcon credential="realtime" size={20} />
              </div>
              <div>
                <h3 className="font-sans text-[16px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#ffffff]">
                  Verified Live Sync
                </h3>
                <p className="text-[13px] font-light leading-[1.5] text-[#666666] dark:text-[#a1a1aa] mt-1">
                  Low-latency collaborative cursors, scene presence, and deterministic state merging across Trace, Huddle, and Schema.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Detailed Plan Comparison (Desktop Table >= 960px + Mobile Per-Tier Accordion < 960px) */}
        <div className="mt-20">
          <div className="space-y-2 mb-10">
            <p className="figma-eyebrow">Compare capabilities</p>
            <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
              Detailed Plan Comparison
            </h2>
          </div>

          {/* Desktop 3-Column Comparison Matrix */}
          <div className="hidden min-[960px]:block rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] overflow-hidden">
            <table className="w-full text-left border-collapse text-[15px]">
              <thead>
                <tr className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f]">
                  <th className="py-4 px-6 font-mono text-[12px] uppercase tracking-[0.60px] font-medium">
                    Capability
                  </th>
                  <th className="py-4 px-5 text-center font-mono text-[12px] uppercase tracking-[0.60px] font-medium w-40">
                    Solo
                  </th>
                  <th className="py-4 px-5 text-center font-mono text-[12px] uppercase tracking-[0.60px] font-semibold w-40">
                    Plus
                  </th>
                  <th className="py-4 px-5 text-center font-mono text-[12px] uppercase tracking-[0.60px] font-medium w-40">
                    Team
                  </th>
                </tr>
              </thead>
              <tbody>
                {PRICING_COMPARISON_CATEGORIES.map((cat) => (
                  <React.Fragment key={cat.category}>
                    <tr className="bg-[#f7f7f5]/70 dark:bg-[#1b1b1f]/70 border-y border-[#e6e6e6] dark:border-[#2a2a2e]">
                      <td
                        colSpan={4}
                        className="py-3 px-6 font-mono text-[11px] uppercase tracking-[0.60px] font-medium opacity-75"
                      >
                        {cat.category}
                      </td>
                    </tr>
                    {cat.rows.map((row) => {
                      const teamVal = row.teamValue !== undefined ? row.teamValue : row.plusValue;
                      return (
                        <tr
                          key={row.feature}
                          className="border-b border-[#f1f1f1] dark:border-[#2a2a2e] last:border-b-0 hover:bg-[#f7f7f5]/50 dark:hover:bg-[#1b1b1f]/50 transition-colors"
                        >
                          <td className="py-3.5 px-6 font-light">
                            <span>{row.feature}</span>
                            {row.badge && (
                              <span className="ml-2 inline-block px-2 py-0.5 rounded-[6px] bg-[#f7f7f5] dark:bg-[#26262b] font-mono text-[11px] uppercase tracking-[0.05em]">
                                {row.badge}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-center">
                            {typeof row.freeValue === 'boolean' ? (
                              row.freeValue ? (
                                <span className="figma-checkmark mx-auto" aria-label="Included">✓</span>
                              ) : (
                                <span className="font-mono text-[13px] opacity-35" aria-label="Not included">—</span>
                              )
                            ) : (
                              <span className="font-mono text-[12.5px]">{row.freeValue}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-center">
                            {typeof row.plusValue === 'boolean' ? (
                              row.plusValue ? (
                                <span className="figma-checkmark mx-auto" aria-label="Included">✓</span>
                              ) : (
                                <span className="font-mono text-[13px] opacity-35" aria-label="Not included">—</span>
                              )
                            ) : (
                              <span className="font-mono text-[12.5px] font-medium">{row.plusValue}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-center">
                            {typeof teamVal === 'boolean' ? (
                              teamVal ? (
                                <span className="figma-checkmark mx-auto" aria-label="Included">✓</span>
                              ) : (
                                <span className="font-mono text-[13px] opacity-35" aria-label="Not included">—</span>
                              )
                            ) : (
                              <span className="font-mono text-[12.5px] font-medium">{teamVal}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet (< 960px) Per-Tier Collapsible Accordions (Zero Horizontal Scroll) */}
          <div className="min-[960px]:hidden space-y-5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: 'solo', label: 'Solo ($0)' },
                  { id: 'plus', label: `Plus ($${plusPrice})` },
                  { id: 'team', label: `Team ($${teamPrice})` },
                ] as const
              ).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setMobileCompareTier(tier.id)}
                  className={`min-h-[38px] px-4 rounded-[8px] text-[14px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    mobileCompareTier === tier.id
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#2a2a2e]'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {PRICING_COMPARISON_CATEGORIES.map((cat) => {
                const isOpen = !!openCompareCats[cat.category];
                return (
                  <div
                    key={cat.category}
                    className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenCompareCats((prev) => ({ ...prev, [cat.category]: !isOpen }))
                      }
                      className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="font-mono text-[12px] uppercase tracking-[0.60px] font-medium">
                        {cat.category}
                      </span>
                      <span className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1b1b1f] flex items-center justify-center shrink-0">
                        {isOpen ? <IconMinus size={14} /> : <IconPlus size={14} />}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="divide-y divide-[#f1f1f1] dark:divide-[#2a2a2e] border-t border-[#e6e6e6] dark:border-[#2a2a2e] px-5">
                        {cat.rows.map((row) => {
                          const rawVal =
                            mobileCompareTier === 'solo'
                              ? row.freeValue
                              : mobileCompareTier === 'plus'
                              ? row.plusValue
                              : row.teamValue !== undefined
                              ? row.teamValue
                              : row.plusValue;
                          return (
                            <div
                              key={row.feature}
                              className="py-3 flex items-center justify-between gap-4 text-[14px]"
                            >
                              <span className="font-light">{row.feature}</span>
                              <span className="shrink-0">
                                {typeof rawVal === 'boolean' ? (
                                  rawVal ? (
                                    <span className="figma-checkmark" aria-label="Included">✓</span>
                                  ) : (
                                    <span className="font-mono opacity-35">—</span>
                                  )
                                ) : (
                                  <span className="font-mono text-[12px] font-medium">{rawVal}</span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Signature Lime FAQ Color Block (per Figma pricing page spec) */}
        <section className="mt-24 figma-color-block figma-color-block-bleed figma-block-lime">
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="space-y-2">
              <p className="font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000] opacity-75">
                FAQ · Everything you need to know
              </p>
              <h2 className="font-sans text-[32px] sm:text-[40px] font-semibold tracking-[-0.025em] leading-[1.1] text-[#000000]">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="divide-y divide-black/15 border-y border-black/15">
              {PRICING_FAQ_ITEMS.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={faq.question} className="py-5">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-[18px] font-medium tracking-[-0.015em] text-[#000000]">
                        {faq.question}
                      </span>
                      <span className="w-10 h-10 rounded-full bg-[#ffffff] text-[#000000] flex items-center justify-center shrink-0">
                        {isOpen ? <IconMinus size={16} /> : <IconPlus size={16} />}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-[16px] font-light text-[#000000] leading-[1.5] pr-10">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export function RoadmapMarketingView() {
  const [items, setItems] = useState<RoadmapItem[]>(ROADMAP_ITEMS);
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');

  const handleVote = (id: string) => {
    const alreadyVoted = !!votedIds[id];
    setVotedIds((prev) => ({ ...prev, [id]: !alreadyVoted }));
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, votes: it.votes + (alreadyVoted ? -1 : 1) } : it))
    );
  };

  const filtered = items.filter(
    (it) =>
      it.title.toLowerCase().includes(search.toLowerCase()) ||
      it.description.toLowerCase().includes(search.toLowerCase())
  );

  const columns: {
    key: RoadmapItem['status'];
    title: string;
    subtitle: string;
    dotClass: string;
  }[] = [
    {
      key: 'backlog',
      title: 'Planned',
      subtitle: 'Queued for upcoming cycles',
      dotClass: 'bg-slate-400',
    },
    {
      key: 'in_progress',
      title: 'In Craft',
      subtitle: 'Currently in active engineering',
      dotClass: 'bg-amber-500',
    },
    {
      key: 'shipped',
      title: 'Shipped',
      subtitle: 'Live in Calque Studio today',
      dotClass: 'bg-emerald-500',
    },
  ];

  return (
    <div className="bg-[var(--velum-bg)] text-[var(--velum-ink)] transition-colors">
      <div className="max-w-[1280px] mx-auto pt-12 sm:pt-16 pb-24 px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[var(--velum-border)]">
          <div className="space-y-2.5">
            <p className="text-[12px] font-medium text-[#4f46e5] dark:text-[#818cf8]">
              Public Release Log
            </p>
            <h1 className="figma-display-lg text-[var(--velum-ink)]">
              Product Releases &amp; Roadmap
            </h1>
            <p className="text-[15.5px] text-[var(--velum-ink-muted)] leading-[1.5] max-w-xl">
              Track what has shipped in Calque Studio and upvote the capabilities you want prioritized next.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <IconSearch
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--velum-ink-muted)] pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter capabilities..."
              aria-label="Filter roadmap capabilities"
              className="figma-input w-full pl-10 text-[14px]"
            />
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {columns.map((col) => {
            const colItems = filtered.filter((it) => it.status === col.key);
            return (
              <div
                key={col.key}
                className="rounded-[12px] p-4 bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)] flex flex-col"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--velum-border)]">
                  <div>
                    <div className="flex items-center gap-2 font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)]">
                      <span className={`w-2 h-2 rounded-full ${col.dotClass}`} aria-hidden="true" />
                      <span>{col.title}</span>
                    </div>
                    <p className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
                      {col.subtitle}
                    </p>
                  </div>
                  <span className="font-mono text-[12px] tabular-nums font-medium text-[var(--velum-ink-muted)]">
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colItems.map((item) => {
                    const voted = !!votedIds[item.id];
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-[10px] bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-border)] flex items-start justify-between gap-3 transition-colors hover:border-[var(--velum-border-strong)]"
                      >
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold leading-snug">{item.title}</div>
                          <p className="text-[13px] text-[var(--velum-ink-muted)] mt-1 leading-[1.45]">
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleVote(item.id)}
                          aria-label={`${item.votes} votes — Upvote ${item.title}`}
                          aria-pressed={voted}
                          className={`inline-flex items-center justify-center gap-1 min-h-[30px] px-2.5 rounded-[6px] text-[12px] font-mono tabular-nums font-medium transition-all active:scale-[0.96] cursor-pointer shrink-0 ${
                            voted
                              ? 'bg-[#4f46e5] text-[#ffffff] dark:bg-[#4f46e5]'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] border border-[var(--velum-border)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)]'
                          }`}
                        >
                          <IconUpvote size={11} filled={voted} />
                          <span>{item.votes}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
