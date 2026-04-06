import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CalendarEventUpdateSchema } from '@/lib/validate';

/**
 * GET /api/calendar/[id] — Get a single calendar event
 */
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

    const event = await prisma.calendarEvent.findFirst({
      where: {
        id,
        OR: [
          { userId: session.user.id },
          { attendees: { some: { userId: session.user.id } } },
        ],
      },
      include: {
        attendees: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        user: { select: { id: true, name: true, email: true, avatar: true } },
      },
    });

    if (!event) {
      return NextResponse.json({ error: 'Afspraak niet gevonden' }, { status: 404 });
    }

    return NextResponse.json(event);
  } catch (error) {
    console.error('[CALENDAR_EVENT_GET]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen van afspraak' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/calendar/[id] — Update a calendar event
 * Only the organizer can update the event (Odoo: user_id check)
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Verify ownership (only organizer can edit)
    const existing = await prisma.calendarEvent.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Afspraak niet gevonden' }, { status: 404 });
    }

    const parsed = parseBody(CalendarEventUpdateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { name, description, start, stop, allDay, location, privacy, status, showAs, color, recurrenceRule, attendees } = parsed.data;

    // Build update data
    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (start !== undefined) updateData.start = new Date(start);
    if (stop !== undefined) updateData.stop = new Date(stop);
    if (allDay !== undefined) updateData.allDay = allDay;
    if (location !== undefined) updateData.location = location;
    if (privacy !== undefined) updateData.privacy = privacy;
    if (status !== undefined) updateData.status = status;
    if (showAs !== undefined) updateData.showAs = showAs;
    if (color !== undefined) updateData.color = color;
    if (recurrenceRule !== undefined) updateData.recurrenceRule = recurrenceRule;

    // If attendees array is provided, replace all non-organizer attendees
    if (attendees !== undefined) {
      // Delete existing non-organizer attendees
      await prisma.calendarAttendee.deleteMany({
        where: { eventId: id, NOT: { userId: session.user.id } },
      });

      // Create new attendees
      if (attendees.length > 0) {
        await prisma.calendarAttendee.createMany({
          data: attendees.map((a) => ({
            eventId: id,
            email: a.email,
            name: a.name ?? null,
            status: 'needsAction',
          })),
        });
      }
    }

    const event = await prisma.calendarEvent.update({
      where: { id },
      data: updateData,
      include: {
        attendees: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        user: { select: { id: true, name: true, email: true, avatar: true } },
      },
    });

    return NextResponse.json(event);
  } catch (error) {
    console.error('[CALENDAR_EVENT_PATCH]', error);
    return NextResponse.json(
      { error: 'Fout bij bijwerken van afspraak' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/calendar/[id] — Delete a calendar event
 * Only the organizer can delete (Odoo: unlink access check)
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Verify ownership
    const existing = await prisma.calendarEvent.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Afspraak niet gevonden' }, { status: 404 });
    }

    // Cascade delete handles attendees
    await prisma.calendarEvent.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[CALENDAR_EVENT_DELETE]', error);
    return NextResponse.json(
      { error: 'Fout bij verwijderen van afspraak' },
      { status: 500 }
    );
  }
}
