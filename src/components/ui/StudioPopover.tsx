import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface StudioPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: 'left' | 'right';
  side?: 'bottom' | 'top';
  widthClass?: string;
  className?: string;
  testId?: string;
  ariaLabel?: string;
}

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
}

export function StudioPopover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'right',
  side = 'bottom',
  widthClass = 'w-60',
  className = '',
  testId,
  ariaLabel,
}: StudioPopoverProps) {
  const triggerWrapRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const computeCoords = () => {
    const el = triggerWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gutter = 8;
    const estWidth = panelRef.current?.offsetWidth || 240;
    const estHeight = panelRef.current?.offsetHeight || 220;

    let left = align === 'right' ? rect.right - estWidth : rect.left;
    left = Math.max(gutter, Math.min(vw - estWidth - gutter, left));

    const spaceBelow = vh - rect.bottom - gutter;
    const spaceAbove = rect.top - gutter;
    const placeTop =
      side === 'top'
        ? spaceAbove >= Math.min(140, estHeight) || spaceAbove > spaceBelow
        : spaceBelow < Math.min(160, estHeight) && spaceAbove > spaceBelow;

    if (placeTop) {
      setCoords({ bottom: vh - rect.top + 6, left });
    } else {
      setCoords({ top: rect.bottom + 6, left });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    computeCoords();
    const id = window.requestAnimationFrame(computeCoords);
    return () => window.cancelAnimationFrame(id);
  }, [open, align, side, widthClass]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerWrapRef.current &&
        !triggerWrapRef.current.contains(target) &&
        (!panelRef.current || !panelRef.current.contains(target))
      ) {
        onOpenChange(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    const onViewportChange = () => computeCoords();

    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={triggerWrapRef} className={`relative inline-flex ${className}`}>
      {trigger}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={ariaLabel}
            data-testid={testId}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords?.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords?.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords?.left ?? 8}px`,
            }}
            className={`z-[95] max-h-[min(76vh,520px)] overflow-y-auto velum-thin-scroll rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[var(--shadow-l3)] text-[var(--velum-ink)] p-1.5 velum-animate-in ${widthClass}`}
          >
            {children}
          </div>,
          document.body
        )}
    </div>
  );
}
