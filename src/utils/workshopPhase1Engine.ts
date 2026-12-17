import { ExcalidrawElement, Point } from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import { isStickyElement } from './huddleEngine';
import { createSmartStickyElement, WORKSHOP_STICKY_PALETTE } from './workspaceModeEngine';
import { createWorkshopTableElement } from './workshopProEngine';

// =============================================================================
// 1. BIDIRECTIONAL STICKY NOTES <-> RICH TABLE CONVERSION
// =============================================================================

const STICKY_COLOR_NAME_MAP: Record<string, string> = {
  '#FEF3C7': 'Amber',
  '#FFE066': 'Yellow',
  '#FCE7F3': 'Rose',
  '#FFCAD4': 'Pink',
  '#DBEAFE': 'Sky',
  '#BFDBFE': 'Blue',
  '#DCFCE7': 'Mint',
  '#BBF7D0': 'Green',
  '#EDE9FE': 'Violet',
  '#DDD6FE': 'Lavender',
  '#FFEDD5': 'Peach',
  '#FED7AA': 'Coral',
};

function resolveColorLabel(hex?: string): string {
  if (!hex) return 'Note';
  const upper = hex.toUpperCase();
  if (STICKY_COLOR_NAME_MAP[upper]) return STICKY_COLOR_NAME_MAP[upper];
  const paletteMatch = WORKSHOP_STICKY_PALETTE.find(
    (p) => p.lightBg.toUpperCase() === upper || p.darkBg.toUpperCase() === upper
  );
  return paletteMatch ? paletteMatch.label : upper;
}

/**
 * Converts selected sticky notes (or all board sticky notes) into a structured
 * editable Rich Table (`Idea | Theme | Author | Votes | Status`).
 */
export function convertStickiesToTableElement(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  viewportCenter: Point,
  theme: 'light' | 'dark'
): { table: ExcalidrawElement; convertedCount: number } | null {
  const active = elements.filter((el) => !el.isDeleted && !el.isHidden);
  const selectedStickies =
    selectedIds.length > 0
      ? active.filter((el) => selectedIds.includes(el.id) && isStickyElement(el))
      : [];
  const stickies =
    selectedStickies.length > 0
      ? selectedStickies
      : active.filter((el) => isStickyElement(el));

  if (stickies.length === 0) return null;

  const sorted = [...stickies].sort((a, b) => {
    const votesA = a.voteDots?.length ?? a.votes ?? 0;
    const votesB = b.voteDots?.length ?? b.votes ?? 0;
    if (votesB !== votesA) return votesB - votesA;
    if (Math.abs(a.y - b.y) > 24) return a.y - b.y;
    return a.x - b.x;
  });

  const rows: string[][] = [['Idea', 'Theme', 'Author', 'Votes', 'Status']];
  for (const st of sorted) {
    const cleanText = (st.text || 'Untitled note').replace(/\s+/g, ' ').trim();
    const votes = st.voteDots?.length ?? st.votes ?? 0;
    const author = st.authorName || st.author || st.ownerName || 'Participant';
    const themeLabel = resolveColorLabel(st.backgroundColor);
    const status = st.statusTag || (votes > 0 ? 'Prioritized' : 'Captured');
    rows.push([cleanText, themeLabel, author, String(votes), status]);
  }

  // Place table neatly to the right of the stickies or at viewport center
  let anchorX = viewportCenter.x;
  let anchorY = viewportCenter.y;
  if (sorted.length > 0) {
    const maxX = Math.max(...sorted.map((s) => getNormalizedBounds(s).maxX));
    const minY = Math.min(...sorted.map((s) => getNormalizedBounds(s).minY));
    anchorX = maxX + 340;
    anchorY = minY + Math.min(260, rows.length * 24);
  }

  const table = createWorkshopTableElement({ x: anchorX, y: anchorY }, rows, theme);
  table.name = `Stickies Table (${sorted.length} items)`;
  return { table, convertedCount: sorted.length };
}

/**
 * Explodes any selected Rich Table element into a clean grid of color-coded
 * Sticky Notes (one sticky per data row, skipping the header row when present).
 */
