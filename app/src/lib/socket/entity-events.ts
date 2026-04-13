/**
 * Entity event emitter — broadcasts CRUD events via Socket.IO.
 *
 * Pattern: Multica use-realtime-sync.ts (client) + activity_listeners.go (server).
 * API routes call emitEntityEvent() after mutations.
 * Client's useRealtimeSync hook receives these and invalidates TanStack Query caches.
 *
 * Events are broadcast to ALL connected clients (no room scoping for entity events).
 */
import { getIO } from './io-store';

export type EntityType =
  | 'project' | 'task' | 'lead' | 'contact' | 'agent'
  | 'knowledge' | 'invoice' | 'sale' | 'employee'
  | 'notification' | 'approval' | 'calendar';

export type EntityAction = 'created' | 'updated' | 'deleted';

/**
 * Emit an entity event to all connected clients.
 * Call this from API routes after any entity mutation.
 *
 * Example: emitEntityEvent('project', 'updated', projectId)
 */
export function emitEntityEvent(type: EntityType, action: EntityAction, id?: string): void {
  const io = getIO();
  if (!io) return;

  io.emit(`entity:${action}`, { type, action, id });
}
