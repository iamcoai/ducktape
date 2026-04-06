import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CalendarRespondSchema } from '@/lib/validate';

/**
 * POST /api/calendar/[id]/respond — Accept, decline, or mark tentative for an invitation
 * Maps to Odoo calendar.attendee do_accept / do_decline / do_tentative
 */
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

    const parsed = parseBody(CalendarRespondSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { status } = parsed.data;

    // Find the attendee record for this user on this event
    const attendee = await prisma.calendarAttendee.findFirst({
      where: {
        eventId: id,
        OR: [
          { userId: session.user.id },
          { email: session.user.email! },
        ],
      },
    });

    if (!attendee) {
      return NextResponse.json(
        { error: 'Je bent geen deelnemer van deze afspraak' },
        { status: 404 }
      );
    }

    const updated = await prisma.calendarAttendee.update({
      where: { id: attendee.id },
      data: { status },
      include: {
        event: {
          include: {
            attendees: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
            user: { select: { id: true, name: true, email: true, avatar: true } },
          },
        },
      },
    });

    return NextResponse.json(updated.event);
  } catch (error) {
    console.error('[CALENDAR_RESPOND_POST]', error);
    return NextResponse.json(
      { error: 'Fout bij reageren op uitnodiging' },
      { status: 500 }
    );
  }
}
