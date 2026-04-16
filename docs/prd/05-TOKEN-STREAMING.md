# TOKEN STREAMING SESSIONS PRD — COCREATORS AI Native Workspace

## 1. Overview
Token streaming is the core communication mechanism between the COCREATORS frontend and AI models via OpenRouter. Inspired by OpenClaw's gateway streaming and Open-WebUI's multi-model chat, this system provides real-time, token-by-token response rendering with full session management.

## 2. Architecture

### 2.1 Streaming Stack
```
┌─────────────┐    SSE     ┌──────────────┐    HTTP     ┌────────────┐
│   Browser   │ ◄────────► │  Next.js API  │ ◄────────► │ OpenRouter │
│  (AI SDK    │            │  (Vercel AI   │    Stream   │    API     │
│   useChat)  │            │   streamText) │            │            │
└─────────────┘            └──────┬───────┘            └────────────┘
                                  │
                           ┌──────┴───────┐
                           │   Socket.IO  │ (broadcast to observers)
                           └──────────────┘
```

### 2.2 Vercel AI SDK Integration
```typescript
// API Route: /api/chat/[id]/stream/route.ts
import { streamText } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';

export async function POST(req: Request) {
  const { messages, model } = await req.json();

  const openrouter = createOpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY,
  });

  const result = streamText({
    model: openrouter(model),
    messages,
    onFinish: async ({ text, usage }) => {
      // Save to DB, log usage, broadcast completion
    },
  });

  return result.toDataStreamResponse();
}
```

### 2.3 Client Integration
```typescript
// Chat component using Vercel AI SDK
import { useChat } from '@ai-sdk/react';

const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
  api: `/api/chat/${sessionId}/stream`,
  body: { model: selectedModel },
  onFinish: (message) => {
    // Update session, track tokens
  },
});
```

## 3. Session Management

### 3.1 Session Lifecycle
```
Create → Active → Streaming → Idle → (Resume | Archive | Delete)
```

### 3.2 Session Features
- **Multi-model**: Switch models mid-conversation
- **Branching**: Fork conversation from any message
- **Context window**: Auto-summarize old messages when approaching limit
- **Persistence**: All messages stored in PostgreSQL
- **Export**: Download session as markdown/JSON

### 3.3 Session Storage
```typescript
interface StreamingSession {
  id: string;
  userId: string;
  model: string;
  messages: Message[];
  metadata: {
    totalTokens: number;
    totalCost: number;
    modelSwitches: string[];
    createdAt: Date;
    lastActiveAt: Date;
  };
}
```

## 4. OpenRouter Integration

### 4.1 Model Selection
- Fetch available models from OpenRouter API
- Display with pricing info (input/output per 1M tokens)
- Filter by capability (chat, code, vision, etc.)
- User favorites and recent models

### 4.2 Supported Features
- Token streaming (SSE)
- Function/tool calling
- Vision (image inputs)
- JSON mode
- System prompts
- Temperature and top-p controls

### 4.3 Fallback Strategy
```
Primary Model → Retry (3x with backoff) → Fallback Model → Error UI
```

## 5. Real-time Broadcasting
When a chat is streaming, observers (other tabs, admin views) can see activity:
```typescript
// Server-side: broadcast stream chunks via Socket.IO
io.to(`session:${sessionId}`).emit('chat:stream', {
  sessionId,
  chunk: text,
  agentId: agentId || null,
});

// Client-side: observe agent activity
socket.on('agent:output', ({ agentId, chunk }) => {
  // Render live agent output in Agents page
});
```

## 6. Token Tracking
- Per-message token count (prompt + completion)
- Per-session cumulative usage
- Per-model cost calculation (OpenRouter pricing)
- Real-time token counter during streaming
- Daily/monthly usage dashboards

## 7. Error Handling
| Scenario | Handling |
|----------|---------|
| Stream interruption | Auto-retry, resume from last chunk |
| Rate limiting | Queue with backoff, show user ETA |
| Model unavailable | Auto-fallback to alternative model |
| Context overflow | Auto-summarize older messages |
| Network disconnect | Reconnect WebSocket, replay missed events |

## 8. Performance
- First token latency target: < 500ms (dependent on model)
- Chunk rendering: requestAnimationFrame batching
- Message virtualization for long sessions (TanStack Virtual)
- Background save: debounced writes to DB (not per-token)
