// GET /api/admin/providers/connections — List all user connections with health
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { evaluateCredentialEligibility } from "@/lib/providers/auth-profiles"
import { maskApiKey } from "@/lib/encryption"

export async function GET() {
  const session = await auth()
  if (!session?.user?.id || (session.user as Record<string, unknown>).role !== "ADMIN") {
    return NextResponse.json({ error: "Admin required" }, { status: 403 })
  }

  const connections = await prisma.providerConnection.findMany({
    where: { userId: session.user.id },
    orderBy: [{ provider: "asc" }, { priority: "asc" }],
  })

  const result = connections.map((conn) => {
    const eligibility = evaluateCredentialEligibility(conn)
    return {
      id: conn.id,
      provider: conn.provider,
      profileId: conn.profileId,
      displayName: conn.displayName,
      authType: conn.authType,
      priority: conn.priority,
      isActive: conn.isActive,
      email: conn.email,
      maskedKey: conn.accessToken ? maskApiKey(conn.accessToken) : null,
      expiresAt: conn.expiresAt,
      lastUsed: conn.lastUsed,
      lastError: conn.lastError,
      errorCount: conn.errorCount,
      cooldownUntil: conn.cooldownUntil,
      eligible: eligibility.eligible,
      eligibilityReason: eligibility.reason,
    }
  })

  return NextResponse.json({ connections: result })
}
