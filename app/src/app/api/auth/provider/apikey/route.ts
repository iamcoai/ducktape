import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/encryption';
import { getProviderConfig, type ProviderId } from '@/lib/provider-config';

/**
 * Save a direct API key for providers that don't support OAuth (e.g. Anthropic).
 * Same as OpenClaw's setup-token / api-key flow.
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

  const validProviders = ['anthropic', 'openai', 'google'];
  if (!validProviders.includes(provider)) {
    return NextResponse.json({ error: 'Invalid provider' }, { status: 400 });
  }

  const providerId = provider as ProviderId;
  const config = getProviderConfig(providerId);

  // Validate key prefix if configured
  if (config.keyPrefix && !apiKey.startsWith(config.keyPrefix)) {
    return NextResponse.json(
      {
        error: `Invalid API key format. Expected key starting with "${config.keyPrefix}"`,
      },
      { status: 400 }
    );
  }

  // Upsert: store API key as accessToken (same encrypted storage as OAuth tokens)
  const profileId = `${providerId}:default`;
  await prisma.providerConnection.upsert({
    where: {
      userId_profileId: {
        userId: session.user.id,
        profileId,
      },
    },
    create: {
      provider: providerId,
      profileId,
      authType: 'api_key',
      displayName: `${providerId} API Key`,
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

  return NextResponse.json({ success: true, provider: providerId });
}
