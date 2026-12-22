import type { ExcalidrawElement } from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import type { BrandKitConfig } from './unifiedGraphEngine';

export interface MagicResizeFormat {
  id: string;
  label: string;
  category: 'Social' | 'Presentation' | 'Print & Poster' | 'UI Frame';
  width: number;
  height: number;
  ratioLabel: string;
}

export const MAGIC_RESIZE_FORMATS: MagicResizeFormat[] = [
  { id: 'ig_story', label: 'Instagram / TikTok Story', category: 'Social', width: 1080, height: 1920, ratioLabel: '9:16' },
  { id: 'ig_square', label: 'Instagram Square Post', category: 'Social', width: 1080, height: 1080, ratioLabel: '1:1' },
  { id: 'linkedin_carousel', label: 'LinkedIn Portrait Slide', category: 'Social', width: 1080, height: 1350, ratioLabel: '4:5' },
  { id: 'youtube_thumb', label: 'YouTube Thumbnail', category: 'Social', width: 1280, height: 720, ratioLabel: '16:9' },
  { id: 'hero_deck', label: 'Widescreen Deck / Hero', category: 'Presentation', width: 1600, height: 900, ratioLabel: '16:9' },
  { id: 'a4_poster', label: 'Editorial Poster', category: 'Print & Poster', width: 1200, height: 1680, ratioLabel: '1:1.4' },
  { id: 'mobile_ui', label: 'Mobile App Artboard', category: 'UI Frame', width: 390, height: 844, ratioLabel: '9:19.5' },
];

/**
 * Canva-style Magic Resize: intelligently scales & recenters canvas content
 * inside a target aspect-ratio artboard frame while preserving readable typography.
 */
