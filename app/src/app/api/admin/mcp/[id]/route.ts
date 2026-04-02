/**
 * /api/admin/mcp/[id] — MCP Server operations
 *
 * PATCH  → update server
 * DELETE → delete server
 */

import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.transport !== undefined) data.transport = body.transport;
  if (body.command !== undefined) data.command = body.command;
  if (body.args !== undefined) data.args = JSON.stringify(body.args);
  if (body.env !== undefined) data.env = JSON.stringify(body.env);
  if (body.url !== undefined) data.url = body.url;
  if (body.headers !== undefined) data.headers = JSON.stringify(body.headers);
  if (body.isEnabled !== undefined) data.isEnabled = body.isEnabled;

  const server = await prisma.mcpServer.update({
    where: { id },
    data,
  });

  return NextResponse.json(server);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  await prisma.mcpServer.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
