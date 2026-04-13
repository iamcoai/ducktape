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
  { label: 'Overzicht', href: '/', icon: LayoutDashboard },
  { label: 'AI Chat', href: '/chat', icon: MessageSquare },
  { label: 'Projecten', href: '/projects', icon: Kanban },
  { label: 'Documenten', href: '/knowledge', icon: BookOpen },
  { label: 'Assistenten', href: '/agents', icon: Bot },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#E5E7EB] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85 md:hidden pb-[env(safe-area-inset-bottom)]"
      aria-label="Mobiele navigatie"
    >
      <div className="grid h-[4rem] grid-cols-5 px-[0.25rem]">
        {mobileNavItems.map((item) => {
          const isActive = pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex min-w-0 flex-col items-center justify-center gap-[0.25rem] rounded-[var(--radius)] text-[0.625rem] font-medium transition-colors',
                isActive
                  ? 'text-[#3BA7E0]'
                  : 'text-[#94A3B8] hover:text-[#334155]'
              )}
            >
              <item.icon className={cn('h-[1.25rem] w-[1.25rem]', isActive && 'stroke-[2.3] text-[#3BA7E0]')} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
