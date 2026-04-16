/**
 * Adapter registry + failover orchestration for Portrait Studio.
 *
 * Adapters self-register at module load time (side-effect import). The
 * registry then exposes lookup + a generateImageWithFallback helper that
 * iterates a provider chain and swallows retryable errors until one
 * adapter succeeds.
 */

import {
  AdapterError,
  type ImageAdapter,
  type ImageGenInput,
  type MediaProvider,
  type MediaResult,
  type VideoAdapter,
} from './types';

export const IMAGE_ADAPTERS = new Map<MediaProvider, ImageAdapter>();
export const VIDEO_ADAPTERS = new Map<MediaProvider, VideoAdapter>();

export function registerImageAdapter(adapter: ImageAdapter): void {
  IMAGE_ADAPTERS.set(adapter.id, adapter);
}

export function registerVideoAdapter(adapter: VideoAdapter): void {
  VIDEO_ADAPTERS.set(adapter.id, adapter);
}

export function getImageAdapter(id: MediaProvider): ImageAdapter | undefined {
  return IMAGE_ADAPTERS.get(id);
}

export function getVideoAdapter(id: MediaProvider): VideoAdapter | undefined {
  return VIDEO_ADAPTERS.get(id);
}

export function listImageAdapters(): ImageAdapter[] {
  return Array.from(IMAGE_ADAPTERS.values());
}

export function listVideoAdapters(): VideoAdapter[] {
  return Array.from(VIDEO_ADAPTERS.values());
}

export interface FallbackResult extends MediaResult {
  /** Set when a prior adapter in the chain failed and we moved to the next one. */
  fallbackFrom?: { provider: MediaProvider; reason: string };
}

/**
 * Iterate the chain and return the first successful MediaResult.
 * Retryable errors (content_policy, rate_limit, network_transient) are
 * swallowed so we advance to the next adapter; non-retryable errors rethrow.
 */
export async function generateImageWithFallback(
  input: ImageGenInput,
  chain: MediaProvider[]
): Promise<FallbackResult> {
  if (chain.length === 0) {
    throw new AdapterError({
      code: 'invalid_input',
      provider: 'openai',
      message: 'generateImageWithFallback: empty chain',
    });
  }

  let previousError: AdapterError | undefined;
  let fallbackFrom: { provider: MediaProvider; reason: string } | undefined;

  for (const id of chain) {
    const adapter = getImageAdapter(id);
    if (!adapter) {
      previousError = new AdapterError({
        code: 'invalid_input',
        provider: id,
        message: `Adapter ${id} not registered`,
      });
      continue;
    }

    try {
      console.log(
        `[portrait-studio] generateImage via ${id} (prompt chars=${input.prompt.length}, refs=${input.refImages.length}, n=${input.n})`
      );
      const result = await adapter.generate(input);
      return { ...result, fallbackFrom };
    } catch (err) {
      const adapterErr =
        err instanceof AdapterError
          ? err
          : new AdapterError({
              code: 'unknown',
              provider: id,
              message: err instanceof Error ? err.message : String(err),
            });

      console.warn(
        `[portrait-studio] ${id} failed (${adapterErr.code}): ${adapterErr.message}`
      );

      // Non-retryable → rethrow. Credential missing is the common case.
      if (!adapterErr.retryable && adapterErr.code !== 'model_not_found') {
        throw adapterErr;
      }

      previousError = adapterErr;
      fallbackFrom = {
        provider: id,
        reason: adapterErr.code,
      };
    }
  }

  // Chain exhausted.
  throw (
    previousError ??
    new AdapterError({
      code: 'unknown',
      provider: chain[0]!,
      message: 'all_providers_exhausted',
    })
  );
}
