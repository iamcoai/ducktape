// PATCH /api/admin/providers/connections/[id]/priority — Update credential priority
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user?.id || (session.user as Record<string, unknown>).role !== "ADMIN") {
    return NextResponse.json({ error: "Admin required" }, { status: 403 })
  }

  const { id } = await params
  const { priority } = await request.json()

  if (typeof priority !== "number") {
    return NextResponse.json({ error: "Priority must be a number" }, { status: 400 })
  }

  const connection = await prisma.providerConnection.findUnique({ where: { id } })
  if (!connection || connection.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  await prisma.providerConnection.update({
    where: { id },
    data: { priority },
  })

  return NextResponse.json({ success: true })
}
