'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DoorOpen,
  Laptop,
  Clock,
  Users,
  Menu,
  X,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import {
  DEFAULT_SYSTEM_POLICIES,
  SystemPolicyData,
  formatTime12h,
} from '@/lib/policyUtils';

interface AvailabilityRoom {
  _id: string;
  name: string;
  roomNumber: string;
  capacity: number;
  minCapacity: number;
  maxCapacity: number;
  capacityText: string;
  facilities: string[];
  location: string;
  notes: string;
  status: string;
  isAvailable: boolean;
  availabilityState: 'available' | 'occupied' | 'maintenance' | 'closed';
  statusLabel: string;
  nextAvailableAt?: string | null;
  nextAvailableLabel?: string | null;
}

interface AvailabilityLaptop {
  _id: string;
  assetTag: string;
  brand: string;
  model: string;
  specs: string;
  condition: string;
  status: string;
  isAvailable: boolean;
  statusLabel: string;
  nextAvailableAt?: string | null;
  nextAvailableLabel?: string | null;
  location: string;
  accessoriesIncluded: string[];
}

interface AvailabilityCounts {
  totalRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  maintenanceRooms: number;
  totalLaptops: number;
  availableLaptops: number;
  borrowedLaptops: number;
}

export default function LandingView() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rooms, setRooms] = useState<AvailabilityRoom[]>([]);
  const [laptops, setLaptops] = useState<AvailabilityLaptop[]>([]);
  const [counts, setCounts] = useState<AvailabilityCounts | null>(null);
  const [policies, setPolicies] = useState<SystemPolicyData>(DEFAULT_SYSTEM_POLICIES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    router.prefetch('/login');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.altKey && (e.key === 's' || e.key === 'S')) ||
        (e.ctrlKey && e.shiftKey && (e.key === 'l' || e.key === 'L'))
      ) {
        e.preventDefault();
        router.push('/login');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  useEffect(() => {
    let isMounted = true;

    async function loadAvailability() {
      try {
        const res = await fetch('/api/availability', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (isMounted && json.success && json.data) {
          setRooms(Array.isArray(json.data.rooms) ? json.data.rooms : []);
          setLaptops(Array.isArray(json.data.laptops) ? json.data.laptops : []);
          if (json.data.counts) {
            setCounts(json.data.counts);
          }
          if (json.data.settings) {
            setPolicies({
              ...DEFAULT_SYSTEM_POLICIES,
              minRoomCapacity:
                json.data.settings.minRoomCapacity ?? DEFAULT_SYSTEM_POLICIES.minRoomCapacity,
              maxRoomCapacity:
                json.data.settings.maxRoomCapacity ?? DEFAULT_SYSTEM_POLICIES.maxRoomCapacity,
              maxSlotDurationHours:
                json.data.settings.maxSlotDurationHours ??
                DEFAULT_SYSTEM_POLICIES.maxSlotDurationHours,
              operatingHoursStart:
                json.data.settings.operatingHoursStart ||
                DEFAULT_SYSTEM_POLICIES.operatingHoursStart,
              operatingHoursEnd:
                json.data.settings.operatingHoursEnd || DEFAULT_SYSTEM_POLICIES.operatingHoursEnd,
              overdueGraceMinutes:
                json.data.settings.overdueGraceMinutes ??
                DEFAULT_SYSTEM_POLICIES.overdueGraceMinutes,
            });
          }
        }
      } catch (err) {
        console.error('Error loading availability:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadAvailability();
    const interval = setInterval(loadAvailability, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const getConditionTone = (condition: string) => {
    const c = (condition || '').toLowerCase();
    if (c === 'excellent') return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    if (c === 'good') return 'text-blue-700 bg-blue-50 border-blue-200';
    if (c === 'fair') return 'text-amber-800 bg-amber-50 border-amber-200';
    return 'text-rose-700 bg-rose-50 border-rose-200';
  };

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-slate-900 font-sans">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
              <img
                src="/cjc-logo.png"
                alt="Cor Jesu College"
                width={40}
                height={40}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm sm:text-base text-slate-900 tracking-tight truncate">
                Cor Jesu College Library
              </div>
              <div className="text-xs text-slate-500 truncate hidden sm:block">
                Learning Information &amp; Resource Center
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-600">
            <a href="#rooms" className="hover:text-slate-950 transition-colors">
              Discussion Rooms
            </a>
            <a href="#laptops" className="hover:text-slate-950 transition-colors">
              Laptops
            </a>
            <a href="#guidelines" className="hover:text-slate-950 transition-colors">
              Hours &amp; Rules
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              prefetch={true}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#8B1515] hover:bg-[#721111] text-white rounded-lg text-xs font-semibold transition-colors"
            >
              <span>Staff Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-2.5">
            <a
              href="#rooms"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 py-1"
            >
              Discussion Rooms
            </a>
            <a
              href="#laptops"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 py-1"
            >
              Laptops
            </a>
            <a
              href="#guidelines"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-700 py-1"
            >
              Hours &amp; Rules
            </a>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Library Hours</span>
              <span className="font-medium text-slate-800">
                Mon–Fri {formatTime12h(policies.operatingHoursStart)} –{' '}
                {formatTime12h(policies.operatingHoursEnd)}
              </span>
            </div>
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-[#8B1515] text-white text-xs font-semibold rounded-lg"
            >
              <span>Staff Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative text-white overflow-hidden">
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src="/cjc-campus.jpg"
            alt="Cor Jesu College Campus"
            className="w-full h-full object-cover object-[center_35%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(115, 16, 16, 0.72) 0%, rgba(74, 10, 10, 0.84) 100%)',
            }}
          />
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            <p className="text-xs sm:text-sm font-medium text-rose-100/90 mb-3">
              Cor Jesu College • 2nd Floor, Norbert Building
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              Discussion Rooms &amp; Laptop Borrowing
            </h1>
            <p className="mt-4 text-sm sm:text-base lg:text-lg text-rose-100/90 leading-relaxed max-w-2xl mx-auto">
              Check open study rooms and available laptops in real time before visiting the library desk.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3 text-center">
            <div className="bg-black/25 backdrop-blur-sm border border-white/15 rounded-lg px-4 py-3.5">
              <div className="text-xs text-rose-100/75">Rooms Open Now</div>
              <div className="text-xl font-bold text-white mt-0.5 tabular-nums">
                {loading
                  ? '—'
                  : counts
                  ? `${counts.availableRooms} of ${counts.totalRooms}`
                  : '0'}
              </div>
            </div>
            <div className="bg-black/25 backdrop-blur-sm border border-white/15 rounded-lg px-4 py-3.5">
              <div className="text-xs text-rose-100/75">Laptops Ready</div>
              <div className="text-xl font-bold text-white mt-0.5 tabular-nums">
                {loading
                  ? '—'
                  : counts
                  ? `${counts.availableLaptops} of ${counts.totalLaptops}`
                  : '0'}
              </div>
            </div>
            <div className="bg-black/25 backdrop-blur-sm border border-white/15 rounded-lg px-4 py-3.5">
              <div className="text-xs text-rose-100/75">Group Size</div>
              <div className="text-xl font-bold text-white mt-0.5 tabular-nums">
                {policies.minRoomCapacity}–{policies.maxRoomCapacity} students
              </div>
            </div>
            <div className="bg-black/25 backdrop-blur-sm border border-white/15 rounded-lg px-4 py-3.5">
              <div className="text-xs text-rose-100/75">Library Hours</div>
              <div className="text-sm sm:text-base font-semibold text-white mt-1 tabular-nums">
                {formatTime12h(policies.operatingHoursStart)} –{' '}
                {formatTime12h(policies.operatingHoursEnd)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Availability (Both Sections Visible Together — No Tabs) */}
      <section id="availability" className="py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          {/* Discussion Rooms Section */}
          <div id="rooms" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/80 flex items-center justify-center text-[#8B1515]">
                  <DoorOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">
                    Discussion Rooms
                  </h2>
                  <p className="text-xs text-slate-500">
                    Updates automatically every 30 seconds. Book in person at the desk.
                  </p>
                </div>
              </div>
              {counts && (
                <div className="text-xs font-medium text-slate-600 tabular-nums">
                  {counts.availableRooms} of {counts.totalRooms} available right now
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.length === 0 ? (
                <div className="col-span-full bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                  <DoorOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-medium text-slate-800">No discussion rooms listed yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Please check with the 2nd Floor Norbert Building library desk.
                  </p>
                </div>
              ) : (
                rooms.map((room) => {
                  const maxCap = room.capacity || policies.maxRoomCapacity;
                  const capLabel =
                    policies.minRoomCapacity >= maxCap
                      ? `${maxCap} students`
                      : `${policies.minRoomCapacity} to ${maxCap} students`;

                  return (
                    <div
                      key={room._id || room.roomNumber}
                      className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-slate-950">{room.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{room.location || '2nd Floor, Norbert Building'}</span>
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                            {room.roomNumber}
                          </span>
                        </div>

                        <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2.5 text-xs text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              Capacity: <strong className="text-slate-900">{capLabel}</strong>
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {(room.facilities || ['Tables & Chairs']).map((fac, idx) => (
                              <span
                                key={idx}
                                className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded"
                              >
                                {fac}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                        {room.isAvailable ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              Available now
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {room.nextAvailableLabel || 'Book at counter'}
                            </span>
                          </>
                        ) : room.availabilityState === 'occupied' ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 shrink-0">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              In use
                            </span>
                            <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded tabular-nums text-right">
                              {room.nextAvailableLabel || 'Booked'}
                            </span>
                          </>
                        ) : room.availabilityState === 'maintenance' ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                              <span className="w-2 h-2 rounded-full bg-rose-500" />
                              Under maintenance
                            </span>
                            <span className="text-[11px] text-slate-400">Unavailable</span>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                              <span className="w-2 h-2 rounded-full bg-slate-400" />
                              Closed
                            </span>
                            <span className="text-[11px] text-slate-400">Unavailable</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Laptops Section */}
          <div id="laptops" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/80 flex items-center justify-center text-[#8B1515]">
                  <Laptop className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Laptops</h2>
                  <p className="text-xs text-slate-500">
                    Available units and expected return times for laptops currently borrowed.
                  </p>
                </div>
              </div>
              {counts && (
                <div className="text-xs font-medium text-slate-600 tabular-nums">
                  {counts.availableLaptops} of {counts.totalLaptops} available right now
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {laptops.length === 0 ? (
                <div className="col-span-full bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                  <Laptop className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-medium text-slate-800">No laptops listed yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Ask the library desk staff about available laptops.
                  </p>
                </div>
              ) : (
                laptops.map((lap) => (
                  <div
                    key={lap._id || lap.assetTag}
                    className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {lap.assetTag}
                        </span>
                        <span
                          className={`text-[11px] font-medium capitalize px-2 py-0.5 rounded border ${getConditionTone(
                            lap.condition
                          )}`}
                        >
                          {lap.condition} condition
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-950">
                        {lap.brand ? `${lap.brand} ` : ''}
                        {lap.model}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{lap.specs}</p>

                      <p className="text-xs text-slate-600 mt-3 pt-3 border-t border-slate-100">
                        <span className="font-medium text-slate-800">Includes:</span>{' '}
                        {Array.isArray(lap.accessoriesIncluded) && lap.accessoriesIncluded.length > 0
                          ? lap.accessoriesIncluded.join(', ')
                          : 'Charger, Protective Sleeve'}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      {lap.isAvailable ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Available now
                          </span>
                          <span className="text-[11px] text-slate-500">Borrow at counter</span>
                        </>
                      ) : lap.status === 'borrowed' ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 shrink-0">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            In use
                          </span>
                          <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded tabular-nums text-right">
                            {lap.nextAvailableLabel || 'Check desk for return time'}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
                            <span className="w-2 h-2 rounded-full bg-rose-500" />
                            {lap.statusLabel || 'Under maintenance'}
                          </span>
                          <span className="text-[11px] text-slate-400">Unavailable</span>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Hours & Rules */}
      <section id="guidelines" className="py-12 sm:py-16 bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Library Guidelines
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Bookings and laptop loans are processed in person by library staff during open hours.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-xl bg-[#F7F7F8] border border-slate-200/80">
              <div className="text-xs font-semibold text-[#8B1515] mb-2">01 • Visit the Desk</div>
              <h3 className="text-sm font-semibold text-slate-900">Bring Your School ID</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Students book rooms and borrow laptops directly at the library counter so staff can confirm open schedules and accessories.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-[#F7F7F8] border border-slate-200/80">
              <div className="text-xs font-semibold text-[#8B1515] mb-2">02 • Discussion Rooms</div>
              <h3 className="text-sm font-semibold text-slate-900">Group Size &amp; Time Limit</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Rooms require {policies.minRoomCapacity} to {policies.maxRoomCapacity} students for up to{' '}
                {policies.maxSlotDurationHours} hour
                {policies.maxSlotDurationHours === 1 ? '' : 's'} per booking, between{' '}
                {formatTime12h(policies.operatingHoursStart)} and{' '}
                {formatTime12h(policies.operatingHoursEnd)}.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-[#F7F7F8] border border-slate-200/80">
              <div className="text-xs font-semibold text-[#8B1515] mb-2">03 • Laptops</div>
              <h3 className="text-sm font-semibold text-slate-900">Return On Time</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Return borrowed laptops and their charger before the due time so library staff can check their condition for the next student.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/cjc-logo.png"
              alt="Cor Jesu College"
              width={20}
              height={20}
              className="w-5 h-5 object-contain"
            />
            <span>Cor Jesu College, Inc. • Learning Information &amp; Resource Center</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              Mon–Fri {formatTime12h(policies.operatingHoursStart)} –{' '}
              {formatTime12h(policies.operatingHoursEnd)}
            </span>
            <Link
              href="/login"
              className="text-slate-600 hover:text-[#8B1515] font-medium transition-colors"
            >
              Staff Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
