import {
  BreakoutAnnouncement,
  BreakoutRoomConfig,
  BreakoutSessionState,
  CommentThread,
  ExcalidrawElement,
  HuddleCaptionEntry,
  MentionNotificationItem,
  Point,
  ScenePage,
  TalktrackChapter,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import {
  WORKSHOP_STICKY_PALETTE,
  createSectionHeaderBannerElement,
  createSmartStickyElement,
} from './workspaceModeEngine';
import { BreakoutGroup } from './workshopPhase1Engine';

export const COMMENT_REACTION_EMOJIS = ['👍', '❤️', '🎯', '🔥'] as const;

export function buildBreakoutRoomBoards(
  groups: BreakoutGroup[],
  mainPageId: string,
  promptTitle: string,
  center: Point,
  theme: 'light' | 'dark',
  durationSeconds = 600
): { pages: ScenePage[]; session: BreakoutSessionState } {
  const cleanTitle = promptTitle.trim() || 'Breakout Ideation';
  const now = Date.now();
  const isDark = theme === 'dark';

  const pages: ScenePage[] = [];
  const rooms: BreakoutRoomConfig[] = [];

  groups.forEach((group, idx) => {
    const pageId = `breakout_page_${now}_${idx + 1}`;
    const palette = WORKSHOP_STICKY_PALETTE[idx % WORKSHOP_STICKY_PALETTE.length];

    const banner = createSectionHeaderBannerElement(
      { x: center.x, y: center.y - 140 },
      theme,
      `${group.name} · ${cleanTitle}`,
      `Team: ${group.members.join(', ') || 'Open Room'}`
    );
    banner.name = 'breakout-system-banner';

    const rosterCard = createExcalidrawElement({
      type: 'rectangle',
      shapeVariant: 'checklist-card',
      x: Math.round(center.x - 360),
      y: Math.round(center.y - 60),
      width: 248,
      height: 224,
      name: 'breakout-system-roster',
      text: `${group.name} Roster`,
      ownerName: group.members[0] || 'Host',
      priority: 'P1',
      checklistItems:
        group.members.length > 0
          ? group.members.map((m, mIdx) => ({
              id: `rm_${idx}_${mIdx}`,
              text: m,
              checked: false,
            }))
          : [{ id: `rm_${idx}_0`, text: 'Open Collaboration Room', checked: false }],
      strokeColor: isDark ? '#818CF8' : '#4F46E5',
      backgroundColor: isDark ? '#1A1C26' : '#FFFFFF',
      textColor: isDark ? '#F8FAFC' : '#111827',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      roughness: 0,
      fontFamily: 2,
      fontSize: 14,
      borderRadius: 14,
      shadow: 'lifted',
    });

    const starterStickies = [0, 1].map((cardIdx) => {
      const sticky = createSmartStickyElement(
        {
          x: center.x + 25 + cardIdx * 235,
          y: center.y + 40,
        },
        theme,
        {
          text:
            cardIdx === 0
              ? `${group.name} Top Idea:\nShare your strongest insight here...`
              : `${group.name} Open Question:\nCapture risks or dependencies...`,
          authorName: group.members[cardIdx % Math.max(1, group.members.length)] || group.name,
          colorId: palette.id,
        }
      );
      return sticky;
    });

    pages.push({
      id: pageId,
      name: `Room ${idx + 1}: ${group.name}`,
      elements: [banner, rosterCard, ...starterStickies],
      guides: [],
    });

    rooms.push({
      id: group.id || `room_${idx + 1}`,
      pageId,
      name: group.name,
      members: [...group.members],
      prompt: cleanTitle,
    });
  });

  const session: BreakoutSessionState = {
    active: true,
    mainPageId,
    title: cleanTitle,
    rooms,
    durationSeconds: Math.max(60, Math.round(durationSeconds)),
    startedAt: now,
    lastAnnouncement: null,
  };

  return { pages, session };
}

export function createBreakoutAnnouncement(text: string, from: string): BreakoutAnnouncement {
  return {
    id: `brk_msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text: text.trim().slice(0, 220),
    from: from.trim() || 'Facilitator',
    sentAt: Date.now(),
  };
}

export function collectBreakoutRoomElementsToMain(
  mainElements: ExcalidrawElement[],
  pages: ScenePage[],
  session: BreakoutSessionState,
  anchorOrigin: Point = { x: 180, y: 180 },
  theme: 'light' | 'dark' = 'light'
): {
  nextMainElements: ExcalidrawElement[];
  collectedCount: number;
  updatedSession: BreakoutSessionState;
} {
  const isDark = theme === 'dark';
  const existingMaxX =
    mainElements.length > 0
      ? Math.max(...mainElements.filter((e) => !e.isDeleted).map((e) => getNormalizedBounds(e).maxX))
      : anchorOrigin.x - 100;

  const baseStartX = Math.round(existingMaxX + 90);
  const collectedElements: ExcalidrawElement[] = [];
  let collectedCount = 0;

  session.rooms.forEach((room, roomIdx) => {
    const roomPage = pages.find((p) => p.id === room.pageId);
    if (!roomPage) return;

    const roomItems = roomPage.elements.filter(
      (el) =>
        !el.isDeleted &&
        el.name !== 'breakout-system-banner' &&
        el.name !== 'breakout-system-roster'
    );
    if (roomItems.length === 0) return;

    const frameX = baseStartX + roomIdx * 520;
    const frameY = Math.round(anchorOrigin.y);
    const cols = 2;
    const rows = Math.max(1, Math.ceil(roomItems.length / cols));
    const frameW = 480;
    const frameH = Math.max(260, 76 + rows * 182);

    const frame = createExcalidrawElement({
      type: 'frame',
      x: frameX,
      y: frameY,
      width: frameW,
      height: frameH,
      frameName: `${room.name} · ${session.title} (${roomItems.length})`,
      strokeColor: isDark ? '#818CF8' : '#4F46E5',
      backgroundColor: isDark ? 'rgba(99,102,241,0.08)' : 'rgba(99,102,241,0.04)',
      fillStyle: 'solid',
      strokeStyle: 'dashed',
      strokeWidth: 1.5,
      borderRadius: 14,
      opacity: 100,
    });
    collectedElements.push(frame);

    roomItems.forEach((item, itemIdx) => {
      const col = itemIdx % cols;
      const row = Math.floor(itemIdx / cols);
      const clone: ExcalidrawElement = {
        ...item,
        id: `collected_${item.id}_${Date.now()}_${itemIdx}`,
        x: frameX + 20 + col * 228,
        y: frameY + 56 + row * 176,
        width: Math.min(item.width || 212, 212),
        height: Math.min(item.height || 158, 158),
        version: item.version + 1,
      };
      collectedElements.push(clone);
      collectedCount += 1;
    });
  });

  return {
    nextMainElements: [...mainElements, ...collectedElements],
    collectedCount,
    updatedSession: {
      ...session,
      active: false,
    },
  };
}

export function toggleCommentThreadReaction(
  thread: CommentThread,
  emoji: string,
  userName: string
): CommentThread {
  const actor = userName.trim() || 'You';
  const prevMap: Record<string, string[]> = { ...(thread.reactions || {}) };
  const currentList = Array.isArray(prevMap[emoji]) ? [...prevMap[emoji]] : [];
  const exists = currentList.includes(actor);

  if (exists) {
    const filtered = currentList.filter((name) => name !== actor);
    if (filtered.length === 0) {
      delete prevMap[emoji];
    } else {
      prevMap[emoji] = filtered;
    }
  } else {
    prevMap[emoji] = [...currentList, actor];
  }

  return {
    ...thread,
    reactions: prevMap,
  };
}

export function extractWorkshopNotifications(
  comments: CommentThread[],
  elements: ExcalidrawElement[],
  currentUserName: string,
  readIds: string[] = []
): { items: MentionNotificationItem[]; unreadCount: number } {
  const readSet = new Set(readIds);
  const items: MentionNotificationItem[] = [];
  const meLower = currentUserName.trim().toLowerCase();
  const meFirstToken = meLower.split(/\s+/)[0] || '';

  const matchesMention = (txt: string) => {
    const matches = txt.match(/@([a-zA-Z0-9._-]+)/g);
    if (!matches || matches.length === 0) return false;
    if (!meLower || meLower === 'guest creator' || meLower === 'facilitator') return true;
    return matches.some((m) => {
      const token = m.slice(1).toLowerCase();
      return (
        token === meLower ||
        (meFirstToken && token === meFirstToken) ||
        token === 'all' ||
        token === 'team' ||
        token === 'everyone'
      );
    });
  };

  for (const thread of comments) {
    const threadLabel = thread.anchoredLabel || 'Canvas Comment';
    thread.messages.forEach((msg, idx) => {
      const hasMention = matchesMention(msg.text || '');
      const isReplyFromOther =
        idx > 0 && msg.author.trim().toLowerCase() !== meLower;

      if (hasMention) {
        const id = `notif_cmt_${thread.id}_${msg.id}`;
        items.push({
          id,
          kind: 'comment-mention',
          targetId: thread.id,
          title: `Mentioned on ${threadLabel}`,
          preview: msg.text,
          author: msg.author,
          timestamp: msg.timestamp,
          read: readSet.has(id),
        });
      } else if (isReplyFromOther) {
        const id = `notif_reply_${thread.id}_${msg.id}`;
        items.push({
          id,
          kind: 'comment-reply',
          targetId: thread.id,
          title: `New reply on ${threadLabel}`,
          preview: msg.text,
          author: msg.author,
          timestamp: msg.timestamp,
          read: readSet.has(id),
        });
      }
    });
  }

  for (const el of elements) {
    if (el.isDeleted || el.isHidden) continue;
    const text = el.text || '';
    if (!text.includes('@')) continue;
    if (!matchesMention(text)) continue;
    const id = `notif_el_${el.id}`;
    items.push({
      id,
      kind: 'board-mention',
      targetId: el.id,
      title: el.type === 'sticky' ? 'Mention in Sticky Note' : 'Mention on Board Object',
      preview: text.replace(/\s+/g, ' ').trim().slice(0, 140),
      author: el.authorName || el.ownerName || 'Collaborator',
      timestamp: 'On board',
      read: readSet.has(id),
    });
  }

  items.sort((a, b) => Number(a.read) - Number(b.read));
  const unreadCount = items.filter((item) => !item.read).length;
  return { items, unreadCount };
}

export function formatTalktrackTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function resolveTalktrackChapterAtTime(
  chapters: TalktrackChapter[],
  currentSec: number
): TalktrackChapter | null {
  if (!chapters || chapters.length === 0) return null;
  const sorted = [...chapters].sort((a, b) => a.timeSec - b.timeSec);
  let active = sorted[0];
  for (const ch of sorted) {
    if (ch.timeSec <= currentSec + 0.15) {
      active = ch;
    } else {
      break;
    }
  }
  return active;
}

export function formatHuddleTranscriptExport(
  boardTitle: string,
  captions: HuddleCaptionEntry[]
): string {
  const header = `Huddle Transcript — ${boardTitle || 'Workshop Board'}\nLines: ${captions.length}`;
  if (captions.length === 0) {
    return `${header}\n(No captions captured yet.)`;
  }
  const lines = captions.map(
    (entry) => `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`
  );
  return `${header}\n\n${lines.join('\n')}`;
}
