/**
 * OpenAI gpt-image-1.5 adapter. Uses `/v1/images/edits` with
 * `input_fidelity: 'high'` for deterministic face/identity preservation.
 * Self-registers on import.
 */

import OpenAI, { APIError, toFile } from 'openai';
import {
  AdapterError,
  type ImageAdapter,
  type ImageGenInput,
  type ImageSize,
  type MediaResult,
} from './types';
import { getOpenAIApiKey } from './credentials';
import { estimateImageCostCents } from '../pricing';
import { registerImageAdapter } from './registry';

const OPENAI_IMAGE_MODELS = ['gpt-image-1.5', 'gpt-image-1'] as const;
type OpenAIImageModel = (typeof OPENAI_IMAGE_MODELS)[number];

const SUPPORTED_SIZES = [
  '1024x1024',
  '1024x1536',
  '1536x1024',
  'auto',
] as const;

function mapOpenAIError(
  err: unknown,
  provider: 'openai' = 'openai'
): AdapterError {
  if (err instanceof APIError) {
    const body =
      (err as { error?: { code?: string; type?: string } }).error ?? undefined;
    const rawCode =
      body?.code ?? body?.type ?? err.code ?? String(err.status ?? '');
    const msg = err.message ?? 'OpenAI API error';
    const httpStatus = err.status;

    if (
      rawCode === 'content_policy_violation' ||
      rawCode === 'moderation_blocked' ||
      /content.?policy|moderation/i.test(msg)
    ) {
      return new AdapterError({
        code: 'content_policy',
        provider,
        message: msg,
        httpStatus,
      });
    }
    if (
      rawCode === 'rate_limit_exceeded' ||
      httpStatus === 429
    ) {
      return new AdapterError({
        code: 'rate_limit',
        provider,
        message: msg,
        httpStatus,
      });
    }
    if (httpStatus && httpStatus >= 500 && httpStatus < 600) {
      return new AdapterError({
        code: 'network_transient',
        provider,
        message: msg,
        httpStatus,
      });
    }
    if (rawCode === 'model_not_found' || httpStatus === 404) {
      return new AdapterError({
        code: 'model_not_found',
        provider,
        message: msg,
        httpStatus,
      });
    }
    if (httpStatus === 401 || httpStatus === 403) {
      return new AdapterError({
        code: 'credential_missing',
        provider,
        message: msg,
        httpStatus,
      });
    }
    return new AdapterError({
      code: 'unknown',
      provider,
      message: msg,
      httpStatus,
    });
  }
  const msg = err instanceof Error ? err.message : String(err);
  return new AdapterError({ code: 'unknown', provider, message: msg });
}

async function edit(
  client: OpenAI,
  model: OpenAIImageModel,
  input: ImageGenInput,
  normalisedSize: Exclude<ImageSize, 'auto_2k' | 'auto_4k'>
): Promise<{ data: { b64_json?: string }[] }> {
  const files = await Promise.all(
    input.refImages.map((buf, i) =>
      toFile(buf, `ref-${i}.png`, { type: 'image/png' })
    )
  );
  // `images.edit` returns `ImagesResponse` for non-streaming calls. The SDK
  // accepts a handful of undocumented passthrough fields (moderation, etc.) that
  // are part of the OpenAI HTTP API but not yet in the .d.ts — we cast around
  // the type guard so the body reaches the server unaltered.
  const body: Record<string, unknown> = {
    model,
    image: files,
    prompt: input.prompt,
    n: input.n,
    size: normalisedSize,
    quality: input.quality === 'auto' ? 'auto' : input.quality,
    input_fidelity: input.fidelity,
    moderation: input.moderation,
    output_format: 'png',
  };
  const resp = await client.images.edit(
    body as unknown as Parameters<typeof client.images.edit>[0]
  );
  return resp as unknown as { data: { b64_json?: string }[] };
}

export class OpenAIImageAdapter implements ImageAdapter {
  readonly id = 'openai' as const;
  readonly displayName = 'OpenAI gpt-image-1.5';
  readonly supportsFidelity = true;
  readonly maxRefs = 16;
  readonly supportedSizes = SUPPORTED_SIZES;

  estimateCents(input: Pick<ImageGenInput, 'size' | 'quality' | 'n'>): number {
    return estimateImageCostCents(
      'openai',
      'gpt-image-1.5',
      input.quality,
      input.size,
      input.n
    );
  }

  async generate(input: ImageGenInput): Promise<MediaResult> {
    const apiKey = await getOpenAIApiKey(input.userId);
    const client = new OpenAI({
      apiKey,
      baseURL: 'https://api.openai.com/v1',
    });

    // Normalise auto_2k/auto_4k (Seedream-only sizes) → OpenAI's auto.
    const normalisedSize = (
      input.size === 'auto_2k' || input.size === 'auto_4k'
        ? 'auto'
        : input.size
    ) as Exclude<ImageSize, 'auto_2k' | 'auto_4k'>;

    const t0 = Date.now();
    let model: OpenAIImageModel = 'gpt-image-1.5';
    let resp;
    try {
      resp = await edit(client, model, input, normalisedSize);
    } catch (err) {
      const mapped = mapOpenAIError(err);
      if (mapped.code === 'model_not_found') {
        console.warn(
          '[portrait-studio] gpt-image-1.5 not available, retrying with gpt-image-1'
        );
        model = 'gpt-image-1';
        try {
          resp = await edit(client, model, input, normalisedSize);
        } catch (err2) {
          throw mapOpenAIError(err2);
        }
      } else {
        throw mapped;
      }
    }

    const latencyMs = Date.now() - t0;
    const outputs: { buffer: Buffer; mimeType: string }[] = [];
    for (const d of resp.data ?? []) {
      if (!d.b64_json) continue;
      outputs.push({
        buffer: Buffer.from(d.b64_json, 'base64'),
        mimeType: 'image/png',
      });
    }

    if (outputs.length === 0) {
      throw new AdapterError({
        code: 'unknown',
        provider: 'openai',
        message: 'OpenAI returned no images',
      });
    }

    return {
      provider: 'openai',
      modelId: model,
      outputs,
      costCents: this.estimateCents(input),
      latencyMs,
      rawResponse: resp,
    };
  }
}

export const openaiImageAdapter = new OpenAIImageAdapter();
registerImageAdapter(openaiImageAdapter);
