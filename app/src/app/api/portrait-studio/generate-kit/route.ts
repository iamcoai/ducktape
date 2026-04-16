/**
 * POST /api/portrait-studio/generate-kit
 *
 * Batch Character Turnaround Generator. Produces a Higgsfield-ready identity
 * pack (N angles × M expressions) for one character, all locked to a single
 * identity anchor and sharing the same BASE prompt shape.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  AdapterError,
  CredentialMissingError,
  chargeBudget,
  getImageAdapter,
  hasApiKey,
  readPortraitBuffer,
  refundBudget,
  reserveBudget,
  savePortraitBuffer,
  statPortrait,
  type ImageGenInput,
  type MediaProvider,
} from '@/lib/portrait-studio';
import {
  estimateTurnaroundCost,
  planTurnaround,
  type AnglePreset,
  type ExpressionPreset,
  type OutputMode,
} from '@/lib/portrait-studio/turnaround';
import {
  emitProgress,
  emitVariantReady,
} from '@/lib/socket/portrait-events';
import { getIdempotent, setIdempotent } from '@/lib/portrait-studio/idempotency';
import path from 'node:path';
import { promises as fsp } from 'node:fs';

export const runtime = 'nodejs';
export const maxDuration = 600;

const BodySchema = z.object({
  characterId: z.string(),
  anglePreset: z.enum(['basic', 'standard', 'full_turnaround']).default('standard'),
  expressionPreset: z.enum(['minimal', 'standard', 'full']).default('standard'),
  outputMode: z.enum(['portrait', 'fullbody', 'higgsfield']).default('higgsfield'),
  higgsfieldOptimized: z.boolean().default(true),
  provider: z.enum(['openai', 'fal-seedream', 'auto']).default('auto'),
  size: z
    .enum(['1024x1024', '1024x1536', '1536x1024', 'auto', 'auto_2k', 'auto_4k'])
    .default('1024x1024'),
  quality: z.enum(['low', 'medium', 'high', 'auto']).default('high'),
  moderation: z.enum(['auto', 'low']).default('auto'),
  requestId: z.string().min(4),
});

async function loadAnchorBuffer(characterId: string): Promise<Buffer | null> {
  const active = await prisma.characterPortrait.findUnique({
    where: { characterId },
    include: { variant: true },
  });
  if (active?.variant) {
    const stat = await statPortrait(active.variant.storageKey);
    if (stat) return readPortraitBuffer(active.variant.storageKey);
  }
  const staticPath = path.join(process.cwd(), 'public', 'team', `${characterId}.png`);
  try {
    return await fsp.readFile(staticPath);
  } catch {
    return null;
  }
}

function chainFor(provider: 'openai' | 'fal-seedream' | 'auto'): MediaProvider[] {
  if (provider === 'auto') return ['openai', 'fal-seedream'];
  return [provider];
}

function packName(characterId: string, anglePreset: AnglePreset, output: OutputMode): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${characterId}_${anglePreset}_${output}_${date}`;
}

export async function POST(req: NextRequest) {
  let reservedCents = 0;
  let reservedProvider: MediaProvider = 'openai';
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

    const cacheKey = `gen-kit:${userId}:${body.requestId}`;
    const cached = getIdempotent<unknown>(cacheKey);
    if (cached) return NextResponse.json(cached);

    // Load identity
    const identity = await prisma.characterIdentity.findUnique({
      where: { characterId: body.characterId },
    });
    if (!identity) {
      return NextResponse.json(
        {
          error: 'identity_not_seeded',
          message: 'No CharacterIdentity for this character. Seed first.',
          characterId: body.characterId,
        },
        { status: 404 }
      );
    }

    // Credentials
    const chain = chainFor(body.provider);
    const openaiReady = await hasApiKey(userId, 'openai');
    const falReady = await hasApiKey(userId, 'fal');
    const pickable = chain.filter((p) =>
      p === 'openai' ? openaiReady : falReady
    );
    if (pickable.length === 0) {
      return NextResponse.json(
        {
          error: 'api_key_required',
          message: 'Turnaround generator needs an API key.',
          cta: '/admin?tab=ai-provider',
          missing: chain,
        },
        { status: 409 }
      );
    }

    // Plan
    const plan = planTurnaround(identity, {
      anglePreset: body.anglePreset as AnglePreset,
      expressionPreset: body.expressionPreset as ExpressionPreset,
      outputMode: body.outputMode as OutputMode,
      higgsfieldOptimized: body.higgsfieldOptimized,
    });
    if (plan.length === 0) {
      return NextResponse.json({ error: 'empty_plan' }, { status: 400 });
    }

    const firstProvider =
      pickable[0] === 'openai' ? 'openai' : 'fal-seedream';
    const estimate = estimateTurnaroundCost(
      plan.length,
      firstProvider,
      body.quality,
      body.size
    );
    reservedProvider = firstProvider;
    const reserve = await reserveBudget(userId, estimate.costCents);
    if (!reserve.ok) {
      return NextResponse.json(
        {
          error: 'budget_exceeded',
          spentCents: reserve.spent,
          capCents: reserve.cap,
          estimated: estimate.costCents,
        },
        { status: 402 }
      );
    }
    reservedCents = estimate.costCents;

    // Load identity anchor buffer (same ref for every shot → strongest consistency)
    const anchor = await loadAnchorBuffer(identity.characterId);
    if (!anchor) {
      await refundBudget(userId, reservedCents, reservedProvider);
      reservedCents = 0;
      return NextResponse.json(
        {
          error: 'no_anchor_image',
          message:
            'Geen identity-anchor beschikbaar. Genereer eerst een basis-portret en promote hem.',
        },
        { status: 400 }
      );
    }

    // Create pack + shot rows (all pending)
    const pack = await prisma.characterIdentityPack.create({
      data: {
        characterId: identity.characterId,
        name: packName(identity.characterId, body.anglePreset as AnglePreset, body.outputMode as OutputMode),
        preset: body.anglePreset,
        expressionSet: body.expressionPreset,
        outputMode: body.outputMode,
        higgsfieldOptimized: body.higgsfieldOptimized,
        status: 'running',
        shotCount: plan.length,
        completedCount: 0,
        provider: firstProvider,
        createdById: userId,
        metadata: {
          provider: firstProvider,
          quality: body.quality,
          size: body.size,
          styleLockVersion: identity.styleLockVersion,
        },
      },
    });
    for (const p of plan) {
      await prisma.characterIdentityPackShot.create({
        data: {
          packId: pack.id,
          shotName: p.shotName,
          ordinal: p.ordinal,
          angle: p.angle,
          pose: p.pose,
          expression: p.expression,
          prompt: p.prompt,
          status: 'pending',
        },
      });
    }

    emitProgress({
      requestId: body.requestId,
      modality: 'image',
      stage: 'queued',
      progress: 0,
      provider: firstProvider,
    });

    // Run sequentially — identity consistency + clean cost book-keeping.
    let finished = 0;
    let totalActualCents = 0;
    let lastProvider: MediaProvider = firstProvider;
    const { generateImageWithFallback } = await import('@/lib/portrait-studio');
    const firstAdapter = getImageAdapter(firstProvider);
    if (!firstAdapter) {
      return NextResponse.json(
        { error: 'adapter_missing', provider: firstProvider },
        { status: 500 }
      );
    }

    for (const shot of plan) {
      const shotRow = await prisma.characterIdentityPackShot.findFirst({
        where: { packId: pack.id, shotName: shot.shotName },
      });
      if (!shotRow) continue;
      await prisma.characterIdentityPackShot.update({
        where: { id: shotRow.id },
        data: { status: 'running' },
      });
      emitProgress({
        requestId: body.requestId,
        modality: 'image',
        stage: 'generating',
        progress: finished / plan.length,
        provider: lastProvider,
        message: shot.shotName,
      });
      try {
        const input: ImageGenInput = {
          prompt: shot.prompt,
          refImages: [anchor],
          size: body.size,
          quality: body.quality,
          n: 1,
          moderation: body.moderation,
          fidelity: 'high',
          userId,
        };
        const result = await generateImageWithFallback(input, pickable);
        lastProvider = result.provider;
        const out = result.outputs[0];
        if (!out) {
          await prisma.characterIdentityPackShot.update({
            where: { id: shotRow.id },
            data: { status: 'failed', reason: 'empty_output' },
          });
          continue;
        }
        const { key, previewKey } = await savePortraitBuffer(identity.characterId, out.buffer);
        const variant = await prisma.characterPortraitVariant.create({
          data: {
            batchId: pack.id,
            characterId: identity.characterId,
            storageKey: key,
            previewKey,
            provider: result.provider,
            model: result.modelId,
            size: body.size,
            quality: body.quality,
            moderation: body.moderation,
            inputFidelity: 'high',
            promptSystem: identity.styleLockVersion,
            promptCharacter: JSON.stringify({
              packId: pack.id,
              shotName: shot.shotName,
              angle: shot.angle,
              expression: shot.expression,
              pose: shot.pose,
              crop: shot.crop,
            }),
            promptScene: JSON.stringify({
              output_mode: body.outputMode,
              higgsfield_optimized: body.higgsfieldOptimized,
            }),
            referenceKeys: JSON.stringify([]),
            costCents: result.costCents,
            latencyMs: result.latencyMs,
            status: 'pending_review',
            createdById: userId,
          },
        });
        await prisma.characterIdentityPackShot.update({
          where: { id: shotRow.id },
          data: {
            status: 'done',
            variantId: variant.id,
            costCents: result.costCents,
            latencyMs: result.latencyMs,
          },
        });
        totalActualCents += result.costCents;
        finished += 1;
        emitVariantReady({
          batchId: pack.id,
          requestId: body.requestId,
          characterId: identity.characterId,
          modality: 'image',
          provider: result.provider,
          variant: {
            id: variant.id,
            storageKey: key,
            previewKey,
            costCents: result.costCents,
            latencyMs: result.latencyMs,
          },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const code =
          err instanceof AdapterError
            ? err.code
            : err instanceof CredentialMissingError
              ? 'credential_missing'
              : 'unknown';
        await prisma.characterIdentityPackShot.update({
          where: { id: shotRow.id },
          data: { status: 'failed', reason: `${code}: ${msg.slice(0, 200)}` },
        });
        emitProgress({
          requestId: body.requestId,
          modality: 'image',
          stage: 'failed',
          progress: finished / plan.length,
          provider: lastProvider,
          message: `${shot.shotName}: ${code}`,
        });
        // For credential_missing bail out — rest of shots will also fail.
        if (code === 'credential_missing') break;
      }
      await prisma.characterIdentityPack.update({
        where: { id: pack.id },
        data: { completedCount: finished, costCents: totalActualCents },
      });
    }

    // Finalize pack status
    const finalStatus =
      finished === plan.length
        ? 'complete'
        : finished === 0
          ? 'failed'
          : 'partial';
    await prisma.characterIdentityPack.update({
      where: { id: pack.id },
      data: { status: finalStatus },
    });

    // Budget reconciliation — we reserved upfront, now charge actual.
    await refundBudget(userId, reservedCents, reservedProvider);
    reservedCents = 0;
    if (totalActualCents > 0) {
      await chargeBudget(userId, totalActualCents, lastProvider);
    }
    emitProgress({
      requestId: body.requestId,
      modality: 'image',
      stage: 'done',
      progress: 1,
      provider: lastProvider,
    });

    const shots = await prisma.characterIdentityPackShot.findMany({
      where: { packId: pack.id },
      orderBy: { ordinal: 'asc' },
    });
    const response = {
      pack: {
        id: pack.id,
        name: pack.name,
        status: finalStatus,
        shotCount: plan.length,
        completedCount: finished,
        costCents: totalActualCents,
        provider: lastProvider,
      },
      shots: shots.map((s) => ({
        id: s.id,
        shotName: s.shotName,
        angle: s.angle,
        expression: s.expression,
        pose: s.pose,
        status: s.status,
        reason: s.reason,
        variantId: s.variantId,
        previewUrl: s.variantId
          ? `/api/portrait-studio/variants/${s.variantId}/image`
          : null,
        costCents: s.costCents,
      })),
    };
    setIdempotent(cacheKey, response);
    console.log(
      `[portrait-studio] kit ${pack.name}: ${finished}/${plan.length} via ${lastProvider} (${totalActualCents}¢)`
    );
    return NextResponse.json(response);
  } catch (err) {
    try {
      const s = await auth();
      if (s?.user?.id && reservedCents > 0) {
        await refundBudget(s.user.id, reservedCents, reservedProvider);
      }
    } catch {
      /* ignore */
    }
    console.error('[portrait-studio] generate-kit error', err);
    const msg = err instanceof Error ? err.message : 'Kit failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
