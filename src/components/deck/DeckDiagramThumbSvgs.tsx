import React from 'react';
import type { DeckDiagramId } from '../../utils/deckDiagrams';

/**
 * Crisp color-coded miniature SVG schematics for all 14 editable smart diagrams.
 * Replaces washed-out grey wireframe placeholders in DeckAssetsDrawer.
 */
export function DeckDiagramThumbSvg({ id }: { id: DeckDiagramId }) {
  const box = 'w-full h-[54px] rounded-[7px] bg-[var(--velum-surface-muted)]/60 p-1.5 overflow-hidden';

  switch (id) {
    case 'swot':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="4" y="3" width="42" height="19" rx="3" fill="#dcfce7" stroke="#22c55e" strokeWidth="1" />
          <rect x="50" y="3" width="42" height="19" rx="3" fill="#fee2e2" stroke="#ef4444" strokeWidth="1" />
          <rect x="4" y="26" width="42" height="19" rx="3" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1" />
          <rect x="50" y="26" width="42" height="19" rx="3" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1" />
          <rect x="9" y="8" width="18" height="2.6" rx="1.3" fill="#15803d" />
          <rect x="55" y="8" width="18" height="2.6" rx="1.3" fill="#b91c1c" />
          <rect x="9" y="31" width="22" height="2.6" rx="1.3" fill="#4338ca" />
          <rect x="55" y="31" width="16" height="2.6" rx="1.3" fill="#b45309" />
        </svg>
      );
    case 'bmc':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="2" y="3" width="17" height="28" rx="2" fill="#e2e8f0" />
          <rect x="21" y="3" width="17" height="13" rx="2" fill="#e0e7ff" />
          <rect x="21" y="18" width="17" height="13" rx="2" fill="#c7d2fe" />
          <rect x="40" y="3" width="16" height="28" rx="2" fill="#fef3c7" stroke="#f59e0b" strokeWidth="0.9" />
          <rect x="58" y="3" width="17" height="13" rx="2" fill="#dcfce7" />
          <rect x="58" y="18" width="17" height="13" rx="2" fill="#bbf7d0" />
          <rect x="77" y="3" width="17" height="28" rx="2" fill="#f3e8ff" />
          <rect x="2" y="33" width="45" height="12" rx="2" fill="#fee2e2" />
          <rect x="49" y="33" width="45" height="12" rx="2" fill="#dcfce7" />
        </svg>
      );
    case 'org-chart':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <path d="M48 16v9M18 25h60M18 25v6M48 25v6M78 25v6" stroke="#94a3b8" strokeWidth="1.5" fill="none" />
          <rect x="33" y="4" width="30" height="12" rx="3" fill="#181a1f" />
          <rect x="6" y="31" width="24" height="12" rx="3" fill="#e0e7ff" stroke="#3b4be0" strokeWidth="1" />
          <rect x="36" y="31" width="24" height="12" rx="3" fill="#dcfce7" stroke="#15803d" strokeWidth="1" />
          <rect x="66" y="31" width="24" height="12" rx="3" fill="#ffedd5" stroke="#c2410c" strokeWidth="1" />
        </svg>
      );
    case 'venn':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <circle cx="38" cy="20" r="14" fill="#6366f1" fillOpacity="0.45" />
          <circle cx="58" cy="20" r="14" fill="#10b981" fillOpacity="0.45" />
          <circle cx="48" cy="31" r="14" fill="#f59e0b" fillOpacity="0.45" />
        </svg>
      );
    case 'pyramid':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="37" y="4" width="22" height="8" rx="2" fill="#3b4be0" />
          <rect x="28" y="14" width="40" height="8" rx="2" fill="#4f46e5" />
          <rect x="19" y="24" width="58" height="8" rx="2" fill="#a5b4fc" />
          <rect x="10" y="34" width="76" height="9" rx="2" fill="#dbeafe" />
        </svg>
      );
    case 'roadmap':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="4" y="23" width="88" height="2.6" rx="1.3" fill="#334155" />
          <rect x="6" y="6" width="20" height="12" rx="2.5" fill="#e0e7ff" stroke="#3b4be0" strokeWidth="0.9" />
          <rect x="28" y="30" width="20" height="12" rx="2.5" fill="#dcfce7" stroke="#15803d" strokeWidth="0.9" />
          <rect x="50" y="6" width="20" height="12" rx="2.5" fill="#fef3c7" stroke="#b45309" strokeWidth="0.9" />
          <rect x="71" y="30" width="20" height="12" rx="2.5" fill="#ffe4e6" stroke="#be123c" strokeWidth="0.9" />
          <circle cx="16" cy="24.3" r="3.8" fill="#3b4be0" />
          <circle cx="38" cy="24.3" r="3.8" fill="#15803d" />
          <circle cx="60" cy="24.3" r="3.8" fill="#b45309" />
          <circle cx="81" cy="24.3" r="3.8" fill="#be123c" />
        </svg>
      );
    case 'process':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="3" y="13" width="18" height="22" rx="3" fill="#e0e7ff" stroke="#3b4be0" strokeWidth="1" />
          <rect x="27" y="13" width="18" height="22" rx="3" fill="#dcfce7" stroke="#15803d" strokeWidth="1" />
          <rect x="51" y="13" width="18" height="22" rx="3" fill="#fef3c7" stroke="#b45309" strokeWidth="1" />
          <rect x="75" y="13" width="18" height="22" rx="3" fill="#fce7f3" stroke="#be185d" strokeWidth="1" />
          <path d="M22 24h4M46 24h4M70 24h4" stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'pricing-matrix':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="5" y="7" width="25" height="34" rx="3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="35.5" y="4" width="25" height="40" rx="3" fill="#eef2ff" stroke="#3b4be0" strokeWidth="1.3" />
          <rect x="66" y="7" width="25" height="34" rx="3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="41" y="10" width="14" height="3" rx="1.5" fill="#3b4be0" />
        </svg>
      );
    case 'decision-tree':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <polygon points="48,3 63,11 48,19 33,11" fill="#e0e7ff" stroke="#3b4be0" strokeWidth="1" />
          <path d="M33 11H20v12M63 11h13v12" stroke="#64748b" strokeWidth="1.2" fill="none" />
          <rect x="6" y="23" width="28" height="12" rx="2.5" fill="#dcfce7" stroke="#15803d" strokeWidth="1" />
          <rect x="62" y="23" width="28" height="12" rx="2.5" fill="#fee2e2" stroke="#b91c1c" strokeWidth="1" />
          <rect x="6" y="38" width="28" height="7" rx="2" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.9" />
        </svg>
      );
    case 'gantt':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <line x1="24" y1="6" x2="24" y2="44" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="48" y1="6" x2="48" y2="44" stroke="#cbd5e1" strokeWidth="0.8" />
          <line x1="72" y1="6" x2="72" y2="44" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="4" y="8" width="15" height="4" rx="1" fill="#94a3b8" />
          <rect x="26" y="7" width="24" height="6" rx="2.5" fill="#3b4be0" />
          <rect x="4" y="18" width="17" height="4" rx="1" fill="#94a3b8" />
          <rect x="34" y="17" width="28" height="6" rx="2.5" fill="#0369a1" />
          <rect x="4" y="28" width="14" height="4" rx="1" fill="#94a3b8" />
          <rect x="42" y="27" width="36" height="6" rx="2.5" fill="#15803d" />
          <rect x="4" y="38" width="16" height="4" rx="1" fill="#94a3b8" />
          <rect x="68" y="37" width="23" height="6" rx="2.5" fill="#be123c" />
        </svg>
      );
    case 'flywheel':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <circle cx="48" cy="24" r="9.5" fill="#181a1f" />
          <rect x="6" y="4" width="28" height="15" rx="3" fill="#e0e7ff" stroke="#3b4be0" strokeWidth="1" />
          <rect x="62" y="4" width="28" height="15" rx="3" fill="#dcfce7" stroke="#15803d" strokeWidth="1" />
          <rect x="62" y="29" width="28" height="15" rx="3" fill="#fef3c7" stroke="#b45309" strokeWidth="1" />
          <rect x="6" y="29" width="28" height="15" rx="3" fill="#fce7f3" stroke="#be185d" strokeWidth="1" />
        </svg>
      );
    case 'matrix-2x2':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="12" y="4" width="36" height="18" rx="3" fill="#dcfce7" stroke="#22c55e" strokeWidth="0.9" />
          <rect x="52" y="4" width="36" height="18" rx="3" fill="#e0e7ff" stroke="#6366f1" strokeWidth="0.9" />
          <rect x="12" y="25" width="36" height="18" rx="3" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.9" />
          <rect x="52" y="25" width="36" height="18" rx="3" fill="#fee2e2" stroke="#f87171" strokeWidth="0.9" />
          <line x1="8" y1="45" x2="8" y2="3" stroke="#64748b" strokeWidth="1.2" />
          <line x1="8" y1="45" x2="90" y2="45" stroke="#64748b" strokeWidth="1.2" />
        </svg>
      );
    case 'pestle':
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="4" y="4" width="27" height="18" rx="3" fill="#e0e7ff" />
          <rect x="34.5" y="4" width="27" height="18" rx="3" fill="#dcfce7" />
          <rect x="65" y="4" width="27" height="18" rx="3" fill="#fef3c7" />
          <rect x="4" y="26" width="27" height="18" rx="3" fill="#e0f2fe" />
          <rect x="34.5" y="26" width="27" height="18" rx="3" fill="#fce7f3" />
          <rect x="65" y="26" width="27" height="18" rx="3" fill="#f0fdf4" />
        </svg>
      );
    case 'kpi-row':
    default:
      return (
        <svg viewBox="0 0 96 48" className={box} aria-hidden="true">
          <rect x="3" y="10" width="20" height="28" rx="3" fill="#e0e7ff" stroke="#3b4be0" strokeWidth="0.8" />
          <rect x="26" y="10" width="20" height="28" rx="3" fill="#dcfce7" stroke="#15803d" strokeWidth="0.8" />
          <rect x="49" y="10" width="20" height="28" rx="3" fill="#fef3c7" stroke="#b45309" strokeWidth="0.8" />
          <rect x="72" y="10" width="20" height="28" rx="3" fill="#ffe4e6" stroke="#be123c" strokeWidth="0.8" />
          <rect x="7" y="21" width="12" height="5" rx="1.5" fill="#181a1f" />
          <rect x="30" y="21" width="12" height="5" rx="1.5" fill="#181a1f" />
          <rect x="53" y="21" width="12" height="5" rx="1.5" fill="#181a1f" />
          <rect x="76" y="21" width="12" height="5" rx="1.5" fill="#181a1f" />
        </svg>
      );
  }
}
