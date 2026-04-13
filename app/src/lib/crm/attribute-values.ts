/**
 * Shared helper for merging native Contact/CrmLead fields with dynamic
 * CrmAttributeValue rows into the flat row shape that the spreadsheet UI
 * consumes.
 *
 * Values are keyed by attribute slug (stable across renames) so the UI
 * can reference them without knowing whether an attribute is system or
 * custom.
 */

import type { Prisma } from '@prisma/client';

type Attr = Prisma.CrmAttributeGetPayload<object>;
type AttrValue = Prisma.CrmAttributeValueGetPayload<object>;

/**
 * Convert a single AttributeValue row into the serialisable shape the
 * spreadsheet expects. Only one of the discriminated fields is populated
 * per value, based on the attribute type.
 */
export function unpackValue(attr: Attr, v: AttrValue | undefined): unknown {
  if (!v) return null;
  switch (attr.type) {
    case 'text':
    case 'url':
    case 'phone_number':
    case 'location':
    case 'status':
    case 'select':
      return v.valueText ?? null;
    case 'number':
    case 'currency':
    case 'rating':
      return v.valueNumber ?? null;
    case 'checkbox':
      return v.valueBool ?? null;
    case 'date':
    case 'timestamp':
      return v.valueDate ? v.valueDate.toISOString() : null;
    case 'multi_select':
    case 'record':
      return v.valueJson ? JSON.parse(v.valueJson) : null;
    case 'user':
      return v.valueText ?? null;
    default:
      return v.valueText ?? null;
  }
}

/**
 * Convert a form value into the correct CrmAttributeValue column set.
 * Returns the update/create data patch to feed Prisma.
 */
export function packValue(attr: Attr, value: unknown): {
  valueText: string | null;
  valueNumber: number | null;
  valueDate: Date | null;
  valueBool: boolean | null;
  valueJson: string | null;
} {
  const blank = {
    valueText: null,
    valueNumber: null,
    valueDate: null,
    valueBool: null,
    valueJson: null,
  };
  if (value === null || value === undefined || value === '') return blank;

  switch (attr.type) {
    case 'text':
    case 'url':
    case 'phone_number':
    case 'location':
    case 'status':
    case 'select':
    case 'user':
      return { ...blank, valueText: String(value) };
    case 'number':
    case 'currency':
    case 'rating':
      return { ...blank, valueNumber: Number(value) };
    case 'checkbox':
      return { ...blank, valueBool: Boolean(value) };
    case 'date':
    case 'timestamp': {
      const d = value instanceof Date ? value : new Date(String(value));
      return { ...blank, valueDate: Number.isNaN(d.getTime()) ? null : d };
    }
    case 'multi_select':
    case 'record':
      return { ...blank, valueJson: JSON.stringify(value) };
    default:
      return { ...blank, valueText: String(value) };
  }
}

/**
 * Read a value off a native record row for system attributes. The record
 * is assumed to be a plain object whose keys match the Prisma model.
 */
export function readSystemValue(attr: Attr, record: Record<string, unknown>): unknown {
  if (!attr.systemField) return null;
  const raw = record[attr.systemField];
  if (raw === null || raw === undefined) return null;

  // Domains is stored as JSON but exposed as a multi_select (array)
  if (attr.slug === 'domains' && typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (raw instanceof Date) return raw.toISOString();
  return raw;
}
