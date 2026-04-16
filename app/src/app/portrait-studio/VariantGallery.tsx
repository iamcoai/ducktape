'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Trash2, X, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  usePromoteClip,
  usePromoteImage,
  useRevertClip,
  useRevertImage,
} from './hooks/useGenerate';
import type { FounderColor } from './types';

export interface VariantRow {
  id: string;
  storageKey: string;
  previewKey?: string | null;
  provider: string;
  costCents: number;
  latencyMs: number;
  status: string;
  createdAt: string;
  batchId: string;
  // video-only
  resolution?: string;
  durationSec?: number;
}

type Modality = 'image' | 'video';

function formatCents(n: number): string {
  return `€ ${(n / 100).toFixed(2)}`;
}

function formatProvider(p: string): string {
  if (p === 'openai') return 'OpenAI';
  if (p === 'fal-seedream') return 'Seedream 4.5';
  if (p === 'fal-seedance') return 'Seedance 2.0';
  return p;
}

export function VariantGallery(props: {
  characterId: string;
  modality: Modality;
  color: FounderColor;
}) {
  const { characterId, modality } = props;
  const variants = useQuery({
    queryKey: ['variants', characterId, modality],
    queryFn: async () => {
      const res = await fetch(
        `/api/portrait-studio/variants?characterId=${characterId}&modality=${modality}&limit=60`
      );
      if (!res.ok) throw new Error('variants');
      return (await res.json()) as { variants: VariantRow[]; nextCursor: string | null };
    },
    refetchInterval: 0,
  });
  const active = useQuery({
    queryKey: [modality === 'image' ? 'portrait' : 'clip', characterId],
    queryFn: async () => {
      const res = await fetch(
        modality === 'image'
          ? `/api/portrait-studio/portraits/${characterId}`
          : `/api/portrait-studio/clips/${characterId}`
      );
      if (!res.ok) return { active: null };
      return res.json() as Promise<{
        active: { variantId: string } | null;
      }>;
    },
  });

  const promoteImg = usePromoteImage();
  const promoteClip = usePromoteClip();
  const revertImg = useRevertImage();
  const revertClip = useRevertClip();
  const promote = modality === 'image' ? promoteImg : promoteClip;
  const revert = modality === 'image' ? revertImg : revertClip;

  const [zoomed, setZoomed] = useState<VariantRow | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const qc = useQueryClient();

  async function deleteVariant(v: VariantRow) {
    setDeleteError(null);
    try {
      const res = await fetch(
        `/api/portrait-studio/variants?id=${v.id}&modality=${modality}`,
        { method: 'DELETE' }
      );
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setDeleteError(
          json.message ??
            json.error ??
            `Verwijderen mislukt (HTTP ${res.status}).`
        );
        return;
      }
      // Hard refetch + invalidate downstream queries.
      qc.invalidateQueries({ queryKey: ['variants', characterId, modality] });
      qc.invalidateQueries({ queryKey: ['packs', characterId] });
      qc.invalidateQueries({ queryKey: ['audit'] });
      variants.refetch();
      setPendingDeleteId(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Netwerkfout');
    }
  }

  if (variants.isLoading) {
    return <p className="text-slate-500">Laden…</p>;
  }
  const list = variants.data?.variants ?? [];
  const activeVariantId = active.data?.active?.variantId;

  return (
    <div>
      <div className="flex items-center justify-between mb-[0.5rem]">
        <div>
          <p className="sf-label text-slate-600">
            {modality === 'image' ? 'Portret varianten' : 'Clip varianten'} ({list.length})
          </p>
          <p className="text-[0.75rem] text-slate-500">
            Klik een kaart om te vergroten, kies een favoriet om te activeren. Trash-icoon vraagt om bevestiging — alleen die specifieke variant wordt verwijderd.
          </p>
        </div>
        {activeVariantId && (
          <button
            type="button"
            onClick={() => revert.mutate({ characterId })}
            disabled={revert.isPending}
            className="inline-flex items-center gap-[0.375rem] text-[0.75rem] px-[0.625rem] py-[0.25rem] rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-[0.75rem] w-[0.75rem]" />
            Herstel vorige / standaard
          </button>
        )}
      </div>
      {deleteError && (
        <div
          role="alert"
          className="mb-[0.5rem] rounded-[0.5rem] border border-rose-200 bg-rose-50 text-rose-900 px-[0.625rem] py-[0.375rem] text-[0.75rem] flex items-start justify-between gap-[0.5rem]"
        >
          <span className="flex-1">{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            className="text-[0.6875rem] opacity-70 hover:opacity-100"
          >
            sluit
          </button>
        </div>
      )}
      {list.length === 0 ? (
        <div className="rounded-[0.75rem] border border-dashed border-slate-300 p-[2rem] text-center text-slate-500">
          Nog geen {modality === 'image' ? 'portret varianten' : 'clip varianten'}.
          Genereer hierboven om te starten.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[0.75rem]">
          {list.map((v) => (
            <VariantCard
              key={v.id}
              v={v}
              modality={modality}
              isActive={activeVariantId === v.id}
              color={props.color}
              onPromote={() => promote.mutate({ characterId, variantId: v.id })}
              onZoom={() => setZoomed(v)}
              pendingDelete={pendingDeleteId === v.id}
              onDeleteRequest={() => {
                setDeleteError(null);
                setPendingDeleteId(v.id);
              }}
              onDeleteCancel={() => setPendingDeleteId(null)}
              onDeleteConfirm={() => deleteVariant(v)}
            />
          ))}
        </div>
      )}

      {zoomed && (
        <VariantZoomModal
          v={zoomed}
          modality={modality}
          onClose={() => setZoomed(null)}
          onPromote={() => {
            promote.mutate({ characterId, variantId: zoomed.id });
            setZoomed(null);
          }}
        />
      )}
    </div>
  );
}

function VariantCard(props: {
  v: VariantRow;
  modality: Modality;
  isActive: boolean;
  color: FounderColor;
  onPromote: () => void;
  onZoom: () => void;
  pendingDelete: boolean;
  onDeleteRequest: () => void;
  onDeleteCancel: () => void;
  onDeleteConfirm: () => void;
}) {
  const { v, modality, isActive } = props;
  const mediaUrl =
    modality === 'image'
      ? `/api/portrait-studio/variants/${v.id}/image`
      : `/api/portrait-studio/variants/${v.id}/video`;
  const posterUrl =
    modality === 'video' ? `/api/portrait-studio/variants/${v.id}/image` : mediaUrl;

  return (
    <div
      className={`relative rounded-[0.75rem] overflow-hidden border bg-white ${
        isActive ? 'border-[#3BA7E0] shadow-[0_0_0_3px_rgba(59,167,224,0.12)]' : 'border-slate-200'
      }`}
    >
      <button
        type="button"
        onClick={props.onZoom}
        className="block w-full aspect-[3/4] bg-slate-100 overflow-hidden"
      >
        {modality === 'image' ? (
          <img src={mediaUrl} alt="variant" className="h-full w-full object-cover object-top" />
        ) : (
          <video
            src={mediaUrl}
            poster={posterUrl}
            muted
            loop
            playsInline
            autoPlay
            className="h-full w-full object-cover object-top"
          />
        )}
      </button>
      {v.status === 'rejected_policy' && (
        <div className="absolute top-0 left-0 right-0 bg-rose-500 text-white text-[0.625rem] px-[0.5rem] py-[0.125rem] text-center">
          Geweigerd (policy)
        </div>
      )}
      <div className="p-[0.5rem]">
        <div className="flex items-center justify-between text-[0.6875rem] text-slate-500 mb-[0.25rem]">
          <span className="font-semibold text-slate-700">{formatProvider(v.provider)}</span>
          <span>{formatCents(v.costCents)}</span>
        </div>
        <div className="flex items-center gap-[0.25rem]">
          {isActive ? (
            <span className="inline-flex items-center gap-[0.25rem] text-[0.6875rem] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-[0.375rem] py-[0.125rem]">
              <Check className="h-[0.625rem] w-[0.625rem]" /> Actief
            </span>
          ) : (
            <button
              type="button"
              onClick={props.onPromote}
              className="flex-1 text-[0.75rem] px-[0.5rem] py-[0.25rem] rounded-full bg-[#3BA7E0] text-white hover:bg-[#2a8fc2]"
            >
              Maak actief
            </button>
          )}
          <a
            href={mediaUrl}
            download
            className="text-slate-500 hover:text-slate-700 p-[0.25rem]"
            aria-label="Download"
          >
            <Download className="h-[0.875rem] w-[0.875rem]" />
          </a>
          {!props.pendingDelete ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                props.onDeleteRequest();
              }}
              className="text-slate-500 hover:text-rose-600 p-[0.25rem]"
              aria-label={`Verwijder variant ${v.id}`}
              title="Verwijder deze variant"
            >
              <Trash2 className="h-[0.875rem] w-[0.875rem]" />
            </button>
          ) : (
            <span
              className="inline-flex items-center gap-[0.125rem] rounded-full bg-rose-50 border border-rose-200 px-[0.25rem]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={props.onDeleteCancel}
                className="p-[0.125rem] text-slate-500 hover:text-slate-700"
                aria-label="Annuleer verwijderen"
                title="Annuleer"
              >
                <X className="h-[0.75rem] w-[0.75rem]" />
              </button>
              <button
                type="button"
                onClick={props.onDeleteConfirm}
                className="p-[0.125rem] text-rose-600 hover:text-rose-800"
                aria-label="Bevestig verwijderen"
                title="Klik nogmaals om te bevestigen"
              >
                <Check className="h-[0.75rem] w-[0.75rem]" />
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function VariantZoomModal(props: {
  v: VariantRow;
  modality: Modality;
  onClose: () => void;
  onPromote: () => void;
}) {
  const { v, modality } = props;
  const mediaUrl =
    modality === 'image'
      ? `/api/portrait-studio/variants/${v.id}/image`
      : `/api/portrait-studio/variants/${v.id}/video`;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-[1rem]"
      role="dialog"
      aria-modal="true"
      onClick={props.onClose}
    >
      <div
        className="relative max-w-[80vw] max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {modality === 'image' ? (
          <img
            src={mediaUrl}
            alt="variant"
            className="max-w-[80vw] max-h-[85vh] rounded-[1rem] shadow-[0_2rem_6rem_rgba(0,0,0,0.4)]"
          />
        ) : (
          <video
            src={mediaUrl}
            controls
            autoPlay
            loop
            className="max-w-[80vw] max-h-[85vh] rounded-[1rem] shadow-[0_2rem_6rem_rgba(0,0,0,0.4)]"
          />
        )}
        <div className="mt-[0.75rem] flex gap-[0.5rem] justify-end">
          <a
            href={mediaUrl}
            download
            className="inline-flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-full bg-white/10 text-white hover:bg-white/20 border border-white/30"
          >
            <Download className="h-[0.875rem] w-[0.875rem]" />
            Download
          </a>
          <button
            type="button"
            onClick={props.onPromote}
            className="inline-flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-full bg-[#3BA7E0] text-white"
          >
            <Check className="h-[0.875rem] w-[0.875rem]" />
            Maak actief
          </button>
          <button
            type="button"
            onClick={props.onClose}
            className="inline-flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-full bg-white/10 text-white border border-white/30"
          >
            <X className="h-[0.875rem] w-[0.875rem]" />
            Sluit
          </button>
        </div>
      </div>
    </div>
  );
}
