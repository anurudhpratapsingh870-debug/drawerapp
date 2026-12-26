import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { computeFloatingPanelPlacement, FloatingSide } from '../../utils/uiMotionEngine';
import { playTactileSound } from '../../utils/tactileSound';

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
  top: number;
  left: number;
  side: FloatingSide;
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
  const prevOpenRef = useRef(open);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      playTactileSound('pop');
    }
    prevOpenRef.current = open;
  }, [open]);

  const computeCoords = useCallback(() => {
    const el = triggerWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estWidth = panelRef.current?.offsetWidth || 240;
    const estHeight = panelRef.current?.offsetHeight || 220;
    const placement = computeFloatingPanelPlacement(
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      { width: estWidth, height: estHeight },
      { width: window.innerWidth, height: window.innerHeight },
      {
        preferredSide: side,
        align: align === 'right' ? 'end' : 'start',
        offsetPx: 6,
        marginPx: 8,
      }
    );
    setCoords({ top: placement.top, left: placement.left, side: placement.side });
  }, [align, side]);

  useLayoutEffect(() => {
    if (!open) return;
    computeCoords();
    const id = window.requestAnimationFrame(computeCoords);
    return () => window.cancelAnimationFrame(id);
  }, [open, computeCoords, widthClass]);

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
  }, [open, onOpenChange, computeCoords]);

  return (
    <div ref={triggerWrapRef} className={`relative inline-flex ${className}`}>
      {trigger}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-label={ariaLabel}
            data-testid={testId}
            data-side={coords?.side ?? side}
            onPointerDown={(e) => e.stopPropagation()}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: side === 'top' ? 4 : -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.16, ease: [0.23, 1, 0.32, 1] }
            }
            style={{
              position: 'fixed',
              top: `${coords?.top ?? 8}px`,
              left: `${coords?.left ?? 8}px`,
            }}
            className={`oc-floating-paper oc-popover-panel z-[95] max-h-[min(76vh,540px)] overflow-y-auto velum-thin-scroll rounded-[12px] text-[var(--velum-ink)] p-2 ${widthClass}`}
          >
            {children}
          </motion.div>,
          document.body
        )}
    </div>
  );
}
