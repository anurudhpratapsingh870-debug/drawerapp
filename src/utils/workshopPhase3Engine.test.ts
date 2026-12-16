import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBreakoutRoomBoards,
  collectBreakoutRoomElementsToMain,
  createBreakoutAnnouncement,
  extractWorkshopNotifications,
  formatHuddleTranscriptExport,
  formatTalktrackTime,
  resolveTalktrackChapterAtTime,
  toggleCommentThreadReaction,
} from './workshopPhase3Engine';
import { CommentThread, ExcalidrawElement } from '../types/excalidraw';
import { createSmartStickyElement } from './workspaceModeEngine';

describe('workshopPhase3Engine', () => {
  it('buildBreakoutRoomBoards creates linked ScenePages and active BreakoutSessionState', () => {
    const groups = [
      { id: 'grp_1', name: 'Alpha', members: ['Maya', 'Alex'], colorIndex: 0 },
      { id: 'grp_2', name: 'Beta', members: ['Priya', 'Liam'], colorIndex: 1 },
    ];
    const { pages, session } = buildBreakoutRoomBoards(
      groups,
      'page_main',
      'Q4 Product Brainstorm',
      { x: 400, y: 300 },
      'light',
      600
    );

    assert.equal(pages.length, 2);
    assert.equal(session.active, true);
    assert.equal(session.mainPageId, 'page_main');
    assert.equal(session.rooms.length, 2);
    assert.equal(session.rooms[0].pageId, pages[0].id);
    assert.ok(pages[0].elements.some((el) => el.type === 'sticky'));
    assert.ok(pages[0].elements.some((el) => el.name === 'breakout-system-banner'));
  });

  it('collectBreakoutRoomElementsToMain recalls non-system breakout cards into Main Room frames', () => {
    const groups = [
      { id: 'grp_1', name: 'Alpha', members: ['Maya'], colorIndex: 0 },
      { id: 'grp_2', name: 'Beta', members: ['Priya'], colorIndex: 1 },
    ];
    const { pages, session } = buildBreakoutRoomBoards(
      groups,
      'page_main',
      'Sprint Retro',
      { x: 300, y: 250 },
      'light',
      300
    );

    const extraSticky = createSmartStickyElement({ x: 500, y: 400 }, 'light', {
      text: 'Automate canary rollbacks',
      authorName: 'Maya',
    });
    pages[0].elements.push(extraSticky);

    const mainSticky = createSmartStickyElement({ x: 100, y: 120 }, 'light', {
      text: 'Main room agenda',
    });

    const result = collectBreakoutRoomElementsToMain([mainSticky], pages, session);
    assert.equal(result.updatedSession.active, false);
    assert.equal(result.collectedCount, 5); // 2 starter stickies per room + 1 extra = 5
    const frames = result.nextMainElements.filter((e) => e.type === 'frame');
    assert.equal(frames.length, 2);
    assert.ok(result.nextMainElements.some((e) => e.text === 'Automate canary rollbacks'));
  });

  it('createBreakoutAnnouncement trims text and defaults sender cleanly', () => {
    const msg = createBreakoutAnnouncement('  2 minutes remaining!  ', '');
    assert.equal(msg.text, '2 minutes remaining!');
    assert.equal(msg.from, 'Facilitator');
    assert.ok(msg.id.startsWith('brk_msg_'));
  });

  it('toggleCommentThreadReaction toggles user reactions idempotently', () => {
    const thread: CommentThread = {
      id: 'cmt_1',
      x: 100,
      y: 120,
      resolved: false,
      createdAt: 'Just now',
      messages: [
        {
          id: 'm1',
          author: 'Maya',
          avatarColor: '#2563EB',
          text: 'Ship this today',
          timestamp: '10:00',
        },
      ],
    };

    const afterAdd = toggleCommentThreadReaction(thread, '👍', 'Alex');
    assert.deepEqual(afterAdd.reactions?.['👍'], ['Alex']);

    const afterSecondUser = toggleCommentThreadReaction(afterAdd, '👍', 'Priya');
    assert.deepEqual(afterSecondUser.reactions?.['👍'], ['Alex', 'Priya']);

    const afterRemove = toggleCommentThreadReaction(afterSecondUser, '👍', 'Alex');
    assert.deepEqual(afterRemove.reactions?.['👍'], ['Priya']);

    const afterLastRemove = toggleCommentThreadReaction(afterRemove, '👍', 'Priya');
    assert.equal(afterLastRemove.reactions?.['👍'], undefined);
  });

  it('extractWorkshopNotifications indexes comment mentions, replies, and board @mentions with read state', () => {
    const comments: CommentThread[] = [
      {
        id: 'cmt_1',
        x: 10,
        y: 20,
        anchoredLabel: 'Auth Flow',
        resolved: false,
        createdAt: 'Just now',
        messages: [
          {
            id: 'm1',
            author: 'Alex',
            avatarColor: '#1971c2',
            text: 'Hey @Maya please verify token TTL',
            timestamp: '11:02',
          },
          {
            id: 'm2',
            author: 'Priya',
            avatarColor: '#2f9e44',
            text: 'Looks good to me',
            timestamp: '11:04',
          },
        ],
      },
    ];
    const sticky = createSmartStickyElement({ x: 200, y: 200 }, 'light', {
      text: 'Action: @Maya review onboarding checklist',
      authorName: 'Liam',
    });

    const firstPass = extractWorkshopNotifications(comments, [sticky], 'Maya Chen', []);
    assert.equal(firstPass.unreadCount, 3);
    assert.equal(firstPass.items[0].kind, 'comment-mention');

    const markFirstRead = extractWorkshopNotifications(comments, [sticky], 'Maya Chen', [
      firstPass.items[0].id,
    ]);
    assert.equal(markFirstRead.unreadCount, 2);
  });

  it('formatTalktrackTime and resolveTalktrackChapterAtTime return accurate chapter playback', () => {
    assert.equal(formatTalktrackTime(0), '00:00');
    assert.equal(formatTalktrackTime(75), '01:15');

    const chapters = [
      { id: 'c1', label: 'Intro', timeSec: 0, scrollX: 0, scrollY: 0, zoom: 1 },
      { id: 'c2', label: 'Architecture', timeSec: 12, scrollX: -200, scrollY: -100, zoom: 0.9 },
      { id: 'c3', label: 'Action Items', timeSec: 28, scrollX: -500, scrollY: -300, zoom: 1.1 },
    ];
    assert.equal(resolveTalktrackChapterAtTime(chapters, 5)?.id, 'c1');
    assert.equal(resolveTalktrackChapterAtTime(chapters, 14)?.id, 'c2');
    assert.equal(resolveTalktrackChapterAtTime(chapters, 40)?.id, 'c3');
  });

  it('formatHuddleTranscriptExport renders clean speaker transcript text', () => {
    const txt = formatHuddleTranscriptExport('Design Review', [
      { id: '1', speaker: 'Maya', text: 'Let us vote on top three ideas.', timestamp: '14:02', createdAt: 1 },
      { id: '2', speaker: 'Alex', text: 'Starting the 3 minute timer now.', timestamp: '14:03', createdAt: 2 },
    ]);
    assert.ok(txt.includes('Huddle Transcript — Design Review'));
    assert.ok(txt.includes('[14:02] Maya: Let us vote on top three ideas.'));
    assert.ok(txt.includes('[14:03] Alex: Starting the 3 minute timer now.'));
  });
});
