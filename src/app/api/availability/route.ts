import { NextResponse } from 'next/server';
import connectToDatabase from '@/backend/database/db';
import Room from '@/backend/models/Room';
import RoomBooking from '@/backend/models/RoomBooking';
import Laptop from '@/backend/models/Laptop';
import LaptopLoan from '@/backend/models/LaptopLoan';
import { getEffectiveSystemSettings } from '@/backend/models/Setting';
import {
  formatTime12h,
  getManilaDateString,
  getManilaTimeHHMM,
  resolveServiceHoursForDate,
} from '@/lib/policyUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function computeRoomTiming(
  roomBookings: Array<{ startTime: Date | string; endTime: Date | string }>,
  now: Date,
  operatingHoursStart: string,
  operatingHoursEnd: string
) {
  const nowMs = now.getTime();
  const sorted = [...roomBookings]
    .map((b) => ({
      start: new Date(b.startTime).getTime(),
      end: new Date(b.endTime).getTime(),
    }))
    .filter((b) => !isNaN(b.start) && !isNaN(b.end))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const currentBooking = sorted.find((b) => b.start <= nowMs && b.end > nowMs);
  const todayManila = getManilaDateString(now);

  if (currentBooking) {
    let freeMs = currentBooking.end;
    for (const b of sorted) {
      if (b.start <= freeMs && b.end > freeMs) {
        freeMs = b.end;
      }
    }

    const freeDate = new Date(freeMs);
    const freeDateStr = getManilaDateString(freeDate);
    const freeHHMM = getManilaTimeHHMM(freeDate);

    let nextAvailableLabel = `Next available at ${formatTime12h(freeHHMM)}`;
    if (freeDateStr !== todayManila) {
      const dateLabel = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
      }).format(freeDate);
      nextAvailableLabel = `Next available ${dateLabel} at ${formatTime12h(freeHHMM)}`;
    } else if (
      operatingHoursStart &&
      operatingHoursEnd &&
      operatingHoursStart < operatingHoursEnd &&
      freeHHMM >= operatingHoursEnd
    ) {
      nextAvailableLabel = `Booked until closing (${formatTime12h(operatingHoursEnd)})`;
    }

    return {
      isOccupied: true,
      nextAvailableAt: freeDate.toISOString(),
      nextAvailableLabel,
    };
  }

  const upcomingToday = sorted.find(
    (b) => b.start > nowMs && getManilaDateString(new Date(b.start)) === todayManila
  );

  return {
    isOccupied: false,
    nextAvailableAt: null,
    nextAvailableLabel: upcomingToday
      ? `Next booking at ${formatTime12h(getManilaTimeHHMM(new Date(upcomingToday.start)))}`
      : null,
  };
}

function computeLaptopNextAvailable(dueAt: Date | string | undefined, now: Date): string {
  if (!dueAt) return 'Check desk for return time';
  const due = new Date(dueAt);
  if (isNaN(due.getTime())) return 'Check desk for return time';

  if (due.getTime() <= now.getTime()) {
    return 'Due back soon (return pending)';
  }

  const todayManila = getManilaDateString(now);
  const dueDateStr = getManilaDateString(due);
  const dueTimeStr = formatTime12h(getManilaTimeHHMM(due));

  if (dueDateStr === todayManila) {
    return `Next available around ${dueTimeStr}`;
  }

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
  }).format(due);
  return `Next available ${dateLabel} around ${dueTimeStr}`;
}

