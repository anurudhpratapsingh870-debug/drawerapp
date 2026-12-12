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
 * Hand-crafted Exploded Architectural & UI Blueprint Compositions:
 * Multi-plane elevation shadows, brass dimension calipers, construction sightlines,
 * double-pass rough ink geometry, and Light/Obsidian theme adaptation.
 */
export function VelumSketchArtwork({ variant, className = '' }: VelumSketchArtworkProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const renderScene = () => {
    switch (variant) {
      case 'atelier':
        return (
          <g>
            {/* Architectural Perimeter Registration Frame */}
            <rect
              x="16"
              y="14"
              width="358"
              height="182"
              rx="3"
              fill="none"
              stroke="var(--velum-border-strong)"
              strokeWidth="1"
              strokeDasharray="5 4"
            />
            <path d="M16 26V14H28M362 14H374V26M16 184V196H28M362 196H374V184" fill="none" stroke="var(--velum-brass)" strokeWidth="1.4" />
            <text
              x="26"
              y="28"
              fill="var(--velum-ink-muted)"
              fontSize="8.5"
              fontFamily="var(--font-mono)"
              fontWeight="600"
              letterSpacing="0.08em"
            >
              LAYER 01 · VECTOR TOPOLOGY · SCALE 1:1
            </text>

            {/* Layer 00 Exploded Offset Projection Shadows */}
            <rect x="40" y="54" width="114" height="60" rx="4" fill="var(--velum-surface-muted)" stroke="var(--velum-border-strong)" strokeWidth="1" strokeDasharray="3 3" />
            <rect x="218" y="76" width="128" height="66" rx="4" fill="var(--velum-surface-muted)" stroke="var(--velum-border-strong)" strokeWidth="1" strokeDasharray="3 3" />

            {/* Construction Projection Guidelines */}
            <path d="M32 46L40 54M146 106L154 114M210 68L218 76M338 134L346 142" stroke="var(--velum-brass)" strokeOpacity="0.65" strokeWidth="1" strokeDasharray="2 2" />

            {/* Left Node: Double-pass inked drafting plate + hachure */}
            <rect x="32" y="46" width="114" height="60" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <rect x="34" y="48" width="110" height="56" rx="3" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-accent)" strokeWidth="1.2" />
            <text
              x="89"
              y="72"
              textAnchor="middle"
              fill="var(--velum-accent)"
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
              fill="var(--velum-ink-secondary)"
              fontSize="11"
              fontFamily="var(--font-cursive)"
            >
              Rough + Vector
            </text>

            {/* Brass Dimension Caliper above Left Node */}
            <path d="M32 39H146M32 35V42M146 35V42" stroke="var(--velum-brass)" strokeWidth="1.1" />
            <text x="89" y="36" textAnchor="middle" fill="var(--velum-brass)" fontSize="7.5" fontFamily="var(--font-mono)" fontWeight="700">
              114 × 60
            </text>

            {/* Curved bound spline arrow with technical spec badge */}
            <path
              d="M146 76 C174 76, 176 101, 208 101"
              fill="none"
              stroke="var(--velum-ink)"
              strokeOpacity="0.82"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path d="M201 96 L209 101 L201 106" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.82" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="157" y="76" width="38" height="15" rx="3" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.1" />
            <text x="176" y="86.2" textAnchor="middle" fill="var(--velum-accent)" fontSize="7.8" fontFamily="var(--font-mono)" fontWeight="700">
              SYNC
            </text>

            {/* Right Active Node + Brass Anchor Handles + Branch (+) */}
            <rect x="210" y="68" width="128" height="66" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <rect x="212" y="70" width="124" height="62" rx="3" fill={`url(#hatch-pine-${uid})`} stroke="var(--velum-pine)" strokeWidth="1.2" />
            <text
              x="274"
              y="97"
              textAnchor="middle"
              fill="var(--velum-pine)"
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
              fill="var(--velum-ink-secondary)"
              fontSize="11"
              fontFamily="var(--font-cursive)"
            >
              60fps local store
            </text>

            {/* Selection Bounding Box + Brass Handles */}
            <rect x="204" y="62" width="140" height="78" rx="4" fill="none" stroke="var(--velum-accent)" strokeWidth="1.15" strokeDasharray="4 3" />
            <rect x="201" y="59" width="6" height="6" fill="var(--velum-brass)" stroke="var(--velum-ink-frame)" strokeWidth="1" />
            <rect x="341" y="59" width="6" height="6" fill="var(--velum-brass)" stroke="var(--velum-ink-frame)" strokeWidth="1" />
            <rect x="201" y="137" width="6" height="6" fill="var(--velum-brass)" stroke="var(--velum-ink-frame)" strokeWidth="1" />
            <rect x="341" y="137" width="6" height="6" fill="var(--velum-brass)" stroke="var(--velum-ink-frame)" strokeWidth="1" />

            {/* Branch (+) handle */}
            <circle cx="358" cy="101" r="8.5" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.3" />
            <path d="M354.5 101h7M358 97.5v7" stroke="var(--velum-accent)" strokeWidth="1.5" strokeLinecap="round" />

            {/* Layer 02 Floating Brass Annotation Note */}
            <rect x="44" y="130" width="144" height="54" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.4" />
            <rect x="44" y="130" width="144" height="54" rx="4" fill="var(--velum-brass-soft)" />
            <path d="M44 143H188" stroke="var(--velum-brass)" strokeOpacity="0.45" strokeWidth="1" />
            <text x="54" y="139.5" fill="var(--velum-brass)" fontSize="7.5" fontFamily="var(--font-mono)" fontWeight="700">
              NOTE · AUTO-ANCHOR
            </text>
            <text x="54" y="159" fill="var(--velum-ink)" fontSize="12.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Auto-binds curved splines
            </text>
            <text x="54" y="175" fill="var(--velum-ink-secondary)" fontSize="11" fontFamily="var(--font-cursive)">
              [x] Caliper snap enabled
            </text>
          </g>
        );

      case 'spatial':
        return (
          <g>
            {/* Header Spec */}
            <text x="24" y="28" fill="var(--velum-ink-muted)" fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="600" letterSpacing="0.08em">
              ONE-CLICK POLISH · SUGIYAMA GRAPH PASS
            </text>

            {/* Left Messy Draft Cluster with Collision Marker */}
            <rect x="28" y="48" width="66" height="36" rx="4" transform="rotate(-6 61 66)" fill="var(--velum-surface)" stroke="var(--velum-ink-muted)" strokeWidth="1.4" />
            <text x="61" y="70" textAnchor="middle" transform="rotate(-6 61 66)" fill="var(--velum-ink-muted)" fontSize="11.5" fontFamily="var(--font-cursive)">Draft A</text>

            <rect x="64" y="110" width="68" height="36" rx="4" transform="rotate(5 98 128)" fill="var(--velum-surface)" stroke="var(--velum-ink-muted)" strokeWidth="1.4" />
            <text x="98" y="132" textAnchor="middle" transform="rotate(5 98 128)" fill="var(--velum-ink-muted)" fontSize="11.5" fontFamily="var(--font-cursive)">Draft B</text>

            <path d="M94 72 C122 86, 76 96, 94 110" fill="none" stroke="var(--velum-nib)" strokeWidth="1.4" strokeDasharray="3 3" />
            <circle cx="96" cy="91" r="4" fill="var(--velum-surface)" stroke="var(--velum-nib)" strokeWidth="1.3" />

            {/* Brass Untangle Caliper Arrow */}
            <path d="M140 100 H184" fill="none" stroke="var(--velum-accent)" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M177 94 L186 100 L177 106" fill="none" stroke="var(--velum-accent)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="140" y="74" width="46" height="16" rx="3" fill="var(--velum-surface)" stroke="var(--velum-brass)" strokeWidth="1.2" />
            <text x="163" y="84.8" textAnchor="middle" fill="var(--velum-brass)" fontSize="8" fontFamily="var(--font-mono)" fontWeight="700">
              TIDY LR
            </text>

            {/* Right Exploded Clean Hierarchy + Caliper Ticks */}
            <rect x="198" y="70" width="70" height="60" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.7" />
            <rect x="200" y="72" width="66" height="56" rx="3" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-accent)" strokeWidth="1.1" />
            <text x="233" y="105" textAnchor="middle" fill="var(--velum-accent)" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Router
            </text>

            <path d="M268 92 C284 92, 284 64, 300 64" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.72" strokeWidth="1.6" />
            <path d="M268 108 C284 108, 284 138, 300 138" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.72" strokeWidth="1.6" />

            <rect x="300" y="42" width="76" height="44" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.6" />
            <rect x="302" y="44" width="72" height="40" rx="3" fill={`url(#hatch-pine-${uid})`} stroke="var(--velum-pine)" strokeWidth="1.1" />
            <text x="338" y="68" textAnchor="middle" fill="var(--velum-pine)" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Cache
            </text>

            <rect x="300" y="116" width="76" height="44" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.6" />
            <rect x="302" y="118" width="72" height="40" rx="3" fill="var(--velum-brass-soft)" stroke="var(--velum-brass)" strokeWidth="1.1" />
            <text x="338" y="142" textAnchor="middle" fill="var(--velum-brass)" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Vault
            </text>

            {/* Spacing Ruler Tick between Cache and Vault */}
            <path d="M381 86V116M378 86H384M378 116H384" stroke="var(--velum-brass)" strokeWidth="1" />
            <text x="374" y="104" textAnchor="end" fill="var(--velum-brass)" fontSize="7.5" fontFamily="var(--font-mono)">30px</text>
          </g>
        );

      case 'synthesis':
        return (
          <g>
            {/* Header Spec */}
            <text x="22" y="24" fill="var(--velum-ink-muted)" fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="600" letterSpacing="0.08em">
              EXPLODED WIREFRAME STACK → TSX AST
            </text>

            {/* Back Exploded Base Wireframe Plane */}
            <rect x="32" y="44" width="132" height="138" rx="4" fill="var(--velum-surface-muted)" stroke="var(--velum-border-strong)" strokeWidth="1.1" strokeDasharray="4 3" />

            {/* Front Wireframe Plane */}
            <rect x="22" y="34" width="132" height="138" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.7" />
            <rect x="32" y="46" width="112" height="20" rx="3" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-accent)" strokeWidth="1.3" />
            <text x="40" y="59.5" fill="var(--velum-accent)" fontSize="10" fontFamily="var(--font-cursive)" fontWeight="700">Nav Header</text>
            <rect x="32" y="74" width="52" height="56" rx="3" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.58" strokeWidth="1.3" />
            <path d="M34 76L82 128M82 76L34 128" stroke="var(--velum-ink)" strokeOpacity="0.22" strokeWidth="1" />
            <rect x="90" y="74" width="54" height="56" rx="3" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.58" strokeWidth="1.3" />
            <text x="117" y="104" textAnchor="middle" fill="var(--velum-ink-secondary)" fontSize="10.5" fontFamily="var(--font-cursive)">Cards</text>
            <rect x="32" y="140" width="66" height="18" rx="3" fill="var(--velum-accent)" />
            <text x="65" y="152" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="var(--font-cursive)">CTA Button</text>

            {/* AST Synthesis Beam */}
            <path d="M164 103 H210" stroke="var(--velum-brass)" strokeWidth="2" strokeLinecap="round" />
            <path d="M203 97 L212 103 L203 109" fill="none" stroke="var(--velum-brass)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="166" y="80" width="42" height="15" rx="3" fill="var(--velum-surface)" stroke="var(--velum-brass)" strokeWidth="1.1" />
            <text x="187" y="90.5" textAnchor="middle" fill="var(--velum-brass)" fontSize="7.5" fontFamily="var(--font-mono)" fontWeight="700">
              COMPILE
            </text>

            {/* Right Clean TSX Spec Plate */}
            <rect x="220" y="34" width="150" height="144" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <rect x="220" y="34" width="150" height="24" rx="3" fill={`url(#hatch-pine-${uid})`} />
            <line x1="220" y1="58" x2="370" y2="58" stroke="var(--velum-ink-frame)" strokeWidth="1" />
            <text x="232" y="49.5" fill="var(--velum-pine)" fontSize="9.5" fontFamily="var(--font-mono)" fontWeight="700">
              HeroPanel.tsx
            </text>
            <text x="232" y="78" fill="var(--velum-accent)" fontSize="9" fontFamily="var(--font-mono)">01 &lt;section className=&quot;..&quot;&gt;</text>
            <text x="232" y="97" fill="var(--velum-ink-secondary)" fontSize="9" fontFamily="var(--font-mono)">02   &lt;Header /&gt;</text>
            <text x="232" y="116" fill="var(--velum-ink-secondary)" fontSize="9" fontFamily="var(--font-mono)">03   &lt;Grid cols=&#123;2&#125; /&gt;</text>
            <text x="232" y="135" fill="var(--velum-pine)" fontSize="9" fontFamily="var(--font-mono)">04   &lt;ActionButton /&gt;</text>
            <text x="232" y="154" fill="var(--velum-accent)" fontSize="9" fontFamily="var(--font-mono)">05 &lt;/section&gt;</text>
          </g>
        );

      case 'collab':
        return (
          <g>
            <rect x="30" y="38" width="118" height="60" rx="4" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="89" y="72" textAnchor="middle" fill="var(--velum-accent)" fontSize="14" fontFamily="var(--font-cursive)" fontWeight="700">
              Edge Router
            </text>
            <path d="M148 68h62" stroke="var(--velum-ink)" strokeOpacity="0.68" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M203 62l8 6-8 6" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.68" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="214" y="38" width="128" height="60" rx="4" fill={`url(#hatch-pine-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="278" y="72" textAnchor="middle" fill="var(--velum-pine)" fontSize="14" fontFamily="var(--font-cursive)" fontWeight="700">
              Cloud Vault
            </text>
            <path d="M114 104l6 17 5-6 8-2-19-9z" fill="var(--velum-accent)" />
            <rect x="128" y="114" width="52" height="19" rx="4" fill="var(--velum-accent)" />
            <text x="154" y="126.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="var(--font-mono)" fontWeight="600">
              Sarah
            </text>
            <path d="M284 94l6 17 5-6 8-2-19-9z" fill="var(--velum-brass)" />
            <rect x="298" y="104" width="48" height="19" rx="4" fill="var(--velum-brass)" />
            <text x="322" y="116.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="var(--font-mono)" fontWeight="600">
              Liam
            </text>
          </g>
        );

      case 'clinical':
        return (
          <g>
            <rect x="28" y="48" width="96" height="54" rx="4" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="76" y="79" textAnchor="middle" fill="var(--velum-accent)" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Intake Triage
            </text>
            <path d="M124 75h34" stroke="var(--velum-ink)" strokeOpacity="0.65" strokeWidth="1.8" />
            <polygon points="196,42 234,75 196,108 158,75" fill="var(--velum-brass-soft)" stroke="var(--velum-brass)" strokeWidth="1.9" />
            <text x="196" y="79" textAnchor="middle" fill="var(--velum-brass)" fontSize="12" fontFamily="var(--font-cursive)" fontWeight="700">
              Acuity?
            </text>
            <path d="M234 75h34" stroke="var(--velum-ink)" strokeOpacity="0.65" strokeWidth="1.8" />
            <rect x="268" y="48" width="96" height="54" rx="4" fill={`url(#hatch-pine-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="316" y="79" textAnchor="middle" fill="var(--velum-pine)" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Care Unit
            </text>
            <path d="M196 108v36h120" stroke="var(--velum-ink)" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
            <text x="256" y="160" textAnchor="middle" fill="var(--velum-ink-muted)" fontSize="11" fontFamily="var(--font-cursive)">
              Follow-up lab queue
            </text>
          </g>
        );

      case 'finance':
        return (
          <g>
            <rect x="26" y="50" width="94" height="58" rx="4" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="73" y="83" textAnchor="middle" fill="var(--velum-accent)" fontSize="12.5" fontFamily="var(--font-cursive)" fontWeight="700">Origin Rail</text>
            <rect x="148" y="38" width="98" height="82" rx="4" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="2" />
            <text x="197" y="74" textAnchor="middle" fill="var(--velum-accent)" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">ISO Clearing</text>
            <text x="197" y="92" textAnchor="middle" fill="var(--velum-ink-secondary)" fontSize="11" fontFamily="var(--font-cursive)">Ledger Lock</text>
            <rect x="274" y="50" width="92" height="58" rx="4" fill={`url(#hatch-pine-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="320" y="83" textAnchor="middle" fill="var(--velum-pine)" fontSize="12.5" fontFamily="var(--font-cursive)" fontWeight="700">Settlement</text>
            <path d="M120 79h28M246 79h28" stroke="var(--velum-ink)" strokeOpacity="0.7" strokeWidth="1.9" strokeLinecap="round" />
          </g>
        );

      case 'floorplan':
        return (
          <g>
            <rect x="44" y="36" width="302" height="114" rx="2" fill="var(--velum-surface)" stroke="var(--velum-ink-frame)" strokeWidth="2.1" />
            <path d="M158 36v114M258 36v74M44 88h82" stroke="var(--velum-ink-frame)" strokeOpacity="0.72" strokeWidth="1.8" />
            <path d="M126 88 A24 24 0 0 1 150 64" fill="none" stroke="var(--velum-accent)" strokeWidth="1.7" strokeDasharray="3 3" />
            <rect x="176" y="52" width="64" height="36" rx="2" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-accent)" strokeWidth="1.5" />
            <text x="208" y="74" textAnchor="middle" fill="var(--velum-accent)" fontSize="11" fontFamily="var(--font-cursive)" fontWeight="700">Studio</text>
            <circle cx="304" cy="88" r="20" fill="var(--velum-brass-soft)" stroke="var(--velum-brass)" strokeWidth="1.6" />
            <text x="304" y="92" textAnchor="middle" fill="var(--velum-brass)" fontSize="10.5" fontFamily="var(--font-cursive)" fontWeight="700">Pod</text>
            <path d="M44 164h302M44 160v8M158 160v8M346 160v8" stroke="var(--velum-brass)" strokeWidth="1.3" />
            <text x="195" y="177" textAnchor="middle" fill="var(--velum-brass)" fontSize="9" fontFamily="var(--font-mono)" fontWeight="600">12.4m SPAN</text>
          </g>
        );

      default:
        return (
          <g>
            <rect x="30" y="42" width="98" height="58" rx="4" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.8" />
            <text x="79" y="75" textAnchor="middle" fill="var(--velum-accent)" fontSize="13.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Edge API
            </text>
            <path d="M128 71 C154 71, 156 50, 184 50" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.65" strokeWidth="1.7" />
            <path d="M128 71 C154 71, 156 102, 184 102" fill="none" stroke="var(--velum-ink)" strokeOpacity="0.65" strokeWidth="1.7" />
            <rect x="186" y="28" width="110" height="46" rx="4" fill={`url(#hatch-pine-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.7" />
            <text x="241" y="55" textAnchor="middle" fill="var(--velum-pine)" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Worker Pod
            </text>
            <rect x="186" y="80" width="110" height="46" rx="4" fill="var(--velum-brass-soft)" stroke="var(--velum-ink-frame)" strokeWidth="1.7" />
            <text x="241" y="107" textAnchor="middle" fill="var(--velum-brass)" fontSize="13" fontFamily="var(--font-cursive)" fontWeight="700">
              Sync Queue
            </text>
            <path d="M296 51h32M296 103h32" stroke="var(--velum-ink)" strokeOpacity="0.55" strokeWidth="1.6" />
            <circle cx="348" cy="77" r="22" fill={`url(#hatch-acc-${uid})`} stroke="var(--velum-ink-frame)" strokeWidth="1.7" />
            <text x="348" y="81" textAnchor="middle" fill="var(--velum-accent)" fontSize="11.5" fontFamily="var(--font-cursive)" fontWeight="700">
              Store
            </text>
          </g>
        );
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden velum-paper-vellum ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 390 210"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
      >
        <defs>
          <pattern id={`hatch-acc-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="7" height="7" fill="var(--velum-accent-soft)" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="var(--velum-accent)" strokeOpacity="0.22" strokeWidth="1.15" />
          </pattern>
          <pattern id={`hatch-pine-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="7" height="7" fill="var(--velum-surface)" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="var(--velum-pine)" strokeOpacity="0.2" strokeWidth="1.15" />
          </pattern>
        </defs>

        {renderScene()}
      </svg>
    </div>
  );
}

/**
 * Ambient hero perimeter canvas sketch background — 100% native SVG drafting marks
 * framed gently at the outer left/right edges so center hero copy stays calm and readable
 * in both Warm Cotton Vellum Light Mode and Carbon Obsidian Dark Mode.
 */
export function VelumHeroSketchBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      <svg
        viewBox="0 0 1440 620"
        preserveAspectRatio="xMidYMin slice"
        className="w-full h-full opacity-55 dark:opacity-45"
      >
        {/* Subtle left-edge rough diagram doodle + dimension tick */}
        <g stroke="var(--velum-accent)" strokeOpacity="0.3" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="48" y="88" width="112" height="58" rx="4" />
          <path d="M48 76H160M48 72V80M160 72V80" stroke="var(--velum-brass)" strokeOpacity="0.4" strokeWidth="1.1" />
          <text x="104" y="121" textAnchor="middle" fill="var(--velum-accent)" fillOpacity="0.36" stroke="none" fontSize="14" fontFamily="var(--font-cursive)">
            Idea Node
          </text>
          <path d="M104 146 C104 188, 138 192, 166 218" strokeDasharray="5 4" />
          <path d="M158 218 L168 220 L165 210" />
          <polygon points="184,210 226,240 184,270 142,240" stroke="var(--velum-brass)" strokeOpacity="0.36" />
          <text x="184" y="244" textAnchor="middle" fill="var(--velum-brass)" fillOpacity="0.38" stroke="none" fontSize="12.5" fontFamily="var(--font-cursive)">
            Route?
          </text>
        </g>

        {/* Subtle right-edge rough sticky + wireframe doodle */}
        <g stroke="var(--velum-pine)" strokeOpacity="0.3" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1248" y="96" width="128" height="74" rx="4" />
          <path d="M1264 118h74M1264 134h92M1264 150h58" strokeOpacity="0.26" />
          <rect x="1192" y="216" width="104" height="58" rx="4" stroke="var(--velum-accent)" strokeOpacity="0.28" strokeDasharray="4 3" />
          <path d="M1312 170 C1312 204, 1300 224, 1296 244" stroke="var(--velum-ink)" strokeOpacity="0.2" />
          <text x="1244" y="249" textAnchor="middle" fill="var(--velum-accent)" fillOpacity="0.36" stroke="none" fontSize="13.5" fontFamily="var(--font-cursive)">
            Auto-Tidy
          </text>
        </g>

        {/* Subtle precision blueprint compass arcs kept safely within perimeter */}
        <g stroke="var(--velum-ink)" strokeOpacity="0.08" fill="none" strokeWidth="1.1">
          <circle cx="148" cy="390" r="78" strokeDasharray="4 6" />
          <circle cx="1292" cy="385" r="82" strokeDasharray="4 6" />
        </g>
      </svg>
    </div>
  );
}
