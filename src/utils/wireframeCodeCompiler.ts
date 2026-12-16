/**
 * Wireframe-to-Tailwind React Compiler.
 * Translates canvas UI wireframes, navbars, hero cards, buttons, inputs,
 * checklists, avatars, and frames into responsive React JSX styled with Tailwind CSS.
 */

import { ExcalidrawElement } from '../types/excalidraw';

export interface CompiledReactComponent {
  componentName: string;
  code: string;
  elementCount: number;
}

function sanitizeComponentName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return 'WireframeScreen';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function escapeJsxText(text: string): string {
  return text.replace(/[{}]/g, '');
}

function renderSingleElementJsx(el: ExcalidrawElement, indent: string): string[] {
  const label = el.text ? escapeJsxText(el.text.trim()) : '';
  const variant = el.shapeVariant;
  const lines: string[] = [];

  if (variant === 'wire-navbar') {
    const parts = (label || 'Calque · Features · Pricing · Sign in')
      .split(/\s*[·|,]\s*/)
      .filter(Boolean);
    const brand = parts[0] || 'Brand';
    const links = parts.slice(1);
    lines.push(`${indent}<nav className="flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60">`);
    lines.push(`${indent}  <span className="text-sm font-bold text-slate-900 dark:text-white">${brand}</span>`);
    if (links.length > 0) {
      lines.push(`${indent}  <div className="flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">`);
      for (const link of links) {
        lines.push(`${indent}    <a href="#" className="hover:text-indigo-600">${link}</a>`);
      }
      lines.push(`${indent}  </div>`);
    }
    lines.push(`${indent}</nav>`);
  } else if (variant === 'wire-button' || (el.type === 'rectangle' && el.height <= 44 && el.width <= 240 && label)) {
    lines.push(`${indent}<div>`);
    lines.push(`${indent}  <button`);
    lines.push(`${indent}    type="button"`);
    lines.push(`${indent}    className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"`);
    lines.push(`${indent}  >`);
    lines.push(`${indent}    ${label || 'Action Button'}`);
    lines.push(`${indent}  </button>`);
    lines.push(`${indent}</div>`);
  } else if (variant === 'wire-input' || (el.type === 'rectangle' && el.height <= 46 && (!el.backgroundColor || el.backgroundColor === 'transparent'))) {
    lines.push(`${indent}<div className="space-y-1.5 flex-1">`);
    if (label) {
      lines.push(`${indent}  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">`);
      lines.push(`${indent}    ${label}`);
      lines.push(`${indent}  </label>`);
    }
    lines.push(`${indent}  <input`);
    lines.push(`${indent}    type="text"`);
    lines.push(`${indent}    placeholder="${label || 'Enter input value...'}"`);
    lines.push(`${indent}    className="w-full h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"`);
    lines.push(`${indent}  />`);
    lines.push(`${indent}</div>`);
  } else if (variant === 'checklist-card') {
    lines.push(`${indent}<div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 flex-1">`);
    if (label) {
      lines.push(`${indent}  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">${label}</h3>`);
    }
    lines.push(`${indent}  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">`);
    lines.push(`${indent}    <label className="flex items-center gap-2 cursor-pointer">`);
    lines.push(`${indent}      <input type="checkbox" defaultChecked className="rounded text-indigo-600" />`);
    lines.push(`${indent}      <span>Item complete</span>`);
    lines.push(`${indent}    </label>`);
    lines.push(`${indent}  </div>`);
    lines.push(`${indent}</div>`);
  } else if (variant === 'wire-avatar') {
    lines.push(`${indent}<div className="flex items-center gap-2.5">`);
    lines.push(`${indent}  <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">`);
    lines.push(`${indent}    ${(label || 'UI').slice(0, 2).toUpperCase()}`);
    lines.push(`${indent}  </div>`);
    if (label) {
      lines.push(`${indent}  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">${label}</span>`);
    }
    lines.push(`${indent}</div>`);
  } else if (variant === 'status-badge' || variant === 'sla-pill') {
    lines.push(`${indent}<span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">`);
    lines.push(`${indent}  ${label || 'Active'}`);
    lines.push(`${indent}</span>`);
  } else if (el.type === 'text') {
    const isHeader = (el.fontSize || 20) >= 24;
    if (isHeader) {
      lines.push(`${indent}<h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">`);
      lines.push(`${indent}  ${label || 'Header Title'}`);
      lines.push(`${indent}</h2>`);
    } else {
      lines.push(`${indent}<p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">`);
      lines.push(`${indent}  ${label || 'Body description copy.'}`);
      lines.push(`${indent}</p>`);
    }
  } else if (el.type === 'sticky') {
    lines.push(`${indent}<div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 shadow-xs flex-1">`);
    lines.push(`${indent}  <p className="text-xs font-medium text-amber-900 dark:text-amber-200">`);
    lines.push(`${indent}    ${label || 'Sticky note reminder'}`);
    lines.push(`${indent}  </p>`);
    lines.push(`${indent}</div>`);
  } else if (el.type !== 'freedraw' && el.type !== 'arrow' && el.type !== 'line') {
    lines.push(`${indent}<div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 space-y-2 flex-1">`);
    if (label) {
      lines.push(`${indent}  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">${label}</h4>`);
    }
    lines.push(`${indent}</div>`);
  }

  return lines;
}

