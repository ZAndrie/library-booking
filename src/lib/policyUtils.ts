export interface AcademicDepartmentItem {
  code: string;
  name: string;
}

export interface CourseProgramItem {
  code: string;
  name: string;
  department: string;
}

export type WeekdayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface WeeklyServiceDay {
  day: WeekdayKey;
  label: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface SpecialServiceDate {
  date: string;
  label: string;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
}

export interface SystemPolicyData {
  minRoomCapacity: number;
  maxRoomCapacity: number;
  maxSlotDurationHours: number;
  operatingHoursStart: string;
  operatingHoursEnd: string;
  overdueGraceMinutes: number;
  weeklySchedule: WeeklyServiceDay[];
  specialDates: SpecialServiceDate[];
  departments: AcademicDepartmentItem[];
  courses: CourseProgramItem[];
  yearLevels: string[];
}

export const DEFAULT_ACADEMIC_DEPARTMENTS: AcademicDepartmentItem[] = [
  { code: 'CCIS', name: 'College of Computing and Information Sciences' },
  { code: 'CABE', name: 'College of Accountancy, Business, and Entrepreneurship' },
  { code: 'CEDAS', name: 'College of Education, Arts, and Sciences' },
  { code: 'CHS', name: 'College of Health Sciences' },
  { code: 'CJE', name: 'College of Criminal Justice Education' },
];

export const DEFAULT_ACADEMIC_COURSES: CourseProgramItem[] = [
  { code: 'BSIT', name: 'Bachelor of Science in Information Technology', department: 'CCIS' },
  { code: 'BSCS', name: 'Bachelor of Science in Computer Science', department: 'CCIS' },
  { code: 'BSA', name: 'Bachelor of Science in Accountancy', department: 'CABE' },
  { code: 'BSBA', name: 'Bachelor of Science in Business Administration', department: 'CABE' },
  { code: 'BSED', name: 'Bachelor of Secondary Education', department: 'CEDAS' },
  { code: 'BEED', name: 'Bachelor of Elementary Education', department: 'CEDAS' },
  { code: 'BSN', name: 'Bachelor of Science in Nursing', department: 'CHS' },
  { code: 'BSCRIM', name: 'Bachelor of Science in Criminology', department: 'CJE' },
];

export const DEFAULT_YEAR_LEVELS: string[] = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  'Graduate',
];

export const DEFAULT_WEEKLY_SCHEDULE: WeeklyServiceDay[] = [
  { day: 'monday', label: 'Monday', isOpen: true, openTime: '08:00', closeTime: '17:00' },
  { day: 'tuesday', label: 'Tuesday', isOpen: true, openTime: '08:00', closeTime: '17:00' },
  { day: 'wednesday', label: 'Wednesday', isOpen: true, openTime: '08:00', closeTime: '17:00' },
  { day: 'thursday', label: 'Thursday', isOpen: true, openTime: '08:00', closeTime: '17:00' },
  { day: 'friday', label: 'Friday', isOpen: true, openTime: '08:00', closeTime: '17:00' },
  { day: 'saturday', label: 'Saturday', isOpen: false, openTime: '08:00', closeTime: '12:00' },
  { day: 'sunday', label: 'Sunday', isOpen: false, openTime: '08:00', closeTime: '17:00' },
];

export const DEFAULT_SYSTEM_POLICIES: SystemPolicyData = {
  minRoomCapacity: 3,
  maxRoomCapacity: 15,
  maxSlotDurationHours: 2,
  operatingHoursStart: '08:00',
  operatingHoursEnd: '17:00',
  overdueGraceMinutes: 15,
  weeklySchedule: DEFAULT_WEEKLY_SCHEDULE,
  specialDates: [],
  departments: DEFAULT_ACADEMIC_DEPARTMENTS,
  courses: DEFAULT_ACADEMIC_COURSES,
  yearLevels: DEFAULT_YEAR_LEVELS,
};

