'use client';

import { useCallback, useEffect, useMemo, useState, type AnchorHTMLAttributes } from 'react';
import NextLink, { type LinkProps as NextLinkProps } from 'next/link';
import { usePathname, useRouter, useSearchParams, useParams as useNextParams } from 'next/navigation';

type LinkProps = Omit<NextLinkProps, 'href'> & AnchorHTMLAttributes<HTMLAnchorElement> & {
  to: string;
  state?: unknown;
};

export function Link({ to, state: _state, ...props }: LinkProps) {
  return <NextLink href={to} {...props} />;
}

export function useNavigate() {
  const router = useRouter();
  return useCallback((to: string, options?: { replace?: boolean; state?: unknown }) => {
    if (options?.replace) {
      router.replace(to);
      return;
    }
    router.push(to);
  }, [router]);
}

export function useLocation() {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const [hash, setHash] = useState('');

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash ?? '');
    updateHash();
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, []);

  const search = searchParams?.toString();

  return useMemo(
    () => ({
      pathname,
      search: search ? `?${search}` : '',
      hash,
      state: null as unknown,
    }),
    [pathname, search, hash],
  );
}

export function useParams<T extends Record<string, string>>() {
  return useNextParams<T>();
}
