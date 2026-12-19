import React from 'react';

export interface WatercolorFilterBankProps {
  instanceId: string;
}

/**
 * Unique-ID SVG <defs> bank for Eraser.io's `watercolor` diagram styleMode.
 * Mount once per diagram instance to guarantee zero colliding filter IDs.
 */
export function WatercolorFilterBank({ instanceId }: WatercolorFilterBankProps) {
  const safeId = instanceId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute pointer-events-none">
      <defs>
        <filter id={`er_wc_wash_${safeId}`} x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={`er_wc_stroke_${safeId}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="11" result="edge" />
          <feDisplacementMap in="SourceGraphic" in2="edge" scale="1.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}

export function getWatercolorFilterRef(instanceId: string, kind: 'wash' | 'stroke' = 'wash'): string {
  const safeId = instanceId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `url(#er_wc_${kind}_${safeId})`;
}
