'use client';

/**
 * CompaniesSpreadsheetView — top-level shell that wires the CRM
 * spreadsheet to the API. Handles attribute loading, saved view
 * selection, column visibility, cell persistence with optimistic
 * updates, and the column/view management popovers.
 *
 * This component is mounted by /crm/page.tsx when the active sidebar
 * item is "Companies".
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Filter as FilterIcon, Plus, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  SpreadsheetTable,
  type AttributeDef,
  type CompanyRow,
  type SortConfig,
} from './SpreadsheetTable';
import type { UserMini } from './CellEditor';
import { ColumnManager } from './ColumnManager';
import { AddColumnDialog } from './AddColumnDialog';
import { EditColumnDialog } from './EditColumnDialog';
import { ViewSelector, type SavedView, type SavedViewType } from './ViewSelector';
import { FilterBuilder } from './FilterBuilder';
import { CompaniesKanbanView } from './CompaniesKanbanView';
import { applyAllFilters, type TableFilter } from '@/lib/crm/attribute-filters';

export function CompaniesSpreadsheetView() {
  const router = useRouter();

  const [attributes, setAttributes] = useState<AttributeDef[]>([]);
  const [rows, setRows] = useState<CompanyRow[]>([]);
  const [views, setViews] = useState<SavedView[]>([]);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [users, setUsers] = useState<UserMini[]>([]);

  const [loading, setLoading] = useState(true);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<SortConfig>(null);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [filters, setFilters] = useState<TableFilter[]>([]);

  const [columnManagerOpen, setColumnManagerOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [addColumnOpen, setAddColumnOpen] = useState(false);
  const [editingAttrId, setEditingAttrId] = useState<string | null>(null);

  // Click-outside handling for the column manager popover. The previous
  // onBlur-on-trigger pattern closed the popover whenever focus moved to
  // any button inside the popover (including the inline delete confirm),
  // which made it impossible to interact with anything inside.
  const columnManagerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!columnManagerOpen) return;
    function onPointer(e: MouseEvent) {
      if (!columnManagerRef.current) return;
      if (columnManagerRef.current.contains(e.target as Node)) return;
      setColumnManagerOpen(false);
    }
    // Defer the listener attach until after the click that opened the
    // popover has finished, otherwise that very click closes it again.
    const id = window.setTimeout(() => {
      document.addEventListener('mousedown', onPointer);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [columnManagerOpen]);

  // Same click-outside pattern for the filter popover
  const filterRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!filterOpen) return;
    function onPointer(e: MouseEvent) {
      if (!filterRef.current) return;
      if (filterRef.current.contains(e.target as Node)) return;
      setFilterOpen(false);
    }
    const id = window.setTimeout(() => {
      document.addEventListener('mousedown', onPointer);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [filterOpen]);

  // Pre-index attributes by id for filter evaluation
  const attrIndex = useMemo(() => {
    const m = new Map<string, { slug: string; type: string }>();
    for (const a of attributes) m.set(a.id, { slug: a.slug, type: a.type });
    return m;
  }, [attributes]);

  // Attributes that show up in the FilterBuilder picker. Restricted to:
  //  1. columns that are currently visible in the spreadsheet (so the
  //     filter UI never offers attributes the user has hidden), and
  //  2. NOT the primary "company" identity column — that's what the
  //     search input is for, not what filters target.
  const filterableAttributes = useMemo(() => {
    const visibleSet = new Set(visibleIds);
    return attributes.filter(
      (a) => visibleSet.has(a.id) && a.slug !== 'company'
    );
  }, [attributes, visibleIds]);

  // Apply filters before passing rows to the table
  const filteredRows = useMemo(
    () => applyAllFilters(rows, filters, attrIndex),
    [rows, filters, attrIndex]
  );

  const activeView = useMemo(
    () => views.find((v) => v.id === activeViewId) ?? null,
    [views, activeViewId]
  );

  /* --- Data loading ------------------------------------------------ */
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [attrRes, viewRes, rowRes, userRes] = await Promise.all([
        fetch('/api/crm/attributes?object=company'),
        fetch('/api/crm/views?object=company'),
        fetch('/api/crm/companies'),
        fetch('/api/admin/users'),
      ]);
      if (attrRes.ok) {
        const { attributes: a } = await attrRes.json();
        setAttributes(a);
      }
      if (viewRes.ok) {
        const { views: v } = await viewRes.json();
        setViews(v);
        const def = v.find((x: SavedView) => x.isDefault) ?? v[0];
        if (def) {
          setActiveViewId((curr) => curr ?? def.id);
        }
      }
      if (rowRes.ok) {
        const { rows: r } = await rowRes.json();
        setRows(r);
      }
      if (userRes.ok) {
        const data = await userRes.json();
        const list = Array.isArray(data) ? data : data.users ?? [];
        setUsers(
          list.map((u: { id: string; name: string | null; email: string }) => ({
            id: u.id,
            name: u.name ?? null,
            email: u.email,
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /* --- Sync visibleIds + sort + filters from active view ----------- */
  useEffect(() => {
    if (!activeView) return;
    try {
      const vids = JSON.parse(activeView.visibleAttributeIds) as string[];
      setVisibleIds(vids);
    } catch {
      setVisibleIds([]);
    }
    if (activeView.sort) {
      try {
        const s = JSON.parse(activeView.sort) as { attrId: string; dir: 'asc' | 'desc' }[];
        setSort(s[0] ?? null);
      } catch {
        setSort(null);
      }
    } else {
      setSort(null);
    }
    if (activeView.filters) {
      try {
        const parsed = JSON.parse(activeView.filters) as { and?: TableFilter[] } | TableFilter[];
        const list = Array.isArray(parsed) ? parsed : parsed.and ?? [];
        setFilters(list);
      } catch {
        setFilters([]);
      }
    } else {
      setFilters([]);
    }
  }, [activeView]);

  /* --- View type + group by switching ------------------------------ */
  const isKanban = activeView?.type === 'kanban';

  const handleGroupByChange = useCallback(
    async (attrId: string | null) => {
      if (!activeView) return;
      const res = await fetch(`/api/crm/views/${activeView.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupBy: attrId }),
      });
      if (res.ok) {
        const v = await res.json();
        setViews((vs) => vs.map((x) => (x.id === v.id ? v : x)));
      }
    },
    [activeView]
  );

  // Attributes that can be used as a kanban grouping column
  const groupableAttributes = useMemo(
    () =>
      attributes.filter(
        (a) => a.type === 'select' || a.type === 'status' || a.type === 'multi_select'
      ),
    [attributes]
  );

  /* --- View persistence helpers ------------------------------------ */
  const persistView = useCallback(
    async (patch: Partial<SavedView>) => {
      if (!activeView) return;
      const res = await fetch(`/api/crm/views/${activeView.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const updated = await res.json();
        setViews((vs) => vs.map((v) => (v.id === updated.id ? updated : v)));
      }
    },
    [activeView]
  );

  /* --- Cell editing ------------------------------------------------- */
  const handleCellChange = useCallback(
    async (rowId: string, attrId: string, value: unknown) => {
      const attr = attributes.find((a) => a.id === attrId);
      if (!attr) return;

      // Optimistic update
      setRows((prev) =>
        prev.map((r) =>
          r.id === rowId ? { ...r, values: { ...r.values, [attr.slug]: value } } : r
        )
      );

      const res = await fetch(`/api/crm/companies/${rowId}/cell`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attributeId: attrId, value }),
      });
      if (!res.ok) {
        // Rollback on failure
        loadAll();
      }
    },
    [attributes, loadAll]
  );

  /* --- Column visibility / reorder --------------------------------- */
  const handleVisibleChange = useCallback(
    (nextIds: string[]) => {
      setVisibleIds(nextIds);
      void persistView({ visibleAttributeIds: nextIds as never });
    },
    [persistView]
  );

  const handleColumnHide = useCallback(
    (attrId: string) => {
      handleVisibleChange(visibleIds.filter((id) => id !== attrId));
    },
    [handleVisibleChange, visibleIds]
  );

  const handleColumnDelete = useCallback(
    async (attrId: string) => {
      // Confirmation lives in the UI (ColumnManager DeleteConfirm component
      // and the inline confirm in the column header menu) — no browser
      // confirm() here so the two-click pattern stays clean.
      const attr = attributes.find((a) => a.id === attrId);
      if (!attr || attr.isSystem) return;
      const res = await fetch(`/api/crm/attributes/${attrId}`, { method: 'DELETE' });
      if (res.ok) {
        setAttributes((prev) => prev.filter((a) => a.id !== attrId));
        handleVisibleChange(visibleIds.filter((id) => id !== attrId));
      }
    },
    [attributes, handleVisibleChange, visibleIds]
  );

  const handleDeleteAttribute = handleColumnDelete;

  /* --- Sort --------------------------------------------------------- */
  const handleSortChange = useCallback(
    (next: SortConfig) => {
      setSort(next);
      void persistView({
        sort: next ? ([{ attrId: next.attrId, dir: next.dir }] as never) : null,
      });
    },
    [persistView]
  );

  /* --- Filters ------------------------------------------------------ */
  const handleFiltersChange = useCallback(
    (next: TableFilter[]) => {
      setFilters(next);
      void persistView({
        filters: next.length > 0 ? ({ and: next } as never) : null,
      });
    },
    [persistView]
  );

  /* --- View actions ------------------------------------------------- */
  const handlePickView = useCallback((viewId: string) => {
    setActiveViewId(viewId);
  }, []);

  const handleCreateView = useCallback(
    async (name: string, type: SavedViewType) => {
      const res = await fetch('/api/crm/views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objectType: 'company',
          name,
          type,
          // New views start with the current visible columns + sort so the
          // user immediately sees data and can iterate from there.
          visibleAttributeIds: visibleIds,
          sort: sort ? [{ attrId: sort.attrId, dir: sort.dir }] : null,
        }),
      });
      if (res.ok) {
        const v = await res.json();
        setViews((vs) => [...vs, v]);
        setActiveViewId(v.id);
      }
    },
    [visibleIds, sort]
  );

  const handleRenameView = useCallback(async (viewId: string, name: string) => {
    const res = await fetch(`/api/crm/views/${viewId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      const v = await res.json();
      setViews((vs) => vs.map((x) => (x.id === viewId ? v : x)));
    }
  }, []);

  const handleDuplicateView = useCallback(
    async (viewId: string) => {
      const res = await fetch(`/api/crm/views/${viewId}/duplicate`, {
        method: 'POST',
      });
      if (res.ok) {
        const v = await res.json();
        setViews((vs) => [...vs, v]);
        setActiveViewId(v.id);
      }
    },
    []
  );

  const handleDeleteView = useCallback(
    async (viewId: string) => {
      const res = await fetch(`/api/crm/views/${viewId}`, { method: 'DELETE' });
      if (res.ok) {
        setViews((vs) => vs.filter((v) => v.id !== viewId));
        if (activeViewId === viewId) {
          const remaining = views.filter((v) => v.id !== viewId);
          setActiveViewId(remaining[0]?.id ?? null);
        }
      }
    },
    [activeViewId, views]
  );

  /* --- Edit column -------------------------------------------------- */
  const handleColumnEdit = useCallback((attrId: string) => {
    setEditingAttrId(attrId);
  }, []);

  const handleAttributeSaved = useCallback(async () => {
    // Refresh attribute registry so cells re-render with the new options
    const attrRes = await fetch('/api/crm/attributes?object=company');
    if (attrRes.ok) {
      const { attributes: a } = await attrRes.json();
      setAttributes(a);
    }
    // Also refresh rows in case the change affects how values render
    const rowRes = await fetch('/api/crm/companies');
    if (rowRes.ok) {
      const { rows: r } = await rowRes.json();
      setRows(r);
    }
  }, []);

  /* --- Add column --------------------------------------------------- */
  const handleAttributeCreated = useCallback(
    async (attrId: string) => {
      // Refresh attribute registry first so the new column has metadata
      const attrRes = await fetch('/api/crm/attributes?object=company');
      if (attrRes.ok) {
        const { attributes: a } = await attrRes.json();
        setAttributes(a);
      }
      // Persist the new column into the active view (this also updates local visibleIds)
      const nextVisible = [...visibleIds, attrId];
      await persistView({ visibleAttributeIds: nextVisible as never });
      setVisibleIds(nextVisible);
      // Refresh rows so the new column has a value slot per row
      const rowRes = await fetch('/api/crm/companies');
      if (rowRes.ok) {
        const { rows: r } = await rowRes.json();
        setRows(r);
      }
    },
    [visibleIds, persistView]
  );

  /* --- Row open ----------------------------------------------------- */
  const handleRowOpen = useCallback(
    (rowId: string) => {
      router.push(`/contacts/${rowId}`);
    },
    [router]
  );

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0 gap-[0.875rem]">
      {/* View toolbar */}
      <div className="flex items-center gap-[0.625rem] flex-wrap shrink-0">
        <ViewSelector
          views={views}
          activeViewId={activeViewId}
          onPick={handlePickView}
          onCreate={handleCreateView}
          onRename={handleRenameView}
          onDuplicate={handleDuplicateView}
          onDelete={handleDeleteView}
        />
        {sort && !isKanban && (
          <span className="text-[0.75rem] text-gray-primary">
            Gesorteerd op{' '}
            <span className="text-[#212b36] font-medium">
              {attributes.find((a) => a.id === sort.attrId)?.name ?? ''}
            </span>{' '}
            ({sort.dir === 'asc' ? 'oplopend' : 'aflopend'})
          </span>
        )}
        {isKanban && (
          <div className="flex items-center gap-[0.375rem]">
            <span className="text-[0.75rem] text-gray-primary">Groep op</span>
            <select
              value={activeView?.groupBy ?? ''}
              onChange={(e) => handleGroupByChange(e.target.value || null)}
              className="h-[2rem] px-[0.5rem] text-[0.8125rem] rounded-md border border-gray-third bg-white text-[#212b36] outline-none focus:border-primary"
            >
              <option value="">— kies attribuut —</option>
              {groupableAttributes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="relative" ref={filterRef}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFilterOpen((v) => !v)}
            className="h-[2rem] text-[0.8125rem]"
          >
            <FilterIcon className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
            Filter
            {filters.length > 0 && (
              <span className="ml-[0.375rem] inline-flex items-center justify-center h-[1rem] min-w-[1rem] px-[0.25rem] rounded-full bg-primary text-white text-[0.625rem] font-semibold">
                {filters.length}
              </span>
            )}
          </Button>
          {filterOpen && (
            <div className="absolute left-0 top-full mt-[0.25rem] z-40">
              <FilterBuilder
                attributes={filterableAttributes}
                filters={filters}
                onChange={handleFiltersChange}
                onClose={() => setFilterOpen(false)}
              />
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center gap-[0.375rem] relative">
          <div className="relative" ref={columnManagerRef}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setColumnManagerOpen((v) => !v)}
              className="h-[2rem] text-[0.8125rem]"
            >
              <Settings2 className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
              Kolommen
            </Button>
            {columnManagerOpen && (
              <div className="absolute right-0 top-full mt-[0.25rem] z-40">
                <ColumnManager
                  attributes={attributes}
                  visibleIds={visibleIds}
                  onChange={handleVisibleChange}
                  onEditAttribute={handleColumnEdit}
                  onDeleteAttribute={handleDeleteAttribute}
                />
              </div>
            )}
          </div>
          <Button
            size="sm"
            onClick={() => setAddColumnOpen(true)}
            className="h-[2rem] text-[0.8125rem]"
          >
            <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
            Kolom
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="border border-gray-third rounded-md bg-white py-[3rem] text-center text-[0.875rem] text-gray-primary">
          Laden…
        </div>
      ) : isKanban ? (
        <CompaniesKanbanView
          rows={filteredRows}
          attributes={attributes}
          visibleAttributeIds={visibleIds}
          groupByAttrId={activeView?.groupBy ?? null}
          onCellChange={handleCellChange}
          onRowOpen={handleRowOpen}
        />
      ) : (
        <SpreadsheetTable
          rows={filteredRows}
          attributes={attributes}
          visibleAttributeIds={visibleIds}
          sort={sort}
          selection={selection}
          users={users}
          onSelectionChange={setSelection}
          onCellChange={handleCellChange}
          onSortChange={handleSortChange}
          onRowOpen={handleRowOpen}
          onColumnEdit={handleColumnEdit}
          onColumnHide={handleColumnHide}
          onColumnDelete={handleColumnDelete}
          onAddColumn={() => setAddColumnOpen(true)}
        />
      )}

      <AddColumnDialog
        open={addColumnOpen}
        onOpenChange={setAddColumnOpen}
        objectType="company"
        onCreated={handleAttributeCreated}
      />

      <EditColumnDialog
        open={editingAttrId !== null}
        onOpenChange={(v) => {
          if (!v) setEditingAttrId(null);
        }}
        attribute={attributes.find((a) => a.id === editingAttrId) ?? null}
        onSaved={handleAttributeSaved}
      />
    </div>
  );
}
