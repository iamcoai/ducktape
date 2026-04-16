/**
 * GET /api/portrait-studio/providers
 * Returns the list of adapters + whether the caller has credentials wired up.
 */
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  hasApiKey,
  listImageAdapters,
  listVideoAdapters,
} from '@/lib/portrait-studio';

export const runtime = 'nodejs';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.user.role !== 'ADMIN')
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const openaiConfigured = await hasApiKey(session.user.id, 'openai');
  const falConfigured = await hasApiKey(session.user.id, 'fal');

  const image = listImageAdapters().map((a) => ({
    id: a.id,
    displayName: a.displayName,
    modality: 'image' as const,
    configured: a.id === 'openai' ? openaiConfigured : falConfigured,
    capabilities: {
      supportsFidelity: a.supportsFidelity,
      maxRefs: a.maxRefs,
      supportedSizes: a.supportedSizes,
    },
  }));
  const video = listVideoAdapters().map((a) => ({
    id: a.id,
    displayName: a.displayName,
    modality: 'video' as const,
    configured: falConfigured,
    capabilities: {
      supportedResolutions: a.supportedResolutions,
      maxDurationSec: a.maxDurationSec,
    },
  }));

  return NextResponse.json({
    providers: [...image, ...video],
    credentials: {
      openai: openaiConfigured,
      fal: falConfigured,
    },
  });
}
