'use client';

import React, { useState, useEffect } from 'react';
import { invalidateClientPolicies } from '@/lib/clientDataCache';
import { useToast } from '@/frontend/components/ToastProvider';
import { Save, AlertCircle, Loader2, Clock, Users } from 'lucide-react';

export default function AdminSettingsView() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    minRoomCapacity: '3',
    maxRoomCapacity: '15',
    maxSlotDurationHours: '2',
    operatingHoursStart: '08:00',
    operatingHoursEnd: '17:00',
    overdueGraceMinutes: '15',
  });

  useEffect(() => {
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
        setFormData({
          minRoomCapacity: String(data.setting.minRoomCapacity ?? 3),
          maxRoomCapacity: String(data.setting.maxRoomCapacity ?? 15),
          maxSlotDurationHours: String(data.setting.maxSlotDurationHours ?? 2),
          operatingHoursStart: data.setting.operatingHoursStart || '08:00',
          operatingHoursEnd: data.setting.operatingHoursEnd || '17:00',
          overdueGraceMinutes: String(data.setting.overdueGraceMinutes ?? 15),
        });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          minRoomCapacity: minCap,
          maxRoomCapacity: maxCap,
          maxSlotDurationHours: maxHours,
          overdueGraceMinutes: graceMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save rules');
      invalidateClientPolicies();
      toast.success('Library rules saved and updated everywhere.', 'Rules Saved');
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Could not save rules');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Library Rules</h1>
        <p className="text-xs text-slate-500 mt-1">
          Set group size limits, booking lengths, and open hours for the library.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#8B1515] mb-2" />
          <span>Loading library rules...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Discussion Room Group Size */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Users className="w-4 h-4 text-[#8B1515]" />
              <div>
                <h3 className="font-semibold text-sm text-slate-950">
                  Discussion Room Group Size
                </h3>
                <p className="text-xs text-slate-500">
                  Minimum and maximum number of students allowed per room booking.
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

          {/* Hours & Time Limits */}
          <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Clock className="w-4 h-4 text-[#8B1515]" />
              <div>
                <h3 className="font-semibold text-sm text-slate-950">
                  Hours &amp; Time Limits
                </h3>
                <p className="text-xs text-slate-500">
                  Booking length, library open/close times, and late laptop grace period.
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

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Opening Time (Mon–Fri)
                </label>
                <input
                  type="time"
                  required
                  value={formData.operatingHoursStart}
                  onChange={(e) =>
                    setFormData({ ...formData, operatingHoursStart: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default: 8:00 AM</span>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Closing Time (Mon–Fri)
                </label>
                <input
                  type="time"
                  required
                  value={formData.operatingHoursEnd}
                  onChange={(e) =>
                    setFormData({ ...formData, operatingHoursEnd: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default: 5:00 PM</span>
              </div>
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
      )}
    </div>
  );
}
