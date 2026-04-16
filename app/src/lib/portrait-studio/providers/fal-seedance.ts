/**
 * fal.ai Seedance 2.0 adapter — image-to-video for AI-employee intro clips.
 * Self-registers on import.
 */

import { createFalClient } from '@fal-ai/client';
import {
  AdapterError,
  type MediaResult,
  type VideoAdapter,
  type VideoGenInput,
  type VideoResolution,
} from './types';
import { getFalApiKey } from './credentials';
import {
  bufferToDataUri,
  saveRefBuffer,
  shouldUseDataUris,
} from '../storage';
import { estimateVideoCostCents } from '../pricing';
import { registerVideoAdapter } from './registry';

const STANDARD_ENDPOINT = 'fal-ai/bytedance/seedance/v1/pro/image-to-video';
const FAST_ENDPOINT = 'fal-ai/bytedance/seedance/v1/lite/image-to-video';

async function uploadRefToUrl(buf: Buffer): Promise<string> {
  if (shouldUseDataUris()) return bufferToDataUri(buf, 'image/png');
  const { absoluteUrl } = await saveRefBuffer(buf, 'png');
  return absoluteUrl;
}

function mapFalError(err: unknown): AdapterError {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    (err as { status?: number; response?: { status?: number } } | null)?.status ??
    (err as { response?: { status?: number } } | null)?.response?.status;
  const lower = msg.toLowerCase();
  if (lower.includes('safety') || lower.includes('nsfw') || lower.includes('blocked')) {
    return new AdapterError({
      code: 'content_policy',
      provider: 'fal-seedance',
      message: msg,
      httpStatus: status,
    });
  }
  if (status === 429 || lower.includes('rate') || lower.includes('quota')) {
    return new AdapterError({
      code: 'rate_limit',
      provider: 'fal-seedance',
      message: msg,
      httpStatus: status,
    });
  }
  if (lower.includes('timeout') || (status && status >= 500 && status < 600)) {
    return new AdapterError({
      code: 'network_transient',
      provider: 'fal-seedance',
      message: msg,
      httpStatus: status,
    });
  }
  if (status === 401 || status === 403 || lower.includes('unauthor')) {
    return new AdapterError({
      code: 'credential_missing',
      provider: 'fal-seedance',
      message: msg,
      httpStatus: status,
    });
  }
  return new AdapterError({
    code: 'unknown',
    provider: 'fal-seedance',
    message: msg,
    httpStatus: status,
  });
}

export class FalSeedanceAdapter implements VideoAdapter {
  readonly id = 'fal-seedance' as const;
  readonly displayName = 'Seedance 2.0 (fal.ai)';
  readonly supportedResolutions: readonly VideoResolution[] = ['480p', '720p'];
  readonly maxDurationSec = 15;

  estimateCents(
    input: Pick<VideoGenInput, 'resolution' | 'tier' | 'durationSec'>
  ): number {
    return estimateVideoCostCents(input.resolution, input.tier, input.durationSec);
  }

  async generate(input: VideoGenInput): Promise<MediaResult> {
    const apiKey = await getFalApiKey(input.userId);
    const client = createFalClient({ credentials: apiKey });

    const startUrl = await uploadRefToUrl(input.startImage);
    const endUrl = input.endImage ? await uploadRefToUrl(input.endImage) : undefined;

    const endpoint = input.tier === 'fast' ? FAST_ENDPOINT : STANDARD_ENDPOINT;
    const payload: Record<string, unknown> = {
      prompt: input.prompt,
      image_url: startUrl,
      resolution: input.resolution,
      duration: String(input.durationSec),
    };
    if (endUrl) payload.end_image_url = endUrl;
    if (input.audio === false) payload.generate_audio = false;

    const t0 = Date.now();
    let resp;
    try {
      resp = await client.subscribe(endpoint, {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: payload as any,
        logs: false,
      });
    } catch (err) {
      throw mapFalError(err);
    }
    const latencyMs = Date.now() - t0;

    const data = (resp as { data?: { video?: { url?: string } } }).data;
    const videoUrl = data?.video?.url;
    if (!videoUrl) {
      throw new AdapterError({
        code: 'unknown',
        provider: 'fal-seedance',
        message: 'Seedance returned no video URL',
      });
    }

    const fetched = await fetch(videoUrl);
    if (!fetched.ok) {
      throw new AdapterError({
        code: 'network_transient',
        provider: 'fal-seedance',
        message: `Failed to fetch generated video (${fetched.status})`,
      });
    }
    const ab = await fetched.arrayBuffer();

    return {
      provider: 'fal-seedance',
      modelId: endpoint,
      outputs: [
        {
          buffer: Buffer.from(ab),
          mimeType: 'video/mp4',
          durationSec: input.durationSec,
        },
      ],
      costCents: this.estimateCents(input),
      latencyMs,
      rawResponse: resp,
    };
  }
}

export const falSeedanceAdapter = new FalSeedanceAdapter();
registerVideoAdapter(falSeedanceAdapter);
