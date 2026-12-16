'use client';

import React, { useState, useEffect } from 'react';
import { DEFAULT_SYSTEM_POLICIES, SystemPolicyData } from '@/lib/policyUtils';
import {
  fetchClientPolicies,
  fetchClientUser,
  getStoredClientPolicies,
  getStoredClientUser,
} from '@/lib/clientDataCache';
import { useToast } from '@/frontend/components/ToastProvider';
import {
  CardGridSkeleton,
  TableSkeleton,
} from '@/frontend/components/Skeletons';
import LaptopLendingFormFields, {
  LaptopLendingFormState,
  createInitialLaptopLendingState,
  formatBorrowerDisplayName,
} from '@/frontend/components/LaptopLendingFormFields';
import {
  Laptop,
  Search,
  CheckCircle2,
  Clock,
  Plus,
  RotateCcw,
  AlertTriangle,
  AlertCircle,
  X,
  Check,
  Trash2,
  Edit2,
  History,
} from 'lucide-react';

interface LaptopItem {
  _id: string;
  assetTag: string;
  barcode?: string;
  serialNumber: string;
  brand: string;
  model: string;
  specs: string;
  status: 'available' | 'borrowed' | 'under_maintenance' | 'decommissioned';
  condition: 'excellent' | 'good' | 'fair' | 'damaged';
  accessoriesIncluded: string[];
  location: string;
  notes?: string;
}

interface LaptopLoan {
  _id: string;
  laptopId: LaptopItem;
  laptopBarcode?: string;
  borrowerName: string;
  borrowerLastName?: string;
  borrowerFirstName?: string;
  borrowerMiddleInitial?: string;
  borrowerId: string;
  borrowerAddress?: string;
  department?: string;
  course?: string;
  yearLevel?: string;
  courseAndYear?: string;
  borrowerEmail?: string;
  borrowerContact?: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt?: string;
  status: 'active' | 'returned' | 'overdue' | 'lost';
  isOverdue?: boolean;
  staffIssuerId?: { name: string; employeeId: string };
  staffReceiverId?: { name: string; employeeId: string };
  checkoutAccessories: string[];
  checkoutNotes?: string;
  returnCondition?: string;
  returnNotes?: string;
}

