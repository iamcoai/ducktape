'use client';

/**
 * WebSocket → TanStack Query Cache Sync.
 *
 * Pattern: Multica use-realtime-sync.ts.
 * Subscribes to Socket.IO entity events and invalidates TanStack Query caches.
 * Replaces 3s polling with instant updates.
 *
 * Events: entity:{type}:{action} (e.g., entity:project:updated, entity:lead:created)
 * Each event invalidates the relevant query keys with 100ms debounce.
 */
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

// Entity type → query key prefix mapping
const ENTITY_QUERY_KEYS: Record<string, string[]> = {
  project: ['projects'],
  task: ['tasks', 'kanban', 'projects'],
  lead: ['crm', 'leads'],
  contact: ['contacts'],
  agent: ['agents'],
  knowledge: ['knowledge', 'documents'],
  invoice: ['invoices'],
  sale: ['sales'],
  employee: ['employees'],
  notification: ['notifications'],
  approval: ['approvals', 'inbox'],
  calendar: ['calendar'],
};

export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const debounceRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  useEffect(() => {
    let socket: ReturnType<typeof import('@/lib/socket/client').getSocket> | null = null;

    import('@/lib/socket/client').then(({ getSocket }) => {
      socket = getSocket();

      const handler = (event: { type: string; action: string; id?: string }) => {
        const keys = ENTITY_QUERY_KEYS[event.type];
        if (!keys) return;

        // Debounce 100ms per entity type (batch rapid updates)
        const debounceKey = event.type;
        const existing = debounceRef.current.get(debounceKey);
        if (existing) clearTimeout(existing);

        debounceRef.current.set(
          debounceKey,
          setTimeout(() => {
            for (const key of keys) {
              queryClient.invalidateQueries({ queryKey: [key] });
            }
            debounceRef.current.delete(debounceKey);
          }, 100)
        );
      };

      socket.on('entity:updated', handler);
      socket.on('entity:created', handler);
      socket.on('entity:deleted', handler);
    }).catch(() => {
      // Socket not available (dev mode without custom server)
    });

    return () => {
      if (socket) {
        socket.off('entity:updated');
        socket.off('entity:created');
        socket.off('entity:deleted');
      }
      // Clear all debounce timers
      for (const timeout of debounceRef.current.values()) {
        clearTimeout(timeout);
      }
    };
  }, [queryClient]);
}
