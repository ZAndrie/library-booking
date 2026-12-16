'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  DoorOpen,
  Laptop,
  Clock,
  CheckCircle2,
  GraduationCap,
  Building2,
  BookOpen,
  Users,
  AlertCircle,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import { AnalyticsSkeleton } from '@/frontend/components/Skeletons';

interface TrendBucket {
  date: string;
  shortDay: string;
  label: string;
  roomUsers: number;
  roomBookings: number;
  laptopLoans: number;
}

interface PeakHourBucket {
  hour: number;
  label: string;
  roomBookings: number;
  roomUsers: number;
  laptopLoans: number;
  totalActivity: number;
}

interface RoomUsageRow {
  roomId: string;
  name: string;
  roomNumber: string;
  bookingsCount: number;
  totalUsers: number;
  avgGroupSize: number;
  isOccupiedNow: boolean;
  hasTimeEnded: boolean;
}

interface CourseRow {
  course: string;
  department: string;
  roomBookings: number;
  roomUsers: number;
  laptopLoans: number;
  laptopUniqueBorrowers: number;
  totalUsers: number;
}

interface DepartmentRow {
  department: string;
  departmentName: string;
  roomUsers: number;
  laptopLoans: number;
  totalUsers: number;
}

interface YearLevelRow {
  yearLevel: string;
  roomUsers: number;
  laptopLoans: number;
  totalUsers: number;
}

interface AnalyticsData {
  range: string;
  summary: {
    totalRoomBookings: number;
    activeRoomBookings: number;
    completedRoomBookings: number;
    cancelledRoomBookings: number;
    noShowRoomBookings: number;
    totalRoomUsers: number;
    avgGroupSize: number;
    attendanceRate: number | null;
    totalLaptopLoans: number;
    returnedLaptopLoans: number;
    activeLaptopLoans: number;
    overdueLaptopLoans: number;
    uniqueLaptopBorrowers: number;
    busiestHourLabel: string | null;
    busiestHourCount: number;
  };
  trend: TrendBucket[];
  peakHours: PeakHourBucket[];
  roomUsage: RoomUsageRow[];
  topCourses: CourseRow[];
  byDepartment: DepartmentRow[];
  byYearLevel: YearLevelRow[];
  topPurposes: { purpose: string; count: number }[];
  fleet: {
    totalLaptops: number;
    availableLaptops: number;
    borrowedLaptops: number;
    maintenanceLaptops: number;
    returnConditions: {
      excellent: number;
      good: number;
      fair: number;
      damaged: number;
    };
  };
}

type RangeKey = '7d' | '30d' | '90d' | 'all' | 'custom';

