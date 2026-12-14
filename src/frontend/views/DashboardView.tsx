'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import RoomBookingFormFields, {
  RoomBookingFormState,
  createDynamicBookingState,
  buildBookingPurpose,
} from '@/frontend/components/RoomBookingFormFields';
import {
  DoorOpen,
  Laptop,
  CalendarPlus,
  Plus,
  ArrowRight,
  Users,
  Edit2,
  X,
  Send,
} from 'lucide-react';
import {
  DEFAULT_SYSTEM_POLICIES,
  SystemPolicyData,
  getRoomBookingDisplayState,
} from '@/lib/policyUtils';
import {
  fetchClientPolicies,
  fetchClientUser,
  getStoredClientUser,
} from '@/lib/clientDataCache';
import { useToast } from '@/frontend/components/ToastProvider';

interface Room {
  _id: string;
  name: string;
  roomNumber: string;
  capacity: number;
  facilities: string[];
  status: 'available' | 'maintenance' | 'closed';
  location: string;
  notes?: string;
  todayBookingsCount?: number;
}

interface LaptopItem {
  _id: string;
  assetTag: string;
  brand: string;
  model: string;
  specs: string;
  status: 'available' | 'borrowed' | 'under_maintenance' | 'decommissioned';
  condition: 'excellent' | 'good' | 'fair' | 'damaged';
  location: string;
  accessoriesIncluded: string[];
}

interface StatsData {
  rooms: {
    total: number;
    available: number;
    maintenance: number;
    currentlyOccupied: number;
    todayTotal: number;
  };
  laptops: {
    total: number;
    available: number;
    borrowed: number;
    maintenance: number;
    overdue: number;
  };
}

