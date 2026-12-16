import mongoose, { Schema, Model } from 'mongoose';
import {
  AcademicDepartmentItem,
  CourseProgramItem,
  DEFAULT_ACADEMIC_COURSES,
  DEFAULT_ACADEMIC_DEPARTMENTS,
  DEFAULT_SYSTEM_POLICIES,
  DEFAULT_WEEKLY_SCHEDULE,
  DEFAULT_YEAR_LEVELS,
  normalizeSpecialDates,
  normalizeWeeklySchedule,
  SpecialServiceDate,
  SystemPolicyData,
  WeeklyServiceDay,
} from '@/lib/policyUtils';

export interface ISetting {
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
  updatedByStaffId?: mongoose.Types.ObjectId;
  updatedAt?: Date;
}

const WeeklyServiceDaySubSchema = new Schema<WeeklyServiceDay>(
  {
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true,
    },
    label: { type: String, required: true, trim: true },
    isOpen: { type: Boolean, required: true, default: true },
    openTime: { type: String, required: true, trim: true, default: '08:00' },
    closeTime: { type: String, required: true, trim: true, default: '17:00' },
  },
  { _id: false }
);

const SpecialServiceDateSubSchema = new Schema<SpecialServiceDate>(
  {
    date: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    isClosed: { type: Boolean, required: true, default: true },
    openTime: { type: String, trim: true, default: '08:00' },
    closeTime: { type: String, trim: true, default: '17:00' },
  },
  { _id: false }
);

const DepartmentSubSchema = new Schema<AcademicDepartmentItem>(
  {
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const CourseSubSchema = new Schema<CourseProgramItem>(
  {
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true, uppercase: true },
  },
  { _id: false }
);

const SettingSchema = new Schema<ISetting>(
  {
    minRoomCapacity: { type: Number, default: 3, required: true },
    maxRoomCapacity: { type: Number, default: 15, required: true },
    maxSlotDurationHours: { type: Number, default: 2, required: true },
    operatingHoursStart: { type: String, default: '08:00', required: true },
    operatingHoursEnd: { type: String, default: '17:00', required: true },
    overdueGraceMinutes: { type: Number, default: 15, required: true },
    weeklySchedule: {
      type: [WeeklyServiceDaySubSchema],
      default: DEFAULT_WEEKLY_SCHEDULE,
    },
    specialDates: {
      type: [SpecialServiceDateSubSchema],
      default: [],
    },
    departments: { type: [DepartmentSubSchema], default: DEFAULT_ACADEMIC_DEPARTMENTS },
    courses: { type: [CourseSubSchema], default: DEFAULT_ACADEMIC_COURSES },
    yearLevels: { type: [String], default: DEFAULT_YEAR_LEVELS },
    updatedByStaffId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  }
);

const Setting: Model<ISetting> =
  mongoose.models.Setting || mongoose.model<ISetting>('Setting', SettingSchema);

const SETTINGS_CACHE_TTL_MS = 15_000;
let cachedPolicies: SystemPolicyData | null = null;
let cacheExpiresAt = 0;

export function invalidateSystemSettingsCache() {
  cachedPolicies = null;
  cacheExpiresAt = 0;
}

export async function getEffectiveSystemSettings(): Promise<SystemPolicyData> {
  if (cachedPolicies && Date.now() < cacheExpiresAt) {
    return { ...cachedPolicies };
  }
  try {
    const doc = await Setting.findOne().lean();
    if (!doc) return { ...DEFAULT_SYSTEM_POLICIES };
    const fallbackStart =
      doc.operatingHoursStart || DEFAULT_SYSTEM_POLICIES.operatingHoursStart;
    const fallbackEnd =
      doc.operatingHoursEnd || DEFAULT_SYSTEM_POLICIES.operatingHoursEnd;

    const resolved: SystemPolicyData = {
      minRoomCapacity: Number(doc.minRoomCapacity ?? DEFAULT_SYSTEM_POLICIES.minRoomCapacity),
      maxRoomCapacity: Number(doc.maxRoomCapacity ?? DEFAULT_SYSTEM_POLICIES.maxRoomCapacity),
      maxSlotDurationHours: Number(
        doc.maxSlotDurationHours ?? DEFAULT_SYSTEM_POLICIES.maxSlotDurationHours
      ),
      operatingHoursStart: fallbackStart,
      operatingHoursEnd: fallbackEnd,
      overdueGraceMinutes: Number(
        doc.overdueGraceMinutes ?? DEFAULT_SYSTEM_POLICIES.overdueGraceMinutes
      ),
      weeklySchedule: normalizeWeeklySchedule(
        doc.weeklySchedule,
        fallbackStart,
        fallbackEnd
      ),
      specialDates: normalizeSpecialDates(doc.specialDates),
      departments:
        Array.isArray(doc.departments) && doc.departments.length > 0
          ? doc.departments.map((d) => ({ code: d.code, name: d.name }))
          : DEFAULT_ACADEMIC_DEPARTMENTS,
      courses:
        Array.isArray(doc.courses) && doc.courses.length > 0
          ? doc.courses.map((c) => ({ code: c.code, name: c.name, department: c.department }))
          : DEFAULT_ACADEMIC_COURSES,
      yearLevels:
        Array.isArray(doc.yearLevels) && doc.yearLevels.length > 0
          ? doc.yearLevels
          : DEFAULT_YEAR_LEVELS,
    };
    cachedPolicies = resolved;
    cacheExpiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
    return { ...resolved };
  } catch {
    return { ...DEFAULT_SYSTEM_POLICIES };
  }
}

export default Setting;
