import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { deleteIssueAttachment } from '@/lib/issue-attachments';

export const runtime = 'nodejs';

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const attachment = await prisma.issueAttachment.findUnique({ where: { id } });
  if (!attachment) return NextResponse.json({ error: 'Attachment not found' }, { status: 404 });

  try {
    await deleteIssueAttachment(attachment.objectKey);
  } catch (error) {
    console.warn('[attachment delete] Failed to remove file', error);
  }

  await prisma.issueAttachment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
