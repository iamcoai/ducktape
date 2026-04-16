/**
 * POST /api/portrait-studio/generate-image
 *
 * v2 — Structured Identity Prompt. Body no longer carries free-form
 * promptCharacter / promptScene. Instead it carries:
 *   - characterId (existing CharacterIdentity row) OR a full identityOverride
 *     (for New Employee Mode where nothing is seeded yet)
 *   - mode: 'new_employee' | 'existing_character_variant'
 *   - variant: VariantIntent (pose, action, lighting, etc. — may be empty
 *     to fall back to defaults from DB)
 *   - provider / size / quality / n / moderation / fidelity / refs / requestId
 *
 * buildIdentityPrompt() composes the 7 structured blocks; the adapter only
 * sees the final string.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  AdapterError,
  CredentialMissingError,
  chargeBudget,
  estimateImageCostCents,
  generateImageWithFallback,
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
  buildIdentityPrompt,
  summarizeIntent,
  type GenerationMode,
  type VariantIntent,
} from '@/lib/portrait-studio/identity-prompt';
import {
  emitFallback,
  emitProgress,
  emitVariantReady,
} from '@/lib/socket/portrait-events';
import { getIdempotent, setIdempotent } from '@/lib/portrait-studio/idempotency';
import crypto from 'node:crypto';
import path from 'node:path';
import { promises as fsp } from 'node:fs';

export const runtime = 'nodejs';
export const maxDuration = 300;

const VariantSchema = z.object({
  pose: z.string().nullable().optional(),
  crop: z.string().nullable().optional(),
  cameraAngle: z.string().nullable().optional(),
  expressionIntensity: z.string().nullable().optional(),
  action: z.string().nullable().optional(),
  objectPresentation: z.string().nullable().optional(),
  mood: z.string().nullable().optional(),
  lighting: z.string().nullable().optional(),
  backgroundGradient: z.array(z.string()).nullable().optional(),
  gradientStyle: z.string().nullable().optional(),
  outfitVariation: z.string().nullable().optional(),
});

const BodySchema = z.object({
  characterId: z.string(),
  mode: z.enum(['new_employee', 'existing_character_variant']).default('existing_character_variant'),
  variant: VariantSchema.default({}),
  provider: z.enum(['openai', 'fal-seedream', 'auto']).default('auto'),
  refs: z.array(z.string()).min(0).max(16).default([]),
  n: z.number().int().min(1).max(10).default(2),
  size: z
    .enum(['1024x1024', '1024x1536', '1536x1024', 'auto', 'auto_2k', 'auto_4k'])
    .default('1024x1024'),
  quality: z.enum(['low', 'medium', 'high', 'auto']).default('high'),
  moderation: z.enum(['auto', 'low']).default('auto'),
  /**
   * Identity lock fidelity — usually "high" for existing characters, can be
   * overridden to "low" in new_employee mode to encourage face variation.
   */
  fidelity: z.enum(['high', 'low']).default('high'),
  /**
   * When true the route does NOT auto-inject the character's active portrait
   * at index 0. Set by the UI when the admin has overridden or cleared the
   * identity anchor tile in the reference stack.
   */
  skipAutoAnchor: z.boolean().default(false),
  requestId: z.string().min(4),
});

async function loadRefBuffer(key: string): Promise<Buffer | null> {
  if (!key.startsWith('portrait/refs/') && !key.startsWith('portrait/')) return null;
  const stat = await statPortrait(key);
  if (!stat) return null;
  return readPortraitBuffer(key);
}

async function fallbackToStaticBuffer(characterId: string): Promise<Buffer | null> {
  const p = path.join(process.cwd(), 'public', 'team', `${characterId}.png`);
  try {
    return await fsp.readFile(p);
  } catch {
    return null;
  }
}

function chainFor(provider: 'openai' | 'fal-seedream' | 'auto'): MediaProvider[] {
  if (provider === 'auto') return ['openai', 'fal-seedream'];
  return [provider];
}

