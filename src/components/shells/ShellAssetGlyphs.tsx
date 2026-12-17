import React from 'react';
import { getServiceIconAccent } from '../../utils/architectureCardCanvas';

export function SketchAssetGlyph({ id, calloutNum }: { id: string; calloutNum?: number }) {
  return (
    <svg
      className="w-7 h-7 shrink-0"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'process-box' && <rect x="4.5" y="8" width="23" height="16" rx="3" />}
      {id === 'rounded-pill' && <rect x="4" y="9" width="24" height="14" rx="7" />}
      {id === 'decision-diamond' && <polygon points="16,4 28,16 16,28 4,16" />}
      {id === 'ellipse-circle' && <ellipse cx="16" cy="16" rx="11" ry="8.5" />}
      {id === 'database-cylinder' && (
        <>
          <ellipse cx="16" cy="9" rx="9.5" ry="3.5" />
          <path d="M6.5 9v13c0 2 4.25 3.5 9.5 3.5s9.5-1.5 9.5-3.5V9" />
        </>
      )}
      {id === 'cloud-node' && (
        <path d="M9.5 23h13a4.5 4.5 0 0 0 .8-8.9A6 6 0 0 0 11.7 12a4.5 4.5 0 0 0-2.2 11z" />
      )}
      {id === 'sticky-note' && (
        <>
          <path d="M6 6h20v14l-6 6H6V6z" fill="#FEF08A" stroke="#CA8A04" />
          <path d="M20 26v-6h6" stroke="#CA8A04" />
        </>
      )}
      {id === 'container-frame' && (
        <>
          <rect x="4.5" y="6.5" width="23" height="19" rx="2.5" strokeDasharray="3 2" />
          <path d="M4.5 11.5h10l1.5-5" />
        </>
      )}
      {id === 'document-card' && (
        <path d="M7 6h18v16c-4 3-7-2-10 0s-5 2-8 0V6z" />
      )}
      {id === 'parallelogram-io' && (
        <polygon points="9,8 28,8 23,24 4,24" />
      )}
      {(id === 'phone' || id === 'wire-phone') && (
        <>
          <rect x="9" y="3.5" width="14" height="25" rx="3" />
          <path d="M13.5 6.5h5" strokeWidth="1.8" />
          <rect x="11.2" y="10" width="9.6" height="4.5" rx="1.2" strokeOpacity="0.6" />
          <path d="M11.5 18h9M11.5 21h6" strokeOpacity="0.55" />
        </>
      )}
      {(id === 'browser' || id === 'wire-browser') && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="2.5" />
          <path d="M4 11h24" />
          <circle cx="7.2" cy="8.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="10" cy="8.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="12.8" cy="8.5" r="0.8" fill="currentColor" stroke="none" />
          <rect x="7" y="14" width="8" height="8" rx="1.2" strokeOpacity="0.55" />
          <path d="M18 15.5h7M18 19h5" strokeOpacity="0.55" />
        </>
      )}
      {id === 'wire-navbar' && (
        <>
          <rect x="3.5" y="10" width="25" height="12" rx="2.5" />
          <rect x="6.5" y="13.5" width="5" height="5" rx="1" fill="var(--velum-accent)" stroke="none" />
          <path d="M14 16h5" strokeOpacity="0.65" />
          <rect x="21.5" y="13.5" width="4.5" height="5" rx="1.2" fill="var(--velum-accent)" stroke="none" />
        </>
      )}
      {id === 'wire-card' && (
        <>
          <rect x="5" y="5" width="22" height="22" rx="3" />
          <rect x="8" y="8" width="16" height="8" rx="1.5" strokeOpacity="0.6" />
          <path d="M8 20h14M8 23.2h9" strokeOpacity="0.65" />
        </>
      )}
      {id === 'wire-modal' && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="3" />
          <path d="M4 11.5h24" />
          <circle cx="24" cy="8.7" r="1" fill="currentColor" stroke="none" />
          <path d="M8 15.5h14" strokeOpacity="0.65" />
          <rect x="17" y="19.5" width="8" height="4" rx="1.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
        </>
      )}
      {id === 'wire-input' && (
        <>
          <path d="M5 10.5h8" strokeOpacity="0.65" />
          <rect x="4.5" y="13.5" width="23" height="9.5" rx="2.2" />
          <path d="M8 18.2h9" strokeOpacity="0.5" />
        </>
      )}
      {id === 'wire-button' && (
        <>
          <rect x="5" y="10" width="22" height="12" rx="6" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <path d="M11 16h10" stroke="var(--velum-accent)" strokeWidth="1.9" />
        </>
      )}
      {id === 'wire-avatar' && (
        <>
          <circle cx="16" cy="16" r="10.5" />
          <circle cx="16" cy="13" r="3.2" />
          <path d="M9.8 23c1.3-2.8 3.6-4.2 6.2-4.2s4.9 1.4 6.2 4.2" />
        </>
      )}
      {id === 'wire-image' && (
        <>
          <rect x="4.5" y="6.5" width="23" height="19" rx="2.5" />
          <path d="M5.5 24l6.5-6.5 4.5 4 4.5-5 5.5 7.5" strokeOpacity="0.7" />
          <circle cx="11" cy="12" r="2" fill="currentColor" stroke="none" opacity="0.6" />
        </>
      )}
      {id === 'tape-strip' && (
        <rect x="4" y="11" width="24" height="10" rx="1.5" fill="#F8E3A3" stroke="#C98A2E" transform="rotate(-7 16 16)" />
      )}
      {(id === 'callout' || id === 'callout-pin') && (
        <>
          <circle cx="16" cy="16" r="10.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <text
            x="16"
            y="20.2"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="var(--velum-accent)"
            stroke="none"
          >
            {calloutNum ?? 1}
          </text>
        </>
      )}
      {id === 'speech' && (
        <path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-8.5L10 26v-5H8a3 3 0 0 1-3-3V8z" />
      )}
      {id === 'thought' && (
        <>
          <path d="M9 20h13a4.2 4.2 0 0 0 .8-8.3A5.6 5.6 0 0 0 12 10.2 4.2 4.2 0 0 0 9 20z" />
          <circle cx="10.5" cy="24.2" r="1.4" />
          <circle cx="7.4" cy="27" r="1" />
        </>
      )}
      {id === 'brace-l' && <path d="M20 5c-3.5 0-3.5 2.8-3.5 6.2S13.5 16 11 16c2.5 0 5.5 1.8 5.5 4.8S16.5 27 20 27" />}
      {id === 'brace-r' && <path d="M12 5c3.5 0 3.5 2.8 3.5 6.2S18.5 16 21 16c-2.5 0-5.5 1.8-5.5 4.8S15.5 27 12 27" />}
      {id === 'divider' && (
        <>
          <path d="M4 16h24" strokeDasharray="3.5 2.5" />
          <circle cx="16" cy="16" r="2.2" fill="currentColor" />
        </>
      )}
      {id === 'index-card' && (
        <>
          <rect x="4.5" y="7" width="23" height="18" rx="2.5" />
          <path d="M4.5 12h23" stroke="var(--velum-accent)" />
          <path d="M8 16.5h15M8 20.5h11" strokeOpacity="0.55" />
        </>
      )}
      {id === 'storyboard' && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="2.5" />
          <path d="M4 20h24" />
          <path d="M9 15l4-4 4 3 3-2.5 3 3.5" strokeOpacity="0.65" />
          <path d="M8 23h10" strokeOpacity="0.55" />
        </>
      )}
    </svg>
  );
}