export function convertTableToStickyElements(
  tableEl: ExcalidrawElement,
  theme: 'light' | 'dark',
  defaultAuthor = 'Participant'
): ExcalidrawElement[] {
  const rawRows = tableEl.tableData?.rows || [];
  if (rawRows.length === 0) return [];

  const hasHeader = rawRows.length > 1;
  const headers = hasHeader ? rawRows[0].map((h) => h.trim()) : [];
  const dataRows = hasHeader ? rawRows.slice(1) : rawRows;
  const nonEmptyRows = dataRows.filter((r) => r.some((cell) => cell.trim().length > 0));
  if (nonEmptyRows.length === 0) return [];

  const tb = getNormalizedBounds(tableEl);
  const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(nonEmptyRows.length))));
  const stickyW = 196;
  const stickyH = 152;
  const gapX = 24;
  const gapY = 24;
  const startX = Math.round(tb.maxX + 64);
  const startY = Math.round(tb.minY);

  const colorIdxMap = new Map<string, number>();
  let nextColorIdx = 0;

  return nonEmptyRows.map((row, idx) => {
    const primary = (row[0] || '').trim() || `Row ${idx + 1}`;
    const secondaryParts: string[] = [];
    let author = defaultAuthor;
    let votes = 0;
    let colorKey = '';

    for (let c = 1; c < row.length; c++) {
      const val = (row[c] || '').trim();
      if (!val) continue;
      const hdr = (headers[c] || '').toLowerCase();
      if (hdr.includes('author') || hdr.includes('owner')) {
        author = val;
      } else if (hdr.includes('vote') && /^\d+$/.test(val)) {
        votes = Math.min(25, parseInt(val, 10));
      } else if (hdr.includes('theme') || hdr.includes('color') || hdr.includes('category')) {
        colorKey = val.toLowerCase();
        secondaryParts.push(val);
      } else {
        secondaryParts.push(headers[c] ? `${headers[c]}: ${val}` : val);
      }
    }

    let paletteIndex = idx % WORKSHOP_STICKY_PALETTE.length;
    if (colorKey) {
      const directMatch = WORKSHOP_STICKY_PALETTE.findIndex(
        (p) => p.label.toLowerCase() === colorKey || p.id.toLowerCase() === colorKey
      );
      if (directMatch >= 0) {
        paletteIndex = directMatch;
      } else {
        if (!colorIdxMap.has(colorKey)) {
          colorIdxMap.set(colorKey, nextColorIdx++ % WORKSHOP_STICKY_PALETTE.length);
        }
        paletteIndex = colorIdxMap.get(colorKey)!;
      }
    }

    const palette = WORKSHOP_STICKY_PALETTE[paletteIndex];
    const col = idx % cols;
    const r = Math.floor(idx / cols);
    const cx = startX + col * (stickyW + gapX) + stickyW / 2;
    const cy = startY + r * (stickyH + gapY) + stickyH / 2;

    const noteText =
      secondaryParts.length > 0 ? `${primary}\n— ${secondaryParts.join(' · ')}` : primary;

    const sticky = createSmartStickyElement(
      { x: cx, y: cy },
      theme,
      {
        colorId: palette.id,
        text: noteText,
        authorName: author,
      }
    );
    if (votes > 0) {
      sticky.votes = votes;
      sticky.voteDots = Array.from({ length: votes }, (_, vi) => `tbl_${vi}`);
    }
    return sticky;
  });
}

// =============================================================================
// 2. STOPWATCH FORMATTING & LAP CAPTURE
// =============================================================================

export interface StopwatchLap {
  id: string;
  lapNumber: number;
  elapsedSeconds: number;
  splitSeconds: number;
  label: string;
}

export function formatClockMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createStopwatchLap(
  elapsedSeconds: number,
  previousLaps: StopwatchLap[],
  customLabel?: string
): StopwatchLap {
  const prevTotal = previousLaps.length > 0 ? previousLaps[0].elapsedSeconds : 0;
  const lapNumber = previousLaps.length + 1;
  return {
    id: `lap_${Date.now()}_${lapNumber}`,
    lapNumber,
    elapsedSeconds,
    splitSeconds: Math.max(0, elapsedSeconds - prevTotal),
    label: customLabel?.trim() || `Lap ${lapNumber}`,
  };
}

