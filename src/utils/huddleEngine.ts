/**
 * Calque Huddle Domain Engine (Workshop & Facilitation Parity)
 *
 * Core pure functions supporting:
 * - Bulk Sticky CSV / multi-line parser & auto-grid layout
 * - Magic Sort & cluster engine (by color, author, tag, vote count)
 * - Smart 2×2 snap & affinity quadrant classifier (Impact/Effort, Eisenhower, SWOT)
 * - Cursor Chat ephemeral message lifecycle & pruning
 * - Facilitator-only protected locking rules
 * - Long-form workshop doc card element generator
 * - Alignment Scale spectrum widget generator
 * - Icebreaker question card generator
 */

import { DotVotingSession, ExcalidrawElement, ShapeVariant } from '../types/excalidraw';

export function isStickyElement(
  el: Pick<ExcalidrawElement, 'type' | 'shapeVariant'> | null | undefined
): boolean {
  return Boolean(el && (el.type === 'sticky' || el.shapeVariant === 'sticky'));
}

export function getVisibleVoteCount(
  el: Pick<ExcalidrawElement, 'id' | 'votes' | 'voteDots'>,
  votingSession?: Pick<DotVotingSession, 'blindMode' | 'showWinners' | 'myVotesByElement'>
): number {
  if (votingSession?.blindMode && !votingSession.showWinners) {
    return votingSession.myVotesByElement?.[el.id] ?? 0;
  }
  return el.voteDots?.length ?? el.votes ?? 0;
}

export interface BulkStickyOptions {
  originX?: number;
  originY?: number;
  columns?: number;
  cardWidth?: number;
  cardHeight?: number;
  gapX?: number;
  gapY?: number;
  defaultColor?: string;
  author?: string;
  addJitter?: boolean;
}

export const HUDDLE_STICKY_COLORS = [
  '#fef08a', // classic yellow
  '#bbf7d0', // mint green
  '#bfdbfe', // sky blue
  '#fbcfe8', // pink
  '#fed7aa', // orange
  '#e9d5ff', // lavender
];

export const HUDDLE_STICKY_COLOR_LABELS: Record<string, string> = {
  '#fef08a': 'Sunny Yellow',
  '#bbf7d0': 'Mint Green',
  '#bfdbfe': 'Sky Blue',
  '#fbcfe8': 'Warm Coral',
  '#fed7aa': 'Peach Amber',
  '#e9d5ff': 'Soft Lavender',
};

/**
 * Parses multi-line text or spreadsheet TSV/CSV rows into an organized wall of sticky note elements
 */
