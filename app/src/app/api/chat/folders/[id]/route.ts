import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await req.json();

    const folder = await prisma.chatFolder.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.parentId !== undefined && { parentId: data.parentId }),
        ...(data.isExpanded !== undefined && { isExpanded: data.isExpanded }),
        ...(data.order !== undefined && { order: data.order }),
      },
    });

    return NextResponse.json(folder);
  } catch (error) {
    console.error('Folder update error:', error);
    return NextResponse.json({ error: 'Failed to update folder' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Move chats out of folder before deleting
    await prisma.chatSession.updateMany({
      where: { folderId: id },
      data: { folderId: null },
    });

    // Move child folders to parent
    const folder = await prisma.chatFolder.findUnique({ where: { id } });
    if (folder) {
      await prisma.chatFolder.updateMany({
        where: { parentId: id },
        data: { parentId: folder.parentId },
      });
    }

    await prisma.chatFolder.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Folder delete error:', error);
    return NextResponse.json({ error: 'Failed to delete folder' }, { status: 500 });
  }
}
