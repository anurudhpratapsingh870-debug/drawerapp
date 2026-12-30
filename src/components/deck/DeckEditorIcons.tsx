import React from 'react';

export interface DeckIconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

const p = (size: number, strokeWidth = 1.5, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  shapeRendering: 'geometricPrecision' as const,
  'aria-hidden': true as const,
  className,
});

/* ---- Geometry, Align & Distribute ---- */
export const IconAlignLeft = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2.5" y1="2.5" x2="2.5" y2="13.5" />
    <rect x="5" y="4" width="8.5" height="3" rx="0.8" />
    <rect x="5" y="9" width="5.5" height="3" rx="0.8" />
  </svg>
);

export const IconAlignCenterH = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="8" y1="2" x2="8" y2="14" strokeOpacity="0.45" />
    <rect x="3" y="4" width="10" height="3" rx="0.8" />
    <rect x="4.75" y="9" width="6.5" height="3" rx="0.8" />
  </svg>
);

export const IconAlignRight = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="13.5" y1="2.5" x2="13.5" y2="13.5" />
    <rect x="2.5" y="4" width="8.5" height="3" rx="0.8" />
    <rect x="5.5" y="9" width="5.5" height="3" rx="0.8" />
  </svg>
);

export const IconAlignTop = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2.5" y1="2.5" x2="13.5" y2="2.5" />
    <rect x="4" y="5" width="3" height="8.5" rx="0.8" />
    <rect x="9" y="5" width="3" height="5.5" rx="0.8" />
  </svg>
);

export const IconAlignCenterV = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2" y1="8" x2="14" y2="8" strokeOpacity="0.45" />
    <rect x="4" y="3" width="3" height="10" rx="0.8" />
    <rect x="9" y="4.75" width="3" height="6.5" rx="0.8" />
  </svg>
);

export const IconAlignBottom = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2.5" y1="13.5" x2="13.5" y2="13.5" />
    <rect x="4" y="2.5" width="3" height="8.5" rx="0.8" />
    <rect x="9" y="5.5" width="3" height="5.5" rx="0.8" />
  </svg>
);

export const IconDistributeH = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2.5" y1="2.5" x2="2.5" y2="13.5" />
    <line x1="13.5" y1="2.5" x2="13.5" y2="13.5" />
    <rect x="6.5" y="4.5" width="3" height="7" rx="0.7" />
  </svg>
);

export const IconDistributeV = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2.5" y1="2.5" x2="13.5" y2="2.5" />
    <line x1="2.5" y1="13.5" x2="13.5" y2="13.5" />
    <rect x="4.5" y="6.5" width="7" height="3" rx="0.7" />
  </svg>
);

export const IconFlipH = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="8" y1="2" x2="8" y2="14" strokeDasharray="1.8 1.8" strokeOpacity="0.55" />
    <path d="M5.75 4.25L2.25 11.75h3.5V4.25z" />
    <path d="M10.25 4.25l3.5 7.5h-3.5V4.25z" fill="currentColor" fillOpacity="0.22" />
  </svg>
);

export const IconFlipV = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="2" y1="8" x2="14" y2="8" strokeDasharray="1.8 1.8" strokeOpacity="0.55" />
    <path d="M4.25 5.75L11.75 2.25v3.5H4.25z" />
    <path d="M4.25 10.25l7.5 3.5v-3.5H4.25z" fill="currentColor" fillOpacity="0.22" />
  </svg>
);

export const IconAspectLock = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M6.5 9.5a2.5 2.5 0 0 1 0-3.5l1.75-1.75a2.5 2.5 0 0 1 3.5 3.5l-1 1" />
    <path d="M9.5 6.5a2.5 2.5 0 0 1 0 3.5l-1.75 1.75a2.5 2.5 0 0 1-3.5-3.5l1-1" />
  </svg>
);

export const IconAspectUnlock = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M5.5 10.5l-1.25 1.25a2.4 2.4 0 0 1-3.4-3.4" />
    <path d="M10.5 5.5l1.25-1.25a2.4 2.4 0 0 1 3.4 3.4" />
    <line x1="2.5" y1="2.5" x2="13.5" y2="13.5" strokeOpacity="0.55" />
  </svg>
);

