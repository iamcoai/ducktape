/**
 * /api/admin/plugins — Plugin CRUD
 *
 * GET  → list all plugins
 * POST → install a new plugin (from manifest JSON)
 *
 * Pattern follows /api/admin/mcp/route.ts
 */

import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { parsePluginManifest } from '@/lib/plugins'

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const plugins = await prisma.plugin.findMany({
    orderBy: { createdAt: 'asc' },
  })

  return NextResponse.json(plugins)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const { name, version, description, kind, source, manifest, enabled } = body

  if (!name || !version || !description) {
    return NextResponse.json(
      { error: 'name, version en description zijn verplicht' },
      { status: 400 }
    )
  }

  // Validate manifest JSON if provided
  let parsedManifest: ReturnType<typeof parsePluginManifest> | null = null
  if (manifest) {
    try {
      const raw = typeof manifest === 'string' ? JSON.parse(manifest) : manifest
      parsedManifest = parsePluginManifest(raw)
    } catch (err) {
      return NextResponse.json(
        { error: `Ongeldig manifest: ${err instanceof Error ? err.message : 'parse fout'}` },
        { status: 400 }
      )
    }
  }

  const plugin = await prisma.plugin.create({
    data: {
      name,
      version,
      description,
      kind: kind ?? 'external',
      source: source ?? '',
      manifest: parsedManifest
        ? JSON.stringify(parsedManifest)
        : JSON.stringify({ name, version, description }),
      enabled: enabled ?? false,
    },
  })

  return NextResponse.json(plugin, { status: 201 })
}
