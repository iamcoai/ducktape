'use client';

/**
 * CompaniesKanbanView — kanban renderer for the Companies dataset.
 *
 * Groups company rows by the active view's `groupBy` attribute, which
 * must be a select / multi_select / status type. Each choice in that
 * attribute becomes a column. Cards inside the column show the company
 * avatar + name + a few visible attribute previews. Drag a card from
 * one column to another to update the cell value via the cell-PATCH
 * endpoint.
 *
 * If groupBy is null, the view shows an empty state telling the user
 * to pick a grouping attribute from the toolbar dropdown.
 */

import React, { useMemo, useState } from 'react';
import { Building2, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AttributeDef, CompanyRow } from './SpreadsheetTable';
import { getIcon, defaultIconForType } from '@/lib/crm/attribute-icons';

interface Props {
  rows: CompanyRow[];
  attributes: AttributeDef[];
  visibleAttributeIds: string[];
  groupByAttrId: string | null;
  onCellChange: (rowId: string, attrId: string, value: unknown) => Promise<void>;
  onRowOpen: (rowId: string) => void;
}

interface Choice {
  id: string;
  label: string;
  color: string;
}

function parseChoices(attr: AttributeDef | null): Choice[] {
  if (!attr || !attr.options) return [];
  try {
    const parsed = JSON.parse(attr.options) as { choices?: Choice[] };
    return Array.isArray(parsed.choices) ? parsed.choices : [];
  } catch {
    return [];
  }
}

