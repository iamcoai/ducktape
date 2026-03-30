export const WS_EVENTS = {
  // Agent events
  AGENT_STATUS: 'agent:status',
  AGENT_OUTPUT: 'agent:output',

  // Chat events
  CHAT_STREAM: 'chat:stream',
  CHAT_TYPING: 'chat:typing',

  // Task events
  TASK_UPDATE: 'task:update',
  TASK_MOVE: 'task:move',

  // Session events
  SESSION_JOIN: 'session:join',
  SESSION_LEAVE: 'session:leave',

  // System events
  NOTIFICATION: 'notification',
} as const;

export interface AgentStatusEvent {
  agentId: string;
  status: 'IDLE' | 'RUNNING' | 'ERROR';
  message?: string;
}

export interface AgentOutputEvent {
  agentId: string;
  chunk: string;
  type: 'text' | 'tool_call' | 'tool_result';
}

export interface ChatStreamEvent {
  sessionId: string;
  chunk: string;
}

export interface TaskUpdateEvent {
  taskId: string;
  columnId: string;
  data: Record<string, unknown>;
}
