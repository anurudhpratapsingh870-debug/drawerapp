import React from 'react';

export interface VelumIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  filled?: boolean;
}

const baseProps = (size: number, className?: string): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 20 20',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  'aria-hidden': true,
  className: className || 'shrink-0',
});

/* ============================================================================
 * 1. ORIGINAL VELUM BRAND MARKS & ANIMATED LOADER
 * ============================================================================ */

export function VelumBrandMark({
  size = 26,
  monochrome = false,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  monochrome?: boolean;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const id = React.useId().replace(/:/g, '');
  const sq =
    'M 24 0.5 C 44.5 0.5 47.5 3.5 47.5 24 C 47.5 44.5 44.5 47.5 24 47.5 C 3.5 47.5 0.5 44.5 0.5 24 C 0.5 3.5 3.5 0.5 24 0.5 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-c`} x1="9" y1="16" x2="36" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7A45" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="12" y1="6" x2="39" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={`${id}-o`} x1="12" y1="15" x2="18" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5B46F6" />
          <stop offset="100%" stopColor="#2E1065" />
        </linearGradient>
        <clipPath id={`${id}-cl`}>
          <path d="M 35.71 36.62 A 16 16 0 0 1 11.26 16.10 A 4.4 4.4 0 0 1 18.38 21.27 A 7.2 7.2 0 0 0 29.38 30.50 A 4.4 4.4 0 0 1 35.71 36.62 Z" />
        </clipPath>
        {tileMode === 'dark' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E222E" />
            <stop offset="100%" stopColor="#0D1017" />
          </linearGradient>
        )}
        {tileMode === 'light' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
        )}
      </defs>
      {tileMode === 'dark' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#FFFFFF" strokeOpacity={0.14} strokeWidth="1" />
      )}
      {tileMode === 'light' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#0F172A" strokeOpacity={0.10} strokeWidth="1" />
      )}
      <g transform={tileMode !== 'raw' ? 'translate(24 24) scale(0.75) translate(-24 -24)' : undefined}>
        <path
          d="M 35.71 36.62 A 16 16 0 0 1 11.26 16.10 A 4.4 4.4 0 0 1 18.38 21.27 A 7.2 7.2 0 0 0 29.38 30.50 A 4.4 4.4 0 0 1 35.71 36.62 Z"
          fill={monochrome ? 'currentColor' : `url(#${id}-c)`}
        />
        <path
          d="M 38.31 11.38 A 16 16 0 0 0 13.86 31.90 A 4.4 4.4 0 0 0 20.98 26.73 A 7.2 7.2 0 0 1 31.98 17.50 A 4.4 4.4 0 0 0 38.31 11.38 Z"
          fill={monochrome ? 'currentColor' : `url(#${id}-b)`}
          fillOpacity={monochrome ? 0.6 : 1}
        />
        <path
          clipPath={`url(#${id}-cl)`}
          d="M 38.31 11.38 A 16 16 0 0 0 13.86 31.90 A 4.4 4.4 0 0 0 20.98 26.73 A 7.2 7.2 0 0 1 31.98 17.50 A 4.4 4.4 0 0 0 38.31 11.38 Z"
          fill={monochrome ? 'currentColor' : `url(#${id}-o)`}
          fillOpacity={monochrome ? 0.35 : 1}
        />
      </g>
    </svg>
  );
}

/* Bespoke Calque Studio Emblems */
export function VelumSketchEmblem({
  size = 22,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const id = React.useId().replace(/:/g, '');
  const sq =
    'M 24 0.5 C 44.5 0.5 47.5 3.5 47.5 24 C 47.5 44.5 44.5 47.5 24 47.5 C 3.5 47.5 0.5 44.5 0.5 24 C 0.5 3.5 3.5 0.5 24 0.5 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-c`} x1="0" y1="-10" x2="27" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7A45" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id={`${id}-a`} x1="0" y1="10" x2="27" y2="-2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`${id}-o`} x1="2" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BE123C" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id={`${id}-t`} x1="10" y1="36" x2="40" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FF7A45" />
        </linearGradient>
        <clipPath id={`${id}-cl`}>
          <path d="M 0 0 C 5.5 -6.5 13 -10.5 21.5 -8.5 C 25.5 -7.5 27.5 -4.2 27.5 -0.8 C 27.5 1.8 25 3 22 2.5 L 0 0 Z" />
        </clipPath>
        {tileMode === 'dark' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E222E" />
            <stop offset="100%" stopColor="#0D1017" />
          </linearGradient>
        )}
        {tileMode === 'light' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
        )}
      </defs>
      {tileMode === 'dark' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#FFFFFF" strokeOpacity={0.14} strokeWidth="1" />
      )}
      {tileMode === 'light' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#0F172A" strokeOpacity={0.10} strokeWidth="1" />
      )}
      <g transform={tileMode !== 'raw' ? 'translate(24 24) scale(0.75) translate(-24 -24)' : undefined}>
        <path
          d="M 14.5 31.5 C 9.5 36.5 8 39.5 14 39.5 C 21 39.5 24 35.5 31.5 36.2 C 35 36.5 37.5 35.8 39.5 34.5"
          stroke={`url(#${id}-t)`}
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(14.5 31.5) rotate(-45)">
          <path
            d="M 0 0 C 5.5 6.5 13 10.5 21.5 8.5 C 25.5 7.5 27.5 4.2 27.5 0.8 C 27.5 -1.8 25 -3 22 -2.5 L 0 0 Z"
            fill={`url(#${id}-a)`}
          />
          <path
            d="M 0 0 C 5.5 -6.5 13 -10.5 21.5 -8.5 C 25.5 -7.5 27.5 -4.2 27.5 -0.8 C 27.5 1.8 25 3 22 2.5 L 0 0 Z"
            fill={`url(#${id}-c)`}
          />
          <path
            clipPath={`url(#${id}-cl)`}
            d="M 0 0 C 5.5 6.5 13 10.5 21.5 8.5 C 25.5 7.5 27.5 4.2 27.5 0.8 C 27.5 -1.8 25 -3 22 -2.5 L 0 0 Z"
            fill={`url(#${id}-o)`}
          />
          <line x1="2" y1="0" x2="11.5" y2="0" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="13.5" cy="0" r="2.4" fill="#FFFFFF" />
        </g>
      </g>
    </svg>
  );
}

