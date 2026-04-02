import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/encryption';

// Global lock — only one OAuth flow at a time
let oauthInProgress = false;

/**
 * OpenAI OAuth via pi-ai library (same as OpenClaw).
 *
 * Flow:
 * 1. POST /oauth-start → starts pi-ai's loginOpenAICodex() server-side
 *    - Starts callback HTTP server on port 1455
 *    - Returns the auth URL to the frontend
 * 2. Frontend opens auth URL in new tab
 * 3. User logs in at OpenAI → redirects to localhost:1455
 * 4. pi-ai captures the callback, exchanges code for tokens
 * 5. This route saves tokens and returns success
 *
 * We use SSE (Server-Sent Events) to stream status back to the frontend.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { provider } = await params;
  if (provider !== 'openai') {
    return NextResponse.json({ error: 'Only OpenAI is supported via this endpoint' }, { status: 400 });
  }

  // Prevent multiple simultaneous OAuth flows (port 1455 conflict)
  if (oauthInProgress) {
    return NextResponse.json({ error: 'OAuth flow already in progress. Wait for it to complete.' }, { status: 409 });
  }

  oauthInProgress = true;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const { loginOpenAICodex } = await import('@mariozechner/pi-ai/oauth');

        console.log('[oauth-start] Starting loginOpenAICodex...');

        const result = await loginOpenAICodex({
          onAuth: ({ url }: { url: string }) => {
            console.log('[oauth-start] Auth URL received, sending to frontend');
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'auth_url', url })}\n\n`)
            );
          },
          onPrompt: async () => {
            console.log('[oauth-start] onPrompt called (fallback)');
            return '';
          },
          onProgress: (msg: string) => {
            console.log('[oauth-start] Progress:', msg);
          },
        });

        console.log('[oauth-start] loginOpenAICodex returned:', result ? 'has result' : 'null', 'access:', !!result?.access);

        if (!result?.access) {
          console.error('[oauth-start] No access token in result');
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'error', error: 'No access token received' })}\n\n`)
          );
          controller.close();
          return;
        }

        // Extract email from JWT
        let email: string | null = null;
        try {
          const parts = result.access.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            email = payload?.email || payload?.['https://api.openai.com/profile']?.email || null;
          }
        } catch {
          // Not a JWT
        }

        console.log('[oauth-start] Saving tokens for user:', session.user!.id, 'email:', email);

        // Save tokens
        const profileId = 'openai:default';
        await prisma.providerConnection.upsert({
          where: {
            userId_profileId: {
              userId: session.user!.id!,
              profileId,
            },
          },
          create: {
            provider: 'openai',
            profileId,
            authType: 'oauth',
            displayName: 'OpenAI OAuth',
            accessToken: encrypt(result.access),
            refreshToken: result.refresh ? encrypt(result.refresh) : null,
            expiresAt: result.expires ? new Date(result.expires) : null,
            email,
            scopes: 'openid,profile,email,offline_access',
            userId: session.user!.id!,
            isActive: true,
          },
          update: {
            accessToken: encrypt(result.access),
            refreshToken: result.refresh ? encrypt(result.refresh) : null,
            expiresAt: result.expires ? new Date(result.expires) : null,
            email,
            isActive: true,
          },
        });

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'success', provider: 'openai', email })}\n\n`)
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'OAuth failed';
        console.error('[oauth-start] Error:', message);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`)
        );
      } finally {
        oauthInProgress = false;
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
