import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        fuelLogs: { orderBy: { date: 'desc' }, take: 20 },
        serviceLogs: { orderBy: { date: 'desc' }, take: 20 },
      },
    });

    if (!vehicle) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    return NextResponse.json(vehicle);
  } catch (error) {
    console.error('[fleet/vehicles/[id]] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { brand, model: vehicleModel, licensePlate, year, fuelType, mileage, status, driverName, acquisitionDate, notes } = body;

    const updateData: Record<string, unknown> = {};
    if (brand !== undefined) updateData.brand = brand;
    if (vehicleModel !== undefined) updateData.model = vehicleModel;
    if (licensePlate !== undefined) updateData.licensePlate = licensePlate;
    if (year !== undefined) updateData.year = year ? parseInt(year, 10) : null;
    if (fuelType !== undefined) updateData.fuelType = fuelType;
    if (mileage !== undefined) updateData.mileage = mileage;
    if (status !== undefined) updateData.status = status;
    if (driverName !== undefined) updateData.driverName = driverName;
    if (acquisitionDate !== undefined) updateData.acquisitionDate = acquisitionDate ? new Date(acquisitionDate) : null;
    if (notes !== undefined) updateData.notes = notes;

    // Regenerate name if brand/model/plate changed
    if (brand !== undefined || vehicleModel !== undefined || licensePlate !== undefined) {
      const existing = await prisma.vehicle.findUnique({ where: { id } });
      if (existing) {
        const b = brand ?? existing.brand;
        const m = vehicleModel ?? existing.model;
        const p = licensePlate ?? existing.licensePlate;
        updateData.name = `${b} ${m}${p ? ` / ${p}` : ''}`;
      }
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(vehicle);
  } catch (error) {
    console.error('[fleet/vehicles/[id]] PATCH error:', error);
    return NextResponse.json({ error: 'Bijwerken mislukt' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await prisma.vehicle.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[fleet/vehicles/[id]] DELETE error:', error);
    return NextResponse.json({ error: 'Verwijderen mislukt' }, { status: 500 });
  }
}
