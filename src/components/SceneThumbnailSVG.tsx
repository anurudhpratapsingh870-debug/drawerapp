import React from 'react';
import { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from '../utils/excalidrawEngine';
import { adaptColorForTheme } from '../utils/excalidrawGeometry';

interface SceneThumbnailSVGProps {
  elements: ExcalidrawElement[];
  backgroundColor?: string;
  theme?: 'light' | 'dark';
  className?: string;
  staticPreview?: boolean;
}

/**
 * Renders an architectural-grade, multi-layered live vector miniature of any Velum scene or library item.
 * Includes built-in SVG drafting dot/blueprint grids, diagonal hachure patterns, mineral gradients,
 * ambient elevation shadows, double-stroke tactile contours, frame headers, arrow callout labels, and vote badges.
 */
export function SceneThumbnailSVG({
  elements,
  backgroundColor = '#fafbfe',
  theme = 'light',
  className = 'w-full h-full',
  staticPreview = false,
}: SceneThumbnailSVGProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const visible = elements.filter((e) => !e.isDeleted);
  const isDark = theme === 'dark';
  const bg = isDark ? '#10141e' : backgroundColor || '#fafbfe';

  if (visible.length === 0) {
    return (
      <div
        className={`${className} flex items-center justify-center text-xs text-[var(--velum-ink-muted)]`}
        style={{ backgroundColor: bg }}
      >
        Blank vellum canvas
      </div>
    );
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of visible) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY - (el.type === 'frame' ? 24 : 0));
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  const pad = 46;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(360, Math.ceil(maxX - minX + pad * 2));
  const vh = Math.max(220, Math.ceil(maxY - minY + pad * 2));

  return (
    <svg
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      className={className}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Scene preview thumbnail"
      style={{ backgroundColor: bg }}
    >
      <defs>
        {/* Architectural Drafting Grid & Dot-Matrix Pattern */}
        <pattern
          id={`vgrid-${uid}`}
          x="0"
          y="0"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 32 0 L 0 0 0 32"
            fill="none"
            stroke={isDark ? 'rgba(241, 243, 246, 0.045)' : 'rgba(20, 23, 26, 0.04)'}
            strokeWidth="1"
          />
          <circle
            cx="16"
            cy="16"
            r="1.15"
            fill={isDark ? 'rgba(77, 130, 255, 0.22)' : 'rgba(29, 91, 255, 0.18)'}
          />
        </pattern>

        {/* Soft Ambient Radial Spotlight */}
        <radialGradient id={`vglow-${uid}`} cx="50%" cy="35%" r="65%">
          <stop
            offset="0%"
            stopColor={isDark ? 'rgba(77, 130, 255, 0.14)' : 'rgba(29, 91, 255, 0.07)'}
          />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </radialGradient>

        {/* Tactile Node Elevation Drop Shadow */}
        {!staticPreview && (
          <filter id={`vshadow-${uid}`} x="-12%" y="-12%" width="128%" height="132%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="5"
              floodColor={isDark ? '#000000' : '#14171a'}
              floodOpacity={isDark ? '0.45' : '0.1'}
            />
          </filter>
        )}

        {/* Per-Element Mineral Gradients & Diagonal Hachure Patterns */}
        {visible.map((el) => {
          if (el.backgroundColor === 'transparent') return null;
          const fill = adaptColorForTheme(el.backgroundColor, theme, 'fill');
          const stroke = adaptColorForTheme(el.strokeColor, theme, 'stroke');
          return (
            <React.Fragment key={`defs-${el.id}`}>
              <linearGradient
                id={`vgrad-${uid}-${el.id}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor={fill} />
                <stop
                  offset="100%"
                  stopColor={isDark ? '#1a202c' : '#ffffff'}
                  stopOpacity="0.92"
                />
              </linearGradient>

              {(el.fillStyle === 'hachure' || el.fillStyle === 'cross-hatch') && (
                <pattern
                  id={`vhach-${uid}-${el.id}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(35)"
                >
                  <rect
                    width="8"
                    height="8"
                    fill={fill}
                    fillOpacity={isDark ? '0.26' : '0.58'}
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke={stroke}
                    strokeWidth="1.35"
                    strokeOpacity={isDark ? '0.36' : '0.26'}
                  />
                  {el.fillStyle === 'cross-hatch' && (
                    <line
                      x1="0"
                      y1="4"
                      x2="8"
                      y2="4"
                      stroke={stroke}
                      strokeWidth="1.1"
                      strokeOpacity={isDark ? '0.28' : '0.2'}
                    />
                  )}
                </pattern>
              )}
            </React.Fragment>
          );
        })}
      </defs>

      {/* Background Drafting Canvas + Ambient Radial Wash */}
      <rect x={vx} y={vy} width={vw} height={vh} fill={`url(#vgrid-${uid})`} />
      <rect x={vx} y={vy} width={vw} height={vh} fill={`url(#vglow-${uid})`} />

      {visible.map((el) => {
        const b = getNormalizedBounds(el);
        const stroke = adaptColorForTheme(el.strokeColor, theme, 'stroke');
        const adaptedFill =
          el.backgroundColor === 'transparent'
            ? isDark
              ? 'rgba(23, 26, 33, 0.7)'
              : 'rgba(255, 255, 255, 0.78)'
            : el.fillStyle === 'hachure' || el.fillStyle === 'cross-hatch'
            ? `url(#vhach-${uid}-${el.id})`
            : `url(#vgrad-${uid}-${el.id})`;
        const rotTransform = el.angle
          ? `rotate(${(el.angle * 180) / Math.PI} ${b.centerX} ${b.centerY})`
          : undefined;
        const opacity = (el.opacity ?? 100) / 100;

        if (el.type === 'frame') {
          return (
            <g key={el.id} opacity={opacity} transform={rotTransform}>
              {el.frameName && (
                <text
                  x={b.minX + 6}
                  y={b.minY - 8}
                  fill={isDark ? '#8b95a7' : '#535f75'}
                  fontSize={Math.max(11, vw * 0.013)}
                  fontFamily="'IBM Plex Mono', monospace"
                  fontWeight="600"
                >
                  {el.frameName}
                </text>
              )}
              <rect
                x={b.minX}
                y={b.minY}
                width={b.width}
                height={b.height}
                rx={14}
                fill={isDark ? 'rgba(255, 255, 255, 0.015)' : 'rgba(255, 255, 255, 0.45)'}
                stroke={isDark ? '#343d4e' : '#c6cbd4'}
                strokeWidth={Math.max(1.8, vw * 0.0022)}
                strokeDasharray="10 6"
              />
            </g>
          );
        }

        if (el.type === 'arrow' || el.type === 'line') {
          const pts =
            el.points && el.points.length >= 2
              ? el.points
              : [
                  { x: 0, y: 0 },
                  { x: el.width, y: el.height },
                ];
          const x1 = el.x + pts[0].x;
          const y1 = el.y + pts[0].y;
          const x2 = el.x + pts[pts.length - 1].x;
          const y2 = el.y + pts[pts.length - 1].y;
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLen = Math.max(11, vw * 0.015);
          const ax1 = x2 - headLen * Math.cos(angle - Math.PI / 6);
          const ay1 = y2 - headLen * Math.sin(angle - Math.PI / 6);
          const ax2 = x2 - headLen * Math.cos(angle + Math.PI / 6);
          const ay2 = y2 - headLen * Math.sin(angle + Math.PI / 6);
          const sw = Math.max(2.3, el.strokeWidth * 1.15);
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;

          return (
            <g key={el.id} opacity={opacity}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeOpacity="0.65"
                strokeDasharray={
                  el.strokeStyle === 'dashed' ? '8 6' : el.strokeStyle === 'dotted' ? '2 6' : undefined
                }
              />
              {el.type === 'arrow' && !staticPreview && (
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={stroke}
                  strokeWidth={sw * 1.15}
                  strokeLinecap="round"
                  className="velum-connector-pulse-line"
                />
              )}
              <circle cx={x1} cy={y1} r={sw * 1.15} fill={stroke} />
              {el.type === 'arrow' && el.endArrowhead !== null && (
                <path
                  d={`M ${ax1} ${ay1} L ${x2} ${y2} L ${ax2} ${ay2}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={sw}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {el.text && (
                <g>
                  <rect
                    x={midX - Math.max(22, el.text.length * 3.8)}
                    y={midY - 10}
                    width={Math.max(44, el.text.length * 7.6)}
                    height={19}
                    rx={6}
                    fill={bg}
                    stroke={stroke}
                    strokeWidth="1.2"
                    strokeOpacity="0.45"
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fill={stroke}
                    fontSize="10.5"
                    fontFamily="'IBM Plex Mono', monospace"
                    fontWeight="600"
                  >
                    {el.text}
                  </text>
                </g>
              )}
            </g>
          );
        }

        if (el.type === 'freedraw' && el.points && el.points.length > 1) {
          const d = el.points
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${el.x + p.x} ${el.y + p.y}`)
            .join(' ');
          return (
            <path
              key={el.id}
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={Math.max(2.6, el.strokeWidth * 1.25)}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={opacity}
            />
          );
        }

        if (el.type === 'text') {
          return (
            <text
              key={el.id}
              x={b.centerX}
              y={b.centerY + 4}
              textAnchor="middle"
              fill={isDark ? '#f1f3f6' : stroke}
              fontSize={Math.max(14, el.fontSize || 18)}
              fontFamily="'Playfair Display', 'Outfit', serif"
              fontWeight="700"
              opacity={opacity}
              transform={rotTransform}
            >
              {(el.text || '').split('\n')[0].slice(0, 44)}
            </text>
          );
        }

        if (el.type === 'image' && el.imageDataUrl) {
          return (
            <image
              key={el.id}
              href={el.imageDataUrl}
              x={b.minX}
              y={b.minY}
              width={b.width}
              height={b.height}
              preserveAspectRatio="xMidYMid slice"
              opacity={opacity}
              transform={rotTransform}
            />
          );
        }

        const sw = Math.max(2.15, el.strokeWidth * 1.1);
        const scaledFont = Math.max(10, Math.min(13.5, b.height * 0.145, b.width * 0.086));
        const maxChars = Math.max(12, Math.floor((b.width - 16) / (scaledFont * 0.53)));
        const maxLines = b.height >= 62 ? 3 : 2;
        const explicitLines = (el.text || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        const lines: string[] = [];
        for (const paragraph of explicitLines) {
          const words = paragraph.split(/\s+/).filter(Boolean);
          let currentLine = '';
          for (const word of words) {
            const candidate = currentLine ? `${currentLine} ${word}` : word;
            if (candidate.length <= maxChars) {
              currentLine = candidate;
            } else {
              if (currentLine) {
                lines.push(currentLine);
                if (lines.length >= maxLines) break;
              }
              currentLine = word.slice(0, maxChars);
            }
          }
          if (currentLine && lines.length < maxLines) {
            lines.push(currentLine);
          }
          if (lines.length >= maxLines) break;
        }

        return (
          <g key={el.id} opacity={opacity} transform={rotTransform}>
            {el.type === 'ellipse' ? (
              <>
                <ellipse
                  cx={b.centerX}
                  cy={b.centerY}
                  rx={b.width / 2}
                  ry={b.height / 2}
                  fill={adaptedFill}
                  stroke={stroke}
                  strokeWidth={sw}
                  filter={staticPreview ? undefined : `url(#vshadow-${uid})`}
                />
                {/* Tactile double-stroke architectural contour */}
                <ellipse
                  cx={b.centerX + 1.2}
                  cy={b.centerY - 1}
                  rx={Math.max(4, b.width / 2 - 2.5)}
                  ry={Math.max(4, b.height / 2 - 2.5)}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="0.9"
                  strokeOpacity="0.28"
                />
              </>
            ) : el.type === 'diamond' ? (
              <>
                <polygon
                  points={`${b.centerX},${b.minY} ${b.maxX},${b.centerY} ${b.centerX},${b.maxY} ${b.minX},${b.centerY}`}
                  fill={adaptedFill}
                  stroke={stroke}
                  strokeWidth={sw}
                  strokeLinejoin="round"
                  filter={staticPreview ? undefined : `url(#vshadow-${uid})`}
                />
                <polygon
                  points={`${b.centerX},${b.minY + 4} ${b.maxX - 4},${b.centerY} ${b.centerX},${b.maxY - 4} ${b.minX + 4},${b.centerY}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="0.9"
                  strokeOpacity="0.28"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                <rect
                  x={b.minX}
                  y={b.minY}
                  width={b.width}
                  height={b.height}
                  rx={el.type === 'sticky' ? 6 : el.roundness ? 12 : 2}
                  fill={adaptedFill}
                  stroke={stroke}
                  strokeWidth={sw}
                  filter={staticPreview ? undefined : `url(#vshadow-${uid})`}
                />
                <rect
                  x={b.minX + 2.5}
                  y={b.minY + 2.5}
                  width={Math.max(4, b.width - 5)}
                  height={Math.max(4, b.height - 5)}
                  rx={el.type === 'sticky' ? 4 : el.roundness ? 10 : 1}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="0.85"
                  strokeOpacity="0.24"
                />
              </>
            )}

            {/* Label Typography */}
            {lines.length > 0 && (
              <text
                x={b.centerX}
                y={b.centerY - (lines.length - 1) * scaledFont * 0.6 + scaledFont * 0.35}
                textAnchor="middle"
                fill={isDark ? '#f8fafc' : '#0b0f19'}
                fontSize={el.fontFamily === 5 || el.fontFamily === 6 ? scaledFont * 1.18 : scaledFont}
                fontFamily={
                  el.fontFamily === 4
                    ? "'Playfair Display', Georgia, serif"
                    : el.fontFamily === 5
                    ? "'Caveat', cursive"
                    : el.fontFamily === 6
                    ? "'Dancing Script', cursive"
                    : el.fontFamily === 3
                    ? "'IBM Plex Mono', monospace"
                    : el.type === 'sticky'
                    ? "'Caveat', 'Plus Jakarta Sans', cursive"
                    : "'Plus Jakarta Sans', sans-serif"
                }
                fontWeight="700"
              >
                {lines.map((line, i) => (
                  <tspan key={i} x={b.centerX} dy={i === 0 ? 0 : scaledFont * 1.25}>
                    {line}
                  </tspan>
                ))}
              </text>
            )}

            {/* Vote Tally Badge (+N) */}
            {(el.votes || 0) > 0 && (
              <g>
                <rect
                  x={b.maxX - 24}
                  y={b.minY - 10}
                  width={28}
                  height={18}
                  rx={6}
                  fill="#254edb"
                />
                <text
                  x={b.maxX - 10}
                  y={b.minY + 2.5}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontFamily="'IBM Plex Mono', monospace"
                  fontWeight="700"
                >
                  +{el.votes}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
