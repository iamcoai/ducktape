import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, ContactListCreateSchema } from '@/lib/validate';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const lists = await prisma.contactList.findMany({
      where: { userId: session.user.id },
      include: {
        _count: {
          select: {
            contacts: true,
            campaigns: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(lists);
  } catch (error) {
    console.error('[CONTACT_LISTS_GET]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen contactlijsten' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(ContactListCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { name, description } = parsed.data;

    const list = await prisma.contactList.create({
      data: {
        name,
        description: description ?? null,
        userId: session.user.id,
      },
      include: {
        _count: {
          select: {
            contacts: true,
            campaigns: true,
          },
        },
      },
    });

    return NextResponse.json(list, { status: 201 });
  } catch (error) {
    console.error('[CONTACT_LISTS_POST]', error);
    return NextResponse.json(
      { error: 'Fout bij aanmaken contactlijst' },
      { status: 500 }
    );
  }
}
