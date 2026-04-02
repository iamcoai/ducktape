import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { decrypt, encrypt } from '@/lib/encryption';
import {
  getProviderConfig,
  getProviderClientCredentials,
  type ProviderId,
} from '@/lib/provider-config';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  const connection = await prisma.providerConnection.findFirst({
    where: { id, userId: session.user.id },
  });

  if (!connection) {
    return NextResponse.json({ error: 'Connection not found' }, { status: 404 });
  }

  if (!connection.refreshToken) {
    return NextResponse.json(
      { error: 'No refresh token available. Please re-authenticate.' },
      { status: 400 }
    );
  }

  const providerId = connection.provider as ProviderId;
  const config = getProviderConfig(providerId);
  const creds = getProviderClientCredentials(providerId);

  if (!creds) {
    return NextResponse.json({ error: 'OAuth not configured' }, { status: 500 });
  }

  try {
    const refreshToken = decrypt(connection.refreshToken);

    if (!config.tokenUrl) {
      return NextResponse.json({ error: 'Provider does not support token refresh' }, { status: 400 });
    }

    const tokenResponse = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
      }),
    });

    if (!tokenResponse.ok) {
      await prisma.providerConnection.update({
        where: { id },
        data: { isActive: false },
      });

      return NextResponse.json(
        { error: 'Token refresh failed. Please re-authenticate.' },
        { status: 401 }
      );
    }

    const tokens = await tokenResponse.json();

    await prisma.providerConnection.update({
      where: { id },
      data: {
        accessToken: encrypt(tokens.access_token),
        refreshToken: tokens.refresh_token
          ? encrypt(tokens.refresh_token)
          : connection.refreshToken,
        expiresAt: tokens.expires_in
          ? new Date(Date.now() + (tokens.expires_in as number) * 1000)
          : connection.expiresAt,
        isActive: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[Provider refresh] Error:', err);
    return NextResponse.json({ error: 'Refresh failed' }, { status: 500 });
  }
}
