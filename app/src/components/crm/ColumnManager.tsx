'use client';

/**
 * ColumnManager — popover for toggling column visibility, reordering
 * columns, and deleting custom attributes. Drag-to-reorder uses simple
 * HTML5 drag events to avoid pulling in @dnd-kit for a single usage site.
 */

import React, { useState } from 'react';
import { Check, Eye, EyeOff, GripVertical, Pencil, Search, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getIcon, defaultIconForType } from '@/lib/crm/attribute-icons';
import type { AttributeDef } from './SpreadsheetTable';

interface Props {
  attributes: AttributeDef[];
  visibleIds: string[];
  onChange: (nextVisibleIds: string[]) => void;
  onEditAttribute: (attrId: string) => void;
  onDeleteAttribute: (attrId: string) => void;
}

/** Tiny helper that resolves the attribute's icon slug + renders it. */
function AttrIcon({ attr, className }: { attr: AttributeDef; className?: string }) {
  const Icon = getIcon(attr.icon ?? defaultIconForType(attr.type));
  return <Icon className={className} />;
}

/**
 * Inline two-click delete confirm. First click swaps the trash icon for
 * a red X (cancel) and a green check (confirm) at the same position so
 * the user does not move the cursor between actions.
 */
function DeleteConfirm({
  onConfirm,
  pending,
  onPendingChange,
}: {
  onConfirm: () => void;
  pending: boolean;
  onPendingChange: (next: boolean) => void;
}) {
  if (!pending) {
    return (
      <button
        type="button"
        onClick={() => onPendingChange(true)}
        className="text-gray-primary hover:text-destructive"
        title="Verwijderen"
      >
        <Trash2 className="h-[0.8125rem] w-[0.8125rem]" />
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-[0.125rem]">
      <button
        type="button"
        onClick={() => onPendingChange(false)}
        className="text-destructive hover:bg-destructive/10 rounded-sm p-[0.0625rem]"
        title="Annuleren"
      >
        <X className="h-[0.8125rem] w-[0.8125rem]" />
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onPendingChange(false);
        }}
        className="text-green-600 hover:bg-green-100 rounded-sm p-[0.0625rem]"
        title="Bevestig verwijderen"
      >
        <Check className="h-[0.8125rem] w-[0.8125rem]" />
      </button>
    </span>
  );
}

