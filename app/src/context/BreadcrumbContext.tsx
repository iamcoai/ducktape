'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type Breadcrumb = {
  label: string;
  href?: string;
};

type BreadcrumbContextValue = {
  breadcrumbs: Breadcrumb[];
  setBreadcrumbs: (items: Breadcrumb[]) => void;
};

const BreadcrumbContext = createContext<BreadcrumbContextValue | null>(null);

export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([]);

  const value = useMemo<BreadcrumbContextValue>(
    () => ({ breadcrumbs, setBreadcrumbs }),
    [breadcrumbs],
  );

  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>;
}

export function useBreadcrumbs(): BreadcrumbContextValue {
  const ctx = useContext(BreadcrumbContext);
  if (ctx) return ctx;
  return {
    breadcrumbs: [],
    setBreadcrumbs: () => {},
  };
}