// =============================================================================
// 3. RANDOM IDEA PICKER & BALANCED BREAKOUT GROUP GENERATOR
// =============================================================================

export interface RandomIdeaPickResult {
  element: ExcalidrawElement;
  snippet: string;
  poolSize: number;
}

export function pickRandomWorkshopIdea(
  elements: ExcalidrawElement[],
  options?: {
    excludeIds?: string[];
    onlyStickies?: boolean;
    colorHex?: string | null;
    rng?: () => number;
  }
): RandomIdeaPickResult | null {
  const excludeSet = new Set(options?.excludeIds || []);
  const onlyStickies = options?.onlyStickies ?? true;
  const colorFilter = options?.colorHex ? options.colorHex.toLowerCase() : null;
  const rng = options?.rng || Math.random;

  const eligible = elements.filter((el) => {
    if (el.isDeleted || el.isHidden) return false;
    if (onlyStickies) {
      if (!isStickyElement(el)) return false;
    } else if (el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw' || el.type === 'frame') {
      return false;
    }
    if (!el.text || !el.text.trim()) return false;
    if (colorFilter && (el.backgroundColor || '').toLowerCase() !== colorFilter) return false;
    return true;
  });

  if (eligible.length === 0) return null;

  const freshPool = eligible.filter((el) => !excludeSet.has(el.id));
  const pool = freshPool.length > 0 ? freshPool : eligible;
  const idx = Math.min(pool.length - 1, Math.floor(Math.max(0, rng()) * pool.length));
  const picked = pool[idx];

  return {
    element: picked,
    snippet: (picked.text || 'Untitled card').replace(/\s+/g, ' ').trim().slice(0, 120),
    poolSize: eligible.length,
  };
}

export interface BreakoutGroup {
  id: string;
  name: string;
  colorIndex: number;
  members: string[];
}

export function generateBalancedBreakoutGroups(
  rawNames: string[],
  groupCount: number,
  rng: () => number = Math.random
): BreakoutGroup[] {
  const cleaned = rawNames
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
  if (cleaned.length === 0) return [];

  const clampedGroups = Math.max(2, Math.min(8, Math.min(groupCount, cleaned.length)));
  // Fisher-Yates shuffle
  const shuffled = [...cleaned];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const groups: BreakoutGroup[] = Array.from({ length: clampedGroups }, (_, i) => ({
    id: `grp_${i + 1}`,
    name: `Breakout Group ${i + 1}`,
    colorIndex: i % WORKSHOP_STICKY_PALETTE.length,
    members: [],
  }));

  shuffled.forEach((member, idx) => {
    groups[idx % clampedGroups].members.push(member);
  });

  return groups;
}

/**
 * Spawns labeled Workshop Breakout Section frames + member sticky roster cards on canvas.
 */
