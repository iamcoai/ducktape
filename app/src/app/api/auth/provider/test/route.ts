// POST /api/auth/provider/test — Test any provider connection
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getProvider } from "@/lib/providers/registry"

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { provider: providerId, apiKey, baseUrl } = await request.json()

    if (!providerId || !apiKey) {
      return NextResponse.json(
        { error: "Provider and API key required" },
        { status: 400 }
      )
    }

    const provider = getProvider(providerId)
    const url = baseUrl || provider?.baseUrl

    if (!url) {
      return NextResponse.json(
        { error: "No base URL for provider" },
        { status: 400 }
      )
    }

    const apiType = provider?.apiType ?? "openai-completions"

    // Anthropic: test with a minimal messages request
    if (apiType === "anthropic-messages") {
      const response = await fetch(`${url}/v1/messages`, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-haiku-3.5",
          max_tokens: 1,
          messages: [{ role: "user", content: "hi" }],
        }),
        signal: AbortSignal.timeout(10000),
      })

      // 200 = works, 400 = auth works but request issue — both mean key is valid
      if (response.ok || response.status === 400) {
        return NextResponse.json({ success: true, provider: providerId })
      }
      return NextResponse.json(
        { success: false, error: `HTTP ${response.status}` },
        { status: 400 }
      )
    }

    // Google: test with /models endpoint using key param
    if (apiType === "google-generative-ai") {
      const response = await fetch(`${url}/models?key=${apiKey}`, {
        signal: AbortSignal.timeout(10000),
      })

      if (response.ok) {
        return NextResponse.json({ success: true, provider: providerId })
      }
      return NextResponse.json(
        { success: false, error: `HTTP ${response.status}` },
        { status: 400 }
      )
    }

    // OpenAI-compatible: test with /models endpoint
    const response = await fetch(`${url}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
    })

    if (response.ok) {
      const data = await response.json()
      const models = data.data?.map((m: { id: string }) => m.id) ?? []
      return NextResponse.json({
        success: true,
        provider: providerId,
        models: models.slice(0, 20),
      })
    }

    return NextResponse.json(
      { success: false, error: `HTTP ${response.status}` },
      { status: 400 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    )
  }
}
