/**
 * POST /api/portrait-studio/generate-video
 *
 * Runs Seedance 2.0 image-to-video to animate a character's portrait.
 * Persists one variant per request.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  CredentialMissingError,
  buildMotionPrompt,
  chargeBudget,
  getVideoAdapter,
  hasApiKey,
  readPortraitBuffer,
  refundBudget,
  reserveBudget,
  saveClipBuffer,
  statPortrait,
  type VideoGenInput,
} from '@/lib/portrait-studio';
import {
  emitProgress,
  emitVariantReady,
} from '@/lib/socket/portrait-events';
import { getIdempotent, setIdempotent } from '@/lib/portrait-studio/idempotency';
import { getAllCharacters } from '@/lib/chat/character-routing';
import crypto from 'node:crypto';
import path from 'node:path';
import { promises as fsp } from 'node:fs';

export const runtime = 'nodejs';
export const maxDuration = 300;

const BodySchema = z.object({
  characterId: z.string(),
  provider: z.enum(['fal-seedance']).default('fal-seedance'),
  promptMotion: z.string().min(3),
  startRefKey: z.string().optional(),
  endRefKey: z.string().optional(),
  durationSec: z.number().int().min(4).max(8),
  resolution: z.enum(['480p', '720p']),
  tier: z.enum(['fast', 'standard']),
  audio: z.boolean().default(false),
  requestId: z.string().min(4),
});

async function loadAnchorBuffer(
  characterId: string,
  startRefKey: string | undefined
): Promise<Buffer | null> {
  if (startRefKey) {
    const s = await statPortrait(startRefKey);
    if (s) return readPortraitBuffer(startRefKey);
  }
  const active = await prisma.characterPortrait.findUnique({
    where: { characterId },
    include: { variant: true },
  });
  if (active?.variant) {
    const s = await statPortrait(active.variant.storageKey);
    if (s) return readPortraitBuffer(active.variant.storageKey);
  }
  const staticPath = path.join(
    process.cwd(),
    'public',
    'team',
    `${characterId}.png`
  );
  try {
    return await fsp.readFile(staticPath);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  let reservedCents = 0;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const body = parsed.data;
    const userId = session.user.id;

    const cacheKey = `gen-video:${userId}:${body.requestId}`;
    const cached = getIdempotent<unknown>(cacheKey);
    if (cached) return NextResponse.json(cached);

    const char = getAllCharacters().find((c) => c.id === body.characterId);
    if (!char) {
      return NextResponse.json({ error: 'Unknown character' }, { status: 400 });
    }

    const configuredFal = await hasApiKey(userId, 'fal');
    if (!configuredFal) {
      return NextResponse.json(
        {
          error: 'api_key_required',
          message:
            'Intro clips vereisen een fal.ai API key. Voeg er één toe onder Beheer → AI Provider.',
          cta: '/admin?tab=ai-provider',
          missing: ['fal'],
        },
        { status: 409 }
      );
    }

    const adapter = getVideoAdapter('fal-seedance');
    if (!adapter) {
      return NextResponse.json(
        { error: 'fal-seedance adapter not registered' },
        { status: 500 }
      );
    }

    const costCents = adapter.estimateCents({
      resolution: body.resolution,
      tier: body.tier,
      durationSec: body.durationSec as VideoGenInput['durationSec'],
    });
    const reserve = await reserveBudget(userId, costCents);
    if (!reserve.ok) {
      return NextResponse.json(
        {
          error: 'budget_exceeded',
          spentCents: reserve.spent,
          capCents: reserve.cap,
        },
        { status: 402 }
      );
    }
    reservedCents = costCents;

    const startBuf = await loadAnchorBuffer(char.id, body.startRefKey);
    if (!startBuf) {
      await refundBudget(userId, reservedCents, 'fal-seedance');
      reservedCents = 0;
      return NextResponse.json(
        {
          error: 'no_anchor_image',
          message:
            'Geen anker-portret gevonden. Genereer eerst een portret-variant of voeg één toe.',
        },
        { status: 400 }
      );
    }

    const endBuf = body.endRefKey ? await loadAnchorBuffer(char.id, body.endRefKey) : undefined;
    const batchId = crypto.randomUUID();
    const prompt = buildMotionPrompt({
      characterName: char.name,
      promptMotion: body.promptMotion,
    });

    emitProgress({
      requestId: body.requestId,
      modality: 'video',
      stage: 'generating',
      progress: 0.15,
      provider: 'fal-seedance',
    });

    const input: VideoGenInput = {
      prompt,
      startImage: startBuf,
      endImage: endBuf ?? undefined,
      durationSec: body.durationSec as VideoGenInput['durationSec'],
      resolution: body.resolution,
      tier: body.tier,
      audio: body.audio,
      userId,
    };

    let result;
    try {
      result = await adapter.generate(input);
    } catch (err) {
      await refundBudget(userId, reservedCents, 'fal-seedance');
      reservedCents = 0;
      if (err instanceof CredentialMissingError) {
        return NextResponse.json(
          { error: 'api_key_required', message: err.message, cta: err.ctaHref },
          { status: 409 }
        );
      }
      throw err;
    }

    if (result.outputs.length === 0) {
      await refundBudget(userId, reservedCents, 'fal-seedance');
      reservedCents = 0;
      return NextResponse.json({ error: 'No video generated' }, { status: 500 });
    }

    const mp4 = result.outputs[0]!;
    const { key: clipKey, posterKey } = await saveClipBuffer(char.id, mp4.buffer);
    const row = await prisma.characterClipVariant.create({
      data: {
        batchId,
        characterId: char.id,
        storageKey: clipKey,
        previewKey: posterKey,
        provider: 'fal-seedance',
        model: result.modelId,
        resolution: body.resolution,
        durationSec: body.durationSec,
        tier: body.tier,
        promptMotion: body.promptMotion,
        startImageKey: body.startRefKey ?? '',
        endImageKey: body.endRefKey ?? null,
        audio: body.audio,
        costCents: result.costCents,
        latencyMs: result.latencyMs,
        status: 'pending_review',
        createdById: userId,
      },
    });

    await chargeBudget(userId, result.costCents, 'fal-seedance');
    reservedCents = 0;

    emitVariantReady({
      batchId,
      requestId: body.requestId,
      characterId: char.id,
      modality: 'video',
      provider: 'fal-seedance',
      variant: {
        id: row.id,
        storageKey: clipKey,
        previewKey: posterKey,
        costCents: result.costCents,
        latencyMs: result.latencyMs,
      },
    });
    emitProgress({
      requestId: body.requestId,
      modality: 'video',
      stage: 'done',
      progress: 1,
      provider: 'fal-seedance',
    });

    const response = {
      batchId,
      variants: [
        {
          id: row.id,
          provider: 'fal-seedance' as const,
          previewUrl: `/api/portrait-studio/variants/${row.id}/video`,
          posterUrl: `/api/portrait-studio/variants/${row.id}/image`,
          costCents: result.costCents,
          durationSec: body.durationSec,
          latencyMs: result.latencyMs,
        },
      ],
      providerUsed: 'fal-seedance',
      costCents: result.costCents,
    };
    setIdempotent(cacheKey, response);
    console.log(
      `[portrait-studio] generated video variant for ${char.id} via Seedance (${result.costCents}¢, ${result.latencyMs}ms)`
    );
    return NextResponse.json(response);
  } catch (err) {
    try {
      const s = await auth();
      if (s?.user?.id && reservedCents > 0) {
        await refundBudget(s.user.id, reservedCents, 'fal-seedance');
      }
    } catch {
      /* ignore */
    }
    console.error('[portrait-studio] generate-video error', err);
    const msg = err instanceof Error ? err.message : 'Generate failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
