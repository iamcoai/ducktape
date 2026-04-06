import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const vehicles = await prisma.vehicle.findMany({
      where: { userId: session.user.id },
      include: {
        _count: { select: { fuelLogs: true, serviceLogs: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json(vehicles);
  } catch (error) {
    console.error('[fleet/vehicles] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { brand, model, licensePlate, year, fuelType, mileage, driverName, acquisitionDate, notes } = body;

    if (!brand || !model) {
      return NextResponse.json({ error: 'Merk en model zijn verplicht' }, { status: 400 });
    }

    const name = `${brand} ${model}${licensePlate ? ` / ${licensePlate}` : ''}`;

    const vehicle = await prisma.vehicle.create({
      data: {
        name,
        brand,
        model,
        licensePlate: licensePlate || null,
        year: year ? parseInt(year, 10) : null,
        fuelType: fuelType || 'diesel',
        mileage: mileage || 0,
        driverName: driverName || null,
        acquisitionDate: acquisitionDate ? new Date(acquisitionDate) : null,
        notes: notes || null,
        userId: session.user.id,
      },
    });

    return NextResponse.json(vehicle, { status: 201 });
  } catch (error) {
    console.error('[fleet/vehicles] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
