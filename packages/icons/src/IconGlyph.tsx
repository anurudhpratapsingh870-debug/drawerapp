import React from 'react';
import { resolveSchemaIcon, type CustomUploadedIcon } from './resolver';

export interface IconGlyphProps {
  name: string;
  size?: number;
  theme?: 'light' | 'dark';
  customIcons?: CustomUploadedIcon[];
  className?: string;
}

/**
 * Fast cached inline SVG renderer for all 8 built-in packs + custom team icons.
 * Renders a subtle dashed placeholder if an unknown DSL key is supplied (never broken <img>).
 */
export function IconGlyph({
  name,
  size = 22,
  theme = 'light',
  customIcons,
  className = '',
}: IconGlyphProps) {
  const resolved = resolveSchemaIcon(name, { theme, customIcons });

  if (resolved.kind === 'custom' && resolved.custom) {
    return (
      <span
        aria-label={resolved.custom.name}
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full ${className}`}
        dangerouslySetInnerHTML={{ __html: resolved.custom.svgSanitized }}
      />
    );
  }

  if (resolved.kind === 'builtin' && resolved.meta) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={resolved.meta.viewBox}
        aria-label={resolved.meta.name}
        style={{ color: resolved.effectiveColor }}
        className={`shrink-0 ${className}`}
        dangerouslySetInnerHTML={{ __html: resolved.meta.bodySvg }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-label={`Missing icon ${name}`}
      className={`shrink-0 ${className}`}
    >
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="3 2.5"
        opacity="0.5"
      />
      <text
        x="12"
        y="15"
        textAnchor="middle"
        fontSize="10"
        fontFamily="ui-monospace, monospace"
        fill="currentColor"
        opacity="0.65"
      >
        ?
      </text>
    </svg>
  );
}
