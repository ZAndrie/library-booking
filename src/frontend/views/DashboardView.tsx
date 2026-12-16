'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import RoomBookingFormFields, {
  RoomBookingFormState,
  createDynamicBookingState,
  buildBookingPurpose,
} from '@/frontend/components/RoomBookingFormFields';
import {
  DoorOpen,
  Laptop,
  CalendarPlus,
  Plus,
  ArrowRight,
  Users,
  Edit2,
  X,
  Send,
  BarChart3,
  TrendingUp,
  GraduationCap,
  AlertTriangle,
  CheckCircle2,
  Clock,
  BookOpen,
} from 'lucide-react';
import {
  DEFAULT_SYSTEM_POLICIES,
  SystemPolicyData,
  getRoomBookingDisplayState,
} from '@/lib/policyUtils';
import {
  fetchClientPolicies,
  fetchClientUser,
  getStoredClientUser,
} from '@/lib/clientDataCache';
import { useToast } from '@/frontend/components/ToastProvider';

interface Room {
  _id: string;
  name: string;
  roomNumber: string;
  capacity: number;
  facilities: string[];
  status: 'available' | 'maintenance' | 'closed';
  location: string;
  notes?: string;
}

interface LaptopItem {
  _id: string;
  assetTag: string;
  brand: string;
  model: string;
  specs: string;
  status: 'available' | 'borrowed' | 'under_maintenance' | 'decommissioned';
  condition: 'excellent' | 'good' | 'fair' | 'damaged';
  location: string;
  accessoriesIncluded: string[];
}

interface StatsData {
  rooms: {
    total: number;
    available: number;
    maintenance: number;
    currentlyOccupied: number;
    todayTotal: number;
    todayUsers?: number;
    pendingCheckout?: number;
  };
  laptops: {
    total: number;
    available: number;
    borrowed: number;
    maintenance: number;
    overdue: number;
  };
}

interface DashboardAnalytics {
  totals: {
    roomBookings: number;
    roomUsers: number;
    roomCompleted: number;
    laptopLoans: number;
    laptopUniqueBorrowers: number;
  };
  dailyTrend: {
    date: string;
    shortDay: string;
    label: string;
    roomUsers: number;
    roomBookings: number;
    laptopLoans: number;
  }[];
  topCourses: {
    course: string;
    department: string;
    roomUsers: number;
    roomBookings: number;
    laptopLoans: number;
    totalUsers: number;
  }[];
  topPurposes: {
    purpose: string;
    count: number;
  }[];
  roomUsage: {
    roomId: string;
    name: string;
    roomNumber: string;
    bookingsCount: number;
    totalUsers: number;
    isOccupiedNow: boolean;
    hasTimeEnded: boolean;
  }[];
}

