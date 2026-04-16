/**
 * Integer-cent pricing tables for Portrait Studio.
 *
 * Sources:
 *   - OpenAI gpt-image-1.5: https://www.aifreeapi.com/en/posts/gpt-image-1-5-pricing
 *     (low ≈ $0.009, medium ≈ $0.034, high ≈ $0.134 @ 1024²)
 *   - Seedream 4.5 via fal: $0.04 flat regardless of size/quality
 *   - Seedance 2.0 via fal: fast_720p $0.2419/s, standard_720p $0.30/s,
 *     fast_480p $0.15/s, standard_480p $0.20/s
 */

import type {
  ImageQuality,
  ImageSize,
  MediaProvider,
  VideoResolution,
  VideoTier,
} from './providers/types';

// OpenAI — integer cents, rounded up so estimate never undercharges.
export const OPENAI_IMAGE_PRICE_CENTS: Record<
  string, // `${quality}_${size}`
  number
> = {
  low_1024x1024: 1,
  medium_1024x1024: 4,
  high_1024x1024: 14,
  auto_1024x1024: 14,

  low_1024x1536: 2,
  medium_1024x1536: 6,
  high_1024x1536: 20,
  auto_1024x1536: 20,

  low_1536x1024: 2,
  medium_1536x1024: 6,
  high_1536x1024: 20,
  auto_1536x1024: 20,

  // Fallbacks for "auto" size (rare; treat as 1024²).
  low_auto: 1,
  medium_auto: 4,
  high_auto: 14,
  auto_auto: 14,
};

export const SEEDREAM_FLAT_CENTS = 4; // $0.04 per variant, all sizes.

export const SEEDANCE_PER_SECOND_CENTS: Record<
  `${VideoTier}_${VideoResolution}`,
  number
> = {
  fast_720p: 25, // $0.2419/sec rounded up
  standard_720p: 31, // $0.3024/sec rounded up
  fast_480p: 15,
  standard_480p: 20,
};

export function estimateImageCostCents(
  provider: MediaProvider,
  _model: string,
  quality: ImageQuality,
  size: ImageSize,
  n: number
): number {
  if (provider === 'fal-seedream') return n * SEEDREAM_FLAT_CENTS;
  if (provider === 'fal-seedance') return 0; // not used for image
  const key = `${quality}_${size}`;
  const unit = OPENAI_IMAGE_PRICE_CENTS[key] ?? 14;
  return n * unit;
}

export function estimateVideoCostCents(
  resolution: VideoResolution,
  tier: VideoTier,
  durationSec: number
): number {
  const key = `${tier}_${resolution}` as const;
  const perSec = SEEDANCE_PER_SECOND_CENTS[key] ?? 25;
  return Math.ceil(perSec * durationSec);
}

export function formatCents(cents: number): string {
  return `€ ${(cents / 100).toFixed(2)}`;
}
