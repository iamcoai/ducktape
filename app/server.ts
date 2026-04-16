/**
 * Custom Next.js server with integrated Socket.IO for real-time AI team chat.
 *
 * Replaces `next start` — run with:
 *   npx tsx server.ts        (dev)
 *   node .next/standalone/server.js  (prod, after next build with output: 'standalone')
 *
 * Socket.IO runs on the same port as Next.js (default 3000).
 */
import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server as SocketServer } from 'socket.io';
import { decode } from 'next-auth/jwt';
import { registerChatHandlers } from './src/lib/socket/server';
import { setIO } from './src/lib/socket/io-store';
import { registerTaskEventHandlers } from './src/lib/socket/task-events';

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();
const port = parseInt(process.env.PORT || '3000', 10);

// S3: CORS whitelist from env (pattern: Multica server/cmd/server/router.go lines 87-93)
const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000').split(',').map(s => s.trim()).filter(Boolean);

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new SocketServer(server, {
    cors: { origin: allowedOrigins, credentials: true },
    transports: ['websocket', 'polling'],
  });

  // S1: WebSocket auth middleware (pattern: Multica server/internal/realtime/hub.go lines 276-358)
  // Validate NextAuth JWT from cookie BEFORE allowing connection.
  // userId is extracted from the verified token, never trusted from client.
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '';
  io.use(async (socket, next) => {
    try {
      // Extract session token from cookie header
      const cookieHeader = socket.handshake.headers.cookie || '';
      const cookies = Object.fromEntries(
        cookieHeader.split(';').map(c => {
          const [k, ...v] = c.trim().split('=');
          return [k, v.join('=')];
        })
      );
      // NextAuth v5 uses different cookie names in dev vs prod
      const tokenValue = cookies['authjs.session-token']
        || cookies['__Secure-authjs.session-token']
        || cookies['next-auth.session-token']
        || cookies['__Secure-next-auth.session-token']
        || '';

      if (!tokenValue) {
        console.warn('[socket] Auth rejected: no session cookie');
        return next(new Error('Authentication required'));
      }

      // NextAuth v5 (Auth.js) uses the cookie name as salt for JWE encryption
      const cookieName = Object.keys(cookies).find(k => k.includes('session-token')) || 'authjs.session-token';
      const decoded = await decode({ token: tokenValue, secret, salt: cookieName });
      if (!decoded || !decoded.id) {
        console.warn('[socket] Auth rejected: invalid JWT');
        return next(new Error('Invalid session'));
      }

      // Verify the user still exists in the DB (catches stale JWTs after DB reset)
      const { prisma } = await import('./src/lib/prisma');
      const dbUser = await prisma.user.findUnique({ where: { id: decoded.id as string }, select: { id: true } });
      if (!dbUser) {
        console.warn(`[socket] Auth rejected: userId ${decoded.id} not found in DB (stale JWT after DB reset)`);
        return next(new Error('Session expired — please log in again'));
      }

      // Attach verified userId to socket — all handlers read from here
      socket.data.authenticatedUserId = decoded.id as string;
      socket.data.authenticatedEmail = (decoded.email as string) || '';
      next();
    } catch (err) {
      console.error('[socket] Auth middleware error:', err);
      next(new Error('Authentication failed'));
    }
  });

  setIO(io);
  registerChatHandlers(io);
  registerTaskEventHandlers();

  server.listen(port, () => {
    console.log(`> COCREATORS ready on http://localhost:${port}`);
    console.log(`> Socket.IO chat server active`);
    console.log(`> CORS origins: ${allowedOrigins.join(', ')}`);
  });
});
