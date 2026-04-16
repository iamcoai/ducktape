/**
 * Socket.IO task event emitter for AgentLiveCard real-time timeline.
 *
 * Pattern: Multica agent-live-card.tsx (task:message, task:completed, etc.)
 * Adapted for COCREATORS's Socket.IO server + Soul System.
 *
 * Events:
 *   task:message   — tool call, tool result, thinking, text, error
 *   task:started   — agent started working on a task
 *   task:completed — agent finished (success or failure)
 *
 * All events are broadcast to a room named `task:{taskId}`.
 * Clients join this room when mounting an AgentLiveCard.
 */
import { getIO } from './io-store';

export interface TaskMessageEvent {
  taskId: string;
  agentId: string;
  seq: number;
  type: 'tool_use' | 'tool_result' | 'thinking' | 'text' | 'error';
  tool?: string;
  content?: string;
  input?: Record<string, unknown>;
  output?: string;
  timestamp: string;
}

export interface TaskStatusEvent {
  taskId: string;
  agentId: string;
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  output?: string;
  error?: string;
}

// Module-level sequence counter per task
const seqCounters = new Map<string, number>();

function nextSeq(taskId: string): number {
  const current = seqCounters.get(taskId) ?? 0;
  const next = current + 1;
  seqCounters.set(taskId, next);
  return next;
}

function taskRoom(taskId: string): string {
  return `task:${taskId}`;
}

/**
 * Emit a timeline message event (tool call, result, thinking, text, error).
 */
export function emitTaskMessage(
  taskId: string,
  agentId: string,
  type: TaskMessageEvent['type'],
  payload: { tool?: string; content?: string; input?: Record<string, unknown>; output?: string }
): void {
  const io = getIO();
  if (!io) return;

  const event: TaskMessageEvent = {
    taskId,
    agentId,
    seq: nextSeq(taskId),
    type,
    ...payload,
    timestamp: new Date().toISOString(),
  };

  io.to(taskRoom(taskId)).emit('task:message', event);
}

/**
 * Emit a task status change event (started, completed, failed, cancelled).
 */
export function emitTaskStatus(
  taskId: string,
  agentId: string,
  status: TaskStatusEvent['status'],
  payload?: { output?: string; error?: string }
): void {
  const io = getIO();
  if (!io) return;

  const event: TaskStatusEvent = {
    taskId,
    agentId,
    status,
    ...payload,
  };

  io.to(taskRoom(taskId)).emit('task:status', event);

  // Clean up sequence counter when task ends
  if (status !== 'RUNNING') {
    seqCounters.delete(taskId);
  }
}

/**
 * Register task room join/leave handlers on Socket.IO.
 * Call this from server.ts after creating the io instance.
 */
export function registerTaskEventHandlers(): void {
  const io = getIO();
  if (!io) return;

  io.on('connection', (socket) => {
    socket.on('task:subscribe', (data: { taskId: string }) => {
      if (data.taskId) {
        socket.join(taskRoom(data.taskId));
      }
    });

    socket.on('task:unsubscribe', (data: { taskId: string }) => {
      if (data.taskId) {
        socket.leave(taskRoom(data.taskId));
      }
    });
  });
}