export function ColumnManager({
  attributes,
  visibleIds,
  onChange,
  onEditAttribute,
  onDeleteAttribute,
}: Props) {
  const [query, setQuery] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const visible = new Set(visibleIds);
  const visibleOrdered = visibleIds
    .map((id) => attributes.find((a) => a.id === id))
    .filter((a): a is AttributeDef => !!a);
  const hidden = attributes.filter(
    (a) => !visible.has(a.id) && (!query || a.name.toLowerCase().includes(query.toLowerCase()))
  );

  function toggleVisible(attrId: string) {
    if (visible.has(attrId)) {
      onChange(visibleIds.filter((id) => id !== attrId));
    } else {
      onChange([...visibleIds, attrId]);
    }
  }

  function handleDragStart(id: string) {
    setDragId(id);
  }
  function handleDragOver(e: React.DragEvent, overId: string) {
    e.preventDefault();
    if (!dragId || dragId === overId) return;
    const next = [...visibleIds];
    const from = next.indexOf(dragId);
    const to = next.indexOf(overId);
    if (from === -1 || to === -1) return;
    next.splice(from, 1);
    next.splice(to, 0, dragId);
    onChange(next);
  }
  function handleDragEnd() {
    setDragId(null);
  }

  return (
    <div className="w-[22rem] bg-white border border-gray-third rounded-md shadow-lg p-[0.5rem]">
      <div className="px-[0.5rem] py-[0.25rem] text-[0.6875rem] uppercase text-gray-primary font-semibold tracking-wide">
        Zichtbaar ({visibleOrdered.length})
      </div>
      <div className="max-h-[14rem] overflow-y-auto">
        {visibleOrdered.map((attr) => {
          const isDragging = dragId === attr.id;
          return (
            <div
              key={attr.id}
              draggable
              onDragStart={() => handleDragStart(attr.id)}
              onDragOver={(e) => handleDragOver(e, attr.id)}
              onDragEnd={handleDragEnd}
              className={cn(
                'flex items-center gap-[0.5rem] px-[0.5rem] py-[0.375rem] rounded-md text-[0.8125rem] text-[#212b36] hover:bg-[#f6f5fd] cursor-grab',
                isDragging && 'opacity-40'
              )}
            >
              <GripVertical className="h-[0.875rem] w-[0.875rem] text-gray-primary" />
              <AttrIcon attr={attr} className="h-[0.875rem] w-[0.875rem] text-gray-primary shrink-0" />
              <span className="flex-1 truncate">{attr.name}</span>
              {attr.isSystem && (
                <span className="text-[0.5625rem] text-gray-primary uppercase">systeem</span>
              )}
              <button
                type="button"
                onClick={() => onEditAttribute(attr.id)}
                className="text-gray-primary hover:text-primary"
                title="Bewerken"
              >
                <Pencil className="h-[0.8125rem] w-[0.8125rem]" />
              </button>
              <button
                type="button"
                onClick={() => toggleVisible(attr.id)}
                className="text-gray-primary hover:text-primary"
                title="Verbergen"
              >
                <EyeOff className="h-[0.875rem] w-[0.875rem]" />
              </button>
              {!attr.isSystem && (
                <DeleteConfirm
                  pending={pendingDeleteId === attr.id}
                  onPendingChange={(next) =>
                    setPendingDeleteId(next ? attr.id : null)
                  }
                  onConfirm={() => onDeleteAttribute(attr.id)}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="border-t border-gray-third my-[0.375rem]" />

      <div className="px-[0.5rem] py-[0.25rem] text-[0.6875rem] uppercase text-gray-primary font-semibold tracking-wide flex items-center justify-between">
        <span>Verborgen ({attributes.length - visibleOrdered.length})</span>
      </div>
      <div className="relative px-[0.5rem]">
        <Search className="absolute left-[1rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-gray-primary pointer-events-none" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Zoek attribuut..."
          className="w-full pl-[1.75rem] pr-[0.5rem] py-[0.375rem] text-[0.8125rem] bg-[#f6f5fd] border-0 rounded-md outline-none"
        />
      </div>
      <div className="max-h-[12rem] overflow-y-auto mt-[0.25rem]">
        {hidden.length === 0 ? (
          <p className="px-[0.5rem] py-[0.5rem] text-[0.75rem] text-gray-primary">
            Alle kolommen zijn zichtbaar.
          </p>
        ) : (
          hidden.map((attr) => (
            <div
              key={attr.id}
              className="flex items-center gap-[0.5rem] px-[0.5rem] py-[0.375rem] rounded-md text-[0.8125rem] text-[#212b36] hover:bg-[#f6f5fd]"
            >
              <button
                type="button"
                onClick={() => toggleVisible(attr.id)}
                className="flex items-center gap-[0.5rem] flex-1 text-left min-w-0"
              >
                <Eye className="h-[0.875rem] w-[0.875rem] text-gray-primary shrink-0" />
                <AttrIcon attr={attr} className="h-[0.875rem] w-[0.875rem] text-gray-primary shrink-0" />
                <span className="truncate">{attr.name}</span>
              </button>
              <button
                type="button"
                onClick={() => onEditAttribute(attr.id)}
                className="text-gray-primary hover:text-primary"
                title="Bewerken"
              >
                <Pencil className="h-[0.8125rem] w-[0.8125rem]" />
              </button>
              {!attr.isSystem && (
                <DeleteConfirm
                  pending={pendingDeleteId === attr.id}
                  onPendingChange={(next) =>
                    setPendingDeleteId(next ? attr.id : null)
                  }
                  onConfirm={() => onDeleteAttribute(attr.id)}
                />
              )}
            </div>
          ))
        )}
      </div>

      <div className="border-t border-gray-third mt-[0.375rem] pt-[0.375rem] px-[0.5rem] text-[0.6875rem] text-gray-primary">
        <Check className="inline h-[0.75rem] w-[0.75rem] mr-[0.125rem]" />
        Wijzigingen worden automatisch bewaard in de actieve view.
      </div>
    </div>
  );
}
