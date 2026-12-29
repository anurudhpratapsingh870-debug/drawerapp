import React, { useState } from 'react';
import {
  FrameDesignTokens,
  FrameNode,
  interpolateFrameVariables,
  resolveActiveTokenPalette,
  resolveNodeEffectiveColors,
  sanitizeCustomFrameHtml,
} from '../../utils/frameEngine';
import { resolveNodeWithTokenBindings } from '../../utils/frameStudioPro';
import { buildVectorNodeSvgSpec } from '../../utils/frameDepthPro';

interface FrameNodeRendererProps {
  node: FrameNode;
  tokens: FrameDesignTokens;
  interactive?: boolean;
  hasEdge?: boolean;
  showHotspot?: boolean;
  runtimeVars?: Record<string, string | number | boolean>;
  children?: React.ReactNode;
  onInputVarChange?: (varKey: string, value: string) => void;
  onInteractiveClick?: () => void;
  onInteractiveHover?: () => void;
}

const SHADOW_STYLES: Record<NonNullable<FrameNode['shadow']>, string> = {
  none: 'none',
  sm: '0 1px 3px rgba(0,0,0,0.08)',
  md: '0 6px 18px rgba(0,0,0,0.12)',
  lg: '0 14px 32px rgba(0,0,0,0.18)',
};

const FONT_WEIGHT_NUM: Record<NonNullable<FrameNode['fontWeight']>, number> = {
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
};

