/**
 * Event Bus — centralized synchronous pub/sub for platform events.
 *
 * Pattern: Multica events/bus.go — Subscribe/Publish with typed events.
 * All side-effects (notifications, activity logs, WebSocket broadcasts,
 * wiki updates) are triggered through this bus instead of ad-hoc code.
 *
 * Listener registration order matters:
 *   1. Activity logging (record what happened)
 *   2. Notifications (tell users)
 *   3. WebSocket broadcast (real-time UI updates)
 *   4. Wiki/indexing (background processing)
 */

export interface PlatformEvent {
  type: string;
  entityType: string;
  entityId: string;
  action: 'created' | 'updated' | 'deleted';
  actorId: string;        // userId or agentId that triggered the event
  actorType: 'user' | 'agent' | 'system';
  data?: Record<string, unknown>;
  timestamp: Date;
}

// Specific event types for type-safety
export interface ProjectEvent extends PlatformEvent { entityType: 'project'; }
export interface TaskEvent extends PlatformEvent { entityType: 'task'; }
export interface LeadEvent extends PlatformEvent { entityType: 'lead'; }
export interface ContactEvent extends PlatformEvent { entityType: 'contact'; }
export interface AgentTaskEvent extends PlatformEvent { entityType: 'agent_task'; }
export interface KnowledgeEvent extends PlatformEvent { entityType: 'knowledge'; }
export interface InvoiceEvent extends PlatformEvent { entityType: 'invoice'; }
export interface ApprovalEvent extends PlatformEvent { entityType: 'approval'; }
export interface MessageEvent extends PlatformEvent { entityType: 'message'; }

export type AnyPlatformEvent =
  | ProjectEvent | TaskEvent | LeadEvent | ContactEvent
  | AgentTaskEvent | KnowledgeEvent | InvoiceEvent | ApprovalEvent
  | MessageEvent | PlatformEvent;

type Listener = (event: AnyPlatformEvent) => void | Promise<void>;

// ── Singleton bus ──
const listeners: Listener[] = [];
let initialized = false;

/**
 * Subscribe a listener to ALL platform events.
 * Listeners fire in registration order (synchronous pipeline).
 */
export function subscribe(listener: Listener): () => void {
  listeners.push(listener);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx >= 0) listeners.splice(idx, 1);
  };
}

/**
 * Publish an event to all listeners.
 * Errors in one listener don't block others (fail-safe).
 */
export async function publish(event: AnyPlatformEvent): Promise<void> {
  for (const listener of listeners) {
    try {
      await listener(event);
    } catch (err) {
      console.error(`[event-bus] Listener error for ${event.entityType}:${event.action}:`, err);
    }
  }
}

/**
 * Helper to create and publish an event in one call.
 */
export function emit(
  entityType: string,
  action: PlatformEvent['action'],
  entityId: string,
  actorId: string,
  actorType: PlatformEvent['actorType'] = 'user',
  data?: Record<string, unknown>,
): void {
  const event: PlatformEvent = {
    type: `${entityType}:${action}`,
    entityType,
    entityId,
    action,
    actorId,
    actorType,
    data,
    timestamp: new Date(),
  };
  // Fire and forget — don't await, don't block the API response
  publish(event).catch(err => console.error('[event-bus] publish error:', err));
}

/**
 * Initialize all platform event listeners.
 * Call once at server startup (instrumentation.ts or server.ts).
 */
export function initializeEventBus(): void {
  if (initialized) return;
  initialized = true;

  // Import and register listeners (order matters!)
  import('./listeners').then(({ registerAllListeners }) => {
    registerAllListeners();
    console.log('[event-bus] Initialized with listeners');
  }).catch(err => {
    console.error('[event-bus] Failed to register listeners:', err);
  });
}
