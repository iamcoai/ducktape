'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  MessageSquare,
  BookOpen,
  Bot,
  BarChart3,
  Settings,
  Shield,
  PanelLeftClose,
  Puzzle,
  HelpCircle,
  PanelLeft,
  Zap,
  Clock,
  Blocks,
  Receipt,
  Mail,
  CalendarDays,
  Users,
  Handshake,
  Inbox,
  ShoppingCart,
  Package,
  Globe,
  BookUser,
  Factory,
  Monitor,
  Car,
  FolderKanban,
  type LucideIcon,
  Activity,
  List,
  Coins,
  GitBranch,
  Terminal,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
// Separator removed — glass sidebar uses border-white/40 instead
import { useSidebarStore } from '@/lib/stores/sidebar-store';

/* ------------------------------------------------------------------ */
/*  Icon map — maps DB icon name to Lucide component                   */
/* ------------------------------------------------------------------ */
const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  MessageSquare,
  Bot,
  BookOpen,
  FolderKanban,
  Clock,
  Handshake,
  BookUser,
  ShoppingCart,
  Receipt,
  Package,
  CalendarDays,
  Users,
  Mail,
  Globe,
  Factory,
  Monitor,
  Car,
  Blocks,
  BarChart3,
  Inbox,
  Shield,
  Settings,
  Activity,
  List,
  Coins,
  GitBranch,
  Terminal,
};

interface AppToggle {
  appId: string;
  name: string;
  icon: string;
  href: string;
  category: string;
  enabled: boolean;
  sortOrder: number;
}

const bottomItems = [
  { label: 'Uitbreidingen', href: '/admin?tab=plugins', icon: Puzzle },
  { label: 'Hulp', href: '/chat?support=true', icon: HelpCircle },
  { label: 'Instellingen', href: '/settings', icon: Settings },
  { label: 'Beheer', href: '/admin', icon: Shield, adminOnly: true },
];

export function AppSidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isOpen, toggle } = useSidebarStore();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'ADMIN';
  const [companyName, setCompanyName] = useState('');
  const [appToggles, setAppToggles] = useState<AppToggle[]>([]);

  const fetchApps = useCallback(() => {
    fetch('/api/admin/apps')
      .then((r) => r.ok ? r.json() : [])
      .then((apps: AppToggle[]) => setAppToggles(apps))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/admin/branding')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.companyName) setCompanyName(d.companyName); })
      .catch(() => {});
    fetchApps();

    // Live refresh when admin toggles apps
    const onToggle = () => fetchApps();
    window.addEventListener('app-toggles-changed', onToggle);
    return () => window.removeEventListener('app-toggles-changed', onToggle);
  }, [fetchApps]);

  // Build dynamic nav items from app toggles
  // Show core apps (dashboard, chat) + enabled toggleable apps
  // Sort by sortOrder so Overzicht (0) is always first
  const navItems = appToggles
    .filter((app) => {
      if (app.category === 'core') {
        return app.appId === 'dashboard' || app.appId === 'chat' || app.appId === 'inbox';
      }
      return app.enabled;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((app) => ({
      label: app.name,
      href: app.href,
      icon: ICON_MAP[app.icon] || LayoutDashboard,
      appId: app.appId,
    }));

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'hidden md:flex fixed left-0 top-0 z-40 h-full flex-col sf-sidebar transition-all duration-300',
          isOpen ? 'w-[16rem]' : 'w-[4rem]'
        )}
      >
        {/* Logo */}
        <div className="flex h-[3.5rem] items-center gap-[0.5rem] px-[1rem]">
          <Zap className="h-[1.5rem] w-[1.5rem] sf-sidebar-zap shrink-0" />
          {isOpen && (
            <span className="sf-sidebar-logo">{companyName || 'COCREATORS'}</span>
          )}
          <Button
            variant="ghost"
            size="icon"
            className={cn('ml-auto h-[2rem] w-[2rem] text-[#94A3B8] hover:text-[#3BA7E0] hover:bg-transparent', !isOpen && 'ml-0')}
            onClick={toggle}
          >
            {isOpen ? (
              <PanelLeftClose className="h-[1rem] w-[1rem]" />
            ) : (
              <PanelLeft className="h-[1rem] w-[1rem]" />
            )}
          </Button>
        </div>

        {/* Gradient divider */}
        <div className="sf-sidebar-divider" />

        {/* Main Nav */}
        <nav className="flex-1 overflow-y-auto py-[0.375rem]">
          <ul className="flex flex-col gap-[0.125rem] px-[0.375rem]">
            {navItems.map((item) => {
              const hrefPath = item.href.split('?')[0];
              const hrefTab = new URLSearchParams(item.href.split('?')[1] || '').get('tab');
              const currentTab = searchParams.get('tab');
              let isActive: boolean;
              if (hrefTab) {
                isActive = pathname === hrefPath && !!currentTab && currentTab !== 'pages';
              } else if (hrefPath === '/') {
                isActive = pathname === '/';
              } else if (pathname.startsWith(hrefPath) && item.href.includes('?')) {
                isActive = false;
              } else {
                isActive = pathname === hrefPath || (hrefPath !== '/' && pathname.startsWith(hrefPath) && (!currentTab || currentTab === 'pages'));
              }

              return (
                <li key={item.href}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href={item.href}
                        className={cn('sf-nav-item', isActive && 'sf-nav-active')}
                        data-app={item.appId || item.href.split('/')[1] || 'dashboard'}
                      >
                        <span className="sf-nav-icon-wrap"><item.icon className="sf-nav-icon" /></span>
                        {isOpen && <span>{item.label}</span>}
                      </Link>
                    </TooltipTrigger>
                    {!isOpen && (
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    )}
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Gradient divider */}
        <div className="sf-sidebar-divider" />

        {/* Bottom Nav */}
        <div className="py-[0.375rem]">
          <ul className="flex flex-col gap-[0.125rem] px-[0.375rem]">
            {bottomItems.filter((item) => !item.adminOnly || isAdmin).map((item) => {
              const isActive = pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href={item.href}
                        className={cn('sf-nav-item', isActive && 'sf-nav-active')}
                        data-app={item.href.split('/')[1] || 'settings'}
                      >
                        <span className="sf-nav-icon-wrap"><item.icon className="sf-nav-icon" /></span>
                        {isOpen && <span>{item.label}</span>}
                      </Link>
                    </TooltipTrigger>
                    {!isOpen && (
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    )}
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </TooltipProvider>
  );
}
