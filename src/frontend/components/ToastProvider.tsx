'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { getStoredClientUser } from '@/lib/clientDataCache';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface NotificationDetail {
  label: string;
  value: string;
}

export interface ToastOptions {
  dedupeKey?: string;
  href?: string;
  details?: NotificationDetail[];
  accountId?: string | null;
  persist?: boolean;
  duration?: number;
}

export interface ToastInput extends ToastOptions {
  title?: string;
  message: string;
  type?: ToastType;
}

export interface NotificationItem {
  id: string;
  dedupeKey?: string;
  type: ToastType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  href?: string;
  details?: NotificationDetail[];
}

interface ToastItem extends Required<Pick<ToastInput, 'message' | 'type'>> {
  id: string;
  title?: string;
}

interface ToastContextValue {
  showToast: (input: ToastInput | string, type?: ToastType) => void;
  toast: {
    success: (message: string, title?: string, options?: ToastOptions) => void;
    error: (message: string, title?: string, options?: ToastOptions) => void;
    info: (message: string, title?: string, options?: ToastOptions) => void;
    warning: (message: string, title?: string, options?: ToastOptions) => void;
  };
  notifications: NotificationItem[];
  unreadCount: number;
  setNotificationAccountScope: (accountId: string | null) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
}

const LEGACY_NOTIFICATIONS_KEY = 'lirc_notifications_v1';
const NOTIFICATIONS_KEY_PREFIX = 'lirc_notifications_v2_';
const MAX_STORED_NOTIFICATIONS = 50;

function getStorageKeyForAccount(accountId: string | null): string | null {
  if (!accountId || !accountId.trim()) return null;
  return `${NOTIFICATIONS_KEY_PREFIX}${accountId.trim()}`;
}

function readNotificationsForAccount(accountId: string | null): NotificationItem[] {
  if (typeof window === 'undefined') return [];
  const key = getStorageKeyForAccount(accountId);
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is NotificationItem =>
          Boolean(item && typeof item.id === 'string' && typeof item.message === 'string')
      )
      .slice(0, MAX_STORED_NOTIFICATIONS);
  } catch {
    return [];
  }
}

function writeNotificationsForAccount(accountId: string | null, list: NotificationItem[]) {
  if (typeof window === 'undefined') return;
  const key = getStorageKeyForAccount(accountId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, MAX_STORED_NOTIFICATIONS)));
  } catch {
    // Ignore storage quota errors
  }
}

export function getNotificationVisual(type: ToastType) {
  switch (type) {
    case 'error':
      return {
        container: 'border-rose-200 border-l-4 border-l-[#8B1515]',
        iconWrap: 'bg-rose-50 text-[#8B1515]',
        Icon: AlertCircle,
        defaultTitle: 'Action Failed',
      };
    case 'warning':
      return {
        container: 'border-amber-200 border-l-4 border-l-amber-500',
        iconWrap: 'bg-amber-50 text-amber-600',
        Icon: AlertTriangle,
        defaultTitle: 'Notice',
      };
    case 'info':
      return {
        container: 'border-slate-200 border-l-4 border-l-slate-700',
        iconWrap: 'bg-slate-100 text-slate-700',
        Icon: Info,
        defaultTitle: 'Update',
      };
    default:
      return {
        container: 'border-emerald-200 border-l-4 border-l-emerald-600',
        iconWrap: 'bg-emerald-50 text-emerald-700',
        Icon: CheckCircle2,
        defaultTitle: 'Saved',
      };
  }
}

const ToastContext = createContext<ToastContextValue | null>(null);

const NOOP_TOAST: ToastContextValue = {
  showToast: () => {},
  toast: {
    success: () => {},
    error: () => {},
    info: () => {},
    warning: () => {},
  },
  notifications: [],
  unreadCount: 0,
  setNotificationAccountScope: () => {},
  markAsRead: () => {},
  markAllAsRead: () => {},
  removeNotification: () => {},
  clearNotifications: () => {},
};

