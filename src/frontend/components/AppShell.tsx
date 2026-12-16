'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ClientUserProfile,
  clearClientUserCache,
  fetchClientPolicies,
  fetchClientUser,
  getStoredClientUser,
} from '@/lib/clientDataCache';
import { formatTime12h, getManilaTimeHHMM } from '@/lib/policyUtils';
import { useToast } from '@/frontend/components/ToastProvider';
import NotificationBell from '@/frontend/components/NotificationBell';
import {
  LayoutDashboard,
  DoorOpen,
  Laptop,
  LogOut,
  Menu,
  X,
  Users,
  FileText,
  Sliders,
  BarChart3,
  TrendingUp,
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

type UserProfile = ClientUserProfile;

interface NavItem {
  label: string;
  href: string;
  icon: any;
  badge?: string;
  onClick?: () => void;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast, setNotificationAccountScope } = useToast();
  const [user, setUser] = useState<UserProfile | null>(() => getStoredClientUser());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expiredRoomsCount, setExpiredRoomsCount] = useState(0);
  const [overdueLaptopsCount, setOverdueLaptopsCount] = useState(0);
  const alertedEventKeysRef = useRef<Set<string>>(new Set());

  const [isRoomsPortal, isLaptopsPortal, isAdminPortal] = [
    pathname.startsWith('/rooms'),
    pathname.startsWith('/laptops'),
    pathname.startsWith('/admin'),
  ];
  const isDashboard = pathname.startsWith('/dashboard');

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isSuperAdmin = user?.role === 'super_admin';
  const isStaff = user?.role === 'staff';

  const isUnauthorizedStaffRoute =
    isStaff &&
    (isDashboard ||
      isAdminPortal ||
      !user?.portal ||
      (user.portal === 'rooms' && isLaptopsPortal) ||
      (user.portal === 'laptops' && isRoomsPortal));

  useEffect(() => {
    if (!isStaff) return;
    if (isUnauthorizedStaffRoute) {
      const target =
        user?.portal === 'rooms'
          ? '/rooms'
          : user?.portal === 'laptops'
          ? '/laptops'
          : '/login';
      router.replace(target);
    }
  }, [isStaff, isUnauthorizedStaffRoute, user?.portal, router]);

  useEffect(() => {
    const stored = getStoredClientUser();
    if (stored) {
      setUser(stored);
    }

    let cancelled = false;
    fetchClientUser().then((nextUser) => {
      if (cancelled) return;
      if (nextUser) {
        setUser(nextUser);
      } else {
        router.push('/login');
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setNotificationAccountScope(user?.id || null);
  }, [user?.id, setNotificationAccountScope]);

  // Live monitor: alert staff/admin when booked room sessions or laptop loans pass allotted time
  useEffect(() => {
    if (!user) return;

    const canMonitorRooms =
      user.role === 'admin' || user.role === 'super_admin' || user.portal === 'rooms';
    const canMonitorLaptops =
      user.role === 'admin' || user.role === 'super_admin' || user.portal === 'laptops';
    if (!canMonitorRooms && !canMonitorLaptops) return;

    alertedEventKeysRef.current.clear();
    const ALERT_STORAGE_KEY = `lirc_time_alerts_v2_${user.id}_${user.portal || user.role}`;
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(ALERT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => alertedEventKeysRef.current.add(String(k)));
          }
        }
      } catch {
        // Ignore malformed storage
      }
    }

    const rememberAlert = (key: string) => {
      alertedEventKeysRef.current.add(key);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(
            ALERT_STORAGE_KEY,
            JSON.stringify(Array.from(alertedEventKeysRef.current).slice(-100))
          );
        } catch {
          // Ignore storage quota errors
        }
      }
    };

    let cachedActiveBookings: any[] = [];
    let cachedActiveLoans: any[] = [];
    let graceMinutes = 15;
    let cancelled = false;

    const evaluateTimers = () => {
      if (cancelled) return;
      const nowMs = Date.now();
      const graceMs = graceMinutes * 60 * 1000;

      if (canMonitorRooms) {
        const expired = cachedActiveBookings.filter((b) => {
          if (b.status !== 'active') return false;
          const endMs = new Date(b.endTime).getTime();
          return !isNaN(endMs) && nowMs > endMs;
        });
        setExpiredRoomsCount(expired.length);

        expired.forEach((b) => {
          const key = `room-ended:${b._id}:${b.endTime}`;
          if (!alertedEventKeysRef.current.has(key)) {
            rememberAlert(key);
            const roomLabel = b.roomId?.name
              ? `${b.roomId.name}${b.roomId.roomNumber ? ` (${b.roomId.roomNumber})` : ''}`
              : 'Discussion Room';
            const endStr = formatTime12h(getManilaTimeHHMM(new Date(b.endTime)));
            const roomDetails = [
              { label: 'Room', value: roomLabel },
              { label: 'Student', value: b.borrowerName || 'Student' },
              ...(b.courseAndYear ? [{ label: 'Course & Year', value: b.courseAndYear }] : []),
              { label: 'Ended At', value: endStr },
              ...(b.attendeesCount ? [{ label: 'Students', value: `${b.attendeesCount}` }] : []),
            ];
            toast.warning(
              `${roomLabel} (${b.borrowerName}) passed allotted time at ${endStr}. Ready for check-out.`,
              'Room Time Ended',
              { dedupeKey: key, href: '/rooms?filter=ended', details: roomDetails }
            );
          }
        });
      }

      if (canMonitorLaptops) {
        const pastDue = cachedActiveLoans.filter((l) => {
          if (l.status !== 'active') return false;
          const dueMs = new Date(l.dueAt).getTime();
          return !isNaN(dueMs) && nowMs > dueMs;
        });
        const overdue = pastDue.filter(
          (l) => nowMs > new Date(l.dueAt).getTime() + graceMs
        );
        setOverdueLaptopsCount(overdue.length);

        pastDue.forEach((l) => {
          const dueDate = new Date(l.dueAt);
          const dueMs = dueDate.getTime();
          const dueStr = formatTime12h(getManilaTimeHHMM(dueDate));
          const unitLabel = l.laptopId?.assetTag || 'Laptop';
          const loanDetails = [
            { label: 'Laptop', value: unitLabel },
            { label: 'Student', value: l.borrowerName || 'Student' },
            ...(l.borrowerId ? [{ label: 'Student ID', value: l.borrowerId }] : []),
            ...(l.courseAndYear ? [{ label: 'Course & Year', value: l.courseAndYear }] : []),
            { label: 'Due Time', value: dueStr },
          ];

          if (nowMs > dueMs + graceMs) {
            const overdueKey = `loan-overdue:${l._id}:${l.dueAt}`;
            if (!alertedEventKeysRef.current.has(overdueKey)) {
              rememberAlert(overdueKey);
              toast.error(
                `${unitLabel} (${l.borrowerName}) is overdue — return was due at ${dueStr}.`,
                'Laptop Overdue',
                { dedupeKey: overdueKey, href: '/laptops?tab=overdue', details: loanDetails }
              );
            }
          } else if (graceMinutes > 0) {
            const dueKey = `loan-due:${l._id}:${l.dueAt}`;
            if (!alertedEventKeysRef.current.has(dueKey)) {
              rememberAlert(dueKey);
              toast.warning(
                `${unitLabel} (${l.borrowerName}) reached due time at ${dueStr} (${graceMinutes}m grace window active).`,
                'Laptop Due Now',
                { dedupeKey: dueKey, href: '/laptops', details: loanDetails }
              );
            }
          }
        });
      }
    };

    const pollActiveRecords = async () => {
      try {
        const [policies, bookingsData, loansData] = await Promise.all([
          fetchClientPolicies(),
          canMonitorRooms
            ? fetch('/api/room-bookings?status=active').then((r) => (r.ok ? r.json() : null))
            : Promise.resolve(null),
          canMonitorLaptops
            ? fetch('/api/laptop-loans?status=active').then((r) => (r.ok ? r.json() : null))
            : Promise.resolve(null),
        ]);
        if (cancelled) return;
        graceMinutes = policies.overdueGraceMinutes ?? 15;
        if (Array.isArray(bookingsData?.bookings)) {
          cachedActiveBookings = bookingsData.bookings;
        }
        if (Array.isArray(loansData?.loans)) {
          cachedActiveLoans = loansData.loans;
        }
        evaluateTimers();
      } catch {
        // Ignore transient network errors during background poll
      }
    };

    const initialTimer = setTimeout(pollActiveRecords, 1200);
    const handleRefreshEvent = () => {
      pollActiveRecords();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('lirc-monitor-refresh', handleRefreshEvent);
    }
    const pollInterval = setInterval(pollActiveRecords, 60_000);
    const tickInterval = setInterval(evaluateTimers, 20_000);

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('lirc-monitor-refresh', handleRefreshEvent);
      }
      clearInterval(pollInterval);
      clearInterval(tickInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role, user?.portal]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      clearClientUserCache();
      setNotificationAccountScope(null);
      toast.info('Your desk session has ended.', 'Signed Out', { persist: false });
      router.push('/login');
      router.refresh();
    }
  };

  const getNavSections = (): NavSection[] => {
    if (!isAdmin) {
      const assignedPortal = user?.portal || (isLaptopsPortal ? 'laptops' : 'rooms');
      return [
        {
          label: 'Desk',
          items: [
            assignedPortal === 'laptops'
              ? { label: 'Laptop Borrowing', href: '/laptops', icon: Laptop }
              : { label: 'Discussion Rooms', href: '/rooms', icon: DoorOpen },
          ],
        },
      ];
    }

    const sections: NavSection[] = [
      {
        label: 'Overview',
        items: [
          { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
          { label: 'Analytics', href: '/admin/analytics', icon: TrendingUp },
        ],
      },
      {
        label: 'Desks',
        items: [
          { label: 'Discussion Rooms', href: '/rooms', icon: DoorOpen },
          { label: 'Laptop Borrowing', href: '/laptops', icon: Laptop },
        ],
      },
      {
        label: 'Management',
        items: [
          { label: 'Reports', href: '/admin/reports', icon: BarChart3 },
          { label: 'Staff & Admins', href: '/admin/users', icon: Users },
          { label: 'Activity History', href: '/admin/audit', icon: FileText },
          { label: 'Library Settings', href: '/admin/settings', icon: Sliders },
        ],
      },
    ];

    return sections;
  };

  const navSections = getNavSections();
  const roleLabel =
    user?.role === 'super_admin'
      ? 'Super Admin'
      : user?.role === 'admin'
      ? 'Admin'
      : 'Staff';

  const headerContextTitle = isRoomsPortal
    ? 'Discussion Rooms'
    : isLaptopsPortal
    ? 'Laptop Borrowing'
    : pathname.startsWith('/admin/analytics')
    ? 'Library Analytics'
    : pathname.startsWith('/admin/reports')
    ? 'Usage Reports'
    : pathname.startsWith('/admin/users')
    ? 'Staff & Admins'
    : pathname.startsWith('/admin/audit')
    ? 'Activity History'
    : pathname.startsWith('/admin/settings')
    ? 'Library Settings'
    : 'Library Overview';

  const headerContextSubtitle = isRoomsPortal
    ? '2nd Floor, Norbert Building'
    : isLaptopsPortal
    ? 'Library Circulation Counter'
    : pathname.startsWith('/admin/analytics')
    ? 'Usage trends, busiest hours, and student insights'
    : isAdminPortal
    ? 'Reports, accounts, activity logs, and library settings'
    : 'Cor Jesu College Learning Information and Resource Center';

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-slate-900 flex flex-col md:flex-row font-sans">
      {/* Mobile Top Bar */}
      <div className="md:hidden bg-[#7A1212] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-50 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
            <img
              src="/cjc-logo.png"
              alt="Cor Jesu College"
              width={32}
              height={32}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="font-semibold text-sm leading-tight">Cor Jesu College</div>
            <div className="text-[11px] text-rose-100/80">{headerContextTitle}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell variant="dark" />
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Left Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 h-screen w-60 bg-[#7A1212] text-white flex flex-col justify-between z-40 transition-transform duration-200 border-r border-black/10 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex-1 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-4 px-3 space-y-5">
          {/* School Brand */}
          <div className="flex items-center gap-2.5 px-2 pb-3.5 border-b border-white/15">
            <div className="w-9 h-9 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
              <img
                src="/cjc-logo.png"
                alt="Cor Jesu College"
                width={36}
                height={36}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm leading-tight text-white truncate">
                Cor Jesu College
              </div>
              <div className="text-[11px] text-rose-100/75 truncate">
                Library Desk
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="space-y-4">
            {navSections.map((section) => (
              <div key={section.label} className="space-y-1">
                <div className="px-2.5 text-[11px] font-medium text-rose-100/60">
                  {section.label}
                </div>
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const itemPath = item.href.split('?')[0];

                    let isCurrent = false;
                    if (item.href === '#logout') {
                      isCurrent = false;
                    } else if (item.href === '/dashboard') {
                      isCurrent = pathname === '/dashboard';
                    } else if (item.href === '/rooms') {
                      isCurrent = pathname.startsWith('/rooms');
                    } else if (item.href === '/laptops') {
                      isCurrent = pathname.startsWith('/laptops');
                    } else {
                      isCurrent = pathname === itemPath;
                    }

                    if (item.onClick) {
                      return (
                        <button
                          key={item.label}
                          onClick={() => {
                            setMobileMenuOpen(false);
                            item.onClick?.();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-rose-100/85 hover:bg-white/10 hover:text-white transition-colors text-left cursor-pointer"
                        >
                          <Icon className="w-4 h-4 text-rose-200/80 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    }

                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        prefetch={true}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                          isCurrent
                            ? 'bg-white/15 text-white font-semibold'
                            : 'text-rose-100/85 font-medium hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isCurrent ? 'text-white' : 'text-rose-200/80'
                            }`}
                          />
                          <span>{item.label}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Mobile User Footer */}
        <div className="md:hidden p-3 border-t border-white/15 bg-black/15">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center font-semibold text-xs text-white shrink-0">
                {user ? user.name.slice(0, 2).toUpperCase() : 'CJ'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {user?.name || 'Library Staff'}
                </div>
                <div className="text-[11px] text-rose-100/75 truncate">{roleLabel}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Desktop Top Header */}
        <header className="hidden md:flex items-center justify-between px-6 lg:px-8 h-14 bg-white border-b border-slate-200/90 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm font-semibold text-slate-900 truncate">
              {headerContextTitle}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-xs text-slate-500 truncate">{headerContextSubtitle}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {expiredRoomsCount > 0 && (
              <Link
                href="/rooms?filter=ended"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(
                      new CustomEvent('lirc-rooms-filter', { detail: { filter: 'ended' } })
                    );
                  }
                }}
                title="View room sessions past allotted time"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-50 hover:bg-orange-100 border border-orange-200 text-xs font-medium text-orange-800 transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                <span>
                  {expiredRoomsCount} {expiredRoomsCount === 1 ? 'room' : 'rooms'} time ended
                </span>
              </Link>
            )}

            {overdueLaptopsCount > 0 && (
              <Link
                href="/laptops?tab=overdue"
                title="View overdue laptop loans"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-medium text-[#8B1515] transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B1515]" />
                <span>
                  {overdueLaptopsCount} {overdueLaptopsCount === 1 ? 'laptop' : 'laptops'} overdue
                </span>
              </Link>
            )}

            {isStaff && user?.portal && (
              <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80">
                {user.portal === 'rooms' ? 'Discussion Rooms Shift' : 'Laptop Borrowing Shift'}
              </span>
            )}

            <NotificationBell variant="light" />

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-900 leading-tight">
                  {user?.name || 'Library Staff'}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight">{roleLabel}</div>
              </div>
              <div className="w-8 h-8 rounded-full bg-[#8B1515] text-white flex items-center justify-center font-semibold text-xs shrink-0">
                {user ? user.name.slice(0, 2).toUpperCase() : 'CJ'}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="ml-0.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 hover:text-[#8B1515] text-slate-700 text-xs font-medium transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {isUnauthorizedStaffRoute ? (
            <div className="py-16 text-center text-xs text-slate-500">
              Taking you to your desk...
            </div>
          ) : (
            children
          )}
        </main>

        <footer className="py-3.5 px-6 lg:px-8 border-t border-slate-200/80 bg-white text-xs text-slate-500 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>Cor Jesu College • Learning Information and Resource Center</span>
          <span>Digos City, Davao del Sur</span>
        </footer>
      </div>

      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
        />
      )}
    </div>
  );
}
