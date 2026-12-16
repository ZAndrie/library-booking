import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/backend/database/db';
import Laptop from '@/backend/models/Laptop';
import LaptopLoan from '@/backend/models/LaptopLoan';
import '@/backend/models/User';
import { getCurrentUser } from '@/backend/auth/jwt';

export async function getLaptops(req: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const condition = searchParams.get('condition');
    const search = searchParams.get('search');

    const filter: any = {};

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (condition && condition !== 'all') {
      filter.condition = condition;
    }

    if (search) {
      filter.$or = [
        { assetTag: { $regex: search.trim(), $options: 'i' } },
        { barcode: { $regex: search.trim(), $options: 'i' } },
        { brand: { $regex: search.trim(), $options: 'i' } },
        { model: { $regex: search.trim(), $options: 'i' } },
        { serialNumber: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const laptops = await Laptop.find(filter).sort({ assetTag: 1 }).lean();
    return NextResponse.json({ success: true, laptops });
  } catch (error: any) {
    console.warn('Laptops notice: MongoDB offline, returning dev store laptops');
    const { getDevLaptops } = await import('@/backend/database/devStore');
    return NextResponse.json({ success: true, laptops: getDevLaptops(), isDatabaseOffline: true });
  }
}

export async function createLaptop(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Access denied: Registering new laptop fleet inventory requires Administrator privileges.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      assetTag,
      barcode,
      serialNumber,
      brand,
      model,
      specs,
      status,
      condition,
      accessoriesIncluded,
      location,
      notes,
    } = body;

    if (!assetTag || !serialNumber || !brand || !model || !specs) {
      return NextResponse.json(
        { error: 'Asset Tag, Serial Number, Brand, Model, and Specs are required.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const existingTag = await Laptop.findOne({ assetTag: assetTag.toUpperCase().trim() });
    if (existingTag) {
      return NextResponse.json(
        { error: `A laptop with Asset Tag ${assetTag} already exists.` },
        { status: 400 }
      );
    }

    const existingSerial = await Laptop.findOne({ serialNumber: serialNumber.toUpperCase().trim() });
    if (existingSerial) {
      return NextResponse.json(
        { error: `A laptop with Serial Number ${serialNumber} already exists.` },
        { status: 400 }
      );
    }

    const laptop = await Laptop.create({
      assetTag: assetTag.toUpperCase().trim(),
      barcode: barcode ? String(barcode).toUpperCase().trim() : assetTag.toUpperCase().trim(),
      serialNumber: serialNumber.toUpperCase().trim(),
      brand: brand.trim(),
      model: model.trim(),
      specs: specs.trim(),
      status: status || 'available',
      condition: condition || 'excellent',
      accessoriesIncluded: Array.isArray(accessoriesIncluded) ? accessoriesIncluded : [],
      location: location ? location.trim() : 'Front Desk Cabinet A',
      notes: notes || '',
    });

    return NextResponse.json({ success: true, laptop }, { status: 201 });
  } catch (error: any) {
    console.error('Create laptop error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to add laptop' },
      { status: 500 }
    );
  }
}

export async function getLaptopById(id: string) {
  try {
    await connectToDatabase();
    const laptop = await Laptop.findById(id);
    if (!laptop) {
      return NextResponse.json({ error: 'Laptop not found' }, { status: 404 });
    }

    const loans = await LaptopLoan.find({ laptopId: id })
      .sort({ borrowedAt: -1 })
      .limit(10)
      .populate('staffIssuerId', 'name')
      .populate('staffReceiverId', 'name');

    return NextResponse.json({ success: true, laptop, loanHistory: loans });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function updateLaptop(id: string, req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // If updating hardware specs or tags (more than status/condition), require admin
    const isOnlyStatusOrCondition = Object.keys(body).every(k => k === 'status' || k === 'condition' || k === 'notes');
    if (!isOnlyStatusOrCondition && user.role !== 'admin' && user.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Access denied: Modifying hardware asset tags, specifications, or serial numbers requires Administrator privileges.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const updatePayload: Record<string, any> = {};
    if (body.assetTag !== undefined) {
      const normalizedTag = String(body.assetTag).toUpperCase().trim();
      const duplicateTag = await Laptop.findOne({ _id: { $ne: id }, assetTag: normalizedTag });
      if (duplicateTag) {
        return NextResponse.json(
          { error: `A laptop with Asset Tag ${normalizedTag} already exists.` },
          { status: 400 }
        );
      }
      updatePayload.assetTag = normalizedTag;
    }
    if (body.barcode !== undefined) {
      updatePayload.barcode = String(body.barcode).toUpperCase().trim();
    }
    if (body.serialNumber !== undefined) {
      const normalizedSerial = String(body.serialNumber).toUpperCase().trim();
      const duplicateSerial = await Laptop.findOne({ _id: { $ne: id }, serialNumber: normalizedSerial });
      if (duplicateSerial) {
        return NextResponse.json(
          { error: `A laptop with Serial Number ${normalizedSerial} already exists.` },
          { status: 400 }
        );
      }
      updatePayload.serialNumber = normalizedSerial;
    }
    if (body.brand !== undefined) updatePayload.brand = String(body.brand).trim();
    if (body.model !== undefined) updatePayload.model = String(body.model).trim();
    if (body.specs !== undefined) updatePayload.specs = String(body.specs).trim();
    if (body.condition !== undefined) updatePayload.condition = body.condition;
    if (body.location !== undefined) updatePayload.location = String(body.location).trim();
    if (body.accessoriesIncluded !== undefined) {
      updatePayload.accessoriesIncluded = Array.isArray(body.accessoriesIncluded)
        ? body.accessoriesIncluded
        : [];
    }
    if (body.notes !== undefined) updatePayload.notes = String(body.notes);
    if (body.status !== undefined) updatePayload.status = body.status;

    const laptop = await Laptop.findByIdAndUpdate(id, updatePayload, {
      new: true,
      runValidators: true,
    });

    if (!laptop) {
      return NextResponse.json({ error: 'Laptop not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, laptop });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function deleteLaptop(id: string) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Access denied: Decommissioning and permanently deleting laptops from inventory is restricted to Super Administrators only.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const laptop = await Laptop.findById(id);
    if (!laptop) {
      return NextResponse.json({ error: 'Laptop not found' }, { status: 404 });
    }

    if (laptop.status === 'borrowed') {
      return NextResponse.json(
        { error: 'Cannot delete a laptop that is currently out on loan. Return it first.' },
        { status: 400 }
      );
    }

    await Laptop.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Laptop deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
