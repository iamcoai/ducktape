import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const versions = await prisma.documentVersion.findMany({
      where: { knowledgeFileId: id },
      include: {
        editedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { version: 'desc' },
    });

    return NextResponse.json(versions);
  } catch (error) {
    console.error('Versions GET error:', error);
    return NextResponse.json({ error: 'Failed to load versions' }, { status: 500 });
  }
}
