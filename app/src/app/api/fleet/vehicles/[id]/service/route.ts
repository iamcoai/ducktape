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
    const logs = await prisma.vehicleLogService.findMany({
      where: { vehicleId: id },
      orderBy: { date: 'desc' },
    });

    return NextResponse.json(logs);
  } catch (error) {
    console.error('[fleet/vehicles/[id]/service] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}

export async function POST(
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
    const { serviceType, description, cost, vendor, mileage, date } = body;

    if (!serviceType) {
      return NextResponse.json({ error: 'Servicetype is verplicht' }, { status: 400 });
    }

    const log = await prisma.vehicleLogService.create({
      data: {
        vehicleId: id,
        serviceType,
        description: description || null,
        cost: cost || 0,
        vendor: vendor || null,
        mileage: mileage ? parseInt(mileage, 10) : null,
        date: date ? new Date(date) : new Date(),
        userId: session.user.id,
      },
    });

    // Update vehicle mileage if provided
    if (mileage) {
      await prisma.vehicle.update({
        where: { id },
        data: { mileage: parseInt(mileage, 10) },
      });
    }

    return NextResponse.json(log, { status: 201 });
  } catch (error) {
    console.error('[fleet/vehicles/[id]/service] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
