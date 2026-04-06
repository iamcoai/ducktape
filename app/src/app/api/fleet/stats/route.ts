import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [totalVehicles, activeVehicles, fuelCosts, serviceCosts] = await Promise.all([
      prisma.vehicle.count({ where: { userId: session.user.id } }),
      prisma.vehicle.count({ where: { userId: session.user.id, status: 'active' } }),
      prisma.vehicleLogFuel.aggregate({
        where: { userId: session.user.id },
        _sum: { totalCost: true },
      }),
      prisma.vehicleLogService.aggregate({
        where: { userId: session.user.id },
        _sum: { cost: true },
      }),
    ]);

    return NextResponse.json({
      totalVehicles,
      activeVehicles,
      totalFuelCost: fuelCosts._sum.totalCost || 0,
      totalServiceCost: serviceCosts._sum.cost || 0,
      totalCost: (fuelCosts._sum.totalCost || 0) + (serviceCosts._sum.cost || 0),
    });
  } catch (error) {
    console.error('[fleet/stats] GET error:', error);
    return NextResponse.json({ error: 'Ophalen mislukt' }, { status: 500 });
  }
}
