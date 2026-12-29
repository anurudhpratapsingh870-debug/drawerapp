import { VelumBrandMark } from './VelumIcons';
import React from 'react';

export interface CalqueStudioMarkProps {
  size?: number;
  className?: string;
}

/**
 * Unified monochrome geometric "C" drafting mark used across all Calque
 * studio headers (Schema, Trace, and Huddle).
 * Colored HD badges remain strictly in the parent workspace overview rail.
 */
export function CalqueStudioMark({ size = 18, className = '' }: CalqueStudioMarkProps) {
  return <VelumBrandMark size={size} className={className} monochrome />;
}
