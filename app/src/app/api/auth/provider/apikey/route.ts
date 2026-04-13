import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/encryption';
import { getProvider } from '@/lib/providers/registry';

/**
 * Save a direct API key as a per-user ProviderConnection.
 * Works for every provider declared in the registry that supports "api-key" auth.
 * This is the BYOK entry point — in particular, OpenRouter lands here so that
 * the user's own key is stored per-user instead of in global AppSettings.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { provider, apiKey } = body as {
    provider: string;
    apiKey: string;
  };

  if (!provider || !apiKey) {
    return NextResponse.json(
      { error: 'Provider and API key are required' },
      { status: 400 }
    );
  }

  const providerDef = getProvider(provider);
  if (!providerDef) {
    return NextResponse.json({ error: 'Unknown provider' }, { status: 400 });
  }
  if (!providerDef.authMethods.includes('api-key')) {
    return NextResponse.json(
      { error: `Provider "${provider}" does not support API key authentication` },
      { status: 400 }
    );
  }

  // Validate key prefix if configured
  if (providerDef.keyPrefix && !apiKey.startsWith(providerDef.keyPrefix)) {
    return NextResponse.json(
      {
        error: `Invalid API key format. Expected key starting with "${providerDef.keyPrefix}"`,
      },
      { status: 400 }
    );
  }

  // Upsert: store API key as accessToken (same encrypted storage as OAuth tokens)
  const profileId = `${provider}:default`;
  await prisma.providerConnection.upsert({
    where: {
      userId_profileId: {
        userId: session.user.id,
        profileId,
      },
    },
    create: {
      provider,
      profileId,
      authType: 'api_key',
      displayName: `${providerDef.name} API Key`,
      accessToken: encrypt(apiKey),
      refreshToken: null,
      expiresAt: null,
      email: null,
      scopes: '',
      userId: session.user.id,
      isActive: true,
    },
    update: {
      accessToken: encrypt(apiKey),
      refreshToken: null,
      expiresAt: null,
      isActive: true,
    },
  });

  return NextResponse.json({ success: true, provider });
}
