import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { readIssueAttachment } from '@/lib/issue-attachments';

export const runtime = 'nodejs';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const attachment = await prisma.issueAttachment.findUnique({ where: { id } });
  if (!attachment) return NextResponse.json({ error: 'Attachment not found' }, { status: 404 });

  try {
    const buffer = await readIssueAttachment(attachment.objectKey);
    const filename = (attachment.originalFilename ?? 'attachment').replaceAll('"', '');

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': attachment.contentType || 'application/octet-stream',
        'Content-Length': String(attachment.byteSize ?? buffer.byteLength),
        'Cache-Control': 'private, max-age=60',
        'Content-Disposition': `inline; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('[attachment content] Failed to read attachment', error);
    return NextResponse.json({ error: 'Attachment content not found' }, { status: 404 });
  }
}
