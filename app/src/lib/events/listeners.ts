/**
 * Platform event listeners — side-effects triggered by entity CRUD.
 *
 * Pattern: Multica activity_listeners.go + notification_listeners.go + subscriber_listeners.go.
 * Registration order: activity → notifications → websocket → indexing.
 */
import { subscribe, type AnyPlatformEvent } from './bus';
import { emitEntityEvent, type EntityType } from '@/lib/socket/entity-events';

/**
 * 1. Activity Logger — records what happened for audit trail.
 */
function activityListener(event: AnyPlatformEvent): void {
  // Log to AgentActivityLog if actor is an agent
  if (event.actorType === 'agent') {
    import('@/lib/prisma').then(({ prisma }) => {
      prisma.agentActivityLog.create({
        data: {
          agentId: event.actorId,
          action: `${event.entityType}_${event.action}`,
          entityType: event.entityType,
          entityId: event.entityId,
          details: event.data ? JSON.stringify(event.data) : undefined,
        },
      }).catch(err => console.error('[event-listener] activity log error:', err));
    });
  }
}

/**
 * 2. Notification Creator — tells users about important events.
 */
function notificationListener(event: AnyPlatformEvent): void {
  // Only notify for specific high-signal events
  const notifyEvents: Record<string, string> = {
    'agent_task:created': 'Nieuwe agent taak',
    'agent_task:updated': 'Agent taak bijgewerkt',
    'approval:created': 'Nieuwe goedkeuring nodig',
    'lead:created': 'Nieuwe lead',
    'project:created': 'Nieuw project',
  };

  const title = notifyEvents[event.type];
  if (!title) return;

  // Don't notify the actor about their own actions
  if (event.actorType === 'user') return;

  import('@/lib/prisma').then(({ prisma }) => {
    // Notify all admin users
    prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: { id: true },
    }).then(users => {
      for (const user of users) {
        prisma.notification.create({
          data: {
            userId: user.id,
            title,
            body: event.data?.description as string || `${event.entityType} ${event.action}`,
            type: 'AGENT_UPDATE',
          },
        }).catch(() => { /* non-fatal */ });
      }
    });
  });
}

/**
 * 3. WebSocket Broadcaster — real-time UI updates via Socket.IO.
 */
function websocketListener(event: AnyPlatformEvent): void {
  // Map event entity types to the socket entity event types
  const typeMap: Record<string, EntityType> = {
    project: 'project',
    task: 'task',
    kanban_task: 'task',
    lead: 'lead',
    contact: 'contact',
    agent: 'agent',
    agent_task: 'agent',
    knowledge: 'knowledge',
    invoice: 'invoice',
    sale: 'sale',
    employee: 'employee',
    approval: 'approval',
    calendar: 'calendar',
  };

  const entityType = typeMap[event.entityType];
  if (entityType) {
    emitEntityEvent(entityType, event.action, event.entityId);
  }
}

/**
 * Register all listeners in the correct order.
 */
export function registerAllListeners(): void {
  subscribe(activityListener);
  subscribe(notificationListener);
  subscribe(websocketListener);
  console.log('[event-listeners] 3 listeners registered: activity → notifications → websocket');
}
