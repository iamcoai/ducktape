/**
 * Socket.IO client singleton for COCREATORS real-time chat.
 *
 * Auto-connects to the same origin (Next.js custom server).
 * Uses WebSocket transport with polling fallback.
 */
import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
