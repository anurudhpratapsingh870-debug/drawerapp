/**
 * Wireframe-to-Tailwind React Compiler & CSP-Safe Preview Runner.
 * Translates canvas UI wireframes, navbars, modals, cards, phones, browsers,
 * buttons, inputs, checklists, avatars, and frames into responsive React JSX +
 * self-contained HTML preview documents (100% offline/CSP-safe, zero CDN deps).
 */

import { ExcalidrawElement } from '../types/excalidraw';

export type WireframePreviewWidthMode = 'mobile' | 'tablet' | 'desktop';

export interface CompiledReactComponent {
  componentName: string;
  code: string;
  elementCount: number;
  previewHtml?: string;
}

function sanitizeComponentName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return 'WireframeScreen';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function escapeJsxText(text: string): string {
  return text.replace(/[{}]/g, '');
}

function escapeHtmlAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isWireInputElement(el: ExcalidrawElement): boolean {
  if (el.shapeVariant === 'wire-input') return true;
  if (
    el.type === 'rectangle' &&
    !el.shapeVariant &&
    Math.abs(el.height) <= 46 &&
    (!el.backgroundColor || el.backgroundColor === 'transparent')
  ) {
    return true;
  }
  return false;
}

function isWireButtonElement(el: ExcalidrawElement): boolean {
  if (el.shapeVariant === 'wire-button') return true;
  const label = (el.text || '').trim();
  if (
    el.type === 'rectangle' &&
    !el.shapeVariant &&
    Math.abs(el.height) <= 44 &&
    Math.abs(el.width) <= 240 &&
    Boolean(label) &&
    el.backgroundColor !== 'transparent'
  ) {
    return true;
  }
  return false;
}

