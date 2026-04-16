/**
 * Generation hooks: POST to /generate-image or /generate-video, return
 * structured result + errors that the UI can render as banners.
 */
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

export interface VariantIntentBody {
  // Framing
  pose?: string | null;
  crop?: string | null;
  cameraAngle?: string | null;
  expressionIntensity?: string | null;
  // Interaction
  action?: string | null;
  objectPresentation?: string | null;
  // Atmosphere
  mood?: string | null;
  lighting?: string | null;
  backgroundGradient?: string[] | null;
  gradientStyle?: string | null;
  // Outfit
  outfitVariation?: string | null;
}

export interface GenerateImageBody {
  characterId: string;
  provider: 'openai' | 'fal-seedream' | 'auto';
  mode?: 'new_employee' | 'existing_character_variant';
  variant?: VariantIntentBody;
  /** Legacy fields kept for backward-compat — ignored by v2 route. */
  promptCharacter?: string;
  promptScene?: string;
  refs: string[];
  /**
   * When true the server will NOT inject the character's active portrait at
   * index 0 automatically. Set this when the admin has overridden or cleared
   * the identity anchor in the UI.
   */
  skipAutoAnchor?: boolean;
  n: number;
  size: '1024x1024' | '1024x1536' | '1536x1024' | 'auto' | 'auto_2k' | 'auto_4k';
  quality: 'low' | 'medium' | 'high' | 'auto';
  moderation: 'auto' | 'low';
  fidelity: 'high' | 'low';
  requestId: string;
}

export interface GenerateVideoBody {
  characterId: string;
  promptMotion: string;
  startRefKey?: string;
  endRefKey?: string;
  durationSec: 4 | 5 | 6 | 7 | 8;
  resolution: '480p' | '720p';
  tier: 'fast' | 'standard';
  audio: boolean;
  requestId: string;
}

export interface GenerateResponse {
  batchId: string;
  variants: Array<{
    id: string;
    provider: string;
    previewUrl: string;
    posterUrl?: string;
    costCents: number;
    latencyMs?: number;
    durationSec?: number;
  }>;
  providerUsed?: string;
  fallbackUsed?: string | null;
  fallbackReason?: string | null;
  costCents?: number;
  rejected?: boolean;
  suggestion?: string;
  reason?: string;
  error?: string;
  message?: string;
  cta?: string;
  missing?: string[];
  spentCents?: number;
  capCents?: number;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: GenerateResponse = { ...json, error: json.error ?? 'generate_failed' };
    throw err;
  }
  return json as T;
}

export function useGenerateImage() {
  const qc = useQueryClient();
  return useMutation<GenerateResponse, GenerateResponse, GenerateImageBody>({
    mutationFn: (body) => post<GenerateResponse>('/api/portrait-studio/generate-image', body),
    onSuccess: (_data, body) => {
      qc.invalidateQueries({ queryKey: ['variants', body.characterId, 'image'] });
      qc.invalidateQueries({ queryKey: ['budget'] });
      qc.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useGenerateVideo() {
  const qc = useQueryClient();
  return useMutation<GenerateResponse, GenerateResponse, GenerateVideoBody>({
    mutationFn: (body) => post<GenerateResponse>('/api/portrait-studio/generate-video', body),
    onSuccess: (_data, body) => {
      qc.invalidateQueries({ queryKey: ['variants', body.characterId, 'video'] });
      qc.invalidateQueries({ queryKey: ['budget'] });
      qc.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function usePromoteImage() {
  const qc = useQueryClient();
  return useMutation<
    unknown,
    unknown,
    { characterId: string; variantId: string }
  >({
    mutationFn: async ({ characterId, variantId }) => {
      const res = await fetch(`/api/portrait-studio/portraits/${characterId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ variantId }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['portrait', v.characterId] });
      qc.invalidateQueries({ queryKey: ['variants', v.characterId, 'image'] });
    },
  });
}

export function usePromoteClip() {
  const qc = useQueryClient();
  return useMutation<
    unknown,
    unknown,
    { characterId: string; variantId: string }
  >({
    mutationFn: async ({ characterId, variantId }) => {
      const res = await fetch(`/api/portrait-studio/clips/${characterId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ variantId }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['clip', v.characterId] });
      qc.invalidateQueries({ queryKey: ['variants', v.characterId, 'video'] });
    },
  });
}

export function useRevertImage() {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, { characterId: string }>({
    mutationFn: async ({ characterId }) => {
      const res = await fetch(`/api/portrait-studio/portraits/${characterId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['portrait', v.characterId] });
    },
  });
}

export function useRevertClip() {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, { characterId: string }>({
    mutationFn: async ({ characterId }) => {
      const res = await fetch(`/api/portrait-studio/clips/${characterId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['clip', v.characterId] });
    },
  });
}
