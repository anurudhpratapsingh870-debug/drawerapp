import React from 'react';

export type DeviceFrameKind = 'browser' | 'laptop' | 'phone' | 'tablet' | 'terminal';

export interface SchemaDeviceFrameProps {
  kind: DeviceFrameKind;
  orientation?: 'portrait' | 'landscape';
  title?: string;
  children?: React.ReactNode;
  className?: string;
}

/**
 * 5 Crisp Theme-Aware Inline SVG Device Frames (`/ Insert → Device Frame`):
 *   - Browser window
 *   - Laptop / MacBook
 *   - Mobile Phone
 *   - Tablet (portrait / landscape toggle)
 *   - Terminal Window
 */
export function SchemaDeviceFrame({
  kind,
  orientation = 'portrait',
  title = 'calque.app/architecture',
  children,
  className = '',
}: SchemaDeviceFrameProps) {
  if (kind === 'browser') {
    return (
      <div
        data-testid="device-frame-browser"
        className={`rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-card)] ${className}`}
      >
        <div className="h-8 px-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EC2C40]/75" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#B4780A]/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#16803C]/70" />
          </div>
          <div className="ml-2 flex-1 max-w-[260px] h-5 px-2.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--text-muted)] flex items-center truncate">
            {title}
          </div>
        </div>
        <div className="min-h-[160px] p-4 bg-[var(--bg-page)]">{children}</div>
      </div>
    );
  }

  if (kind === 'terminal') {
    return (
      <div
        data-testid="device-frame-terminal"
        className={`rounded-[12px] border border-[#2F333D] bg-[#0F1013] text-[#ECEEF2] overflow-hidden shadow-[var(--shadow-card)] ${className}`}
      >
        <div className="h-8 px-3 border-b border-[#22252D] bg-[#131418] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3A3F4B]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#3A3F4B]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#3A3F4B]" />
          </div>
          <span className="font-mono text-[11px] text-[#989DA8]">{title}</span>
          <span className="w-8" />
        </div>
        <div className="min-h-[140px] p-4 font-mono text-[12px]">{children}</div>
      </div>
    );
  }

  if (kind === 'phone') {
    return (
      <div
        data-testid="device-frame-phone"
        className={`w-[220px] rounded-[28px] border-[6px] border-[#242424] dark:border-[#2F333D] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-float)] ${className}`}
      >
        <div className="h-6 flex items-center justify-center bg-[var(--bg-surface-low)]">
          <div className="w-16 h-3 rounded-full bg-[#242424] dark:bg-[#0F1013]" />
        </div>
        <div className="min-h-[320px] p-3 bg-[var(--bg-page)]">{children}</div>
        <div className="h-5 flex items-center justify-center bg-[var(--bg-surface-low)]">
          <div className="w-16 h-1 rounded-full bg-[var(--border-strong)]" />
        </div>
      </div>
    );
  }

  if (kind === 'tablet') {
    const isLandscape = orientation === 'landscape';
    return (
      <div
        data-testid="device-frame-tablet"
        className={`${
          isLandscape ? 'w-[420px] min-h-[260px]' : 'w-[280px] min-h-[360px]'
        } rounded-[20px] border-[8px] border-[#242424] dark:border-[#2F333D] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-float)] flex flex-col ${className}`}
      >
        <div className="h-4 flex items-center justify-center bg-[var(--bg-surface-low)] shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--border-strong)]" />
        </div>
        <div className="flex-1 p-4 bg-[var(--bg-page)]">{children}</div>
      </div>
    );
  }

  // laptop / MacBook
  return (
    <div data-testid="device-frame-laptop" className={`inline-flex flex-col items-center ${className}`}>
      <div className="w-full max-w-[520px] rounded-t-[12px] border-[6px] border-[#242424] dark:border-[#2F333D] bg-[var(--bg-surface)] overflow-hidden">
        <div className="h-4 bg-[#171717] dark:bg-[#0F1013] flex items-center justify-center">
          <span className="w-1.5 h-1.5 rounded-full bg-[#4A505E]" />
        </div>
        <div className="min-h-[220px] p-4 bg-[var(--bg-page)]">{children}</div>
      </div>
      <svg viewBox="0 0 580 18" className="w-[108%] max-w-[560px] h-4" aria-hidden="true">
        <path d="M10 0h560l10 10c0 4.4-3.6 8-8 8H8c-4.4 0-8-3.6-8-8L10 0Z" fill="var(--border-default)" />
        <rect x="240" y="0" width="100" height="5" rx="2.5" fill="var(--border-strong)" />
      </svg>
    </div>
  );
}
