/**
 * fal.ai Seedream 4.5 adapter — image generation / edit via ByteDance model.
 * Self-registers on import.
 */

import { createFalClient } from '@fal-ai/client';
import {
  AdapterError,
  type ImageAdapter,
  type ImageGenInput,
  type ImageSize,
  type MediaResult,
} from './types';
import { getFalApiKey } from './credentials';
import {
  bufferToDataUri,
  saveRefBuffer,
  shouldUseDataUris,
} from '../storage';
import { estimateImageCostCents } from '../pricing';
import { registerImageAdapter } from './registry';

const SUPPORTED_SIZES = [
  '1024x1024',
  '1024x1536',
  '1536x1024',
  'auto',
  'auto_2k',
  'auto_4k',
] as const;

const SIZE_MAP: Record<string, string> = {
  '1024x1024': 'square_hd',
  '1024x1536': 'portrait_16_9',
  '1536x1024': 'landscape_16_9',
  auto: 'square_hd',
  auto_2k: 'auto_2K',
  auto_4k: 'auto_4K',
};

const ENDPOINT = 'fal-ai/bytedance/seedream/v4/edit';

async function uploadRefsToUrls(
  bufs: Buffer[]
): Promise<string[]> {
  if (shouldUseDataUris()) {
    return bufs.map((b) => bufferToDataUri(b, 'image/png'));
  }
  const urls: string[] = [];
  for (const buf of bufs) {
    const { absoluteUrl } = await saveRefBuffer(buf, 'png');
    urls.push(absoluteUrl);
  }
  return urls;
}

function mapFalError(err: unknown): AdapterError {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    (err as { status?: number; response?: { status?: number } } | null)?.status ??
    (err as { response?: { status?: number } } | null)?.response?.status;
  const lower = msg.toLowerCase();
  if (
    lower.includes('content_policy') ||
    lower.includes('safety') ||
    lower.includes('nsfw') ||
    lower.includes('blocked')
  ) {
    return new AdapterError({
      code: 'content_policy',
      provider: 'fal-seedream',
      message: msg,
      httpStatus: status,
    });
  }
  if (status === 429 || lower.includes('rate') || lower.includes('quota')) {
    return new AdapterError({
      code: 'rate_limit',
      provider: 'fal-seedream',
      message: msg,
      httpStatus: status,
    });
  }
  if (lower.includes('timeout') || (status && status >= 500 && status < 600)) {
    return new AdapterError({
      code: 'network_transient',
      provider: 'fal-seedream',
      message: msg,
      httpStatus: status,
    });
  }
  if (status === 401 || status === 403 || lower.includes('unauthor')) {
    return new AdapterError({
      code: 'credential_missing',
      provider: 'fal-seedream',
      message: msg,
      httpStatus: status,
    });
  }
  return new AdapterError({
    code: 'unknown',
    provider: 'fal-seedream',
    message: msg,
    httpStatus: status,
  });
}

export class FalSeedreamAdapter implements ImageAdapter {
  readonly id = 'fal-seedream' as const;
  readonly displayName = 'Seedream 4.5 (fal.ai)';
  readonly supportsFidelity = false;
  readonly maxRefs = 10;
  readonly supportedSizes = SUPPORTED_SIZES;

  estimateCents(input: Pick<ImageGenInput, 'size' | 'quality' | 'n'>): number {
    return estimateImageCostCents(
      'fal-seedream',
      'seedream-4.5',
      input.quality,
      input.size,
      input.n
    );
  }

  async generate(input: ImageGenInput): Promise<MediaResult> {
    if (input.fidelity === 'high') {
      console.warn(
        '[portrait-studio] Seedream ignores fidelity:high — prompt-driven identity only'
      );
    }

    const apiKey = await getFalApiKey(input.userId);
    const client = createFalClient({ credentials: apiKey });

    const urls = await uploadRefsToUrls(input.refImages.slice(0, this.maxRefs));
    const mapped = SIZE_MAP[input.size] ?? 'square_hd';

    const t0 = Date.now();
    let resp;
    try {
      const falInput = {
        prompt: input.prompt,
        image_urls: urls,
        image_size: mapped,
        num_images: input.n,
        enable_safety_checker: input.moderation !== 'low',
      };
      // fal's generated endpoint types evolve; keep a narrow unknown cast here.
      resp = await client.subscribe(ENDPOINT, {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: falInput as any,
        logs: false,
      });
    } catch (err) {
      throw mapFalError(err);
    }
    const latencyMs = Date.now() - t0;

    const data = (resp as { data?: { images?: { url?: string }[] } }).data;
    const images = data?.images ?? [];

    const outputs: { buffer: Buffer; mimeType: string }[] = [];
    for (const img of images) {
      if (!img.url) continue;
      const fetched = await fetch(img.url);
      if (!fetched.ok) continue;
      const ab = await fetched.arrayBuffer();
      outputs.push({
        buffer: Buffer.from(ab),
        mimeType: 'image/png',
      });
    }

    if (outputs.length === 0) {
      throw new AdapterError({
        code: 'unknown',
        provider: 'fal-seedream',
        message: 'Seedream returned no images',
      });
    }

    return {
      provider: 'fal-seedream',
      modelId: ENDPOINT,
      outputs,
      costCents: this.estimateCents(input),
      latencyMs,
      rawResponse: resp,
    };
  }
}

export const falSeedreamAdapter = new FalSeedreamAdapter();
registerImageAdapter(falSeedreamAdapter);