export function VelumWorkshopEmblem({
  size = 22,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const id = React.useId().replace(/:/g, '');
  const sq =
    'M 24 0.5 C 44.5 0.5 47.5 3.5 47.5 24 C 47.5 44.5 44.5 47.5 24 47.5 C 3.5 47.5 0.5 44.5 0.5 24 C 0.5 3.5 3.5 0.5 24 0.5 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-a`} x1="6.5" y1="7" x2="28" y2="28.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`${id}-m`} x1="17" y1="12.5" x2="38.5" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${id}-o`} x1="17" y1="12.5" x2="28" y2="28.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#047857" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id={`${id}-c`} x1="28" y1="27" x2="41" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#3730A3" />
        </linearGradient>
        <clipPath id={`${id}-cl`}>
          <rect x="6.5" y="7" width="21.5" height="21.5" rx="5.8" transform="rotate(-8 17.25 17.75)" />
        </clipPath>
        {tileMode === 'dark' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E222E" />
            <stop offset="100%" stopColor="#0D1017" />
          </linearGradient>
        )}
        {tileMode === 'light' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
        )}
      </defs>
      {tileMode === 'dark' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#FFFFFF" strokeOpacity={0.14} strokeWidth="1" />
      )}
      {tileMode === 'light' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#0F172A" strokeOpacity={0.10} strokeWidth="1" />
      )}
      <g transform={tileMode !== 'raw' ? 'translate(24 24) scale(0.75) translate(-24 -24)' : undefined}>
        <rect
          x="6.5"
          y="7"
          width="21.5"
          height="21.5"
          rx="5.8"
          transform="rotate(-8 17.25 17.75)"
          fill={`url(#${id}-a)`}
        />
        <g transform="rotate(5 27.75 23.25)">
          <path
            d="M 22.5 12.5 H 33 A 5.5 5.5 0 0 1 38.5 18 V 26.5 L 31 34 H 22.5 A 5.5 5.5 0 0 1 17 28.5 V 18 A 5.5 5.5 0 0 1 22.5 12.5 Z"
            fill={`url(#${id}-m)`}
          />
        </g>
        <g clipPath={`url(#${id}-cl)`}>
          <path
            transform="rotate(5 27.75 23.25)"
            d="M 22.5 12.5 H 33 A 5.5 5.5 0 0 1 38.5 18 V 26.5 L 31 34 H 22.5 A 5.5 5.5 0 0 1 17 28.5 V 18 A 5.5 5.5 0 0 1 22.5 12.5 Z"
            fill={`url(#${id}-o)`}
          />
        </g>
        <path
          transform="rotate(5 27.75 23.25)"
          d="M 31 34 V 28.8 Q 31 26.5 33.3 26.5 H 38.5 Z"
          fill="#047857"
        />
        <circle cx="13" cy="13.5" r="3.3" fill="#FF5A36" stroke="#FFFFFF" strokeWidth="1.35" />
        <path
          d="M 29.9 27.5 Q 28 27 28.5 28.9 L 31.1 38.4 Q 31.6 40.2 32.4 38.7 L 34.3 35.2 Q 35.0 34.0 36.2 33.3 L 39.7 31.4 Q 41.2 30.6 39.4 30.1 Z"
          fill={`url(#${id}-c)`}
          stroke="#FFFFFF"
          strokeOpacity={0.35}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