export const IconCornerAll = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M9 3h2a2 2 0 0 1 2 2v2" />
    <path d="M13 9v2a2 2 0 0 1-2 2H9" />
    <path d="M7 13H5a2 2 0 0 1-2-2V9" />
  </svg>
);

export const IconCornerIndividual = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M3 6.5V5a2 2 0 0 1 2-2h1.5" />
    <path d="M9.5 3H11a2 2 0 0 1 2 2v1.5" />
    <path d="M13 9.5V11a2 2 0 0 1-2 2H9.5" />
    <path d="M6.5 13H5a2 2 0 0 1-2-2V9.5" />
    <circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);

export const IconRotateHandle = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M12.5 7.5A4.75 4.75 0 1 1 11 4.2" />
    <polyline points="11.2 1.8 11.4 4.5 8.7 4.4" />
  </svg>
);

/* ---- Table Borders & Strokes ---- */
export const IconBorderAll = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" />
    <line x1="8" y1="2.5" x2="8" y2="13.5" />
    <line x1="2.5" y1="8" x2="13.5" y2="8" />
  </svg>
);

export const IconBorderOuter = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" />
    <line x1="8" y1="3.5" x2="8" y2="12.5" strokeDasharray="1.5 2" strokeOpacity="0.4" />
    <line x1="3.5" y1="8" x2="12.5" y2="8" strokeDasharray="1.5 2" strokeOpacity="0.4" />
  </svg>
);

export const IconBorderInner = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" strokeDasharray="1.6 2" strokeOpacity="0.4" />
    <line x1="8" y1="2.5" x2="8" y2="13.5" />
    <line x1="2.5" y1="8" x2="13.5" y2="8" />
  </svg>
);

export const IconBorderNone = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" strokeDasharray="1.6 2" strokeOpacity="0.42" />
    <line x1="3" y1="13" x2="13" y2="3" strokeOpacity="0.7" />
  </svg>
);

export const IconBorderSide = ({
  side,
  size = 15,
  className,
  strokeWidth,
}: DeckIconProps & { side: 'top' | 'bottom' | 'left' | 'right' }) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" strokeDasharray="1.5 2" strokeOpacity="0.35" />
    {side === 'top' && <line x1="2.5" y1="2.5" x2="13.5" y2="2.5" strokeWidth="1.9" />}
    {side === 'bottom' && <line x1="2.5" y1="13.5" x2="13.5" y2="13.5" strokeWidth="1.9" />}
    {side === 'left' && <line x1="2.5" y1="2.5" x2="2.5" y2="13.5" strokeWidth="1.9" />}
    {side === 'right' && <line x1="13.5" y1="2.5" x2="13.5" y2="13.5" strokeWidth="1.9" />}
  </svg>
);

export const IconTableHeader = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.2" />
    <rect x="2.5" y="2.5" width="11" height="3.8" rx="1" fill="currentColor" fillOpacity="0.3" />
    <line x1="8" y1="6.3" x2="8" y2="13.5" />
  </svg>
);

export const IconTableStriped = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.2" />
    <line x1="2.5" y1="6" x2="13.5" y2="6" />
    <rect x="3" y="6.5" width="10" height="3.2" fill="currentColor" fillOpacity="0.24" stroke="none" />
    <line x1="2.5" y1="10" x2="13.5" y2="10" />
  </svg>
);

