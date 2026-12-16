import { NextResponse } from 'next/server';
import connectToDatabase from '@/backend/database/db';
import Room from '@/backend/models/Room';
import RoomBooking from '@/backend/models/RoomBooking';
import Laptop from '@/backend/models/Laptop';
import LaptopLoan from '@/backend/models/LaptopLoan';
import '@/backend/models/User';
import { getCurrentUser } from '@/backend/auth/jwt';
import { getEffectiveSystemSettings } from '@/backend/models/Setting';
import {
  getManilaDateString,
  getManilaDayBounds,
  normalizeAcademicInfo,
} from '@/lib/policyUtils';

export async function getDashboardStats() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Access denied: Operations Dashboard is restricted to Administrators and Super Administrators.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const now = new Date();
    const nowMs = now.getTime();
    const { startOfDay, endOfDay } = getManilaDayBounds();

    const [
      allRooms,
      laptopStatuses,
      settings,
      allRoomBookings,
      allLaptopLoans,
      recentRoomBookings,
      recentLaptopLoans,
    ] = await Promise.all([
      Room.find()
        .select('name roomNumber capacity facilities status location notes')
        .sort({ roomNumber: 1 })
        .lean(),
      Laptop.find()
        .select('assetTag barcode brand model specs status condition location accessoriesIncluded')
        .sort({ assetTag: 1 })
        .lean(),
      getEffectiveSystemSettings(),
      RoomBooking.find({ status: { $in: ['active', 'completed'] } })
        .select('roomId department course courseAndYear attendeesCount purposes purpose startTime endTime status')
        .lean(),
      LaptopLoan.find()
        .select('borrowerId borrowerName department course courseAndYear status borrowedAt dueAt')
        .lean(),
      RoomBooking.find()
        .populate('roomId', 'name roomNumber')
        .populate('bookedByStaffId', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      LaptopLoan.find()
        .populate('laptopId', 'assetTag brand model')
        .populate('staffIssuerId', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const totalRooms = allRooms.length;
    const availableRooms = allRooms.filter((r: any) => r.status === 'available').length;
    const maintenanceRooms = allRooms.filter((r: any) => r.status === 'maintenance').length;

    const totalLaptops = laptopStatuses.length;
    const availableLaptops = laptopStatuses.filter((l: any) => l.status === 'available').length;
    const borrowedLaptops = laptopStatuses.filter((l: any) => l.status === 'borrowed').length;
    const maintenanceLaptops = laptopStatuses.filter((l: any) => l.status === 'under_maintenance').length;

    const graceCutoffMs = nowMs - (settings.overdueGraceMinutes ?? 0) * 60 * 1000;
    const activeLoans = allLaptopLoans.filter((l: any) => l.status === 'active');
    const overdueLoansCount = activeLoans.filter(
      (loan: any) => new Date(loan.dueAt).getTime() < graceCutoffMs
    ).length;

    // 7-day trend buckets (Manila timezone)
    const trendDays: {
      date: string;
      shortDay: string;
      label: string;
      roomUsers: number;
      roomBookings: number;
      laptopLoans: number;
    }[] = [];
    const trendIndexMap = new Map<string, number>();

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(nowMs - offset * 24 * 60 * 60 * 1000);
      const dateKey = getManilaDateString(d);
      const shortDay = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        weekday: 'short',
      }).format(d);
      const label = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
      }).format(d);
      trendIndexMap.set(dateKey, trendDays.length);
      trendDays.push({
        date: dateKey,
        shortDay,
        label,
        roomUsers: 0,
        roomBookings: 0,
        laptopLoans: 0,
      });
    }

    let currentlyOccupiedRooms = 0;
    let todayBookingsCount = 0;
    let todayRoomUsersCount = 0;
    let totalRoomUsers = 0;
    let totalRoomCompleted = 0;
    let pendingRoomCheckouts = 0;

    const occupiedRoomIds = new Set<string>();
    const timeEndedRoomIds = new Set<string>();
    const roomUsageMap = new Map<
      string,
      { roomId: string; name: string; roomNumber: string; bookingsCount: number; totalUsers: number }
    >();
    allRooms.forEach((r: any) => {
      roomUsageMap.set(String(r._id), {
        roomId: String(r._id),
        name: r.name,
        roomNumber: r.roomNumber,
        bookingsCount: 0,
        totalUsers: 0,
      });
    });

    const courseMap = new Map<
      string,
      { course: string; department: string; roomUsers: number; roomBookings: number; laptopLoans: number }
    >();
    const purposeMap = new Map<string, number>();

    for (const b of allRoomBookings as any[]) {
      const startMs = new Date(b.startTime).getTime();
      const endMs = new Date(b.endTime).getTime();
      const attendees = Number(b.attendeesCount) || 1;
      const roomKey = String(b.roomId);

      totalRoomUsers += attendees;
      if (b.status === 'completed') totalRoomCompleted += 1;

      if (b.status === 'active' && !isNaN(startMs) && !isNaN(endMs)) {
        if (startMs <= nowMs && endMs >= nowMs) {
          currentlyOccupiedRooms += 1;
          occupiedRoomIds.add(roomKey);
        } else if (endMs < nowMs) {
          pendingRoomCheckouts += 1;
          timeEndedRoomIds.add(roomKey);
        }
      }

      if (!isNaN(startMs) && startMs >= startOfDay.getTime() && startMs <= endOfDay.getTime()) {
        todayBookingsCount += 1;
        todayRoomUsersCount += attendees;
      }

      if (!isNaN(startMs)) {
        const dayKey = getManilaDateString(new Date(startMs));
        const idx = trendIndexMap.get(dayKey);
        if (idx !== undefined) {
          trendDays[idx].roomBookings += 1;
          trendDays[idx].roomUsers += attendees;
        }
      }

      const roomEntry = roomUsageMap.get(roomKey);
      if (roomEntry) {
        roomEntry.bookingsCount += 1;
        roomEntry.totalUsers += attendees;
      }

      const academic = normalizeAcademicInfo(
        {
          department: b.department,
          course: b.course,
          courseAndYear: b.courseAndYear,
        },
        settings.courses,
        settings.departments,
        settings.yearLevels
      );
      const courseKey = academic.course || 'UNSPECIFIED';
      const existingCourse = courseMap.get(courseKey) || {
        course: courseKey,
        department: academic.department || '—',
        roomUsers: 0,
        roomBookings: 0,
        laptopLoans: 0,
      };
      existingCourse.roomUsers += attendees;
      existingCourse.roomBookings += 1;
      if (existingCourse.department === '—' && academic.department) {
        existingCourse.department = academic.department;
      }
      courseMap.set(courseKey, existingCourse);

      const rawPurposes: string[] =
        Array.isArray(b.purposes) && b.purposes.length > 0
          ? b.purposes
          : String(b.purpose || '')
              .split(',')
              .map((p) => p.trim())
              .filter(Boolean);

      for (const rawP of rawPurposes) {
        const cleanP = rawP.startsWith('Others:') ? 'Others' : rawP;
        if (!cleanP) continue;
        purposeMap.set(cleanP, (purposeMap.get(cleanP) || 0) + 1);
      }
    }

    const laptopBorrowerIds = new Set<string>();
    for (const l of allLaptopLoans as any[]) {
      const bKey = String(l.borrowerId || l.borrowerName || l._id).trim().toUpperCase();
      laptopBorrowerIds.add(bKey);

      const borrowedMs = new Date(l.borrowedAt || Date.now()).getTime();
      if (!isNaN(borrowedMs)) {
        const dayKey = getManilaDateString(new Date(borrowedMs));
        const idx = trendIndexMap.get(dayKey);
        if (idx !== undefined) {
          trendDays[idx].laptopLoans += 1;
        }
      }

      const academic = normalizeAcademicInfo(
        {
          department: l.department,
          course: l.course,
          courseAndYear: l.courseAndYear,
        },
        settings.courses,
        settings.departments,
        settings.yearLevels
      );
      const courseKey = academic.course || 'UNSPECIFIED';
      const existingCourse = courseMap.get(courseKey) || {
        course: courseKey,
        department: academic.department || '—',
        roomUsers: 0,
        roomBookings: 0,
        laptopLoans: 0,
      };
      existingCourse.laptopLoans += 1;
      courseMap.set(courseKey, existingCourse);
    }

    const topCourses = Array.from(courseMap.values())
      .map((c) => ({
        ...c,
        totalUsers: c.roomUsers + c.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers)
      .slice(0, 6);

    const topPurposes = Array.from(purposeMap.entries())
      .map(([purpose, count]) => ({ purpose, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const roomUsage = Array.from(roomUsageMap.values())
      .map((r) => ({
        ...r,
        isOccupiedNow: occupiedRoomIds.has(r.roomId),
        hasTimeEnded: timeEndedRoomIds.has(r.roomId),
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers || a.roomNumber.localeCompare(b.roomNumber));

    return NextResponse.json({
      success: true,
      stats: {
        rooms: {
          total: totalRooms,
          available: availableRooms,
          maintenance: maintenanceRooms,
          currentlyOccupied: currentlyOccupiedRooms,
          todayTotal: todayBookingsCount,
          todayUsers: todayRoomUsersCount,
          pendingCheckout: pendingRoomCheckouts,
        },
        laptops: {
          total: totalLaptops,
          available: availableLaptops,
          borrowed: borrowedLaptops,
          maintenance: maintenanceLaptops,
          overdue: overdueLoansCount,
        },
      },
      analytics: {
        totals: {
          roomBookings: allRoomBookings.length,
          roomUsers: totalRoomUsers,
          roomCompleted: totalRoomCompleted,
          laptopLoans: allLaptopLoans.length,
          laptopUniqueBorrowers: laptopBorrowerIds.size,
        },
        dailyTrend: trendDays,
        topCourses,
        topPurposes,
        roomUsage,
      },
      recentRoomBookings,
      recentLaptopLoans,
      rooms: allRooms,
      laptops: laptopStatuses,
    });
  } catch (error: any) {
    console.error('getDashboardStats error:', error);
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: error.message || 'Failed to load dashboard stats' },
        { status: 500 }
      );
    }
    console.warn('Dashboard notice: MongoDB offline, returning dev store stats');
    const { getDevStats, getDevBookings, getDevLoans } = await import('@/backend/database/devStore');
    const devStats = getDevStats();
    return NextResponse.json({
      success: true,
      stats: devStats,
      analytics: {
        totals: {
          roomBookings: 0,
          roomUsers: 0,
          roomCompleted: 0,
          laptopLoans: 0,
          laptopUniqueBorrowers: 0,
        },
        dailyTrend: [],
        topCourses: [],
        topPurposes: [],
        roomUsage: [],
      },
      recentRoomBookings: getDevBookings().slice(0, 5),
      recentLaptopLoans: getDevLoans().slice(0, 5),
      isDatabaseOffline: true,
    });
  }
}
