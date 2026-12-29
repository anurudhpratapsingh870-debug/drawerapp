import { useId, type ReactNode } from 'react';

/**
 * Calque Signature Drafting-Studio Instruments (Original 3D-lit SVG artwork)
 *
 * Shared across Trace (Sketch), Huddle (Workshop), and Schema (Architect).
 * Visual direction: tactile Japanese architectural stationery — brushed aluminum,
 * warm lacquered cedar, cobalt-anodized accents, frosted acrylic geometry, and
 * layered linen note paper — rendered on an integer 32x32 grid with per-instance
 * scoped gradient IDs so shadows and highlights never collide in the DOM.
 */
function renderInstrumentArtwork(name: string, uid: string): ReactNode {
  const g = (k: string) => `${uid}-${k}`;

  switch (name) {
    case 'selection':
      return (
        <g>
          <defs>
            <linearGradient id={g('sel')} x1="6" y1="4" x2="23" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <filter id={g('sh')} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1.4" stdDeviation="1.1" floodColor="#0F172A" floodOpacity="0.22" />
            </filter>
          </defs>
          <g filter={`url(#${g('sh')})`}>
            <path
              d="M7.5 4.2L25 15.2L16.3 16.9L12.7 26.8L7.5 4.2Z"
              fill={`url(#${g('sel')})`}
              stroke="var(--velum-surface)"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M10.4 8.8L20.1 14.9L14.8 16L13.1 21L10.4 8.8Z"
              fill="#FFFFFF"
              fillOpacity="0.16"
              stroke="none"
            />
          </g>
        </g>
      );

    case 'hand':
      return (
        <g>
          <defs>
            <linearGradient id={g('hand')} x1="10" y1="4" x2="24" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E6E9F0" />
            </linearGradient>
          </defs>
          <path
            d="M11.6 15.2V8.2a1.85 1.85 0 0 1 3.7 0v5.4m0-6a1.85 1.85 0 0 1 3.7 0V13.8m0-4.6a1.85 1.85 0 0 1 3.7 0v7.6c0 5.4-3.5 9.6-8.9 9.6-4 0-6.5-2.1-8.3-5.6l-1.9-3.8a1.75 1.75 0 0 1 3.1-1.6l2.1 3"
            fill={`url(#${g('hand')})`}
            stroke="#334155"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12.5 18.8h6.4" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );

    case 'rectangle':
      return (
        <g>
          <defs>
            <linearGradient id={g('rect')} x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A594FF" />
              <stop offset="55%" stopColor="#7C6BF2" />
              <stop offset="100%" stopColor="#5B4BE0" />
            </linearGradient>
            <linearGradient id={g('rect-hi')} x1="6" y1="7" x2="24" y2="15" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          {/* Soft grounded shadow */}
          <rect x="4.5" y="9.2" width="23" height="17.8" rx="5.2" fill="#3B2FB8" fillOpacity="0.2" stroke="none" />
          {/* Main frosted acrylic block */}
          <rect
            x="4.5"
            y="6.4"
            width="23"
            height="18.2"
            rx="5.2"
            fill={`url(#${g('rect')})`}
            stroke="#4838C4"
            strokeWidth="1.2"
          />
          {/* Inner bevel highlight */}
          <rect
            x="6.2"
            y="8.1"
            width="19.6"
            height="6.4"
            rx="3.2"
            fill={`url(#${g('rect-hi')})`}
            stroke="none"
          />
          <rect
            x="5.6"
            y="7.5"
            width="20.8"
            height="16"
            rx="4.2"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.32"
            strokeWidth="0.9"
          />
        </g>
      );

    case 'diamond':
      return (
        <g>
          <defs>
            <linearGradient id={g('dia')} x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE173" />
              <stop offset="55%" stopColor="#F5B82E" />
              <stop offset="100%" stopColor="#D9820B" />
            </linearGradient>
          </defs>
          <path d="M16 5.2L27.8 17L16 28.8L4.2 17L16 5.2Z" fill="#9A5B04" fillOpacity="0.18" stroke="none" />
          <path
            d="M16 3.2L27.8 15L16 26.8L4.2 15L16 3.2Z"
            fill={`url(#${g('dia')})`}
            stroke="#A86106"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M16 6.1L24.2 14.3L16 11.4L7.8 14.3L16 6.1Z" fill="#FFFFFF" fillOpacity="0.48" stroke="none" />
        </g>
      );

    case 'ellipse':
      return (
        <g>
          <defs>
            <radialGradient id={g('ell')} cx="36%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#93DBFF" />
              <stop offset="55%" stopColor="#3B9CFF" />
              <stop offset="100%" stopColor="#1D64D8" />
            </radialGradient>
          </defs>
          <ellipse cx="16" cy="18.2" rx="11.2" ry="9.8" fill="#1D4ED8" fillOpacity="0.18" stroke="none" />
          <circle
            cx="16"
            cy="15.6"
            r="11.2"
            fill={`url(#${g('ell')})`}
            stroke="#1E4FB5"
            strokeWidth="1.15"
          />
          <path
            d="M9.6 11.4C11.4 8.2 14.4 6.9 17.8 7.1"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeOpacity="0.68"
          />
          <circle cx="20.8" cy="9.2" r="1.15" fill="#FFFFFF" fillOpacity="0.58" stroke="none" />
        </g>
      );

    case 'arrow':
      return (
        <g>
          <defs>
            <linearGradient id={g('arr-dot')} x1="3" y1="21" x2="10" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8090FF" />
              <stop offset="100%" stopColor="#3B4BE0" />
            </linearGradient>
          </defs>
          <path
            d="M6.4 24.4C12.2 24.4 11.4 15.8 16.4 15.8C20.8 15.8 20.6 8.2 25.8 8.2"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
          />
          <path
            d="M21.4 4.4L26.6 8.2L21.4 12"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="6.4"
            cy="24.4"
            r="3.4"
            fill={`url(#${g('arr-dot')})`}
            stroke="var(--velum-surface)"
            strokeWidth="1.4"
          />
        </g>
      );

    case 'line':
      return (
        <g>
          <path d="M7.2 24.8L24.8 7.2" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="7.2" cy="24.8" r="3.2" fill="#3B9CFF" stroke="var(--velum-surface)" strokeWidth="1.35" />
          <circle cx="24.8" cy="7.2" r="3.2" fill="#7C6BF2" stroke="var(--velum-surface)" strokeWidth="1.35" />
        </g>
      );

    case 'freedraw':
      return (
        <g transform="rotate(32 16 16)">
          <defs>
            <linearGradient id={g('pen-body')} x1="11" y1="9" x2="21" y2="9" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE169" />
              <stop offset="48%" stopColor="#F5B82E" />
              <stop offset="100%" stopColor="#D98A0C" />
            </linearGradient>
            <linearGradient id={g('pen-ferrule')} x1="11" y1="0" x2="21" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="50%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={g('pen-eraser')} x1="11" y1="0" x2="21" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="60%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
          {/* Soft cast shadow */}
          <path d="M12 22.5L20 22.5L16 30.2Z" fill="#0F172A" fillOpacity="0.14" stroke="none" transform="translate(1 1)" />
          {/* Coral-pink drafting eraser */}
          <path
            d="M11 5.6Q11 2.2 14.2 2.2H17.8Q21 2.2 21 5.6V7.6H11V5.6Z"
            fill={`url(#${g('pen-eraser')})`}
            stroke="#9F1239"
            strokeWidth="1.05"
          />
          {/* Brushed aluminum ferrule with crimp ribs */}
          <rect x="11" y="7.2" width="10" height="4" fill={`url(#${g('pen-ferrule')})`} stroke="#475569" strokeWidth="1" />
          <line x1="11.6" y1="8.7" x2="20.4" y2="8.7" stroke="#64748B" strokeWidth="0.7" />
          <line x1="11.6" y1="10" x2="20.4" y2="10" stroke="#64748B" strokeWidth="0.7" />
          {/* Faceted warm cedar-yellow barrel */}
          <rect x="11" y="11.2" width="10" height="10.4" fill={`url(#${g('pen-body')})`} stroke="#92400E" strokeWidth="1.05" />
          <line x1="14.2" y1="11.2" x2="14.2" y2="21.6" stroke="#FEF08A" strokeWidth="1.1" strokeOpacity="0.85" />
          <line x1="17.8" y1="11.2" x2="17.8" y2="21.6" stroke="#B45309" strokeWidth="0.9" strokeOpacity="0.5" />
          {/* Sharpened pale wood cone */}
          <path
            d="M11 21.6H21L16 29.6L11 21.6Z"
            fill="#FDE8B0"
            stroke="#92400E"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Graphite nib */}
          <path d="M14.1 26.5H17.9L16 29.6L14.1 26.5Z" fill="#0F172A" stroke="none" />
          <path d="M14.8 26.6H15.8L15.6 28.4Z" fill="#475569" stroke="none" />
        </g>
      );

    case 'scale':
      return (
        <g transform="rotate(-36 16 16)">
          <defs>
            <linearGradient id={g('ruler')} x1="2" y1="10" x2="2" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF0B3" />
              <stop offset="52%" stopColor="#F8D26A" />
              <stop offset="100%" stopColor="#D99B26" />
            </linearGradient>
          </defs>
          <rect x="2.2" y="12.2" width="27.6" height="10.4" rx="2.6" fill="#78350F" fillOpacity="0.16" stroke="none" />
          <rect
            x="2.2"
            y="10.6"
            width="27.6"
            height="10.6"
            rx="2.6"
            fill={`url(#${g('ruler')})`}
            stroke="#92400E"
            strokeWidth="1.15"
          />
          <rect x="3.8" y="12" width="24.4" height="2.2" rx="1" fill="#FFFFFF" fillOpacity="0.58" stroke="none" />
          <path
            d="M6.2 10.6v4.6M9.4 10.6v2.7M12.6 10.6v4.6M15.8 10.6v2.7M19 10.6v4.6M22.2 10.6v2.7M25.4 10.6v4.6"
            stroke="#713F12"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <line x1="6" y1="18.2" x2="26" y2="18.2" stroke="#B45309" strokeWidth="0.9" strokeOpacity="0.42" />
        </g>
      );

    case 'sticky':
      return (
        <g>
          <defs>
            <linearGradient id={g('stk-back')} x1="6" y1="4" x2="26" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#86EFAC" />
              <stop offset="100%" stopColor="#22C55E" />
            </linearGradient>
            <linearGradient id={g('stk-front')} x1="4" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#EAB308" />
            </linearGradient>
          </defs>
          {/* Stacked rear mint note */}
          <rect
            x="6.2"
            y="4"
            width="20.4"
            height="20.4"
            rx="2.8"
            fill={`url(#${g('stk-back')})`}
            stroke="#15803D"
            strokeWidth="1.05"
            transform="rotate(7 16 14)"
          />
          {/* Front linen-yellow note with peeled corner */}
          <path
            d="M4.6 6.2A2.1 2.1 0 0 1 6.7 4.1H24A2.1 2.1 0 0 1 26.1 6.2V19.6L19.4 26.3H6.7A2.1 2.1 0 0 1 4.6 24.2V6.2Z"
            fill={`url(#${g('stk-front')})`}
            stroke="#CA8A04"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d="M19.4 26.3V21.2A1.6 1.6 0 0 1 21 19.6H26.1L19.4 26.3Z"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <rect x="8.2" y="9.6" width="12.6" height="1.9" rx="0.95" fill="#78350F" fillOpacity="0.34" stroke="none" />
          <rect x="8.2" y="13.8" width="9" height="1.9" rx="0.95" fill="#78350F" fillOpacity="0.24" stroke="none" />
        </g>
      );

    case 'eraser':
      return (
        <g>
          <defs>
            <linearGradient id={g('er-pink')} x1="6" y1="8" x2="26" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="100%" stopColor="#F43F5E" />
            </linearGradient>
          </defs>
          <path
            d="M4.4 20.1L16.6 7.6a2.4 2.4 0 0 1 3.4 0l6.2 6.2a2.4 2.4 0 0 1 0 3.4L17 26.4H10.6L4.4 20.1Z"
            fill={`url(#${g('er-pink')})`}
            stroke="#9F1239"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M4.4 20.1L10.4 14l6.8 6.8-5.6 5.6H10.6L4.4 20.1Z"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M11.6 26.4H27.2" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'text':
      return (
        <g>
          <defs>
            <linearGradient id={g('txt-bg')} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F1F5F9" />
            </linearGradient>
          </defs>
          <rect
            x="4.5"
            y="4.5"
            width="23"
            height="23"
            rx="5.5"
            fill={`url(#${g('txt-bg')})`}
            stroke="#CBD5E1"
            strokeWidth="1.35"
          />
          <path
            d="M9.6 11.4V9.2H22.4V11.4M16 9.2V22.8M12.6 22.8H19.4"
            stroke="#0F172A"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'frame':
      return (
        <g>
          <rect
            x="4.2"
            y="8.4"
            width="23.6"
            height="18.6"
            rx="3.8"
            fill="#EEF2FF"
            stroke="#4F46E5"
            strokeWidth="1.45"
            strokeDasharray="3.4 2.4"
          />
          <rect x="6.8" y="4.6" width="12.2" height="5.6" rx="2.8" fill="#4F46E5" stroke="none" />
          <rect x="9" y="13.8" width="14" height="8.6" rx="2.4" fill="#93C5FD" fillOpacity="0.48" stroke="#60A5FA" strokeWidth="1" />
        </g>
      );

    case 'shapes':
      return (
        <g>
          <defs>
            <linearGradient id={g('sh-sq')} x1="3" y1="5" x2="19" y2="21" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#B8A9FF" />
              <stop offset="100%" stopColor="#6D5EF5" />
            </linearGradient>
            <radialGradient id={g('sh-ci')} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#93DBFF" />
              <stop offset="100%" stopColor="#2563EB" />
            </radialGradient>
          </defs>
          <rect
            x="3.6"
            y="4.8"
            width="16.8"
            height="16.8"
            rx="4.2"
            fill={`url(#${g('sh-sq')})`}
            stroke="#4C3EC7"
            strokeWidth="1.1"
          />
          <circle
            cx="20.4"
            cy="20.4"
            r="7.8"
            fill={`url(#${g('sh-ci')})`}
            stroke="#1D4ED8"
            strokeWidth="1.15"
          />
          <path d="M16.2 17.4c1.1-1.6 2.9-2.4 4.8-2.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.65" />
        </g>
      );

    case 'database':
      return (
        <g>
          <defs>
            <linearGradient id={g('db-top')} x1="6" y1="4" x2="26" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id={g('db-body')} x1="6" y1="10" x2="26" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
          </defs>
          <path
            d="M5.6 8.4V23.6C5.6 25.9 10.2 27.8 16 27.8C21.8 27.8 26.4 25.9 26.4 23.6V8.4"
            fill={`url(#${g('db-body')})`}
            stroke="#0284C7"
            strokeWidth="1.35"
          />
          <path d="M5.6 16C5.6 18.3 10.2 20.2 16 20.2C21.8 20.2 26.4 18.3 26.4 16" stroke="#0284C7" strokeWidth="1.25" />
          <ellipse cx="16" cy="8.4" rx="10.4" ry="4.2" fill={`url(#${g('db-top')})`} stroke="#0369A1" strokeWidth="1.25" />
          <ellipse cx="16" cy="8.1" rx="6" ry="1.6" fill="#FFFFFF" fillOpacity="0.44" stroke="none" />
        </g>
      );

    case 'comment':
      return (
        <g>
          <defs>
            <linearGradient id={g('cmt')} x1="5" y1="4" x2="27" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EEF2FF" />
              <stop offset="100%" stopColor="#DBEAFE" />
            </linearGradient>
          </defs>
          <path
            d="M5.4 8.2A3.6 3.6 0 0 1 9 4.6H23A3.6 3.6 0 0 1 26.6 8.2V18.2A3.6 3.6 0 0 1 23 21.8H13.4L7.4 27V21.8H9A3.6 3.6 0 0 1 5.4 18.2V8.2Z"
            fill={`url(#${g('cmt')})`}
            stroke="#2563EB"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <line x1="10.6" y1="11.2" x2="21.4" y2="11.2" stroke="#1D4ED8" strokeWidth="1.9" strokeLinecap="round" />
          <line x1="10.6" y1="15.8" x2="17.2" y2="15.8" stroke="#3B82F6" strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );

    case 'ai':
      return (
        <g>
          <defs>
            <linearGradient id={g('ai-ring')} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="50%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
          <circle cx="16" cy="16" r="11" fill={`url(#${g('ai-ring')})`} fillOpacity="0.16" stroke={`url(#${g('ai-ring')})`} strokeWidth="1.35" />
          <circle cx="16" cy="9.2" r="2.9" fill="#6366F1" stroke="none" />
          <circle cx="10.2" cy="19.6" r="2.9" fill="#A855F7" stroke="none" />
          <circle cx="21.8" cy="19.6" r="2.9" fill="#EC4899" stroke="none" />
          <circle cx="16" cy="16" r="2.4" fill={`url(#${g('ai-ring')})`} stroke="#FFFFFF" strokeWidth="1.1" />
        </g>
      );

    default:
      return null;
  }
}

export function Instrument({ name, fallback }: { name: string; fallback?: ReactNode }) {
  const rawId = useId();
  const uid = `cq-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const art = renderInstrumentArtwork(name, uid);

  if (!art) return <>{fallback}</>;

  return (
    <svg
      className="calque-instrument"
      width="26"
      height="26"
      viewBox="0 0 32 32"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      shapeRendering="geometricPrecision"
    >
      {art}
    </svg>
  );
}