export function buildBreakoutGroupCanvasElements(
  groups: BreakoutGroup[],
  center: Point,
  theme: 'light' | 'dark',
  promptTitle = 'Group Workspace'
): ExcalidrawElement[] {
  if (groups.length === 0) return [];

  const cols = Math.min(3, groups.length);
  const frameW = 360;
  const frameH = 290;
  const gapX = 36;
  const gapY = 36;
  const rowsCount = Math.ceil(groups.length / cols);
  const totalW = cols * frameW + (cols - 1) * gapX;
  const totalH = rowsCount * frameH + (rowsCount - 1) * gapY;
  const originX = Math.round(center.x - totalW / 2);
  const originY = Math.round(center.y - totalH / 2);

  const sectionBgLight = ['#F8FAFC', '#F0FDF4', '#EFF6FF', '#FDF2F8', '#FEFCE8', '#F5F3FF'];
  const sectionBgDark = ['#141923', '#0F221A', '#111B2E', '#261420', '#241F10', '#1C162E'];
  const sectionStrokes = ['#64748B', '#10B981', '#3B82F6', '#EC4899', '#F59E0B', '#8B5CF6'];

  const created: ExcalidrawElement[] = [];

  groups.forEach((grp, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const fx = originX + col * (frameW + gapX);
    const fy = originY + row * (frameH + gapY);
    const cIdx = grp.colorIndex % sectionStrokes.length;

    const frame = createExcalidrawElement({
      type: 'frame',
      x: fx,
      y: fy,
      width: frameW,
      height: frameH,
      frameName: `${grp.name} · ${grp.members.length} member${grp.members.length === 1 ? '' : 's'}`,
      frameStyle: 'section',
      backgroundColor: theme === 'dark' ? sectionBgDark[cIdx] : sectionBgLight[cIdx],
      strokeColor: sectionStrokes[cIdx],
      strokeWidth: 1.5,
      borderRadius: 18,
      roughness: 0,
    });
    created.push(frame);

    const pal = WORKSHOP_STICKY_PALETTE[grp.colorIndex % WORKSHOP_STICKY_PALETTE.length];
    const rosterSticky = createSmartStickyElement(
      { x: fx + 106, y: fy + 140 },
      theme,
      {
        colorId: pal.id,
        text: `Members\n${grp.members.map((m) => `• ${m}`).join('\n')}`,
        authorName: grp.name,
      }
    );
    rosterSticky.width = 172;
    rosterSticky.height = 170;
    created.push(rosterSticky);

    const promptSticky = createSmartStickyElement(
      { x: fx + 272, y: fy + 140 },
      theme,
      {
        colorId: WORKSHOP_STICKY_PALETTE[(grp.colorIndex + 2) % WORKSHOP_STICKY_PALETTE.length].id,
        text: `${promptTitle}\nDrop group ideas here…`,
        authorName: 'Facilitator',
      }
    );
    promptSticky.width = 148;
    promptSticky.height = 170;
    created.push(promptSticky);
  });

  return created;
}

// =============================================================================
// 4. FACILITATOR SUPER-LOCK & SECTION CURTAIN CONTAINMENT
// =============================================================================

export function canModifyElementLock(
  el: ExcalidrawElement,
  isFacilitatorMode: boolean
): boolean {
  if (!el.facilitatorLocked) return true;
  return isFacilitatorMode;
}

/**
 * Returns true if `el` sits spatially inside a collapsed (`sectionCollapsed`)
 * frame/section, so the renderer masks it under the privacy curtain.
 */
export function isElementMaskedByCollapsedSection(
  el: ExcalidrawElement,
  collapsedSections: ExcalidrawElement[]
): boolean {
  if (el.type === 'frame' || collapsedSections.length === 0) return false;
  const b = getNormalizedBounds(el);
  return collapsedSections.some((sec) => {
    if (sec.id === el.id) return false;
    const sb = getNormalizedBounds(sec);
    return (
      b.centerX >= sb.minX &&
      b.centerX <= sb.maxX &&
      b.centerY >= sb.minY &&
      b.centerY <= sb.maxY
    );
  });
}

// =============================================================================
// 5. EMPATHY MAP & ICEBREAKER CHECK-IN WIDGETS
// =============================================================================

export const WORKSHOP_ICEBREAKER_PROMPTS: string[] = [
  'What is one small win from this week you are proud of?',
  'If our product were a vehicle, what would it be today vs. next year?',
  'What is the biggest friction point you noticed recently?',
  'Drop a sticky with one bold assumption we should test this sprint.',
  'What is one thing we should STOP doing immediately?',
  'Describe your ideal customer outcome in 6 words or fewer.',
];

