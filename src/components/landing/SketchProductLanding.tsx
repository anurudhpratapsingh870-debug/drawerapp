import React, { useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { VelumTemplateId } from '../../data/seedWorkspace';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens } from '../../utils/suiteRouting';
import { HeroInteractiveCanvas } from '../HeroInteractiveCanvas';
import { IconArrowRight, IconCheck, IconComment, IconLayers, IconPen, VelumStudioEmblem } from '../icons/VelumIcons';
import { RealAppIcon } from '../icons/TrustEcosystemIcons';
import { EditorialShowcaseMedia } from '../illustrations/EditorialShowcaseMedia';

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
  swatch: string;
}[] = [
  {
    id: 'blank',
    title: 'Blank Sketch Sheet',
    subtitle: 'Open a clean rough-ink canvas with full palette swatches and hachure tools.',
    meta: 'FREEHAND · WIREFRAMES',
    swatch: '#c5b0f4',
  },
  {
    id: 'wireframe',
    title: 'Product UI Wireframe',
    subtitle: 'Low-fidelity navigation, KPI row, and interactive interface layout ready to refine.',
    meta: 'PRODUCT · UX FLOW',
    swatch: '#dceeb1',
  },
  {
    id: 'floorplan',
    title: 'Spatial Studio Floorplan',
    subtitle: 'Architectural room layout with hand-drawn walls, doors, and callout annotations.',
    meta: 'SPATIAL · LAYOUT',
    swatch: '#f4ecd6',
  },
  {
    id: 'architecture',
    title: 'Hand-Drawn System Sketch',
    subtitle: 'Explain complex engineering topologies with approachable whiteboard clarity.',
    meta: 'DIAGRAM · PITCH',
    swatch: '#c8e6cd',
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
    <main className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (Monochrome Editorial White Canvas + Live Interactive Canvas)
       * --------------------------------------------------------------------- */}
      <section className="pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="max-w-4xl space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <VelumStudioEmblem app="sketch" size={24} />
              <p className="figma-eyebrow">
                Calque Trace · Hand-Drawn Visual Whiteboard
              </p>
            </div>
            <h1 className="figma-display-xl text-[#000000] dark:text-[#ffffff]">
              Online{' '}
              <span
                className="inline-block px-4 py-0.5 rounded-[16px] bg-[#c5b0f4] text-[#000000]"
                style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}
              >
                Whiteboarding
              </span>{' '}
              made effortless.
            </h1>
            <p className="text-[18px] sm:text-[20px] font-light leading-[1.4] tracking-[-0.14px] text-[#000000] dark:text-[#ffffff] max-w-2xl">
              Draft wireframes, rough flows, and annotated reviews with authentic hand-drawn strokes, hachure fills, and threaded comments—synced across your Calque workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                data-testid="sketch-hero-start-btn"
                onClick={() => onLaunchSketch('default')}
                className="figma-btn figma-btn-primary figma-cta-responsive"
              >
                <span>Start Drawing in Trace</span>
                <IconArrowRight size={16} />
              </button>
              <button
                type="button"
                data-testid="sketch-hero-files-btn"
                onClick={() => onNavigate('workspace', { workspaceLens: 'sketch' })}
                className="figma-btn figma-btn-secondary figma-cta-responsive"
              >
                Open Trace Files
              </button>
            </div>

            <div
              data-testid="sketch-real-app-strip"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-mono uppercase tracking-[0.06em] text-[#666666] dark:text-[#a1a1aa]"
            >
              <span className="opacity-70">Works cleanly with</span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="excalidraw" size={14} />
                .excalidraw
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="notion" size={14} />
                Notion
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="github" size={14} />
                GitHub PRs
              </span>
            </div>
          </div>

          {/* LIVE INTERACTIVE SKETCH PLAYGROUND */}
          <div id="sketch-playground" className="mt-14 scroll-mt-20">
            <HeroInteractiveCanvas
              theme={theme}
              onOpenFullEditor={(mode) => onLaunchSketch(mode)}
              onSketchChange={onHeroSketchChange}
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. DEEP SKETCH CAPABILITIES — Lilac Color Block + Lime Color Block
       *    (Separated by white canvas breathing room)
       * --------------------------------------------------------------------- */}
      <section id="sketch-features" className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24 space-y-20 scroll-mt-20">
        {/* Lilac Color Block: Rough-Ink & Fill Engine */}
        <div className="figma-color-block figma-color-block-bleed figma-block-lilac grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000] opacity-75">
              01 — Rough-Ink &amp; Fill Engine
            </p>
            <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] tracking-[-0.025em] text-[#000000]">
              Switch from architectural lines to expressive hand-drawn sketches in one click.
            </h2>
            <p className="text-[17px] font-light leading-[1.45] tracking-[-0.14px] text-[#000000]">
              Dial in stroke weight, sloppiness, corner roundness, and hachure patterns from the slim floating style inspector without leaving your canvas.
            </p>
          </div>

          <div className="lg:col-span-7 rounded-[24px] bg-[#ffffff] text-[#000000] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1.5 flex-wrap">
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
                    className={`min-h-[36px] px-4 rounded-[50px] text-[13px] font-medium cursor-pointer transition-colors ${
                      sampleRoughness === item.id
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'bg-[#f7f7f5] text-[#000000] hover:bg-[#ebebea]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5 flex-wrap">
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
                    className={`min-h-[36px] px-3.5 rounded-[50px] text-[13px] font-medium cursor-pointer transition-colors ${
                      sampleFill === item.id
                        ? 'bg-[#000000] text-[#ffffff]'
                        : 'bg-[#ffffff] text-[#000000] border border-[#e6e6e6] hover:bg-[#f7f7f5]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <svg viewBox="0 0 460 116" className="w-full h-[120px]" aria-label="Interactive stroke style specimen">
              <defs>
                <pattern id="specHachure" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
                  <line x1="0" y1="0" x2="0" y2="7" stroke="#000000" strokeWidth="1.2" strokeOpacity="0.28" />
                </pattern>
                <pattern id="specCross" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
                  <line x1="0" y1="0" x2="0" y2="7" stroke="#000000" strokeWidth="1.1" strokeOpacity="0.24" />
                  <line x1="0" y1="0" x2="7" y2="0" stroke="#000000" strokeWidth="1.1" strokeOpacity="0.24" />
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
                      : '#c5b0f4'
                  }
                  stroke="#000000"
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
                        : '#c5b0f4'
                    }
                    stroke="#000000"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M25 22 Q232 17 435 16 Q433 60 436 96 Q228 99 24 100 Q26 56 25 22 Z"
                    fill="none"
                    stroke="#000000"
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
                        : '#c5b0f4'
                    }
                    stroke="#000000"
                    strokeWidth="2.1"
                  />
                  <path
                    d="M24 26 Q180 14 438 17 Q432 62 438 99 Q240 94 22 101 Q28 56 24 26 Z"
                    fill="none"
                    stroke="#000000"
                    strokeWidth="1.35"
                    strokeOpacity="0.7"
                  />
                </>
              )}
              <text
                x="230"
                y="64"
                textAnchor="middle"
                className="fill-[#000000] text-[20px]"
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

        {/* Lime Color Block: Editorial Sketch Showcase + Comments & Local Vault */}
        <div className="figma-color-block figma-color-block-bleed figma-block-lime grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <EditorialShowcaseMedia variant="sketch" />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-[24px] bg-[#ffffff] text-[#000000] p-6 sm:p-7 space-y-3.5">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] opacity-75">
                <IconComment size={15} />
                <span>02 — Threaded Canvas Comments</span>
              </div>
              <h3 className="font-sans text-[22px] sm:text-[24px] font-semibold leading-[1.28] tracking-[-0.02em]">
                Pin feedback directly onto shapes and resolve threads in place.
              </h3>
              <p className="text-[15.5px] font-light leading-[1.45] tracking-[-0.14px]">
                Keep design reviews attached to exact canvas coordinates with unread filters, reply threads, and Firestore cloud persistence.
              </p>
            </div>

            <div className="rounded-[24px] bg-[#ffffff] text-[#000000] p-6 sm:p-7 space-y-3.5">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] opacity-75">
                <IconLayers size={15} />
                <span>03 — Local Vault + Cloud Sync</span>
              </div>
              <h3 className="font-sans text-[22px] sm:text-[24px] font-semibold leading-[1.28] tracking-[-0.02em]">
                Instant offline drafting with one-click SVG, PNG &amp; JSON export.
              </h3>
              <ul className="space-y-2 text-[14.5px] font-light pt-1">
                <li className="flex items-center gap-2.5">
                  <span className="figma-checkmark" aria-hidden="true">✓</span>
                  <span>Multi-page sketchbooks and presentation frames</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="figma-checkmark" aria-hidden="true">✓</span>
                  <span>Import &amp; export .excalidraw files seamlessly</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. SKETCH STARTER TEMPLATES (White Canvas + #f7f7f5 Template Cards)
       * --------------------------------------------------------------------- */}
      <section
        id="sketch-templates"
        className="border-t border-[#e6e6e6] dark:border-[#2a2a2e] py-20 lg:py-24 scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-3 max-w-xl">
              <p className="figma-eyebrow">Start fast</p>
              <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
                Launch straight into a Trace template.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'sketch' })}
              className="figma-btn figma-btn-secondary"
            >
              <span>Browse all Trace files</span>
              <IconArrowRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {SKETCH_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`sketch-template-card-${tpl.id}`}
                onClick={() => onLaunchSketchTemplate(tpl.id, tpl.title)}
                className="figma-template-card text-left flex flex-col justify-between gap-5 cursor-pointer group"
              >
                <div className="space-y-3">
                  <div
                    className="h-24 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 flex items-end justify-between"
                    style={{ backgroundColor: tpl.swatch }}
                  >
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#000000] opacity-75">
                      {tpl.meta}
                    </span>
                    <IconPen size={14} className="text-[#000000]" />
                  </div>
                  <div className="font-sans text-[18px] font-semibold tracking-[-0.015em]">
                    {tpl.title}
                  </div>
                  <p className="text-[14.5px] font-light leading-[1.45] opacity-85">
                    {tpl.subtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[14px] font-medium">
                  <span>Open in Trace</span>
                  <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
