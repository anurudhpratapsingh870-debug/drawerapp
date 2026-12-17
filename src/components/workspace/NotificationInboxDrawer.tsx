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
    onUpdateNotifications(markAllNotificationsRead(notifications));
  };

  const handleClickItem = (item: SuiteNotification) => {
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
      className="fixed inset-0 z-50 flex justify-end bg-black/60 animate-fade-in"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#141416] border-l border-[#e6e6e6] dark:border-[#27272a] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col h-full text-[#000000] dark:text-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e6e6e6] dark:border-[#27272a]">
          <div className="flex items-center gap-2.5">
            <h3 className="font-semibold text-sm tracking-[-0.01em]">Inbox &amp; Activity</h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-[50px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] font-mono text-[11px] font-semibold">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="px-2.5 py-1 rounded-[50px] text-xs font-medium bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#27272a] transition-colors cursor-pointer"
              >
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close notifications"
              className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:bg-[#e6e6e6] dark:hover:bg-[#27272a] text-[#000000] dark:text-[#ffffff] flex items-center justify-center transition-colors cursor-pointer"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 bg-[#f7f7f5] dark:bg-[#1b1b1f] border-b border-[#e6e6e6] dark:border-[#27272a] text-xs">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1 rounded-[50px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filter === opt.id
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'text-[#52525b] dark:text-[#a1a1aa] hover:bg-[#e6e6e6]/60 dark:hover:bg-[#27272a]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#e6e6e6] dark:divide-[#27272a]">
          {filtered.length === 0 ? (
            <div className="text-center py-16 px-4 text-neutral-400">
              <p className="text-sm font-medium">No notifications in this view</p>
              <p className="text-xs mt-1">You are completely up to date.</p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => handleClickItem(item)}
                className={`p-4 transition-colors cursor-pointer hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f] flex items-start gap-3 ${
                  !item.read ? 'bg-[#f7f7f5]/80 dark:bg-[#1b1b1f]/80' : ''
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
                    <span className="text-[10px] text-[#71717a] dark:text-[#a1a1aa] shrink-0 font-mono uppercase tracking-[0.04em]">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-[#3f3f46] dark:text-[#d4d4d8] mt-0.5 line-clamp-2">
                    {item.body}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="px-1.5 py-0.5 rounded-[6px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a] text-[10px] font-mono text-[#52525b] dark:text-[#a1a1aa] truncate max-w-[190px]">
                      {item.boardTitle}
                    </span>
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.05em] text-[#000000] dark:text-[#ffffff] shrink-0">
                      {formatNotificationTypeLabel(item.type)}
                    </span>
                  </div>
                </div>

                {/* Read indicator */}
                {!item.read && (
                  <span className="w-2 h-2 rounded-full bg-[#ff3d8b] shrink-0 mt-1" />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
