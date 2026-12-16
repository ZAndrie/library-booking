import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/backend/database/db';
import Room from '@/backend/models/Room';
import RoomBooking from '@/backend/models/RoomBooking';
import Laptop from '@/backend/models/Laptop';
import LaptopLoan from '@/backend/models/LaptopLoan';
import { getCurrentUser } from '@/backend/auth/jwt';
import { getEffectiveSystemSettings } from '@/backend/models/Setting';
import {
  getManilaDateString,
  normalizeAcademicInfo,
} from '@/lib/policyUtils';

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

function parseManilaDayStart(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const d = new Date(`${dateStr}T00:00:00+08:00`);
  return isNaN(d.getTime()) ? null : d;
}

function parseManilaDayEnd(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const d = new Date(`${dateStr}T23:59:59.999+08:00`);
  return isNaN(d.getTime()) ? null : d;
}

function getManilaHour(date: Date): number {
  const shifted = new Date(date.getTime() + MANILA_OFFSET_MS);
  return shifted.getUTCHours();
}

function formatHourShort(hour24: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12} ${period}`;
}

export async function getLibraryAnalytics(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Access denied: Analytics are restricted to Administrators and Super Administrators.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const { searchParams } = req.nextUrl;
    const rawRange = (searchParams.get('range') || '30d').toLowerCase();
    const customStart = (searchParams.get('startDate') || '').trim();
    const customEnd = (searchParams.get('endDate') || '').trim();

    const now = new Date();
    const nowMs = now.getTime();
    const todayManilaStr = getManilaDateString(now);

    let startDateBound: Date | null = null;
    let endDateBound: Date | null = null;
    let effectiveRange = rawRange;

    if (customStart || customEnd) {
      effectiveRange = 'custom';
      if (customStart) startDateBound = parseManilaDayStart(customStart);
      if (customEnd) endDateBound = parseManilaDayEnd(customEnd);
    } else if (rawRange === '7d') {
      const d = new Date(nowMs - 6 * 24 * 60 * 60 * 1000);
      startDateBound = parseManilaDayStart(getManilaDateString(d));
      endDateBound = parseManilaDayEnd(todayManilaStr);
    } else if (rawRange === '30d') {
      const d = new Date(nowMs - 29 * 24 * 60 * 60 * 1000);
      startDateBound = parseManilaDayStart(getManilaDateString(d));
      endDateBound = parseManilaDayEnd(todayManilaStr);
    } else if (rawRange === '90d') {
      const d = new Date(nowMs - 89 * 24 * 60 * 60 * 1000);
      startDateBound = parseManilaDayStart(getManilaDateString(d));
      endDateBound = parseManilaDayEnd(todayManilaStr);
    } else {
      effectiveRange = 'all';
    }

    const roomDateQuery: any = {};
    const loanDateQuery: any = {};
    if (startDateBound || endDateBound) {
      roomDateQuery.startTime = {};
      loanDateQuery.borrowedAt = {};
      if (startDateBound) {
        roomDateQuery.startTime.$gte = startDateBound;
        loanDateQuery.borrowedAt.$gte = startDateBound;
      }
      if (endDateBound) {
        roomDateQuery.startTime.$lte = endDateBound;
        loanDateQuery.borrowedAt.$lte = endDateBound;
      }
    }

    const [allRooms, allLaptops, settings, bookings, loans] = await Promise.all([
      Room.find().select('name roomNumber capacity status location').sort({ roomNumber: 1 }).lean(),
      Laptop.find().select('assetTag brand model status condition').lean(),
      getEffectiveSystemSettings(),
      RoomBooking.find(roomDateQuery)
        .select(
          'roomId department course courseAndYear yearLevel attendeesCount purposes purpose startTime endTime status'
        )
        .lean(),
      LaptopLoan.find(loanDateQuery)
        .select(
          'borrowerId borrowerName department course courseAndYear yearLevel status borrowedAt dueAt returnedAt returnCondition'
        )
        .lean(),
    ]);

    const deptLabelMap = new Map(
      (settings.departments || []).map((d: any) => [d.code, d.name])
    );
    const graceCutoffMs = nowMs - (settings.overdueGraceMinutes ?? 0) * 60 * 1000;

    // Daily trend buckets (7 days for 7d, 14 days for custom/default, 30 days for 30d/90d/all)
    const bucketDaysCount =
      effectiveRange === '7d' ? 7 : effectiveRange === '30d' ? 30 : 14;
    const trendEndMs = endDateBound ? Math.min(endDateBound.getTime(), nowMs) : nowMs;
    const trendBuckets: {
      date: string;
      shortDay: string;
      label: string;
      roomUsers: number;
      roomBookings: number;
      laptopLoans: number;
    }[] = [];
    const trendIndexMap = new Map<string, number>();

    for (let offset = bucketDaysCount - 1; offset >= 0; offset--) {
      const d = new Date(trendEndMs - offset * 24 * 60 * 60 * 1000);
      const key = getManilaDateString(d);
      const shortDay = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        weekday: 'short',
      }).format(d);
      const label = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
      }).format(d);
      trendIndexMap.set(key, trendBuckets.length);
      trendBuckets.push({
        date: key,
        shortDay,
        label,
        roomUsers: 0,
        roomBookings: 0,
        laptopLoans: 0,
      });
    }

    // Hourly distribution (7 AM to 7 PM)
    const hourBuckets = Array.from({ length: 13 }, (_, idx) => {
      const hour24 = idx + 7;
      return {
        hour: hour24,
        label: formatHourShort(hour24),
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        totalActivity: 0,
      };
    });
    const hourMap = new Map(hourBuckets.map((h) => [h.hour, h]));

    // Room usage tracking
    const roomUsageMap = new Map<
      string,
      {
        roomId: string;
        name: string;
        roomNumber: string;
        bookingsCount: number;
        totalUsers: number;
        isOccupiedNow: boolean;
        hasTimeEnded: boolean;
      }
    >();
    allRooms.forEach((r: any) => {
      roomUsageMap.set(String(r._id), {
        roomId: String(r._id),
        name: r.name,
        roomNumber: r.roomNumber,
        bookingsCount: 0,
        totalUsers: 0,
        isOccupiedNow: false,
        hasTimeEnded: false,
      });
    });

    const courseMap = new Map<
      string,
      {
        course: string;
        department: string;
        roomBookings: number;
        roomUsers: number;
        laptopLoans: number;
        borrowersSet: Set<string>;
      }
    >();
    const deptMap = new Map<
      string,
      {
        department: string;
        departmentName: string;
        roomUsers: number;
        laptopLoans: number;
      }
    >();
    const yearMap = new Map<
      string,
      { yearLevel: string; roomUsers: number; laptopLoans: number }
    >();
    const purposeMap = new Map<string, number>();

    let totalRoomBookings = 0;
    let activeRoomBookings = 0;
    let completedRoomBookings = 0;
    let cancelledRoomBookings = 0;
    let noShowRoomBookings = 0;
    let totalRoomUsers = 0;

    for (const b of bookings as any[]) {
      const status = String(b.status || 'active');
      if (status === 'cancelled') cancelledRoomBookings += 1;
      else if (status === 'no_show') noShowRoomBookings += 1;
      else if (status === 'completed') completedRoomBookings += 1;
      else activeRoomBookings += 1;

      if (status === 'cancelled' || status === 'no_show') {
        continue;
      }

      totalRoomBookings += 1;
      const attendees = Number(b.attendeesCount) || 1;
      totalRoomUsers += attendees;

      const startMs = new Date(b.startTime).getTime();
      const endMs = new Date(b.endTime).getTime();
      const roomKey = String(b.roomId);
      const roomEntry = roomUsageMap.get(roomKey);

      if (roomEntry) {
        roomEntry.bookingsCount += 1;
        roomEntry.totalUsers += attendees;
        if (status === 'active' && !isNaN(startMs) && !isNaN(endMs)) {
          if (startMs <= nowMs && endMs >= nowMs) {
            roomEntry.isOccupiedNow = true;
          } else if (endMs < nowMs) {
            roomEntry.hasTimeEnded = true;
          }
        }
      }

      if (!isNaN(startMs)) {
        const dayKey = getManilaDateString(new Date(startMs));
        const trendIdx = trendIndexMap.get(dayKey);
        if (trendIdx !== undefined) {
          trendBuckets[trendIdx].roomBookings += 1;
          trendBuckets[trendIdx].roomUsers += attendees;
        }

        const hour24 = getManilaHour(new Date(startMs));
        const hEntry = hourMap.get(hour24);
        if (hEntry) {
          hEntry.roomBookings += 1;
          hEntry.roomUsers += attendees;
          hEntry.totalActivity += 1;
        }
      }

      const academic = normalizeAcademicInfo(
        {
          department: b.department,
          course: b.course,
          courseAndYear: b.courseAndYear,
          yearLevel: b.yearLevel,
        },
        settings.courses,
        settings.departments,
        settings.yearLevels
      );

      const courseKey = academic.course || 'Unspecified';
      const courseEntry = courseMap.get(courseKey) || {
        course: courseKey,
        department: academic.department || '—',
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        borrowersSet: new Set<string>(),
      };
      courseEntry.roomBookings += 1;
      courseEntry.roomUsers += attendees;
      if (courseEntry.department === '—' && academic.department) {
        courseEntry.department = academic.department;
      }
      courseMap.set(courseKey, courseEntry);

      const deptKey = academic.department || 'Unassigned';
      const deptEntry = deptMap.get(deptKey) || {
        department: deptKey,
        departmentName: deptLabelMap.get(deptKey) || deptKey,
        roomUsers: 0,
        laptopLoans: 0,
      };
      deptEntry.roomUsers += attendees;
      deptMap.set(deptKey, deptEntry);

      const yrKey = academic.yearLevel || 'Unspecified';
      const yrEntry = yearMap.get(yrKey) || {
        yearLevel: yrKey,
        roomUsers: 0,
        laptopLoans: 0,
      };
      yrEntry.roomUsers += attendees;
      yearMap.set(yrKey, yrEntry);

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

    let returnedLaptopLoans = 0;
    let activeLaptopLoans = 0;
    let overdueLaptopLoans = 0;
    const laptopBorrowerIds = new Set<string>();
    const conditionCounts: Record<string, number> = {
      excellent: 0,
      good: 0,
      fair: 0,
      damaged: 0,
    };

    for (const l of loans as any[]) {
      const bKey = String(l.borrowerId || l.borrowerName || l._id).trim().toUpperCase();
      laptopBorrowerIds.add(bKey);

      if (l.status === 'returned') {
        returnedLaptopLoans += 1;
        const cond = String(l.returnCondition || 'good').toLowerCase();
        if (cond in conditionCounts) {
          conditionCounts[cond] += 1;
        } else {
          conditionCounts.good += 1;
        }
      } else {
        activeLaptopLoans += 1;
        if (new Date(l.dueAt).getTime() < graceCutoffMs) {
          overdueLaptopLoans += 1;
        }
      }

      const borrowedMs = new Date(l.borrowedAt || Date.now()).getTime();
      if (!isNaN(borrowedMs)) {
        const dayKey = getManilaDateString(new Date(borrowedMs));
        const trendIdx = trendIndexMap.get(dayKey);
        if (trendIdx !== undefined) {
          trendBuckets[trendIdx].laptopLoans += 1;
        }

        const hour24 = getManilaHour(new Date(borrowedMs));
        const hEntry = hourMap.get(hour24);
        if (hEntry) {
          hEntry.laptopLoans += 1;
          hEntry.totalActivity += 1;
        }
      }

      const academic = normalizeAcademicInfo(
        {
          department: l.department,
          course: l.course,
          courseAndYear: l.courseAndYear,
          yearLevel: l.yearLevel,
        },
        settings.courses,
        settings.departments,
        settings.yearLevels
      );

      const courseKey = academic.course || 'Unspecified';
      const courseEntry = courseMap.get(courseKey) || {
        course: courseKey,
        department: academic.department || '—',
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        borrowersSet: new Set<string>(),
      };
      courseEntry.laptopLoans += 1;
      courseEntry.borrowersSet.add(bKey);
      if (courseEntry.department === '—' && academic.department) {
        courseEntry.department = academic.department;
      }
      courseMap.set(courseKey, courseEntry);

      const deptKey = academic.department || 'Unassigned';
      const deptEntry = deptMap.get(deptKey) || {
        department: deptKey,
        departmentName: deptLabelMap.get(deptKey) || deptKey,
        roomUsers: 0,
        laptopLoans: 0,
      };
      deptEntry.laptopLoans += 1;
      deptMap.set(deptKey, deptEntry);

      const yrKey = academic.yearLevel || 'Unspecified';
      const yrEntry = yearMap.get(yrKey) || {
        yearLevel: yrKey,
        roomUsers: 0,
        laptopLoans: 0,
      };
      yrEntry.laptopLoans += 1;
      yearMap.set(yrKey, yrEntry);
    }

    const totalAttemptedRooms =
      totalRoomBookings + cancelledRoomBookings + noShowRoomBookings;
    const attendanceRate =
      totalAttemptedRooms > 0
        ? Math.round((totalRoomBookings / totalAttemptedRooms) * 100)
        : null;

    const busiestHourEntry =
      [...hourBuckets].sort((a, b) => b.totalActivity - a.totalActivity)[0] || null;

    const roomUsage = Array.from(roomUsageMap.values())
      .map((r) => ({
        ...r,
        avgGroupSize:
          r.bookingsCount > 0
            ? Number((r.totalUsers / r.bookingsCount).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers || a.roomNumber.localeCompare(b.roomNumber));

    const topCourses = Array.from(courseMap.values())
      .map((c) => ({
        course: c.course,
        department: c.department,
        roomBookings: c.roomBookings,
        roomUsers: c.roomUsers,
        laptopLoans: c.laptopLoans,
        laptopUniqueBorrowers: c.borrowersSet.size,
        totalUsers: c.roomUsers + c.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers);

    const byDepartment = Array.from(deptMap.values())
      .map((d) => ({
        ...d,
        totalUsers: d.roomUsers + d.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers);

    const byYearLevel = Array.from(yearMap.values())
      .map((y) => ({
        ...y,
        totalUsers: y.roomUsers + y.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers);

    const topPurposes = Array.from(purposeMap.entries())
      .map(([purpose, count]) => ({ purpose, count }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      success: true,
      range: effectiveRange,
      summary: {
        totalRoomBookings,
        activeRoomBookings,
        completedRoomBookings,
        cancelledRoomBookings,
        noShowRoomBookings,
        totalRoomUsers,
        avgGroupSize:
          totalRoomBookings > 0
            ? Number((totalRoomUsers / totalRoomBookings).toFixed(1))
            : 0,
        attendanceRate,
        totalLaptopLoans: loans.length,
        returnedLaptopLoans,
        activeLaptopLoans,
        overdueLaptopLoans,
        uniqueLaptopBorrowers: laptopBorrowerIds.size,
        busiestHourLabel:
          busiestHourEntry && busiestHourEntry.totalActivity > 0
            ? busiestHourEntry.label
            : null,
        busiestHourCount: busiestHourEntry ? busiestHourEntry.totalActivity : 0,
      },
      trend: trendBuckets,
      peakHours: hourBuckets,
      roomUsage,
      topCourses,
      byDepartment,
      byYearLevel,
      topPurposes,
      fleet: {
        totalLaptops: allLaptops.length,
        availableLaptops: allLaptops.filter((l: any) => l.status === 'available').length,
        borrowedLaptops: allLaptops.filter((l: any) => l.status === 'borrowed').length,
        maintenanceLaptops: allLaptops.filter(
          (l: any) => l.status === 'under_maintenance'
        ).length,
        returnConditions: conditionCounts,
      },
    });
  } catch (error: any) {
    console.error('getLibraryAnalytics error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to load analytics' },
      { status: 500 }
    );
  }
}