/**
 * Compiles whiteboard wireframe shapes into spatially grouped React + Tailwind CSS JSX.
 */
export function compileWireframeElementsToReactTailwind(
  elements: ExcalidrawElement[],
  defaultTitle = 'WireframeView'
): CompiledReactComponent {
  const validElements = elements
    .filter((el) => !el.isDeleted && el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw')
    .sort((a, b) => {
      if (Math.abs(a.y - b.y) > 22) return a.y - b.y;
      return a.x - b.x;
    });

  if (validElements.length === 0) {
    return {
      componentName: 'EmptyWireframe',
      code: `export default function EmptyWireframe() {\n  return (\n    <div className="p-8 text-center text-slate-500">\n      <p>No elements to render.</p>\n    </div>\n  );\n}\n`,
      elementCount: 0,
    };
  }

  const frame = validElements.find((el) => el.type === 'frame');
  const componentName = sanitizeComponentName(frame?.frameName || defaultTitle);
  const contentItems = validElements.filter((el) => el.type !== 'frame');

  // Group into horizontal layout rows when items share overlapping Y bands (excluding full containers)
  const rows: ExcalidrawElement[][] = [];
  for (const el of contentItems) {
    const lastRow = rows[rows.length - 1];
    if (lastRow) {
      const anchor = lastRow[0];
      const yDiff = Math.abs(el.y - anchor.y);
      const neitherIsShell =
        el.shapeVariant !== 'browser' &&
        el.shapeVariant !== 'phone' &&
        el.shapeVariant !== 'wire-navbar' &&
        anchor.shapeVariant !== 'browser' &&
        anchor.shapeVariant !== 'phone' &&
        anchor.shapeVariant !== 'wire-navbar';
      if (yDiff <= 28 && neitherIsShell) {
        lastRow.push(el);
        lastRow.sort((a, b) => a.x - b.x);
        continue;
      }
    }
    rows.push([el]);
  }

  const lines: string[] = [];
  lines.push(`import React from 'react';`);
  lines.push(``);
  lines.push(`export default function ${componentName}() {`);
  lines.push(`  return (`);
  lines.push(`    <div className="w-full max-w-4xl mx-auto p-6 space-y-5 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">`);

  for (const row of rows) {
    if (row.length === 1) {
      lines.push(...renderSingleElementJsx(row[0], '      '));
    } else {
      lines.push(`      <div className="flex flex-wrap items-center gap-4">`);
      for (const item of row) {
        lines.push(...renderSingleElementJsx(item, '        '));
      }
      lines.push(`      </div>`);
    }
  }

  lines.push(`    </div>`);
  lines.push(`  );`);
  lines.push(`}`);
  lines.push(``);

  return {
    componentName,
    code: lines.join('\n'),
    elementCount: validElements.length,
  };
}
