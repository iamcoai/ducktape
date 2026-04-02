/**
 * /api/admin/plugins/[id] — Plugin PATCH / DELETE
 *
 * PATCH  → update (enable/disable, update manifest)
 * DELETE → uninstall plugin
 *
 * Pattern follows /api/admin/mcp/[id]/route.ts
 */

import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { parsePluginManifest } from '@/lib/plugins'

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()

  const data: Record<string, unknown> = {}

  if (body.name !== undefined) data.name = body.name
  if (body.version !== undefined) data.version = body.version
  if (body.description !== undefined) data.description = body.description
  if (body.kind !== undefined) data.kind = body.kind
  if (body.source !== undefined) data.source = body.source
  if (body.enabled !== undefined) data.enabled = body.enabled

  if (body.manifest !== undefined) {
    try {
      const raw =
        typeof body.manifest === 'string'
          ? JSON.parse(body.manifest)
          : body.manifest
      data.manifest = JSON.stringify(parsePluginManifest(raw))
    } catch (err) {
      return NextResponse.json(
        { error: `Ongeldig manifest: ${err instanceof Error ? err.message : 'parse fout'}` },
        { status: 400 }
      )
    }
  }

  const plugin = await prisma.plugin.update({
    where: { id },
    data,
  })

  return NextResponse.json(plugin)
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  await prisma.plugin.delete({ where: { id } })

  return NextResponse.json({ ok: true })
}
