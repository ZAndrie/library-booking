'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Search,
  DoorOpen,
  Laptop,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface AuditLogItem {
  id: string;
  category: string;
  action: string;
  target: string;
  borrower: string;
  attendees: number;
  purpose: string;
  staff: string;
  timestamp: string;
  conditionGrade?: string;
  notes?: string;
  status: string;
}

export default function AdminAuditView() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/admin/audit?limit=150');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load activity history');
      setLogs(data.logs || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.target.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.borrower.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.staff.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.notes && log.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = categoryFilter === 'all' || log.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const exportToCSV = () => {
    if (filteredLogs.length === 0) return;

    const headers = [
      'Date',
      'Desk',
      'Activity',
      'Room or Laptop',
      'Student',
      'Staff',
      'Status',
      'Condition',
      'Notes',
    ];

    const rows = filteredLogs.map((l) => [
      new Date(l.timestamp).toLocaleString(),
      `"${l.category}"`,
      `"${l.action}"`,
      `"${l.target}"`,
      `"${l.borrower}"`,
      `"${l.staff}"`,
      `"${l.status}"`,
      `"${l.conditionGrade || 'N/A'}"`,
      `"${(l.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `cjc_library_activity_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatActionLabel = (action: string) => {
    if (action === 'Session Concluded') return 'Room Checked Out';
    if (action === 'Device Checked Out') return 'Laptop Lent Out';
    if (action === 'Device Returned & Audited') return 'Laptop Returned';
    return action;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Activity History
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Record of room bookings, laptop loans, and return checks.
          </p>
        </div>

        <button
          type="button"
          onClick={exportToCSV}
          disabled={filteredLogs.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download CSV</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by student, staff, room, or notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-medium text-slate-500">Desk:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
          >
            <option value="all">All Desks</option>
            <option value="Discussion Room">Discussion Rooms</option>
            <option value="Laptop Circulation">Laptop Borrowing</option>
          </select>
        </div>
      </div>

      {/* Activity Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#8B1515] mb-2" />
            <span>Loading activity history...</span>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            <FileText className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <span>No matching records found.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold text-[11px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Desk</th>
                  <th className="py-3 px-4">Activity</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Staff</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                      <div className="font-medium text-slate-800">
                        {new Date(l.timestamp).toLocaleDateString()}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(l.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          l.category === 'Discussion Room'
                            ? 'bg-rose-50 text-[#8B1515]'
                            : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        {l.category === 'Discussion Room' ? (
                          <DoorOpen className="w-3 h-3 shrink-0" />
                        ) : (
                          <Laptop className="w-3 h-3 shrink-0" />
                        )}
                        <span>
                          {l.category === 'Laptop Circulation' ? 'Laptops' : 'Rooms'}
                        </span>
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {formatActionLabel(l.action)}
                      </div>
                      <div className="text-[11px] text-slate-500">{l.target}</div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{l.borrower}</div>
                      {l.category === 'Discussion Room' && (
                        <div className="text-[11px] text-slate-500">{l.attendees} students</div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{l.staff}</td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="capitalize font-medium text-slate-800">{l.status}</div>
                      {l.conditionGrade && (
                        <div className="text-[11px] text-slate-500 capitalize">
                          {l.conditionGrade}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-slate-500 text-[11px] max-w-xs truncate">
                      {l.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