export function reflowElementsToFormat(
  elements: ExcalidrawElement[],
  format: MagicResizeFormat,
  brandKit?: BrandKitConfig
): ExcalidrawElement[] {
  const active = elements.filter((e) => !e.isDeleted && e.type !== 'frame');
  const frameEl = createExcalidrawElement({
    type: 'frame',
    frameName: `${format.label} (${format.ratioLabel})`,
    x: 0,
    y: 0,
    width: format.width,
    height: format.height,
    backgroundColor: brandKit?.surfaceColor || '#ffffff',
    strokeColor: brandKit?.primaryColor || '#3b4be0',
    fillStyle: 'solid',
    roughness: 0,
  });

  if (active.length === 0) {
    return [
      frameEl,
      createExcalidrawElement({
        type: 'text',
        x: Math.round(format.width * 0.12),
        y: Math.round(format.height * 0.38),
        width: Math.round(format.width * 0.76),
        height: 96,
        text: format.label,
        fontSize: Math.max(24, Math.round(format.width * 0.045)),
        fontWeight: 'bold',
        strokeColor: brandKit?.inkColor || '#101828',
        textColor: brandKit?.inkColor || '#101828',
        roughness: 0,
      }),
    ];
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  const srcW = Math.max(80, maxX - minX);
  const srcH = Math.max(80, maxY - minY);
  const padX = format.width * 0.08;
  const padY = format.height * 0.08;
  const scale = Math.min((format.width - padX * 2) / srcW, (format.height - padY * 2) / srcH);
  const offsetX = (format.width - srcW * scale) / 2;
  const offsetY = (format.height - srcH * scale) / 2;

  const transformed = active.map((el) => {
    const nextX = Math.round(offsetX + (el.x - minX) * scale);
    const nextY = Math.round(offsetY + (el.y - minY) * scale);
    const nextW = Math.max(24, Math.round(el.width * scale));
    const nextH = Math.max(20, Math.round(el.height * scale));
    const nextFont = el.fontSize ? Math.max(12, Math.min(96, Math.round(el.fontSize * scale))) : undefined;
    return {
      ...el,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      fontSize: nextFont ?? el.fontSize,
      version: el.version + 1,
    };
  });

  return [frameEl, ...transformed];
}

export interface CreativeStarterTemplate {
  id: string;
  title: string;
  category: 'Campaign' | 'Product UI' | 'Executive' | 'System';
  description: string;
  buildElements: (kit: BrandKitConfig, center: { x: number; y: number }) => ExcalidrawElement[];
}

export const CREATIVE_STARTER_TEMPLATES: CreativeStarterTemplate[] = [
  {
    id: 'launch_hero_poster',
    title: 'Product Launch Poster (Variable-Bound)',
    category: 'Campaign',
    description: 'Brand-tokenized announcement card with motion entrance & live $target_arr metric',
    buildElements: (kit, center) => {
      const cx = Math.round(center.x - 240);
      const cy = Math.round(center.y - 260);
      return [
        createExcalidrawElement({
          type: 'rectangle',
          x: cx,
          y: cy,
          width: 480,
          height: 520,
          backgroundColor: kit.surfaceColor,
          strokeColor: kit.primaryColor,
          fillStyle: 'gradient',
          gradientConfig: {
            kind: 'linear',
            angle: 140,
            stops: [
              { offset: 0, color: kit.surfaceColor },
              { offset: 1, color: kit.surfaceAltColor },
            ],
          },
          borderRadius: kit.cornerRadiusPx + 6,
          roughness: 0,
          shadow: 'lifted',
          name: 'Poster Backdrop',
          brandTokenBindings: { fillToken: 'surface', strokeToken: 'primary' },
        }),
        createExcalidrawElement({
          type: 'ellipse',
          x: cx + 280,
          y: cy + 32,
          width: 164,
          height: 164,
          backgroundColor: kit.accentColor,
          strokeColor: 'transparent',
          fillStyle: 'solid',
          roughness: 0,
          opacity: 22,
          blendMode: 'multiply',
          name: 'Accent Glow Orb',
          motionTrack: { preset: 'float', durationMs: 2400, delayMs: 0, easing: 'ease-in-out', loop: true },
          brandTokenBindings: { fillToken: 'accent' },
        }),
        createExcalidrawElement({
          type: 'text',
          x: cx + 36,
          y: cy + 56,
          width: 408,
          height: 96,
          text: '$active_brand\nLaunch 2026',
          fontSize: 38,
          fontWeight: 'bold',
          textAlign: 'left',
          strokeColor: kit.inkColor,
          textColor: kit.inkColor,
          roughness: 0,
          name: 'Hero Headline',
          variableBindings: { textTemplate: '$active_brand\nLaunch 2026' },
          motionTrack: { preset: 'rise', durationMs: 700, delayMs: 120, easing: 'ease-out' },
          brandTokenBindings: { textToken: 'ink' },
        }),
        createExcalidrawElement({
          type: 'rectangle',
          x: cx + 36,
          y: cy + 210,
          width: 408,
          height: 140,
          backgroundColor: kit.primaryColor,
          strokeColor: kit.primaryColor,
          fillStyle: 'solid',
          borderRadius: kit.cornerRadiusPx,
          roughness: 0,
          text: '$product_tagline\nScope: $sprint_velocity · Spend: $monthly_cloud_cost',
          textColor: '#ffffff',
          fontSize: 16,
          name: 'Live Metrics Card',
          variableBindings: {
            textTemplate: '$product_tagline\nScope: $sprint_velocity · Spend: $monthly_cloud_cost',
          },
          motionTrack: { preset: 'pop', durationMs: 650, delayMs: 260, easing: 'cubic-spring' },
          brandTokenBindings: { fillToken: 'primary', strokeToken: 'primary', textToken: 'onPrimary' },
        }),
      ];
    },
  },
  {
    id: 'executive_kpi_bento',
    title: 'Executive Live KPI Bento Grid',
    category: 'Executive',
    description: '4 live workspace telemetry tiles synced from Plan, Schema, Flow & Frame',
    buildElements: (kit, center) => {
      const startX = Math.round(center.x - 270);
      const startY = Math.round(center.y - 160);
      const cards = [
        { title: 'Planned Scope', tpl: '$sprint_velocity', sub: 'Live from Calque Plan' },
        { title: 'Est. Cloud Spend', tpl: '$monthly_cloud_cost', sub: 'Live from Calque Schema' },
        { title: 'SLA Health', tpl: '$sla_health_score', sub: 'Live from Calque Flow' },
        { title: 'WCAG Readiness', tpl: '$wcag_pass_rate', sub: 'Live from Calque Frame' },
      ];
      return cards.map((card, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        return createExcalidrawElement({
          type: 'rectangle',
          x: startX + col * 280,
          y: startY + row * 168,
          width: 260,
          height: 148,
          backgroundColor: kit.surfaceColor,
          strokeColor: kit.primaryColor,
          fillStyle: 'solid',
          borderRadius: kit.cornerRadiusPx,
          roughness: 0,
          shadow: 'subtle',
          text: `${card.title}: ${card.tpl}\n${card.sub}`,
          textColor: kit.inkColor,
          fontSize: 16,
          name: card.title,
          variableBindings: { textTemplate: `${card.title}: ${card.tpl}\n${card.sub}` },
          motionTrack: { preset: 'rise', durationMs: 650, delayMs: i * 110, easing: 'ease-out' },
          brandTokenBindings: { fillToken: 'surface', strokeToken: 'primary', textToken: 'ink' },
        });
      });
    },
  },
];
