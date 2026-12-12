import React from 'react';

/**
 * Custom architectural & isometric vector artworks crafted for Velum Studio.
 * Uses multi-stop mineral gradients, precision isometric planes, and semantic CSS tokens
 * so both Light (Alabaster) and Dark (Obsidian) modes render with gallery-grade depth.
 */

export function IsometricArchitectureSculptureSVG({ className = 'w-full h-full' }: { className?: string }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`iso-cobalt-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1b43c6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1b43c6" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={`iso-emerald-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0e7750" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#0e7750" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id={`iso-brass-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b86a12" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#b86a12" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* Base Isometric Drafting Plane */}
      <polygon
        points="180,34 316,104 180,174 44,104"
        fill="var(--velum-surface)"
        stroke="var(--velum-border-strong)"
        strokeWidth="1.4"
      />
      {/* Isometric Grid Hairlines */}
      <path
        d="M112 69L248 139M146 51.5L282 121.5M78 86.5L214 156.5M248 69L112 139M214 51.5L78 121.5M282 86.5L146 156.5"
        stroke="var(--velum-border)"
        strokeWidth="0.9"
        strokeDasharray="3 3"
      />

      {/* Middle Elevated Translucent Vellum Layer (Floating Plane 1) */}
      <g className="velum-iso-float-mid">
        <polygon
          points="180,22 292,80 180,138 68,80"
          fill={`url(#iso-cobalt-${uid})`}
          stroke="var(--velum-accent)"
          strokeWidth="1.5"
        />

        {/* Left Emerald Synthesis Node Prism */}
        <polygon
          points="118,62 154,80 118,98 82,80"
          fill={`url(#iso-emerald-${uid})`}
          stroke="var(--velum-pine)"
          strokeWidth="1.5"
        />
        <circle cx="118" cy="80" r="3.5" fill="var(--velum-pine)" />

        {/* Right Brass Decision Diamond Prism */}
        <polygon
          points="236,62 272,80 236,98 200,80"
          fill={`url(#iso-brass-${uid})`}
          stroke="var(--velum-brass)"
          strokeWidth="1.5"
        />
        <circle cx="236" cy="80" r="3.5" fill="var(--velum-brass)" />
      </g>

      {/* Top Crown Spatial Hub (Floating Plane 2) */}
      <g className="velum-iso-float-top">
        <polygon
          points="180,10 228,35 180,60 132,35"
          fill="var(--velum-surface)"
          stroke="var(--velum-accent)"
          strokeWidth="1.75"
        />
        <circle cx="180" cy="35" r="4.5" fill="var(--velum-accent)" />

        {/* Precision Vector Flow Connectors + Live Pulse Overlay */}
        <path
          d="M180 60V80M118 80L180 48L236 80"
          stroke="var(--velum-accent)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        <path
          d="M180 60V80M118 80L180 48L236 80"
          stroke="var(--velum-accent)"
          strokeWidth="2.1"
          strokeLinecap="round"
          className="velum-connector-pulse-line"
        />
      </g>

      {/* Corner Measurement Ticks */}
      <circle cx="180" cy="174" r="3" fill="var(--velum-accent)" />
      <circle cx="44" cy="104" r="2.5" fill="var(--velum-ink-muted)" />
      <circle cx="316" cy="104" r="2.5" fill="var(--velum-ink-muted)" />
    </svg>
  );
}

export function EmptyWorkspaceIllustration({ className = 'w-48 h-36' }: { className?: string }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 240 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`ew-cobalt-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1b43c6" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1b43c6" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id={`ew-brass-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b86a12" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#b86a12" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={`ew-pine-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0e7750" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#0e7750" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* Layered Drafting Sheet Stack */}
      <rect
        x="30"
        y="24"
        width="180"
        height="112"
        rx="14"
        fill="var(--velum-surface-muted)"
        stroke="var(--velum-border)"
        strokeWidth="1.2"
      />
      <rect
        x="24"
        y="18"
        width="180"
        height="112"
        rx="14"
        fill="var(--velum-surface)"
        stroke="var(--velum-border-strong)"
        strokeWidth="1.4"
      />
      {/* Architectural Coordinate Crosshairs */}
      <path
        d="M24 55H204M24 92H204M82 18V130M146 18V130"
        stroke="var(--velum-border)"
        strokeWidth="1"
        strokeDasharray="3 4"
      />

      {/* Primary Cobalt Architecture Node */}
      <rect
        x="44"
        y="38"
        width="62"
        height="38"
        rx="8"
        fill={`url(#ew-cobalt-${uid})`}
        stroke="var(--velum-accent)"
        strokeWidth="1.6"
      />
      <path d="M55 52H92M55 61H80" stroke="var(--velum-accent)" strokeWidth="1.6" strokeLinecap="round" />

      {/* Precision Selection Handles */}
      <rect x="41.5" y="35.5" width="5" height="5" rx="1" fill="var(--velum-surface)" stroke="var(--velum-accent)" strokeWidth="1.25" />
      <rect x="103.5" y="35.5" width="5" height="5" rx="1" fill="var(--velum-surface)" stroke="var(--velum-accent)" strokeWidth="1.25" />
      <rect x="41.5" y="73.5" width="5" height="5" rx="1" fill="var(--velum-surface)" stroke="var(--velum-accent)" strokeWidth="1.25" />
      <rect x="103.5" y="73.5" width="5" height="5" rx="1" fill="var(--velum-surface)" stroke="var(--velum-accent)" strokeWidth="1.25" />

      {/* Top-Right Emerald Pill Node */}
      <rect
        x="136"
        y="34"
        width="52"
        height="26"
        rx="13"
        fill={`url(#ew-pine-${uid})`}
        stroke="var(--velum-pine)"
        strokeWidth="1.5"
      />
      <circle cx="149" cy="47" r="3" fill="var(--velum-pine)" />
      <path d="M157 47H176" stroke="var(--velum-pine)" strokeWidth="1.5" strokeLinecap="round" />

      {/* Curved Bezier Connector & Orthogonal Route */}
      <path
        d="M106 54C118 54 122 47 134 47"
        stroke="var(--velum-accent)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M106 62H122V92H138"
        stroke="var(--velum-ink-muted)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M134 88.5L139 92L134 95.5" stroke="var(--velum-ink-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Brass Decision Gate Diamond */}
      <path
        d="M162 72L184 92L162 112L140 92L162 72Z"
        fill={`url(#ew-brass-${uid})`}
        stroke="var(--velum-brass)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="162" cy="92" r="3" fill="var(--velum-brass)" />
    </svg>
  );
}

export function EmptyTrashIllustration({ className = 'w-40 h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 124"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <circle
        cx="90"
        cy="62"
        r="46"
        fill="var(--velum-surface-muted)"
        stroke="var(--velum-border-strong)"
        strokeWidth="1.3"
        strokeDasharray="4 4"
      />
      <circle cx="90" cy="62" r="34" fill="var(--velum-surface)" stroke="var(--velum-border)" strokeWidth="1" />
      <path
        d="M66 48H114M78 48V41C78 39.3 79.3 38 81 38H99C100.7 38 102 39.3 102 41V48M72 48L75 84C75.2 86.8 77.5 89 80.3 89H99.7C102.5 89 104.8 86.8 105 84L108 48"
        stroke="var(--velum-ink-secondary)"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M84 59V77M96 59V77" stroke="var(--velum-accent)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="126" cy="34" r="3.5" fill="var(--velum-accent)" fillOpacity="0.45" />
      <circle cx="54" cy="86" r="2.8" fill="var(--velum-brass)" fillOpacity="0.6" />
    </svg>
  );
}

export function EmptySearchIllustration({ className = 'w-44 h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="30"
        y="22"
        width="140"
        height="84"
        rx="12"
        fill="var(--velum-surface)"
        stroke="var(--velum-border-strong)"
        strokeWidth="1.4"
      />
      <path
        d="M48 46H96M48 60H82M48 74H70"
        stroke="var(--velum-border-strong)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle
        cx="126"
        cy="60"
        r="22"
        fill="var(--velum-accent-soft)"
        stroke="var(--velum-accent)"
        strokeWidth="1.75"
      />
      <circle cx="126" cy="60" r="14" stroke="var(--velum-accent)" strokeWidth="1" strokeDasharray="2 3" />
      <path d="M142 76L157 91" stroke="var(--velum-accent)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M119 60H133M126 53V67" stroke="var(--velum-accent)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Precision Architectural Drafting Compass & Vector Calibration Engine SVG
 * Features counter-rotating calibration dials, orbital telemetry nodes, and pulsing data curves.
 */
export function KineticEngineOrbitSVG({ className = 'w-full h-full' }: { className?: string }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={`orbit-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--velum-accent)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--velum-accent)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="180" cy="110" r="88" fill={`url(#orbit-glow-${uid})`} />

      {/* Optical Crosshair Axes */}
      <path
        d="M40 110H320M180 18V202"
        stroke="var(--velum-border-strong)"
        strokeWidth="1"
        strokeDasharray="3 4"
      />

      {/* Outer Vernier Calibration Dial (Slow Orbit) */}
      <g className="velum-orbit-slow">
        <circle
          cx="180"
          cy="110"
          r="82"
          stroke="var(--velum-accent)"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeDasharray="6 6"
        />
        <circle cx="180" cy="28" r="4" fill="var(--velum-accent)" />
        <circle cx="262" cy="110" r="3.5" fill="var(--velum-pine)" />
        <circle cx="180" cy="192" r="3.5" fill="var(--velum-brass)" />
        <circle cx="98" cy="110" r="3.5" fill="var(--velum-accent)" fillOpacity="0.6" />
      </g>

      {/* Inner Precision Ring (Reverse Orbit) */}
      <g className="velum-orbit-reverse">
        <circle
          cx="180"
          cy="110"
          r="54"
          stroke="var(--velum-border-strong)"
          strokeWidth="1.35"
          strokeDasharray="10 4 2 4"
        />
        <rect
          x="176"
          y="52"
          width="8"
          height="8"
          rx="2"
          fill="var(--velum-surface)"
          stroke="var(--velum-accent)"
          strokeWidth="1.5"
        />
        <rect
          x="176"
          y="160"
          width="8"
          height="8"
          rx="2"
          fill="var(--velum-surface)"
          stroke="var(--velum-pine)"
          strokeWidth="1.5"
        />
      </g>

      {/* Pulsing Bezier Vector Splines */}
      <path
        d="M52 152C95 152 128 122 180 110C232 98 265 68 308 68"
        stroke="var(--velum-accent)"
        strokeOpacity="0.28"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M52 152C95 152 128 122 180 110C232 98 265 68 308 68"
        stroke="var(--velum-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="velum-connector-pulse-line"
      />

      {/* Central Elevated Vector Prism */}
      <g className="velum-iso-float-top">
        <polygon
          points="180,84 214,110 180,136 146,110"
          fill="var(--velum-surface)"
          stroke="var(--velum-accent)"
          strokeWidth="1.8"
        />
        <circle cx="180" cy="110" r="5" fill="var(--velum-accent)" />
      </g>

      {/* Corner Framing Brackets */}
      <path
        d="M36 32V20H48M324 32V20H312M36 188V200H48M324 188V200H312"
        stroke="var(--velum-ink-muted)"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Multi-Language Wireframe Compiler Vector Schematic
 * Illustrates hand-sketched blueprint geometry flowing through pulsing vector pipes into code modules.
 */
export function MultiLanguageCompilerFlowSVG({ className = 'w-full h-full' }: { className?: string }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 460 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`ml-accent-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--velum-accent)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--velum-accent)" stopOpacity="0.03" />
        </linearGradient>
      </defs>

      {/* Left: Wireframe Sketch Canvas Card */}
      <rect
        x="16"
        y="24"
        width="124"
        height="102"
        rx="10"
        fill="var(--velum-surface)"
        stroke="var(--velum-border-strong)"
        strokeWidth="1.4"
      />
      <rect x="28" y="36" width="100" height="14" rx="4" fill={`url(#ml-accent-${uid})`} stroke="var(--velum-accent)" strokeWidth="1.2" />
      <rect x="28" y="58" width="44" height="54" rx="5" fill="var(--velum-surface-muted)" stroke="var(--velum-border-strong)" strokeWidth="1.1" />
      <rect x="78" y="58" width="50" height="24" rx="5" fill="var(--velum-surface-muted)" stroke="var(--velum-pine)" strokeWidth="1.1" />
      <rect x="78" y="88" width="50" height="24" rx="5" fill="var(--velum-surface-muted)" stroke="var(--velum-brass)" strokeWidth="1.1" />

      {/* Center: Flowing Topological Parser Hub & Animated Data Pulses */}
      <path
        d="M140 75H194M256 75H312M256 75C282 75 284 36 312 36M256 75C282 75 284 114 312 114"
        stroke="var(--velum-accent)"
        strokeOpacity="0.28"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M140 75H194M256 75H312M256 75C282 75 284 36 312 36M256 75C282 75 284 114 312 114"
        stroke="var(--velum-accent)"
        strokeWidth="2.1"
        strokeLinecap="round"
        className="velum-connector-pulse-line"
      />

      <g className="velum-iso-float-mid">
        <polygon
          points="225,45 256,75 225,105 194,75"
          fill="var(--velum-surface)"
          stroke="var(--velum-accent)"
          strokeWidth="1.7"
        />
        <text
          x="225"
          y="79"
          textAnchor="middle"
          fill="var(--velum-accent)"
          fontFamily="'IBM Plex Mono', monospace"
          fontSize="11"
          fontWeight="700"
        >
          AST
        </text>
      </g>

      {/* Right: Output Multi-Target Code Prisms */}
      {[
        { y: 20, label: 'React TSX', color: 'var(--velum-accent)' },
        { y: 59, label: 'Vue 3 SFC', color: 'var(--velum-pine)' },
        { y: 98, label: 'SVG / Py', color: 'var(--velum-brass)' },
      ].map((target) => (
        <g key={target.label}>
          <rect
            x="312"
            y={target.y}
            width="132"
            height="32"
            rx="8"
            fill="var(--velum-surface)"
            stroke={target.color}
            strokeWidth="1.35"
          />
          <circle cx="328" cy={target.y + 16} r="3.5" fill={target.color} />
          <text
            x="340"
            y={target.y + 20}
            fill="var(--velum-ink)"
            fontFamily="'IBM Plex Mono', monospace"
            fontSize="11"
            fontWeight="600"
          >
            {target.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * Animated Calligraphic Nib & Baseline Typography Ruler SVG
 */
export function TypographyAnatomySpecimenSVG({ className = 'w-full h-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Cap-height, x-height, and Baseline Hairlines */}
      <line x1="8" y1="12" x2="412" y2="12" stroke="var(--velum-border-strong)" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="8" y1="30" x2="412" y2="30" stroke="var(--velum-border)" strokeWidth="1" strokeDasharray="2 4" />
      <line x1="8" y1="50" x2="412" y2="50" stroke="var(--velum-accent)" strokeOpacity="0.45" strokeWidth="1.1" />

      {/* Metric Labels */}
      <text x="12" y="10" fill="var(--velum-ink-muted)" fontFamily="'IBM Plex Mono', monospace" fontSize="8">
        CAP 1.00em
      </text>
      <text x="12" y="28" fill="var(--velum-ink-muted)" fontFamily="'IBM Plex Mono', monospace" fontSize="8">
        X-HT 0.52em
      </text>
      <text x="12" y="60" fill="var(--velum-accent)" fontFamily="'IBM Plex Mono', monospace" fontSize="8">
        BASELINE 0.00
      </text>

      {/* Self-Drawing Continuous Cursive Ribbon */}
      <path
        d="M96 48 C118 14, 146 14, 158 44 C170 62, 196 18, 224 24 C252 30, 266 52, 294 22 C318 4, 344 48, 386 30"
        stroke="var(--velum-accent)"
        strokeOpacity="0.22"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M96 48 C118 14, 146 14, 158 44 C170 62, 196 18, 224 24 C252 30, 266 52, 294 22 C318 4, 344 48, 386 30"
        stroke="var(--velum-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="velum-ink-arrow-path"
      />
      <circle cx="386" cy="30" r="3.5" fill="var(--velum-accent)" />
    </svg>
  );
}
