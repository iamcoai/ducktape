/**
 * CRM attribute filter system — typed operators per attribute type +
 * client-side row filtering. Mirrors Attio's "Filter" pattern: each
 * attribute type exposes its own operator set, the value input is type
 * aware, and rows are evaluated locally without a server roundtrip.
 *
 * Filters are persisted on CrmSavedView.filters as JSON: { and: [TableFilter, ...] }.
 * Empty filters array = no filtering.
 */

export type FilterOperator =
  // Universal
  | 'is'
  | 'is_not'
  | 'empty'
  | 'not_empty'
  // Numeric
  | 'less_than'
  | 'greater_than'
  // Text
  | 'contains'
  | 'does_not_contain'
  // Date
  | 'before'
  | 'after'
  | 'between'
  // Select / multi-select
  | 'any_of'
  | 'none_of'
  | 'contains_any'
  | 'contains_all'
  // Checkbox
  | 'is_true'
  | 'is_false';

export interface TableFilter {
  /** Stable id so React keys + remove operations work. */
  id: string;
  /** CrmAttribute.id of the column being filtered. */
  attributeId: string;
  operator: FilterOperator;
  /** Type depends on operator: number for numeric ops, string for text/date/select id, string[] for multi/any_of, etc. */
  value?: number | string | string[] | null;
}

export interface OperatorOption {
  id: FilterOperator;
  label: string;
}

const NO_VALUE: FilterOperator[] = ['empty', 'not_empty', 'is_true', 'is_false'];

/**
 * Whether a value input must be shown for this operator.
 */
export function operatorRequiresValue(op: FilterOperator): boolean {
  return !NO_VALUE.includes(op);
}

/**
 * Operator catalog per attribute type. The first operator in each list
 * is the default when a new filter row is added.
 */
export function getOperatorsForType(type: string): OperatorOption[] {
  switch (type) {
    case 'number':
    case 'currency':
    case 'rating':
      return [
        { id: 'is', label: 'is gelijk aan' },
        { id: 'is_not', label: 'is niet gelijk aan' },
        { id: 'less_than', label: 'kleiner dan' },
        { id: 'greater_than', label: 'groter dan' },
        { id: 'empty', label: 'is leeg' },
        { id: 'not_empty', label: 'is niet leeg' },
      ];
    case 'text':
    case 'url':
    case 'phone_number':
    case 'location':
      return [
        { id: 'contains', label: 'bevat' },
        { id: 'does_not_contain', label: 'bevat niet' },
        { id: 'is', label: 'is exact' },
        { id: 'is_not', label: 'is niet exact' },
        { id: 'empty', label: 'is leeg' },
        { id: 'not_empty', label: 'is niet leeg' },
      ];
    case 'date':
    case 'timestamp':
      return [
        { id: 'is', label: 'is op' },
        { id: 'before', label: 'voor' },
        { id: 'after', label: 'na' },
        { id: 'empty', label: 'is leeg' },
        { id: 'not_empty', label: 'is niet leeg' },
      ];
    case 'select':
    case 'status':
    case 'user':
    case 'record':
      return [
        { id: 'any_of', label: 'is een van' },
        { id: 'none_of', label: 'is geen van' },
        { id: 'empty', label: 'is leeg' },
        { id: 'not_empty', label: 'is niet leeg' },
      ];
    case 'multi_select':
      return [
        { id: 'contains_any', label: 'bevat een van' },
        { id: 'contains_all', label: 'bevat alle' },
        { id: 'empty', label: 'is leeg' },
        { id: 'not_empty', label: 'is niet leeg' },
      ];
    case 'checkbox':
      return [
        { id: 'is_true', label: 'is aangevinkt' },
        { id: 'is_false', label: 'is niet aangevinkt' },
      ];
    default:
      return [
        { id: 'empty', label: 'is leeg' },
        { id: 'not_empty', label: 'is niet leeg' },
      ];
  }
}

/**
 * Default operator for a freshly added filter row of a given type.
 */
export function defaultOperatorForType(type: string): FilterOperator {
  const ops = getOperatorsForType(type);
  return ops[0]?.id ?? 'is';
}

