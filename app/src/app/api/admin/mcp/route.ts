/**
 * /api/admin/mcp — MCP Server CRUD
 *
 * GET    → list all MCP servers
 * POST   → create a new MCP server
 */

import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const servers = await prisma.mcpServer.findMany({
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json(servers);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const { name, transport, command, args, env, url, headers, isEnabled } = body;

  if (!name || !transport) {
    return NextResponse.json({ error: 'name en transport zijn verplicht' }, { status: 400 });
  }

  if (transport === 'stdio' && !command) {
    return NextResponse.json({ error: 'command is verplicht voor stdio transport' }, { status: 400 });
  }

  if (['sse', 'http', 'ws'].includes(transport) && !url) {
    return NextResponse.json({ error: 'url is verplicht voor remote transport' }, { status: 400 });
  }

  const server = await prisma.mcpServer.create({
    data: {
      name,
      transport,
      command: command ?? null,
      args: JSON.stringify(args ?? []),
      env: JSON.stringify(env ?? {}),
      url: url ?? null,
      headers: JSON.stringify(headers ?? {}),
      isEnabled: isEnabled ?? true,
    },
  });

  return NextResponse.json(server, { status: 201 });
}
