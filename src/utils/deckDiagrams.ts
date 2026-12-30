import { createDeckCanvasElement, nextDeckElId, type DeckCanvasElement } from './deckCanvas';

export type DeckDiagramId =
  | 'swot'
  | 'bmc'
  | 'org-chart'
  | 'venn'
  | 'pyramid'
  | 'roadmap'
  | 'process'
  | 'pricing-matrix'
  | 'decision-tree';

export interface DeckDiagramMeta {
  id: DeckDiagramId;
  label: string;
  category: 'Strategy' | 'Process' | 'Org' | 'Comparison';
  description: string;
}

export const DECK_DIAGRAM_CATALOG: DeckDiagramMeta[] = [
  { id: 'swot', label: 'SWOT Analysis', category: 'Strategy', description: 'Editable 2×2 Strengths, Weaknesses, Opportunities, and Threats grid' },
  { id: 'bmc', label: 'Business Model Canvas', category: 'Strategy', description: 'Classic 5-column value proposition, channels, and revenue blueprint' },
  { id: 'org-chart', label: 'Org Chart', category: 'Org', description: 'Executive leadership hierarchy with connectors and editable role cards' },
  { id: 'venn', label: '3-Circle Venn', category: 'Strategy', description: 'Three overlapping tinted circles for product/market/team intersections' },
  { id: 'pyramid', label: 'Pyramid Hierarchy', category: 'Strategy', description: 'Four stacked strategic priority tiers from vision to execution' },
  { id: 'roadmap', label: 'Roadmap Timeline', category: 'Process', description: 'Four quarterly milestones plotted along a crisp horizontal axis' },
  { id: 'process', label: 'Process Flow', category: 'Process', description: 'Sequential 4-step workflow with directional arrow connectors' },
  { id: 'pricing-matrix', label: 'Comparison Matrix', category: 'Comparison', description: 'Three-column tier matrix (Starter, Growth, Enterprise)' },
  { id: 'decision-tree', label: 'Decision Tree', category: 'Strategy', description: 'Branching Yes / No decision framework with outcome cards' },
];

