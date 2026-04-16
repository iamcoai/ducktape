# AI AGENTS PRD — COCREATORS AI Native Workspace

## 1. Overview
COCREATORS implements a hierarchical AI agent system inspired by OpenClaw's gateway pattern and OpenViking's context management. A central Orchestrator agent acts as "Chief of Staff," delegating to specialist agents while maintaining full visibility and coordination.

## 2. Agent Architecture

### 2.1 Hierarchy
```
                    ┌──────────────┐
                    │ Orchestrator │ (Chief of Staff)
                    │   Agent      │
                    └──────┬───────┘
           ┌───────────────┼───────────────┐
    ┌──────┴──────┐ ┌──────┴──────┐ ┌──────┴──────┐
    │  Research   │ │   Content   │ │    Task     │
    │   Agent    │ │    Agent    │ │   Agent     │
    └────────────┘ └─────────────┘ └─────────────┘
         ...            ...              ...
    (User-created specialist agents)
```

### 2.2 Orchestrator Agent
The orchestrator is the default entry point for all user commands in agent mode:
- Receives user intent via chat or command
- Analyzes the request and decomposes into subtasks
- Selects appropriate specialist agent(s)
- Coordinates parallel or sequential execution
- Aggregates results and reports back
- Has access to all other agents' capabilities as "tools"

### 2.3 Specialist Agents (Built-in)
| Agent | Purpose | Tools |
|-------|---------|-------|
| Research Agent | Web research, data gathering | web_search, web_scrape, summarize |
| Content Agent | Writing, editing, content generation | write, edit, translate, tone_adjust |
| Task Agent | Kanban management, scheduling | create_task, move_task, assign_task |
| Knowledge Agent | Document management, RAG queries | search_docs, create_doc, update_doc |
| Analytics Agent | Data analysis, report generation | query_usage, generate_report |
| Branding Agent | Brand extraction and application | scrape_site, extract_brand, apply_brand |

### 2.4 Custom Agents
Users (admins) can create custom specialist agents:
- Define name, description, system prompt
- Select model (any OpenRouter-available model)
- Configure allowed tools (from tool registry)
- Set position in hierarchy (parent agent)
- Set execution constraints (max tokens, timeout)

## 3. Agent Execution Model

### 3.1 Execution Flow
```
User Input → Orchestrator
  ├── Analyze intent
  ├── Select agent(s)
  ├── For each agent:
  │   ├── Load context (system prompt + knowledge)
  │   ├── Execute with streaming
  │   ├── Broadcast progress via WebSocket
  │   └── Return result
  ├── Aggregate results
  └── Return final response (streamed)
```

### 3.2 Context Management (OpenViking-inspired)
- **L0 (Abstract)**: One-line agent purpose for quick routing
- **L1 (Core)**: System prompt + tool descriptions
- **L2 (Full)**: Complete context including knowledge base docs
- Progressive loading: start with L0 for routing, expand to L2 for execution

### 3.3 Tool System
```typescript
interface AgentTool {
  name: string;
  description: string;
  parameters: z.ZodSchema;
  execute: (params: any, context: AgentContext) => Promise<ToolResult>;
}
```

Built-in tools:
- `web_search` — Search the web via SerpAPI/Brave
- `web_scrape` — Fetch and parse web pages
- `create_task` — Create Kanban task
- `move_task` — Move task between columns
- `search_docs` — Search knowledge base
- `create_doc` — Create knowledge document
- `send_message` — Send chat message
- `generate_chart` — Create data visualization
- `run_code` — Execute code in sandbox

## 4. Agent Communication
- Agents communicate via an internal message bus
- Orchestrator can request status from any agent
- Agents can escalate to orchestrator if blocked
- All inter-agent communication logged for debugging

## 5. Real-time Visibility
Via WebSocket, the frontend shows:
- Agent status indicators (idle/running/error)
- Live output streaming from active agents
- Task delegation visualization
- Token consumption per agent (live)
- Execution timeline

## 6. Agent Configuration Schema
```typescript
interface AgentConfig {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  model: string; // OpenRouter model ID
  tools: string[]; // Tool IDs
  parentId?: string; // Hierarchy
  maxTokens: number;
  temperature: number;
  timeout: number; // seconds
  contextSources: string[]; // Knowledge file IDs
}
```

## 7. Org Chart View
- D3.js-based interactive org chart
- Nodes represent agents with status indicators
- Click node → expand details panel
- Drag to reorganize hierarchy
- Visual connection lines show delegation paths
- Real-time activity pulse on active agents