function renderSingleElementJsx(el: ExcalidrawElement, indent: string): string[] {
  const label = el.text ? escapeJsxText(el.text.trim()) : '';
  const variant = el.shapeVariant;
  const lines: string[] = [];

  if (variant === 'wire-navbar') {
    const parts = (label || 'Calque · Features · Pricing · Sign in')
      .replace(/[\[\]]/g, '')
      .split(/\s*[·|,]\s*|\s{2,}/)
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
  } else if (variant === 'wire-modal') {
    const modalLines = (label || 'Confirm Action\nReview details before continuing.').split('\n').filter(Boolean);
    const heading = modalLines[0] || 'Modal Dialog';
    const body = modalLines.slice(1).join(' ') || 'Review your updates before confirming.';
    lines.push(`${indent}<div role="dialog" className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg space-y-3 max-w-md">`);
    lines.push(`${indent}  <div className="flex items-center justify-between">`);
    lines.push(`${indent}    <h3 className="text-base font-bold text-slate-900 dark:text-white">${heading}</h3>`);
    lines.push(`${indent}    <button type="button" className="text-xs text-slate-400">✕</button>`);
    lines.push(`${indent}  </div>`);
    lines.push(`${indent}  <p className="text-xs text-slate-600 dark:text-slate-300">${body}</p>`);
    lines.push(`${indent}  <div className="flex justify-end gap-2 pt-1">`);
    lines.push(`${indent}    <button type="button" className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">Cancel</button>`);
    lines.push(`${indent}    <button type="button" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold">Confirm</button>`);
    lines.push(`${indent}  </div>`);
    lines.push(`${indent}</div>`);
  } else if (variant === 'wire-card') {
    const cardLines = (label || 'Feature Card\nShort editorial summary line').split('\n').filter(Boolean);
    const title = cardLines[0] || 'Feature Card';
    const subtitle = cardLines.slice(1).join(' ') || 'Card summary copy mapped from canvas.';
    lines.push(`${indent}<article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 overflow-hidden shadow-xs flex-1">`);
    lines.push(`${indent}  <div className="h-24 bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center text-xs text-slate-400">Media Slot</div>`);
    lines.push(`${indent}  <div className="p-4 space-y-1.5">`);
    lines.push(`${indent}    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">${title}</h3>`);
    lines.push(`${indent}    <p className="text-xs text-slate-600 dark:text-slate-400">${subtitle}</p>`);
    lines.push(`${indent}  </div>`);
    lines.push(`${indent}</article>`);
  } else if (variant === 'wire-image') {
    lines.push(`${indent}<div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/60 p-6 flex flex-col items-center justify-center text-center min-h-[120px] flex-1">`);
    lines.push(`${indent}  <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">${label || 'Media Frame'}</span>`);
    lines.push(`${indent}</div>`);
  } else if (variant === 'phone' || variant === 'browser') {
    const shellLines = (label || (variant === 'phone' ? 'Mobile Screen' : 'Browser Window')).split('\n').filter(Boolean);
    lines.push(`${indent}<section className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">`);
    lines.push(`${indent}  <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-xs font-mono text-slate-500">${shellLines[0]}</div>`);
    lines.push(`${indent}  <div className="p-5 space-y-2">`);
    lines.push(`${indent}    <p className="text-sm text-slate-700 dark:text-slate-200">${shellLines.slice(1).join(' ') || 'Viewport content section'}</p>`);
    lines.push(`${indent}  </div>`);
    lines.push(`${indent}</section>`);
  } else if (isWireButtonElement(el)) {
    lines.push(`${indent}<div>`);
    lines.push(`${indent}  <button`);
    lines.push(`${indent}    type="button"`);
    lines.push(`${indent}    className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"`);
    lines.push(`${indent}  >`);
    lines.push(`${indent}    ${label || 'Action Button'}`);
    lines.push(`${indent}  </button>`);
    lines.push(`${indent}</div>`);
  } else if (isWireInputElement(el)) {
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

function groupWireframeRows(contentItems: ExcalidrawElement[]): ExcalidrawElement[][] {
  const rows: ExcalidrawElement[][] = [];
  for (const el of contentItems) {
    const lastRow = rows[rows.length - 1];
    if (lastRow) {
      const anchor = lastRow[0];
      const yDiff = Math.abs(el.y - anchor.y);
      const isShell = (item: ExcalidrawElement) =>
        item.shapeVariant === 'browser' ||
        item.shapeVariant === 'phone' ||
        item.shapeVariant === 'wire-navbar' ||
        item.shapeVariant === 'wire-modal';
      if (yDiff <= 28 && !isShell(el) && !isShell(anchor)) {
        lastRow.push(el);
        lastRow.sort((a, b) => a.x - b.x);
        continue;
      }
    }
    rows.push([el]);
  }
  return rows;
}

function renderSingleElementPreviewHtml(el: ExcalidrawElement, idx: number): string {
  const rawLabel = (el.text || '').trim();
  const label = escapeHtmlAttr(rawLabel);
  const variant = el.shapeVariant;

  if (variant === 'wire-navbar') {
    const parts = (rawLabel || 'Brand · Product · Docs · Pricing · Sign In')
      .replace(/[\[\]]/g, '')
      .split(/\s*[·|,]\s*|\s{2,}/)
      .filter(Boolean);
    const brand = escapeHtmlAttr(parts[0] || 'Brand');
    const middleLinks = parts.slice(1, Math.max(1, parts.length - 1));
    const ctaText = escapeHtmlAttr(parts.length > 1 ? parts[parts.length - 1] : 'Sign In');
    const linksHtml = middleLinks
      .map((l) => `<a href="#preview" class="wf-nav-link" onclick="return false;">${escapeHtmlAttr(l)}</a>`)
      .join('');
    return `<nav class="wf-nav"><div class="wf-nav-brand"><span class="wf-brand-dot"></span><strong>${brand}</strong></div><div class="wf-nav-links">${linksHtml}<button type="button" class="wf-btn-sm" onclick="window.__wfStatus('Nav action: ${ctaText}')">${ctaText}</button></div></nav>`;
  }

  if (variant === 'wire-modal') {
    const lines = (rawLabel || 'Confirm Changes\nReview settings before publishing updates.').split('\n').filter(Boolean);
    const heading = escapeHtmlAttr(lines[0] || 'Confirm Action');
    const body = escapeHtmlAttr(lines.slice(1).join(' ') || 'Review details before continuing.');
    return `<div role="dialog" class="wf-modal"><div class="wf-modal-head"><h3>${heading}</h3><span class="wf-modal-x">✕</span></div><p class="wf-muted">${body}</p><div class="wf-modal-actions"><button type="button" class="wf-btn-ghost" onclick="window.__wfStatus('Dismissed modal')">Cancel</button><button type="button" class="wf-btn-primary" onclick="window.__wfStatus('Confirmed modal: ${heading}')">Confirm</button></div></div>`;
  }

  if (variant === 'wire-card') {
    const lines = (rawLabel || 'Feature Card\nShort editorial summary line').split('\n').filter(Boolean);
    const title = escapeHtmlAttr(lines[0] || 'Feature Card');
    const body = escapeHtmlAttr(lines.slice(1).join(' ') || 'Interactive wireframe card container.');
    return `<article class="wf-card wf-card-media"><div class="wf-media-banner">Media Preview</div><div class="wf-card-body"><div class="wf-card-kicker">CARD</div><h3>${title}</h3><p>${body}</p></div></article>`;
  }

  if (variant === 'wire-image') {
    return `<div class="wf-media-box"><span>${label || 'Visual Frame 16:9'}</span></div>`;
  }

  if (variant === 'phone' || variant === 'browser') {
    const lines = (rawLabel || (variant === 'phone' ? 'Mobile Screen\nScreen content area' : 'https://app.example.com\nHero headline & section')).split('\n').filter(Boolean);
    const title = escapeHtmlAttr(lines[0] || 'Screen');
    const body = escapeHtmlAttr(lines.slice(1).join(' ') || 'Responsive wireframe container.');
    return `<section class="wf-device wf-device-${variant}"><div class="wf-device-bar">${variant === 'browser' ? '<span class="wf-dots"><i></i><i></i><i></i></span>' : '<span class="wf-notch"></span>'}<span>${title}</span></div><div class="wf-device-body"><p>${body}</p></div></section>`;
  }

  if (isWireButtonElement(el)) {
    const btnText = label || 'Continue';
    return `<div class="wf-inline-item"><button type="button" class="wf-btn-primary" onclick="window.__wfStatus('Clicked: ${btnText}')">${btnText}</button></div>`;
  }

  if (isWireInputElement(el)) {
    const ph = label || 'Email or idea...';
    return `<label class="wf-field"><span>${ph}</span><input type="text" placeholder="${ph}" oninput="window.__wfStatus('Input: ' + this.value)" /></label>`;
  }

  if (variant === 'checklist-card' || variant === 'action-card') {
    const title = label || 'Checklist';
    const items = el.checklistItems && el.checklistItems.length > 0
      ? el.checklistItems
      : [
          { id: '1', text: 'Confirm scope & owner', checked: true },
          { id: '2', text: 'Publish interactive wireframe', checked: false },
        ];
    const itemsHtml = items
      .map(
        (it) =>
          `<label class="wf-check"><input type="checkbox" ${it.checked ? 'checked' : ''} onchange="window.__wfStatus('Toggled task')" /><span>${escapeHtmlAttr(it.text)}</span></label>`
      )
      .join('');
    return `<div class="wf-card"><div class="wf-card-kicker">CHECKLIST</div><h3>${title}</h3><div class="wf-check-list">${itemsHtml}</div></div>`;
  }

  if (variant === 'wire-avatar') {
    const initials = escapeHtmlAttr((rawLabel || 'AK').slice(0, 2).toUpperCase());
    return `<div class="wf-avatar-wrap"><span class="wf-avatar">${initials}</span>${label ? `<span class="wf-avatar-label">${label}</span>` : ''}</div>`;
  }

  if (variant === 'status-badge' || variant === 'sla-pill') {
    return `<span class="wf-badge">${label || 'Active'}</span>`;
  }

  if (el.type === 'text') {
    const isHeader = (el.fontSize || 20) >= 24;
    return isHeader
      ? `<h2 class="wf-heading">${label || 'Section Heading'}</h2>`
      : `<p class="wf-copy">${label || 'Body description copy.'}</p>`;
  }

  if (el.type === 'sticky') {
    return `<div class="wf-sticky"><p>${label || 'Sticky note'}</p></div>`;
  }

  return `<div class="wf-card"><div class="wf-card-kicker">COMPONENT ${String(idx + 1).padStart(2, '0')}</div><h3>${label || `Block ${idx + 1}`}</h3><p>${Math.round(Math.abs(el.width) || 160)}×${Math.round(Math.abs(el.height) || 84)}px container</p></div>`;
}

/**
 * Deterministic, CSP-safe standalone HTML live preview runner for Wireframe-to-Code.
 * Renders 100% of generated UI elements with zero external script/CDN dependencies.
 */
export function buildWireframePreviewSrcDoc(
  elements: ExcalidrawElement[],
  options?: {
    theme?: 'light' | 'dark';
    widthMode?: WireframePreviewWidthMode;
    title?: string;
  }
): string {
  const theme = options?.theme || 'light';
  const isDark = theme === 'dark';
  const widthMode = options?.widthMode || 'desktop';
  const maxContainerPx = widthMode === 'mobile' ? 390 : widthMode === 'tablet' ? 768 : 1120;

  const validElements = elements
    .filter((el) => !el.isDeleted && el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw')
    .sort((a, b) => (Math.abs(a.y - b.y) > 22 ? a.y - b.y : a.x - b.x));

  const frame = validElements.find((el) => el.type === 'frame');
  const title = escapeHtmlAttr(frame?.frameName || options?.title || 'Wireframe Preview');
  const contentItems = validElements.filter((el) => el.type !== 'frame');
  const rows = groupWireframeRows(contentItems);

  let idx = 0;
  const rowsHtml =
    rows.length > 0
      ? rows
          .map((row) => {
            if (row.length === 1) {
              return `<div class="wf-row wf-row-single">${renderSingleElementPreviewHtml(row[0], idx++)}</div>`;
            }
            const inner = row.map((item) => renderSingleElementPreviewHtml(item, idx++)).join('');
            return `<div class="wf-row wf-row-flex">${inner}</div>`;
          })
          .join('\n')
      : `<div class="wf-empty"><p>Select wireframe shapes, cards, inputs, or buttons on the canvas to preview live rendered components.</p></div>`;

  return `<!DOCTYPE html>
<html lang="en" data-theme="${theme}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; }
    html, body { min-height: 100%; margin: 0; padding: 0; }
    body {
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Plus Jakarta Sans", sans-serif;
      background: ${isDark ? '#0B0F17' : '#F8FAFC'};
      color: ${isDark ? '#F1F5F9' : '#0F172A'};
      -webkit-font-smoothing: antialiased;
    }
    .wf-viewport {
      width: 100%;
      max-width: ${maxContainerPx}px;
      margin: 0 auto;
      padding: 18px;
      border-radius: 16px;
      border: 1px solid ${isDark ? '#1E293B' : '#E2E8F0'};
      background: ${isDark ? '#111827' : '#FFFFFF'};
      box-shadow: 0 8px 24px rgba(15, 23, 42, ${isDark ? '0.45' : '0.07'});
    }
    .wf-meta-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 10px;
      margin-bottom: 12px;
      border-bottom: 1px solid ${isDark ? '#1E293B' : '#E2E8F0'};
    }
    .wf-kicker { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: ${isDark ? '#818CF8' : '#4F46E5'}; font-family: ui-monospace, monospace; }
    .wf-meta-title { margin: 2px 0 0; font-size: 15px; font-weight: 700; }
    .wf-status { font-size: 11px; font-family: ui-monospace, monospace; color: ${isDark ? '#34D399' : '#059669'}; min-height: 15px; margin-bottom: 10px; }
    .wf-stack { display: flex; flex-direction: column; gap: 14px; }
    .wf-row-single { width: 100%; }
    .wf-row-flex { display: flex; flex-wrap: wrap; align-items: stretch; gap: 12px; }
    .wf-row-flex > * { flex: 1 1 160px; }
    .wf-row-flex > .wf-inline-item, .wf-row-flex > .wf-avatar-wrap, .wf-row-flex > .wf-badge { flex: 0 0 auto; align-self: center; }
    .wf-nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; border-radius: 12px; border: 1px solid ${isDark ? '#273043' : '#CBD5E1'}; background: ${isDark ? '#161E2E' : '#F8FAFC'}; }
    .wf-nav-brand { display: flex; align-items: center; gap: 8px; font-size: 13px; }
    .wf-brand-dot { width: 12px; height: 12px; border-radius: 3px; background: #4F46E5; display: inline-block; }
    .wf-nav-links { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; font-size: 12px; }
    .wf-nav-link { color: ${isDark ? '#CBD5E1' : '#475569'}; text-decoration: none; font-weight: 500; }
    .wf-nav-link:hover { color: #4F46E5; }
    .wf-btn-sm, .wf-btn-primary {
      border: 0; border-radius: 8px; background: #4F46E5; color: #FFFFFF; font-weight: 600; cursor: pointer;
      transition: background 120ms ease;
    }
    .wf-btn-sm { padding: 5px 10px; font-size: 11px; }
    .wf-btn-primary { padding: 9px 16px; font-size: 13px; }
    .wf-btn-primary:hover, .wf-btn-sm:hover { background: #4338CA; }
    .wf-btn-ghost { padding: 8px 12px; font-size: 12px; border-radius: 8px; border: 1px solid ${isDark ? '#334155' : '#CBD5E1'}; background: transparent; color: inherit; cursor: pointer; }
    .wf-field { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: ${isDark ? '#CBD5E1' : '#334155'}; }
    .wf-field input {
      width: 100%; height: 38px; padding: 0 12px; border-radius: 8px;
      border: 1px solid ${isDark ? '#334155' : '#CBD5E1'};
      background: ${isDark ? '#0F172A' : '#FFFFFF'};
      color: ${isDark ? '#F8FAFC' : '#0F172A'};
      font-size: 13px;
    }
    .wf-field input:focus { outline: 2px solid #6366F1; border-color: #6366F1; }
    .wf-card { border-radius: 12px; border: 1px solid ${isDark ? '#273043' : '#E2E8F0'}; background: ${isDark ? '#161E2E' : '#FFFFFF'}; padding: 14px; }
    .wf-card-media { padding: 0; overflow: hidden; }
    .wf-media-banner { height: 78px; background: ${isDark ? '#1E293B' : '#F1F5F9'}; color: ${isDark ? '#94A3B8' : '#64748B'}; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 600; border-bottom: 1px solid ${isDark ? '#273043' : '#E2E8F0'}; }
    .wf-card-body { padding: 12px 14px; }
    .wf-card-kicker { font-size: 10px; font-family: ui-monospace, monospace; font-weight: 700; color: ${isDark ? '#818CF8' : '#4F46E5'}; margin-bottom: 4px; }
    .wf-card h3 { margin: 0 0 4px; font-size: 14px; }
    .wf-card p { margin: 0; font-size: 12px; color: ${isDark ? '#94A3B8' : '#475569'}; line-height: 1.45; }
    .wf-media-box { min-height: 108px; border-radius: 12px; border: 1px dashed ${isDark ? '#475569' : '#94A3B8'}; background: ${isDark ? '#161E2E' : '#F1F5F9'}; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: ${isDark ? '#94A3B8' : '#475569'}; padding: 16px; }
    .wf-modal { border-radius: 14px; border: 1px solid ${isDark ? '#334155' : '#CBD5E1'}; background: ${isDark ? '#161E2E' : '#FFFFFF'}; padding: 16px; box-shadow: 0 12px 28px rgba(0,0,0,0.18); }
    .wf-modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .wf-modal-head h3 { margin: 0; font-size: 15px; }
    .wf-modal-x { font-size: 12px; opacity: 0.6; }
    .wf-muted { margin: 0 0 12px; font-size: 12px; color: ${isDark ? '#94A3B8' : '#475569'}; }
    .wf-modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
    .wf-device { border-radius: 14px; border: 1px solid ${isDark ? '#334155' : '#CBD5E1'}; overflow: hidden; background: ${isDark ? '#0F172A' : '#FFFFFF'}; }
    .wf-device-bar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; font-size: 11px; font-family: ui-monospace, monospace; background: ${isDark ? '#1E293B' : '#F1F5F9'}; border-bottom: 1px solid ${isDark ? '#334155' : '#E2E8F0'}; color: ${isDark ? '#CBD5E1' : '#475569'}; }
    .wf-dots { display: inline-flex; gap: 4px; }
    .wf-dots i { width: 7px; height: 7px; border-radius: 999px; background: ${isDark ? '#64748B' : '#94A3B8'}; display: inline-block; }
    .wf-notch { width: 32px; height: 6px; border-radius: 999px; background: ${isDark ? '#475569' : '#94A3B8'}; display: inline-block; }
    .wf-device-body { padding: 14px; font-size: 13px; }
    .wf-device-body p { margin: 0; }
    .wf-check-list { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    .wf-check { display: flex; align-items: center; gap: 8px; font-size: 12px; cursor: pointer; }
    .wf-avatar-wrap { display: inline-flex; align-items: center; gap: 8px; }
    .wf-avatar { width: 36px; height: 36px; border-radius: 999px; background: ${isDark ? '#1E293B' : '#E0E7FF'}; color: ${isDark ? '#A5B4FC' : '#3730A3'}; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; }
    .wf-avatar-label { font-size: 12.5px; font-weight: 600; }
    .wf-badge { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 6px; background: ${isDark ? '#064E3B' : '#ECFDF5'}; color: ${isDark ? '#6EE7B7' : '#047857'}; border: 1px solid ${isDark ? '#10B981' : '#A7F3D0'}; font-size: 11px; font-weight: 600; }
    .wf-heading { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
    .wf-copy { margin: 0; font-size: 13px; color: ${isDark ? '#CBD5E1' : '#475569'}; line-height: 1.5; }
    .wf-sticky { padding: 12px 14px; border-radius: 10px; background: ${isDark ? '#3B3318' : '#FEF3C7'}; border: 1px solid ${isDark ? '#CA8A04' : '#FDE68A'}; color: ${isDark ? '#FEF3C7' : '#78350F'}; font-size: 12.5px; }
    .wf-empty { padding: 28px 16px; text-align: center; border-radius: 12px; border: 1px dashed ${isDark ? '#334155' : '#CBD5E1'}; color: ${isDark ? '#94A3B8' : '#64748B'}; font-size: 12.5px; }
  </style>
  <script>
    window.__wfStatus = function(msg) {
      var el = document.getElementById('wf-status');
      if (el) el.textContent = msg;
    };
  </script>
</head>
<body>
  <main class="wf-viewport">
    <div class="wf-meta-bar">
      <div>
        <div class="wf-kicker">LIVE PREVIEW · ${widthMode.toUpperCase()} (${maxContainerPx}PX)</div>
        <div class="wf-meta-title">${title}</div>
      </div>
      <span class="wf-badge">${contentItems.length} ${contentItems.length === 1 ? 'component' : 'components'}</span>
    </div>
    <div id="wf-status" class="wf-status">Ready</div>
    <div class="wf-stack">
      ${rowsHtml}
    </div>
  </main>
</body>
</html>`;
}

/**
 * Ensures preview HTML is self-contained and never depends on external Tailwind CDN or empty script-mounted React roots.
 */
export function sanitizeOrFallbackWireframeHtmlPreview(
  candidateHtml: string | undefined | null,
  elements: ExcalidrawElement[],
  options?: { theme?: 'light' | 'dark'; widthMode?: WireframePreviewWidthMode; title?: string }
): string {
  const trimmed = (candidateHtml || '').trim();
  const usesExternalCdn = /cdn\.tailwindcss\.com|unpkg\.com|jsdelivr\.net|react\.production/i.test(trimmed);
  const hasEmptyRoot = /<div\s+id=["']root["']\s*>\s*<\/div>/i.test(trimmed) && !/<style[\s>]/i.test(trimmed);
  if (!trimmed || usesExternalCdn || hasEmptyRoot || !/<body[\s>]/i.test(trimmed)) {
    return buildWireframePreviewSrcDoc(elements, options);
  }
  return trimmed;
}

/**
 * Compiles whiteboard wireframe shapes into spatially grouped React + Tailwind CSS JSX,
 * bundled with a deterministic CSP-safe HTML live preview.
 */
export function compileWireframeElementsToReactTailwind(
  elements: ExcalidrawElement[],
  defaultTitle = 'WireframeView',
  options?: { theme?: 'light' | 'dark'; widthMode?: WireframePreviewWidthMode }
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
      previewHtml: buildWireframePreviewSrcDoc([], options),
    };
  }

  const frame = validElements.find((el) => el.type === 'frame');
  const componentName = sanitizeComponentName(frame?.frameName || defaultTitle);
  const contentItems = validElements.filter((el) => el.type !== 'frame');
  const rows = groupWireframeRows(contentItems);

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
    previewHtml: buildWireframePreviewSrcDoc(elements, {
      ...options,
      title: frame?.frameName || defaultTitle,
    }),
  };
}