export function WorkshopWidgetGlyph({ id }: { id: string }) {
  return (
    <svg
      className="w-7 h-7 shrink-0"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'doc-card' && (
        <>
          <rect x="5" y="4.5" width="22" height="23" rx="3" fill="var(--velum-surface)" />
          <path d="M5 10.5h22" />
          <path d="M9 15h14M9 19h10M9 23h7" stroke="var(--velum-accent)" />
        </>
      )}
      {id === 'alignment-scale' && (
        <>
          <path d="M4.5 21h23" />
          <circle cx="8" cy="21" r="2" fill="var(--velum-accent)" stroke="none" />
          <circle cx="16" cy="21" r="2" fill="var(--velum-accent)" stroke="none" />
          <circle cx="24" cy="21" r="2" fill="var(--velum-accent)" stroke="none" />
          <rect x="6.5" y="13" width="3" height="5" rx="1" fill="#3B82F6" stroke="none" />
          <rect x="14.5" y="8" width="3" height="10" rx="1" fill="#10B981" stroke="none" />
          <rect x="22.5" y="11" width="3" height="7" rx="1" fill="#F59E0B" stroke="none" />
        </>
      )}
      {id === 'bulk-stickies' && (
        <>
          <rect x="4.5" y="5" width="10" height="10" rx="2" fill="#FEF08A" stroke="#CA8A04" />
          <rect x="17.5" y="5" width="10" height="10" rx="2" fill="#BBF7D0" stroke="#16A34A" />
          <rect x="4.5" y="17" width="10" height="10" rx="2" fill="#BFDBFE" stroke="#2563EB" />
          <rect x="17.5" y="17" width="10" height="10" rx="2" fill="#FBCFE8" stroke="#DB2777" />
        </>
      )}
      {id === 'icebreaker-prompt-card' && (
        <>
          <rect x="4.5" y="6.5" width="23" height="19" rx="3.5" fill="#E0F2FE" stroke="#0284C7" />
          <path d="M16 11v10M11.5 13.5l9 5M20.5 13.5l-9 5" stroke="#0284C7" />
        </>
      )}
      {id === 'matrix-2x2' && (
        <>
          <rect x="4.5" y="4.5" width="23" height="23" rx="3" />
          <path d="M16 4.5v23M4.5 16h23" />
          <circle cx="10.5" cy="10.5" r="2" fill="#2563EB" stroke="none" />
          <circle cx="21.5" cy="10.5" r="2" fill="#10B981" stroke="none" />
          <circle cx="10.5" cy="21.5" r="2" fill="#F59E0B" stroke="none" />
        </>
      )}
      {id === 'kanban-3' && (
        <>
          <rect x="3.5" y="5.5" width="7" height="21" rx="2" fill="#EFF6FF" stroke="#2563EB" />
          <rect x="12.5" y="5.5" width="7" height="21" rx="2" fill="#FEF9C3" stroke="#CA8A04" />
          <rect x="21.5" y="5.5" width="7" height="21" rx="2" fill="#ECFDF5" stroke="#10B981" />
        </>
      )}
      {id === 'journey' && (
        <>
          <rect x="4" y="7" width="24" height="18" rx="3" />
          <path d="M4 13h24" />
          <path d="M8 20c2.5-3 5.5 2 8-1s5.5-2 8 1" stroke="var(--velum-accent)" strokeWidth="1.8" />
        </>
      )}
      {id === 'swimlane' && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="2.5" />
          <path d="M4 12.5h24M4 19.5h24M10 6v20" />
        </>
      )}
      {id === 'action-card' && (
        <>
          <rect x="4.5" y="6" width="23" height="20" rx="3" />
          <rect x="8" y="10.5" width="4" height="4" rx="1" stroke="var(--velum-accent)" />
          <path d="M14.5 12.5h9M8 19.5h15" />
        </>
      )}
      {id === 'section-banner' && (
        <>
          <rect x="4" y="10" width="24" height="12" rx="3" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <path d="M9 16h14" stroke="var(--velum-accent)" strokeWidth="2" />
        </>
      )}
      {id === 'mind-map' && (
        <>
          <rect x="4" y="12" width="9" height="8" rx="2.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <path d="M13 16c3.5 0 3.5-6.5 7-6.5M13 16h7M13 16c3.5 0 3.5 6.5 7 6.5" />
          <rect x="20" y="6.5" width="8" height="5" rx="2" />
          <rect x="20" y="13.5" width="8" height="5" rx="2" />
          <rect x="20" y="20.5" width="8" height="5" rx="2" />
        </>
      )}
      {id === 'code-block' && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="3" fill="#0F172A" stroke="#334155" />
          <path d="M11 13l-3 3 3 3M21 13l3 3-3 3M17.5 11.5l-3 9" stroke="#38BDF8" />
        </>
      )}
      {id === 'live-poll' && (
        <>
          <rect x="4" y="5.5" width="24" height="21" rx="3" />
          <rect x="7.5" y="10" width="13" height="3.5" rx="1.2" fill="var(--velum-accent)" stroke="none" />
          <rect x="7.5" y="16" width="9" height="3.5" rx="1.2" fill="#10B981" stroke="none" />
          <rect x="7.5" y="21.5" width="15" height="2" rx="1" fill="currentColor" opacity="0.3" stroke="none" />
        </>
      )}
      {id === 'project-tracker' && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="3" />
          <path d="M4 11.5h24" />
          <rect x="7.5" y="14.5" width="6" height="3.5" rx="1.5" fill="#10B981" stroke="none" />
          <path d="M15.5 16.2h8.5" />
          <rect x="7.5" y="20" width="6" height="3.5" rx="1.5" fill="#F59E0B" stroke="none" />
          <path d="M15.5 21.8h6.5" />
        </>
      )}
      {id === 'rich-table' && (
        <>
          <rect x="4" y="6" width="24" height="20" rx="2.5" />
          <path d="M4 12h24M4 18.5h24M12 6v20M20 6v20" />
        </>
      )}
      {id === 'media-card' && (
        <>
          <rect x="4" y="7" width="24" height="18" rx="3" />
          <polygon points="13.5,12 20.5,16 13.5,20" fill="var(--velum-accent)" stroke="none" />
        </>
      )}
      {id === 'face-stamp' && (
        <>
          <circle cx="16" cy="16" r="10.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <circle cx="16" cy="13.5" r="3.2" />
          <path d="M10.5 22c1.2-2.6 3.2-3.8 5.5-3.8s4.3 1.2 5.5 3.8" />
        </>
      )}
      {id === 'outline-mindmap' && (
        <>
          <path d="M6 9h10M10 16h14M10 23h12" />
          <circle cx="5" cy="9" r="1.2" fill="var(--velum-accent)" stroke="none" />
          <circle cx="8" cy="16" r="1.2" fill="var(--velum-accent)" stroke="none" />
          <circle cx="8" cy="23" r="1.2" fill="var(--velum-accent)" stroke="none" />
        </>
      )}
      {id === 'empathy-map' && (
        <>
          <rect x="4.5" y="4.5" width="23" height="23" rx="3" />
          <path d="M16 4.5v23M4.5 16h23" strokeOpacity="0.65" />
          <circle cx="16" cy="16" r="4.5" fill="var(--velum-surface)" stroke="var(--velum-accent)" />
          <circle cx="16" cy="15.3" r="1.3" fill="var(--velum-accent)" stroke="none" />
        </>
      )}
      {id === 'icebreaker' && (
        <>
          <rect x="4.5" y="6.5" width="23" height="19" rx="3.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <path d="M9.5 13h13M9.5 17.5h8.5" stroke="var(--velum-accent)" />
          <circle cx="22.5" cy="17.5" r="1.5" fill="var(--velum-accent)" stroke="none" />
        </>
      )}
      {id === 'stickies-to-table' && (
        <>
          <rect x="3.5" y="7" width="8.5" height="8.5" rx="1.5" fill="#FEF3C7" stroke="#D97706" />
          <path d="M13.5 16h4M16 13.5L18.5 16 16 18.5" stroke="var(--velum-accent)" />
          <rect x="20" y="7" width="8.5" height="18" rx="1.5" />
          <path d="M20 12.5h8.5M20 18.5h8.5" />
        </>
      )}
      {id === 'table-to-stickies' && (
        <>
          <rect x="3.5" y="7" width="8.5" height="18" rx="1.5" />
          <path d="M3.5 12.5h8.5M3.5 18.5h8.5" />
          <path d="M13.5 16h4M16 13.5L18.5 16 16 18.5" stroke="var(--velum-accent)" />
          <rect x="20" y="7" width="8.5" height="8" rx="1.5" fill="#DCFCE7" stroke="#16A34A" />
          <rect x="20" y="17" width="8.5" height="8" rx="1.5" fill="#DBEAFE" stroke="#2563EB" />
        </>
      )}
      {id === 'timeline-roadmap' && (
        <>
          <rect x="4" y="5.5" width="24" height="21" rx="3" />
          <path d="M10 10.5h12M14 10.5v16M20 10.5v16" strokeOpacity="0.35" />
          <rect x="6.5" y="11" width="11" height="3.5" rx="1.5" fill="#10B981" stroke="none" />
          <rect x="11.5" y="16" width="12" height="3.5" rx="1.5" fill="var(--velum-accent)" stroke="none" />
          <rect x="16" y="21" width="9.5" height="3.5" rx="1.5" fill="#F59E0B" stroke="none" />
        </>
      )}
      {id === 'estimation-poker' && (
        <>
          <rect x="6" y="5.5" width="13" height="19" rx="2.5" fill="var(--velum-surface)" />
          <rect x="13" y="7.5" width="13" height="19" rx="2.5" fill="var(--velum-accent-soft)" stroke="var(--velum-accent)" />
          <text x="19.5" y="20" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--velum-accent)" stroke="none">
            5
          </text>
        </>
      )}
    </svg>
  );
}

