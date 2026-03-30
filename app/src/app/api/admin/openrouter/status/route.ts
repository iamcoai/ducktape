import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { decrypt } from '@/lib/encryption';

/**
 * GET /api/admin/openrouter/status
 * Tests the OpenRouter connection and returns key info, credits, rate limits.
 */
export async function GET() {
  try {
    // Get the API key from settings
    let apiKey = process.env.OPENROUTER_API_KEY || '';

    const stored = await prisma.appSettings.findUnique({
      where: { key: 'openrouter_api_key' },
    });

    if (stored) {
      try {
        apiKey = decrypt(stored.value);
      } catch {
        // fallback to env
      }
    }

    if (!apiKey) {
      return NextResponse.json({
        connected: false,
        error: 'No API key configured',
      });
    }

    // Test connection against OpenRouter
    const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (!response.ok) {
      return NextResponse.json({
        connected: false,
        error: `OpenRouter returned ${response.status}: ${response.statusText}`,
      });
    }

    const data = await response.json();

    return NextResponse.json({
      connected: true,
      data: {
        label: data.data?.label || 'Unknown',
        usage: data.data?.usage ?? 0,
        limit: data.data?.limit ?? null,
        isFreeTier: data.data?.is_free_tier ?? false,
        rateLimits: data.data?.rate_limit ?? null,
      },
    });
  } catch (error) {
    console.error('[OpenRouter Status]', error);
    return NextResponse.json(
      { connected: false, error: 'Failed to connect to OpenRouter' },
      { status: 500 }
    );
  }
}
