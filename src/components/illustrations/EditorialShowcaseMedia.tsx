import React, { useState } from 'react';
import suiteCollageImg from '../../assets/images/velum_suite_collage_1797238887230.jpg';
import sketchShowcaseImg from '../../assets/images/velum_sketch_showcase_1797238891374.jpg';
import workshopShowcaseImg from '../../assets/images/velum_workshop_showcase_1797238886558.jpg';
import architectShowcaseImg from '../../assets/images/velum_architect_showcase_1797238889398.jpg';
import { VelumSketchArtwork, VelumSketchVariant } from '../VelumSketchArtwork';

export type EditorialShowcaseVariant = 'suite' | 'sketch' | 'workshop' | 'architect';

interface ShowcaseMeta {
  src: string;
  alt: string;
  captionLeft: string;
  captionRight: string;
  fallbackVariant: VelumSketchVariant;
  aspectClass: string;
}

const SHOWCASE_CATALOG: Record<EditorialShowcaseVariant, ShowcaseMeta> = {
  suite: {
    src: suiteCollageImg,
    alt: 'Calque Suite editorial ink and pastel collage illustrating hand-drawn wireframes, workshop sticky clusters, and cloud system architecture nodes',
    captionLeft: 'CALQUE EDITORIAL VISUAL LANGUAGE · INK + PASTEL',
    captionRight: 'TRACE · HUDDLE · SCHEMA',
    fallbackVariant: 'atelier',
    aspectClass: 'aspect-[16/9]',
  },
  sketch: {
    src: sketchShowcaseImg,
    alt: 'Calque Trace hand-drawn fineliner pen wireframe and flowchart illustration with flat lime and lilac pastel highlighter fills',
    captionLeft: 'CALQUE TRACE · HAND-DRAWN FINELINER',
    captionRight: 'ROUGHNESS 1.5 · HACHURE',
    fallbackVariant: 'atelier',
    aspectClass: 'aspect-[4/3]',
  },
  workshop: {
    src: workshopShowcaseImg,
    alt: 'Calque Huddle overhead flat editorial illustration of pastel sticky note clusters, dot-voting circles, ink stars, and live collaborator cursors',
    captionLeft: 'CALQUE HUDDLE · LIVE FACILITATION',
    captionRight: 'CLUSTERS · DOT VOTING',
    fallbackVariant: 'collab',
    aspectClass: 'aspect-[4/3]',
  },
  architect: {
    src: architectShowcaseImg,
    alt: 'Calque Schema precision technical ink cloud topology and database cylinder diagram with flat coral, mint, cream, and deep navy fills',
    captionLeft: 'CALQUE SCHEMA · SYSTEM TOPOLOGY',
    captionRight: 'ORTHOGONAL · ERD SYNC',
    fallbackVariant: 'synthesis',
    aspectClass: 'aspect-[4/3]',
  },
};

export function EditorialShowcaseMedia({
  variant,
  captionLeft,
  captionRight,
  eager = false,
  className = '',
  showFooter = true,
}: {
  variant: EditorialShowcaseVariant;
  captionLeft?: string;
  captionRight?: string;
  eager?: boolean;
  className?: string;
  showFooter?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const meta = SHOWCASE_CATALOG[variant];

  return (
    <figure
      data-testid={`editorial-showcase-${variant}`}
      className={`rounded-[12px] bg-[#ffffff] border border-[#000000]/12 overflow-hidden flex flex-col ${className}`}
    >
      <div className={`relative w-full ${meta.aspectClass} bg-[#ffffff] overflow-hidden`}>
        {failed ? (
          <VelumSketchArtwork variant={meta.fallbackVariant} className="w-full h-full" />
        ) : (
          <img
            src={meta.src}
            alt={meta.alt}
            loading={eager ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-center transition-transform duration-300 ease-out hover:scale-[1.015]"
          />
        )}
      </div>

      {showFooter && (
        <figcaption className="px-4 py-2.5 border-t border-[#e6e6e6] bg-[#ffffff] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[#000000]/65">
          <span>{captionLeft || meta.captionLeft}</span>
          <span className="shrink-0 text-[#000000] font-semibold">{captionRight || meta.captionRight}</span>
        </figcaption>
      )}
    </figure>
  );
}