export default function LaptopsView() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(() => getStoredClientUser());
  const [activeTab, setActiveTab] = useState<'desk' | 'overdue' | 'archive' | 'inventory'>('desk');
  const [laptops, setLaptops] = useState<LaptopItem[]>([]);
  const [loans, setLoans] = useState<LaptopLoan[]>([]);
  const [policies, setPolicies] = useState<SystemPolicyData>(
    () => getStoredClientPolicies() || DEFAULT_SYSTEM_POLICIES
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ticker = setInterval(() => setNowMs(Date.now()), 20_000);
    return () => clearInterval(ticker);
  }, []);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [archiveSearch, setArchiveSearch] = useState('');
  const [inventoryStatusFilter, setInventoryStatusFilter] = useState('all');

  // Lend Laptop Modal State
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutData, setCheckoutData] = useState<LaptopLendingFormState>(() =>
    createInitialLaptopLendingState()
  );
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  // Return Modal State
  const [returningLoan, setReturningLoan] = useState<LaptopLoan | null>(null);
  const [returnCondition, setReturnCondition] = useState<
    'excellent' | 'good' | 'fair' | 'damaged'
  >('excellent');
  const [returnNotes, setReturnNotes] = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnError, setReturnError] = useState('');

  // Add / Edit Laptop Modal State
  const [showAddLaptopModal, setShowAddLaptopModal] = useState(false);
  const [editingLaptopId, setEditingLaptopId] = useState<string | null>(null);
  const [newLaptopData, setNewLaptopData] = useState({
    assetTag: '',
    barcode: '',
    serialNumber: '',
    brand: 'Lenovo',
    model: '',
    specs: '',
    condition: 'excellent' as 'excellent' | 'good' | 'fair' | 'damaged',
    status: 'available' as 'available' | 'borrowed' | 'under_maintenance' | 'decommissioned',
    location: 'Library Shelf A',
    accessories: 'Charger, Padded Sleeve',
    notes: '',
  });
  const [addLaptopError, setAddLaptopError] = useState('');
  const [addLaptopSubmitting, setAddLaptopSubmitting] = useState(false);

  const openCheckoutModal = (preselectedLaptop?: LaptopItem | null) => {
    setCheckoutError('');
    setCheckoutData(
      createInitialLaptopLendingState(policies.operatingHoursEnd, preselectedLaptop)
    );
    setShowCheckoutModal(true);
  };

  useEffect(() => {
    fetchClientUser()
      .then((u) => u && setCurrentUser(u))
      .catch(console.error);

    fetchClientPolicies()
      .then((nextPolicies) => {
        setPolicies(nextPolicies);
        setCheckoutData((prev) => ({
          ...prev,
          dueTime: nextPolicies.operatingHoursEnd,
        }));
      })
      .catch(console.error);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const actionParam = params.get('action');

      if (tabParam === 'overdue') {
        setActiveTab('overdue');
      } else if (tabParam === 'archive') {
        setActiveTab('archive');
      } else if (tabParam === 'inventory') {
        setActiveTab('inventory');
      } else if (tabParam === 'desk') {
        setActiveTab('desk');
      }

      if (actionParam === 'checkout') {
        setShowCheckoutModal(true);
      }
    }
  }, []);

  const openAddLaptopModal = () => {
    setEditingLaptopId(null);
    setAddLaptopError('');
    setNewLaptopData({
      assetTag: '',
      barcode: '',
      serialNumber: '',
      brand: 'Lenovo',
      model: '',
      specs: '',
      condition: 'excellent',
      status: 'available',
      location: 'Library Shelf A',
      accessories: 'Charger, Padded Sleeve',
      notes: '',
    });
    setShowAddLaptopModal(true);
  };

  const openEditLaptopModal = (item: LaptopItem) => {
    setEditingLaptopId(item._id);
    setAddLaptopError('');
    setNewLaptopData({
      assetTag: item.assetTag || '',
      barcode: item.barcode || item.assetTag || '',
      serialNumber: item.serialNumber || '',
      brand: item.brand || '',
      model: item.model || '',
      specs: item.specs || '',
      condition: item.condition || 'excellent',
      status: item.status || 'available',
      location: item.location || 'Library Shelf A',
      accessories: Array.isArray(item.accessoriesIncluded) ? item.accessoriesIncluded.join(', ') : '',
      notes: item.notes || '',
    });
    setShowAddLaptopModal(true);
  };

  const fetchLaptops = async () => {
    try {
      const res = await fetch('/api/laptops');
      if (res.ok) {
        const data = await res.json();
        setLaptops(data.laptops || []);
      }
    } catch (err) {
      console.error('Failed to load laptops:', err);
    }
  };

  const fetchLoans = async (includeLaptops = false) => {
    try {
      setLoading(true);
      const url = includeLaptops ? '/api/laptop-loans?includeLaptops=1' : '/api/laptop-loans';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLoans(data.loans || []);
        if (includeLaptops && Array.isArray(data.laptops)) {
          setLaptops(data.laptops);
        }
      }
    } catch (err) {
      console.error('Failed to load loans:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteLaptop = async (id: string, assetTag: string) => {
    if (!confirm(`Remove laptop ${assetTag} permanently?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/laptops/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not remove laptop');
        return;
      }
      toast.success(`Laptop ${assetTag} removed.`, 'Laptop Removed');
      await fetchLaptops();
    } catch (err: any) {
      toast.error(err.message || 'Could not remove laptop');
    }
  };

  useEffect(() => {
    fetchLoans(true);
  }, []);

  const graceMs = (policies.overdueGraceMinutes ?? 0) * 60 * 1000;
  const availableLaptops = laptops.filter((l) => l.status === 'available');
  const activeLoans = loans.filter((l) => l.status === 'active');
  const overdueLoans = loans.filter(
    (l) => l.status === 'active' && new Date(l.dueAt).getTime() + graceMs < nowMs
  );
  const pastLoans = loans.filter((l) => l.status !== 'active');
  const filteredPastLoans = pastLoans.filter((loan) => {
    if (!archiveSearch.trim()) return true;
    const q = archiveSearch.trim().toLowerCase();
    const hay = `${loan.borrowerName} ${loan.borrowerId} ${loan.courseAndYear || ''} ${loan.department || ''} ${loan.laptopId?.assetTag || ''} ${loan.laptopId?.brand || ''} ${loan.laptopId?.model || ''}`.toLowerCase();
    return hay.includes(q);
  });

  const filteredInventory = laptops.filter((item) => {
    const matchesSearch =
      item.assetTag.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.barcode || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.serialNumber.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      inventoryStatusFilter === 'all' || item.status === inventoryStatusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    setCheckoutSubmitting(true);

    try {
      const borrowedDateTime = new Date(
        `${checkoutData.borrowedDate}T${checkoutData.borrowedTime}:00`
      );
      const dueDateTime = new Date(`${checkoutData.dueDate}T${checkoutData.dueTime}:00`);
      const composedName = formatBorrowerDisplayName(
        checkoutData.lastName,
        checkoutData.firstName,
        checkoutData.middleInitial
      );

      const res = await fetch('/api/laptop-loans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          laptopId: checkoutData.laptopId,
          laptopBarcode: checkoutData.laptopBarcode,
          borrowerName: composedName,
          borrowerLastName: checkoutData.lastName,
          borrowerFirstName: checkoutData.firstName,
          borrowerMiddleInitial: checkoutData.middleInitial,
          borrowerId: checkoutData.borrowerId,
          borrowerAddress: checkoutData.borrowerAddress,
          borrowerContact: checkoutData.borrowerContact,
          department: checkoutData.department || undefined,
          course: checkoutData.course || undefined,
          yearLevel: checkoutData.yearLevel || undefined,
          borrowedAt: borrowedDateTime.toISOString(),
          dueAt: dueDateTime.toISOString(),
          checkoutAccessories: checkoutData.checkoutAccessories,
          checkoutNotes: checkoutData.checkoutNotes || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not lend laptop';
        setCheckoutError(msg);
        toast.error(msg, 'Borrowing Failed');
      } else {
        toast.success(`Laptop lent to ${composedName}.`, 'Laptop Lent Out', {
          href: '/laptops',
          details: [
            { label: 'Student', value: composedName },
            ...(checkoutData.borrowerId ? [{ label: 'Student ID', value: checkoutData.borrowerId }] : []),
            ...(checkoutData.laptopBarcode
              ? [{ label: 'Barcode', value: checkoutData.laptopBarcode }]
              : []),
            { label: 'Borrowed', value: `${checkoutData.borrowedDate} at ${checkoutData.borrowedTime}` },
            { label: 'Due Back', value: `${checkoutData.dueDate} at ${checkoutData.dueTime}` },
          ],
        });
        setShowCheckoutModal(false);
        setCheckoutData(createInitialLaptopLendingState(policies.operatingHoursEnd));
        fetchLoans(true);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      const msg = err.message || 'Could not lend laptop';
      setCheckoutError(msg);
      toast.error(msg, 'Borrowing Failed');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningLoan) return;

    setReturnError('');
    setReturnSubmitting(true);

    try {
      const res = await fetch(`/api/laptop-loans/${returningLoan._id}/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          returnCondition,
          returnNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not record return';
        setReturnError(msg);
        toast.error(msg, 'Return Failed');
      } else {
        toast.success(
          `Returned by ${returningLoan.borrowerName} (${returnCondition} condition).`,
          'Laptop Returned',
          {
            href: '/laptops',
            details: [
              {
                label: 'Laptop',
                value: `${returningLoan.laptopId?.assetTag || 'Laptop'}${
                  returningLoan.laptopId?.brand ? ` (${returningLoan.laptopId.brand} ${returningLoan.laptopId.model})` : ''
                }`,
              },
              { label: 'Student', value: returningLoan.borrowerName },
              { label: 'Return Condition', value: returnCondition },
              ...(returnNotes.trim() ? [{ label: 'Notes', value: returnNotes.trim() }] : []),
            ],
          }
        );
        setReturningLoan(null);
        fetchLoans(true);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      const msg = err.message || 'Could not record return';
      setReturnError(msg);
      toast.error(msg, 'Return Failed');
    } finally {
      setReturnSubmitting(false);
    }
  };

  const handleAddLaptopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLaptopError('');
    setAddLaptopSubmitting(true);

    try {
      const accessories = newLaptopData.accessories
        ? newLaptopData.accessories
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const endpoint = editingLaptopId ? `/api/laptops/${editingLaptopId}` : '/api/laptops';
      const method = editingLaptopId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetTag: newLaptopData.assetTag,
          barcode: newLaptopData.barcode || newLaptopData.assetTag,
          serialNumber: newLaptopData.serialNumber,
          brand: newLaptopData.brand,
          model: newLaptopData.model,
          specs: newLaptopData.specs,
          condition: newLaptopData.condition,
          ...(editingLaptopId ? { status: newLaptopData.status } : {}),
          location: newLaptopData.location,
          accessoriesIncluded: accessories,
          notes: newLaptopData.notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || `Could not ${editingLaptopId ? 'update' : 'add'} laptop`;
        setAddLaptopError(msg);
        toast.error(msg, editingLaptopId ? 'Update Failed' : 'Could Not Add Laptop');
      } else {
        toast.success(
          `${newLaptopData.assetTag.toUpperCase()} (${newLaptopData.brand} ${
            newLaptopData.model
          }) ${editingLaptopId ? 'saved' : 'added'}.`,
          editingLaptopId ? 'Laptop Updated' : 'Laptop Added'
        );
        setShowAddLaptopModal(false);
        setEditingLaptopId(null);
        setNewLaptopData({
          assetTag: '',
          barcode: '',
          serialNumber: '',
          brand: 'Lenovo',
          model: '',
          specs: '',
          condition: 'excellent',
          status: 'available',
          location: 'Library Shelf A',
          accessories: 'Charger, Padded Sleeve',
          notes: '',
        });
        fetchLaptops();
      }
    } catch (err: any) {
      const msg =
        err.message || `Error while ${editingLaptopId ? 'updating' : 'adding'} laptop`;
      setAddLaptopError(msg);
      toast.error(msg);
    } finally {
      setAddLaptopSubmitting(false);
    }
  };

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Laptop Borrowing
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Lend laptops to students, track due times, and inspect returned units.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openCheckoutModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Lend Laptop</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={openAddLaptopModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-slate-600" />
                <span>Add Laptop</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('desk')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'desk'
                ? 'border-[#8B1515] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Borrowed Now ({activeLoans.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('overdue')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'overdue'
                ? 'border-[#8B1515] text-[#8B1515]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Overdue ({overdueLoans.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'archive'
                ? 'border-[#8B1515] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Previous Records ({pastLoans.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'inventory'
                ? 'border-[#8B1515] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            <span>All Laptops ({laptops.length})</span>
          </button>
        </div>

        {/* Tab 1: Active Loans */}
        {activeTab === 'desk' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {loading
                  ? 'Loading...'
                  : `${activeLoans.length} ${
                      activeLoans.length === 1 ? 'laptop' : 'laptops'
                    } currently borrowed`}
              </span>
              <button
                type="button"
                onClick={() => openCheckoutModal()}
                className="text-[#8B1515] hover:underline font-medium cursor-pointer"
              >
                + Lend a laptop
              </button>
            </div>

            {loading ? (
              <CardGridSkeleton count={2} columns={2} compact />
            ) : activeLoans.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-xs text-slate-500">
                <Laptop className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p>No laptops are currently borrowed.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeLoans.map((loan) => {
                  const dueTimeMs = new Date(loan.dueAt).getTime();
                  const isOverdue = dueTimeMs + graceMs < nowMs;
                  const isInGraceWindow = !isOverdue && dueTimeMs < nowMs;
                  const borrowedDateStr = new Date(loan.borrowedAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  const borrowedTime = new Date(loan.borrowedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const dueTime = new Date(loan.dueAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const dueDateStr = new Date(loan.dueAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  });
                  const displayBarcode =
                    loan.laptopBarcode || loan.laptopId?.barcode || loan.laptopId?.assetTag;

                  return (
                    <div
                      key={loan._id}
                      className={`bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4 ${
                        isOverdue ? 'border-l-4 border-l-[#8B1515]' : ''
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-sm text-slate-950">
                                {loan.laptopId?.assetTag}
                              </span>
                              {displayBarcode && (
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                  Barcode: {displayBarcode}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {loan.laptopId?.brand} {loan.laptopId?.model}
                            </div>
                          </div>

                          {isOverdue ? (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-rose-50 text-[#8B1515] border border-rose-200">
                              Overdue
                            </span>
                          ) : isInGraceWindow ? (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                              Due Now
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                              Borrowed
                            </span>
                          )}
                        </div>

                        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/70 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Student</span>
                            <span className="font-semibold text-slate-900 text-right">
                              {loan.borrowerName}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Student ID</span>
                            <span className="font-mono text-slate-800">{loan.borrowerId}</span>
                          </div>
                          {(loan.courseAndYear || loan.department) && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500">Course &amp; Dept</span>
                              <span className="text-slate-800 font-medium text-right">
                                {[loan.courseAndYear, loan.department].filter(Boolean).join(' • ')}
                              </span>
                            </div>
                          )}
                          {loan.borrowerContact && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500">Contact No.</span>
                              <span className="text-slate-700">{loan.borrowerContact}</span>
                            </div>
                          )}
                          {loan.borrowerAddress && (
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-slate-500 shrink-0">Address</span>
                              <span className="text-slate-700 text-right">
                                {loan.borrowerAddress}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="text-xs text-slate-600 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Date &amp; Time Borrowed</span>
                            <span className="tabular-nums text-slate-800">
                              {borrowedDateStr} • {borrowedTime}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Due back</span>
                            <span
                              className={`tabular-nums font-medium ${
                                isOverdue ? 'text-[#8B1515]' : 'text-slate-900'
                              }`}
                            >
                              {dueDateStr} at {dueTime}
                            </span>
                          </div>

                          {loan.checkoutAccessories?.length > 0 && (
                            <div className="pt-2 flex flex-wrap gap-1.5">
                              {loan.checkoutAccessories.map((acc, i) => (
                                <span
                                  key={i}
                                  className="text-[11px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded inline-flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                  <span>{acc}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          Lent by {loan.staffIssuerId?.name || 'Staff'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReturningLoan(loan);
                            setReturnCondition('excellent');
                            setReturnNotes('');
                            setReturnError('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Return Laptop</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Overdue */}
        {activeTab === 'overdue' && (
          <div className="space-y-4">
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-[#8B1515] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-semibold text-slate-950">Overdue Laptops</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  These laptops have passed their return time. Contact the student so the unit can be returned.
                </p>
              </div>
            </div>

            {loading ? (
              <TableSkeleton rows={4} columns={5} />
            ) : overdueLoans.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                <span>No overdue laptops right now.</span>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Laptop</th>
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Due Time</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {overdueLoans.map((loan) => (
                        <tr key={loan._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-950 font-mono">
                              {loan.laptopId?.assetTag}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {loan.laptopId?.brand} {loan.laptopId?.model}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{loan.borrowerName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {loan.borrowerId}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div>{loan.borrowerContact || 'No phone'}</div>
                            <div className="text-[11px] text-slate-500">{loan.borrowerEmail}</div>
                          </td>
                          <td className="py-3 px-4 font-medium text-[#8B1515] tabular-nums">
                            {new Date(loan.dueAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setReturningLoan(loan);
                                setReturnCondition('excellent');
                                setReturnNotes('');
                                setReturnError('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              Return
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Previous Records */}
        {activeTab === 'archive' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px] relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search returned loans by student, ID, course, or laptop..."
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <div className="text-xs text-slate-500 ml-auto tabular-nums">
                {filteredPastLoans.length} {filteredPastLoans.length === 1 ? 'record' : 'records'}
              </div>
            </div>

            {loading ? (
              <TableSkeleton rows={5} columns={6} />
            ) : filteredPastLoans.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-xs text-slate-500">
                <History className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p>No returned or previous laptop loans found.</p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Laptop &amp; Barcode</th>
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Course &amp; Dept</th>
                        <th className="py-3 px-4">Date &amp; Time Borrowed</th>
                        <th className="py-3 px-4">Date &amp; Time Returned</th>
                        <th className="py-3 px-4">Condition</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPastLoans.map((loan) => {
                        const barcodeLabel =
                          loan.laptopBarcode || loan.laptopId?.barcode || loan.laptopId?.assetTag;
                        const borrowedObj = new Date(loan.borrowedAt);
                        const returnedObj = loan.returnedAt ? new Date(loan.returnedAt) : null;

                        return (
                          <tr key={loan._id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-950 font-mono">
                                {loan.laptopId?.assetTag || 'Laptop'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {loan.laptopId?.brand} {loan.laptopId?.model}
                              </div>
                              {barcodeLabel && (
                                <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                                  Barcode: {barcodeLabel}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900">{loan.borrowerName}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {loan.borrowerId}
                              </div>
                              {loan.borrowerContact && (
                                <div className="text-[11px] text-slate-500">
                                  {loan.borrowerContact}
                                </div>
                              )}
                              {loan.borrowerAddress && (
                                <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                  {loan.borrowerAddress}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {[loan.courseAndYear, loan.department].filter(Boolean).join(' • ') ||
                                '—'}
                            </td>
                            <td className="py-3 px-4 tabular-nums">
                              <div className="text-slate-900 font-medium">
                                {borrowedObj.toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {borrowedObj.toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>
                            <td className="py-3 px-4 tabular-nums">
                              {returnedObj ? (
                                <>
                                  <div className="text-emerald-800 font-medium">
                                    {returnedObj.toLocaleDateString([], {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {returnedObj.toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </div>
                                </>
                              ) : (
                                <span className="text-slate-400 capitalize">{loan.status}</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`text-[11px] font-medium px-2 py-0.5 rounded-md capitalize ${
                                  loan.returnCondition === 'damaged'
                                    ? 'bg-rose-50 text-[#8B1515]'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {loan.returnCondition || loan.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: All Laptops */}
        {activeTab === 'inventory' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px] relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by tag, brand, model, or serial number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <select
                value={inventoryStatusFilter}
                onChange={(e) => setInventoryStatusFilter(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
              >
                <option value="all">All Statuses</option>
                <option value="available">Available</option>
                <option value="borrowed">Borrowed</option>
                <option value="under_maintenance">In Repair</option>
                <option value="decommissioned">Retired</option>
              </select>

              <div className="text-xs text-slate-500 ml-auto tabular-nums">
                {filteredInventory.length} {filteredInventory.length === 1 ? 'laptop' : 'laptops'}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {loading && filteredInventory.length === 0 ? (
                <div className="col-span-full">
                  <CardGridSkeleton count={3} columns={3} />
                </div>
              ) : filteredInventory.length === 0 ? (
                <div className="col-span-full bg-white border border-slate-200 rounded-xl py-12 px-4 text-center text-xs text-slate-500">
                  <Laptop className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-medium text-slate-800 text-sm">No laptops added yet</p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openAddLaptopModal}
                      className="mt-3 px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white font-semibold rounded-lg text-xs cursor-pointer"
                    >
                      + Add Laptop
                    </button>
                  )}
                </div>
              ) : (
                filteredInventory.map((item) => {
                  const isAvailable = item.status === 'available';
                  return (
                    <div
                      key={item._id}
                      className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {item.assetTag}
                            </div>
                            <h3 className="text-base font-semibold text-slate-950">
                              {item.brand} {item.model}
                            </h3>
                          </div>

                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              isAvailable
                                ? 'bg-emerald-50 text-emerald-700'
                                : item.status === 'borrowed'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isAvailable
                              ? 'Available'
                              : item.status === 'borrowed'
                              ? 'Borrowed'
                              : item.status === 'decommissioned'
                              ? 'Retired'
                              : 'In Repair'}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 space-y-1">
                          <div>{item.specs}</div>
                          <div className="text-slate-500">
                            Barcode: <span className="font-mono">{item.barcode || item.assetTag}</span>
                          </div>
                          <div className="text-slate-500">
                            Serial: <span className="font-mono">{item.serialNumber}</span>
                          </div>
                          <div className="text-slate-500">Location: {item.location}</div>
                          <div className="capitalize text-slate-600">
                            Condition: <strong className="font-medium text-slate-900">{item.condition}</strong>
                          </div>
                          {item.accessoriesIncluded && item.accessoriesIncluded.length > 0 && (
                            <div className="text-slate-500">
                              Includes: {item.accessoriesIncluded.join(', ')}
                            </div>
                          )}
                          {item.notes && (
                            <div className="text-[11px] text-slate-500">{item.notes}</div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                        {isAvailable ? (
                          <button
                            type="button"
                            onClick={() => openCheckoutModal(item)}
                            className="px-3 py-1.5 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Lend Laptop
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {item.status === 'borrowed'
                              ? 'Out with student'
                              : item.status === 'decommissioned'
                              ? 'Retired'
                              : 'Under repair'}
                          </span>
                        )}

                        <div className="flex items-center gap-1.5">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openEditLaptopModal(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                              <span>Edit</span>
                            </button>
                          )}

                          {currentUser?.role === 'super_admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLaptop(item._id, item.assetTag)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                              title="Remove Laptop"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal: Lend Laptop */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-xl border border-slate-200 space-y-3.5 max-h-[95vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-semibold text-base text-slate-950">Lend a Laptop</h3>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {checkoutError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            <form onSubmit={handleCheckoutSubmit} className="space-y-3 text-xs">
              <LaptopLendingFormFields
                formData={checkoutData}
                setFormData={setCheckoutData}
                availableLaptops={availableLaptops}
                policies={policies}
              />

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={checkoutSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#8B1515] hover:bg-[#721111] text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {checkoutSubmitting ? 'Saving...' : 'Confirm Lending'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Return Check */}
      {returningLoan && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-semibold text-base text-slate-950">Return Laptop</h3>
              <button
                type="button"
                onClick={() => setReturningLoan(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {returnError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {returnError}
              </div>
            )}

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Laptop</span>
                <strong className="text-slate-900">
                  {returningLoan.laptopId?.assetTag} ({returningLoan.laptopId?.brand}{' '}
                  {returningLoan.laptopId?.model})
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Laptop Barcode</span>
                <strong className="font-mono text-slate-900">
                  {returningLoan.laptopBarcode ||
                    returningLoan.laptopId?.barcode ||
                    returningLoan.laptopId?.assetTag}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Student</span>
                <strong className="text-slate-900">
                  {returningLoan.borrowerName} ({returningLoan.borrowerId})
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Borrowed</span>
                <span className="text-slate-800 tabular-nums">
                  {new Date(returningLoan.borrowedAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}{' '}
                  •{' '}
                  {new Date(returningLoan.borrowedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                <span className="text-emerald-700 font-medium">Date &amp; Time Returned</span>
                <span className="text-emerald-800 font-semibold tabular-nums">
                  {new Date().toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}{' '}
                  •{' '}
                  {new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>

            <form onSubmit={handleReturnSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Laptop Condition *
                </label>
                <select
                  value={returnCondition}
                  onChange={(e: any) => setReturnCondition(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                >
                  <option value="excellent">Excellent — Clean, no marks, works great</option>
                  <option value="good">Good — Light normal wear</option>
                  <option value="fair">Fair — Noticeable scratches or smudges</option>
                  <option value="damaged">Damaged — Needs repair</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes (optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Charger returned in sleeve, no issues."
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturningLoan(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={returnSubmitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {returnSubmitting ? 'Saving...' : 'Confirm Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Laptop */}
      {showAddLaptopModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 shadow-xl border border-slate-200 space-y-3.5 max-h-[95vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-semibold text-base text-slate-950">
                {editingLaptopId ? 'Edit Laptop Details' : 'Add Laptop'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddLaptopModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addLaptopError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {addLaptopError}
              </div>
            )}

            <form onSubmit={handleAddLaptopSubmit} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Laptop Tag *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LAP-001"
                    value={newLaptopData.assetTag}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, assetTag: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Laptop Barcode</label>
                  <input
                    type="text"
                    placeholder="Auto or scan"
                    value={newLaptopData.barcode}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, barcode: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 font-mono text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Serial Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SN-992140"
                    value={newLaptopData.serialNumber}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, serialNumber: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Brand *</label>
                  <input
                    type="text"
                    required
                    placeholder="Lenovo, Dell, HP, Apple"
                    value={newLaptopData.brand}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, brand: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Model *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ThinkPad E14"
                    value={newLaptopData.model}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, model: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Laptop Specs *</label>
                <input
                  type="text"
                  required
                  placeholder='i5 12th Gen, 16GB RAM, 512GB SSD, 14" FHD'
                  value={newLaptopData.specs}
                  onChange={(e) =>
                    setNewLaptopData({ ...newLaptopData, specs: e.target.value })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Condition</label>
                  <select
                    value={newLaptopData.condition}
                    onChange={(e) =>
                      setNewLaptopData({
                        ...newLaptopData,
                        condition: e.target.value as 'excellent' | 'good' | 'fair' | 'damaged',
                      })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="excellent">Excellent</option>
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                    <option value="damaged">Damaged</option>
                  </select>
                </div>

                {editingLaptopId ? (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Status</label>
                    <select
                      value={newLaptopData.status}
                      disabled={newLaptopData.status === 'borrowed'}
                      onChange={(e) =>
                        setNewLaptopData({
                          ...newLaptopData,
                          status: e.target.value as
                            | 'available'
                            | 'borrowed'
                            | 'under_maintenance'
                            | 'decommissioned',
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none disabled:opacity-60"
                    >
                      <option value="available">Available</option>
                      {newLaptopData.status === 'borrowed' && (
                        <option value="borrowed">Borrowed</option>
                      )}
                      <option value="under_maintenance">In Repair</option>
                      <option value="decommissioned">Retired</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Shelf Location
                    </label>
                    <input
                      type="text"
                      placeholder="Library Shelf A"
                      value={newLaptopData.location}
                      onChange={(e) =>
                        setNewLaptopData({ ...newLaptopData, location: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                    />
                  </div>
                )}
              </div>

              {editingLaptopId && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Shelf Location</label>
                  <input
                    type="text"
                    placeholder="Library Shelf A"
                    value={newLaptopData.location}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, location: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Included Items (comma separated)
                  </label>
                  <input
                    type="text"
                    placeholder="Charger, Padded Sleeve"
                    value={newLaptopData.accessories}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, accessories: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Any remarks about this laptop"
                    value={newLaptopData.notes}
                    onChange={(e) =>
                      setNewLaptopData({ ...newLaptopData, notes: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddLaptopModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addLaptopSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#8B1515] hover:bg-[#721111] text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {addLaptopSubmitting
                    ? 'Saving...'
                    : editingLaptopId
                    ? 'Save Changes'
                    : 'Add Laptop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