export function VelumArchitectEmblem({
  size = 22,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const id = React.useId().replace(/:/g, '');
  const sq =
    'M 24 0.5 C 44.5 0.5 47.5 3.5 47.5 24 C 47.5 44.5 44.5 47.5 24 47.5 C 3.5 47.5 0.5 44.5 0.5 24 C 0.5 3.5 3.5 0.5 24 0.5 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`${id}-c`} x1="7" y1="22" x2="25" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="11.5" y1="17" x2="29.5" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${id}-o`} x1="11.5" y1="22" x2="25" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4338CA" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient id={`${id}-w`} x1="14.5" y1="9.5" x2="38.5" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
        <clipPath id={`${id}-cl`}>
          <rect x="7" y="22" width="18" height="18" rx="4.8" />
        </clipPath>
        {tileMode === 'dark' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E222E" />
            <stop offset="100%" stopColor="#0D1017" />
          </linearGradient>
        )}
        {tileMode === 'light' && (
          <linearGradient id={`${id}-bg`} x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
        )}
      </defs>
      {tileMode === 'dark' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#FFFFFF" strokeOpacity={0.14} strokeWidth="1" />
      )}
      {tileMode === 'light' && (
        <path d={sq} fill={`url(#${id}-bg)`} stroke="#0F172A" strokeOpacity={0.10} strokeWidth="1" />
      )}
      <g transform={tileMode !== 'raw' ? 'translate(24 24) scale(0.75) translate(-24 -24)' : undefined}>
        <path
          d="M 14.5 9.5 H 33.7 A 4.8 4.8 0 0 1 38.5 14.3 V 38"
          stroke={`url(#${id}-w)`}
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M 29.5 26 H 38.5" stroke={`url(#${id}-w)`} strokeWidth="4.4" strokeLinecap="round" />
        <rect x="7" y="22" width="18" height="18" rx="4.8" fill={`url(#${id}-c)`} />
        <rect x="11.5" y="17" width="18" height="18" rx="4.8" fill={`url(#${id}-b)`} />
        <rect clipPath={`url(#${id}-cl)`} x="11.5" y="17" width="18" height="18" rx="4.8" fill={`url(#${id}-o)`} />
        <rect x="15" y="21.7" width="10.5" height="2.3" rx="1.15" fill="#FFFFFF" fillOpacity={0.92} />
        <rect x="15" y="26" width="7" height="2.3" rx="1.15" fill="#FFFFFF" fillOpacity={0.52} />
        <circle cx="14.5" cy="9.5" r="3.6" fill="#312E81" />
        <circle cx="14.5" cy="9.5" r="1.6" fill="#FFFFFF" />
        <circle cx="29.5" cy="26" r="3.4" fill="#312E81" />
        <circle cx="29.5" cy="26" r="1.5" fill="#FFFFFF" />
        <circle cx="38.5" cy="38" r="3.6" fill="#0284C7" />
        <circle cx="38.5" cy="38" r="1.6" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function CalquePlanEmblem({
  size = 20,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const showTile = tileMode !== 'raw';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-p1`} x1="8" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id={`${uid}-p2`} x1="16" y1="22" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      {showTile && (
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="12"
          fill={tileMode === 'dark' ? '#0D1317' : '#F4FBF8'}
          stroke={tileMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'}
        />
      )}
      <g transform={showTile ? 'translate(5.2, 5.2) scale(0.78)' : undefined}>
        <rect x="7" y="10" width="21" height="7.5" rx="3.75" fill={`url(#${uid}-p1)`} />
        <rect x="16" y="21" width="24" height="7.5" rx="3.75" fill={`url(#${uid}-p2)`} />
        <rect x="10" y="32" width="16" height="7.5" rx="3.75" fill="#0F172A" opacity="0.86" />
        <path d="M28 13.75 H34 Q36 13.75 36 16 V19" stroke="#0F766E" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <rect x="33.5" y="31.5" width="7.5" height="7.5" rx="2" transform="rotate(45 37.25 35.25)" fill="#F59E0B" />
      </g>
    </svg>
  );
}

export function CalqueFrameEmblem({
  size = 20,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const showTile = tileMode !== 'raw';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-f1`} x1="8" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
      </defs>
      {showTile && (
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="12"
          fill={tileMode === 'dark' ? '#13101D' : '#F8F5FF'}
          stroke={tileMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'}
        />
      )}
      <g transform={showTile ? 'translate(5.2, 5.2) scale(0.78)' : undefined}>
        <rect x="8" y="9" width="22" height="30" rx="5" fill={`url(#${uid}-f1)`} />
        <rect x="12" y="14" width="14" height="5" rx="2" fill="#FFFFFF" opacity="0.92" />
        <rect x="12" y="22" width="14" height="11" rx="2.5" fill="#FFFFFF" opacity="0.28" />
        <rect x="27" y="17" width="13" height="22" rx="4" fill="#EC4899" />
        <path d="M25 25 C29 25 29 28 33 28" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="33.5" cy="28" r="2.6" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function CalqueFlowEmblem({
  size = 20,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const showTile = tileMode !== 'raw';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-fl1`} x1="6" y1="12" x2="42" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>
      {showTile && (
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="12"
          fill={tileMode === 'dark' ? '#0C151D' : '#F3FAFF'}
          stroke={tileMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'}
        />
      )}
      <g transform={showTile ? 'translate(5.2, 5.2) scale(0.78)' : undefined}>
        <circle cx="11.5" cy="24" r="5" fill="#10B981" />
        <path d="M16.5 24 H20.5" stroke="#0369A1" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="20.5" y="17.5" width="13" height="13" rx="2.6" transform="rotate(45 27 24)" fill={`url(#${uid}-fl1)`} />
        <path d="M35.5 24 H39.5" stroke="#0369A1" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="40.5" cy="24" r="4" fill="#0F172A" />
        <circle cx="27" cy="24" r="2.4" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function CalqueAtlasEmblem({
  size = 20,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const showTile = tileMode !== 'raw';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-a1`} x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      {showTile && (
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="12"
          fill={tileMode === 'dark' ? '#19140C' : '#FFFBF2'}
          stroke={tileMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'}
        />
      )}
      <g transform={showTile ? 'translate(5.2, 5.2) scale(0.78)' : undefined}>
        <path d="M24 24 L12 13 M24 24 L36 13 M24 24 L13 35 M24 24 L36 35" stroke="#D97706" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="12" cy="13" r="4.5" fill="#0EA5E9" />
        <circle cx="36" cy="13" r="4.5" fill="#10B981" />
        <circle cx="13" cy="35" r="4.5" fill="#8B5CF6" />
        <circle cx="36" cy="35" r="4.5" fill="#F43F5E" />
        <circle cx="24" cy="24" r="7.5" fill={`url(#${uid}-a1)`} />
        <circle cx="24" cy="24" r="2.8" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

export function CalqueDeckEmblem({
  size = 20,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, '');
  const showTile = tileMode !== 'raw';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-d1`} x1="8" y1="10" x2="40" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      {showTile && (
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="12"
          fill={tileMode === 'dark' ? '#1A0F14' : '#FFF5F7'}
          stroke={tileMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'}
        />
      )}
      <g transform={showTile ? 'translate(5.2, 5.2) scale(0.78)' : undefined}>
        <rect x="11" y="8" width="28" height="20" rx="4" fill="#FB7185" opacity="0.45" />
        <rect x="7" y="13" width="32" height="22" rx="5" fill={`url(#${uid}-d1)`} />
        <path d="M20 19.5 L29 24 L20 28.5 Z" fill="#FFFFFF" />
        <path d="M18 39 H30" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function VelumStudioEmblem({
  app,
  size = 20,
  tileMode = 'raw',
  className = 'shrink-0',
}: {
  app: 'sketch' | 'workshop' | 'architect' | 'plan' | 'frame' | 'flow' | 'atlas' | 'deck';
  size?: number;
  tileMode?: 'raw' | 'dark' | 'light';
  className?: string;
}) {
  if (app === 'sketch') return <VelumSketchEmblem size={size} tileMode={tileMode} className={className} />;
  if (app === 'workshop') return <VelumWorkshopEmblem size={size} tileMode={tileMode} className={className} />;
  if (app === 'architect') return <VelumArchitectEmblem size={size} tileMode={tileMode} className={className} />;
  if (app === 'plan') return <CalquePlanEmblem size={size} tileMode={tileMode} className={className} />;
  if (app === 'frame') return <CalqueFrameEmblem size={size} tileMode={tileMode} className={className} />;
  if (app === 'flow') return <CalqueFlowEmblem size={size} tileMode={tileMode} className={className} />;
  if (app === 'atlas') return <CalqueAtlasEmblem size={size} tileMode={tileMode} className={className} />;
  return <CalqueDeckEmblem size={size} tileMode={tileMode} className={className} />;
}

/* Calque Brand & Studio Component Aliases */
export const CalqueBrandMark = VelumBrandMark;
export const CalqueTraceEmblem = VelumSketchEmblem;
export const CalqueHuddleEmblem = VelumWorkshopEmblem;
export const CalqueSchemaEmblem = VelumArchitectEmblem;
export const CalqueStudioEmblem = VelumStudioEmblem;

export type EditorialStampId = 'approved' | 'ship-it' | 'spark' | 'review' | 'pin';

export function VelumEditorialStampSVG({
  stamp,
  size = 20,
  className = 'shrink-0',
}: {
  stamp: EditorialStampId;
  size?: number;
  className?: string;
}) {
  switch (stamp) {
    case 'approved':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="9.2" fill="#c8e6cd" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 12.2L10.8 15L16.3 9.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'ship-it':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path d="M4.5 13.5L19.5 4.8L14.8 19.6L11.7 13.9L4.5 13.5Z" fill="#dceeb1" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case 'spark':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path d="M12 3L14.4 9.6L21 12L14.4 14.4L12 21L9.6 14.4L3 12L9.6 9.6L12 3Z" fill="#c5b0f4" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case 'review':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <rect x="3.5" y="4.5" width="17" height="12.5" rx="3" fill="#f4ecd6" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 17L6 20.5L11.5 17" fill="#f4ecd6" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M8 9.5H16M8 12.8H13.2" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'pin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <circle cx="12" cy="9.5" r="5.5" fill="#f3c9b6" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 15V21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="9.5" r="1.6" fill="currentColor" />
        </svg>
      );
  }
}

/*
 * From Uiverse.io by gustavofusco - https://uiverse.io/gustavofusco/rare-pug-90
 * MIT License, Copyright (c) gustavofusco (Gustavo Sperandio)
 * Restyled in Velum Editorial Monochrome + Pastel Lime/Coral/Cream Palette
 */
export interface VelumPencilLoaderProps {
  size?: number;
  durationSec?: number;
  paused?: boolean;
  label?: string;
  className?: string;
}

export function VelumPencilLoader({
  size = 112,
  durationSec = 3,
  paused = false,
  label = 'Loading',
  className = '',
}: VelumPencilLoaderProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `velum-pencil-eraser-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      height={`${size}px`}
      width={`${size}px`}
      viewBox="0 0 200 200"
      role="status"
      aria-label={label}
      data-testid="velum-uiverse-pencil-loader"
      data-paused={paused ? 'true' : 'false'}
      style={
        {
          width: `${size}px`,
          height: `${size}px`,
          '--velum-pencil-duration': `${durationSec}s`,
        } as React.CSSProperties
      }
      className={`velum-uiverse-pencil shrink-0 text-[var(--velum-ink)] ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect height="30" width="30" ry="5" rx="5" />
        </clipPath>
      </defs>
      <circle
        transform="rotate(-113,100,100)"
        strokeLinecap="round"
        strokeDashoffset="439.82"
        strokeDasharray="439.82 439.82"
        strokeWidth="2.5"
        stroke="currentColor"
        fill="none"
        r="70"
        className="velum-uiverse-pencil__stroke"
      />
      <g transform="translate(100,100)" className="velum-uiverse-pencil__rotate">
        <g fill="none">
          <circle
            transform="rotate(-90)"
            strokeDashoffset="402"
            strokeDasharray="402.12 402.12"
            strokeWidth="30"
            stroke="#141416"
            r="64"
            className="velum-uiverse-pencil__body1"
          />
          <circle
            transform="rotate(-90)"
            strokeDashoffset="465"
            strokeDasharray="464.96 464.96"
            strokeWidth="10"
            stroke="#dceeb1"
            r="74"
            className="velum-uiverse-pencil__body2"
          />
          <circle
            transform="rotate(-90)"
            strokeDashoffset="339"
            strokeDasharray="339.29 339.29"
            strokeWidth="10"
            stroke="#27272a"
            r="54"
            className="velum-uiverse-pencil__body3"
          />
        </g>
        <g transform="rotate(-90) translate(49,0)" className="velum-uiverse-pencil__eraser">
          <g className="velum-uiverse-pencil__eraser-skew">
            <rect height="30" width="30" ry="5" rx="5" fill="#f3c9b6" />
            <rect clipPath={`url(#${clipId})`} height="30" width="5" fill="#e5b39c" />
            <rect height="20" width="30" fill="#f7f7f5" />
            <rect height="20" width="15" fill="#e6e6e6" />
            <rect height="20" width="5" fill="#d4d4d8" />
            <rect height="2" width="30" y="6" fill="rgba(0,0,0,0.22)" />
            <rect height="2" width="30" y="13" fill="rgba(0,0,0,0.22)" />
          </g>
        </g>
        <g transform="rotate(-90) translate(49,-30)" className="velum-uiverse-pencil__point">
          <polygon points="15 0,30 30,0 30" fill="#f4ecd6" />
          <polygon points="15 0,6 30,0 30" fill="#e2d5b5" />
          <polygon points="15 0,20 10,10 10" fill="#000000" />
        </g>
      </g>
    </svg>
  );
}

export function VelumLoader({
  size = 48,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return <VelumPencilLoader size={size} className={className} />;
}

export function createUiversePencilSvgDataUrl(): string {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <clipPath id="pencil-eraser-stamp">
      <rect height="30" width="30" ry="5" rx="5"></rect>
    </clipPath>
  </defs>
  <circle cx="100" cy="100" transform="rotate(-113,100,100)" stroke-linecap="round" stroke-dashoffset="190" stroke-dasharray="439.82 439.82" stroke-width="2.5" stroke="#000000" fill="none" r="70"></circle>
  <g transform="translate(100,100) rotate(24)">
    <g fill="none">
      <circle transform="rotate(-145)" stroke-dashoffset="210" stroke-dasharray="402.12 402.12" stroke-width="30" stroke="#141416" r="64"></circle>
      <circle transform="rotate(-145)" stroke-dashoffset="242" stroke-dasharray="464.96 464.96" stroke-width="10" stroke="#dceeb1" r="74"></circle>
      <circle transform="rotate(-145)" stroke-dashoffset="176" stroke-dasharray="339.29 339.29" stroke-width="10" stroke="#27272a" r="54"></circle>
    </g>
    <g transform="rotate(-20) translate(49,0)">
      <rect height="30" width="30" ry="5" rx="5" fill="#f3c9b6"></rect>
      <rect clip-path="url(#pencil-eraser-stamp)" height="30" width="5" fill="#e5b39c"></rect>
      <rect height="20" width="30" fill="#f7f7f5"></rect>
      <rect height="20" width="15" fill="#e6e6e6"></rect>
      <rect height="20" width="5" fill="#d4d4d8"></rect>
      <rect height="2" width="30" y="6" fill="rgba(0,0,0,0.22)"></rect>
      <rect height="2" width="30" y="13" fill="rgba(0,0,0,0.22)"></rect>
    </g>
    <g transform="rotate(-145) translate(49,-30)">
      <polygon points="15 0,30 30,0 30" fill="#f4ecd6"></polygon>
      <polygon points="15 0,6 30,0 30" fill="#e2d5b5"></polygon>
      <polygon points="15 0,20 10,10 10" fill="#000000"></polygon>
    </g>
  </g>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

/* ============================================================================
 * 2. DRAWING & CANVAS TOOL ICONS (Strict 20x20 Grid, 1.6px Architectural Stroke)
 * ============================================================================ */

export function IconSelect({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.5 3.2L15.2 9.4L10.3 11L8.5 16.2L4.5 3.2Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.16 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconHand({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M8.2 10.5V5.2C8.2 4.5 8.8 4 9.5 4C10.2 4 10.8 4.5 10.8 5.2V9.2M10.8 8.8V4.6C10.8 3.9 11.4 3.4 12.1 3.4C12.8 3.4 13.4 3.9 13.4 4.6V9.6M13.4 9.4V6.3C13.4 5.6 14 5.1 14.7 5.1C15.4 5.1 16 5.6 16 6.3V11.8C16 14.8 13.7 17 10.6 17C8.2 17 6.3 15.6 5.2 13.4L3.8 10.7C3.4 10 3.7 9.1 4.4 8.8C5.1 8.5 5.9 8.8 6.3 9.4L8.2 12V10.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconRect({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect
        x="3.5"
        y="4.5"
        width="13"
        height="11"
        rx="2.2"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function IconDiamond({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 3L17 10L10 17L3 10L10 3Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconEllipse({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <ellipse
        cx="10"
        cy="10"
        rx="6.8"
        ry="5.8"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function IconArrow({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.2 15.8L15.6 4.4M15.6 4.4H9.4M15.6 4.4V10.6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconArrowRight({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4 10H16M16 10L11.5 5.5M16 10L11.5 14.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconLine({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.2 15.8L15.8 4.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="4.2" cy="15.8" r="1.4" fill="currentColor" />
      <circle cx="15.8" cy="4.2" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function IconPen({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M13.6 3.6L16.4 6.4L7.2 15.6L3.6 16.4L4.4 12.8L13.6 3.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M11.6 5.6L14.4 8.4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconText({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.5 5.2V4H15.5V5.2M10 4V16M7.6 16H12.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSticky({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4 4.5C4 3.95 4.45 3.5 5 3.5H15C15.55 3.5 16 3.95 16 4.5V12.2L12.2 16H5C4.45 16 4 15.55 4 15V4.5Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 16V12H16" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFrame({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M6.5 3V17M13.5 3V17M3 6.5H17M3 13.5H17"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconImage({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3.2" y="4" width="13.6" height="12" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="7.4" cy="7.8" r="1.2" fill="currentColor" />
      <path
        d="M4.5 14L8.6 10.2L11.4 12.8L13.5 10.8L16.2 13.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconComment({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4 5.2C4 4.26 4.76 3.5 5.7 3.5H14.3C15.24 3.5 16 4.26 16 5.2V11.8C16 12.74 15.24 13.5 14.3 13.5H8.5L5 16.5V13.5H5.7C4.76 13.5 4 12.74 4 11.8V5.2Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconLaser({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="13.5" cy="6.5" r="2.1" fill="currentColor" />
      <path
        d="M13.5 2.4V3.5M17.6 6.5H16.5M16.4 3.6L15.6 4.4M11.6 8.4L4 16"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconEraser({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M7.6 15.8H16.2M4.4 11.6L10.8 5.2C11.6 4.4 12.8 4.4 13.6 5.2L15.8 7.4C16.6 8.2 16.6 9.4 15.8 10.2L10.2 15.8H6.8L4.4 13.4C3.6 12.6 3.6 12.4 4.4 11.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8.5 7.6L13.2 12.3" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/* ============================================================================
 * 3. AI, SYNTHESIS & CODE ICONS
 * ============================================================================ */

export function IconSpark({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 2.6L11.7 7.6L16.8 9.2L11.7 10.8L10 15.8L8.3 10.8L3.2 9.2L8.3 7.6L10 2.6Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.18 : 0}
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <circle cx="15.5" cy="14.8" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function IconCode({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M6.8 6.2L3.2 10L6.8 13.8M13.2 6.2L16.8 10L13.2 13.8M11.2 4.6L8.8 15.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconFlowGraph({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="2.8" y="3.5" width="5" height="4.4" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <rect x="12.2" y="12.1" width="5" height="4.4" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <rect x="12.2" y="3.5" width="5" height="4.4" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M7.8 5.7H12.2M5.3 7.9V14.3H12.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconTerminal({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="2.8" y="3.8" width="14.4" height="12.4" rx="2.4" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M6.2 8.2L8.8 10.4L6.2 12.6M10.4 12.6H13.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ============================================================================
 * 4. NAVIGATION, WORKSPACE, FOLDERS & DOCUMENTS
 * ============================================================================ */

export function IconMenu({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3.5 6H16.5M3.5 10H13.5M3.5 14H16.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconGridView({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.55" />
      <rect x="11.2" y="3.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.55" />
      <rect x="3.2" y="11.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.55" />
      <rect x="11.2" y="11.2" width="5.6" height="5.6" rx="1.4" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconListView({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M7 5.5H16.5M7 10H16.5M7 14.5H16.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="4" cy="5.5" r="1.1" fill="currentColor" />
      <circle cx="4" cy="10" r="1.1" fill="currentColor" />
      <circle cx="4" cy="14.5" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function IconFolder({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3 5.6C3 4.72 3.72 4 4.6 4H7.8L9.6 6H15.4C16.28 6 17 6.72 17 7.6V14.4C17 15.28 16.28 16 15.4 16H4.6C3.72 16 3 15.28 3 14.4V5.6Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconFolderPlus({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3 5.6C3 4.72 3.72 4 4.6 4H7.8L9.6 6H15.4C16.28 6 17 6.72 17 7.6V14.4C17 15.28 16.28 16 15.4 16H4.6C3.72 16 3 15.28 3 14.4V5.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M10 8.8V13.2M7.8 11H12.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconFolderMove({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3 5.6C3 4.72 3.72 4 4.6 4H7.8L9.6 6H15.4C16.28 6 17 6.72 17 7.6V14.4C17 15.28 16.28 16 15.4 16H4.6C3.72 16 3 15.28 3 14.4V5.6Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 11H12.5M12.5 11L10.6 9.1M12.5 11L10.6 12.9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconStar({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 3.1L12.1 7.4L16.8 8.1L13.4 11.4L14.2 16.1L10 13.9L5.8 16.1L6.6 11.4L3.2 8.1L7.9 7.4L10 3.1Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconLibrary({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4 4.5H7.2V15.5H4V4.5ZM9 4.5H12.2V15.5H9V4.5ZM13.8 5.4L16.7 15.1"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconLayers({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 3.2L17 7L10 10.8L3 7L10 3.2Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.16 : 0}
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path
        d="M3 10.4L10 14.2L17 10.4M3 13.6L10 17.2L17 13.6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconUsers({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="7.8" cy="6.8" r="2.6" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M3.2 15.8C3.6 13.2 5.4 11.8 7.8 11.8C10.2 11.8 12 13.2 12.4 15.8"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <circle cx="13.5" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M13.5 11.9C15.2 12 16.5 13.1 16.8 15.2"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconUserPlus({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="8" cy="6.8" r="2.7" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M3.2 15.8C3.7 13.1 5.5 11.8 8 11.8C10.5 11.8 12.3 13.1 12.8 15.8M15 7.5V12.5M12.5 10H17.5"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconTrash({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.2 5.6H15.8M7.5 5.6V4C7.5 3.6 7.8 3.3 8.2 3.3H11.8C12.2 3.3 12.5 3.6 12.5 4V5.6M5.8 5.6L6.5 15.4C6.55 16.05 7.1 16.5 7.75 16.5H12.25C12.9 16.5 13.45 16.05 13.5 15.4L14.2 5.6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSearch({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="9" cy="9" r="5.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M13.2 13.2L16.8 16.8" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function IconPlus({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M10 4.2V15.8M4.2 10H15.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function IconMinus({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M4.5 10H15.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function IconClose({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M5 5L15 15M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconCheck({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.5 10.4L8.2 14.1L15.8 6.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconCheckCircle({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M6.8 10.2L9 12.4L13.4 7.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ============================================================================
 * 5. CANVAS CONTROLS, HISTORY, EXPORT, THEME, SECURITY & COLLABORATION
 * ============================================================================ */

export function IconUndo({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M6.8 6.2L3.5 9.2L6.8 12.2M4 9.2H12C14.5 9.2 16.4 11 16.4 13.4C16.4 14.4 16 15.3 15.4 16"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconRedo({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M13.2 6.2L16.5 9.2L13.2 12.2M16 9.2H8C5.5 9.2 3.6 11 3.6 13.4C3.6 14.4 4 15.3 4.6 16"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconZoomIn({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="9" cy="9" r="5.3" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M13.2 13.2L16.6 16.6M9 6.6V11.4M6.6 9H11.4"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconZoomOut({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="9" cy="9" r="5.3" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M13.2 13.2L16.6 16.6M6.6 9H11.4"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconGridPattern({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3.5 7.5H16.5M3.5 12.5H16.5M7.5 3.5V16.5M12.5 3.5V16.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconSun({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="3.4" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 2.6V4.2M10 15.8V17.4M2.6 10H4.2M15.8 10H17.4M4.8 4.8L5.9 5.9M14.1 14.1L15.2 15.2M15.2 4.8L14.1 5.9M5.9 14.1L4.8 15.2"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconMoon({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M15.6 12.2C14.7 12.6 13.7 12.8 12.7 12.8C9.2 12.8 6.4 10 6.4 6.5C6.4 5.4 6.7 4.4 7.2 3.5C4.7 4.5 3.1 7 3.1 9.9C3.1 13.7 6.2 16.8 10 16.8C12.7 16.8 14.9 15.1 15.6 12.2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconHistory({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4 10C4 6.69 6.69 4 10 4C13.31 4 16 6.69 16 10C16 13.31 13.31 16 10 16C7.8 16 5.9 14.8 4.8 13M4 6.2V10H7.6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 7.2V10.2L12.2 11.4" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
    </svg>
  );
}

export function IconPlay({ size = 18, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M6.2 4.5L15.6 10L6.2 15.5V4.5Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.16 : 0}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconShare({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="14.5" cy="4.8" r="2.1" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="5.5" cy="10" r="2.1" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="14.5" cy="15.2" r="2.1" stroke="currentColor" strokeWidth="1.55" />
      <path d="M7.4 8.9L12.6 5.9M7.4 11.1L12.6 14.1" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconDownload({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 3.5V12.5M10 12.5L6.5 9M10 12.5L13.5 9M4 15.8H16"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconUpload({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 12.5V3.5M10 3.5L6.5 7M10 3.5L13.5 7M4 15.8H16"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconCopy({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="6.5" y="6.5" width="9.8" height="9.8" rx="2" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M13.5 6.5V4.8C13.5 4 12.8 3.3 12 3.3H4.8C4 3.3 3.3 4 3.3 4.8V12C3.3 12.8 4 13.5 4.8 13.5H6.5"
        stroke="currentColor"
        strokeWidth="1.55"
      />
    </svg>
  );
}

export function IconCloud({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M6.2 15.2H14.2C15.9 15.2 17.2 13.9 17.2 12.2C17.2 10.6 16 9.3 14.4 9.2C13.9 6.7 11.7 4.8 9.1 4.8C6.2 4.8 3.9 7.1 3.9 9.9C3.9 10.2 3.9 10.5 4 10.8C3.2 11.3 2.8 12.1 2.8 13C2.8 14.2 3.8 15.2 5 15.2H6.2Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconLock({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="4.5" y="9" width="11" height="7.5" rx="2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconUnlock({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="4.5" y="9" width="11" height="7.5" rx="2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.4 3.8 12.5 4.7 12.9 6" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
    </svg>
  );
}

export function IconMic({ size = 18, muted = false, className, ...rest }: VelumIconProps & { muted?: boolean }) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="7.5" y="3.2" width="5" height="8.2" rx="2.5" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M5 9.8C5 12.5 7.2 14.5 10 14.5C12.8 14.5 15 12.5 15 9.8M10 14.5V17"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      {muted && <path d="M4 4L16 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
}

export function IconShield({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 2.8L16 5.4V10.1C16 13.7 13.4 16.2 10 17.2C6.6 16.2 4 13.7 4 10.1V5.4L10 2.8Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path d="M7.4 10.1L9.2 11.9L12.8 8.2" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconKey({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="7" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M10.2 10H16.8M14.2 10V12.6M16.5 10V12" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
    </svg>
  );
}

export function IconHelp({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M7.9 7.8C8.1 6.7 9 6 10.1 6C11.4 6 12.2 6.8 12.2 7.8C12.2 9 10.5 9.4 10.1 10.6V11.2"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <circle cx="10.1" cy="13.8" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function IconEye({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M2.6 10C4.2 6.8 6.9 5.2 10 5.2C13.1 5.2 15.8 6.8 17.4 10C15.8 13.2 13.1 14.8 10 14.8C6.9 14.8 4.2 13.2 2.6 10Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconMaximize({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12.5 3.5H16.5V7.5M7.5 16.5H3.5V12.5M16.5 3.5L11.8 8.2M3.5 16.5L8.2 11.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconRotateCcw({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.2 8.2A6.2 6.2 0 1 1 5.6 14.4M4.2 4.4V8.2H8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconChevronLeft({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M12.2 5L7.2 10L12.2 15" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconChevronRight({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M7.8 5L12.8 10L7.8 15" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBookmarkPlus({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M5 4.2C5 3.65 5.45 3.2 6 3.2H14C14.55 3.2 15 3.65 15 4.2V16.6L10 13.6L5 16.6V4.2Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path d="M10 6.8V10.6M8.1 8.7H11.9" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    </svg>
  );
}

export function IconGroup({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.5 2" />
      <rect x="5.8" y="5.8" width="4.4" height="4.4" rx="0.8" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9.8" y="9.8" width="4.4" height="4.4" rx="0.8" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function IconAlignLeft({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.5 3.5V16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="6.2" y="5.2" width="9.8" height="3.2" rx="1" stroke="currentColor" strokeWidth="1.45" />
      <rect x="6.2" y="11.2" width="6.4" height="3.2" rx="1" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconAlignCenterH({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M10 3.2V16.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="4.5" y="5.4" width="11" height="3.2" rx="1" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.45" />
      <rect x="6.5" y="11.4" width="7" height="3.2" rx="1" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconAlignRight({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M16.5 3.5V16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="4" y="5.2" width="9.8" height="3.2" rx="1" stroke="currentColor" strokeWidth="1.45" />
      <rect x="7.4" y="11.2" width="6.4" height="3.2" rx="1" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconAlignTop({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.5 3.5H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="5.2" y="6.2" width="3.2" height="9.8" rx="1" stroke="currentColor" strokeWidth="1.45" />
      <rect x="11.2" y="6.2" width="3.2" height="6.4" rx="1" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconAlignMiddleV({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.2 10H16.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="5.4" y="4.5" width="3.2" height="11" rx="1" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.45" />
      <rect x="11.4" y="6.5" width="3.2" height="7" rx="1" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconAlignBottom({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.5 16.5H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="5.2" y="4" width="3.2" height="9.8" rx="1" stroke="currentColor" strokeWidth="1.45" />
      <rect x="11.2" y="7.4" width="3.2" height="6.4" rx="1" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconDistributeH({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.5 4V16M16.5 4V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="7.8" y="6" width="4.4" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconTidyGrid({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3.5" y="3.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
      <rect x="11.5" y="3.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
      <rect x="3.5" y="11.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
      <rect x="11.5" y="11.5" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
    </svg>
  );
}

export function IconSignIn({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M11 4H15C15.8 4 16.5 4.7 16.5 5.5V14.5C16.5 15.3 15.8 16 15 16H11M8.2 6.5L11.8 10L8.2 13.5M11.5 10H3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSignOut({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M9 4H5C4.2 4 3.5 4.7 3.5 5.5V14.5C3.5 15.3 4.2 16 5 16H9M13.2 6.5L16.8 10L13.2 13.5M16.5 10H8.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconUpvote({ size = 14, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 4.5L15.2 12.8H4.8L10 4.5Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ============================================================================
 * 6. EXTENDED ARCHITECTURAL STUDIO & CANVAS PRECISION ICONS (20x20 Grid)
 * ============================================================================ */

export function IconChevronDown({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M5 7.6L10 12.6L15 7.6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconMoreHorizontal({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="4.8" cy="10" r="1.35" fill="currentColor" />
      <circle cx="10" cy="10" r="1.35" fill="currentColor" />
      <circle cx="15.2" cy="10" r="1.35" fill="currentColor" />
    </svg>
  );
}

export function IconHighlighter({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M8.4 10.6L3.6 15.4V17H8.8L11.2 14.6M16.8 9.2L13.1 12.9C12.3 13.7 11.1 13.7 10.3 12.9L7.1 9.7C6.3 8.9 6.3 7.7 7.1 6.9L10.8 3.2"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.6 5.2L14.8 10.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconEyedropper({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12.8 3.4C13.7 2.5 15.1 2.5 16 3.4L16.6 4C17.5 4.9 17.5 6.3 16.6 7.2L14.6 9.2L10.8 5.4L12.8 3.4Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path
        d="M9.8 4.4L15.6 10.2M11.6 6.2L4.2 13.6L3.4 16.6L6.4 15.8L13.8 8.4"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconFlipHorizontal({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M10 3.2V16.8" stroke="currentColor" strokeWidth="1.5" strokeDasharray="1.8 2.2" strokeLinecap="round" />
      <path d="M7.2 6.2L3.4 10L7.2 13.8V6.2Z" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
      <path d="M12.8 6.2L16.6 10L12.8 13.8V6.2Z" fill="currentColor" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFlipVertical({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.2 10H16.8" stroke="currentColor" strokeWidth="1.5" strokeDasharray="1.8 2.2" strokeLinecap="round" />
      <path d="M6.2 7.2L10 3.4L13.8 7.2H6.2Z" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
      <path d="M6.2 12.8L10 16.6L13.8 12.8H6.2Z" fill="currentColor" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBranch({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="4.5" cy="10" r="2.1" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="15.5" cy="5.5" r="2.1" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="15.5" cy="14.5" r="2.1" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M6.6 10H9.4C10.8 10 11.4 5.5 13.4 5.5M9.4 10C10.8 10 11.4 14.5 13.4 14.5"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconFlowPulse({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M2.6 10H6.1L8.1 6L11.9 14L13.9 10H17.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconLink({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M8.2 11.8L11.8 8.2M6.4 8.8L4.8 10.4C3.6 11.6 3.6 13.6 4.8 14.8C6 16 8 16 9.2 14.8L10.8 13.2M13.6 11.2L15.2 9.6C16.4 8.4 16.4 6.4 15.2 5.2C14 4 12 4 10.8 5.2L9.2 6.8"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSwap({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3.5 6.8H16.2M13.2 3.8L16.2 6.8L13.2 9.8M16.5 13.2H3.8M6.8 10.2L3.8 13.2L6.8 16.2"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconUntangle({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="2.8" y="3.8" width="4.8" height="4.8" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="12.4" y="3.8" width="4.8" height="4.8" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <rect x="12.4" y="11.4" width="4.8" height="4.8" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7.6 6.2H12.4M10 6.2V13.8H12.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFormatPainter({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3.8" y="3.5" width="9.6" height="4.8" rx="1.2" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M13.4 5.9H15.8V9.5L10 11.4V16.2"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconBookmark({ size = 16, filled, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M5.2 4.2C5.2 3.65 5.65 3.2 6.2 3.2H13.8C14.35 3.2 14.8 3.65 14.8 4.2V16.6L10 13.4L5.2 16.6V4.2Z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.16 : 0}
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconDatabase({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <ellipse cx="10" cy="5.2" rx="6" ry="2.2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M4 5.2V10C4 11.2 6.7 12.2 10 12.2C13.3 12.2 16 11.2 16 10V5.2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M4 10V14.8C4 16 6.7 17 10 17C13.3 17 16 16 16 14.8V10" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconVectorCurve({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M4.2 15.8L15.8 4.2M6.8 4.2H4.2V6.8M13.2 15.8H15.8V13.2" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="10" r="1.8" fill="currentColor" />
    </svg>
  );
}

export function IconFrameCard({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3.2" y="4" width="13.6" height="12" rx="2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M6.6 7.5H13.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconExpand({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12.5 3.5H16.5V7.5M7.5 16.5H3.5V12.5M16.5 3.5L11.5 8.5M3.5 16.5L8.5 11.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSidebarRight({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3" y="3.8" width="14" height="12.4" rx="2.2" stroke="currentColor" strokeWidth="1.55" />
      <path d="M12.2 3.8V16.2" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconFilter({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3.2 4.5H16.8L11.6 10.6V15.5L8.4 14V10.6L3.2 4.5Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconRefresh({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M15.8 9.2A5.8 5.8 0 1 1 14 5.6M14.4 3.4V6.2H11.6"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconFileText({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M5.2 2.8H11.5L15 6.3V16.2C15 16.8 14.5 17.2 14 17.2H5.2C4.6 17.2 4.2 16.8 4.2 16.2V3.8C4.2 3.2 4.6 2.8 5.2 2.8Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path d="M7 9.8H12.4M7 12.8H10.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconStamp({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="7.7" cy="8.6" r="0.95" fill="currentColor" />
      <circle cx="12.3" cy="8.6" r="0.95" fill="currentColor" />
      <path
        d="M7.2 11.7C7.9 12.9 8.9 13.4 10 13.4C11.1 13.4 12.1 12.9 12.8 11.7"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconEyeOff({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M3.2 3.2L16.8 16.8M8.3 5.5C8.85 5.3 9.42 5.2 10 5.2C13.1 5.2 15.8 6.8 17.4 10C16.7 11.4 15.8 12.5 14.7 13.3M6.1 6.5C4.6 7.3 3.4 8.5 2.6 10C4.2 13.2 6.9 14.8 10 14.8C11.1 14.8 12.1 14.6 13.1 14.1"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSection({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3" y="4.5" width="14" height="12" rx="2.4" stroke="currentColor" strokeWidth="1.55" />
      <path d="M3 8.2H9.6C10.2 8.2 10.6 7.8 10.6 7.2V4.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function IconBell({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M10 2.5C7.5 2.5 5.8 4.2 5.8 6.8V11.2L4.2 13.5H15.8L14.2 11.2V6.8C14.2 4.2 12.5 2.5 10 2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.2 14.8C8.5 16 9.2 16.8 10 16.8C10.8 16.8 11.5 16 11.8 14.8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ============================================================================
 * 5. PRECISION WORKSPACE & STUDIO MICRO-GLYPHS (1.6px Optical Stroke)
 * ============================================================================ */

export function IconArrowLeft({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M16 10H4M4 10L8.5 5.5M4 10L8.5 14.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconChevronUp({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M5 12.2L10 7.2L15 12.2" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconEditPencil({ size = 15, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M13.2 3.8L16.2 6.8L7.4 15.6H4.4V12.6L13.2 3.8Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      <path d="M11.2 5.8L14.2 8.8" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    </svg>
  );
}

export function IconClock({ size = 15, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.55" />
      <path d="M10 6.2V10L12.6 11.6" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSliders({ size = 16, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3.5 6H16.5M3.5 14H16.5" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
      <circle cx="7.5" cy="6" r="2" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.55" />
      <circle cx="12.5" cy="14" r="2" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.55" />
    </svg>
  );
}

export function IconBpmnStart({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="6.6" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function IconBpmnTimer({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="10" cy="10" r="5" stroke="currentColor" strokeWidth="1.25" />
      <path d="M10 7.2V10L11.8 11.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBpmnEnd({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="10" cy="10" r="6.4" stroke="currentColor" strokeWidth="2.6" />
    </svg>
  );
}

export function IconBpmnGateway({ size = 18, className, ...rest }: VelumIconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M10 2.8L17.2 10L10 17.2L2.8 10L10 2.8Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7.6 7.6L12.4 12.4M12.4 7.6L7.6 12.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}