export async function GET() {
  try {
    await connectToDatabase();

    const now = new Date();
    const [settings, rooms, activeBookings, laptops, activeLoans] = await Promise.all([
      getEffectiveSystemSettings(),
      Room.find().sort({ roomNumber: 1 }).lean(),
      RoomBooking.find({
        status: 'active',
        endTime: { $gte: now },
      })
        .select('roomId startTime endTime')
        .sort({ startTime: 1 })
        .lean(),
      Laptop.find().sort({ assetTag: 1 }).lean(),
      LaptopLoan.find({ status: 'active' })
        .select('laptopId dueAt')
        .sort({ dueAt: 1 })
        .lean(),
    ]);

    const bookingsByRoom = new Map<string, any[]>();
    for (const b of activeBookings as any[]) {
      const rid = b.roomId?.toString();
      if (!rid) continue;
      if (!bookingsByRoom.has(rid)) bookingsByRoom.set(rid, []);
      bookingsByRoom.get(rid)!.push(b);
    }

    const activeLoanByLaptop = new Map<string, any>();
    for (const loan of activeLoans as any[]) {
      const lid = loan.laptopId?.toString();
      if (lid && !activeLoanByLaptop.has(lid)) {
        activeLoanByLaptop.set(lid, loan);
      }
    }

    const todaySchedule = resolveServiceHoursForDate(now, settings);

    const mappedRooms = rooms.map((room: any) => {
      const roomIdStr = room._id.toString();
      const timing = computeRoomTiming(
        bookingsByRoom.get(roomIdStr) || [],
        now,
        todaySchedule.isOpen ? todaySchedule.openTime : settings.operatingHoursStart,
        todaySchedule.isOpen ? todaySchedule.closeTime : settings.operatingHoursEnd
      );
      const isUnderMaintenance = room.status === 'maintenance';
      const isClosed = room.status === 'closed';

      let availabilityState: 'available' | 'occupied' | 'maintenance' | 'closed' = 'available';
      let statusLabel = 'Available now';
      let isAvailable = true;

      if (isUnderMaintenance) {
        availabilityState = 'maintenance';
        statusLabel = 'Under maintenance';
        isAvailable = false;
      } else if (isClosed) {
        availabilityState = 'closed';
        statusLabel = 'Temporarily closed';
        isAvailable = false;
      } else if (timing.isOccupied) {
        availabilityState = 'occupied';
        statusLabel = 'In use';
        isAvailable = false;
      }

      const roomCap = room.capacity || settings.maxRoomCapacity;

      return {
        _id: roomIdStr,
        name: room.name,
        roomNumber: room.roomNumber,
        capacity: roomCap,
        minCapacity: settings.minRoomCapacity,
        maxCapacity: roomCap,
        capacityText:
          settings.minRoomCapacity >= roomCap
            ? `${roomCap} students`
            : `${settings.minRoomCapacity} to ${roomCap} students`,
        facilities:
          Array.isArray(room.facilities) && room.facilities.length > 0
            ? room.facilities
            : ['Tables and Chairs'],
        location: room.location || '2nd Floor, Norbert Building',
        notes: room.notes || '',
        status: room.status,
        isAvailable,
        availabilityState,
        statusLabel,
        nextAvailableAt: isAvailable || isUnderMaintenance || isClosed ? null : timing.nextAvailableAt,
        nextAvailableLabel:
          isUnderMaintenance || isClosed ? null : timing.nextAvailableLabel,
      };
    });

    const mappedLaptops = laptops.map((laptop: any) => {
      const laptopIdStr = laptop._id.toString();
      const isAvailable = laptop.status === 'available';
      const activeLoan = activeLoanByLaptop.get(laptopIdStr);

      let statusLabel = 'Available now';
      let nextAvailableAt: string | null = null;
      let nextAvailableLabel: string | null = null;

      if (laptop.status === 'borrowed') {
        statusLabel = 'Currently borrowed';
        nextAvailableAt = activeLoan?.dueAt ? new Date(activeLoan.dueAt).toISOString() : null;
        nextAvailableLabel = computeLaptopNextAvailable(activeLoan?.dueAt, now);
      } else if (laptop.status === 'under_maintenance') {
        statusLabel = 'Under maintenance';
      } else if (laptop.status === 'decommissioned') {
        statusLabel = 'Retired';
      }

      return {
        _id: laptopIdStr,
        assetTag: laptop.assetTag,
        brand: laptop.brand,
        model: laptop.model,
        specs: laptop.specs,
        condition: laptop.condition,
        status: laptop.status,
        isAvailable,
        statusLabel,
        nextAvailableAt,
        nextAvailableLabel,
        location: laptop.location,
        accessoriesIncluded: laptop.accessoriesIncluded || [],
      };
    });

    const counts = {
      totalRooms: mappedRooms.length,
      availableRooms: mappedRooms.filter((r) => r.isAvailable).length,
      occupiedRooms: mappedRooms.filter((r) => r.availabilityState === 'occupied').length,
      maintenanceRooms: mappedRooms.filter((r) => r.availabilityState === 'maintenance').length,
      totalLaptops: mappedLaptops.length,
      availableLaptops: mappedLaptops.filter((l) => l.isAvailable).length,
      borrowedLaptops: mappedLaptops.filter((l) => l.status === 'borrowed').length,
    };

    return NextResponse.json({
      success: true,
      data: {
        rooms: mappedRooms,
        laptops: mappedLaptops,
        counts,
        settings,
      },
    });
  } catch (error: any) {
    console.warn('Availability API fallback to devStore:', error.message);
    const { getDevRooms, getDevLaptops, getDevBookings, getDevLoans } = await import(
      '@/backend/database/devStore'
    );

    const now = new Date();
    const devRooms = getDevRooms();
    const devBookings = getDevBookings();
    const devLaptops = getDevLaptops();
    const devLoans = getDevLoans('active');

    const bookingsByRoom = new Map<string, any[]>();
    for (const b of devBookings) {
      if (b.status !== 'active') continue;
      const rid = typeof b.roomId === 'string' ? b.roomId : b.roomId._id;
      if (!bookingsByRoom.has(rid)) bookingsByRoom.set(rid, []);
      bookingsByRoom.get(rid)!.push(b);
    }

    const activeLoanByLaptop = new Map<string, any>();
    for (const loan of devLoans) {
      const lid = typeof loan.laptopId === 'string' ? loan.laptopId : loan.laptopId?._id;
      if (lid && !activeLoanByLaptop.has(lid)) {
        activeLoanByLaptop.set(lid, loan);
      }
    }

    const mappedRooms = devRooms.map((room) => {
      const timing = computeRoomTiming(bookingsByRoom.get(room._id) || [], now, '08:00', '17:00');
      const isUnderMaintenance = room.status === 'maintenance';
      const isClosed = room.status === 'closed';

      let availabilityState: 'available' | 'occupied' | 'maintenance' | 'closed' = 'available';
      let statusLabel = 'Available now';
      let isAvailable = true;

      if (isUnderMaintenance) {
        availabilityState = 'maintenance';
        statusLabel = 'Under maintenance';
        isAvailable = false;
      } else if (isClosed) {
        availabilityState = 'closed';
        statusLabel = 'Temporarily closed';
        isAvailable = false;
      } else if (timing.isOccupied) {
        availabilityState = 'occupied';
        statusLabel = 'In use';
        isAvailable = false;
      }

      return {
        _id: room._id,
        name: room.name,
        roomNumber: room.roomNumber,
        capacity: 15,
        minCapacity: 3,
        maxCapacity: 15,
        capacityText: '3 to 15 students',
        facilities: ['Tables and Chairs'],
        location: room.location || '2nd Floor, Norbert Building',
        notes: room.notes || '',
        status: room.status,
        isAvailable,
        availabilityState,
        statusLabel,
        nextAvailableAt: isAvailable || isUnderMaintenance || isClosed ? null : timing.nextAvailableAt,
        nextAvailableLabel:
          isUnderMaintenance || isClosed ? null : timing.nextAvailableLabel,
      };
    });

    const mappedLaptops = devLaptops.map((laptop) => {
      const isAvailable = laptop.status === 'available';
      const activeLoan = activeLoanByLaptop.get(laptop._id);

      let statusLabel = 'Available now';
      let nextAvailableAt: string | null = null;
      let nextAvailableLabel: string | null = null;

      if (laptop.status === 'borrowed') {
        statusLabel = 'Currently borrowed';
        nextAvailableAt = activeLoan?.dueAt ? new Date(activeLoan.dueAt).toISOString() : null;
        nextAvailableLabel = computeLaptopNextAvailable(activeLoan?.dueAt, now);
      } else if (laptop.status === 'under_maintenance') {
        statusLabel = 'Under maintenance';
      } else if (laptop.status === 'decommissioned') {
        statusLabel = 'Retired';
      }

      return {
        _id: laptop._id,
        assetTag: laptop.assetTag,
        brand: laptop.brand,
        model: laptop.model,
        specs: laptop.specs,
        condition: laptop.condition,
        status: laptop.status,
        isAvailable,
        statusLabel,
        nextAvailableAt,
        nextAvailableLabel,
        location: laptop.location,
        accessoriesIncluded: laptop.accessoriesIncluded || [],
      };
    });

    const counts = {
      totalRooms: mappedRooms.length,
      availableRooms: mappedRooms.filter((r) => r.isAvailable).length,
      occupiedRooms: mappedRooms.filter((r) => r.availabilityState === 'occupied').length,
      maintenanceRooms: mappedRooms.filter((r) => r.availabilityState === 'maintenance').length,
      totalLaptops: mappedLaptops.length,
      availableLaptops: mappedLaptops.filter((l) => l.isAvailable).length,
      borrowedLaptops: mappedLaptops.filter((l) => l.status === 'borrowed').length,
    };

    return NextResponse.json({
      success: true,
      data: {
        rooms: mappedRooms,
        laptops: mappedLaptops,
        counts,
      },
      isDevFallback: true,
    });
  }
}
