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
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-fade-in"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#121214] border-l border-[#e6e6e6] dark:border-[#2a2a2e] shadow-2xl flex flex-col h-full text-neutral-900 dark:text-neutral-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="flex items-center gap-2.5">
            <h3 className="font-semibold text-sm">Inbox &amp; Activity</h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white font-mono text-[11px] font-bold">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium cursor-pointer"
              >
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 transition-colors cursor-pointer"
            >
              <IconClose className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 bg-neutral-50 dark:bg-[#18181b] border-b border-[#e6e6e6] dark:border-[#2a2a2e] text-xs">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filter === opt.id
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/60 dark:hover:bg-neutral-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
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
                className={`p-4 transition-colors cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900/60 flex items-start gap-3 ${
                  !item.read ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                }`}
              >
                {/* Author Avatar */}
                <div
                  style={{ backgroundColor: item.avatarColor || '#6366f1' }}
                  className="w-8 h-8 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs"
                >
                  {item.author.slice(0, 2).toUpperCase()}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-xs truncate">{item.title}</span>
                    <span className="text-[10px] text-neutral-400 shrink-0 font-mono">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5 line-clamp-2">
                    {item.body}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-mono text-neutral-500 truncate max-w-[190px]">
                      {item.boardTitle}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                      {formatNotificationTypeLabel(item.type)}
                    </span>
                  </div>
                </div>

                {/* Read indicator */}
                {!item.read && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 mt-1" />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