export function useToast(): ToastContextValue {
  return useContext(ToastContext) ?? NOOP_TOAST;
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const accountScopeRef = useRef<string | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const setNotificationAccountScope = useCallback((accountId: string | null) => {
    const normalizedId = accountId && accountId.trim() ? accountId.trim() : null;
    if (accountScopeRef.current === normalizedId) return;
    accountScopeRef.current = normalizedId;
    setToasts([]);
    setNotifications(readNotificationsForAccount(normalizedId));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      // Remove legacy shared key so notifications from different accounts never mix
      localStorage.removeItem(LEGACY_NOTIFICATIONS_KEY);
    } catch {
      // Ignore storage cleanup error
    }
    const storedUser = getStoredClientUser();
    if (storedUser?.id) {
      setNotificationAccountScope(storedUser.id);
    }
  }, [setNotificationAccountScope]);

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (input: ToastInput | string, typeOverride?: ToastType) => {
      const normalized: ToastInput =
        typeof input === 'string' ? { message: input, type: typeOverride ?? 'success' } : input;
      const type = normalized.type ?? typeOverride ?? 'success';
      const duration = normalized.duration ?? (type === 'error' ? 5500 : 4200);
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const visual = getNotificationVisual(type);
      const resolvedTitle = normalized.title || visual.defaultTitle;

      if (normalized.accountId !== undefined) {
        setNotificationAccountScope(normalized.accountId);
      }

      setToasts((prev) => [
        ...prev.slice(-2),
        { id, type, title: normalized.title, message: normalized.message },
      ]);

      const activeScope = accountScopeRef.current;
      if (normalized.persist !== false && activeScope) {
        const nowIso = new Date().toISOString();
        setNotifications((prev) => {
          if (normalized.dedupeKey && prev.some((n) => n.dedupeKey === normalized.dedupeKey)) {
            return prev;
          }
          const recentDuplicate =
            prev[0] &&
            prev[0].type === type &&
            prev[0].title === resolvedTitle &&
            prev[0].message === normalized.message &&
            Date.now() - new Date(prev[0].createdAt).getTime() < 5000;
          if (recentDuplicate) return prev;

          const entry: NotificationItem = {
            id,
            dedupeKey: normalized.dedupeKey,
            type,
            title: resolvedTitle,
            message: normalized.message,
            createdAt: nowIso,
            read: false,
            href: normalized.href,
            details: normalized.details,
          };
          const next = [entry, ...prev].slice(0, MAX_STORED_NOTIFICATIONS);
          writeNotificationsForAccount(activeScope, next);
          return next;
        });
      }

      const timer = setTimeout(() => {
        dismissToast(id);
      }, duration);
      timersRef.current.set(id, timer);
    },
    [dismissToast, setNotificationAccountScope]
  );

  const markAsRead = useCallback((id: string) => {
    const scope = accountScopeRef.current;
    setNotifications((prev) => {
      const next = prev.map((item) =>
        item.id === id && !item.read ? { ...item, read: true } : item
      );
      writeNotificationsForAccount(scope, next);
      return next;
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    const scope = accountScopeRef.current;
    setNotifications((prev) => {
      const next = prev.map((item) => (item.read ? item : { ...item, read: true }));
      writeNotificationsForAccount(scope, next);
      return next;
    });
  }, []);

  const removeNotification = useCallback((id: string) => {
    const scope = accountScopeRef.current;
    setNotifications((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeNotificationsForAccount(scope, next);
      return next;
    });
  }, []);

  const clearNotifications = useCallback(() => {
    const scope = accountScopeRef.current;
    setNotifications([]);
    writeNotificationsForAccount(scope, []);
  }, []);

  const unreadCount = useMemo(
    () => notifications.reduce((count, item) => (item.read ? count : count + 1), 0),
    [notifications]
  );

  const toast = useMemo(
    () => ({
      success: (message: string, title?: string, options?: ToastOptions) =>
        showToast({ type: 'success', message, title, ...options }),
      error: (message: string, title?: string, options?: ToastOptions) =>
        showToast({ type: 'error', message, title, ...options }),
      info: (message: string, title?: string, options?: ToastOptions) =>
        showToast({ type: 'info', message, title, ...options }),
      warning: (message: string, title?: string, options?: ToastOptions) =>
        showToast({ type: 'warning', message, title, ...options }),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider
      value={{
        showToast,
        toast,
        notifications,
        unreadCount,
        setNotificationAccountScope,
        markAsRead,
        markAllAsRead,
        removeNotification,
        clearNotifications,
      }}
    >
      {children}

      {/* Global Floating Toast Stack (bottom-right so top-right action buttons stay clear) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((item) => {
          const style = getNotificationVisual(item.type);
          const Icon = style.Icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto bg-white rounded-lg shadow-lg border px-3.5 py-3 flex items-start gap-3 animate-fadeIn ${style.container}`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${style.iconWrap}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-slate-900 leading-tight">
                  {item.title || style.defaultTitle}
                </div>
                <div className="text-xs text-slate-600 mt-0.5 leading-snug break-words">
                  {item.message}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
