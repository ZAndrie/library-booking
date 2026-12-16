import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/backend/database/db';
import User, { UserRole } from '@/backend/models/User';
import RoomBooking from '@/backend/models/RoomBooking';
import LaptopLoan from '@/backend/models/LaptopLoan';
import '@/backend/models/Room';
import '@/backend/models/Laptop';
import Setting, {
  getEffectiveSystemSettings,
  invalidateSystemSettingsCache,
} from '@/backend/models/Setting';
import { getCurrentUser, hashPassword } from '@/backend/auth/jwt';
import {
  DEFAULT_ACADEMIC_COURSES,
  DEFAULT_ACADEMIC_DEPARTMENTS,
  DEFAULT_YEAR_LEVELS,
  getManilaDayBounds,
  normalizeAcademicInfo,
  normalizeSpecialDates,
  normalizeWeeklySchedule,
} from '@/lib/policyUtils';

/**
 * GET /api/admin/users
 * Returns list of all staff accounts (Admin & Super Admin only)
 */
export async function getStaffUsers() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Access denied: Administrator privileges required.' }, { status: 403 });
    }

    await connectToDatabase();
    const users = await User.find({}, '-passwordHash').sort({ createdAt: -1 }).lean();
    return NextResponse.json({ success: true, users });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch staff directory' }, { status: 500 });
  }
}

/**
 * POST /api/admin/users
 * Creates a new staff or administrator account (Admin & Super Admin only)
 */
