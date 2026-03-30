import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { encrypt, maskApiKey } from '@/lib/encryption';

/**
 * POST /api/admin/openrouter/key
 * Update the OpenRouter API key (encrypted storage).
 */
export async function POST(req: Request) {
  try {
    const { apiKey } = await req.json();

    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 10) {
      return NextResponse.json(
        { error: 'Valid API key is required' },
        { status: 400 }
      );
    }

    const trimmed = apiKey.trim();
    const encrypted = encrypt(trimmed);

    await prisma.appSettings.upsert({
      where: { key: 'openrouter_api_key' },
      update: { value: encrypted },
      create: { key: 'openrouter_api_key', value: encrypted },
    });

    // Update runtime env
    process.env.OPENROUTER_API_KEY = trimmed;

    return NextResponse.json({
      success: true,
      masked: maskApiKey(trimmed),
    });
  } catch (error) {
    console.error('[OpenRouter Key]', error);
    return NextResponse.json(
      { error: 'Failed to save API key' },
      { status: 500 }
    );
  }
}
