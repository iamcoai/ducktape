/**
 * Provider-agnostic interface for image + video generation inside Portrait Studio.
 *
 * Inspired by Vercel AI SDK's generateImage pattern, tailored for our
 * reference-image + storage needs. Each adapter wraps one vendor's SDK and
 * returns materialised Buffer outputs so we never depend on vendor CDNs.
 */

export type MediaProvider = 'openai' | 'fal-seedream' | 'fal-seedance';

export type ImageSize =
  | '1024x1024'
  | '1024x1536'
  | '1536x1024'
  | 'auto'
  | 'auto_2k'
  | 'auto_4k';

export type ImageQuality = 'low' | 'medium' | 'high' | 'auto';
export type Moderation = 'auto' | 'low';
export type Fidelity = 'high' | 'low';

export interface ImageGenInput {
  /** Full prompt, already contains the locked COCREATORS style header. */
  prompt: string;
  /** Buffers in order; first = identity anchor. */
  refImages: Buffer[];
  size: ImageSize;
  quality: ImageQuality;
  n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  moderation: Moderation;
  fidelity: Fidelity;
  /** Optional: who initiated this generation (for fal ref upload scoping). */
  userId: string;
}

export type VideoResolution = '480p' | '720p';
export type VideoTier = 'fast' | 'standard';
export type VideoDuration = 4 | 5 | 6 | 7 | 8;

export interface VideoGenInput {
  prompt: string;
  startImage: Buffer;
  endImage?: Buffer;
  durationSec: VideoDuration;
  resolution: VideoResolution;
  tier: VideoTier;
  audio: boolean;
  userId: string;
}

export interface MediaResult {
  provider: MediaProvider;
  modelId: string;
  outputs: { buffer: Buffer; mimeType: string; durationSec?: number }[];
  costCents: number;
  latencyMs: number;
  rawResponse: unknown;
}

export interface ImageAdapter {
  readonly id: MediaProvider;
  readonly displayName: string;
  readonly supportsFidelity: boolean;
  readonly maxRefs: number;
  readonly supportedSizes: readonly string[];
  generate(input: ImageGenInput): Promise<MediaResult>;
  estimateCents(input: Pick<ImageGenInput, 'size' | 'quality' | 'n'>): number;
}

export interface VideoAdapter {
  readonly id: MediaProvider;
  readonly displayName: string;
  readonly supportedResolutions: readonly VideoResolution[];
  readonly maxDurationSec: number;
  generate(input: VideoGenInput): Promise<MediaResult>;
  estimateCents(
    input: Pick<VideoGenInput, 'resolution' | 'tier' | 'durationSec'>
  ): number;
}

/** Error codes an adapter may throw with. */
export type AdapterErrorCode =
  | 'content_policy'
  | 'rate_limit'
  | 'network_transient'
  | 'credential_missing'
  | 'model_not_found'
  | 'invalid_input'
  | 'unknown';

export class AdapterError extends Error {
  code: AdapterErrorCode;
  provider: MediaProvider;
  httpStatus?: number;
  retryable: boolean;

  constructor(opts: {
    code: AdapterErrorCode;
    provider: MediaProvider;
    message: string;
    httpStatus?: number;
    retryable?: boolean;
  }) {
    super(opts.message);
    this.name = 'AdapterError';
    this.code = opts.code;
    this.provider = opts.provider;
    this.httpStatus = opts.httpStatus;
    this.retryable =
      opts.retryable ??
      (opts.code === 'content_policy' ||
        opts.code === 'rate_limit' ||
        opts.code === 'network_transient');
  }
}

export class CredentialMissingError extends AdapterError {
  ctaHref: string;

  constructor(provider: MediaProvider, ctaHref = '/admin?tab=ai-provider') {
    super({
      provider,
      code: 'credential_missing',
      message: `No API key configured for ${provider}. Add one under Beheer → AI Provider.`,
      retryable: false,
    });
    this.name = 'CredentialMissingError';
    this.ctaHref = ctaHref;
  }
}
