import React from 'react';
import type { SubAppId } from '../../types/excalidraw';
import {
  ProductWindowFrame,
  REAL_STUDIO_SCREENSHOTS,
  type ShowcaseAuraVariant,
} from '../landing/MotionShowcase';

export type EditorialShowcaseVariant = 'suite' | 'sketch' | 'workshop' | 'architect';

const VARIANT_MAP: Record<
  EditorialShowcaseVariant,
  { key: SubAppId | 'workspace'; studioIcon: SubAppId; aura: ShowcaseAuraVariant; badge: string }
> = {
  suite: {
    key: 'workspace',
    studioIcon: 'architect',
    aura: 'indigo',
    badge: 'Unified Workspace',
  },
  sketch: {
    key: 'sketch',
    studioIcon: 'sketch',
    aura: 'lime',
    badge: 'Trace Studio',
  },
  workshop: {
    key: 'workshop',
    studioIcon: 'workshop',
    aura: 'indigo',
    badge: 'Live Facilitation',
  },
  architect: {
    key: 'architect',
    studioIcon: 'architect',
    aura: 'coral',
    badge: 'Diagram + ERD',
  },
};

export function EditorialShowcaseMedia({
  variant,
  captionLeft,
  className = '',
}: {
  variant: EditorialShowcaseVariant;
  captionLeft?: string;
  captionRight?: string;
  eager?: boolean;
  className?: string;
  showFooter?: boolean;
}) {
  const mapped = VARIANT_MAP[variant];
  const meta = REAL_STUDIO_SCREENSHOTS[mapped.key];

  return (
    <div data-testid={`editorial-showcase-${variant}`} className={className}>
      <ProductWindowFrame
        previewKey={mapped.key}
        alt={meta.alt}
        title={captionLeft || meta.title}
        studioIcon={mapped.studioIcon}
        aura={mapped.aura}
        badgeLabel={mapped.badge}
      />
    </div>
  );
}
