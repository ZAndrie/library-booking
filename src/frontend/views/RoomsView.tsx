'use client';

import React, { useState, useEffect } from 'react';
import RoomBookingFormFields, {
  RoomBookingFormState,
  createDynamicBookingState,
  buildBookingPurpose,
  getLocalDateString,
} from '@/frontend/components/RoomBookingFormFields';
import {
  DEFAULT_SYSTEM_POLICIES,
  SystemPolicyData,
  getRoomBookingDisplayState,
} from '@/lib/policyUtils';
import {
  fetchClientPolicies,
  fetchClientUser,
  getStoredClientPolicies,
  getStoredClientUser,
} from '@/lib/clientDataCache';
import { useToast } from '@/frontend/components/ToastProvider';
import {
  ListRowsSkeleton,
  CardGridSkeleton,
} from '@/frontend/components/Skeletons';
import {
  DoorOpen,
  Calendar,
  Clock,
  Plus,
  Users,
  AlertCircle,
  CheckCircle,
  Settings2,
  Trash2,
  Edit2,
  X,
  History,
  Search,
} from 'lucide-react';

interface Room {
  _id: string;
  name: string;
  roomNumber: string;
  capacity: number;
  facilities: string[];
  status: 'available' | 'maintenance' | 'closed';
  location: string;
  notes?: string;
}

interface RoomBooking {
  _id: string;
  roomId: Room;
  borrowerName: string;
  borrowerId?: string;
  department?: string;
  course?: string;
  yearLevel?: string;
  courseAndYear?: string;
  borrowerEmail?: string;
  borrowerContact?: string;
  startTime: string;
  endTime: string;
  purpose: string;
  attendeesCount: number;
  status: 'active' | 'completed' | 'cancelled' | 'no_show';
  bookedByStaffId?: { name: string; employeeId: string };
  notes?: string;
}

