import React from 'react';
import { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from '../utils/excalidrawEngine';
import { adaptColorForTheme } from '../utils/excalidrawGeometry';
import { computeConnectorGeometry } from '../utils/connectorRouting';
import { buildRoundedElbowPath, buildSquircleSvgPath } from '../utils/sketchDefaults';
import { freedrawToSvgFragment } from '../utils/traceInkGeometry';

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
  const visible = (Array.isArray(elements) ? elements : []).filter(
    (e): e is ExcalidrawElement =>
      Boolean(e && typeof e === 'object' && typeof e.type === 'string' && !e.isDeleted)
  );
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
      data-theme={theme}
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
          const geom = computeConnectorGeometry(el, visible);
          const absPts = pts.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
          let pathD = '';
          let tangentFrom = geom.start;
          let tangentTo = geom.end;

          if (el.arrowRouting === 'elbow' && geom.elbowPoints.length >= 2) {
            pathD =
              el.roundness !== false && geom.elbowPoints.length >= 3
                ? buildRoundedElbowPath(geom.elbowPoints, 16)
                : geom.elbowPoints
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                    .join(' ');
            tangentFrom = geom.elbowPoints[geom.elbowPoints.length - 2];
            tangentTo = geom.elbowPoints[geom.elbowPoints.length - 1];
          } else if (el.arrowRouting === 'curved') {
            pathD = `M ${geom.start.x} ${geom.start.y} Q ${geom.control.x} ${geom.control.y} ${geom.end.x} ${geom.end.y}`;
            tangentFrom = geom.control;
            tangentTo = geom.end;
          } else if (absPts.length > 2) {
            pathD = absPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            tangentFrom = absPts[absPts.length - 2];
            tangentTo = absPts[absPts.length - 1];
          } else {
            pathD = `M ${geom.start.x} ${geom.start.y} L ${geom.end.x} ${geom.end.y}`;
          }

          const angle = Math.atan2(tangentTo.y - tangentFrom.y, tangentTo.x - tangentFrom.x);
          const headLen = Math.max(11, vw * 0.015);
          const ax1 = tangentTo.x - headLen * Math.cos(angle - Math.PI / 6);
          const ay1 = tangentTo.y - headLen * Math.sin(angle - Math.PI / 6);
          const ax2 = tangentTo.x - headLen * Math.cos(angle + Math.PI / 6);
          const ay2 = tangentTo.y - headLen * Math.sin(angle + Math.PI / 6);
          const sw = Math.max(2.3, el.strokeWidth * 1.15);
          const midX = geom.midOnCurve.x;
          const midY = geom.midOnCurve.y;

          return (
            <g key={el.id} opacity={opacity}>
              <path
                d={pathD}
                fill="none"
                stroke={stroke}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.65"
                strokeDasharray={
                  el.strokeStyle === 'dashed' ? '8 6' : el.strokeStyle === 'dotted' ? '2 6' : undefined
                }
              />
              {el.type === 'arrow' && !staticPreview && (
                <path
                  d={pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={sw * 1.15}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="velum-connector-pulse-line"
                />
              )}
              <circle cx={geom.start.x} cy={geom.start.y} r={sw * 1.15} fill={stroke} />
              {el.type === 'arrow' && el.endArrowhead !== null && (
                <path
                  d={`M ${ax1} ${ay1} L ${tangentTo.x} ${tangentTo.y} L ${ax2} ${ay2}`}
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
          const fragment = freedrawToSvgFragment({ ...el, strokeColor: stroke }, opacity);
          return <g key={el.id} dangerouslySetInnerHTML={{ __html: fragment }} />;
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
          const maskMode = el.imageMask || 'rect';
          const clipId = `img-clip-${uid}-${el.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
          const crop = el.imageCrop || { left: 0, top: 0, right: 0, bottom: 0 };
          const hasCrop = crop.left > 0 || crop.top > 0 || crop.right > 0 || crop.bottom > 0;
          const cw = Math.max(0.1, 1 - crop.left - crop.right);
          const ch = Math.max(0.1, 1 - crop.top - crop.bottom);
          const imgX = hasCrop ? b.minX - (crop.left / cw) * b.width : b.minX;
          const imgY = hasCrop ? b.minY - (crop.top / ch) * b.height : b.minY;
          const imgW = hasCrop ? b.width / cw : b.width;
          const imgH = hasCrop ? b.height / ch : b.height;
          return (
            <g key={el.id} opacity={opacity} transform={rotTransform}>
              {maskMode !== 'rect' && (
                <defs>
                  <clipPath id={clipId}>
                    {maskMode === 'circle' ? (
                      <ellipse cx={b.centerX} cy={b.centerY} rx={b.width / 2} ry={b.height / 2} />
                    ) : maskMode === 'squircle' ? (
                      <path d={buildSquircleSvgPath(b.minX, b.minY, b.width, b.height)} />
                    ) : (
                      <rect
                        x={b.minX}
                        y={b.minY}
                        width={b.width}
                        height={b.height}
                        rx={el.borderRadius ?? 18}
                        ry={el.borderRadius ?? 18}
                      />
                    )}
                  </clipPath>
                </defs>
              )}
              <g clipPath={maskMode !== 'rect' ? `url(#${clipId})` : undefined}>
                <image
                  href={el.imageDataUrl}
                  x={imgX}
                  y={imgY}
                  width={imgW}
                  height={imgH}
                  preserveAspectRatio={hasCrop ? 'none' : 'xMidYMid slice'}
                />
              </g>
              {maskMode === 'frame' && (
                <rect
                  x={b.minX}
                  y={b.minY}
                  width={b.width}
                  height={b.height}
                  rx={el.borderRadius ?? 18}
                  ry={el.borderRadius ?? 18}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={Math.max(2, el.strokeWidth)}
                />
              )}
            </g>
          );
        }

        if (el.shapeVariant === 'erd-table' || el.type === 'table') {
          const rows = el.tableData?.rows || [];
          const headerTitle = (el.text || el.name || rows[0]?.[0] || 'table').split('\n')[0];
          const dataRows = rows.slice(1, 7);
          const headerH = Math.min(28, Math.max(20, b.height * 0.22));
          const rowH =
            dataRows.length > 0 ? Math.max(14, Math.min(20, (b.height - headerH - 4) / dataRows.length)) : 16;
          return (
            <g key={el.id} opacity={opacity} transform={rotTransform}>
              <rect
                x={b.minX}
                y={b.minY}
                width={b.width}
                height={b.height}
                rx={8}
                fill={isDark ? '#141923' : '#ffffff'}
                stroke={stroke}
                strokeWidth={Math.max(1.8, el.strokeWidth)}
                filter={staticPreview ? undefined : `url(#vshadow-${uid})`}
              />
              <path
                d={`M ${b.minX} ${b.minY + 8} Q ${b.minX} ${b.minY} ${b.minX + 8} ${b.minY} L ${b.maxX - 8} ${b.minY} Q ${b.maxX} ${b.minY} ${b.maxX} ${b.minY + 8} L ${b.maxX} ${b.minY + headerH} L ${b.minX} ${b.minY + headerH} Z`}
                fill={stroke}
                fillOpacity={isDark ? '0.28' : '0.14'}
              />
              <line
                x1={b.minX}
                y1={b.minY + headerH}
                x2={b.maxX}
                y2={b.minY + headerH}
                stroke={stroke}
                strokeWidth="1.2"
              />
              <text
                x={b.minX + 10}
                y={b.minY + headerH / 2 + 3.5}
                fill={isDark ? '#f8fafc' : '#0f172a'}
                fontSize="11"
                fontFamily="'Plus Jakarta Sans', sans-serif"
                fontWeight="700"
              >
                {headerTitle.slice(0, 26)}
              </text>
              {dataRows.map((r, rIdx) => {
                const ry = b.minY + headerH + rIdx * rowH;
                const colName = (r[0] || '').slice(0, 18);
                const colType = (r[1] || '').slice(0, 12);
                const colKey = (r[2] || '').toUpperCase().slice(0, 6);
                return (
                  <g key={`${el.id}_row_${rIdx}`}>
                    {rIdx > 0 && (
                      <line
                        x1={b.minX + 4}
                        y1={ry}
                        x2={b.maxX - 4}
                        y2={ry}
                        stroke={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)'}
                        strokeWidth="0.9"
                      />
                    )}
                    <text
                      x={b.minX + 8}
                      y={ry + rowH / 2 + 3}
                      fill={isDark ? '#e2e8f0' : '#1e293b'}
                      fontSize="9.5"
                      fontFamily="'IBM Plex Mono', monospace"
                      fontWeight={colKey.includes('PK') ? '700' : '500'}
                    >
                      {colKey ? `${colKey} ` : ''}
                      {colName}
                    </text>
                    {colType && (
                      <text
                        x={b.maxX - 8}
                        y={ry + rowH / 2 + 3}
                        textAnchor="end"
                        fill={isDark ? '#94a3b8' : '#64748b'}
                        fontSize="9"
                        fontFamily="'IBM Plex Mono', monospace"
                      >
                        {colType}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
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