function parseJsonArray(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
  if (typeof raw === 'string') {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
  return [];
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
    const mode = body.mode as GenerationMode;

    const cacheKey = `gen-image:${userId}:${body.requestId}`;
    const cached = getIdempotent<unknown>(cacheKey);
    if (cached) return NextResponse.json(cached);

    // Load structured identity
    const identity = await prisma.characterIdentity.findUnique({
      where: { characterId: body.characterId },
    });
    if (!identity) {
      return NextResponse.json(
        {
          error: 'identity_not_seeded',
          message: `Character "${body.characterId}" heeft nog geen Identity record. Run seed-portrait-identities.ts of maak hem aan via New Employee mode.`,
          characterId: body.characterId,
        },
        { status: 404 }
      );
    }

    // Credentials pre-flight
    const chain = chainFor(body.provider);
    const configuredOpenAI = await hasApiKey(userId, 'openai');
    const configuredFal = await hasApiKey(userId, 'fal');
    const pickableChain = chain.filter((p) =>
      p === 'openai' ? configuredOpenAI : configuredFal
    );
    if (pickableChain.length === 0) {
      return NextResponse.json(
        {
          error: 'api_key_required',
          message:
            'Portret Studio heeft een API key nodig. Voeg er één toe onder Beheer → AI Provider.',
          cta: '/admin?tab=ai-provider',
          missing: chain,
        },
        { status: 409 }
      );
    }

    // Compute overlap warnings (team-safe mode)
    const overlapIds = parseJsonArray(identity.mustNotOverlapWith);
    const others = overlapIds.length
      ? await prisma.characterIdentity.findMany({
          where: { characterId: { in: overlapIds } },
          select: {
            characterId: true,
            displayName: true,
            silhouetteType: true,
            hairUniqueness: true,
            outfitUniqueness: true,
            roleObjectVariant: true,
          },
        })
      : [];
    const warnings: string[] = [];
    for (const o of others) {
      if (identity.silhouetteType && identity.silhouetteType === o.silhouetteType) {
        warnings.push(`silhouette collides with ${o.displayName}`);
      }
      if (identity.hairUniqueness && identity.hairUniqueness === o.hairUniqueness) {
        warnings.push(`hair collides with ${o.displayName}`);
      }
      if (identity.outfitUniqueness && identity.outfitUniqueness === o.outfitUniqueness) {
        warnings.push(`outfit collides with ${o.displayName}`);
      }
      if (identity.roleObjectVariant && identity.roleObjectVariant === o.roleObjectVariant) {
        warnings.push(`role object duplicates ${o.displayName}`);
      }
    }

    // Build structured prompt
    const variantIntent = (body.variant ?? {}) as VariantIntent;
    const prompt = buildIdentityPrompt({
      identity,
      variant: variantIntent,
      mode,
      overlapWarnings: warnings,
    });

    // Estimate cost on the first viable adapter
    const firstAdapter = getImageAdapter(pickableChain[0]!);
    if (!firstAdapter) {
      return NextResponse.json(
        { error: 'No adapter registered for ' + pickableChain[0] },
        { status: 500 }
      );
    }
    const costCents = firstAdapter.estimateCents({
      size: body.size,
      quality: body.quality,
      n: body.n as ImageGenInput['n'],
    });
    reservedProvider = firstAdapter.id;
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

    // Load reference buffers
    const refBuffers: Buffer[] = [];
    const orderedKeys: string[] = body.refs.slice(0, 16);

    // Auto-anchor logic: in existing mode insert current active portrait at slot 0
    // if admin hasn't already explicitly provided a character portrait ref AND
    // hasn't opted out of auto-anchoring via the UI.
    if (mode === 'existing_character_variant' && !body.skipAutoAnchor) {
      const alreadyAnchored = orderedKeys.some((k) =>
        k.startsWith(`portrait/${identity.characterId}/`)
      );
      if (!alreadyAnchored) {
        const activePortrait = await prisma.characterPortrait.findUnique({
          where: { characterId: identity.characterId },
          include: { variant: true },
        });
        const anchorBuf = activePortrait?.variant
          ? await loadRefBuffer(activePortrait.variant.storageKey)
          : await fallbackToStaticBuffer(identity.characterId);
        if (anchorBuf) refBuffers.push(anchorBuf);
      }
    }
    for (const key of orderedKeys) {
      const buf = await loadRefBuffer(key);
      if (buf) refBuffers.push(buf);
    }

    // New-employee mode without refs is fine. Existing mode without refs is not.
    if (mode === 'existing_character_variant' && refBuffers.length === 0) {
      await refundBudget(userId, reservedCents, reservedProvider);
      reservedCents = 0;
      return NextResponse.json(
        {
          error: 'no_reference_images',
          message:
            'Existing mode vereist ten minste een identity anchor. Voeg een referentie toe of promote eerst een portret.',
        },
        { status: 400 }
      );
    }

    const batchId = crypto.randomUUID();
    emitProgress({
      requestId: body.requestId,
      modality: 'image',
      stage: 'generating',
      progress: 0.1,
      provider: pickableChain[0],
    });

    // Fire generation
    const input: ImageGenInput = {
      prompt,
      refImages: refBuffers,
      size: body.size,
      quality: body.quality,
      n: body.n as ImageGenInput['n'],
      moderation: body.moderation,
      fidelity: mode === 'new_employee' ? 'low' : body.fidelity,
      userId,
    };

    let result;
    try {
      result = await generateImageWithFallback(input, pickableChain);
    } catch (err) {
      if (err instanceof CredentialMissingError) {
        await refundBudget(userId, reservedCents, reservedProvider);
        return NextResponse.json(
          { error: 'api_key_required', message: err.message, cta: err.ctaHref },
          { status: 409 }
        );
      }
      if (err instanceof AdapterError && err.code === 'content_policy') {
        await prisma.characterPortraitVariant.create({
          data: {
            batchId,
            characterId: identity.characterId,
            storageKey: '',
            provider: err.provider,
            model: 'n/a',
            size: body.size,
            quality: body.quality,
            moderation: body.moderation,
            inputFidelity: input.fidelity,
            promptSystem: identity.styleLockVersion,
            promptCharacter: JSON.stringify({
              displayName: identity.displayName,
              role: identity.role,
              ageBand: identity.ageBand,
              genderExpression: identity.genderExpression,
            }),
            promptScene: JSON.stringify(variantIntent),
            referenceKeys: JSON.stringify(orderedKeys),
            costCents: 0,
            latencyMs: 0,
            status: 'rejected_policy',
            moderationResult: { reason: err.message, mode },
            createdById: userId,
          },
        });
        await refundBudget(userId, reservedCents, reservedProvider);
        reservedCents = 0;
        emitProgress({
          requestId: body.requestId,
          modality: 'image',
          stage: 'failed',
          progress: 1,
          provider: err.provider,
          message: 'content_policy',
        });
        return NextResponse.json({
          batchId,
          variants: [],
          rejected: true,
          reason: err.message,
        });
      }
      throw err;
    }

    if (result.fallbackFrom) {
      emitFallback({
        requestId: body.requestId,
        fromProvider: result.fallbackFrom.provider,
        toProvider: result.provider,
        reason: result.fallbackFrom.reason,
      });
      await refundBudget(userId, reservedCents, reservedProvider);
      reservedCents = 0;
    }

    // Persist variants
    const persisted: Array<{
      id: string;
      storageKey: string;
      previewKey: string | null;
      costCents: number;
      latencyMs: number;
      provider: MediaProvider;
    }> = [];
    const perVariantCost = Math.ceil(result.costCents / result.outputs.length);
    for (const out of result.outputs) {
      const { key, previewKey } = await savePortraitBuffer(identity.characterId, out.buffer);
      const row = await prisma.characterPortraitVariant.create({
        data: {
          batchId,
          characterId: identity.characterId,
          storageKey: key,
          previewKey,
          provider: result.provider,
          model: result.modelId,
          size: body.size,
          quality: body.quality,
          moderation: body.moderation,
          inputFidelity: input.fidelity,
          promptSystem: identity.styleLockVersion,
          promptCharacter: JSON.stringify({
            mode,
            displayName: identity.displayName,
            role: identity.role,
            ageBand: identity.ageBand,
            genderExpression: identity.genderExpression,
            hair: { color: identity.hairColor, style: identity.hairStyle, texture: identity.hairTexture },
            expressionBaseline: identity.expressionBaseline,
            buildType: identity.buildType,
            wardrobeArchetype: identity.wardrobeArchetype,
            palette: {
              primary: identity.signaturePalettePrimary,
              secondary: identity.signaturePaletteSecondary,
              accent: identity.signaturePaletteAccent,
            },
          }),
          promptScene: JSON.stringify(variantIntent),
          referenceKeys: JSON.stringify(orderedKeys),
          costCents: perVariantCost,
          latencyMs: result.latencyMs,
          status: 'pending_review',
          createdById: userId,
        },
      });
      persisted.push({
        id: row.id,
        storageKey: key,
        previewKey,
        costCents: perVariantCost,
        latencyMs: result.latencyMs,
        provider: result.provider,
      });
      emitVariantReady({
        batchId,
        requestId: body.requestId,
        characterId: identity.characterId,
        modality: 'image',
        provider: result.provider,
        variant: {
          id: row.id,
          storageKey: key,
          previewKey,
          costCents: perVariantCost,
          latencyMs: result.latencyMs,
        },
      });
    }

    await chargeBudget(userId, result.costCents, result.provider);
    reservedCents = 0;

    emitProgress({
      requestId: body.requestId,
      modality: 'image',
      stage: 'done',
      progress: 1,
      provider: result.provider,
    });

    const response = {
      batchId,
      variants: persisted.map((v) => ({
        id: v.id,
        provider: v.provider,
        previewUrl: `/api/portrait-studio/variants/${v.id}/image`,
        costCents: v.costCents,
        latencyMs: v.latencyMs,
      })),
      providerUsed: result.provider,
      fallbackUsed: result.fallbackFrom?.provider ?? null,
      fallbackReason: result.fallbackFrom?.reason ?? null,
      costCents: result.costCents,
      promptSummary: summarizeIntent(identity, variantIntent, mode),
      overlapWarnings: warnings,
    };
    setIdempotent(cacheKey, response);
    console.log(
      `[portrait-studio] ${mode} × ${identity.displayName} → ${persisted.length} variants via ${result.provider} (${result.costCents}¢, ${result.latencyMs}ms)`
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
    console.error('[portrait-studio] generate-image error', err);
    const msg = err instanceof Error ? err.message : 'Generate failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