export default function RoomsView() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<any>(() => getStoredClientUser());
  const [activeTab, setActiveTab] = useState<'schedule' | 'archive' | 'rooms'>('schedule');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [policies, setPolicies] = useState<SystemPolicyData>(
    () => getStoredClientPolicies() || DEFAULT_SYSTEM_POLICIES
  );
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [loading, setLoading] = useState(true);
  const hasLoadedRoomsRef = React.useRef(false);

  useEffect(() => {
    const ticker = setInterval(() => setNowTick(new Date()), 20_000);
    return () => clearInterval(ticker);
  }, []);

  // Filters (default to All dates)
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('filter') === 'ended') return 'ended';
    }
    return 'all';
  });
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<string>('all');
  const [archiveSearch, setArchiveSearch] = useState<string>('');
  const [roomFilter, setRoomFilter] = useState<string>('all');

  // Booking Modal
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingFormData, setBookingFormData] = useState<RoomBookingFormState>(() =>
    createDynamicBookingState()
  );
  const [bookingError, setBookingError] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Room Add/Edit Modal
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomFormData, setRoomFormData] = useState({
    name: '',
    roomNumber: '',
    capacity: '',
    facilities: '',
    location: '',
    notes: '',
  });
  const [roomError, setRoomError] = useState('');
  const [roomSubmitting, setRoomSubmitting] = useState(false);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    fetchClientUser()
      .then((u) => u && setCurrentUser(u))
      .catch(console.error);

    let actionNew = false;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const actionParam = params.get('action');
      const roomIdParam = params.get('roomId');
      const filterParam = params.get('filter');

      if (filterParam === 'ended') {
        setActiveTab('schedule');
        setStatusFilter('ended');
        setSelectedDate('');
      } else if (tabParam === 'archive') {
        setActiveTab('archive');
      } else if (tabParam === 'rooms') {
        setActiveTab('rooms');
      } else if (tabParam === 'schedule') {
        setActiveTab('schedule');
      }

      if (roomIdParam) {
        setRoomFilter(roomIdParam);
      }

      if (actionParam === 'new') {
        actionNew = true;
        setBookingFormData(createDynamicBookingState());
        setShowBookingModal(true);
      }
    }

    fetchClientPolicies()
      .then((nextPolicies) => {
        setPolicies(nextPolicies);
        if (actionNew) {
          setBookingFormData(createDynamicBookingState('', nextPolicies.maxSlotDurationHours));
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    const handleFilterEvent = (event: Event) => {
      const customEvent = event as CustomEvent<{ filter?: string }>;
      if (customEvent.detail?.filter === 'ended') {
        setActiveTab('schedule');
        setStatusFilter('ended');
        setSelectedDate('');
      }
    };
    window.addEventListener('lirc-rooms-filter', handleFilterEvent);
    return () => window.removeEventListener('lirc-rooms-filter', handleFilterEvent);
  }, []);

  const openNewBookingModal = (prefillRoomId = '', prefillDate?: string) => {
    setBookingError('');
    setBookingFormData({
      ...createDynamicBookingState(prefillRoomId, policies.maxSlotDurationHours),
      ...(prefillDate ? { date: prefillDate } : {}),
    });
    setShowBookingModal(true);
  };

  const openAddRoomModal = () => {
    setEditingRoomId(null);
    setRoomError('');
    setRoomFormData({
      name: '',
      roomNumber: '',
      capacity: '',
      facilities: '',
      location: '',
      notes: '',
    });
    setShowRoomModal(true);
  };

  const openEditRoomModal = (room: Room) => {
    setEditingRoomId(room._id);
    setRoomError('');
    setRoomFormData({
      name: room.name || '',
      roomNumber: room.roomNumber || '',
      capacity: String(room.capacity ?? ''),
      facilities: Array.isArray(room.facilities) ? room.facilities.join(', ') : '',
      location: room.location || '',
      notes: room.notes || '',
    });
    setShowRoomModal(true);
  };

  const fetchRooms = async () => {
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = await res.json();
        const loadedRooms: Room[] = data.rooms || [];
        setRooms(loadedRooms);
        if (typeof window !== 'undefined') {
          const editId = new URLSearchParams(window.location.search).get('editRoomId');
          if (editId) {
            const match = loadedRooms.find((r) => r._id === editId);
            if (match) {
              setActiveTab('rooms');
              openEditRoomModal(match);
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to load rooms:', err);
    }
  };

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (selectedDate) queryParams.set('date', selectedDate);
      if (roomFilter && roomFilter !== 'all') queryParams.set('roomId', roomFilter);
      const shouldIncludeRooms = !hasLoadedRoomsRef.current;
      if (shouldIncludeRooms) queryParams.set('includeRooms', '1');

      const res = await fetch(`/api/room-bookings?${queryParams.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings || []);
        if (shouldIncludeRooms && Array.isArray(data.rooms)) {
          hasLoadedRoomsRef.current = true;
          const loadedRooms: Room[] = data.rooms;
          setRooms(loadedRooms);
          if (typeof window !== 'undefined') {
            const editId = new URLSearchParams(window.location.search).get('editRoomId');
            if (editId) {
              const match = loadedRooms.find((r) => r._id === editId);
              if (match) {
                setActiveTab('rooms');
                openEditRoomModal(match);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to load bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [selectedDate, roomFilter]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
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

      const payload = {
        roomId: bookingFormData.roomId,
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
      };

      const res = await fetch('/api/room-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || 'Could not save booking.';
        setBookingError(msg);
        toast.error(msg, 'Booking Failed');
      } else {
        const selectedRoomObj = rooms.find((r) => r._id === bookingFormData.roomId);
        toast.success(
          `Booked for ${bookingFormData.borrowerName} (${bookingFormData.startTime} – ${bookingFormData.endTime}).`,
          'Booking Saved',
          {
            href: '/rooms',
            details: [
              ...(selectedRoomObj
                ? [{ label: 'Room', value: `${selectedRoomObj.name} (${selectedRoomObj.roomNumber})` }]
                : []),
              { label: 'Student', value: bookingFormData.borrowerName },
              { label: 'Date', value: bookingFormData.date },
              { label: 'Time', value: `${bookingFormData.startTime} – ${bookingFormData.endTime}` },
              { label: 'Students', value: `${parsedUsers}` },
            ],
          }
        );
        setShowBookingModal(false);
        setBookingFormData(createDynamicBookingState('', policies.maxSlotDurationHours));
        fetchBookings();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      const msg = err.message || 'Could not save booking.';
      setBookingError(msg);
      toast.error(msg, 'Booking Failed');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoomError('');

    const parsedCapacity = Number(roomFormData.capacity);
    if (!roomFormData.capacity.trim() || isNaN(parsedCapacity) || parsedCapacity < 1) {
      setRoomError('Please enter a valid room capacity.');
      return;
    }

    setRoomSubmitting(true);

    try {
      const facArray = roomFormData.facilities
        ? roomFormData.facilities
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean)
        : [];

      const endpoint = editingRoomId ? `/api/rooms/${editingRoomId}` : '/api/rooms';
      const method = editingRoomId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...roomFormData,
          capacity: parsedCapacity,
          facilities: facArray,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || `Could not ${editingRoomId ? 'update' : 'add'} room.`;
        setRoomError(msg);
        toast.error(msg, editingRoomId ? 'Update Failed' : 'Could Not Add Room');
      } else {
        toast.success(
          `${roomFormData.name} (${roomFormData.roomNumber.toUpperCase()}) ${
            editingRoomId ? 'saved' : 'added'
          }.`,
          editingRoomId ? 'Room Updated' : 'Room Added'
        );
        setShowRoomModal(false);
        setEditingRoomId(null);
        setRoomFormData({
          name: '',
          roomNumber: '',
          capacity: '',
          facilities: '',
          location: '',
          notes: '',
        });
        fetchRooms();
      }
    } catch (err: any) {
      const msg =
        err.message || `Error while ${editingRoomId ? 'updating' : 'adding'} room.`;
      setRoomError(msg);
      toast.error(msg);
    } finally {
      setRoomSubmitting(false);
    }
  };

  const handleUpdateBookingStatus = async (
    bookingId: string,
    newStatus: 'completed' | 'cancelled' | 'no_show'
  ) => {
    try {
      setActionLoadingId(bookingId);
      const res = await fetch(`/api/room-bookings/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update booking');
      } else {
        const updatedBooking = data.booking || bookings.find((b) => b._id === bookingId);
        toast.success(
          newStatus === 'completed'
            ? 'Room checked out and marked finished.'
            : newStatus === 'cancelled'
            ? 'Booking cancelled.'
            : 'Booking marked as no-show.',
          newStatus === 'completed' ? 'Checked Out' : 'Booking Updated',
          {
            href: newStatus === 'completed' ? '/rooms' : undefined,
            details: [
              ...(updatedBooking?.roomId?.name
                ? [{ label: 'Room', value: `${updatedBooking.roomId.name}${updatedBooking.roomId.roomNumber ? ` (${updatedBooking.roomId.roomNumber})` : ''}` }]
                : []),
              ...(updatedBooking?.borrowerName
                ? [{ label: 'Student', value: updatedBooking.borrowerName }]
                : []),
              {
                label: 'New Status',
                value:
                  newStatus === 'completed'
                    ? 'Checked Out (Completed)'
                    : newStatus === 'cancelled'
                    ? 'Cancelled'
                    : 'No Show',
              },
            ],
          }
        );
        fetchBookings();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not update booking');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleExtendBooking = async (bookingId: string, extensionMinutes: number) => {
    try {
      setActionLoadingId(bookingId);
      const res = await fetch(`/api/room-bookings/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extensionMinutes }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not extend time', 'Time Limit Reached');
      } else {
        toast.success(`Added +${extensionMinutes} minutes to this session.`, 'Time Extended');
        fetchBookings();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('lirc-monitor-refresh'));
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not extend time');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleToggleRoomStatus = async (
    roomId: string,
    newStatus: 'available' | 'maintenance' | 'closed'
  ) => {
    try {
      const res = await fetch(`/api/rooms/${roomId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update room');
      } else {
        toast.success(
          newStatus === 'available' ? 'Room marked as available.' : 'Room marked under maintenance.',
          'Room Updated'
        );
        fetchRooms();
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not update room');
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Remove this discussion room permanently?')) return;

    try {
      const res = await fetch(`/api/rooms/${roomId}`, {
        method: 'DELETE',
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not remove room');
      } else {
        toast.success('Discussion room removed.', 'Room Removed');
        fetchRooms();
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not remove room');
    }
  };

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

  const currentBookingsAll = bookings.filter((booking) => booking.status === 'active');
  const archivedBookingsAll = bookings.filter((booking) => booking.status !== 'active');

  const statusRank = (kind: string) => {
    switch (kind) {
      case 'active_session':
        return 0;
      case 'pending_checkout':
        return 1;
      case 'reserved':
        return 2;
      default:
        return 3;
    }
  };

  const filteredCurrentBookings = currentBookingsAll
    .filter((booking) => {
      const kind = getRoomBookingDisplayState(booking, nowTick).kind;
      if (statusFilter === 'ended') return kind === 'pending_checkout';
      if (statusFilter === 'in_session') return kind === 'active_session';
      if (statusFilter === 'reserved') return kind === 'reserved';
      return true;
    })
    .sort((a, b) => {
      const kindA = getRoomBookingDisplayState(a, nowTick).kind;
      const kindB = getRoomBookingDisplayState(b, nowTick).kind;
      const rankDiff = statusRank(kindA) - statusRank(kindB);
      if (rankDiff !== 0) return rankDiff;
      const timeA = new Date(a.startTime).getTime();
      const timeB = new Date(b.startTime).getTime();
      return kindA === 'pending_checkout' ? timeB - timeA : timeA - timeB;
    });

  const filteredArchiveBookings = archivedBookingsAll
    .filter((booking) => {
      if (archiveStatusFilter !== 'all' && booking.status !== archiveStatusFilter) return false;
      if (archiveSearch.trim()) {
        const q = archiveSearch.trim().toLowerCase();
        const hay = `${booking.borrowerName} ${booking.courseAndYear || ''} ${booking.department || ''} ${booking.purpose || ''} ${booking.roomId?.name || ''} ${booking.roomId?.roomNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

  const renderBookingCard = (booking: RoomBooking) => {
    const startDateObj = new Date(booking.startTime);
    const bookingDateStr = getLocalDateString(startDateObj);
    const showDatePrefix = !selectedDate || bookingDateStr !== selectedDate;
    const bookingDateLabel = startDateObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const startTimeStr = startDateObj.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const endTimeStr = new Date(booking.endTime).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const displayState = getRoomBookingDisplayState(booking, nowTick);
    const isCurrentActive = displayState.kind === 'active_session';
    const academicLabel = [booking.courseAndYear || booking.borrowerId, booking.department]
      .filter(Boolean)
      .join(' • ');

    return (
      <div
        key={booking._id}
        className={`bg-white border border-slate-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
          isCurrentActive ? 'border-l-4 border-l-[#8B1515]' : ''
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm text-slate-950">
                {booking.roomId?.name || 'Discussion Room'}
              </span>
              <span className="font-mono text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                {booking.roomId?.roomNumber}
              </span>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${displayState.badgeClass}`}>
                {displayState.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {showDatePrefix ? `${bookingDateLabel} • ` : ''}
                {startTimeStr} – {endTimeStr}
              </span>
              <span className="text-slate-300">•</span>
              <span>
                <strong className="font-medium text-slate-900">{booking.borrowerName}</strong>
                {academicLabel ? ` (${academicLabel})` : ''}
              </span>
              <span className="text-slate-300">•</span>
              <span className="tabular-nums">{booking.attendeesCount} students</span>
            </div>

            <div className="text-xs text-slate-600">
              <span className="text-slate-500">Purpose: </span>
              {booking.purpose}
            </div>

            {booking.notes && (
              <div className="text-[11px] text-amber-700">Note: {booking.notes}</div>
            )}
          </div>

          {booking.status === 'active' && (
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
              <button
                type="button"
                onClick={() => handleUpdateBookingStatus(booking._id, 'completed')}
                disabled={actionLoadingId === booking._id}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Check Out</span>
              </button>

              <button
                type="button"
                onClick={() => handleExtendBooking(booking._id, 30)}
                disabled={actionLoadingId === booking._id}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium border border-slate-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                +30 min
              </button>

              <button
                type="button"
                onClick={() => handleExtendBooking(booking._id, 60)}
                disabled={actionLoadingId === booking._id}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium border border-slate-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                +1 hr
              </button>

              <button
                type="button"
                onClick={() => handleUpdateBookingStatus(booking._id, 'cancelled')}
                disabled={actionLoadingId === booking._id}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 text-xs font-medium border border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Discussion Rooms
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage room bookings, check-outs, and previous records.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openNewBookingModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Booking</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={openAddRoomModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-slate-600" />
                <span>Add Room</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'schedule'
                ? 'border-[#8B1515] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Current Bookings ({currentBookingsAll.length})</span>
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
            <span>Previous Records ({archivedBookingsAll.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'rooms'
                ? 'border-[#8B1515] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Rooms ({rooms.length})</span>
          </button>
        </div>

        {/* Tab 1: Current Bookings (In Session, Time Ended, Reserved) */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            {/* Filters */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-wrap items-end gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Date
                  </label>
                  {selectedDate ? (
                    <button
                      type="button"
                      onClick={() => setSelectedDate('')}
                      className="text-[11px] font-medium text-[#8B1515] hover:underline cursor-pointer"
                    >
                      All dates
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(getLocalDateString())}
                      className="text-[11px] font-medium text-[#8B1515] hover:underline cursor-pointer"
                    >
                      Today
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Room
                </label>
                <select
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                >
                  <option value="all">All Rooms</option>
                  {rooms.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name} ({r.roomNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    if (nextStatus === 'ended') {
                      setSelectedDate('');
                    }
                    setStatusFilter(nextStatus);
                  }}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                >
                  <option value="all">All Current</option>
                  <option value="in_session">In Session</option>
                  <option value="ended">Time Ended</option>
                  <option value="reserved">Reserved</option>
                </select>
              </div>

              <div className="ml-auto text-xs text-slate-500 pb-1 tabular-nums">
                {loading
                  ? 'Loading...'
                  : `${filteredCurrentBookings.length} ${
                      filteredCurrentBookings.length === 1 ? 'booking' : 'bookings'
                    }`}
              </div>
            </div>

            {loading ? (
              <ListRowsSkeleton rows={4} />
            ) : filteredCurrentBookings.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-xs text-slate-500">
                <DoorOpen className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                {statusFilter === 'ended' ? (
                  <p>No room sessions waiting for check-out.</p>
                ) : (
                  <>
                    <p>
                      {selectedDate
                        ? `No current bookings for ${selectedDate}.`
                        : 'No active or upcoming room bookings right now.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => openNewBookingModal('', selectedDate || getLocalDateString())}
                      className="mt-2.5 text-[#8B1515] hover:underline font-semibold cursor-pointer"
                    >
                      + Book a room
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredCurrentBookings.map((booking) => renderBookingCard(booking))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Previous Records (Checked Out / Completed, Cancelled, No Show) */}
        {activeTab === 'archive' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Search
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Student, course, room, or purpose..."
                    value={archiveSearch}
                    onChange={(e) => setArchiveSearch(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Date
                  </label>
                  {selectedDate ? (
                    <button
                      type="button"
                      onClick={() => setSelectedDate('')}
                      className="text-[11px] font-medium text-[#8B1515] hover:underline cursor-pointer"
                    >
                      All dates
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(getLocalDateString())}
                      className="text-[11px] font-medium text-[#8B1515] hover:underline cursor-pointer"
                    >
                      Today
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Room
                </label>
                <select
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                >
                  <option value="all">All Rooms</option>
                  {rooms.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name} ({r.roomNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Record Status
                </label>
                <select
                  value={archiveStatusFilter}
                  onChange={(e) => setArchiveStatusFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515]"
                >
                  <option value="all">All Previous</option>
                  <option value="completed">Checked Out (Completed)</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="no_show">No Show</option>
                </select>
              </div>

              <div className="ml-auto text-xs text-slate-500 pb-1 tabular-nums">
                {loading
                  ? 'Loading...'
                  : `${filteredArchiveBookings.length} ${
                      filteredArchiveBookings.length === 1 ? 'record' : 'records'
                    }`}
              </div>
            </div>

            {loading ? (
              <ListRowsSkeleton rows={4} />
            ) : filteredArchiveBookings.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-xs text-slate-500">
                <History className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p>No checked-out or previous room records found.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredArchiveBookings.map((booking) => renderBookingCard(booking))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Rooms List */}
        {activeTab === 'rooms' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading && rooms.length === 0 ? (
              <div className="col-span-full">
                <CardGridSkeleton count={3} columns={3} />
              </div>
            ) : rooms.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-200 rounded-xl py-12 px-4 text-center text-xs text-slate-500">
                <DoorOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="font-medium text-slate-800 text-sm">No discussion rooms yet</p>
                <p className="text-slate-500 mt-1">
                  Add a discussion room so staff can book study sessions here.
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={openAddRoomModal}
                    className="mt-4 px-4 py-2 bg-[#8B1515] hover:bg-[#721111] text-white font-semibold rounded-lg text-xs cursor-pointer"
                  >
                    + Add Room
                  </button>
                )}
              </div>
            ) : (
              rooms.map((room) => {
                const isAvailable = room.status === 'available';
                return (
                  <div
                    key={room._id}
                    className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-base text-slate-950">{room.name}</h3>
                            <span className="font-mono text-xs font-medium text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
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
                          {isAvailable ? 'Available' : 'Maintenance'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>Capacity: {room.capacity} students</span>
                        </div>
                        {room.notes && (
                          <p className="text-slate-500 text-[11px]">{room.notes}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {room.facilities.map((fac, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded"
                          >
                            {fac}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleRoomStatus(
                            room._id,
                            room.status === 'available' ? 'maintenance' : 'available'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        {room.status === 'available' ? 'Mark Maintenance' : 'Mark Available'}
                      </button>

                      <div className="flex items-center gap-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openEditRoomModal(room)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                            <span>Edit</span>
                          </button>
                        )}

                        {currentUser?.role === 'super_admin' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(room._id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                            title="Remove Room"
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
        )}
      </div>

      {/* Modal: New Room Booking */}
      {showBookingModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 shadow-xl border border-slate-200 space-y-3 max-h-[95vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-semibold text-base text-slate-950">New Room Booking</h3>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bookingError}</span>
              </div>
            )}

            <form onSubmit={handleCreateBooking} className="space-y-3 text-xs">
              <RoomBookingFormFields
                formData={bookingFormData}
                setFormData={setBookingFormData}
                rooms={rooms}
                policies={policies}
                existingBookings={bookings}
                isAdmin={isAdmin}
              />

              <div className="pt-2.5 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#8B1515] hover:bg-[#721111] font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {bookingSubmitting ? 'Saving...' : 'Save Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Room */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 shadow-xl border border-slate-200 space-y-3.5 max-h-[95vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-semibold text-base text-slate-950">
                {editingRoomId ? 'Edit Room Details' : 'Add Discussion Room'}
              </h3>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {roomError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {roomError}
              </div>
            )}

            <form onSubmit={handleSaveRoom} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Room Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Discussion Room 4"
                  value={roomFormData.name}
                  onChange={(e) => setRoomFormData({ ...roomFormData, name: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Room Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DR-04"
                    value={roomFormData.roomNumber}
                    onChange={(e) =>
                      setRoomFormData({ ...roomFormData, roomNumber: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Max Students *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="e.g. 15"
                    value={roomFormData.capacity}
                    onChange={(e) =>
                      setRoomFormData({
                        ...roomFormData,
                        capacity: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Location *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2nd Floor, Norbert Building"
                  value={roomFormData.location}
                  onChange={(e) =>
                    setRoomFormData({ ...roomFormData, location: e.target.value })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Amenities (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="Tables, Chairs, Whiteboard"
                  value={roomFormData.facilities}
                  onChange={(e) =>
                    setRoomFormData({ ...roomFormData, facilities: e.target.value })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes (optional)</label>
                <input
                  type="text"
                  placeholder="Any reminders for this room"
                  value={roomFormData.notes}
                  onChange={(e) =>
                    setRoomFormData({ ...roomFormData, notes: e.target.value })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-slate-900 focus:ring-2 focus:ring-[#8B1515]/15 focus:border-[#8B1515] outline-none"
                />
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRoomModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={roomSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#8B1515] hover:bg-[#721111] font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {roomSubmitting
                    ? 'Saving...'
                    : editingRoomId
                    ? 'Save Changes'
                    : 'Add Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
