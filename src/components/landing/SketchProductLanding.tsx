import React, { useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { VelumTemplateId } from '../../data/seedWorkspace';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens } from '../../utils/suiteRouting';
import { HeroInteractiveCanvas } from '../HeroInteractiveCanvas';
import { IconArrowRight, IconCheck, IconComment, IconLayers, IconPen } from '../icons/VelumIcons';

interface SketchProductLandingProps {
  theme: 'light' | 'dark';
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
  onLaunchSketch: (mode?: 'default' | 'ai-diagram' | 'wireframe-code') => void;
  onLaunchSketchTemplate: (template: VelumTemplateId, title: string) => void;
  onHeroSketchChange?: (elements: ExcalidrawElement[], isModified: boolean) => void;
}

const SKETCH_TEMPLATES: {
  id: VelumTemplateId;
  title: string;
  subtitle: string;
  meta: string;
}[] = [
  {
    id: 'blank',
    title: 'Blank Sketch Sheet',
    subtitle: 'Open a clean rough-ink canvas with full palette swatches and hachure tools.',
    meta: 'Freehand · Wireframes',
  },
  {
    id: 'wireframe',
    title: 'Product UI Wireframe',
    subtitle: 'Low-fidelity navigation, KPI row, and interactive interface layout ready to refine.',
    meta: 'Product · UX Flow',
  },
  {
    id: 'floorplan',
    title: 'Spatial Studio Floorplan',
    subtitle: 'Architectural room layout with hand-drawn walls, doors, and callout annotations.',
    meta: 'Spatial · Layout',
  },
  {
    id: 'architecture',
    title: 'Hand-Drawn System Sketch',
    subtitle: 'Explain complex engineering topologies with approachable whiteboard clarity.',
    meta: 'Diagram · Pitch',
  },
];

