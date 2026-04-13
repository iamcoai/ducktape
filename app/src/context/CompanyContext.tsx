'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';

type CompanyContextValue = {
  selectedCompanyId: string | null;
};

const CompanyContext = createContext<CompanyContextValue | null>(null);

export function CompanyProvider({ children, value }: { children: ReactNode; value: CompanyContextValue }) {
  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany(): CompanyContextValue {
  const ctx = useContext(CompanyContext);
  const { data } = useQuery<{ companyId?: string }>({
    queryKey: ['paperclip-company'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/stats');
      if (!res.ok) return { companyId: null };
      return res.json();
    },
  });

  if (ctx) return ctx;
  return { selectedCompanyId: data?.companyId ?? null };
}
