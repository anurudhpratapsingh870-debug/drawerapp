import React from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../ui';

export interface KeycapTooltipProps {
  label: string;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: React.ReactElement;
}

/**
 * Linear/Emil-grade tooltip with crisp monospace keycap chip.
 */
export function KeycapTooltip({ label, shortcut, side = 'bottom', children }: KeycapTooltipProps) {
  return (
    <Tooltip delayDuration={320}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        sideOffset={6}
        className="inline-flex items-center gap-1.5 px-2 py-1 text-[11.5px] font-medium rounded-[7px]"
      >
        <span>{label}</span>
        {shortcut && (
          <kbd className="px-1 py-0.5 rounded-[4px] bg-white/15 font-mono text-[10px] leading-none tracking-tight">
            {shortcut}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
