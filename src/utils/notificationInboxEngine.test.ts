import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractNotificationsFromScenes,
  markNotificationRead,
  markAllNotificationsRead,
  filterNotifications,
  getUnreadNotificationCount,
  formatNotificationTypeLabel,
  mergeSuiteNotifications,
  SEED_SUITE_NOTIFICATIONS,
} from './notificationInboxEngine';
import { SceneDocument } from '../types/excalidraw';

test('notificationInboxEngine - Extract notifications from comments and breached SLAs', () => {
  const mockScenes: SceneDocument[] = [
    {
      id: 'scene_test_1',
      title: 'Payment Gateway Flow',
      elements: [
        {
          id: 'sla_breach',
          type: 'rectangle',
          shapeVariant: 'sla-pill',
          text: 'API Latency: 420ms (BREACH)',
          x: 0,
          y: 0,
          width: 100,
          height: 30,
          angle: 0,
          strokeColor: '#000',
          backgroundColor: '#fff',
          fillStyle: 'solid',
          strokeWidth: 1,
          strokeStyle: 'solid',
          roughness: 0,
          opacity: 100,
          roundness: false,
          seed: 1,
          version: 1,
          isDeleted: false,
        },
      ],
      appState: { theme: 'light', zoom: 1, scrollX: 0, scrollY: 0 },
      version: 1,
      updatedAt: 'Just now',
      comments: [
        {
          id: 'cmt_1',
          x: 10,
          y: 10,
          resolved: false,
          createdAt: '2026-12-16T00:00:00.000Z',
          messages: [
            {
              id: 'm1',
              author: 'Priya',
              text: 'Hey @Alex please review this flow',
              timestamp: '5m ago',
            },
          ],
        },
      ],
    } as any,
  ];

  const notifs = extractNotificationsFromScenes(mockScenes, 'Alex');
  assert.ok(notifs.length >= 3);
  assert.ok(notifs.some((n) => n.type === 'sla_alert' && n.title.includes('Payment Gateway Flow')));
  assert.ok(notifs.some((n) => n.type === 'mention' && n.body.includes('@Alex')));
});

test('notificationInboxEngine - Mark read and unread count', () => {
  let notifs = [...SEED_SUITE_NOTIFICATIONS];
  const initialUnread = getUnreadNotificationCount(notifs);
  assert.ok(initialUnread > 0);

  const unreadItem = notifs.find((n) => !n.read)!;
  notifs = markNotificationRead(notifs, unreadItem.id);
  assert.equal(getUnreadNotificationCount(notifs), initialUnread - 1);

  notifs = markAllNotificationsRead(notifs);
  assert.equal(getUnreadNotificationCount(notifs), 0);
});

test('notificationInboxEngine - Filter notifications including git_sync and mergeSuiteNotifications', () => {
  const notifs = [...SEED_SUITE_NOTIFICATIONS];
  const mentions = filterNotifications(notifs, 'mentions');
  assert.ok(mentions.every((n) => n.type === 'mention' || n.type === 'comment'));

  const alerts = filterNotifications(notifs, 'alerts');
  assert.ok(alerts.every((n) => n.type === 'sla_alert' || n.type === 'approval'));

  const gitSync = filterNotifications(notifs, 'git_sync');
  assert.ok(gitSync.length >= 1);
  assert.ok(gitSync.every((n) => n.type === 'git_sync'));
  assert.equal(formatNotificationTypeLabel('git_sync'), 'Git Sync');
  assert.equal(formatNotificationTypeLabel('sla_alert'), 'SLA Alert');

  const existing = [{ ...SEED_SUITE_NOTIFICATIONS[0], read: true }];
  const merged = mergeSuiteNotifications(existing, SEED_SUITE_NOTIFICATIONS);
  assert.equal(merged[0].read, true);
  assert.equal(merged.length, SEED_SUITE_NOTIFICATIONS.length);
});
