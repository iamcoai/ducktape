'use client';

import { Bell, Search, Moon, Sun, User } from 'lucide-react';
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

export function AppHeader() {
  const { theme, setTheme } = useTheme();
  const { isOpen } = useSidebarStore();

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-[3.5rem] items-center gap-[1rem] border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-[1.5rem] transition-all duration-300',
        isOpen ? 'ml-[16rem]' : 'ml-[4rem]'
      )}
    >
      {/* Search */}
      <div className="relative flex-1 max-w-[24rem]">
        <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[1rem] w-[1rem] text-muted-foreground" />
        <Input
          placeholder="Search..."
          className="pl-[2.25rem] h-[2.25rem] bg-muted/50"
        />
      </div>

      <div className="flex items-center gap-[0.5rem] ml-auto">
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
        <Button variant="ghost" size="icon" className="h-[2.25rem] w-[2.25rem] relative">
          <Bell className="h-[1rem] w-[1rem]" />
          <span className="absolute top-[0.25rem] right-[0.25rem] h-[0.5rem] w-[0.5rem] rounded-full bg-primary" />
        </Button>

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
            <DropdownMenuItem>Profile</DropdownMenuItem>
            <DropdownMenuItem>Settings</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive">Sign Out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
