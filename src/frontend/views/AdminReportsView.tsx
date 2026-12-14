'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Users,
  Laptop,
  DoorOpen,
  Building2,
  GraduationCap,
  Search,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface ReportCourseRow {
  course: string;
  courseName: string;
  department: string;
  roomBookings: number;
  roomUsers: number;
  laptopLoans: number;
  laptopUniqueBorrowers: number;
  totalUsers: number;
}

interface ReportDeptRow {
  department: string;
  departmentName: string;
  roomBookings: number;
  roomUsers: number;
  laptopLoans: number;
  laptopUniqueBorrowers: number;
  totalUsers: number;
}

interface ReportYearRow {
  yearLevel: string;
  roomBookings: number;
  roomUsers: number;
  laptopLoans: number;
  totalUsers: number;
}

interface ReportBorrowerRow {
  borrowerId: string;
  borrowerName: string;
  department: string;
  course: string;
  yearLevel: string;
  loansCount: number;
  activeCount: number;
  returnedCount: number;
  lastBorrowedAt: string;
  laptopsUsed: string[];
}

interface ReportResponse {
  labels: {
    departments: { code: string; name: string }[];
    courses: { code: string; name: string; department: string }[];
    yearLevels: string[];
  };
  summary: {
    roomTotalBookings: number;
    roomTotalUsers: number;
    roomCompletedCount: number;
    roomActiveCount: number;
    laptopTotalLoans: number;
    laptopUniqueBorrowers: number;
    laptopActiveCount: number;
    laptopReturnedCount: number;
  };
  byCourse: ReportCourseRow[];
  byDepartment: ReportDeptRow[];
  byYearLevel: ReportYearRow[];
  laptopBorrowers: ReportBorrowerRow[];
}