export async function createStaffUser(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
      return NextResponse.json(
        { error: 'Access denied: Only Administrators can create staff accounts.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, email, employeeId, password, role = 'staff' } = body;

    if (!name || !email || !employeeId || !password) {
      return NextResponse.json(
        { error: 'Full name, email, staff/employee ID, and password are required.' },
        { status: 400 }
      );
    }

    const validRoles: UserRole[] = ['staff', 'admin', 'super_admin'];
    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { error: `Invalid role selected. Must be one of: ${validRoles.join(', ')}` },
        { status: 400 }
      );
    }

    if (role !== 'staff' && currentUser.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Only Super Administrators can create Administrator or Super Administrator accounts.' },
        { status: 403 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedEmpId = employeeId.toUpperCase().trim();

    await connectToDatabase();

    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return NextResponse.json(
        { error: `An account with email ${normalizedEmail} already exists.` },
        { status: 400 }
      );
    }

    const existingEmpId = await User.findOne({ employeeId: normalizedEmpId });
    if (existingEmpId) {
      return NextResponse.json(
        { error: `An account with Staff/Employee ID ${normalizedEmpId} already exists.` },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      employeeId: normalizedEmpId,
      role: role as UserRole,
      passwordHash,
      isActive: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Staff account created successfully.',
        user: {
          _id: newUser._id,
          name: newUser.name,
          email: newUser.email,
          employeeId: newUser.employeeId,
          role: newUser.role,
          isActive: newUser.isActive,
          createdAt: newUser.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create staff account' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/users/[id]
 * Updates role, isActive status, or resets password
 */
export async function updateStaffUser(id: string, req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Access denied: Administrator privileges required.' }, { status: 403 });
    }

    const body = await req.json();
    const { role, isActive, newPassword } = body;

    await connectToDatabase();
    const targetUser = await User.findById(id);
    if (!targetUser) {
      return NextResponse.json({ error: 'User account not found' }, { status: 404 });
    }

    // Role modification: Super Admin ONLY
    if (role && role !== targetUser.role) {
      if (currentUser.role !== 'super_admin') {
        return NextResponse.json({ error: 'Only Super Administrators can change user roles.' }, { status: 403 });
      }

      // Prevent demoting the last super_admin
      if (targetUser.role === 'super_admin' && role !== 'super_admin') {
        const superAdminCount = await User.countDocuments({ role: 'super_admin', isActive: true });
        if (superAdminCount <= 1) {
          return NextResponse.json(
            { error: 'Cannot demote the only remaining active Super Administrator.' },
            { status: 400 }
          );
        }
      }

      targetUser.role = role;
    }

    // Deactivation / Activation: Super Admin ONLY
    if (typeof isActive === 'boolean' && isActive !== targetUser.isActive) {
      if (currentUser.role !== 'super_admin') {
        return NextResponse.json({ error: 'Only Super Administrators can activate or deactivate accounts.' }, { status: 403 });
      }

      if (currentUser.id === id && !isActive) {
        return NextResponse.json({ error: 'Cannot deactivate your own active session.' }, { status: 400 });
      }

      targetUser.isActive = isActive;
    }

    // Password Reset: Admin or Super Admin
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'Password must be at least 6 characters long.' }, { status: 400 });
      }
      targetUser.passwordHash = await hashPassword(newPassword);
    }

    await targetUser.save();

    return NextResponse.json({
      success: true,
      message: 'Staff user updated successfully.',
      user: {
        id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        employeeId: targetUser.employeeId,
        role: targetUser.role,
        isActive: targetUser.isActive,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update user' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/users/[id]
 * Permanently deletes user account (Super Admin ONLY)
 */
export async function deleteStaffUser(id: string) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== 'super_admin') {
      return NextResponse.json({ error: 'Only Super Administrators can permanently delete user accounts.' }, { status: 403 });
    }

    if (currentUser.id === id) {
      return NextResponse.json({ error: 'Cannot delete your own active administrator account.' }, { status: 400 });
    }

    await connectToDatabase();
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'User deleted permanently.' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete user' }, { status: 500 });
  }
}

/**
 * GET /api/admin/audit
 * Returns chronological unified activity ledger of bookings, loans, condition audits
 */
export async function getAuditLogs(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Access denied: Administrator privileges required.' }, { status: 403 });
    }

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const limit = Math.min(Number(searchParams.get('limit') || 50), 200);

    const [roomBookings, laptopLoans] = await Promise.all([
      RoomBooking.find()
        .populate('roomId', 'name roomNumber location')
        .populate('bookedByStaffId', 'name employeeId')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      LaptopLoan.find()
        .populate('laptopId', 'assetTag brand model condition')
        .populate('staffIssuerId', 'name employeeId')
        .populate('staffReceiverId', 'name employeeId')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
    ]);

    // Format into unified event objects
    const roomEvents = roomBookings.map((b: any) => ({
      id: b._id,
      category: 'Discussion Room',
      action: b.status === 'cancelled' ? 'Booking Cancelled' : b.status === 'completed' ? 'Session Concluded' : 'Room Reserved',
      target: b.roomId ? `${b.roomId.roomNumber} (${b.roomId.name})` : 'Room',
      borrower: `${b.borrowerName}${b.courseAndYear ? ` (${b.courseAndYear})` : b.borrowerId ? ` (${b.borrowerId})` : ''}`,
      attendees: b.attendeesCount,
      purpose: b.purpose,
      staff: b.bookedByStaffId ? `${b.bookedByStaffId.name} [${b.bookedByStaffId.employeeId}]` : 'Front Desk Staff',
      timestamp: b.createdAt,
      notes: b.notes || '',
      status: b.status,
    }));

    const laptopEvents = laptopLoans.map((l: any) => ({
      id: l._id,
      category: 'Laptop Circulation',
      action: l.status === 'returned' ? 'Device Returned & Audited' : l.status === 'overdue' ? 'Overdue Flagged' : 'Device Checked Out',
      target: l.laptopId ? `${l.laptopId.assetTag} - ${l.laptopId.brand} ${l.laptopId.model}` : 'Laptop Unit',
      borrower: `${l.borrowerName} (${l.borrowerId})`,
      attendees: 1,
      purpose: l.checkoutNotes || 'Circulation Loan',
      staff: l.status === 'returned' && l.staffReceiverId
        ? `Receiver: ${l.staffReceiverId.name}`
        : l.staffIssuerId
        ? `Issuer: ${l.staffIssuerId.name}`
        : 'Front Desk Staff',
      timestamp: l.status === 'returned' && l.returnedAt ? l.returnedAt : l.borrowedAt || l.createdAt,
      conditionGrade: l.returnCondition || l.laptopId?.condition || 'good',
      notes: l.returnNotes || l.checkoutNotes || '',
      status: l.status,
    }));

    // Merge and sort newest first
    const unifiedLogs = [...roomEvents, ...laptopEvents].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return NextResponse.json({ success: true, logs: unifiedLogs });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch audit logs' }, { status: 500 });
  }
}

/**
 * GET /api/admin/settings
 * Fetch institutional policies
 */