export function normalizeAcademicInfo(
  input: {
    department?: string;
    course?: string;
    yearLevel?: string;
    courseAndYear?: string;
  },
  courses: CourseProgramItem[] = DEFAULT_ACADEMIC_COURSES,
  departments: AcademicDepartmentItem[] = DEFAULT_ACADEMIC_DEPARTMENTS,
  yearLevels: string[] = DEFAULT_YEAR_LEVELS
): {
  department: string;
  course: string;
  yearLevel: string;
  courseAndYear: string;
} {
  let department = (input.department || '').trim();
  let course = (input.course || '').trim();
  let yearLevel = (input.yearLevel || '').trim();
  const rawCombined = (input.courseAndYear || '').trim();

  if (!course && rawCombined) {
    const upperCombined = rawCombined.toUpperCase();
    const matchedCourse = courses.find(
      (c) =>
        upperCombined === c.code.toUpperCase() ||
        upperCombined.startsWith(`${c.code.toUpperCase()} `) ||
        upperCombined.startsWith(`${c.code.toUpperCase()}-`) ||
        upperCombined.includes(`(${c.code.toUpperCase()})`) ||
        upperCombined === c.name.toUpperCase()
    );
    if (matchedCourse) {
      course = matchedCourse.code;
      if (!department) department = matchedCourse.department;
    } else {
      const token = rawCombined.split(/\s*[-–|\/,]\s*/)[0]?.trim() || rawCombined;
      course = token.toUpperCase();
    }
  }

  if (course) {
    const upperCourse = course.toUpperCase();
    const matchedCourse = courses.find(
      (c) => c.code.toUpperCase() === upperCourse || c.name.toUpperCase() === upperCourse
    );
    if (matchedCourse) {
      course = matchedCourse.code;
      if (!department) department = matchedCourse.department;
    } else {
      course = upperCourse;
    }
  }

  if (department) {
    const upperDept = department.toUpperCase();
    const matchedDept = departments.find(
      (d) => d.code.toUpperCase() === upperDept || d.name.toUpperCase() === upperDept
    );
    if (matchedDept) {
      department = matchedDept.code;
    }
  }

  if (!yearLevel && rawCombined) {
    const matchedYear = yearLevels.find((y) =>
      rawCombined.toLowerCase().includes(y.toLowerCase())
    );
    if (matchedYear) {
      yearLevel = matchedYear;
    } else {
      const parts = rawCombined.split(/\s*[-–|\/,]\s*/);
      if (parts.length > 1) {
        yearLevel = parts.slice(1).join(' ').trim();
      }
    }
  }

  const courseAndYear =
    course && yearLevel
      ? `${course} - ${yearLevel}`
      : course || yearLevel || rawCombined;

  return {
    department,
    course,
    yearLevel,
    courseAndYear,
  };
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = (hhmm || '').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (isNaN(h) || isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getManilaTimeHHMM(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).format(date);
}

export function getManilaDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getManilaDayBounds(dateStr?: string): { startOfDay: Date; endOfDay: Date } {
  const targetDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getManilaDateString();
  return {
    startOfDay: new Date(`${targetDate}T00:00:00+08:00`),
    endOfDay: new Date(`${targetDate}T23:59:59.999+08:00`),
  };
}

export interface RoomBookingDisplayState {
  kind: 'active_session' | 'reserved' | 'pending_checkout' | 'completed' | 'cancelled' | 'no_show';
  label: string;
  badgeClass: string;
}

export function getRoomBookingDisplayState(
  booking: { status: string; startTime: string; endTime: string },
  now: Date = new Date()
): RoomBookingDisplayState {
  if (booking.status === 'active') {
    const start = new Date(booking.startTime).getTime();
    const end = new Date(booking.endTime).getTime();
    const nowMs = now.getTime();
    if (!isNaN(start) && !isNaN(end)) {
      if (nowMs >= start && nowMs <= end) {
        return {
          kind: 'active_session',
          label: 'In Session',
          badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
        };
      }
      if (nowMs < start) {
        return {
          kind: 'reserved',
          label: 'Reserved',
          badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200/80',
        };
      }
      return {
        kind: 'pending_checkout',
        label: 'Time Ended',
        badgeClass: 'bg-orange-50 text-orange-800 border border-orange-200/80',
      };
    }
    return {
      kind: 'reserved',
      label: 'Reserved',
      badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    };
  }

  if (booking.status === 'completed') {
    return {
      kind: 'completed',
      label: 'Completed',
      badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200/80',
    };
  }

  if (booking.status === 'no_show') {
    return {
      kind: 'no_show',
      label: 'No Show',
      badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    };
  }

  return {
    kind: 'cancelled',
    label: 'Cancelled',
    badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200/80',
  };
}

export function normalizeWeeklySchedule(
  raw: any,
  fallbackOpen = '08:00',
  fallbackClose = '17:00'
): WeeklyServiceDay[] {
  const inputMap = new Map<string, any>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item.day === 'string') {
        inputMap.set(item.day.toLowerCase(), item);
      }
    }
  }

  return DEFAULT_WEEKLY_SCHEDULE.map((def) => {
    const match = inputMap.get(def.day);
    if (!match) {
      const isWeekday = !['saturday', 'sunday'].includes(def.day);
      return {
        ...def,
        openTime: isWeekday ? fallbackOpen : def.openTime,
        closeTime: isWeekday ? fallbackClose : def.closeTime,
      };
    }
    return {
      day: def.day,
      label: def.label,
      isOpen: Boolean(match.isOpen),
      openTime:
        typeof match.openTime === 'string' && /^\d{2}:\d{2}$/.test(match.openTime)
          ? match.openTime
          : def.openTime,
      closeTime:
        typeof match.closeTime === 'string' && /^\d{2}:\d{2}$/.test(match.closeTime)
          ? match.closeTime
          : def.closeTime,
    };
  });
}