function getLocalYYYYMMDD(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function AdminReportsView() {
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [borrowerSearch, setBorrowerSearch] = useState('');

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (departmentFilter !== 'ALL') params.set('department', departmentFilter);
      if (courseFilter !== 'ALL') params.set('course', courseFilter);

      const res = await fetch(`/api/admin/reports?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load usage report');
      setReport(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, departmentFilter, courseFilter]);

  const applyPreset = (preset: 'week' | 'month' | 'all') => {
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const now = new Date();
    const end = getLocalYYYYMMDD(now);
    const start = new Date(now);
    if (preset === 'week') {
      start.setDate(now.getDate() - 6);
    } else {
      start.setDate(1);
    }
    setStartDate(getLocalYYYYMMDD(start));
    setEndDate(end);
  };

  const filteredBorrowers = useMemo(() => {
    const list = report?.laptopBorrowers || [];
    if (!borrowerSearch.trim()) return list;
    const q = borrowerSearch.trim().toLowerCase();
    return list.filter((b) =>
      `${b.borrowerName} ${b.borrowerId} ${b.course} ${b.department} ${b.yearLevel} ${b.laptopsUsed.join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [report?.laptopBorrowers, borrowerSearch]);

  const handleExportCSV = () => {
    if (!report) return;

    const lines: string[] = [];
    lines.push('COR JESU COLLEGE LIRC USAGE REPORT');
    lines.push(
      `Date Range,${startDate || 'All Dates'} to ${endDate || 'All Dates'},Department,${departmentFilter},Course,${courseFilter}`
    );
    lines.push('');
    lines.push('USAGE SUMMARY');
    lines.push(`Discussion Room Bookings,${report.summary.roomTotalBookings}`);
    lines.push(`Discussion Room Users (Students),${report.summary.roomTotalUsers}`);
    lines.push(`Laptop Borrowing Loans,${report.summary.laptopTotalLoans}`);
    lines.push(`Laptop Borrowing Unique Users,${report.summary.laptopUniqueBorrowers}`);
    lines.push('');
    lines.push('USAGE BY COURSE / PROGRAM');
    lines.push(
      'Course,Course Name,Department,Room Bookings,Room Users,Laptop Loans,Unique Laptop Borrowers,Total Users'
    );
    report.byCourse.forEach((c) => {
      lines.push(
        `"${c.course}","${c.courseName.replace(/"/g, '""')}","${c.department}",${c.roomBookings},${c.roomUsers},${c.laptopLoans},${c.laptopUniqueBorrowers},${c.totalUsers}`
      );
    });
    lines.push('');
    lines.push('LAPTOP BORROWERS DIRECTORY');
    lines.push('Student Name,Student ID,Course,Department,Year Level,Loans Count,Laptops Used,Last Borrowed');
    filteredBorrowers.forEach((b) => {
      lines.push(
        `"${b.borrowerName.replace(/"/g, '""')}","${b.borrowerId}","${b.course}","${b.department}","${b.yearLevel}",${b.loansCount},"${b.laptopsUsed.join('; ')}","${new Date(b.lastBorrowedAt).toLocaleString()}"`
      );
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cjc_library_usage_report_${getLocalYYYYMMDD()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const maxCourseUsers = useMemo(
    () => Math.max(1, ...(report?.byCourse || []).map((c) => c.totalUsers)),
    [report?.byCourse]
  );

  const maxDeptUsers = useMemo(
    () => Math.max(1, ...(report?.byDepartment || []).map((d) => d.totalUsers)),
    [report?.byDepartment]
  );

  const topCourse = report?.byCourse.find((c) => c.totalUsers > 0);
  const topDept = report?.byDepartment.find((d) => d.totalUsers > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Usage Reports</h1>
          <p className="text-xs text-slate-500 mt-1">
            Count of users and borrowers across Discussion Rooms and Laptop Borrowing grouped by course, department, and year level.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600" />
            <span>Print Report</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-wrap items-end gap-3 print:hidden">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          />
        </div>

        <div className="flex items-center gap-1.5 pb-0.5">
          <button
            type="button"
            onClick={() => applyPreset('week')}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
          >
            Last 7 days
          </button>
          <button
            type="button"
            onClick={() => applyPreset('month')}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
          >
            This month
          </button>
          <button
            type="button"
            onClick={() => applyPreset('all')}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
          >
            All time
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Department</label>
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setCourseFilter('ALL');
            }}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          >
            <option value="ALL">All Departments</option>
            {(report?.labels.departments || []).map((d) => (
              <option key={d.code} value={d.code}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Course / Program
          </label>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          >
            <option value="ALL">All Courses</option>
            {(report?.labels.courses || [])
              .filter(
                (c) => departmentFilter === 'ALL' || c.department === departmentFilter
              )
              .map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.department})
                </option>
              ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !report ? (
        <div className="py-16 flex flex-col items-center justify-center text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#8B1515] mb-2" />
          <span>Generating usage report...</span>
        </div>
      ) : report ? (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Discussion Room Users</span>
                <DoorOpen className="w-4 h-4 text-[#8B1515]" />
              </div>
              <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                {report.summary.roomTotalUsers}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Across {report.summary.roomTotalBookings}{' '}
                {report.summary.roomTotalBookings === 1 ? 'booking' : 'bookings'}
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Laptop Borrowing Users</span>
                <Laptop className="w-4 h-4 text-[#8B1515]" />
              </div>
              <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
                {report.summary.laptopUniqueBorrowers}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {report.summary.laptopTotalLoans}{' '}
                {report.summary.laptopTotalLoans === 1 ? 'total loan' : 'total loans'} (
                {report.summary.laptopReturnedCount} returned)
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Top Course</span>
                <GraduationCap className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-2xl font-bold text-slate-950 mt-1 truncate">
                {topCourse ? topCourse.course : '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate">
                {topCourse
                  ? `${topCourse.totalUsers} users (${topCourse.roomUsers} room, ${topCourse.laptopLoans} laptop)`
                  : 'No recorded sessions yet'}
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Top Department</span>
                <Building2 className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-2xl font-bold text-slate-950 mt-1 truncate">
                {topDept ? topDept.department : '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate">
                {topDept
                  ? `${topDept.totalUsers} combined users`
                  : 'No recorded sessions yet'}
              </div>
            </div>
          </div>

          {/* Usage by Course Table */}
          <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#8B1515]" />
                <h2 className="text-sm font-semibold text-slate-950">
                  Usage by Course / Program
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                Student count for discussion rooms &amp; laptop loans
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Course / Program</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 text-right">Room Bookings</th>
                    <th className="py-3 px-4 text-right">Room Users</th>
                    <th className="py-3 px-4 text-right">Laptop Loans</th>
                    <th className="py-3 px-4 text-right">Laptop Borrowers</th>
                    <th className="py-3 px-4 w-44">Total Users</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.byCourse.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No course usage records match these filters.
                      </td>
                    </tr>
                  ) : (
                    report.byCourse.map((row) => (
                      <tr key={row.course} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-950">{row.course}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">
                            {row.courseName}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {row.department}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">{row.roomBookings}</td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          {row.roomUsers}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">{row.laptopLoans}</td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {row.laptopUniqueBorrowers}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#8B1515] rounded-full"
                                style={{
                                  width: `${Math.round((row.totalUsers / maxCourseUsers) * 100)}%`,
                                }}
                              />
                            </div>
                            <span className="font-bold text-slate-950 tabular-nums w-8 text-right">
                              {row.totalUsers}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Department & Year Level Breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#8B1515]" />
                <h2 className="text-sm font-semibold text-slate-950">
                  Usage by College Department
                </h2>
              </div>
              <div className="p-4 space-y-3">
                {report.byDepartment.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">No department records.</p>
                ) : (
                  report.byDepartment.map((dept) => (
                    <div key={dept.department} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-medium text-slate-900 truncate">
                          <span className="font-mono font-semibold text-[#8B1515] mr-1.5">
                            {dept.department}
                          </span>
                          <span className="text-slate-600">{dept.departmentName}</span>
                        </div>
                        <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                          {dept.totalUsers} users
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#8B1515]/85 rounded-full"
                          style={{
                            width: `${Math.round((dept.totalUsers / maxDeptUsers) * 100)}%`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center justify-between">
                        <span>
                          Rooms: {dept.roomUsers} users ({dept.roomBookings} bookings)
                        </span>
                        <span>
                          Laptops: {dept.laptopLoans} loans ({dept.laptopUniqueBorrowers} borrowers)
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#8B1515]" />
                <h2 className="text-sm font-semibold text-slate-950">Usage by Year Level</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Year Level</th>
                      <th className="py-2.5 px-4 text-right">Room Users</th>
                      <th className="py-2.5 px-4 text-right">Laptop Loans</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.byYearLevel.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          No year-level records yet.
                        </td>
                      </tr>
                    ) : (
                      report.byYearLevel.map((y) => (
                        <tr key={y.yearLevel} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-medium text-slate-900">{y.yearLevel}</td>
                          <td className="py-2.5 px-4 text-right tabular-nums">{y.roomUsers}</td>
                          <td className="py-2.5 px-4 text-right tabular-nums">{y.laptopLoans}</td>
                          <td className="py-2.5 px-4 text-right font-semibold text-slate-950 tabular-nums">
                            {y.totalUsers}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Laptop Borrowers Directory */}
          <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="px-4 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-[#8B1515]" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-950">
                    Laptop Borrowers ({filteredBorrowers.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Students who borrowed laptops in this period.
                  </p>
                </div>
              </div>

              <div className="relative w-full sm:w-72 print:hidden">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search student, ID, course, or laptop..."
                  value={borrowerSearch}
                  onChange={(e) => setBorrowerSearch(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Course &amp; Department</th>
                    <th className="py-3 px-4">Year Level</th>
                    <th className="py-3 px-4 text-right">Times Borrowed</th>
                    <th className="py-3 px-4">Laptops Used</th>
                    <th className="py-3 px-4">Last Borrowed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBorrowers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No laptop borrowing records match these filters.
                      </td>
                    </tr>
                  ) : (
                    filteredBorrowers.map((b) => (
                      <tr key={`${b.borrowerId}-${b.borrowerName}`} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-950">{b.borrowerName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {b.borrowerId}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-900">{b.course}</span>
                          {b.department && b.department !== 'UNASSIGNED' && (
                            <span className="ml-1.5 text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {b.department}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{b.yearLevel}</td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-950 tabular-nums">
                          {b.loansCount}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                          {b.laptopsUsed.join(', ')}
                        </td>
                        <td className="py-3 px-4 text-slate-500 tabular-nums">
                          {new Date(b.lastBorrowedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