export function buildDeckDiagramElements(
  id: DeckDiagramId,
  canvasWidth = 1280,
  canvasHeight = 720,
  baseZ = 10
): DeckCanvasElement[] {
  const groupId = nextDeckElId('diag');
  const cx = Math.round(canvasWidth / 2);
  const cy = Math.round(canvasHeight / 2);
  const out: DeckCanvasElement[] = [];
  let z = baseZ;

  const push = (el: DeckCanvasElement) => {
    out.push({ ...el, groupId, zIndex: z++ });
  };

  if (id === 'swot') {
    const startX = Math.max(40, cx - 500);
    const startY = Math.max(96, cy - 210);
    const cardW = 486;
    const cardH = 210;
    const gap = 28;
    const quads = [
      { title: 'STRENGTHS', body: '• Clear local-first speed\n• Unified 8-studio suite\n• Low switching friction', fill: '#edf7f1', border: '#b7dfc5', accent: '#166534', col: 0, row: 0 },
      { title: 'WEAKNESSES', body: '• Template depth still growing\n• Offline sync edge cases\n• Onboarding tour needed', fill: '#fdf0f1', border: '#f0c4c8', accent: '#991b1b', col: 1, row: 0 },
      { title: 'OPPORTUNITIES', body: '• AI-native slide workflows\n• Enterprise review rooms\n• Cross-studio embeds', fill: '#eef2ff', border: '#c5d0f7', accent: '#3730a3', col: 0, row: 1 },
      { title: 'THREATS', body: '• Incumbent suite bundling\n• Pricing pressure\n• Format lock-in expectations', fill: '#fdf8e8', border: '#ebd99f', accent: '#92400e', col: 1, row: 1 },
    ];
    for (const q of quads) {
      const x = startX + q.col * (cardW + gap);
      const y = startY + q.row * (cardH + gap);
      push(createDeckCanvasElement('shape', { x, y, width: cardW, height: cardH, shapeType: 'rounded', fill: q.fill, stroke: q.border, strokeWidth: 1, borderRadius: 12, name: `SWOT ${q.title}` }));
      push(createDeckCanvasElement('text', { x: x + 24, y: y + 20, width: cardW - 48, height: 28, text: q.title, fontSize: 14, fontWeight: 700, color: q.accent, letterSpacing: 0.08, name: `SWOT ${q.title} Title` }));
      push(createDeckCanvasElement('text', { x: x + 24, y: y + 58, width: cardW - 48, height: 130, text: q.body, fontSize: 18, fontWeight: 400, color: '#181a1f', lineHeight: 1.55, name: `SWOT ${q.title} Items` }));
    }
    return out;
  }

  if (id === 'bmc') {
    const startX = Math.max(36, cx - 560);
    const startY = Math.max(88, cy - 230);
    const colW = 212;
    const gap = 14;
    const blocks = [
      { title: 'Key Partners', body: '• Cloud providers\n• Design partners', x: startX, y: startY, w: colW, h: 310, fill: '#f1f5f9' },
      { title: 'Key Activities', body: '• Product R&D\n• Template curation', x: startX + (colW + gap), y: startY, w: colW, h: 148, fill: '#eef2ff' },
      { title: 'Key Resources', body: '• Canvas engine\n• Brand community', x: startX + (colW + gap), y: startY + 162, w: colW, h: 148, fill: '#eef2ff' },
      { title: 'Value Props', body: '• Fast visual work\n• AI-ready slides\n• Live rooms', x: startX + 2 * (colW + gap), y: startY, w: colW, h: 310, fill: '#fef3c7' },
      { title: 'Relationships', body: '• Self-serve onboarding\n• Team workspaces', x: startX + 3 * (colW + gap), y: startY, w: colW, h: 148, fill: '#ecfdf5' },
      { title: 'Channels', body: '• Web app & PWA\n• Partner galleries', x: startX + 3 * (colW + gap), y: startY + 162, w: colW, h: 148, fill: '#ecfdf5' },
      { title: 'Segments', body: '• Product teams\n• Educators\n• Founders', x: startX + 4 * (colW + gap), y: startY, w: colW, h: 310, fill: '#f3e8ff' },
      { title: 'Cost Structure', body: '• Compute & storage · Engineering · Marketing', x: startX, y: startY + 324, w: colW * 2.5 + gap * 1.5, h: 112, fill: '#fee2e2' },
      { title: 'Revenue Streams', body: '• Pro subscriptions · Team seats · Enterprise SSO', x: startX + colW * 2.5 + gap * 2.5, y: startY + 324, w: colW * 2.5 + gap * 1.5, h: 112, fill: '#dcfce7' },
    ];
    for (const b of blocks) {
      push(createDeckCanvasElement('shape', { x: b.x, y: b.y, width: b.w, height: b.h, shapeType: 'rounded', fill: b.fill, stroke: '#cbd5e1', strokeWidth: 1, borderRadius: 10, name: `BMC ${b.title}` }));
      push(createDeckCanvasElement('text', { x: b.x + 14, y: b.y + 12, width: b.w - 28, height: 26, text: b.title, fontSize: 15, fontWeight: 700, color: '#181a1f' }));
      push(createDeckCanvasElement('text', { x: b.x + 14, y: b.y + 42, width: b.w - 28, height: b.h - 52, text: b.body, fontSize: 15, fontWeight: 400, color: '#334155', lineHeight: 1.45 }));
    }
    return out;
  }

  if (id === 'org-chart') {
    const topY = Math.max(96, cy - 200);
    push(createDeckCanvasElement('shape', { x: cx - 125, y: topY, width: 250, height: 82, shapeType: 'rounded', fill: '#181a1f', borderRadius: 12, label: 'Chief Executive\nLeadership', color: '#ffffff', name: 'Org CEO' }));
    push(createDeckCanvasElement('shape', { x: cx - 2, y: topY + 82, width: 4, height: 64, shapeType: 'rect', fill: '#94a3b8', name: 'Org Stem' }));
    push(createDeckCanvasElement('shape', { x: cx - 340, y: topY + 144, width: 680, height: 3, shapeType: 'rect', fill: '#94a3b8', name: 'Org Crossbar' }));
    const vps = [
      { label: 'VP Product\nDesign & Roadmap', x: cx - 445, fill: '#eef2ff', stroke: '#3b4be0' },
      { label: 'VP Engineering\nPlatform & AI', x: cx - 115, fill: '#ecfdf5', stroke: '#15803d' },
      { label: 'VP Growth\nSales & Brand', x: cx + 215, fill: '#fff7ed', stroke: '#c2410c' },
    ];
    for (const vp of vps) {
      push(createDeckCanvasElement('shape', { x: vp.x + 113, y: topY + 146, width: 3, height: 36, shapeType: 'rect', fill: '#94a3b8' }));
      push(createDeckCanvasElement('shape', { x: vp.x, y: topY + 182, width: 230, height: 92, shapeType: 'rounded', fill: vp.fill, stroke: vp.stroke, strokeWidth: 2, borderRadius: 12, label: vp.label, color: '#181a1f', name: vp.label.split('\n')[0] }));
    }
    return out;
  }

  if (id === 'venn') {
    const r = 240;
    const baseY = Math.max(90, cy - 170);
    push(createDeckCanvasElement('shape', { x: cx - 210, y: baseY, width: r, height: r, shapeType: 'circle', fill: '#3b4be0', opacity: 38, borderRadius: 999, name: 'Venn Left' }));
    push(createDeckCanvasElement('shape', { x: cx - 30, y: baseY, width: r, height: r, shapeType: 'circle', fill: '#15803d', opacity: 38, borderRadius: 999, name: 'Venn Right' }));
    push(createDeckCanvasElement('shape', { x: cx - 120, y: baseY + 125, width: r, height: r, shapeType: 'circle', fill: '#d97706', opacity: 38, borderRadius: 999, name: 'Venn Bottom' }));
    push(createDeckCanvasElement('text', { x: cx - 190, y: baseY + 75, width: 140, height: 42, text: 'Desirable', fontSize: 22, fontWeight: 700, align: 'center', color: '#1e1b4b' }));
    push(createDeckCanvasElement('text', { x: cx + 52, y: baseY + 75, width: 140, height: 42, text: 'Feasible', fontSize: 22, fontWeight: 700, align: 'center', color: '#14532d' }));
    push(createDeckCanvasElement('text', { x: cx - 70, y: baseY + 260, width: 140, height: 42, text: 'Viable', fontSize: 22, fontWeight: 700, align: 'center', color: '#78350f' }));
    push(createDeckCanvasElement('text', { x: cx - 64, y: baseY + 146, width: 128, height: 34, text: 'Sweet Spot', fontSize: 16, fontWeight: 700, align: 'center', color: '#181a1f' }));
    return out;
  }

  if (id === 'pyramid') {
    const startY = Math.max(88, cy - 210);
    const tiers = [
      { label: '1. Vision & North Star', w: 280, fill: '#3b4be0', color: '#ffffff' },
      { label: '2. Strategic Pillars', w: 460, fill: '#4f46e5', color: '#ffffff' },
      { label: '3. Quarterly Initiatives', w: 660, fill: '#c7d2fe', color: '#1e1b4b' },
      { label: '4. Daily Execution & Metrics', w: 860, fill: '#e0e7ff', color: '#1e1b4b' },
    ];
    tiers.forEach((t, i) => {
      push(createDeckCanvasElement('shape', { x: cx - t.w / 2, y: startY + i * 102, width: t.w, height: 88, shapeType: 'rounded', fill: t.fill, borderRadius: 10, label: t.label, color: t.color, name: `Pyramid Tier ${i + 1}` }));
    });
    return out;
  }

  if (id === 'roadmap') {
    const startX = Math.max(70, cx - 510);
    const axisY = cy + 8;
    push(createDeckCanvasElement('shape', { x: startX, y: axisY, width: 1020, height: 6, shapeType: 'rounded', fill: '#181a1f', borderRadius: 99, name: 'Roadmap Axis' }));
    const quarters = [
      { q: 'Q1', title: 'Discovery', desc: 'Research & specs', color: '#3b4be0' },
      { q: 'Q2', title: 'Foundation', desc: 'Core editor & API', color: '#15803d' },
      { q: 'Q3', title: 'Beta Launch', desc: 'Pilot teams live', color: '#b45309' },
      { q: 'Q4', title: 'Scale', desc: 'Enterprise rollout', color: '#be123c' },
    ];
    quarters.forEach((m, i) => {
      const x = startX + 70 + i * 255;
      push(createDeckCanvasElement('shape', { x: x + 46, y: axisY - 19, width: 44, height: 44, shapeType: 'circle', fill: m.color, label: m.q, color: '#ffffff', name: `Milestone ${m.q}` }));
      const cardY = i % 2 === 0 ? axisY - 165 : axisY + 46;
      push(createDeckCanvasElement('shape', { x: x - 20, y: cardY, width: 185, height: 112, shapeType: 'rounded', fill: '#f8fafc', stroke: m.color, strokeWidth: 1.5, borderRadius: 12, name: `${m.q} Card` }));
      push(createDeckCanvasElement('text', { x: x - 4, y: cardY + 18, width: 155, height: 30, text: m.title, fontSize: 21, fontWeight: 700, color: '#181a1f' }));
      push(createDeckCanvasElement('text', { x: x - 4, y: cardY + 54, width: 155, height: 42, text: m.desc, fontSize: 16, fontWeight: 400, color: '#475569' }));
    });
    return out;
  }

  if (id === 'process') {
    const startX = Math.max(56, cx - 530);
    const y = cy - 90;
    const steps = [
      { n: '01', title: 'Plan', desc: 'Define audience & goal', fill: '#eef2ff', stroke: '#3b4be0' },
      { n: '02', title: 'Draft', desc: 'Structure outline & flow', fill: '#ecfdf5', stroke: '#15803d' },
      { n: '03', title: 'Design', desc: 'Polish visuals & charts', fill: '#fef3c7', stroke: '#b45309' },
      { n: '04', title: 'Present', desc: 'Deliver live with Q&A', fill: '#fce7f3', stroke: '#be185d' },
    ];
    steps.forEach((st, i) => {
      const x = startX + i * 276;
      push(createDeckCanvasElement('shape', { x, y, width: 224, height: 180, shapeType: 'rounded', fill: st.fill, stroke: st.stroke, strokeWidth: 1.8, borderRadius: 14, name: `Step ${st.n}` }));
      push(createDeckCanvasElement('text', { x: x + 20, y: y + 20, width: 80, height: 28, text: st.n, fontSize: 16, fontWeight: 700, color: st.stroke }));
      push(createDeckCanvasElement('text', { x: x + 20, y: y + 54, width: 184, height: 36, text: st.title, fontSize: 28, fontWeight: 700, color: '#181a1f' }));
      push(createDeckCanvasElement('text', { x: x + 20, y: y + 102, width: 184, height: 58, text: st.desc, fontSize: 17, fontWeight: 400, color: '#334155', lineHeight: 1.35 }));
      if (i < steps.length - 1) {
        push(createDeckCanvasElement('shape', { x: x + 228, y: y + 76, width: 44, height: 26, shapeType: 'arrow', stroke: '#64748b', strokeWidth: 3, fill: '#64748b' }));
      }
    });
    return out;
  }

  if (id === 'decision-tree') {
    const topY = Math.max(84, cy - 220);
    push(createDeckCanvasElement('shape', { x: cx - 150, y: topY, width: 300, height: 84, shapeType: 'diamond', fill: '#eef2ff', stroke: '#3b4be0', strokeWidth: 2, label: 'Meets target\nROI?', color: '#1e1b4b', name: 'Decision Root' }));
    push(createDeckCanvasElement('shape', { x: cx - 260, y: topY + 110, width: 220, height: 3, shapeType: 'rect', fill: '#15803d', name: 'Yes Branch' }));
    push(createDeckCanvasElement('shape', { x: cx + 40, y: topY + 110, width: 220, height: 3, shapeType: 'rect', fill: '#b91c1c', name: 'No Branch' }));
    push(createDeckCanvasElement('text', { x: cx - 210, y: topY + 80, width: 64, height: 24, text: 'YES', fontSize: 13, fontWeight: 700, color: '#15803d', align: 'center' }));
    push(createDeckCanvasElement('text', { x: cx + 146, y: topY + 80, width: 64, height: 24, text: 'NO', fontSize: 13, fontWeight: 700, color: '#b91c1c', align: 'center' }));
    push(createDeckCanvasElement('shape', { x: cx - 390, y: topY + 140, width: 260, height: 100, shapeType: 'rounded', fill: '#dcfce7', stroke: '#15803d', strokeWidth: 1.8, borderRadius: 12, label: 'Proceed to Pilot\nAllocate Q2 budget', color: '#14532d', name: 'Yes Outcome' }));
    push(createDeckCanvasElement('shape', { x: cx + 130, y: topY + 140, width: 260, height: 100, shapeType: 'rounded', fill: '#fee2e2', stroke: '#b91c1c', strokeWidth: 1.8, borderRadius: 12, label: 'Refine Scope\nRe-evaluate in 30 days', color: '#7f1d1d', name: 'No Outcome' }));
    push(createDeckCanvasElement('shape', { x: cx - 262, y: topY + 240, width: 3, height: 42, shapeType: 'rect', fill: '#15803d' }));
    push(createDeckCanvasElement('shape', { x: cx - 390, y: topY + 282, width: 260, height: 78, shapeType: 'rounded', fill: '#f8fafc', stroke: '#cbd5e1', strokeWidth: 1.5, borderRadius: 10, label: 'Measure weekly adoption', color: '#181a1f', name: 'Next Step' }));
    return out;
  }

  // pricing-matrix
  const startX = Math.max(56, cx - 505);
  const y = Math.max(96, cy - 200);
  const tiers = [
    { name: 'Starter', price: '$0', desc: '• Solo creators\n• 3 active decks\n• PNG & PDF export', fill: '#f8fafc', stroke: '#cbd5e1', badge: false },
    { name: 'Pro Team', price: '$18 / seat', desc: '• Unlimited decks\n• Live Q&A & polls\n• Custom brand kits', fill: '#eef2ff', stroke: '#3b4be0', badge: true },
    { name: 'Enterprise', price: 'Custom', desc: '• SSO & SAML\n• Audit logs\n• Dedicated support', fill: '#f8fafc', stroke: '#cbd5e1', badge: false },
  ];
  tiers.forEach((tier, i) => {
    const x = startX + i * 348;
    push(createDeckCanvasElement('shape', { x, y, width: 318, height: 390, shapeType: 'rounded', fill: tier.fill, stroke: tier.stroke, strokeWidth: tier.badge ? 2.5 : 1.5, borderRadius: 16, name: `Tier ${tier.name}` }));
    push(createDeckCanvasElement('text', { x: x + 28, y: y + 28, width: 262, height: 34, text: tier.name, fontSize: 22, fontWeight: 700, color: tier.badge ? '#3b4be0' : '#181a1f' }));
    push(createDeckCanvasElement('text', { x: x + 28, y: y + 76, width: 262, height: 54, text: tier.price, fontSize: 38, fontWeight: 700, color: '#181a1f' }));
    push(createDeckCanvasElement('text', { x: x + 28, y: y + 158, width: 262, height: 196, text: tier.desc, fontSize: 20, fontWeight: 400, color: '#334155', lineHeight: 1.7 }));
  });
  return out;
}

