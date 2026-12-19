import React from 'react';

/**
 * 3-Slash Geometric Schema Studio Logo Mark (Monochrome + #00A9E5 Cyan + #EC2C40 Red accents).
 */
export function SchemaLogoMark({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M4 19L10.5 5h3L7 19H4Z" fill="var(--text-primary, #242424)" />
      <path d="M10.5 19L17 5h3l-6.5 14h-3Z" fill="#00A9E5" />
      <circle cx="19" cy="17.5" r="2.1" fill="#EC2C40" />
    </svg>
  );
}

/**
 * Mini-wireframe SVG illustrations for New File Picker (`Canvas file` vs `Map file`).
 */
export function NewFileWireframe({ kind }: { kind: 'canvas' | 'map' }) {
  if (kind === 'map') {
    return (
      <svg viewBox="0 0 180 96" className="w-full h-24 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)]" aria-hidden="true">
        <rect x="8" y="8" width="38" height="80" rx="4" fill="var(--bg-surface-low)" stroke="var(--border-hairline)" />
        <line x1="14" y1="20" x2="36" y2="20" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />
        <line x1="14" y1="30" x2="40" y2="30" stroke="var(--border-default)" strokeWidth="2" strokeLinecap="round" />
        <line x1="18" y1="40" x2="38" y2="40" stroke="var(--accent-blue)" strokeWidth="2" strokeLinecap="round" />
        <rect x="58" y="18" width="44" height="24" rx="5" fill="#2866DF1C" stroke="#2866DF" strokeWidth="1.2" />
        <rect x="118" y="18" width="44" height="24" rx="5" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <rect x="88" y="58" width="48" height="24" rx="5" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.2" />
        <path d="M102 30h16M80 42l22 16M140 42l-18 16" fill="none" stroke="var(--text-subtle)" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 96" className="w-full h-24 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)]" aria-hidden="true">
      <rect x="8" y="8" width="58" height="80" rx="4" fill="var(--bg-surface-low)" stroke="var(--border-hairline)" />
      <line x1="16" y1="20" x2="48" y2="20" stroke="var(--text-primary)" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="16" y1="32" x2="58" y2="32" stroke="var(--border-default)" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="16" y1="40" x2="52" y2="40" stroke="var(--border-default)" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="16" y="52" width="42" height="24" rx="4" fill="var(--bg-subtle)" stroke="var(--border-hairline)" />
      <rect x="82" y="20" width="38" height="24" rx="5" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.2" />
      <rect x="132" y="20" width="36" height="24" rx="5" fill="#2866DF1C" stroke="#2866DF" strokeWidth="1.2" />
      <rect x="106" y="58" width="44" height="22" rx="5" fill="var(--bg-surface)" stroke="var(--border-default)" strokeWidth="1.2" />
      <path d="M120 32h12M101 44l18 14M150 44l-14 14" fill="none" stroke="var(--text-subtle)" strokeWidth="1.2" />
    </svg>
  );
}

export type SchemaEmptyStateKind =
  | 'no-files'
  | 'empty-folder'
  | 'no-models'
  | 'no-comments'
  | 'no-archived'
  | 'ai-start'
  | 'no-results';

/**
 * 7 Crisp Hairline Empty-State Line Illustrations (1.25px stroke + single accent highlight).
 */
export function SchemaEmptyIllustration({ kind }: { kind: SchemaEmptyStateKind }) {
  return (
    <svg width="96" height="72" viewBox="0 0 96 72" aria-hidden="true" className="text-[var(--text-subtle)]">
      {kind === 'no-files' && (
        <>
          <rect x="20" y="14" width="40" height="48" rx="5" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <rect x="36" y="10" width="40" height="48" rx="5" fill="var(--bg-surface)" stroke="currentColor" strokeWidth="1.25" />
          <line x1="44" y1="26" x2="68" y2="26" stroke="var(--accent-blue)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="44" y1="36" x2="64" y2="36" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          <line x1="44" y1="44" x2="60" y2="44" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        </>
      )}
      {kind === 'empty-folder' && (
        <>
          <path d="M16 22a4 4 0 0 1 4-4h18l6 6h32a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V22Z" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <line x1="38" y1="40" x2="58" y2="40" stroke="var(--accent-blue)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'no-models' && (
        <>
          <ellipse cx="48" cy="20" rx="22" ry="7" fill="none" stroke="var(--accent-blue)" strokeWidth="1.4" />
          <path d="M26 20v30c0 3.9 9.8 7 22 7s22-3.1 22-7V20" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <path d="M26 35c0 3.9 9.8 7 22 7s22-3.1 22-7" fill="none" stroke="currentColor" strokeWidth="1.25" />
        </>
      )}
      {kind === 'no-comments' && (
        <>
          <path d="M20 18h56a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H42l-12 10V52H20a5 5 0 0 1-5-5V23a5 5 0 0 1 5-5Z" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="38" cy="35" r="2" fill="var(--accent-blue)" />
          <circle cx="48" cy="35" r="2" fill="currentColor" />
          <circle cx="58" cy="35" r="2" fill="currentColor" />
        </>
      )}
      {kind === 'no-archived' && (
        <>
          <rect x="18" y="18" width="60" height="10" rx="3" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <rect x="22" y="28" width="52" height="28" rx="3" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <rect x="40" y="38" width="16" height="4" rx="2" fill="var(--accent-blue)" />
        </>
      )}
      {kind === 'ai-start' && (
        <>
          <rect x="16" y="20" width="22" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <rect x="58" y="20" width="22" height="18" rx="4" fill="none" stroke="var(--accent-blue)" strokeWidth="1.4" />
          <path d="M38 29h20" stroke="currentColor" strokeWidth="1.25" strokeDasharray="3 2.5" />
          <path d="M48 44l2.5 5.5L56 52l-5.5 2.5L48 60l-2.5-5.5L40 52l5.5-2.5L48 44Z" fill="none" stroke="var(--accent-blue)" strokeWidth="1.35" strokeLinejoin="round" />
        </>
      )}
      {kind === 'no-results' && (
        <>
          <circle cx="42" cy="32" r="16" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <path d="M54 44l14 14" stroke="var(--accent-blue)" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M36 32h12" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
