import React from 'react';
import {
  FrameDesignTokens,
  FrameNode,
  resolveActiveTokenPalette,
  resolveNodeEffectiveColors,
} from '../../utils/frameEngine';

interface FrameNodeRendererProps {
  node: FrameNode;
  tokens: FrameDesignTokens;
  interactive?: boolean;
  hasEdge?: boolean;
  showHotspot?: boolean;
  onInteractiveClick?: () => void;
  onInteractiveHover?: () => void;
}

const SHADOW_STYLES: Record<NonNullable<FrameNode['shadow']>, string> = {
  none: 'none',
  sm: '0 1px 3px rgba(0,0,0,0.08)',
  md: '0 6px 18px rgba(0,0,0,0.12)',
  lg: '0 14px 32px rgba(0,0,0,0.18)',
};

export function FrameNodeRenderer({
  node,
  tokens,
  interactive = false,
  hasEdge = false,
  showHotspot = false,
  onInteractiveClick,
  onInteractiveHover,
}: FrameNodeRendererProps) {
  const palette = resolveActiveTokenPalette(tokens);
  const { fgHex: fg, bgHex: bg } = resolveNodeEffectiveColors(node, tokens);
  const radius = node.radius ?? tokens.radiusScale;
  const borderCol = palette.border;
  const isPrimary = node.variant === 'primary';
  const isPastel = node.variant === 'pastel' && Boolean(node.fill);
  const subFg = isPrimary
    ? `${fg}cc`
    : isPastel
    ? 'rgba(0,0,0,0.72)'
    : palette.textMuted;

  const stateVariant = node.stateVariant || 'default';
  const sizeScale =
    node.sizeVariant === 'sm' ? 0.9 : node.sizeVariant === 'lg' ? 1.08 : 1;
  const effectiveOpacity =
    stateVariant === 'disabled'
      ? Math.min(0.45, node.opacity ?? 1)
      : node.opacity ?? 1;

  const stateFilter =
    stateVariant === 'hover'
      ? 'brightness(0.94)'
      : stateVariant === 'pressed'
      ? 'brightness(0.86)'
      : undefined;

  const isDisabled = stateVariant === 'disabled';

  const wrapClass = `w-full h-full overflow-hidden flex flex-col justify-center text-left transition-all ${
    interactive && hasEdge && !isDisabled
      ? 'cursor-pointer hover:brightness-95 active:scale-[0.99]'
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
              <span className="font-semibold text-[13px] truncate">{node.label}</span>
            </div>
            {node.sublabel && (
              <span className="font-mono text-[10.5px] truncate" style={{ color: subFg }}>
                {node.sublabel}
              </span>
            )}
          </div>
        );

      case 'hero':
        return (
          <div className="w-full h-full p-4 flex flex-col justify-center gap-1.5">
            <div
              className="font-bold leading-snug tracking-tight"
              style={{ fontSize: Math.round(Math.max(15, node.fontSize || 18) * sizeScale) }}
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
            {stateVariant === 'loading' && (
              <span
                className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0"
                aria-hidden="true"
              />
            )}
            <span
              className="font-semibold truncate"
              style={{ fontSize: Math.round((node.fontSize || 13.5) * sizeScale) }}
            >
              {stateVariant === 'loading' ? `${node.label}…` : node.label}
            </span>
          </div>
        );

      case 'input':
        return (
          <div className="w-full h-full px-3 py-2 flex flex-col justify-center gap-1">
            <span
              className="font-mono text-[10px] uppercase tracking-[0.04em]"
              style={{ color: subFg }}
            >
              {node.label}
            </span>
            <div className="text-[12.5px] truncate opacity-85">
              {node.sublabel || 'Enter value…'}
            </div>
          </div>
        );

      case 'tabs': {
        const tabs =
          node.items && node.items.length > 0 ? node.items : ['Overview', 'Details', 'Settings'];
        return (
          <div className="w-full h-full p-1 flex items-center gap-1 min-w-0">
            {tabs.map((tab, idx) => (
              <div
                key={`${tab}-${idx}`}
                className="flex-1 min-w-0 h-full rounded-[7px] flex items-center justify-center text-[11px] font-medium overflow-hidden px-1.5"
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
              style={{ fontSize: Math.round(Math.max(20, node.fontSize || 22) * sizeScale) }}
            >
              {node.label}
            </div>
            {node.sublabel && (
              <div className="text-[11px] font-mono truncate" style={{ color: subFg }}>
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
              className="font-mono text-[10px] uppercase tracking-[0.05em]"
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
              className="font-mono text-[10px] uppercase tracking-[0.05em] px-1.5"
              style={{ color: subFg }}
            >
              {node.label}
            </div>
            <div className="space-y-1">
              {navItems.map((item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  className="px-2.5 py-1.5 rounded-[7px] text-[12px] font-medium truncate"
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
                <span className="font-mono text-[9.5px] truncate" style={{ color: subFg }}>
                  {node.sublabel}
                </span>
              )}
            </div>
            <div className="space-y-1.5 overflow-hidden font-mono text-[11px] tabular-nums">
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
                <div className="font-mono text-[10px] truncate" style={{ color: subFg }}>
                  {node.sublabel}
                </div>
              )}
            </div>
            <span className="font-mono text-[10px] uppercase shrink-0 opacity-75">OK</span>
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
                className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-[7px]"
                style={{ opacity: idx === 0 ? 1 : 0.6 }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: idx === 0 ? fg : subFg }}
                />
                <span className="font-mono text-[10px] font-medium truncate">{tab}</span>
              </div>
            ))}
          </div>
        );
      }

      case 'avatar':
        return (
          <div className="w-full h-full px-3.5 flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-mono text-[12px] font-bold shrink-0"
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
        const iconSize = Math.max(16, Math.min(28, Math.round(Math.min(node.width, node.height) * 0.48 * sizeScale)));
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

      case 'modal':
      case 'card':
      default:
        return (
          <div className="w-full h-full p-4 flex flex-col justify-between gap-2">
            <div className="space-y-1">
              {node.type === 'modal' && (
                <div
                  className="font-mono text-[9.5px] uppercase tracking-[0.06em]"
                  style={{ color: subFg }}
                >
                  Modal Dialog
                </div>
              )}
              <div
                className="font-semibold leading-snug"
                style={{ fontSize: Math.round((node.fontSize || 14) * sizeScale) }}
              >
                {node.label}
              </div>
              {node.sublabel && (
                <p className="text-[12px] leading-relaxed line-clamp-3" style={{ color: subFg }}>
                  {node.sublabel}
                </p>
              )}
            </div>
          </div>
        );
    }
  })();

  const sharedStyle: React.CSSProperties = {
    backgroundColor: bg,
    color: fg,
    borderRadius: radius,
    border: isPrimary ? 'none' : `1px solid ${borderCol}`,
    opacity: effectiveOpacity,
    boxShadow:
      showHotspot && hasEdge && !isDisabled
        ? '0 0 0 2px #2563eb, 0 0 0 4px rgba(37, 99, 235, 0.22)'
        : SHADOW_STYLES[node.shadow || 'none'],
    filter: stateFilter,
  };

  if (interactive && hasEdge && !isDisabled && (onInteractiveClick || onInteractiveHover)) {
    return (
      <button
        type="button"
        onClick={onInteractiveClick}
        onMouseEnter={onInteractiveHover}
        data-testid={`player-hotspot-${node.id}`}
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
    >
      {content}
    </div>
  );
}
