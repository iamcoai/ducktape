'use client';

/**
 * SpreadsheetTable — Attio-style composable CRM table.
 *
 * Given a list of attribute definitions, a saved view configuration, and
 * merged row data, this component renders a sortable, inline-editable
 * spreadsheet with a sticky primary column, multi-select checkbox column,
 * dynamic column headers with per-column menus, and a footer of "add
 * calculation" controls for numeric columns.
 *
 * All persistence happens in the parent via onCellChange / onSort /
 * onColumnsChange — this component is purely presentational.
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ChevronDown,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Plus,
  Sigma,
  Trash2,
  Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CellEditor, type UserMini } from './CellEditor';
import { getIcon, defaultIconForType } from '@/lib/crm/attribute-icons';

export type AttributeDef = {
  id: string;
  slug: string;
  name: string;
  type: string;
  isSystem: boolean;
  systemField: string | null;
  options: string | null;
  description: string | null;
  sequence: number;
  aiConfig: string | null;
  icon: string | null;
};

export type CompanyRow = {
  id: string;
  name: string;
  logoUrl: string | null;
  values: Record<string, unknown>;
};

export type SortConfig = { attrId: string; dir: 'asc' | 'desc' } | null;

interface Props {
  rows: CompanyRow[];
  attributes: AttributeDef[];             // every attribute (visible + hidden)
  visibleAttributeIds: string[];          // order matters
  sort: SortConfig;
  selection: Set<string>;
  users: UserMini[];                      // for the user-type cell editor
  onSelectionChange: (next: Set<string>) => void;
  onCellChange: (rowId: string, attrId: string, value: unknown) => Promise<void>;
  onSortChange: (next: SortConfig) => void;
  onRowOpen: (rowId: string) => void;
  onColumnEdit: (attrId: string) => void;
  onColumnHide: (attrId: string) => void;
  onColumnDelete: (attrId: string) => void;
  onAddColumn: () => void;
}

export function SpreadsheetTable({
  rows,
  attributes,
  visibleAttributeIds,
  sort,
  selection,
  users,
  onSelectionChange,
  onCellChange,
  onSortChange,
  onRowOpen,
  onColumnEdit,
  onColumnHide,
  onColumnDelete,
  onAddColumn,
}: Props) {
  const attrById = useMemo(() => {
    const m = new Map<string, AttributeDef>();
    for (const a of attributes) m.set(a.id, a);
    return m;
  }, [attributes]);

  // Derive the ordered column list, keeping the primary "company" column
  // always in position 0 and skipping it from the dynamic list so we can
  // render it as a sticky column.
  const primary = useMemo(
    () => attributes.find((a) => a.slug === 'company') ?? null,
    [attributes]
  );
  const dataCols = useMemo(() => {
    return visibleAttributeIds
      .map((id) => attrById.get(id))
      .filter((a): a is AttributeDef => !!a && a.slug !== 'company');
  }, [visibleAttributeIds, attrById]);

  // Sorting (client-side for MVP — all current data fits in one page)
  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const attr = attrById.get(sort.attrId);
    if (!attr) return rows;
    const arr = [...rows];
    arr.sort((a, b) => {
      const av = a.values[attr.slug];
      const bv = b.values[attr.slug];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sort.dir === 'asc' ? av - bv : bv - av;
      }
      const sa = String(av);
      const sb = String(bv);
      return sort.dir === 'asc' ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
    return arr;
  }, [rows, sort, attrById]);

  // Footer calculations: user picks a mode per column
  const [calcModes, setCalcModes] = useState<Record<string, 'sum' | 'avg' | 'count' | 'min' | 'max' | null>>({});

  const allSelected = sortedRows.length > 0 && sortedRows.every((r) => selection.has(r.id));
  const toggleAll = () => {
    if (allSelected) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(sortedRows.map((r) => r.id)));
    }
  };
  const toggleOne = (id: string) => {
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  const cycleSort = (attrId: string) => {
    if (sort?.attrId !== attrId) {
      onSortChange({ attrId, dir: 'asc' });
    } else if (sort.dir === 'asc') {
      onSortChange({ attrId, dir: 'desc' });
    } else {
      onSortChange(null);
    }
  };

  // Sticky bottom horizontal scrollbar — a separate div whose scrollLeft
  // is mirrored on the table scroll container. This guarantees a visible
  // horizontal scrollbar at the bottom of the spreadsheet on every OS,
  // even when the OS hides native overlay scrollbars.
  const scrollRef = useRef<HTMLDivElement>(null);
  const fakeRef = useRef<HTMLDivElement>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);
  const syncingFromFake = useRef(false);
  const syncingFromMain = useRef(false);

  useLayoutEffect(() => {
    const sc = scrollRef.current;
    if (!sc) return;
    const update = () => setTableScrollWidth(sc.scrollWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(sc);
    // Also observe the inner table for column add/remove width changes
    const table = sc.querySelector('table');
    if (table) ro.observe(table);
    return () => ro.disconnect();
  }, [attributes, visibleAttributeIds, rows.length]);

  useEffect(() => {
    const sc = scrollRef.current;
    const fk = fakeRef.current;
    if (!sc || !fk) return;
    const onMain = () => {
      if (syncingFromFake.current) {
        syncingFromFake.current = false;
        return;
      }
      syncingFromMain.current = true;
      fk.scrollLeft = sc.scrollLeft;
    };
    const onFake = () => {
      if (syncingFromMain.current) {
        syncingFromMain.current = false;
        return;
      }
      syncingFromFake.current = true;
      sc.scrollLeft = fk.scrollLeft;
    };
    sc.addEventListener('scroll', onMain);
    fk.addEventListener('scroll', onFake);
    return () => {
      sc.removeEventListener('scroll', onMain);
      fk.removeEventListener('scroll', onFake);
    };
  }, []);

  return (
    <div className="border border-gray-third rounded-md bg-white flex flex-col flex-1 min-h-0 min-w-0 overflow-hidden">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-[0.8125rem] border-separate border-spacing-0">
          <thead>
            <tr className="bg-[#fafbfd]">
              {/* Checkbox column */}
              <th className="sticky left-0 z-20 bg-[#fafbfd] border-b border-r border-gray-third w-[2.5rem] min-w-[2.5rem] px-[0.5rem]">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-[0.875rem] w-[0.875rem] rounded border-gray-third accent-primary"
                  aria-label="Selecteer alle"
                />
              </th>

              {/* Primary company column */}
              {primary && (
                <ColumnHeaderCell
                  attr={primary}
                  sort={sort}
                  onSort={() => cycleSort(primary.id)}
                  onEdit={() => onColumnEdit(primary.id)}
                  onHide={() => onColumnHide(primary.id)}
                  onDelete={() => onColumnDelete(primary.id)}
                  sticky
                />
              )}

              {/* Dynamic columns */}
              {dataCols.map((attr) => (
                <ColumnHeaderCell
                  key={attr.id}
                  attr={attr}
                  sort={sort}
                  onSort={() => cycleSort(attr.id)}
                  onEdit={() => onColumnEdit(attr.id)}
                  onHide={() => onColumnHide(attr.id)}
                  onDelete={() => onColumnDelete(attr.id)}
                />
              ))}

              {/* Add column */}
              <th className="bg-[#fafbfd] border-b border-gray-third p-0 w-[3rem]">
                <button
                  type="button"
                  onClick={onAddColumn}
                  className="w-full h-full flex items-center justify-center text-gray-primary hover:text-primary hover:bg-[#f6f5fd] transition-colors py-[0.625rem]"
                  title="Kolom toevoegen"
                >
                  <Plus className="h-[1rem] w-[1rem]" />
                </button>
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={dataCols.length + 3}
                  className="text-center py-[4rem] text-gray-primary text-[0.875rem]"
                >
                  Nog geen bedrijven. Klik op NIEUW om er één toe te voegen.
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => {
                const isSelected = selection.has(row.id);
                return (
                  <tr
                    key={row.id}
                    className={cn(
                      'group',
                      isSelected && 'bg-[#f6f5fd]',
                      !isSelected && 'hover:bg-[#fafbfd]'
                    )}
                  >
                    <td
                      className={cn(
                        'sticky left-0 z-10 border-b border-r border-gray-third w-[2.5rem] min-w-[2.5rem] px-[0.5rem]',
                        isSelected ? 'bg-[#f6f5fd]' : 'bg-white group-hover:bg-[#fafbfd]'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleOne(row.id)}
                        className="h-[0.875rem] w-[0.875rem] rounded border-gray-third accent-primary"
                        aria-label={`Selecteer ${row.name}`}
                      />
                    </td>

                    {primary && (
                      <td
                        className={cn(
                          'sticky z-10 border-b border-r border-gray-third min-w-[16rem] max-w-[20rem] p-0',
                          isSelected ? 'bg-[#f6f5fd]' : 'bg-white group-hover:bg-[#fafbfd]'
                        )}
                        style={{ left: '2.5rem' }}
                      >
                        <button
                          type="button"
                          onClick={() => onRowOpen(row.id)}
                          className="w-full flex items-center gap-[0.625rem] px-[0.625rem] py-[0.5rem] text-left hover:underline hover:text-primary"
                        >
                          <CompanyAvatar name={row.name} logoUrl={row.logoUrl} />
                          <span className="font-medium truncate">{row.name}</span>
                        </button>
                      </td>
                    )}

                    {dataCols.map((attr) => (
                      <td
                        key={attr.id}
                        className="border-b border-gray-third min-w-[12rem] max-w-[20rem] p-0 align-middle"
                      >
                        <CellEditor
                          value={row.values[attr.slug]}
                          attribute={attr}
                          users={users}
                          onCommit={(v) => onCellChange(row.id, attr.id, v)}
                        />
                      </td>
                    ))}

                    <td className="border-b border-gray-third w-[3rem]" />
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Footer calculations */}
          {sortedRows.length > 0 && (
            <tfoot>
              <tr className="bg-[#fafbfd]">
                <td
                  className="sticky left-0 z-10 bg-[#fafbfd] border-t border-r border-gray-third w-[2.5rem] min-w-[2.5rem]"
                />
                {primary && (
                  <td
                    className="sticky z-10 bg-[#fafbfd] border-t border-r border-gray-third px-[0.625rem] py-[0.5rem] text-[0.75rem] text-gray-primary"
                    style={{ left: '2.5rem' }}
                  >
                    {sortedRows.length} {sortedRows.length === 1 ? 'record' : 'records'}
                  </td>
                )}
                {dataCols.map((attr) => (
                  <FooterCell
                    key={attr.id}
                    attr={attr}
                    rows={sortedRows}
                    mode={calcModes[attr.id] ?? null}
                    onModeChange={(m) => setCalcModes({ ...calcModes, [attr.id]: m })}
                  />
                ))}
                <td className="bg-[#fafbfd] border-t border-gray-third w-[3rem]" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {/* Always-visible synced horizontal scrollbar pinned to the bottom */}
      <div
        ref={fakeRef}
        className="crm-fake-hscroll shrink-0 border-t border-gray-third bg-[#fafbfd]"
      >
        <div style={{ width: tableScrollWidth, height: 1 }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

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

function ColumnHeaderCell({
  attr,
  sort,
  onSort,
  onEdit,
  onHide,
  onDelete,
  sticky,
}: {
  attr: AttributeDef;
  sort: SortConfig;
  onSort: () => void;
  onEdit: () => void;
  onHide: () => void;
  onDelete: () => void;
  sticky?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isSorted = sort?.attrId === attr.id;
  const HeaderIcon = getIcon(attr.icon ?? defaultIconForType(attr.type));
  return (
    <th
      className={cn(
        'bg-[#fafbfd] border-b border-gray-third px-[0.625rem] py-[0.5rem] text-left font-medium text-[0.6875rem] text-gray-primary uppercase tracking-wide min-w-[12rem] max-w-[20rem]',
        sticky && 'sticky z-20 border-r',
      )}
      style={sticky ? { left: '2.5rem' } : undefined}
    >
      <div className="flex items-center gap-[0.25rem]">
        <button
          type="button"
          onClick={onSort}
          className="flex items-center gap-[0.375rem] hover:text-[#212b36] min-w-0"
        >
          <HeaderIcon className="h-[0.8125rem] w-[0.8125rem] shrink-0 text-gray-primary" />
          <span className="truncate">{attr.name}</span>
          {isSorted && sort?.dir === 'asc' && <ArrowUpAZ className="h-[0.75rem] w-[0.75rem]" />}
          {isSorted && sort?.dir === 'desc' && <ArrowDownAZ className="h-[0.75rem] w-[0.75rem]" />}
        </button>
        <div className="ml-auto relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            onBlur={() => setTimeout(() => setMenuOpen(false), 150)}
            className="text-gray-primary hover:text-[#212b36] opacity-0 group-hover:opacity-100 focus:opacity-100"
            aria-label="Kolom menu"
          >
            <MoreHorizontal className="h-[0.875rem] w-[0.875rem]" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-[1.25rem] z-30 bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem] min-w-[12rem]">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSort();
                  setMenuOpen(false);
                }}
                className="w-full px-[0.75rem] py-[0.375rem] text-left text-[0.8125rem] hover:bg-[#f6f5fd] flex items-center gap-[0.5rem] normal-case text-[#212b36]"
              >
                <ArrowUpAZ className="h-[0.875rem] w-[0.875rem]" />
                Sorteren
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onEdit();
                  setMenuOpen(false);
                }}
                className="w-full px-[0.75rem] py-[0.375rem] text-left text-[0.8125rem] hover:bg-[#f6f5fd] flex items-center gap-[0.5rem] normal-case text-[#212b36]"
              >
                <Pencil className="h-[0.875rem] w-[0.875rem]" />
                Kolom bewerken
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onHide();
                  setMenuOpen(false);
                }}
                className="w-full px-[0.75rem] py-[0.375rem] text-left text-[0.8125rem] hover:bg-[#f6f5fd] flex items-center gap-[0.5rem] normal-case text-[#212b36]"
              >
                <EyeOff className="h-[0.875rem] w-[0.875rem]" />
                Kolom verbergen
              </button>
              {!attr.isSystem && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onDelete();
                    setMenuOpen(false);
                  }}
                  className="w-full px-[0.75rem] py-[0.375rem] text-left text-[0.8125rem] hover:bg-red-50 text-destructive flex items-center gap-[0.5rem] normal-case"
                >
                  <Trash2 className="h-[0.875rem] w-[0.875rem]" />
                  Attribuut verwijderen
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </th>
  );
}