export function CompaniesKanbanView({
  rows,
  attributes,
  visibleAttributeIds,
  groupByAttrId,
  onCellChange,
  onRowOpen,
}: Props) {
  const groupAttr = useMemo(
    () => attributes.find((a) => a.id === groupByAttrId) ?? null,
    [attributes, groupByAttrId]
  );
  const choices = useMemo(() => parseChoices(groupAttr), [groupAttr]);

  // Cards show 2-3 preview fields under the name. We pick the first
  // few visible attributes that are not the company name itself or the
  // grouping column.
  const previewAttrs = useMemo(() => {
    return visibleAttributeIds
      .map((id) => attributes.find((a) => a.id === id))
      .filter(
        (a): a is AttributeDef =>
          !!a && a.slug !== 'company' && a.id !== groupByAttrId
      )
      .slice(0, 3);
  }, [visibleAttributeIds, attributes, groupByAttrId]);

  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const [hoverChoice, setHoverChoice] = useState<string | null>(null);

  // Empty state — no grouping picked yet
  if (!groupAttr) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white border border-gray-third rounded-md">
        <div className="max-w-[24rem] text-center px-[1.5rem] py-[3rem]">
          <Inbox className="mx-auto h-[2.5rem] w-[2.5rem] text-gray-primary opacity-60" />
          <h3 className="text-[1rem] font-semibold m-0 mt-[0.75rem] text-[#212b36]">
            Kies een groepering
          </h3>
          <p className="text-[0.8125rem] text-gray-primary mt-[0.5rem] m-0">
            Een kanban view groepeert records op een select, status of
            multi-select kolom. Kies een attribuut via{' '}
            <span className="font-medium text-[#212b36]">Groep op</span> in de
            toolbar.
          </p>
        </div>
      </div>
    );
  }

  // Bucket rows by the group attribute value (or null for "no value")
  const bucketed = new Map<string | null, CompanyRow[]>();
  bucketed.set(null, []);
  for (const c of choices) bucketed.set(c.id, []);
  for (const row of rows) {
    const v = row.values[groupAttr.slug];
    const key = v == null || v === '' ? null : Array.isArray(v) ? (v[0] ?? null) : String(v);
    if (!bucketed.has(key)) bucketed.set(key, []);
    bucketed.get(key)!.push(row);
  }

  function onDragStart(rowId: string) {
    setDragRowId(rowId);
  }
  function onDragEnd() {
    setDragRowId(null);
    setHoverChoice(null);
  }
  async function onDrop(targetChoice: string | null) {
    if (!dragRowId || !groupAttr) return;
    const row = rows.find((r) => r.id === dragRowId);
    if (!row) return;
    const current = row.values[groupAttr.slug];
    const currentKey = current == null ? null : Array.isArray(current) ? current[0] : String(current);
    if (currentKey === targetChoice) {
      onDragEnd();
      return;
    }
    await onCellChange(row.id, groupAttr.id, targetChoice);
    onDragEnd();
  }

  return (
    <div className="flex-1 min-h-0 overflow-x-auto">
      <div className="flex gap-[0.75rem] p-[0.5rem] h-full">
        {/* Real choice columns */}
        {choices.map((choice) => {
          const cards = bucketed.get(choice.id) ?? [];
          return (
            <KanbanColumn
              key={choice.id}
              label={choice.label}
              color={choice.color}
              count={cards.length}
              isHover={hoverChoice === choice.id}
              onDragOver={(e) => {
                e.preventDefault();
                setHoverChoice(choice.id);
              }}
              onDragLeave={() => setHoverChoice((c) => (c === choice.id ? null : c))}
              onDrop={() => onDrop(choice.id)}
            >
              {cards.map((row) => (
                <KanbanCard
                  key={row.id}
                  row={row}
                  previewAttrs={previewAttrs}
                  isDragging={dragRowId === row.id}
                  onDragStart={() => onDragStart(row.id)}
                  onDragEnd={onDragEnd}
                  onClick={() => onRowOpen(row.id)}
                />
              ))}
            </KanbanColumn>
          );
        })}

        {/* "No value" bucket — always rendered last so users can park cards
            without a grouping value */}
        <KanbanColumn
          label="Geen waarde"
          color="#6b7280"
          count={(bucketed.get(null) ?? []).length}
          isHover={hoverChoice === null && dragRowId !== null}
          onDragOver={(e) => {
            e.preventDefault();
            setHoverChoice(null);
          }}
          onDragLeave={() => undefined}
          onDrop={() => onDrop(null)}
          muted
        >
          {(bucketed.get(null) ?? []).map((row) => (
            <KanbanCard
              key={row.id}
              row={row}
              previewAttrs={previewAttrs}
              isDragging={dragRowId === row.id}
              onDragStart={() => onDragStart(row.id)}
              onDragEnd={onDragEnd}
              onClick={() => onRowOpen(row.id)}
            />
          ))}
        </KanbanColumn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Column                                                             */
/* ------------------------------------------------------------------ */

function KanbanColumn({
  label,
  color,
  count,
  isHover,
  onDragOver,
  onDragLeave,
  onDrop,
  muted,
  children,
}: {
  label: string;
  color: string;
  count: number;
  isHover: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: () => void;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        'w-[18rem] shrink-0 rounded-md border bg-white flex flex-col transition-colors',
        isHover ? 'border-primary bg-[#f6f5fd]/40' : 'border-gray-third',
        muted && 'opacity-90'
      )}
    >
      <div className="px-[0.75rem] py-[0.5rem] border-b border-gray-third flex items-center gap-[0.5rem]">
        <span
          className="h-[0.5rem] w-[0.5rem] rounded-full shrink-0"
          style={{ background: color }}
        />
        <span className="font-semibold text-[0.8125rem] text-[#212b36] truncate">
          {label}
        </span>
        <span className="ml-auto text-[0.6875rem] text-gray-primary tabular-nums">
          {count}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-[0.5rem] space-y-[0.5rem]">
        {children}
        {count === 0 && (
          <p className="text-[0.6875rem] text-gray-primary text-center py-[0.75rem] m-0">
            Geen records
          </p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Card                                                               */
/* ------------------------------------------------------------------ */

function KanbanCard({
  row,
  previewAttrs,
  isDragging,
  onDragStart,
  onDragEnd,
  onClick,
}: {
  row: CompanyRow;
  previewAttrs: AttributeDef[];
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onClick: () => void;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={cn(
        'border border-gray-third rounded-md bg-white hover:border-primary p-[0.625rem] cursor-grab transition-all',
        isDragging && 'opacity-40'
      )}
    >
      <div className="flex items-center gap-[0.5rem] mb-[0.375rem]">
        <CompanyAvatar name={row.name} logoUrl={row.logoUrl} />
        <span className="font-medium text-[0.8125rem] text-[#212b36] truncate">
          {row.name}
        </span>
      </div>
      {previewAttrs.length > 0 && (
        <div className="space-y-[0.1875rem]">
          {previewAttrs.map((attr) => (
            <PreviewRow key={attr.id} attr={attr} value={row.values[attr.slug]} />
          ))}
        </div>
      )}
    </div>
  );
}

function PreviewRow({ attr, value }: { attr: AttributeDef; value: unknown }) {
  if (value == null || value === '' || (Array.isArray(value) && value.length === 0)) {
    return null;
  }
  const Icon = getIcon(attr.icon ?? defaultIconForType(attr.type));
  let display: string;
  if (typeof value === 'number') {
    display = value.toLocaleString('nl-NL');
  } else if (Array.isArray(value)) {
    display = value.map((v) => String(v)).join(', ');
  } else if (value instanceof Date) {
    display = value.toLocaleDateString('nl-NL');
  } else if (typeof value === 'string' && value.length > 0) {
    // Try ISO date detection
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
      display = new Date(value).toLocaleDateString('nl-NL');
    } else {
      display = value;
    }
  } else if (typeof value === 'object' && value && 'label' in (value as object)) {
    display = String((value as { label: unknown }).label ?? '');
  } else {
    display = String(value);
  }
  return (
    <div className="flex items-center gap-[0.375rem] text-[0.6875rem] text-gray-primary">
      <Icon className="h-[0.6875rem] w-[0.6875rem] shrink-0" />
      <span className="truncate">{display}</span>
    </div>
  );
}

function CompanyAvatar({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt={name}
        className="h-[1.75rem] w-[1.75rem] rounded-md object-cover shrink-0"
      />
    );
  }
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  const colors = ['#3c85ee', '#10b981', '#f59e0b', '#a855f7', '#ef4444', '#0ea5e9', '#14b8a6'];
  const idx = name.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % colors.length;
  return (
    <span
      className="h-[1.75rem] w-[1.75rem] rounded-md flex items-center justify-center text-white text-[0.6875rem] font-semibold shrink-0"
      style={{ background: colors[idx] }}
    >
      {initials || <Building2 className="h-[0.875rem] w-[0.875rem]" />}
    </span>
  );
}