export function normalizeSpecialDates(raw: any): SpecialServiceDate[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, SpecialServiceDate>();
  for (const item of raw) {
    const date = String(item?.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const isClosed = Boolean(item?.isClosed);
    const label = String(item?.label || '').trim() || (isClosed ? 'Library Closed' : 'Special Hours');
    const openTime =
      typeof item?.openTime === 'string' && /^\d{2}:\d{2}$/.test(item.openTime)
        ? item.openTime
        : '08:00';
    const closeTime =
      typeof item?.closeTime === 'string' && /^\d{2}:\d{2}$/.test(item.closeTime)
        ? item.closeTime
        : '17:00';
    deduped.set(date, { date, label, isClosed, openTime, closeTime });
  }
  return Array.from(deduped.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export interface ResolvedServiceHours {
  dateStr: string;
  dayKey: WeekdayKey;
  dayLabel: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  isSpecialDate: boolean;
  note: string | null;
}

export function resolveServiceHoursForDate(
  dateInput: Date | string,
  policies: Pick<
    SystemPolicyData,
    'operatingHoursStart' | 'operatingHoursEnd' | 'weeklySchedule' | 'specialDates'
  >
): ResolvedServiceHours {
  const dateObj =
    typeof dateInput === 'string'
      ? new Date(`${dateInput.slice(0, 10)}T12:00:00+08:00`)
      : dateInput;
  const safeDate = isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const dateStr =
    typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? dateInput
      : getManilaDateString(safeDate);

  const dayNameRaw = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'long',
  }).format(safeDate);
  const dayKey = dayNameRaw.toLowerCase() as WeekdayKey;

  const special = (policies.specialDates || []).find((d) => d.date === dateStr);
  if (special) {
    return {
      dateStr,
      dayKey,
      dayLabel: dayNameRaw,
      isOpen: !special.isClosed,
      openTime: special.isClosed ? '' : special.openTime,
      closeTime: special.isClosed ? '' : special.closeTime,
      isSpecialDate: true,
      note: special.label,
    };
  }

  const weekly = normalizeWeeklySchedule(
    policies.weeklySchedule,
    policies.operatingHoursStart,
    policies.operatingHoursEnd
  );
  const dayRule = weekly.find((w) => w.day === dayKey);
  if (dayRule) {
    return {
      dateStr,
      dayKey,
      dayLabel: dayRule.label,
      isOpen: dayRule.isOpen,
      openTime: dayRule.isOpen ? dayRule.openTime : '',
      closeTime: dayRule.isOpen ? dayRule.closeTime : '',
      isSpecialDate: false,
      note: dayRule.isOpen ? null : `Closed on ${dayRule.label}s`,
    };
  }

  return {
    dateStr,
    dayKey,
    dayLabel: dayNameRaw,
    isOpen: true,
    openTime: policies.operatingHoursStart || '08:00',
    closeTime: policies.operatingHoursEnd || '17:00',
    isSpecialDate: false,
    note: null,
  };
}

export function formatWeeklyHoursSummary(
  policies: Pick<
    SystemPolicyData,
    'operatingHoursStart' | 'operatingHoursEnd' | 'weeklySchedule'
  >
): string {
  const weekly = normalizeWeeklySchedule(
    policies.weeklySchedule,
    policies.operatingHoursStart,
    policies.operatingHoursEnd
  );
  const openDays = weekly.filter((d) => d.isOpen);
  if (openDays.length === 0) return 'Schedule unavailable';

  const shortNames: Record<WeekdayKey, string> = {
    monday: 'Mon',
    tuesday: 'Tue',
    wednesday: 'Wed',
    thursday: 'Thu',
    friday: 'Fri',
    saturday: 'Sat',
    sunday: 'Sun',
  };

  // Group consecutive open days sharing identical openTime & closeTime
  const groups: { start: WeekdayKey; end: WeekdayKey; openTime: string; closeTime: string }[] = [];
  for (const day of weekly) {
    if (!day.isOpen) continue;
    const last = groups[groups.length - 1];
    const lastIdx = last ? weekly.findIndex((w) => w.day === last.end) : -1;
    const curIdx = weekly.findIndex((w) => w.day === day.day);
    if (
      last &&
      curIdx === lastIdx + 1 &&
      last.openTime === day.openTime &&
      last.closeTime === day.closeTime
    ) {
      last.end = day.day;
    } else {
      groups.push({
        start: day.day,
        end: day.day,
        openTime: day.openTime,
        closeTime: day.closeTime,
      });
    }
  }

  return groups
    .map((g) => {
      const dayRange =
        g.start === g.end
          ? shortNames[g.start]
          : `${shortNames[g.start]}–${shortNames[g.end]}`;
      return `${dayRange} ${formatTime12h(g.openTime)} – ${formatTime12h(g.closeTime)}`;
    })
    .join(' • ');
}