export function SketchProductLanding({
  theme,
  onNavigate,
  onLaunchSketch,
  onLaunchSketchTemplate,
  onHeroSketchChange,
}: SketchProductLandingProps) {
  const [sampleRoughness, setSampleRoughness] = useState<'clean' | 'artist' | 'cartoonist'>('artist');
  const [sampleFill, setSampleFill] = useState<'hachure' | 'cross-hatch' | 'solid'>('hachure');

  return (
    <main className="bg-[var(--velum-bg)] text-[var(--velum-ink)]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (Excalidraw Plus-inspired luminous whiteboarding hero)
       * --------------------------------------------------------------------- */}
      <section className="bg-white dark:bg-[#0e1014] border-b border-[var(--velum-border)] pt-14 pb-16 lg:pt-20 lg:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <p className="text-[13px] font-medium text-[var(--velum-ink-secondary)]">
              Velum Sketch · Hand-Drawn Visual Whiteboard
            </p>
            <h1 className="font-display font-bold tracking-[-0.03em] text-[var(--velum-ink)] text-[clamp(2.35rem,4.5vw,3.9rem)] leading-[1.08]">
              Online{' '}
              <span
                className="inline-block px-3 py-0.5 rounded-[10px] bg-[#d3f9d8] dark:bg-[#2f9e44]/25 text-[#111827] dark:text-[#b2f2bb]"
                style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}
              >
                Whiteboarding
              </span>{' '}
              made effortless
            </h1>
            <p className="text-[16.5px] leading-[1.6] text-[var(--velum-ink-secondary)] max-w-xl mx-auto">
              Sketch wireframes, rough flows, and annotated reviews with authentic hand-drawn strokes, hachure fills, and threaded comments—synced across your Velum workspace.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                data-testid="sketch-hero-start-btn"
                onClick={() => onLaunchSketch('default')}
                className="h-11 px-6 rounded-[10px] bg-[#6965db] hover:bg-[#5854c7] text-white text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>Start Sketching</span>
                <IconArrowRight size={15} />
              </button>
              <button
                type="button"
                data-testid="sketch-hero-files-btn"
                onClick={() => onNavigate('workspace', { workspaceLens: 'sketch' })}
                className="h-11 px-5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[14px] font-semibold text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Open Sketch Files
              </button>
            </div>
          </div>

          {/* LIVE INTERACTIVE SKETCH PLAYGROUND */}
          <div id="sketch-playground" className="mt-12 scroll-mt-20">
            <HeroInteractiveCanvas
              theme={theme}
              onOpenFullEditor={(mode) => onLaunchSketch(mode)}
              onSketchChange={onHeroSketchChange}
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. DEEP SKETCH CAPABILITIES (Asymmetric Bento + Live Ink Specimen)
       * --------------------------------------------------------------------- */}
      <section id="sketch-features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-12 scroll-mt-20">
        <div className="max-w-2xl space-y-3">
          <p className="text-[13px] font-medium text-[#6965db]">Crafted for tactile speed</p>
          <h2 className="font-display font-bold text-[clamp(1.75rem,2.8vw,2.55rem)] leading-[1.12] tracking-[-0.025em] text-[var(--velum-ink)]">
            Every drawing control within arm’s reach.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive Stroke & Fill Texture Specimen (col-span-7) */}
          <div className="lg:col-span-7 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-7 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <div className="text-[12.5px] font-semibold text-[#6965db]">
                01. Rough-Ink &amp; Fill Engine
              </div>
              <h3 className="font-display text-[20px] font-bold text-[var(--velum-ink)]">
                Switch from architectural lines to expressive hand-drawn sketches in one click.
              </h3>
              <p className="text-[14.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
                Dial in stroke weight, sloppiness, corner roundness, and hachure patterns from the slim floating style inspector without leaving your canvas.
              </p>
            </div>

            <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-bg)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)]">
                  {(
                    [
                      { id: 'clean', label: 'Architect' },
                      { id: 'artist', label: 'Artist' },
                      { id: 'cartoonist', label: 'Cartoonist' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`sketch-spec-rough-${item.id}`}
                      onClick={() => setSampleRoughness(item.id)}
                      className={`h-7 px-3 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors ${
                        sampleRoughness === item.id
                          ? 'bg-[#6965db] text-white'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[var(--velum-surface)] border border-[var(--velum-border)]">
                  {(
                    [
                      { id: 'hachure', label: 'Hachure' },
                      { id: 'cross-hatch', label: 'Cross-hatch' },
                      { id: 'solid', label: 'Solid' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`sketch-spec-fill-${item.id}`}
                      onClick={() => setSampleFill(item.id)}
                      className={`h-7 px-2.5 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors ${
                        sampleFill === item.id
                          ? 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <svg viewBox="0 0 460 116" className="w-full h-[110px]" aria-label="Interactive stroke style specimen">
                <defs>
                  <pattern id="specHachure" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
                    <line x1="0" y1="0" x2="0" y2="7" stroke="#6965db" strokeWidth="1.2" strokeOpacity="0.4" />
                  </pattern>
                  <pattern id="specCross" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
                    <line x1="0" y1="0" x2="0" y2="7" stroke="#6965db" strokeWidth="1.1" strokeOpacity="0.35" />
                    <line x1="0" y1="0" x2="7" y2="0" stroke="#6965db" strokeWidth="1.1" strokeOpacity="0.35" />
                  </pattern>
                </defs>
                {sampleRoughness === 'clean' && (
                  <rect
                    x="24"
                    y="16"
                    width="412"
                    height="84"
                    rx="12"
                    fill={
                      sampleFill === 'hachure'
                        ? 'url(#specHachure)'
                        : sampleFill === 'cross-hatch'
                        ? 'url(#specCross)'
                        : 'rgba(105, 101, 219, 0.16)'
                    }
                    stroke="#6965db"
                    strokeWidth="2"
                  />
                )}
                {sampleRoughness === 'artist' && (
                  <>
                    <path
                      d="M28 18 Q230 13 432 19 Q438 58 434 98 Q230 103 26 97 Q21 58 28 18 Z"
                      fill={
                        sampleFill === 'hachure'
                          ? 'url(#specHachure)'
                          : sampleFill === 'cross-hatch'
                          ? 'url(#specCross)'
                          : 'rgba(105, 101, 219, 0.16)'
                      }
                      stroke="#6965db"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M25 22 Q232 17 435 16 Q433 60 436 96 Q228 99 24 100 Q26 56 25 22 Z"
                      fill="none"
                      stroke="#6965db"
                      strokeWidth="1.2"
                      strokeOpacity="0.65"
                    />
                  </>
                )}
                {sampleRoughness === 'cartoonist' && (
                  <>
                    <path
                      d="M30 20 Q150 10 260 22 Q360 12 434 22 Q440 58 430 96 Q310 106 180 94 Q90 104 26 95 Q18 58 30 20 Z"
                      fill={
                        sampleFill === 'hachure'
                          ? 'url(#specHachure)'
                          : sampleFill === 'cross-hatch'
                          ? 'url(#specCross)'
                          : 'rgba(105, 101, 219, 0.16)'
                      }
                      stroke="#6965db"
                      strokeWidth="2.1"
                    />
                    <path
                      d="M24 26 Q180 14 438 17 Q432 62 438 99 Q240 94 22 101 Q28 56 24 26 Z"
                      fill="none"
                      stroke="#6965db"
                      strokeWidth="1.35"
                      strokeOpacity="0.7"
                    />
                  </>
                )}
                <text
                  x="230"
                  y="64"
                  textAnchor="middle"
                  className="fill-[#1e1e1e] dark:fill-[#f3f4f6] text-[19px]"
                  style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}
                >
                  {sampleRoughness === 'clean'
                    ? 'Crisp Architectural Geometry'
                    : sampleRoughness === 'artist'
                    ? 'Organic Hand-Drawn Ink'
                    : 'Expressive Sketchbook Linework'}
                </text>
              </svg>
            </div>
          </div>

          {/* Right Stacked Features (col-span-5) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-3 flex-1">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#6965db]">
                <IconComment size={15} />
                <span>02. Threaded Canvas Comments</span>
              </div>
              <h3 className="font-display text-[18px] font-bold text-[var(--velum-ink)]">
                Pin feedback directly onto shapes and resolve threads in place.
              </h3>
              <p className="text-[14px] text-[var(--velum-ink-secondary)] leading-relaxed">
                Keep design reviews attached to exact canvas coordinates with unread filters, reply threads, and Firestore cloud persistence.
              </p>
            </div>

            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-3 flex-1">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#6965db]">
                <IconLayers size={15} />
                <span>03. Local Vault + Cloud Sync</span>
              </div>
              <h3 className="font-display text-[18px] font-bold text-[var(--velum-ink)]">
                Instant offline drafting with one-click SVG, PNG &amp; JSON export.
              </h3>
              <ul className="space-y-1.5 text-[13.5px] text-[var(--velum-ink-secondary)] pt-1">
                <li className="flex items-center gap-2">
                  <IconCheck size={14} className="text-[#6965db] shrink-0" />
                  <span>Multi-page sketchbooks and presentation frames</span>
                </li>
                <li className="flex items-center gap-2">
                  <IconCheck size={14} className="text-[#6965db] shrink-0" />
                  <span>Import &amp; export .excalidraw files seamlessly</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. SKETCH STARTER TEMPLATES
       * --------------------------------------------------------------------- */}
      <section
        id="sketch-templates"
        className="border-t border-[var(--velum-border)] bg-[var(--velum-surface)] py-20 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-[13px] font-medium text-[#6965db]">Start fast</p>
              <h2 className="font-display font-bold text-[clamp(1.65rem,2.5vw,2.3rem)] tracking-[-0.024em] text-[var(--velum-ink)]">
                Launch straight into a Sketch template.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'sketch' })}
              className="text-[13.5px] font-semibold text-[#6965db] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Browse all Sketch files</span>
              <IconArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SKETCH_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`sketch-template-card-${tpl.id}`}
                onClick={() => onLaunchSketchTemplate(tpl.id, tpl.title)}
                className="text-left rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-bg)] hover:border-[#6965db]/60 p-5 flex flex-col justify-between gap-5 transition-colors cursor-pointer group"
              >
                <div className="space-y-2">
                  <div className="text-[12px] text-[var(--velum-ink-muted)]">{tpl.meta}</div>
                  <div className="font-display text-[16.5px] font-bold text-[var(--velum-ink)] group-hover:text-[#6965db] transition-colors">
                    {tpl.title}
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[var(--velum-ink-secondary)]">
                    {tpl.subtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#6965db]">
                  <IconPen size={13} />
                  <span>Open in Sketch</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