export default function AdminAnalyticsView() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [range, setRange] = useState<RangeKey>('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchAnalytics = async (
    nextRange: RangeKey,
    customStart = startDate,
    customEnd = endDate
  ) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (nextRange === 'custom' && (customStart || customEnd)) {
        if (customStart) params.set('startDate', customStart);
        if (customEnd) params.set('endDate', customEnd);
      } else {
        params.set('range', nextRange === 'custom' ? '30d' : nextRange);
      }
      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not load analytics');
      }
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Could not load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics('30d', '', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectRange = (next: RangeKey) => {
    setRange(next);
    setStartDate('');
    setEndDate('');
    fetchAnalytics(next, '', '');
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate && !endDate) return;
    setRange('custom');
    fetchAnalytics('custom', startDate, endDate);
  };

  const trend = data?.trend || [];
  const maxTrendValue = Math.max(
    1,
    ...trend.map((d) => Math.max(d.roomUsers, d.laptopLoans))
  );
  const totalTrendRoomUsers = trend.reduce((sum, d) => sum + d.roomUsers, 0);
  const totalTrendLaptopLoans = trend.reduce((sum, d) => sum + d.laptopLoans, 0);

  const peakHours = data?.peakHours || [];
  const maxHourActivity = Math.max(1, ...peakHours.map((h) => h.totalActivity));

  const roomUsage = data?.roomUsage || [];
  const maxRoomUsers = Math.max(1, ...roomUsage.map((r) => r.totalUsers));

  const topPurposes = data?.topPurposes || [];
  const maxPurposeCount = Math.max(1, ...topPurposes.map((p) => p.count));

  const topCourses = data?.topCourses || [];
  const maxCourseUsers = Math.max(1, ...topCourses.map((c) => c.totalUsers));

  const byDepartment = data?.byDepartment || [];
  const maxDeptUsers = Math.max(1, ...byDepartment.map((d) => d.totalUsers));

  const byYearLevel = data?.byYearLevel || [];
  const maxYearUsers = Math.max(1, ...byYearLevel.map((y) => y.totalUsers));

  const conditions = data?.fleet.returnConditions || {
    excellent: 0,
    good: 0,
    fair: 0,
    damaged: 0,
  };
  const totalConditionEntries =
    conditions.excellent + conditions.good + conditions.fair + conditions.damaged;

  const rangeLabel =
    range === '7d'
      ? 'Last 7 Days'
      : range === '30d'
      ? 'Last 30 Days'
      : range === '90d'
      ? 'Last 90 Days'
      : range === 'custom'
      ? 'Custom Dates'
      : 'All Time';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Library Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Usage trends, busiest library hours, room utilization, and student insights.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#8B1515]" />
            <span>Usage Reports</span>
          </Link>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { key: '7d', label: 'Last 7 Days' },
            { key: '30d', label: 'Last 30 Days' },
            { key: '90d', label: 'Last 90 Days' },
            { key: 'all', label: 'All Time' },
          ] as { key: RangeKey; label: string }[]).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => handleSelectRange(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                range === opt.key
                  ? 'bg-[#8B1515] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleApplyCustom} className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          />
          <button
            type="submit"
            disabled={!startDate && !endDate}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            Apply Dates
          </button>
        </form>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <AnalyticsSkeleton />
      ) : data ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200/90 border-t-2 border-t-[#8B1515] rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500">Room Users</div>
                  <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                    {data.summary.totalRoomUsers}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200/70 text-[#8B1515] flex items-center justify-center shrink-0">
                  <DoorOpen className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{data.summary.totalRoomBookings} sessions</span>
                <span>Avg {data.summary.avgGroupSize} students / room</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 border-t-2 border-t-amber-500 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500">Laptop Loans</div>
                  <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                    {data.summary.totalLaptopLoans}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-700 flex items-center justify-center shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{data.summary.uniqueLaptopBorrowers} borrowers</span>
                <span>{data.summary.returnedLaptopLoans} returned</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 border-t-2 border-t-slate-800 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500">Busiest Hour</div>
                  <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                    {data.summary.busiestHourLabel || '—'}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{rangeLabel}</span>
                <span>
                  {data.summary.busiestHourLabel
                    ? `${data.summary.busiestHourCount} check-ins`
                    : 'No sessions yet'}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 border-t-2 border-t-emerald-600 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500">Session Attendance</div>
                  <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                    {data.summary.attendanceRate !== null
                      ? `${data.summary.attendanceRate}%`
                      : '—'}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>{data.summary.cancelledRoomBookings} cancelled</span>
                <span>{data.summary.noShowRoomBookings} no-show</span>
              </div>
            </div>
          </div>

          {/* Row 1: Activity Trend & Busiest Hours */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Activity Trend */}
            <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#8B1515]" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950">Daily Activity Trend</h2>
                    <p className="text-[11px] text-slate-500">
                      Discussion room students and laptop loans ({trend.length}-day view)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#8B1515]" />
                    <span>Room Users ({totalTrendRoomUsers})</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
                    <span>Laptop Loans ({totalTrendLaptopLoans})</span>
                  </span>
                </div>
              </div>

              {trend.every((d) => d.roomUsers === 0 && d.laptopLoans === 0) ? (
                <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                  No daily activity recorded in this date window.
                </div>
              ) : (
                <div className="pt-2 overflow-x-auto">
                  <div className="min-w-[420px]">
                    <div className="h-44 flex items-end justify-between gap-1.5 px-1 border-b border-slate-200">
                      {trend.map((day) => {
                        const roomHeightPct =
                          day.roomUsers > 0
                            ? Math.max(8, Math.round((day.roomUsers / maxTrendValue) * 100))
                            : 0;
                        const laptopHeightPct =
                          day.laptopLoans > 0
                            ? Math.max(8, Math.round((day.laptopLoans / maxTrendValue) * 100))
                            : 0;

                        return (
                          <div
                            key={day.date}
                            className="flex-1 h-full flex items-end justify-center gap-0.5 pb-0.5 group"
                            title={`${day.label}: ${day.roomUsers} room users (${day.roomBookings} bookings), ${day.laptopLoans} laptop loans`}
                          >
                            <div
                              className="flex-1 max-w-[14px] rounded-t bg-[#8B1515] group-hover:bg-[#721111] transition-all"
                              style={{
                                height: roomHeightPct ? `${roomHeightPct}%` : '2px',
                                opacity: day.roomUsers > 0 ? 1 : 0.14,
                              }}
                            />
                            <div
                              className="flex-1 max-w-[14px] rounded-t bg-amber-500 group-hover:bg-amber-600 transition-all"
                              style={{
                                height: laptopHeightPct ? `${laptopHeightPct}%` : '2px',
                                opacity: day.laptopLoans > 0 ? 1 : 0.14,
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-1 px-1 pt-2">
                      {trend.map((day, idx) => {
                        const showLabel =
                          trend.length <= 14 || idx % 5 === 0 || idx === trend.length - 1;
                        return (
                          <div key={day.date} className="flex-1 text-center">
                            {showLabel ? (
                              <>
                                <div className="text-[10px] font-medium text-slate-700 truncate">
                                  {trend.length <= 7 ? day.shortDay : day.label}
                                </div>
                                {trend.length <= 7 && (
                                  <div className="text-[10px] text-slate-400">{day.label}</div>
                                )}
                              </>
                            ) : (
                              <span className="text-[10px] text-transparent">.</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Busiest Library Hours */}
            <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3.5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#8B1515]" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950">Busiest Hours</h2>
                    <p className="text-[11px] text-slate-500">
                      Combined check-ins by hour of day
                    </p>
                  </div>
                </div>
              </div>

              {peakHours.every((h) => h.totalActivity === 0) ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No hourly check-in data recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {peakHours
                    .filter((h) => h.hour >= 8 && h.hour <= 18)
                    .map((h) => {
                      const pct =
                        h.totalActivity > 0
                          ? Math.max(6, Math.round((h.totalActivity / maxHourActivity) * 100))
                          : 0;
                      const isPeak =
                        h.label === data.summary.busiestHourLabel && h.totalActivity > 0;
                      return (
                        <div key={h.hour} className="flex items-center gap-2.5 text-xs">
                          <span
                            className={`w-12 text-[11px] tabular-nums shrink-0 ${
                              isPeak ? 'font-bold text-[#8B1515]' : 'text-slate-600'
                            }`}
                          >
                            {h.label}
                          </span>
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            {pct > 0 && (
                              <div
                                className={`h-full rounded-full ${
                                  isPeak ? 'bg-[#8B1515]' : 'bg-slate-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            )}
                          </div>
                          <span className="w-16 text-right text-[11px] text-slate-600 tabular-nums shrink-0">
                            {h.totalActivity > 0
                              ? `${h.roomBookings}R • ${h.laptopLoans}L`
                              : '0'}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Room Utilization & Study Purposes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <DoorOpen className="w-4 h-4 text-[#8B1515]" />
                  <h2 className="text-sm font-semibold text-slate-950">Room Utilization</h2>
                </div>
                <span className="text-[11px] text-slate-500">{rangeLabel}</span>
              </div>

              {roomUsage.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No discussion rooms configured yet.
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
                        </div>
                        <span className="text-[11px] text-slate-600 tabular-nums shrink-0">
                          <strong className="text-slate-900">{r.totalUsers}</strong> students •{' '}
                          {r.bookingsCount} bookings
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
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
                  <h2 className="text-sm font-semibold text-slate-950">Study Purposes</h2>
                </div>
                <span className="text-[11px] text-slate-500">Top booking reasons</span>
              </div>

              {topPurposes.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No study purposes recorded in this period.
                </div>
              ) : (
                <div className="space-y-3">
                  {topPurposes.slice(0, 6).map((p) => (
                    <div key={p.purpose} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-800 truncate">{p.purpose}</span>
                        <span className="text-[11px] font-semibold text-slate-900 tabular-nums shrink-0">
                          {p.count} {p.count === 1 ? 'session' : 'sessions'}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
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
          </div>

          {/* Row 3: Courses, Departments, and Year Levels / Return Condition */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#8B1515]" />
                  <h2 className="text-sm font-semibold text-slate-950">Top Courses</h2>
                </div>
                <Link href="/admin/reports" className="text-[11px] text-[#8B1515] hover:underline">
                  Full report
                </Link>
              </div>

              {topCourses.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No course data in this period.
                </div>
              ) : (
                <div className="space-y-3">
                  {topCourses.slice(0, 6).map((c) => (
                    <div key={c.course} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-slate-900 truncate">{c.course}</span>
                          {c.department && c.department !== '—' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                              {c.department}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-600 tabular-nums shrink-0">
                          {c.totalUsers} users
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                        {c.roomUsers > 0 && (
                          <div
                            className="h-full bg-[#8B1515]"
                            style={{
                              width: `${Math.max(4, Math.round((c.roomUsers / maxCourseUsers) * 100))}%`,
                            }}
                          />
                        )}
                        {c.laptopLoans > 0 && (
                          <div
                            className="h-full bg-amber-500"
                            style={{
                              width: `${Math.max(4, Math.round((c.laptopLoans / maxCourseUsers) * 100))}%`,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#8B1515]" />
                  <h2 className="text-sm font-semibold text-slate-950">By Department</h2>
                </div>
              </div>

              {byDepartment.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No department data in this period.
                </div>
              ) : (
                <div className="space-y-3">
                  {byDepartment.slice(0, 6).map((d) => (
                    <div key={d.department} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 truncate">
                          {d.department}
                        </span>
                        <span className="text-[11px] text-slate-600 tabular-nums shrink-0">
                          {d.totalUsers} ({d.roomUsers}R • {d.laptopLoans}L)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-700 rounded-full"
                          style={{
                            width: `${Math.max(5, Math.round((d.totalUsers / maxDeptUsers) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#8B1515]" />
                  <h2 className="text-sm font-semibold text-slate-950">By Year Level</h2>
                </div>
              </div>

              {byYearLevel.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">
                  No year level data yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {byYearLevel.slice(0, 5).map((y) => (
                    <div key={y.yearLevel} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-800">{y.yearLevel}</span>
                        <span className="text-[11px] text-slate-600 tabular-nums">
                          {y.totalUsers}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#8B1515] rounded-full"
                          style={{
                            width: `${Math.max(6, Math.round((y.totalUsers / maxYearUsers) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Laptop Return Condition</span>
                </div>
                {totalConditionEntries === 0 ? (
                  <p className="text-[11px] text-slate-400">No returned laptop checks yet.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 flex justify-between">
                      <span>Excellent</span>
                      <strong className="tabular-nums">{conditions.excellent}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 flex justify-between">
                      <span>Good</span>
                      <strong className="tabular-nums">{conditions.good}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 flex justify-between">
                      <span>Fair</span>
                      <strong className="tabular-nums">{conditions.fair}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-[#8B1515] flex justify-between">
                      <span>Damaged</span>
                      <strong className="tabular-nums">{conditions.damaged}</strong>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
