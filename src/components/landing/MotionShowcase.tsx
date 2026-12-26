import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, MousePointer2 } from 'lucide-react';
import type { SubAppId } from '../../types/excalidraw';
import { SUB_APP_DEFINITIONS, SUB_APP_ORDER } from '../../utils/subAppEngine';
import { HdStudioBadge } from '../icons/HdUiIcons';
import { cn } from '../../utils/cn';
import { playTactileSound } from '../../utils/tactileSound';
import { LiveStudioPreview, type LiveStudioPreviewKey } from './LiveStudioPreview';

export const CALQUE_EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];

export type ShowcaseAuraVariant = 'indigo' | 'lime' | 'coral' | 'sky' | 'aurora' | 'none';

export const REAL_STUDIO_SCREENSHOTS: Record<
  SubAppId | 'workspace' | 'ai',
  { src: string; alt: string; title: string; routeLabel: string; aura: ShowcaseAuraVariant; previewKey: LiveStudioPreviewKey }
> = {
  sketch: {
    src: '/assets/showcase/studio-trace.jpg',
    alt: 'Calque Trace live whiteboard canvas showing an Impact vs. Effort matrix with clean floating toolbar',
    title: 'Calque Trace · Impact vs. Effort Matrix',
    routeLabel: 'calque.app/app/sketch',
    aura: 'lime',
    previewKey: 'sketch',
  },
  workshop: {
    src: '/assets/showcase/studio-huddle.jpg',
    alt: 'Calque Huddle live facilitation board showing Sprint Retrospective sticky note clusters and action owners',
    title: 'Calque Huddle · Sprint Retrospective',
    routeLabel: 'calque.app/app/workshop',
    aura: 'indigo',
    previewKey: 'workshop',
  },
  architect: {
    src: '/assets/showcase/studio-schema.jpg',
    alt: 'Calque Schema live architecture canvas with interactive orders ERD table and cloud topology nodes',
    title: 'Calque Schema · Cloud Topology & ERD',
    routeLabel: 'calque.app/app/architect',
    aura: 'coral',
    previewKey: 'architect',
  },
  plan: {
    src: '/assets/showcase/studio-plan.jpg',
    alt: 'Calque Plan live Gantt roadmap showing Sprint 13 to 18 timelines, dependency arrows, and team capacity',
    title: 'Calque Plan · Q3 Billing Roadmap',
    routeLabel: 'calque.app/app/plan',
    aura: 'lime',
    previewKey: 'plan',
  },
  frame: {
    src: '/assets/showcase/studio-frame.jpg',
    alt: 'Calque Frame live UI artboards studio with mobile sign-in, dashboard screens, and Dev Inspector',
    title: 'Calque Frame · Mobile UI & Dev Inspect',
    routeLabel: 'calque.app/app/frame',
    aura: 'indigo',
    previewKey: 'frame',
  },
  flow: {
    src: '/assets/showcase/studio-flow.jpg',
    alt: 'Calque Flow live runbook and SOP studio with role responsibility matrix and ordered procedure steps',
    title: 'Calque Flow · Process SOP & Runbook',
    routeLabel: 'calque.app/app/flow',
    aura: 'sky',
    previewKey: 'flow',
  },
  atlas: {
    src: '/assets/showcase/studio-atlas.jpg',
    alt: 'Calque Atlas live strategy hierarchy showing Tier-1 and Tier-2 connected capability nodes',
    title: 'Calque Atlas · Q4 Strategy Map',
    routeLabel: 'calque.app/app/atlas',
    aura: 'coral',
    previewKey: 'atlas',
  },
  deck: {
    src: '/assets/showcase/studio-deck.jpg',
    alt: 'Calque Deck live presentation studio with synchronized slide rail and inspector panel',
    title: 'Calque Deck · Live Architecture Deck',
    routeLabel: 'calque.app/app/deck',
    aura: 'indigo',
    previewKey: 'deck',
  },
  workspace: {
    src: '/assets/showcase/workspace-home.jpg',
    alt: 'Calque Workspace Home showing Recents grid with live diagram thumbnails, folders, and solid HD studio badges',
    title: 'Calque Workspace · Recents',
    routeLabel: 'calque.app/app/home',
    aura: 'aurora',
    previewKey: 'workspace',
  },
  ai: {
    src: '/assets/showcase/workspace-ai.jpg',
    alt: 'Calque AI Workspace showing the centered composer card with provider status pill and starter workflows',
    title: 'Calque AI Workspace',
    routeLabel: 'calque.app/app/ai',
    aura: 'indigo',
    previewKey: 'ai',
  },
};

