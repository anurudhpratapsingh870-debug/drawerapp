import { createDeckCanvasElement, nextDeckElId, type DeckCanvasElement } from './deckCanvas';

export interface ReusableDeckComponent {
  id: string;
  name: string;
  category: 'KPI' | 'Callout' | 'Quote' | 'Team' | 'Mockup' | 'Collage' | 'Custom';
  elements: DeckCanvasElement[];
  builtIn?: boolean;
}

const COMPONENTS_KEY = 'calque_deck_reusable_components_v1';

export const BUILT_IN_DECK_COMPONENTS: ReusableDeckComponent[] = [
  {
    id: 'cmp_kpi_card',
    name: 'KPI Stat Card',
    category: 'KPI',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 290, height: 158, shapeType: 'rounded', fill: '#f8fafc', stroke: '#e2e8f0', strokeWidth: 1.5, borderRadius: 14, name: 'KPI Frame' }),
      createDeckCanvasElement('text', { x: 24, y: 20, width: 242, height: 26, text: 'MONTHLY ACTIVE TEAMS', fontSize: 13, fontWeight: 700, color: '#64748b', letterSpacing: 0.08 }),
      createDeckCanvasElement('text', { x: 24, y: 52, width: 242, height: 60, text: '14,820', fontSize: 48, fontWeight: 700, color: '#181a1f' }),
      createDeckCanvasElement('text', { x: 24, y: 118, width: 242, height: 24, text: '+28% vs. last quarter', fontSize: 15, fontWeight: 600, color: '#15803d' }),
    ],
  },
  {
    id: 'cmp_editorial_quote',
    name: 'Editorial Quote',
    category: 'Quote',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 5, height: 142, shapeType: 'rect', fill: '#3b4be0', name: 'Quote Accent Bar' }),
      createDeckCanvasElement('text', { x: 28, y: 4, width: 620, height: 96, text: '“Great presentations clarify decisions in the first two minutes.”', fontSize: 30, fontWeight: 500, italic: true, fontFamily: 'Instrument Serif', color: '#181a1f', lineHeight: 1.25 }),
      createDeckCanvasElement('text', { x: 28, y: 112, width: 420, height: 26, text: '— Design Leadership Note', fontSize: 15, fontWeight: 600, color: '#525866' }),
    ],
  },
  {
    id: 'cmp_team_card',
    name: 'Team Profile Card',
    category: 'Team',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 260, height: 240, shapeType: 'rounded', fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1.5, borderRadius: 16, name: 'Profile Card' }),
      createDeckCanvasElement('shape', { x: 86, y: 26, width: 88, height: 88, shapeType: 'circle', fill: '#eef2ff', stroke: '#3b4be0', strokeWidth: 2, label: 'AP', color: '#3b4be0', name: 'Avatar Circle' }),
      createDeckCanvasElement('text', { x: 20, y: 132, width: 220, height: 32, text: 'Maya Lin', fontSize: 22, fontWeight: 700, align: 'center', color: '#181a1f' }),
      createDeckCanvasElement('text', { x: 20, y: 166, width: 220, height: 26, text: 'Head of Product Design', fontSize: 14, fontWeight: 500, align: 'center', color: '#64748b' }),
      createDeckCanvasElement('text', { x: 20, y: 196, width: 220, height: 24, text: 'Design Systems · Motion', fontSize: 13, fontWeight: 400, align: 'center', color: '#94a3b8' }),
    ],
  },
  {
    id: 'cmp_callout_banner',
    name: 'Key Takeaway Callout',
    category: 'Callout',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 640, height: 96, shapeType: 'rounded', fill: '#eef2ff', stroke: '#c7d2fe', strokeWidth: 1.5, borderRadius: 12 }),
      createDeckCanvasElement('text', { x: 24, y: 18, width: 592, height: 22, text: 'KEY TAKEAWAY', fontSize: 12, fontWeight: 700, color: '#3b4be0', letterSpacing: 0.08 }),
      createDeckCanvasElement('text', { x: 24, y: 44, width: 592, height: 36, text: 'Highlight one concise insight that anchors the slide narrative.', fontSize: 19, fontWeight: 500, color: '#1e1b4b' }),
    ],
  },
  {
    id: 'cmp_browser_mockup',
    name: 'Browser Device Mockup',
    category: 'Mockup',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 580, height: 360, shapeType: 'rounded', fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 2, borderRadius: 14, shadow: true, name: 'Browser Window' }),
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 580, height: 38, shapeType: 'rect', fill: '#f1f5f9', borderRadius: 0, name: 'Browser Chrome' }),
      createDeckCanvasElement('shape', { x: 16, y: 14, width: 10, height: 10, shapeType: 'circle', fill: '#ef4444' }),
      createDeckCanvasElement('shape', { x: 34, y: 14, width: 10, height: 10, shapeType: 'circle', fill: '#f59e0b' }),
      createDeckCanvasElement('shape', { x: 52, y: 14, width: 10, height: 10, shapeType: 'circle', fill: '#22c55e' }),
      createDeckCanvasElement('text', { x: 160, y: 10, width: 260, height: 20, text: 'calque.studio/preview', fontSize: 12, fontWeight: 500, align: 'center', color: '#64748b' }),
      createDeckCanvasElement('text', { x: 40, y: 156, width: 500, height: 52, text: 'Drop screenshot or design here', fontSize: 22, fontWeight: 500, align: 'center', color: '#94a3b8' }),
    ],
  },
  {
    id: 'cmp_phone_mockup',
    name: 'Phone Device Mockup',
    category: 'Mockup',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 220, height: 420, shapeType: 'rounded', fill: '#0f172a', stroke: '#334155', strokeWidth: 3, borderRadius: 34, shadow: true, name: 'Phone Frame' }),
      createDeckCanvasElement('shape', { x: 12, y: 14, width: 196, height: 392, shapeType: 'rounded', fill: '#f8fafc', borderRadius: 24, name: 'Phone Screen' }),
      createDeckCanvasElement('shape', { x: 76, y: 24, width: 68, height: 16, shapeType: 'pill', fill: '#0f172a', borderRadius: 99, name: 'Notch' }),
      createDeckCanvasElement('text', { x: 24, y: 185, width: 172, height: 50, text: 'Mobile view\npreview', fontSize: 18, fontWeight: 600, align: 'center', color: '#64748b' }),
    ],
  },
  {
    id: 'cmp_laptop_mockup',
    name: 'Laptop Device Mockup',
    category: 'Mockup',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 48, y: 0, width: 544, height: 332, shapeType: 'rounded', fill: '#0f172a', stroke: '#334155', strokeWidth: 2, borderRadius: 18, shadow: true, name: 'Laptop Lid' }),
      createDeckCanvasElement('shape', { x: 64, y: 16, width: 512, height: 300, shapeType: 'rounded', fill: '#ffffff', borderRadius: 6, name: 'Laptop Screen' }),
      createDeckCanvasElement('shape', { x: 0, y: 332, width: 640, height: 22, shapeType: 'rounded', fill: '#cbd5e1', stroke: '#94a3b8', strokeWidth: 1, borderRadius: 8, name: 'Laptop Base' }),
      createDeckCanvasElement('text', { x: 96, y: 148, width: 448, height: 42, text: 'Web app screenshot or live product view', fontSize: 20, fontWeight: 500, align: 'center', color: '#64748b' }),
    ],
  },
  {
    id: 'cmp_photo_collage',
    name: 'Photo Collage 2×2 Grid',
    category: 'Collage',
    builtIn: true,
    elements: [
      createDeckCanvasElement('shape', { x: 0, y: 0, width: 256, height: 172, shapeType: 'rounded', fill: '#e2e8f0', borderRadius: 12, label: 'Photo 1', color: '#475569', name: 'Collage Slot 1' }),
      createDeckCanvasElement('shape', { x: 272, y: 0, width: 256, height: 172, shapeType: 'rounded', fill: '#dbeafe', borderRadius: 12, label: 'Photo 2', color: '#1e3a8a', name: 'Collage Slot 2' }),
      createDeckCanvasElement('shape', { x: 0, y: 188, width: 256, height: 172, shapeType: 'rounded', fill: '#fef3c7', borderRadius: 12, label: 'Photo 3', color: '#78350f', name: 'Collage Slot 3' }),
      createDeckCanvasElement('shape', { x: 272, y: 188, width: 256, height: 172, shapeType: 'rounded', fill: '#dcfce7', borderRadius: 12, label: 'Photo 4', color: '#14532d', name: 'Collage Slot 4' }),
    ],
  },
];