export function parseBulkStickies(
  rawInput: string,
  options?: BulkStickyOptions
): ExcalidrawElement[] {
  const originX = options?.originX ?? 100;
  const originY = options?.originY ?? 100;
  const columns = options?.columns ?? 4;
  const cardWidth = options?.cardWidth ?? 180;
  const cardHeight = options?.cardHeight ?? 180;
  const gapX = options?.gapX ?? 24;
  const gapY = options?.gapY ?? 24;
  const explicitColor =
    options?.defaultColor && options.defaultColor !== 'rainbow'
      ? options.defaultColor
      : null;
  const author = options?.author || 'Facilitator';
  const addJitter = options?.addJitter ?? true;

  // Split lines and clean
  const lines = rawInput
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const elements: ExcalidrawElement[] = [];

  lines.forEach((line, index) => {
    // If line has tab or comma separation, pick main cell
    const text = line.includes('\t')
      ? line.split('\t')[0].trim()
      : line.startsWith('"') && line.includes('","')
      ? line.split('","')[0].replace(/^"/, '').trim()
      : line;

    const col = index % columns;
    const row = Math.floor(index / columns);

    const x = originX + col * (cardWidth + gapX);
    const y = originY + row * (cardHeight + gapY);

    // Subtle organic angle between -1.5 and +1.5 degrees
    const angle = addJitter ? ((index % 5) - 2) * 0.015 : 0;
    const color =
      explicitColor ||
      HUDDLE_STICKY_COLORS[index % HUDDLE_STICKY_COLORS.length] ||
      '#fef08a';
    const id = `sticky_bulk_${Date.now()}_${index}`;

    elements.push({
      id,
      type: 'rectangle',
      x,
      y,
      width: cardWidth,
      height: cardHeight,
      angle,
      strokeColor: color,
      backgroundColor: color,
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      seed: 1000 + index,
      version: 1,
      isDeleted: false,
      shapeVariant: 'sticky',
      text,
      fontSize: 16,
      fontFamily: 2,
      textAlign: 'center',
      verticalAlign: 'middle',
      textColor: '#0f172a',
      author,
      shadow: 'subtle',
      votes: 0,
    });
  });

  return elements;
}

/**
 * Sorts and clusters sticky notes cleanly into grouped columns by color, author, tag, or vote count
 */
export function magicSortStickies(
  stickies: ExcalidrawElement[],
  criterion: 'color' | 'author' | 'tag' | 'votes',
  options?: { originX?: number; originY?: number; colWidth?: number; gapX?: number; gapY?: number }
): { updatedStickies: ExcalidrawElement[]; headers: ExcalidrawElement[] } {
  const originX = options?.originX ?? 100;
  const originY = options?.originY ?? 100;
  const colWidth = options?.colWidth ?? 200;
  const gapX = options?.gapX ?? 40;
  const gapY = options?.gapY ?? 20;

  // Group items by criterion
  const groups = new Map<string, ExcalidrawElement[]>();

  for (const item of stickies) {
    let key = 'Other';
    if (criterion === 'color') {
      key = (item.backgroundColor || '#fef08a').toLowerCase();
    } else if (criterion === 'author') {
      key = (item.author || item.authorName || 'Anonymous').trim();
    } else if (criterion === 'votes') {
      const count = item.voteDots?.length ?? (typeof item.votes === 'number' ? item.votes : 0);
      key = count >= 3 ? 'Top Voted (3+)' : count > 0 ? `${count} Vote${count === 1 ? '' : 's'}` : 'Unvoted';
    } else if (criterion === 'tag') {
      const match = (item.text || '').match(/#([a-zA-Z0-9_-]+)/);
      key = match ? `#${match[1].toLowerCase()}` : 'Untagged';
    }

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(item);
  }

  const updatedStickies: ExcalidrawElement[] = [];
  const headers: ExcalidrawElement[] = [];

  let colIdx = 0;
  let cursorX = originX;
  for (const [groupName, groupItems] of groups.entries()) {
    const effectiveColWidth = Math.max(
      colWidth,
      ...groupItems.map((it) => Math.ceil(it.width || 0))
    );
    const colX = cursorX;
    let curY = originY;

    // Create a group header banner element
    const headerId = `magic_hdr_${Date.now()}_${colIdx}`;
    headers.push({
      id: headerId,
      type: 'text',
      x: colX,
      y: curY,
      width: effectiveColWidth,
      height: 32,
      angle: 0,
      strokeColor: '#0f172a',
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      seed: 2000 + colIdx,
      version: 1,
      isDeleted: false,
      text: `${groupName.toUpperCase()} (${groupItems.length})`,
      fontSize: 13,
      fontFamily: 2,
      fontWeight: 'bold',
      textAlign: 'left',
      verticalAlign: 'middle',
      textColor: '#475569',
    });

    curY += 44;

    for (const item of groupItems) {
      updatedStickies.push({
        ...item,
        x: colX,
        y: curY,
        angle: 0, // straighten when sorted
        version: (item.version || 1) + 1,
      });
      curY += (item.height || 180) + gapY;
    }

    cursorX += effectiveColWidth + gapX;
    colIdx++;
  }

  return { updatedStickies, headers };
}

// ==========================================
// 3. SMART 2X2 SNAP & AFFINITY QUADRANT ENGINE
// ==========================================

export type MatrixType = 'impact-effort' | 'urgent-important' | 'swot';

export interface MatrixQuadrantResult {
  quadrantKey: string;
  quadrantLabel: string;
  badgeColor: string;
  snapX: number;
  snapY: number;
}

export function classifyStickyIn2x2Quadrant(
  sticky: { x: number; y: number; width: number; height: number },
  matrix: { x: number; y: number; width: number; height: number; type: MatrixType }
): MatrixQuadrantResult {
  const centerX = sticky.x + sticky.width / 2;
  const centerY = sticky.y + sticky.height / 2;
  const matrixMidX = matrix.x + matrix.width / 2;
  const matrixMidY = matrix.y + matrix.height / 2;

  const isLeft = centerX < matrixMidX;
  const isTop = centerY < matrixMidY;

  let quadrantKey = '';
  let quadrantLabel = '';
  let badgeColor = '#16a34a';

  if (matrix.type === 'impact-effort') {
    // Top-Left: High Impact, Low Effort -> Quick Win
    // Top-Right: High Impact, High Effort -> Major Bet
    // Bottom-Left: Low Impact, Low Effort -> Fill-In
    // Bottom-Right: Low Impact, High Effort -> Avoid / Thankless
    if (isTop && isLeft) {
      quadrantKey = 'quick-win';
      quadrantLabel = 'Quick Win';
      badgeColor = '#16a34a'; // green
    } else if (isTop && !isLeft) {
      quadrantKey = 'major-bet';
      quadrantLabel = 'Major Bet';
      badgeColor = '#2563eb'; // blue
    } else if (!isTop && isLeft) {
      quadrantKey = 'fill-in';
      quadrantLabel = 'Fill-In';
      badgeColor = '#d97706'; // amber
    } else {
      quadrantKey = 'avoid';
      quadrantLabel = 'Avoid';
      badgeColor = '#dc2626'; // red
    }
  } else if (matrix.type === 'urgent-important') {
    // Eisenhower Matrix: Top-Left: Urgent & Important (Do First), Top-Right: Not Urgent & Important (Schedule)
    // Bottom-Left: Urgent & Not Important (Delegate), Bottom-Right: Not Urgent & Not Important (Don't Do)
    if (isTop && isLeft) {
      quadrantKey = 'do-first';
      quadrantLabel = 'Do First';
      badgeColor = '#dc2626';
    } else if (isTop && !isLeft) {
      quadrantKey = 'schedule';
      quadrantLabel = 'Schedule';
      badgeColor = '#2563eb';
    } else if (!isTop && isLeft) {
      quadrantKey = 'delegate';
      quadrantLabel = 'Delegate';
      badgeColor = '#d97706';
    } else {
      quadrantKey = 'dont-do';
      quadrantLabel = "Don't Do";
      badgeColor = '#64748b';
    }
  } else {
    // SWOT
    if (isTop && isLeft) {
      quadrantKey = 'strengths';
      quadrantLabel = 'Strengths';
      badgeColor = '#16a34a';
    } else if (isTop && !isLeft) {
      quadrantKey = 'weaknesses';
      quadrantLabel = 'Weaknesses';
      badgeColor = '#dc2626';
    } else if (!isTop && isLeft) {
      quadrantKey = 'opportunities';
      quadrantLabel = 'Opportunities';
      badgeColor = '#2563eb';
    } else {
      quadrantKey = 'threats';
      quadrantLabel = 'Threats';
      badgeColor = '#d97706';
    }
  }

  // Calculate snap target (center of quadrant)
  const targetX = isLeft
    ? matrix.x + matrix.width / 4 - sticky.width / 2
    : matrix.x + (3 * matrix.width) / 4 - sticky.width / 2;
  const targetY = isTop
    ? matrix.y + matrix.height / 4 - sticky.height / 2
    : matrix.y + (3 * matrix.height) / 4 - sticky.height / 2;

  return {
    quadrantKey,
    quadrantLabel,
    badgeColor,
    snapX: Math.round(targetX),
    snapY: Math.round(targetY),
  };
}

export function computeBoxOverlapRatio(
  sticky: { x: number; y: number; width: number; height: number },
  box: { x: number; y: number; width: number; height: number }
): number {
  const sw = Math.max(1, sticky.width);
  const sh = Math.max(1, sticky.height);
  const interW = Math.max(0, Math.min(sticky.x + sw, box.x + box.width) - Math.max(sticky.x, box.x));
  const interH = Math.max(0, Math.min(sticky.y + sh, box.y + box.height) - Math.max(sticky.y, box.y));
  return (interW * interH) / (sw * sh);
}

export function isElementInBoxCenterOrOverlap(
  sticky: { x: number; y: number; width: number; height: number },
  box: { x: number; y: number; width: number; height: number },
  minOverlapRatio = 0.5
): boolean {
  const cx = sticky.x + sticky.width / 2;
  const cy = sticky.y + sticky.height / 2;
  const centerInside =
    cx >= box.x && cx <= box.x + box.width && cy >= box.y && cy <= box.y + box.height;
  if (centerInside) return true;
  return computeBoxOverlapRatio(sticky, box) >= minOverlapRatio;
}

export function compute2x2QuadrantCounts(
  matrixCells: ExcalidrawElement[],
  cardItems: ExcalidrawElement[]
): Map<string, number>;
export function compute2x2QuadrantCounts(
  stickies: ExcalidrawElement[],
  matrix: { x: number; y: number; width: number; height: number; type: MatrixType }
): Record<string, number>;
export function compute2x2QuadrantCounts(
  firstArg: ExcalidrawElement[],
  secondArg:
    | ExcalidrawElement[]
    | { x: number; y: number; width: number; height: number; type: MatrixType }
): Map<string, number> | Record<string, number> {
  if (Array.isArray(secondArg)) {
    const matrixCells = firstArg;
    const cardItems = secondArg;
    const cellCounts = new Map<string, number>();
    for (const cell of matrixCells) {
      cellCounts.set(cell.id, 0);
    }

    for (const card of cardItems) {
      if (card.isDeleted) continue;
      if (
        card.shapeVariant === 'matrix-2x2' ||
        card.type === 'frame' ||
        card.type === 'arrow' ||
        card.type === 'line'
      ) {
        continue;
      }

      const cx = card.x + card.width / 2;
      const cy = card.y + card.height / 2;
      let matchedCell = matrixCells.find(
        (cell) =>
          cx >= cell.x &&
          cx <= cell.x + cell.width &&
          cy >= cell.y &&
          cy <= cell.y + cell.height
      );

      if (!matchedCell) {
        let bestRatio = 0;
        for (const cell of matrixCells) {
          const ratio = computeBoxOverlapRatio(card, cell);
          if (ratio >= 0.5 && ratio > bestRatio) {
            bestRatio = ratio;
            matchedCell = cell;
          }
        }
      }

      if (matchedCell) {
        cellCounts.set(matchedCell.id, (cellCounts.get(matchedCell.id) || 0) + 1);
      }
    }

    return cellCounts;
  }

  const stickies = firstArg;
  const matrix = secondArg;
  const counts: Record<string, number> = {};

  for (const s of stickies) {
    if (s.isDeleted) continue;
    if (
      s.shapeVariant === 'matrix-2x2' ||
      s.type === 'frame' ||
      s.type === 'arrow' ||
      s.type === 'line'
    ) {
      continue;
    }
    if (isElementInBoxCenterOrOverlap(s, matrix, 0.5)) {
      const res = classifyStickyIn2x2Quadrant(s, matrix);
      counts[res.quadrantKey] = (counts[res.quadrantKey] || 0) + 1;
    }
  }

  return counts;
}

// ==========================================
// 4. CURSOR CHAT EPHEMERAL MESSAGES
// ==========================================

export interface CursorChatBubble {
  id: string;
  userId: string;
  userName: string;
  userColor: string;
  message: string;
  x: number;
  y: number;
  createdAt: number;
  expiresAt: number;
}

export function createCursorChatBubble(
  sender: { id: string; name: string; color: string },
  message: string,
  x: number,
  y: number,
  durationMs = 6000
): CursorChatBubble {
  const now = Date.now();
  return {
    id: `chat_${sender.id}_${now}`,
    userId: sender.id,
    userName: sender.name,
    userColor: sender.color,
    message,
    x,
    y,
    createdAt: now,
    expiresAt: now + durationMs,
  };
}

export function pruneExpiredCursorChats(
  bubbles: CursorChatBubble[],
  now = Date.now()
): CursorChatBubble[] {
  return bubbles.filter((b) => b.expiresAt > now);
}

// ==========================================
// 5. FACILITATOR PROTECTED LOCKING
// ==========================================

export interface HuddleUserRole {
  id: string;
  name: string;
  isFacilitator?: boolean;
  isOwner?: boolean;
}

export function canUserUnlockElement(
  element: ExcalidrawElement,
  user: HuddleUserRole
): boolean {
  if (!element.isLocked && !element.locked) return true;
  // If facilitator-locked, only a facilitator or owner can unlock
  if ((element as any).facilitatorLocked) {
    return Boolean(user.isFacilitator || user.isOwner);
  }
  // Standard lock can be unlocked by any participant
  return true;
}

export function setFacilitatorLock(
  element: ExcalidrawElement,
  locked: boolean,
  user: HuddleUserRole
): ExcalidrawElement | null {
  if (!user.isFacilitator && !user.isOwner) {
    return null; // unauthorized
  }
  return {
    ...element,
    isLocked: locked,
    facilitatorLocked: locked,
  } as any;
}

// ==========================================
// 6. WORKSHOP DOC & ALIGNMENT WIDGETS
// ==========================================

export function createWorkshopDocElement(
  center: { x: number; y: number },
  title = 'Workshop Brief',
  initialMarkdown?: string
): ExcalidrawElement {
  const width = 380;
  const height = 440;
  const defaultMd =
    initialMarkdown ||
    `# ${title}\n\n## Objective\nDocument problem statement and goals for this workshop.\n\n- Key Stakeholders\n- Primary Constraints\n- Next Actions\n`;

  return {
    id: `doc_${Date.now()}`,
    type: 'rectangle',
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
    width,
    height,
    angle: 0,
    strokeColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: true,
    borderRadius: 8,
    seed: 3000,
    version: 1,
    isDeleted: false,
    shapeVariant: 'workshop-doc' as ShapeVariant,
    name: title,
    text: defaultMd,
    fontSize: 13,
    fontFamily: 2,
    textAlign: 'left',
    verticalAlign: 'top',
    textColor: '#0f172a',
    shadow: 'subtle',
  };
}

export function createAlignmentScaleElement(
  center: { x: number; y: number },
  prompt = 'How aligned are we on this direction?',
  minLabel = 'Strongly Disagree (1)',
  maxLabel = 'Strongly Agree (5)'
): ExcalidrawElement[] {
  const width = 560;
  const startX = Math.round(center.x - width / 2);
  const startY = Math.round(center.y);

  const elements: ExcalidrawElement[] = [];

  // Title text positioned cleanly above the summary pill & histogram zone (zero collision at any zoom)
  elements.push({
    id: `align_title_${Date.now()}`,
    type: 'text',
    x: startX,
    y: startY - 126,
    width,
    height: 28,
    angle: 0,
    strokeColor: '#0f172a',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: false,
    seed: 4001,
    version: 1,
    isDeleted: false,
    text: prompt,
    fontSize: 15,
    fontFamily: 2,
    fontWeight: 'bold',
    textAlign: 'center',
    verticalAlign: 'middle',
    textColor: '#0f172a',
  });

  // Main spectrum horizontal line
  elements.push({
    id: `align_line_${Date.now()}`,
    type: 'line',
    x: startX,
    y: startY,
    width,
    height: 0,
    angle: 0,
    strokeColor: '#64748b',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 3,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: false,
    seed: 4002,
    version: 1,
    isDeleted: false,
    shapeVariant: 'alignment-scale' as ShapeVariant,
    alignmentVotes: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
    alignmentUserVotes: {},
    points: [
      { x: 0, y: 0 },
      { x: width, y: 0 },
    ],
  });

  // Labels: Min and Max positioned cleanly below interactive 1–5 chips
  elements.push({
    id: `align_min_${Date.now()}`,
    type: 'text',
    x: startX,
    y: startY + 52,
    width: 190,
    height: 20,
    angle: 0,
    strokeColor: '#64748b',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: false,
    seed: 4003,
    version: 1,
    isDeleted: false,
    text: minLabel,
    fontSize: 11.5,
    fontFamily: 2,
    textAlign: 'left',
    verticalAlign: 'middle',
    textColor: '#64748b',
  });

  elements.push({
    id: `align_max_${Date.now()}`,
    type: 'text',
    x: startX + width - 190,
    y: startY + 52,
    width: 190,
    height: 20,
    angle: 0,
    strokeColor: '#64748b',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: false,
    seed: 4004,
    version: 1,
    isDeleted: false,
    text: maxLabel,
    fontSize: 11.5,
    fontFamily: 2,
    textAlign: 'right',
    verticalAlign: 'middle',
    textColor: '#64748b',
  });

  return elements;
}

export const ICEBREAKER_PROMPTS = [
  'If you had an unlimited cloud budget for 24 hours, what would you build?',
  'What is one technical decision from last quarter you are proudest of?',
  'What was your very first programming language or computer?',
  'What is the most underrated open source library in your toolchain?',
  'If our architecture could talk, what would be its catchphrase?',
  'What is one workflow habit that saves you 30 minutes every day?',
  'What is your favorite dark-mode theme or font pairing?',
  'What is one thing that exceeded your expectations this sprint?',
];

export function drawIcebreakerCard(index?: number): string {
  if (index !== undefined && index >= 0) {
    return ICEBREAKER_PROMPTS[index % ICEBREAKER_PROMPTS.length];
  }
  const randIdx = Math.floor(Math.random() * ICEBREAKER_PROMPTS.length);
  return ICEBREAKER_PROMPTS[randIdx];
}

export function createIcebreakerCardElement(
  center: { x: number; y: number },
  theme: 'light' | 'dark' = 'light',
  index?: number
): ExcalidrawElement {
  const prompt = drawIcebreakerCard(index);
  return {
    id: `icebreaker_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'rectangle',
    x: center.x - 160,
    y: center.y - 90,
    width: 320,
    height: 180,
    angle: 0,
    strokeColor: theme === 'dark' ? '#38bdf8' : '#0284c7',
    backgroundColor: theme === 'dark' ? '#1e293b' : '#f0f9ff',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: false,
    seed: 5001,
    version: 1,
    isDeleted: false,
    shapeVariant: 'index-card',
    text: `🧊 Check-In Prompt\n\n${prompt}`,
    fontSize: 14,
    fontFamily: 2,
    textAlign: 'center',
    verticalAlign: 'middle',
    textColor: theme === 'dark' ? '#f8fafc' : '#0f172a',
  };
}

export function createIcebreakerWithReplySpaces(
  center: { x: number; y: number },
  theme: 'light' | 'dark' = 'light',
  promptText?: string,
  replySlots = 3
): ExcalidrawElement[] {
  const prompt = promptText?.trim() || drawIcebreakerCard();
  const groupId = `ice_grp_${Date.now()}`;
  const cardWidth = 360;
  const cardHeight = 160;
  const cardX = Math.round(center.x - cardWidth / 2);
  const cardY = Math.round(center.y - 140);

  const promptCard: ExcalidrawElement = {
    id: `icebreaker_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'rectangle',
    x: cardX,
    y: cardY,
    width: cardWidth,
    height: cardHeight,
    angle: 0,
    strokeColor: theme === 'dark' ? '#38bdf8' : '#0284c7',
    backgroundColor: theme === 'dark' ? '#0f172a' : '#f0f9ff',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: true,
    borderRadius: 12,
    seed: 5001,
    version: 1,
    isDeleted: false,
    shapeVariant: 'index-card',
    groupIds: [groupId],
    text: `🧊 Check-In Prompt\n\n${prompt}`,
    fontSize: 14,
    fontFamily: 2,
    fontWeight: 'bold',
    textAlign: 'center',
    verticalAlign: 'middle',
    textColor: theme === 'dark' ? '#f8fafc' : '#0f172a',
    shadow: 'subtle',
  };

  const count = Math.max(2, Math.min(4, replySlots));
  const stickyW = 160;
  const stickyH = 140;
  const gap = 20;
  const rowW = count * stickyW + (count - 1) * gap;
  const startX = Math.round(center.x - rowW / 2);
  const replyY = cardY + cardHeight + 36;
  const replyColors = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8'];

  const replies: ExcalidrawElement[] = Array.from({ length: count }).map((_, idx) => {
    const color = replyColors[idx % replyColors.length];
    return {
      id: `ice_reply_${Date.now()}_${idx}`,
      type: 'rectangle',
      x: startX + idx * (stickyW + gap),
      y: replyY,
      width: stickyW,
      height: stickyH,
      angle: ((idx % 3) - 1) * 0.015,
      strokeColor: color,
      backgroundColor: color,
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      borderRadius: 6,
      seed: 5100 + idx,
      version: 1,
      isDeleted: false,
      shapeVariant: 'sticky',
      groupIds: [groupId],
      text: `Reply ${idx + 1}...\n(Double-click to type)`,
      fontSize: 13,
      fontFamily: 2,
      textAlign: 'center',
      verticalAlign: 'middle',
      textColor: '#0f172a',
      authorName: `Participant ${idx + 1}`,
      shadow: 'subtle',
      votes: 0,
    };
  });

  return [promptCard, ...replies];
}

export function isStickyHiddenByPrivateBrainstorm(
  element: Pick<ExcalidrawElement, 'type' | 'shapeVariant' | 'authorName' | 'author'>,
  privateBrainstormActive: boolean,
  currentUserName?: string
): boolean {
  if (!privateBrainstormActive) return false;
  const isStickyNote = element.type === 'sticky' || element.shapeVariant === 'sticky';
  if (!isStickyNote) return false;
  const owner = (element.authorName || element.author || '').trim().toLowerCase();
  const viewer = (currentUserName || '').trim().toLowerCase();
  if (!owner || !viewer) return false;
  return owner !== viewer;
}
