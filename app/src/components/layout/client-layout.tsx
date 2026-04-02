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
import { useSidebarStore } from '@/lib/stores/sidebar-store';
import { cn } from '@/lib/utils';

const authPages = ['/login', '/setup'];

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const pathname = usePathname();
  const { isOpen } = useSidebarStore();
  const isAuthPage = authPages.some((p) => pathname.startsWith(p));

  if (isAuthPage) {
    return (
      <ThemeProvider defaultTheme="dark">
        <main className="min-h-screen flex items-center justify-center">
          {children}
        </main>
      </ThemeProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider defaultTheme="dark">
        <div className="min-h-screen">
          <AppSidebar />
          <AppHeader />
          <main
            className={cn(
              'transition-all duration-300 pb-[4.5rem] md:pb-0',
              isOpen ? 'md:ml-[16rem]' : 'md:ml-[4rem]'
            )}
          >
            <div className="p-[1.5rem]">
              {children}
            </div>
          </main>
          <MobileNav />
          <OnboardingWizard />
          <SupportChatButton />
        </div>
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