function FooterCell({
  attr,
  rows,
  mode,
  onModeChange,
}: {
  attr: AttributeDef;
  rows: CompanyRow[];
  mode: 'sum' | 'avg' | 'count' | 'min' | 'max' | null;
  onModeChange: (m: 'sum' | 'avg' | 'count' | 'min' | 'max' | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const isNumeric =
    attr.type === 'number' || attr.type === 'currency' || attr.type === 'rating';

  const values = rows
    .map((r) => r.values[attr.slug])
    .filter((v) => v != null && v !== '')
    .map((v) => (isNumeric ? Number(v) : v))
    .filter((v) => (isNumeric ? !Number.isNaN(v as number) : true));

  const result = (() => {
    if (!mode) return null;
    if (mode === 'count') return rows.filter((r) => r.values[attr.slug] != null && r.values[attr.slug] !== '').length;
    if (!isNumeric) return null;
    const nums = values as number[];
    if (nums.length === 0) return 0;
    if (mode === 'sum') return nums.reduce((s, n) => s + n, 0);
    if (mode === 'avg') return nums.reduce((s, n) => s + n, 0) / nums.length;
    if (mode === 'min') return Math.min(...nums);
    if (mode === 'max') return Math.max(...nums);
    return null;
  })();

  const format = (v: number | null) => {
    if (v == null) return '';
    if (!isNumeric) return String(v);
    if (attr.type === 'currency') {
      return new Intl.NumberFormat('nl-NL', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0,
      }).format(v);
    }
    return v.toLocaleString('nl-NL', { maximumFractionDigits: 1 });
  };

  return (
    <td className="bg-[#fafbfd] border-t border-gray-third px-[0.625rem] py-[0.5rem] text-[0.75rem] text-gray-primary relative">
      {mode ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          className="inline-flex items-center gap-[0.25rem] hover:text-[#212b36]"
        >
          <span className="uppercase text-[0.625rem]">{mode}</span>
          <span className="text-[#212b36] tabular-nums font-medium">{format(result as number | null)}</span>
          <ChevronDown className="h-[0.625rem] w-[0.625rem]" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          className="inline-flex items-center gap-[0.25rem] hover:text-[#212b36] opacity-60 hover:opacity-100"
        >
          <Sigma className="h-[0.75rem] w-[0.75rem]" />
          Berekening
        </button>
      )}
      {open && (
        <div className="absolute left-0 top-full z-30 bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem] min-w-[10rem] mt-[0.125rem]">
          {(['count', 'sum', 'avg', 'min', 'max'] as const).map((m) => {
            const disabled = m !== 'count' && !isNumeric;
            return (
              <button
                key={m}
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onModeChange(m);
                  setOpen(false);
                }}
                className={cn(
                  'w-full px-[0.75rem] py-[0.375rem] text-left text-[0.8125rem] flex items-center justify-between normal-case',
                  disabled
                    ? 'text-gray-third cursor-not-allowed'
                    : 'text-[#212b36] hover:bg-[#f6f5fd]'
                )}
              >
                <span className="uppercase text-[0.6875rem]">{m}</span>
              </button>
            );
          })}
          {mode && (
            <>
              <div className="my-[0.125rem] border-t border-gray-third" />
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onModeChange(null);
                  setOpen(false);
                }}
                className="w-full px-[0.75rem] py-[0.375rem] text-left text-[0.8125rem] text-gray-primary hover:bg-[#f6f5fd] normal-case"
              >
                Berekening wissen
              </button>
            </>
          )}
        </div>
      )}
    </td>
  );
}
