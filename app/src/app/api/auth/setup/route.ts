import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const setupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  // Rate limit: max 10 setup attempts per IP per hour
  const ip = getClientIp(req);
  const rl = checkRateLimit(`setup:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Te veel pogingen. Probeer het later opnieuw.' },
      { status: 429 }
    );
  }

  try {
    // Check if any user exists (setup should only work on first run)
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      return NextResponse.json(
        { error: 'Setup already completed' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation error', details: parsed.error.errors },
        { status: 400 }
      );
    }
    const { name, email, password } = parsed.data;

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'ADMIN',
        canAccessKnowledge: true,
      },
    });

    // Agents en projecten worden aangemaakt door de onboarding generate endpoint
    // (met branch-templates per branche). Setup maakt alleen de basis klaar.

    // Create default brand config
    await prisma.brandConfig.create({
      data: {
        companyName: 'COCREATORS',
        primaryColor: '#0066FF',
        secondaryColor: '#1A1A2E',
        toneOfVoice: 'Professioneel, innovatief en toegankelijk. Gebruik heldere taal die gebruikers versterkt.',
      },
    });

    // Departments + projecten worden aangemaakt door de unified onboarding
    // generate-workspace endpoint in Phase 5 (met branch-templates per branche).
    // Setup maakt alleen user + brand config.

    return NextResponse.json({
      success: true,
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('Setup error:', error);
    return NextResponse.json(
      { error: 'Setup failed' },
      { status: 500 }
    );
  }
}
