/**
 * Calque Atelier v2.0 — 12 Bespoke Miniature Tactile Studio Dock Icons (28x28px).
 *
 * Crisp geometric SVG illustrations routed strictly through semantic CSS tokens
 * (`var(--at-icon-*)`) so zero hardcoded hex colors appear in `.tsx` UI chrome
 * and Dark/Light themes adapt automatically.
 */

import * as React from 'react';
import { cn } from '../../utils/cn';

export interface AtelierToolIconProps {
  className?: string;
}

export function AtIconSelect({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M7.5 4.8L21 12.6c.8.5.7 1.7-.2 2l-5.7 1.6-2.1 5.6c-.3.9-1.6.8-1.9-.1L6.5 6c-.2-.8.3-1.6 1-1.2Z"
        style={{ fill: 'var(--at-icon-dark)', stroke: 'var(--at-icon-halo)' }}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AtIconHand({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M10.5 13V7.3a1.4 1.4 0 1 1 2.8 0v4.8m0-5.8a1.4 1.4 0 1 1 2.8 0v5.8m0-4.8a1.4 1.4 0 1 1 2.8 0v5.6m0-3.2a1.4 1.4 0 1 1 2.8 0v5.5c0 4.4-3.1 7.6-7.4 7.6-3.3 0-5.6-1.9-7-4.9l-1.5-3.4a1.5 1.5 0 0 1 2.7-1.3l1.8 2.6V13Z"
        style={{ fill: 'var(--at-icon-paper)', stroke: 'var(--at-icon-slate)' }}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AtIconTaskCard({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect
        x="3"
        y="5.5"
        width="22"
        height="17"
        rx="3.5"
        style={{ fill: 'var(--at-icon-paper)', stroke: 'var(--at-icon-surface)' }}
        strokeWidth="1.4"
      />
      <circle cx="8" cy="11" r="2.4" style={{ fill: 'var(--at-icon-cobalt)' }} />
      <path d="M7.1 11l.7.7 1.3-1.4" style={{ stroke: 'var(--at-icon-paper)' }} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="12" y="9.8" width="9.5" height="2.2" rx="1.1" style={{ fill: 'var(--at-icon-graphite)' }} />
      <rect x="6" y="15.4" width="15.5" height="2" rx="1" style={{ fill: 'var(--at-icon-line)' }} opacity="0.45" />
      <rect x="6" y="18.8" width="9" height="2" rx="1" style={{ fill: 'var(--at-icon-cobalt)' }} opacity="0.85" />
    </svg>
  );
}

export function AtIconDocCard({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M6.5 4.5h10.8L21.5 8.7v13.8a1.5 1.5 0 0 1-1.5 1.5h-13.5A1.5 1.5 0 0 1 5 22.5V6a1.5 1.5 0 0 1 1.5-1.5Z"
        style={{ fill: 'var(--at-icon-paper)', stroke: 'var(--at-icon-line)' }}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M17.2 4.5v4.3h4.3" style={{ fill: 'var(--at-icon-surface)', stroke: 'var(--at-icon-line)' }} strokeWidth="1.1" strokeLinejoin="round" />
      <rect x="8.2" y="10.2" width="8.5" height="2" rx="1" style={{ fill: 'var(--at-icon-cobalt)' }} />
      <rect x="8.2" y="14.2" width="10.2" height="1.6" rx="0.8" style={{ fill: 'var(--at-icon-line)' }} opacity="0.6" />
      <rect x="8.2" y="17.6" width="7.8" height="1.6" rx="0.8" style={{ fill: 'var(--at-icon-line)' }} opacity="0.45" />
    </svg>
  );
}

export function AtIconPen({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M6.2 22.4L8 16.1 18.8 5.3a2.1 2.1 0 0 1 3 0l.9.9a2.1 2.1 0 0 1 0 3L11.9 20l-5.7 2.4Z"
        style={{ fill: 'var(--at-icon-graphite)' }}
      />
      <path d="M16.9 7.2l3.9 3.9" style={{ stroke: 'var(--at-icon-paper)' }} strokeWidth="1.2" opacity="0.35" />
      <path d="M19.3 4.8l3.9 3.9-1.9 1.9-3.9-3.9 1.9-1.9Z" style={{ fill: 'var(--at-icon-rose)' }} opacity="0.85" />
      <path d="M8 16.1L11.9 20l-5.7 2.4L8 16.1Z" style={{ fill: 'var(--at-icon-surface)' }} />
      <path d="M6.9 19.7l1.4 1.4-2.1 1.3.7-2.7Z" style={{ fill: 'var(--at-icon-dark)' }} />
    </svg>
  );
}

export function AtIconHighlighter({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect x="4.5" y="19.5" width="19" height="3.2" rx="1.6" style={{ fill: 'var(--at-icon-amber)' }} opacity="0.65" />
      <path
        d="M10.2 16.4l8.4-10.2a1.9 1.9 0 0 1 2.7-.2l1.6 1.3a1.9 1.9 0 0 1 .2 2.7l-8.4 10.2-4.5-3.8Z"
        style={{ fill: 'var(--at-icon-sticky)' }}
      />
      <path
        d="M10.2 16.4l4.5 3.8-3.4 1.5-3.2-.8 2.1-4.5Z"
        style={{ fill: 'var(--at-icon-paper)', stroke: 'var(--at-icon-sticky-fold)' }}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AtIconShape({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect
        x="4.5"
        y="5.5"
        width="19"
        height="17"
        rx="4"
        style={{ fill: 'var(--at-icon-paper)', stroke: 'var(--at-icon-cobalt)' }}
        strokeWidth="1.6"
      />
      <rect x="7.5" y="8.5" width="13" height="2.4" rx="1.2" style={{ fill: 'var(--at-icon-cobalt)' }} opacity="0.16" />
    </svg>
  );
}

export function AtIconArrow({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M5.5 21.5h4.2c2.2 0 3.3-1.1 3.3-3.3v-8.4c0-2.2 1.1-3.3 3.3-3.3h5.2"
        style={{ stroke: 'var(--at-icon-slate)' }}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M18.6 3.7l3.6 2.8-3.6 2.8"
        style={{ stroke: 'var(--at-icon-slate)' }}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5.5" cy="21.5" r="2.2" style={{ fill: 'var(--at-icon-cobalt)' }} />
    </svg>
  );
}

export function AtIconSticky({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M5 5.8C5 4.8 5.8 4 6.8 4h14.4c1 0 1.8.8 1.8 1.8v11.7L16.5 24H6.8C5.8 24 5 23.2 5 22.2V5.8Z"
        style={{ fill: 'var(--at-icon-sticky)' }}
      />
      <path d="M16.5 24v-5.2c0-.7.6-1.3 1.3-1.3H23L16.5 24Z" style={{ fill: 'var(--at-icon-sticky-fold)' }} />
      <rect x="8.2" y="9" width="11" height="1.7" rx="0.85" style={{ fill: 'var(--at-pastel-butter-ink)' }} opacity="0.28" />
      <rect x="8.2" y="12.8" width="7.8" height="1.7" rx="0.85" style={{ fill: 'var(--at-pastel-butter-ink)' }} opacity="0.22" />
    </svg>
  );
}

export function AtIconText({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M6.8 8.8V6.2h14.4v2.6M14 6.2v15.6m-3 0h6"
        style={{ stroke: 'var(--at-icon-dark)' }}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AtIconFrame({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <path
        d="M5 10.2V6.8C5 5.8 5.8 5 6.8 5h3.4m7.6 0h3.4c1 0 1.8.8 1.8 1.8v3.4m0 7.6v3.4c0 1-.8 1.8-1.8 1.8h-3.4m-7.6 0H6.8c-1 0-1.8-.8-1.8-1.8v-3.4"
        style={{ stroke: 'var(--at-icon-slate)' }}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" style={{ fill: 'var(--at-icon-cobalt)' }} opacity="0.14" />
    </svg>
  );
}

export function AtIconInsert({ className }: AtelierToolIconProps) {
  return (
    <svg viewBox="0 0 28 28" className={cn('w-7 h-7', className)} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <rect
        x="4.5"
        y="4.5"
        width="19"
        height="19"
        rx="5"
        style={{ fill: 'var(--at-icon-surface)' }}
      />
      <path
        d="M14 9.5v9M9.5 14h9"
        style={{ stroke: 'var(--at-icon-dark)' }}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export interface AtelierDockIconSpec {
  id: string;
  label: string;
  shortcut?: string;
  renderIcon: (className?: string) => React.ReactNode;
}

export const ATELIER_TACTILE_DOCK_ITEMS: readonly AtelierDockIconSpec[] = [
  { id: 'select', label: 'Select', shortcut: 'V', renderIcon: (c) => <AtIconSelect className={c} /> },
  { id: 'hand', label: 'Hand pan', shortcut: 'H', renderIcon: (c) => <AtIconHand className={c} /> },
  { id: 'task', label: 'Task card', shortcut: 'K', renderIcon: (c) => <AtIconTaskCard className={c} /> },
  { id: 'doc', label: 'Doc card', renderIcon: (c) => <AtIconDocCard className={c} /> },
  { id: 'pen', label: 'Pen', shortcut: 'P', renderIcon: (c) => <AtIconPen className={c} /> },
  { id: 'highlighter', label: 'Highlighter', renderIcon: (c) => <AtIconHighlighter className={c} /> },
  { id: 'shape', label: 'Shape', shortcut: 'R', renderIcon: (c) => <AtIconShape className={c} /> },
  { id: 'arrow', label: 'Connector arrow', shortcut: 'A', renderIcon: (c) => <AtIconArrow className={c} /> },
  { id: 'sticky', label: 'Sticky note', shortcut: 'N', renderIcon: (c) => <AtIconSticky className={c} /> },
  { id: 'text', label: 'Text', shortcut: 'T', renderIcon: (c) => <AtIconText className={c} /> },
  { id: 'frame', label: 'Frame', shortcut: 'F', renderIcon: (c) => <AtIconFrame className={c} /> },
  { id: 'insert', label: 'Insert object', shortcut: '/', renderIcon: (c) => <AtIconInsert className={c} /> },
];