export function createEmpathyMapElements(
  center: Point,
  theme: 'light' | 'dark',
  personaTitle = 'Target User Persona'
): ExcalidrawElement[] {
  const w = 760;
  const h = 540;
  const x0 = Math.round(center.x - w / 2);
  const y0 = Math.round(center.y - h / 2);
  const quadW = 352;
  const quadH = 224;
  const gap = 16;

  const container = createExcalidrawElement({
    type: 'frame',
    x: x0,
    y: y0,
    width: w,
    height: h,
    frameName: `Empathy Map — ${personaTitle}`,
    frameStyle: 'section',
    backgroundColor: theme === 'dark' ? '#121620' : '#FAFAFA',
    strokeColor: theme === 'dark' ? '#334155' : '#CBD5E1',
    strokeWidth: 1.5,
    borderRadius: 20,
    roughness: 0,
  });

  const quadrants: Array<{
    title: string;
    prompt: string;
    col: number;
    row: number;
    fillLight: string;
    fillDark: string;
    stroke: string;
    stickyColor: typeof WORKSHOP_STICKY_PALETTE[number]['id'];
  }> = [
    {
      title: 'SAYS',
      prompt: 'Direct quotes & statements heard in interviews',
      col: 0,
      row: 0,
      fillLight: '#FEFCE8',
      fillDark: '#231F10',
      stroke: '#D97706',
      stickyColor: 'butter',
    },
    {
      title: 'THINKS',
      prompt: 'Internal beliefs, worries & unspoken priorities',
      col: 1,
      row: 0,
      fillLight: '#EFF6FF',
      fillDark: '#101B2D',
      stroke: '#2563EB',
      stickyColor: 'sky',
    },
    {
      title: 'DOES',
      prompt: 'Observed actions, workarounds & daily behaviors',
      col: 0,
      row: 1,
      fillLight: '#ECFDF5',
      fillDark: '#0E241C',
      stroke: '#059669',
      stickyColor: 'mint',
    },
    {
      title: 'FEELS',
      prompt: 'Emotional highs, frustrations & moments of delight',
      col: 1,
      row: 1,
      fillLight: '#FDF2F8',
      fillDark: '#291320',
      stroke: '#DB2777',
      stickyColor: 'coral',
    },
  ];

  const items: ExcalidrawElement[] = [container];

  for (const q of quadrants) {
    const qx = x0 + 20 + q.col * (quadW + gap);
    const qy = y0 + 54 + q.row * (quadH + gap);

    items.push(
      createExcalidrawElement({
        type: 'rectangle',
        x: qx,
        y: qy,
        width: quadW,
        height: quadH,
        backgroundColor: theme === 'dark' ? q.fillDark : q.fillLight,
        strokeColor: q.stroke,
        strokeWidth: 1.5,
        fillStyle: 'solid',
        roughness: 0,
        borderRadius: 14,
        fontSize: 13,
        fontWeight: 'bold',
        verticalAlign: 'top',
        textAlign: 'left',
        text: `${q.title}\n${q.prompt}`,
      })
    );

    const starterSticky = createSmartStickyElement(
      { x: qx + quadW / 2, y: qy + quadH / 2 + 24 },
      theme,
      {
        colorId: q.stickyColor,
        text: `Add ${q.title.toLowerCase()} insight…`,
        authorName: 'Facilitator',
      }
    );
    starterSticky.width = 180;
    starterSticky.height = 104;
    items.push(starterSticky);
  }

  // Center Persona Hub badge
  items.push(
    createExcalidrawElement({
      type: 'ellipse',
      x: Math.round(x0 + w / 2 - 58),
      y: Math.round(y0 + 54 + quadH + gap / 2 - 58),
      width: 116,
      height: 116,
      backgroundColor: theme === 'dark' ? '#1E293B' : '#FFFFFF',
      strokeColor: theme === 'dark' ? '#F8FAFC' : '#0F172A',
      strokeWidth: 2,
      fillStyle: 'solid',
      roughness: 0,
      shadow: 'lifted',
      fontSize: 12.5,
      fontWeight: 'bold',
      textAlign: 'center',
      verticalAlign: 'middle',
      text: personaTitle,
    })
  );

  return items;
}

export function createIcebreakerPromptElement(
  center: Point,
  theme: 'light' | 'dark',
  rng: () => number = Math.random
): ExcalidrawElement {
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * WORKSHOP_ICEBREAKER_PROMPTS.length);
  const prompt = WORKSHOP_ICEBREAKER_PROMPTS[idx];
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 180),
    y: Math.round(center.y - 68),
    width: 360,
    height: 136,
    backgroundColor: theme === 'dark' ? '#1E1B4B' : '#F5F3FF',
    strokeColor: theme === 'dark' ? '#A78BFA' : '#7C3AED',
    strokeWidth: 2,
    fillStyle: 'solid',
    roughness: 0,
    borderRadius: 16,
    shadow: 'lifted',
    fontSize: 15,
    fontWeight: 'bold',
    textAlign: 'center',
    verticalAlign: 'middle',
    text: `ICEBREAKER CHECK-IN\n${prompt}`,
    name: 'Icebreaker Prompt',
  });
}
