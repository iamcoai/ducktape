'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ImageOff,
  Pencil,
  Plus,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';

export interface RefSlot {
  storageKey: string;
  previewUrl: string;
  sizeBytes?: number;
  label?: string;
}

/**
 * Slot 1 (the identity anchor) state.
 * - auto     : use props.activePortraitUrl (the character's active portrait)
 * - override : use a user-uploaded image as anchor
 * - cleared  : no anchor injected at all — user-uploaded refs become slot 1
 */
export type AnchorState =
  | { mode: 'auto' }
  | { mode: 'override'; slot: RefSlot }
  | { mode: 'cleared' };

export function ReferenceStack(props: {
  characterId: string;
  activePortraitUrl: string;
  slots: RefSlot[];
  onChange: (slots: RefSlot[]) => void;
  anchor?: AnchorState;
  onAnchorChange?: (next: AnchorState) => void;
  maxWarn?: number;
}) {
  const max = 16;
  const maxWarn = props.maxWarn ?? 10;
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const slotFileInput = useRef<HTMLInputElement | null>(null);
  const anchorFileInput = useRef<HTMLInputElement | null>(null);

  const anchor: AnchorState = props.anchor ?? { mode: 'auto' };

  const uploadRef = useCallback(async (file: File): Promise<RefSlot | null> => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/portrait-studio/upload-ref', {
      method: 'POST',
      body: form,
    });
    if (!res.ok) return null;
    const json = await res.json();
    return {
      storageKey: json.storageKey,
      previewUrl: json.previewUrl,
      sizeBytes: json.sizeBytes,
    };
  }, []);

  const uploadSlot = useCallback(
    async (file: File) => {
      const slot = await uploadRef(file);
      if (slot) props.onChange([...props.slots, slot]);
    },
    [props, uploadRef]
  );

  const uploadAnchor = useCallback(
    async (file: File) => {
      const slot = await uploadRef(file);
      if (slot) props.onAnchorChange?.({ mode: 'override', slot });
    },
    [props, uploadRef]
  );

  // Paste handler writes to the regular slot pool (anchor change is always explicit).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items ?? [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            uploadSlot(file);
            e.preventDefault();
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [uploadSlot]);

  const onDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const next = [...props.slots];
    const [removed] = next.splice(dragIdx, 1);
    next.splice(targetIdx, 0, removed!);
    props.onChange(next);
    setDragIdx(null);
  };

  const remove = (idx: number) => {
    const next = props.slots.slice();
    next.splice(idx, 1);
    props.onChange(next);
  };

  const anchorPreviewUrl =
    anchor.mode === 'override'
      ? anchor.slot.previewUrl
      : anchor.mode === 'auto'
        ? props.activePortraitUrl
        : null;

  const anchorBadge =
    anchor.mode === 'override' ? 'Custom' : anchor.mode === 'auto' ? 'Auto' : 'Leeg';

  const totalVisibleSlots =
    (anchor.mode === 'cleared' ? 0 : 1) + props.slots.length;

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <p className="sf-label text-slate-600">Referentie stack</p>
          <p className="text-[0.75rem] text-slate-500 mt-[0.125rem]">
            Slot 1 is de identity anchor (actief portret). Vervang of verwijder hem als je een andere anchor wilt. Sleep om te ordenen, plak met ⌘V voor extra refs.
          </p>
        </div>
        <div className="flex items-center gap-[0.5rem]">
          <button
            type="button"
            onClick={() => slotFileInput.current?.click()}
            className="inline-flex items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] rounded-full border border-[#3BA7E0]/30 text-[#1E6FA8] bg-[#3BA7E0]/5 hover:bg-[#3BA7E0]/10 text-[0.8125rem]"
            disabled={totalVisibleSlots >= max}
          >
            <Upload className="h-[0.875rem] w-[0.875rem]" />
            Voeg referentie toe
          </button>
          <input
            ref={slotFileInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              for (const f of files) uploadSlot(f);
              e.currentTarget.value = '';
            }}
          />
          <input
            ref={anchorFileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadAnchor(f);
              e.currentTarget.value = '';
            }}
          />
        </div>
      </div>

      {totalVisibleSlots > maxWarn && (
        <div className="mt-[0.5rem] inline-flex items-center gap-[0.375rem] text-[0.75rem] text-amber-700 bg-amber-50 border border-amber-200 rounded px-[0.5rem] py-[0.25rem]">
          <AlertTriangle className="h-[0.75rem] w-[0.75rem]" />
          Let op: Seedream 4.5 negeert referenties voorbij slot {maxWarn}.
        </div>
      )}

      <div className="mt-[0.75rem] grid grid-cols-5 md:grid-cols-8 gap-[0.5rem]">
        {/* Slot 1 — Identity anchor (editable) */}
        <AnchorTile
          state={anchor}
          previewUrl={anchorPreviewUrl}
          badge={anchorBadge}
          ordinalLabel={anchor.mode === 'cleared' ? '—' : '#1'}
          onReplace={() => anchorFileInput.current?.click()}
          onClear={() => props.onAnchorChange?.({ mode: 'cleared' })}
          onReset={() => props.onAnchorChange?.({ mode: 'auto' })}
        />

        {/* Slots 2..N — user refs */}
        {props.slots.map((s, idx) => {
          const visibleOrdinal = (anchor.mode === 'cleared' ? 0 : 1) + idx + 1;
          return (
            <div
              key={`slot-${idx}-${s.storageKey}`}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(idx)}
              className="relative aspect-square rounded-[0.5rem] overflow-hidden border border-slate-200"
            >
              <img
                src={s.previewUrl}
                alt="ref"
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-[0.25rem] text-[0.625rem] text-white">
                <span className="font-semibold">#{visibleOrdinal}</span> Referentie
              </div>
              <button
                type="button"
                onClick={() => remove(idx)}
                className="absolute top-[0.25rem] right-[0.25rem] bg-black/50 hover:bg-black/70 text-white rounded-full h-[1.25rem] w-[1.25rem] flex items-center justify-center"
                aria-label="Verwijder"
              >
                <X className="h-[0.75rem] w-[0.75rem]" />
              </button>
            </div>
          );
        })}

        {totalVisibleSlots < max && (
          <button
            type="button"
            onClick={() => slotFileInput.current?.click()}
            className="aspect-square rounded-[0.5rem] border-2 border-dashed border-slate-300 text-slate-400 flex items-center justify-center hover:border-[#3BA7E0] hover:text-[#3BA7E0]"
          >
            <Plus className="h-[1.5rem] w-[1.5rem]" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Slot 1 tile — renders auto, custom override, or cleared state.
 * Controls differ per state: Replace + Clear (auto/override) or Reset (cleared).
 */
function AnchorTile(props: {
  state: AnchorState;
  previewUrl: string | null;
  badge: string;
  ordinalLabel: string;
  onReplace: () => void;
  onClear: () => void;
  onReset: () => void;
}) {
  const isCleared = props.state.mode === 'cleared';
  const isOverride = props.state.mode === 'override';
  const borderClass = isCleared
    ? 'border-dashed border-slate-300'
    : isOverride
      ? 'border-solid border-[#3BA7E0]'
      : 'border-dashed border-[#3BA7E0]';
  const shadowClass = !isCleared
    ? 'shadow-[0_0_0_3px_rgba(59,167,224,0.12)]'
    : '';

  return (
    <div
      className={`group relative aspect-square rounded-[0.5rem] overflow-hidden border-2 ${borderClass} ${shadowClass}`}
    >
      {props.previewUrl ? (
        <img
          src={props.previewUrl}
          alt="identity anchor"
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[0.25rem] text-slate-400 bg-slate-50">
          <ImageOff className="h-[1.25rem] w-[1.25rem]" />
          <span className="text-[0.625rem]">Geen anchor</span>
        </div>
      )}

      {/* Footer label */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-[0.25rem] text-[0.5625rem] text-white pointer-events-none">
        <div className="flex items-center justify-between">
          <span className="font-semibold">{props.ordinalLabel}</span>
          <span className="opacity-80">
            Identity anchor · <strong>{props.badge}</strong>
          </span>
        </div>
      </div>

      {/* Hover controls */}
      <div className="absolute top-[0.25rem] right-[0.25rem] flex gap-[0.125rem] opacity-0 group-hover:opacity-100 transition">
        {!isCleared && (
          <>
            <button
              type="button"
              onClick={props.onReplace}
              className="bg-black/55 hover:bg-black/80 text-white rounded-full h-[1.375rem] w-[1.375rem] flex items-center justify-center"
              aria-label="Vervang anchor"
              title="Vervang anchor met upload"
            >
              <Pencil className="h-[0.75rem] w-[0.75rem]" />
            </button>
            <button
              type="button"
              onClick={props.onClear}
              className="bg-black/55 hover:bg-rose-600 text-white rounded-full h-[1.375rem] w-[1.375rem] flex items-center justify-center"
              aria-label="Wis anchor"
              title="Wis anchor (geen auto-injectie meer)"
            >
              <X className="h-[0.75rem] w-[0.75rem]" />
            </button>
          </>
        )}
        {(isOverride || isCleared) && (
          <button
            type="button"
            onClick={props.onReset}
            className="bg-black/55 hover:bg-[#3BA7E0] text-white rounded-full h-[1.375rem] w-[1.375rem] flex items-center justify-center"
            aria-label="Herstel anchor"
            title="Herstel naar actief portret"
          >
            <RotateCcw className="h-[0.75rem] w-[0.75rem]" />
          </button>
        )}
      </div>

      {/* Inline upload button when cleared (more discoverable than hover-only) */}
      {isCleared && (
        <button
          type="button"
          onClick={props.onReplace}
          className="absolute inset-x-[0.25rem] bottom-[1.125rem] text-[0.625rem] px-[0.375rem] py-[0.125rem] rounded bg-[#3BA7E0]/90 hover:bg-[#3BA7E0] text-white"
        >
          Upload anchor
        </button>
      )}
    </div>
  );
}
