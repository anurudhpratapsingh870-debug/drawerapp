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
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M18.25 8V6.25C18.25 5.01 17.24 4 16 4H6.75C5.51 4 4.5 5.01 4.5 6.25V17.75C4.5 18.99 5.51 20 6.75 20H16C17.24 20 18.25 18.99 18.25 17.75V16"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
    </svg>
  );
}
