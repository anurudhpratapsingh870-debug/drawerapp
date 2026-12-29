import React from 'react';
import type { SubAppId } from '../../types/excalidraw';

function artwork(studio: SubAppId, cut: string) {
  switch (studio) {
    case 'sketch': return <>
      <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <path fill="white" d="M0 0h24v24H0Z"/>
        <path fill="black" d="m2 21 7.5-7.5 1 1L3 22Z"/>
        <circle cx="10" cy="14" r="1.55" fill="#000"/>
      </mask>
      <g mask={`url(#${cut})`}>
        <path fill="var(--symbol-sketch-a)" d="M3 21 6 10l8-6 6 6-6 8Z"/>
        <path fill="var(--symbol-sketch-b)" d="M3 21 6 10l8-6 3 3Z"/>
      </g>
      <path fill="var(--symbol-sketch-b)" d="m15.5 2.5 6 6L23 7l-6-6Z"/>
    </>;
    case 'workshop': return <>
      <path fill="var(--symbol-workshop-a)" d="M8 3h10l4 4v10h-4v4l-4-4H8Z"/>
      <path fill="var(--symbol-workshop-b)" d="M2 7h10l4 4v7H8l-4 4v-4H2Z"/>
      <path fill="var(--symbol-workshop-a)" d="M5.5 11.5H12V14H5.5Z"/>
    </>;
    case 'architect': return <>
      <path fill="var(--symbol-architect-a)" fillRule="evenodd" d="m15 6 8 8-8 8-8-8Zm0 4.5L11.5 14l3.5 3.5 3.5-3.5Z"/>
      <path fill="var(--symbol-architect-b)" fillRule="evenodd" d="m9 2 8 8-8 8-8-8Zm0 4.5L5.5 10 9 13.5l3.5-3.5Z"/>
    </>;
    case 'plan': return <>
      <path fill="var(--symbol-plan-a)" d="M2 4h14l-3 4H2Zm5 6h15l-3 4H7Zm4 6h11l-3 4h-8Z"/>
      <path fill="var(--symbol-plan-b)" d="M10 4h6l-3 4H7Zm6 6h6l-3 4h-6Zm0 6h6l-3 4h-6Z"/>
    </>;
    case 'frame': return <>
      <path fill="var(--symbol-frame-a)" d="M3 3h12l-4 4H7v5l-4 4Zm18 18H9l4-4h4v-5l4-4Z"/>
      <path fill="var(--symbol-frame-b)" d="M3 3h12l-4 4H7Zm18 18H9l4-4h4Z"/>
    </>;
    case 'flow': return <>
      <path fill="var(--symbol-flow-a)" d="M8 10.5h3l4.5 5.5H18v3h-4l-4.5-5.5H8ZM17 14h5v7h-7v-5Z"/>
      <path fill="var(--symbol-flow-b)" d="M8 10.5h2.5L15 5h3v3h-1.5L12 13.5H8ZM17 3h5v7h-7V5ZM2 9h5l2 2v2l-2 2H2Z"/>
    </>;
    case 'atlas': return <>
      <path fill="var(--symbol-atlas-a)" d="m10 14-4-5H3V4h5v3l4 5Zm2-1V6h3v7Zm-1 2-4 4H3v-5h4v2l2-2ZM12 2h5v5h-5Z"/>
      <path fill="var(--symbol-atlas-b)" d="M9 15.5 15.5 9H17V6h5v5h-4.5L13 15.5V22H9Z"/>
    </>;
    case 'deck': return <>
      <path fill="var(--symbol-deck-a)" d="M7 17h15l-3 4H7Z"/>
      <path fill="var(--symbol-deck-b)" d="M5 14h17l-3 4H5Z"/>
      <path fill="var(--symbol-deck-a)" d="M2 3h15l3 3v8H2Z"/>
      <path fill="var(--symbol-deck-b)" d="M2 3h15l3 3v1H2Z"/>
    </>;
  }
}

export function StudioSymbol({studio, size = 20, className = ''}: {
  studio: SubAppId; size?: number; className?: string;
}) {
  const cut = React.useId();
  return <svg width={size} height={size} viewBox="0 0 24 24" className={`studio-symbol shrink-0 ${className}`} aria-hidden="true">
    {artwork(studio, cut)}
  </svg>;
}
