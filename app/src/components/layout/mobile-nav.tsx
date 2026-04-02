'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  Kanban,
  BookOpen,
  Bot,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const mobileNavItems = [
  { label: 'Home', href: '/', icon: LayoutDashboard },
  { label: 'Chat', href: '/chat', icon: MessageSquare },
  { label: 'Projects', href: '/projects', icon: Kanban },
  { label: 'Knowledge', href: '/knowledge', icon: BookOpen },
  { label: 'Agents', href: '/agents', icon: Bot },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex h-[4rem] items-center justify-around border-t bg-background md:hidden">
      {mobileNavItems.map((item) => {
        const isActive = pathname === item.href ||
          (item.href !== '/' && pathname.startsWith(item.href));

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex flex-col items-center gap-[0.125rem] px-[0.75rem] py-[0.5rem] text-[0.625rem] font-medium transition-colors',
              isActive
                ? 'text-primary'
                : 'text-muted-foreground'
            )}
          >
            <item.icon className="h-[1.25rem] w-[1.25rem]" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
