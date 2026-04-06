import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/* ------------------------------------------------------------------ */
/*  GET  /api/invoices/stats — invoice statistics                     */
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

    // Total outstanding (posted, not paid)
    const outstandingInvoices = await prisma.invoice.findMany({
      where: { ...userFilter, status: 'posted' },
      include: { payments: { where: { status: 'confirmed' } } },
    });

    const totalOutstanding = outstandingInvoices.reduce((sum, inv) => {
      const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
      return sum + (inv.amountTotal - paid);
    }, 0);

    // Total paid this month
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const paidThisMonth = await prisma.payment.aggregate({
      where: {
        status: 'confirmed',
        date: { gte: firstOfMonth },
        invoice: userFilter,
      },
      _sum: { amount: true },
    });

    // Overdue count (posted + due date in the past)
    const overdueCount = await prisma.invoice.count({
      where: {
        ...userFilter,
        status: 'posted',
        dueDate: { lt: now },
      },
    });

    // Total invoices count by status
    const totalDraft = await prisma.invoice.count({
      where: { ...userFilter, status: 'draft' },
    });
    const totalPosted = await prisma.invoice.count({
      where: { ...userFilter, status: 'posted' },
    });
    const totalPaid = await prisma.invoice.count({
      where: { ...userFilter, status: 'paid' },
    });

    return NextResponse.json({
      totalOutstanding: Math.round(totalOutstanding * 100) / 100,
      paidThisMonth: Math.round((paidThisMonth._sum.amount || 0) * 100) / 100,
      overdueCount,
      totalDraft,
      totalPosted,
      totalPaid,
    });
  } catch (error) {
    console.error('GET /api/invoices/stats error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
