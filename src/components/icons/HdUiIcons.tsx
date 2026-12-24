import React from 'react';
import type { SubAppId } from '../../types/excalidraw';

/**
 * ClickUp-grade HD solid/filled UI icons drawn natively on an integer 16x16 / 20x20 grid.
 * Avoids thin 24->16 stroke downscaling blur on 1x/1.25x/1.5x displays.
 * All colors route through semantic CSS badge tokens (`var(--badge-*)`).
 */

export type HdNavIconId =
  | 'home'
  | 'ai'
  | 'files'
  | 'projects'
  | 'templates'
  | 'library'
  | 'styles'
  | 'integrations'
  | 'settings';

const NAV_BADGE_BG: Record<HdNavIconId, string> = {
  home: 'var(--badge-cobalt)',
  ai: 'var(--badge-violet)',
  files: 'var(--badge-cyan)',
  projects: 'var(--badge-emerald)',
  templates: 'var(--badge-orange)',
  library: 'var(--badge-amber)',
  styles: 'var(--badge-pink)',
  integrations: 'var(--badge-sky)',
  settings: 'var(--badge-slate)',
};

export function HdNavBadge({
  id,
  size = 18,
  className = '',
}: {
  id: HdNavIconId;
  size?: number;
  className?: string;
}) {
  const bg = NAV_BADGE_BG[id];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="18" height="18" rx="4.5" fill={bg} />
      {id === 'home' && (
        <path
          d="M9 3.6L3.8 8.2H5.4V13.8H8V10.4H10V13.8H12.6V8.2H14.2L9 3.6Z"
          fill="#FFFFFF"
        />
      )}
      {id === 'ai' && (
        <path
          d="M9 3.2L10.6 7.4L14.8 9L10.6 10.6L9 14.8L7.4 10.6L3.2 9L7.4 7.4L9 3.2Z"
          fill="#FFFFFF"
        />
      )}
      {id === 'files' && (
        <>
          <path
            d="M5 3.5H10.2L13 6.3V14.5H5V3.5Z"
            fill="#FFFFFF"
          />
          <path d="M10 3.5V6.5H13" fill={bg} fillOpacity="0.45" />
          <rect x="6.7" y="8.4" width="4.6" height="1.2" rx="0.6" fill={bg} />
          <rect x="6.7" y="10.9" width="3.2" height="1.2" rx="0.6" fill={bg} />
        </>
      )}
      {id === 'projects' && (
        <>
          <rect x="3.8" y="4.2" width="3" height="9.6" rx="0.9" fill="#FFFFFF" />
          <rect x="7.5" y="4.2" width="3" height="6.8" rx="0.9" fill="#FFFFFF" />
          <rect x="11.2" y="4.2" width="3" height="8.2" rx="0.9" fill="#FFFFFF" />
        </>
      )}
      {id === 'templates' && (
        <>
          <rect x="3.8" y="3.8" width="10.4" height="3.2" rx="1" fill="#FFFFFF" />
          <rect x="3.8" y="8.2" width="4.7" height="6" rx="1" fill="#FFFFFF" />
          <rect x="9.6" y="8.2" width="4.6" height="6" rx="1" fill="#FFFFFF" />
        </>
      )}
      {id === 'library' && (
        <>
          <path d="M9 3.8L14.2 6.6L9 9.4L3.8 6.6L9 3.8Z" fill="#FFFFFF" />
          <path
            d="M4.2 9.4L9 12L13.8 9.4L14.2 10.6L9 13.4L3.8 10.6L4.2 9.4Z"
            fill="#FFFFFF"
            fillOpacity="0.88"
          />
          <path
            d="M4.2 12L9 14.6L13.8 12L14.2 13L9 15.6L3.8 13L4.2 12Z"
            fill="#FFFFFF"
            fillOpacity="0.72"
          />
        </>
      )}
      {id === 'styles' && (
        <>
          <circle cx="9" cy="9" r="5.3" fill="#FFFFFF" />
          <circle cx="7.1" cy="7.3" r="1" fill={bg} />
          <circle cx="10.6" cy="7.1" r="1" fill={bg} />
          <circle cx="11.5" cy="9.9" r="1" fill={bg} />
          <circle cx="7.7" cy="11.2" r="1.4" fill={bg} />
        </>
      )}
      {id === 'integrations' && (
        <>
          <rect x="6.5" y="3.5" width="1.6" height="3.2" rx="0.8" fill="#FFFFFF" />
          <rect x="9.9" y="3.5" width="1.6" height="3.2" rx="0.8" fill="#FFFFFF" />
          <path d="M4.8 6.8H13.2V9.2C13.2 11.4 11.4 13.1 9.2 13.2H8.8C6.6 13.1 4.8 11.4 4.8 9.2V6.8Z" fill="#FFFFFF" />
          <rect x="8.2" y="12.6" width="1.6" height="2.4" rx="0.6" fill="#FFFFFF" />
        </>
      )}
      {id === 'settings' && (
        <>
          <path
            d="M8.1 3.4H9.9L10.3 5.1C10.8 5.2 11.3 5.5 11.7 5.8L13.3 5.1L14.2 6.7L12.9 7.8C13 8.2 13 8.6 13 9C13 9.4 13 9.8 12.9 10.2L14.2 11.3L13.3 12.9L11.7 12.2C11.3 12.5 10.8 12.8 10.3 12.9L9.9 14.6H8.1L7.7 12.9C7.2 12.8 6.7 12.5 6.3 12.2L4.7 12.9L3.8 11.3L5.1 10.2C5 9.8 5 9.4 5 9C5 8.6 5 8.2 5.1 7.8L3.8 6.7L4.7 5.1L6.3 5.8C6.7 5.5 7.2 5.2 7.7 5.1L8.1 3.4Z"
            fill="#FFFFFF"
          />
          <circle cx="9" cy="9" r="2.1" fill={bg} />
        </>
      )}
    </svg>
  );
}

