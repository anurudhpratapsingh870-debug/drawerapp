import React from 'react';
import type { CanvasCoreHostSlots, CanvasStudioPlugin } from './pluginTypes';

export interface CanvasCoreHostProps {
  plugin: CanvasStudioPlugin;
  slots?: CanvasCoreHostSlots;
  children: React.ReactNode;
  className?: string;
}

/**
 * Thin headless host wrapper separating studio-specific chrome & plugin slots
 * (Schema, Sketch, Workshop) from the shared low-level canvas runtime.
 */
export function CanvasCoreHost({
  plugin,
  slots,
  children,
  className = '',
}: CanvasCoreHostProps) {
  return (
    <div
      data-studio-app={plugin.id}
      data-studio-host="canvas-core"
      className={`${plugin.scopeClassName} relative h-full w-full flex flex-col min-h-0 overflow-hidden ${className}`}
    >
      {slots?.topOverlay}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {children}
        {slots?.leftToolbar}
        {slots?.selectionBar}
        {slots?.emptyState}
        {slots?.bottomRight}
      </div>
    </div>
  );
}
