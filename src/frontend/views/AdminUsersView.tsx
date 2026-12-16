'use client';

import React, { useState, useEffect } from 'react';
import { useToast } from '@/frontend/components/ToastProvider';
import { fetchClientUser, getStoredClientUser } from '@/lib/clientDataCache';
import { KpiRowSkeleton, TableSkeleton } from '@/frontend/components/Skeletons';
import {
  Users,
  Search,
  UserPlus,
  KeyRound,
  Trash2,
  AlertCircle,
  Loader2,
  UserX,
  UserCheck,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';

interface StaffUser {
  _id: string;
  name: string;
  email: string;
  employeeId: string;
  role: 'staff' | 'admin' | 'super_admin';
  isActive: boolean;
  createdAt: string;
}

export default function AdminUsersView() {
  const { toast } = useToast();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(() => getStoredClientUser());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Password reset modal state
  const [resetTargetUser, setResetTargetUser] = useState<StaffUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');

  // Delete modal state
  const [deleteTargetUser, setDeleteTargetUser] = useState<StaffUser | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Create account modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    employeeId: '',
    password: '',
    role: 'staff' as 'staff' | 'admin' | 'super_admin',
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    fetchUsers();
    fetchClientUser()
      .then((u) => u && setCurrentUser(u))
      .catch(console.error);
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/admin/users');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load staff list');
      }
      setUsers(data.users || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreateLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create account');

      setShowCreateModal(false);
      setCreateForm({
        name: '',
        email: '',
        employeeId: '',
        password: '',
        role: 'staff',
      });
      setShowCreatePassword(false);
      toast.success(
        `Account created for ${data.user?.name || 'new staff member'}.`,
        'Account Created'
      );
      fetchUsers();
    } catch (err: any) {
      setCreateError(err.message);
      toast.error(err.message || 'Could not create account');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      setError('');
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update role');
      toast.success('Role updated.', 'Account Updated');
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Could not update role');
    }
  };

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    try {
      setError('');
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status');
      toast.success(
        !currentStatus ? 'Account enabled.' : 'Account disabled.',
        'Account Updated'
      );
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Could not update status');
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetUser) return;
    try {
      setResetLoading(true);
      setResetError('');
      const res = await fetch(`/api/admin/users/${resetTargetUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reset password');

      toast.success(`Password updated for ${resetTargetUser.name}.`, 'Password Reset');
      setResetTargetUser(null);
      setNewPassword('');
    } catch (err: any) {
      setResetError(err.message);
      toast.error(err.message || 'Could not reset password');
    } finally {
      setResetLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTargetUser) return;
    try {
      setDeleteLoading(true);
      setError('');
      const res = await fetch(`/api/admin/users/${deleteTargetUser._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete account');

      toast.success(`Removed account for ${deleteTargetUser.name}.`, 'Account Removed');
      setDeleteTargetUser(null);
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || 'Could not delete account');
    } finally {
      setDeleteLoading(false);
    }
  };

  const isSuperAdmin = currentUser?.role === 'super_admin';

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.employeeId.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const totalSuperAdmins = users.filter((u) => u.role === 'super_admin').length;
  const totalAdmins = users.filter((u) => u.role === 'admin').length;
  const totalStaff = users.filter((u) => u.role === 'staff').length;
  const activeCount = users.filter((u) => u.isActive).length;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Staff &amp; Admins
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage library staff logins, roles, and password resets.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Account</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Summary Metrics */}
        {loading ? (
          <KpiRowSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="text-xs font-medium text-slate-500">Total Accounts</div>
              <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">{users.length}</div>
              <div className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">{activeCount} active</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="text-xs font-medium text-slate-500">Super Admins</div>
              <div className="text-2xl font-bold text-[#8B1515] mt-1 tabular-nums">
                {totalSuperAdmins}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Rules &amp; accounts</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="text-xs font-medium text-slate-500">Admins</div>
              <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">{totalAdmins}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Both desks &amp; reports</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="text-xs font-medium text-slate-500">Staff</div>
              <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">{totalStaff}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Counter shifts</div>
            </div>
          </div>
        )}

        {/* Search & Filter */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, ID, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-medium text-slate-500">Role:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
            >
              <option value="all">All Roles</option>
              <option value="super_admin">Super Admin</option>
              <option value="admin">Admin</option>
              <option value="staff">Staff</option>
            </select>
          </div>
        </div>

        {/* Accounts Table */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          {loading ? (
            <TableSkeleton rows={5} columns={5} embedded />
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Users className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <span>No matching accounts found.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">ID Number</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isSelf = currentUser?.id === u._id;
                    return (
                      <tr key={u._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-semibold text-xs shrink-0">
                              {u.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <span>{u.name}</span>
                                {isSelf && (
                                  <span className="text-[10px] font-medium bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">{u.email}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                          {u.employeeId}
                        </td>

                        <td className="py-3.5 px-4">
                          {isSuperAdmin && !isSelf ? (
                            <select
                              value={u.role}
                              onChange={(e) => handleRoleChange(u._id, e.target.value)}
                              className="px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-slate-300 text-slate-800 cursor-pointer focus:outline-none focus:border-[#8B1515]"
                            >
                              <option value="staff">Staff</option>
                              <option value="admin">Admin</option>
                              <option value="super_admin">Super Admin</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                u.role === 'super_admin'
                                  ? 'bg-rose-50 text-[#8B1515]'
                                  : u.role === 'admin'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {u.role === 'super_admin'
                                ? 'Super Admin'
                                : u.role === 'admin'
                                ? 'Admin'
                                : 'Staff'}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {u.isActive ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium text-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-slate-400 font-medium text-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                              Disabled
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isSuperAdmin && !isSelf && (
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u._id, u.isActive)}
                                title={u.isActive ? 'Disable login' : 'Enable login'}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                              >
                                {u.isActive ? (
                                  <UserX className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setResetTargetUser(u);
                                setNewPassword('');
                                setResetError('');
                              }}
                              title="Change Password"
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>

                            {isSuperAdmin && !isSelf && (
                              <button
                                type="button"
                                onClick={() => setDeleteTargetUser(u)}
                                title="Remove Account"
                                className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal 1: Reset Password */}
      {resetTargetUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-semibold text-base text-slate-950">Reset Password</h3>
                <p className="text-xs text-slate-500">
                  Set a new password for {resetTargetUser.name} ({resetTargetUser.employeeId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTargetUser(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {resetError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {resetError}
              </div>
            )}

            <form onSubmit={handlePasswordResetSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResetTargetUser(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {resetLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Remove Account */}
      {deleteTargetUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div>
              <h3 className="font-semibold text-base text-slate-950">Remove Account?</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                This will permanently remove <strong>{deleteTargetUser.name}</strong> (
                {deleteTargetUser.employeeId}). This cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTargetUser(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                disabled={deleteLoading}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {deleteLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Add Account */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-semibold text-base text-slate-950">Add Staff Account</h3>
                <p className="text-xs text-slate-500">
                  Create a login account for a library staff member.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#8B1515]" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  placeholder="e.g. Maria Santos"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="maria.santos@cjc.edu.ph"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Staff ID *</label>
                  <input
                    type="text"
                    required
                    value={createForm.employeeId}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, employeeId: e.target.value })
                    }
                    placeholder="e.g. LIRC-002"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Role *</label>
                  <select
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        role: e.target.value as 'staff' | 'admin' | 'super_admin',
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  >
                    <option value="staff">Staff</option>
                    {currentUser?.role === 'super_admin' && (
                      <>
                        <option value="admin">Admin</option>
                        <option value="super_admin">Super Admin</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showCreatePassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    placeholder="At least 6 characters"
                    className="w-full px-3 pr-9 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword(!showCreatePassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showCreatePassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {createLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
