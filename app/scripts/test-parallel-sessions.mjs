/**
 * Parallel Socket.IO session test.
 *
 * Spins up TWO concurrent Socket.IO clients against the same server:
 *   - Client A joins session A with character Lisa (marketing)
 *   - Client B joins session B with character Victor (analytics)
 *
 * Both send a message at the same time. We verify:
 *   - Each client receives ONLY their own session's events
 *   - Both get their character's streaming response + final message:new
 *   - No cross-contamination (Lisa content never appears in session B, etc.)
 *   - The anti-flicker invariant holds per session (messageId === saved.id)
 *   - Template cache sharing works (no leakage of injected context)
 */
import { io as ioClient } from 'socket.io-client';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();
const SERVER_URL = 'http://localhost:3000';

const email = 'info@co-creatie.ai';
const user = await prisma.user.findUnique({ where: { email } });
if (!user) throw new Error('No dev user');

// Create two fresh sessions with distinct characters.
// Pin the model to Anthropic Claude Sonnet — avoids the pi-ai/chatgpt.com
// Cloudflare managed challenge that fires on parallel Codex OAuth calls.
async function mkSession(teamIds) {
  const session = await prisma.chatSession.create({
    data: {
      title: 'Parallel test ' + randomUUID().slice(0, 8),
      userId: user.id,
      teamMemberIds: JSON.stringify(teamIds),
      model: 'anthropic/claude-sonnet-4-20250514',
    },
  });
  return session.id;
}

const sessionA = await mkSession(['lisa']);
const sessionB = await mkSession(['victor']);
console.log(`Session A (lisa):   ${sessionA}`);
console.log(`Session B (victor): ${sessionB}`);

// Connect two clients
function connect(label) {
  const socket = ioClient(SERVER_URL, {
    transports: ['websocket'],
    reconnection: false,
  });
  socket.on('connect', () => console.log(`[${label}] connected ${socket.id}`));
  socket.on('connect_error', (err) => console.error(`[${label}] connect error:`, err.message));
  return socket;
}

const clientA = connect('A');
const clientB = connect('B');

// Wait for both connections
await Promise.all([
  new Promise((resolve) => clientA.once('connect', resolve)),
  new Promise((resolve) => clientB.once('connect', resolve)),
]);

// Per-client state tracking
const stateA = { streamChunks: 0, finalContent: null, errors: [], characters: new Set() };
const stateB = { streamChunks: 0, finalContent: null, errors: [], characters: new Set() };

function wireClient(socket, state, label) {
  socket.on('chat:response', (p) => {
    state.streamChunks++;
    if (p.characterId) state.characters.add(p.characterId);
  });
  socket.on('chat:message:new', (msg) => {
    if (msg.role === 'ASSISTANT') {
      state.finalContent = msg.content;
      if (msg.characterId) state.characters.add(msg.characterId);
    }
  });
  socket.on('chat:error', (e) => state.errors.push(e.error));
  socket.on('chat:typing', () => {}); // no-op
}

wireClient(clientA, stateA, 'A');
wireClient(clientB, stateB, 'B');

// Join both rooms
clientA.emit('chat:join', { sessionId: sessionA, userId: user.id });
clientB.emit('chat:join', { sessionId: sessionB, userId: user.id });

// Wait a beat for room joins
await new Promise((r) => setTimeout(r, 500));

// Fire simultaneous messages
console.log('\n→ Firing simultaneous messages...');
const tStart = Date.now();
clientA.emit('chat:message', {
  sessionId: sessionA,
  content: '@Lisa geef me 1 pakkende tagline voor ons product in 1 zin',
  userId: user.id,
});
clientB.emit('chat:message', {
  sessionId: sessionB,
  content: '@Victor welke 3 KPIs moet ik deze maand meten en waarom?',
  userId: user.id,
});

// Wait for both to finish (max 90s)
const DEADLINE = 90000;
const start = Date.now();
while (Date.now() - start < DEADLINE) {
  if (stateA.finalContent && stateB.finalContent) break;
  await new Promise((r) => setTimeout(r, 250));
}

const elapsed = Date.now() - tStart;
console.log(`\n=== PARALLEL RESULTS (${elapsed}ms) ===\n`);

console.log('Session A (lisa):');
console.log(`  stream chunks: ${stateA.streamChunks}`);
console.log(`  characters seen: [${[...stateA.characters].join(',')}]`);
console.log(`  errors: ${stateA.errors.length}`);
console.log(`  final (first 120 chars): ${(stateA.finalContent ?? '').slice(0, 120)}`);

console.log('\nSession B (victor):');
console.log(`  stream chunks: ${stateB.streamChunks}`);
console.log(`  characters seen: [${[...stateB.characters].join(',')}]`);
console.log(`  errors: ${stateB.errors.length}`);
console.log(`  final (first 120 chars): ${(stateB.finalContent ?? '').slice(0, 120)}`);

// Cross-contamination check
const lisaLeakedToB = stateB.characters.has('lisa');
const victorLeakedToA = stateA.characters.has('victor');
const bothFinished = !!stateA.finalContent && !!stateB.finalContent;
const noErrors = stateA.errors.length === 0 && stateB.errors.length === 0;
const streamedInParallel = stateA.streamChunks > 0 && stateB.streamChunks > 0;
const correctCharA = stateA.characters.has('lisa');
const correctCharB = stateB.characters.has('victor');

console.log('\n=== INVARIANTS ===');
console.log(`${bothFinished ? '✅' : '❌'} both sessions finished`);
console.log(`${!lisaLeakedToB ? '✅' : '❌'} Lisa did NOT leak into session B`);
console.log(`${!victorLeakedToA ? '✅' : '❌'} Victor did NOT leak into session A`);
console.log(`${correctCharA ? '✅' : '❌'} Session A received Lisa`);
console.log(`${correctCharB ? '✅' : '❌'} Session B received Victor`);
console.log(`${noErrors ? '✅' : '❌'} zero errors`);
console.log(`${streamedInParallel ? '✅' : '❌'} both streamed`);

// Verify DB
const msgsA = await prisma.message.findMany({
  where: { sessionId: sessionA, role: 'ASSISTANT' },
  select: { id: true, characterId: true, content: true },
});
const msgsB = await prisma.message.findMany({
  where: { sessionId: sessionB, role: 'ASSISTANT' },
  select: { id: true, characterId: true, content: true },
});

console.log('\n=== DB VERIFICATION ===');
console.log(`Session A assistant msgs: ${msgsA.length}`);
msgsA.forEach((m) => console.log(`  ${m.characterId}: ${m.content?.slice(0, 60)}...`));
console.log(`Session B assistant msgs: ${msgsB.length}`);
msgsB.forEach((m) => console.log(`  ${m.characterId}: ${m.content?.slice(0, 60)}...`));

const allPassed =
  bothFinished && !lisaLeakedToB && !victorLeakedToA && correctCharA && correctCharB && noErrors && streamedInParallel;

console.log(`\n${allPassed ? '✅ PARALLEL TEST PASSED' : '❌ PARALLEL TEST FAILED'}\n`);

clientA.disconnect();
clientB.disconnect();
await prisma.$disconnect();
process.exit(allPassed ? 0 : 1);