export function FrameNodeRenderer({
  node: rawNode,
  tokens,
  interactive = false,
  hasEdge = false,
  showHotspot = false,
  runtimeVars,
  children,
  onInputVarChange,
  onInteractiveClick,
  onInteractiveHover,
}: FrameNodeRendererProps) {
  const [liveHovered, setLiveHovered] = useState(false);
  const [livePressed, setLivePressed] = useState(false);

  const node = resolveNodeWithTokenBindings(rawNode, tokens);
  const palette = resolveActiveTokenPalette(tokens);
  const { fgHex: fg, bgHex: bg } = resolveNodeEffectiveColors(node, tokens);
  const displayLabel = runtimeVars ? interpolateFrameVariables(node.label, runtimeVars) : node.label;
  const displaySublabel = runtimeVars
    ? interpolateFrameVariables(node.sublabel, runtimeVars)
    : node.sublabel;
  const radius = node.radius ?? tokens.radiusScale;
  const borderCol = node.strokeColor || palette.border;
  const borderWidth = node.strokeWidth ?? 1;
  const isPrimary = node.variant === 'primary';
  const isPastel = node.variant === 'pastel' && Boolean(node.fill);
  const subFg = isPrimary
    ? `${fg}cc`
    : isPastel
    ? 'rgba(0,0,0,0.72)'
    : palette.textMuted;

  const baseState = node.stateVariant || 'default';
  const isDisabled = baseState === 'disabled';
  const effectiveState =
    interactive && !isDisabled
      ? livePressed
        ? 'pressed'
        : liveHovered
        ? 'hover'
        : baseState
      : baseState;

  const sizeScale =
    node.sizeVariant === 'sm' ? 0.9 : node.sizeVariant === 'lg' ? 1.08 : 1;
  const effectiveOpacity =
    isDisabled ? Math.min(0.45, node.opacity ?? 1) : node.opacity ?? 1;

  const stateFilter =
    effectiveState === 'hover'
      ? 'brightness(0.93)'
      : effectiveState === 'pressed'
      ? 'brightness(0.84)'
      : undefined;

  const fontWeightVal = node.fontWeight ? FONT_WEIGHT_NUM[node.fontWeight] : undefined;
  const typographyStyle: React.CSSProperties = {
    fontFamily: node.fontFamily || undefined,
    lineHeight: node.lineHeight || undefined,
    letterSpacing: node.letterSpacing !== undefined ? `${node.letterSpacing}px` : undefined,
    fontWeight: fontWeightVal,
  };

  const isClickableInteractive =
    interactive &&
    !isDisabled &&
    (hasEdge ||
      node.type === 'button' ||
      node.type === 'card' ||
      node.type === 'tabs' ||
      node.type === 'tabbar' ||
      node.type === 'list');

  const scrollClass =
    node.scrollOverflow === 'vertical'
      ? 'overflow-y-auto overflow-x-hidden justify-start'
      : node.scrollOverflow === 'horizontal'
      ? 'overflow-x-auto overflow-y-hidden justify-start'
      : node.type === 'container'
      ? 'overflow-hidden justify-start'
      : 'overflow-hidden justify-center';

  const wrapClass = `w-full h-full ${scrollClass} flex flex-col text-left transition-all duration-150 ${
    isClickableInteractive
      ? 'cursor-pointer'
      : interactive && isDisabled
      ? 'cursor-not-allowed'
      : ''
  }`;

  const content = (() => {
    switch (node.type) {
      case 'navbar':
        return (
          <div className="w-full h-full px-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: fg }}
              />
              <span
                className="font-semibold text-[13px] truncate"
                style={typographyStyle}
              >
                {node.label}
              </span>
            </div>
            {node.sublabel && (
              <span className="tabular-nums text-[11px] truncate"style={{ color: subFg }}>
                {node.sublabel}
              </span>
            )}
          </div>
        );

      case 'hero':
        if (node.imageUrl) {
          return (
            <div className="w-full h-full overflow-hidden flex items-center justify-center rounded-[inherit]">
              <img
                src={node.imageUrl}
                alt={node.label}
                draggable={false}
                className="w-full h-full pointer-events-none"
                style={{ objectFit: node.imageFit || 'contain' }}
              />
            </div>
          );
        }
        return (
          <div className="w-full h-full p-4 flex flex-col justify-center gap-1.5">
            <div
              className="font-bold leading-snug tracking-tight"
              style={{
                ...typographyStyle,
                fontSize: Math.round(Math.max(15, node.fontSize || 18) * sizeScale),
              }}
            >
              {node.label}
            </div>
            {node.sublabel && (
              <p className="text-[12px] leading-relaxed line-clamp-3" style={{ color: subFg }}>
                {node.sublabel}
              </p>
            )}
          </div>
        );

      case 'button':
        return (
          <div className="w-full h-full px-4 flex items-center justify-center gap-2">
            {effectiveState === 'loading' && (
              <span
                className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0"
                aria-hidden="true"
              />
            )}
            <span
              className="font-semibold truncate"
              style={{
                ...typographyStyle,
                fontSize: Math.round((node.fontSize || 13.5) * sizeScale),
              }}
            >
              {effectiveState === 'loading' ? `${node.label}…` : node.label}
            </span>
          </div>
        );

      case 'input': {
        const varKey = node.label
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .toLowerCase() || node.id;
        const boundVal = runtimeVars && runtimeVars[varKey] !== undefined ? String(runtimeVars[varKey]) : '';
        return (
          <div className="w-full h-full px-3 py-2 flex flex-col justify-center gap-1">
            <span
              className="tabular-nums text-[11px] uppercase tracking-[0.04em]"
              style={{ color: subFg }}
            >
              {displayLabel}
            </span>
            {interactive && !isDisabled ? (
              <input
                type={node.label.toLowerCase().includes('password') ? 'password' : 'text'}
                data-testid={`player-input-${node.id}`}
                value={boundVal}
                placeholder={displaySublabel || 'Enter value…'}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onInputVarChange?.(varKey, e.target.value)}
                className="w-full bg-transparent border-0 !outline-none focus:!outline-none focus-visible:!outline-none focus:!ring-0 p-0 text-[12.5px] placeholder:opacity-60"
                style={{ ...typographyStyle, color: fg }}
              />
            ) : (
              <div className="text-[12.5px] truncate opacity-85" style={typographyStyle}>
                {displaySublabel || 'Enter value…'}
              </div>
            )}
          </div>
        );
      }

      case 'tabs': {
        const tabs =
          node.items && node.items.length > 0 ? node.items : ['Overview', 'Details', 'Settings'];
        return (
          <div className="w-full h-full p-1 flex items-center gap-1 min-w-0">
            {tabs.map((tab, idx) => (
              <div
                key={`${tab}-${idx}`}
                className="flex-1 min-w-0 h-full rounded-[8px] flex items-center justify-center text-[11px] font-medium overflow-hidden px-1.5"
                style={
                  idx === 0
                    ? { backgroundColor: palette.accent, color: palette.accentText }
                    : { color: subFg }
                }
              >
                <span className="truncate">{tab}</span>
              </div>
            ))}
          </div>
        );
      }

      case 'metric':
        return (
          <div className="w-full h-full p-3.5 flex flex-col justify-between">
            <div
              className="font-bold tabular-nums leading-none"
              style={{
                ...typographyStyle,
                fontSize: Math.round(Math.max(20, node.fontSize || 22) * sizeScale),
              }}
            >
              {node.label}
            </div>
            {node.sublabel && (
              <div className="text-[11px] tabular-nums truncate"style={{ color: subFg }}>
                {node.sublabel}
              </div>
            )}
          </div>
        );

      case 'list': {
        const rows = node.items && node.items.length > 0 ? node.items : ['Item 1', 'Item 2', 'Item 3'];
        return (
          <div className="w-full h-full p-3.5 flex flex-col gap-2">
            <div
              className="tabular-nums text-[11px] uppercase tracking-[0.05em]"
              style={{ color: subFg }}
            >
              {node.label}
            </div>
            <div className="space-y-1.5 overflow-hidden">
              {rows.map((row, i) => (
                <div key={`${row}-${i}`} className="flex items-center gap-2 text-[12px] truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: fg, opacity: 0.6 }}
                  />
                  <span className="truncate">{row}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'sidebar': {
        const navItems =
          node.items && node.items.length > 0
            ? node.items
            : ['Overview', 'Projects', 'Tokens', 'Settings'];
        return (
          <div className="w-full h-full p-3 flex flex-col gap-2">
            <div
              className="tabular-nums text-[11px] uppercase tracking-[0.05em] px-1.5"
              style={{ color: subFg }}
            >
              {node.label}
            </div>
            <div className="space-y-1">
              {navItems.map((item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  className="px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium truncate"
                  style={
                    idx === 0
                      ? { backgroundColor: palette.accent, color: palette.accentText }
                      : { color: fg }
                  }
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'table': {
        const rows =
          node.items && node.items.length > 0
            ? node.items
            : ['us-east-1 · 18ms · Healthy', 'eu-west-1 · 24ms · Healthy'];
        return (
          <div className="w-full h-full p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: borderCol }}>
              <span className="text-[12px] font-semibold truncate">{node.label}</span>
              {node.sublabel && (
                <span className="tabular-nums text-[11px] truncate"style={{ color: subFg }}>
                  {node.sublabel}
                </span>
              )}
            </div>
            <div className="space-y-1.5 overflow-hidden text-[11px] tabular-nums">
              {rows.map((row, idx) => (
                <div
                  key={`${row}-${idx}`}
                  className="px-2 py-1 rounded-[6px] truncate"
                  style={{ backgroundColor: idx % 2 === 0 ? palette.surfaceAlt : 'transparent' }}
                >
                  {row}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'toast':
        return (
          <div className="w-full h-full px-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12px] font-semibold truncate">{node.label}</div>
              {node.sublabel && (
                <div className="tabular-nums text-[11px] truncate"style={{ color: subFg }}>
                  {node.sublabel}
                </div>
              )}
            </div>
            <span className="tabular-nums text-[11px] uppercase shrink-0 opacity-75">OK</span>
          </div>
        );

      case 'tabbar': {
        const items =
          node.items && node.items.length > 0 ? node.items : ['Home', 'Explore', 'Activity', 'Profile'];
        return (
          <div className="w-full h-full px-2 flex items-center justify-around gap-1">
            {items.map((tab, idx) => (
              <div
                key={`${tab}-${idx}`}
                className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-[8px]"
                style={{ opacity: idx === 0 ? 1 : 0.6 }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: idx === 0 ? fg : subFg }}
                />
                <span className="tabular-nums text-[11px] font-medium truncate">{tab}</span>
              </div>
            ))}
          </div>
        );
      }

      case 'avatar':
        return (
          <div className="w-full h-full px-3.5 flex items-center gap-3">
            {node.imageUrl ? (
              <img
                src={node.imageUrl}
                alt={node.label}
                draggable={false}
                className="w-9 h-9 rounded-full object-cover shrink-0 border"
                style={{ borderColor: borderCol }}
              />
            ) : (
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center tabular-nums text-[12px] font-bold shrink-0"
                style={{
                  backgroundColor: palette.surfaceAlt,
                  color: palette.textPrimary,
                  border: `1px solid ${borderCol}`,
                }}
              >
                {node.label
                  .split(/\s+/)
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[13px] font-semibold truncate">{node.label}</div>
              {node.sublabel && (
                <div className="text-[11px] truncate" style={{ color: subFg }}>
                  {node.sublabel}
                </div>
              )}
            </div>
          </div>
        );

      case 'icon': {
        const vectorSpec = buildVectorNodeSvgSpec(node);
        const iconSize = Math.max(18, Math.min(44, Math.round(Math.min(node.width, node.height) * 0.56 * sizeScale)));
        if (vectorSpec) {
          const clipId = `frame-vec-clip-${node.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
          return (
            <div className="w-full h-full flex items-center justify-center" aria-label={node.label}>
              <svg width={iconSize} height={iconSize} viewBox="0 0 100 100">
                {vectorSpec.clipPathD && (
                  <defs>
                    <clipPath id={clipId}>
                      <path d={vectorSpec.clipPathD} />
                    </clipPath>
                  </defs>
                )}
                <path
                  d={vectorSpec.d}
                  fill={vectorSpec.filled ? fg : 'none'}
                  stroke={fg}
                  strokeWidth={vectorSpec.filled ? 3 : 6}
                  fillRule={vectorSpec.fillRule}
                  clipPath={vectorSpec.clipPathD ? `url(#${clipId})` : undefined}
                />
              </svg>
            </div>
          );
        }
        const iconKey = (node.sublabel || 'star').toLowerCase();
        const glyph =
          iconKey === 'check' ? (
            <polyline points="20 6 9 17 4 12" />
          ) : iconKey === 'bolt' ? (
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          ) : iconKey === 'heart' ? (
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          ) : iconKey === 'arrow' ? (
            <>
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </>
          ) : (
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          );
        return (
          <div className="w-full h-full flex items-center justify-center" aria-label={node.label}>
            <svg
              width={iconSize}
              height={iconSize}
              viewBox="0 0 24 24"
              fill="none"
              stroke={fg}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {glyph}
            </svg>
          </div>
        );
      }

      case 'container': {
        const vectorSpec = buildVectorNodeSvgSpec(node);
        return (
          <div className="relative w-full h-full">
            {children ? (
              children
            ) : vectorSpec ? (
              <div className="w-full h-full flex items-center justify-center p-2">
                <svg className="w-3/4 h-3/4" viewBox="0 0 100 100" aria-label={displayLabel}>
                  <path
                    d={vectorSpec.d}
                    fill={fg}
                    fillOpacity={0.14}
                    stroke={fg}
                    strokeWidth={3}
                    fillRule={vectorSpec.fillRule}
                  />
                </svg>
              </div>
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center p-3 text-center gap-1 border border-dashed rounded-[inherit]"
                style={{ borderColor: borderCol, color: subFg }}
              >
                <span className="text-[11px] font-medium truncate max-w-full">{displayLabel}</span>
                <span className="tabular-nums text-[10px] opacity-75">
                  {node.layoutMode || 'auto-vertical'} · empty frame
                </span>
              </div>
            )}
          </div>
        );
      }

      case 'modal':
      case 'card':
      default:
        return (
          <div className="w-full h-full p-4 flex flex-col justify-between gap-2">
            <div className="space-y-1">
              {node.type === 'modal' && (
                <div
                  className="text-[10.5px] font-medium"
                  style={{ color: subFg }}
                >
                  Modal dialog
                </div>
              )}
              <div
                className="font-semibold leading-snug"
                style={{
                  ...typographyStyle,
                  fontSize: Math.round((node.fontSize || 14) * sizeScale),
                }}
              >
                {displayLabel}
              </div>
              {displaySublabel && (
                <p className="text-[12px] leading-relaxed line-clamp-3" style={{ color: subFg }}>
                  {displaySublabel}
                </p>
              )}
            </div>
          </div>
        );

      case 'custom_html': {
        const safeHtml = node.customHtml
          ? sanitizeCustomFrameHtml(
              runtimeVars ? interpolateFrameVariables(node.customHtml, runtimeVars) : node.customHtml
            )
          : '';
        const cssVars = {
          '--frame-surface': palette.surface,
          '--frame-surface-alt': palette.surfaceAlt,
          '--frame-ink': palette.textPrimary,
          '--frame-muted': palette.textMuted,
          '--frame-border': palette.border,
          '--frame-accent': palette.accent,
          '--frame-accent-text': palette.accentText,
        } as React.CSSProperties;
        if (!safeHtml) {
          return (
            <div
              className="w-full h-full p-3.5 flex flex-col justify-center gap-1"
              style={cssVars}
            >
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] opacity-65">
                ✦ AI Custom Widget
              </span>
              <div className="text-[13px] font-semibold truncate">{displayLabel}</div>
              <div className="text-[11.5px] line-clamp-2" style={{ color: subFg }}>
                {displaySublabel || 'Use ⌘I command bar to generate custom token-bound UI here.'}
              </div>
            </div>
          );
        }
        return (
          <div
            data-testid={`frame-custom-widget-${node.id}`}
            className="w-full h-full overflow-hidden p-2.5 text-[12px]"
            style={cssVars}
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        );
      }
    }
  })();

  const cornerRadiiStyle: React.CSSProperties =
    node.maskClip === 'circle'
      ? { borderRadius: '50%' }
      : node.maskClip === 'pill'
      ? { borderRadius: 9999 }
      : node.maskClip === 'rounded'
      ? { borderRadius: 20 }
      : node.cornerRadii
      ? {
          borderTopLeftRadius: node.cornerRadii.tl,
          borderTopRightRadius: node.cornerRadii.tr,
          borderBottomRightRadius: node.cornerRadii.br,
          borderBottomLeftRadius: node.cornerRadii.bl,
        }
      : { borderRadius: radius };

  const customShadowCss = node.customShadow
    ? `${node.customShadow.x}px ${node.customShadow.y}px ${node.customShadow.blur}px ${node.customShadow.spread}px rgba(0,0,0,0.14)`
    : SHADOW_STYLES[node.shadow || 'none'];

  const blurFilter =
    node.layerBlur && node.layerBlur > 0 ? `blur(${Math.round(node.layerBlur)}px)` : undefined;
  const combinedFilter = [stateFilter, blurFilter].filter(Boolean).join(' ') || undefined;

  const sharedStyle: React.CSSProperties = {
    backgroundColor: node.backdropBlur && node.backdropBlur > 0 ? `${bg}cc` : bg,
    color: fg,
    ...cornerRadiiStyle,
    fontFamily: node.fontFamily || undefined,
    border:
      isPrimary && !node.strokeColor
        ? 'none'
        : `${borderWidth}px solid ${borderCol}`,
    opacity: effectiveOpacity,
    transform: effectiveState === 'pressed' ? 'scale(0.985)' : undefined,
    boxShadow:
      showHotspot && hasEdge && !isDisabled
        ? '0 0 0 2px var(--velum-accent-brand, #3957a6), 0 0 0 4px rgba(57, 87, 166, 0.22)'
        : customShadowCss,
    filter: combinedFilter,
    backdropFilter:
      node.backdropBlur && node.backdropBlur > 0
        ? `blur(${Math.round(node.backdropBlur)}px)`
        : undefined,
  };

  if (interactive && !isDisabled && (hasEdge || isClickableInteractive)) {
    return (
      <button
        type="button"
        onClick={hasEdge ? onInteractiveClick : undefined}
        onMouseEnter={() => {
          setLiveHovered(true);
          onInteractiveHover?.();
        }}
        onMouseLeave={() => {
          setLiveHovered(false);
          setLivePressed(false);
        }}
        onMouseDown={() => setLivePressed(true)}
        onMouseUp={() => setLivePressed(false)}
        data-testid={hasEdge ? `player-hotspot-${node.id}` : `player-interactive-${node.id}`}
        data-live-state={effectiveState}
        className={wrapClass}
        style={sharedStyle}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={wrapClass}
      style={sharedStyle}
      aria-disabled={isDisabled || undefined}
      data-disabled-node={isDisabled ? 'true' : undefined}
      data-live-state={effectiveState}
    >
      {content}
    </div>
  );
}