export default function DashboardView() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(() => getStoredClientUser());
  const [stats, setStats] = useState<StatsData | null>(null);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [laptops, setLaptops] = useState<LaptopItem[]>([]);
  const [recentRooms, setRecentRooms] = useState<any[]>([]);
  const [recentLaptops, setRecentLaptops] = useState<any[]>([]);
  const [policies, setPolicies] = useState<SystemPolicyData>(DEFAULT_SYSTEM_POLICIES);
  const [loading, setLoading] = useState(true);

  // Quick Room Booking Modal
  const [showBookModal, setShowBookModal] = useState(false);
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<Room | null>(null);
  const [bookingFormData, setBookingFormData] = useState<RoomBookingFormState>(() =>
    createDynamicBookingState()
  );
  const [bookingError, setBookingError] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Quick Laptop Lending Modal
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [selectedLaptopForCheckout, setSelectedLaptopForCheckout] = useState<LaptopItem | null>(null);
  const [checkoutFormData, setCheckoutFormData] = useState({
    borrowerName: '',
    borrowerId: '',
    department: '',
    course: '',
    yearLevel: '',
    borrowerEmail: '',
    dueTime: '17:00',
    notes: '',
  });
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  const [currentDateFormatted, setCurrentDateFormatted] = useState('');

  useEffect(() => {
    const now = new Date();
    setCurrentDateFormatted(
      now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    );
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, roomsRes, laptopsRes, nextPolicies] = await Promise.all([
        fetch('/api/dashboard/stats'),
        fetch('/api/rooms'),
        fetch('/api/laptops'),
        fetchClientPolicies(),
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.stats);
        setAnalytics(statsData.analytics || null);
        setRecentRooms(statsData.recentRoomBookings || []);
        setRecentLaptops(statsData.recentLaptopLoans || []);
      }

      if (roomsRes.ok) {
        const roomsData = await roomsRes.json();
        setRooms(roomsData.rooms || []);
      }

      if (laptopsRes.ok) {
        const laptopsData = await laptopsRes.json();
        setLaptops(laptopsData.laptops || []);
      }

      setPolicies(nextPolicies);
      setCheckoutFormData((prev) => ({
        ...prev,
        dueTime: nextPolicies.operatingHoursEnd,
      }));
    } catch (err) {
      console.error('Failed to load overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const stored = getStoredClientUser();
    if (stored) setCurrentUser(stored);
    fetchClientUser()
      .then((u) => u && setCurrentUser(u))
      .catch(console.error);
    fetchDashboardData();
  }, []);

  const handleOpenBookModal = (room: Room) => {
    setSelectedRoomForBooking(room);
    setBookingError('');
    setBookingFormData(createDynamicBookingState(room._id, policies.maxSlotDurationHours));
    setShowBookModal(true);
  };

  const handleQuickBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomForBooking) return;
    setBookingError('');

    const purposeResult = buildBookingPurpose(
      bookingFormData.selectedPurposes,
      bookingFormData.otherPurpose
    );
    if (purposeResult.error) {
      setBookingError(purposeResult.error);
      return;
    }

    const parsedUsers = Number(bookingFormData.attendeesCount);
    if (!bookingFormData.attendeesCount.trim() || isNaN(parsedUsers) || parsedUsers < 1) {
      setBookingError('Please enter a valid number of students.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const startDateTime = new Date(`${bookingFormData.date}T${bookingFormData.startTime}:00`);
      const endDateTime = new Date(`${bookingFormData.date}T${bookingFormData.endTime}:00`);

      const res = await fetch('/api/room-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: selectedRoomForBooking._id,
          borrowerName: bookingFormData.borrowerName,
          department: bookingFormData.department,
          course: bookingFormData.course,
          yearLevel: bookingFormData.yearLevel,
          courseAndYear: bookingFormData.courseAndYear,
          startTime: startDateTime.toISOString(),
          endTime: endDateTime.toISOString(),
          purpose: purposeResult.purpose,
          purposes: purposeResult.purposes,
          attendeesCount: parsedUsers,
          adminOverride: bookingFormData.adminOverride,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not save booking';
        setBookingError(msg);
        toast.error(msg, 'Booking Failed');
      } else {
        toast.success(
          `Booked ${selectedRoomForBooking.name} for ${bookingFormData.borrowerName}.`,
          'Booking Saved'
        );
        setShowBookModal(false);
        fetchDashboardData();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      setBookingError(err.message);
      toast.error(err.message || 'Could not save booking');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleOpenCheckoutModal = (laptop: LaptopItem) => {
    setSelectedLaptopForCheckout(laptop);
    setCheckoutFormData({
      borrowerName: '',
      borrowerId: '',
      department: '',
      course: '',
      yearLevel: '',
      borrowerEmail: '',
      dueTime: policies.operatingHoursEnd,
      notes: '',
    });
    setShowCheckoutModal(true);
  };

  const handleQuickCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLaptopForCheckout) return;
    setCheckoutSubmitting(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const dueDateTime = new Date(`${todayStr}T${checkoutFormData.dueTime}:00`);

      const res = await fetch('/api/laptop-loans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          laptopId: selectedLaptopForCheckout._id,
          borrowerName: checkoutFormData.borrowerName,
          borrowerId: checkoutFormData.borrowerId,
          department: checkoutFormData.department || undefined,
          course: checkoutFormData.course || undefined,
          yearLevel: checkoutFormData.yearLevel || undefined,
          borrowerEmail: checkoutFormData.borrowerEmail,
          dueAt: dueDateTime.toISOString(),
          checkoutNotes: checkoutFormData.notes,
          checkoutAccessories: selectedLaptopForCheckout.accessoriesIncluded || ['Charger'],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not lend laptop', 'Borrowing Failed');
      } else {
        toast.success(
          `Laptop ${selectedLaptopForCheckout.assetTag} lent to ${checkoutFormData.borrowerName}.`,
          'Laptop Lent Out'
        );
        setShowCheckoutModal(false);
        fetchDashboardData();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not lend laptop', 'Borrowing Failed');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const totalRooms = stats?.rooms.total ?? rooms.length;
  const occupiedRoomsNow = stats?.rooms.currentlyOccupied ?? 0;
  const openRoomsNow = Math.max(
    0,
    (stats?.rooms.available ?? rooms.filter((r) => r.status === 'available').length) -
      occupiedRoomsNow
  );
  const pendingRoomCheckout = stats?.rooms.pendingCheckout ?? 0;
  const totalLaptopsCount = stats?.laptops.total ?? laptops.length;
  const availableLaptopsCount =
    stats?.laptops.available ?? laptops.filter((l) => l.status === 'available').length;
  const overdueLaptopsCount = stats?.laptops.overdue ?? 0;
  const attentionTotal = pendingRoomCheckout + overdueLaptopsCount;

  const dailyTrend = analytics?.dailyTrend || [];
  const maxTrendBar = Math.max(
    1,
    ...dailyTrend.map((d) => Math.max(d.roomUsers, d.laptopLoans))
  );
  const trendWeekRoomUsers = dailyTrend.reduce((sum, d) => sum + d.roomUsers, 0);
  const trendWeekLaptopLoans = dailyTrend.reduce((sum, d) => sum + d.laptopLoans, 0);

  const topCourses = analytics?.topCourses || [];
  const maxCourseUsers = Math.max(1, ...topCourses.map((c) => c.totalUsers));

  const topPurposes = analytics?.topPurposes || [];
  const maxPurposeCount = Math.max(1, ...topPurposes.map((p) => p.count));

  const roomUsage = analytics?.roomUsage || [];
  const maxRoomUsers = Math.max(1, ...roomUsage.map((r) => r.totalUsers));
  const roomUsageById = new Map(roomUsage.map((r) => [r.roomId, r]));

  return (
    <>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Library Overview
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {currentDateFormatted || 'Daily room bookings, laptop loans, and usage analytics'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#8B1515]" />
              <span>Full Reports</span>
            </Link>
            <Link
              href="/rooms?action=new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Booking</span>
            </Link>
            <Link
              href="/laptops?action=checkout"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>Lend Laptop</span>
            </Link>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200/90 border-t-2 border-t-[#8B1515] rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">Rooms Open Now</div>
                <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                  {loading ? '—' : `${openRoomsNow} / ${totalRooms}`}
                </div>
              </div>
              <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200/70 text-[#8B1515] flex items-center justify-center shrink-0">
                <DoorOpen className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#8B1515] rounded-full transition-all"
                  style={{
                    width: totalRooms > 0 ? `${Math.round((occupiedRoomsNow / totalRooms) * 100)}%` : '0%',
                  }}
                />
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-between">
                <span>{occupiedRoomsNow} in session</span>
                <span>{stats?.rooms.todayTotal ?? 0} bookings today</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 border-t-2 border-t-amber-500 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Room Users</div>
                <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                  {loading ? '—' : analytics?.totals.roomUsers ?? 0}
                </div>
              </div>
              <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-700 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{analytics?.totals.roomBookings ?? 0} total sessions</span>
              <span className="font-medium text-slate-700">
                {stats?.rooms.todayUsers ?? 0} today
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 border-t-2 border-t-slate-800 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">Laptop Borrowing</div>
                <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                  {loading ? '—' : `${availableLaptopsCount} / ${totalLaptopsCount}`}
                </div>
              </div>
              <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                <Laptop className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{analytics?.totals.laptopUniqueBorrowers ?? 0} borrowers</span>
              <span className="font-medium text-slate-700">
                {analytics?.totals.laptopLoans ?? 0} total loans
              </span>
            </div>
          </div>

          <div
            className={`bg-white border rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between ${
              attentionTotal > 0
                ? 'border-orange-200 border-t-2 border-t-orange-500'
                : 'border-slate-200/90 border-t-2 border-t-emerald-600'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">Desk Alerts</div>
                <div
                  className={`text-2xl font-bold mt-1 tabular-nums ${
                    attentionTotal > 0 ? 'text-[#8B1515]' : 'text-emerald-700'
                  }`}
                >
                  {loading ? '—' : attentionTotal}
                </div>
              </div>
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  attentionTotal > 0
                    ? 'bg-orange-50 border-orange-200 text-orange-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                {attentionTotal > 0 ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] flex items-center justify-between gap-2">
              {attentionTotal === 0 ? (
                <span className="text-slate-500">All rooms and laptops on time</span>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  {pendingRoomCheckout > 0 && (
                    <Link
                      href="/rooms?filter=ended"
                      className="text-orange-800 font-medium hover:underline"
                    >
                      {pendingRoomCheckout} room ended
                    </Link>
                  )}
                  {overdueLaptopsCount > 0 && (
                    <Link
                      href="/laptops?tab=overdue"
                      className="text-[#8B1515] font-medium hover:underline"
                    >
                      {overdueLaptopsCount} overdue
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Admin Analytics Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 7-Day Usage Activity Chart */}
          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#8B1515]" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">7-Day Library Activity</h2>
                  <p className="text-[11px] text-slate-500">
                    Daily discussion room students and laptop loans
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#8B1515]" />
                  <span>Room Users ({trendWeekRoomUsers})</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
                  <span>Laptop Loans ({trendWeekLaptopLoans})</span>
                </span>
              </div>
            </div>

            {dailyTrend.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                No activity recorded in the last 7 days.
              </div>
            ) : (
              <div className="pt-2">
                <div className="h-44 flex items-end justify-between gap-2 sm:gap-3 px-1 border-b border-slate-200">
                  {dailyTrend.map((day) => {
                    const roomHeightPct =
                      day.roomUsers > 0
                        ? Math.max(10, Math.round((day.roomUsers / maxTrendBar) * 100))
                        : 0;
                    const laptopHeightPct =
                      day.laptopLoans > 0
                        ? Math.max(10, Math.round((day.laptopLoans / maxTrendBar) * 100))
                        : 0;

                    return (
                      <div
                        key={day.date}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"
                      >
                        <div className="w-full h-full flex items-end justify-center gap-1 pb-0.5">
                          <div className="flex-1 max-w-[18px] h-full flex flex-col items-center justify-end">
                            {day.roomUsers > 0 && (
                              <span className="text-[10px] font-semibold text-slate-600 mb-0.5 tabular-nums">
                                {day.roomUsers}
                              </span>
                            )}
                            <div
                              title={`${day.label}: ${day.roomUsers} room users (${day.roomBookings} bookings)`}
                              className="w-full rounded-t bg-[#8B1515] group-hover:bg-[#721111] transition-all min-h-[2px]"
                              style={{ height: roomHeightPct ? `${roomHeightPct}%` : '2px', opacity: day.roomUsers > 0 ? 1 : 0.15 }}
                            />
                          </div>

                          <div className="flex-1 max-w-[18px] h-full flex flex-col items-center justify-end">
                            {day.laptopLoans > 0 && (
                              <span className="text-[10px] font-semibold text-amber-700 mb-0.5 tabular-nums">
                                {day.laptopLoans}
                              </span>
                            )}
                            <div
                              title={`${day.label}: ${day.laptopLoans} laptop loans`}
                              className="w-full rounded-t bg-amber-500 group-hover:bg-amber-600 transition-all min-h-[2px]"
                              style={{ height: laptopHeightPct ? `${laptopHeightPct}%` : '2px', opacity: day.laptopLoans > 0 ? 1 : 0.15 }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 sm:gap-3 px-1 pt-2">
                  {dailyTrend.map((day) => (
                    <div key={day.date} className="flex-1 text-center">
                      <div className="text-[11px] font-medium text-slate-700">{day.shortDay}</div>
                      <div className="text-[10px] text-slate-400">{day.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Usage by Course / Program */}
          <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#8B1515]" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">Usage by Course</h2>
                  <p className="text-[11px] text-slate-500">Top student programs across desks</p>
                </div>
              </div>
              <Link
                href="/admin/reports"
                className="text-xs font-medium text-[#8B1515] hover:underline"
              >
                Full report
              </Link>
            </div>

            {topCourses.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No course usage recorded yet.
              </div>
            ) : (
              <div className="space-y-3 flex-1">
                {topCourses.map((c) => {
                  const roomPct = Math.round((c.roomUsers / maxCourseUsers) * 100);
                  const laptopPct = Math.round((c.laptopLoans / maxCourseUsers) * 100);
                  return (
                    <div key={c.course} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-slate-900">{c.course}</span>
                          {c.department && c.department !== '—' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                              {c.department}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 tabular-nums shrink-0">
                          <span className="font-semibold text-slate-900">{c.totalUsers}</span> users (
                          {c.roomUsers} room, {c.laptopLoans} laptop)
                        </div>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                        {c.roomUsers > 0 && (
                          <div
                            className="h-full bg-[#8B1515]"
                            style={{ width: `${Math.max(4, roomPct)}%` }}
                          />
                        )}
                        {c.laptopLoans > 0 && (
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${Math.max(4, laptopPct)}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Room Utilization & Study Purposes */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#8B1515]" />
                <h3 className="text-sm font-semibold text-slate-900">Room Utilization</h3>
              </div>
              <span className="text-[11px] text-slate-500">All recorded sessions</span>
            </div>

            {roomUsage.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No room usage recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {roomUsage.map((r) => (
                  <div key={r.roomId} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-slate-900 truncate">{r.name}</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {r.roomNumber}
                        </span>
                        {r.hasTimeEnded ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-50 text-orange-800 font-medium">
                            Time Ended
                          </span>
                        ) : r.isOccupiedNow ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                            In Session
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-slate-600 tabular-nums shrink-0">
                        <strong className="text-slate-900">{r.totalUsers}</strong> students •{' '}
                        {r.bookingsCount} bookings
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#8B1515] rounded-full"
                        style={{
                          width:
                            r.totalUsers > 0
                              ? `${Math.max(5, Math.round((r.totalUsers / maxRoomUsers) * 100))}%`
                              : '0%',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900">Study Purposes</h3>
              </div>
              <span className="text-[11px] text-slate-500">Top room booking reasons</span>
            </div>

            {topPurposes.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No study purposes recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {topPurposes.map((p) => (
                  <div key={p.purpose} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800 truncate">{p.purpose}</span>
                      <span className="text-[11px] font-semibold text-slate-900 tabular-nums shrink-0">
                        {p.count} {p.count === 1 ? 'session' : 'sessions'}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{
                          width: `${Math.max(6, Math.round((p.count / maxPurposeCount) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Discussion Rooms Section */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Discussion Rooms</h2>
            <Link
              href="/rooms"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B1515] hover:underline"
            >
              <span>Manage all rooms</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {rooms.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              <DoorOpen className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-800 text-sm">No discussion rooms added yet</p>
              <Link
                href="/rooms"
                className="inline-block mt-3 px-3.5 py-1.5 bg-[#8B1515] text-white font-semibold rounded-lg text-xs"
              >
                Add Rooms
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => {
                const isRoomEnabled = room.status === 'available';
                const liveUsage = roomUsageById.get(room._id);
                const isOccupied = Boolean(liveUsage?.isOccupiedNow);
                const hasEnded = Boolean(liveUsage?.hasTimeEnded);

                return (
                  <div
                    key={room._id}
                    className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-950">{room.name}</h3>
                            <span className="font-mono text-[11px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                              {room.roomNumber}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{room.location}</p>
                        </div>

                        {!isRoomEnabled ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Unavailable
                          </span>
                        ) : hasEnded ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-orange-50 text-orange-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                            Time Ended
                          </span>
                        ) : isOccupied ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-rose-50 text-[#8B1515]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#8B1515]" />
                            In Session
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Available
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>Up to {room.capacity} students</span>
                        </span>
                        {liveUsage && liveUsage.bookingsCount > 0 && (
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {liveUsage.bookingsCount} total bookings
                          </span>
                        )}
                      </div>

                      {room.facilities && room.facilities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {room.facilities.map((fac, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded"
                            >
                              {fac}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenBookModal(room)}
                        className="flex-1 bg-[#8B1515] hover:bg-[#721111] text-white text-xs font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Book</span>
                      </button>

                      <Link
                        href={`/rooms?roomId=${room._id}&tab=schedule`}
                        className="border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium py-2 px-3 rounded-lg transition-colors"
                      >
                        Schedule
                      </Link>

                      <Link
                        href={`/rooms?editRoomId=${room._id}`}
                        title="Edit room"
                        className="p-2 border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Laptops Section */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Laptops</h2>
            <Link
              href="/laptops"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B1515] hover:underline"
            >
              <span>Manage all laptops</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {laptops.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              <Laptop className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-800 text-sm">No laptops added yet</p>
              <Link
                href="/laptops"
                className="inline-block mt-3 px-3.5 py-1.5 bg-slate-900 text-white font-semibold rounded-lg text-xs"
              >
                Add Laptops
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {laptops.slice(0, 3).map((lap) => {
                const isAvailable = lap.status === 'available';
                return (
                  <div
                    key={lap._id}
                    className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {lap.assetTag}
                          </div>
                          <div className="text-sm font-semibold text-slate-950">
                            {lap.brand} {lap.model}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : lap.status === 'borrowed'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isAvailable
                            ? 'Available'
                            : lap.status === 'borrowed'
                            ? 'Borrowed'
                            : 'Maintenance'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1">
                        <div>{lap.specs}</div>
                        <div className="text-slate-500 capitalize">
                          {lap.condition} condition • {lap.location}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      {isAvailable ? (
                        <button
                          type="button"
                          onClick={() => handleOpenCheckoutModal(lap)}
                          className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Lend Laptop</span>
                        </button>
                      ) : (
                        <Link
                          href="/laptops"
                          className="block w-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium py-2 px-3 rounded-lg text-center transition-colors"
                        >
                          View Loan
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">Recent Room Bookings</h3>
              <Link href="/rooms" className="text-xs font-medium text-[#8B1515] hover:underline">
                View all
              </Link>
            </div>

            {recentRooms.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No room bookings recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentRooms.map((rb) => {
                  const displayState = getRoomBookingDisplayState(rb);
                  return (
                    <div
                      key={rb._id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {rb.roomId?.name || 'Room'} • {rb.borrowerName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {rb.courseAndYear || (rb.borrowerId ? `ID: ${rb.borrowerId}` : '')} •{' '}
                          {rb.purpose}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md shrink-0 ${displayState.badgeClass}`}
                      >
                        {displayState.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">Recent Laptop Loans</h3>
              <Link href="/laptops" className="text-xs font-medium text-[#8B1515] hover:underline">
                View all
              </Link>
            </div>

            {recentLaptops.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No laptop loans recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentLaptops.map((loan) => (
                  <div
                    key={loan._id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">
                        {loan.laptopId?.assetTag || 'Laptop'} • {loan.borrowerName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ID: {loan.borrowerId} • Due{' '}
                        {new Date(loan.dueAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium capitalize px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 shrink-0">
                      {loan.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick Room Booking Modal */}
      {showBookModal && selectedRoomForBooking && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-semibold text-base text-slate-950">
                  Book {selectedRoomForBooking.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedRoomForBooking.roomNumber} • Up to {selectedRoomForBooking.capacity}{' '}
                  students
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {bookingError}
              </div>
            )}

            <form onSubmit={handleQuickBookSubmit} className="space-y-3 text-xs">
              <RoomBookingFormFields
                formData={bookingFormData}
                setFormData={setBookingFormData}
                policies={policies}
                isAdmin={
                  currentUser?.role === 'admin' || currentUser?.role === 'super_admin'
                }
              />

              <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingSubmitting}
                  className="px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bookingSubmitting ? 'Saving...' : 'Save Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Laptop Lending Modal */}
      {showCheckoutModal && selectedLaptopForCheckout && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-semibold text-base text-slate-950">
                  Lend Laptop {selectedLaptopForCheckout.assetTag}
                </h3>
                <p className="text-xs text-slate-500 capitalize">
                  {selectedLaptopForCheckout.brand} {selectedLaptopForCheckout.model} •{' '}
                  {selectedLaptopForCheckout.condition} condition
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuickCheckoutSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    value={checkoutFormData.borrowerName}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, borrowerName: e.target.value })
                    }
                    placeholder="e.g. Maria Santos"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Student ID Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={checkoutFormData.borrowerId}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, borrowerId: e.target.value })
                    }
                    placeholder="e.g. 2026-99381"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={checkoutFormData.department}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      const matchedCourse = policies.courses.find(
                        (c) => c.code === checkoutFormData.course
                      );
                      const keepCourse =
                        !nextDept || !matchedCourse || matchedCourse.department === nextDept;
                      setCheckoutFormData({
                        ...checkoutFormData,
                        department: nextDept,
                        course: keepCourse ? checkoutFormData.course : '',
                      });
                    }}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="">All Departments</option>
                    {policies.departments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Course / Program *
                  </label>
                  <select
                    required
                    value={checkoutFormData.course}
                    onChange={(e) => {
                      const nextCourse = e.target.value;
                      const matched = policies.courses.find((c) => c.code === nextCourse);
                      setCheckoutFormData({
                        ...checkoutFormData,
                        course: nextCourse,
                        department: matched ? matched.department : checkoutFormData.department,
                      });
                    }}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="">Select course...</option>
                    {policies.courses
                      .filter(
                        (c) =>
                          !checkoutFormData.department ||
                          c.department === checkoutFormData.department
                      )
                      .map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Year Level *</label>
                  <select
                    required
                    value={checkoutFormData.yearLevel}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, yearLevel: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="">Select year...</option>
                    {policies.yearLevels.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email (optional)</label>
                  <input
                    type="email"
                    value={checkoutFormData.borrowerEmail}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, borrowerEmail: e.target.value })
                    }
                    placeholder="student@cjc.edu.ph"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Due Time Today *</label>
                  <input
                    type="time"
                    required
                    value={checkoutFormData.dueTime}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, dueTime: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes (optional)</label>
                <input
                  type="text"
                  value={checkoutFormData.notes}
                  onChange={(e) =>
                    setCheckoutFormData({ ...checkoutFormData, notes: e.target.value })
                  }
                  placeholder="e.g. Includes charger and sleeve"
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={checkoutSubmitting}
                  className="px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {checkoutSubmitting ? 'Saving...' : 'Confirm Lending'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