export function loadCustomDeckComponents(): ReusableDeckComponent[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(COMPONENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((c): c is ReusableDeckComponent => Boolean(c?.id && c?.name && Array.isArray(c?.elements)))
      : [];
  } catch {
    return [];
  }
}

export function saveSelectionAsComponent(
  name: string,
  elements: DeckCanvasElement[],
  category: ReusableDeckComponent['category'] = 'Custom'
): ReusableDeckComponent[] {
  if (!elements.length) return loadCustomDeckComponents();
  const minX = Math.min(...elements.map((e) => e.x));
  const minY = Math.min(...elements.map((e) => e.y));
  const normalized = elements.map((el) => ({
    ...JSON.parse(JSON.stringify(el)),
    id: nextDeckElId('tpl_el'),
    x: Math.round(el.x - minX),
    y: Math.round(el.y - minY),
  })) as DeckCanvasElement[];
  const entry: ReusableDeckComponent = {
    id: `cmp_${Date.now().toString(36)}`,
    name: name.trim() || 'Saved Component',
    category,
    elements: normalized,
  };
  const next = [entry, ...loadCustomDeckComponents()].slice(0, 24);
  try {
    window.localStorage.setItem(COMPONENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function deleteCustomDeckComponent(id: string): ReusableDeckComponent[] {
  const next = loadCustomDeckComponents().filter((c) => c.id !== id);
  try {
    window.localStorage.setItem(COMPONENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function renameCustomDeckComponent(id: string, name: string): ReusableDeckComponent[] {
  const clean = name.trim();
  if (!clean) return loadCustomDeckComponents();
  const next = loadCustomDeckComponents().map((c) => (c.id === id ? { ...c, name: clean } : c));
  try {
    window.localStorage.setItem(COMPONENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function duplicateCustomDeckComponent(component: ReusableDeckComponent): ReusableDeckComponent[] {
  const copy: ReusableDeckComponent = {
    ...JSON.parse(JSON.stringify(component)),
    id: `cmp_${Date.now().toString(36)}`,
    name: `${component.name} (copy)`,
    builtIn: false,
    category: component.builtIn ? 'Custom' : component.category,
  };
  const next = [copy, ...loadCustomDeckComponents()].slice(0, 24);
  try {
    window.localStorage.setItem(COMPONENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function instantiateDeckComponent(
  component: ReusableDeckComponent,
  offsetX = 120,
  offsetY = 120,
  baseZ = 10
): DeckCanvasElement[] {
  const groupId = nextDeckElId('cmp_inst');
  return component.elements.map((el, i) => ({
    ...(JSON.parse(JSON.stringify(el)) as DeckCanvasElement),
    id: nextDeckElId(el.kind),
    x: el.x + offsetX,
    y: el.y + offsetY,
    zIndex: baseZ + i,
    groupId,
    name: el.name || `${component.name} ${i + 1}`,
  }));
}
