/**
 * Portrait Studio Socket.IO event emitters.
 * Read from the shared io-store — safe no-op when running under `next dev`.
 */

import { getIO } from './io-store';
import type { MediaProvider } from '@/lib/portrait-studio/providers/types';

export type PortraitModality = 'image' | 'video';

export interface VariantReadyPayload {
  batchId: string;
  requestId: string;
  characterId: string;
  modality: PortraitModality;
  provider: MediaProvider;
  variant: {
    id: string;
    storageKey: string;
    previewKey?: string | null;
    costCents: number;
    latencyMs: number;
  };
}

export interface PortraitPromotedPayload {
  characterId: string;
  modality: PortraitModality;
  storageKey: string;
  variantId: string;
}

export interface FallbackPayload {
  requestId: string;
  fromProvider: MediaProvider;
  toProvider: MediaProvider;
  reason: string;
}

export interface ProgressPayload {
  requestId: string;
  modality: PortraitModality;
  stage:
    | 'queued'
    | 'uploading'
    | 'generating'
    | 'persisting'
    | 'done'
    | 'failed';
  progress: number; // 0..1
  provider?: MediaProvider;
  message?: string;
}

export function emitProgress(payload: ProgressPayload): void {
  getIO()?.emit('portrait:progress', payload);
}

export function emitVariantReady(payload: VariantReadyPayload): void {
  getIO()?.emit('portrait:variant-ready', payload);
}

export function emitPortraitPromoted(payload: PortraitPromotedPayload): void {
  getIO()?.emit('portrait:promoted', payload);
}

export function emitFallback(payload: FallbackPayload): void {
  getIO()?.emit('portrait:fallback', payload);
}
