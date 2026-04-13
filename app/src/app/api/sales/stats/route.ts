import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/sales/stats — sales statistics                          */
/*  Sales report aggregations                                         */
/* ------------------------------------------------------------------ */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userFilter = session.user.role !== 'ADMIN'
      ? { userId: session.user.id }
      : {};

    // Total orders count
    const totalOrders = await prisma.saleOrder.count({ where: userFilter });

    // Confirmed/done revenue
    const confirmedOrders = await prisma.saleOrder.aggregate({
      where: { ...userFilter, status: { in: ['confirmed', 'done'] } },
      _sum: { amountTotal: true },
      _count: true,
    });

    // Draft (quotation) count + value
    const draftOrders = await prisma.saleOrder.aggregate({
      where: { ...userFilter, status: { in: ['draft', 'sent'] } },
      _sum: { amountTotal: true },
      _count: true,
    });

    // This month revenue (confirmed/done orders from this month)
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const thisMonthRevenue = await prisma.saleOrder.aggregate({
      where: {
        ...userFilter,
        status: { in: ['confirmed', 'done'] },
        dateOrder: { gte: firstOfMonth },
      },
      _sum: { amountTotal: true },
    });

    return NextResponse.json({
      totalOrders,
      confirmedCount: confirmedOrders._count,
      confirmedRevenue: Math.round((confirmedOrders._sum.amountTotal || 0) * 100) / 100,
      quotationCount: draftOrders._count,
      quotationValue: Math.round((draftOrders._sum.amountTotal || 0) * 100) / 100,
      thisMonthRevenue: Math.round((thisMonthRevenue._sum.amountTotal || 0) * 100) / 100,
    });
  } catch (error) {
    console.error('GET /api/sales/stats error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
