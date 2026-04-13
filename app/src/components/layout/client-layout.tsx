'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { SessionProvider } from 'next-auth/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './theme-provider';
import { AppSidebar } from './app-sidebar';
import { AppHeader } from './app-header';
import { MobileNav } from './mobile-nav';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { SupportChatButton } from '@/components/chat/support-chat';
import { CoCeoProvider } from '@/components/co-ceo/CoCeoProvider';
import { CoCeoOverlay } from '@/components/co-ceo/CoCeoOverlay';
import { useSidebarStore } from '@/lib/stores/sidebar-store';
import { cn } from '@/lib/utils';
import { BreadcrumbProvider } from '@/context/BreadcrumbContext';
import { PanelProvider } from '@/context/PanelContext';
import { ToastProvider } from '@/context/ToastContext';
import { PropertiesPanel } from '@/components/PropertiesPanel';
import { ToastViewport } from '@/components/ToastViewport';
import { CommandPalette } from '@/components/CommandPalette';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';

/** Must be rendered INSIDE QueryClientProvider */
function RealtimeSyncProvider() {
  useRealtimeSync();
  return null;
}

const authPages = ['/login', '/setup', '/torus'];

/* Per-page context color mapping — the gradient mesh shifts color based on which section the user is in */
const CTX_MAP: Record<string, string> = {
  '/crm': 'sf-ctx-crm',
  '/projects': 'sf-ctx-projects',
  '/knowledge': 'sf-ctx-knowledge',
  '/agents': 'sf-ctx-agents',
  '/sales': 'sf-ctx-sales',
  '/invoices': 'sf-ctx-invoices',
  '/employees': 'sf-ctx-employees',
  '/chat': 'sf-ctx-chat',
};

function getCtxClass(path: string): string {
  for (const [prefix, cls] of Object.entries(CTX_MAP)) {
    if (path.startsWith(prefix)) return cls;
  }
  return 'sf-ctx-default';
}

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const pathname = usePathname();
  const { isOpen } = useSidebarStore();
  const isAuthPage = authPages.some((p) => pathname.startsWith(p));

  if (isAuthPage) {
    return (
      <ThemeProvider defaultTheme="light">
        <main className="min-h-screen flex items-center justify-center">
          {children}
        </main>
      </ThemeProvider>
    );
  }

  const ctxClass = getCtxClass(pathname);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider defaultTheme="light">
          <BreadcrumbProvider>
            <PanelProvider>
              <ToastProvider>
                <CoCeoProvider>
                  <div className={cn('min-h-screen sf-canvas', ctxClass)}>
                    <AppSidebar />
                    <AppHeader />
                    <main
                      className={cn(
                        'transition-all duration-300 pb-[4.5rem] md:pb-0',
                        isOpen ? 'md:ml-[16rem]' : 'md:ml-[4rem]'
                      )}
                    >
                      <div className="flex min-h-0">
                        <div id="main-content" className="flex-1 min-w-0 p-[1.5rem]">
                          {children}
                        </div>
                        <PropertiesPanel />
                      </div>
                    </main>
                    <MobileNav />
                    <OnboardingWizard />
                    <CoCeoOverlay />
                    <CommandPalette />
                    <RealtimeSyncProvider />
                    <ToastViewport />
                  </div>
                </CoCeoProvider>
              </ToastProvider>
            </PanelProvider>
          </BreadcrumbProvider>
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
