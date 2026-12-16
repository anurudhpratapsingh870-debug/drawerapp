import React from 'react';

/**
 * Velum Editorial Ink + Hand-Drawn Pen Sketch SVG Illustrations
 * Combines crisp monochrome ink outlines (#000000 light / #ffffff dark),
 * subtle double-pass rough pen sketch contours, and flat pastel color-block fills
 * (#dceeb1 Lime, #c5b0f4 Lilac, #f4ecd6 Cream, #c8e6cd Mint, #efd4d4 Rose, #f3c9b6 Coral).
 * Zero legacy cobalt gradients or heavy shadows.
 */

export function IsometricArchitectureSculptureSVG({ className = 'w-full h-full' }: { className?: string }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      <defs>
        <pattern id={`iso-hatch-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="6" height="6" fill="#dceeb1" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" strokeOpacity="0.16" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Base Editorial Drafting Plane */}
      <polygon
        points="180,38 314,106 180,174 46,106"
        fill="var(--velum-surface)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Hand-drawn subtle double-pass outline on base */}
      <polygon
        points="181,40 311,106 179,172 48,105"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1"
        strokeDasharray="4 3"
      />
      {/* Crisp Grid Hairlines */}
      <path
        d="M113 72L247 140M146.5 55L280.5 123M79.5 89L213.5 157M247 72L113 140M213.5 55L79.5 123M280.5 89L146.5 157"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="0.95"
        strokeDasharray="3 3"
      />

      {/* Middle Floating Plane (Flat Pastel Lime + Mint + Coral Nodes) */}
      <g className="velum-iso-float-mid">
        <polygon
          points="180,24 290,80 180,136 70,80"
          fill="#f4ecd6"
          fillOpacity="0.72"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />

        {/* Left Mint Synthesis Prism */}
        <polygon
          points="118,62 154,80 118,98 82,80"
          fill="#c8e6cd"
          stroke="#000000"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="118" cy="80" r="3.5" fill="#000000" />

        {/* Right Coral Decision Prism */}
        <polygon
          points="236,62 272,80 236,98 200,80"
          fill="#f3c9b6"
          stroke="#000000"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="236" cy="80" r="3.5" fill="#000000" />
      </g>

      {/* Top Crown Spatial Hub (Hatched Lime Plane) */}
      <g className="velum-iso-float-top">
        <polygon
          points="180,10 228,35 180,60 132,35"
          fill={`url(#iso-hatch-${uid})`}
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="180" cy="35" r="4.5" fill="#000000" />

        {/* Precision Vector Connectors */}
        <path
          d="M180 60V80M118 80L180 48L236 80"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        <path
          d="M180 60V80M118 80L180 48L236 80"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          className="velum-connector-pulse-line"
        />
      </g>

      {/* Editorial Registration Ticks */}
      <circle cx="180" cy="174" r="3.2" fill="#c5b0f4" stroke="#000000" strokeWidth="1.3" />
      <path d="M36 106H46M314 106H324" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyWorkspaceIllustration({ className = 'w-52 h-36' }: { className?: string }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      <defs>
        <pattern id={`ew-hatch-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="6" height="6" fill="#dceeb1" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" strokeOpacity="0.18" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Offset Paper Sheet Behind */}
      <rect
        x="32"
        y="24"
        width="178"
        height="112"
        rx="14"
        fill="var(--velum-surface-muted)"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.3"
        strokeDasharray="4 4"
      />

      {/* Crisp Front Editorial Sheet */}
      <rect
        x="24"
        y="16"
        width="178"
        height="112"
        rx="14"
        fill="var(--velum-surface)"
        stroke="currentColor"
        strokeWidth="1.65"
      />

      {/* Subtle Drafting Guide Hairlines */}
      <path
        d="M24 52H202M24 92H202M82 16V128M146 16V128"
        stroke="currentColor"
        strokeOpacity="0.1"
        strokeWidth="1"
        strokeDasharray="3 4"
      />

      {/* Hand-Sketched Lime Wireframe Box with Selection Handles */}
      <rect
        x="42"
        y="36"
        width="64"
        height="40"
        rx="7"
        fill={`url(#ew-hatch-${uid})`}
        stroke="#000000"
        strokeWidth="1.7"
      />
      <path
        d="M44 38.5C64 36.5 85 37.5 104 37.5"
        stroke="#000000"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path d="M53 52H92M53 62H79" stroke="#000000" strokeWidth="1.7" strokeLinecap="round" />

      {/* Crisp Monochrome Selection Handles */}
      <rect x="39" y="33" width="6" height="6" rx="1.2" fill="#ffffff" stroke="#000000" strokeWidth="1.4" />
      <rect x="103" y="33" width="6" height="6" rx="1.2" fill="#ffffff" stroke="#000000" strokeWidth="1.4" />
      <rect x="39" y="73" width="6" height="6" rx="1.2" fill="#ffffff" stroke="#000000" strokeWidth="1.4" />
      <rect x="103" y="73" width="6" height="6" rx="1.2" fill="#ffffff" stroke="#000000" strokeWidth="1.4" />

      {/* Top-Right Lilac Pill Node */}
      <rect
        x="134"
        y="32"
        width="54"
        height="26"
        rx="13"
        fill="#c5b0f4"
        stroke="#000000"
        strokeWidth="1.6"
      />
      <circle cx="147" cy="45" r="3" fill="#000000" />
      <path d="M155 45H176" stroke="#000000" strokeWidth="1.6" strokeLinecap="round" />

      {/* Swooping Hand-Drawn Ink Arrows */}
      <path
        d="M106 52C118 52 121 45 133 45"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M106 62C119 63 118 93 136 93"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeDasharray="3.5 3"
      />
      <path d="M132 89L138 93L132 97" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />

      {/* Warm Cream Decision Diamond */}
      <path
        d="M162 72L185 93L162 114L139 93L162 72Z"
        fill="#f4ecd6"
        stroke="#000000"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <circle cx="162" cy="93" r="3" fill="#000000" />

      {/* Playful Hand-Drawn Sparkle Doodle */}
      <path
        d="M46 105L48.5 99L51 105L57 107.5L51 110L48.5 116L46 110L40 107.5L46 105Z"
        fill="#f3c9b6"
        stroke="#000000"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EmptySharedIllustration({ className = 'w-48 h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 210 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      {/* Left Studio Board Card */}
      <rect
        x="22"
        y="28"
        width="68"
        height="72"
        rx="12"
        fill="#f4ecd6"
        stroke="#000000"
        strokeWidth="1.7"
      />
      <path d="M35 48H75M35 60H64M35 72H56" stroke="#000000" strokeWidth="1.6" strokeLinecap="round" />

      {/* Right Collaborator Card */}
      <rect
        x="120"
        y="32"
        width="68"
        height="68"
        rx="12"
        fill="#c5b0f4"
        stroke="#000000"
        strokeWidth="1.7"
      />
      <circle cx="154" cy="57" r="10" fill="#ffffff" stroke="#000000" strokeWidth="1.6" />
      <path d="M138 84C141 75 167 75 170 84" stroke="#000000" strokeWidth="1.6" strokeLinecap="round" />

      {/* Dashed Curved Share Link Arc + Center Chain Emblem */}
      <path
        d="M90 52C100 38 110 38 120 52"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeDasharray="4 4"
      />
      <path
        d="M90 80C100 94 110 94 120 80"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeDasharray="4 4"
      />
      <circle cx="105" cy="66" r="15" fill="#dceeb1" stroke="#000000" strokeWidth="1.7" />
      <path
        d="M99.5 66H110.5M103 61.5H100C97.8 61.5 96 63.5 96 66C96 68.5 97.8 70.5 100 70.5H103M107 61.5H110C112.2 61.5 114 63.5 114 66C114 68.5 112.2 70.5 110 70.5H107"
        stroke="#000000"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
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
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      <circle
        cx="90"
        cy="62"
        r="46"
        fill="#efd4d4"
        fillOpacity="0.65"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
      <circle cx="90" cy="62" r="34" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M67 48H113M79 48V41C79 39.4 80.3 38 82 38H98C99.7 38 101 39.4 101 41V48M73 48L76 83C76.2 85.8 78.5 88 81.3 88H98.7C101.5 88 103.8 85.8 104 83L107 48"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M84 59V76M96 59V76" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="128" cy="34" r="5" fill="#dceeb1" stroke="#000000" strokeWidth="1.4" />
      <path d="M51 86L57 80M51 80L57 86" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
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
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      {/* Editorial Index Sheet */}
      <rect
        x="28"
        y="22"
        width="136"
        height="84"
        rx="14"
        fill="var(--velum-surface)"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path
        d="M46 46H94M46 61H80M46 76H68"
        stroke="currentColor"
        strokeOpacity="0.32"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Flat Cream Magnifier Lens */}
      <circle
        cx="126"
        cy="60"
        r="23"
        fill="#f4ecd6"
        stroke="#000000"
        strokeWidth="1.85"
      />
      <circle cx="126" cy="60" r="14" stroke="#000000" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="3 3" />
      <path d="M143 77L160 94" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M119 60H133M126 53V67" stroke="#000000" strokeWidth="1.7" strokeLinecap="round" />
      {/* Tiny Pastel Dot Accent */}
      <circle cx="46" cy="91" r="4" fill="#c5b0f4" stroke="#000000" strokeWidth="1.3" />
    </svg>
  );
}

/**
 * Editorial Drafting Compass & Vector Calibration Orbit SVG
 */
export function KineticEngineOrbitSVG({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      {/* Optical Crosshair Axes */}
      <path
        d="M40 110H320M180 18V202"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeWidth="1"
        strokeDasharray="3 4"
      />

      {/* Outer Vernier Calibration Dial (Slow Orbit) */}
      <g className="velum-orbit-slow">
        <circle
          cx="180"
          cy="110"
          r="82"
          stroke="currentColor"
          strokeOpacity="0.32"
          strokeWidth="1.4"
          strokeDasharray="6 6"
        />
        <circle cx="180" cy="28" r="5" fill="#dceeb1" stroke="#000000" strokeWidth="1.5" />
        <circle cx="262" cy="110" r="4.5" fill="#c8e6cd" stroke="#000000" strokeWidth="1.5" />
        <circle cx="180" cy="192" r="4.5" fill="#f3c9b6" stroke="#000000" strokeWidth="1.5" />
        <circle cx="98" cy="110" r="4.5" fill="#c5b0f4" stroke="#000000" strokeWidth="1.5" />
      </g>

      {/* Inner Precision Ring (Reverse Orbit) */}
      <g className="velum-orbit-reverse">
        <circle
          cx="180"
          cy="110"
          r="54"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeDasharray="10 4 2 4"
        />
        <rect x="175" y="51" width="10" height="10" rx="2.5" fill="#f4ecd6" stroke="#000000" strokeWidth="1.5" />
        <rect x="175" y="159" width="10" height="10" rx="2.5" fill="#dceeb1" stroke="#000000" strokeWidth="1.5" />
      </g>

      {/* Hand-drawn Bezier Spline */}
      <path
        d="M52 152C95 152 128 122 180 110C232 98 265 68 308 68"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M52 152C95 152 128 122 180 110C232 98 265 68 308 68"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        className="velum-connector-pulse-line"
      />

      {/* Central Elevated Prism */}
      <g className="velum-iso-float-top">
        <polygon
          points="180,84 214,110 180,136 146,110"
          fill="#dceeb1"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="180" cy="110" r="5" fill="#000000" />
      </g>

      {/* Corner Framing Brackets */}
      <path
        d="M36 32V20H48M324 32V20H312M36 188V200H48M324 188V200H312"
        stroke="currentColor"
        strokeOpacity="0.4"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Multi-Language Wireframe Compiler Vector Schematic (Editorial Ink + Flat Pastel Fills)
 */
export function MultiLanguageCompilerFlowSVG({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      {/* Left: Wireframe Sketch Canvas Card */}
      <rect
        x="16"
        y="24"
        width="124"
        height="102"
        rx="12"
        fill="var(--velum-surface)"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <rect x="28" y="36" width="100" height="14" rx="4" fill="#dceeb1" stroke="#000000" strokeWidth="1.35" />
      <rect x="28" y="58" width="44" height="54" rx="5" fill="#f4ecd6" stroke="#000000" strokeWidth="1.35" />
      <rect x="78" y="58" width="50" height="24" rx="5" fill="#c5b0f4" stroke="#000000" strokeWidth="1.35" />
      <rect x="78" y="88" width="50" height="24" rx="5" fill="#f3c9b6" stroke="#000000" strokeWidth="1.35" />

      {/* Center: Flowing Topological Parser Hub & Animated Data Pulses */}
      <path
        d="M140 75H194M256 75H312M256 75C282 75 284 36 312 36M256 75C282 75 284 114 312 114"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M140 75H194M256 75H312M256 75C282 75 284 36 312 36M256 75C282 75 284 114 312 114"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        className="velum-connector-pulse-line"
      />

      <g className="velum-iso-float-mid">
        <polygon
          points="225,45 256,75 225,105 194,75"
          fill="#dceeb1"
          stroke="#000000"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <text
          x="225"
          y="79"
          textAnchor="middle"
          fill="#000000"
          fontFamily="'JetBrains Mono', monospace"
          fontSize="11"
          fontWeight="700"
        >
          AST
        </text>
      </g>

      {/* Right: Output Multi-Target Code Prisms */}
      {[
        { y: 20, label: 'React TSX', fill: '#dceeb1' },
        { y: 59, label: 'Vue 3 SFC', fill: '#c8e6cd' },
        { y: 98, label: 'SVG / Py', fill: '#f3c9b6' },
      ].map((target) => (
        <g key={target.label}>
          <rect
            x="312"
            y={target.y}
            width="132"
            height="32"
            rx="16"
            fill="var(--velum-surface)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="328" cy={target.y + 16} r="5" fill={target.fill} stroke="#000000" strokeWidth="1.35" />
          <text
            x="342"
            y={target.y + 20}
            fill="currentColor"
            fontFamily="'JetBrains Mono', monospace"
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
      className={`text-[#000000] dark:text-[#ffffff] ${className}`}
    >
      {/* Cap-height, x-height, and Baseline Hairlines */}
      <line x1="8" y1="12" x2="412" y2="12" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="8" y1="30" x2="412" y2="30" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="2 4" />
      <line x1="8" y1="50" x2="412" y2="50" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />

      {/* Metric Labels */}
      <text x="12" y="10" fill="currentColor" fillOpacity="0.55" fontFamily="'JetBrains Mono', monospace" fontSize="8">
        CAP 1.00em
      </text>
      <text x="12" y="28" fill="currentColor" fillOpacity="0.55" fontFamily="'JetBrains Mono', monospace" fontSize="8">
        X-HT 0.52em
      </text>
      <text x="12" y="60" fill="currentColor" fontFamily="'JetBrains Mono', monospace" fontSize="8" fontWeight="600">
        BASELINE 0.00
      </text>

      {/* Flat Pastel Highlighter Underlay */}
      <path
        d="M96 48 C118 14, 146 14, 158 44 C170 62, 196 18, 224 24 C252 30, 266 52, 294 22 C318 4, 344 48, 386 30"
        stroke="#dceeb1"
        strokeWidth="7"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      {/* Self-Drawing Continuous Ink Ribbon */}
      <path
        d="M96 48 C118 14, 146 14, 158 44 C170 62, 196 18, 224 24 C252 30, 266 52, 294 22 C318 4, 344 48, 386 30"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="velum-ink-arrow-path"
      />
      <circle cx="386" cy="30" r="4.5" fill="#c5b0f4" stroke="#000000" strokeWidth="1.5" />
    </svg>
  );
}
