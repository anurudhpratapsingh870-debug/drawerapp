/**
 * Unified Notification Inbox Engine
 *
 * Aggregates cross-suite notifications (@mentions, review approvals, SLA alerts,
 * and Git/Eraserbot sync updates) across all 8 Calque studios.
 */

import { SceneDocument } from '../types/excalidraw';

export type NotificationType = 'mention' | 'approval' | 'sla_alert' | 'git_sync' | 'comment';

export interface SuiteNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  boardId: string;
  boardTitle: string;
  author: string;
  avatarColor?: string;
  read: boolean;
  timestamp: string;
  targetElementId?: string;
}

export const SEED_SUITE_NOTIFICATIONS: SuiteNotification[] = [
  {
    id: 'notif_sla_1',
    type: 'sla_alert',
    title: 'SLA Warning · Checkout API',
    body: 'Current p99 latency exceeded 250ms threshold (measured: 310ms) on prod-vpc.',
    boardId: 'scene_cloud_arch',
    boardTitle: 'Cloud Architecture & Microservices',
    author: 'Datadog Observability',
    avatarColor: '#f97316',
    read: false,
    timestamp: '10m ago',
    targetElementId: 'node-api-gw',
  },
  {
    id: 'notif_mention_1',
    type: 'mention',
    title: 'Maya mentioned you',
    body: '@Alex Can you verify the Aurora Postgres failover configuration in the VPC?',
    boardId: 'scene_cloud_arch',
    boardTitle: 'Cloud Architecture & Microservices',
    author: 'Maya (Design Lead)',
    avatarColor: '#ec4899',
    read: false,
    timestamp: '25m ago',
    targetElementId: 'node-rds',
  },
  {
    id: 'notif_approval_1',
    type: 'approval',
    title: 'Architecture Review Approved',
    body: 'ADR-004 "PostgreSQL 16 Migration" has been approved by Security and Compliance.',
    boardId: 'scene_cloud_arch',
    boardTitle: 'Cloud Architecture & Microservices',
    author: 'Security Officer',
    avatarColor: '#10b981',
    read: true,
    timestamp: '2h ago',
  },
  {
    id: 'notif_git_1',
    type: 'git_sync',
    title: 'Eraserbot Git PR Synced',
    body: 'Merged PR #402: docs(diagram): auto-synced architecture.eraserdiagram into main.',
    boardId: 'scene_sketch_starter',
    boardTitle: 'Q3 Product Sprint Retro',
    author: 'calque-eraserbot',
    avatarColor: '#6366f1',
    read: true,
    timestamp: '5h ago',
  },
];

/**
 * Extracts live notifications from board comment threads and element metadata
 */
export function extractNotificationsFromScenes(
  scenes: SceneDocument[],
  currentUser = 'You'
): SuiteNotification[] {
  const result: SuiteNotification[] = [...SEED_SUITE_NOTIFICATIONS];
  const userLower = currentUser.toLowerCase();

  for (const scene of scenes) {
    // 1. Scan comments
    const threads = (scene as any).comments || [];
    for (const t of threads) {
      if (!t.resolved && Array.isArray(t.messages)) {
        for (const msg of t.messages) {
          const text = msg.text || '';
          if (text.toLowerCase().includes(`@${userLower}`) || text.includes('@all')) {
            result.push({
              id: `notif_cmt_${msg.id}`,
              type: 'mention',
              title: `${msg.author || 'Collaborator'} mentioned you`,
              body: text,
              boardId: scene.id,
              boardTitle: scene.title || 'Untitled Board',
              author: msg.author || 'Collaborator',
              avatarColor: msg.avatarColor || '#3b82f6',
              read: false,
              timestamp: msg.timestamp || 'Just now',
              targetElementId: t.targetElementId,
            });
          }
        }
      }
    }

    // 2. Scan SLA Pills for breached alerts
    const elements = scene.elements || [];
    for (const el of elements) {
      if (!el.isDeleted && el.shapeVariant === 'sla-pill') {
        const text = (el.text || '').toLowerCase();
        if (text.includes('breach') || text.includes('warning') || text.includes('degraded')) {
          result.push({
            id: `notif_el_${el.id}`,
            type: 'sla_alert',
            title: `SLA Alert on ${scene.title}`,
            body: el.text || 'Service level threshold violated.',
            boardId: scene.id,
            boardTitle: scene.title,
            author: 'Calque Monitor',
            avatarColor: '#ef4444',
            read: false,
            timestamp: 'Just now',
            targetElementId: el.id,
          });
        }
      }
    }
  }

  // Deduplicate by ID
  const map = new Map<string, SuiteNotification>();
  for (const n of result) {
    if (!map.has(n.id)) {
      map.set(n.id, n);
    }
  }

  return Array.from(map.values());
}

/**
 * Marks a single notification as read
 */
export function markNotificationRead(
  notifications: SuiteNotification[],
  id: string
): SuiteNotification[] {
  return notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
}

/**
 * Marks all notifications as read
 */
export function markAllNotificationsRead(
  notifications: SuiteNotification[]
): SuiteNotification[] {
  return notifications.map((n) => ({ ...n, read: true }));
}

export function formatNotificationTypeLabel(type: NotificationType): string {
  switch (type) {
    case 'sla_alert':
      return 'SLA Alert';
    case 'git_sync':
      return 'Git Sync';
    case 'mention':
      return 'Mention';
    case 'approval':
      return 'Approval';
    case 'comment':
    default:
      return 'Comment';
  }
}

/**
 * Filters notifications by category
 */
export function filterNotifications(
  notifications: SuiteNotification[],
  filter: 'all' | 'unread' | 'mentions' | 'alerts' | 'git_sync'
): SuiteNotification[] {
  switch (filter) {
    case 'unread':
      return notifications.filter((n) => !n.read);
    case 'mentions':
      return notifications.filter((n) => n.type === 'mention' || n.type === 'comment');
    case 'alerts':
      return notifications.filter((n) => n.type === 'sla_alert' || n.type === 'approval');
    case 'git_sync':
      return notifications.filter((n) => n.type === 'git_sync');
    case 'all':
    default:
      return notifications;
  }
}

/**
 * Counts unread notifications
 */
export function getUnreadNotificationCount(notifications: SuiteNotification[]): number {
  return notifications.filter((n) => !n.read).length;
}

export function mergeSuiteNotifications(
  existing: SuiteNotification[],
  extracted: SuiteNotification[]
): SuiteNotification[] {
  const byId = new Map<string, SuiteNotification>();
  for (const item of existing) {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }
  const merged: SuiteNotification[] = [...existing.filter((n) => Boolean(n && n.id))];
  for (const ext of extracted) {
    if (!ext || !ext.id) continue;
    if (!byId.has(ext.id)) {
      byId.set(ext.id, ext);
      merged.push(ext);
    }
  }
  return merged;
}
