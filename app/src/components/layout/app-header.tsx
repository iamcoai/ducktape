'use client';

import { useState, useEffect, useCallback } from 'react';
import { signOut } from 'next-auth/react';
import Link from 'next/link';
import { Bell, Search, Moon, Sun, User, Check } from 'lucide-react';
import { CoCeoHeaderIcon } from '@/components/co-ceo/CoCeoHeaderIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useTheme } from './theme-provider';
import { useSidebarStore } from '@/lib/stores/sidebar-store';
import { cn } from '@/lib/utils';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export function AppHeader() {
  const { theme, setTheme } = useTheme();
  const { isOpen } = useSidebarStore();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  // Poll unread count every 30s
  const fetchUnread = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications/unread-count');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.count);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [fetchUnread]);

  // Fetch notifications when dropdown opens
  const handleOpenNotifications = async () => {
    setNotifOpen(true);
    try {
      const res = await fetch('/api/notifications?limit=10');
      if (res.ok) {
        setNotifications(await res.json());
      }
    } catch {
      // silent
    }
  };

  const handleMarkAllRead = async () => {
    await fetch('/api/notifications/mark-all-read', { method: 'POST' });
    setUnreadCount(0);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleClickNotification = async (notif: NotificationItem) => {
    if (!notif.read) {
      await fetch(`/api/notifications/${notif.id}`, { method: 'PATCH' });
      setUnreadCount(prev => Math.max(0, prev - 1));
      setNotifications(prev =>
        prev.map(n => (n.id === notif.id ? { ...n, read: true } : n))
      );
    }
    if (notif.link) {
      window.location.href = notif.link;
    }
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-[3.5rem] items-center gap-[1rem] sf-header-glass px-[1.5rem] transition-all duration-300',
        isOpen ? 'md:ml-[16rem]' : 'md:ml-[4rem]'
      )}
    >
      {/* Search — hidden on mobile, shown on sm+ */}
      <div className="relative hidden sm:flex flex-1 max-w-[24rem]">
        <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[1rem] w-[1rem] text-muted-foreground" />
        <Input
          placeholder="Zoeken..."
          className="pl-[2.25rem] h-[2.25rem] bg-[#F8FAFC] border-[#E5E7EB] text-[#334155] placeholder:text-[#94A3B8]"
        />
      </div>

      <div className="flex items-center gap-[0.5rem] ml-auto">
        {/* Co-CEO Alex */}
        <CoCeoHeaderIcon />

        {/* Theme Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="h-[2.25rem] w-[2.25rem]"
        >
          {theme === 'dark' ? (
            <Sun className="h-[1rem] w-[1rem]" />
          ) : (
            <Moon className="h-[1rem] w-[1rem]" />
          )}
        </Button>

        {/* Notifications */}
        <DropdownMenu open={notifOpen} onOpenChange={(open) => {
          if (open) handleOpenNotifications();
          else setNotifOpen(false);
        }}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-[2.25rem] w-[2.25rem] relative">
              <Bell className="h-[1rem] w-[1rem]" />
              {unreadCount > 0 && (
                <span className="absolute top-[0.125rem] right-[0.125rem] h-[1rem] min-w-[1rem] rounded-full bg-primary text-primary-foreground text-[0.625rem] font-bold flex items-center justify-center px-[0.25rem]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[20rem]">
            <div className="flex items-center justify-between px-[0.5rem] py-[0.25rem]">
              <DropdownMenuLabel className="p-0">Notificaties</DropdownMenuLabel>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto py-[0.125rem] px-[0.5rem] text-[0.75rem]"
                  onClick={(e) => {
                    e.preventDefault();
                    handleMarkAllRead();
                  }}
                >
                  <Check className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                  Alles gelezen
                </Button>
              )}
            </div>
            <DropdownMenuSeparator />
            {notifications.length === 0 && (
              <div className="px-[0.5rem] py-[1rem] text-center text-[0.8125rem] text-muted-foreground">
                Geen notificaties
              </div>
            )}
            {notifications.map((notif) => (
              <DropdownMenuItem
                key={notif.id}
                className={cn(
                  'flex flex-col items-start gap-[0.125rem] cursor-pointer',
                  !notif.read && 'bg-primary/5'
                )}
                onClick={() => handleClickNotification(notif)}
              >
                <div className="flex items-center gap-[0.5rem] w-full">
                  {!notif.read && (
                    <div className="h-[0.375rem] w-[0.375rem] rounded-full bg-primary shrink-0" />
                  )}
                  <span className="text-[0.8125rem] font-medium truncate flex-1">
                    {notif.title}
                  </span>
                </div>
                {notif.body && (
                  <span className="text-[0.75rem] text-muted-foreground truncate w-full pl-[0.875rem]">
                    {notif.body}
                  </span>
                )}
                <span className="text-[0.625rem] text-muted-foreground pl-[0.875rem]">
                  {new Date(notif.createdAt).toLocaleString('nl-NL', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-[2.25rem] w-[2.25rem] rounded-full">
              <Avatar className="h-[2rem] w-[2rem]">
                <AvatarFallback>
                  <User className="h-[1rem] w-[1rem]" />
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[14rem]">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings">Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive cursor-pointer"
              onClick={() => signOut({ callbackUrl: '/login' })}
            >
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
