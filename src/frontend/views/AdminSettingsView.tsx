'use client';

import React, { useState, useEffect } from 'react';
import {
  fetchClientUser,
  getStoredClientUser,
  invalidateClientPolicies,
} from '@/lib/clientDataCache';
import {
  AcademicDepartmentItem,
  CourseProgramItem,
  DEFAULT_ACADEMIC_COURSES,
  DEFAULT_ACADEMIC_DEPARTMENTS,
  DEFAULT_WEEKLY_SCHEDULE,
  DEFAULT_YEAR_LEVELS,
  SpecialServiceDate,
  WeeklyServiceDay,
  formatTime12h,
  normalizeSpecialDates,
  normalizeWeeklySchedule,
} from '@/lib/policyUtils';
import { useToast } from '@/frontend/components/ToastProvider';
import { SettingsSkeleton } from '@/frontend/components/Skeletons';
import {
  Save,
  AlertCircle,
  Loader2,
  Clock,
  Calendar,
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  Layers,
  Plus,
  Trash2,
  Sliders,
} from 'lucide-react';

export default function AdminSettingsView() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(() => getStoredClientUser());
  const [activeTab, setActiveTab] = useState<'rules' | 'labels'>('rules');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingLabels, setSavingLabels] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    minRoomCapacity: '3',
    maxRoomCapacity: '15',
    maxSlotDurationHours: '2',
    operatingHoursStart: '08:00',
    operatingHoursEnd: '17:00',
    overdueGraceMinutes: '15',
  });
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyServiceDay[]>(
    DEFAULT_WEEKLY_SCHEDULE
  );
  const [specialDates, setSpecialDates] = useState<SpecialServiceDate[]>([]);
  const [newSpecialDate, setNewSpecialDate] = useState('');
  const [newSpecialLabel, setNewSpecialLabel] = useState('');
  const [newSpecialClosed, setNewSpecialClosed] = useState(true);
  const [newSpecialOpen, setNewSpecialOpen] = useState('08:00');
  const [newSpecialClose, setNewSpecialClose] = useState('12:00');

  const [departments, setDepartments] = useState<AcademicDepartmentItem[]>(
    DEFAULT_ACADEMIC_DEPARTMENTS
  );
  const [courses, setCourses] = useState<CourseProgramItem[]>(DEFAULT_ACADEMIC_COURSES);
  const [yearLevels, setYearLevels] = useState<string[]>(DEFAULT_YEAR_LEVELS);

  // Add item inputs
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseDept, setNewCourseDept] = useState('');
  const [newYearLevel, setNewYearLevel] = useState('');
  const [courseDeptFilter, setCourseDeptFilter] = useState('all');

  const isSuperAdmin = currentUser?.role === 'super_admin';

  useEffect(() => {
    fetchClientUser()
      .then((u) => {
        if (u) {
          setCurrentUser(u);
          if (u.role !== 'super_admin') {
            setActiveTab('labels');
          }
        }
      })
      .catch(() => {});
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load library rules');
      if (data.setting) {
        const openFallback = data.setting.operatingHoursStart || '08:00';
        const closeFallback = data.setting.operatingHoursEnd || '17:00';
        setFormData({
          minRoomCapacity: String(data.setting.minRoomCapacity ?? 3),
          maxRoomCapacity: String(data.setting.maxRoomCapacity ?? 15),
          maxSlotDurationHours: String(data.setting.maxSlotDurationHours ?? 2),
          operatingHoursStart: openFallback,
          operatingHoursEnd: closeFallback,
          overdueGraceMinutes: String(data.setting.overdueGraceMinutes ?? 15),
        });
        setWeeklySchedule(
          normalizeWeeklySchedule(
            data.setting.weeklySchedule,
            openFallback,
            closeFallback
          )
        );
        setSpecialDates(normalizeSpecialDates(data.setting.specialDates));
        if (Array.isArray(data.setting.departments) && data.setting.departments.length > 0) {
          setDepartments(data.setting.departments);
          setNewCourseDept(data.setting.departments[0].code);
        } else {
          setNewCourseDept(DEFAULT_ACADEMIC_DEPARTMENTS[0].code);
        }
        if (Array.isArray(data.setting.courses) && data.setting.courses.length > 0) {
          setCourses(data.setting.courses);
        }
        if (Array.isArray(data.setting.yearLevels) && data.setting.yearLevels.length > 0) {
          setYearLevels(data.setting.yearLevels);
        }
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDayOpen = (dayKey: string) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => (d.day === dayKey ? { ...d, isOpen: !d.isOpen } : d))
    );
  };

  const handleUpdateDayTime = (
    dayKey: string,
    field: 'openTime' | 'closeTime',
    value: string
  ) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => (d.day === dayKey ? { ...d, [field]: value } : d))
    );
  };

  const handleAddSpecialDate = () => {
    if (!newSpecialDate) {
      toast.error('Please pick a date first.');
      return;
    }
    if (!newSpecialClosed && newSpecialOpen >= newSpecialClose) {
      toast.error('Closing time must be later than opening time.');
      return;
    }
    const label =
      newSpecialLabel.trim() || (newSpecialClosed ? 'Library Closed' : 'Special Service Hours');
    setSpecialDates((prev) =>
      normalizeSpecialDates([
        ...prev.filter((d) => d.date !== newSpecialDate),
        {
          date: newSpecialDate,
          label,
          isClosed: newSpecialClosed,
          openTime: newSpecialOpen,
          closeTime: newSpecialClose,
        },
      ])
    );
    setNewSpecialDate('');
    setNewSpecialLabel('');
  };

  const handleRemoveSpecialDate = (dateStr: string) => {
    setSpecialDates((prev) => prev.filter((d) => d.date !== dateStr));
  };

  const handleSubmitRules = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError('');
      const minCap = Number(formData.minRoomCapacity);
      const maxCap = Number(formData.maxRoomCapacity);
      const maxHours = Number(formData.maxSlotDurationHours);
      const graceMinutes =
        formData.overdueGraceMinutes === '' ? NaN : Number(formData.overdueGraceMinutes);
      if (
        !minCap ||
        !maxCap ||
        !maxHours ||
        Number.isNaN(graceMinutes) ||
        minCap < 1 ||
        maxCap <= minCap ||
        maxHours < 1 ||
        graceMinutes < 0
      ) {
        throw new Error('Please enter valid group sizes, hours, and grace time.');
      }

      const invalidDay = weeklySchedule.find(
        (d) => d.isOpen && d.openTime >= d.closeTime
      );
      if (invalidDay) {
        throw new Error(
          `Closing time must be after opening time for ${invalidDay.label}.`
        );
      }

      const firstOpenDay = weeklySchedule.find((d) => d.isOpen);
      const fallbackStart = firstOpenDay ? firstOpenDay.openTime : formData.operatingHoursStart;
      const fallbackEnd = firstOpenDay ? firstOpenDay.closeTime : formData.operatingHoursEnd;

      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          operatingHoursStart: fallbackStart,
          operatingHoursEnd: fallbackEnd,
          minRoomCapacity: minCap,
          maxRoomCapacity: maxCap,
          maxSlotDurationHours: maxHours,
          overdueGraceMinutes: graceMinutes,
          weeklySchedule,
          specialDates,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save rules');
      invalidateClientPolicies();
      toast.success('Library rules and service dates saved everywhere.', 'Rules Saved');
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Could not save rules');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLabels = async () => {
    try {
      setSavingLabels(true);
      setError('');
      if (departments.length === 0 || courses.length === 0 || yearLevels.length === 0) {
        throw new Error('Please keep at least one department, course, and year level.');
      }

      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departments,
          courses,
          yearLevels,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save academic labels');
      invalidateClientPolicies();
      toast.success(
        'Departments, courses, and year levels saved as unified labels across all forms and reports.',
        'Academic Labels Saved'
      );
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Could not save academic labels');
    } finally {
      setSavingLabels(false);
    }
  };

  const handleAddDepartment = () => {
    const code = newDeptCode.trim().toUpperCase();
    const name = newDeptName.trim();
    if (!code || !name) {
      toast.warning('Enter both Department Code and Department Name.');
      return;
    }
    if (departments.some((d) => d.code.toUpperCase() === code)) {
      toast.warning(`Department ${code} already exists.`);
      return;
    }
    const next = [...departments, { code, name }];
    setDepartments(next);
    if (!newCourseDept) setNewCourseDept(code);
    setNewDeptCode('');
    setNewDeptName('');
  };

  const handleRemoveDepartment = (code: string) => {
    if (departments.length <= 1) {
      toast.warning('At least one College Department must remain.');
      return;
    }
    setDepartments((prev) => prev.filter((d) => d.code !== code));
  };

  const handleAddCourse = () => {
    const code = newCourseCode.trim().toUpperCase();
    const name = newCourseName.trim();
    const department = (newCourseDept || departments[0]?.code || '').trim().toUpperCase();
    if (!code || !name || !department) {
      toast.warning('Enter Course Code, Course Name, and choose a Department.');
      return;
    }
    if (courses.some((c) => c.code.toUpperCase() === code)) {
      toast.warning(`Course ${code} already exists.`);
      return;
    }
    setCourses((prev) => [...prev, { code, name, department }]);
    setNewCourseCode('');
    setNewCourseName('');
  };

  const handleRemoveCourse = (code: string) => {
    if (courses.length <= 1) {
      toast.warning('At least one Course / Program must remain.');
      return;
    }
    setCourses((prev) => prev.filter((c) => c.code !== code));
  };

  const handleAddYearLevel = () => {
    const label = newYearLevel.trim();
    if (!label) return;
    if (yearLevels.some((y) => y.toLowerCase() === label.toLowerCase())) {
      toast.warning(`${label} is already listed.`);
      return;
    }
    setYearLevels((prev) => [...prev, label]);
    setNewYearLevel('');
  };

  const handleRemoveYearLevel = (label: string) => {
    if (yearLevels.length <= 1) {
      toast.warning('At least one Year Level must remain.');
      return;
    }
    setYearLevels((prev) => prev.filter((y) => y !== label));
  };

  const visibleCourses =
    courseDeptFilter === 'all'
      ? courses
      : courses.filter((c) => c.department === courseDeptFilter);

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Library Settings</h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure library desk rules and unified student directory labels.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-6 overflow-x-auto">
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'rules'
                ? 'border-[#8B1515] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Library Rules</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('labels')}
          className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'labels'
              ? 'border-[#8B1515] text-slate-950'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Academic Directory</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <SettingsSkeleton />
      ) : activeTab === 'rules' && isSuperAdmin ? (
        <form onSubmit={handleSubmitRules} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Discussion Room Group Size */}
            <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <Users className="w-4 h-4 text-[#8B1515]" />
                <div>
                  <h3 className="font-semibold text-sm text-slate-950">
                    Discussion Room Group Size
                  </h3>
                  <p className="text-xs text-slate-500">
                    Minimum and maximum students allowed per room booking.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Minimum Students
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formData.minRoomCapacity}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        minRoomCapacity: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">Default: 3 students</span>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Maximum Students
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formData.maxRoomCapacity}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        maxRoomCapacity: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">Default: 15 students</span>
                </div>
              </div>
            </div>

            {/* Booking & Grace Limits */}
            <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <Clock className="w-4 h-4 text-[#8B1515]" />
                <div>
                  <h3 className="font-semibold text-sm text-slate-950">
                    Booking &amp; Grace Limits
                  </h3>
                  <p className="text-xs text-slate-500">
                    Session duration cap and late laptop return grace period.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Max Hours per Room Booking
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formData.maxSlotDurationHours}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        maxSlotDurationHours: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">Default: 2 hours</span>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Late Return Grace Time (Minutes)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formData.overdueGraceMinutes}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        overdueGraceMinutes: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">Default: 15 minutes</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Weekly Service Schedule */}
            <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <Calendar className="w-4 h-4 text-[#8B1515]" />
                <div>
                  <h3 className="font-semibold text-sm text-slate-950">
                    Weekly Service Days &amp; Hours
                  </h3>
                  <p className="text-xs text-slate-500">
                    Set which days the library desk is open and each day&apos;s service hours.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {weeklySchedule.map((day) => (
                  <div
                    key={day.day}
                    className="py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-[140px]">
                      <button
                        type="button"
                        onClick={() => handleToggleDayOpen(day.day)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                          day.isOpen
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        {day.isOpen ? 'Open' : 'Closed'}
                      </button>
                      <span className="font-medium text-slate-900">{day.label}</span>
                    </div>

                    {day.isOpen ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          aria-label={`${day.label} opening time`}
                          value={day.openTime}
                          onChange={(e) =>
                            handleUpdateDayTime(day.day, 'openTime', e.target.value)
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                        />
                        <span className="text-slate-400">to</span>
                        <input
                          type="time"
                          aria-label={`${day.label} closing time`}
                          value={day.closeTime}
                          onChange={(e) =>
                            handleUpdateDayTime(day.day, 'closeTime', e.target.value)
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                        />
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        No desk bookings or check-ins
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Special Dates & Holidays */}
            <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <Calendar className="w-4 h-4 text-amber-600" />
                <div>
                  <h3 className="font-semibold text-sm text-slate-950">
                    Special Dates &amp; Holidays
                  </h3>
                  <p className="text-xs text-slate-500">
                    Override hours or mark specific dates as closed.
                  </p>
                </div>
              </div>

              <div className="space-y-3 bg-slate-50/80 border border-slate-200/80 rounded-lg p-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={newSpecialDate}
                      onChange={(e) => setNewSpecialDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Label / Reason
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Holiday or Half Day"
                      value={newSpecialLabel}
                      onChange={(e) => setNewSpecialLabel(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewSpecialClosed(true)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        newSpecialClosed
                          ? 'bg-[#8B1515] text-white'
                          : 'bg-white border border-slate-300 text-slate-600'
                      }`}
                    >
                      Closed All Day
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewSpecialClosed(false)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        !newSpecialClosed
                          ? 'bg-[#8B1515] text-white'
                          : 'bg-white border border-slate-300 text-slate-600'
                      }`}
                    >
                      Custom Hours
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddSpecialDate}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Date</span>
                  </button>
                </div>

                {!newSpecialClosed && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="time"
                      value={newSpecialOpen}
                      onChange={(e) => setNewSpecialOpen(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-900"
                    />
                    <span className="text-slate-400">to</span>
                    <input
                      type="time"
                      value={newSpecialClose}
                      onChange={(e) => setNewSpecialClose(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-900"
                    />
                  </div>
                )}
              </div>

              {specialDates.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  No special dates or holidays added yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
                  {specialDates.map((sd) => (
                    <div
                      key={sd.date}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-semibold text-slate-900">
                            {sd.date}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                              sd.isClosed
                                ? 'bg-rose-50 text-[#8B1515]'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {sd.isClosed
                              ? 'Closed'
                              : `${formatTime12h(sd.openTime)} – ${formatTime12h(sd.closeTime)}`}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {sd.label}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveSpecialDate(sd.date)}
                        aria-label={`Remove ${sd.date}`}
                        className="p-1.5 text-slate-400 hover:text-[#8B1515] hover:bg-rose-50 rounded-md cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Rules</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: College Departments + Year Levels */}
            <div className="lg:col-span-5 space-y-5">
              {/* College Departments */}
              <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                  <Building2 className="w-4 h-4 text-[#8B1515]" />
                  <div>
                    <h3 className="font-semibold text-sm text-slate-950">
                      College Departments ({departments.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Departments used to group programs and reports.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Code (e.g. CCIS)"
                    value={newDeptCode}
                    onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                    className="sm:col-span-4 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <input
                    type="text"
                    placeholder="Department Name"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    className="sm:col-span-5 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDepartment}
                    className="sm:col-span-3 px-2.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-lg overflow-hidden max-h-60 overflow-y-auto">
                  {departments.map((dept) => (
                    <div
                      key={dept.code}
                      className="px-3 py-2 flex items-center justify-between gap-2.5 bg-white hover:bg-slate-50/70 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-[#8B1515] border border-rose-200/70 shrink-0 text-[11px]">
                          {dept.code}
                        </span>
                        <span className="text-slate-800 font-medium truncate">{dept.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDepartment(dept.code)}
                        aria-label={`Remove ${dept.code}`}
                        className="p-1 text-slate-400 hover:text-[#8B1515] rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Year Levels */}
              <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                  <Layers className="w-4 h-4 text-[#8B1515]" />
                  <div>
                    <h3 className="font-semibold text-sm text-slate-950">
                      Year Levels ({yearLevels.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Standard year options on desk forms.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="e.g. 1st Year, Graduate"
                    value={newYearLevel}
                    onChange={(e) => setNewYearLevel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddYearLevel();
                      }
                    }}
                    className="flex-1 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <button
                    type="button"
                    onClick={handleAddYearLevel}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {yearLevels.map((level) => (
                    <span
                      key={level}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium"
                    >
                      <span>{level}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveYearLevel(level)}
                        aria-label={`Remove ${level}`}
                        className="text-slate-400 hover:text-[#8B1515] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Courses / Programs */}
            <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-[#8B1515]" />
                  <div>
                    <h3 className="font-semibold text-sm text-slate-950">
                      Courses / Programs ({courses.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Linked to departments for unified selection and usage reports.
                    </p>
                  </div>
                </div>

                <select
                  value={courseDeptFilter}
                  onChange={(e) => setCourseDeptFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                <input
                  type="text"
                  placeholder="Code (BSIT)"
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value.toUpperCase())}
                  className="sm:col-span-2 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
                <input
                  type="text"
                  placeholder="Program Name (e.g. BS Information Technology)"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  className="sm:col-span-5 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
                <select
                  value={newCourseDept}
                  onChange={(e) => setNewCourseDept(e.target.value)}
                  className="sm:col-span-3 px-2 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                >
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCourse}
                  className="sm:col-span-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-lg overflow-hidden max-h-[26rem] overflow-y-auto">
                {visibleCourses.map((course) => (
                  <div
                    key={course.code}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/70 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-900 shrink-0">
                        {course.code}
                      </span>
                      <span className="text-slate-800 font-medium truncate">{course.name}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-rose-50 text-[#8B1515] font-medium shrink-0">
                        {course.department}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCourse(course.code)}
                      aria-label={`Remove ${course.code}`}
                      className="p-1 text-slate-400 hover:text-[#8B1515] rounded cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveLabels}
              disabled={savingLabels}
              className="px-5 py-2.5 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingLabels ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Academic Directory</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