/* ------------------------------------------------------------------ */
/*  Row evaluation                                                     */
/* ------------------------------------------------------------------ */

function isEmpty(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string' && v.trim() === '') return true;
  if (Array.isArray(v) && v.length === 0) return true;
  return false;
}

function asNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function asString(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object' && v && 'label' in (v as object)) {
    return String((v as { label: unknown }).label ?? '');
  }
  return String(v);
}

function asStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x));
  if (v === null || v === undefined || v === '') return [];
  return [String(v)];
}

function asDate(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Evaluate a single filter against a single row's value (already
 * unpacked by the API into its display shape).
 */
export function evaluateFilter(value: unknown, type: string, filter: TableFilter): boolean {
  // Universal empty checks first
  if (filter.operator === 'empty') return isEmpty(value);
  if (filter.operator === 'not_empty') return !isEmpty(value);

  switch (type) {
    case 'number':
    case 'currency':
    case 'rating': {
      const v = asNumber(value);
      const target = asNumber(filter.value);
      if (target === null) return true; // no target → ignore filter
      if (v === null) return false;
      switch (filter.operator) {
        case 'is':           return v === target;
        case 'is_not':       return v !== target;
        case 'less_than':    return v < target;
        case 'greater_than': return v > target;
      }
      return false;
    }

    case 'text':
    case 'url':
    case 'phone_number':
    case 'location': {
      const v = asString(value).toLowerCase();
      const target = asString(filter.value).toLowerCase();
      // Empty target → ignore filter to keep UI usable mid-edit
      if (target === '') return true;
      switch (filter.operator) {
        case 'contains':         return v.includes(target);
        case 'does_not_contain': return !v.includes(target);
        case 'is':               return v === target;
        case 'is_not':           return v !== target;
      }
      return false;
    }

    case 'date':
    case 'timestamp': {
      const v = asDate(value);
      const target = asDate(filter.value);
      if (target === null) return true;
      if (v === null) return false;
      // Compare on day boundary for date types
      const vDay = new Date(v.getFullYear(), v.getMonth(), v.getDate()).getTime();
      const tDay = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
      switch (filter.operator) {
        case 'is':     return vDay === tDay;
        case 'before': return vDay < tDay;
        case 'after':  return vDay > tDay;
      }
      return false;
    }

    case 'select':
    case 'status':
    case 'user':
    case 'record': {
      const v = asString(value);
      const targets = asStringArray(filter.value);
      if (targets.length === 0) return true;
      switch (filter.operator) {
        case 'any_of':  return targets.includes(v);
        case 'none_of': return !targets.includes(v);
      }
      return false;
    }

    case 'multi_select': {
      const v = asStringArray(value);
      const targets = asStringArray(filter.value);
      if (targets.length === 0) return true;
      switch (filter.operator) {
        case 'contains_any': return targets.some((t) => v.includes(t));
        case 'contains_all': return targets.every((t) => v.includes(t));
      }
      return false;
    }

    case 'checkbox': {
      const v = Boolean(value);
      switch (filter.operator) {
        case 'is_true':  return v === true;
        case 'is_false': return v === false;
      }
      return false;
    }
  }

  return true;
}

/**
 * Apply all filters AND-style to the row set. Filters that lack a
 * required value are ignored (treated as inert) so the UI stays usable
 * while the user is mid-edit.
 */
export function applyAllFilters<T extends { values: Record<string, unknown> }>(
  rows: T[],
  filters: TableFilter[],
  attributesById: Map<string, { slug: string; type: string }>
): T[] {
  if (filters.length === 0) return rows;
  const active = filters.filter((f) => {
    if (!operatorRequiresValue(f.operator)) return true;
    return f.value !== undefined && f.value !== null && f.value !== '';
  });
  if (active.length === 0) return rows;

  return rows.filter((row) =>
    active.every((f) => {
      const attr = attributesById.get(f.attributeId);
      if (!attr) return true; // unknown attr → don't drop the row
      const value = row.values[attr.slug];
      return evaluateFilter(value, attr.type, f);
    })
  );
}

/**
 * Allocate a stable id for a new filter row.
 */
export function newFilterId(): string {
  return `f_${Math.random().toString(36).slice(2, 10)}`;
}
