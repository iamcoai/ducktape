'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  PanelLeft,
  Zap,
  Target,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { useSidebarStore } from '@/lib/stores/sidebar-store';

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Chat', href: '/chat', icon: MessageSquare },
  { label: 'Projects', href: '/projects', icon: Kanban },
  { label: 'Knowledge', href: '/knowledge', icon: BookOpen },
  { label: 'Agents', href: '/agents', icon: Bot },
  { label: 'Routines', href: '/routines', icon: Clock },
  { label: 'Doelen', href: '/goals', icon: Target },
  { label: 'Goedkeuringen', href: '/approvals', icon: ShieldCheck, adminOnly: true },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
];

const bottomItems = [
  { label: 'Settings', href: '/settings', icon: Settings },
  { label: 'Admin', href: '/admin', icon: Shield, adminOnly: true },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { isOpen, toggle } = useSidebarStore();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'ADMIN';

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
            <span className="text-[1.125rem] font-bold tracking-tight">SOLARIF</span>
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
              const isActive = pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href));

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
