// GET /api/admin/providers — List all available providers from registry
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getAllProviders } from "@/lib/providers/registry"

export async function GET() {
  const session = await auth()
  if (!session?.user?.id || (session.user as Record<string, unknown>).role !== "ADMIN") {
    return NextResponse.json({ error: "Admin required" }, { status: 403 })
  }

  const providers = getAllProviders().map((p) => ({
    id: p.id,
    name: p.name,
    group: p.group,
    authMethods: p.authMethods,
    baseUrl: p.baseUrl,
    apiType: p.apiType,
    keyPrefix: p.keyPrefix,
    modelCount: p.models.length,
    hasOAuth: !!p.oauthConfig,
  }))

  return NextResponse.json({ providers })
}
