// app/src/lib/providers/auth-profiles.ts
// Ported from OpenClaw: auth-profiles/credential-state.ts + order.ts + oauth.ts
import { prisma } from "@/lib/prisma"
import { decrypt, encrypt } from "@/lib/encryption"
import { getProvider } from "./registry"
import type { CredentialEligibility } from "./types"

// --- From OpenClaw credential-state.ts ---

export function evaluateCredentialEligibility(conn: {
  isActive: boolean
  accessToken: string | null
  expiresAt: Date | null
  cooldownUntil: Date | null
  authType: string
}): CredentialEligibility {
  if (!conn.isActive) {
    return { eligible: false, reason: "inactive" }
  }
  if (!conn.accessToken) {
    return { eligible: false, reason: "missing_credential" }
  }
  if (conn.cooldownUntil && conn.cooldownUntil > new Date()) {
    return { eligible: false, reason: "cooldown" }
  }
  return { eligible: true, reason: "ok" }
}

// --- From OpenClaw order.ts: resolveAuthProfileOrder ---

export async function resolveProviderCredentialOrder(
  userId: string,
  provider: string
) {
  // Clear expired cooldowns first (from OpenClaw order.ts)
  await clearExpiredCooldowns(userId)

  const connections = await prisma.providerConnection.findMany({
    where: { userId, provider, isActive: true },
    orderBy: [{ priority: "asc" }],
  })

  // Partition into eligible and in-cooldown (from OpenClaw order.ts)
  type Conn = typeof connections[number]
  const eligible: Conn[] = []
  const inCooldown: Conn[] = []

  for (const conn of connections) {
    const result = evaluateCredentialEligibility(conn)
    if (result.reason === "cooldown") {
      inCooldown.push(conn)
    } else if (result.eligible) {
      eligible.push(conn)
    }
  }

  // Sort eligible: oauth > token > api_key, then by lastUsed (oldest first = round-robin)
  // From OpenClaw order.ts: orderProfilesByMode
  const typeScore = (authType: string) => {
    if (authType === "oauth") return 0
    if (authType === "token") return 1
    return 2 // api_key
  }

  eligible.sort((a, b) => {
    const typeDiff = typeScore(a.authType) - typeScore(b.authType)
    if (typeDiff !== 0) return typeDiff
    const aTime = a.lastUsed?.getTime() ?? 0
    const bTime = b.lastUsed?.getTime() ?? 0
    return aTime - bTime
  })

  // Append cooldown sorted by soonest expiry (from OpenClaw order.ts)
  inCooldown.sort((a, b) => {
    const aTime = a.cooldownUntil?.getTime() ?? 0
    const bTime = b.cooldownUntil?.getTime() ?? 0
    return aTime - bTime
  })

  return [...eligible, ...inCooldown]
}

// --- From OpenClaw order.ts: cooldown management ---

export async function markCredentialError(
  connectionId: string,
  error: string
): Promise<void> {
  const conn = await prisma.providerConnection.findUnique({
    where: { id: connectionId },
  })
  if (!conn) return

  const newErrorCount = conn.errorCount + 1
  // Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 60s
  const backoffMs = Math.min(1000 * Math.pow(2, newErrorCount - 1), 60000)

  await prisma.providerConnection.update({
    where: { id: connectionId },
    data: {
      errorCount: newErrorCount,
      lastError: error,
      cooldownUntil: new Date(Date.now() + backoffMs),
    },
  })
}

export async function markCredentialSuccess(connectionId: string): Promise<void> {
  await prisma.providerConnection.update({
    where: { id: connectionId },
    data: {
      errorCount: 0,
      lastError: null,
      cooldownUntil: null,
      lastUsed: new Date(),
    },
  })
}

export async function clearExpiredCooldowns(userId: string): Promise<void> {
  await prisma.providerConnection.updateMany({
    where: {
      userId,
      cooldownUntil: { lt: new Date() },
    },
    data: {
      cooldownUntil: null,
    },
  })
}

// --- OAuth Token Refresh (from OpenClaw oauth.ts) ---

export async function refreshOAuthToken(connectionId: string): Promise<{
  accessToken: string
  newExpiresAt: Date
} | null> {
  const conn = await prisma.providerConnection.findUnique({
    where: { id: connectionId },
  })
  if (!conn || conn.authType !== "oauth" || !conn.refreshToken) return null

  // Check if token still valid (5-minute buffer from OpenClaw)
  if (conn.expiresAt && conn.expiresAt.getTime() - 5 * 60 * 1000 > Date.now()) {
    return {
      accessToken: decrypt(conn.accessToken!),
      newExpiresAt: conn.expiresAt,
    }
  }

  const provider = getProvider(conn.provider)
  if (!provider?.oauthConfig) return null

  try {
    const decryptedRefresh = decrypt(conn.refreshToken)
    const tokenResponse = await fetch(provider.oauthConfig.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: decryptedRefresh,
        client_id: provider.oauthConfig.clientId,
      }),
    })

    if (!tokenResponse.ok) {
      await markCredentialError(connectionId, `OAuth refresh failed: ${tokenResponse.status}`)
      return null
    }

    const tokens = await tokenResponse.json()
    const newExpiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000)

    await prisma.providerConnection.update({
      where: { id: connectionId },
      data: {
        accessToken: encrypt(tokens.access_token),
        refreshToken: tokens.refresh_token
          ? encrypt(tokens.refresh_token)
          : conn.refreshToken,
        expiresAt: newExpiresAt,
        errorCount: 0,
        lastError: null,
        cooldownUntil: null,
      },
    })

    return { accessToken: tokens.access_token, newExpiresAt }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await markCredentialError(connectionId, `OAuth refresh error: ${message}`)
    return null
  }
}

// --- Credential Decryption Helper ---

export async function getDecryptedCredential(connectionId: string): Promise<{
  apiKey: string
  connectionId: string
} | null> {
  const conn = await prisma.providerConnection.findUnique({
    where: { id: connectionId },
  })
  if (!conn || !conn.accessToken) return null

  // OAuth: check expiry and refresh if needed
  if (conn.authType === "oauth") {
    const refreshed = await refreshOAuthToken(connectionId)
    if (refreshed) {
      return { apiKey: refreshed.accessToken, connectionId }
    }
    // If refresh failed but token might still work, try it
    if (conn.expiresAt && conn.expiresAt > new Date()) {
      return { apiKey: decrypt(conn.accessToken), connectionId }
    }
    return null
  }

  // API key or token: just decrypt
  return { apiKey: decrypt(conn.accessToken), connectionId }
}
