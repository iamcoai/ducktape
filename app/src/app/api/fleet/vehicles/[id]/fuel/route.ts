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
    const logs = await prisma.vehicleLogFuel.findMany({
      where: { vehicleId: id },
      orderBy: { date: 'desc' },
    });

    return NextResponse.json(logs);
  } catch (error) {
    console.error('[fleet/vehicles/[id]/fuel] GET error:', error);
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
    const { fuelQuantity, pricePerUnit, mileage, date } = body;

    if (!fuelQuantity || fuelQuantity <= 0) {
      return NextResponse.json({ error: 'Hoeveelheid is verplicht' }, { status: 400 });
    }

    const totalCost = Math.round((fuelQuantity * (pricePerUnit || 0)) * 100) / 100;

    const log = await prisma.vehicleLogFuel.create({
      data: {
        vehicleId: id,
        fuelQuantity,
        pricePerUnit: pricePerUnit || 0,
        totalCost,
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
    console.error('[fleet/vehicles/[id]/fuel] POST error:', error);
    return NextResponse.json({ error: 'Aanmaken mislukt' }, { status: 500 });
  }
}
