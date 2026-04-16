'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface GenerateKitBody {
  characterId: string;
  anglePreset: 'basic' | 'standard' | 'full_turnaround';
  expressionPreset: 'minimal' | 'standard' | 'full';
  outputMode: 'portrait' | 'fullbody' | 'higgsfield';
  higgsfieldOptimized: boolean;
  provider: 'openai' | 'fal-seedream' | 'auto';
  size: '1024x1024' | '1024x1536' | '1536x1024';
  quality: 'low' | 'medium' | 'high';
  moderation: 'auto' | 'low';
  requestId: string;
}

export interface PackShot {
  id: string;
  shotName: string;
  angle: string;
  expression: string;
  pose: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  reason: string | null;
  variantId: string | null;
  previewUrl: string | null;
  costCents: number;
  ordinal: number;
  latencyMs?: number | null;
}

export interface Pack {
  id: string;
  name: string;
  preset: string;
  expressionSet: string;
  outputMode: string;
  higgsfieldOptimized: boolean;
  status: string;
  shotCount: number;
  completedCount: number;
  costCents: number;
  provider: string | null;
  createdAt: string;
  shots: PackShot[];
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw json;
  }
  return json as T;
}

export function useGenerateKit() {
  const qc = useQueryClient();
  return useMutation<
    { pack: Pack; shots: PackShot[] },
    { error?: string; message?: string; cta?: string; missing?: string[]; spentCents?: number; capCents?: number },
    GenerateKitBody
  >({
    mutationFn: (body) =>
      post<{ pack: Pack; shots: PackShot[] }>(
        '/api/portrait-studio/generate-kit',
        body
      ),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['packs', vars.characterId] });
      qc.invalidateQueries({ queryKey: ['variants', vars.characterId, 'image'] });
      qc.invalidateQueries({ queryKey: ['budget'] });
    },
  });
}

export function usePacks(characterId: string) {
  return useQuery({
    queryKey: ['packs', characterId],
    queryFn: async () => {
      const res = await fetch(`/api/portrait-studio/packs/${characterId}`);
      if (!res.ok) throw new Error('packs fetch failed');
      return (await res.json()) as { packs: Pack[] };
    },
    refetchInterval: false,
  });
}