/**
 * Smart Auto-Layout Diagram expansion:
 * Adds a sibling card/step/role to an existing Process Flow, Roadmap, Org Chart, or Pyramid group
 * and evenly re-spaces all sibling cards + arrows/connectors within canvas margins.
 */
export function addNodeToDiagramGroup(
  elements: DeckCanvasElement[],
  groupId: string,
  canvasWidth = 1280,
  canvasHeight = 720
): { elements: DeckCanvasElement[]; addedId: string | null; kind: string | null } {
  const members = elements.filter((e) => e.groupId === groupId);
  if (members.length === 0) return { elements, addedId: null, kind: null };

  const others = elements.filter((e) => e.groupId !== groupId);
  const maxZ = Math.max(...elements.map((e) => e.zIndex ?? 0), 1);

  // Detect Process Flow ("Step 01", "Step 02", ...)
  const processCards = members
    .filter((m) => m.kind === 'shape' && /^Step \d+/i.test(m.name || ''))
    .sort((a, b) => a.x - b.x);
  if (processCards.length >= 2) {
    const nextIdx = processCards.length + 1;
    const totalN = nextIdx;
    const margin = 48;
    const gap = Math.max(24, Math.min(48, Math.round(canvasWidth * 0.032)));
    const arrowW = Math.max(18, gap - 6);
    const cardW = Math.max(116, Math.floor((canvasWidth - margin * 2 - gap * (totalN - 1)) / totalN));
    const cardH = processCards[0].height || 180;
    const y = processCards[0].y;
    const palette = [
      { fill: '#eef2ff', stroke: '#3b4be0' },
      { fill: '#ecfdf5', stroke: '#15803d' },
      { fill: '#fef3c7', stroke: '#b45309' },
      { fill: '#fce7f3', stroke: '#be185d' },
      { fill: '#e0f2fe', stroke: '#0369a1' },
    ];
    const tone = palette[(nextIdx - 1) % palette.length];
    const rebuilt: DeckCanvasElement[] = [];
    let addedId = '';
    for (let i = 0; i < totalN; i++) {
      const x = margin + i * (cardW + gap);
      const oldCard = processCards[i];
      if (oldCard) {
        rebuilt.push({ ...oldCard, x, width: cardW, zIndex: maxZ + i * 4 });
        const innerTexts = members
          .filter((m) => m.kind === 'text' && m.x >= oldCard.x && m.x <= oldCard.x + oldCard.width && m.y >= oldCard.y && m.y <= oldCard.y + oldCard.height)
          .sort((a, b) => a.y - b.y);
        innerTexts.forEach((t, ti) => {
          rebuilt.push({ ...t, x: x + 16, width: Math.max(60, cardW - 32), zIndex: maxZ + i * 4 + 1 + ti });
        });
      } else {
        const newCard = createDeckCanvasElement('shape', {
          x,
          y,
          width: cardW,
          height: cardH,
          shapeType: 'rounded',
          fill: tone.fill,
          stroke: tone.stroke,
          strokeWidth: 1.8,
          borderRadius: 14,
          name: `Step ${String(nextIdx).padStart(2, '0')}`,
          groupId,
          zIndex: maxZ + i * 4,
        });
        addedId = newCard.id;
        rebuilt.push(newCard);
        rebuilt.push(
          createDeckCanvasElement('text', {
            x: x + 16, y: y + 20, width: Math.max(60, cardW - 32), height: 28,
            text: String(nextIdx).padStart(2, '0'), fontSize: 16, fontWeight: 700, color: tone.stroke, groupId, zIndex: maxZ + i * 4 + 1,
          }),
          createDeckCanvasElement('text', {
            x: x + 16, y: y + 54, width: Math.max(60, cardW - 32), height: 34,
            text: 'Next step', fontSize: 22, fontWeight: 700, color: '#181a1f', groupId, zIndex: maxZ + i * 4 + 2,
          }),
          createDeckCanvasElement('text', {
            x: x + 16, y: y + 98, width: Math.max(60, cardW - 32), height: 56,
            text: 'Edit description', fontSize: 15, fontWeight: 400, color: '#334155', lineHeight: 1.35, groupId, zIndex: maxZ + i * 4 + 3,
          })
        );
      }
      if (i < totalN - 1) {
        rebuilt.push(
          createDeckCanvasElement('shape', {
            x: x + cardW + 3, y: y + Math.round(cardH / 2 - 13), width: arrowW, height: 26,
            shapeType: 'arrow', stroke: '#64748b', strokeWidth: 3, fill: '#64748b', groupId, zIndex: maxZ + i * 4 + 3,
          })
        );
      }
    }
    return { elements: [...others, ...rebuilt], addedId, kind: 'process' };
  }

  // Detect Roadmap ("Milestone Q1", ...)
  const milestones = members
    .filter((m) => m.kind === 'shape' && /^Milestone /i.test(m.name || ''))
    .sort((a, b) => a.x - b.x);
  if (milestones.length >= 2) {
    const axis = members.find((m) => m.name === 'Roadmap Axis');
    const axisY = axis ? axis.y : Math.round(canvasHeight / 2);
    const totalN = milestones.length + 1;
    const startX = 72;
    const spanW = Math.max(600, canvasWidth - startX * 2);
    const stepX = Math.floor(spanW / totalN);
    const newQ = `Q${totalN}`;
    const cardColors = ['#3b4be0', '#15803d', '#b45309', '#be123c', '#0284c7', '#7c3aed'];
    const color = cardColors[(totalN - 1) % cardColors.length];
    const lastIdx = totalN - 1;
    const dotX = startX + Math.round(stepX * lastIdx + stepX / 2 - 22);
    const cardY = lastIdx % 2 === 0 ? axisY - 165 : axisY + 46;
    const newDot = createDeckCanvasElement('shape', {
      x: dotX, y: axisY - 19, width: 44, height: 44, shapeType: 'circle', fill: color, label: newQ, color: '#ffffff', name: `Milestone ${newQ}`, groupId, zIndex: maxZ + 1,
    });
    const cardW = Math.max(132, Math.min(185, stepX - 20));
    const cardX = Math.max(24, Math.min(canvasWidth - cardW - 24, dotX + 22 - Math.round(cardW / 2)));
    const newCard = createDeckCanvasElement('shape', {
      x: cardX, y: cardY, width: cardW, height: 112, shapeType: 'rounded', fill: '#f8fafc', stroke: color, strokeWidth: 1.5, borderRadius: 12, name: `${newQ} Card`, groupId, zIndex: maxZ + 2,
    });
    const relocated = members.map((m) => {
      if (m.name === 'Roadmap Axis') return { ...m, x: startX, width: spanW };
      const mi = milestones.findIndex((ms) => ms.id === m.id);
      if (mi >= 0) return { ...m, x: startX + Math.round(stepX * mi + stepX / 2 - 22) };
      const cardMatch = m.name?.match(/^Q(\d+) Card$/);
      if (cardMatch) {
        const ci = Math.max(0, Number(cardMatch[1]) - 1);
        const cxPos = startX + Math.round(stepX * ci + stepX / 2 - cardW / 2);
        return { ...m, x: Math.max(24, Math.min(canvasWidth - cardW - 24, cxPos)), width: cardW };
      }
      return m;
    });
    return {
      elements: [
        ...others,
        ...relocated,
        newDot,
        newCard,
        createDeckCanvasElement('text', { x: cardX + 12, y: cardY + 18, width: cardW - 24, height: 30, text: `Phase ${totalN}`, fontSize: 19, fontWeight: 700, color: '#181a1f', groupId, zIndex: maxZ + 3 }),
        createDeckCanvasElement('text', { x: cardX + 12, y: cardY + 54, width: cardW - 24, height: 40, text: 'Key milestone', fontSize: 14, fontWeight: 400, color: '#475569', groupId, zIndex: maxZ + 4 }),
      ],
      addedId: newCard.id,
      kind: 'roadmap',
    };
  }

  // Fallback for Pyramid tiers or generic grouped cards: append a neatly spaced sibling below/right
  const maxBottom = Math.max(...members.map((m) => m.y + m.height));
  const ref = members.find((m) => m.kind === 'shape') || members[0];
  const nextX = Math.min(canvasWidth - ref.width - 24, Math.max(24, ref.x + 24));
  const nextY = Math.min(canvasHeight - ref.height - 24, Math.max(24, maxBottom + 16));
  const added = createDeckCanvasElement('shape', {
    ...structuredClone(ref),
    id: undefined,
    name: `${ref.name || 'Item'} +`,
    x: nextX,
    y: nextY,
    label: 'New node',
    groupId,
    zIndex: maxZ + 1,
  });
  return { elements: [...elements, added], addedId: added.id, kind: 'group' };
}
