import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'crypto';
import { cookies } from 'next/headers';
import { auth } from '@/lib/auth';
import {
  getProviderConfig,
  getProviderClientCredentials,
  type ProviderId,
} from '@/lib/provider-config';

const VALID_PROVIDERS = ['openai', 'google']; // Only OAuth providers — Anthropic uses API key

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { provider } = await params;
  if (!VALID_PROVIDERS.includes(provider)) {
    return NextResponse.json(
      { error: `Provider "${provider}" does not support OAuth. Use API key instead.` },
      { status: 400 }
    );
  }

  const providerId = provider as ProviderId;
  const config = getProviderConfig(providerId);
  const creds = getProviderClientCredentials(providerId);

  if (!creds) {
    return NextResponse.json(
      {
        error: `OAuth not configured for ${config.name}. Set ${config.clientIdEnv} and ${config.clientSecretEnv} environment variables.`,
      },
      { status: 500 }
    );
  }

  const cookieStore = await cookies();

  // Generate CSRF state token
  const state = randomBytes(32).toString('hex');
  cookieStore.set('oauth_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });

  // Store return URL
  const returnUrl = request.nextUrl.searchParams.get('returnUrl') || '/setup';
  cookieStore.set('oauth_return_url', returnUrl, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const redirectUri = `${baseUrl}/api/auth/provider/${provider}/callback`;

  const authUrl = new URL(config.authorizationUrl!);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', creds.clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', (config.scopes || []).join(' '));
  authUrl.searchParams.set('state', state);

  // OpenAI-specific params (same as OpenClaw's Codex flow)
  if (providerId === 'openai') {
    authUrl.searchParams.set('id_token_add_organizations', 'true');
  } else {
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
  }

  // PKCE support (Google uses S256, same as OpenClaw)
  if (config.usePKCE) {
    const verifier = randomBytes(32).toString('hex');
    const challenge = createHash('sha256')
      .update(verifier)
      .digest('base64url');

    cookieStore.set('oauth_code_verifier', verifier, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600,
      path: '/',
    });

    authUrl.searchParams.set('code_challenge', challenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
  }

  return NextResponse.redirect(authUrl.toString());
}
