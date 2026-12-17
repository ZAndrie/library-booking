'use client';

import React from 'react';
import { Barcode } from 'lucide-react';
import { DEFAULT_SYSTEM_POLICIES, SystemPolicyData } from '@/lib/policyUtils';

export interface LaptopSelectOption {
  _id: string;
  assetTag: string;
  barcode?: string;
  brand: string;
  model: string;
  condition: string;
}

export interface LaptopLendingFormState {
  laptopId: string;
  laptopBarcode: string;
  lastName: string;
  firstName: string;
  middleInitial: string;
  borrowerId: string;
  borrowerAddress: string;
  borrowerContact: string;
  borrowerEmail: string;
  department: string;
  course: string;
  yearLevel: string;
  borrowedDate: string;
  borrowedTime: string;
  dueDate: string;
  dueTime: string;
  checkoutAccessories: string[];
  checkoutNotes: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function createInitialLaptopLendingState(
  dueTime = DEFAULT_SYSTEM_POLICIES.operatingHoursEnd,
  laptop?: LaptopSelectOption | null
): LaptopLendingFormState {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const nowHHMM = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

  return {
    laptopId: laptop?._id || '',
    laptopBarcode: laptop ? (laptop.barcode || laptop.assetTag || '').toUpperCase() : '',
    lastName: '',
    firstName: '',
    middleInitial: '',
    borrowerId: '',
    borrowerAddress: '',
    borrowerContact: '',
    borrowerEmail: '',
    department: '',
    course: '',
    yearLevel: '',
    borrowedDate: todayStr,
    borrowedTime: nowHHMM,
    dueDate: todayStr,
    dueTime,
    checkoutAccessories: ['Charger', 'Sleeve'],
    checkoutNotes: '',
  };
}

export function formatBorrowerDisplayName(
  lastName: string,
  firstName: string,
  middleInitial?: string
): string {
  const cleanLast = lastName.trim();
  const cleanFirst = firstName.trim();
  const cleanMiddle = (middleInitial || '').trim().replace(/\.+$/, '');
  if (!cleanLast || !cleanFirst) return `${cleanFirst} ${cleanLast}`.trim();
  return `${cleanLast}, ${cleanFirst}${cleanMiddle ? ` ${cleanMiddle}.` : ''}`;
}

interface LaptopLendingFormFieldsProps {
  formData: LaptopLendingFormState;
  setFormData: React.Dispatch<React.SetStateAction<LaptopLendingFormState>>;
  availableLaptops?: LaptopSelectOption[];
  policies?: SystemPolicyData;
}

export default function LaptopLendingFormFields({
  formData,
  setFormData,
  availableLaptops,
  policies,
}: LaptopLendingFormFieldsProps) {
  const activePolicies = policies || DEFAULT_SYSTEM_POLICIES;

  const handleSelectLaptop = (laptopId: string) => {
    const chosen = availableLaptops?.find((l) => l._id === laptopId);
    const barcode = chosen ? (chosen.barcode || chosen.assetTag || '').toUpperCase() : '';
    setFormData((prev) => ({
      ...prev,
      laptopId,
      laptopBarcode: barcode,
    }));
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* Row 1: Laptop Selector (optional) + Laptop Barcode */}
      {availableLaptops ? (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-7">
            <label className="block font-medium text-slate-700 mb-1">Laptop *</label>
            <select
              required
              value={formData.laptopId}
              onChange={(e) => handleSelectLaptop(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
            >
              <option value="">Choose an available laptop...</option>
              {availableLaptops.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.assetTag} — {l.brand} {l.model} ({l.condition})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label className="block font-medium text-slate-700 mb-1">Laptop Barcode</label>
            <div className="relative">
              <Barcode className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                readOnly
                value={formData.laptopBarcode}
                placeholder="Auto-filled on selection"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-2.5 py-2 font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      ) : (
        <div>
          <label className="block font-medium text-slate-700 mb-1">Laptop Barcode</label>
          <div className="relative">
            <Barcode className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              value={formData.laptopBarcode}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-2.5 py-2 font-mono text-slate-900 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Row 2: Last Name, First Name, Middle Initial (Optional) */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-5">
          <label className="block font-medium text-slate-700 mb-1">Last Name *</label>
          <input
            type="text"
            required
            placeholder="e.g. Dela Cruz"
            value={formData.lastName}
            onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>

        <div className="sm:col-span-5">
          <label className="block font-medium text-slate-700 mb-1">First Name *</label>
          <input
            type="text"
            required
            placeholder="e.g. Juan"
            value={formData.firstName}
            onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block font-medium text-slate-700 mb-1">M.I.</label>
          <input
            type="text"
            maxLength={4}
            placeholder="Opt."
            value={formData.middleInitial}
            onChange={(e) =>
              setFormData({ ...formData, middleInitial: e.target.value.toUpperCase() })
            }
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>
      </div>

      {/* Row 3: Student ID Number & Contact Number */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-medium text-slate-700 mb-1">Student ID Number *</label>
          <input
            type="text"
            required
            placeholder="e.g. 2026-1042"
            value={formData.borrowerId}
            onChange={(e) => setFormData({ ...formData, borrowerId: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>

        <div>
          <label className="block font-medium text-slate-700 mb-1">Contact Number *</label>
          <input
            type="text"
            required
            placeholder="e.g. 0917-000-0000"
            value={formData.borrowerContact}
            onChange={(e) => setFormData({ ...formData, borrowerContact: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>
      </div>

      {/* Row 4: Address */}
      <div>
        <label className="block font-medium text-slate-700 mb-1">Address *</label>
        <input
          type="text"
          required
          placeholder="e.g. Brgy. Zone 3, Digos City, Davao del Sur"
          value={formData.borrowerAddress}
          onChange={(e) => setFormData({ ...formData, borrowerAddress: e.target.value })}
          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
        />
      </div>

      {/* Row 5: Department, Course / Program, Year Level */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block font-medium text-slate-700 mb-1">Department</label>
          <select
            value={formData.department}
            onChange={(e) => {
              const nextDept = e.target.value;
              const currentCourseObj = activePolicies.courses.find(
                (c) => c.code === formData.course
              );
              const keepCourse =
                !nextDept || !currentCourseObj || currentCourseObj.department === nextDept;
              setFormData({
                ...formData,
                department: nextDept,
                course: keepCourse ? formData.course : '',
              });
            }}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          >
            <option value="">All Departments</option>
            {activePolicies.departments.map((d) => (
              <option key={d.code} value={d.code}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-medium text-slate-700 mb-1">Course / Program *</label>
          {activePolicies.courses.length > 0 ? (
            <select
              required
              value={formData.course}
              onChange={(e) => {
                const nextCourse = e.target.value;
                const matched = activePolicies.courses.find((c) => c.code === nextCourse);
                setFormData({
                  ...formData,
                  course: nextCourse,
                  department: matched ? matched.department : formData.department,
                });
              }}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
            >
              <option value="">Select course...</option>
              {activePolicies.courses
                .filter((c) => !formData.department || c.department === formData.department)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}{c.department ? ` (${c.department})` : ''}
                  </option>
                ))}
            </select>
          ) : (
            <input
              type="text"
              required
              placeholder="e.g. BSIT"
              value={formData.course}
              onChange={(e) =>
                setFormData({ ...formData, course: e.target.value.toUpperCase() })
              }
              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
            />
          )}
        </div>

        <div>
          <label className="block font-medium text-slate-700 mb-1">Year Level *</label>
          {activePolicies.yearLevels.length > 0 ? (
            <select
              required
              value={formData.yearLevel}
              onChange={(e) => setFormData({ ...formData, yearLevel: e.target.value })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
            >
              <option value="">Select year...</option>
              {activePolicies.yearLevels.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              required
              placeholder="e.g. 1st Year"
              value={formData.yearLevel}
              onChange={(e) => setFormData({ ...formData, yearLevel: e.target.value })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
            />
          )}
        </div>
      </div>

      {/* Row 6: Date Borrowed, Time Borrowed, Due Date, Due Time */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label className="block font-medium text-slate-700 mb-1">Date Borrowed *</label>
          <input
            type="date"
            required
            value={formData.borrowedDate}
            onChange={(e) => setFormData({ ...formData, borrowedDate: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>

        <div>
          <label className="block font-medium text-slate-700 mb-1">Time Borrowed *</label>
          <input
            type="time"
            required
            value={formData.borrowedTime}
            onChange={(e) => setFormData({ ...formData, borrowedTime: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>

        <div>
          <label className="block font-medium text-slate-700 mb-1">Due Date *</label>
          <input
            type="date"
            required
            value={formData.dueDate}
            onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>

        <div>
          <label className="block font-medium text-slate-700 mb-1">Due Time *</label>
          <input
            type="time"
            required
            value={formData.dueTime}
            onChange={(e) => setFormData({ ...formData, dueTime: e.target.value })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
          />
        </div>
      </div>

      {/* Row 7: Notes (optional) */}
      <div>
        <label className="block font-medium text-slate-700 mb-1">Notes (optional)</label>
        <input
          type="text"
          placeholder="e.g. Includes charger and protective sleeve"
          value={formData.checkoutNotes}
          onChange={(e) => setFormData({ ...formData, checkoutNotes: e.target.value })}
          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
        />
      </div>
    </div>
  );
}
