/**
 * Socket.IO server instance store.
 *
 * Set by server.ts at boot, read by heartbeat-service, agent-execute,
 * and any other server-side code that needs to emit real-time events.
 *
 * Returns null when running under `next dev` (no custom server).
 */
import type { Server } from 'socket.io';

let _io: Server | null = null;

export function setIO(io: Server): void {
  _io = io;
}

export function getIO(): Server | null {
  return _io;
}