export function ArchitectStencilBadge({
  iconKey,
  id,
  theme = 'light',
}: {
  iconKey?: string;
  id: string;
  theme?: 'light' | 'dark';
}) {
  const accent = getServiceIconAccent((iconKey || id) as Parameters<typeof getServiceIconAccent>[0]);
  const k = (iconKey || id).toLowerCase();
  const isDark = theme === 'dark';
  return (
    <span
      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-slate-900/5 dark:border-white/10"
      style={{
        backgroundColor: isDark ? accent.darkSoftBg : accent.softBg,
        color: isDark ? accent.darkFg : accent.bg,
      }}
    >
      <svg
        className="w-4 h-4"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {k.includes('user') || k.includes('person') ? (
          <>
            <circle cx="10" cy="6.5" r="2.8" />
            <path d="M4.5 16.5c.8-3 2.7-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />
          </>
        ) : k.includes('erd') || k.includes('table') ? (
          <>
            <rect x="3" y="3.5" width="14" height="13" rx="1.8" />
            <path d="M3 8h14M8.5 8v8.5" />
          </>
        ) : k.includes('db') || k.includes('database') || k.includes('postgres') ? (
          <>
            <ellipse cx="10" cy="5.5" rx="5.5" ry="2.2" />
            <path d="M4.5 5.5v9c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-9" />
            <path d="M4.5 10c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2" />
          </>
        ) : k.includes('queue') || k.includes('kafka') ? (
          <>
            <rect x="3" y="5" width="3.2" height="10" rx="1" />
            <rect x="8.4" y="5" width="3.2" height="10" rx="1" />
            <path d="M13.5 10h3.5M15.2 7.8L17.4 10l-2.2 2.2" />
          </>
        ) : k.includes('cache') || k.includes('redis') || k.includes('serverless') || k.includes('lambda') ? (
          <path d="M11 2.8L4.8 11h4.7L8.8 17.2 15.2 9h-4.7L11 2.8z" />
        ) : k.includes('gateway') || k.includes('api') || k.includes('balance') ? (
          <>
            <path d="M3 10h5M12 10h5" />
            <circle cx="10" cy="10" r="2.4" />
            <path d="M10 3.5v4.1M10 12.4v4.1" />
          </>
        ) : k.includes('cloud') || k.includes('storage') || k.includes('cdn') || k.includes('external') ? (
          <path d="M6.2 14.5h8.2a3.1 3.1 0 0 0 .5-6.1A4.2 4.2 0 0 0 6.8 7.5a3.2 3.2 0 0 0-.6 7z" />
        ) : k.includes('vpc') || k.includes('shield') || k.includes('zone') || k.includes('subnet') ? (
          <path d="M10 3l5.5 2.2v4.6c0 3.5-2.4 6-5.5 7.2-3.1-1.2-5.5-3.7-5.5-7.2V5.2L10 3z" />
        ) : k.includes('swimlane') ? (
          <>
            <rect x="3" y="4" width="14" height="12" rx="1.5" />
            <path d="M3 8.5h14M7 4v12" />
          </>
        ) : k.includes('component') ? (
          <>
            <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1" />
            <rect x="11" y="3.5" width="5.5" height="5.5" rx="1" />
            <rect x="3.5" y="11" width="5.5" height="5.5" rx="1" />
            <rect x="11" y="11" width="5.5" height="5.5" rx="1" />
          </>
        ) : k.includes('pill') || k.includes('badge') ? (
          <>
            <rect x="2.5" y="6" width="15" height="8" rx="4" />
            <circle cx="6.5" cy="10" r="1.4" fill="currentColor" stroke="none" />
            <path d="M9.5 10h4.5" />
          </>
        ) : (
          <>
            <rect x="3.5" y="4" width="13" height="4.8" rx="1.2" />
            <rect x="3.5" y="11.2" width="13" height="4.8" rx="1.2" />
            <circle cx="6.2" cy="6.4" r="0.8" fill="currentColor" stroke="none" />
            <circle cx="6.2" cy="13.6" r="0.8" fill="currentColor" stroke="none" />
          </>
        )}
      </svg>
    </span>
  );
}
