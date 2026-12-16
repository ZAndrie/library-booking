'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import {
  getNotificationVisual,
  NotificationItem,
  ToastType,
  useToast,
} from '@/frontend/components/ToastProvider';

interface NotificationBellProps {
  variant?: 'light' | 'dark';
}

function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (sameDay) return timeStr;

  const dateStr = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${dateStr}, ${timeStr}`;
}

function formatFullTimestamp(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getHumanCategoryLabel(type: ToastType): {
  label: string;
  badgeClass: string;
} {
  switch (type) {
    case 'error':
      return {
        label: 'Action Required',
        badgeClass: 'bg-rose-50 text-[#8B1515] border-rose-200',
      };
    case 'warning':
      return {
        label: 'Time Alert',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'info':
      return {
        label: 'System Notice',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    default:
      return {
        label: 'Completed Update',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
  }
}

function getDestinationLabel(href?: string): string {
  if (!href) return '';
  if (href.startsWith('/rooms')) return 'Go to Discussion Rooms';
  if (href.startsWith('/laptops')) return 'Go to Laptop Borrowing';
  if (href.startsWith('/admin/reports')) return 'Go to Usage Reports';
  if (href.startsWith('/admin/analytics')) return 'Go to Analytics';
  if (href.startsWith('/admin/users')) return 'Go to Staff & Admins';
  if (href.startsWith('/admin/settings')) return 'Go to Library Settings';
  if (href.startsWith('/dashboard')) return 'Go to Overview';
  return 'Open Page';
}

export default function NotificationBell({ variant = 'light' }: NotificationBellProps) {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearNotifications,
  } = useToast();

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!selectedNotification) return;

    const handleModalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedNotification(null);
      }
    };
    document.addEventListener('keydown', handleModalKeyDown);
    return () => {
      document.removeEventListener('keydown', handleModalKeyDown);
    };
  }, [selectedNotification]);

  const visibleNotifications = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [filter, notifications]
  );

  const handleItemClick = (item: NotificationItem) => {
    if (!item.read) {
      markAsRead(item.id);
    }
    setOpen(false);
    setSelectedNotification({ ...item, read: true });
  };

  const handleNavigateFromModal = (href: string) => {
    setSelectedNotification(null);
    if (href === '/rooms?filter=ended' && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lirc-rooms-filter', { detail: { filter: 'ended' } })
      );
    }
    router.push(href);
  };

  const buttonClasses =
    variant === 'dark'
      ? 'relative p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer'
      : `relative p-2 rounded-lg border transition-colors cursor-pointer ${
          open
            ? 'bg-slate-100 border-slate-300 text-slate-900'
            : 'bg-white border-slate-200/90 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`;

  const badgeClasses =
    variant === 'dark'
      ? 'absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#7A1212] text-[10px] font-bold flex items-center justify-center shadow-sm'
      : 'absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8B1515] text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white';

  const modalVisual = selectedNotification
    ? getNotificationVisual(selectedNotification.type)
    : null;
  const modalCategory = selectedNotification
    ? getHumanCategoryLabel(selectedNotification.type)
    : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
        className={buttonClasses}
      >
        <Bell className={variant === 'dark' ? 'w-5 h-5' : 'w-4 h-4'} />
        {unreadCount > 0 && (
          <span className={badgeClasses}>{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notification center"
          className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 z-[70] overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-[#8B1515] text-[11px] font-semibold">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark read</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearNotifications}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 hover:text-[#8B1515] hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Clear all notifications"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Strip */}
          {notifications.length > 0 && (
            <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-1.5 bg-white">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filter === 'unread'
                    ? 'bg-[#8B1515] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>
          )}

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {visibleNotifications.length === 0 ? (
              <div className="py-10 px-6 text-center">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                  <Bell className="w-5 h-5" />
                </div>
                <div className="text-sm font-medium text-slate-800">
                  {filter === 'unread' && notifications.length > 0
                    ? 'All caught up'
                    : 'No notifications yet'}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {filter === 'unread' && notifications.length > 0
                    ? 'You have read all recent notifications.'
                    : 'Alerts and saved updates will appear here so you never miss them.'}
                </p>
              </div>
            ) : (
              visibleNotifications.map((item) => {
                const visual = getNotificationVisual(item.type);
                const Icon = visual.Icon;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer hover:bg-slate-50 ${
                      !item.read ? 'bg-rose-50/35' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${visual.iconWrap}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!item.read && (
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 rounded-full bg-[#8B1515] shrink-0"
                            />
                          )}
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatNotificationTime(item.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 mt-0.5 leading-snug break-words">
                        {item.message}
                      </p>

                      <div className="mt-1 text-[11px] font-medium text-slate-400">
                        Click to view details
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeNotification(item.id);
                      }}
                      aria-label="Remove notification"
                      className="text-slate-300 hover:text-slate-600 p-0.5 rounded shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Notification Details Modal */}
      {selectedNotification &&
        modalVisual &&
        modalCategory &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/50 z-[90] flex items-center justify-center p-4 backdrop-blur-xs"
            onClick={() => setSelectedNotification(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-detail-title"
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${modalVisual.iconWrap}`}
                  >
                    <modalVisual.Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${modalCategory.badgeClass}`}
                      >
                        {modalCategory.label}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatNotificationTime(selectedNotification.createdAt)}
                      </span>
                    </div>
                    <h3
                      id="notification-detail-title"
                      className="text-base font-semibold text-slate-950 mt-1 break-words"
                    >
                      {selectedNotification.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedNotification(null)}
                  aria-label="Close notification details"
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4">
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 text-sm text-slate-800 leading-relaxed break-words">
                  {selectedNotification.message}
                </div>

                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Recorded Time</span>
                    </span>
                    <span className="font-medium text-slate-900 tabular-nums text-right">
                      {formatFullTimestamp(selectedNotification.createdAt)}
                    </span>
                  </div>

                  {selectedNotification.details?.map((detail, idx) => (
                    <div
                      key={`${detail.label}-${idx}`}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <span className="text-slate-500">{detail.label}</span>
                      <span className="font-medium text-slate-900 text-right break-words">
                        {detail.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const idToRemove = selectedNotification.id;
                    setSelectedNotification(null);
                    removeNotification(idToRemove);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-[#8B1515] hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedNotification(null)}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Close
                  </button>
                  {selectedNotification.href && (
                    <button
                      type="button"
                      onClick={() => handleNavigateFromModal(selectedNotification.href!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#8B1515] hover:bg-[#721111] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <span>{getDestinationLabel(selectedNotification.href)}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
