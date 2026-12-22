import React, { useState } from 'react';
import {
  filterNotifications,
  formatNotificationTypeLabel,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  SuiteNotification,
} from '../../utils/notificationInboxEngine';
import { IconClose } from '../icons/VelumIcons';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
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

  if (!isOpen) return null;

  const filtered = filterNotifications(notifications, filter);
  const unreadCount = getUnreadNotificationCount(notifications);

  const handleMarkAllRead = () => {
    playTactileSound('success');
    onUpdateNotifications(markAllNotificationsRead(notifications));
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notification Inbox"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="oc-command-overlay fixed inset-0 z-50 flex justify-end bg-[var(--overlay-scrim)]"
    >
      <div
        className="oc-floating-paper w-full max-w-md border-l border-[var(--velum-border)] shadow-[var(--shadow-l3)] flex flex-col h-full text-[var(--velum-ink)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--velum-border)]">
          <div className="flex items-center gap-2.5">
            <h3 className="font-semibold text-sm tracking-[-0.01em]">Inbox &amp; Activity</h3>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-mono text-[11px] font-semibold">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="calque-btn-secondary !h-7 !px-2.5 !text-[11.5px]"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="calque-icon-btn"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Filter Segmented Control */}
        <div className="px-5 py-2.5 bg-[var(--velum-surface-muted)]/60 border-b border-[var(--velum-border)] overflow-x-auto no-scrollbar">
          <StudioSegmentedControl
            options={FILTER_OPTIONS}
            value={filter}
            onChange={(next) => setFilter(next as NotificationDrawerFilter)}
            ariaLabel="Filter notifications"
            size="sm"
          />
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)]">
          {filtered.length === 0 ? (
            <div className="text-center py-16 px-4 text-[var(--velum-ink-muted)]">
              <p className="text-sm font-medium text-[var(--velum-ink-secondary)]">No notifications in this view</p>
              <p className="text-xs mt-1">You are completely up to date.</p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => handleClickItem(item)}
                className={`p-4 transition-colors cursor-pointer hover:bg-[var(--velum-surface-hover)] flex items-start gap-3 ${
                  !item.read ? 'bg-[var(--velum-surface-muted)]/75' : ''
                }`}
              >
                {/* Author Avatar */}
                <div
                  style={{ backgroundColor: item.avatarColor || '#000000' }}
                  className="w-8 h-8 rounded-full text-white font-semibold text-xs flex items-center justify-center shrink-0"
                >
                  {item.author.slice(0, 2).toUpperCase()}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-xs truncate">{item.title}</span>
                    <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0 font-mono uppercase tracking-[0.04em]">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--velum-ink-secondary)] mt-0.5 line-clamp-2">
                    {item.body}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[11px] font-mono text-[var(--velum-ink-secondary)] truncate max-w-[190px]">
                      {item.boardTitle}
                    </span>
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink)] shrink-0">
                      {formatNotificationTypeLabel(item.type)}
                    </span>
                  </div>
                </div>

                {/* Read indicator */}
                {!item.read && (
                  <span className="w-2 h-2 rounded-full bg-[var(--velum-accent-brand)] shrink-0 mt-1" />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
