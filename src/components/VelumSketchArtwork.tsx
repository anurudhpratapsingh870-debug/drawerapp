import React from 'react';

export type VelumSketchVariant =
  | 'atelier'
  | 'spatial'
  | 'synthesis'
  | 'collab'
  | 'clinical'
  | 'finance'
  | 'architecture'
  | 'education'
  | 'legal'
  | 'floorplan'
  | 'logistics'
  | 'journey'
  | 'sprint';

interface VelumSketchArtworkProps {
  variant: VelumSketchVariant;
  className?: string;
}

/**
 * Editorial Ink + Hand-Drawn Pen Sketch Compositions:
 * Crisp monochrome #000000/#ffffff drafting lines, subtle double-stroke organic sketch contours,
 * flat pastel fills (#dceeb1 Lime, #c5b0f4 Lilac, #f4ecd6 Cream, #c8e6cd Mint, #f3c9b6 Coral),
 * and full Light/Dark theme adaptation.
 */
export function VelumSketchArtwork({ variant, className = '' }: VelumSketchArtworkProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const renderScene = () => {
    switch (variant) {
      case 'atelier':
        return (
          <g>
            {/* Editorial Perimeter Registration Frame */}
            <rect
              x="16"
              y="14"
              width="358"
              height="182"
              rx="10"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.18"
              strokeWidth="1"
              strokeDasharray="5 4"
            />
            <path d="M16 28V14H30M360 14H374V28M16 182V196H30M360 196H374V182" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
            <text
              x="28"
              y="29"
              fill="currentColor"
              fillOpacity="0.55"
              fontSize="8.5"
              fontFamily="'JetBrains Mono', monospace"
              fontWeight="600"
              letterSpacing="0.08em"
            >
              LAYER 01 · VECTOR TOPOLOGY · SCALE 1:1
            </text>

            {/* Offset Hand-Drawn Projection Shadows */}
            <rect x="40" y="54" width="114" height="60" rx="8" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.1" strokeDasharray="3 3" />
            <rect x="218" y="76" width="128" height="66" rx="8" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.1" strokeDasharray="3 3" />

            {/* Left Node: Hatched Pastel Lime + Crisp Black Ink */}
            <rect x="32" y="46" width="114" height="60" rx="8" fill={`url(#hatch-lime-${uid})`} stroke="#000000" strokeWidth="1.8" />
            <path d="M35 48.5C68 46.5 110 47.5 143 48" stroke="#000000" strokeOpacity="0.3" strokeWidth="1" strokeLinecap="round" />
            <text
              x="89"
              y="72"
              textAnchor="middle"
              fill="#000000"
              fontSize="14"
              fontFamily="var(--font-cursive)"
              fontWeight="700"
            >
              Client Canvas
            </text>
            <text
              x="89"
              y="90"
              textAnchor="middle"
              fill="#000000"
              fillOpacity="0.72"
              fontSize="11"
              fontFamily="var(--font-cursive)"
            >
              Rough + Vector
            </text>

            {/* Caliper above Left Node */}
            <path d="M32 39H146M32 35V42M146 35V42" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.1" />
            <text x="89" y="36" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="7.5" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
              114 × 60
            </text>

            {/* Curved bound spline arrow with monochrome spec badge */}
            <path
              d="M146 76 C174 76, 176 101, 208 101"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
            />
            <path d="M201 96 L209 101 L201 106" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="157" y="76" width="38" height="16" rx="8" fill="#000000" />
            <text x="176" y="86.8" textAnchor="middle" fill="#ffffff" fontSize="7.6" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
              SYNC
            </text>

            {/* Right Active Node (Flat Mint + Monochrome Selection Box) */}
            <rect x="210" y="68" width="128" height="66" rx="8" fill={`url(#hatch-mint-${uid})`} stroke="#000000" strokeWidth="1.8" />
            <text
              x="274"
              y="97"
              textAnchor="middle"
              fill="#000000"
              fontSize="14.5"
              fontFamily="var(--font-cursive)"
              fontWeight="700"
            >
              State Engine
            </text>
            <text
              x="274"
              y="115"
              textAnchor="middle"
              fill="#000000"
              fillOpacity="0.72"
              fontSize="11"
              fontFamily="var(--font-cursive)"
            >
              60fps local store
            </text>

            {/* Selection Bounding Box + Crisp Handles */}
            <rect x="204" y="62" width="140" height="78" rx="9" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 3" />
            <rect x="201" y="59" width="6" height="6" rx="1" fill="#ffffff" stroke="#000000" strokeWidth="1.2" />
            <rect x="341" y="59" width="6" height="6" rx="1" fill="#ffffff" stroke="#000000" strokeWidth="1.2" />
            <rect x="201" y="137" width="6" height="6" rx="1" fill="#ffffff" stroke="#000000" strokeWidth="1.2" />
            <rect x="341" y="137" width="6" height="6" rx="1" fill="#ffffff" stroke="#000000" strokeWidth="1.2" />

            {/* Branch (+) handle */}
            <circle cx="358" cy="101" r="8.5" fill="#dceeb1" stroke="#000000" strokeWidth="1.5" />
            <path d="M354.5 101h7M358 97.5v7" stroke="#000000" strokeWidth="1.6" strokeLinecap="round" />

            {/* Floating Warm Cream Editorial Sticky Note */}
            <rect x="44" y="130" width="144" height="54" rx="8" fill="#f4ecd6" stroke="#000000" strokeWidth="1.6" />
            <path d="M44 144H188" stroke="#000000" strokeOpacity="0.18" strokeWidth="1" />
            <text x="54" y="140" fill="#000000" fillOpacity="0.65" fontSize="7.4" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
              NOTE · AUTO-ANCHOR
            </text>
            <text x="54" y="159" fill="#000000" fontSize="12.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Auto-binds curved splines
            </text>
            <text x="54" y="175" fill="#000000" fillOpacity="0.72" fontSize="11" fontFamily="var(--font-cursive)">
              [x] Caliper snap enabled
            </text>
          </g>
        );

      case 'spatial':
        return (
          <g>
            <text x="24" y="28" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="'JetBrains Mono', monospace" fontWeight="600" letterSpacing="0.08em">
              ONE-CLICK POLISH · SUGIYAMA GRAPH PASS
            </text>

            {/* Left Rough Draft Cluster */}
            <rect x="28" y="48" width="66" height="36" rx="6" transform="rotate(-6 61 66)" fill="#ffffff" stroke="#000000" strokeWidth="1.5" />
            <text x="61" y="70" textAnchor="middle" transform="rotate(-6 61 66)" fill="#000000" fontSize="11.5" fontFamily="var(--font-cursive)">Draft A</text>

            <rect x="64" y="110" width="68" height="36" rx="6" transform="rotate(5 98 128)" fill="#ffffff" stroke="#000000" strokeWidth="1.5" />
            <text x="98" y="132" textAnchor="middle" transform="rotate(5 98 128)" fill="#000000" fontSize="11.5" fontFamily="var(--font-cursive)">Draft B</text>

            <path d="M94 72 C122 86, 76 96, 94 110" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx="96" cy="91" r="4" fill="#efd4d4" stroke="#000000" strokeWidth="1.3" />

            {/* Monochrome Tidy Arrow */}
            <path d="M140 100 H184" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M177 94 L186 100 L177 106" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="138" y="73" width="50" height="17" rx="8.5" fill="#000000" />
            <text x="163" y="84.5" textAnchor="middle" fill="#ffffff" fontSize="7.6" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
              TIDY LR
            </text>

            {/* Right Clean Hierarchy (Lime, Mint, Coral) */}
            <rect x="198" y="70" width="70" height="60" rx="8" fill={`url(#hatch-lime-${uid})`} stroke="#000000" strokeWidth="1.75" />
            <text x="233" y="105" textAnchor="middle" fill="#000000" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Router
            </text>

            <path d="M268 92 C284 92, 284 64, 300 64" fill="none" stroke="currentColor" strokeWidth="1.7" />
            <path d="M268 108 C284 108, 284 138, 300 138" fill="none" stroke="currentColor" strokeWidth="1.7" />

            <rect x="300" y="42" width="76" height="44" rx="8" fill="#c8e6cd" stroke="#000000" strokeWidth="1.7" />
            <text x="338" y="68" textAnchor="middle" fill="#000000" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Cache
            </text>

            <rect x="300" y="116" width="76" height="44" rx="8" fill="#f3c9b6" stroke="#000000" strokeWidth="1.7" />
            <text x="338" y="142" textAnchor="middle" fill="#000000" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Vault
            </text>

            {/* Spacing Ruler Tick */}
            <path d="M381 86V116M378 86H384M378 116H384" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.1" />
            <text x="374" y="104" textAnchor="end" fill="currentColor" fillOpacity="0.65" fontSize="7.5" fontFamily="'JetBrains Mono', monospace">30px</text>
          </g>
        );

      case 'synthesis':
        return (
          <g>
            <text x="22" y="24" fill="currentColor" fillOpacity="0.55" fontSize="8.5" fontFamily="'JetBrains Mono', monospace" fontWeight="600" letterSpacing="0.08em">
              EXPLODED WIREFRAME STACK → TSX AST
            </text>

            {/* Offset Base Plane */}
            <rect x="32" y="44" width="132" height="138" rx="10" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="4 3" />

            {/* Front Wireframe Plane */}
            <rect x="22" y="34" width="132" height="138" rx="10" fill="#ffffff" stroke="#000000" strokeWidth="1.75" />
            <rect x="32" y="46" width="112" height="20" rx="5" fill="#dceeb1" stroke="#000000" strokeWidth="1.4" />
            <text x="40" y="59.5" fill="#000000" fontSize="10" fontFamily="var(--font-cursive)" fontWeight="700">Nav Header</text>
            <rect x="32" y="74" width="52" height="56" rx="5" fill="#f4ecd6" stroke="#000000" strokeWidth="1.35" />
            <path d="M34 76L82 128M82 76L34 128" stroke="#000000" strokeOpacity="0.25" strokeWidth="1" />
            <rect x="90" y="74" width="54" height="56" rx="5" fill="#c5b0f4" stroke="#000000" strokeWidth="1.35" />
            <text x="117" y="104" textAnchor="middle" fill="#000000" fontSize="10.5" fontFamily="var(--font-cursive)" fontWeight="700">Cards</text>
            <rect x="32" y="140" width="72" height="19" rx="9.5" fill="#000000" />
            <text x="68" y="152.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="var(--font-cursive)">CTA Button</text>

            {/* AST Synthesis Beam */}
            <path d="M164 103 H210" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M203 97 L212 103 L203 109" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="163" y="78" width="48" height="17" rx="8.5" fill="#dceeb1" stroke="#000000" strokeWidth="1.3" />
            <text x="187" y="89.5" textAnchor="middle" fill="#000000" fontSize="7.4" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
              COMPILE
            </text>

            {/* Right Clean TSX Spec Plate */}
            <rect x="220" y="34" width="150" height="144" rx="10" fill="var(--velum-surface)" stroke="currentColor" strokeWidth="1.8" />
            <rect x="220" y="34" width="150" height="24" rx="10" fill="#c8e6cd" />
            <rect x="220" y="48" width="150" height="10" fill="#c8e6cd" />
            <line x1="220" y1="58" x2="370" y2="58" stroke="#000000" strokeWidth="1.3" />
            <text x="232" y="49.5" fill="#000000" fontSize="9.5" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
              HeroPanel.tsx
            </text>
            <text x="232" y="78" fill="currentColor" fontSize="9" fontFamily="'JetBrains Mono', monospace">01 &lt;section className=&quot;..&quot;&gt;</text>
            <text x="232" y="97" fill="currentColor" fillOpacity="0.72" fontSize="9" fontFamily="'JetBrains Mono', monospace">02   &lt;Header /&gt;</text>
            <text x="232" y="116" fill="currentColor" fillOpacity="0.72" fontSize="9" fontFamily="'JetBrains Mono', monospace">03   &lt;Grid cols=&#123;2&#125; /&gt;</text>
            <text x="232" y="135" fill="currentColor" fontSize="9" fontFamily="'JetBrains Mono', monospace" fontWeight="600">04   &lt;ActionButton /&gt;</text>
            <text x="232" y="154" fill="currentColor" fontSize="9" fontFamily="'JetBrains Mono', monospace">05 &lt;/section&gt;</text>
          </g>
        );

      case 'collab':
        return (
          <g>
            <rect x="30" y="38" width="118" height="60" rx="8" fill={`url(#hatch-lime-${uid})`} stroke="#000000" strokeWidth="1.8" />
            <text x="89" y="72" textAnchor="middle" fill="#000000" fontSize="14" fontFamily="var(--font-cursive)" fontWeight="700">
              Edge Router
            </text>
            <path d="M148 68h62" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
            <path d="M203 62l8 6-8 6" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="214" y="38" width="128" height="60" rx="8" fill="#c5b0f4" stroke="#000000" strokeWidth="1.8" />
            <text x="278" y="72" textAnchor="middle" fill="#000000" fontSize="14" fontFamily="var(--font-cursive)" fontWeight="700">
              Cloud Vault
            </text>
            <path d="M114 104l6 17 5-6 8-2-19-9z" fill="#000000" />
            <rect x="128" y="114" width="54" height="20" rx="10" fill="#000000" />
            <text x="155" y="127" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="'JetBrains Mono', monospace" fontWeight="600">
              Sarah
            </text>
            <path d="M284 94l6 17 5-6 8-2-19-9z" fill="#f3c9b6" stroke="#000000" strokeWidth="1.2" />
            <rect x="298" y="104" width="50" height="20" rx="10" fill="#f3c9b6" stroke="#000000" strokeWidth="1.4" />
            <text x="323" y="117" textAnchor="middle" fill="#000000" fontSize="9.5" fontFamily="'JetBrains Mono', monospace" fontWeight="600">
              Liam
            </text>
          </g>
        );

      case 'clinical':
        return (
          <g>
            <rect x="28" y="48" width="96" height="54" rx="8" fill="#dceeb1" stroke="#000000" strokeWidth="1.8" />
            <text x="76" y="79" textAnchor="middle" fill="#000000" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Intake Triage
            </text>
            <path d="M124 75h34" stroke="currentColor" strokeWidth="1.8" />
            <polygon points="196,42 234,75 196,108 158,75" fill="#f4ecd6" stroke="#000000" strokeWidth="1.8" strokeLinejoin="round" />
            <text x="196" y="79" textAnchor="middle" fill="#000000" fontSize="12" fontFamily="var(--font-cursive)" fontWeight="700">
              Acuity?
            </text>
            <path d="M234 75h34" stroke="currentColor" strokeWidth="1.8" />
            <rect x="268" y="48" width="96" height="54" rx="8" fill="#c8e6cd" stroke="#000000" strokeWidth="1.8" />
            <text x="316" y="79" textAnchor="middle" fill="#000000" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Care Unit
            </text>
            <path d="M196 108v36h120" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
            <text x="256" y="160" textAnchor="middle" fill="currentColor" fillOpacity="0.65" fontSize="11" fontFamily="var(--font-cursive)">
              Follow-up lab queue
            </text>
          </g>
        );

      case 'finance':
        return (
          <g>
            <rect x="26" y="50" width="94" height="58" rx="8" fill="#f4ecd6" stroke="#000000" strokeWidth="1.8" />
            <text x="73" y="83" textAnchor="middle" fill="#000000" fontSize="12.5" fontFamily="var(--font-cursive)" fontWeight="700">Origin Rail</text>
            <rect x="148" y="38" width="98" height="82" rx="8" fill={`url(#hatch-lime-${uid})`} stroke="#000000" strokeWidth="1.9" />
            <text x="197" y="74" textAnchor="middle" fill="#000000" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">ISO Clearing</text>
            <text x="197" y="92" textAnchor="middle" fill="#000000" fillOpacity="0.72" fontSize="11" fontFamily="var(--font-cursive)">Ledger Lock</text>
            <rect x="274" y="50" width="92" height="58" rx="8" fill="#c8e6cd" stroke="#000000" strokeWidth="1.8" />
            <text x="320" y="83" textAnchor="middle" fill="#000000" fontSize="12.5" fontFamily="var(--font-cursive)" fontWeight="700">Settlement</text>
            <path d="M120 79h28M246 79h28" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </g>
        );

      case 'floorplan':
        return (
          <g>
            <rect x="44" y="36" width="302" height="114" rx="4" fill="#ffffff" stroke="#000000" strokeWidth="2" />
            <path d="M158 36v114M258 36v74M44 88h82" stroke="#000000" strokeWidth="1.75" />
            <path d="M126 88 A24 24 0 0 1 150 64" fill="none" stroke="#000000" strokeWidth="1.6" strokeDasharray="3 3" />
            <rect x="176" y="52" width="64" height="36" rx="4" fill={`url(#hatch-lime-${uid})`} stroke="#000000" strokeWidth="1.6" />
            <text x="208" y="74" textAnchor="middle" fill="#000000" fontSize="11" fontFamily="var(--font-cursive)" fontWeight="700">Studio</text>
            <circle cx="304" cy="88" r="20" fill="#f3c9b6" stroke="#000000" strokeWidth="1.6" />
            <text x="304" y="92" textAnchor="middle" fill="#000000" fontSize="10.5" fontFamily="var(--font-cursive)" fontWeight="700">Pod</text>
            <path d="M44 164h302M44 160v8M158 160v8M346 160v8" stroke="currentColor" strokeWidth="1.3" />
            <text x="195" y="177" textAnchor="middle" fill="currentColor" fontSize="9" fontFamily="'JetBrains Mono', monospace" fontWeight="600">12.4m SPAN</text>
          </g>
        );

      default:
        return (
          <g>
            <rect x="30" y="42" width="98" height="58" rx="8" fill={`url(#hatch-lime-${uid})`} stroke="#000000" strokeWidth="1.8" />
            <text x="79" y="75" textAnchor="middle" fill="#000000" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Edge API
            </text>
            <path d="M128 71 C154 71, 156 50, 184 50" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <path d="M128 71 C154 71, 156 102, 184 102" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <rect x="186" y="28" width="110" height="46" rx="8" fill="#c8e6cd" stroke="#000000" strokeWidth="1.75" />
            <text x="241" y="55" textAnchor="middle" fill="#000000" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Worker Pod
            </text>
            <rect x="186" y="80" width="110" height="46" rx="8" fill="#f4ecd6" stroke="#000000" strokeWidth="1.75" />
            <text x="241" y="107" textAnchor="middle" fill="#000000" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Sync Queue
            </text>
            <path d="M296 51h32M296 103h32" stroke="currentColor" strokeWidth="1.65" />
            <circle cx="348" cy="77" r="22" fill="#f3c9b6" stroke="#000000" strokeWidth="1.75" />
            <text x="348" y="81" textAnchor="middle" fill="#000000" fontSize="11.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Store
            </text>
          </g>
        );
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden velum-paper-vellum text-[#000000] dark:text-[#ffffff] ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 390 210"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
      >
        <defs>
          <pattern id={`hatch-lime-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="7" height="7" fill="#dceeb1" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="#000000" strokeOpacity="0.14" strokeWidth="1.1" />
          </pattern>
          <pattern id={`hatch-mint-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="7" height="7" fill="#c8e6cd" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="#000000" strokeOpacity="0.14" strokeWidth="1.1" />
          </pattern>
        </defs>

        {renderScene()}
      </svg>
    </div>
  );
}

/**
 * Ambient hero perimeter canvas sketch background — editorial monochrome pen-and-ink doodles
 * with faint pastel spot accents framed calmly at the outer edges.
 */
export function VelumHeroSketchBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden text-[#000000] dark:text-[#ffffff]"
    >
      <svg
        viewBox="0 0 1440 620"
        preserveAspectRatio="xMidYMin slice"
        className="w-full h-full opacity-45 dark:opacity-35"
      >
        {/* Left-edge rough pen diagram doodle */}
        <g stroke="currentColor" strokeOpacity="0.24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="48" y="88" width="112" height="58" rx="8" fill="#dceeb1" fillOpacity="0.35" />
          <path d="M48 76H160M48 72V80M160 72V80" strokeOpacity="0.28" strokeWidth="1.1" />
          <text x="104" y="121" textAnchor="middle" fill="currentColor" fillOpacity="0.34" stroke="none" fontSize="14" fontFamily="var(--font-cursive)">
            Idea Node
          </text>
          <path d="M104 146 C104 188, 138 192, 166 218" strokeDasharray="5 4" />
          <path d="M158 218 L168 220 L165 210" />
          <polygon points="184,210 226,240 184,270 142,240" fill="#f4ecd6" fillOpacity="0.45" />
          <text x="184" y="244" textAnchor="middle" fill="currentColor" fillOpacity="0.34" stroke="none" fontSize="12.5" fontFamily="var(--font-cursive)">
            Route?
          </text>
        </g>

        {/* Right-edge rough sticky + wireframe doodle */}
        <g stroke="currentColor" strokeOpacity="0.24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1248" y="96" width="128" height="74" rx="8" fill="#c5b0f4" fillOpacity="0.3" />
          <path d="M1264 118h74M1264 134h92M1264 150h58" strokeOpacity="0.26" />
          <rect x="1192" y="216" width="104" height="58" rx="8" fill="#f3c9b6" fillOpacity="0.35" strokeDasharray="4 3" />
          <path d="M1312 170 C1312 204, 1300 224, 1296 244" strokeOpacity="0.22" />
          <text x="1244" y="249" textAnchor="middle" fill="currentColor" fillOpacity="0.34" stroke="none" fontSize="13.5" fontFamily="var(--font-cursive)">
            Auto-Tidy
          </text>
        </g>

        {/* Subtle geometric drafting arcs */}
        <g stroke="currentColor" strokeOpacity="0.08" fill="none" strokeWidth="1.1">
          <circle cx="148" cy="390" r="78" strokeDasharray="4 6" />
          <circle cx="1292" cy="385" r="82" strokeDasharray="4 6" />
        </g>
      </svg>
    </div>
  );
}
