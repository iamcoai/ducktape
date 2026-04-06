import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/inventory/stats — dashboard stats                       */
/* ------------------------------------------------------------------ */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Total active products
    const totalProducts = await prisma.inventoryProduct.count({
      where: { isActive: true },
    });

    // Total stock value (sum of quantity * costPrice)
    const products = await prisma.inventoryProduct.findMany({
      where: { isActive: true },
      select: { quantity: true, costPrice: true, minStock: true },
    });

    const totalStockValue = products.reduce((sum, p) => sum + p.quantity * p.costPrice, 0);

    // Low stock alerts (quantity <= minStock AND minStock > 0)
    const lowStockCount = products.filter((p) => p.quantity <= p.minStock && p.minStock > 0).length;

    // Moves today
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const movesToday = await prisma.stockMove.count({
      where: {
        date: { gte: todayStart, lte: todayEnd },
        status: 'done',
      },
    });

    // Total locations
    const totalLocations = await prisma.stockLocation.count();

    // Moves this week
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1); // Monday
    weekStart.setHours(0, 0, 0, 0);

    const movesThisWeek = await prisma.stockMove.count({
      where: {
        date: { gte: weekStart },
        status: 'done',
      },
    });

    return NextResponse.json({
      totalProducts,
      totalStockValue: Math.round(totalStockValue * 100) / 100,
      lowStockCount,
      movesToday,
      totalLocations,
      movesThisWeek,
    });
  } catch (error) {
    console.error('GET /api/inventory/stats error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
