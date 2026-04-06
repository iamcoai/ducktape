import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, EmailContactCreateSchema } from '@/lib/validate';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const listId = searchParams.get('listId');

    // Build filter: only contacts in lists owned by this user
    const where: Record<string, unknown> = {
      list: { userId: session.user.id },
    };

    if (listId) {
      where.listId = listId;
    }

    const contacts = await prisma.emailContact.findMany({
      where,
      include: {
        list: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(contacts);
  } catch (error) {
    console.error('[EMAIL_CONTACTS_GET]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen contacten' },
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

    const parsed = parseBody(EmailContactCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { email, name, listId } = parsed.data;

    // Verify list belongs to user
    const list = await prisma.contactList.findFirst({
      where: { id: listId, userId: session.user.id },
    });

    if (!list) {
      return NextResponse.json(
        { error: 'Contactlijst niet gevonden' },
        { status: 404 }
      );
    }

    // Check for duplicate email in this list
    const existing = await prisma.emailContact.findUnique({
      where: { email_listId: { email, listId } },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Dit e-mailadres staat al in deze lijst' },
        { status: 409 }
      );
    }

    const contact = await prisma.emailContact.create({
      data: {
        email,
        name: name ?? null,
        listId,
      },
      include: {
        list: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(contact, { status: 201 });
  } catch (error) {
    console.error('[EMAIL_CONTACTS_POST]', error);
    return NextResponse.json(
      { error: 'Fout bij toevoegen contact' },
      { status: 500 }
    );
  }
}
