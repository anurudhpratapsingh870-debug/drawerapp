import React, { useState } from 'react';
import {
  filterNotifications,
  formatNotificationTypeLabel,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  SuiteNotification,
} from '../../utils/notificationInboxEngine';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import {
  Badge,
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  EmptyState,
  emitCalqueToast,
} from '../ui';
import { playTactileSound } from '../../utils/tactileSound';

export type NotificationDrawerFilter = 'all' | 'unread' | 'mentions' | 'alerts' | 'git_sync';

const FILTER_OPTIONS: Array<{ id: NotificationDrawerFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'mentions', label: 'Mentions' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'git_sync', label: 'Git Sync' },
];

interface NotificationInboxDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: SuiteNotification[];
  onUpdateNotifications: (updated: SuiteNotification[]) => void;
  onOpenScene: (sceneId: string) => void;
}

export function NotificationInboxDrawer({
  isOpen,
  onClose,
  notifications,
  onUpdateNotifications,
  onOpenScene,
}: NotificationInboxDrawerProps) {
  const [filter, setFilter] = useState<NotificationDrawerFilter>('all');

  const filtered = filterNotifications(notifications, filter);
  const unreadCount = getUnreadNotificationCount(notifications);

  const handleMarkAllRead = () => {
    playTactileSound('success');
    onUpdateNotifications(markAllNotificationsRead(notifications));
    emitCalqueToast({ title: 'Marked all notifications as read', tone: 'success' });
  };

  const handleClickItem = (item: SuiteNotification) => {
    playTactileSound('nav');
    if (!item.read) {
      onUpdateNotifications(markNotificationRead(notifications, item.id));
    }
    onClose();
    onOpenScene(item.boardId);
  };

  return (
    <Drawer open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent
        side="right"
        aria-label="Notification Inbox"
        className="sm:max-w-md"
      >
        <DrawerHeader className="flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <DrawerTitle>Inbox &amp; Activity</DrawerTitle>
            {unreadCount > 0 && (
              <Badge variant="accent" className="font-mono-tabular tabular-nums">
                {unreadCount}
              </Badge>
            )}
            <DrawerDescription className="sr-only">
              Workspace mentions, alerts, and Git sync notifications.
            </DrawerDescription>
          </div>
          {unreadCount > 0 && (
            <Button variant="secondary" size="xs" onClick={handleMarkAllRead}>
              Mark all read
            </Button>
          )}
        </DrawerHeader>

        {/* Filter Segmented Control */}
        <div className="px-5 py-2.5 bg-[var(--velum-surface-subtle)] border-b border-[var(--velum-border)] overflow-x-auto no-scrollbar shrink-0">
          <StudioSegmentedControl
            options={FILTER_OPTIONS}
            value={filter}
            onChange={(next) => setFilter(next as NotificationDrawerFilter)}
            ariaLabel="Filter notifications"
            size="sm"
          />
        </div>

        <DrawerBody className="p-0 divide-y divide-[var(--velum-border)]">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                compact
                title="No notifications in this view"
                description={
                  filter === 'all'
                    ? 'You are completely up to date across all workspace boards.'
                    : 'No items match this category filter right now.'
                }
                actionLabel={filter !== 'all' ? 'Show all notifications' : undefined}
                onAction={filter !== 'all' ? () => setFilter('all') : undefined}
              />
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleClickItem(item)}
                className={`w-full text-left p-4 transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer hover:bg-[var(--velum-surface-hover)] flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--velum-accent-ring)] ${
                  !item.read ? 'bg-[var(--velum-surface-muted)]/75' : ''
                }`}
              >
                {/* Author Avatar */}
                <div
                  style={{ backgroundColor: item.avatarColor || 'var(--velum-accent-brand)' }}
                  className="w-8 h-8 rounded-full text-[var(--velum-on-accent-brand)] font-semibold text-xs flex items-center justify-center shrink-0"
                >
                  {item.author.slice(0, 2).toUpperCase()}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-[var(--velum-ink)] truncate">
                      {item.title}
                    </span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0 font-mono-tabular tabular-nums uppercase tracking-[0.04em]">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--velum-ink-secondary)] mt-0.5 line-clamp-2">
                    {item.body}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 min-w-0">
                    <Badge variant="mono" className="truncate max-w-[190px]">
                      {item.boardTitle}
                    </Badge>
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink)] shrink-0">
                      {formatNotificationTypeLabel(item.type)}
                    </span>
                  </div>
                </div>

                {/* Read indicator */}
                {!item.read && (
                  <span
                    aria-label="Unread"
                    className="w-2 h-2 rounded-full bg-[var(--velum-accent-brand)] shrink-0 mt-1"
                  />
                )}
              </button>
            ))
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