export async function getSystemSettings() {
  try {
    await connectToDatabase();
    const setting = await getEffectiveSystemSettings();
    return NextResponse.json({ success: true, setting });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch settings' }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/settings
 * Update institutional policies (Super Admin) and Academic Labels (Admin & Super Admin)
 */
export async function updateSystemSettings(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
      return NextResponse.json(
        { error: 'Only Administrators can configure system settings.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const isPolicyChangeRequested =
      body.minRoomCapacity !== undefined ||
      body.maxRoomCapacity !== undefined ||
      body.maxSlotDurationHours !== undefined ||
      body.operatingHoursStart !== undefined ||
      body.operatingHoursEnd !== undefined ||
      body.overdueGraceMinutes !== undefined ||
      body.weeklySchedule !== undefined ||
      body.specialDates !== undefined;

    if (isPolicyChangeRequested && currentUser.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Only Super Administrators can configure desk hours and capacity limits.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    let setting = await Setting.findOne();
    if (!setting) {
      setting = new Setting();
    }

    if (body.minRoomCapacity !== undefined) setting.minRoomCapacity = Number(body.minRoomCapacity);
    if (body.maxRoomCapacity !== undefined) setting.maxRoomCapacity = Number(body.maxRoomCapacity);
    if (body.maxSlotDurationHours !== undefined) setting.maxSlotDurationHours = Number(body.maxSlotDurationHours);
    if (body.operatingHoursStart) setting.operatingHoursStart = String(body.operatingHoursStart).trim();
    if (body.operatingHoursEnd) setting.operatingHoursEnd = String(body.operatingHoursEnd).trim();
    if (body.overdueGraceMinutes !== undefined) setting.overdueGraceMinutes = Number(body.overdueGraceMinutes);

    if (Array.isArray(body.weeklySchedule)) {
      const cleanedSchedule = normalizeWeeklySchedule(
        body.weeklySchedule,
        setting.operatingHoursStart,
        setting.operatingHoursEnd
      );
      const invalidOpenDay = cleanedSchedule.find(
        (d) => d.isOpen && d.openTime >= d.closeTime
      );
      if (invalidOpenDay) {
        return NextResponse.json(
          {
            error: `Closing time must be after opening time for ${invalidOpenDay.label}.`,
          },
          { status: 400 }
        );
      }
      setting.weeklySchedule = cleanedSchedule;
      const firstOpenDay = cleanedSchedule.find((d) => d.isOpen);
      if (firstOpenDay) {
        setting.operatingHoursStart = firstOpenDay.openTime;
        setting.operatingHoursEnd = firstOpenDay.closeTime;
      }
    }

    if (Array.isArray(body.specialDates)) {
      const cleanedSpecialDates = normalizeSpecialDates(body.specialDates);
      const invalidSpecialDate = cleanedSpecialDates.find(
        (d) => !d.isClosed && d.openTime >= d.closeTime
      );
      if (invalidSpecialDate) {
        return NextResponse.json(
          {
            error: `Closing time must be after opening time for special date ${invalidSpecialDate.date}.`,
          },
          { status: 400 }
        );
      }
      setting.specialDates = cleanedSpecialDates;
    }

    if (Array.isArray(body.departments)) {
      const cleanedDepartments = body.departments
        .map((d: any) => ({
          code: String(d?.code || '').trim().toUpperCase(),
          name: String(d?.name || '').trim(),
        }))
        .filter((d: any) => d.code && d.name);
      if (cleanedDepartments.length === 0) {
        return NextResponse.json(
          { error: 'Please keep at least one College Department.' },
          { status: 400 }
        );
      }
      setting.departments = cleanedDepartments;
    }

    if (Array.isArray(body.courses)) {
      const cleanedCourses = body.courses
        .map((c: any) => ({
          code: String(c?.code || '').trim().toUpperCase(),
          name: String(c?.name || '').trim(),
          department: String(c?.department || '').trim().toUpperCase(),
        }))
        .filter((c: any) => c.code && c.name && c.department);
      if (cleanedCourses.length === 0) {
        return NextResponse.json(
          { error: 'Please keep at least one Course / Program.' },
          { status: 400 }
        );
      }
      setting.courses = cleanedCourses;
    }

    if (Array.isArray(body.yearLevels)) {
      const cleanedYears: string[] = Array.from(
        new Set<string>(body.yearLevels.map((y: any) => String(y || '').trim()).filter(Boolean))
      );
      if (cleanedYears.length === 0) {
        return NextResponse.json(
          { error: 'Please keep at least one Year Level.' },
          { status: 400 }
        );
      }
      setting.yearLevels = cleanedYears;
    }

    setting.updatedByStaffId = currentUser.id as any;
    await setting.save();
    invalidateSystemSettingsCache();

    return NextResponse.json({ success: true, message: 'Settings updated successfully.', setting });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update settings' }, { status: 500 });
  }
}

/**
 * GET /api/admin/reports
 * Generates usage statistics for Laptop Borrowing and Discussion Rooms by Course, Department, and Year Level
 */
export async function getUsageReports(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
      return NextResponse.json(
        { error: 'Access denied: Administrator privileges required.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');
    const deptFilter = (searchParams.get('department') || '').trim().toUpperCase();
    const courseFilter = (searchParams.get('course') || '').trim().toUpperCase();

    const roomFilter: any = { status: { $in: ['active', 'completed'] } };
    const loanFilter: any = { status: { $in: ['active', 'returned', 'overdue', 'lost'] } };

    if (startDateParam && /^\d{4}-\d{2}-\d{2}$/.test(startDateParam)) {
      const { startOfDay } = getManilaDayBounds(startDateParam);
      roomFilter.startTime = { ...(roomFilter.startTime || {}), $gte: startOfDay };
      loanFilter.borrowedAt = { ...(loanFilter.borrowedAt || {}), $gte: startOfDay };
    }
    if (endDateParam && /^\d{4}-\d{2}-\d{2}$/.test(endDateParam)) {
      const { endOfDay } = getManilaDayBounds(endDateParam);
      roomFilter.startTime = { ...(roomFilter.startTime || {}), $lte: endOfDay };
      loanFilter.borrowedAt = { ...(loanFilter.borrowedAt || {}), $lte: endOfDay };
    }

    const [settings, roomBookings, laptopLoans] = await Promise.all([
      getEffectiveSystemSettings(),
      RoomBooking.find(roomFilter).populate('roomId', 'name roomNumber').lean(),
      LaptopLoan.find(loanFilter).populate('laptopId', 'assetTag brand model').lean(),
    ]);

    const deptNameMap = new Map<string, string>();
    settings.departments.forEach((d) => deptNameMap.set(d.code.toUpperCase(), d.name));

    const courseMetaMap = new Map<string, { name: string; department: string }>();
    settings.courses.forEach((c) =>
      courseMetaMap.set(c.code.toUpperCase(), { name: c.name, department: c.department })
    );

    type CourseAccumulator = {
      course: string;
      courseName: string;
      department: string;
      roomBookings: number;
      roomUsers: number;
      laptopLoans: number;
      laptopBorrowerKeys: Set<string>;
    };

    type DeptAccumulator = {
      department: string;
      departmentName: string;
      roomBookings: number;
      roomUsers: number;
      laptopLoans: number;
      laptopBorrowerKeys: Set<string>;
    };

    type YearAccumulator = {
      yearLevel: string;
      roomBookings: number;
      roomUsers: number;
      laptopLoans: number;
    };

    type BorrowerRow = {
      borrowerKey: string;
      borrowerId: string;
      borrowerName: string;
      department: string;
      course: string;
      yearLevel: string;
      loansCount: number;
      activeCount: number;
      returnedCount: number;
      lastBorrowedAt: string;
      laptopsUsed: Set<string>;
    };

    const byCourseMap = new Map<string, CourseAccumulator>();
    const byDeptMap = new Map<string, DeptAccumulator>();
    const byYearMap = new Map<string, YearAccumulator>();
    const borrowerMap = new Map<string, BorrowerRow>();

    // Seed configured courses/departments so admins can see 0-usage courses too when unfiltered
    if (!courseFilter) {
      settings.courses.forEach((c) => {
        if (deptFilter && deptFilter !== 'ALL' && c.department.toUpperCase() !== deptFilter) return;
        byCourseMap.set(c.code.toUpperCase(), {
          course: c.code.toUpperCase(),
          courseName: c.name,
          department: c.department.toUpperCase(),
          roomBookings: 0,
          roomUsers: 0,
          laptopLoans: 0,
          laptopBorrowerKeys: new Set(),
        });
      });
    }
    if (!deptFilter || deptFilter === 'ALL') {
      settings.departments.forEach((d) => {
        if (courseFilter && courseFilter !== 'ALL') {
          const matchedCourse = courseMetaMap.get(courseFilter);
          if (matchedCourse && matchedCourse.department !== d.code.toUpperCase()) return;
        }
        byDeptMap.set(d.code.toUpperCase(), {
          department: d.code.toUpperCase(),
          departmentName: d.name,
          roomBookings: 0,
          roomUsers: 0,
          laptopLoans: 0,
          laptopBorrowerKeys: new Set(),
        });
      });
    }

    let roomTotalBookings = 0;
    let roomTotalUsers = 0;
    let roomCompletedCount = 0;
    let roomActiveCount = 0;

    for (const b of roomBookings as any[]) {
      const academic = normalizeAcademicInfo(
        {
          department: b.department,
          course: b.course,
          yearLevel: b.yearLevel,
          courseAndYear: b.courseAndYear,
        },
        settings.courses,
        settings.departments,
        settings.yearLevels
      );

      const courseCode = academic.course || 'UNSPECIFIED';
      const deptCode = academic.department || courseMetaMap.get(courseCode)?.department || 'UNASSIGNED';
      const yearLabel = academic.yearLevel || 'Unspecified';

      if (deptFilter && deptFilter !== 'ALL' && deptCode !== deptFilter) continue;
      if (courseFilter && courseFilter !== 'ALL' && courseCode !== courseFilter) continue;

      const usersCount = Number(b.attendeesCount) || 1;
      roomTotalBookings += 1;
      roomTotalUsers += usersCount;
      if (b.status === 'completed') roomCompletedCount += 1;
      else if (b.status === 'active') roomActiveCount += 1;

      const courseAcc = byCourseMap.get(courseCode) || {
        course: courseCode,
        courseName: courseMetaMap.get(courseCode)?.name || (courseCode === 'UNSPECIFIED' ? 'Unspecified Course' : courseCode),
        department: deptCode,
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        laptopBorrowerKeys: new Set<string>(),
      };
      courseAcc.roomBookings += 1;
      courseAcc.roomUsers += usersCount;
      byCourseMap.set(courseCode, courseAcc);

      const deptAcc = byDeptMap.get(deptCode) || {
        department: deptCode,
        departmentName: deptNameMap.get(deptCode) || (deptCode === 'UNASSIGNED' ? 'Unassigned Department' : deptCode),
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        laptopBorrowerKeys: new Set<string>(),
      };
      deptAcc.roomBookings += 1;
      deptAcc.roomUsers += usersCount;
      byDeptMap.set(deptCode, deptAcc);

      const yearAcc = byYearMap.get(yearLabel) || {
        yearLevel: yearLabel,
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
      };
      yearAcc.roomBookings += 1;
      yearAcc.roomUsers += usersCount;
      byYearMap.set(yearLabel, yearAcc);
    }

    let laptopTotalLoans = 0;
    let laptopActiveCount = 0;
    let laptopReturnedCount = 0;
    const allLaptopBorrowerKeys = new Set<string>();

    for (const l of laptopLoans as any[]) {
      const academic = normalizeAcademicInfo(
        {
          department: l.department,
          course: l.course,
          yearLevel: l.yearLevel,
          courseAndYear: l.courseAndYear,
        },
        settings.courses,
        settings.departments,
        settings.yearLevels
      );

      const courseCode = academic.course || 'UNSPECIFIED';
      const deptCode = academic.department || courseMetaMap.get(courseCode)?.department || 'UNASSIGNED';
      const yearLabel = academic.yearLevel || 'Unspecified';

      if (deptFilter && deptFilter !== 'ALL' && deptCode !== deptFilter) continue;
      if (courseFilter && courseFilter !== 'ALL' && courseCode !== courseFilter) continue;

      const borrowerKey = String(l.borrowerId || l.borrowerName || l._id).trim().toUpperCase();
      allLaptopBorrowerKeys.add(borrowerKey);
      laptopTotalLoans += 1;
      if (l.status === 'returned') laptopReturnedCount += 1;
      else if (l.status === 'active' || l.status === 'overdue') laptopActiveCount += 1;

      const courseAcc = byCourseMap.get(courseCode) || {
        course: courseCode,
        courseName: courseMetaMap.get(courseCode)?.name || (courseCode === 'UNSPECIFIED' ? 'Unspecified Course' : courseCode),
        department: deptCode,
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        laptopBorrowerKeys: new Set<string>(),
      };
      courseAcc.laptopLoans += 1;
      courseAcc.laptopBorrowerKeys.add(borrowerKey);
      byCourseMap.set(courseCode, courseAcc);

      const deptAcc = byDeptMap.get(deptCode) || {
        department: deptCode,
        departmentName: deptNameMap.get(deptCode) || (deptCode === 'UNASSIGNED' ? 'Unassigned Department' : deptCode),
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
        laptopBorrowerKeys: new Set<string>(),
      };
      deptAcc.laptopLoans += 1;
      deptAcc.laptopBorrowerKeys.add(borrowerKey);
      byDeptMap.set(deptCode, deptAcc);

      const yearAcc = byYearMap.get(yearLabel) || {
        yearLevel: yearLabel,
        roomBookings: 0,
        roomUsers: 0,
        laptopLoans: 0,
      };
      yearAcc.laptopLoans += 1;
      byYearMap.set(yearLabel, yearAcc);

      const borrowedIso = new Date(l.borrowedAt || l.createdAt || Date.now()).toISOString();
      const existingBorrower = borrowerMap.get(borrowerKey);
      const laptopTag = l.laptopId?.assetTag || 'Laptop';
      if (existingBorrower) {
        existingBorrower.loansCount += 1;
        if (l.status === 'returned') existingBorrower.returnedCount += 1;
        else existingBorrower.activeCount += 1;
        existingBorrower.laptopsUsed.add(laptopTag);
        if (borrowedIso > existingBorrower.lastBorrowedAt) {
          existingBorrower.lastBorrowedAt = borrowedIso;
        }
        if (existingBorrower.course === 'UNSPECIFIED' && courseCode !== 'UNSPECIFIED') {
          existingBorrower.course = courseCode;
          existingBorrower.department = deptCode;
        }
        if (existingBorrower.yearLevel === 'Unspecified' && yearLabel !== 'Unspecified') {
          existingBorrower.yearLevel = yearLabel;
        }
      } else {
        borrowerMap.set(borrowerKey, {
          borrowerKey,
          borrowerId: l.borrowerId || '',
          borrowerName: l.borrowerName || 'Student',
          department: deptCode,
          course: courseCode,
          yearLevel: yearLabel,
          loansCount: 1,
          activeCount: l.status === 'returned' ? 0 : 1,
          returnedCount: l.status === 'returned' ? 1 : 0,
          lastBorrowedAt: borrowedIso,
          laptopsUsed: new Set([laptopTag]),
        });
      }
    }

    const byCourse = Array.from(byCourseMap.values())
      .map((c) => ({
        course: c.course,
        courseName: c.courseName,
        department: c.department,
        roomBookings: c.roomBookings,
        roomUsers: c.roomUsers,
        laptopLoans: c.laptopLoans,
        laptopUniqueBorrowers: c.laptopBorrowerKeys.size,
        totalUsers: c.roomUsers + c.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers || a.course.localeCompare(b.course));

    const byDepartment = Array.from(byDeptMap.values())
      .map((d) => ({
        department: d.department,
        departmentName: d.departmentName,
        roomBookings: d.roomBookings,
        roomUsers: d.roomUsers,
        laptopLoans: d.laptopLoans,
        laptopUniqueBorrowers: d.laptopBorrowerKeys.size,
        totalUsers: d.roomUsers + d.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers || a.department.localeCompare(b.department));

    const byYearLevel = Array.from(byYearMap.values())
      .map((y) => ({
        yearLevel: y.yearLevel,
        roomBookings: y.roomBookings,
        roomUsers: y.roomUsers,
        laptopLoans: y.laptopLoans,
        totalUsers: y.roomUsers + y.laptopLoans,
      }))
      .sort((a, b) => b.totalUsers - a.totalUsers || a.yearLevel.localeCompare(b.yearLevel));

    const laptopBorrowers = Array.from(borrowerMap.values())
      .map((b) => ({
        borrowerId: b.borrowerId,
        borrowerName: b.borrowerName,
        department: b.department,
        course: b.course,
        yearLevel: b.yearLevel,
        loansCount: b.loansCount,
        activeCount: b.activeCount,
        returnedCount: b.returnedCount,
        lastBorrowedAt: b.lastBorrowedAt,
        laptopsUsed: Array.from(b.laptopsUsed),
      }))
      .sort((a, b) => b.lastBorrowedAt.localeCompare(a.lastBorrowedAt));

    return NextResponse.json({
      success: true,
      labels: {
        departments: settings.departments,
        courses: settings.courses,
        yearLevels: settings.yearLevels,
      },
      summary: {
        roomTotalBookings,
        roomTotalUsers,
        roomCompletedCount,
        roomActiveCount,
        laptopTotalLoans,
        laptopUniqueBorrowers: allLaptopBorrowerKeys.size,
        laptopActiveCount,
        laptopReturnedCount,
      },
      byCourse,
      byDepartment,
      byYearLevel,
      laptopBorrowers,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to generate usage reports' },
      { status: 500 }
    );
  }
}