export function RevealSection({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.45, delay, ease: CALQUE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FloatingCollaboratorPill({
  label,
  colorVar = 'var(--velum-accent-brand)',
  className = '',
  driftX = 14,
  driftY = -8,
  duration = 5.5,
}: {
  label: string;
  colorVar?: string;
  className?: string;
  driftX?: number;
  driftY?: number;
  duration?: number;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      animate={
        prefersReduced
          ? undefined
          : {
              x: [0, driftX, 0],
              y: [0, driftY, 0],
            }
      }
      transition={{
        duration,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      className={cn(
        'pointer-events-none select-none inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white shadow-[0_6px_18px_rgba(16,24,40,0.20)]',
        className
      )}
      style={{ backgroundColor: colorVar }}
    >
      <MousePointer2 className="size-3 fill-current" strokeWidth={2} />
      <span>{label}</span>
    </motion.div>
  );
}

export function ProductWindowFrame({
  src,
  alt,
  title,
  routeLabel,
  studioIcon,
  previewKey,
  aura = 'indigo',
  badgeLabel,
  className = '',
  imgClassName = '',
  aspectClass = 'aspect-[16/10]',
  floatingSlot,
}: {
  src?: string;
  alt: string;
  title?: string;
  routeLabel?: string;
  studioIcon?: SubAppId;
  previewKey?: LiveStudioPreviewKey;
  aura?: ShowcaseAuraVariant;
  badgeLabel?: string;
  className?: string;
  imgClassName?: string;
  aspectClass?: string;
  floatingSlot?: React.ReactNode;
}) {
  const resolvedPreviewKey: LiveStudioPreviewKey | undefined = previewKey || studioIcon;
  const auraClass =
    aura === 'lime'
      ? 'calque-aura-frame calque-aura-lime'
      : aura === 'coral'
        ? 'calque-aura-frame calque-aura-coral'
        : aura === 'sky'
          ? 'calque-aura-frame calque-aura-sky'
          : aura === 'aurora'
            ? 'calque-aura-frame calque-aura-aurora'
            : aura === 'indigo'
              ? 'calque-aura-frame calque-aura-indigo'
              : '';

  const innerWindow = (
    <div className="relative rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[0_18px_46px_-14px_rgba(16,24,40,0.18),0_2px_6px_rgba(16,24,40,0.06)] overflow-hidden">
      {/* Crisp subtle window chrome bar */}
      <div className="h-8 px-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[var(--velum-border-strong)]" />
          <span className="size-2.5 rounded-full bg-[var(--velum-border-strong)]" />
          <span className="size-2.5 rounded-full bg-[var(--velum-border-strong)]" />
        </div>
        <div className="inline-flex items-center gap-1.5 min-w-0 text-[11px] font-medium text-[var(--velum-ink-secondary)]">
          {studioIcon && <HdStudioBadge appType={studioIcon} size={13} />}
          <span className="truncate">{title || routeLabel || 'Calque Studio'}</span>
        </div>
        <div className="shrink-0 flex items-center gap-1.5">
          {badgeLabel ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--velum-ink-secondary)]">
              <span className="size-1.5 rounded-full bg-[var(--velum-success)]" aria-hidden="true" />
              {badgeLabel}
            </span>
          ) : (
            <span className="w-8" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Crisp live React + SVG stage preview (falls back to raster image only if no previewKey) */}
      <div className={cn('relative w-full overflow-hidden bg-[var(--velum-surface)]', aspectClass)}>
        {resolvedPreviewKey ? (
          <div className="w-full h-full" role="img" aria-label={alt}>
            <LiveStudioPreview previewKey={resolvedPreviewKey} />
          </div>
        ) : src ? (
          <img
            src={src}
            alt={alt}
            loading="eager"
            decoding="sync"
            className={cn(
              'w-full h-full object-cover object-top transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.01]',
              imgClassName
            )}
          />
        ) : null}
      </div>
    </div>
  );

  if (aura === 'none') {
    return (
      <div className={cn('relative group', className)}>
        {innerWindow}
        {floatingSlot}
      </div>
    );
  }

  return (
    <div className={cn(auraClass, 'group p-3 sm:p-5', className)}>
      {aura === 'aurora' && (
        <div
          aria-hidden="true"
          className="calque-aurora-orb pointer-events-none absolute -inset-12 bg-[radial-gradient(circle_at_25%_20%,rgba(167,139,250,0.35),transparent_48%),radial-gradient(circle_at_80%_75%,rgba(251,146,60,0.30),transparent_46%)]"
        />
      )}
      <div className="relative z-[1]">{innerWindow}</div>
      {floatingSlot}
    </div>
  );
}

export function HeroProductSwitcher({
  activeApp,
  onSelectApp,
  onLaunchSubApp,
}: {
  activeApp: SubAppId;
  onSelectApp: (app: SubAppId) => void;
  onLaunchSubApp: (app: SubAppId) => void;
}) {
  const prefersReduced = useReducedMotion();
  const meta = REAL_STUDIO_SCREENSHOTS[activeApp];
  const def = SUB_APP_DEFINITIONS[activeApp];

  return (
    <div data-testid="suite-hero-stage" className="space-y-3">
      {/* Real Studio Switcher Tabs using approved solid HD badges */}
      <div
        role="tablist"
        aria-label="Preview all 8 Calque studios"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
      >
        {SUB_APP_ORDER.map((appId) => {
          const itemDef = SUB_APP_DEFINITIONS[appId];
          const selected = activeApp === appId;
          return (
            <button
              key={appId}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`suite-hero-tab-${appId}`}
              onClick={() => {
                if (!selected) playTactileSound('nav');
                onSelectApp(appId);
              }}
              className={cn(
                'h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
                selected
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold border border-[var(--velum-border-strong)] shadow-[0_2px_8px_rgba(16,24,40,0.08)]'
                  : 'bg-transparent text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] border border-transparent font-medium'
              )}
            >
              <HdStudioBadge appType={appId} size={15} />
              <span>{itemDef.name}</span>
            </button>
          );
        })}
      </div>

      {/* Luminous Animated Real-Product Screenshot Stage */}
      <div className="relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeApp}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.985, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.99, y: -4 }}
            transition={{ duration: 0.24, ease: CALQUE_EASE }}
          >
            <ProductWindowFrame
              src={meta.src}
              alt={meta.alt}
              title={meta.title}
              studioIcon={activeApp}
              aura={meta.aura}
              badgeLabel="Live Studio"
              floatingSlot={
                <>
                  <FloatingCollaboratorPill
                    label="Maya"
                    colorVar="var(--badge-violet)"
                    className="hidden sm:inline-flex absolute bottom-9 right-8 z-[2]"
                    driftX={-12}
                    driftY={-8}
                    duration={5.8}
                  />
                  <FloatingCollaboratorPill
                    label="Alex"
                    colorVar="var(--badge-emerald)"
                    className="hidden sm:inline-flex absolute bottom-9 left-8 z-[2]"
                    driftX={10}
                    driftY={-6}
                    duration={6.6}
                  />
                </>
              }
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Subtle caption + direct studio launch link */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12.5px]">
        <span className="text-[var(--velum-ink-secondary)]">
          <strong className="font-semibold text-[var(--velum-ink)]">{def.fullName}</strong> — {def.shortTagline}
        </span>
        <button
          type="button"
          data-testid="suite-hero-stage-launch"
          onClick={() => {
            playTactileSound('click');
            onLaunchSubApp(activeApp);
          }}
          className="inline-flex items-center gap-1 font-semibold text-[var(--velum-ink)] hover:text-[var(--velum-accent-brand)] cursor-pointer transition-colors group"
        >
          <span>Open {def.name}</span>
          <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