export default function DashboardView() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(() => getStoredClientUser());
  const [stats, setStats] = useState<StatsData | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [laptops, setLaptops] = useState<LaptopItem[]>([]);
  const [recentRooms, setRecentRooms] = useState<any[]>([]);
  const [recentLaptops, setRecentLaptops] = useState<any[]>([]);
  const [policies, setPolicies] = useState<SystemPolicyData>(DEFAULT_SYSTEM_POLICIES);
  const [loading, setLoading] = useState(true);

  // Quick Room Booking Modal
  const [showBookModal, setShowBookModal] = useState(false);
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<Room | null>(null);
  const [bookingFormData, setBookingFormData] = useState<RoomBookingFormState>(() =>
    createDynamicBookingState()
  );
  const [bookingError, setBookingError] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Quick Laptop Lending Modal
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [selectedLaptopForCheckout, setSelectedLaptopForCheckout] = useState<LaptopItem | null>(null);
  const [checkoutFormData, setCheckoutFormData] = useState({
    borrowerName: '',
    borrowerId: '',
    department: '',
    course: '',
    yearLevel: '',
    borrowerEmail: '',
    dueTime: '17:00',
    notes: '',
  });
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  const [currentDateFormatted, setCurrentDateFormatted] = useState('');

  useEffect(() => {
    const now = new Date();
    setCurrentDateFormatted(
      now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    );
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, roomsRes, laptopsRes, nextPolicies] = await Promise.all([
        fetch('/api/dashboard/stats'),
        fetch('/api/rooms'),
        fetch('/api/laptops'),
        fetchClientPolicies(),
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.stats);
        setRecentRooms(statsData.recentRoomBookings || []);
        setRecentLaptops(statsData.recentLaptopLoans || []);
      }

      if (roomsRes.ok) {
        const roomsData = await roomsRes.json();
        setRooms(roomsData.rooms || []);
      }

      if (laptopsRes.ok) {
        const laptopsData = await laptopsRes.json();
        setLaptops(laptopsData.laptops || []);
      }

      setPolicies(nextPolicies);
      setCheckoutFormData((prev) => ({
        ...prev,
        dueTime: nextPolicies.operatingHoursEnd,
      }));
    } catch (err) {
      console.error('Failed to load overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const stored = getStoredClientUser();
    if (stored) setCurrentUser(stored);
    fetchClientUser()
      .then((u) => u && setCurrentUser(u))
      .catch(console.error);
    fetchDashboardData();
  }, []);

  const handleOpenBookModal = (room: Room) => {
    setSelectedRoomForBooking(room);
    setBookingError('');
    setBookingFormData(createDynamicBookingState(room._id, policies.maxSlotDurationHours));
    setShowBookModal(true);
  };

  const handleQuickBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomForBooking) return;
    setBookingError('');

    const purposeResult = buildBookingPurpose(
      bookingFormData.selectedPurposes,
      bookingFormData.otherPurpose
    );
    if (purposeResult.error) {
      setBookingError(purposeResult.error);
      return;
    }

    const parsedUsers = Number(bookingFormData.attendeesCount);
    if (!bookingFormData.attendeesCount.trim() || isNaN(parsedUsers) || parsedUsers < 1) {
      setBookingError('Please enter a valid number of students.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const startDateTime = new Date(`${bookingFormData.date}T${bookingFormData.startTime}:00`);
      const endDateTime = new Date(`${bookingFormData.date}T${bookingFormData.endTime}:00`);

      const res = await fetch('/api/room-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: selectedRoomForBooking._id,
          borrowerName: bookingFormData.borrowerName,
          department: bookingFormData.department,
          course: bookingFormData.course,
          yearLevel: bookingFormData.yearLevel,
          courseAndYear: bookingFormData.courseAndYear,
          startTime: startDateTime.toISOString(),
          endTime: endDateTime.toISOString(),
          purpose: purposeResult.purpose,
          purposes: purposeResult.purposes,
          attendeesCount: parsedUsers,
          adminOverride: bookingFormData.adminOverride,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not save booking';
        setBookingError(msg);
        toast.error(msg, 'Booking Failed');
      } else {
        toast.success(
          `Booked ${selectedRoomForBooking.name} for ${bookingFormData.borrowerName}.`,
          'Booking Saved'
        );
        setShowBookModal(false);
        fetchDashboardData();
      }
    } catch (err: any) {
      setBookingError(err.message);
      toast.error(err.message || 'Could not save booking');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleOpenCheckoutModal = (laptop: LaptopItem) => {
    setSelectedLaptopForCheckout(laptop);
    setCheckoutFormData({
      borrowerName: '',
      borrowerId: '',
      department: '',
      course: '',
      yearLevel: '',
      borrowerEmail: '',
      dueTime: policies.operatingHoursEnd,
      notes: '',
    });
    setShowCheckoutModal(true);
  };

  const handleQuickCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLaptopForCheckout) return;
    setCheckoutSubmitting(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const dueDateTime = new Date(`${todayStr}T${checkoutFormData.dueTime}:00`);

      const res = await fetch('/api/laptop-loans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          laptopId: selectedLaptopForCheckout._id,
          borrowerName: checkoutFormData.borrowerName,
          borrowerId: checkoutFormData.borrowerId,
          department: checkoutFormData.department || undefined,
          course: checkoutFormData.course || undefined,
          yearLevel: checkoutFormData.yearLevel || undefined,
          borrowerEmail: checkoutFormData.borrowerEmail,
          dueAt: dueDateTime.toISOString(),
          checkoutNotes: checkoutFormData.notes,
          checkoutAccessories: selectedLaptopForCheckout.accessoriesIncluded || ['Charger'],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not lend laptop', 'Borrowing Failed');
      } else {
        toast.success(
          `Laptop ${selectedLaptopForCheckout.assetTag} lent to ${checkoutFormData.borrowerName}.`,
          'Laptop Lent Out'
        );
        setShowCheckoutModal(false);
        fetchDashboardData();
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not lend laptop', 'Borrowing Failed');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const totalRooms = stats?.rooms.total ?? rooms.length;
  const availableRoomsCount =
    stats?.rooms.available ?? rooms.filter((r) => r.status === 'available').length;
  const totalLaptopsCount = stats?.laptops.total ?? laptops.length;
  const availableLaptopsCount =
    stats?.laptops.available ?? laptops.filter((l) => l.status === 'available').length;
  const overdueLaptopsCount = stats?.laptops.overdue ?? 0;

  return (
    <>
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Library Overview
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {currentDateFormatted || 'Daily room bookings and laptop loans'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/rooms?action=new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Booking</span>
            </Link>
            <Link
              href="/laptops?action=checkout"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold transition-colors"
            >
              <Laptop className="w-3.5 h-3.5 text-slate-600" />
              <span>Lend Laptop</span>
            </Link>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-xs font-medium text-slate-500">Rooms Available</div>
            <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
              {loading ? '—' : `${availableRoomsCount} / ${totalRooms}`}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {stats?.rooms.currentlyOccupied ?? 0} currently in session
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-xs font-medium text-slate-500">Bookings Today</div>
            <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
              {loading ? '—' : stats?.rooms.todayTotal ?? 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Discussion room sessions</div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-xs font-medium text-slate-500">Laptops Ready</div>
            <div className="text-2xl font-bold text-slate-950 mt-1 tabular-nums">
              {loading ? '—' : `${availableLaptopsCount} / ${totalLaptopsCount}`}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {stats?.laptops.borrowed ?? 0} out with students
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="text-xs font-medium text-slate-500">Overdue Laptops</div>
            <div
              className={`text-2xl font-bold mt-1 tabular-nums ${
                overdueLaptopsCount > 0 ? 'text-[#8B1515]' : 'text-slate-950'
              }`}
            >
              {loading ? '—' : overdueLaptopsCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {overdueLaptopsCount > 0 ? (
                <Link href="/laptops?tab=overdue" className="text-[#8B1515] font-medium hover:underline">
                  View overdue list
                </Link>
              ) : (
                'All returns on schedule'
              )}
            </div>
          </div>
        </div>

        {/* Discussion Rooms Section */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Discussion Rooms</h2>
            <Link
              href="/rooms"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B1515] hover:underline"
            >
              <span>Manage all rooms</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {rooms.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              <DoorOpen className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-800 text-sm">No discussion rooms added yet</p>
              <Link
                href="/rooms"
                className="inline-block mt-3 px-3.5 py-1.5 bg-[#8B1515] text-white font-semibold rounded-lg text-xs"
              >
                Add Rooms
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => {
                const isAvailable = room.status === 'available';
                return (
                  <div
                    key={room._id}
                    className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-950">{room.name}</h3>
                            <span className="font-mono text-[11px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                              {room.roomNumber}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{room.location}</p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          {isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>Up to {room.capacity} students</span>
                      </div>

                      {room.facilities && room.facilities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {room.facilities.map((fac, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded"
                            >
                              {fac}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenBookModal(room)}
                        className="flex-1 bg-[#8B1515] hover:bg-[#721111] text-white text-xs font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Book</span>
                      </button>

                      <Link
                        href={`/rooms?roomId=${room._id}&tab=schedule`}
                        className="border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium py-2 px-3 rounded-lg transition-colors"
                      >
                        Schedule
                      </Link>

                      <Link
                        href={`/rooms?editRoomId=${room._id}`}
                        title="Edit room"
                        className="p-2 border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Laptops Section */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Laptops</h2>
            <Link
              href="/laptops"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8B1515] hover:underline"
            >
              <span>Manage all laptops</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {laptops.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              <Laptop className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-800 text-sm">No laptops added yet</p>
              <Link
                href="/laptops"
                className="inline-block mt-3 px-3.5 py-1.5 bg-slate-900 text-white font-semibold rounded-lg text-xs"
              >
                Add Laptops
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {laptops.slice(0, 3).map((lap) => {
                const isAvailable = lap.status === 'available';
                return (
                  <div
                    key={lap._id}
                    className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {lap.assetTag}
                          </div>
                          <div className="text-sm font-semibold text-slate-950">
                            {lap.brand} {lap.model}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700'
                              : lap.status === 'borrowed'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isAvailable
                            ? 'Available'
                            : lap.status === 'borrowed'
                            ? 'Borrowed'
                            : 'Maintenance'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1">
                        <div>{lap.specs}</div>
                        <div className="text-slate-500 capitalize">
                          {lap.condition} condition • {lap.location}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      {isAvailable ? (
                        <button
                          type="button"
                          onClick={() => handleOpenCheckoutModal(lap)}
                          className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Lend Laptop</span>
                        </button>
                      ) : (
                        <Link
                          href="/laptops"
                          className="block w-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium py-2 px-3 rounded-lg text-center transition-colors"
                        >
                          View Loan
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">Recent Room Bookings</h3>
              <Link href="/rooms" className="text-xs font-medium text-[#8B1515] hover:underline">
                View all
              </Link>
            </div>

            {recentRooms.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No room bookings recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentRooms.map((rb) => {
                  const displayState = getRoomBookingDisplayState(rb);
                  return (
                    <div
                      key={rb._id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {rb.roomId?.name || 'Room'} • {rb.borrowerName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {rb.courseAndYear || (rb.borrowerId ? `ID: ${rb.borrowerId}` : '')} • {rb.purpose}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md shrink-0 ${displayState.badgeClass}`}
                      >
                        {displayState.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">Recent Laptop Loans</h3>
              <Link href="/laptops" className="text-xs font-medium text-[#8B1515] hover:underline">
                View all
              </Link>
            </div>

            {recentLaptops.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No laptop loans recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentLaptops.map((loan) => (
                  <div
                    key={loan._id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">
                        {loan.laptopId?.assetTag || 'Laptop'} • {loan.borrowerName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ID: {loan.borrowerId} • Due{' '}
                        {new Date(loan.dueAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium capitalize px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 shrink-0">
                      {loan.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick Booking Modal */}
      {showBookModal && selectedRoomForBooking && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-xl border border-slate-200 space-y-3 max-h-[95vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-semibold text-base text-slate-950">
                  Book {selectedRoomForBooking.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedRoomForBooking.roomNumber} • Up to {selectedRoomForBooking.capacity} students
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {bookingError}
              </div>
            )}

            <form onSubmit={handleQuickBookSubmit} className="space-y-3 text-xs">
              <RoomBookingFormFields
                formData={bookingFormData}
                setFormData={setBookingFormData}
                policies={policies}
                isAdmin={
                  currentUser?.role === 'admin' || currentUser?.role === 'super_admin'
                }
              />

              <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingSubmitting}
                  className="px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bookingSubmitting ? 'Saving...' : 'Save Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Laptop Lending Modal */}
      {showCheckoutModal && selectedLaptopForCheckout && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-semibold text-base text-slate-950">
                  Lend Laptop {selectedLaptopForCheckout.assetTag}
                </h3>
                <p className="text-xs text-slate-500 capitalize">
                  {selectedLaptopForCheckout.brand} {selectedLaptopForCheckout.model} •{' '}
                  {selectedLaptopForCheckout.condition} condition
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuickCheckoutSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    value={checkoutFormData.borrowerName}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, borrowerName: e.target.value })
                    }
                    placeholder="e.g. Maria Santos"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Student ID Number *</label>
                  <input
                    type="text"
                    required
                    value={checkoutFormData.borrowerId}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, borrowerId: e.target.value })
                    }
                    placeholder="e.g. 2026-99381"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={checkoutFormData.department}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      const matchedCourse = policies.courses.find(
                        (c) => c.code === checkoutFormData.course
                      );
                      const keepCourse =
                        !nextDept || !matchedCourse || matchedCourse.department === nextDept;
                      setCheckoutFormData({
                        ...checkoutFormData,
                        department: nextDept,
                        course: keepCourse ? checkoutFormData.course : '',
                      });
                    }}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="">All Departments</option>
                    {policies.departments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Course / Program *
                  </label>
                  <select
                    required
                    value={checkoutFormData.course}
                    onChange={(e) => {
                      const nextCourse = e.target.value;
                      const matched = policies.courses.find((c) => c.code === nextCourse);
                      setCheckoutFormData({
                        ...checkoutFormData,
                        course: nextCourse,
                        department: matched ? matched.department : checkoutFormData.department,
                      });
                    }}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="">Select course...</option>
                    {policies.courses
                      .filter(
                        (c) => !checkoutFormData.department || c.department === checkoutFormData.department
                      )
                      .map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Year Level *</label>
                  <select
                    required
                    value={checkoutFormData.yearLevel}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, yearLevel: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  >
                    <option value="">Select year...</option>
                    {policies.yearLevels.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email (optional)</label>
                  <input
                    type="email"
                    value={checkoutFormData.borrowerEmail}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, borrowerEmail: e.target.value })
                    }
                    placeholder="student@cjc.edu.ph"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Due Time Today *</label>
                  <input
                    type="time"
                    required
                    value={checkoutFormData.dueTime}
                    onChange={(e) =>
                      setCheckoutFormData({ ...checkoutFormData, dueTime: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes (optional)</label>
                <input
                  type="text"
                  value={checkoutFormData.notes}
                  onChange={(e) =>
                    setCheckoutFormData({ ...checkoutFormData, notes: e.target.value })
                  }
                  placeholder="e.g. Includes charger and sleeve"
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={checkoutSubmitting}
                  className="px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {checkoutSubmitting ? 'Saving...' : 'Confirm Lending'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