const STUDIO_BADGE_BG: Record<SubAppId, string> = {
  sketch: 'var(--badge-amber)',
  workshop: 'var(--badge-rose)',
  architect: 'var(--badge-cobalt)',
  plan: 'var(--badge-emerald)',
  frame: 'var(--badge-violet)',
  flow: 'var(--badge-cyan)',
  atlas: 'var(--badge-orange)',
  deck: 'var(--badge-pink)',
};

export function HdStudioBadge({
  appType,
  size = 16,
  className = '',
}: {
  appType?: SubAppId | string | null;
  size?: number;
  className?: string;
}) {
  const id: SubAppId =
    appType && appType in STUDIO_BADGE_BG ? (appType as SubAppId) : 'architect';
  const bg = STUDIO_BADGE_BG[id];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="18" height="18" rx="4.5" fill={bg} />
      {id === 'sketch' && (
        <path
          d="M12.4 4.1L13.9 5.6L7.6 11.9L4.5 13.5L6.1 10.4L12.4 4.1Z"
          fill="#FFFFFF"
        />
      )}
      {id === 'workshop' && (
        <>
          <circle cx="6.8" cy="7.2" r="2.1" fill="#FFFFFF" />
          <path d="M3.4 13.4C3.4 11.2 4.9 9.8 6.8 9.8C8.7 9.8 10.2 11.2 10.2 13.4H3.4Z" fill="#FFFFFF" />
          <circle cx="11.6" cy="7.7" r="1.7" fill="#FFFFFF" fillOpacity="0.88" />
          <path d="M10.8 13.4C10.8 11.8 11.5 10.5 12.8 10.2C14 10.2 14.8 11.5 14.8 13.4H10.8Z" fill="#FFFFFF" fillOpacity="0.88" />
        </>
      )}
      {id === 'architect' && (
        <>
          <path d="M9 3.6L14.4 6.4L9 9.2L3.6 6.4L9 3.6Z" fill="#FFFFFF" />
          <path d="M4.2 9.2L9 11.7L13.8 9.2L14.4 10.4L9 13.2L3.6 10.4L4.2 9.2Z" fill="#FFFFFF" fillOpacity="0.88" />
          <path d="M4.2 11.9L9 14.4L13.8 11.9L14.4 13L9 15.6L3.6 13L4.2 11.9Z" fill="#FFFFFF" fillOpacity="0.72" />
        </>
      )}
      {id === 'plan' && (
        <>
          <rect x="3.5" y="4.5" width="7.2" height="2.4" rx="1.2" fill="#FFFFFF" />
          <rect x="6.5" y="7.8" width="8" height="2.4" rx="1.2" fill="#FFFFFF" />
          <rect x="3.5" y="11.1" width="5.4" height="2.4" rx="1.2" fill="#FFFFFF" />
        </>
      )}
      {id === 'frame' && (
        <>
          <rect x="3.5" y="3.8" width="5.2" height="10.4" rx="1.2" fill="#FFFFFF" />
          <rect x="9.7" y="3.8" width="4.8" height="4.6" rx="1.2" fill="#FFFFFF" />
          <rect x="9.7" y="9.6" width="4.8" height="4.6" rx="1.2" fill="#FFFFFF" />
        </>
      )}
      {id === 'flow' && (
        <>
          <circle cx="5.2" cy="5.2" r="1.8" fill="#FFFFFF" />
          <circle cx="5.2" cy="12.8" r="1.8" fill="#FFFFFF" />
          <circle cx="12.8" cy="9" r="1.8" fill="#FFFFFF" />
          <path d="M5.2 7V11M7 5.2H9.5C10.9 5.2 12 6.3 12 7.7V9" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
      {id === 'atlas' && (
        <>
          <path d="M9 9L5.2 5.2M9 9L12.8 5.2M9 9L5.2 12.8M9 9L12.8 12.8" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9" cy="9" r="2.2" fill="#FFFFFF" />
          <circle cx="5" cy="5" r="1.4" fill="#FFFFFF" />
          <circle cx="13" cy="5" r="1.4" fill="#FFFFFF" />
          <circle cx="5" cy="13" r="1.4" fill="#FFFFFF" />
          <circle cx="13" cy="13" r="1.4" fill="#FFFFFF" />
        </>
      )}
      {id === 'deck' && (
        <>
          <rect x="3.2" y="4.2" width="11.6" height="8.2" rx="1.6" fill="#FFFFFF" />
          <path d="M7.6 6.4L11.2 8.3L7.6 10.2V6.4Z" fill={bg} />
          <rect x="6" y="13.4" width="6" height="1.4" rx="0.7" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}

export function HdFolderGlyph({
  colorVar = 'var(--badge-cobalt)',
  size = 16,
  open = false,
  className = '',
}: {
  colorVar?: string;
  size?: number;
  open?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M2 5C2 3.9 2.9 3 4 3H7.2L8.8 5H14C15.1 5 16 5.9 16 7V13.2C16 14.3 15.1 15.2 14 15.2H4C2.9 15.2 2 14.3 2 13.2V5Z"
        fill={colorVar}
        fillOpacity={open ? 0.72 : 1}
      />
      {open ? (
        <path
          d="M2.2 8.2C2.4 7.3 3.2 6.8 4.1 6.8H14.5C15.5 6.8 16.2 7.7 15.9 8.7L14.8 13.6C14.6 14.5 13.8 15.2 12.9 15.2H3.6C2.6 15.2 1.9 14.3 2.1 13.3L2.2 8.2Z"
          fill={colorVar}
        />
      ) : (
        <path
          d="M2 6.6H16V13.2C16 14.3 15.1 15.2 14 15.2H4C2.9 15.2 2 14.3 2 13.2V6.6Z"
          fill="#FFFFFF"
          fillOpacity="0.18"
        />
      )}
    </svg>
  );
}

export function HdWorkflowIcon({
  workflowId,
  size = 24,
  className = '',
}: {
  workflowId: string;
  size?: number;
  className?: string;
}) {
  const bg =
    workflowId === 'architect-system'
      ? 'var(--badge-cobalt)'
      : workflowId === 'edit-diagram'
        ? 'var(--badge-emerald)'
        : workflowId === 'audit-failures'
          ? 'var(--badge-rose)'
          : workflowId === 'explain-diagram'
            ? 'var(--badge-cyan)'
            : workflowId === 'doc-from-diagram'
              ? 'var(--badge-violet)'
              : 'var(--badge-orange)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="24" height="24" rx="6" fill={bg} />
      {workflowId === 'architect-system' && (
        <>
          <rect x="9.5" y="5" width="5" height="4" rx="1" fill="#FFFFFF" />
          <rect x="4.5" y="15" width="4.5" height="4" rx="1" fill="#FFFFFF" />
          <rect x="15" y="15" width="4.5" height="4" rx="1" fill="#FFFFFF" />
          <path d="M12 9V12M6.75 15V12H17.25V15" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {workflowId === 'edit-diagram' && (
        <>
          <circle cx="7" cy="7.5" r="2.2" fill="#FFFFFF" />
          <circle cx="17" cy="16.5" r="2.2" fill="#FFFFFF" />
          <path d="M9.2 7.5H13.5C15.4 7.5 17 9.1 17 11V14.3" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M7 9.7V16.5H14.8" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {workflowId === 'audit-failures' && (
        <>
          <path d="M12 4.5L19 7.2V12.2C19 16 16 18.8 12 20C8 18.8 5 16 5 12.2V7.2L12 4.5Z" fill="#FFFFFF" />
          <rect x="11" y="8.2" width="2" height="5" rx="1" fill={bg} />
          <circle cx="12" cy="15.3" r="1.2" fill={bg} />
        </>
      )}
      {workflowId === 'explain-diagram' && (
        <>
          <path d="M5.5 6.5C5.5 5.9 6 5.5 6.6 5.5H10.5C11.3 5.5 12 6.2 12 7V18.2C11.3 17.6 10.4 17.3 9.4 17.3H6.5C5.9 17.3 5.5 16.9 5.5 16.3V6.5Z" fill="#FFFFFF" />
          <path d="M18.5 6.5C18.5 5.9 18 5.5 17.4 5.5H13.5C12.7 5.5 12 6.2 12 7V18.2C12.7 17.6 13.6 17.3 14.6 17.3H17.5C18.1 17.3 18.5 16.9 18.5 16.3V6.5Z" fill="#FFFFFF" fillOpacity="0.86" />
        </>
      )}
      {workflowId === 'doc-from-diagram' && (
        <>
          <path d="M6.5 4.5H13.8L17.5 8.2V19.5H6.5V4.5Z" fill="#FFFFFF" />
          <path d="M13.5 4.5V8.5H17.5" fill={bg} fillOpacity="0.4" />
          <path d="M10 11.8L8.5 13.2L10 14.6M14 11.8L15.5 13.2L14 14.6" stroke={bg} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {workflowId !== 'architect-system' &&
        workflowId !== 'edit-diagram' &&
        workflowId !== 'audit-failures' &&
        workflowId !== 'explain-diagram' &&
        workflowId !== 'doc-from-diagram' && (
          <>
            <ellipse cx="12" cy="7.5" rx="6" ry="2.4" fill="#FFFFFF" />
            <path d="M6 10.2C6 11.5 8.7 12.6 12 12.6C15.3 12.6 18 11.5 18 10.2V12.5C18 13.8 15.3 14.9 12 14.9C8.7 14.9 6 13.8 6 12.5V10.2Z" fill="#FFFFFF" fillOpacity="0.92" />
            <path d="M6 14.7C6 16 8.7 17.1 12 17.1C15.3 17.1 18 16 18 14.7V16.8C18 18.1 15.3 19.2 12 19.2C8.7 19.2 6 18.1 6 16.8V14.7Z" fill="#FFFFFF" fillOpacity="0.82" />
          </>
        )}
    </svg>
  );
}

export function HdIntegrationBadge({
  kind,
  configured = true,
  size = 22,
  className = '',
}: {
  kind: 'cpu' | 'backup' | 'github' | 'mcp' | 'webhook';
  configured?: boolean;
  size?: number;
  className?: string;
}) {
  const bg =
    kind === 'cpu'
      ? configured
        ? 'var(--badge-emerald)'
        : 'var(--badge-slate)'
      : kind === 'backup'
        ? 'var(--badge-cobalt)'
        : kind === 'github'
          ? 'var(--badge-orange)'
          : kind === 'mcp'
            ? 'var(--badge-cyan)'
            : 'var(--badge-violet)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="20" height="20" rx="5" fill={bg} />
      {kind === 'cpu' && (
        <>
          <rect x="6" y="6" width="8" height="8" rx="1.6" fill="#FFFFFF" />
          <rect x="8.2" y="8.2" width="3.6" height="3.6" rx="0.6" fill={bg} />
          <path d="M8 3.6V5.5M12 3.6V5.5M8 14.5V16.4M12 14.5V16.4M3.6 8H5.5M3.6 12H5.5M14.5 8H16.4M14.5 12H16.4" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'backup' && (
        <>
          <path d="M10 4.5V11.8M10 11.8L7.2 9M10 11.8L12.8 9" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 13.5V14.8C5 15.2 5.4 15.5 5.8 15.5H14.2C14.6 15.5 15 15.2 15 14.8V13.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {kind === 'github' && (
        <>
          <circle cx="6.8" cy="5.8" r="1.7" fill="#FFFFFF" />
          <circle cx="6.8" cy="14.2" r="1.7" fill="#FFFFFF" />
          <circle cx="13.2" cy="7.8" r="1.7" fill="#FFFFFF" />
          <path d="M6.8 7.5V12.5M6.8 11.8C9.8 11.8 13.2 11.2 13.2 9.5" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
      {kind === 'mcp' && (
        <>
          <rect x="4.5" y="4.8" width="11" height="4.2" rx="1.2" fill="#FFFFFF" />
          <rect x="4.5" y="11" width="11" height="4.2" rx="1.2" fill="#FFFFFF" />
          <circle cx="7.2" cy="6.9" r="0.9" fill={bg} />
          <circle cx="7.2" cy="13.1" r="0.9" fill={bg} />
        </>
      )}
      {kind === 'webhook' && (
        <>
          <circle cx="10" cy="5.8" r="2" fill="#FFFFFF" />
          <circle cx="5.8" cy="13.6" r="2" fill="#FFFFFF" />
          <circle cx="14.2" cy="13.6" r="2" fill="#FFFFFF" />
          <path d="M8.8 7.4L6.8 11.9M11.2 7.4L13.2 11.9M7.8 13.6H12.2" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function HdThemeGlyph({
  theme,
  size = 15,
}: {
  theme: 'light' | 'dark';
  size?: number;
}) {
  if (theme === 'dark') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        shapeRendering="geometricPrecision"
      >
        <circle cx="8" cy="8" r="3.4" fill="var(--badge-amber)" />
        <path
          d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6"
          stroke="var(--badge-amber)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      <path
        d="M13.2 9.8A5.6 5.6 0 1 1 6.2 2.8A4.4 4.4 0 0 0 13.2 9.8Z"
        fill="var(--velum-ink-secondary)"
      />
    </svg>
  );
}

export function HdStarGlyph({
  filled,
  size = 14,
}: {
  filled: boolean;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      <path
        d="M8 1.6L9.9 5.5L14.2 6.1L11.1 9.1L11.8 13.4L8 11.4L4.2 13.4L4.9 9.1L1.8 6.1L6.1 5.5L8 1.6Z"
        fill={filled ? 'var(--badge-amber)' : 'none'}
        stroke={filled ? 'var(--badge-amber)' : 'var(--velum-ink-muted)'}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HdProjectBadge({
  colorVar = 'var(--badge-emerald)',
  size = 18,
  className = '',
}: {
  colorVar?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="18" height="18" rx="4.5" fill={colorVar} />
      <rect x="3.8" y="4.2" width="3" height="9.6" rx="0.9" fill="#FFFFFF" />
      <rect x="7.5" y="4.2" width="3" height="6.8" rx="0.9" fill="#FFFFFF" />
      <rect x="11.2" y="4.2" width="3" height="8.2" rx="0.9" fill="#FFFFFF" />
    </svg>
  );
}

export function HdStyleBadge({
  colorVar = 'var(--badge-pink)',
  size = 16,
  className = '',
}: {
  colorVar?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="18" height="18" rx="4.5" fill={colorVar} />
      <circle cx="9" cy="9" r="5" fill="#FFFFFF" />
      <circle cx="7.2" cy="7.4" r="1" fill={colorVar} />
      <circle cx="10.6" cy="7.2" r="1" fill={colorVar} />
      <circle cx="11.4" cy="9.9" r="1" fill={colorVar} />
      <circle cx="7.8" cy="11.1" r="1.35" fill={colorVar} />
    </svg>
  );
}