export const IconCropBrackets = ({ size = 15, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M4.5 1.8v9.2a.8.8 0 0 0 .8.8h8.9" />
    <path d="M1.8 4.5h9.2a.8.8 0 0 1 .8.8v8.9" />
  </svg>
);

export const IconTextHighlightMarker = ({
  size = 15,
  color,
  className,
}: DeckIconProps & { color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
    <path
      d="M5.2 9.5L9.8 4.9a1.4 1.4 0 0 1 2 0l.8.8a1.4 1.4 0 0 1 0 2L8 12.3l-3.4.6.6-3.4z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <rect
      x="2.2"
      y="13"
      width="11.6"
      height="2"
      rx="1"
      fill={color && color !== 'transparent' ? color : 'currentColor'}
      fillOpacity={color && color !== 'transparent' ? 1 : 0.35}
    />
  </svg>
);

export const IconLineHeight = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <line x1="3.5" y1="3" x2="3.5" y2="13" />
    <polyline points="1.8 4.6 3.5 2.8 5.2 4.6" />
    <polyline points="1.8 11.4 3.5 13.2 5.2 11.4" />
    <line x1="7.5" y1="4.5" x2="14" y2="4.5" />
    <line x1="7.5" y1="8" x2="13" y2="8" />
    <line x1="7.5" y1="11.5" x2="14" y2="11.5" />
  </svg>
);

export const IconLetterSpacing = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <path d="M2.5 10l2-5.5 2 5.5" />
    <line x1="3.2" y1="8.3" x2="5.8" y2="8.3" />
    <line x1="9.5" y1="4.5" x2="13.5" y2="4.5" />
    <path d="M11.5 4.5V10" />
    <line x1="2" y1="13" x2="14" y2="13" strokeOpacity="0.65" />
    <polyline points="3.5 11.6 2 13 3.5 14.2" />
    <polyline points="12.5 11.6 14 13 12.5 14.2" />
  </svg>
);

/* ---- Slide Transitions & Motion ---- */
export const IconTransitionMark = ({
  kind,
  size = 14,
  className,
}: DeckIconProps & { kind?: string }) => (
  <svg {...p(size, 1.4, className)}>
    {kind === 'match-move' || kind === 'morph' ? (
      <>
        <rect x="2" y="4.5" width="5" height="7" rx="1" />
        <rect x="9" y="2.8" width="5" height="10.4" rx="1" fill="currentColor" fillOpacity="0.22" />
        <path d="M7.2 8h1.6" />
      </>
    ) : kind === 'slide' || kind === 'push' ? (
      <>
        <rect x="2" y="3.5" width="7" height="9" rx="1" strokeOpacity="0.45" />
        <polyline points="8.5 5.5 11 8 8.5 10.5" />
        <line x1="5" y1="8" x2="11" y2="8" />
        <line x1="13.5" y1="3.5" x2="13.5" y2="12.5" />
      </>
    ) : kind === 'wipe' || kind === 'circle-wipe' ? (
      <>
        <rect x="2.2" y="3.2" width="11.6" height="9.6" rx="1.2" />
        <rect x="2.2" y="3.2" width="5.8" height="9.6" rx="1" fill="currentColor" fillOpacity="0.25" stroke="none" />
        <line x1="8" y1="2.5" x2="8" y2="13.5" />
      </>
    ) : kind === 'fade' || kind === 'dissolve' ? (
      <>
        <circle cx="6.2" cy="8" r="3.6" fill="currentColor" fillOpacity="0.2" />
        <circle cx="9.8" cy="8" r="3.6" strokeDasharray="1.8 1.5" />
      </>
    ) : (
      <>
        <rect x="2.2" y="4" width="4.4" height="8" rx="0.8" />
        <rect x="9.4" y="4" width="4.4" height="8" rx="0.8" />
        <path d="M7.1 8h1.8" />
      </>
    )}
  </svg>
);

export const IconShadowPad = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <rect x="4.5" y="4.5" width="8.5" height="8.5" rx="2" fill="currentColor" fillOpacity="0.2" stroke="none" />
    <rect x="2.5" y="2.5" width="8.5" height="8.5" rx="2" />
  </svg>
);

export const IconMotionArc = ({ size = 14, className, strokeWidth }: DeckIconProps) => (
  <svg {...p(size, strokeWidth, className)}>
    <circle cx="3" cy="12" r="1.4" fill="currentColor" />
    <circle cx="13" cy="4" r="1.4" />
    <path d="M3.8 11.2C5.2 6.8 9.2 4.8 11.7 4.2" strokeDasharray="2 1.8" />
  </svg>
);
