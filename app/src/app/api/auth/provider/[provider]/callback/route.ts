import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/encryption';
import {
  getProviderConfig,
  getProviderClientCredentials,
  type ProviderId,
} from '@/lib/provider-config';

const VALID_PROVIDERS = ['openai', 'google']; // Only OAuth providers

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const { provider } = await params;
  if (!VALID_PROVIDERS.includes(provider)) {
    return NextResponse.redirect(
      new URL('/setup?error=invalid_provider', request.url)
    );
  }

  const providerId = provider as ProviderId;
  const config = getProviderConfig(providerId);
  const creds = getProviderClientCredentials(providerId);

  if (!creds) {
    return NextResponse.redirect(
      new URL('/setup?error=oauth_not_configured', request.url)
    );
  }

  // Validate state (CSRF)
  const cookieStore = await cookies();
  const storedState = cookieStore.get('oauth_state')?.value;
  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  const error = request.nextUrl.searchParams.get('error');

  // Read and clean up cookies
  const codeVerifier = cookieStore.get('oauth_code_verifier')?.value;
  cookieStore.delete('oauth_state');
  cookieStore.delete('oauth_code_verifier');
  const returnUrl = cookieStore.get('oauth_return_url')?.value || '/setup';
  cookieStore.delete('oauth_return_url');

  if (error) {
    return NextResponse.redirect(
      new URL(
        `${returnUrl}?error=oauth_denied&provider=${provider}`,
        request.url
      )
    );
  }

  if (!code || !state || state !== storedState) {
    return NextResponse.redirect(
      new URL(
        `${returnUrl}?error=invalid_state&provider=${provider}`,
        request.url
      )
    );
  }

  // Exchange code for tokens
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const redirectUri = `${baseUrl}/api/auth/provider/${provider}/callback`;

  try {
    // Build token exchange params
    const tokenParams: Record<string, string> = {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: creds.clientId,
    };

    // Only include client_secret for confidential clients (not public PKCE clients like OpenAI)
    if (creds.clientSecret) {
      tokenParams.client_secret = creds.clientSecret;
    }

    // Add PKCE verifier if present
    if (codeVerifier) {
      tokenParams.code_verifier = codeVerifier;
    }

    const tokenResponse = await fetch(config.tokenUrl!, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: new URLSearchParams(tokenParams),
    });

    if (!tokenResponse.ok) {
      const errorBody = await tokenResponse.text();
      console.error(
        `[OAuth callback] Token exchange failed for ${provider}:`,
        errorBody
      );
      return NextResponse.redirect(
        new URL(
          `${returnUrl}?error=token_exchange_failed&provider=${provider}`,
          request.url
        )
      );
    }

    const tokens = await tokenResponse.json();
    const accessToken: string = tokens.access_token;
    const refreshToken: string | null = tokens.refresh_token || null;
    const expiresIn: number | undefined = tokens.expires_in;

    // Extract email
    let email: string | null = null;

    // Google: use userinfo endpoint (same as OpenClaw: googleapis.com/oauth2/v1/userinfo)
    if (config.userinfoUrl && accessToken) {
      try {
        const userInfoRes = await fetch(config.userinfoUrl, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (userInfoRes.ok) {
          const userInfo = await userInfoRes.json();
          email = userInfo.email || null;
        }
      } catch (e) {
        console.warn(
          `[OAuth callback] Could not fetch userinfo for ${provider}:`,
          e
        );
      }
    }

    // OpenAI: email in JWT payload (same as OpenClaw's openai-codex-auth-identity.ts)
    if (!email && accessToken && providerId === 'openai') {
      try {
        const parts = accessToken.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(
            Buffer.from(parts[1], 'base64url').toString()
          );
          email =
            payload?.email ||
            payload?.['https://api.openai.com/profile']?.email ||
            null;
        }
      } catch {
        // Not a JWT or no email claim
      }
    }

    // Fallback: try id_token for email
    if (!email && tokens.id_token) {
      try {
        const parts = (tokens.id_token as string).split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(
            Buffer.from(parts[1], 'base64url').toString()
          );
          email = payload?.email || null;
        }
      } catch {
        // Not parseable
      }
    }

    // Subtract 5 min from expiry for safety margin (same as OpenClaw)
    const expiresAt = expiresIn
      ? new Date(Date.now() + expiresIn * 1000 - 5 * 60 * 1000)
      : null;

    // Upsert: one connection per provider per user (profileId = provider:default)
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
        authType: "oauth",
        displayName: `${providerId} OAuth`,
        accessToken: encrypt(accessToken),
        refreshToken: refreshToken ? encrypt(refreshToken) : null,
        expiresAt,
        email,
        scopes: (config.scopes || []).join(','),
        userId: session.user.id,
        isActive: true,
      },
      update: {
        accessToken: encrypt(accessToken),
        refreshToken: refreshToken ? encrypt(refreshToken) : null,
        expiresAt,
        email,
        scopes: (config.scopes || []).join(','),
        isActive: true,
      },
    });

    return NextResponse.redirect(
      new URL(
        `${returnUrl}?status=success&provider=${provider}&email=${encodeURIComponent(email || '')}`,
        request.url
      )
    );
  } catch (err) {
    console.error(`[OAuth callback] Error for ${provider}:`, err);
    return NextResponse.redirect(
      new URL(
        `${returnUrl}?error=server_error&provider=${provider}`,
        request.url
      )
    );
  }
}
