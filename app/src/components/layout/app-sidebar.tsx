'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  MessageSquare,
  Kanban,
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
  Target,
  ShieldCheck,
  Clock,
  Blocks,
  Receipt,
  Mail,
  CalendarDays,
  Users,
  Handshake,
  ShoppingCart,
  Package,
  Globe,
  ShoppingBag,
  BookUser,
  Factory,
  Monitor,
  Car,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { useSidebarStore } from '@/lib/stores/sidebar-store';

const navItems = [
  { label: 'Overzicht', href: '/', icon: LayoutDashboard },
  { label: 'AI Chat', href: '/chat', icon: MessageSquare },
  { label: 'Mijn Projecten', href: '/projects', icon: Kanban },
  { label: 'CRM', href: '/crm', icon: Handshake },
  { label: 'Contacten', href: '/contacts', icon: BookUser },
  { label: 'Verkoop', href: '/sales', icon: ShoppingCart },
  { label: 'Productie', href: '/manufacturing', icon: Factory },
  { label: 'Kassa', href: '/pos', icon: Monitor },
  { label: 'Voorraad', href: '/inventory', icon: Package },
  { label: 'Wagenpark', href: '/fleet', icon: Car },
  { label: 'Website', href: '/website', icon: Globe },
  { label: 'Webshop', href: '/website?tab=products', icon: ShoppingBag },
  { label: 'Mijn Kennisbank', href: '/knowledge', icon: BookOpen },
  { label: 'Mijn AI Assistenten', href: '/agents', icon: Bot },
  { label: 'Agenda', href: '/calendar', icon: CalendarDays },
  { label: 'Facturen', href: '/invoices', icon: Receipt },
  { label: 'Medewerkers', href: '/employees', icon: Users },
  { label: 'E-mail Marketing', href: '/email-marketing', icon: Mail },
  { label: 'Modules', href: '/modules', icon: Blocks },
  { label: 'Automatische Taken', href: '/routines', icon: Clock },
  { label: 'Doelen', href: '/goals', icon: Target },
  { label: 'Goedkeuringen', href: '/approvals', icon: ShieldCheck, adminOnly: true },
  { label: 'Statistieken', href: '/analytics', icon: BarChart3 },
];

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

  useEffect(() => {
    fetch('/api/admin/branding')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.companyName) setCompanyName(d.companyName); })
      .catch(() => {});
  }, []);

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'hidden md:flex fixed left-0 top-0 z-40 h-full flex-col border-r bg-sidebar text-sidebar-foreground transition-all duration-300',
          isOpen ? 'w-[16rem]' : 'w-[4rem]'
        )}
      >
        {/* Logo */}
        <div className="flex h-[3.5rem] items-center gap-[0.5rem] border-b px-[1rem]">
          <Zap className="h-[1.5rem] w-[1.5rem] text-primary shrink-0" />
          {isOpen && (
            <span className="text-[1.125rem] font-bold tracking-tight">{companyName || 'Mijn Werkruimte'}</span>
          )}
          <Button
            variant="ghost"
            size="icon"
            className={cn('ml-auto h-[2rem] w-[2rem]', !isOpen && 'ml-0')}
            onClick={toggle}
          >
            {isOpen ? (
              <PanelLeftClose className="h-[1rem] w-[1rem]" />
            ) : (
              <PanelLeft className="h-[1rem] w-[1rem]" />
            )}
          </Button>
        </div>

        {/* Main Nav */}
        <nav className="flex-1 overflow-y-auto py-[0.5rem]">
          <ul className="flex flex-col gap-[0.25rem] px-[0.5rem]">
            {navItems.filter((item) => !item.adminOnly || isAdmin).map((item) => {
              // Handle tab-based routing (Website vs Webshop share /website path)
              const hrefPath = item.href.split('?')[0];
              const hrefTab = new URLSearchParams(item.href.split('?')[1] || '').get('tab');
              const currentTab = searchParams.get('tab');
              let isActive: boolean;
              if (hrefTab) {
                // "Webshop" — active when on /website with products/categories/orders tab
                isActive = pathname === hrefPath && !!currentTab && currentTab !== 'pages';
              } else if (hrefPath === '/') {
                isActive = pathname === '/';
              } else if (pathname.startsWith(hrefPath) && item.href.includes('?')) {
                isActive = false; // Skip generic startsWith for items with query params
              } else {
                isActive = pathname === hrefPath || (hrefPath !== '/' && pathname.startsWith(hrefPath) && (!currentTab || currentTab === 'pages'));
              }

              return (
                <li key={item.href}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href={item.href}
                        className={cn(
                          'flex items-center gap-[0.75rem] rounded-[var(--radius)] px-[0.75rem] py-[0.5rem] text-[0.875rem] font-medium transition-colors',
                          isActive
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                        )}
                      >
                        <item.icon className="h-[1.25rem] w-[1.25rem] shrink-0" />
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

        {/* Bottom Nav */}
        <div className="border-t py-[0.5rem]">
          <Separator className="mb-[0.5rem]" />
          <ul className="flex flex-col gap-[0.25rem] px-[0.5rem]">
            {bottomItems.filter((item) => !item.adminOnly || isAdmin).map((item) => {
              const isActive = pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href={item.href}
                        className={cn(
                          'flex items-center gap-[0.75rem] rounded-[var(--radius)] px-[0.75rem] py-[0.5rem] text-[0.875rem] font-medium transition-colors',
                          isActive
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                        )}
                      >
                        <item.icon className="h-[1.25rem] w-[1.25rem] shrink-0" />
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
