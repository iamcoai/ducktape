import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CalendarEventCreateSchema } from '@/lib/validate';

/**
 * GET /api/calendar — List calendar events with optional date range filter
 * Query params: from (ISO date), to (ISO date)
 * Inspired by Odoo calendar.event list with date range filtering
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const where: Record<string, unknown> = {
      OR: [
        { userId: session.user.id },
        { attendees: { some: { userId: session.user.id } } },
      ],
    };

    // Date range filter (essential for calendar views)
    if (from || to) {
      where.AND = [];
      if (from) {
        (where.AND as Record<string, unknown>[]).push({ stop: { gte: new Date(from) } });
      }
      if (to) {
        (where.AND as Record<string, unknown>[]).push({ start: { lte: new Date(to) } });
      }
    }

    const events = await prisma.calendarEvent.findMany({
      where,
      include: {
        attendees: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        user: { select: { id: true, name: true, email: true, avatar: true } },
      },
      orderBy: { start: 'asc' },
    });

    return NextResponse.json(events);
  } catch (error) {
    console.error('[CALENDAR_GET]', error);
    return NextResponse.json(
      { error: 'Fout bij ophalen van agenda' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/calendar — Create a new calendar event
 * Follows Odoo calendar.event create pattern: creates event + attendees in one call
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(CalendarEventCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const { name, description, start, stop, allDay, location, privacy, status, showAs, color, recurrenceRule, attendees } = parsed.data;

    const event = await prisma.calendarEvent.create({
      data: {
        name,
        description: description ?? null,
        start: new Date(start),
        stop: new Date(stop),
        allDay: allDay ?? false,
        location: location ?? null,
        privacy: privacy ?? 'public',
        status: status ?? 'confirmed',
        showAs: showAs ?? 'busy',
        color: color ?? null,
        recurrenceRule: recurrenceRule ?? null,
        userId: session.user.id,
        // Create attendees inline (Odoo pattern: organizer is auto-accepted)
        attendees: {
          create: [
            // Organizer is always an attendee with status 'accepted'
            {
              email: session.user.email!,
              name: session.user.name ?? null,
              userId: session.user.id,
              status: 'accepted',
            },
            // Additional attendees from request
            ...(attendees ?? []).map((a) => ({
              email: a.email,
              name: a.name ?? null,
              status: 'needsAction' as const,
            })),
          ],
        },
      },
      include: {
        attendees: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        user: { select: { id: true, name: true, email: true, avatar: true } },
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    console.error('[CALENDAR_POST]', error);
    return NextResponse.json(
      { error: 'Fout bij aanmaken van afspraak' },
      { status: 500 }
    );
  }
}
