import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/**
 * GET /api/contacts/stats — Contact statistics
 * Returns counts: total, customers, suppliers, companies, persons
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const activeWhere = { active: true };

    const [total, customers, suppliers, companies, persons] = await Promise.all([
      prisma.contact.count({ where: activeWhere }),
      prisma.contact.count({ where: { ...activeWhere, isCustomer: true } }),
      prisma.contact.count({ where: { ...activeWhere, isSupplier: true } }),
      prisma.contact.count({ where: { ...activeWhere, isCompany: true } }),
      prisma.contact.count({ where: { ...activeWhere, isCompany: false } }),
    ]);

    return NextResponse.json({ total, customers, suppliers, companies, persons });
  } catch (error) {
    console.error('[CONTACTS_STATS]', error);
    return NextResponse.json({ error: 'Fout bij ophalen statistieken' }, { status: 500 });
  }
}
