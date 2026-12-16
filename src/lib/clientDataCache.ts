import { DEFAULT_SYSTEM_POLICIES, SystemPolicyData } from '@/lib/policyUtils';

export interface ClientUserProfile {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'admin' | 'staff';
  employeeId: string;
  portal?: 'rooms' | 'laptops';
}

const USER_CACHE_KEY = 'lirc_desk_user_v2';
const POLICIES_CACHE_KEY = 'lirc_desk_policies_v1';
const USER_CACHE_TTL_MS = 120_000;
const POLICIES_CACHE_TTL_MS = 120_000;

let cachedUser: ClientUserProfile | null = null;
let userFetchedAt = 0;
let userInFlight: Promise<ClientUserProfile | null> | null = null;

let cachedPolicies: SystemPolicyData | null = null;
let policiesFetchedAt = 0;
let policiesInFlight: Promise<SystemPolicyData> | null = null;

export function getStoredClientUser(): ClientUserProfile | null {
  if (cachedUser) return cachedUser;
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(USER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { user: ClientUserProfile; fetchedAt: number };
      if (parsed?.user?.id) {
        cachedUser = parsed.user;
        userFetchedAt = Number(parsed.fetchedAt || 0);
        return cachedUser;
      }
    }
  } catch {
    // Ignore malformed cache
  }
  return null;
}

export function clearClientUserCache() {
  cachedUser = null;
  userFetchedAt = 0;
  userInFlight = null;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(USER_CACHE_KEY);
      sessionStorage.removeItem('lirc_desk_user');
    } catch {
      // Ignore storage error
    }
  }
}

export async function fetchClientUser(force = false): Promise<ClientUserProfile | null> {
  if (!cachedUser) {
    getStoredClientUser();
  }
  const now = Date.now();
  if (!force && cachedUser && now - userFetchedAt < USER_CACHE_TTL_MS) {
    return cachedUser;
  }
  if (!force && userInFlight) {
    return userInFlight;
  }

  userInFlight = fetch('/api/auth/me')
    .then(async (res) => {
      if (!res.ok) {
        clearClientUserCache();
        return null;
      }
      const data = await res.json();
      const user = (data?.user as ClientUserProfile) || null;
      if (user) {
        cachedUser = user;
        userFetchedAt = Date.now();
        if (typeof window !== 'undefined') {
          try {
            sessionStorage.setItem(
              USER_CACHE_KEY,
              JSON.stringify({ user, fetchedAt: userFetchedAt })
            );
          } catch {
            // Ignore storage quota errors
          }
        }
      }
      return user;
    })
    .catch(() => cachedUser)
    .finally(() => {
      userInFlight = null;
    });

  return userInFlight;
}

export function getStoredClientPolicies(): SystemPolicyData | null {
  if (cachedPolicies) return cachedPolicies;
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(POLICIES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { policies: SystemPolicyData; fetchedAt: number };
      if (parsed?.policies) {
        cachedPolicies = parsed.policies;
        policiesFetchedAt = Number(parsed.fetchedAt || 0);
        return cachedPolicies;
      }
    }
  } catch {
    // Ignore malformed cache
  }
  return null;
}

export function invalidateClientPolicies() {
  cachedPolicies = null;
  policiesFetchedAt = 0;
  policiesInFlight = null;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(POLICIES_CACHE_KEY);
    } catch {
      // Ignore storage error
    }
  }
}

export async function fetchClientPolicies(force = false): Promise<SystemPolicyData> {
  if (!cachedPolicies) {
    getStoredClientPolicies();
  }
  const now = Date.now();
  if (!force && cachedPolicies && now - policiesFetchedAt < POLICIES_CACHE_TTL_MS) {
    return cachedPolicies;
  }
  if (!force && policiesInFlight) {
    return policiesInFlight;
  }

  policiesInFlight = fetch('/api/admin/settings')
    .then(async (res) => {
      if (!res.ok) return cachedPolicies || DEFAULT_SYSTEM_POLICIES;
      const d = await res.json();
      if (!d?.setting) return cachedPolicies || DEFAULT_SYSTEM_POLICIES;
      const next: SystemPolicyData = {
        minRoomCapacity: d.setting.minRoomCapacity ?? DEFAULT_SYSTEM_POLICIES.minRoomCapacity,
        maxRoomCapacity: d.setting.maxRoomCapacity ?? DEFAULT_SYSTEM_POLICIES.maxRoomCapacity,
        maxSlotDurationHours:
          d.setting.maxSlotDurationHours ?? DEFAULT_SYSTEM_POLICIES.maxSlotDurationHours,
        operatingHoursStart:
          d.setting.operatingHoursStart || DEFAULT_SYSTEM_POLICIES.operatingHoursStart,
        operatingHoursEnd:
          d.setting.operatingHoursEnd || DEFAULT_SYSTEM_POLICIES.operatingHoursEnd,
        overdueGraceMinutes:
          d.setting.overdueGraceMinutes ?? DEFAULT_SYSTEM_POLICIES.overdueGraceMinutes,
        weeklySchedule:
          Array.isArray(d.setting.weeklySchedule) && d.setting.weeklySchedule.length > 0
            ? d.setting.weeklySchedule
            : DEFAULT_SYSTEM_POLICIES.weeklySchedule,
        specialDates: Array.isArray(d.setting.specialDates)
          ? d.setting.specialDates
          : DEFAULT_SYSTEM_POLICIES.specialDates,
        departments:
          Array.isArray(d.setting.departments) && d.setting.departments.length > 0
            ? d.setting.departments
            : DEFAULT_SYSTEM_POLICIES.departments,
        courses:
          Array.isArray(d.setting.courses) && d.setting.courses.length > 0
            ? d.setting.courses
            : DEFAULT_SYSTEM_POLICIES.courses,
        yearLevels:
          Array.isArray(d.setting.yearLevels) && d.setting.yearLevels.length > 0
            ? d.setting.yearLevels
            : DEFAULT_SYSTEM_POLICIES.yearLevels,
      };
      cachedPolicies = next;
      policiesFetchedAt = Date.now();
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(
            POLICIES_CACHE_KEY,
            JSON.stringify({ policies: next, fetchedAt: policiesFetchedAt })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    })
    .catch(() => cachedPolicies || DEFAULT_SYSTEM_POLICIES)
    .finally(() => {
      policiesInFlight = null;
    });

  return policiesInFlight;
}
