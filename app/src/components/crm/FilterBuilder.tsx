'use client';

/**
 * FilterBuilder — popover that lets the user build an AND-stack of
 * typed filters against the current spreadsheet's attributes. Each
 * filter row is `[Attribute] [Operator] [Value?] [trash]`. The value
 * input is type-aware: number for numeric, text for string, date for
 * date, single-select dropdown for select/status/user, comma-separated
 * for multi/relation. Operators that need no input (empty / not_empty /
 * is_true / is_false) hide the input field.
 *
 * State is owned by the parent — this component is fully controlled.
 */

import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  defaultOperatorForType,
  getOperatorsForType,
  newFilterId,
  operatorRequiresValue,
  type FilterOperator,
  type TableFilter,
} from '@/lib/crm/attribute-filters';
import { getIcon, defaultIconForType } from '@/lib/crm/attribute-icons';
import type { AttributeDef } from './SpreadsheetTable';

interface Props {
  attributes: AttributeDef[];
  filters: TableFilter[];
  onChange: (next: TableFilter[]) => void;
  onClose: () => void;
}

export function FilterBuilder({ attributes, filters, onChange, onClose }: Props) {
  const attrById = useMemo(() => {
    const m = new Map<string, AttributeDef>();
    for (const a of attributes) m.set(a.id, a);
    return m;
  }, [attributes]);

  function addFilter(attrId?: string) {
    const first = attrId
      ? attrById.get(attrId)
      : attributes.find((a) => a.type !== 'timestamp'); // skip readonly
    if (!first) return;
    const next: TableFilter = {
      id: newFilterId(),
      attributeId: first.id,
      operator: defaultOperatorForType(first.type),
      value: null,
    };
    onChange([...filters, next]);
  }

  function updateFilter(id: string, patch: Partial<TableFilter>) {
    onChange(filters.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  function removeFilter(id: string) {
    onChange(filters.filter((f) => f.id !== id));
  }

  function clearAll() {
    onChange([]);
  }

  return (
    <div className="w-[34rem] bg-white border border-gray-third rounded-md shadow-lg">
      <div className="flex items-center justify-between px-[0.75rem] py-[0.5rem] border-b border-gray-third">
        <span className="text-[0.8125rem] font-semibold text-[#212b36]">
          Filters {filters.length > 0 && <span className="text-gray-primary font-normal">({filters.length})</span>}
        </span>
        <div className="flex items-center gap-[0.5rem]">
          {filters.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-[0.6875rem] text-gray-primary hover:text-destructive"
            >
              Wis alles
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-gray-primary hover:text-[#212b36]"
            aria-label="Sluiten"
          >
            <X className="h-[0.875rem] w-[0.875rem]" />
          </button>
        </div>
      </div>

      <div className="p-[0.5rem] space-y-[0.375rem]">
        {filters.length === 0 ? (
          <p className="text-[0.75rem] text-gray-primary text-center py-[1rem] m-0">
            Nog geen filters. Klik hieronder om er één toe te voegen.
          </p>
        ) : (
          filters.map((f) => (
            <FilterRow
              key={f.id}
              filter={f}
              attributes={attributes}
              attrById={attrById}
              onChange={(patch) => updateFilter(f.id, patch)}
              onRemove={() => removeFilter(f.id)}
            />
          ))
        )}
      </div>

      <div className="border-t border-gray-third p-[0.5rem]">
        <button
          type="button"
          onClick={() => addFilter()}
          className="w-full inline-flex items-center justify-center gap-[0.375rem] px-[0.625rem] py-[0.5rem] rounded-md text-[0.8125rem] text-primary hover:bg-[#f6f5fd] font-medium"
        >
          <Plus className="h-[0.875rem] w-[0.875rem]" />
          Filter toevoegen
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Single filter row                                                  */
/* ------------------------------------------------------------------ */

interface RowProps {
  filter: TableFilter;
  attributes: AttributeDef[];
  attrById: Map<string, AttributeDef>;
  onChange: (patch: Partial<TableFilter>) => void;
  onRemove: () => void;
}

function FilterRow({ filter, attributes, attrById, onChange, onRemove }: RowProps) {
  const attr = attrById.get(filter.attributeId);
  if (!attr) {
    return (
      <div className="flex items-center gap-[0.375rem] text-[0.75rem] text-destructive">
        Onbekend attribuut <button onClick={onRemove}>X</button>
      </div>
    );
  }
  const operators = getOperatorsForType(attr.type);
  const needsValue = operatorRequiresValue(filter.operator);

  function onAttrChange(nextId: string) {
    const nextAttr = attrById.get(nextId);
    if (!nextAttr) return;
    onChange({
      attributeId: nextId,
      operator: defaultOperatorForType(nextAttr.type),
      value: null,
    });
  }

  function onOperatorChange(nextOp: FilterOperator) {
    onChange({ operator: nextOp, value: operatorRequiresValue(nextOp) ? filter.value : null });
  }

  return (
    <div className="flex items-center gap-[0.375rem]">
      <AttributeDropdown
        attributes={attributes}
        value={filter.attributeId}
        onChange={onAttrChange}
      />
      <select
        value={filter.operator}
        onChange={(e) => onOperatorChange(e.target.value as FilterOperator)}
        className="h-[2rem] px-[0.5rem] text-[0.75rem] rounded-md border border-gray-third bg-white text-[#212b36] outline-none focus:border-primary"
      >
        {operators.map((op) => (
          <option key={op.id} value={op.id}>
            {op.label}
          </option>
        ))}
      </select>
      {needsValue && (
        <ValueInput attr={attr} value={filter.value} onChange={(v) => onChange({ value: v })} />
      )}
      <button
        type="button"
        onClick={onRemove}
        className="text-gray-primary hover:text-destructive p-[0.25rem]"
        title="Filter verwijderen"
      >
        <Trash2 className="h-[0.8125rem] w-[0.8125rem]" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Attribute dropdown — searchable                                    */
/* ------------------------------------------------------------------ */

function AttributeDropdown({
  attributes,
  value,
  onChange,
}: {
  attributes: AttributeDef[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = attributes.find((a) => a.id === value);
  const Icon = getIcon(current?.icon ?? defaultIconForType(current?.type ?? 'text'));
  const filtered = query
    ? attributes.filter((a) => a.name.toLowerCase().includes(query.toLowerCase()))
    : attributes;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'h-[2rem] inline-flex items-center gap-[0.375rem] px-[0.5rem] rounded-md border border-gray-third bg-white text-[0.75rem] text-[#212b36] hover:border-primary min-w-[10rem]',
          open && 'border-primary'
        )}
      >
        <Icon className="h-[0.8125rem] w-[0.8125rem] text-gray-primary shrink-0" />
        <span className="truncate">{current?.name ?? 'Kies kolom'}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => { setOpen(false); setQuery(''); }} />
          <div className="absolute left-0 top-full mt-[0.25rem] z-40 w-[16rem] bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem]">
            <div className="relative px-[0.375rem] pb-[0.25rem]">
              <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[0.75rem] w-[0.75rem] text-gray-primary pointer-events-none" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek kolom..."
                className="w-full pl-[1.5rem] pr-[0.5rem] py-[0.3125rem] text-[0.75rem] bg-[#f6f5fd] border-0 rounded-md outline-none"
              />
            </div>
            <div className="max-h-[14rem] overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-[0.625rem] py-[0.5rem] text-[0.75rem] text-gray-primary m-0">
                  Geen treffers.
                </p>
              ) : (
                filtered.map((a) => {
                  const ItemIcon = getIcon(a.icon ?? defaultIconForType(a.type));
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        onChange(a.id);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={cn(
                        'w-full flex items-center gap-[0.375rem] px-[0.625rem] py-[0.3125rem] text-left text-[0.75rem] hover:bg-[#f6f5fd]',
                        value === a.id && 'bg-[#f6f5fd] text-primary'
                      )}
                    >
                      <ItemIcon className="h-[0.8125rem] w-[0.8125rem] shrink-0" />
                      <span className="truncate">{a.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Value input — type-aware                                           */
/* ------------------------------------------------------------------ */

function ValueInput({
  attr,
  value,
  onChange,
}: {
  attr: AttributeDef;
  value: TableFilter['value'];
  onChange: (v: TableFilter['value']) => void;
}) {
  // Numeric types
  if (attr.type === 'number' || attr.type === 'currency' || attr.type === 'rating') {
    return (
      <input
        type="number"
        value={value == null ? '' : String(value)}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        placeholder="enter number..."
        className="h-[2rem] w-[8rem] px-[0.5rem] text-[0.75rem] rounded-md border border-gray-third bg-white text-[#212b36] outline-none focus:border-primary"
      />
    );
  }

  // Date types
  if (attr.type === 'date' || attr.type === 'timestamp') {
    return (
      <input
        type="date"
        value={value == null ? '' : String(value).slice(0, 10)}
        onChange={(e) => onChange(e.target.value || null)}
        className="h-[2rem] px-[0.5rem] text-[0.75rem] rounded-md border border-gray-third bg-white text-[#212b36] outline-none focus:border-primary"
      />
    );
  }

  // Select-style types: parse options.choices and offer a multi pick (for any_of/none_of)
  if (
    attr.type === 'select' ||
    attr.type === 'multi_select' ||
    attr.type === 'status'
  ) {
    let choices: { id: string; label: string }[] = [];
    try {
      const opts = JSON.parse(attr.options ?? '{}');
      choices = Array.isArray(opts.choices) ? opts.choices : [];
    } catch {
      /* ignore */
    }
    const selected = Array.isArray(value)
      ? (value as string[])
      : value
        ? [String(value)]
        : [];
    function toggle(id: string) {
      const next = selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id];
      onChange(next.length === 0 ? null : next);
    }
    return (
      <div className="flex items-center gap-[0.25rem] flex-wrap max-w-[14rem]">
        {choices.length === 0 ? (
          <span className="text-[0.6875rem] text-gray-primary">Geen opties</span>
        ) : (
          choices.map((c) => {
            const active = selected.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className={cn(
                  'px-[0.5rem] py-[0.0625rem] rounded-full text-[0.6875rem] border',
                  active
                    ? 'bg-primary border-primary text-white'
                    : 'bg-white border-gray-third text-gray-primary hover:border-primary'
                )}
              >
                {c.label}
              </button>
            );
          })
        )}
      </div>
    );
  }

  // Default: free-text input (text / url / phone / location / user / record)
  return (
    <input
      type="text"
      value={value == null ? '' : String(value)}
      onChange={(e) => onChange(e.target.value || null)}
      placeholder="zoek waarde..."
      className="h-[2rem] flex-1 min-w-[8rem] px-[0.5rem] text-[0.75rem] rounded-md border border-gray-third bg-white text-[#212b36] outline-none focus:border-primary"
    />
  );
}
