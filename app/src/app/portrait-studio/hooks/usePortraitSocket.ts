/**
 * Portrait Studio Socket.IO hook — subscribes to variant-ready / promoted /
 * fallback / progress events and triggers TanStack Query invalidation.
 */
'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';

export interface ProgressEvent {
  requestId: string;
  modality: 'image' | 'video';
  stage: 'queued' | 'uploading' | 'generating' | 'persisting' | 'done' | 'failed';
  progress: number;
  provider?: string;
  message?: string;
}

export interface VariantReadyEvent {
  batchId: string;
  requestId: string;
  characterId: string;
  modality: 'image' | 'video';
  provider: string;
  variant: {
    id: string;
    storageKey: string;
    previewKey?: string | null;
    costCents: number;
    latencyMs: number;
  };
}

export interface PortraitPromotedEvent {
  characterId: string;
  modality: 'image' | 'video';
  storageKey: string;
  variantId: string;
}

export interface FallbackEvent {
  requestId: string;
  fromProvider: string;
  toProvider: string;
  reason: string;
}

type Listener<T> = (evt: T) => void;

export function usePortraitSocket(opts: {
  onProgress?: Listener<ProgressEvent>;
  onVariantReady?: Listener<VariantReadyEvent>;
  onPromoted?: Listener<PortraitPromotedEvent>;
  onFallback?: Listener<FallbackEvent>;
} = {}): { connected: boolean } {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket: Socket = io({
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('portrait:progress', (evt: ProgressEvent) => {
      opts.onProgress?.(evt);
    });
    socket.on('portrait:variant-ready', (evt: VariantReadyEvent) => {
      opts.onVariantReady?.(evt);
      qc.invalidateQueries({ queryKey: ['variants', evt.characterId, evt.modality] });
      qc.invalidateQueries({ queryKey: ['audit'] });
      qc.invalidateQueries({ queryKey: ['budget'] });
    });
    socket.on('portrait:promoted', (evt: PortraitPromotedEvent) => {
      opts.onPromoted?.(evt);
      qc.invalidateQueries({ queryKey: ['portrait', evt.characterId] });
      qc.invalidateQueries({ queryKey: ['clip', evt.characterId] });
      qc.invalidateQueries({ queryKey: ['variants', evt.characterId, 'image'] });
      qc.invalidateQueries({ queryKey: ['variants', evt.characterId, 'video'] });
      // Trigger a React refetch for <img> tags by bumping a query param.
      qc.setQueryData(['portrait-bust', evt.characterId], Date.now());
    });
    socket.on('portrait:fallback', (evt: FallbackEvent) => {
      opts.onFallback?.(evt);
    });

    return () => {
      socket.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { connected };
}
